// الصورة في المحادثة: المصغّرة بتتحفظ على دور المستخدم، الأصلية لأ، والمرفوض بيتشال من غير ما السؤال يفشل.
// محلي بس: نفس سيرفر test-quiz-thread:
//   GROQ_API_KEY=x OPENROUTER_API_KEY=x DATABASE_URL=file:/tmp/pt.sqlite JWT_SECRET=test-secret-xyz PORT=4184 node --import ./scripts/stub-groq.mjs server.js &
//   BASE=http://127.0.0.1:4184 DB=/tmp/pt.sqlite node scripts/test-photo-thread.mjs
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const Database = require('better-sqlite3');
const BASE = process.env.BASE || 'http://127.0.0.1:4184';
const DB = process.env.DB || '/tmp/pt.sqlite';
if (!/^http:\/\/(127\.0\.0\.1|localhost)(:\d+)?$/.test(BASE)) { console.error('refusing non-local BASE'); process.exit(2); }
let failed = 0;
const check = (n, ok, x = '') => { if (!ok) failed++; console.log((ok ? 'PASS ' : 'FAIL ') + n + (x ? '  ' + x : '')); };
const J = { 'content-type': 'application/json' };
const run = Date.now().toString(36);
const reg = await fetch(BASE + '/api/auth/register', { method: 'POST', headers: J, body: JSON.stringify({ full_name: 'P T', email: `pt-${run}@example.com`, password: 'Passw0rd!', role: 'student' }) });
const cookie = (reg.headers.getSetCookie() || []).map(c => c.split(';')[0]).join('; ');
const JPG = '/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDABALDA4MChAODQ4SERATGCgaGBYWGDEjJR0oOjM9PDkzODdASFxOQERXRTc4UG1RV19iZ2hnPk1xeXBkeFxlZ2P/2wBDARESEhgVGC8aGi9jQjhCY2NjY2NjY2NjY2NjY2NjY2NjY2NjY2NjY2NjY2NjY2NjY2NjY2NjY2NjY2NjY2NjY2P/wAARCAAwAEADASIAAhEBAxEB/8QAHwAAAQUBAQEBAQEAAAAAAAAAAAECAwQFBgcICQoL/8QAtRAAAgEDAwIEAwUFBAQAAAF9AQIDAAQRBRIhMUEGE1FhByJxFDKBkaEII0KxwRVS0fAkM2JyggkKFhcYGRolJicoKSo0NTY3ODk6Q0RFRkdISUpTVFVWV1hZWmNkZWZnaGlqc3R1dnd4eXqDhIWGh4iJipKTlJWWl5iZmqKjpKWmp6ipqrKztLW2t7i5usLDxMXGx8jJytLT1NXW19jZ2uHi4+Tl5ufo6erx8vP09fb3+Pn6/8QAHwEAAwEBAQEBAQEBAQAAAAAAAAECAwQFBgcICQoL/8QAtREAAgECBAQDBAcFBAQAAQJ3AAECAxEEBSExBhJBUQdhcRMiMoEIFEKRobHBCSMzUvAVYnLRChYkNOEl8RcYGRomJygpKjU2Nzg5OkNERUZHSElKU1RVVldYWVpjZGVmZ2hpanN0dXZ3eHl6goOEhYaHiImKkpOUlZaXmJmaoqOkpaanqKmqsrO0tba3uLm6wsPExcbHyMnK0tPU1dbX2Nna4uPk5ebn6Onq8vP09fb3+Pn6/9oADAMBAAIRAxEAPwCjRRRXnn0QUUUUAFFFFABRRRQAUUUUAFFFFABRRRQAUUUUAFFFFABRRRQAUUUUAFFFFAH/2Q==';
const FULL = 'data:image/jpeg;base64,' + JPG;
const THUMB = 'data:image/jpeg;base64,' + JPG;   // مصغّرة صالحة (JPEG)
const start = async () => (await (await fetch(BASE + '/api/thread/start', { method: 'POST', headers: { cookie } })).json()).thread_id;
const ask = (tid, extra, mode = 'quiz') => fetch(BASE + '/ask-ai', { method: 'POST', headers: { ...J, cookie }, body: JSON.stringify({ question: 'ما هذا في الصورة', mode, thread_id: tid, ...extra }) });
const get = async (tid) => (await (await fetch(BASE + '/api/thread/' + tid, { headers: { cookie } })).json()).turns;
const db = new Database(DB);

let tid = await start();
let r = await ask(tid, { image: FULL, image_thumb: THUMB });
check('photo question answers 200', r.status === 200, 'status ' + r.status);
let t = await get(tid);
check('user turn keeps the thumbnail', t[0].image && t[0].image.thumb === THUMB && t[0].image.mime === 'image/jpeg' && t[0].image.bytes === JPG.length);
const row = db.prepare('SELECT turns_json FROM threads WHERE id=?').get(tid).turns_json;
check('the stored turn holds the thumb once, not a second copy of the full image', row.split(JPG).length - 1 === 1);

tid = await start(); await ask(tid, { image: FULL }); t = await get(tid);
check('no thumb sent: turn saves with image.thumb null', t.length === 2 && t[0].image && t[0].image.thumb === null);

const bad = {
  'png data url': 'data:image/png;base64,iVBORw0KGgo=',
  'not a data url': 'http://evil.example/x.jpg',
  'script in jpeg slot': 'data:image/jpeg;base64,/9j/<script>',
  'over 40000 chars': 'data:image/jpeg;base64,/9j/' + 'A'.repeat(40001),
  'number': 12345
};
for (const [name, v] of Object.entries(bad)) {
  tid = await start(); r = await ask(tid, { image: FULL, image_thumb: v }); t = await get(tid);
  check('rejected thumb (' + name + ') is dropped, question still saved', r.status === 200 && t.length === 2 && t[0].image && t[0].image.thumb === null);
}
tid = await start(); await ask(tid, { image_thumb: THUMB }); t = await get(tid);
check('a thumb without a photo is ignored', t[0].image === null);

// 10 أسئلة بصورة: آخر 8 بس بتفضل بمصغّرتها
tid = await start();
for (let i = 0; i < 10; i++) await ask(tid, { image: FULL, image_thumb: THUMB });
t = await get(tid);
const users = t.filter(x => x.role === 'user');
check('10 photo questions saved', users.length === 10);
check('only the latest 8 keep a thumbnail', users.filter(x => x.image.thumb).length === 8 && users.slice(0, 2).every(x => x.image.thumb === null) && users.slice(2).every(x => x.image.thumb === THUMB));
check('older photo turns keep their text and image record', users[0].text === 'ما هذا في الصورة' && users[0].image.mime === 'image/jpeg');

// دور قديم بصورة من غير مصغّرة بيتحمّل زي ما هو
db.prepare("INSERT INTO threads (id, user_id, turns_json, updated_at) VALUES (?, (SELECT id FROM users WHERE email=?), ?, datetime('now'))").run('th-old-photo', `pt-${run}@example.com`, JSON.stringify([{ turn_id: 't1', role: 'user', text: 'صورة قديمة', mode: 'explain', image: { mime: 'image/jpeg', bytes: 1234 } }]));
const old = await get('th-old-photo');
check('an old photo turn loads with its record unchanged', old[0].image.bytes === 1234 && old[0].image.thumb === undefined);
console.log(failed ? `\n${failed} FAILED` : '\nall passed');
process.exit(failed ? 1 : 0);
