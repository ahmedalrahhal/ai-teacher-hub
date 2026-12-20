// أداة تحقق محلية: بتفتح Chrome بعيد وتتحكم فيه عبر CDP
const { spawn } = require('child_process');
const fs = require('fs');

const PORT = 9333;

function sleep(ms) { return new Promise(r => setTimeout(r, ms)); }

async function launch() {
  const proc = spawn('google-chrome', [
    '--headless=new', '--no-sandbox', '--disable-gpu', '--hide-scrollbars',
    '--disable-dev-shm-usage', '--mute-audio',
    '--remote-debugging-port=' + PORT,
    '--user-data-dir=/tmp/cdp-profile',
    'about:blank'
  ], { stdio: 'ignore' });
  for (let i = 0; i < 60; i++) {
    await sleep(200);
    try {
      const r = await fetch('http://127.0.0.1:' + PORT + '/json/version');
      if (r.ok) return proc;
    } catch (e) {}
  }
  throw new Error('chrome did not start');
}

async function target() {
  const list = await (await fetch('http://127.0.0.1:' + PORT + '/json/list')).json();
  const page = list.find(t => t.type === 'page');
  return page.webSocketDebuggerUrl;
}

function connect(url) {
  const ws = new WebSocket(url);
  let id = 0;
  const pending = new Map();
  const events = [];
  ws.addEventListener('message', ev => {
    const msg = JSON.parse(ev.data);
    if (msg.id && pending.has(msg.id)) {
      const { resolve, reject } = pending.get(msg.id);
      pending.delete(msg.id);
      if (msg.error) reject(new Error(JSON.stringify(msg.error)));
      else resolve(msg.result);
    } else if (msg.method) {
      events.push(msg);
    }
  });
  const ready = new Promise((res, rej) => {
    ws.addEventListener('open', res);
    ws.addEventListener('error', rej);
  });
  function send(method, params) {
    return new Promise((resolve, reject) => {
      const mid = ++id;
      pending.set(mid, { resolve, reject });
      ws.send(JSON.stringify({ id: mid, method, params: params || {} }));
    });
  }
  return { ready, send, events, close: () => ws.close() };
}

async function boot(opts = {}) {
  const width = opts.width || 1440;
  const height = opts.height || 900;
  const url = opts.url;
  const client = connect(await target());
  await client.ready;
  await client.send('Page.enable');
  await client.send('Runtime.enable');
  await client.send('Emulation.setDeviceMetricsOverride', {
    width, height, deviceScaleFactor: 1, mobile: width < 700
  });
  if (url) await go(client, url);
  return client;
}

async function go(client, url) {
  await client.send('Page.navigate', { url });
  await sleep(1200);
}

async function evalJs(client, expr) {
  const r = await client.send('Runtime.evaluate', {
    expression: '(function(){' + expr + '})()',
    returnByValue: true, awaitPromise: true
  });
  if (r.exceptionDetails) throw new Error(r.exceptionDetails.text + ' ' + (r.exceptionDetails.exception && r.exceptionDetails.exception.description || ''));
  return r.result.value;
}

async function shot(client, path, opts = {}) {
  let params = { format: 'png' };
  if (opts.full) {
    const m = await client.send('Page.getLayoutMetrics');
    const h = Math.ceil(m.cssContentSize.height);
    const w = Math.ceil(m.cssContentSize.width);
    params = { format: 'png', captureBeyondViewport: true, clip: { x: 0, y: 0, width: w, height: Math.min(h, 1600), scale: 1 } };
  }
  const r = await client.send('Page.captureScreenshot', params);
  fs.writeFileSync(path, Buffer.from(r.data, 'base64'));
  return path;
}

/** ياخد الصفحة كلها شرايح بارتفاع الشاشة، من غير تصغير */
async function shotSlices(client, prefix, max) {
  const m = await client.send('Page.getLayoutMetrics');
  const h = Math.ceil(m.cssContentSize.height);
  const vh = m.cssLayoutViewport.clientHeight;
  const n = Math.min(max || 8, Math.ceil(h / vh));
  const out = [];
  for (let i = 0; i < n; i++) {
    const y = i * vh;
    await client.send('Runtime.evaluate', { expression: 'window.scrollTo(0,' + y + ')' });
    await sleep(320);
    const p = prefix + '-' + (i + 1) + '.png';
    const r = await client.send('Page.captureScreenshot', { format: 'png' });
    fs.writeFileSync(p, Buffer.from(r.data, 'base64'));
    out.push(p);
  }
  await client.send('Runtime.evaluate', { expression: 'window.scrollTo(0,0)' });
  return out;
}

async function click(client, selector) {
  return evalJs(client, 'var el=document.querySelector(' + JSON.stringify(selector) + '); if(!el) return "missing"; el.click(); return "ok";');
}

module.exports = { launch, boot, go, evalJs, shot, shotSlices, click, sleep, PORT };
