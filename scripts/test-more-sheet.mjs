#!/usr/bin/env node
/* تاب «المزيد» في التنقل السفلي: لازم يفتح شيت فعلاً، واللي جواه يوصل لكل شاشة.

   رجع 29 ديسمبر 2026 لأن التاب كان بيتعلّم عليه كإنه مختار ومش بيفتح حاجة: ATH.go
   كان بيحوّل أي view مش في VIEW_TITLES لـchat قبل ما يفحص «more»، فالشيت ما كانش
   بيتنادى خالص.

   محلي بس: بيشغّل سيرفر ستاتيك على الريبو نفسه (من غير DB ولا API حقيقي) + google-chrome.
   الاستخدام: node scripts/test-more-sheet.mjs */
import { createServer } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { extname, join, normalize, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { launch, sleep } from './cdp.mjs';

const ROOT = normalize(join(dirname(fileURLToPath(import.meta.url)), '..'));
const PORT = Number(process.env.PORT || 4321);
const BASE = `http://127.0.0.1:${PORT}`;
const TYPES = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8', '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.ico': 'image/x-icon',
  '.woff2': 'font/woff2', '.woff': 'font/woff', '.mp4': 'video/mp4', '.webm': 'video/webm',
};

const server = createServer(async (req, res) => {
  const p = new URL(req.url, 'http://x').pathname;
  if (p.startsWith('/api/')) {
    const body = p === '/api/auth/me' ? { user: null } : p === '/api/settings' ? { a11y: {} } : {};
    res.writeHead(200, { 'content-type': 'application/json; charset=utf-8' });
    res.end(JSON.stringify(body));
    return;
  }
  let file = join(ROOT, normalize(p === '/' ? '/index.html' : p));
  if (p === '/accessibility') file = join(ROOT, 'accessibility.html');
  try {
    const s = await stat(file);
    if (s.isDirectory()) file = join(file, 'index.html');
    const buf = await readFile(file);
    res.writeHead(200, { 'content-type': TYPES[extname(file)] || 'application/octet-stream', 'cache-control': 'no-store' });
    res.end(buf);
  } catch {
    res.writeHead(404, { 'content-type': 'text/plain' });
    res.end('not found');
  }
});
await new Promise((r) => server.listen(PORT, '127.0.0.1', r));

let pass = 0, fail = 0;
const ok = (c, m, x = '') => { c ? pass++ : (fail++, console.log('FAIL ' + m + (x ? ' :: ' + x : ''))); };

const b = await launch({ width: 390, height: 844 });
const { ev, send, shot } = b;

const click = async (sel, nth = 0) => {
  const r = await ev(`(()=>{const e=document.querySelectorAll(${JSON.stringify(sel)})[${nth}];if(!e)return null;const r=e.getBoundingClientRect();return {x:r.left+r.width/2,y:r.top+r.height/2}})()`);
  if (!r) throw new Error('no element ' + sel);
  await send('Input.dispatchMouseEvent', { type: 'mousePressed', x: r.x, y: r.y, button: 'left', clickCount: 1 });
  await send('Input.dispatchMouseEvent', { type: 'mouseReleased', x: r.x, y: r.y, button: 'left', clickCount: 1 });
  await sleep(420);
};
/* شاشة الترحيب بتقعد شوية على أول تحميل وبتغطي التاب بار */
const goto = async (hash) => {
  await b.goto(BASE + '/' + hash, 1200);
  for (let i = 0; i < 40 && await ev("!!document.getElementById('welcome')"); i++) await sleep(300);
  await sleep(300);
};
const state = () => ev(`(()=>{const s=document.getElementById('moreSheet');
  return {hash:location.hash,view:(document.querySelector('.view.is-on')||{}).id||null,
    open:!!s&&!s.hidden,on:!!s&&s.classList.contains('is-on'),
    items:s?s.querySelectorAll('.sheet-item').length:0,rows:s?s.querySelectorAll('.sheet-row').length:0}})()`);

try {
  await goto('#/app/chat');

  await click('.mnav-btn[data-view="more"]');
  let s = await state();
  ok(s.open && s.on, 'المزيد opens the sheet', JSON.stringify(s));
  ok(s.items === 4 && s.rows === 2, 'the sheet holds the secondary destinations + account/home rows', JSON.stringify(s));
  ok(s.hash === '#/app/more', 'hash marks the sheet', s.hash);
  const box = await ev(`(()=>{const c=document.querySelector('.sheet-card').getBoundingClientRect();
    const bad=[...document.querySelectorAll('.sheet-item,.sheet-row,.sheet-x')].filter(e=>{const r=e.getBoundingClientRect();
      return r.width<40||r.height<40||r.top<c.top-1||r.bottom>window.innerHeight+1||r.left<-1||r.right>window.innerWidth+1});
    return {bad:bad.length}})()`);
  ok(box.bad === 0, 'every row is on screen and big enough to tap', JSON.stringify(box));
  await shot('/tmp/more-sheet.png');

  await click('.sheet-item', 1);
  s = await state();
  ok(!s.open && s.view === 'view-org' && s.hash === '#/app/org', 'tapping a destination closes the sheet and opens it', JSON.stringify(s));

  await click('.mnav-btn[data-view="more"]');
  await b.key('Escape', 'Escape', 27);
  await sleep(300);
  s = await state();
  ok(!s.open && s.hash === '#/app/org', 'Escape closes and leaves the view where it was', JSON.stringify(s));

  await click('.mnav-btn[data-view="more"]');
  await ev('history.back(); 1');
  await sleep(700);
  ok(!(await state()).open, 'hardware back closes the sheet');

  for (const [view, id] of [['chat', 'view-chat'], ['plan', 'view-plan'], ['dash', 'view-dash'], ['leaderboard', 'view-leaderboard']]) {
    await click(`.mnav-btn[data-view="${view}"]`);
    const t = await state();
    ok(t.view === id && !t.open, 'tab ' + view + ' still navigates', JSON.stringify(t));
  }
} finally {
  b.close();
  server.close();
}

console.log(`${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
