#!/usr/bin/env node
/* الصورة في المحادثة في المتصفح: ارفع صورة، اسأل، reload، المصغّرة ترجع؛ ودور قديم من غير مصغّرة يقول «الصورة مش محفوظة».
   محلي بس: سيرفر test-photo-thread (4184) + google-chrome + PHOTO=/path.jpg + DB. */
import { spawn } from 'node:child_process';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const Database = require('better-sqlite3');
const BASE = process.env.BASE || 'http://127.0.0.1:4184', DB = process.env.DB || '/tmp/pt.sqlite', PHOTO = process.env.PHOTO || '/tmp/photo.jpg';
if (!/^http:\/\/(127\.0\.0\.1|localhost)(:\d+)?$/.test(BASE)) { console.error('refusing non-local BASE'); process.exit(2); }
const run = Date.now().toString(36);
const reg = await fetch(BASE + '/api/auth/register', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ full_name: 'UI P', email: `pui-${run}@example.com`, password: 'Passw0rd!', role: 'student' }) });
const tok = (reg.headers.getSetCookie() || []).map(c => c.split(';')[0]).find(c => c.startsWith('ai_teacher_token='));
const sleep = (ms) => new Promise(r => setTimeout(r, ms));
let pass = 0, fail = 0; const ok = (c, m, x = '') => { c ? pass++ : (fail++, console.log('FAIL', m, x)); };
const chrome = spawn('google-chrome', ['--headless=new', '--disable-gpu', '--no-sandbox', '--remote-debugging-port=9241', `--user-data-dir=/tmp/pui-${run}`, 'about:blank'], { stdio: 'ignore' });
let url; for (let i = 0; i < 40; i++) { try { const l = await (await fetch('http://127.0.0.1:9241/json/list')).json(); const p = l.find(t => t.type === 'page'); if (p) { url = p.webSocketDebuggerUrl; break; } } catch {} await sleep(250); }
const ws = new WebSocket(url); await new Promise(r => ws.addEventListener('open', r));
let id = 0; const pend = new Map();
ws.addEventListener('message', e => { const m = JSON.parse(e.data); if (m.id && pend.has(m.id)) { pend.get(m.id)(m); pend.delete(m.id); } });
const send = (method, params = {}) => new Promise((res, rej) => { const i = ++id; pend.set(i, m => m.error ? rej(new Error(m.error.message)) : res(m.result)); ws.send(JSON.stringify({ id: i, method, params })); });
const ev = async (x) => { const r = await send('Runtime.evaluate', { expression: x, returnByValue: true, awaitPromise: true }); if (r.exceptionDetails) throw new Error(JSON.stringify(r.exceptionDetails)); return r.result.value; };
const load = async () => { await send('Page.navigate', { url: BASE + '/' }); await sleep(3800); };
await send('Page.enable'); await send('Network.enable'); await send('DOM.enable');
const [n, v] = tok.split('='); await send('Network.setCookie', { name: n, value: v, domain: '127.0.0.1', path: '/', httpOnly: true });
await send('Emulation.setDeviceMetricsOverride', { width: 364, height: 900, deviceScaleFactor: 1, mobile: true });
await load();
const doc = await send('DOM.getDocument', {}); const inp = await send('DOM.querySelector', { nodeId: doc.root.nodeId, selector: '#imageInput' });
await send('DOM.setFileInputFiles', { files: [PHOTO], nodeId: inp.nodeId });
await sleep(1500);
const th = await ev('selectedThumb');
ok(typeof th === 'string' && th.startsWith('data:image/jpeg;base64,') && th.length <= 20000, 'thumbnail is made in the browser and is under 20KB', th ? String(th.length) : 'null');
await ev(`(()=>{const q=document.getElementById('questionInput');q.value='اختبرني في الصورة';q.dispatchEvent(new Event('input',{bubbles:true}));document.querySelector('[data-mode="quiz"]').click();document.getElementById('threadSend').click();return 1})()`);
await sleep(2500);
const tid = await ev(`localStorage.getItem('aithread-v1')`);
const turns = await (await fetch(BASE + '/api/thread/' + tid, { headers: { cookie: tok } })).json();
ok(turns.turns[0].image && turns.turns[0].image.thumb === th, 'the server stored the same thumbnail');
await load();
const R = `(()=>{const i=document.querySelector('.turn.user .th-photo-bubble');return {has:!!i,loaded:!!(i&&i.naturalWidth>0),w:i?i.getBoundingClientRect().width:0,miss:document.querySelectorAll('.th-photo-missing').length,ov:document.documentElement.scrollWidth<=document.documentElement.clientWidth}})()`;
let r = await ev(R);
ok(r.has && r.loaded && r.miss === 0 && r.ov, 'after reload the photo shows in the question', JSON.stringify(r));
// دور قديم (قبل المصغّرة): بيقول الحقيقة
const db = new Database(DB);
const uid = db.prepare('SELECT id FROM users WHERE email=?').get(`pui-${run}@example.com`).id;
db.prepare("INSERT INTO threads (id, user_id, turns_json, updated_at) VALUES (?, ?, ?, datetime('now'))").run('th-oldp-' + run, uid, JSON.stringify([{ turn_id: 't1', role: 'user', text: 'سؤال بصورة قديم', mode: 'explain', image: { mime: 'image/jpeg', bytes: 5000 } }, { turn_id: 't2', role: 'assistant', text: 'إجابة', mode: 'explain' }]));
await ev(`localStorage.setItem('aithread-v1','th-oldp-${run}')`); await load();
r = await ev(R);
ok(!r.has && r.miss === 1 && r.ov, 'an old photo turn says الصورة مش محفوظة instead of showing nothing', JSON.stringify(r));
await ev(`document.querySelector('.th-photo-missing').scrollIntoView({block:'center'})`); await sleep(300);
const shot = await send('Page.captureScreenshot', { format: 'png' }); (await import('node:fs')).writeFileSync('/tmp/photo-missing-364.png', Buffer.from(shot.data, 'base64'));
console.log(`photo-ui: ${pass} pass, ${fail} fail`);
ws.close(); chrome.kill(); process.exit(fail ? 1 : 0);
