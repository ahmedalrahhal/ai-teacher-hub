const { createClient } = require('@libsql/client');
const fs = require('fs');
function cacheKeyFor(mode, question, lesson, lang) {
  const lessonKey = lesson ? `${lesson.grade||''}|${lesson.subject||''}|${lesson.lesson||''}|${String(lesson.content||'').slice(0,120)}` : '';
  const raw = `${mode}|${lang||'ar'}|${question}|${lessonKey}`;
  let h = 5381;
  for (let i=0;i<raw.length;i++) h = ((h*33) ^ raw.charCodeAt(i)) >>> 0;
  return 'a' + h.toString(36) + raw.length.toString(36);
}
(async () => {
  const db = createClient({ url: fs.readFileSync('/tmp/turso_url.txt','utf8').trim(), authToken: fs.readFileSync('/tmp/turso_token.txt','utf8').trim() });
  const q = 'سؤال اختبار الكاش';
  const key = cacheKeyFor('explain', q, null, 'ar');
  await db.execute({ sql: 'INSERT OR REPLACE INTO answer_cache (key, answer, model, hits) VALUES (?, ?, ?, 0)', args: [key, 'إجابة من الكاش: قانون نيوتن التاني: القوة = الكتلة × التسارع.', 'cache-test'] });
  console.log('KEY', key);
})();
