/* ============================================================
   AI TEACHER HUB — server.js (OPENROUTER VERSION)
   Node.js + Express backend
   - Hides API key from frontend
   - /ask-ai endpoint
   - Lesson context injection
   - Rate limiting & validation
   ============================================================ */

// ── Load env variables from .env file ──
require('dotenv').config();

const express      = require('express');
const cors         = require('cors');
const path         = require('path');
const rateLimit    = require('express-rate-limit');
const cookieParser = require('cookie-parser');

const db   = require('./db');
const auth = require('./auth');

const app  = express();
const PORT = process.env.PORT || 3000;

// ──────────────────────────────────────────────────────────────
// CONFIGURATION
// ──────────────────────────────────────────────────────────────

// OpenRouter API Key
const OPENROUTER_API_KEY = process.env.OPENROUTER_API_KEY;

// تشخيص فوري وقت تشغيل السيرفر — يوضح فورًا لو مفتاح الـ API مش متحمّل صح من .env
if (!OPENROUTER_API_KEY || OPENROUTER_API_KEY === 'PUT_YOUR_API_KEY_HERE') {
  console.warn('⚠️  تحذير: OPENROUTER_API_KEY مش موجود أو لسه Placeholder — تأكد من ملف .env بجانب server.js.');
} else {
  console.log(`✅ OPENROUTER_API_KEY محمّل بنجاح (${OPENROUTER_API_KEY.slice(0, 8)}...، طوله ${OPENROUTER_API_KEY.length} حرف)`);
}

// Model (OpenRouter supports many models)
// الموديل الافتراضي موديل مجاني على OpenRouter (بيدعم الصور كمان)، عشان النسخة التجريبية
// متصرفش فلوس من رصيد صاحب المفتاح. لو عايز تغيّره، حدّد AI_MODEL في متغيرات البيئة.
const AI_MODEL = process.env.AI_MODEL || 'particle-ai/particle-1:free';
// موديلات احتياطية: لو الموديل الأساسي رجّع 429 (محدود من المزوّد) أو رد فاضي، بنجرّب اللي بعده
const AI_MODEL_FALLBACKS = (process.env.AI_MODEL_FALLBACKS || 'nvidia/nemotron-3.5-super-vl:free,openrouter/free')
  .split(',').map(m => m.trim()).filter(Boolean)
  .filter(m => !/gemini|google\//i.test(m));
const AI_MAX_TOKENS = 1500;

// دالة واحدة لكل نداءات OpenRouter: بتحاول الموديل الأساسي وبعدين الاحتياطي، وبترجّع المحتوى أو سبب الفشل
// ── سلسلة المزوّدين: Groq بس. OpenRouter موجود ورا فلاج مقفول، والبنك المحلي هو آخر حل ──
// كل مزوّد بيتفعّل لو مفتاحه موجود في البيئة. لو مزوّد رجّع 429 أو حصة خلصت،
// بنعدّي للي بعده من غير ما نطلع الخطأ للمستخدم.
const PROVIDERS = [
  {
    id: 'groq',
    enabled: () => !!process.env.GROQ_API_KEY,
    model: () => GROQ_TEXT_MODEL()
  },
  {
    id: 'openrouter',
    // مسار متقفل: شغّله بس لما شروط الموديلات اللي ورا الراوتر تتراجع ويوافق عليها صاحب الحساب
    enabled: () => !!OPENROUTER_API_KEY && process.env.ALLOW_OPENROUTER_FALLBACK === '1',
    model: () => AI_MODEL
  }
];

// عدّاد يومي بسيط لكل مزوّد عشان نعرف فاضل كام
const providerUsage = Object.create(null);
function usageKey(provider) { return `${new Date().toISOString().slice(0, 10)}|${provider}`; }
function bumpUsage(provider) {
  const k = usageKey(provider);
  providerUsage[k] = (providerUsage[k] || 0) + 1;
  return providerUsage[k];
}
function usageSnapshot() {
  const out = {};
  for (const p of ['groq', 'openrouter']) out[p] = providerUsage[usageKey(p)] || 0;
  return out;
}
const PROVIDER_FACTS = {
  groq: {
    scope: 'per account',
    reset: 'daily (UTC)',
    tier: 'free tier'
  },
  openrouter: {
    scope: 'per account, capacity governed globally - extra keys or accounts do not add capacity',
    reset: 'daily, UTC (limit_reset from the key endpoint)',
    tier: 'free models only (:free suffix), daily request cap'
  }
};

app.get('/health/ai', async (req, res) => {
  const day = todayKey();
  let quotaRows = [];
  try { quotaRows = await db.prepare('SELECT provider, exhausted_at, last_error FROM provider_quota WHERE day = ?').all(day); } catch {}
  const quotaBy = Object.fromEntries(quotaRows.map(r => [r.provider, r]));

  let openrouterLive = null;
  if (OPENROUTER_API_KEY) {
    try {
      const r = await fetch('https://openrouter.ai/api/v1/key', { headers: { Authorization: `Bearer ${OPENROUTER_API_KEY}` } });
      const d = await r.json();
      const info = d && d.data ? d.data : null;
      if (info) openrouterLive = {
        is_free_tier: info.is_free_tier,
        limit_remaining: info.limit_remaining ?? null,
        limit_reset: info.limit_reset ?? null,
        free_model_daily_requests: info.free_model_daily_requests ?? null,
        usage_daily: info.usage_daily ?? null
      };
    } catch {}
  }

  let cached = { stored: 0, hits: 0 };
  try { const r = await db.prepare('SELECT COUNT(*) AS n, COALESCE(SUM(hits),0) AS hits FROM answer_cache').get(); cached = { stored: r.n, hits: r.hits }; } catch {}

  res.json({
    now_utc: new Date().toISOString(),
    quota_day: day,
    providers: PROVIDERS.map(p => {
      const q = quotaBy[p.id];
      return {
        id: p.id,
        enabled: p.enabled(),
        model: p.model(),
        key_configured: p.id === 'groq' ? !!process.env.GROQ_API_KEY : !!OPENROUTER_API_KEY,
        used_today: usageSnapshot()[p.id] || 0,
        exhausted_today: !!q,
        exhausted_at: q ? q.exhausted_at : null,
        last_error: q ? q.last_error : null,
        quota_scope: PROVIDER_FACTS[p.id].scope,
        resets: PROVIDER_FACTS[p.id].reset,
        tier: PROVIDER_FACTS[p.id].tier,
        ...(p.id === 'openrouter' && openrouterLive ? { openrouter_key: openrouterLive } : {})
      };
    }),
    cached_answers: cached,
    quota_write_error: quotaWriteError,
    exhausted_memory: Object.entries(exhaustedCache).map(([k, v]) => `${k}@${v}`)
  });
});

// في نوعين 429 مختلفين خالص، وكانوا بيتعاملوا كإنهم حاجة واحدة:
//  - حد في الدقيقة (مؤقت): بيتحل بالاستنى ثانية ونحاول تاني.
//  - حد يومي حقيقي (خلصت الحصة): ده بس اللي يستاهل يقفل اليوم على المزوّد.
// قبل كده أي 429 من طالب واحد كان بيقفل المعلم على الكل لحد تاني يوم.
const DAILY_QUOTA_HINTS = ['per day', 'per-day', 'daily', 'free-models-per-day', 'requests per day', 'tokens per day', 'rpd', 'tpd', 'per 24 hours', 'insufficient_quota', 'credit balance'];
const TRANSIENT_QUOTA_HINTS = ['per minute', 'per-minute', 'requests per minute', 'tokens per minute', 'rpm', 'tpm', 'too many requests', 'rate limit reached', 'rate_limit_exceeded'];

function classify429(res, text) {
  const t = String(text || '').toLowerCase();
  if (DAILY_QUOTA_HINTS.some(h => t.includes(h))) return 'daily';
  try {
    const h = res && res.headers;
    if (h) {
      const reset = `${h.get('x-ratelimit-reset-requests') || ''} ${h.get('x-ratelimit-reset-tokens') || ''}`;
      if (/\d+\s*d/i.test(reset)) return 'daily';   // نافذة التصفير بالأيام
    }
  } catch {}
  if (TRANSIENT_QUOTA_HINTS.some(h => t.includes(h))) return 'transient';
  // المجهول بنعتبره مؤقت، عشان مانقفلش اليوم بالغلط
  return 'transient';
}

const sleep = (ms) => new Promise(r => setTimeout(r, ms));
function retryAfterMs(res) {
  let secs = NaN;
  try { secs = Number(res && res.headers && res.headers.get('retry-after')); } catch {}
  if (isFinite(secs) && secs > 0) return Math.min(secs * 1000, 4000);
  return 1200;
}

// بيحاول تاني على الحد المؤقت بس، وبيرجّع الحد اليومي زي ما هو عشان يتسجّل
async function fetchRateAware(url, init, retries = 2) {
  let last = null;
  for (let attempt = 0; ; attempt++) {
    const res = await fetch(url, init);
    if (res.ok) return { res, text: null, kind: null };
    const text = await res.text().catch(() => '');
    if (res.status !== 429) return { res, text, kind: null };
    const kind = classify429(res, text);
    if (kind === 'daily') return { res, text, kind };
    last = { res, text, kind };
    if (attempt >= retries) return last;
    await sleep(retryAfterMs(res));
  }
}

function splitSystem(messages) {
  const sys = messages.filter(m => m.role === 'system').map(m => m.content).join('\n');
  const rest = messages.filter(m => m.role !== 'system').map(m => ({ role: m.role === 'assistant' ? 'model' : 'user', content: m.content }));
  return { sys, rest };
}

const GROQ_TEXT_MODEL = () => process.env.GROQ_MODEL || 'openai/gpt-oss-120b';
const GROQ_VISION_MODEL = () => process.env.GROQ_VISION_MODEL || 'qwen/qwen3.8-27b';

async function callGroq({ messages, maxTokens, responseFormat, vision }) {
  const groqModel = vision ? GROQ_VISION_MODEL() : GROQ_TEXT_MODEL();
  const sent = await fetchRateAware('https://api.groq.com/openai/v1/chat/completions', {
    method: 'POST',
    headers: { Authorization: `Bearer ${process.env.GROQ_API_KEY}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      model: groqModel,
      messages,
      max_tokens: maxTokens || 1500,
      ...(responseFormat ? { response_format: responseFormat } : {})
    })
  });
  const r = sent.res;
  const text = sent.text !== null ? sent.text : await r.text();
  let data = null; try { data = JSON.parse(text); } catch {}
  if (!r.ok) return { ok: false, quota: sent.kind === 'daily', rateLimited: sent.kind === 'transient', error: sent.kind === 'daily' ? 'groq 429 daily' : `groq ${r.status}` };
  const content = data?.choices?.[0]?.message?.content;
  if (!content || !String(content).trim()) return { ok: false, quota: false, error: 'groq empty' };
  return { ok: true, content, model: groqModel };
}

async function callOpenRouter({ messages, maxTokens, responseFormat }) {
  let lastError = 'openrouter error';
  let quota = false;
  for (const model of [AI_MODEL, ...AI_MODEL_FALLBACKS]) {
    try {
      const sent = await fetchRateAware('https://openrouter.ai/api/v1/chat/completions', {
        method: 'POST',
        headers: { Authorization: `Bearer ${OPENROUTER_API_KEY}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ model, messages, max_tokens: maxTokens, ...(responseFormat ? { response_format: responseFormat } : {}) })
      });
      const r = sent.res;
      const text = sent.text !== null ? sent.text : await r.text();
      let data = null; try { data = JSON.parse(text); } catch {}
      if (!r.ok) {
        lastError = data?.error?.message || `openrouter ${r.status}`;
        if (sent.kind === 'daily') quota = true;
        continue;
      }
      const content = data?.choices?.[0]?.message?.content;
      if (!content || !String(content).trim()) { lastError = 'empty reply'; continue; }
      return { ok: true, content, model };
    } catch (err) { lastError = 'openrouter network'; }
  }
  return { ok: false, quota, error: lastError };
}

// الاسم القديم محفوظ عشان بقية الملف بينادي عليه
async function openRouterChat({ messages, maxTokens, responseFormat, vision }) {
  const errors = [];
  let minuteLimited = false;
  for (const p of PROVIDERS) {
    if (!p.enabled()) continue;
    if (await isExhausted(p.id)) { errors.push(`${p.id}: quota (skipped today)`); continue; }
    try {
      const fn = p.id === 'groq' ? callGroq : callOpenRouter;
      const res = await fn({ messages, maxTokens, responseFormat, vision });
      if (res.ok) {
        const n = bumpUsage(p.id);
        console.log(`AI answered by ${p.id} (${res.model}) — ${n} calls today`);
        return res;
      }
      if (res.rateLimited) minuteLimited = true;
      errors.push(`${p.id}: ${res.error}${res.quota ? ' (quota)' : ''}`);
      if (res.quota) await markExhausted(p.id, res.error);
      console.warn(`AI provider ${p.id} failed: ${res.error}${res.quota ? ' [quota]' : ''}`);
    } catch (e) {
      errors.push(`${p.id}: network`);
    }
  }
  return { ok: false, rateLimited: minuteLimited, error: errors.join(' | ') || 'no provider configured' };
}

// ──────────────────────────────────────────────────────────────
// الحصة المجانية: بنسجّل المزوّد اللي خلصت حصته النهاردة ونتخطاه
// ──────────────────────────────────────────────────────────────
function todayKey() {
  const now = new Date();
  const pacific = new Date(now.toLocaleString('en-US', { timeZone: 'America/Los_Angeles' }));
  return pacific.toISOString().slice(0, 10);
}
const exhaustedCache = Object.create(null);
let quotaWriteError = null;
async function markExhausted(provider, err) {
  const day = todayKey();
  exhaustedCache[provider] = day;
  try {
    await db.prepare("INSERT OR REPLACE INTO provider_quota (day, provider, exhausted_at, last_error) VALUES (?, ?, datetime('now'), ?)")
      .run(day, provider, String(err || '').slice(0, 160));
    quotaWriteError = null;
  } catch (e) { quotaWriteError = `${provider}: ${String(e && e.message || e).slice(0, 160)}`; }
}
async function isExhausted(provider) {
  const day = todayKey();
  if (exhaustedCache[provider] === day) return true;
  try {
    const row = await db.prepare('SELECT 1 AS hit FROM provider_quota WHERE day = ? AND provider = ?').get(day, provider);
    if (row) { exhaustedCache[provider] = day; return true; }
  } catch {}
  return false;
}
const QUOTA_MESSAGE = 'الحصة المجانية للمعلم الذكي خلصت النهاردة. تقدر تذاكر من الدروس والأسئلة والاختبارات المحفوظة عادي، والمعلم يرجع بكرة مع تجديد الحصة.';
/* الصور بتاكل توكنز أسرع من النص بكتير، فحد المعدل بيجيلها قبل ما الحصة اليومية تخلص */
const PHOTO_RATE_MESSAGE = 'الصور محتاجة شوية وقت بين كل صورة، جرّب تاني بعد دقيقة.';

// ── حارس اللغة: ممنوع كلمة لاتينية داخل إجابة عربية (غير الرموز والوحدات) ──
const PROMPT_VERSION = 'v10-no-invented-numbers';
const LATIN_ALLOW = new Set(['kg','cm','mm','km','ml','hz','ph','dna','rna','atp','n','j','w','v','a','f','m','s','g','l','c','k','mol','pa','sin','cos','tan','log','ln','x','y','z','ohm','ml','gm','mmhg','nm','kj','kw','kwh']);
function latinWordsIn(text) {
  const words = String(text || '').match(/[A-Za-z][A-Za-z0-9/²³.\-]*/g) || [];
  return [...new Set(words.filter(w => /[A-Za-z]{3,}/.test(w) && !LATIN_ALLOW.has(w.toLowerCase())))];
}

// رد توضيحي: سؤال قصير بدل بنية الرد الكاملة. ده مايتخزّنش في الكاش
// عشان لو الطالب وضّح سؤاله بعدها ياخد إجابة حقيقية مش نفس السؤال التوضيحي.
function isClarification(answer) {
  const t = String(answer || '').trim();
  if (!t) return true;
  if (/الإجابة المختصرة|الحل الكامل|^\s*\d\.\s/m.test(t)) return false;
  if (t.length > 600) return false;
  return /[؟?]\s*$/.test(t) || t.length < 220;
}

