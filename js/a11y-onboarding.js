/* إعداد ولي الأمر: بيحوّل كلامه العادي لمجموعة إعدادات سهولة وصول،
   وبيشغّلها قدامه خطوة خطوة. نفس مفتاح التخزين ونفس مسار الحفظ بتاع الصفحة
   (localStorage + A11ySync.push) عشان إعدادات الحساب ماتلغيش اللي اتعمل هنا. */
(function () {
  'use strict';
  var KEY = 'aiTeacherA11ySettings';

  /* ١٣ احتمال، كل واحد بيترجم لمجموعة مفاتيح الموقع نفسه */
  var PRESETS = {
    dyslexia:     { fontLevel: 1, spacing: 1, dyslexia: 1, boldText: 1, ruler: 1 },
    'low-vision': { fontLevel: 2, contrast: 1, underline: 1 },
    blind:        { fontLevel: 2, autoRead: 1, speakFocus: 1 },
    motor:        { bigTargets: 1, cursor: 1 },
    deaf:         { fontLevel: 1, underline: 1 },
    adhd:         { reduceMotion: 1, spacing: 1 },
    autism:       { reduceMotion: 1, opaque: 1 },
    speech:       { fontLevel: 1, bigTargets: 1 },
    intellectual: { fontLevel: 1, spacing: 1, boldText: 1 },
    deafblind:    { fontLevel: 2, contrast: 1, autoRead: 1 },
    dyscalculia:  { fontLevel: 1, spacing: 1, ruler: 1 },
    fatigue:      { fontLevel: 1, spacing: 1, reduceMotion: 1 },
    standard:     {}
  };
  var NAMES = {
    dyslexia: ['ديسلكسيا', 'خط أكبر وتباعد أوسع ومسطرة قراءة'],
    'low-vision': ['ضعف بصر', 'خط أكبر وتباين عالي'],
    blind: ['كفيف', 'خط أكبر وقراءة بصوت'],
    motor: ['إعاقة حركية', 'زراير أكبر ومؤشر أكبر'],
    deaf: ['أصم وضعيف سمع', 'خط أكبر وإبراز اللينكات'],
    adhd: ['فرط الحركة وتشتت', 'إيقاف الحركة وتباعد أوسع'],
    autism: ['توحد', 'إيقاف الحركة وخلفيات صلبة'],
    speech: ['صعوبة كلام', 'خط أكبر وزراير أكبر'],
    intellectual: ['إعاقة ذهنية', 'خط أكبر وتباعد وخط أتخن'],
    deafblind: ['أصم وكفيف', 'خط أكبر وتباين عالي وقراءة بصوت'],
    dyscalculia: ['ديسكالكوليا', 'خط أكبر وتباعد ومسطرة'],
    fatigue: ['إرهاق وتعب سريع', 'خط أكبر وإيقاف الحركة'],
    standard: ['معياري', 'الشكل الأساسي']
  };
  var ORDER = ['dyslexia', 'low-vision', 'blind', 'motor', 'deaf', 'adhd', 'autism',
    'speech', 'intellectual', 'deafblind', 'dyscalculia', 'fatigue', 'standard'];

  var RULES = [
    [/أصم.*كفيف|كفيف.*أصم/, 'deafblind'],
    [/كفيف|مش بيشوف|مايشوفش|أعمى|عمى/, 'blind'],
    [/ضعف نظر|نظره ضعيف|بيشوف بصعوبة/, 'low-vision'],
    [/مش بيتحرك|مش قادر يمسك|شلل|إعاقة حركية/, 'motor'],
    [/مش بيسمع|أصم|صمم|سمعه ضعيف/, 'deaf'],
    [/توحد|أوتيزم|بيرفض التغيير|روتين/, 'autism'],
    [/حركة كتير|مش بيركز|تشتت|فرط الحركة/, 'adhd'],
    [/مش بيتكلم|كلامه مش مفهوم|تلعثم|لثغة/, 'speech'],
    [/ديسلكسيا|مش بيعرف يقرا|الحروف بتتلخبط|قراءة/, 'dyslexia'],
    [/أرقام|رياضيات|حساب/, 'dyscalculia'],
    [/تعبان|إرهاق|مجهد|بيتعب بسرعة/, 'fatigue'],
    [/إعاقة ذهنية|تعلّم بطيء|بطيء في الفهم/, 'intellectual']
  ];
  var QUESTIONS = [
    { q: 'القراءة شكلها إيه؟', opts: [['بيقرا عادي', ''], ['الحروف بتتلخبط أو بطيء جدًا', 'dyslexia'], ['مش بيشوف الكلام كويس', 'low-vision'], ['لسه بيتعلم يقرا', 'intellectual']] },
    { q: 'الشاشة والحركة؟', opts: [['عادي', ''], ['بيمسك ويضغط بصعوبة', 'motor'], ['حركة كتير ومش بيركز', 'adhd'], ['بيتعب بسرعة', 'fatigue']] },
    { q: 'السمع والكلام؟', opts: [['عادي', ''], ['سمعه ضعيف', 'deaf'], ['مش بيتكلم أو كلامه مش مفهوم', 'speech'], ['بيحب الروتين وبيزعل من التغيير', 'autism']] }
  ];

  var st = { step: 1, text: '', answers: ['', '', ''], preset: null };
  var sheet = null, live = null;

  function say(msg) {
    if (!live) return;
    live.textContent = '';
    setTimeout(function () { live.textContent = msg; }, 40);
  }

  function pick() {
    var score = {}, t = (st.text || '').replace(/[\u064B-\u065F]/g, '');
    ORDER.forEach(function (p) { score[p] = 0; });
    RULES.forEach(function (r) { if (r[0].test(t)) score[r[1]] += 3; });
    st.answers.forEach(function (a) { if (a && score[a] != null) score[a] += 2; });
    var best = 'standard';
    ORDER.forEach(function (p) { if (score[p] > score[best]) best = p; });
    return best;
  }

  /* نفس اللي accessibility.js بيعمله، بس من غير ما نستنى reload */
  var CLS = { dyslexia: 'a11y-dyslexia', grayscale: 'a11y-grayscale', cursor: 'a11y-big-cursor',
    opaque: 'a11y-opaque', underline: 'a11y-underline', contrast: 'a11y-contrast',
    spacing: 'a11y-spacing', reduceMotion: 'a11y-reduce-motion', boldText: 'a11y-bold',
    colorBlind: 'a11y-cb', hideImages: 'a11y-hide-images', bigTargets: 'a11y-tap',
    speakFocus: 'a11y-speak-focus', ruler: 'a11y-ruler-on' };
  var FONT = ['', 'a11y-font-lg', 'a11y-font-xl'];

  function applyKey(k, v) {
    var h = document.documentElement;
    if (k === 'fontLevel') {
      FONT.forEach(function (c) { if (c) h.classList.remove(c); });
      if (FONT[v]) h.classList.add(FONT[v]);
      return;
    }
    if (CLS[k]) h.classList.toggle(CLS[k], !!v);
  }

  function commit() {
    var next = {};
    try { next = JSON.parse(localStorage.getItem(KEY) || '{}') || {}; } catch (e) { next = {}; }
    var p = PRESETS[st.preset] || {};
    Object.keys(p).forEach(function (k) { next[k] = p[k]; });
    try { localStorage.setItem(KEY, JSON.stringify(next)); } catch (e) {}
    if (window.A11ySync && window.A11ySync.push) { try { window.A11ySync.push(); } catch (e) {} }
  }

  var STEPS = [
    ['الخط', 'fontLevel'], ['الحجم', 'fontLevel'], ['التباين', 'contrast'],
    ['طريقة التنقل', 'bigTargets'], ['الصوت', 'autoRead'], ['شكل الدرس', 'spacing']
  ];

  function build() {
    sheet = document.createElement('div');
    sheet.className = 'onb-sheet';
    sheet.hidden = true;
    sheet.setAttribute('role', 'dialog');
    sheet.setAttribute('aria-modal', 'true');
    sheet.setAttribute('aria-label', 'إعداد الموقع لابنك');
    sheet.innerHTML = '<div class="onb-box"><div class="onb-head"><h2>إعداد الموقع لابنك</h2>' +
      '<button type="button" class="onb-x" aria-label="إغلاق">\u00D7</button></div>' +
      '<div class="onb-body"></div><p class="onb-live" aria-live="polite"></p></div>';
    document.body.appendChild(sheet);
    live = sheet.querySelector('.onb-live');
    sheet.querySelector('.onb-x').addEventListener('click', close);
    sheet.addEventListener('click', function (e) { if (e.target === sheet) close(); });
  }

  function open() {
    if (!sheet) build();
    st = { step: 1, text: '', answers: ['', '', ''], preset: null };
    sheet.hidden = false;
    document.documentElement.style.overflow = 'hidden';
    render();
  }
  function close() {
    if (sheet) sheet.hidden = true;
    document.documentElement.style.overflow = '';
  }

  function render() {
    var body = sheet.querySelector('.onb-body');
    if (st.step === 1) {
      body.innerHTML = '<label class="onb-lbl" for="onbText">احكيلنا بالكلام العادي، إيه اللي بيحصل مع ابنك؟</label>' +
        '<textarea id="onbText" class="onb-text" placeholder="مثال: ابني في ثانية إعدادي، بيقرا ببطء شديد والحروف بتتلخبط معاه."></textarea>' +
        '<div class="onb-chips">' + ['مش بيعرف يقرا كويس', 'بيشوف بصعوبة', 'بيمسك الحاجات بصعوبة', 'مش بيسمع كويس', 'حركة كتير ومش بيركز']
          .map(function (t) { return '<button type="button" class="onb-chip" data-fill="' + t + '">' + t + '</button>'; }).join('') + '</div>' +
        '<div class="onb-foot"><button type="button" class="onb-btn onb-primary" id="onbNext">التالي</button></div>';
      var ta = body.querySelector('#onbText');
      ta.value = st.text;
      ta.addEventListener('input', function () { st.text = ta.value; });
      body.querySelectorAll('[data-fill]').forEach(function (b) {
        b.addEventListener('click', function () { ta.value = (ta.value ? ta.value + ' ' : '') + b.dataset.fill; st.text = ta.value; ta.focus(); });
      });
      body.querySelector('#onbNext').addEventListener('click', function () { st.text = ta.value.trim(); st.step = 2; render(); });
      setTimeout(function () { ta.focus(); }, 60);
      say('الخطوة الأولى. احكيلنا بالكلام العادي إيه اللي بيحصل مع ابنك.');
      return;
    }
    if (st.step === 2) {
      body.innerHTML = QUESTIONS.map(function (q, i) {
        return '<div class="onb-q"><p>' + q.q + '</p><div class="onb-opts">' + q.opts.map(function (o) {
          return '<button type="button" class="onb-opt" data-q="' + i + '" data-v="' + (o[1] || '') + '" aria-pressed="' + (st.answers[i] === o[1] ? 'true' : 'false') + '">' + o[0] + '</button>';
        }).join('') + '</div></div>';
      }).join('') + '<div class="onb-foot"><button type="button" class="onb-btn" id="onbBack">رجوع</button>' +
        '<button type="button" class="onb-btn onb-primary" id="onbNext">كمّل</button></div>';
      body.querySelectorAll('[data-q]').forEach(function (b) {
        b.addEventListener('click', function () { st.answers[+b.dataset.q] = b.dataset.v || ''; render(); });
      });
      body.querySelector('#onbBack').addEventListener('click', function () { st.step = 1; render(); });
      body.querySelector('#onbNext').addEventListener('click', function () { st.step = 3; render(); });
      say('الخطوة التانية. تلات أسئلة قصيرة: القراءة، والشاشة والحركة، والسمع والكلام.');
      return;
    }
    if (st.step === 3) {
      st.preset = pick();
      var nm = NAMES[st.preset];
      body.innerHTML = '<div class="onb-read">فهمت إن اللي بيأثر في تعلّم ابنك هو <b>' + nm[0] + '</b>، ' +
        'وده قريب من إعداد <b>' + nm[0] + '</b> في الموقع: ' + nm[1] + '.<br>هنشغّل الإعدادات دي قدامك، وتقدر تغيّرها بنفسك في أي وقت من الصفحة دي. صح كده؟</div>' +
        '<div class="onb-q"><p>لو مش مضبوط، اختار بنفسك:</p><div class="onb-opts">' +
        ORDER.map(function (p) {
          return '<button type="button" class="onb-opt" data-p="' + p + '" aria-pressed="' + (p === st.preset ? 'true' : 'false') + '">' + NAMES[p][0] + ' — ' + NAMES[p][1] + '</button>';
        }).join('') + '</div></div>' +
        '<div class="onb-foot"><button type="button" class="onb-btn" id="onbBack">رجوع</button>' +
        '<button type="button" class="onb-btn onb-primary" id="onbNext">صح، شغّل الإعدادات</button></div>';
      body.querySelectorAll('[data-p]').forEach(function (b) {
        b.addEventListener('click', function () { st.preset = b.dataset.p; render(); });
      });
      body.querySelector('#onbBack').addEventListener('click', function () { st.step = 2; render(); });
      body.querySelector('#onbNext').addEventListener('click', function () { st.step = 4; render(); run(); });
      say('فهمت إن الإعداد المناسب هو ' + nm[0] + '. لو مش مضبوط اختار من القائمة.');
      return;
    }
    if (st.step === 4) {
      body.innerHTML = '<p class="onb-read">بنجهّز الموقع على مقاس <b>' + NAMES[st.preset][0] + '</b>…</p>' +
        '<ul class="onb-setup">' + STEPS.map(function (s, i) {
          return '<li data-i="' + i + '"><span class="onb-tick" aria-hidden="true">✓</span><span>' + s[0] + '</span></li>';
        }).join('') + '</ul><div class="onb-foot"><button type="button" class="onb-btn onb-primary" id="onbDone" disabled>استنى ثانية…</button></div>';
      say('بنجهّز الموقع: الخط، والحجم، والتباين، وطريقة التنقل، والصوت، وشكل الدرس.');
      return;
    }
    body.innerHTML = '<div class="onb-read">الإعدادات اتشغّلت، ومحفوظة على الجهاز وعلى حسابك لو مسجّل دخول. ' +
      'تقدر تغيّر أي إعداد بنفسك من الصفحة دي في أي وقت.</div>' +
      '<div class="onb-foot"><button type="button" class="onb-btn onb-primary" id="onbFinish">تمام</button></div>';
    body.querySelector('#onbFinish').addEventListener('click', function () {
      close();
      /* reload واحد عشان الصفحة تقرا الحالة الجديدة وتظبط مفاتيحها */
      location.reload();
    });
    say('الإعدادات جاهزة. تقدر تغيّر أي حاجة بنفسك من الصفحة.');
  }

  function run() {
    var list = sheet.querySelectorAll('.onb-setup li');
    var preset = PRESETS[st.preset] || {};
    var i = 0;
    (function tick() {
      if (i >= STEPS.length) {
        /* كل مفاتيح الإعداد، مش الستة المعروضة بس */
        var all = PRESETS[st.preset] || {};
        Object.keys(all).forEach(function (k) { applyKey(k, all[k]); });
        var b = sheet.querySelector('#onbDone');
        if (b) {
          b.disabled = false;
          b.textContent = 'كمّل';
          b.addEventListener('click', function () { st.step = 5; render(); });
        }
        return;
      }
      var k = STEPS[i][1];
      if (preset[k] != null) applyKey(k, preset[k]);
      if (list[i]) list[i].classList.add('done');
      i += 1;
      setTimeout(tick, 380);
    })();
    commit();
  }

  document.addEventListener('DOMContentLoaded', function () {
    var btn = document.getElementById('accSetupOpen');
    if (btn) btn.addEventListener('click', open);
  });
})();
