/* ============================================================
   AI TEACHER HUB — auth.js
   دوال مساعدة للتسجيل والدخول: تشفير الباسورد، JWT، middleware
   ============================================================ */

const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');

const JWT_SECRET = process.env.JWT_SECRET;
const JWT_EXPIRES_IN = '7d';
const COOKIE_NAME = 'ai_teacher_token';

if (!JWT_SECRET || JWT_SECRET === 'PUT_A_LONG_RANDOM_SECRET_HERE') {
  // في الإنتاج مينفعش نشتغل بالـ fallback الضعيف ده — أي حد يقدر يزوّر توكن دخول بيه
  if (process.env.NODE_ENV === 'production') {
    console.error('❌ JWT_SECRET مش مضبوط في الإنتاج — السيرفر مش هيشتغل. ضيف JWT_SECRET في متغيرات البيئة.');
    process.exit(1);
  }
  console.warn('⚠️  JWT_SECRET غير مضبوط في .env — حط قيمة عشوائية طويلة قبل ما تنشر الموقع فعليًا.');
}

const VALID_ROLES = ['student', 'teacher', 'parent', 'school_admin', 'ministry', 'tutoring_company'];

/* احتواء مؤقت: الأدوار دي مبتتسجّلش من الإنترنت المفتوح. التسجيل كان بياخد الدور من الطلب
   من غير أي تحقق، فأي حد كان يسجّل «وزارة» ويشوف لوحة الدولة كلها، أو «معلم» ويشوف طلاب أي مدرسة.
   للتراجع: امسح السطر ده والشرط اللي بيستخدمه في /api/auth/register ورجّع الخيارات في index.html. */
const CLOSED_SELF_REGISTER_ROLES = ['teacher', 'ministry', 'tutoring_company'];

async function hashPassword(plain) {
  return bcrypt.hash(plain, 10);
}

async function verifyPassword(plain, hash) {
  return bcrypt.compare(plain, hash);
}

function signToken(user) {
  return jwt.sign(
    { id: user.id, email: user.email, role: user.role, full_name: user.full_name },
    JWT_SECRET || 'insecure-dev-secret-change-me',
    { expiresIn: JWT_EXPIRES_IN }
  );
}

function setAuthCookie(res, token) {
  res.cookie(COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    maxAge: 7 * 24 * 60 * 60 * 1000 // 7 أيام
  });
}

function clearAuthCookie(res) {
  res.clearCookie(COOKIE_NAME);
}

/* التوكن لوحده مش مصدر الصلاحيات: الدور جواه نسخة من وقت الدخول وبتعيش 7 أيام.
   فكل طلب معاه توكن بيقرا صف المستخدم (بكاش 15 ثانية)، ولو الصف اتمسح أو دوره
   اختلف عن اللي في التوكن، الجلسة بتتقفل ويدخل من جديد. لو القراءة نفسها فشلت
   (مشكلة اتصال بقاعدة البيانات) الطلب مش بيتعامل كإنه مسجّل خروج، بيرجع 503. */
const ROLE_CACHE_MS = process.env.AUTH_ROLE_CACHE_MS !== undefined ? Number(process.env.AUTH_ROLE_CACHE_MS) : 15000;
const roleCache = new Map(); // id -> { row, exp }

async function loadUserRow(id) {
  const now = Date.now();
  const hit = roleCache.get(id);
  if (hit && hit.exp > now) return hit.row;
  const db = require('./db');
  const row = (await db.prepare('SELECT id, email, full_name, role FROM users WHERE id = ?').get(id)) || null;
  if (ROLE_CACHE_MS > 0) {
    if (roleCache.size > 5000) roleCache.clear();
    roleCache.set(id, { row, exp: now + ROLE_CACHE_MS });
  }
  return row;
}

// middleware: لو فيه توكن صحيح، يحط بيانات المستخدم في req.user. مبيرفضش الطلب لو مفيش توكن.
async function attachUser(req, res, next) {
  const token = req.cookies?.[COOKIE_NAME];
  if (!token) return next();
  let claims;
  try {
    claims = jwt.verify(token, JWT_SECRET || 'insecure-dev-secret-change-me');
  } catch {
    req.user = null;
    return next();
  }
  try {
    const row = await loadUserRow(claims.id);
    if (!row || row.role !== claims.role) {
      req.user = null;
      clearAuthCookie(res);
      return next();
    }
    req.user = { ...claims, email: row.email, full_name: row.full_name, role: row.role };
  } catch (err) {
    console.error('attachUser lookup failed:', err && err.message);
    req.user = null;
    req.authUnavailable = true;
  }
  next();
}

// للراوتات اللي بتقبل الضيف: لو القراءة فشلت ما نعاملوش كضيف (كان هيبان تاريخ فاضي أو شات من غير صاحب)، نرجّع 503
function failIfUnavailable(req, res, next) {
  if (req.authUnavailable) return res.status(503).json({ error: 'الخدمة مشغولة لحظة، حاول تاني' });
  next();
}

// middleware: يرفض الطلب لو مفيش مستخدم مسجّل دخول
function requireAuth(req, res, next) {
  if (req.authUnavailable) return res.status(503).json({ error: 'الخدمة مشغولة لحظة، حاول تاني' });
  if (!req.user) return res.status(401).json({ error: 'لازم تسجّل دخول الأول' });
  next();
}

// middleware factory: يرفض الطلب لو دور المستخدم مش من ضمن الأدوار المسموح بيها
function requireRole(...roles) {
  return (req, res, next) => {
    if (req.authUnavailable) return res.status(503).json({ error: 'الخدمة مشغولة لحظة، حاول تاني' });
    if (!req.user) return res.status(401).json({ error: 'لازم تسجّل دخول الأول' });
    if (!roles.includes(req.user.role)) return res.status(403).json({ error: 'مفيش صلاحية للوصول لده' });
    next();
  };
}

module.exports = {
  VALID_ROLES, CLOSED_SELF_REGISTER_ROLES, COOKIE_NAME,
  hashPassword, verifyPassword,
  signToken, setAuthCookie, clearAuthCookie,
  attachUser, requireAuth, requireRole, failIfUnavailable
};
