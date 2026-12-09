// إعدادات سهولة الوصول على الحساب: السيرفر ثم جهازين في المتصفح. محلي بس:
//   DATABASE_URL=file:/tmp/st.sqlite JWT_SECRET=test-secret-xyz PORT=4186 node server.js &
//   BASE=http://127.0.0.1:4186 node scripts/test-settings.mjs   (محتاج google-chrome)
import { spawn } from 'node:child_process';
const BASE = process.env.BASE || 'http://127.0.0.1:4186';
if (!/^http:\/\/(127\.0\.0\.1|localhost)(:\d+)?$/.test(BASE)) { console.error('refusing non-local BASE'); process.exit(2); }
let pass = 0, fail = 0; const ok = (c, m, x = '') => { c ? pass++ : (fail++, console.log('FAIL', m, x)); };
const J = { 'content-type': 'application/json' };
const run = Date.now().toString(36);
async function reg(tag) {
  const r = await fetch(BASE + '/api/auth/register', { method: 'POST', headers: J, body: JSON.stringify({ full_name: 'S ' + tag, email: `st-${tag}-${run}@example.com`, password: 'Passw0rd!', role: 'student' }) });
  return (r.headers.getSetCookie() || []).map(c => c.split(';')[0]).find(c => c.startsWith('ai_teacher_token='));
}
const a = await reg('a'), b = await reg('b');
const put = (cookie, body) => fetch(BASE + '/api/settings', { method: 'PUT', headers: { ...J, ...(cookie ? { cookie } : {}) }, body: JSON.stringify(body) });
const get = async (cookie) => (await fetch(BASE + '/api/settings', { headers: cookie ? { cookie } : {} })).json();
// ── السيرفر
let g = await get(null);
ok(g.logged_in === false && g.a11y === null, 'guest reads logged_in false');
ok((await put(null, { a11y: { contrast: true } })).status === 401, 'guest cannot save');
g = await get(a); ok(g.logged_in === true && g.a11y === null, 'new account has no saved settings');
let r = await put(a, { a11y: { fontLevel: 2, contrast: true, speed: 'fast', manualVoiceURI: 'v1', evil: 'x' } });
ok(r.status === 200, 'valid settings save');
g = await get(a); ok(g.a11y.fontLevel === 2 && g.a11y.contrast === true && g.a11y.speed === 'fast' && g.a11y.manualVoiceURI === 'v1' && g.a11y.evil === undefined, 'saved settings come back, unknown key dropped', JSON.stringify(g));
ok((await get(b)).a11y === null, 'another account does not see them');
for (const [n, body] of Object.entries({ 'fontLevel 3': { fontLevel: 3 }, 'fontLevel string': { fontLevel: '1' }, 'speed bad': { speed: 'turbo' }, 'bool as string': { master: 'yes' }, 'array': [], 'long voice': { manualVoiceURI: 'x'.repeat(201) } })) {
  ok((await put(a, { a11y: body })).status === 400, 'rejects ' + n);
}
ok((await put(a, {})).status === 400, 'rejects a missing a11y object');
ok((await get(a)).a11y.fontLevel === 2, 'rejected saves changed nothing');
ok((await put(a, { a11y: {} })).status === 200 && Object.keys((await get(a)).a11y).length === 0, 'reset saves an empty object');
// الصفحة ما تقولش إن الإعدادات للجهاز بس
const pageHtml = await (await fetch(BASE + '/accessibility.html')).text();
ok(!/على الجهاز نفسه|الجهاز ده بس، ومش مربوطة|مش مربوطة بحساب/.test(pageHtml) && /بحسابك/.test(pageHtml), 'accessibility page no longer says settings are device-only');
// ── المتصفح
const [n, v] = a.split('=');
let port = 9251;
async function session(cookie) {
  const p = port++;
  const chrome = spawn('google-chrome', ['--headless=new', '--disable-gpu', '--no-sandbox', `--remote-debugging-port=${p}`, `--user-data-dir=/tmp/st-${p}-${run}`, 'about:blank'], { stdio: 'ignore' });
  const sleep = (ms) => new Promise(r => setTimeout(r, ms));
  let url; for (let i = 0; i < 40; i++) { try { const l = await (await fetch(`http://127.0.0.1:${p}/json/list`)).json(); const pg = l.find(t => t.type === 'page'); if (pg) { url = pg.webSocketDebuggerUrl; break; } } catch {} await sleep(250); }
  const ws = new WebSocket(url); await new Promise(r => ws.addEventListener('open', r));
  let id = 0; const pend = new Map();
  ws.addEventListener('message', e => { const m = JSON.parse(e.data); if (m.id && pend.has(m.id)) { pend.get(m.id)(m); pend.delete(m.id); } });
  const send = (method, params = {}) => new Promise((res, rej) => { const i = ++id; pend.set(i, m => m.error ? rej(new Error(m.error.message)) : res(m.result)); ws.send(JSON.stringify({ id: i, method, params })); });
  await send('Page.enable'); await send('Network.enable');
  if (cookie) await send('Network.setCookie', { name: n, value: cookie.split('=')[1], domain: '127.0.0.1', path: '/', httpOnly: true });
  await send('Emulation.setDeviceMetricsOverride', { width: 364, height: 900, deviceScaleFactor: 1, mobile: true });
  return {
    load: async (path = '/') => { await send('Page.navigate', { url: BASE + path }); await sleep(3500); },
    ev: async (x) => { const r = await send('Runtime.evaluate', { expression: x, returnByValue: true, awaitPromise: true }); if (r.exceptionDetails) throw new Error(JSON.stringify(r.exceptionDetails)); return r.result.value; },
    sleep, close: () => { ws.close(); chrome.kill(); }
  };
}
const CLS = `[...document.documentElement.classList].filter(c=>c.startsWith('a11y-')).sort().join()`;
const phone = await session(a), laptop = await session(a);
await phone.load(); await laptop.load();
await laptop.ev(`a11yState.fontLevel=2;a11yState.contrast=true;applyA11yState();saveA11yState();1`);
await laptop.sleep(1500);
ok((await get(a)).a11y.fontLevel === 2, 'a change on the laptop reaches the account');
await phone.load();
let cls = await phone.ev(CLS);
ok(/a11y-font-xl/.test(cls) && /a11y-contrast/.test(cls), 'the phone opens with the laptop settings applied', cls);
ok(await phone.ev(`localStorage.getItem('aiTeacherA11yDirty')`) === null, 'no dirty flag left after a clean sync');
await phone.load('/accessibility.html');
cls = await phone.ev(CLS);
ok(/a11y-font-xl/.test(cls) && await phone.ev(`document.getElementById('seg-font').querySelector('[aria-pressed=true]').getAttribute('data-v')`) === '2', 'the accessibility page shows the same settings, control included', cls);
await phone.ev(`document.getElementById('accReset').click();1`); await phone.sleep(1500);
ok(Object.keys((await get(a)).a11y).length === 0, 'reset on the accessibility page reaches the account');
await laptop.load(); cls = await laptop.ev(CLS);
ok(!/a11y-font|a11y-contrast/.test(cls) && await laptop.ev(`a11yState.fontLevel`) === 0, 'the laptop picks the reset up on its next load', cls);
// تعديل على الجهاز ده أقوى من اللي على الحساب (offline/ضيف ثم دخول)
const third = await session(a);
await third.load();
await third.ev(`localStorage.setItem('aiTeacherA11ySettings',JSON.stringify({grayscale:true}));localStorage.setItem('aiTeacherA11yDirty','1');1`);
await third.load();
ok((await get(a)).a11y.grayscale === true, 'a change made on this device while it could not save wins and is uploaded');
// ضيف: بيشتغل زي الأول من غير أخطاء
const guest = await session(null);
await guest.load();
await guest.ev(`a11yState.dyslexia=true;applyA11yState();saveA11yState();1`); await guest.sleep(1500);
ok(/a11y-dyslexia/.test(await guest.ev(CLS)) && await guest.ev(`JSON.parse(localStorage.getItem('aiTeacherA11ySettings')).dyslexia`) === true, 'a guest still gets local settings');
for (const s of [phone, laptop, third, guest]) s.close();
console.log(`settings: ${pass} pass, ${fail} fail`);
process.exit(fail ? 1 : 0);
