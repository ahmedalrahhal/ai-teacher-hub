const Database = require('better-sqlite3');
const path = require('path');

const dbPath = path.resolve(__dirname, 'database.sqlite');
const raw = new Database(dbPath);
raw.pragma('journal_mode = WAL');

// ── Schema ───────────────────────────────────────────────────
raw.exec(`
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
CREATE TABLE IF NOT EXISTS activity_log (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER,
  mode TEXT,
  snippet TEXT,
  created_at TEXT DEFAULT (datetime('now'))
);
CREATE TABLE IF NOT EXISTS feature_interest (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER,
  feature TEXT,
  created_at TEXT DEFAULT (datetime('now')),
  UNIQUE(user_id, feature)
);
`);

// ── Migrations for older DB files (e.g. a database.sqlite from an earlier version) ──
function ensureColumn(table, column, definition) {
  const cols = raw.prepare(`PRAGMA table_info(${table})`).all().map(c => c.name);
  if (!cols.includes(column)) raw.exec(`ALTER TABLE ${table} ADD COLUMN ${column} ${definition}`);
}
try {
  ensureColumn('users', 'last_login_at', 'TEXT');
  ensureColumn('users', 'created_at', 'TEXT');
  raw.exec('CREATE UNIQUE INDEX IF NOT EXISTS idx_users_email ON users(email)');
} catch (e) {
  console.warn('DB migration note:', e.message);
}

// ── Helpers: bindings must never be undefined (better-sqlite3 rejects it) ──
const clean = (args) => args.map(v => (v === undefined ? null : v));

const wrap = (stmt) => ({
  run: (...args) => {
    const info = stmt.run(...clean(args));
    return { lastID: info.lastInsertRowid, changes: info.changes };
  },
  get: (...args) => stmt.get(...clean(args)),
  all: (...args) => stmt.all(...clean(args))
});

const createQueryBuilder = (tableName) => {
  let selectedFields = '*';
  let whereField = null;
  let whereVal = null;

  const executeQuery = () => {
    let query = `SELECT ${selectedFields} FROM ${tableName}`;
    const params = [];
    if (whereField) { query += ` WHERE ${whereField} = ?`; params.push(whereVal); }
    try { return { data: raw.prepare(query).get(...clean(params)) || null, error: null }; }
    catch (err) { return { data: null, error: err }; }
  };

  return {
    select: (fields = '*') => { selectedFields = fields; return createQueryBuilder(tableName); },
    eq: (field, val) => { whereField = field; whereVal = val; return createQueryBuilder(tableName); },
    insert: (dataArray) => {
      const data = Array.isArray(dataArray) ? dataArray[0] : dataArray;
      const keys = Object.keys(data);
      const query = `INSERT INTO ${tableName} (${keys.join(',')}) VALUES (${keys.map(() => '?').join(',')})`;
      try {
        const info = raw.prepare(query).run(...clean(Object.values(data)));
        return { data: [{ id: info.lastInsertRowid, ...data }], error: null };
      } catch (err) {
        console.error('SQLite Insert Error:', err.message);
        return { data: null, error: err };
      }
    },
    single: async () => executeQuery(),
    maybeSingle: async () => executeQuery()
  };
};

const db = {
  from: (tableName) => createQueryBuilder(tableName),
  prepare: (query) => wrap(raw.prepare(query)),
  exec: (sql) => raw.exec(sql),
  supabase: { from: (tableName) => createQueryBuilder(tableName) }
};

module.exports = db;
