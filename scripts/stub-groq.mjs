// تجارب محلية بس: بيرد على نداء Groq بقائمة أسئلة ثابتة بدل ما يكلّم الشبكة. بيتحمّل بـ node --import.
const real = globalThis.fetch;
const quiz = { topic: 'الضوء', questions: [
  { question: 'سرعة الضوء أكبر في؟', options: ['الماء', 'الهواء', 'الزجاج', 'الفراغ'], correctIndex: 3, explanation: 'في الفراغ أسرع' },
  { question: 'الانعكاس هو؟', options: ['ارتداد', 'انكسار', 'امتصاص', 'تشتت'], correctIndex: 0, explanation: 'الارتداد عن السطح' },
  { question: 'المرآة المستوية تعطي صورة؟', options: ['حقيقية', 'خيالية', 'مكبّرة', 'مقلوبة'], correctIndex: 1, explanation: 'خيالية معتدلة' }
] };
globalThis.fetch = (url, init) => {
  if (String(url).startsWith('https://api.groq.com/')) {
    return Promise.resolve(new Response(JSON.stringify({ choices: [{ message: { content: JSON.stringify(quiz) } }] }), { status: 200, headers: { 'content-type': 'application/json' } }));
  }
  return real(url, init);
};
