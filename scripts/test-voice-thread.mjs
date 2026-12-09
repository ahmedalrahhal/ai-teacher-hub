#!/usr/bin/env node
/* المحادثة الصوتية في نفس الخيط: بتتحفظ، بتظهر في السطح، بتتملا من الخيط بعد إعادة التحميل، و"جديدة" بتبدأ خيط جديد.
   محلي بس: DATABASE_URL=file:/tmp/vc.sqlite JWT_SECRET=test-secret-xyz PORT=4191 node --import ./scripts/stub-groq.mjs server.js & (GROQ_API_KEY=x OPENROUTER_API_KEY=x)
            BASE=http://127.0.0.1:4191 DB=/tmp/vc.sqlite node scripts/test-voice-thread.mjs   (محتاج google-chrome) */
import { spawn } from 'node:child_process';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const Database = require('better-sqlite3');
const BASE = process.env.BASE || 'http://127.0.0.1:4191', DB = process.env.DB || '/tmp/vc.sqlite';
if (!/^http:\/\/(127\.0\.0\.1|localhost)(:\d+)?$/.test(BASE)) { console.error('refusing non-local BASE'); process.exit(2); }
const run = Date.now().toString(36);
const reg = await fetch(BASE + '/api/auth/register', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ full_name: 'HW', email: `vc-${run}@example.com`, password: 'Passw0rd!', role: 'student' }) });
const tok = (reg.headers.getSetCookie() || []).map(c => c.split(';')[0]).find(c => c.startsWith('ai_teacher_token='));
const db = new Database(DB);
const uid = db.prepare('SELECT id FROM users WHERE email=?').get(`vc-${run}@example.com`).id;
db.prepare("INSERT INTO threads (id, user_id, turns_json, updated_at) VALUES (?, ?, ?, datetime('now'))").run('th-v'+run, uid, JSON.stringify([
  { turn_id: 'u1', role: 'user', text: 'سؤال مكتوب عادي', mode: 'explain' },
  { turn_id: 'a1', role: 'assistant', text: 'إجابة مكتوبة عادي', mode: 'explain', status: 'ok' },
  { turn_id: 'u2', role: 'user', text: 'سؤال بالصوت قديم', mode: 'voice' },
  { turn_id: 'a2', role: 'assistant', text: 'رد صوتي قديم', mode: 'voice', status: 'ok' }]));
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
const open = async () => { await send('Page.navigate', { url: BASE + '/' }); await sleep(1500); await ev(`localStorage.setItem('aithread-v1','th-v${run}')`); await send('Page.navigate', { url: BASE + '/' }); await sleep(3800); };
const bubbles = `[...document.querySelectorAll('#voiceMessages .voice-bubble')].map(b=>b.className.replace('voice-bubble ','')+':'+b.textContent)`;
await open();
ok(await ev('typeof window.__openVoiceChat==="function" && !!(window.SpeechRecognition||window.webkitSpeechRecognition)'), 'voice is supported in this browser');
await ev('window.__openVoiceChat()'); await sleep(1200);
let b = await ev(bubbles);
ok(b.length === 2 && /سؤال بالصوت قديم/.test(b[0]) && /رد صوتي قديم/.test(b[1]) && !b.join('').includes('مكتوب'), 'panel seeded from the thread: only the voice turns', JSON.stringify(b));
await send('Page.captureScreenshot', { format: 'png' }).then(x => (require('node:fs')).writeFileSync('/tmp/voice-seed-364.png', Buffer.from(x.data, 'base64')));
// إرسال صوتي: لازم يتحفظ في الخيط ويظهر في السطح من غير إعادة تحميل
const sendRes = await ev(`(async()=>{ if(typeof sendVoiceMessage!=='function') return 'no-fn'; await sendVoiceMessage('ازاي احسب المساحة'); return 'ok'; })()`);
ok(sendRes === 'ok', 'sendVoiceMessage is callable', sendRes);
await sleep(1500);
const thr = await (await fetch(BASE + '/api/thread/th-v' + run, { headers: { cookie: tok } })).json();
const vt = (thr.turns || []).filter(t => t.mode === 'voice');
ok(vt.length === 4 && vt[2].text === 'ازاي احسب المساحة' && vt[3].role === 'assistant' && vt[3].text.length > 0, 'the new voice turn is stored in the same thread as 2 more turns', JSON.stringify(vt.map(t => t.role + ':' + (t.text || '').slice(0, 20))));
ok((await ev(`document.querySelector('.th-list, #responseBody')?.innerText||document.body.innerText`)).includes('ازاي احسب المساحة'), 'the new voice turn also appears on the ask surface without a reload');
await open(); await ev('window.__openVoiceChat()'); await sleep(1200);
b = await ev(bubbles);
ok(b.length === 4 && /ازاي احسب المساحة/.test(b[2]), 'after a reload the panel still has all 4 voice bubbles', JSON.stringify(b));
await ev(`document.getElementById('voiceResetBtn').click()`); await sleep(1500);
b = await ev(bubbles); const nid = await ev('window.__threadId');
ok(b.length === 0 && nid && nid !== 'th-v' + run, 'new conversation: empty panel and a different thread', nid);
ok(await ev('document.documentElement.scrollWidth<=document.documentElement.clientWidth'), 'no horizontal overflow at 364');
console.log(`voice-thread: ${pass} pass, ${fail} fail`);
ws.close(); chrome.kill(); process.exit(fail ? 1 : 0);
