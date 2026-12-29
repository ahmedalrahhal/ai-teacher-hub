/* ═══ وضع العرض: لوحات ببيانات تجريبية، قراءة فقط ═══
   بيتفعّل من زرار "شوفها ببيانات تجريبية" على شاشات تسجيل الدخول.
   في الوضع ده كل نداءات ATH.api بترجع بيانات ثابتة من الملف ده، ومفيش أي طلب
   بيكتب على السيرفر، ومفيش أي حساب حقيقي بيلمس. الخروج بيرجّع وضع الزائر. */
(function () {
  'use strict';
  var ATH = window.ATH;
  var $ = ATH.$, st = ATH.state;
  var realApi = ATH.api;

  var USERS = {
    student: { id: 9001, full_name: 'يوسف محمود', role: 'student', grade: '9', school: 'مدرسة النيل الإعدادية' },
    school_admin: { id: 9002, full_name: 'أ. هالة سمير', role: 'school_admin', school: 'مدرسة النيل الإعدادية' },
    teacher: { id: 9003, full_name: 'أ. كريم فؤاد', role: 'teacher', school: 'مدرسة النيل الإعدادية' },
    parent: { id: 9004, full_name: 'محمود عبد العال', role: 'parent' },
    ministry: { id: 9005, full_name: 'إدارة المنصة', role: 'ministry' }
  };

  var ROLE_TABS = [
    ['student', 'طالب', 'dash'],
    ['school_admin', 'مدرسة', 'school'],
    ['teacher', 'معلم', 'teacher'],
    ['parent', 'ولي أمر', 'parent'],
    ['ministry', 'الوزارة', 'ministry']
  ];

  var demo = ATH.demo = { on: false, role: null };

  /* وقت نسبي بصيغة SQLite اللي ATH.relative بيفهمها */
  function ago(mins) {
    var d = new Date(Date.now() - mins * 60000);
    var p = function (n) { return (n < 10 ? '0' : '') + n; };
    return d.getUTCFullYear() + '-' + p(d.getUTCMonth() + 1) + '-' + p(d.getUTCDate()) + ' ' +
      p(d.getUTCHours()) + ':' + p(d.getUTCMinutes()) + ':' + p(d.getUTCSeconds());
  }

  var ACTIVITY = [
    { mode: 'homework', snippet: 'حل مسألة عن قانون نيوتن التاني', created_at: ago(12) },
    { mode: 'quiz', snippet: 'اختبار في الفيزياء — 4 من 5', created_at: ago(48) },
    { mode: 'explain', snippet: 'شرح: الفرق بين السرعة والتسارع', created_at: ago(95) },
    { mode: 'practice', snippet: 'تدريب على المعادلات التربيعية', created_at: ago(180) },
    { mode: 'explain', snippet: 'تلخيص: تركيب الذرة', created_at: ago(1500) },
    { mode: 'homework', snippet: 'حل واجب الكيمياء من صورة', created_at: ago(2900) }
  ];

  var BADGES = [
    { title: 'أول سؤال', desc: 'اسأل أول سؤال', earned: true },
    { title: 'أسبوع كامل', desc: '7 أيام متتالية', earned: true },
    { title: 'مثابر', desc: '14 يوم متتالي', earned: true },
    { title: 'عشرة واجبات', desc: 'حل 10 واجبات', earned: true },
    { title: 'ملك الاختبارات', desc: '20 اختبار', earned: false },
    { title: 'خطة وماشي عليها', desc: 'أسبوع مذاكرة كامل', earned: false },
    { title: 'صاحب المية', desc: '100 نقطة', earned: true },
    { title: 'ألف نقطة', desc: '1000 نقطة', earned: false }
  ];

  var PLAN = {
    summary: 'خطة 4 أيام في الأسبوع، ساعتين في اليوم، بتركيز على الرياضيات والفيزياء.',
    days: [
      { day: 'السبت', blocks: [{ subject: 'رياضيات' }, { subject: 'فيزياء' }] },
      { day: 'الأحد', blocks: [] },
      { day: 'الاثنين', blocks: [{ subject: 'كيمياء' }] },
      { day: 'الثلاثاء', blocks: [] },
      { day: 'الأربعاء', blocks: [{ subject: 'رياضيات' }, { subject: 'أحياء' }] },
      { day: 'الخميس', blocks: [] },
      { day: 'الجمعة', blocks: [] }
    ]
  };

  var LB = [
    { id: 9011, full_name: 'مريم شعبان', grade: '9', points: 640 },
    { id: 9012, full_name: 'عمر الشريف', grade: '9', points: 585 },
    { id: 9013, full_name: 'حبيبة مصطفى', grade: '8', points: 520 },
    { id: 9014, full_name: 'زياد فتحي', grade: '9', points: 470 },
    { id: 9015, full_name: 'نور الدين سامي', grade: '10', points: 415 },
    { id: 9016, full_name: 'سلمى عادل', grade: '8', points: 360 },
    { id: 9001, full_name: 'يوسف محمود', grade: '9', points: 245 },
    { id: 9017, full_name: 'أحمد جمال', grade: '7', points: 210 }
  ];

  var TEACHERS = [
    { full_name: 'أ. كريم فؤاد', email: 'k.fouad@nile-prep.edu.eg' },
    { full_name: 'أ. منى إبراهيم', email: 'm.ibrahim@nile-prep.edu.eg' },
    { full_name: 'أ. طارق حسن', email: 't.hassan@nile-prep.edu.eg' },
    { full_name: 'أ. سارة لطفي', email: 's.lotfy@nile-prep.edu.eg' }
  ];

  var STUDENTS = [
    { full_name: 'يوسف محمود', grade: '9', current_streak: 6, points: 245, total_activity: 34, homework_count: 11, quiz_count: 9, needsAttention: false, last_activity_at: ago(12) },
    { full_name: 'مريم شعبان', grade: '9', current_streak: 21, points: 640, total_activity: 78, homework_count: 26, quiz_count: 19, needsAttention: false, last_activity_at: ago(30) },
    { full_name: 'عمر الشريف', grade: '9', current_streak: 14, points: 585, total_activity: 66, homework_count: 21, quiz_count: 15, needsAttention: false, last_activity_at: ago(120) },
    { full_name: 'حبيبة مصطفى', grade: '8', current_streak: 9, points: 520, total_activity: 61, homework_count: 18, quiz_count: 14, needsAttention: false, last_activity_at: ago(240) },
    { full_name: 'زياد فتحي', grade: '9', current_streak: 4, points: 470, total_activity: 52, homework_count: 16, quiz_count: 11, needsAttention: false, last_activity_at: ago(600) },
    { full_name: 'سلمى عادل', grade: '8', current_streak: 3, points: 360, total_activity: 41, homework_count: 12, quiz_count: 8, needsAttention: false, last_activity_at: ago(900) },
    { full_name: 'أحمد جمال', grade: '7', current_streak: 0, points: 210, total_activity: 24, homework_count: 7, quiz_count: 5, needsAttention: true, last_activity_at: ago(5200) },
    { full_name: 'ملك إيهاب', grade: '7', current_streak: 0, points: 180, total_activity: 19, homework_count: 5, quiz_count: 4, needsAttention: true, last_activity_at: ago(7300) }
  ];

  var FIX = {
    '/api/streak': { currentStreak: 6, longestStreak: 14, points: 245, didToday: true },
    '/api/badges': { earnedCount: 5, totalCount: 8, badges: BADGES },
    '/api/activity': { activity: ACTIVITY },
    '/api/study-plan': { plan: PLAN },
    '/api/student/pending-requests': { requests: [] },
    '/api/threads': { threads: [] },
    '/api/school/dashboard': {
      school: { name: 'مدرسة النيل الإعدادية' },
      stats: { totalTeachers: 12, totalStudents: 340, activeToday: 126, avgStreak: 5 },
      teachers: TEACHERS,
      students: STUDENTS
    },
    '/api/teacher/dashboard': {
      school: { name: 'مدرسة النيل الإعدادية' },
      stats: { totalStudents: 96, activeThisWeek: 71, avgPoints: 214, totalHomeworkSolved: 412 },
      students: STUDENTS
    },
    '/api/parent/dashboard': {
      children: [{
        id: 1, full_name: 'يوسف محمود', grade: '9', currentStreak: 6, longestStreak: 14, points: 245,
        planSummary: '4 أيام في الأسبوع، ساعتين في اليوم — رياضيات وفيزياء',
        recentActivity: ACTIVITY.slice(0, 4)
      }]
    },
    '/api/parent/links': { links: [] },
    '/api/ministry/dashboard': {
      stats: { totalSchools: 27, totalStudents: 8420, totalTeachers: 610, activeToday: 2310 },
      gradeDistribution: [
        { grade: '7', count: 1180 }, { grade: '8', count: 1320 }, { grade: '9', count: 1490 },
        { grade: '10', count: 1210 }, { grade: '11', count: 980 }, { grade: '12', count: 840 }
      ],
      schools: [
        { name: 'مدرسة النيل الإعدادية', student_count: 340, teacher_count: 12, active_today: 126, avg_streak: 5 },
        { name: 'مدرسة المعادي الثانوية', student_count: 415, teacher_count: 15, active_today: 168, avg_streak: 6 },
        { name: 'مدرسة الجيزة الإعدادية بنات', student_count: 298, teacher_count: 11, active_today: 94, avg_streak: 4 },
        { name: 'مدرسة الأورمان الثانوية', student_count: 386, teacher_count: 14, active_today: 141, avg_streak: 5 },
        { name: 'مدرسة مصر الجديدة الإعدادية', student_count: 271, teacher_count: 10, active_today: 88, avg_streak: 3 }
      ]
    }
  };

  ATH.api = function (path, opts) {
    if (!demo.on) return realApi(path, opts);
    var p = String(path).split('?')[0];
    var method = ((opts || {}).method || 'GET').toUpperCase();
    if (method !== 'GET') {
      return Promise.reject(new Error('وضع العرض للقراءة بس — اقفل العرض الأول لو عايز تعدّل حاجة.'));
    }
    if (p === '/api/leaderboard') {
      var scope = String(path).indexOf('school') > -1 ? 'school' : 'global';
      return Promise.resolve({
        top: LB, myRank: scope === 'school' ? 4 : 7, myPoints: 245,
        noSchool: false
      });
    }
    var data = FIX[p];
    return Promise.resolve(data === undefined ? {} : JSON.parse(JSON.stringify(data)));
  };

  /* الشريط ثابت فوق، فلازم التطبيق يوسّع لنفسه مكانه بدل ما يغطّي الشريط العلوي */
  function injectCSS() {
    if (document.getElementById('demoCSS')) return;
    var sty = document.createElement('style');
    sty.id = 'demoCSS';
    sty.textContent =
      'html.is-demo .app.is-on{padding-block-start:var(--demo-h,0px)}' +
      'html.is-demo .sidebar{top:var(--demo-h,0px);height:calc(100dvh - var(--demo-h,0px))}' +
      'html.is-demo .appbar{top:var(--demo-h,0px)}' +
      'html.is-demo .demo-role:focus-visible{outline:2px solid #F4B23E;outline-offset:2px}' +
      '@media (max-width:520px){#demoBar{font-size:.72rem;gap:6px;padding:6px 8px}#demoBar .demo-long{display:none}}';
    document.head.appendChild(sty);
  }

  function bar() {
    var el = document.getElementById('demoBar');
    if (el) return el;
    el = ATH.el('div', { id: 'demoBar', role: 'status' });
    el.style.cssText = 'position:fixed;inset-block-start:0;inset-inline:0;z-index:60;display:flex;flex-wrap:wrap;' +
      'align-items:center;gap:8px;padding:8px 12px;background:#0B2B26;color:#fff;font-size:.78rem;' +
      'box-shadow:0 6px 20px rgba(0,0,0,.25)';
    el.innerHTML = '<b style="font-weight:800">وضع العرض</b>' +
      '<span class="demo-long" style="opacity:.78">بيانات تجريبية — مفيش حساب حقيقي ومفيش حاجة بتتحفظ</span>' +
      '<span style="flex:1"></span>';
    ROLE_TABS.forEach(function (r) {
      var b = ATH.el('button', { type: 'button', class: 'demo-role' });
      b.dataset.role = r[0];
      b.textContent = r[1];
      b.style.cssText = 'font:inherit;font-weight:700;cursor:pointer;border-radius:999px;padding:5px 12px;' +
        'border:1px solid rgba(255,255,255,.35);background:transparent;color:#fff';
      b.addEventListener('click', function () { ATH.startDemo(r[0], r[2] === 'dash' ? 'dash' : 'org', r[2]); });
      el.appendChild(b);
    });
    var out = ATH.el('button', { type: 'button' });
    out.textContent = 'اقفل العرض';
    out.style.cssText = 'font:inherit;font-weight:800;cursor:pointer;border-radius:999px;padding:5px 12px;' +
      'border:0;background:#F4B23E;color:#3A2400';
    out.addEventListener('click', function () { ATH.exitDemo(); });
    el.appendChild(out);
    document.body.appendChild(el);
    document.documentElement.style.setProperty('--demo-h', el.offsetHeight + 'px');
    return el;
  }

  function paint() {
    var el = document.getElementById('demoBar');
    if (!el) return;
    ATH.$$('.demo-role', el).forEach(function (b) {
      var on = b.dataset.role === demo.role;
      b.style.background = on ? '#fff' : 'transparent';
      b.style.color = on ? '#0B2B26' : '#fff';
    });
  }

  ATH.startDemo = function (role, view, tab) {
    role = role || 'student';
    demo.on = true;
    demo.role = role;
    st.user = USERS[role] || USERS.student;
    if (tab) st.orgTab = tab;
    if (ATH.renderUser) ATH.renderUser();
    injectCSS();
    document.documentElement.classList.add('is-demo');
    bar();
    paint();
    ATH.go(view || (role === 'student' ? 'dash' : 'org'));
    document.documentElement.style.setProperty('--demo-h', (document.getElementById('demoBar') || {offsetHeight:0}).offsetHeight + 'px');
  };

  ATH.exitDemo = function () {
    demo.on = false;
    demo.role = null;
    st.user = null;
    if (ATH.renderUser) ATH.renderUser();
    document.documentElement.classList.remove('is-demo');
    var el = document.getElementById('demoBar');
    if (el) el.remove();
    ATH.go('chat');
  };

  /* لو المستخدم ساب لوحات العرض وراح المحادثة أو الدروس، العرض بيتقفل لوحده
     عشان كل حاجة تانية تشتغل عادي بوضع الزائر */
  var DEMO_VIEWS = { dash: 1, org: 1, leaderboard: 1 };
  var realGo = ATH.go;
  ATH.go = function (view, opts) {
    if (demo.on && !DEMO_VIEWS[view]) {
      demo.on = false;
      demo.role = null;
      st.user = null;
      document.documentElement.classList.remove('is-demo');
      var el = document.getElementById('demoBar');
      if (el) el.remove();
    }
    return realGo(view, opts);
  };
})();
