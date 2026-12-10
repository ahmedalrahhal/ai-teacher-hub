/**
 * a11y-states.mjs — بيفحص سهولة الوصول في حالات حقيقية، مش في أول تحميل بس.
 *
 * axe لوحده بيشوف الصفحة اللي قدامه في اللحظة دي. معظم شاشات الموقع (لوحة الطالب،
 * الاختبار، الواجب، المحادثة) مبتظهرش غير بعد ضغطة، و«التباين العالي» و«خط أكبر»
 * إعدادات بتتغير بعدين. السكربت ده بيدخل في الحالات دي ويقيسها.
 *
 * محلي بس:
 *   BASE=http://127.0.0.1:4195 AXE=/tmp/axe.min.js node scripts/a11y-states.mjs tabs 364
 */
import { readFileSync, existsSync } from 'node:fs';
import { launch, sleep } from './cdp.mjs';

const [, , scenario = 'anatomy', widthArg = '364'] = process.argv;
const BASE = process.env.BASE || 'http://127.0.0.1:4195';
const AXE = process.env.AXE || '/tmp/axe.min.js';
const width = parseInt(widthArg, 10) || 364;
const TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa', 'best-practice'];

if (!/^http:\/\/(127\.0\.0\.1|localhost)(:\d+)?$/.test(BASE)) { console.error('refusing non-local BASE'); process.exit(2); }
if (!existsSync(AXE)) { console.error(`axe-core not found at ${AXE}`); process.exit(2); }

const axeSrc = readFileSync(AXE, 'utf8');
const b = await launch({ width });

async function axeRun() {
  await b.ev(`${axeSrc}\n;0`);
  const raw = await b.ev(`axe.run(document, { runOnly: { type: 'tag', values: ${JSON.stringify(TAGS)} }, resultTypes: ['violations'] })
    .then(r => JSON.stringify(r.violations.map(v => ({ id: v.id, impact: v.impact, help: v.help,
      nodes: v.nodes.map(n => ({ target: n.target.join(' '), html: (n.html||'').slice(0,120),
        why: (n.failureSummary||'').replace(/\\n/g,' | '),
        data: n.any.concat(n.all,n.none).map(a=>a.data).filter(Boolean) })) }))))`);
  return JSON.parse(raw || '[]');
}

/** كل عنصر بيبان كإنه بيتضغط بس الماوس بس بيوصله: مؤشر pointer من غير دور ولا تاب */
const CLICKABLE = `[...document.querySelectorAll('body *')].filter(el => {
  const tag = el.tagName.toLowerCase();
  if (['a','button','input','select','textarea','summary','label'].includes(tag)) return false;
  if (el.hasAttribute('tabindex') && el.getAttribute('tabindex') !== '-1') return false;
  const role = el.getAttribute('role');
  if (role && /^(button|link|switch|tab|checkbox|radio|option|menuitem)$/.test(role)) return false;
  if (el.hasAttribute('onclick')) return true;
  const cs = getComputedStyle(el);
  if (cs.cursor !== 'pointer') return false;
  if (cs.display === 'none' || cs.visibility === 'hidden' || el.getBoundingClientRect().width === 0) return false;
  return true;
}).map(el => (el.tagName.toLowerCase() + (el.id ? '#' + el.id : '') + (el.className && el.className.toString ? '.' + el.className.toString().trim().split(/\\s+/).join('.') : '')).slice(0, 90))`;

const result = { scenario, width, steps: [] };
const step = (name, extra) => result.steps.push({ name, ...extra });

