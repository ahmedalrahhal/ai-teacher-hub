#!/usr/bin/env node
/**
 * بيانات تجريبية للعرض — 8 مدارس مصرية حقيقية و126 طالب موزعين على 8 مدارس و12 صف.
 *
 * التشغيل:
 *   TURSO_DATABASE_URL=libsql://... TURSO_AUTH_TOKEN=... node scripts/seed-demo.js
 *
 * الحسابات المولّدة مش قابلة للدخول: كلمة السر مخزّنة كـ 'demo-no-login' (مش hash صالح)،
 * والإيميلات كلها على دومين demo.local.
 *
 * ⚠️ مسح البيانات التجريبية (البيان الرسمي للحذف):
 *   DELETE FROM streaks WHERE user_id IN (SELECT id FROM users WHERE is_demo = 1);
 *   DELETE FROM activity_log WHERE user_id IN (SELECT id FROM users WHERE is_demo = 1);
 *   DELETE FROM study_plans WHERE user_id IN (SELECT id FROM users WHERE is_demo = 1);
 *   DELETE FROM users WHERE is_demo = 1;
 *   DELETE FROM schools WHERE id IN (1,2,3,4,5,6,7,8) AND name LIKE '%' ;  -- راجع الأسماء قبل الحذف
 */
const { createClient } = require('@libsql/client');

const url = process.env.TURSO_DATABASE_URL || 'file:local.db';
const authToken = process.env.TURSO_AUTH_TOKEN;
const client = createClient(authToken ? { url, authToken } : { url });

const SCHOOLS = [
  { name: 'مدرسة الخديوية الثانوية بنين', gov: 'القاهرة' },
  { name: 'مدرسة السنية الثانوية بنات', gov: 'القاهرة' },
  { name: 'مدارس المستقبل للغات', gov: 'القاهرة' },
  { name: 'مدرسة العباسية الثانوية بنين', gov: 'القاهرة' },
  { name: 'مدرسة النيل المصرية الدولية', gov: 'القاهرة' },
  { name: 'مدرسة الجيزة الثانوية بنين', gov: 'الجيزة' },
  { name: 'مدرسة المنصورة الثانوية بنات', gov: 'الدقهلية' },
  { name: 'مدرسة طنطا الثانوية بنين', gov: 'الغربية' }
];

const GRADES = ['الصف الأول الابتدائي','الصف الثاني الابتدائي','الصف الثالث الابتدائي','الصف الرابع الابتدائي','الصف الخامس الابتدائي','الصف السادس الابتدائي','الصف الأول الإعدادي','الصف الثاني الإعدادي','الصف الثالث الإعدادي','الصف الأول الثانوي','الصف الثاني الثانوي','الصف الثالث الثانوي'];

const FIRST_M = ['أحمد','محمد','مصطفى','كريم','يوسف','عمر','زياد','مروان','حسن','علي','إبراهيم','خالد','طارق','سيف','معاذ','أنس','ياسين','بلال','محمود','شريف','هشام','أيمن','رمضان','عبدالرحمن'];
const FIRST_F = ['مريم','سلمى','نور','هبة','دعاء','أمنية','فاطمة','ياسمين','إسراء','رنا','شروق','آية','منة','ملك','جنى','سارة','هاجر','بسنت','روان','نهى','لمياء','أميرة'];
const FAMILY = ['عبدالله','الشريف','الزناتي','حسنين','السيد','عبدالعال','الجندي','شعبان','مرسي','الفولي','بدوي','الشاذلي','قنديل','سليمان','العشري','حجازي','منصور','الطحاوي','الحلواني','بركات','سعفان','الديب','غنيم','قاسم'];

function pick(arr, i) { return arr[i % arr.length]; }

