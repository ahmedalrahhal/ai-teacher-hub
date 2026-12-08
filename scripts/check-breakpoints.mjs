#!/usr/bin/env node
/**
 * Fails if any stylesheet introduces a width breakpoint outside the four the
 * layout is designed around.
 *
 * Why this exists: the sources had fourteen different width breakpoints
 * (380, 420, 480, 520, 600, 601, 640, 680, 760, 768, 780, 899, 900, 901). Pairs
 * one pixel apart (600/601, 899/900/901) meant the same screen could land on
 * either side depending on the browser's rounding, and a rule written at 640
 * never lined up with the same layout shift written at 600 somewhere else.
 *
 * The four widths, and what each one is for:
 *   420  small phone      the smallest width the layout still holds one column at
 *   600  phone -> tablet  single column ends; two-column grids and card padding change
 *   768  tablet           the header pill replaces the bottom tab bar
 *   900  laptop           nav goes to one row, page gutters widen to 28px
 *
 * max-width sides are written as the named width minus 0.02px so that a
 * max-width:600 rule and a min-width:600 rule never both match at 600.
 */
import { readFileSync } from 'node:fs';
import { readdirSync, statSync } from 'node:fs';
import { dirname, join, normalize, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = normalize(join(dirname(fileURLToPath(import.meta.url)), '..'));
const SKIP = new Set(['vendor', 'node_modules', 'assets', '.git']);

const MIN = new Set(['420', '600', '768', '900']);
const MAX = new Set(['419.98', '599.98', '767.98', '899.98']);

function walk(dir, out = []) {
  for (const name of readdirSync(dir)) {
    if (SKIP.has(name)) continue;
    const p = join(dir, name);
    if (statSync(p).isDirectory()) walk(p, out);
    else if (name.endsWith('.css')) out.push(p);
  }
  return out;
}

const bad = [];
let seen = 0;
for (const file of walk(root)) {
  const text = readFileSync(file, 'utf8');
  for (const m of text.matchAll(/@media\s*([^{]+)\{/g)) {
    for (const b of m[1].matchAll(/\((min|max)-width\s*:\s*([\d.]+)px\)/g)) {
      seen++;
      const [, kind, value] = b;
      const ok = kind === 'min' ? MIN.has(value) : MAX.has(value);
      if (!ok) {
        const line = text.slice(0, m.index).split('\n').length;
        bad.push(`${relative(root, file)}:${line}  ${kind}-width:${value}px`);
      }
    }
  }
}

if (bad.length) {
  console.error(`Breakpoint check failed: ${bad.length} width breakpoint(s) outside the four allowed values.`);
  console.error('Use 420 / 600 / 768 / 900 (max-width sides as 419.98 / 599.98 / 767.98 / 899.98).');
  for (const line of bad) console.error('  ' + line);
  process.exit(1);
}
console.log(`Breakpoint check passed: ${seen} width breakpoints, all on 420 / 600 / 768 / 900.`);
