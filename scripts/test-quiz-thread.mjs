// اختبار الاختبار كدور في المحادثة: التسجيل، حفظ الإجابات، التصحيح على السيرفر، والملكية.
// محلي بس: GROQ_API_KEY=x OPENROUTER_API_KEY=x DATABASE_URL=file:/tmp/qt.sqlite JWT_SECRET=test-secret-xyz PORT=4183 node --import ./scripts/stub-groq.mjs server.js &
//          BASE=http://127.0.0.1:4183 DB=/tmp/qt.sqlite node scripts/test-quiz-thread.mjs
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const Database = require('better-sqlite3');
const BASE = process.env.BASE || 'http://127.0.0.1:4183';
const DB = process.env.DB || '/tmp/qt.sqlite';
if (!/^http:\/\/(127\.0\.0\.1|localhost)(:\d+)?$/.test(BASE)) { console.error('refusing non-local BASE'); process.exit(2); }
let failed = 0;
const check = (n, ok, x = '') => { if (!ok) failed++; console.log((ok ? 'PASS ' : 'FAIL ') + n + (x ? '  ' + x : '')); };
const ck = (r) => (r.headers.getSetCookie?.() || []).map(c => c.split(';')[0]).join('; ');
const J = { 'content-type': 'application/json' };
const run = Date.now().toString(36);
async function reg(tag) {
  const r = await fetch(BASE + '/api/auth/register', { method: 'POST', headers: J, body: JSON.stringify({ full_name: 'Q ' + tag, email: `qt-${tag}-${run}@example.com`, password: 'Passw0rd!', role: 'student' }) });
  return ck(r);
}
const a = await reg('a'), b = await reg('b');
const start = async (cookie) => (await (await fetch(BASE + '/api/thread/start', { method: 'POST', headers: { cookie } })).json()).thread_id;
const tid = await start(a);
const ask = await fetch(BASE + '/ask-ai', { method: 'POST', headers: { ...J, cookie: a }, body: JSON.stringify({ question: 'اختبرني في الضوء', mode: 'quiz', thread_id: tid }) });
const ad = await ask.json();
check('quiz ask answers 200 with a quiz', ask.status === 200 && ad.quiz && ad.quiz.questions.length === 3, 'status ' + ask.status);
check('response carries thread_id and turn_id', ad.thread_id === tid && typeof ad.turn_id === 'string');
let th = await (await fetch(BASE + '/api/thread/' + tid, { headers: { cookie: a } })).json();
check('thread has a user turn and a quiz turn', th.turns.length === 2 && th.turns[0].role === 'user' && th.turns[1].mode === 'quiz');
const qt = th.turns[1];
check('quiz turn holds questions, empty answers, not graded', qt.quiz.questions.length === 3 && qt.graded === false && Object.keys(qt.answers).length === 0 && qt.turn_id === ad.turn_id);
check('quiz turn text is a readable string', typeof qt.text === 'string' && qt.text.startsWith('اختبار'));
const list = await (await fetch(BASE + '/api/threads', { headers: { cookie: a } })).json();
check('thread is listed with the question as title', list.threads.some(t => t.id === tid && t.title.startsWith('اختبرني')));

const patch = (cookie, t, turn, body) => fetch(`${BASE}/api/thread/${t}/turn/${turn}`, { method: 'PATCH', headers: { ...J, ...(cookie ? { cookie } : {}) }, body: JSON.stringify(body) });
let r = await patch(a, tid, qt.turn_id, { answers: { 0: 3 }, graded: false });
check('partial answers are saved', r.status === 200);
th = await (await fetch(BASE + '/api/thread/' + tid, { headers: { cookie: a } })).json();
check('saved answers come back on reopen', th.turns[1].answers['0'] === 3 && th.turns[1].graded === false);
check('answer index out of range is rejected', (await patch(a, tid, qt.turn_id, { answers: { 0: 4 } })).status === 400);
check('question index out of range is rejected', (await patch(a, tid, qt.turn_id, { answers: { 3: 0 } })).status === 400);
check('non-integer answer is rejected', (await patch(a, tid, qt.turn_id, { answers: { 0: '1' } })).status === 400);
check('missing answers object is rejected', (await patch(a, tid, qt.turn_id, {})).status === 400);
check('grading with unanswered questions is rejected', (await patch(a, tid, qt.turn_id, { answers: { 0: 3 }, graded: true })).status === 400);
check('another account gets 404', (await patch(b, tid, qt.turn_id, { answers: { 0: 1 } })).status === 404);
check('signed-out gets 404 on an owned thread', (await patch(null, tid, qt.turn_id, { answers: { 0: 1 } })).status === 404);
check('unknown turn is 404', (await patch(a, tid, 'nope', { answers: { 0: 1 } })).status === 404);
check('a user turn is not patchable', (await patch(a, tid, th.turns[0].turn_id, { answers: { 0: 1 } })).status === 404);
r = await patch(a, tid, qt.turn_id, { answers: { 0: 3, 1: 0, 2: 0 }, graded: true });
const gd = await r.json();
check('grading is computed on the server (2 of 3)', r.status === 200 && gd.score === 2 && gd.total === 3, JSON.stringify(gd));
r = await patch(a, tid, qt.turn_id, { answers: { 0: 0, 1: 1, 2: 1 }, graded: false });
th = await (await fetch(BASE + '/api/thread/' + tid, { headers: { cookie: a } })).json();
check('a graded quiz cannot be changed afterwards', r.status === 200 && th.turns[1].graded === true && th.turns[1].score === 2 && th.turns[1].answers['0'] === 3);
check('the user turn is untouched', th.turns[0].text === 'اختبرني في الضوء');

// محادثة ضيف: نفس القاعدة القديمة (اللي معاه الـid)
const gstart = await (await fetch(BASE + '/api/thread/start', { method: 'POST' })).json();
const gask = await (await fetch(BASE + '/ask-ai', { method: 'POST', headers: J, body: JSON.stringify({ question: 'اختبرني', mode: 'quiz', thread_id: gstart.thread_id }) })).json();
r = await patch(null, gstart.thread_id, gask.turn_id, { answers: { 1: 0 } });
check('a guest conversation saves its own quiz answers', r.status === 200);

// محادثة قديمة من غير الحقول الجديدة بتتحمّل زي ما هي
const db = new Database(DB);
const uid = db.prepare('SELECT id FROM users WHERE email=?').get(`qt-a-${run}@example.com`).id;
db.prepare("INSERT INTO threads (id, user_id, turns_json, updated_at) VALUES (?, ?, ?, datetime('now'))").run('th-old-shape', uid, JSON.stringify([{ turn_id: 't1', role: 'user', text: 'سؤال قديم', mode: 'explain' }, { turn_id: 't2', role: 'assistant', text: 'إجابة قديمة', mode: 'explain' }]));
const old = await (await fetch(BASE + '/api/thread/th-old-shape', { headers: { cookie: a } })).json();
check('an old-shaped thread loads unchanged', old.turns.length === 2 && old.turns[1].text === 'إجابة قديمة' && old.turns[1].quiz === undefined);
check('patching a non-quiz turn is 404', (await patch(a, 'th-old-shape', 't2', { answers: {} })).status === 404);
// الموديل مش بيشوف JSON الاختبار في التاريخ: النص بس
console.log(failed ? `\n${failed} FAILED` : '\nall passed');
process.exit(failed ? 1 : 0);
