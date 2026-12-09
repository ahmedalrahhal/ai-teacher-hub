#!/usr/bin/env node
/* الاختبار جوّه المحادثة في المتصفح: اتسأل، اتجاوب نصه، reload، اتصحح، reload، وجهاز تاني.
   محلي بس: نفس سيرفر test-quiz-thread (على 4183) + google-chrome. */
import { spawn } from 'node:child_process';
const BASE = process.env.BASE || 'http://127.0.0.1:4183';
if (!/^http:\/\/(127\.0\.0\.1|localhost)(:\d+)?$/.test(BASE)) { console.error('refusing non-local BASE'); process.exit(2); }
const run = Date.now().toString(36);
const reg = await fetch(BASE + '/api/auth/register', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ full_name: 'UI Q', email: `qui-${run}@example.com`, password: 'Passw0rd!', role: 'student' }) });
const tok = (reg.headers.getSetCookie() || []).map(c => c.split(';')[0]).find(c => c.startsWith('ai_teacher_token='));
const sleep = (ms) => new Promise(r => setTimeout(r, ms));
let pass = 0, fail = 0; const ok = (c, m, x = '') => { c ? pass++ : (fail++, console.log('FAIL', m, x)); };
async function session(port, width) {
  const chrome = spawn('google-chrome', ['--headless=new', '--disable-gpu', '--no-sandbox', `--remote-debugging-port=${port}`, `--user-data-dir=/tmp/qui-${port}-${run}`, 'about:blank'], { stdio: 'ignore' });
  let url; for (let i = 0; i < 40; i++) { try { const l = await (await fetch(`http://127.0.0.1:${port}/json/list`)).json(); const p = l.find(t => t.type === 'page'); if (p) { url = p.webSocketDebuggerUrl; break; } } catch {} await sleep(250); }
  const ws = new WebSocket(url); await new Promise(r => ws.addEventListener('open', r));
  let id = 0; const pend = new Map();
  ws.addEventListener('message', e => { const m = JSON.parse(e.data); if (m.id && pend.has(m.id)) { pend.get(m.id)(m); pend.delete(m.id); } });
  const send = (method, params = {}) => new Promise((res, rej) => { const i = ++id; pend.set(i, m => m.error ? rej(new Error(m.error.message)) : res(m.result)); ws.send(JSON.stringify({ id: i, method, params })); });
  await send('Page.enable'); await send('Network.enable');
  const [n, v] = tok.split('=');
  await send('Network.setCookie', { name: n, value: v, domain: '127.0.0.1', path: '/', httpOnly: true });
  await send('Emulation.setDeviceMetricsOverride', { width, height: 900, deviceScaleFactor: 1, mobile: width < 700 });
  return {
    load: async () => { await send('Page.navigate', { url: BASE + '/' }); await sleep(1800); },
    ev: async (x) => { const r = await send('Runtime.evaluate', { expression: x, returnByValue: true, awaitPromise: true }); if (r.exceptionDetails) throw new Error(JSON.stringify(r.exceptionDetails)); return r.result.value; },
    shot: async (f) => { const r = await send('Page.captureScreenshot', { format: 'png' }); (await import('node:fs')).writeFileSync(f, Buffer.from(r.data, 'base64')); },
    close: () => { ws.close(); chrome.kill(); }
  };
}
const READ = `(()=>{const w=[...document.querySelectorAll('#threadList .quiz-wrap, .quiz-wrap')];return {n:w.length,checked:[...document.querySelectorAll('.quiz-wrap input:checked')].map(i=>i.dataset.q+':'+i.value).join(),graded:!!document.querySelector('.quiz-submit-btn:disabled'),result:(document.querySelector('.quiz-result')||{}).textContent||'',exp:document.querySelectorAll('.quiz-explanation:not(.hidden)').length,inThread:!!document.querySelector('.turn.ai .quiz-wrap'),tid:localStorage.getItem('aithread-v1')}})()`;
const A = await session(9231, 364);
await A.load();
await A.ev(`(()=>{const q=document.getElementById('questionInput');q.value='اختبرني في الضوء';q.dispatchEvent(new Event('input',{bubbles:true}));document.querySelector('[data-mode="quiz"]').click();return 1})()`);
await A.ev(`(()=>{document.getElementById('threadSend').click();return 1})()`);
await sleep(2500);
let r = await A.ev(READ);
ok(r.n === 1 && r.inThread, 'quiz is drawn inside the conversation', JSON.stringify(r));
await A.ev(`document.querySelector('.quiz-wrap input[data-q="0"][value="3"]').click();document.querySelector('.quiz-wrap input[data-q="1"][value="0"]').click();`);
await sleep(600);
await A.load(); r = await A.ev(READ);
ok(r.n === 1 && r.checked === '0:3,1:0' && !r.graded, 'half-answered quiz survives reload', JSON.stringify(r));
await A.ev(`document.querySelector('.quiz-wrap input[data-q="2"][value="0"]').click();document.querySelector('.quiz-submit-btn').click();`);
await sleep(700);
await A.load(); r = await A.ev(READ);
ok(r.n === 1 && r.graded && r.exp === 3 && /2\/3/.test(r.result), 'graded result survives reload', JSON.stringify(r));
await sleep(3500); await A.ev("document.querySelector('.quiz-wrap').scrollIntoView({block:'start'});window.scrollBy(0,-90)"); await sleep(400); await A.shot('/tmp/quiz-thread-364.png');
const tid = r.tid; A.close();
const B = await session(9232, 364);   /* جهاز تاني: من غير أي localStorage، بيفتح نفس المحادثة */
await B.load(); await B.ev(`localStorage.setItem('aithread-v1',${JSON.stringify(tid)})`); await B.load();
r = await B.ev(READ);
ok(r.n === 1 && r.graded && r.exp === 3 && /2\/3/.test(r.result), 'second device opens the same graded quiz', JSON.stringify(r));
const ov = await B.ev('document.documentElement.scrollWidth<=document.documentElement.clientWidth');
ok(ov, 'no horizontal overflow at 364');
B.close();
console.log(`quiz-ui: ${pass} pass, ${fail} fail`);
process.exit(fail ? 1 : 0);