try {
  if (scenario === 'anatomy') {
    await b.goto(BASE + '/', 5800);
    step('landmarks', { data: await b.ev(`[...document.querySelectorAll('main,header,nav,footer,aside,section[aria-label],form[aria-label],[role=region]')].map(el => el.tagName.toLowerCase() + (el.id?'#'+el.id:'') + (el.getAttribute('aria-label')?'['+el.getAttribute('aria-label')+']':''))`) });
    step('composer ancestry', { data: await b.ev(`(() => { const q = document.getElementById('questionInput'); const chain = []; let n = q; while (n && n !== document.documentElement) { chain.push(n.tagName.toLowerCase() + (n.id?'#'+n.id:'')); n = n.parentElement; } return chain; })()`) });
    step('iap-text style', { data: await b.ev(`(() => { const t = document.querySelector('#imageAttachPrompt .iap-text'); if (!t) return 'missing'; const cs = getComputedStyle(t); const r = t.getBoundingClientRect(); return { display: cs.display, visibility: cs.visibility, opacity: cs.opacity, fontSize: cs.fontSize, color: cs.color, w: Math.round(r.width), h: Math.round(r.height), text: t.textContent.trim() }; })()`) });
    step('mouse-only controls', { data: await b.ev(CLICKABLE) });
    step('aria-live regions', { data: await b.ev(`[...document.querySelectorAll('[aria-live]')].map(el => (el.tagName.toLowerCase()+(el.id?'#'+el.id:'')) + ' ' + el.getAttribute('aria-live') + ' ' + (el.textContent||'').trim().slice(0,30))`) });
    step('unlabelled icon buttons', { data: await b.ev(`[...document.querySelectorAll('button')].filter(btn => !(btn.getAttribute('aria-label')||'').trim() && !(btn.getAttribute('title')||'').trim() && !(btn.textContent||'').trim()).map(btn => btn.id || btn.className.toString().slice(0,40))`) });
    step('html font size', { data: await b.ev(`getComputedStyle(document.documentElement).fontSize`) });
    step('body font size', { data: await b.ev(`getComputedStyle(document.querySelector('.card-label')).fontSize`) });
  }

  if (scenario === 'shot') {
    const p = process.env.SHOT_PATH || '/';
    await b.goto(BASE + p, 5800);
    if (process.env.SHOT_SEL) {
      await b.ev(`(document.querySelector(${JSON.stringify(process.env.SHOT_SEL)})||{scrollIntoView(){}}).scrollIntoView({block:'center'});1`);
      await sleep(600);
    }
    const file = `/tmp/shot-${(p.replace(/[^a-z]/gi, '') || 'home')}-${width}.png`;
    await b.shot(file);
    step('shot', { data: await b.ev(`({
      shot: ${JSON.stringify(file)},
      overflowX: document.documentElement.scrollWidth - document.documentElement.clientWidth,
      headerH: Math.round((document.querySelector('header')||{getBoundingClientRect:()=>({height:0})}).getBoundingClientRect().height),
      navW: Math.round((document.querySelector('.header-nav')||{getBoundingClientRect:()=>({width:0})}).getBoundingClientRect().width),
      docH: document.documentElement.scrollHeight
    })`) });
  }

  if (scenario === 'focusring') {
    // كل عنصر قابل للتركيز: بنقيس شكله قبل التركيز وبعده. لو مفيش فرق مرئي خالص،
    // يبقى المستخدم بالكيبورد مش شايف هو واقف فين.
    await b.goto(BASE + (process.env.SHOT_PATH || '/'), 5800);
    if (process.env.TAB) {
      await b.ev(`document.querySelector('.nav-pill[data-tab="${process.env.TAB}"]').click();1`);
      await sleep(2000);
    }
    await b.key('Tab', 'Tab', 9); // آخر تفاعل يبقى كيبورد، عشان :focus-visible يشتغل
    const data = await b.ev(`(() => {
      const sel = 'a[href],button,input,select,textarea,summary,[tabindex]:not([tabindex="-1"]),[role=button],[role=switch],[role=link]';
      const snap = (el) => {
        const cs = getComputedStyle(el);
        return [cs.outlineStyle, cs.outlineWidth, cs.outlineColor, cs.outlineOffset, cs.boxShadow, cs.borderColor, cs.backgroundColor, cs.textDecorationLine].join('|');
      };
      const out = [];
      for (const el of document.querySelectorAll(sel)) {
        const r = el.getBoundingClientRect();
        if (!r.width || !r.height) continue;
        if (el.type === 'hidden') continue;
        const before = snap(el);
        el.focus();
        const cs = getComputedStyle(el);
        const ring = (cs.outlineStyle !== 'none' && parseFloat(cs.outlineWidth) > 0)
          ? cs.outlineWidth + 'px ' + cs.outlineStyle + ' ' + cs.outlineColor + ' offset ' + cs.outlineOffset : '';
        const after = snap(el);
        out.push({
          el: (el.tagName.toLowerCase() + (el.id ? '#' + el.id : '') + (el.className && el.className.toString ? '.' + el.className.toString().trim().split(/\\s+/).slice(0,2).join('.') : '')).slice(0, 60),
          name: (el.getAttribute('aria-label') || (el.textContent || '').replace(/\\s+/g, ' ').trim()).slice(0, 28),
          changed: before !== after,
          ring,
          auto: cs.outlineStyle === 'auto'
        });
        el.blur();
      }
      return out;
    })()`);
    step('focusable', { data: data.length });
    step('no visible change', { data: data.filter((d) => !d.changed).map((d) => `${d.el} [${d.name}]`) });
    step('browser default ring', { data: data.filter((d) => d.auto).map((d) => `${d.el} [${d.name}] ${d.ring}`) });
    step('all', { data: data.map((d) => `${d.el} [${d.name}] ${d.changed ? (d.ring || 'changed-non-outline') : 'NOTHING'}`) });
  }

  if (scenario === 'tabs') {
    await b.goto(BASE + '/', 5800);
    const tabs = ['dashboard', 'planner', 'lessons', 'leaderboard', 'school'];
    for (const t of tabs) {
      await b.ev(`document.querySelector('.nav-pill[data-tab="${t}"]').click();1`);
      await sleep(1800);
      const v = await axeRun();
      const file = `/tmp/state-${t}-${width}.png`;
      await b.shot(file);
      step(t, { violations: v.map(x => `${x.id}[${x.impact}]x${x.nodes.length}`), detail: v, shot: file });
    }
  }

  if (scenario === 'modes') {
    const modes = {
      contrast: { contrast: true },
      fontxl: { fontLevel: 2 },
      spacing: { spacing: true },
      tap: { bigTargets: true },
      underline: { underline: true },
      all: { master: true, contrast: true, fontLevel: 2, spacing: true, reduceMotion: true },
    };
    for (const [name, state] of Object.entries(modes)) {
      await b.goto(BASE + '/', 800);
      await b.ev(`localStorage.setItem('aiTeacherA11ySettings', ${JSON.stringify(JSON.stringify(state))});localStorage.removeItem('aiTeacherA11yDirty');1`);
      await b.goto(BASE + '/', 5800);
      if (process.env.TAB) {
        await b.ev(`document.querySelector('.nav-pill[data-tab="${process.env.TAB}"]').click();1`);
        await sleep(2200);
      }
      const cls = await b.ev(`[...document.documentElement.classList].filter(c=>c.startsWith('a11y-')).join(' ')`);
      const v = await axeRun();
      const file = `/tmp/mode-${name}-${width}.png`;
      await b.shot(file);
      step('home:' + name, { cls, violations: v.map(x => `${x.id}[${x.impact}]x${x.nodes.length}`), detail: v, shot: file,
        rootFont: await b.ev(`getComputedStyle(document.documentElement).fontSize`) });
      // نفس الإعداد على صفحة سهولة الوصول
      await b.goto(BASE + '/accessibility', 3200);
      const cls2 = await b.ev(`[...document.documentElement.classList].filter(c=>c.startsWith('a11y-')).join(' ')`);
      const v2 = await axeRun();
      const file2 = `/tmp/mode-acc-${name}-${width}.png`;
      await b.shot(file2);
      step('acc:' + name, { cls: cls2, violations: v2.map(x => `${x.id}[${x.impact}]x${x.nodes.length}`), detail: v2, shot: file2 });
    }
  }

  if (scenario === 'answer') {
    await b.goto(BASE + '/', 5800);
    await b.ev(`document.getElementById('questionInput').value='اشرح قانون نيوتن';1`);
    await b.ev(`document.getElementById('explainBtn').click();1`);
    await sleep(9000);
    step('answer', {
      bodyLen: await b.ev(`(document.getElementById('responseBody').textContent||'').length`),
      liveRegions: await b.ev(`[...document.querySelectorAll('[aria-live]')].map(el => (el.tagName.toLowerCase()+(el.id?'#'+el.id:'')) + '=' + el.getAttribute('aria-live') + ':' + (el.textContent||'').trim().slice(0,40))`),
      busy: await b.ev(`document.getElementById('responseBody').getAttribute('aria-busy')`),
      violations: (await axeRun()).map(x => `${x.id}[${x.impact}]x${x.nodes.length}`),
    });
    const file = `/tmp/state-answer-${width}.png`;
    await b.shot(file);
    result.steps[0].shot = file;
  }

  if (scenario === 'keyboard') {
    await b.goto(BASE + '/', 5800);
    const walk = [];
    for (let i = 0; i < 30; i++) {
      await b.key('Tab', 'Tab', 9);
      walk.push(await b.ev(`(() => {
        const e = document.activeElement;
        if (!e || e === document.body) return 'BODY(lost)';
        const cs = getComputedStyle(e); const r = e.getBoundingClientRect();
        const ring = (cs.outlineStyle !== 'none' && parseFloat(cs.outlineWidth) > 0) ? cs.outlineStyle + ' ' + cs.outlineWidth + ' ' + cs.outlineColor : 'none';
        return (e.tagName.toLowerCase() + (e.id ? '#' + e.id : '') + (e.className && e.className.toString ? '.' + e.className.toString().trim().split(/\\s+/)[0] : '')) +
          ' | ' + (e.getAttribute('aria-label') || (e.textContent||'').trim()).slice(0, 30) + ' | ring=' + ring + ' | ' + Math.round(r.width) + 'x' + Math.round(r.height);
      })()`));
    }
    step('tab order', { data: walk });
  }
} catch (err) {
  result.error = err.message;
} finally {
  b.close();
}

console.log(JSON.stringify(result, null, 1));
