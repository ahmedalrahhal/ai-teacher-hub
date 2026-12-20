/* تنسيق رد المدرّس: ماركداون خفيف + معادلات، من غير أي مكتبة غير KaTeX لو موجود */
(function () {
'use strict';
function escapeHtml(str) {
  const div = document.createElement('div');
  div.textContent = str;
  return div.innerHTML;
}

/* الأرقام مع الأسماء: العربي بيفرّق بين المفرد والمثنى والجمع،
   و"3 حصة" و"2 أيام" هو أكتر حاجة بتخلّي الموقع يبان مترجم بالآلة. */

const AR_TEXT = /[\u0600-\u06FF\u0750-\u077F]/;
const MATH_WORDS = /^(sin|cos|tan|cot|sec|csc|log|ln|lim|max|min|abs|sqrt|dx|dy|dt|deg|cm|mm|km|kg|ms|mol|rad|mod|gcd|lcm)$/i;
const MATH_OPERATORS = /[=<>≤≥±×÷√∫^]/;
const MATH_VALUES = /[0-9\u03b1-\u03c9π°²³]/;

function mathEsc(s) {
  return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

// x^2 → <sup>2</sup> ، H_2O → <sub>2</sub>
function mathScripts(html) {
  return String(html)
    .replace(/\^\{([^{}]{1,20})\}/g, '<sup>$1</sup>')
    .replace(/\^(-?[0-9A-Za-z+\-]{1,6})/g, '<sup>$1</sup>')
    .replace(/_\{([^{}]{1,20})\}/g, '<sub>$1</sub>')
    .replace(/_([0-9]{1,3})(?![0-9])/g, '<sub>$1</sub>');
}

// سطر كامل معادلة؟ (من غير عربي، وفيه عملية رياضية، ومفيهوش كلام إنجليزي)
function looksLikeFormula(line) {
  const s = String(line).replace(/[`*_]/g, '').trim();
  if (!s || s.length > 160) return false;
  if (AR_TEXT.test(s)) return false;
  if (/[:：]$/.test(s)) return false;
  if (!MATH_OPERATORS.test(s)) return false;
  const assignmentOnly = /^[A-Za-z\u03b1-\u03c9][A-Za-z0-9_^{}]*\s*=\s*.+$/.test(s);
  if (!MATH_VALUES.test(s) && !assignmentOnly) return false;
  if (s.split(/\s+/).length > 20) return false;
  const words = s.match(/[A-Za-z]{3,}/g) || [];
  if (words.some(w => !MATH_WORDS.test(w))) return false;
  return true;
}

// معادلة جوه سطر عربي: بنلف الجزء اللاتيني/الرياضي بس
const MATH_RUN = /(^|[^A-Za-z0-9\u0600-\u06FF(])([A-Za-z\u03b1-\u03c9][A-Za-z0-9_^{}]*\s*=\s*[^\n،؛<>\u0600-\u06FF$]{1,30}|\d+(?:\.\d+)?\s*[+\-×÷*/]\s*\d+(?:\.\d+)?\s*=\s*[^\n،؛<>\u0600-\u06FF$]{1,30})/g;
// رياضة جوه السطر: أوامر LaTeX بتترسم بـKaTeX، والباقي بالرموز البسيطة
function inlineMathHtml(tex) {
  let t = String(tex == null ? '' : tex);
  // علامات الاتجاه المخفية (RLM/LRM) بتكسر KaTeX
  t = t.replace(/[\u200e\u200f\u061c\u202a-\u202e]/g, '');
  // MATH_RUN بيقف عند أول حرف عربي، فممكن يسيب \text{ مفتوح من غير قفلة
  t = t.replace(/\\(text|mathrm|operatorname)\{[^{}]*$/, '').trim();
  if (window.katex && /\\[A-Za-z]+/.test(t) && !mathHasArabic(t)) {
    try {
      const html = window.katex.renderToString(t, { displayMode: false, throwOnError: false, strict: false, output: 'html' });
      if (html.indexOf('katex-error') === -1) return html;
    } catch (e) {}
  }
  return mathScripts(mathEsc(t));
}

function mathInline(html) {
  return String(html)
    .split(/(<code>[\s\S]*?<\/code>|\$\$[\s\S]*?\$\$|\\\[[\s\S]*?\\\]|\\\([\s\S]*?\\\)|\$[^$\n]{1,400}\$)/g)
    .map((chunk, i) => {
      if (i % 2 === 1) return chunk;
      const store = [];
      const iso = (txt) => {
        store.push('<span class="math-inline" dir="ltr">' + inlineMathHtml(txt) + '</span>');
        return '\u0001' + (store.length - 1) + '\u0001';
      };
      const UNITS = 'm\\/s\\^?2?|km\\/h\\^?2?|kg\\/m\\^?3?|N\\/m\\^?2?|cm\\/s\\^?2?|mol\\/L|m\\/s';
      const out = chunk
        // 1) قوسين حوالين معادلة: ( ... ) أو [ ... ] كوحدة واحدة عشان الأقواس متتقلبش
        .replace(/([\(\[])([^()\[\]\n]{1,60}?=[^()\[\]\n]{1,60}?)([\)\]])/g, (m, open, inner, close) => {
          if (/[\u0600-\u06FF]/.test(inner) || !/[A-Za-z0-9]/.test(inner)) return m;
          return iso(open + inner.trim() + close);
        })
        // 2) معادلة جوه سطر عربي
        .replace(MATH_RUN, (m, pre, run) => {
          const trail = (run.match(/\s+$/) || [''])[0];
          return pre + iso(run.trim()) + trail;
        })
        // 3) رقم + وحدة قياس (8 m/s ، 9.8 m/s^2)
        .replace(new RegExp('(^|[^A-Za-z0-9\\u0600-\\u06FF/])(\\d+(?:\\.\\d+)?\\s?(?:' + UNITS + '))', 'g'),
          (m, pre, tok) => pre + iso(tok))
        // 4) رمز برمز أس/تحت السطر، ولو وراه وحدة قياس تتلف معاه
        .replace(new RegExp('(^|[^A-Za-z0-9\\u0600-\\u06FF(])((?:\\([A-Za-z0-9+*/.\\- ]{1,18}\\)|[A-Za-z0-9{}]{1,24})[\\^_][A-Za-z0-9{}()\\-]{1,12})(\\s?(?:' + UNITS + '))?', 'g'),
          (m, pre, tok, unit) => pre + iso(tok + (unit || '')));
      return out.replace(/\u0001(\d+)\u0001/g, (m, n) => store[Number(n)]);
    })
    .join('');
}

function inlineMd(str) {
  const html = String(str)
    // $...$ بيفضل زي ما هو عشان KaTeX يرسمه في renderMathHtml، إلا لو جواه عربي (ده مش رياضة)
    .replace(/(^|[^$])\$([^$\n]{1,80})\$(?!\$)/g, (m, pre, body) => /[\u0600-\u06FF]/.test(body) ? pre + body : m)
    .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
    .replace(/(^|[^*])\*([^*\n]+)\*/g, '$1<em>$2</em>')
    .replace(/`([^`]+)`/g, '<code>$1</code>');
  return mathInline(html);
}

// ── رسم المعادلات: KaTeX محلي، ولو فشل أي جزء بيرجع نص عادي ──
function latexCleanup(html) {
  let out = String(html);
  out = out.replace(/\\text\{([^{}]{1,40})\}/g, '$1');
  out = out.replace(/\\mathrm\{([^{}]{1,40})\}/g, '$1');
  out = out.replace(/\\times/g, '×').replace(/\\div/g, '÷').replace(/\\cdot/g, '·');
  out = out.replace(/\\frac\{([^{}]{1,40})\}\{([^{}]{1,40})\}/g, '($1)/($2)');
  out = out.replace(/\\left|\\right/g, '');
  out = out.replace(/\\\\/g, ' ');
  out = out.replace(/\\[,;:! ]/g, ' ');
  return out;
}

// حارس: أي معادلة فيها حروف عربي متتسلمش لـ KaTeX خالص.
// KaTeX مش بيعرف العربي، فبيطلع رموز حمرا أو بيلخبط ترتيب الكلام.
// بنشيل أوامر LaTeX ونسيبها نص عادي، فتظهر مقروءة بدل ما تظهر مكسورة.
const ARABIC_IN_MATH = /[\u0600-\u06FF]/;
function mathHasArabic(tex) { return ARABIC_IN_MATH.test(String(tex || '')); }

// بنحوّل المعادلة لنص عادي مقروء: نشيل أوامر LaTeX، ونحوّل الأسس لرموز مرتفعة
const SUP_MAP = { '0': '\u2070', '1': '\u00b9', '2': '\u00b2', '3': '\u00b3', '4': '\u2074', '5': '\u2075', '6': '\u2076', '7': '\u2077', '8': '\u2078', '9': '\u2079', '-': '\u207b' };
// أي كلمة عربي جوه المعادلة وبره \text بتتلف في \text بمسافات حوالينها
function wrapStrayArabic(tex) {
  return String(tex || '').split(/(\\(?:text|mathrm|operatorname)\{[^{}]*\})/g).map(part => {
    if (/^\\(?:text|mathrm|operatorname)\{/.test(part)) return part;
    // بناخد الأس اللي بعد الكلمة معاها، عشان ^2 تفضل لازقة في اللي قبلها وميحصلش خطأ
    return part.replace(/[\u0600-\u06FF](?:[\u0600-\u06FF\s\/.,\-]*[\u0600-\u06FF])?(\s*\^\{[^{}]*\}|\s*\^[-\w]+)?/g, (m, sup) => {
      const run = sup ? m.slice(0, m.length - sup.length) : m;
      return '\\,\\text{' + run.trim() + '}' + (sup ? sup.replace(/\s+/g, '') : '') + '\\,';
    });
  }).join('');
}

function plainMath(tex) {
  let s = latexCleanup(String(tex || ''));
  s = s.replace(/\^\s*\{?(-?\d+)\}?/g, (m, g) => g.split('').map(c => SUP_MAP[c] || c).join(''));
  // كل كلمة عربي في عزلتها، عشان الترتيب ميتلخبطش لما يكون فيه / أو أقواس بينهم
  s = s.replace(/[\u0600-\u06FF](?:[\u0600-\u06FF\s\/.,\-]*[\u0600-\u06FF])?/g, run => '<bdi dir="rtl">' + run.trim() + '</bdi>');
  s = s.replace(/\s{2,}/g, ' ').trim();
  return s;
}

function renderMathHtml(html) {
  if (!html) return html;
  let out = String(html);
  if (window.katex) {
    const draw = (rawTex, display) => {
      // علامات الاتجاه المخفية بتكسر KaTeX
      const tex = String(rawTex == null ? '' : rawTex).replace(/[\u200e\u200f\u061c\u202a-\u202e]/g, '');
      const hasAr = mathHasArabic(tex);
      const plain = () => '<span class="math-plain" dir="ltr">' + plainMath(tex) + '</span>';
      const opts = { displayMode: display, throwOnError: false, strict: false, output: 'html' };
      try {
        if (!hasAr) return window.katex.renderToString(tex, opts);
        // العربي اللي بره \text بيتلف في \text قبل KaTeX، وبعدين لو KaTeX لسه زعلان
        // (رموز حمرا) بنسيبها نص عادي مقروء بدل ما الطالب يشوف معادلة مكسورة.
        const wrapped = wrapStrayArabic(tex);
        const html = window.katex.renderToString(wrapped, opts);
        if (html.indexOf('katex-error') !== -1) return plain();
        return html;
      } catch (e) {
        return hasAr ? plain() : latexCleanup(tex);
      }
    };
    const block = (tex) => '<span class="math-block" dir="ltr">' + draw(tex, true) + '</span>';
    out = out.replace(/\$\$([\s\S]{1,600}?)\$\$/g, (m, t) => block(t));
    out = out.replace(/\\\[([\s\S]{1,600}?)\\\]/g, (m, t) => block(t));
    out = out.replace(/\\\(([\s\S]{1,600}?)\\\)/g, (m, t) => draw(t, false));
    out = out.replace(/(^|[^\\$])\$([^$]{1,400})\$/g, (m, p, t) => p + draw(t, false));
  }
  return latexCleanup(out);
}

function formatAiText(raw) { return renderMathHtml(formatAiTextRaw(raw)); }

function formatAiTextRaw(raw) {
  /* نص الموديل ممكن يوصل فيه وسم HTML خام: بنفك الترميز اللي جاي من السيرفر وبعدين نهرّب كله،
     فأي وسم بيظهر في النتيجة يكون وسم إحنا اللي كتبناه، مش وسم جاي من الإجابة */
  let t = escapeHtml(String(raw || '')
    .replace(/&gt;/g, '>').replace(/&lt;/g, '<').replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'").replace(/&amp;/g, '&'))
    .replace(/\r\n?/g, '\n');
  const lines = t.split('\n');
  const out = [];
  let list = null;
  let code = null;   // { lang, buf } — كتلة كود مفتوحة
  const closeList = () => { if (list) { out.push('<' + list.tag + '>' + list.items.join('') + '</' + list.tag + '>'); list = null; } };
  const flushCode = () => {
    if (!code) return;
    const label = code.lang ? '<span class="code-lang">' + escapeHtml(code.lang) + '</span>' : '';
    out.push('<div class="code-block">' + label + '<pre dir="ltr"><code>' + code.buf.join('\n') + '</code></pre></div>');
    code = null;
  };
  for (let ln = 0; ln < lines.length; ln++) {
    const rawLine = lines[ln];
    const trimmed = rawLine.trim();
    const fence = trimmed.match(/^```\s*([A-Za-z0-9+#._-]{0,14})\s*$/);
    if (code) {
      if (fence) flushCode();
      else code.buf.push(rawLine);
      continue;
    }
    if (fence) { closeList(); code = { lang: fence[1] || '', buf: [] }; continue; }
    const line = trimmed;
    if (!line) { closeList(); continue; }
    if (/^([-*_=])\1{2,}$/.test(line)) { closeList(); out.push('<hr>'); continue; }
    if (/^>/.test(line)) { closeList(); out.push('<blockquote>' + inlineMd(line.replace(/^>\s?/, '')) + '</blockquote>'); continue; }
    const h = line.match(/^#{1,6}\s*(.+)$/);
    if (h) { closeList(); out.push('<h3>' + inlineMd(h[1]) + '</h3>'); continue; }
    const li = line.match(/^(?:[-•*+]|(\d+)[.)])\s+(.+)$/);
    if (li) {
      /* القوائم المرقّمة تفضل مرقّمة: خطوات الحل بتتقرا أسهل بالأرقام */
      const tag = li[1] ? 'ol' : 'ul';
      if (list && list.tag !== tag) closeList();
      if (!list) list = { tag: tag, items: [] };
      list.items.push('<li>' + inlineMd(li[2] || li[1]) + '</li>');
      continue;
    }
    // جدول ماركداون: سطر |...| وتحته سطر فاصل |---|---|
    if (/^\|/.test(line) && ln + 1 < lines.length && /^\|[:\-\s|]+\|?$/.test(lines[ln + 1].trim())) {
      closeList();
      const cells = (row) => row.trim().replace(/^\|/, '').replace(/\|$/, '').split('|').map(c => c.trim());
      const head = cells(line);
      const rows = [];
      let j = ln + 2;
      while (j < lines.length && /^\|/.test(lines[j].trim())) { rows.push(cells(lines[j].trim())); j++; }
      ln = j - 1;
      const cellDir = (c) => (/[A-Za-z0-9]/.test(c) && !/[\u0600-\u06FF]/.test(c)) ? ' dir="ltr"' : '';
      out.push('<div class="answer-table-wrap"><table class="answer-table"><thead><tr>' +
        head.map(c => '<th' + cellDir(c) + '>' + inlineMd(c) + '</th>').join('') + '</tr></thead><tbody>' +
        rows.map(r => '<tr>' + r.map(c => '<td' + cellDir(c) + '>' + inlineMd(c) + '</td>').join('') + '</tr>').join('') +
        '</tbody></table></div>');
      continue;
    }
    if (looksLikeFormula(line)) {
      closeList();
      out.push('<div class="math-block" dir="ltr">' + mathScripts(mathEsc(line)) + '</div>');
      continue;
    }
    closeList();
    out.push('<p>' + inlineMd(line) + '</p>');
  }
  flushCode();
  closeList();
  return out.join('');
}

/* شريط التقييم/الحل لوضع حلّ الواجب: نفس الشكل في الإجابة الجديدة وفي المحادثة لما تتفتح تاني */

window.ATH = window.ATH || {};
window.ATH.fmt = { escapeHtml: escapeHtml, formatAiText: formatAiText, formatAiTextRaw: formatAiTextRaw, inlineMd: inlineMd };
})();
