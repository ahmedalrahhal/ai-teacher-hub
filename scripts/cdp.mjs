/**
 * cdp.mjs — عميل صغير لبروتوكول Chrome DevTools، من غير أي مكتبة.
 *
 * بيشغّل Chrome بلا واجهة ويوصل له على WebSocket عشان نفحص الصفحة بمتصفح حقيقي:
 * تقييم JS، ضغطات كيبورد حقيقية، وسكرين شوت. مستخدم في scripts/a11y-audit.mjs
 * وscripts/a11y-states.mjs. محلي بس، ومش بيتقدّم للمتصفح.
 */
import { spawn } from 'node:child_process';
import { writeFileSync } from 'node:fs';

export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

export async function launch({ width = 364, height = 0, port } = {}) {
  const p = port || 9400 + Math.floor(Math.random() * 500);
  const chrome = spawn('google-chrome', [
    '--headless=new', '--disable-gpu', '--no-sandbox', '--hide-scrollbars', '--mute-audio',
    '--force-device-scale-factor=1', '--disable-features=Translate',
    `--remote-debugging-port=${p}`, `--user-data-dir=/tmp/cdp-${p}-${Date.now()}`, 'about:blank',
  ], { stdio: 'ignore' });

  let wsUrl;
  for (let i = 0; i < 80; i++) {
    try {
      const list = await (await fetch(`http://127.0.0.1:${p}/json/list`)).json();
      const page = list.find((t) => t.type === 'page');
      if (page) { wsUrl = page.webSocketDebuggerUrl; break; }
    } catch {}
    await sleep(250);
  }
  if (!wsUrl) { chrome.kill(); throw new Error('chrome did not come up'); }

  const ws = new WebSocket(wsUrl);
  await new Promise((r) => ws.addEventListener('open', r));
  let seq = 0;
  const pending = new Map();
  ws.addEventListener('message', (e) => {
    const m = JSON.parse(e.data);
    if (m.id && pending.has(m.id)) { pending.get(m.id)(m); pending.delete(m.id); }
  });
  const send = (method, params = {}) => new Promise((res, rej) => {
    const id = ++seq;
    pending.set(id, (m) => (m.error ? rej(new Error(`${method}: ${m.error.message}`)) : res(m.result)));
    ws.send(JSON.stringify({ id, method, params }));
  });
  const ev = async (expression) => {
    const r = await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true });
    if (r.exceptionDetails) throw new Error(JSON.stringify(r.exceptionDetails.exception || r.exceptionDetails));
    return r.result.value;
  };

  await send('Page.enable');
  await send('Runtime.enable');
  await send('Emulation.setDeviceMetricsOverride', {
    width, height: height || (width < 600 ? 780 : 900), deviceScaleFactor: 1, mobile: width < 600,
  });

  return {
    send, ev, sleep,
    goto: async (url, wait = 3000) => { await send('Page.navigate', { url }); await sleep(wait); },
    shot: async (file) => {
      const s = await send('Page.captureScreenshot', { format: 'png' });
      writeFileSync(file, Buffer.from(s.data, 'base64'));
      return file;
    },
    /** ضغطة كيبورد حقيقية على الصفحة */
    key: async (key, code = key, vk = 0) => {
      const base = { key, code, windowsVirtualKeyCode: vk, nativeVirtualKeyCode: vk };
      await send('Input.dispatchKeyEvent', { type: 'rawKeyDown', ...base });
      await send('Input.dispatchKeyEvent', { type: 'keyUp', ...base });
      await sleep(90);
    },
    close: () => { try { ws.close(); } catch {} chrome.kill(); },
  };
}
