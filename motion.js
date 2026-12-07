/* ============================================================
   motion.js — حركة الصفحة: شفق بيتحرك، جذب مغناطيسي، ترتيب ظهور.
   مبني على نفس مبادئ depth.js: transform/opacity بس، rAF واحد،
   وإيقاف كامل لو المستخدم طلب تقليل الحركة أو شغّل وضع سهولة الوصول.
   ============================================================ */

(function () {
  'use strict';

  var root = document.documentElement;
  var mq = window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)') : null;

  function calm() {
    return (mq && mq.matches) ||
      root.classList.contains('a11y-mode') ||
      root.classList.contains('a11y-reduce-motion');
  }

  /* ── 1. الشفق: بيتحرك مع المؤشر (ديسكتوب) ومع التمرير (الكل) ── */
  var aurora = document.querySelector('.aurora');
  if (aurora) {
    var tx = 0, ty = 0, cx = 0, cy = 0, sy = 0, csy = 0, raf = null;

    var tick = function () {
      raf = null;
      cx += (tx - cx) * 0.08;
      cy += (ty - cy) * 0.08;
      csy += (sy - csy) * 0.08;
      aurora.style.transform =
        'translate3d(' + cx.toFixed(2) + 'px,' + (cy + csy).toFixed(2) + 'px,0)';
      if (Math.abs(tx - cx) > 0.05 || Math.abs(ty - cy) > 0.05 || Math.abs(sy - csy) > 0.05) {
        raf = window.requestAnimationFrame(tick);
      }
    };
    var kick = function () { if (raf === null) raf = window.requestAnimationFrame(tick); };

    if (window.matchMedia && window.matchMedia('(pointer:fine)').matches) {
      window.addEventListener('pointermove', function (e) {
        if (calm()) return;
        tx = ((e.clientX / window.innerWidth) - 0.5) * -18;
        ty = ((e.clientY / window.innerHeight) - 0.5) * -12;
        kick();
      }, { passive: true });
    }

    window.addEventListener('scroll', function () {
      if (calm()) return;
      sy = Math.min(70, Math.max(0, window.scrollY * 0.07));
      kick();
    }, { passive: true });
  }

  /* ── 2. جذب مغناطيسي للأزرار والنافبار ───────────────────── */
  var MAGNET = '.nav-pill, .btn-primary, .ask-btn, .planner-generate-btn, .lgc-use-btn, .tabbar-btn';
  var magEl = null;

  function clearMag() {
    if (!magEl) return;
    magEl.style.removeProperty('--mag-x');
    magEl.style.removeProperty('--mag-y');
    magEl = null;
  }

  if (window.matchMedia && window.matchMedia('(hover:hover) and (pointer:fine)').matches) {
    document.addEventListener('pointermove', function (e) {
      if (calm()) { clearMag(); return; }
      var el = e.target && e.target.closest ? e.target.closest(MAGNET) : null;
      if (magEl && magEl !== el) clearMag();
      if (!el) return;

      var r = el.getBoundingClientRect();
      if (!r.width) return;
      var dx = e.clientX - (r.left + r.width / 2);
      var dy = e.clientY - (r.top + r.height / 2);
      var pull = 0.16;
      var max = 5;
      var mx = Math.max(-max, Math.min(max, dx * pull));
      var my = Math.max(-max, Math.min(max, dy * pull));
      el.style.setProperty('--mag-x', mx.toFixed(2) + 'px');
      el.style.setProperty('--mag-y', my.toFixed(2) + 'px');
      magEl = el;
    }, { passive: true });
    document.addEventListener('pointerleave', clearMag, { passive: true });
    window.addEventListener('blur', clearMag);
  }

  /* ── 3. ترتيب الظهور: كل كارت في المجموعة بيتأخر شوية عن اللي قبله ── */
  function stagger() {
    var groups = new Map();
    document.querySelectorAll('.reveal').forEach(function (el) {
      var p = el.parentElement || document.body;
      var i = groups.get(p) || 0;
      el.style.setProperty('--ri', Math.min(i, 6));
      groups.set(p, i + 1);
    });
  }
  stagger();

  document.addEventListener('click', function (e) {
    if (e.target && e.target.closest && e.target.closest('.nav-pill, .tabbar-btn, [data-goto]')) {
      window.setTimeout(stagger, 140);
    }
  }, { passive: true });

  /* ── 4. إيقاف الحركة: التاب مخفي، أو الهيرو بره الشاشة ─────── */
  document.addEventListener('visibilitychange', function () {
    root.classList.toggle('motion-hidden', document.hidden);
  });

  var hero = document.querySelector('.hero');
  if (hero && 'IntersectionObserver' in window) {
    new IntersectionObserver(function (entries) {
      root.classList.toggle('motion-offscreen', !entries[0].isIntersecting);
    }, { threshold: 0 }).observe(hero);
  }

  /* ── 5. لو المستخدم شغّل وضع سهولة الوصول، نوقف الشفق فورًا ── */
  if (window.MutationObserver) {
    new MutationObserver(function () {
      if (!calm()) return;
      if (aurora) aurora.style.transform = '';
      clearMag();
    }).observe(root, { attributes: true, attributeFilter: ['class'] });
  }
})();