// ── كاش الإجابات ──
function cacheKeyFor(mode, question, lesson, lang) {
  const lessonKey = lesson ? `${lesson.grade || ''}|${lesson.subject || ''}|${lesson.lesson || ''}|${String(lesson.content || '').slice(0, 120)}` : '';
  const raw = `${PROMPT_VERSION}|${mode}|${lang || 'ar'}|${question}|${lessonKey}`;
  let h = 5381;
  for (let i = 0; i < raw.length; i++) h = ((h * 33) ^ raw.charCodeAt(i)) >>> 0;
  return 'a' + h.toString(36) + raw.length.toString(36);
}
async function readCache(key) {
  try {
    const row = await db.prepare('SELECT answer, model FROM answer_cache WHERE key = ?').get(key);
    if (row) {
      db.prepare('UPDATE answer_cache SET hits = hits + 1 WHERE key = ?').run(key).catch(() => {});
      return { answer: row.answer, model: row.model, cached: true };
    }
  } catch {}
  return null;
}
async function writeCache(key, answer, model) {
  try {
    await db.prepare('INSERT OR REPLACE INTO answer_cache (key, answer, model, hits) VALUES (?, ?, ?, COALESCE((SELECT hits FROM answer_cache WHERE key = ?), 0))')
      .run(key, String(answer).slice(0, 20000), String(model || ''), key);
  } catch (e) { quotaWriteError = `cache: ${String(e && e.message || e).slice(0, 160)}`; }
}

// ──────────────────────────────────────────────────────────────
// البث المباشر: بنقرأ SSE من المزوّد ونمرّر النص أول بأول
// ──────────────────────────────────────────────────────────────
async function* sseEvents(stream) {
  const reader = stream.getReader();
  const dec = new TextDecoder();
  let buf = '';
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    buf += dec.decode(value, { stream: true });
    let idx;
    while ((idx = buf.indexOf('\n')) >= 0) {
      const line = buf.slice(0, idx).trim();
      buf = buf.slice(idx + 1);
      if (line.startsWith('data:')) yield line.slice(5).trim();
    }
  }
  const tail = buf.trim();
  if (tail.startsWith('data:')) yield tail.slice(5).trim();
}

// بيحاول المزوّدين بالترتيب، وبيرجّع أول واحد قدر يبدأ يبث فعلاً
async function streamAnswer({ messages, maxTokens, onDelta }) {
  const errors = [];
  for (const p of PROVIDERS) {
    if (!p.enabled()) continue;
    if (await isExhausted(p.id)) { errors.push(`${p.id}: quota (skipped today)`); continue; }
    let started = false;
    const emit = (t) => { if (t) { started = true; onDelta(t); } };
    try {

      const isGroq = p.id === 'groq';
      const url = isGroq ? 'https://api.groq.com/openai/v1/chat/completions' : 'https://openrouter.ai/api/v1/chat/completions';
      const key = isGroq ? process.env.GROQ_API_KEY : OPENROUTER_API_KEY;
      const models = isGroq ? [process.env.GROQ_MODEL || 'llama-3.3-70b-versatile'] : [AI_MODEL, ...AI_MODEL_FALLBACKS];
      let okModel = null;
      for (const model of models) {
        const sent = await fetchRateAware(url, {
          method: 'POST',
          headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
          body: JSON.stringify({ model, messages, max_tokens: maxTokens, stream: true })
        });
        const r = sent.res;
        if (!r.ok) {
          if (sent.kind === 'daily') {
            errors.push(`${p.id} 429 daily`);
            await markExhausted(p.id, `429 daily: ${String(sent.text || '').slice(0, 120)}`);
          } else {
            errors.push(`${p.id} ${r.status}`);
          }
          continue;
        }
        for await (const ev of sseEvents(r.body)) {
          if (!ev || ev === '[DONE]') continue;
          let data = null; try { data = JSON.parse(ev); } catch { continue; }
          emit(data?.choices?.[0]?.delta?.content);
        }
        if (started) { okModel = model; break; }
      }
      if (started) { bumpUsage(p.id); return { ok: true, model: okModel || p.model() }; }
      errors.push(`${p.id} empty`);
    } catch (e) {
      errors.push(`${p.id} network`);
    }
  }
  return { ok: false, error: errors.join(' | ') || 'no provider configured' };
}

// ── سياق تعليمي: صف الطالب + بنية الرد الإلزامية ──
function gradeBandText(lesson) {
  const g = String((lesson && (lesson.grade || lesson.gradeCode)) || '');
  const code = (g.match(/\d+/) || [])[0];
  const n = code ? parseInt(code, 10) : null;
  let band = '';
  if (n && n >= 1 && n <= 6) band = 'الطالب في المرحلة الابتدائية: جمل قصيرة، كلمات سهلة، أمثلة من حياته اليومية، ومن غير مصطلحات معقدة.';
  else if (n && n >= 7 && n <= 9) band = 'الطالب في المرحلة الإعدادية: اشرح بخطوات واضحة مع تعريف المصطلح قبل استخدامه.';
  else if (n && n >= 10 && n <= 12) band = 'الطالب في المرحلة الثانوية: مستوى الامتحان، ركّز على خطوات الحل والقواعد اللي بتتكرر في الامتحانات.';
  if (!band) return '';
  return `\n## مستوى الطالب\n- الصف: ${g}\n- ${band}\n`;
}

// ── فحص اتفاق أرقام "الحل الكامل" مع "الإجابة المختصرة" ──
// الهدف: لو القسم 3 حلّ مسألة بأرقام غير أرقام الطالب، ده غلط لازم يتلقط مش يتشحن.
function normDigits(s) {
  return String(s || '')
    .replace(/[٠-٩]/g, d => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d)))
    .replace(/[۰-۹]/g, d => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(d)));
}

const WORKED_NAMES = /^(الحل الكامل|مثال محلول)(\s|—|:|$)/;
const SECOND_NAMES = /^(مثال تاني)/;
const SHORT_NAMES = /^(الإجابة المختصرة|الخلاصة|نص المسألة)/;
// أي عنوان تاني بيقفل قسم الإجابة المختصرة، عشان أرقام خطوات الحل متتحسبش كإجابة
const STEPS_NAMES = /^(الخطوات|الحل خطوة بخطوة|الطريقة|المعطيات|الحل|الأسئلة|الإجابات|النقاط الأساسية|اللي بيتسأل عليه)/;

function numbersIn(s) {
  // بنشيل ترقيم السطور (1. / 2) ) عشان أرقام الترقيم متتحسبش كمعطيات
  const cleaned = String(s || '').split('\n').map(l => l.replace(/^\s*\d+\s*[.)]\s+/, '')).join('\n');
  return (cleaned.match(/\d+(?:\.\d+)?/g) || []).map(Number).filter(n => isFinite(n));
}

// بنقسّم الرد لسكشنز على أساس عناوين السطور، مش على أساس أول كلمة في النص،
// عشان كلمة زي "الحل الكامل" لو جت جوه الشرح متقطعش الرد.
// بنشيل علامات الماركداون (#، **، الترقيم، الشرطة) عشان نتعرف على عنوان القسم في أي شكل
function headingText(line) {
  return String(line || '')
    .replace(/^\s*#{1,6}\s*/, '')
    .replace(/\*\*/g, '')
    .replace(/^\s*[-–—*+]\s+/, '')
    .replace(/^\s*\d+\s*[.)]\s*/, '')
    .replace(/[：:]\s*$/, '')
    .trim();
}

function sectionsOf(t) {
  const lines = String(t || '').split('\n');
  const out = [];
  let cur = { key: null, lines: [] };
  for (const line of lines) {
    const plain = headingText(line);
    let key = null;
    if (SHORT_NAMES.test(plain)) key = 'short';
    else if (WORKED_NAMES.test(plain)) key = 'worked';
    else if (SECOND_NAMES.test(plain)) key = 'second';
    else if (STEPS_NAMES.test(plain)) key = 'steps';
    if (key) { out.push(cur); cur = { key, lines: [plain] }; }
    else cur.lines.push(line);
  }
  out.push(cur);
  return out;
}

// { applicable, ok, primary, worked }
function workedNumbersCheck(answer) {
  const t = normDigits(answer);
  const secs = sectionsOf(t);
  const short = secs.find(s => s.key === 'short');
  const wIdx = secs.findIndex(s => s.key === 'worked');
  if (!short || wIdx < 0) return { applicable: false, ok: true };
  // قسم الحل الكامل بيقف بس عند قسم إجابة تاني أو مثال تاني، مش عند عناوين جواه
  // زي "الحل خطوة بخطوة" اللي بتبقى جزء من الحل نفسه
  let workedLines = [];
  for (let i = wIdx; i < secs.length; i++) {
    if (i > wIdx && (secs[i].key === 'second' || secs[i].key === 'short')) break;
    workedLines = workedLines.concat(secs[i].lines);
  }
  const shortNums = numbersIn(short.lines.join('\n'));
  if (!shortNums.length) return { applicable: false, ok: true };   // سؤال مفهومي: مفيش أرقام تتطبّق
  const workedNums = numbersIn(workedLines.join('\n'));
  if (!workedNums.length) return { applicable: false, ok: true };  // مفيش أرقام في الحل: مش حالة الفحص
  // تسامح 1% عشان التقريب (392 و 392.4 نفس الإجابة)
  const close = (a, b) => Math.abs(a - b) <= Math.max(1e-9, Math.abs(b) * 0.01);
  const found = n => workedNums.some(w => close(w, n));
  // بنقبل لو أي رقم من الإجابة المختصرة ظهر في الحل الكامل، عشان مفيش حذف بالغلط
  const ok = shortNums.some(found);
  const primary = shortNums.slice().reverse().find(n => !found(n)) || shortNums[shortNums.length - 1];
  return { applicable: true, ok, primary, worked: workedNums.slice(-6) };
}

// لو التصحيح فشل كمان مرة، بنشيل قسم الحل الكامل بدل ما الطالب يقرأ أرقام غلط
function dropWorkedSection(answer) {
  const t = String(answer || '');
  const lines = t.split('\n');
  let dropFrom = -1, dropTo = lines.length;
  for (let i = 0; i < lines.length; i++) {
    const plain = headingText(lines[i]);
    if (dropFrom < 0 && WORKED_NAMES.test(plain)) { dropFrom = i; continue; }
    if (dropFrom >= 0 && (SHORT_NAMES.test(plain) || WORKED_NAMES.test(plain) || SECOND_NAMES.test(plain))) { dropTo = i; break; }
  }
  if (dropFrom < 0) return t;
  return lines.slice(0, dropFrom).concat(lines.slice(dropTo)).join('\n').replace(/\n{3,}/g, '\n\n').trim();
}

// محاولة تصحيح واحدة بس، عشان الكوتة المجانية
async function retryWorkedNumbers(messages, prevAnswer, primary) {
  try {
    const ai = await openRouterChat({
      messages: [
        ...messages,
        { role: 'assistant', content: String(prevAnswer || '').slice(0, 4000) },
        { role: 'user', content: `الحل الكامل في ردك مش بيوصل لنفس الإجابة. الإجابة المختصرة بتقول ${primary}، فلازم نفس الرقم يظهر في الحل الكامل لأنك بتحل نفس السؤال بنفس معطياته. أعد كتابة الرد كله بنفس البنية، والقسم 3 يستخدم أرقام السؤال زي ما هي من غير تغيير.` }
      ],
      maxTokens: AI_MAX_TOKENS
    });
    return ai.ok ? String(ai.content || '') : null;
  } catch (e) {
    return null;
  }
}

function answerStructure(mode) {
  if (mode === 'voice') return '';
  if (mode === 'quiz') return '';
  const common = `
## بنية الرد — إلزامية
1. **الإجابة المختصرة** — سطر أو سطرين بس، الإجابة المباشرة على السؤال من غير مقدمة.
2. **الخطوات** — من 3 لـ 6 خطوات مرقّمة، كل خطوة سطر واحد يوضّح السبب مش النتيجة بس.
3. **الحل الكامل** — القسم ده للسؤال اللي فيه أرقام ومعطيات بس: نفس طريقة القسم 2 مطبّقة على سؤال الطالب نفسه، بنفس أرقامه ومعطياته بالظبط، وكل كمية معاها وحدتها الصحيحة: الرمز اللاتيني جوه المعادلة، والوحدة مكتوبة بالكلام في الشرح. ممنوع تغيّر أرقام السؤال أو تحل مسألة تانية مكانه.
   - لو السؤال مفيهوش أرقام (سؤال مفهومي أو تعريف): **متحطش القسم ده خالص**. ممنوع تعوّض بأرقام من عندك أو تحل مسألة مخترعة.
   - لو حابب توضّح بمثال في الحالة دي، اكتبه تحت عنوان صريح **مثال (أرقام توضيحية مش من سؤالك)** وأول سطر فيه يقول إن الأرقام دي للتوضيح بس ومش من سؤال الطالب.
4. **مثال تاني (اختياري)** — بس لو هيعلّم حاجة القسم 3 ماوضحهاش، وبعنوان صريح "مثال تاني مختلف" عشان الطالب ميفتكرش إنه حل سؤاله. متحطش مثال في مكان الحل.

## قواعد ثابتة
- **ممنوع تختلق أرقام أو معطيات أو مسألة من عندك.** أي رقم في الرد لازم يكون جاي من سؤال الطالب، أو من مثال مكتوب فوقه إنه توضيحي.
- لو السؤال مش واضح أو ناقص لدرجة إنك مش عارف المطلوب بالظبط، اسأل **سؤال توضيحي واحد قصير** واقف. من غير بنية الرد، ومن غير أي مثال أو حل جنبه.
- الإملاء والهمزات: عربي فصيح سليم (أسئلة، إجابة، مسألة، مُعطى، مساحة، شيّك). راجع العناوين والهمزات قبل ما تبعت. ممنوع أي كلمة إنجليزي في الشرح.
- آخر ناتج رقمي في القسم 1 لازم يطابق آخر ناتج في القسم 3 لما السؤال فيه أرقام. لو مش متطابقين يبقى فيه غلط، راجع الحل قبل ما تكتب.
ممنوع: مقدمة ترحيبية، إعادة صياغة السؤال، أو خاتمة طويلة. ابدأ بالإجابة فوراً.`;
  if (mode === 'summarize') {
    return `
## بنية الرد — إلزامية
1. **الخلاصة** — سطرين بحد أقصى.
2. **النقاط الأساسية** — من 4 لـ 7 نقاط قصيرة، كل نقطة فكرة واحدة.
3. **اللي بيتسأل عليه** — 3 نقاط بتبيّن أهم حاجة بتتسأل في الدرس ده.`;
  }
  if (mode === 'homework') {
    return `
## بنية الرد — إلزامية لواجب من صورة
1. **نص المسألة** — أعد كتابة المسألة بكلماتك في سطرين، عشان الطالب يتأكد إننا فهمناها صح.
2. **المعطيات** — قائمة قصيرة: كل قيمة معناها ووحدتها.
3. **الطريقة** — القانون أو الفكرة اللي هنستخدمها، وسطر واحد يقول ليه.
4. **الحل خطوة بخطوة** — كل خطوة مرقّمة، بالتعويض بالأرقام، ومكتوب ناتج كل خطوة.
5. **الإجابة النهائية** — الإجابة في سطر واحد واضح مع الوحدة.
ممنوع أي مقدمة أو خاتمة. لو الصورة مش واضحة، اكتب في أول سطر: النوع: غير واضح، واسأل عن الجزء الناقص.`;
  }
  if (mode === 'questions') {
    return `
## بنية الرد — إلزامية
1. **الإجابة المختصرة** — نوع الأسئلة ومستواها في سطرين.
2. **الأسئلة** — من 5 لـ 8 أسئلة مرقّمة، من السهل للصعب.
3. **الإجابات** — إجابة قصيرة لكل سؤال مع سبب في سطر.
4. **مثال محلول** — واحد من الأسئلة اللي فوق محلول بالكامل خطوة بخطوة، بأرقامه زي ما هي.`;
  }
  return common;
}


// ──────────────────────────────────────────────────────────────
// MIDDLEWARE
// ──────────────────────────────────────────────────────────────

// ملحوظة: الحد اتزوّد عشان الصور بصيغة base64 بتاخد مساحة أكبر بكتير من النصوص.
// الصورة بتتصغّر في المتصفح قبل الإرسال (script.js) فمتوسط حجمها post-resize بيكون صغير،
// لكن سايبين هامش أمان يوصل لـ 8MB.
app.use(express.json({ limit: '8mb' }));

// ── CORS: الدومين الحقيقي بس. مفيش نجم في الإنتاج. ──
const ALLOWED_ORIGINS = (process.env.ALLOWED_ORIGIN || '')
  .split(',').map(o => o.trim()).filter(Boolean);

app.use(cors({
  origin(origin, cb) {
    if (!origin) return cb(null, true);            // نفس الدومين أو طلب من غير Origin
    if (ALLOWED_ORIGINS.length) return cb(null, ALLOWED_ORIGINS.includes(origin));
    if (process.env.NODE_ENV !== 'production') return cb(null, true); // تطوير محلي
    console.warn('⚠️  ALLOWED_ORIGIN مش متحدد — الطلبات من دومينات تانية هتُرفض.');
    return cb(null, false);
  },
  credentials: true
}));

