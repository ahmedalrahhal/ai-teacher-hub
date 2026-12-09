#!/usr/bin/env node
/* بيجمّع ملفات المتصفح بس (public-files.js) في مجلد public/ اللي Vercel بيقدّمه.
   من غيره Vercel كان بيقدّم كل ملف في المشروع، فيهم server.js وdb.js وauth.js.
   أي ملف في القايمة مش موجود = البناء يفشل، مش 404 في الإنتاج.
   الاستخدام: node scripts/build-public.mjs [--out مجلد] */
import { cpSync, rmSync, mkdirSync, existsSync, statSync } from 'node:fs';
import { dirname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const { FILES, DIRS } = require('../public-files.js');
const root = normalize(join(dirname(fileURLToPath(import.meta.url)), '..'));
const i = process.argv.indexOf('--out');
const out = i > 0 ? process.argv[i + 1] : join(root, 'public');
rmSync(out, { recursive: true, force: true });
mkdirSync(out, { recursive: true });
let n = 0;
for (const f of FILES) {
  const src = join(root, f);
  if (!existsSync(src) || !statSync(src).isFile()) { console.error('missing public file: ' + f); process.exit(1); }
  mkdirSync(dirname(join(out, f)), { recursive: true });
  cpSync(src, join(out, f)); n++;
}
for (const d of DIRS) {
  const src = join(root, d);
  if (!existsSync(src) || !statSync(src).isDirectory()) { console.error('missing public dir: ' + d); process.exit(1); }
  mkdirSync(dirname(join(out, d)), { recursive: true });
  cpSync(src, join(out, d), { recursive: true }); n++;
}
console.log(`public: ${FILES.length} files and ${DIRS.length} folders copied to ${out}`);
