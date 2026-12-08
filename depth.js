/* ============================================================
   AI TEACHER HUB — depth.js
   بيحرّك طبقة العمق بس: بارالاكس بسيط، ميل بسيط للكروت، وظهور
   تدريجي وقت التمرير.

   مبادئ:
   - مفيش أي مكتبة. ~3 كيلو بايت.
   - بيقف تمامًا لو وضع سهولة الوصول شغّال أو لو النظام طالب تقليل حركة.
   - لو الجافاسكريبت اتمنع أو المتصفح قديم، الصفحة بتشتغل عادي (CSS بس).
   - مش بيلمس أي كلاس أو id موجود، ولا بيعطّل أي زرار.
   ============================================================ */

(function () {
  'use strict';

  var root = document.documentElement;
  var field = document.querySelector('.depth-field');
  var reduceMq = window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)') : null;

  /* لازم يقرا الوضع اللي جوه التطبيق كمان (a11y-reduce-motion)، مش كلاس a11y-mode
     القديم بس: المفتاح اللي في صفحة سهولة الوصول كان بيوقف الطبقات التانية ويعدي
     من هنا، فالبارالاكس وميل الكروت كانوا شغالين رغم إنه قافل الحركة.
     وبنقرا إعداد النظام وقت السؤال مش وقت التحميل، عشان يتغير من غير ريفريش. */
  function calm() {
    return (reduceMq && reduceMq.matches) ||
      root.classList.contains('a11y-mode') ||
      root.classList.contains('a11y-reduce-motion');
  }

  /* ── 1. بارالاكس: حركة خفيفة للخلفية مع التمرير والمؤشر ────── */
  if (field) {
    var targetX = 0, targetY = 0, curX = 0, curY = 0, scrollTarget = 0, scrollCur = 0, rafId = null;

    var tick = function () {
      rafId = null;
      curX += (targetX - curX) * 0.12;
      curY += (targetY - curY) * 0.12;
      scrollCur += (scrollTarget - scrollCur) * 0.12;
      field.style.setProperty('--df-px', curX.toFixed(3));
      field.style.setProperty('--df-py', curY.toFixed(3));
      field.style.setProperty('--df-scroll', scrollCur.toFixed(1) + 'px');
      if (Math.abs(targetX - curX) > 0.001 || Math.abs(targetY - curY) > 0.001 ||
          Math.abs(scrollTarget - scrollCur) > 0.5) {
        rafId = requestAnimationFrame(tick);
      }
    };
    var kick = function () { if (rafId === null) rafId = requestAnimationFrame(tick); };

    window.addEventListener('pointermove', function (e) {
      if (calm()) return;
      targetX = (e.clientX / window.innerWidth) * 2 - 1;
      targetY = (e.clientY / window.innerHeight) * 2 - 1;
      kick();
    }, { passive: true });

    window.addEventListener('scroll', function () {
      if (calm()) return;
      scrollTarget = Math.max(-90, Math.min(90, window.scrollY * -0.08));
      kick();
    }, { passive: true });
  }

  /* ── 2. ميل الكروت: بيتبع المؤشر، بحد أقصى درجتين ونص ──────── */
  var LIFTABLE = '.card, .dstat-card, .lesson-grid-card';
  var lifted = null;

  function release(el) {
    if (!el) return;
    el.classList.remove('depth-lift');
    el.style.removeProperty('--rx');
    el.style.removeProperty('--ry');
    el.style.removeProperty('--mx');
    el.style.removeProperty('--my');
  }

  function onMove(e) {
    if (calm()) { release(lifted); lifted = null; return; }

    var card = e.target && e.target.closest ? e.target.closest(LIFTABLE) : null;
    if (lifted && lifted !== card) release(lifted);
    if (!card) { lifted = null; return; }

    var r = card.getBoundingClientRect();
    if (!r.width || !r.height) { return; }

    var px = (e.clientX - r.left) / r.width;
    var py = (e.clientY - r.top) / r.height;
    var maxDeg = 2.5;

    // RTL مش بيأثر على حساب الإحداثيات، بس بنقلب المحور الأفقي عشان
    // الميل يبان طبيعي مع اتجاه الماوس في الصفحة العربية
    card.style.setProperty('--ry', ((px - 0.5) * 2 * maxDeg).toFixed(2) + 'deg');
    card.style.setProperty('--rx', ((0.5 - py) * 2 * maxDeg).toFixed(2) + 'deg');
    card.style.setProperty('--mx', (px * 100).toFixed(1) + '%');
    card.style.setProperty('--my', (py * 100).toFixed(1) + '%');
    if (lifted !== card) { card.classList.add('depth-lift'); lifted = card; }
  }

  function onLeave() { release(lifted); lifted = null; }

  document.addEventListener('pointermove', onMove, { passive: true });
  document.addEventListener('pointerleave', onLeave, { passive: true });
  window.addEventListener('blur', onLeave);

  /* لو المفتاح اتقفل والكارت لسه مايل، بيرجع مستوي من غير ما نستنى حركة ماوس */
  if (window.MutationObserver) {
    new MutationObserver(function () {
      if (calm()) { release(lifted); lifted = null; }
    }).observe(root, { attributes: true, attributeFilter: ['class'] });
  }

  /* ── 3. ميل خفيف للوحة الهيرو ──────────────────────────────── */
  var hero = document.querySelector('.hero');
  if (hero) {
    hero.addEventListener('pointermove', function (e) {
      if (calm()) return;
      var r = hero.getBoundingClientRect();
      if (!r.width) return;
      var px = (e.clientX - r.left) / r.width;
      var py = (e.clientY - r.top) / r.height;
      hero.style.setProperty('--hy', ((px - 0.5) * 2 * 1.6).toFixed(2) + 'deg');
      hero.style.setProperty('--hx', ((0.5 - py) * 2 * 1.6).toFixed(2) + 'deg');
    }, { passive: true });
    hero.addEventListener('pointerleave', function () {
      hero.style.removeProperty('--hx');
      hero.style.removeProperty('--hy');
    });
  }

  /* ── 4. ظهور تدريجي وقت التمرير (وبديل آمن لو المتصفح قديم) ── */
  if ('IntersectionObserver' in window) {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (entry.isIntersecting) {
          entry.target.classList.add('in');
          io.unobserve(entry.target);
        }
      });
    }, { rootMargin: '0px 0px -8% 0px', threshold: 0.06 });

    var observeAll = function () {
      document.querySelectorAll('.card, .dstat-card, .lesson-grid-card, .hero').forEach(function (el) {
        if (el.dataset.revealBound) return;
        el.dataset.revealBound = '1';
        if (calm()) { el.classList.add('reveal', 'in'); return; }
        el.classList.add('reveal');
        io.observe(el);
      });
    };

    observeAll();

    // التبويبات بتتغيّر بدون إعادة تحميل، فبنعيد الفحص بعد كل تنقّل
    document.addEventListener('click', function (e) {
      if (e.target && e.target.closest && e.target.closest('.nav-pill')) {
        setTimeout(observeAll, 120);
      }
    }, { passive: true });

    // شبكة أمان: أي كارت لسه مخفي بعد 2.5 ثانية بيتعرض على طول
    setTimeout(function () {
      document.querySelectorAll('.reveal:not(.in)').forEach(function (el) {
        var r = el.getBoundingClientRect();
        if (r.width && r.height) el.classList.add('in');
      });
    }, 2500);
  } else {
    document.querySelectorAll('.card, .dstat-card, .lesson-grid-card').forEach(function (el) {
      el.classList.add('reveal', 'in');
    });
  }


  /* ── 6. أرقام الهيرو بتتحسب قدام المستخدم (بتتقفل في وضع الهدوء) ── */
  function countUp(el) {
    var raw = el.getAttribute('data-count-to') || el.textContent.trim();
    el.setAttribute('data-count-to', raw);
    var m = raw.match(/^([+]?)(\d+)(.*)$/);
    if (!m) return;
    var prefix = m[1], target = parseInt(m[2], 10), suffix = m[3];
    if (calm() || !target) return;
    var start = null, dur = 900;
    el.textContent = prefix + '0' + suffix;
    var step = function (t) {
      if (!start) start = t;
      var p = Math.min(1, (t - start) / dur);
      var eased = 1 - Math.pow(1 - p, 3);
      el.textContent = prefix + Math.round(target * eased) + suffix;
      if (p < 1) requestAnimationFrame(step);
      else el.textContent = prefix + target + suffix;
    };
    requestAnimationFrame(step);
  }
  document.querySelectorAll('.stat-num').forEach(countUp);

  /* ── 7. تبديل التبويب: المحتوى بيدخل بحركة مرتبة ───────────── */
  document.addEventListener('click', function (e) {
    var pill = e.target && e.target.closest ? e.target.closest('.nav-pill') : null;
    if (!pill || calm()) return;
    var panel = document.querySelector('.tab-panel.active');
    if (!panel) return;
    panel.querySelectorAll('.card, .dstat-card, .lesson-grid-card').forEach(function (el, i) {
      el.style.animation = 'none';
      void el.offsetWidth;
      el.style.animation = 'hdrop .5s cubic-bezier(.16,1,.3,1) ' + Math.min(i * 45, 260) + 'ms both';
    });
  }, { passive: true });

  /* ── 5. لو المستخدم شغّل وضع سهولة الوصول، نوقف كل الميل فورًا ── */
  if (window.MutationObserver) {
    new MutationObserver(function () {
      if (root.classList.contains('a11y-mode')) {
        release(lifted); lifted = null;
        document.querySelectorAll('.reveal').forEach(function (el) { el.classList.add('in'); });
        if (hero) { hero.style.removeProperty('--hx'); hero.style.removeProperty('--hy'); }
      }
    }).observe(root, { attributes: true, attributeFilter: ['class'] });
  }
})();