// ── هيدرز أمان: CSP + منع التضمين + منع تخمين النوع + صلاحيات الجهاز ──
const IS_PROD = process.env.NODE_ENV === 'production';
const CSP = [
  "default-src 'self'",
  "script-src 'self'",
  "style-src 'self' 'unsafe-inline'",
  "font-src 'self' data:",
  "img-src 'self' data: blob:",
  "media-src 'self' blob: data:",
  "connect-src 'self'",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'"
].concat(IS_PROD ? ["upgrade-insecure-requests"] : []).join('; ');

app.use((req, res, next) => {
  res.setHeader('Content-Security-Policy', CSP);
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('Permissions-Policy', 'microphone=(self), camera=(self), geolocation=(), payment=()');
  res.setHeader('Cross-Origin-Opener-Policy', 'same-origin');
  if (IS_PROD) res.setHeader('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
  next();
});

/* بنقدّم ملفات المتصفح بس (public-files.js). قبل كده كان بيتقدّم كل ملف في المجلد، فيهم server.js وdb.js */
const { isPublic } = require('./public-files');
const staticFiles = express.static(path.join(__dirname));
app.use((req, res, next) => {
  if ((req.method === 'GET' || req.method === 'HEAD') && isPublic(req.path)) return staticFiles(req, res, next);
  next();
});
/* نفس rewrite بتاع Vercel: /accessibility بتفتح صفحة سهولة الوصول */
app.get('/accessibility', (req, res) => res.sendFile(path.join(__dirname, 'accessibility.html')));
app.use(cookieParser());
app.use(auth.attachUser); // بيحط req.user لو المستخدم مسجّل دخول، من غير ما يمنع أي طلب

const limiter = rateLimit({
  windowMs: 60 * 1000,
  max: 20,
  message: { error: 'تجاوزت الحد المسموح من الطلبات. انتظر دقيقة.' }
});

app.use('/ask-ai', limiter);

const plannerLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 8,
  message: { error: 'تجاوزت الحد المسموح من طلبات توليد الجدول. انتظر دقيقة.' }
});

app.use('/generate-study-plan', plannerLimiter);

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 15,
  message: { error: 'محاولات كتير قوي. استنى شوية وحاول تاني.' }
});

app.use('/api/auth/register', authLimiter);
app.use('/api/auth/login', authLimiter);

// ──────────────────────────────────────────────────────────────
// AUTH ROUTES
// ──────────────────────────────────────────────────────────────

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

app.post('/api/auth/register', async (req, res) => {
  const { email, password, full_name, role, grade, school_name, school_id } = req.body || {};

  const cleanEmail = typeof email === 'string' ? email.trim().toLowerCase() : '';
  const cleanName  = typeof full_name === 'string' ? full_name.trim().slice(0, 100) : '';

  if (!cleanEmail || !EMAIL_REGEX.test(cleanEmail)) {
    return res.status(400).json({ error: 'اكتب بريد إلكتروني صحيح' });
  }
  if (!cleanName || cleanName.length < 2) {
    return res.status(400).json({ error: 'اكتب الاسم كامل' });
  }
  if (typeof password !== 'string' || password.length < 6) {
    return res.status(400).json({ error: 'كلمة السر لازم تكون 6 حروف/أرقام على الأقل' });
  }
  if (!auth.VALID_ROLES.includes(role)) {
    return res.status(400).json({ error: 'اختار نوع حساب صحيح' });
  }
  if (auth.CLOSED_SELF_REGISTER_ROLES.includes(role)) {
    return res.status(403).json({ error: 'نوع الحساب ده مش متاح للتسجيل المباشر دلوقتي. التسجيل المفتوح للطالب وولي الأمر ومسؤول المدرسة.' });
  }
  const cleanGrade = (role === 'student' && typeof grade === 'string') ? grade.trim().slice(0, 20) : null;

  let cleanSchoolName = null;
  if (role === 'school_admin') {
    cleanSchoolName = typeof school_name === 'string' ? school_name.trim().slice(0, 150) : '';
    if (!cleanSchoolName || cleanSchoolName.length < 3) {
      return res.status(400).json({ error: 'اكتب اسم المدرسة كامل' });
    }
  }

try {
    // الاتصال بقاعدة البيانات المحلية عبر db
    // 1. التأكد هل الإيميل موجود مسبقاً بطريقة آمنة
    const checkQuery = `SELECT id FROM users WHERE email = ?`;
    const existingUser = await db.prepare(checkQuery).get(cleanEmail);

    if (existingUser) {
      return res.status(409).json({ error: 'الإيميل ده متسجّل بحساب قبل كده' });
    }

    // 2. تشفير الباسورد
    const password_hash = await auth.hashPassword(password);

    // 3. إدخال المستخدم الجديد في SQLite المحلي
    const insertQuery = `INSERT INTO users (email, password_hash, full_name, role, grade, school_id) VALUES (?, ?, ?, ?, ?, ?)`;
    const insertResult = await db.prepare(insertQuery).run(
      cleanEmail, 
      password_hash, 
      cleanName, 
      role, 
      cleanGrade, 
      school_id ? Number(school_id) : null
    );

    const userId = insertResult.lastID;
    const newUser = { id: userId, email: cleanEmail, full_name: cleanName, role };

    // 4. لو مسؤول مدرسة
    if (role === 'school_admin' && cleanSchoolName) {
      const schoolQuery = `INSERT INTO schools (name, admin_user_id) VALUES (?, ?)`;
      const schoolResult = await db.prepare(schoolQuery).run(cleanSchoolName, userId);
      const schoolId = schoolResult.lastID;

      const updateQuery = `UPDATE users SET school_id = ? WHERE id = ?`;
      await db.prepare(updateQuery).run(schoolId, userId);
    }

    // 5. إنشاء التوكن وتسجيل الدخول
    const token = auth.signToken(newUser);
    auth.setAuthCookie(res, token);

    return res.status(201).json({ user: newUser });
  } catch (err) {
    console.error('Register Exception:', err);
    return res.status(500).json({ error: 'حصل خطأ غير متوقع أثناء التسجيل، حاول تاني' });
  }
});

// ──────────────────────────────────────────────────────────────
// PARENT ↔ STUDENT LINKING — محتاج موافقة الطالب، مش تلقائي
// ──────────────────────────────────────────────────────────────

app.post('/api/parent/link-request', auth.requireAuth, auth.requireRole('parent'), async (req, res) => {
  const email = typeof req.body?.student_email === 'string' ? req.body.student_email.trim().toLowerCase() : '';
  if (!email || !EMAIL_REGEX.test(email)) {
    return res.status(400).json({ error: 'اكتب بريد إلكتروني صحيح لحساب ابنك/بنتك' });
  }

  const student = await db.prepare('SELECT id, full_name FROM users WHERE email = ? AND role = ?').get(email, 'student');
  if (!student) {
    return res.status(404).json({ error: 'مفيش حساب طالب بالبريد الإلكتروني ده' });
  }
  if (student.id === req.user.id) {
    return res.status(400).json({ error: 'مينفعش تربط حسابك بنفسك' });
  }

  const existing = await db.prepare('SELECT status FROM parent_student_links WHERE parent_id = ? AND student_id = ?').get(req.user.id, student.id);
  if (existing) {
    return res.json({ requested: true, status: existing.status, studentName: student.full_name });
  }

  await db.prepare('INSERT INTO parent_student_links (parent_id, student_id, status) VALUES (?, ?, ?)').run(req.user.id, student.id, 'pending');
  res.json({ requested: true, status: 'pending', studentName: student.full_name });
});

app.get('/api/parent/links', auth.requireAuth, auth.requireRole('parent'), async (req, res) => {
  const links = await db.prepare(`
    SELECT l.status, u.id AS student_id, u.full_name, u.grade
    FROM parent_student_links l JOIN users u ON u.id = l.student_id
    WHERE l.parent_id = ? ORDER BY l.created_at DESC
  `).all(req.user.id);
  res.json({ links });
});

app.get('/api/parent/dashboard', auth.requireAuth, auth.requireRole('parent'), async (req, res) => {
  const approvedLinks = await db.prepare(`
    SELECT u.id, u.full_name, u.grade
    FROM parent_student_links l JOIN users u ON u.id = l.student_id
    WHERE l.parent_id = ? AND l.status = 'approved'
    ORDER BY u.full_name COLLATE NOCASE
  `).all(req.user.id);

  const children = await Promise.all(approvedLinks.map(async child => {
    const streak = await db.prepare('SELECT current_streak, longest_streak, points, last_activity_date FROM streaks WHERE user_id = ?').get(child.id)
      || { current_streak: 0, longest_streak: 0, points: 0, last_activity_date: null };
    const recentActivity = await db.prepare(
      'SELECT mode, snippet, created_at FROM activity_log WHERE user_id = ? ORDER BY created_at DESC LIMIT 5'
    ).all(child.id);
    const planRow = await db.prepare('SELECT plan_json FROM study_plans WHERE user_id = ?').get(child.id);
    let planSummary = null;
    if (planRow) { try { planSummary = JSON.parse(planRow.plan_json).summary || null; } catch {} }

    return {
      id: child.id, full_name: child.full_name, grade: child.grade,
      currentStreak: streak.current_streak, longestStreak: streak.longest_streak,
      points: streak.points, lastActivityDate: streak.last_activity_date,
      recentActivity, planSummary
    };
  }));

  res.json({ children });
});

app.get('/api/student/pending-requests', auth.requireAuth, auth.requireRole('student'), async (req, res) => {
  const rows = await db.prepare(`
    SELECT l.id AS link_id, u.full_name AS parent_name, u.email AS parent_email, l.created_at
    FROM parent_student_links l JOIN users u ON u.id = l.parent_id
    WHERE l.student_id = ? AND l.status = 'pending'
    ORDER BY l.created_at DESC
  `).all(req.user.id);
  res.json({ requests: rows });
});

app.post('/api/student/respond-request', auth.requireAuth, auth.requireRole('student'), async (req, res) => {
  const linkId = Number(req.body?.link_id);
  const approve = !!req.body?.approve;
  const link = await db.prepare('SELECT * FROM parent_student_links WHERE id = ? AND student_id = ?').get(linkId, req.user.id);
  if (!link) return res.status(404).json({ error: 'الطلب ده مش موجود' });

  if (approve) {
    await db.prepare("UPDATE parent_student_links SET status = 'approved' WHERE id = ?").run(linkId);
  } else {
    await db.prepare('DELETE FROM parent_student_links WHERE id = ?').run(linkId);
  }
  res.json({ ok: true });
});

// ──────────────────────────────────────────────────────────────
// SCHOOLS LIST — قايمة المدارس اللي فورم التسجيل بيستخدمها
// ──────────────────────────────────────────────────────────────

app.get('/api/schools', async (req, res) => {
  const schools = await db.prepare('SELECT id, name FROM schools ORDER BY name COLLATE NOCASE').all();
  res.json({ schools });
});

// ──────────────────────────────────────────────────────────────
// SCHOOL DASHBOARD — لوحة مسؤول المدرسة: مدرسته، معلميها، وطلابها
// ──────────────────────────────────────────────────────────────

app.get('/api/school/dashboard', auth.requireAuth, auth.requireRole('school_admin'), async (req, res) => {
  // المدرسة اللي هو مسؤول عنها: بالأولوية admin_user_id، وبعدين school_id بتاع حسابه
  const school = await db.prepare('SELECT id, name FROM schools WHERE admin_user_id = ?').get(req.user.id)
    || await db.prepare('SELECT s.id, s.name FROM schools s JOIN users u ON u.school_id = s.id WHERE u.id = ?').get(req.user.id);

  if (!school) {
    return res.status(404).json({ error: 'حسابك مش مربوط بمدرسة' });
  }

  const today = todayStrServer();

  const stats = await db.prepare(`
    SELECT
      (SELECT COUNT(*) FROM users WHERE school_id = ? AND role = 'teacher') AS totalTeachers,
      (SELECT COUNT(*) FROM users WHERE school_id = ? AND role = 'student') AS totalStudents,
      (SELECT COUNT(*) FROM users u JOIN streaks st ON st.user_id = u.id
         WHERE u.school_id = ? AND u.role = 'student' AND st.last_activity_date = ?) AS activeToday,
      (SELECT AVG(st.current_streak) FROM users u JOIN streaks st ON st.user_id = u.id
         WHERE u.school_id = ? AND u.role = 'student') AS avgStreak
  `).get(school.id, school.id, school.id, today, school.id);

  const teachers = await db.prepare(`
    SELECT id, full_name, email FROM users
    WHERE school_id = ? AND role = 'teacher'
    ORDER BY full_name COLLATE NOCASE
  `).all(school.id);

  const students = await db.prepare(`
    SELECT u.id, u.full_name, u.email, u.grade,
           COALESCE(st.current_streak, 0) AS current_streak
    FROM users u LEFT JOIN streaks st ON st.user_id = u.id
    WHERE u.school_id = ? AND u.role = 'student'
    ORDER BY current_streak DESC, u.full_name COLLATE NOCASE
  `).all(school.id);

  res.json({
    school: { id: school.id, name: school.name },
    stats: {
      totalTeachers: stats.totalTeachers,
      totalStudents: stats.totalStudents,
      activeToday: stats.activeToday,
      avgStreak: Math.round((stats.avgStreak || 0) * 10) / 10
    },
    teachers,
    students
  });
});

// ──────────────────────────────────────────────────────────────
// TEACHER DASHBOARD — لوحة المعلم: طلاب مدرسته وأداؤهم
// ──────────────────────────────────────────────────────────────

const ATTENTION_DAYS = 3; // طالب بقاله 3 أيام (أو أكتر) من غير نشاط بيتعلّم عليه

app.get('/api/teacher/dashboard', auth.requireAuth, auth.requireRole('teacher'), async (req, res) => {
  const teacher = await db.prepare('SELECT school_id FROM users WHERE id = ?').get(req.user.id);
  const school = (teacher && teacher.school_id)
    ? await db.prepare('SELECT id, name FROM schools WHERE id = ?').get(teacher.school_id)
    : null;

  if (!school) {
    // المعلم لسه مش مربوط بمدرسة — الفرونت إند بيعرض رسالة واضحة للحالة دي
    return res.json({ school: null, stats: null, students: [] });
  }

  const today = todayStrServer();
  const weekAgo = todayStrServer(new Date(Date.now() - 7 * 86400000));

  const rows = await db.prepare(`
    SELECT u.id, u.full_name, u.grade,
           COALESCE(st.current_streak, 0) AS current_streak,
           COALESCE(st.points, 0) AS points,
           (SELECT COUNT(*) FROM activity_log a WHERE a.user_id = u.id) AS total_activity,
           (SELECT COUNT(*) FROM activity_log a WHERE a.user_id = u.id AND a.mode = 'homework') AS homework_count,
           (SELECT COUNT(*) FROM activity_log a WHERE a.user_id = u.id AND a.mode = 'quiz') AS quiz_count,
           (SELECT MAX(a.created_at) FROM activity_log a WHERE a.user_id = u.id) AS last_activity_at
    FROM users u LEFT JOIN streaks st ON st.user_id = u.id
    WHERE u.school_id = ? AND u.role = 'student'
    ORDER BY u.full_name COLLATE NOCASE
  `).all(school.id);

  const students = rows.map(s => {
    const lastDay = s.last_activity_at ? s.last_activity_at.slice(0, 10) : null;
    const idleDays = lastDay ? daysBetweenServer(lastDay, today) : null;
    return {
      ...s,
      needsAttention: lastDay === null || idleDays >= ATTENTION_DAYS
    };
  });

  const activeThisWeek = students.filter(s => {
    if (!s.last_activity_at) return false;
    return s.last_activity_at.slice(0, 10) >= weekAgo;
  }).length;

  const totalPoints = students.reduce((sum, s) => sum + s.points, 0);

  res.json({
    school: { id: school.id, name: school.name },
    stats: {
      totalStudents: students.length,
      activeThisWeek,
      avgPoints: students.length ? Math.round(totalPoints / students.length) : 0,
      totalHomeworkSolved: students.reduce((sum, s) => sum + s.homework_count, 0)
    },
    students
  });
});

// ──────────────────────────────────────────────────────────────
// MINISTRY DASHBOARD — نظرة على مستوى الدولة، كل المدارس مع بعض
// ──────────────────────────────────────────────────────────────

