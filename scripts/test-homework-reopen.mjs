#!/usr/bin/env node
/* حلّ الواجب لما المحادثة تتفتح تاني: سطر النوع/التقييم مش بيتعرض كنص وبيتحوّل لشريط التقييم.
   محلي بس: DATABASE_URL=file:/tmp/hw.sqlite JWT_SECRET=test-secret-xyz PORT=4188 node server.js &
            BASE=http://127.0.0.1:4188 DB=/tmp/hw.sqlite node scripts/test-homework-reopen.mjs   (محتاج google-chrome) */
import { spawn } from 'node:child_process';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const Database = require('better-sqlite3');
const BASE = process.env.BASE || 'http://127.0.0.1:4188', DB = process.env.DB || '/tmp/hw.sqlite';
if (!/^http:\/\/(127\.0\.0\.1|localhost)(:\d+)?$/.test(BASE)) { console.error('refusing non-local BASE'); process.exit(2); }
const run = Date.now().toString(36);
const reg = await fetch(BASE + '/api/auth/register', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ full_name: 'HW', email: `hw-${run}@example.com`, password: 'Passw0rd!', role: 'student' }) });
const tok = (reg.headers.getSetCookie() || []).map(c => c.split(';')[0]).find(c => c.startsWith('ai_teacher_token='));
const db = new Database(DB);
const uid = db.prepare('SELECT id FROM users WHERE email=?').get(`hw-${run}@example.com`).id;
const mk = (id, mode, text) => db.prepare("INSERT INTO threads (id, user_id, turns_json, updated_at) VALUES (?, ?, ?, datetime('now'))").run(id + run, uid, JSON.stringify([
  { turn_id: 'u1', role: 'user', text: 'حلّي المسألة', mode, image: { mime: 'image/jpeg', bytes: 10, thumb: null } },
  { turn_id: 'a1', role: 'assistant', text, mode, status: 'ok' }]));
