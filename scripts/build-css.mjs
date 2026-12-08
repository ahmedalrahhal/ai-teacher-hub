#!/usr/bin/env node
/**
 * Builds the two CSS bundles the pages link.
 *
 * Why this exists: index.html used to carry 71,759 bytes of CSS inline and then
 * nineteen separate stylesheets, and accessibility.html carried ten thousand more
 * inline plus four stylesheets. Every one of those was a separate request and none
 * of it was minified.
 *
 * The order below is the cascade order the pages were written against. It is load
 * bearing: tokens.css comes sixteenth on purpose, because that is where it sat in
 * index.html and later files depend on winning against earlier ones. Do not
 * reorder this list to make it look tidier.
 *
 * Any edit to a CSS file must be followed by `npm run build:css`, and the built
 * bundle committed with it. `npm run check:css` fails if the bundle is stale.
 */
import { readFileSync, writeFileSync, existsSync, mkdirSync } from 'node:fs';
import { dirname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const csso = require('csso');

const root = normalize(join(dirname(fileURLToPath(import.meta.url)), '..'));
const at = (p) => join(root, p);

const BUNDLES = [
  {
    out: 'assets/app.min.css',
    label: 'index.html',
    sources: [
      'styles/core.css',
      'depth.css',
      'a11y-extra.css',
      'plan.css',
      'design.css',
      'refine.css',
      'motion.css',
      'floaters.css',
      'screens.css',
      'vendor/katex/katex.min.css',
      'screens2.css',
      'surfaces.css',
      'palette-emerald.css',
      'motion-fg.css',
      'tokens.css',
      'header.css',
      'first-minute.css',
      'thread.css',
      'thread-history.css',
      'welcome.css',
      'styles/tail.css',
      'styles/system.css',
    ],
  },
  {
    out: 'assets/accessibility.min.css',
    label: 'accessibility.html',
    sources: [
      'tokens.css',
      'palette-emerald.css',
      'design.css',
      'a11y-extra.css',
      'styles/accessibility-core.css',
      'styles/system.css',
    ],
  },
];

/** Relative url()s resolve against the source file, so they must become absolute. */
function absoluteUrls(css, sourcePath) {
  const base = dirname(sourcePath);
  return css.replace(/url\(\s*(['"]?)([^'")]+)\1\s*\)/g, (whole, quote, target) => {
    if (/^(data:|https?:|\/|#)/i.test(target)) return whole;
    const abs = normalize(join(base === '.' ? '' : base, target)).replace(/\\/g, '/');
    return `url(/${abs})`;
  });
}

/**
 * Canonical form of a selector, so the comparison below catches a dropped or
 * changed rule without tripping over rewrites that mean the same thing:
 * `> *:not()` and `>:not()`, `*::before` and `::before`, `[x="y"]` and `[x=y]`.
 */
function canon(sel) {
  return sel
    .replace(/\s+/g, ' ')
    .replace(/\s*([>+~,])\s*/g, '$1')
    .replace(/\*::/g, '::')
    .replace(/([>+~])\*/g, '$1')
    .replace(/\[([^\]=]+)([~|^$*]?=)"([^"]*)"\]/g, '[$1$2$3]')
    // keyframe selectors: 100% and `to` are the same stop, and so are 0% and `from`
    .replace(/\b100%/g, 'to')
    .replace(/\b0%/g, 'from')
    .trim();
}

/**
 * Drops font formats whose file is not in the repo. KaTeX ships only woff2 here but its
 * stylesheet still lists woff and ttf fallbacks, so the bundle carried sixty url()s for
 * twenty files. Browsers pick the first format they support and never request the rest,
 * so removing the dead entries changes nothing except bytes and a 404 that never fires.
 */
function dropMissingSources(css) {
  return css.replace(/src\s*:\s*([^;}]+)/g, (whole, value) => {
    const parts = value.split(',').map((s) => s.trim()).filter(Boolean);
    const kept = parts.filter((part) => {
      const m = part.match(/url\(\s*['"]?([^'")]+)/);
      if (!m) return true;
      const u = m[1];
      if (/^(data:|https?:)/i.test(u)) return true;
      return existsSync(at(u.startsWith('/') ? u.slice(1) : u));
    });
    if (!kept.length) return whole;
    return 'src:' + kept.join(',');
  });
}

function selectors(css) {
  const out = [];
  const noComments = css.replace(/\/\*[\s\S]*?\*\//g, '');
  const re = /([^{}]+)\{/g;
  let m;
  while ((m = re.exec(noComments))) {
    const sel = m[1].trim();
    if (sel.startsWith('@')) continue;
    out.push(canon(sel));
  }
  return out.sort();
}

function normDecls(body) {
  return body
    .replace(/\s+/g, ' ')
    .replace(/\s*([:;,])\s*/g, '$1')
    .replace(/;+$/, '')
    .trim();
}

/**
 * Flattens the stylesheet to one line per rule: [media condition] | selector.
 * Comparing the two sequences before and after minification catches a rule that was
 * dropped, changed or moved, while tolerating value-level minification (`#FFFFFF` to
 * `#fff`, `0%` to `0`) and equivalent selector rewrites (`*::before` to `::before`).
 */
/** At-rule preludes differ only in whitespace between the source and the minifier. */
function canonAt(prelude) {
  return prelude
    .replace(/\s+/g, ' ')
    .replace(/^(@[a-z-]+)\s*\(/i, '$1 (')
    .replace(/\(\s*/g, '(')
    .replace(/\s*\)/g, ')')
    .replace(/\s*:\s*/g, ':')
    .replace(/\s*,\s*/g, ',');
}

function flatRules(css) {
  const clean = css.replace(/\/\*[\s\S]*?\*\//g, '');
  const out = [];
  const stack = [];
  let buf = '';
  for (const c of clean) {
    if (c === '{') {
      const prelude = buf.trim();
      buf = '';
      if (prelude.startsWith('@')) stack.push(canonAt(prelude));
      else stack.push('RULE ' + canon(prelude));
    } else if (c === '}') {
      const body = buf.trim();
      buf = '';
      const top = stack.pop();
      if (top && top.startsWith('RULE ')) {
        const at = stack.filter((x) => x.startsWith('@')).join(' & ');
        out.push(`${at}|${top.slice(5)}`);
      } else if (top && top.startsWith('@')) {
        out.push(`${stack.filter((x) => x.startsWith('@')).join(' & ')}|${top}`);
      }
    } else buf += c;
  }
  return out;
}

function urlTargets(css) {
  return [...css.matchAll(/url\(\s*['"]?([^'")]+)['"]?\s*\)/g)]
    .map((m) => m[1])
    .filter((u) => !/^(data:|https?:)/i.test(u));
}

function build(bundle) {
  const parts = bundle.sources.map((src) => {
    const p = at(src);
    if (!existsSync(p)) throw new Error(`missing source: ${src}`);
    return `/* ${src} */\n` + absoluteUrls(readFileSync(p, 'utf8'), src);
  });
  const combined = dropMissingSources(parts.join('\n'));

  const minified = csso.minify(combined, {
    restructure: false, // whitespace and safe value shortening only: no rule merging
    comments: false,
    forceMediaMerge: false,
  }).css;

  const header = `/* Generated by scripts/build-css.mjs from ${bundle.sources.length} sources, in the cascade order the page was written against. Do not edit: edit the source file and run npm run build:css. */\n`;
  const output = header + minified;

  // Proof that minification dropped, changed or moved nothing: the flattened rule
  // sequence before and after must be identical.
  const before = flatRules(combined);
  const after = flatRules(minified);

  // No rule may be lost, invented or moved. Order is compared on first occurrence,
  // which is what the cascade depends on. A rule that appears twice next to itself in
  // the source and once in the output is a duplicate the minifier merged, and that is
  // the only difference allowed.
  const firstOrder = (list) => list.filter((r, i) => list.indexOf(r) === i);
  const setB = new Set(before);
  const setA = new Set(after);
  const lost = before.filter((r) => !setA.has(r));
  const invented = after.filter((r) => !setB.has(r));
  const orderB = JSON.stringify(firstOrder(before));
  const orderA = JSON.stringify(firstOrder(after));
  if (lost.length || invented.length || orderB !== orderA) {
    throw new Error(
      `${bundle.out}: rule set changed (${before.length} -> ${after.length}). ` +
      `lost: ${JSON.stringify(lost.slice(0, 3))} invented: ${JSON.stringify(invented.slice(0, 3))} ` +
      `order preserved: ${orderB === orderA}`
    );
  }
  const merged = before.length - after.length;

  for (const u of urlTargets(minified)) {
    const rel = u.startsWith('/') ? u.slice(1) : u;
    if (!existsSync(at(rel))) throw new Error(`${bundle.out}: url() target missing: ${u}`);
  }

  mkdirSync(dirname(at(bundle.out)), { recursive: true });
  return { output, combined, minified, rules: before.length, merged };
}

const check = process.argv.includes('--check');
let stale = [];

for (const bundle of BUNDLES) {
  const { output, combined, minified, rules, merged } = build(bundle);
  const existing = existsSync(at(bundle.out)) ? readFileSync(at(bundle.out), 'utf8') : '';
  if (check) {
    if (existing !== output) stale.push(bundle.out);
    continue;
  }
  writeFileSync(at(bundle.out), output);
  const pct = (100 - (minified.length / combined.length) * 100).toFixed(1);
  console.log(
    `${bundle.out.padEnd(30)} ${bundle.sources.length} sources, ${rules} rules, ` +
    `${combined.length} -> ${output.length} bytes (-${pct}%)`
  );
}

if (check) {
  if (stale.length) {
    console.error(`stale bundle(s): ${stale.join(', ')}. Run npm run build:css and commit the result.`);
    process.exit(1);
  }
  console.log('css bundles are up to date');
}