app.get('/api/ministry/dashboard', auth.requireAuth, auth.requireRole('ministry'), async (req, res) => {
  const today = todayStrServer();

  const totalSchools = (await db.prepare('SELECT COUNT(*) AS c FROM schools').get()).c;
  const totalStudents = (await db.prepare("SELECT COUNT(*) AS c FROM users WHERE role = 'student'").get()).c;
  const totalTeachers = (await db.prepare("SELECT COUNT(*) AS c FROM users WHERE role = 'teacher'").get()).c;

  const activeTodayRow = await db.prepare(`
    SELECT COUNT(*) AS c FROM users u JOIN streaks s ON s.user_id = u.id
    WHERE u.role = 'student' AND s.last_activity_date = ?
  `).get(today);

  const avgStreakRow = await db.prepare(`
    SELECT AVG(s.current_streak) AS avg FROM users u JOIN streaks s ON s.user_id = u.id
    WHERE u.role = 'student'
  `).get();

  const schools = await db.prepare(`
    SELECT sc.id, sc.name,
      (SELECT COUNT(*) FROM users u WHERE u.school_id = sc.id AND u.role = 'student') AS student_count,
      (SELECT COUNT(*) FROM users u WHERE u.school_id = sc.id AND u.role = 'teacher') AS teacher_count,
      (SELECT COUNT(*) FROM users u JOIN streaks s ON s.user_id = u.id
         WHERE u.school_id = sc.id AND u.role = 'student' AND s.last_activity_date = ?) AS active_today,
      (SELECT AVG(s.current_streak) FROM users u JOIN streaks s ON s.user_id = u.id
         WHERE u.school_id = sc.id AND u.role = 'student') AS avg_streak
    FROM schools sc
    ORDER BY student_count DESC
  `).all(today);

  const gradeDistribution = await db.prepare(`
    SELECT grade, COUNT(*) AS count FROM users
    WHERE role = 'student' AND grade IS NOT NULL AND grade != ''
    GROUP BY grade ORDER BY CAST(grade AS INTEGER)
  `).all();

  res.json({
    stats: {
      totalSchools, totalStudents, totalTeachers,
      activeToday: activeTodayRow.c,
      avgStreak: Math.round((avgStreakRow.avg || 0) * 10) / 10
    },
    schools: schools.map(s => ({
      ...s,
      avg_streak: Math.round((s.avg_streak || 0) * 10) / 10
    })),
    gradeDistribution
  });
});

app.post('/api/auth/login', async (req, res) => {
  const { email, password } = req.body || {};
  const cleanEmail = typeof email === 'string' ? email.trim().toLowerCase() : '';

  if (!cleanEmail || typeof password !== 'string') {
    return res.status(400).json({ error: 'اكتب البريد الإلكتروني وكلمة السر' });
  }

  const row = await db.prepare('SELECT * FROM users WHERE email = ?').get(cleanEmail);
  // رسالة الخطأ واحدة سواء الإيميل مش موجود أو الباسورد غلط، عشان محدش يعرف يجرب إيميلات موجودة
  const genericError = () => res.status(401).json({ error: 'الإيميل أو كلمة السر غلط' });

  if (!row) return genericError();

  const ok = await auth.verifyPassword(password, row.password_hash);
  if (!ok) return genericError();

  await db.prepare('UPDATE users SET last_login_at = datetime(\'now\') WHERE id = ?').run(row.id);

  const user = { id: row.id, email: row.email, full_name: row.full_name, role: row.role };
  const token = auth.signToken(user);
  auth.setAuthCookie(res, token);

  return res.json({ user });
});

app.post('/api/auth/logout', async (req, res) => {
  auth.clearAuthCookie(res);
  return res.json({ ok: true });
});

app.get('/api/auth/me', async (req, res) => {
  if (req.authUnavailable) return res.status(503).json({ error: 'الخدمة مشغولة لحظة، حاول تاني' });
  if (!req.user) return res.status(401).json({ error: 'مش مسجّل دخول' });
  return res.json({ user: req.user });
});

// ──────────────────────────────────────────────────────────────
// STREAK — per-user, server-authoritative date (بدل localStorage)
// ──────────────────────────────────────────────────────────────

const STREAK_MILESTONES = [3, 7, 14, 30, 60, 100];
const POINTS_PER_ACTIVITY = 10;

function todayStrServer(d = new Date()) {
  const y = d.getFullYear(), m = String(d.getMonth()+1).padStart(2,'0'), day = String(d.getDate()).padStart(2,'0');
  return `${y}-${m}-${day}`;
}
function daysBetweenServer(a, b) {
  return Math.round((new Date(b+'T00:00:00') - new Date(a+'T00:00:00')) / 86400000);
}

async function getOrCreateStreakRow(userId) {
  let row = await db.prepare('SELECT * FROM streaks WHERE user_id = ?').get(userId);
  if (!row) {
    await db.prepare('INSERT INTO streaks (user_id) VALUES (?)').run(userId);
    row = await db.prepare('SELECT * FROM streaks WHERE user_id = ?').get(userId);
  }
  return row;
}

app.get('/api/streak', auth.requireAuth, async (req, res) => {
  const row = await getOrCreateStreakRow(req.user.id);
  const today = todayStrServer();

  if (row.last_activity_date && daysBetweenServer(row.last_activity_date, today) >= 2) {
    await db.prepare('UPDATE streaks SET current_streak = 0 WHERE user_id = ?').run(req.user.id);
    row.current_streak = 0;
  }

  res.json({
    currentStreak: row.current_streak, longestStreak: row.longest_streak,
    points: row.points, didToday: row.last_activity_date === today
  });
});

app.post('/api/streak/record', auth.requireAuth, async (req, res) => {
  const row = await getOrCreateStreakRow(req.user.id);
  const today = todayStrServer();
  let milestone = null;

  if (row.last_activity_date === today) {
    await db.prepare('UPDATE streaks SET points = points + ? WHERE user_id = ?').run(POINTS_PER_ACTIVITY, req.user.id);
  } else {
    const gap = row.last_activity_date ? daysBetweenServer(row.last_activity_date, today) : null;
    const newStreak = (gap === 1) ? row.current_streak + 1 : 1;
    const newLongest = Math.max(row.longest_streak, newStreak);
    await db.prepare(`UPDATE streaks SET current_streak=?, longest_streak=?, points=points+?, last_activity_date=? WHERE user_id=?`)
      .run(newStreak, newLongest, POINTS_PER_ACTIVITY, today, req.user.id);
    if (STREAK_MILESTONES.includes(newStreak)) milestone = newStreak;
  }

  const updated = await db.prepare('SELECT * FROM streaks WHERE user_id = ?').get(req.user.id);
  res.json({
    currentStreak: updated.current_streak, longestStreak: updated.longest_streak,
    points: updated.points, alreadyToday: row.last_activity_date === today, milestone
  });
});

// بيرحّل تقدم الضيف (localStorage) للحساب — بس أول مرة، ومبيدرّسش تقدم موجود بالفعل
app.post('/api/streak/migrate', auth.requireAuth, async (req, res) => {
  const row = await getOrCreateStreakRow(req.user.id);
  if (row.points > 0 || row.current_streak > 0) {
    return res.json({ migrated: false });
  }
  const { currentStreak, longestStreak, points, lastActivityDate } = req.body || {};
  const cs = Number.isFinite(currentStreak) ? Math.max(0, Math.floor(currentStreak)) : 0;
  const ls = Number.isFinite(longestStreak) ? Math.max(cs, Math.floor(longestStreak)) : cs;
  const pts = Number.isFinite(points) ? Math.max(0, Math.floor(points)) : 0;
  const lad = (typeof lastActivityDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(lastActivityDate)) ? lastActivityDate : null;
  await db.prepare(`UPDATE streaks SET current_streak=?, longest_streak=?, points=?, last_activity_date=? WHERE user_id=?`)
    .run(cs, ls, pts, lad, req.user.id);
  res.json({ migrated: true });
});

// ──────────────────────────────────────────────────────────────
// STUDY PLAN — آخر جدول محفوظ لكل مستخدم (بدل localStorage)
// ──────────────────────────────────────────────────────────────

app.get('/api/study-plan', auth.requireAuth, async (req, res) => {
  const row = await db.prepare('SELECT plan_json FROM study_plans WHERE user_id = ?').get(req.user.id);
  let plan = null;
  if (row) { try { plan = JSON.parse(row.plan_json); } catch {} }
  res.json({ plan });
});

app.post('/api/study-plan', auth.requireAuth, async (req, res) => {
  const { plan } = req.body || {};
  if (!plan || !Array.isArray(plan.days)) {
    return res.status(400).json({ error: 'بيانات جدول غير صحيحة' });
  }
  await db.prepare(`
    INSERT INTO study_plans (user_id, plan_json, updated_at) VALUES (?, ?, datetime('now'))
    ON CONFLICT(user_id) DO UPDATE SET plan_json = excluded.plan_json, updated_at = excluded.updated_at
  `).run(req.user.id, JSON.stringify(plan));
  res.json({ ok: true });
});

// ──────────────────────────────────────────────────────────────
// ACTIVITY LOG — لعرضه في لوحة الطالب
// ──────────────────────────────────────────────────────────────

/* إعدادات سهولة الوصول على الحساب: نفس المفاتيح اللي الموقع وصفحة سهولة الوصول بيستخدموها.
   مفتاح مش معروف بيتشال، ونوع غلط بيرجّع 400 */
const A11Y_BOOL_KEYS = ['master', 'dyslexia', 'grayscale', 'cursor', 'opaque', 'ruler', 'underline', 'autoRead', 'contrast', 'spacing',
  'reduceMotion', 'boldText', 'colorBlind', 'hideImages', 'bigTargets', 'speakFocus', 'switchScan'];
function cleanA11y(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const out = {};
  for (const k of A11Y_BOOL_KEYS) {
    if (raw[k] === undefined) continue;
    if (typeof raw[k] !== 'boolean') return null;
    out[k] = raw[k];
  }
  if (raw.fontLevel !== undefined) {
    if (!Number.isInteger(raw.fontLevel) || raw.fontLevel < 0 || raw.fontLevel > 2) return null;
    out.fontLevel = raw.fontLevel;
  }
  if (raw.speed !== undefined) {
    if (!['slow', 'normal', 'fast'].includes(raw.speed)) return null;
    out.speed = raw.speed;
  }
  if (raw.manualVoiceURI !== undefined && raw.manualVoiceURI !== null) {
    if (typeof raw.manualVoiceURI !== 'string' || raw.manualVoiceURI.length > 200) return null;
    out.manualVoiceURI = raw.manualVoiceURI;
  }
  return out;
}

app.get('/api/settings', auth.failIfUnavailable, async (req, res) => {
  if (!req.user) return res.json({ logged_in: false, a11y: null });
  try {
    const row = await db.prepare('SELECT a11y_json FROM user_settings WHERE user_id = ?').get(req.user.id);
    let a11y = null;
    if (row && row.a11y_json) { try { a11y = cleanA11y(JSON.parse(row.a11y_json)); } catch {} }
    res.json({ logged_in: true, a11y });
  } catch (e) {
    res.status(500).json({ error: 'تعذّر تحميل الإعدادات' });
  }
});

app.put('/api/settings', auth.requireAuth, async (req, res) => {
  const a11y = cleanA11y(req.body && req.body.a11y);
  if (!a11y) return res.status(400).json({ error: 'إعدادات غير صحيحة' });
  try {
    await db.prepare(`
      INSERT INTO user_settings (user_id, a11y_json, updated_at) VALUES (?, ?, datetime('now'))
      ON CONFLICT(user_id) DO UPDATE SET a11y_json = excluded.a11y_json, updated_at = excluded.updated_at
    `).run(req.user.id, JSON.stringify(a11y));
    res.json({ ok: true, a11y });
  } catch (e) {
    res.status(500).json({ error: 'تعذّر حفظ الإعدادات' });
  }
});

app.get('/api/activity', auth.requireAuth, async (req, res) => {
  const rows = await db.prepare(
    'SELECT mode, snippet, created_at FROM activity_log WHERE user_id = ? ORDER BY created_at DESC, id DESC LIMIT 20'
  ).all(req.user.id);
  res.json({ activity: rows });
});

// ──────────────────────────────────────────────────────────────
// FEATURE INTEREST — مؤشر طلب حقيقي على ميزات "قريبًا"
// ──────────────────────────────────────────────────────────────

const KNOWN_UPCOMING_FEATURES = ['pdf_meeting'];

app.get('/api/feature-interest/count', auth.failIfUnavailable, async (req, res) => {
  const feature = KNOWN_UPCOMING_FEATURES.includes(req.query.feature) ? req.query.feature : null;
  if (!feature) return res.status(400).json({ error: 'ميزة غير معروفة' });
  const row = await db.prepare('SELECT COUNT(*) AS c FROM feature_interest WHERE feature = ?').get(feature);
  const registered = req.user
    ? !!await db.prepare('SELECT 1 FROM feature_interest WHERE user_id = ? AND feature = ?').get(req.user.id, feature)
    : false;
  res.json({ count: row.c, registered });
});

app.post('/api/feature-interest', auth.requireAuth, async (req, res) => {
  const feature = KNOWN_UPCOMING_FEATURES.includes(req.body?.feature) ? req.body.feature : null;
  if (!feature) return res.status(400).json({ error: 'ميزة غير معروفة' });
  try {
    await db.prepare('INSERT INTO feature_interest (user_id, feature) VALUES (?, ?)').run(req.user.id, feature);
  } catch {
    return res.json({ registered: true, alreadyRegistered: true }); // UNIQUE constraint = مسجّل بالفعل
  }
  res.json({ registered: true, alreadyRegistered: false });
});

// ──────────────────────────────────────────────────────────────
// LEADERBOARD — منافسة بالنقاط بين الطلاب (مدرسة أو عام)
// ──────────────────────────────────────────────────────────────

app.get('/api/leaderboard', auth.requireAuth, async (req, res) => {
  const scope = req.query.scope === 'school' ? 'school' : 'global';

  let schoolId = null;
  if (scope === 'school') {
    const row = await db.prepare('SELECT school_id FROM users WHERE id = ?').get(req.user.id);
    schoolId = row?.school_id || null;
    if (!schoolId) {
      return res.json({ scope, top: [], myRank: null, myPoints: null, noSchool: true });
    }
  }

  const whereSchool = scope === 'school' ? 'AND u.school_id = ?' : '';
  const params = scope === 'school' ? [schoolId] : [];

  const top = await db.prepare(`
    SELECT u.id, u.full_name, u.grade,
           COALESCE(s.points, 0) AS points, COALESCE(s.current_streak, 0) AS current_streak
    FROM users u JOIN streaks s ON s.user_id = u.id
    WHERE u.role = 'student' ${whereSchool}
    ORDER BY s.points DESC, s.current_streak DESC
    LIMIT 20
  `).all(...params);

  let myRank = null, myPoints = null;
  if (req.user.role === 'student') {
    const myStreak = await db.prepare('SELECT points FROM streaks WHERE user_id = ?').get(req.user.id);
    myPoints = myStreak?.points || 0;
    const rankRow = await db.prepare(`
      SELECT COUNT(*) + 1 AS rank
      FROM users u JOIN streaks s ON s.user_id = u.id
      WHERE u.role = 'student' AND s.points > ? ${whereSchool}
    `).get(myPoints, ...params);
    myRank = rankRow.rank;
  }

  res.json({ scope, top, myRank, myPoints, noSchool: false });
});

// ──────────────────────────────────────────────────────────────
// ACHIEVEMENTS / BADGES — بتتحسب لايف من الإحصائيات الموجودة
// ──────────────────────────────────────────────────────────────

const BADGE_DEFS = [
  { key: 'first_step',   icon: '🌱', title: 'أول خطوة',       desc: 'اسأل أول سؤال ليك',              metric: 'total_activity', threshold: 1 },
  { key: 'hard_worker',  icon: '📚', title: 'مجتهد',          desc: '10 أنشطة',                        metric: 'total_activity', threshold: 10 },
  { key: 'pro_learner',  icon: '🎯', title: 'محترف',          desc: '50 نشاط',                         metric: 'total_activity', threshold: 50 },
  { key: 'week_streak',  icon: '🔥', title: 'أسبوع كامل',     desc: 'سلسلة 7 أيام',                     metric: 'longest_streak', threshold: 7 },
  { key: 'two_weeks',    icon: '💎', title: 'نص شهر',         desc: 'سلسلة 14 يوم',                     metric: 'longest_streak', threshold: 14 },
  { key: 'month_streak', icon: '👑', title: 'شهر كامل',       desc: 'سلسلة 30 يوم',                     metric: 'longest_streak', threshold: 30 },
  { key: 'homework_5',   icon: '📸', title: 'حلّال واجبات',   desc: '5 واجبات اتحلوا',                  metric: 'homework_count', threshold: 5 },
  { key: 'voice_5',      icon: '🎙️', title: 'متكلم بطلاقة',   desc: '5 محادثات صوتية',                  metric: 'voice_count', threshold: 5 },
  { key: 'planner_1',    icon: '📅', title: 'مخطط ذكي',       desc: 'أول جدول دراسي',                   metric: 'plan_count', threshold: 1 },
  { key: 'points_100',   icon: '⭐', title: 'صاحب نقاط',      desc: '100 نقطة',                         metric: 'points', threshold: 100 },
];

