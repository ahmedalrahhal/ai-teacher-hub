/* ═══ شاشة الترحيب ═══ */
(function () {
  'use strict';
  var KEY = 'aiwelcome-v1';
  var MIN_MS = 2600, MAX_MS = 4500;

  var root = document.documentElement;
  var wrap = document.getElementById('welcome');
  if (!wrap) return;

  /* كل تحميل صفحة حقيقي بيشغّلها، والتنقل جوه التطبيق مش بيعيد تحميل الصفحة أصلاً،
     فمفيش إعادة تشغيل عند كل تنقل. مفيش مفتاح محفوظ، عشان مفيش لمحة ولا تخطّي بالغلط */


  /* نفس الحكاية: وضع النظام لوحده مش كفاية، المفتاح اللي جوه التطبيق لازم يوقف
     الحركة هنا كمان، وإلا شاشة الترحيب بتطير الكتاب رغم إنه قافل الحركة */
  var reduceMq = window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)') : null;
  var reduce = !!(reduceMq && reduceMq.matches) ||
    root.classList.contains('a11y-reduce-motion') ||
    root.classList.contains('a11y-mode');
  var started = Date.now();
  var ready = false, done = false;
  var bookWrap = wrap.querySelector('.welcome-book');
  var dock = null;

  root.classList.add('wm-lock');
  wrap.classList.add('wm-in');
  setTimeout(function () { wrap.classList.add('is-open'); }, reduce ? 0 : 480);
  setTimeout(function () { wrap.classList.add('wm-type'); }, reduce ? 120 : 640);

  function markReady() { if (!ready) { ready = true; maybeFinish(); } }
  var fontsDone = (document.fonts && document.fonts.ready) ? document.fonts.ready : Promise.resolve();
  fontsDone.then(function () {
    requestAnimationFrame(function () { requestAnimationFrame(markReady); });
  }).catch(markReady);
  window.addEventListener('load', function () { setTimeout(markReady, 60); });
  setTimeout(markReady, 2200);

  function dismiss(reason) {
    if (done) return;
    done = true;

    wrap.classList.add('wm-fly');
    wrap.classList.remove('is-open');   /* الغلاف بيتقفل وهو طاير على مكانه */
    var flight = 0;
    dock = document.getElementById('fgDock');
    if (dock && bookWrap && !reduce) {
      var d = dock.getBoundingClientRect();
      var b = bookWrap.getBoundingClientRect();
      if (d.width && b.width) {
        var dx = (d.left + d.width / 2) - (b.left + b.width / 2);
        var dy = (d.top + d.height / 2) - (b.top + b.height / 2);
        var s = Math.max(0.15, (d.width / b.width) * 0.95);
        bookWrap.style.transform = 'translate3d(' + dx.toFixed(1) + 'px,' + dy.toFixed(1) + 'px,0) scale(' + s.toFixed(3) + ')';
        flight = 540;
      }
    }
    setTimeout(function () { wrap.classList.add('wm-out'); }, Math.max(0, flight - 140));
    setTimeout(cleanup, flight + 380);
    window.__wm = { reason: reason, ms: Date.now() - started };
  }
  function cleanup() { wrap.remove(); root.classList.remove('wm-lock'); }
  /* لو المحتوى مش جاهز والحد الأدنى خلص، بنسلّم للتطبيق بدل ما نعلّق الطالب على شاشة فاضية */
  function maybeFinish() {
    if (done) return;
    var left = MIN_MS - (Date.now() - started);
    if (left > 0) setTimeout(function () { if (!done) dismiss(ready ? 'ready' : 'floor'); }, left);
    else dismiss(ready ? 'ready' : 'floor');
  }
  setTimeout(function () { dismiss('ceiling'); }, MAX_MS);
  wrap.addEventListener('pointerdown', function () { dismiss('tap'); }, { passive: true });
  document.addEventListener('keydown', function (e) {
    if (done) return;
    if (e.key === 'Escape' || e.key === ' ' || e.key === 'Enter') { e.preventDefault(); dismiss('key'); }
  }, true);
})();
