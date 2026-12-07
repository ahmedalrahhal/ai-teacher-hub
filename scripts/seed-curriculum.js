// بيدخل المنهج وبنك الأسئلة في قاعدة Turso. آمن للتشغيل المتكرر:
// بيحذف دروس وأسئلة المواد اللي بيدخلها بس، وبيسيب أي بيانات تانية.
require('dotenv').config();
const { createClient } = require('@libsql/client');
const data = require('./curriculum-data');
const questions = require('./curriculum-questions');

const client = createClient({
  url: process.env.TURSO_DATABASE_URL || 'file:local.db',
  authToken: process.env.TURSO_AUTH_TOKEN
});

const DDL = [
  `CREATE TABLE IF NOT EXISTS curriculum_subjects (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    grade_code INTEGER NOT NULL,
    slug TEXT NOT NULL,
    name_ar TEXT NOT NULL,
    order_index INTEGER DEFAULT 0,
    UNIQUE(grade_code, slug)
  )`,
  `CREATE TABLE IF NOT EXISTS curriculum_lessons (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    subject_id INTEGER NOT NULL,
    order_index INTEGER DEFAULT 0,
    title TEXT NOT NULL,
    summary TEXT,
    content_md TEXT,
    minutes INTEGER DEFAULT 20,
    UNIQUE(subject_id, title)
  )`,
  `CREATE TABLE IF NOT EXISTS question_bank (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    lesson_id INTEGER NOT NULL,
    prompt TEXT NOT NULL,
    options_json TEXT NOT NULL,
    correct_index INTEGER NOT NULL,
    explanation TEXT,
    difficulty TEXT DEFAULT 'medium'
  )`,
  'CREATE INDEX IF NOT EXISTS idx_lessons_subject ON curriculum_lessons(subject_id)',
  'CREATE INDEX IF NOT EXISTS idx_questions_lesson ON question_bank(lesson_id)'
];

async function main() {
  for (const stmt of DDL) await client.execute(stmt);
  let lessonCount = 0, questionCount = 0;
  for (const subject of data) {
    await client.execute({
      sql: 'INSERT OR IGNORE INTO curriculum_subjects (grade_code, slug, name_ar, order_index) VALUES (?, ?, ?, ?)',
      args: [subject.grade, subject.slug, subject.name, data.indexOf(subject)]
    });
    const sub = await client.execute({
      sql: 'SELECT id FROM curriculum_subjects WHERE grade_code = ? AND slug = ?',
      args: [subject.grade, subject.slug]
    });
    const subjectId = Number(sub.rows[0].id);

    // نمسح دروس المادة دي وأسئلتها بس (مش باقي المواد)
    await client.execute({
      sql: 'DELETE FROM question_bank WHERE lesson_id IN (SELECT id FROM curriculum_lessons WHERE subject_id = ?)',
      args: [subjectId]
    });
    await client.execute({ sql: 'DELETE FROM curriculum_lessons WHERE subject_id = ?', args: [subjectId] });

    for (let i = 0; i < subject.lessons.length; i++) {
      const l = subject.lessons[i];
      const r = await client.execute({
        sql: 'INSERT INTO curriculum_lessons (subject_id, order_index, title, summary, content_md, minutes) VALUES (?, ?, ?, ?, ?, ?)',
        args: [subjectId, i, l.title, l.summary, l.content, l.minutes || 20]
      });
      const lessonId = Number(r.lastInsertRowid);
      lessonCount++;
      const qs = questions[l.title] || [];
      for (const q of qs) {
        await client.execute({
          sql: 'INSERT INTO question_bank (lesson_id, prompt, options_json, correct_index, explanation, difficulty) VALUES (?, ?, ?, ?, ?, ?)',
          args: [lessonId, q[0], JSON.stringify(q[1]), q[2], q[3], 'medium']
        });
        questionCount++;
      }
    }
    console.log(`✔ ${subject.name} (صف ${subject.grade}): ${subject.lessons.length} درس`);
  }
  const totals = await client.execute(`
    SELECT (SELECT COUNT(*) FROM curriculum_subjects) AS subjects,
           (SELECT COUNT(*) FROM curriculum_lessons) AS lessons,
           (SELECT COUNT(*) FROM question_bank) AS questions`);
  console.log('المجموع في قاعدة البيانات:', JSON.stringify(totals.rows[0]));
  console.log(`اتضاف الآن: ${lessonCount} درس و${questionCount} سؤال`);
}

main().catch(e => { console.error('فشل:', e.message); process.exit(1); });