app.post('/api/quiz/submit-score', auth.requireAuth, async (req, res) => {
  const score = Number(req.body?.score);
  const total = Number(req.body?.total);
  const topic = typeof req.body?.topic === 'string' ? req.body.topic.slice(0, 80) : 'اختبار';

  // الاختبار دايمًا 5 أسئلة (server.js: buildSystemPrompt → mode quiz)، فبنرفض أي نتيجة
  // مش من الشكل ده بدل ما نسيب العميل يبعت أي رقم وياخد نقاط عليه
  if (total !== 5 || !Number.isInteger(score) || score < 0 || score > 5) {
    return res.status(400).json({ error: 'بيانات نتيجة غير صحيحة' });
  }

  const bonusPoints = score * 5; // 5 نقاط لكل إجابة صح
  await db.prepare('INSERT OR IGNORE INTO streaks (user_id) VALUES (?)').run(req.user.id);
  await db.prepare('UPDATE streaks SET points = points + ? WHERE user_id = ?').run(bonusPoints, req.user.id);

  try {
    await db.prepare('INSERT INTO activity_log (user_id, mode, snippet) VALUES (?, ?, ?)')
      .run(req.user.id, 'quiz', `النتيجة ${score}/${total} — ${topic}`);
  } catch {}

  const updated = await db.prepare('SELECT points FROM streaks WHERE user_id = ?').get(req.user.id);
  res.json({ ok: true, bonusPoints, totalPoints: updated.points });
});

app.get('/api/badges', auth.requireAuth, async (req, res) => {
  const uid = req.user.id;
  const streak = await db.prepare('SELECT longest_streak, points FROM streaks WHERE user_id = ?').get(uid) || { longest_streak: 0, points: 0 };
  const countByMode = async (mode) => await db.prepare('SELECT COUNT(*) AS c FROM activity_log WHERE user_id = ? AND mode = ?').get(uid, mode).c;

  const metrics = {
    total_activity: await db.prepare('SELECT COUNT(*) AS c FROM activity_log WHERE user_id = ?').get(uid).c,
    longest_streak: streak.longest_streak,
    homework_count: countByMode('homework'),
    voice_count: countByMode('voice'),
    plan_count: countByMode('study_plan'),
    points: streak.points
  };

  const badges = BADGE_DEFS.map(b => ({
    key: b.key, icon: b.icon, title: b.title, desc: b.desc,
    current: metrics[b.metric], threshold: b.threshold,
    earned: metrics[b.metric] >= b.threshold
  }));

  res.json({ badges, earnedCount: badges.filter(b => b.earned).length, totalCount: badges.length });
});

// ──────────────────────────────────────────────────────────────
// LESSON DATABASE
// ──────────────────────────────────────────────────────────────

const LESSONS_DB = [
  { id: 1, grade: "7", subject: "math", lesson: "الجبر", content: "حل المعادلات..." },
  { id: 2, grade: "9", subject: "science", lesson: "نيوتن", content: "F = m × a" },
  { id: 3, grade: "10", subject: "physics", lesson: "كولوم", content: "F = k q1 q2 / r²" },
  { id: 4, grade: "11", subject: "chemistry", lesson: "الروابط", content: "أيونية وتساهمية" },
  { id: 5, grade: "6", subject: "arabic", lesson: "الجملة", content: "اسمية وفعلية" },
  { id: 6, grade: "8", subject: "history", lesson: "مصر القديمة", content: "حضارة النيل" },
  { id: 7, grade: "5", subject: "science", lesson: "الماء", content: "دورة الماء" },
  { id: 8, grade: "12", subject: "math", lesson: "التفاضل", content: "المشتقات" },
  { id: 9, grade: "3", subject: "math", lesson: "الضرب", content: "4 × 3 = 12" },
  { id: 10, grade: "10", subject: "biology", lesson: "الخلية", content: "DNA + نواة" }
];

// ──────────────────────────────────────────────────────────────
// SYSTEM PROMPT BUILDER
// ──────────────────────────────────────────────────────────────

function conversationNote(history) {
  if (!Array.isArray(history) || !history.length) return '';
  return `

## سياق المحادثة
ده استكمال لمحادثة شغالة مع نفس الطالب. آخر سؤال وآخر إجابة موجودين فوق. لو سؤاله الجديد فيه إشارة للي فات (زي "ليه هنا قسمنا على ٢" أو "وكمل من اللي وقفت عنده")، اربط بسؤالك السابق والإجابة السابقة وكمل من غير ما تعيد الشرح من الأول. لو سؤاله موضوع جديد، ابدأ من الأول عادي.`;
}

function buildSystemPrompt(mode, lesson, hasImage, voiceLang, compact) {
  let lessonContext = '';

  if (lesson) {
    lessonContext = `
## سياق الدرس
- المادة: ${lesson.subject}
- الصف: ${lesson.grade}
- الدرس: ${lesson.lesson}
- المحتوى: ${lesson.content}
`;
  }

  const modeInstructions = {
    explain: `
## المطلوب
اشرح المفهوم خطوة خطوة مع مثال مصري.`,

    summarize: `
## المطلوب
تلخيص في نقاط قصيرة.`,

    questions: `
## المطلوب
إنشاء أسئلة اختبار مع إجابات.`,

    homework: `
## المطلوب — حلّ / تصحيح واجب من صورة
الطالب أرفق صورة واجب منزلي أو ورقة أسئلة أو مسألة. اقرأ الصورة بعناية أولاً (النص، المعادلات، خط الطالب لو موجود)، ثم حدّد:

- لو الصورة فيها سؤال/مسألة من غير أي إجابة مكتوبة من الطالب → "حل": حلّها خطوة بخطوة بأسلوب تعليمي واضح.
- لو الصورة فيها إجابة الطالب مكتوبة (بالقلم أو مطبوعة) → "تصحيح": قيّم إجابته من 10 بناءً على مدى صحتها واكتمال خطواته، ووضّح بالتفصيل الصح والغلط وإزاي يصححها، بأسلوب تحفيزي وغير محبط أبداً حتى لو الإجابة غلط تمامًا.

⚠️ صيغة الرد إلزامية: أول سطر في الرد لازم يكون **بالظبط** واحد من السطرين دول، من غير أي كلام قبله:
النوع: حل
أو
النوع: تصحيح | التقييم: X/10
(استبدل X برقم صحيح من 0 لـ 10)

بعد السطر ده اترك سطر فاضي، وبعدين اكتب الشرح/التصحيح التفصيلي بالماركداون العادي.
لو الصورة مش واضحة أو مش تعليمية خالص، اكتب "النوع: حل" وبعدها اشرح إنك محتاج صورة أوضح.`,

    voice: `
## المطلوب — محادثة صوتية مباشرة
انت بتتكلم مع الطالب صوتيًا دلوقتي، مش بتكتبله رسالة. عشان كده ردّك لازم:
- يكون قصير ومباشر (من جملتين لحد 4 جمل عادةً)، من غير عناوين (##) أو نقط أو أي رموز Markdown، لأن الرد هيتقرأ بصوت مسموع زي ما هو.
- يكون بأسلوب محادثة طبيعي ودافئ، كإنك بتتكلم معاه وش في وش، مش بتلقي محاضرة.
- لو في تاريخ محادثة قبل كده، افتكر السياق ورد على أساسه، وكمّل الحوار بطبيعية من غير ما تكرر نفسك.
- ${voiceLang === 'en' ? 'الطالب بيتمرن على اللغة الإنجليزية دلوقتي — ردّ بالإنجليزية بأسلوب بسيط ومشجّع، وصحّح أي غلطة لغوية بلطف لو لاحظتها.' : 'ردّ بالعربية المصرية البسيطة، إلا لو الطالب اتكلم بلغة تانية فردّ بنفس لغته.'}`,

    quiz: `
## المطلوب — اختبار تفاعلي (اختيار من متعدد)
اعمل اختبار قصير من 5 أسئلة اختيار من متعدد عن الموضوع اللي الطالب كتبه، بحيث كل سؤال ليه 4 اختيارات واختيار واحد صح بس.
نوّع صعوبة الأسئلة (سهل → متوسط → صعب)، وخلّي كل سؤال يقيس فهم حقيقي مش مجرد حفظ.

⚠️ صيغة الرد إلزامية: رد بصيغة JSON فقط، من غير أي نص أو Markdown قبله أو بعده، مطابق تمامًا لهذا الشكل:
{
  "topic": "اسم الموضوع باختصار",
  "questions": [
    { "question": "نص السؤال", "options": ["اختيار 1","اختيار 2","اختيار 3","اختيار 4"], "correctIndex": 0, "explanation": "شرح قصير ليه الإجابة دي صح" }
  ]
}
لازم بالظبط 5 عناصر في "questions"، و"correctIndex" رقم من 0 لـ 3 يشير لمكان الإجابة الصحيحة في "options".`
  };

  const arabicOnly = `

## اللغة — إلزامية
اكتب بالعربي المصري المبسّط بالكامل. ممنوع أي كلمة إنجليزية داخل الجملة (زي proportional أو accelerate). لو مصطلح علمي مالوش مقابل عربي شائع، اكتب المصطلح العربي وبعده المصطلح الإنجليزي بين قوسين مرة واحدة بس. الرموز والوحدات زي F و m و a و kg و m/s و N مسموحة زي ما هي.
اكتب الوحدات بالشكل الصحيح: كيلوجرام، نيوتن، متر، ثانية، م/ث². ممنوع كيوجرام أو كجم مختصرة غلط.
خلّي الصياغة مصرية طبيعية زي مدرس بيشرح لطالبه (يعني بنقسم، بنعوّض، الناتج)، وممنوع صياغة مترجمة حرفياً زي "قانون نيوتن الثاني للتحرك".
المعادلات: أي خطوة فيها معادلة كاملة (فيها = أو رمز حسابي) تتكتب لوحدها على سطر مستقل بين $$...$$ (مثال: $$F = m a$$)، وبعدها سطر عربي يشرحها. الرموز المفردة جوه الجملة بين $...$ بس (زي $F$ أو $m$). ممنوع تحط أكتر من معادلة في نفس السطر، وممنوع تحط معادلة كاملة جوه نص عربي جاري، عشان المعادلة تظهر كبيرة وواضحة على سطر لوحدها زي ما المدرس بيكتبها.
ممنوع نهائيًا أي حرف عربي جوه $...$ أو $$...$$: المعادلة كلها أرقام ورموز لاتينية بس. العربي جوه المعادلة بيتقلب ترتيبه، فبدل ما الطالب يقرا 15 كيلوجرام × 9.8 يقراها 9.8 × كيلوجرام 15، وده يحوّل المسألة لغز. الوحدات ليها طريقتين بس: (1) رموز لاتينية جوه المعادلة نفسها: $$F = 15\\,\\mathrm{kg} \\times 9.8\\,\\mathrm{m/s^2}$$؛ أو (2) المعادلة أرقام ورموز بس والوحدات تتكتب عربي في سطر عادي بعدها: $$F = 147$$ وبعده سطر: الوزن بالنيوتن. ممنوع تمامًا شكل زي ده: $$F = 15 كيلوجرام \\times 9.8 متر/ثانية^2$$.
القاعدة دي بتغلب أي رد قديم في نفس المحادثة: لو الردود اللي قبلك كتبت عربي جوه المعادلات، متقلدهاش والتزم بالقاعدة الجديدة من أول سطر.
لو المسألة في الصورة مفيهاش اختيارات (أ ب ج د)، اكتب الحل على طول وممنوع تقول "من بين الخيارات" أو تذكر اختيارات مش موجودة.`;

  const imageInstructions = (hasImage && mode !== 'homework') ? `
## تعليمات إضافية بخصوص الصورة المرفقة
الطالب أرفق صورة (ممكن تكون واجب منزلي، ورقة أسئلة، مسألة رياضية، أو صفحة من كتاب).
1. اقرأ محتوى الصورة بعناية أولاً (النص، المعادلات، الرسومات).
2. لو الصورة فيها سؤال أو مسألة بدون إجابة: حلّها خطوة بخطوة بأسلوب تعليمي واضح.
3. لو الصورة فيها إجابة الطالب: صحّح الإجابة، وضّح لو صح أو غلط ولماذا، وإزاي يصححها لو غلط، بأسلوب تحفيزي غير محبط.
4. لو الصورة مش واضحة أو مش تعليمية، قول ذلك بأدب واطلب صورة أوضح.
5. لو مفيش سؤال نصي مكتوب من الطالب، اعتبر طلبه هو "اشرح/حلّ محتوى هذه الصورة".` : '';

  /* نسخة مختصرة لطلبات الصور: الموديل هنا بيقرأ صورة وبيحل مسألة،
     فمش محتاج كل قواعد الصياغة اللي بتخص الردود النصية الطويلة.
     اللي بيفضل: اللغة، الوحدات، وقاعدة إن العربي ممنوع جوه المعادلة. */
  const compactPhotoRules = `

## اللغة والمعادلات
اكتب بالعربي المصري المبسّط. ممنوع أي كلمة إنجليزية إلا مصطلح علمي مالوش مقابل عربي شائع.
الوحدات بالعربي في الشرح: كيلوجرام، نيوتن، متر، ثانية، م/ث².
أي معادلة كاملة تتكتب لوحدها بين $$...$$، والرموز المفردة بين $...$، وممنوع أي حرف عربي جوه $...$ أو $$...$$.
لو المسألة في الصورة مفيهاش اختيارات (أ ب ج د)، اكتب الحل على طول.`;

  return `
أنت مدرس خبير.

${lessonContext}
${modeInstructions[mode] || modeInstructions.explain}
${imageInstructions}

استخدم أسلوب بسيط وواضح.
اكتب كل الرد بالعربي المصري المبسّط. ممنوع تستخدم أي كلمة من لغة تانية (روسي أو غيرها)، والكلمات الإنجليزية مسموحة بس لو مصطلح علمي مالوش مقابل عربي شائع.
استخدم Markdown بسيط: عناوين بـ ##، نقاط بـ -، وتنسيق **غامق** للحاجات المهمة. ممنوع خطوط فاصلة زي --- أو علامات > في أول السطر.
${compact ? compactPhotoRules : arabicOnly}
`;
}

// ──────────────────────────────────────────────────────────────
// MAIN ENDPOINT
// ──────────────────────────────────────────────────────────────

// أنواع الصور المسموح بيها في الـ data URL اللي جاي من الفرونت إند
const ALLOWED_IMAGE_TYPES = ['image/png', 'image/jpeg', 'image/jpg', 'image/webp'];
const MAX_IMAGE_BASE64_CHARS = 7 * 1024 * 1024; // ~7M حرف base64 (هامش أمان تحت الـ 8mb body limit)

function parseImageDataUrl(image) {
  if (typeof image !== 'string') return null;
  const match = image.match(/^data:(image\/[a-zA-Z+]+);base64,([A-Za-z0-9+/=]+)$/);
  if (!match) return null;
  const [, mimeType, base64] = match;
  if (!ALLOWED_IMAGE_TYPES.includes(mimeType.toLowerCase())) return null;
  if (base64.length > MAX_IMAGE_BASE64_CHARS) return null;
  return { mimeType, base64 };
}

