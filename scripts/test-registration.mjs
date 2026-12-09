// اختبار التسجيل. بيشتغل على سيرفر محلي بس، ومش بيقبل أي عنوان غير localhost
// عشان مفيش حاجة تتسجّل على الإنتاج بالغلط.
// الاستخدام: DATABASE_URL=file:/tmp/clean.sqlite PORT=4180 node server.js &
//            BASE=http://127.0.0.1:4180 node scripts/test-registration.mjs
const BASE = process.env.BASE || 'http://127.0.0.1:4180';
if (!/^http:\/\/(127\.0\.0\.1|localhost)(:\d+)?$/.test(BASE)) {
  console.error('refusing to run against non-local BASE: ' + BASE); process.exit(2);
}
const run = Date.now().toString(36);
let failed = 0;
const post = (path, body, cookie) => fetch(BASE + path, {
  method: 'POST', headers: { 'content-type': 'application/json', ...(cookie ? { cookie } : {}) },
  body: JSON.stringify(body)
});
const ck = (res) => (res.headers.getSetCookie?.() || []).map(c => c.split(';')[0]).join('; ');
const check = (name, ok, extra = '') => { if (!ok) failed++; console.log((ok ? 'PASS ' : 'FAIL ') + name + (extra ? '  ' + extra : '')); };
const reg = (role, extra = {}) => post('/api/auth/register', {
  email: `t-${role}-${run}@example.com`, password: 'Passw0rd!', full_name: 'اختبار ' + role, role, ...extra });

// 1. الأدوار المقفولة لازم تترفض من الـAPI مباشرة، بغض النظر عن الفورم
for (const role of ['teacher', 'ministry', 'tutoring_company']) {
  const r = await reg(role);
  check(`blocked role ${role} gets 4xx`, r.status >= 400 && r.status < 500, `status ${r.status}`);
  check(`blocked role ${role} sets no session cookie`, !ck(r));
  check(`blocked role ${role} returns an Arabic error message`, /[\u0600-\u06FF]/.test((await r.clone().json().catch(() => ({}))).error || ''));
}
// محاولة بحروف مختلفة أو مسافات ما تعدّيش
for (const role of ['Teacher', 'MINISTRY', ' ministry']) {
  const r = await post('/api/auth/register', { email: `t-v-${role.trim()}-${run}@example.com`, password: 'Passw0rd!', full_name: 'اختبار', role });
  check(`variant role "${role}" gets 4xx`, r.status >= 400 && r.status < 500, `status ${r.status}`);
}

// الفورم مبتعرضش الأدوار المقفولة
const html = await (await fetch(BASE + '/')).text();
for (const role of ['teacher', 'ministry', 'tutoring_company'])
  check(`signup form does not offer ${role}`, !new RegExp(`<option value="${role}"`).test(html));
for (const role of ['student', 'parent', 'school_admin'])
  check(`signup form still offers ${role}`, new RegExp(`<option value="${role}"`).test(html));

// 2. الطالب وولي الأمر والمسؤول لسه بيسجّلوا ويدخلوا
const s = await reg('student', { grade: '10' });
check('student signup 201', s.status === 201, `status ${s.status}`);
const sc = ck(s);
const sMe = await fetch(BASE + '/api/auth/me', { headers: { cookie: sc } });
check('student session works, role student', sMe.ok && (await sMe.json()).user?.role === 'student');
const sLogin = await post('/api/auth/login', { email: `t-student-${run}@example.com`, password: 'Passw0rd!' });
check('student login 200', sLogin.status === 200, `status ${sLogin.status}`);

const p = await reg('parent');
check('parent signup 201', p.status === 201, `status ${p.status}`);
const pc = ck(p);
const pl = await fetch(BASE + '/api/parent/links', { headers: { cookie: pc } });
check('parent can read own links', pl.ok, `status ${pl.status}`);

const a = await reg('school_admin', { school_name: 'مدرسة الاختبار ' + run });
check('school_admin signup 201', a.status === 201, `status ${a.status}`);

// 3. ملف الطالب/ولي الأمر ما يدخلش على لوحات الأدوار المقفولة
for (const [who, c] of [['student', sc], ['parent', pc]]) {
  for (const path of ['/api/ministry/dashboard', '/api/teacher/dashboard']) {
    const r = await fetch(BASE + path, { headers: { cookie: c } });
    check(`${who} gets 403 on ${path}`, r.status === 403, `status ${r.status}`);
  }
}
console.log(failed ? `\n${failed} FAILED` : '\nall passed');
process.exit(failed ? 1 : 0);
