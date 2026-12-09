// اختبار إن الجلسة بتتأكد من صف المستخدم مش من التوكن لوحده.
// محلي بس. الاستخدام:
//   rm -f /tmp/sess.sqlite; DATABASE_URL=file:/tmp/sess.sqlite AUTH_ROLE_CACHE_MS=1000 JWT_SECRET=test-secret-xyz PORT=4181 node server.js &
//   BASE=http://127.0.0.1:4181 DB=/tmp/sess.sqlite node scripts/test-session-recheck.mjs
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const Database = require('better-sqlite3');
const BASE = process.env.BASE || 'http://127.0.0.1:4181';
const DB = process.env.DB || '/tmp/sess.sqlite';
if (!/^http:\/\/(127\.0\.0\.1|localhost)(:\d+)?$/.test(BASE)) { console.error('refusing non-local BASE'); process.exit(2); }
const sleep = (ms) => new Promise(r => setTimeout(r, ms));
const run = Date.now().toString(36);
let failed = 0;
const check = (n, ok, x = '') => { if (!ok) failed++; console.log((ok ? 'PASS ' : 'FAIL ') + n + (x ? '  ' + x : '')); };
const ck = (res) => (res.headers.getSetCookie?.() || []).map(c => c.split(';')[0]).join('; ');
const post = (p, b) => fetch(BASE + p, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(b) });
const get = (p, cookie) => fetch(BASE + p, { headers: { cookie } });
const db = new Database(DB);
const mk = async (role, extra = {}) => {
  const email = `s-${role}-${Math.random().toString(36).slice(2, 7)}-${run}@example.com`;
  const r = await post('/api/auth/register', { email, password: 'Passw0rd!', full_name: 'اختبار ' + role, role, ...extra });
  return { email, cookie: ck(r), status: r.status };
};
const ttl = 1300; // أكبر من AUTH_ROLE_CACHE_MS=1000

// 1. حساب ما اتغيرش: الجلسة شغالة، وبعد انتهاء الكاش لسه شغالة
const a = await mk('student', { grade: '10' });
check('unchanged: me 200', (await get('/api/auth/me', a.cookie)).status === 200);
await sleep(ttl);
check('unchanged: me 200 after cache expiry', (await get('/api/auth/me', a.cookie)).status === 200);

// 2. تغيّر الدور: التوكن القديم يتقفل
const b = await mk('student', { grade: '10' });
check('role change: me 200 before', (await get('/api/auth/me', b.cookie)).status === 200);
db.prepare("UPDATE users SET role='parent' WHERE email=?").run(b.email);
await sleep(ttl);
const bAfter = await get('/api/auth/me', b.cookie);
check('role change: old cookie rejected (401)', bAfter.status === 401, `status ${bAfter.status}`);
check('role change: response clears the cookie', /ai_teacher_token=;/.test(bAfter.headers.get('set-cookie') || ''));
const bLogin = await post('/api/auth/login', { email: b.email, password: 'Passw0rd!' });
const bMe = await (await get('/api/auth/me', ck(bLogin))).json();
check('role change: fresh login gets the new role', bMe.user?.role === 'parent', JSON.stringify(bMe.user?.role));

// 3. الصف اتمسح
const c = await mk('student', { grade: '10' });
check('deleted row: me 200 before', (await get('/api/auth/me', c.cookie)).status === 200);
db.prepare('DELETE FROM users WHERE email=?').run(c.email);
await sleep(ttl);
check('deleted row: cookie rejected (401)', (await get('/api/auth/me', c.cookie)).status === 401);
check('deleted row: authed route 401', (await get('/api/student/pending-requests', c.cookie)).status === 401);

// 4. حالة الوزارة: كوكي وزارة متسجّل بالقواعد الحالية
const m = await mk('ministry');
const reg = m.status === 201;
if (!reg) console.log('NOTE ministry self-registration is closed (' + m.status + '), seeding a ministry row directly');
let mCookie = m.cookie;
if (!reg) {
  // سجّل كطالب، وبعدين ارفع الدور في الصف واعمل دخول جديد عشان التوكن يحمل ministry
  const t = await mk('student', { grade: '10' });
  db.prepare("UPDATE users SET role='ministry' WHERE email=?").run(t.email);
  mCookie = ck(await post('/api/auth/login', { email: t.email, password: 'Passw0rd!' }));
  m.email = t.email;
}
check('ministry: dashboard 200 while row is ministry', (await get('/api/ministry/dashboard', mCookie)).status === 200);
db.prepare("UPDATE users SET role='student' WHERE email=?").run(m.email);
await sleep(ttl);
const mAfter = await get('/api/ministry/dashboard', mCookie);
check('ministry: same cookie is 401 right after downgrade', mAfter.status === 401, `status ${mAfter.status}`);

// 5. فشل القراءة نفسها: 503 مش 401 (بنكسر جدول المستخدمين مؤقتًا)
const d = await mk('student', { grade: '10' });
await get('/api/auth/me', d.cookie);
await sleep(ttl);
db.exec('ALTER TABLE users RENAME TO users_hold');
let dRes, thr, tst, tcl, tget, tfi;
try {
  dRes = await get('/api/auth/me', d.cookie);
  thr = await get('/api/threads', d.cookie);
  tst = await fetch(BASE + '/api/thread/start', { method: 'POST', headers: { cookie: d.cookie } });
  tcl = await fetch(BASE + '/api/thread/claim', { method: 'POST', headers: { cookie: d.cookie, 'content-type': 'application/json' }, body: JSON.stringify({ id: 'x' }) });
  tget = await get('/api/thread/abc', d.cookie);
  tfi = await get('/api/feature-interest/count?feature=pdf', d.cookie);
} finally { db.exec('ALTER TABLE users_hold RENAME TO users'); }
check('lookup failure: me returns 503 not 401', dRes.status === 503, `status ${dRes.status}`);
for (const [n, r] of [['/api/threads', thr], ['/api/thread/start', tst], ['/api/thread/claim', tcl], ['/api/thread/:id', tget], ['/api/feature-interest/count', tfi]])
  check(`lookup failure: ${n} returns 503 not guest/empty`, r.status === 503, `status ${r.status}`);
check('lookup failure: cookie not cleared', !/ai_teacher_token=;/.test(dRes.headers.get('set-cookie') || ''));
await sleep(ttl);
check('after recovery: same cookie works again', (await get('/api/auth/me', d.cookie)).status === 200);

// الضيف الحقيقي (من غير كوكي) لسه بيشتغل عادي على راوتات الضيوف
const g = await get('/api/threads', '');
check('guest: /api/threads still 200 logged_in:false', g.status === 200 && (await g.json()).logged_in === false);

// 6. توكن مزوّر أو بدون كوكي: لسه 401 مش 503
check('no cookie: 401', (await get('/api/auth/me', '')).status === 401);
check('garbage cookie: 401', (await get('/api/auth/me', 'ai_teacher_token=abc.def.ghi')).status === 401);
console.log(failed ? `\n${failed} FAILED` : '\nall passed');
process.exit(failed ? 1 : 0);
