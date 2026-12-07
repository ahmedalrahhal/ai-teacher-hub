/* ═══ الشاشة الأولى: سلوك ═══ */
(function () {
  'use strict';
  var $ = function (s, r) { return (r || document).querySelector(s); };

  /* 1 · السلسلة صفر: مفيش كارت، سطر واحد في كارت الدرس */
  var streak = $('#streakWidget');
  var count = $('#streakCount');
  var lessonCard = $('.lesson-card');
  function syncStreak() {
    if (!streak || !count || !lessonCard) return;
    var n = parseInt((count.textContent || '0').replace(/[^\d]/g, ''), 10) || 0;
    var zero = n === 0;
    streak.classList.toggle('fm-zero', zero);
    var nudge = $('.fm-nudge', lessonCard);
    if (zero && !nudge) {
      nudge = document.createElement('div');
      nudge.className = 'fm-nudge';
      nudge.innerHTML = '<b>+1</b> جاوب أول سؤال النهاردة وابدأ سلسلتك';
      lessonCard.insertBefore(nudge, lessonCard.firstChild);
    } else if (!zero && nudge) {
      nudge.remove();
    }
  }
  syncStreak();
  if (count && window.MutationObserver) {
    new MutationObserver(syncStreak).observe(count, { childList: true, characterData: true, subtree: true });
  }

  /* 2 · زر الهيرو بينزّل على اختيار الدرس */
  var cta = $('#fmHeroCta');
  if (cta && lessonCard) {
    cta.addEventListener('click', function () {
      lessonCard.scrollIntoView({ behavior: 'smooth', block: 'center' });
      var g = $('#gradeSelect');
      if (g) setTimeout(function () { try { g.focus({ preventScroll: true }); } catch (e) {} }, 420);
    });
  }

  /* 3 · المختارات: 2 و3 مقفولين لحد ما تختار الصف */
  var grade = $('#gradeSelect'), subject = $('#subjectSelect'), lesson = $('#lessonSelect');
  var selectors = $('.selectors');
  if (grade && selectors) {
    var lock = document.createElement('div');
    lock.className = 'fm-lock';
    lock.textContent = 'اختار صفك الأول عشان تفتح المادة والدرس.';
    selectors.appendChild(lock);
    var syncSelects = function () {
      var empty = !grade.value;
      selectors.classList.toggle('fm-locked', empty);
      [subject, lesson].forEach(function (el) {
        if (!el) return;
        if (empty) { el.disabled = true; }
        else if (el.disabled && !el.dataset.fmLocked) { el.disabled = false; }
      });
    };
    grade.addEventListener('change', syncSelects);
    syncSelects();
  }

  /* 4 · سهولة الوصول بقت في شيت المزيد */
  var a11yTile = $('#moreSheetA11y');
  if (a11yTile) {
    a11yTile.addEventListener('click', function () {
      var sheet = $('#moreSheet');
      if (sheet) sheet.classList.add('hidden');
      var t = $('#simpleToggle');
      if (t) t.click();
    });
  }

  /* 5 · الكتاب يخفت لما الإيد تبقى على كارت */
  var dock = $('#fgDock');
  if (dock) {
    var dim = function (on) { dock.classList.toggle('fm-dim', !!on); };
    document.addEventListener('pointerdown', function (e) {
      if (e.target && e.target.closest && e.target.closest('.card, .voice-entry-btn, .tabbar')) dim(true);
    }, { passive: true });
    ['pointerup', 'pointercancel', 'blur'].forEach(function (ev) {
      document.addEventListener(ev, function () { dim(false); }, { passive: true });
    });
  }
})();