async function main() {
  await client.execute("CREATE TABLE IF NOT EXISTS users (id INTEGER PRIMARY KEY AUTOINCREMENT, full_name TEXT, email TEXT, password_hash TEXT, role TEXT, grade TEXT, school_id INTEGER, last_login_at TEXT, created_at TEXT DEFAULT (datetime('now')))");
  await client.execute("CREATE TABLE IF NOT EXISTS schools (id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT, admin_user_id INTEGER, created_at TEXT DEFAULT (datetime('now')))");
  await client.execute("CREATE TABLE IF NOT EXISTS streaks (user_id INTEGER PRIMARY KEY, current_streak INTEGER DEFAULT 0, longest_streak INTEGER DEFAULT 0, points INTEGER DEFAULT 0, last_activity_date TEXT)");

  // عمود العلم التجريبي
  const info = await client.execute("SELECT name FROM pragma_table_info('users')");
  const cols = info.rows.map(r => r.name);
  if (!cols.includes('is_demo')) await client.execute('ALTER TABLE users ADD COLUMN is_demo INTEGER DEFAULT 0');

  // إعادة التوليد من غير تكرار
  await client.execute("DELETE FROM streaks WHERE user_id IN (SELECT id FROM users WHERE is_demo = 1)");
  await client.execute("DELETE FROM users WHERE is_demo = 1");
  await client.execute("DELETE FROM schools WHERE name IN (" + SCHOOLS.map(() => '?').join(',') + ")", SCHOOLS.map(s => s.name));

  const schoolIds = [];
  for (const s of SCHOOLS) {
    const r = await client.execute({ sql: 'INSERT INTO schools (name, admin_user_id) VALUES (?, NULL)', args: [s.name] });
    schoolIds.push(Number(r.lastInsertRowid));
  }

  const TOTAL = 126;
  const today = new Date();

  // مولد أرقام ثابت: نفس البذرة = نفس البيانات في كل تشغيل، بس من غير أي نمط ظاهر
  function rng(seed) {
    return function () {
      seed = seed + 0x6D2B79F5 | 0;
      let t = Math.imul(seed ^ seed >>> 15, 1 | seed);
      t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
      return ((t ^ t >>> 14) >>> 0) / 4294967296;
    };
  }
  const rand = rng(20260210);
  function shuffle(a) {
    for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
    return a;
  }

  // أسماء فريدة: كل تركيبة (اسم + عيلة) مرة واحدة بس، ومبعترة عشان العيلة
  // مش تبان متكدسة في الترتيب ولا في فصل واحد.
  const maleNames = [];
  FIRST_M.forEach(f => FAMILY.forEach(l => maleNames.push(f + ' ' + l)));
  const femaleNames = [];
  FIRST_F.forEach(f => FAMILY.forEach(l => femaleNames.push(f + ' ' + l)));
  shuffle(maleNames); shuffle(femaleNames);

  let created = 0;
  for (let i = 0; i < TOTAL; i++) {
    const female = i % 2 === 1;
    const pool = female ? femaleNames : maleNames;
    const fullName = pool[Math.floor(i / 2)];            // اسم فريد لكل طالب
    const schoolId = schoolIds[(i * 3 + 1) % schoolIds.length];
    const grade = String((i % GRADES.length) + 1);      // كود الصف زي التسجيل الحقيقي
    const email = `demo-student-${String(i + 1).padStart(3, '0')}@demo.local`;

    const r = await client.execute({
      sql: 'INSERT INTO users (full_name, email, password_hash, role, grade, school_id, is_demo) VALUES (?, ?, ?, ?, ?, ?, 1)',
      args: [fullName, email, 'demo-no-login', 'student', grade, schoolId]
    });
    const userId = Number(r.lastInsertRowid);
    created++;

    const current = Math.floor(rand() * 15);                 // 0..14 يوم
    const longest = Math.max(current, Math.floor(rand() * 21));
    const points = 30 + Math.floor(rand() * 870);            // 30..899 نقطة
    let lastActivity = null;
    if (current > 0) {
      const d = new Date(today.getTime() - (i % 4) * 86400000);
      lastActivity = d.toISOString().slice(0, 10);
    }
    await client.execute({
      sql: 'INSERT INTO streaks (user_id, current_streak, longest_streak, points, last_activity_date) VALUES (?, ?, ?, ?, ?)',
      args: [userId, current, longest, points, lastActivity]
    });
  }

  // ── معلمون تجريبيون: 3 لكل مدرسة، مربوطين بالمدرسة، وواحد منهم بمادة محددة ──
  const TEACHER_FIRST_M = ['محمود','شريف','أيمن','عمرو','حسن','إبراهيم','خالد','مصطفى','طارق'];
  const TEACHER_FIRST_F = ['نادية','هالة','منى','سلمى','رنا','إيمان','مروة','أميرة','شيماء'];
  const TEACHER_FAMILY = ['الشافعي','عبد الرحمن','النجار','حسنين','السيد','فهمي','البدري','الطحاوي','منصور'];
  const TEACHER_SUBJECTS = ['رياضيات','علوم','لغة عربية','لغة إنجليزية','فيزياء','كيمياء','أحياء','تاريخ','جغرافيا'];
  let teachersCreated = 0;
  for (let sIdx = 0; sIdx < schoolIds.length; sIdx++) {
    for (let tIdx = 0; tIdx < 3; tIdx++) {
      const female = (sIdx + tIdx) % 2 === 1;
      const first = (female ? TEACHER_FIRST_F : TEACHER_FIRST_M)[(sIdx * 3 + tIdx) % 9];
      const family = TEACHER_FAMILY[(sIdx * 5 + tIdx * 2) % 9];
      const subject = tIdx === 0 ? TEACHER_SUBJECTS[sIdx % TEACHER_SUBJECTS.length] : null;
      const email = `demo-teacher-${String(sIdx + 1).padStart(2, '0')}-${tIdx + 1}@demo.local`;
      await client.execute({
        sql: 'INSERT INTO users (full_name, email, password_hash, role, grade, school_id, is_demo) VALUES (?, ?, ?, ?, ?, ?, 1)',
        args: [`${first} ${family}`, email, 'demo-no-login', 'teacher', subject, schoolIds[sIdx]]
      });
      teachersCreated++;
    }
  }
  console.log('تم إنشاء', teachersCreated, 'معلم تجريبي موزعين على', schoolIds.length, 'مدارس');

  const perSchool = await client.execute("SELECT s.name, COUNT(u.id) AS c FROM schools s LEFT JOIN users u ON u.school_id = s.id AND u.is_demo = 1 AND u.role = 'student' GROUP BY s.id ORDER BY s.id");
  console.log('تم إنشاء', created, 'طالب تجريبي في', SCHOOLS.length, 'مدارس');
  perSchool.rows.forEach(r => console.log(' -', r.name, '→', r.c, 'طالب'));
  const grades = await client.execute("SELECT COUNT(DISTINCT grade) AS g FROM users WHERE is_demo = 1");
  console.log('عدد الصفوف الدراسية الممثلة:', grades.rows[0].g);
  console.log('\nللحذف لاحقًا: DELETE FROM users WHERE is_demo = 1; ثم DELETE FROM schools WHERE id IN (...);');
}

main().catch(e => { console.error('فشل التوليد:', e.message); process.exit(1); });
