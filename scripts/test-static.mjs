// بيثبت إن الملفات المصدرية مش بتتقدّم، وإن كل ملف بيحتاجه المتصفح لسه بيتحمّل. محلي بس:
//   PORT=4187 node server.js &  BASE=http://127.0.0.1:4187 node scripts/test-static.mjs
import { readFileSync, readdirSync, statSync, mkdtempSync, existsSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
const BASE = process.env.BASE || 'http://127.0.0.1:4187';
if (!/^http:\/\/(127\.0\.0\.1|localhost)(:\d+)?$/.test(BASE)) { console.error('refusing non-local BASE'); process.exit(2); }
let pass = 0, fail = 0; const ok = (c, m, x = '') => { c ? pass++ : (fail++, console.log('FAIL', m, x)); };
const indexHtml = readFileSync('index.html', 'utf8');
const status = async (p) => (await fetch(BASE + p, { redirect: 'manual' })).status;

// ملفات كانت بتتقدّم (200) ولازم تبقى 404
const denied = ['/server.js', '/db.js', '/auth.js', '/package.json', '/package-lock.json', '/vercel.json', '/Dockerfile', '/README.md', '/env.example', '/.env', '/.gitignore',
  '/q.mjs', '/q2.mjs', '/script.js', '/thread.js', '/header.js', '/design.css', '/tokens.css', '/api/index.js', '/scripts/seed-demo.js', '/scripts/build-js.mjs', '/scripts/test-static.mjs',
  '/styles/core.css', '/docs/answer.png', '/database.sqlite', '/public-files.js', '/node_modules/express/package.json',
  '/SERVER.JS', '/Server.js', '/%73erver.js', '/./server.js', '/assets/../server.js', '/assets/%2e%2e/server.js', '/fonts/..%2fserver.js', '/vendor/katex/../../db.js', '/video/../auth.js', '/assets%5c..%5cserver.js'];
for (const p of denied) {
  const r = await fetch(BASE + p, { redirect: 'manual' });
  /* 404 هو المطلوب. مسار من غير امتداد (مثل /Dockerfile) بيروح للصفحة الرئيسية زي أي مسار تطبيق: مقبول بشرط يكون نص الصفحة الرئيسية بالظبط مش الملف */
  const body = r.status === 200 ? await r.text() : '';
  ok(r.status === 404 || r.status === 400 || (r.status === 200 && body === indexHtml), `${p} is not served`, 'status ' + r.status);
}
// الصفحتان وكل مرجع فيهم لسه بيتحمّل
const html = {};
for (const p of ['/', '/accessibility']) {
  const r = await fetch(BASE + p); html[p] = await r.text();
  ok(r.status === 200 && /<html/i.test(html[p]), p + ' loads', 'status ' + r.status);
}
const refs = new Set();
for (const [page, h] of Object.entries(html)) {
  for (const m of h.matchAll(/(?:src|href)="([^"#?]+)"/g)) {
    const u = m[1]; if (/^(https?:|data:|mailto:|tel:)/.test(u)) continue;
    refs.add(u.startsWith('/') ? u : '/' + u);
  }
}
const css = ['/assets/app.min.css', '/assets/accessibility.min.css', '/fonts/fonts.css', '/vendor/katex/katex.min.css'];
for (const c of css) for (const m of (await (await fetch(BASE + c)).text()).matchAll(/url\(\s*['"]?([^'")]+)['"]?\s*\)/g)) {
  const u = m[1]; if (/^(data:|https?:|#)/.test(u)) continue;
  const base = c.replace(/[^/]*$/, '');
  refs.add(u.startsWith('/') ? u : new URL(u, 'http://x' + base).pathname);
}
refs.delete('/accessibility'); refs.delete('/');
/* الـCSS بتذكر نسخ woff وttf احتياطي مش موجودة في المشروع أصلاً (المتصفح بياخد woff2): مش جزء من المقارنة */
for (const u of [...refs]) if (!existsSync('.' + u)) refs.delete(u);
for (const u of refs) {
  const s = await status(u);
  ok(s === 200, `asset ${u} loads`, 'status ' + s);
}
ok(refs.size >= 20, 'checked a real number of assets', String(refs.size));
// فيديو: range request لسه شغال
const rr = await fetch(BASE + '/video/accessibility-explainer.mp4', { headers: { range: 'bytes=0-99' } });
ok(rr.status === 206, 'video range request works', 'status ' + rr.status);
// API لسه شغال
ok((await status('/health')) === 200, '/health still answers');
ok((await status('/api/lessons')) === 200, '/api/lessons still answers');
// المجلد اللي Vercel هيقدّمه: فيه كل المسموح وبس
const out = mkdtempSync(join(tmpdir(), 'pub-'));
execFileSync('node', ['scripts/build-public.mjs', '--out', out], { stdio: 'pipe' });
const walk = (d, p = '') => readdirSync(d).flatMap(n => statSync(join(d, n)).isDirectory() ? walk(join(d, n), p + n + '/') : [p + n]);
const built = walk(out);
const bad = built.filter(f => /^(server|db|auth|package|public-files)|\.mjs$|^scripts\/|^api\/|^styles\/|^\./.test(f));
ok(built.length > 40 && bad.length === 0, 'built public folder has no source files', bad.join(','));
for (const must of ['index.html', 'accessibility.html', 'accessibility.js', 'a11y-sync.js', 'assets/app.min.js', 'assets/app.min.css', 'fonts/fonts.css', 'vendor/katex/katex.min.js', 'video/accessibility-explainer.mp4']) ok(built.includes(must), 'built folder has ' + must);
for (const u of refs) ok(built.includes(u.slice(1)), 'built folder has ' + u);
console.log(`static: ${pass} pass, ${fail} fail`);
process.exit(fail ? 1 : 0);
