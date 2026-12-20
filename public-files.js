/* القايمة الوحيدة للملفات اللي بتتقدّم للمتصفح. أي ملف مش هنا (server.js، db.js، auth.js،
   package.json، scripts/ ...) بيرجّع 404 مهما كان اسمه. ملف جديد للمتصفح لازم يتضاف هنا،
   وscripts/build-public.mjs (للنشر على Vercel) وسيرفر Express بيقروا من نفس القايمة. */
'use strict';

const FILES = [
  'index.html', 'accessibility.html', 'accessibility.js', 'a11y-sync.js',
  'favicon.ico', 'favicon.svg', 'apple-touch-icon.png',
  'logo-csu.png', 'logo-su.png', 'logo-ylf.png'
];
const DIRS = ['assets', 'fonts', 'vendor/katex', 'video', 'img'];

/* urlPath بيجي من Express (متفكوك الترميز). مفيش تطبيع هنا: أي ".." أو "\" أو فرق حروف كبيرة/صغيرة = مش مسموح */
function isPublic(urlPath) {
  if (typeof urlPath !== 'string' || !urlPath.startsWith('/')) return false;
  if (urlPath === '/') return true;
  if (urlPath.includes('\0') || urlPath.includes('\\') || urlPath.includes('//')) return false;
  const rel = urlPath.slice(1);
  if (rel.split('/').some(seg => seg === '' || seg === '.' || seg === '..' || seg.startsWith('.'))) return false;
  if (FILES.includes(rel)) return true;
  return DIRS.some(d => rel.startsWith(d + '/'));
}

module.exports = { FILES, DIRS, isPublic };