mk('th-hw-grade', 'homework', 'النوع: تصحيح | التقييم: 7/10\n\n## ملاحظات\nإجابتك قريبة، راجع الخطوة التانية.');
mk('th-hw-low', 'homework', 'النوع: تصحيح | التقييم: 3/10\n\nمحتاج تراجع القانون.');
mk('th-hw-solve', 'homework', 'النوع: حل\n\n## الحل\nالخطوة الأولى: نكتب المعطيات.');
mk('th-hw-unclear', 'homework', 'النوع: غير واضح\n\nمش قادر أقرا الصورة كويس، ممكن تصوّر الجزء التاني؟');
mk('th-hw-unclear2', 'homework', 'النوع: غير واضح | التقييم: 4/10\n\nالصورة مهزوزة.');
mk('th-hw-unclear3', 'homework', 'النوع: غير واضح صراحةً، الصورة فيها أشكال هندسية بس\n\nممكن تكتب المسألة؟');
mk('th-hw-unclear4', 'homework', 'النوع: غير واضح - مش شايف المعطيات');
mk('th-hw-unknown', 'homework', 'النوع: حاجة تانية خالص\n\nنص الإجابة.');
mk('th-hw-nomarker', 'homework', '## الحل\nمن غير ماركر.');
mk('th-explain', 'explain', 'النوع: حل\n\nشرح عادي بيذكر الكلمة دي في نصه.');
const sleep = (ms) => new Promise(r => setTimeout(r, ms));
let pass = 0, fail = 0; const ok = (c, m, x = '') => { c ? pass++ : (fail++, console.log('FAIL', m, x)); };
const chrome = spawn('google-chrome', ['--headless=new', '--disable-gpu', '--no-sandbox', '--remote-debugging-port=9271', `--user-data-dir=/tmp/hw-${run}`, 'about:blank'], { stdio: 'ignore' });
let url; for (let i = 0; i < 40; i++) { try { const l = await (await fetch('http://127.0.0.1:9271/json/list')).json(); const p = l.find(t => t.type === 'page'); if (p) { url = p.webSocketDebuggerUrl; break; } } catch {} await sleep(250); }
const ws = new WebSocket(url); await new Promise(r => ws.addEventListener('open', r));
let id = 0; const pend = new Map();
ws.addEventListener('message', e => { const m = JSON.parse(e.data); if (m.id && pend.has(m.id)) { pend.get(m.id)(m); pend.delete(m.id); } });
const send = (method, params = {}) => new Promise((res, rej) => { const i = ++id; pend.set(i, m => m.error ? rej(new Error(m.error.message)) : res(m.result)); ws.send(JSON.stringify({ id: i, method, params })); });
const ev = async (x) => { const r = await send('Runtime.evaluate', { expression: x, returnByValue: true, awaitPromise: true }); if (r.exceptionDetails) throw new Error(JSON.stringify(r.exceptionDetails)); return r.result.value; };
await send('Page.enable'); await send('Network.enable');
const [n, v] = tok.split('='); await send('Network.setCookie', { name: n, value: v, domain: '127.0.0.1', path: '/', httpOnly: true });
await send('Emulation.setDeviceMetricsOverride', { width: 364, height: 900, deviceScaleFactor: 1, mobile: true });
const open = async (tid) => { await send('Page.navigate', { url: BASE + '/' }); await sleep(1500); await ev(`localStorage.setItem('aithread-v1','${tid}${run}')`); await send('Page.navigate', { url: BASE + '/' }); await sleep(3800); };
const READ = `(()=>{const a=document.querySelector('.turn.ai .th-answer');const c=a&&a.querySelector('.score-chip');return {text:a?a.innerText:'',chip:c?c.className:'',chipText:c?c.innerText:'',ov:document.documentElement.scrollWidth<=document.documentElement.clientWidth}})()`;
let r;
await open('th-hw-grade'); r = await ev(READ);
ok(!/النوع:/.test(r.text) && /score-mid/.test(r.chip) && /7\/10/.test(r.chipText) && /إجابتك قريبة/.test(r.text) && r.ov, 'graded 7/10: no marker text, mid chip with the score', JSON.stringify(r));
await open('th-hw-low'); r = await ev(READ);
ok(!/النوع:/.test(r.text) && /score-low/.test(r.chip) && /3\/10/.test(r.chipText), 'graded 3/10: low chip', JSON.stringify(r));
await open('th-hw-solve'); r = await ev(READ);
ok(!/النوع:/.test(r.text) && /score-good/.test(r.chip) && /خطوة بخطوة/.test(r.chipText) && /الخطوة الأولى/.test(r.text), 'solved: chip says solved step by step, steps text kept', JSON.stringify(r));
await send('Page.captureScreenshot', { format: 'png' }).then(s => (require('node:fs')).writeFileSync('/tmp/homework-reopen-364.png', Buffer.from(s.data, 'base64')));
await open('th-hw-unclear'); r = await ev(READ);
ok(!/النوع:/.test(r.text) && !/غير واضح/.test(r.text) && r.chip === '' && /مش قادر أقرا/.test(r.text), 'unclear photo: marker line hidden, no chip, the question to the student stays', JSON.stringify(r));
await open('th-hw-unclear2'); r = await ev(READ);
ok(!/النوع:/.test(r.text) && r.chip === '' && /مهزوزة/.test(r.text), 'unclear type never makes a score chip even if a score is attached', JSON.stringify(r));
await open('th-hw-unclear3'); r = await ev(READ);
ok(!/النوع:/.test(r.text) && r.chip === '' && /الصورة فيها أشكال هندسية بس/.test(r.text) && /ممكن تكتب المسألة/.test(r.text) && !/^\s*غير واضح/.test(r.text), 'unclear followed by words on the same line: marker gone, the words stay, no chip', JSON.stringify(r));
await open('th-hw-unclear4'); r = await ev(READ);
ok(!/النوع:/.test(r.text) && r.chip === '' && /مش شايف المعطيات/.test(r.text), 'unclear with a dash and words on the same line', JSON.stringify(r));
await open('th-hw-unknown'); r = await ev(READ);
ok(!/النوع:/.test(r.text) && r.chip === '' && /نص الإجابة/.test(r.text), 'unknown type word: marker line removed, no chip', JSON.stringify(r));
await open('th-hw-nomarker'); r = await ev(READ);
ok(r.chip === '' && /من غير ماركر/.test(r.text), 'homework turn without a marker renders as before, no chip', JSON.stringify(r));
await open('th-explain'); r = await ev(READ);
ok(r.chip === '' && /النوع: حل/.test(r.text), 'a non-homework turn is untouched even if its text looks like a marker', JSON.stringify(r));
console.log(`homework-reopen: ${pass} pass, ${fail} fail`);
ws.close(); chrome.kill(); process.exit(fail ? 1 : 0);
