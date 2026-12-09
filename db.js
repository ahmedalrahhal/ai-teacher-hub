// طبقة البيانات: Turso / libSQL (SQLite مستضاف) — نفس SQL ونفس المخطط، بس النداءات بقت async
// عشان تشتغل على Vercel (serverless) من غير ملف SQLite محلي.
const { createClient } = require('@libsql/client');

const DB_URL = process.env.TURSO_DATABASE_URL || process.env.DATABASE_URL || 'file:database.sqlite';
const DB_TOKEN = process.env.TURSO_AUTH_TOKEN || undefined;

const client = createClient({ url: DB_URL, authToken: DB_TOKEN });

// libSQL بيرفض undefined كقيمة — بنحوّلها null زي ما كان better-sqlite3 محتاج
const clean = (args) => args.map((v) => (v === undefined ? null : v));
const toNum = (v) => (typeof v === 'bigint' ? Number(v) : v);

const SCHEMA = `
CREATE TABLE IF NOT EXISTS users (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  full_name TEXT,
  email TEXT,
  password_hash TEXT,
  role TEXT,
  grade TEXT,
  school_id INTEGER,
  last_login_at TEXT,
  created_at TEXT DEFAULT (datetime('now'))
);
CREATE TABLE IF NOT EXISTS schools (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT,
  admin_user_id INTEGER,
  created_at TEXT DEFAULT (datetime('now'))
);
CREATE TABLE IF NOT EXISTS parent_student_links (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  parent_id INTEGER,
  student_id INTEGER,
  status TEXT DEFAULT 'pending',
  created_at TEXT DEFAULT (datetime('now')),
  UNIQUE(parent_id, student_id)
);
CREATE TABLE IF NOT EXISTS streaks (
  user_id INTEGER PRIMARY KEY,
  current_streak INTEGER DEFAULT 0,
  longest_streak INTEGER DEFAULT 0,
  points INTEGER DEFAULT 0,
  last_activity_date TEXT
);
CREATE TABLE IF NOT EXISTS study_plans (
  user_id INTEGER PRIMARY KEY,
  plan_json TEXT,
  updated_at TEXT
);
CREATE TABLE IF NOT EXISTS user_settings (
  user_id INTEGER PRIMARY KEY,
  a11y_json TEXT,
  updated_at TEXT
);
CREATE TABLE IF NOT EXISTS activity_log (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER,
  mode TEXT,
  snippet TEXT,
  created_at TEXT DEFAULT (datetime('now'))
);
CREATE TABLE IF NOT EXISTS provider_quota (
  day TEXT NOT NULL,
  provider TEXT NOT NULL,
  exhausted_at TEXT,
  last_error TEXT,
  PRIMARY KEY (day, provider)
);
CREATE TABLE IF NOT EXISTS answer_cache (
  key TEXT PRIMARY KEY,
  answer TEXT NOT NULL,
  model TEXT,
  created_at TEXT DEFAULT (datetime('now')),
  hits INTEGER DEFAULT 0
);
CREATE TABLE IF NOT EXISTS curriculum_subjects (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  grade_code INTEGER NOT NULL,
  slug TEXT NOT NULL,
  name_ar TEXT NOT NULL,
  order_index INTEGER DEFAULT 0,
  UNIQUE(grade_code, slug)
);
CREATE TABLE IF NOT EXISTS curriculum_lessons (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  subject_id INTEGER NOT NULL,
  unit_ar TEXT,
  unit_order INTEGER DEFAULT 0,
  order_index INTEGER DEFAULT 0,
  title TEXT NOT NULL,
  summary TEXT,
  content_md TEXT,
  minutes INTEGER DEFAULT 20,
  UNIQUE(subject_id, title)
);
CREATE TABLE IF NOT EXISTS question_bank (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  lesson_id INTEGER NOT NULL,
  prompt TEXT NOT NULL,
  options_json TEXT NOT NULL,
  correct_index INTEGER NOT NULL,
  explanation TEXT,
  difficulty TEXT DEFAULT 'medium'
);
CREATE INDEX IF NOT EXISTS idx_lessons_subject ON curriculum_lessons(subject_id);
CREATE INDEX IF NOT EXISTS idx_questions_lesson ON question_bank(lesson_id);
CREATE TABLE IF NOT EXISTS threads (
  id TEXT PRIMARY KEY,
  session_key TEXT,
  turns_json TEXT NOT NULL DEFAULT '[]',
  created_at TEXT DEFAULT (datetime('now')),
  updated_at TEXT DEFAULT (datetime('now'))
);
CREATE TABLE IF NOT EXISTS practice_sessions (
  id TEXT PRIMARY KEY,
  user_id INTEGER,
  topic TEXT,
  payload_json TEXT NOT NULL,
  created_at TEXT DEFAULT (datetime('now'))
);
CREATE TABLE IF NOT EXISTS feature_interest (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER,
  feature TEXT,
  created_at TEXT DEFAULT (datetime('now')),
  UNIQUE(user_id, feature)
);
`;

async function init() {
  await client.executeMultiple(SCHEMA);
  // migrations لأي قاعدة قديمة
  try {
    const info = await client.execute("SELECT name FROM pragma_table_info('users')");
    const cols = info.rows.map((r) => r.name);
    if (!cols.includes('last_login_at')) await client.execute('ALTER TABLE users ADD COLUMN last_login_at TEXT');
    if (!cols.includes('created_at')) await client.execute('ALTER TABLE users ADD COLUMN created_at TEXT');
    const lcols = (await client.execute("SELECT name FROM pragma_table_info('curriculum_lessons')")).rows.map(r => r.name);
    if (!lcols.includes('unit_ar')) await client.execute('ALTER TABLE curriculum_lessons ADD COLUMN unit_ar TEXT');
    if (!lcols.includes('unit_order')) await client.execute('ALTER TABLE curriculum_lessons ADD COLUMN unit_order INTEGER DEFAULT 0');
    await client.execute('CREATE UNIQUE INDEX IF NOT EXISTS idx_users_email ON users(email)');
    /* المحادثات بقت ملك صاحبها: من غير العمود ده القائمة كانت بتعيش على الجهاز بس */
    const tcols = (await client.execute("SELECT name FROM pragma_table_info('threads')")).rows.map(r => r.name);
    if (!tcols.includes('user_id')) await client.execute('ALTER TABLE threads ADD COLUMN user_id INTEGER');
    await client.execute('CREATE INDEX IF NOT EXISTS idx_threads_user ON threads(user_id, updated_at)');
  } catch (e) {
    console.warn('DB migration note:', e.message);
  }
}

let readyPromise = null;
// لازم تتنادى مرة واحدة قبل أول استخدام (server.js و api/index.js بينادوها)
const ready = () => (readyPromise = readyPromise || init());

const prepare = (sql) => ({
  async run(...args) {
    const r = await client.execute({ sql, args: clean(args) });
    return { lastID: toNum(r.lastInsertRowid), changes: toNum(r.rowsAffected) };
  },
  async get(...args) {
    const r = await client.execute({ sql, args: clean(args) });
    return r.rows[0] || null;
  },
  async all(...args) {
    const r = await client.execute({ sql, args: clean(args) });
    return r.rows;
  }
});

module.exports = { prepare, ready, client };
