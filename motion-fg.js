/* ============================================================
   motion-fg.js — الحركة الأمامية والعمق.
   دوك عايم، دخول متدرّج، أرقام بتعد، عمق مع السكرول، ميل 3D
   باللمس أو بحركة الجهاز، وضغطة. كله rAF و transform/opacity بس،
   وكله بيقف مع تقليل الحركة.
   ============================================================ */
(function () {
  'use strict';

  var root = document.documentElement;
  var mq = window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)') : null;
  var MAX_HERO = 3;     /* أقصى ميل للهيرو بالدرجات */
  var MAX_CARD = 6;     /* أقصى ميل للكارت بالدرجات */

  function allowed() {
    return !(mq && mq.matches) && !root.classList.contains('a11y-reduce-motion');
  }
  function clamp(v, lo, hi) { return v < lo ? lo : v > hi ? hi : v; }

  /* ───────────── الدوك العايم ───────────── */
  var dock = document.getElementById('fgDock');
  var handle = document.getElementById('fgDockHandle');

  function setDock(open, save) {
    if (!dock) return;
    dock.setAttribute('data-open', open ? '1' : '0');
    if (handle) handle.setAttribute('aria-expanded', open ? 'true' : 'false');
    if (save) { try { sessionStorage.setItem('fgDock', open ? '1' : '0'); } catch (e) {} }
  }

  if (dock && handle) {
    var saved = '0';
    try { saved = sessionStorage.getItem('fgDock') || '0'; } catch (e) {}
    setDock(saved === '1', false);

    handle.addEventListener('click', function () {
      setDock(dock.getAttribute('data-open') !== '1', true);
    });

    dock.addEventListener('click', function (e) {
      var item = e.target.closest ? e.target.closest('.fg-dock-item') : null;
      if (!item) return;
      var kind = item.getAttribute('data-fg');
      setDock(false, true);
      if (kind === 'voice') {
        var v = document.getElementById('voiceEntryBtn');
        if (v) v.click();
      } else if (kind === 'ask') {
        var q = document.getElementById('questionInput');
        if (q) { q.scrollIntoView({ behavior: allowed() ? 'smooth' : 'auto', block: 'center' }); setTimeout(function () { try { q.focus({ preventScroll: true }); } catch (err) { q.focus(); } }, allowed() ? 320 : 0); }
      } else if (kind === 'help') {
        var r = document.getElementById('responseCard');
        if (r) r.scrollIntoView({ behavior: allowed() ? 'smooth' : 'auto', block: 'center' });
      }
    });

    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && dock.getAttribute('data-open') === '1') setDock(false, true);
    });

    /* مش بيغطّي خانة السؤال: بيختفي أول ما أي حقل يتفعّل */
    document.addEventListener('focusin', function (e) {
      var t = e.target;
      if (t && t.tagName && /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName)) dock.classList.add('fg-dock-hidden');
    });
    document.addEventListener('focusout', function (e) {
      var t = e.target;
      if (t && t.tagName && /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName)) dock.classList.remove('fg-dock-hidden');
    });

    /* لمعة المقبض بتتبع الصباع */
    function dockSheen(e) {
      if (!allowed()) return;
      var r = handle.getBoundingClientRect();
      dock.style.setProperty('--fg-mx', clamp((e.clientX - r.left) / r.width, 0, 1) * 100 + '%');
      dock.style.setProperty('--fg-my', clamp((e.clientY - r.top) / r.height, 0, 1) * 100 + '%');
      dock.style.setProperty('--fg-sheen', '1');
    }
    dock.addEventListener('pointermove', dockSheen, { passive: true });
    dock.addEventListener('pointerdown', dockSheen, { passive: true });
    dock.addEventListener('pointerleave', function () { dock.style.setProperty('--fg-sheen', '0'); }, { passive: true });
    dock.addEventListener('pointerup', function () { dock.style.setProperty('--fg-sheen', '0'); }, { passive: true });
  }

  /* ───────────── ٣. أرقام بتعد ───────────── */
  function countUp(el) {
    if (!el || el.getAttribute('data-fg-counted') === '1') return;
    var raw = (el.textContent || '').trim();
    var m = raw.match(/-?\d+/);
    if (!m) return;
    var target = parseInt(m[0], 10);
    if (!target) return;
    var pre = raw.slice(0, m.index);
    var post = raw.slice(m.index + m[0].length);
    el.setAttribute('data-fg-counted', '1');
    if (!allowed()) { el.textContent = pre + target + post; return; }
    var dur = 600, t0 = 0;
    function step(t) {
      if (!t0) t0 = t;
      var p = Math.min(1, (t - t0) / dur);
      var e = 1 - Math.pow(1 - p, 3);
      el.textContent = pre + Math.round(target * e) + post;
      if (p < 1) requestAnimationFrame(step);
      else el.textContent = pre + target + post;
    }
    requestAnimationFrame(step);
  }

  /* الرقم ممكن يوصل من السيرفر بعدين (السلسلة)، فبنستنى لحد ٤ ثواني */
  function countWhenReady(el, deadline) {
    var limit = deadline || Date.now() + 4000;
    function tryIt() {
      if (!el) return;
      if (el.getAttribute('data-fg-counted') === '1') return;
      var v = (el.textContent || '').trim();
      if (/\d/.test(v) && parseInt(v.replace(/[^\d-]/g, ''), 10) !== 0) countUp(el);
      else if (Date.now() < limit) setTimeout(tryIt, 260);
    }
    tryIt();
  }

  /* ───────────── المراقبة: عدّ + دخول الكروت ───────────── */
  var heroNums = [].slice.call(document.querySelectorAll('.hero-stats .stat-num'));
  var streakNums = ['streakCount', 'streakBest', 'streakPoints'].map(function (id) {
    return document.getElementById(id);
  }).filter(Boolean);

  var cards = [].slice.call(document.querySelectorAll(
    '.card, .lesson-grid-card, .dstat-card, .badge-card, .my-rank-card'
  )).filter(function (c) {
    return !c.closest('.hero') && c.offsetParent !== null;
  });

  var io = null;
  if ('IntersectionObserver' in window) {
    io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (!en.isIntersecting) return;
        var el = en.target;
        if (el.hasAttribute('data-fg-num')) {
          if (el.id === 'streakCount' || el.id === 'streakBest' || el.id === 'streakPoints') countWhenReady(el);
          else countUp(el);
        }
        if (el.classList.contains('fg-enter')) el.classList.add('fg-enter-in');
        io.unobserve(el);
      });
    }, { rootMargin: '0px 0px -8% 0px', threshold: 0.15 });
  }

  heroNums.forEach(function (el) { el.setAttribute('data-fg-num', ''); io && io.observe(el); });
  streakNums.forEach(function (el) { el.setAttribute('data-fg-num', ''); io && io.observe(el); });

  /* الكروت اللي تحت الشاشة بس هي اللي بتدخل من ورا، والباقي ملامس */
  var vh = window.innerHeight || 800;
  cards.forEach(function (c) {
    c.classList.add('fg-depth');
    if (c.getBoundingClientRect().top > vh * 0.92) {
      c.classList.add('fg-enter');
      io && io.observe(c);
    }
  });

  /* ───────────── ٤. عمق مع السكرول ───────────── */
  var tracked = cards;
  var ticking = false;

  function depth() {
    var vhNow = window.innerHeight || 800;
    var y = window.pageYOffset || 0;
    root.style.setProperty('--fg-scroll', clamp(y * -0.06, -34, 34).toFixed(1) + 'px');
    for (var i = 0; i < tracked.length; i++) {
      var c = tracked[i];
      var r = c.getBoundingClientRect();
      if (r.bottom < -120 || r.top > vhNow + 120) continue;
      var p = clamp((vhNow - r.top) / (vhNow * 0.85), 0, 1);
      if (p >= 1 && c.getAttribute('data-fg-done') === '1') continue;
      if (p >= 1) c.setAttribute('data-fg-done', '1');
      c.style.setProperty('--fg-z', (-70 + 70 * p).toFixed(1) + 'px');
      c.style.setProperty('--fg-s', (0.955 + 0.045 * p).toFixed(4));
      c.style.setProperty('--fg-y', (26 - 26 * p).toFixed(1) + 'px');
    }
  }

  function onScroll() {
    if (ticking) return;
    ticking = true;
    requestAnimationFrame(function () { ticking = false; if (allowed()) depth(); });
  }

  /* ───────────── ٦أ. ميل الهيرو ───────────── */
  var hero = document.querySelector('.hero');
  function setHeroTilt(hx, hy) {
    if (!hero || !allowed()) return;
    hero.style.setProperty('--fg-hx', clamp(hx, -MAX_HERO, MAX_HERO).toFixed(2) + 'deg');
    hero.style.setProperty('--fg-hy', clamp(hy, -MAX_HERO, MAX_HERO).toFixed(2) + 'deg');
  }

  var orientArmed = false;
  function onOrient(e) {
    if (e.beta == null && e.gamma == null) return;
    if (onOrient.b == null && e.beta != null) { onOrient.b = e.beta; onOrient.g = e.gamma || 0; }
    var db = (e.beta || 0) - onOrient.b;
    var dg = (e.gamma || 0) - onOrient.g;
    setHeroTilt(db * 0.55, dg * 0.55);
    if (dock && allowed()) {
      dock.style.setProperty('--fg-dhx', clamp(db * 0.3, -MAX_HERO, MAX_HERO).toFixed(2) + 'deg');
      dock.style.setProperty('--fg-dhy', clamp(dg * 0.3, -MAX_HERO, MAX_HERO).toFixed(2) + 'deg');
    }
  }

  function armOrientation() {
    if (orientArmed || !window.DeviceOrientationEvent) return;
    orientArmed = true;
    if (typeof window.DeviceOrientationEvent.requestPermission === 'function') {
      /* iOS: لازم من لمسة المستخدم، ومش بنمنع الصفحة لو رفض */
      try {
        window.DeviceOrientationEvent.requestPermission().then(function (res) {
          if (res === 'granted') window.addEventListener('deviceorientation', onOrient, { passive: true });
        }).catch(function () {});
      } catch (e) {}
    } else {
      window.addEventListener('deviceorientation', onOrient, { passive: true });
    }
  }
  document.addEventListener('pointerdown', armOrientation, { passive: true });
  document.addEventListener('touchend', armOrientation, { passive: true });

  /* الفأرة/الصباع على الشاشة الكبيرة */
  var coarse = window.matchMedia ? window.matchMedia('(pointer: coarse)').matches : false;
  if (!coarse) {
    document.addEventListener('pointermove', function (e) {
      if (!allowed()) return;
      var nx = (e.clientX / window.innerWidth - 0.5) * 2;
      var ny = (e.clientY / window.innerHeight - 0.5) * 2;
      setHeroTilt(-ny * MAX_HERO, nx * MAX_HERO);
    }, { passive: true });
  }

  /* ───────────── ٦ب. ميل الكارت تحت الصباع ───────────── */
  var tilting = null;
  function tiltTo(el, e) {
    var r = el.getBoundingClientRect();
    var nx = clamp((e.clientX - r.left) / r.width, 0, 1);
    var ny = clamp((e.clientY - r.top) / r.height, 0, 1);
    el.style.setProperty('--fg-rx', ((0.5 - ny) * 2 * MAX_CARD).toFixed(2) + 'deg');
    el.style.setProperty('--fg-ry', ((nx - 0.5) * 2 * MAX_CARD).toFixed(2) + 'deg');
    el.style.setProperty('--fg-mx', (nx * 100).toFixed(1) + '%');
    el.style.setProperty('--fg-my', (ny * 100).toFixed(1) + '%');
    el.style.setProperty('--fg-sheen', '0.9');
  }
  function settle(el) {
    if (!el) return;
    el.style.setProperty('--fg-rx', '0deg');
    el.style.setProperty('--fg-ry', '0deg');
    el.style.setProperty('--fg-sheen', '0');
  }
  document.addEventListener('pointerdown', function (e) {
    if (!allowed() || !e.target.closest) return;
    var c = e.target.closest('.fg-depth');
    if (!c) return;
    tilting = c;
    tiltTo(c, e);
  }, { passive: true });
  document.addEventListener('pointermove', function (e) {
    if (tilting && allowed()) tiltTo(tilting, e);
  }, { passive: true });
  ['pointerup', 'pointercancel', 'pointerleave'].forEach(function (ev) {
    document.addEventListener(ev, function () { if (tilting) { settle(tilting); tilting = null; } }, { passive: true });
  });

  /* ───────────── تشغيل/إيقاف حسب تقليل الحركة ───────────── */
  function sync() {
    var on = allowed();
    root.classList.toggle('fg-3d', on);
    if (!on) {
      cards.forEach(function (c) {
        c.style.removeProperty('--fg-z');
        c.style.removeProperty('--fg-s');
        c.style.removeProperty('--fg-y');
        c.style.removeProperty('--fg-rx');
        c.style.removeProperty('--fg-ry');
        c.style.removeProperty('--fg-sheen');
        c.classList.add('fg-enter-in');
      });
      if (hero) { hero.style.removeProperty('--fg-hx'); hero.style.removeProperty('--fg-hy'); }
      root.style.setProperty('--fg-scroll', '0px');
    }
  }

  sync();
  if (mq && mq.addEventListener) mq.addEventListener('change', sync);
  else if (mq && mq.addListener) mq.addListener(sync);

  if (window.MutationObserver) {
    new MutationObserver(sync).observe(root, { attributes: true, attributeFilter: ['class'] });
  }

  window.addEventListener('scroll', onScroll, { passive: true });
  window.addEventListener('resize', function () { vh = window.innerHeight || 800; onScroll(); }, { passive: true });
  if (allowed()) requestAnimationFrame(depth);
})();
