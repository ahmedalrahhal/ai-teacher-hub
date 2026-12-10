/* صفحة سهولة الوصول — إعدادات مشتركة مع الموقع عبر نفس مفتاح التخزين */
(function(){
  'use strict';
  var KEY = 'aiTeacherA11ySettings';
  var state = {};
  try { state = JSON.parse(localStorage.getItem(KEY) || '{}') || {}; } catch (e) { state = {}; }

  function save() { try { localStorage.setItem(KEY, JSON.stringify(state)); } catch (e) {} if (window.A11ySync) window.A11ySync.push(); }

  var FONT = ['', 'a11y-font-lg', 'a11y-font-xl'];
  function apply() {
    var h = document.documentElement;
    function t(cls, on) { h.classList.toggle(cls, !!on); }
    t('a11y-mode', state.master);
    FONT.forEach(function(c){ if (c) h.classList.remove(c); });
    var fl = parseInt(state.fontLevel, 10) || 0;
    if (FONT[fl]) h.classList.add(FONT[fl]);
    t('a11y-dyslexia', state.dyslexia);
    t('a11y-grayscale', state.grayscale);
    t('a11y-big-cursor', state.cursor);
    t('a11y-opaque', state.opaque);
    t('a11y-underline', state.underline);
    t('a11y-contrast', state.contrast);
    t('a11y-spacing', state.spacing);
    t('a11y-reduce-motion', state.reduceMotion);
    t('a11y-bold', state.boldText);
    t('a11y-cb', state.colorBlind);
    t('a11y-hide-images', state.hideImages);
    t('a11y-tap', state.bigTargets);
    t('a11y-speak-focus', state.speakFocus);
    t('a11y-ruler', state.ruler);
    syncControls();
    updateStatus();
  }

  /* سطر الحالة فوق: بيسمّي الإعدادات اللي شغّالة دلوقتي بالاسم، فاللي بيدوس بيشوف
     أثر ضغطته مكتوب قدامه من غير ما يدور في الصفحة. role=status بيخلي قارئ الشاشة يسمعه. */
  var NAMES = {
    master: 'الوضع الكامل', spacing: 'مسافة أكبر بين السطور', dyslexia: 'مسافات أوسع بين الحروف',
    boldText: 'خط أتخن', contrast: 'تباين عالي', colorBlind: 'ألوان أوضح', grayscale: 'أبيض وأسود',
    opaque: 'خلفيات صلبة', reduceMotion: 'إيقاف الحركة', cursor: 'مؤشر أكبر', ruler: 'شريط القراءة',
    underline: 'إظهار اللينكات', bigTargets: 'زراير أكبر', hideImages: 'إخفاء الصور',
    autoRead: 'قراءة الإجابة بصوت', speakFocus: 'قراءة عند الوقوف', switchScan: 'المسح بمفتاح واحد'
  };
  function updateStatus() {
    var el = document.getElementById('accStatus');
    if (!el) return;
    var on = [];
    Object.keys(NAMES).forEach(function(k){ if (state[k]) on.push(NAMES[k]); });
    var fl = parseInt(state.fontLevel, 10) || 0;
    if (fl === 1) on.push('خط كبير'); else if (fl === 2) on.push('خط أكبر');
    if (state.speed === 'slow') on.push('سرعة قراءة بطيئة');
    else if (state.speed === 'fast') on.push('سرعة قراءة سريعة');
    el.textContent = on.length
      ? 'شغّال دلوقتي: ' + on.join('، ')
      : 'مفيش إعداد مشغّل — دوس الزرار اللي فوق، أو اختار أي إعداد من تحت';
  }

  function sw(id, key) {
    var b = document.getElementById(id);
    if (!b) return;
    b.setAttribute('aria-checked', state[key] ? 'true' : 'false');
  }
  function seg(id, key, val) {
    var box = document.getElementById(id);
    if (!box) return;
    Array.prototype.forEach.call(box.querySelectorAll('button'), function(b){
      b.setAttribute('aria-pressed', String(b.getAttribute('data-v')) === String(val) ? 'true' : 'false');
    });
  }
  function syncControls() {
    sw('sw-master', 'master'); sw('sw-spacing', 'spacing'); sw('sw-letters', 'dyslexia');
    sw('sw-bold', 'boldText'); sw('sw-contrast', 'contrast'); sw('sw-cb', 'colorBlind');
    sw('sw-grayscale', 'grayscale'); sw('sw-opaque', 'opaque'); sw('sw-motion', 'reduceMotion');
    sw('sw-cursor', 'cursor'); sw('sw-ruler', 'ruler'); sw('sw-underline', 'underline');
    sw('sw-tap', 'bigTargets'); sw('sw-images', 'hideImages'); sw('sw-autoread', 'autoRead');
    sw('sw-speakfocus', 'speakFocus'); sw('sw-scan', 'switchScan');
    seg('seg-font', 'fontLevel', parseInt(state.fontLevel, 10) || 0);
    seg('seg-speed', 'speed', state.speed || 'normal');
  }

  function bindSwitch(id, key, after) {
    var b = document.getElementById(id);
    if (!b) return;
    b.addEventListener('click', function(){
      state[key] = !state[key];
      save(); apply();
      if (after) after();
    });
  }
  bindSwitch('sw-master', 'master');
  bindSwitch('sw-spacing', 'spacing');
  bindSwitch('sw-letters', 'dyslexia');
  bindSwitch('sw-bold', 'boldText');
  bindSwitch('sw-contrast', 'contrast');
  bindSwitch('sw-cb', 'colorBlind');
  bindSwitch('sw-grayscale', 'grayscale');
  bindSwitch('sw-opaque', 'opaque');
  bindSwitch('sw-motion', 'reduceMotion');
  bindSwitch('sw-cursor', 'cursor');
  bindSwitch('sw-ruler', 'ruler');
  bindSwitch('sw-underline', 'underline');
  bindSwitch('sw-tap', 'bigTargets');
  bindSwitch('sw-images', 'hideImages');
  bindSwitch('sw-autoread', 'autoRead', function(){ if (state.autoRead) speak(sampleText()); });
  bindSwitch('sw-speakfocus', 'speakFocus');
  bindSwitch('sw-scan', 'switchScan', function(){ if (state.switchScan) startScan(); else stopScan(); });

  (function(){
    var box = document.getElementById('seg-font');
    if (!box) return;
    box.addEventListener('click', function(e){
      var b = e.target.closest('button'); if (!b) return;
      state.fontLevel = parseInt(b.getAttribute('data-v'), 10) || 0;
      save(); apply();
    });
  })();
  (function(){
    var box = document.getElementById('seg-speed');
    if (!box) return;
    box.addEventListener('click', function(e){
      var b = e.target.closest('button'); if (!b) return;
      state.speed = b.getAttribute('data-v') || 'normal';
      save(); apply();
    });
  })();
  /* اسمع مثال: بيقرا نفس الجملة اللي في المعاينة بنفس سرعة وإعدادات الصوت */
  (function(){
    var b = document.getElementById('accSpeakDemo');
    if (!b) return;
    b.addEventListener('click', function(){ speak(sampleText()); });
  })();

  /* إعادة الضبط */
  document.getElementById('accReset').addEventListener('click', function(){
    try { localStorage.removeItem(KEY); } catch (e) {}
    state = {};
    if (window.A11ySync) window.A11ySync.push();
    apply();
    stopScan();
    if (window.speechSynthesis) window.speechSynthesis.cancel();
  });

  /* الصوت */
  var rate = function(){ return state.speed === 'slow' ? 0.65 : state.speed === 'fast' ? 1.25 : 0.9; };
  function sampleText() {
    var s = document.getElementById('accSample');
    return s ? s.innerText.replace(/\s+/g, ' ').trim() : '';
  }
  function speak(txt) {
    if (!txt || !window.speechSynthesis) return;
    window.speechSynthesis.cancel();
    var u = new SpeechSynthesisUtterance(txt);
    u.lang = 'ar-EG'; u.rate = rate();
    var v = window.speechSynthesis.getVoices().filter(function(x){ return /ar/i.test(x.lang); })[0];
    if (v) u.voice = v;
    window.speechSynthesis.speak(u);
  }
  /* قراءة عند الوقوف */
  document.addEventListener('focusin', function(e){
    if (!state.speakFocus) return;
    var el = e.target;
    if (!el || !el.getAttribute) return;
    var txt = (el.getAttribute('aria-label') || el.textContent || '').trim();
    if (txt) speak(txt.slice(0, 220));
  });
  document.addEventListener('mouseover', function(e){
    if (!state.speakFocus) return;
    var el = e.target.closest && e.target.closest('button,a,.acc-lbl');
    if (!el) return;
    var txt = (el.getAttribute('aria-label') || el.textContent || '').trim();
    if (txt) speak(txt.slice(0, 160));
  });

  /* شريط القراءة */
  if (state.ruler !== false) {
    document.addEventListener('pointermove', function(e){
      var r = document.getElementById('accRuler');
      if (r) r.style.top = (e.clientY - 22) + 'px';
    }, { passive: true });
  }

  /* المسح بمفتاح واحد */
  var scanTimer = null, scanIdx = -1, scanEls = [];
  function startScan() {
    stopScan();
    /* الترتيب: الخروج من الصفحة الأول، بعده الإعدادات، وإعادة الضبط في الآخر.
       من غير كده اللي بيمسح بمفتاح بيتقفل عليه جوه الصفحة ومش لاقي طريقة يطلع. */
    var navEls = Array.prototype.slice.call(document.querySelectorAll('.acc-back'));
    var ctlEls = Array.prototype.slice.call(document.querySelectorAll('.acc-sw, .acc-seg button'));
    var resetEls = Array.prototype.slice.call(document.querySelectorAll('.acc-reset'));
    scanEls = navEls.concat(ctlEls, resetEls);
    if (!scanEls.length) return;
    document.documentElement.classList.add('a11y-scan');
    scanIdx = -1;
    var step = function(){
      if (scanIdx >= 0 && scanEls[scanIdx]) scanEls[scanIdx].classList.remove('acc-scan-hit');
      scanIdx = (scanIdx + 1) % scanEls.length;
      var el = scanEls[scanIdx];
      el.classList.add('acc-scan-hit');
      try { el.scrollIntoView({ block: 'nearest' }); } catch (e) {}
    };
    var ms = state.speed === 'slow' ? 2600 : state.speed === 'fast' ? 1200 : 1900;
    step();
    scanTimer = setInterval(step, ms);
  }
  function stopScan() {
    if (scanTimer) clearInterval(scanTimer);
    scanTimer = null;
    document.documentElement.classList.remove('a11y-scan');
    Array.prototype.forEach.call(document.querySelectorAll('.acc-scan-hit'), function(e){ e.classList.remove('acc-scan-hit'); });
  }
  document.addEventListener('keydown', function(e){
    if (!state.switchScan) return;
    if (e.code === 'Space' || e.key === ' ') {
      var el = document.querySelector('.acc-scan-hit');
      if (el) { e.preventDefault(); el.click(); }
    }
  });
  document.addEventListener('click', function(e){
    if (!state.switchScan) return;
    /* a direct tap on the scan switch itself must always work, so scanning can be turned off,
       and so must a direct tap on the page's own navigation, so the page is never a trap */
    if (e.target.closest && e.target.closest('#sw-scan, a[href]')) return;
    var hit = document.querySelector('.acc-scan-hit');
    if (hit && e.target !== hit && !hit.contains(e.target)) { e.stopPropagation(); e.preventDefault(); hit.click(); }
  }, true);

  /* مزامنة مع تبويب تاني لو الإعدادات اتغيّرت في الموقع */
  window.addEventListener('storage', function(e){
    if (e.key !== KEY) return;
    try { state = JSON.parse(e.newValue || '{}') || {}; } catch (err) { state = {}; }
    apply();
    if (state.switchScan) startScan(); else stopScan();
  });
  window.addEventListener('a11y-synced', function(){
    try { state = JSON.parse(localStorage.getItem(KEY) || '{}') || {}; } catch (err) { state = {}; }
    apply();
    if (state.switchScan) startScan(); else stopScan();
  });
  document.addEventListener('visibilitychange', function(){
    if (document.visibilityState !== 'visible') return;
    try {
      var s = JSON.parse(localStorage.getItem(KEY) || '{}') || {};
      if (JSON.stringify(s) !== JSON.stringify(state)) { state = s; apply(); }
    } catch (err) {}
  });

  /* الفيديو: زرار واحد بيشغّل وبيوقّف، ومن غير كنترولز المتصفح عشان تبان على ٣٦٤ */
  (function(){
    var v = document.getElementById('accVideoPlayer');
    var btn = document.getElementById('accVideoPlay');
    if (!v || !btn) return;
    function sync(){
      var paused = v.paused || v.ended;
      btn.setAttribute('data-state', paused ? 'paused' : 'playing');
      btn.setAttribute('aria-label', paused ? 'شغّل الفيديو' : 'وقّف الفيديو');
    }
    function toggle(){
      if (v.paused || v.ended) { var p = v.play(); if (p && p.catch) p.catch(function(){}); }
      else v.pause();
      sync();
    }
    btn.addEventListener('click', function(e){ e.stopPropagation(); toggle(); });
    v.addEventListener('click', toggle);
    v.addEventListener('play', sync);
    v.addEventListener('pause', sync);
    v.addEventListener('ended', sync);
    sync();
  })();

  apply();
  if (state.switchScan) startScan();
})();
