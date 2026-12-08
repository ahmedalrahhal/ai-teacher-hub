// بيدخل هيكل المنهج (12 صف) في Turso. آمن للتشغيل المتكرر:
// بيضيف المواد والدروس الناقصة بس، ومبيمسحش أي درس أو سؤال موجود.
require('dotenv').config();
const { createClient } = require('@libsql/client');
const structure = require('./curriculum-structure');

const client = createClient({
  url: process.env.TURSO_DATABASE_URL || 'file:local.db',
  authToken: process.env.TURSO_AUTH_TOKEN
});

(async () => {
  await client.executeMultiple(`
    CREATE TABLE IF NOT EXISTS curriculum_subjects (
      id INTEGER PRIMARY KEY AUTOINCREMENT, grade_code INTEGER NOT NULL, slug TEXT NOT NULL,
      name_ar TEXT NOT NULL, order_index INTEGER DEFAULT 0, UNIQUE(grade_code, slug));
    CREATE TABLE IF NOT EXISTS curriculum_lessons (
      id INTEGER PRIMARY KEY AUTOINCREMENT, subject_id INTEGER NOT NULL, unit_ar TEXT,
      unit_order INTEGER DEFAULT 0, order_index INTEGER DEFAULT 0, title TEXT NOT NULL,
      summary TEXT, content_md TEXT, minutes INTEGER DEFAULT 20, UNIQUE(subject_id, title));
  `);
  const lcols = (await client.execute("SELECT name FROM pragma_table_info('curriculum_lessons')")).rows.map(r => r.name);
  if (!lcols.includes('unit_ar')) await client.execute('ALTER TABLE curriculum_lessons ADD COLUMN unit_ar TEXT');
  if (!lcols.includes('unit_order')) await client.execute('ALTER TABLE curriculum_lessons ADD COLUMN unit_order INTEGER DEFAULT 0');

  let subj = 0, lessons = 0, skipped = 0;
  for (const g of structure) {
    for (let si = 0; si < g.subjects.length; si++) {
      const s = g.subjects[si];
      await client.execute({
        sql: `INSERT INTO curriculum_subjects (grade_code, slug, name_ar, order_index) VALUES (?, ?, ?, ?)
              ON CONFLICT(grade_code, slug) DO UPDATE SET name_ar = excluded.name_ar, order_index = excluded.order_index`,
        args: [g.grade, s.slug, s.name_ar, si]
      });
      const row = await client.execute({ sql: 'SELECT id FROM curriculum_subjects WHERE grade_code = ? AND slug = ?', args: [g.grade, s.slug] });
      const subjectId = Number(row.rows[0].id);
      subj++;
      const existingRows = await client.execute({ sql: 'SELECT title FROM curriculum_lessons WHERE subject_id = ?', args: [subjectId] });
      const have = new Set(existingRows.rows.map(r => r.title));
      const stmts = [];
      let li = 0;
      for (let ui = 0; ui < s.units.length; ui++) {
        const u = s.units[ui];
        for (const title of u.lessons) {
          if (have.has(title)) { skipped++; li++; continue; }
          stmts.push({
            sql: `INSERT INTO curriculum_lessons (subject_id, unit_ar, unit_order, order_index, title, summary, minutes) VALUES (?, ?, ?, ?, ?, ?, ?)`,
            args: [subjectId, u.name, ui, li, title, null, 20]
          });
          lessons++; li++;
        }
      }
      if (stmts.length) await client.batch(stmts, 'write');
    }
  }
  const c1 = await client.execute('SELECT COUNT(*) AS n FROM curriculum_subjects');
  const c2 = await client.execute('SELECT COUNT(*) AS n FROM curriculum_lessons');
  const c3 = await client.execute('SELECT COUNT(*) AS n FROM question_bank');
  console.log(JSON.stringify({ inserted_subjects: subj, inserted_lessons: lessons, skipped_existing: skipped,
    totals: { subjects: Number(c1.rows[0].n), lessons: Number(c2.rows[0].n), questions: Number(c3.rows[0].n) } }));
})();
