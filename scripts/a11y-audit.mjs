#!/usr/bin/env node
/**
 * a11y-audit.mjs — فحص سهولة الوصول في متصفح حقيقي.
 *
 * بيحمّل الصفحة في Chrome بلا واجهة، بيشغّل axe-core (WCAG 2.1 AA + 2.2 AA + best practice)،
 * وبعدها بيمشي على ترتيب التركيز بالكيبورد ويسجّل كل عنصر بياخد التركيز وشكل حلقة التركيز
 * اللي عليه فعلاً (computed style، مش النية في الـCSS)، وبيحفظ سكرين شوت.
 *
 * محلي بس. axe-core مش في المشروع: حمّله مرة واحدة وحدد مساره.
 *   curl -o /tmp/axe.min.js https://cdn.jsdelivr.net/npm/axe-core@4.10.2/axe.min.js
 *   BASE=http://127.0.0.1:4195 AXE=/tmp/axe.min.js node scripts/a11y-audit.mjs / 364 /tmp/shot.png
 *
 * الخروج: 0 لو مفيش انتهاكات، 1 لو فيه. الطباعة JSON عشان تتقارن قبل/بعد.
 */
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { spawn } from 'node:child_process';

const [, , pathArg = '/', widthArg = '364', shotArg = '', tabsArg = '14'] = process.argv;
const BASE = process.env.BASE || 'http://127.0.0.1:4195';
const AXE = process.env.AXE || '/tmp/axe.min.js';
const width = parseInt(widthArg, 10) || 364;
const tabs = parseInt(tabsArg, 10) || 14;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

if (!/^http:\/\/(127\.0\.0\.1|localhost)(:\d+)?$/.test(BASE)) {
  console.error('refusing non-local BASE');
  process.exit(2);
}
if (!existsSync(AXE)) {
  console.error(`axe-core not found at ${AXE}. Download it: curl -o /tmp/axe.min.js https://cdn.jsdelivr.net/npm/axe-core@4.10.2/axe.min.js`);
  process.exit(2);
}

const port = 9400 + Math.floor(Math.random() * 400);
const profile = `/tmp/a11y-prof-${port}-${Date.now()}`;
const chrome = spawn('google-chrome', [
  '--headless=new', '--disable-gpu', '--no-sandbox', '--hide-scrollbars', '--mute-audio',
  `--remote-debugging-port=${port}`, `--user-data-dir=${profile}`, 'about:blank',
], { stdio: 'ignore' });

let wsUrl;
for (let i = 0; i < 60; i++) {
  try {
    const list = await (await fetch(`http://127.0.0.1:${port}/json/list`)).json();
    const page = list.find((t) => t.type === 'page');
    if (page) { wsUrl = page.webSocketDebuggerUrl; break; }
  } catch {}
  await sleep(250);
}
if (!wsUrl) { console.error('chrome did not come up'); chrome.kill(); process.exit(2); }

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

try {
  await send('Page.enable');
  await send('Runtime.enable');
  await send('Emulation.setDeviceMetricsOverride', { width, height: width < 600 ? 780 : 900, deviceScaleFactor: 1, mobile: width < 600 });
  await send('Page.navigate', { url: BASE + pathArg });
  /* شاشة الترحيب بتشتغل مع كل تحميل وبتقعد لحد ٤.٥ ثانية، وبتغطي الصفحة. الفحص
     لازم يستنى لما تقفل، وإلا بيقيس الغلاف بدل الصفحة. */
  await sleep(5800);

  // ── axe
  const axeSrc = readFileSync(AXE, 'utf8');
  await ev(`${axeSrc}\n;0`);
  const raw = await ev(`axe.run(document, {
    runOnly: { type: 'tag', values: ['wcag2a','wcag2aa','wcag21a','wcag21aa','wcag22aa','best-practice'] },
    resultTypes: ['violations']
  }).then(r => JSON.stringify(r.violations.map(v => ({
    id: v.id, impact: v.impact, help: v.help,
    nodes: v.nodes.map(n => ({
      target: n.target.join(' '),
      html: (n.html || '').slice(0, 160),
      why: (n.failureSummary || '').replace(/\\n/g, ' | '),
      data: n.any.concat(n.all, n.none).map(a => a.data).filter(Boolean)
    }))
  }))))`);
  const violations = JSON.parse(raw || '[]');

  // ── ترتيب التركيز بالكيبورد: مين بياخد التركيز فعلاً وشكل الحلقة عليه
  const focus = [];
  for (let i = 0; i < tabs; i++) {
    await send('Input.dispatchKeyEvent', { type: 'rawKeyDown', key: 'Tab', code: 'Tab', windowsVirtualKeyCode: 9, nativeVirtualKeyCode: 9 });
    await send('Input.dispatchKeyEvent', { type: 'keyUp', key: 'Tab', code: 'Tab', windowsVirtualKeyCode: 9, nativeVirtualKeyCode: 9 });
    await sleep(80);
    const d = await ev(`(() => {
      const e = document.activeElement;
      if (!e || e === document.body || e === document.documentElement) return { tag: e ? e.tagName.toLowerCase() : 'none', lost: true };
      const cs = getComputedStyle(e);
      const r = e.getBoundingClientRect();
      const ring = (cs.outlineStyle !== 'none' && parseFloat(cs.outlineWidth) > 0) ? cs.outlineStyle + ' ' + cs.outlineWidth + ' ' + cs.outlineColor : 'none';
      return {
        tag: e.tagName.toLowerCase(),
        id: e.id || '',
        cls: (e.className && e.className.toString ? e.className.toString() : '').slice(0, 48),
        name: (e.getAttribute('aria-label') || e.textContent || e.getAttribute('placeholder') || '').replace(/\\s+/g, ' ').trim().slice(0, 44),
        ring, shadow: cs.boxShadow === 'none' ? '' : cs.boxShadow.slice(0, 34),
        size: Math.round(r.width) + 'x' + Math.round(r.height),
        visible: r.width > 0 && r.height > 0 && cs.visibility !== 'hidden' && cs.display !== 'none'
      };
    })()`);
    focus.push(d);
  }

  const headings = await ev(`[...document.querySelectorAll('h1,h2,h3,h4,h5,h6')]
    .filter(h => h.getBoundingClientRect().height > 0)
    .map(h => h.tagName.toLowerCase() + ': ' + (h.textContent||'').trim().slice(0, 40))`);
  const out = { page: pathArg, width, violationCount: violations.length, violations, headings, focus };
  if (shotArg) {
    const shot = await send('Page.captureScreenshot', { format: 'png' });
    writeFileSync(shotArg, Buffer.from(shot.data, 'base64'));
    out.screenshot = shotArg;
  }
  console.log(JSON.stringify(out, null, 1));
  process.exitCode = violations.length ? 1 : 0;
} catch (err) {
  console.error('audit failed:', err.message);
  process.exitCode = 2;
} finally {
  try { ws.close(); } catch {}
  chrome.kill();
}