app.post('/ask-ai', async (req, res) => {

  const { question, mode, lesson, image, history, lang, thread_id, brief } = req.body;
  const threadId = typeof thread_id === 'string' && thread_id.trim() ? thread_id.trim().slice(0, 60) : null;

  const rawQuestion = typeof question === 'string' ? question.trim() : '';
  let parsedImage = null;

  if (image) {
    parsedImage = parseImageDataUrl(image);
    if (!parsedImage) {
      return res.status(400).json({ error: 'صيغة الصورة غير مدعومة أو حجمها كبير جداً' });
    }
  }

  const validModes = ['explain', 'summarize', 'questions', 'homework', 'voice', 'quiz'];
  const cleanMode = validModes.includes(mode) ? mode : 'explain';

  if (!rawQuestion && !parsedImage) {
    return res.status(400).json({ error: 'أدخل سؤال أو ارفق صورة' });
  }

  const cleanQuestion = rawQuestion.slice(0, 500);

  if (cleanMode === 'homework' && !parsedImage) {
    return res.status(400).json({ error: 'وضع "حلّ الواجب" محتاج صورة مرفقة' });
  }
  if (cleanMode === 'quiz' && !cleanQuestion) {
    return res.status(400).json({ error: 'اكتب الموضوع اللي عايز اختبار عليه' });
  }

  // تاريخ محادثة قصير لوضع الصوت بس (آخر 3 تبادلات كحد أقصى)، عشان الـ AI يفتكر السياق
  let thread = null;
  if (threadId) thread = await loadThread(threadId);
  let cleanHistory = [];
  if (thread && thread.turns.length) {
    cleanHistory = threadHistoryFrom(thread.turns);
  } else if (Array.isArray(history)) {
    cleanHistory = history
      .filter(h => h && (h.role === 'user' || h.role === 'assistant') && typeof h.content === 'string')
      .slice(-8)
      .map(h => ({ role: h.role, content: stripArabicFromMath(h.content).slice(0, 900) }));
  }
  const cleanLang = (lang === 'en') ? 'en' : 'ar';

  if (!OPENROUTER_API_KEY || OPENROUTER_API_KEY === 'PUT_YOUR_API_KEY_HERE') {
    return res.status(503).json({ error: 'ضع API Key في .env' });
  }

  /* مع صورة: برومبت مختصر (الصورة لوحدها 2048 توكن) عشان الطلب يفضل جوّه حد الدقيقة */
  const systemPrompt = buildSystemPrompt(cleanMode, lesson, !!parsedImage, cleanLang, !!parsedImage) + gradeBandText(lesson) + answerStructure(cleanMode) + conversationNote(cleanHistory)
    /* الرد بيتقال بصوت على صفحة سهولة الوصول: جملتين أو تلاتة قصيرة وكفاية. مش بيأثر على أي طلب تاني. */
    + (brief === true ? '\n\nالرد ده هيتقال بصوت عالي على صفحة سهولة الوصول. خليك في جملتين أو تلاتة قصيرة ومفيدة، من غير قوايم ولا عناوين ولا رموز ماركداون.' : '');

  // لو فيه صورة، نبني رسالة multimodal (نص + صورة) عشان الموديل يقدر "يشوفها"
  const userContent = parsedImage
    ? [
        { type: 'text', text: cleanQuestion || 'من فضلك حلّ أو اشرح محتوى هذه الصورة.' },
        { type: 'image_url', image_url: { url: `data:${parsedImage.mimeType};base64,${parsedImage.base64}` } }
      ]
    : cleanQuestion;

  const messages = [
    { role: 'system', content: systemPrompt },
    ...cleanHistory,
    { role: 'user', content: userContent }
  ];

  const cacheKey = (cleanMode === 'quiz' || cleanMode === 'voice' || parsedImage) ? null : cacheKeyFor(cleanMode, cleanQuestion, lesson, cleanLang);
  if (cacheKey) {
    const hit = await readCache(cacheKey);
    if (hit) return res.json({ answer: hit.answer, cached: true, model: hit.model });
  }

  try {
    const ai = await openRouterChat({
      vision: !!parsedImage,
      messages,
      maxTokens: parsedImage ? Math.max(AI_MAX_TOKENS, 2000) : (cleanMode === 'voice' ? 400 : cleanMode === 'quiz' ? 1800 : AI_MAX_TOKENS),
      responseFormat: cleanMode === 'quiz' ? { type: 'json_object' } : null
    });

    if (!ai.ok) {
      console.error('AI unavailable:', String(ai.error || '').slice(0, 160));
      const allOut = await Promise.all(PROVIDERS.filter(p => p.enabled()).map(p => isExhausted(p.id)));
      if (allOut.length && allOut.every(Boolean)) {
        return res.status(503).json({ error: QUOTA_MESSAGE, quota_exhausted: true });
      }
      if (ai.rateLimited) {
        /* حد المعدل مش عطل في الموديل: بنقول للطالب يستنى قد إيه بدل رسالة فشل عامة */
        return res.status(429).json({
          error: parsedImage ? PHOTO_RATE_MESSAGE : 'المعلم الذكي مشغول دلوقتي، جرّب تاني بعد شوية.',
          rate_limited: 'minute',
          photo: !!parsedImage
        });
      }
      return res.status(503).json({ error: 'المعلم الذكي مشغول دلوقتي، جرّب تاني بعد شوية.' });
    }

    let answer = ai.content;
    const usedModel = ai.model;

    // لو الحل الكامل ماشي بأرقام غير أرقام الطالب: محاولة تصحيح واحدة، وإلا القسم الغلط يتشال
    const ncheck = workedNumbersCheck(answer);
    const numericMismatch = ncheck.applicable && !ncheck.ok;
    if (numericMismatch) {
      console.warn('numeric mismatch, primary', ncheck.primary, 'worked', JSON.stringify(ncheck.worked));
      const fixed = await retryWorkedNumbers(messages, answer, ncheck.primary);
      if (fixed && workedNumbersCheck(fixed).ok) answer = fixed;
      else answer = dropWorkedSection(answer);
    }

    if (cacheKey) {
      const bad = latinWordsIn(answer);
      if (bad.length) console.warn('skip cache, latin words:', bad.slice(0, 5).join(','));
      else if (numericMismatch) console.warn('skip cache: numeric mismatch');
      else if (isClarification(answer)) console.warn('skip cache: clarification');
      else writeCache(cacheKey, answer, usedModel);
    }

    if (cleanMode === 'quiz') {
      let quiz;
      try { quiz = JSON.parse(answer); }
      catch {
        const match = (answer || '').match(/\{[\s\S]*\}/);
        if (match) { try { quiz = JSON.parse(match[0]); } catch {} }
      }
      const validQuiz = quiz && Array.isArray(quiz.questions) && quiz.questions.length > 0 &&
        quiz.questions.every(q => q && typeof q.question === 'string' && Array.isArray(q.options) &&
          q.options.length === 4 && Number.isInteger(q.correctIndex) && q.correctIndex >= 0 && q.correctIndex <= 3);

      if (!validQuiz) {
        return res.status(502).json({ error: 'تعذّر توليد اختبار صحيح، حاول تاني' });
      }

      if (req.user) {
        try {
          await db.prepare('INSERT INTO activity_log (user_id, mode, snippet) VALUES (?, ?, ?)')
            .run(req.user.id, 'quiz', `اختبار: ${(quiz.topic || cleanQuestion).slice(0, 70)}`);
        } catch {}
      }

      /* الاختبار بقى دور في المحادثة: بيتفتح تاني بأسئلته وإجاباته من أي جهاز */
      const storedQuiz = {
        topic: String(quiz.topic || '').slice(0, 120),
        questions: quiz.questions.slice(0, 10).map(q => ({
          question: String(q.question).slice(0, 600),
          options: q.options.map(o => String(o).slice(0, 300)),
          correctIndex: q.correctIndex,
          explanation: typeof q.explanation === 'string' ? q.explanation.slice(0, 800) : ''
        }))
      };
      const nowIso = new Date().toISOString();
      const quizUserTurn = {
        turn_id: newId('t'), role: 'user', text: cleanQuestion, mode: 'quiz', lesson: lesson || null,
        image: parsedImage ? { mime: parsedImage.mimeType, bytes: parsedImage.base64.length, thumb: cleanThumb(req.body.image_thumb) } : null,
        model: null, cached: null, source: null, status: 'ok', error: null, created_at: nowIso
      };
      const quizAsstTurn = {
        turn_id: newId('t'), role: 'assistant', text: `اختبار: ${storedQuiz.topic || cleanQuestion}`.slice(0, 200), mode: 'quiz', lesson: lesson || null,
        image: null, model: usedModel, cached: false, source: 'ai', status: 'ok', error: null, created_at: nowIso,
        quiz: storedQuiz, answers: {}, graded: false, score: null
      };
      const qrec = await recordTurns(threadId, quizUserTurn, quizAsstTurn);

      return res.json({ quiz, mode: cleanMode, model: usedModel, thread_id: qrec.thread_id, turn_id: qrec.turn_id });
    }

    if (req.user) {
      const snippet = cleanQuestion
        ? cleanQuestion.slice(0, 80)
        : (parsedImage ? '📷 صورة مرفقة' : '');
      try {
        await db.prepare('INSERT INTO activity_log (user_id, mode, snippet) VALUES (?, ?, ?)')
          .run(req.user.id, cleanMode, snippet);
      } catch {} // فشل تسجيل النشاط مايوقفش الرد على الطالب
    }

    const userTurn = {
      turn_id: newId('t'), role: 'user', text: cleanQuestion, mode: cleanMode, lesson: lesson || null,
      image: parsedImage ? { mime: parsedImage.mimeType, bytes: parsedImage.base64.length, thumb: cleanThumb(req.body.image_thumb) } : null,
      model: null, cached: null, source: null, status: 'ok', error: null, created_at: new Date().toISOString()
    };
    const asstTurn = {
      turn_id: newId('t'), role: 'assistant', text: answer, mode: cleanMode, lesson: lesson || null,
      image: null, model: usedModel, cached: false, source: 'ai', status: 'ok', error: null, created_at: new Date().toISOString()
    };
    const rec = await recordTurns(threadId, userTurn, asstTurn);

    return res.json({
      answer,
      mode: cleanMode,
      model: usedModel,
      thread_id: rec.thread_id,
      turn_id: rec.turn_id
    });

  } catch (err) {
    return res.status(500).json({
      error: 'Server Error'
    });
  }
});

// ──────────────────────────────────────────────────────────────
// STUDY PLANNER ENDPOINT
// ──────────────────────────────────────────────────────────────

const ARABIC_DAYS = ['السبت','الأحد','الاثنين','الثلاثاء','الأربعاء','الخميس','الجمعة'];
const SUBJECT_NAMES_AR = { math:'رياضيات', science:'علوم', arabic:'لغة عربية', english:'لغة إنجليزية', history:'تاريخ', geography:'جغرافيا', physics:'فيزياء', chemistry:'كيمياء', biology:'أحياء' };
const GOAL_LABELS = { general: 'مراجعة عامة مستمرة من غير امتحان قريب', exam: 'استعداد مكثف لامتحان قريب', subject: 'تقوية مادة أو مواد معينة بالذات' };


// ── تجهيز خطة الجدول: بنقبل أشكال مختلفة من رد الموديل، ونصلّحها بدل ما نرفضها ──

