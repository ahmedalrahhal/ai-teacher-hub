// اختبار إن المحادثات الفاضية مبتظهرش في القائمة ومبتزاحمش محادثة حقيقية.
// محلي بس: DATABASE_URL=file:/tmp/tl.sqlite JWT_SECRET=test-secret-xyz PORT=4182 node server.js &
//          BASE=http://127.0.0.1:4182 DB=/tmp/tl.sqlite node scripts/test-thread-list.mjs
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const Database = require('better-sqlite3');
const BASE = process.env.BASE || 'http://127.0.0.1:4182';
const DB = process.env.DB || '/tmp/tl.sqlite';
if (!/^http:\/\/(127\.0\.0\.1|localhost)(:\d+)?$/.test(BASE)) { console.error('refusing non-local BASE'); process.exit(2); }
let failed = 0;
const check = (n, ok, x = '') => { if (!ok) failed++; console.log((ok ? 'PASS ' : 'FAIL ') + n + (x ? '  ' + x : '')); };
const ck = (r) => (r.headers.getSetCookie?.() || []).map(c => c.split(';')[0]).join('; ');
const run = Date.now().toString(36);
const reg = await fetch(BASE + '/api/auth/register', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ email: `tl-${run}@example.com`, password: 'Passw0rd!', full_name: 'اختبار قائمة', role: 'student', grade: '10' }) });
const cookie = ck(reg);
const db = new Database(DB);
const uid = db.prepare('SELECT id FROM users WHERE email=?').get(`tl-${run}@example.com`).id;

// محادثة حقيقية قديمة (أقدم من كل الفاضية)
const turns = JSON.stringify([{ role: 'user', text: 'اشرحلي قانون نيوتن التاني', turn_id: 't1' }, { role: 'assistant', text: 'القوة = الكتلة × التسارع', turn_id: 't2' }]);
db.prepare("INSERT INTO threads (id, user_id, turns_json, updated_at) VALUES (?, ?, ?, '2020-01-01 00:00:00')").run('th-real-old', uid, turns);
// 45 محادثة فاضية أحدث منها، بالطريقة الحقيقية (الصفحة بتعمل كده كل ما تتفتح)
for (let i = 0; i < 45; i++) {
  const r = await fetch(BASE + '/api/thread/start', { method: 'POST', headers: { cookie } });
  if (r.status !== 200) { check('thread/start 200', false, 'status ' + r.status); break; }
}
const empties = db.prepare("SELECT COUNT(*) c FROM threads WHERE user_id=? AND turns_json='[]'").get(uid).c;
check('45 empty threads exist for the user', empties === 45, 'count ' + empties);

const d = await (await fetch(BASE + '/api/threads', { headers: { cookie } })).json();
check('list is logged_in', d.logged_in === true);
check('the real (older) conversation is in the list', d.threads.some(t => t.id === 'th-real-old'));
check('no empty thread is listed', d.threads.every(t => t.turns > 0), 'rows ' + d.threads.length);
check('real conversation has its title', d.threads.find(t => t.id === 'th-real-old')?.title.startsWith('اشرحلي'));

// 41 محادثة حقيقية: الحد 40 لسه شغال، والأحدث هو اللي بيطلع
for (let i = 0; i < 41; i++) db.prepare("INSERT INTO threads (id, user_id, turns_json, updated_at) VALUES (?, ?, ?, datetime('now', ?))").run('th-r' + i, uid, turns, `-${i} seconds`);
const d2 = await (await fetch(BASE + '/api/threads', { headers: { cookie } })).json();
check('limit of 40 still applies', d2.threads.length === 40, 'rows ' + d2.threads.length);
check('newest real conversation first', d2.threads[0].id === 'th-r0');

// الضيف مش اتأثر، ومحادثة فاضية لسه بتتفتح بالـid
const g = await (await fetch(BASE + '/api/threads')).json();
check('guest list unchanged', g.logged_in === false && g.threads.length === 0);
const emptyId = db.prepare("SELECT id FROM threads WHERE user_id=? AND turns_json='[]' LIMIT 1").get(uid).id;
const one = await fetch(BASE + '/api/thread/' + emptyId, { headers: { cookie } });
check('an empty thread can still be opened by id', one.status === 200, 'status ' + one.status);
console.log(failed ? `\n${failed} FAILED` : '\nall passed');
process.exit(failed ? 1 : 0);