// ── فلتر حتمي: بيشيل أي كلمة بحروف لاتينية/كيريلية/يونانية/CJK من نص عربي،
//    وبيسيب الأرقام والوقت وPDF وأمثاله. الهدف: مفيش كلمة غريبة تظهر للطالب.
const ALLOWED_LATIN = new Set(['pdf', 'ai', 'ok', 'gpt', 'usb', 'sms', 'id', 'url']);
function sanitizeArabicText(input, opts = {}) {
  const keepLatin = opts.keepLatin === true;
  let out = String(input == null ? '' : input);
  // رموز سكريبت غير عربي
  out = out.replace(/[\u0400-\u04FF\u0370-\u03FF\u3040-\u30FF\u4E00-\u9FFF\uAC00-\uD7AF]+/g, ' ');
  if (!keepLatin) {
    out = out.replace(/[A-Za-z][A-Za-z'’\-]*/g, (m) => (ALLOWED_LATIN.has(m.toLowerCase()) ? m : ' '));
  }
  out = out.replace(/[ \t]{2,}/g, ' ')
           .replace(/\s+([،,.!؟:;])/g, '$1')
           .replace(/([،,.!؟:;])(?=[^\s\d])/g, '$1 ')
           .replace(/^[\s،,.\-–—]+/, '')
           .replace(/[\s،,\-–—]+$/, '')
           .trim();
  return out;
}
function sanitizePlanStrings(plan) {
  if (!plan || typeof plan !== 'object') return plan;
  plan.summary = sanitizeArabicText(plan.summary || '');
  if (Array.isArray(plan.tips)) plan.tips = plan.tips.map(t => sanitizeArabicText(t)).filter(Boolean);
  if (Array.isArray(plan.days)) {
    plan.days = plan.days.map(d => ({
      day: d.day,
      blocks: (Array.isArray(d.blocks) ? d.blocks : []).map(b => ({
        time: String(b.time || ''),
        subject: sanitizeArabicText(b.subject || '') || 'مراجعة',
        task: sanitizeArabicText(b.task || '')
      })).filter(b => b.task.length >= 6)
    }));
  }
  return plan;
}

function coercePlanDays(plan, availableDays, subjects) {
  let p = plan;
  if (p && !Array.isArray(p) && typeof p === 'object' && p.plan && typeof p.plan === 'object') p = p.plan;
  if (Array.isArray(p)) p = { days: p };
  if (!p || typeof p !== 'object') return null;
  const rawDays = Array.isArray(p.days) ? p.days : Array.isArray(p.week) ? p.week : Array.isArray(p.schedule) ? p.schedule : null;
  if (!rawDays) return null;
  const subjAr = subjects.map(x => SUBJECT_NAMES_AR[x] || x);
  const out = [];
  for (const wanted of availableDays) {
    const found = rawDays.find(d => d && typeof d === 'object' && typeof d.day === 'string' && d.day.includes(wanted));
    const rawBlocks = (found && (found.blocks || found.tasks || found.items || found.periods)) || [];
    const blocks = [];
    for (const b of Array.isArray(rawBlocks) ? rawBlocks : []) {
      if (!b || typeof b !== 'object') continue;
      const task = String(b.task || b.activity || b.title || b.what || '').trim();
      if (!task) continue;
      const subject = String(b.subject || b.material || b.course || subjAr[0] || '').trim();
      const time = String(b.time || b.from || b.slot || '').trim();
      blocks.push({ time: time.slice(0, 40), subject: subject.slice(0, 40), task: task.slice(0, 140) });
      if (blocks.length >= 4) break;
    }
    out.push({ day: wanted, blocks });
  }
  return out;
}

function buildLocalPlan(availableDays, hoursPerDay, subjects) {
  const subjAr = subjects.map(x => SUBJECT_NAMES_AR[x] || x);
  const perDay = Math.max(1, Math.min(3, Number(hoursPerDay) || 2));
  const fmt = m => `${Math.floor(m / 60)}:${String(m % 60).padStart(2, '0')} ${m < 720 ? 'ص' : 'م'}`;
  const days = availableDays.map((d, di) => {
    const blocks = [];
    let start = 17 * 60;
    for (let i = 0; i < perDay; i++) {
      const subj = subjAr[(di + i) % subjAr.length] || 'مراجعة';
      const label = i === 0 ? `مراجعة ${subj} — مفاهيم أساسية` : i === 1 ? `حل تدريبات ${subj}` : `اختبار قصير على ${subj}`;
      blocks.push({ time: `${fmt(start)} - ${fmt(start + 50)}`, subject: subj, task: label });
      start += 60;
    }
    return { day: d, blocks };
  });
  return {
    summary: `جدول مبني على ${availableDays.length} ${availableDays.length === 1 ? 'يوم' : 'أيام'} و${subjAr.join('، ')}.`,
    tips: ['ذاكر في نفس الوقت كل يوم عشان تثبّت العادة', 'خد بريك 10 دقايق بين كل بلوك'],
    days
  };
}

function buildPlannerPrompt({ availableDays, hoursPerDay, subjects, examDate, goal }) {
  const subjectsAr = subjects.map(s => SUBJECT_NAMES_AR[s] || s).join('، ');
  let examContext = '';
  if (examDate) {
    const today = new Date(); today.setHours(0,0,0,0);
    const exam = new Date(examDate + 'T00:00:00');
    const daysLeft = Math.round((exam - today) / 86400000);
    if (daysLeft > 0) examContext = `\n- موعد الامتحان: بعد ${daysLeft} يوم (${examDate})`;
    else if (daysLeft === 0) examContext = `\n- الامتحان النهاردة!`;
  }

  return `
أنت خبير في التخطيط الدراسي وتنظيم الوقت للطلاب.

## بيانات الطالب
- الأيام المتاحة للمذاكرة: ${availableDays.join('، ')}
- عدد الساعات المتاحة يوميًا: ${hoursPerDay} ساعة/ساعات
- المواد المطلوب التركيز عليها: ${subjectsAr}
- الهدف: ${GOAL_LABELS[goal] || GOAL_LABELS.general}${examContext}

## المطلوب
وزّع المواد دي على الأيام المتاحة بس (من غير أي أيام تانية)، بحيث:
- كل يوم متاح يتقسم لفترات (blocks) مدة كل واحدة بين 25 و 50 دقيقة، وميزودش مجموع ساعات اليوم عن الساعات المتاحة.
- التوزيع يكون متوازن ومريح، مش كل المواد في يوم واحد، ومفيش ضغط زيادة.
- لو الهدف "استعداد لامتحان قريب"، ركّز أكتر على مواد الامتحان كل ما اقتربنا من التاريخ.
- لو مادة واحدة بس اتطلبت، نوّع بين مواضيع فرعية منها (مراجعة نظرية / حل مسائل / حل اختبارات) بدل تكرار نفس النشاط.
- اكتب "task" قصير وعملي لكل فترة (مثلاً: "مراجعة نظرية الوحدة التالتة" مش مجرد "مذاكرة").

## صيغة الرد — إلزامية
رد **بصيغة JSON فقط**، من غير أي نص أو markdown قبله أو بعده، مطابق تمامًا لهذا الشكل:
{
  "summary": "جملة تحفيزية قصيرة عن الجدول ده (سطر واحد)",
  "days": [
    { "day": "اسم اليوم بالعربي", "blocks": [ { "time": "5:00 م - 5:40 م", "subject": "اسم المادة بالعربي", "task": "وصف قصير للنشاط" } ] }
  ],
  "tips": ["نصيحة قصيرة 1", "نصيحة قصيرة 2", "نصيحة قصيرة 3"]
}
اكتب "days" فقط للأيام المتاحة اللي اتذكرت فوق، بنفس ترتيبها، وبلا أي أيام زيادة.
`;
}

// ── بث الإجابة: نفس /ask-ai بس النص بيوصل حرف حرف ──
app.post('/ask-ai/stream', async (req, res) => {
  const { question, mode, lesson, history } = req.body || {};
  const rawQuestion = typeof question === 'string' ? question.trim() : '';
  const validModes = ['explain', 'summarize', 'questions', 'voice'];
  const cleanMode = validModes.includes(mode) ? mode : 'explain';

  if (!rawQuestion) return res.status(400).json({ error: 'أدخل سؤالاً' });
  const cleanQuestion = rawQuestion.slice(0, 500);
  const threadId = typeof (req.body && req.body.thread_id) === 'string' && req.body.thread_id.trim() ? req.body.thread_id.trim().slice(0, 60) : null;

  let thread = null;
  if (threadId) thread = await loadThread(threadId);
  let cleanHistory = [];
  if (thread && thread.turns.length) {
    cleanHistory = threadHistoryFrom(thread.turns);
  } else if (Array.isArray(history)) {
    cleanHistory = history
      .filter(h => h && (h.role === 'user' || h.role === 'assistant') && typeof h.content === 'string')
      .slice(-8)
      .map(h => ({ role: h.role, content: h.content.slice(0, 900) }));
  }

  const systemPrompt = buildSystemPrompt(cleanMode, lesson, false, 'ar') + gradeBandText(lesson) + answerStructure(cleanMode) + conversationNote(cleanHistory);
  const messages = [
    { role: 'system', content: systemPrompt },
    ...cleanHistory,
    { role: 'user', content: cleanQuestion }
  ];

  res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
  res.setHeader('Cache-Control', 'no-cache, no-transform');
  res.setHeader('Connection', 'keep-alive');
  res.setHeader('X-Accel-Buffering', 'no');
  if (typeof res.flushHeaders === 'function') res.flushHeaders();

  const cacheKey = (cleanMode === 'quiz' || cleanMode === 'voice') ? null : cacheKeyFor(cleanMode, cleanQuestion, lesson, 'ar');
  const cached = cacheKey ? await readCache(cacheKey) : null;
  if (cached) {
    try {
      res.write('data: ' + JSON.stringify({ d: cached.answer }) + '\n\n');
      res.write('data: ' + JSON.stringify({ done: true, cached: true, model: cached.model }) + '\n\n');
      res.end();
    } catch {}
    return;
  }

  let closed = false;
  req.on('close', () => { closed = true; });
  const send = (obj) => { if (closed) return; try { res.write('data: ' + JSON.stringify(obj) + '\n\n'); } catch {} };

  // نبضة كل 15 ثانية عشان الوسطاء ميقفلوش الاتصال قبل أول حرف
  const beat = setInterval(() => { if (!closed) { try { res.write(': ping\n\n'); } catch {} } }, 15000);

  let acc = '';
  try {
    const ai = await streamAnswer({
      messages,
      maxTokens: cleanMode === 'voice' ? 400 : AI_MAX_TOKENS,
      onDelta: (t) => { acc += t; send({ d: t }); }
    });
    if (!ai.ok) {
      console.error('AI stream unavailable:', String(ai.error || '').slice(0, 160));
      const allOut = await Promise.all(PROVIDERS.filter(p => p.enabled()).map(p => isExhausted(p.id)));
      const exhausted = allOut.length && allOut.every(Boolean);
      send({ error: exhausted ? QUOTA_MESSAGE : 'المعلم الذكي مشغول دلوقتي، جرّب تاني بعد شوية.', quota_exhausted: exhausted });
    } else {
      // نفس فحص أرقام الحل الكامل، بس هنا النص اتيث بالفعل عند الطالب فبنبعته بديل
      const ncheck = workedNumbersCheck(acc);
      const numericMismatch = ncheck.applicable && !ncheck.ok;
      if (numericMismatch) {
        console.warn('stream numeric mismatch, primary', ncheck.primary, 'worked', JSON.stringify(ncheck.worked));
        const fixed = await retryWorkedNumbers(messages, acc, ncheck.primary);
        acc = (fixed && workedNumbersCheck(fixed).ok) ? fixed : dropWorkedSection(acc);
        send({ replace: acc });
      }
      if (cacheKey && acc.trim() && !latinWordsIn(acc).length && !numericMismatch && !isClarification(acc)) writeCache(cacheKey, acc, ai.model);
      const userTurn = { turn_id: newId('t'), role: 'user', text: cleanQuestion, mode: cleanMode, lesson: lesson || null, image: null, model: null, cached: null, source: null, status: 'ok', error: null, created_at: new Date().toISOString() };
      const asstTurn = { turn_id: newId('t'), role: 'assistant', text: acc, mode: cleanMode, lesson: lesson || null, image: null, model: ai.model, cached: false, source: 'ai', status: 'ok', error: null, created_at: new Date().toISOString() };
      const rec = await recordTurns(threadId, userTurn, asstTurn);
      send({ done: true, model: ai.model, thread_id: rec.thread_id, turn_id: rec.turn_id });
      if (req.user) {
        try {
          await db.prepare('INSERT INTO activity_log (user_id, mode, snippet) VALUES (?, ?, ?)')
            .run(req.user.id, cleanMode, `سؤال: ${cleanQuestion.slice(0, 70)}`);
        } catch {}
      }
    }
  } catch (e) {
    send({ error: 'حصلت مشكلة في الاتصال، جرّب تاني.' });
  } finally {
    clearInterval(beat);
    if (!closed) { try { res.end(); } catch {} }
  }
});

app.post('/generate-study-plan', async (req, res) => {
  const { availableDays, hoursPerDay, subjects, examDate, goal } = req.body;

  if (!Array.isArray(availableDays) || availableDays.length === 0 || !availableDays.every(d => ARABIC_DAYS.includes(d))) {
    return res.status(400).json({ error: 'اختار يوم واحد على الأقل من أيام الأسبوع الصحيحة' });
  }
  if (!Array.isArray(subjects) || subjects.length === 0 || subjects.length > 6 || !subjects.every(s => Object.keys(SUBJECT_NAMES_AR).includes(s))) {
    return res.status(400).json({ error: 'اختار من مادة لـ 6 مواد صحيحة' });
  }
  const cleanHours = Number(hoursPerDay);
  if (!Number.isFinite(cleanHours) || cleanHours < 1 || cleanHours > 8) {
    return res.status(400).json({ error: 'عدد الساعات لازم يكون بين 1 و 8' });
  }
  const cleanGoal = ['general','exam','subject'].includes(goal) ? goal : 'general';
  let cleanExamDate = null;
  if (examDate && /^\d{4}-\d{2}-\d{2}$/.test(examDate)) cleanExamDate = examDate;

  if (!OPENROUTER_API_KEY || OPENROUTER_API_KEY === 'PUT_YOUR_API_KEY_HERE') {
    return res.status(503).json({ error: 'ضع API Key في .env' });
  }

  const prompt = buildPlannerPrompt({ availableDays, hoursPerDay: cleanHours, subjects, examDate: cleanExamDate, goal: cleanGoal });

  try {
    const ai = await openRouterChat({
      messages: [
        { role: 'system', content: 'أنت مساعد تخطيط دراسي، وترد بصيغة JSON صحيحة فقط دايمًا.' },
        { role: 'user', content: prompt }
      ],
      maxTokens: 2200,
      responseFormat: { type: 'json_object' }
    });

    if (!ai.ok) {
      console.warn('Planner model unavailable, using local plan:', String(ai.error || '').slice(0, 120));
      const localOnly = buildLocalPlan(availableDays, cleanHours, subjects);
      if (req.user) {
        try {
          await db.prepare('INSERT INTO activity_log (user_id, mode, snippet) VALUES (?, ?, ?)')
            .run(req.user.id, 'study_plan', 'جدول محلي');
        } catch {}
      }
      return res.json({ plan: localOnly, model: 'local' });
    }

    const raw = ai.content;
    let plan;
    try {
      plan = JSON.parse(raw);
    } catch {
      // محاولة أخيرة: استخراج أول { ... } من النص لو فيه كلام زيادة حواليها
      const match = raw.match(/\{[\s\S]*\}/);
      if (match) { try { plan = JSON.parse(match[0]); } catch {} }
    }

    let days = coercePlanDays(plan, availableDays, subjects);

    // محاولة تانية بصيغة أصرح لو الرد الأول مش قابل للاستخدام
    if (!days || !days.some(d => d.blocks.length > 0)) {
      try {
        const retry = await openRouterChat({
          messages: [
            { role: 'system', content: 'أنت مساعد تخطيط دراسي، وترد بصيغة JSON صحيحة فقط دايمًا.' },
            { role: 'user', content: prompt + '\n\nمهم: رد بـ JSON بس بالشكل ده بالظبط: {"summary":"...","tips":["..."],"days":[{"day":"اسم اليوم","blocks":[{"time":"5:00 م - 5:50 م","subject":"اسم المادة","task":"المهمة"}]}]} — استخدم نفس أسماء الأيام المطلوبة بالحرف، ويوم واحد على الأقل، وكل يوم فيه بلوك واحد على الأقل.' }
          ],
          maxTokens: 2200,
          responseFormat: { type: 'json_object' }
        });
        if (retry.ok) {
          let retryPlan;
          try { retryPlan = JSON.parse(retry.content); } catch {
            const m = String(retry.content || '').match(/\{[\s\S]*\}/);
            if (m) { try { retryPlan = JSON.parse(m[0]); } catch {} }
          }
          const retryDays = coercePlanDays(retryPlan, availableDays, subjects);
          if (retryDays && retryDays.some(d => d.blocks.length > 0)) { days = retryDays; plan = retryPlan; }
        }
      } catch {}
    }

    // لو الموديل فشل برضه، بنبني الجدول محليًا بدل ما نرجع خطأ للمستخدم
    const localPlan = (!days || !days.some(d => d.blocks.length > 0)) ? buildLocalPlan(availableDays, cleanHours, subjects) : null;
    if (localPlan) { days = localPlan.days; plan = localPlan; }

    plan = sanitizePlanStrings({
      summary: (plan && typeof plan.summary === 'string' && plan.summary.trim()) ? plan.summary.trim().slice(0, 300) : (localPlan ? localPlan.summary : ''),
      tips: (plan && Array.isArray(plan.tips)) ? plan.tips.filter(t => typeof t === 'string' && t.trim()).slice(0, 4) : (localPlan ? localPlan.tips : []),
      days
    });

    // لو الفلتر ساب يوم من غير بلوكات، نكمّله بالباني المحلي
    const local = buildLocalPlan(availableDays, cleanHours, subjects);
    plan.days = plan.days.map((d, i) => (d.blocks.length ? d : { day: d.day, blocks: local.days[i].blocks }));
    if (!plan.summary) plan.summary = local.summary;

    if (req.user) {
      const subjectsAr = subjects.map(s => SUBJECT_NAMES_AR[s] || s).join('، ');
      try {
        await db.prepare('INSERT INTO activity_log (user_id, mode, snippet) VALUES (?, ?, ?)')
          .run(req.user.id, 'study_plan', `جدول أسبوعي: ${subjectsAr}`.slice(0, 80));
      } catch {}
    }

    return res.json({ plan, model: ai.model });

  } catch (err) {
    return res.status(500).json({ error: 'Server Error' });
  }
});

// ──────────────────────────────────────────────────────────────
// EXTRA ROUTES
// ──────────────────────────────────────────────────────────────

app.get('/health', async (req, res) => {
  res.json({ status: 'ok' });
});

// ── المنهج: صفوف → مواد → دروس → بنك أسئلة (من Turso، مش من الموديل) ──
app.get('/api/curriculum/:grade', async (req, res) => {
  const grade = parseInt(req.params.grade, 10);
  if (!grade || grade < 1 || grade > 12) return res.status(400).json({ error: 'صف غير صحيح' });
  try {
    const subjects = await db.prepare('SELECT id, slug, name_ar, order_index FROM curriculum_subjects WHERE grade_code = ? ORDER BY order_index, id').all(grade);
    const out = [];
    for (const sub of subjects) {
      const lessons = await db.prepare(`SELECT l.id, l.unit_ar, l.unit_order, l.title, l.summary, l.minutes,
          (SELECT COUNT(*) FROM question_bank q WHERE q.lesson_id = l.id) AS question_count
        FROM curriculum_lessons l WHERE l.subject_id = ? ORDER BY l.unit_order, l.order_index, l.id`).all(sub.id);
      out.push({ ...sub, lessons });
    }
    res.json({ grade, subjects: out });
  } catch (e) {
    res.status(500).json({ error: 'تعذّر تحميل المنهج' });
  }
});

app.get('/api/curriculum/lesson/:id', async (req, res) => {
  const id = parseInt(req.params.id, 10);
  if (!id) return res.status(400).json({ error: 'درس غير صحيح' });
  try {
    const lesson = await db.prepare('SELECT id, subject_id, unit_ar, unit_order, title, summary, content_md, minutes FROM curriculum_lessons WHERE id = ?').get(id);
    if (!lesson) return res.status(404).json({ error: 'الدرس مش موجود' });
    const questions = await db.prepare('SELECT id, prompt, options_json, difficulty FROM question_bank WHERE lesson_id = ? ORDER BY id').all(id);
    res.json({
      ...lesson,
      questions: questions.map(q => ({ id: q.id, prompt: q.prompt, options: JSON.parse(q.options_json || '[]'), difficulty: q.difficulty }))
    });
  } catch (e) {
    res.status(500).json({ error: 'تعذّر تحميل الدرس' });
  }
});

// تصحيح الاختبار على السيرفر: الإجابات الصح مش بتتبعت للعميل قبل التسليم
app.post('/api/curriculum/check', async (req, res) => {
  const lessonId = parseInt(req.body && req.body.lesson_id, 10);
  const answers = req.body && req.body.answers;
  if (!lessonId || !answers || typeof answers !== 'object') return res.status(400).json({ error: 'بيانات ناقصة' });
  try {
    const rows = await db.prepare('SELECT id, correct_index, explanation FROM question_bank WHERE lesson_id = ?').all(lessonId);
    if (!rows.length) return res.status(404).json({ error: 'مفيش أسئلة للدرس ده' });
    let score = 0;
    const results = rows.map(r => {
      const chosen = Number(answers[r.id]);
      const ok = Number.isInteger(chosen) && chosen === r.correct_index;
      if (ok) score++;
      return { id: r.id, chosen: Number.isInteger(chosen) ? chosen : null, correct_index: r.correct_index, ok, explanation: r.explanation || '' };
    });
    res.json({ lesson_id: lessonId, score, total: rows.length, results });
  } catch (e) {
    res.status(500).json({ error: 'تعذّر تصحيح الاختبار' });
  }
});

app.get('/api/lessons', async (req, res) => {
  res.json(LESSONS_DB);
});

// ──────────────────────────────────────────────────────────────
// خيوط المحادثة: كل دور بيتخزن في Turso، والتاريخ اللي الموديل بيشوفه
// بيتبني من نفس القائمة اللي الصفحة بترسمها — مفيش نسختين مختلفتين.
// ──────────────────────────────────────────────────────────────
const THREAD_MAX_TURNS = 60;
function newId(prefix) { return prefix + Date.now().toString(36) + Math.random().toString(36).slice(2, 8); }

async function loadThread(id) {
  try {
    const row = await db.prepare('SELECT id, user_id, turns_json, created_at, updated_at FROM threads WHERE id = ?').get(id);
    if (!row) return null;
    let turns = [];
    try { turns = JSON.parse(row.turns_json || '[]'); } catch {}
    return { thread_id: row.id, user_id: row.user_id == null ? null : Number(row.user_id), created_at: row.created_at, updated_at: row.updated_at, turns: Array.isArray(turns) ? turns : [] };
  } catch { return null; }
}

async function saveThread(id, turns, userId) {
  const trimmed = turns.slice(-THREAD_MAX_TURNS);
  try {
    await db.prepare("INSERT INTO threads (id, user_id, turns_json, updated_at) VALUES (?, ?, ?, datetime('now')) ON CONFLICT(id) DO UPDATE SET turns_json = excluded.turns_json, updated_at = datetime('now'), user_id = COALESCE(threads.user_id, excluded.user_id)")
      .run(id, userId == null ? null : Number(userId), JSON.stringify(trimmed));
    return true;
  } catch (e) { console.warn('thread save failed:', String(e && e.message || e).slice(0, 120)); return false; }
}

/* محادثة بدأت قبل الدخول: أول ما صاحبها يسجّل دخول بتتنسب لحسابه بدل ما تفضل معلّقة */
async function claimThread(id, userId) {
  if (!id || userId == null) return false;
  try {
    const r = await db.prepare('UPDATE threads SET user_id = ? WHERE id = ? AND user_id IS NULL').run(Number(userId), id);
    return !!(r && r.changes);
  } catch { return false; }
}

/* عنوان المحادثة في القائمة = أول سؤال فيها، بنفس القاعدة اللي في المتصفح */
function threadTitleFrom(turns) {
  const first = (turns || []).find(t => t && t.role === 'user' && typeof t.text === 'string' && t.text.trim());
  const t = first ? String(first.text).replace(/\s+/g, ' ').trim() : '';
  return t.length > 40 ? t.slice(0, 40).trim() + '…' : t;
}

/* مصغّرة الصورة اللي بتتحفظ في المحادثة: JPEG بس، تحت 40KB، وإلا بتتشال والسؤال يتحفظ من غيرها.
   الصورة الأصلية عمرها ما بتتخزّن */
const THUMB_MAX_CHARS = 40000;
const THUMB_KEEP = 8;
function cleanThumb(v) {
  if (typeof v !== 'string' || v.length > THUMB_MAX_CHARS) return null;
  if (!/^data:image\/jpeg;base64,\/9j\/[A-Za-z0-9+\/]+={0,2}$/.test(v)) return null;
  return v;
}

async function recordTurns(threadId, userTurn, assistantTurn) {
  if (!threadId) return { thread_id: null, turn_id: assistantTurn ? assistantTurn.turn_id : null };
  const t = (await loadThread(threadId)) || { turns: [] };
  const turns = t.turns.slice();
  if (userTurn) turns.push(userTurn);
  if (assistantTurn) turns.push(assistantTurn);
  /* آخر 8 صور بس بتفضل بمصغّرتها: المحادثة والقائمة ما يتقلوش. الأقدم بيتعرض ليها «الصورة مش محفوظة» */
  let kept = 0;
  for (let i = turns.length - 1; i >= 0; i--) {
    const im = turns[i] && turns[i].image;
    if (im && im.thumb && ++kept > THUMB_KEEP) turns[i] = Object.assign({}, turns[i], { image: Object.assign({}, im, { thumb: null }) });
  }
  await saveThread(threadId, turns);
  return { thread_id: threadId, turn_id: assistantTurn ? assistantTurn.turn_id : (userTurn ? userTurn.turn_id : null) };
}

// تنضيف الرياضة في تاريخ المحادثة قبل ما تروح للموديل.
// الموديل بيقلّد ردوده القديمة: لو رد قديم فيه عربي جوه $...$ بيرجع يكتبه تاني
// مهما كان في الـ prompt. هنا بنشيل العربي من جوه المعادلة ونسيبه نص عادي بعدها،
// فالردود القديمة اللي الموديل بيقراها مفيهاش النمط الغلط أصلاً.
const ARABIC_IN_MATH = /[\u0600-\u06FF]/;
function stripArabicFromMath(text) {
  const src = String(text || '');
  if (!src) return src;
  return src.replace(/\$\$([\s\S]{1,600}?)\$\$|\$([^$\n]{1,400})\$/g, (m, blockTex, inlineTex) => {
    const tex = (blockTex != null ? blockTex : inlineTex) || '';
    if (!ARABIC_IN_MATH.test(tex)) return m;
    const words = [];
    const cleaned = tex
      .replace(/\\(?:text|mathrm|operatorname)\{([^{}]{1,80})\}/g, (mm, v) => {
        if (ARABIC_IN_MATH.test(v)) { words.push(String(v).trim()); return ' '; }
        return v;
      })
      .replace(/\s{2,}/g, ' ')
      .trim();
    const tail = words.length ? ' ' + words.join(' ') : '';
    if (!cleaned) return tail.trim();
    return cleaned + tail;
  });
}

function threadHistoryFrom(turns) {
  return (turns || [])
    .filter(t => t && (t.role === 'user' || t.role === 'assistant') && typeof t.text === 'string' && t.status !== 'error')
    .slice(-8)
    .map(t => ({ role: t.role, content: stripArabicFromMath(String(t.text)).slice(0, 900) }));
}

app.post('/api/thread/start', auth.failIfUnavailable, async (req, res) => {
  const id = newId('th');
  const ok = await saveThread(id, [], req.user && req.user.id);
  if (!ok) return res.status(500).json({ error: 'تعذّر بدء المحادثة' });
  res.json({ thread_id: id, turns: [] });
});

app.get('/api/thread/:id', auth.failIfUnavailable, async (req, res) => {
  const t = await loadThread(req.params.id);
  if (!t) return res.status(404).json({ error: 'المحادثة مش موجودة' });
  /* محادثة حد تاني مش بتتفتح: من غير السطر ده أي حد عنده الـid كان يقراها */
  if (t.user_id != null && (!req.user || Number(req.user.id) !== t.user_id)) {
    return res.status(404).json({ error: 'المحادثة مش موجودة' });
  }
  res.json({ thread_id: t.thread_id, created_at: t.created_at, updated_at: t.updated_at, turns: t.turns });
});

/* إجابات الاختبار والتصحيح بتتحفظ على دور الاختبار نفسه.
   نفس قاعدة الفتح: محادثة حد تاني بترجع 404. التصحيح بيتحسب هنا من الأسئلة المخزّنة. */
app.patch('/api/thread/:id/turn/:turnId', auth.failIfUnavailable, async (req, res) => {
  const t = await loadThread(req.params.id);
  if (!t) return res.status(404).json({ error: 'المحادثة مش موجودة' });
  if (t.user_id != null && (!req.user || Number(req.user.id) !== t.user_id)) {
    return res.status(404).json({ error: 'المحادثة مش موجودة' });
  }
  const idx = t.turns.findIndex(x => x && x.turn_id === req.params.turnId);
  const turn = idx >= 0 ? t.turns[idx] : null;
  if (!turn || turn.role !== 'assistant' || turn.mode !== 'quiz' || !turn.quiz || !Array.isArray(turn.quiz.questions)) {
    return res.status(404).json({ error: 'الاختبار مش موجود' });
  }
  const n = turn.quiz.questions.length;
  const body = req.body || {};
  const raw = body.answers;
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return res.status(400).json({ error: 'إجابات غير صالحة' });
  const answers = {};
  for (const k of Object.keys(raw)) {
    const qi = Number(k), v = raw[k];
    if (!Number.isInteger(qi) || qi < 0 || qi >= n || !Number.isInteger(v) || v < 0 || v > 3) {
      return res.status(400).json({ error: 'إجابات غير صالحة' });
    }
    answers[qi] = v;
  }
  if (turn.graded) return res.json({ ok: true, graded: true, answers: turn.answers || {}, score: turn.score, total: n });
  const graded = body.graded === true;
  let score = null;
  if (graded) {
    if (Object.keys(answers).length !== n) return res.status(400).json({ error: 'جاوب على كل الأسئلة الأول' });
    score = turn.quiz.questions.reduce((s, q, i) => s + (answers[i] === q.correctIndex ? 1 : 0), 0);
  }
  t.turns[idx] = Object.assign({}, turn, { answers, graded, score });
  const saved = await saveThread(t.thread_id, t.turns, t.user_id);
  if (!saved) return res.status(500).json({ error: 'تعذّر حفظ الإجابات' });
  res.json({ ok: true, graded, answers, score, total: n });
});

/* قائمة المحادثات بتاعت الحساب نفسه: بقت من السيرفر عشان تبان على أي جهاز */
app.get('/api/threads', auth.failIfUnavailable, async (req, res) => {
  if (!req.user) return res.json({ logged_in: false, threads: [] });
  try {
    /* محادثة فاضية (اتفتحت ومحدش سأل فيها) مش بتتعرض ومبتاخدش مكان من الـ40 */
    const rows = await db.prepare("SELECT id, turns_json, updated_at FROM threads WHERE user_id = ? AND turns_json NOT IN ('[]', '', 'null') ORDER BY updated_at DESC LIMIT 40").all(Number(req.user.id));
    const threads = rows.map((r) => {
      let turns = [];
      try { turns = JSON.parse(r.turns_json || '[]'); } catch {}
      return { id: r.id, title: threadTitleFrom(turns), updated_at: r.updated_at, turns: Array.isArray(turns) ? turns.length : 0 };
    });
    res.json({ logged_in: true, threads });
  } catch (e) {
    console.warn('thread list failed:', String(e && e.message || e).slice(0, 120));
    res.status(500).json({ error: 'تعذّر تحميل المحادثات' });
  }
});

app.post('/api/thread/claim', auth.failIfUnavailable, async (req, res) => {
  if (!req.user) return res.status(401).json({ error: 'مش مسجّل دخول' });
  const id = typeof (req.body && req.body.thread_id) === 'string' ? req.body.thread_id.trim().slice(0, 60) : '';
  if (!id) return res.status(400).json({ error: 'مفيش محادثة' });
  const claimed = await claimThread(id, req.user.id);
  res.json({ claimed });
});

// ──────────────────────────────────────────────────────────────
// تدريب عند الطلب: نولّد أسئلة من أي موضوع، نصحّح على السيرفر، ونشرح الغلط
// ──────────────────────────────────────────────────────────────
function practicePrompt(topic, grade, count) {
  return `أنت مدرس علوم مصري. اكتب ${count} أسئلة اختيار من متعدد عن موضوع: "${topic}" لمستوى الصف ${grade}.
لازم كل سؤال يكون له ٤ اختيارات وإجابة صحيحة واحدة بس وشرح قصير ليه هي صح.
اكتب الشرح بالعربي المصري المبسّط، وممنوع كلمات إنجليزية غير الرموز والوحدات.
رجّع JSON بالشكل ده بالظبط:
{"questions":[{"question":"نص السؤال","options":["أ","ب","ج","د"],"correctIndex":0,"explanation":"ليه الإجابة دي صح"}]}`;
}

function validatePractice(parsed, count) {
  if (!parsed || !Array.isArray(parsed.questions) || !parsed.questions.length) return null;
  const qs = parsed.questions.filter(q => q && typeof q.question === 'string' && Array.isArray(q.options) &&
    q.options.length === 4 && q.options.every(o => typeof o === 'string') &&
    Number.isInteger(q.correctIndex) && q.correctIndex >= 0 && q.correctIndex <= 3 &&
    typeof q.explanation === 'string' && q.explanation.trim().length > 3);
  if (!qs.length) return null;
  return qs.slice(0, count);
}

app.post('/api/practice/start', async (req, res) => {
  const topic = String((req.body && req.body.topic) || '').trim().slice(0, 120);
  const grade = parseInt((req.body && req.body.grade), 10) || 10;
  const count = Math.min(Math.max(parseInt((req.body && req.body.count), 10) || 5, 3), 10);
  if (!topic) return res.status(400).json({ error: 'اكتب الموضوع اللي عايز تتدرب عليه' });

  const threadId = typeof (req.body && req.body.thread_id) === 'string' && req.body.thread_id.trim() ? req.body.thread_id.trim().slice(0, 60) : null;
  const sessionId = 'pr' + Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
  let questions = null;
  let source = 'ai';

  try {
    const ai = await openRouterChat({
      messages: [{ role: 'user', content: practicePrompt(topic, grade, count) }],
      maxTokens: 1600,
      responseFormat: { type: 'json_object' }
    });
    if (ai.ok) {
      let parsed = null;
      try { parsed = JSON.parse(ai.content); } catch { const m = (ai.content || '').match(/\{[\s\S]*\}/); if (m) { try { parsed = JSON.parse(m[0]); } catch {} } }
      questions = validatePractice(parsed, count);
    }
  } catch {}

  // لو الحصة خلصت أو التوليد فشل: نرجع لبنك الأسئلة المحفوظ لو فيه موضوع قريب
  if (!questions) {
    source = 'bank';
    try {
      const rows = await db.prepare(`SELECT q.id, q.prompt, q.options_json, q.correct_index, q.explanation
        FROM question_bank q JOIN curriculum_lessons l ON l.id = q.lesson_id
        WHERE l.title LIKE ? OR l.summary LIKE ? OR ? LIKE '%' || l.title || '%'
        ORDER BY RANDOM() LIMIT ?`).all(`%${topic}%`, `%${topic}%`, topic, count);
      if (rows.length) {
        questions = rows.map(r => ({ question: r.prompt, options: JSON.parse(r.options_json || '[]'), correctIndex: r.correct_index, explanation: r.explanation || '' }));
      }
    } catch {}
  }

  if (!questions || !questions.length) {
    return res.status(503).json({ error: 'مش قادر أولّد أسئلة دلوقتي. جرّب موضوع تاني أو استنى الحصة تتجدد.' });
  }

  try {
    await db.prepare('INSERT INTO practice_sessions (id, user_id, topic, payload_json) VALUES (?, ?, ?, ?)')
      .run(sessionId, null, topic, JSON.stringify({ grade, questions }));
  } catch (e) {
    return res.status(500).json({ error: 'تعذّر حفظ التدريب' });
  }

  let turnId = null;
  if (threadId) {
    const userTurn = { turn_id: newId('t'), role: 'user', text: `عايز أتدرب على: ${topic}`, mode: 'practice', lesson: null, image: null, model: null, cached: null, source: null, status: 'ok', error: null, created_at: new Date().toISOString() };
    const asstTurn = { turn_id: newId('t'), role: 'assistant', text: `تدريب على: ${topic} — ${questions.length} أسئلة`, mode: 'practice', lesson: null, image: null, model: null, cached: null, source, status: 'pending', error: null, created_at: new Date().toISOString(), practice_session_id: sessionId };
    const rec = await recordTurns(threadId, userTurn, asstTurn);
    turnId = rec.turn_id;
  }

  res.json({
    session_id: sessionId,
    thread_id: threadId,
    turn_id: turnId,
    topic,
    source,
    count: questions.length,
    questions: questions.map((q, i) => ({ index: i, prompt: q.question, options: q.options }))
  });
});

app.post('/api/practice/check', async (req, res) => {
  const sessionId = String((req.body && req.body.session_id) || '').trim();
  const answers = (req.body && req.body.answers) || {};
  if (!sessionId || typeof answers !== 'object') return res.status(400).json({ error: 'بيانات ناقصة' });
  try {
    const row = await db.prepare('SELECT payload_json, topic FROM practice_sessions WHERE id = ?').get(sessionId);
    if (!row) return res.status(404).json({ error: 'التدريب ده مش موجود، ابدأ واحد جديد' });
    const payload = JSON.parse(row.payload_json);
    let score = 0;
    const results = payload.questions.map((q, i) => {
      const chosen = Number(answers[i]);
      const ok = Number.isInteger(chosen) && chosen === q.correctIndex;
      if (ok) score++;
      return { index: i, chosen: Number.isInteger(chosen) ? chosen : null, correct_index: q.correctIndex, ok, explanation: q.explanation || '' };
    });
    const threadId = typeof (req.body && req.body.thread_id) === 'string' && req.body.thread_id.trim() ? req.body.thread_id.trim().slice(0, 60) : null;
    if (threadId) {
      const t = await loadThread(threadId);
      if (t) {
        const turns = t.turns.map(turn => (turn && turn.practice_session_id === sessionId)
          ? Object.assign({}, turn, { status: 'ok', text: `${turn.text} — النتيجة ${score}/${payload.questions.length}` })
          : turn);
        await saveThread(threadId, turns);
      }
    }
    res.json({ session_id: sessionId, topic: row.topic, score, total: payload.questions.length, results });
  } catch (e) {
    res.status(500).json({ error: 'تعذّر تصحيح التدريب' });
  }
});

// أي مسار /api مش موجود يرجّع JSON 404 — مش صفحة HTML، عشان الفرونت إند ما يقعش في خطأ parse
app.use('/api', async (req, res) => {
  res.status(404).json({ error: 'المسار ده مش موجود' });
});

// أي مسار تاني بيرجّع الصفحة الرئيسية (SPA)
app.get('*', async (req, res) => {
  /* مسار بيشاور على ملف (فيه امتداد) ومش من ملفات المتصفح المسموحة: 404 حقيقي، مش الصفحة الرئيسية */
  if (/\.[A-Za-z0-9]+$/.test(req.path) || /%2e|%5c|\\/i.test(req.path)) return res.status(404).type('text/plain').send('Not found');
  res.sendFile(path.join(__dirname, 'index.html'));
});

// ──────────────────────────────────────────────────────────────
// START SERVER
// ──────────────────────────────────────────────────────────────

// على Vercel التطبيق بيتصدّر كـ function (api/index.js) ومش بيسمع على بورت
if (require.main === module) {
  db.ready()
    .then(() => {
      app.listen(PORT, () => {
        console.log(`Server running on http://localhost:${PORT}`);
      });
    })
    .catch((err) => {
      console.error('DB init failed:', err.message);
      process.exit(1);
    });
}

module.exports = app;