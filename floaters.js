/* ============================================================
   floaters.js — بتحرّك طبقات الأجسام العايمة.
   المؤشر على الكمبيوتر، التمرير على الموبايل، وميل الجهاز لو الإذن اتاح
   (من غير ما نطلب إذن في وش المستخدم). rAF واحد، وبتقف في وضع الهدوء.
   ============================================================ */

(function () {
  'use strict';

  var root = document.documentElement;
  var layer = document.querySelector('.floaters');
  if (!layer) return;

  var mq = window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)') : null;

  function calm() {
    return (mq && mq.matches) ||
      root.classList.contains('a11y-mode') ||
      root.classList.contains('a11y-reduce-motion');
  }

  var tx = 0, ty = 0, ts = 0;      // الهدف
  var cx = 0, cy = 0, cs = 0;      // الحالي
  var raf = null;

  function tick() {
    raf = null;
    cx += (tx - cx) * 0.09;
    cy += (ty - cy) * 0.09;
    cs += (ts - cs) * 0.12;
    layer.style.setProperty('--fx', cx.toFixed(3));
    layer.style.setProperty('--fy', cy.toFixed(3));
    layer.style.setProperty('--fs', cs.toFixed(1) + 'px');
    if (Math.abs(tx - cx) > 0.001 || Math.abs(ty - cy) > 0.001 || Math.abs(ts - cs) > 0.4) {
      raf = window.requestAnimationFrame(tick);
    }
  }
  function kick() { if (raf === null) raf = window.requestAnimationFrame(tick); }

  /* ── المؤشر (أجهزة بدقة مؤشر) ─────────────────────────────── */
  if (window.matchMedia && window.matchMedia('(pointer:fine)').matches) {
    window.addEventListener('pointermove', function (e) {
      if (calm()) return;
      tx = (e.clientX / window.innerWidth) * 2 - 1;
      ty = (e.clientY / window.innerHeight) * 2 - 1;
      kick();
    }, { passive: true });
  }

  /* ── التمرير (كل الأجهزة) ─────────────────────────────────── */
  window.addEventListener('scroll', function () {
    if (calm()) return;
    ts = window.scrollY;
    kick();
  }, { passive: true });

  /* ── ميل الجهاز: على أندرويد شغال، وعلى iOS محتاج إذن من لمسة ── */
  function useOrientation(e) {
    if (calm()) return;
    if (typeof e.gamma !== 'number' || typeof e.beta !== 'number') return;
    tx = Math.max(-1, Math.min(1, e.gamma / 35));
    ty = Math.max(-1, Math.min(1, (e.beta - 45) / 45));
    kick();
  }

  if (window.DeviceOrientationEvent) {
    if (typeof window.DeviceOrientationEvent.requestPermission === 'function') {
      // iOS: الإذن لازم من لمسة، فبنطلبه مرة واحدة بس من أول تفاعل حقيقي
      var ask = function () {
        window.removeEventListener('touchend', ask);
        window.removeEventListener('click', ask);
        try {
          window.DeviceOrientationEvent.requestPermission().then(function (state) {
            if (state === 'granted') {
              window.addEventListener('deviceorientation', useOrientation, { passive: true });
            }
          }).catch(function () { /* مفيش إذن، التمرير لوحده كفاية */ });
        } catch (err) { /* تجاهل */ }
      };
      window.addEventListener('touchend', ask, { passive: true });
      window.addEventListener('click', ask, { passive: true });
    } else {
      window.addEventListener('deviceorientation', useOrientation, { passive: true });
    }
  }

  /* ── لو المستخدم طلب هدوء، نرجّع الطبقات لمكانها ───────────── */
  if (window.MutationObserver) {
    new MutationObserver(function () {
      if (!calm()) return;
      tx = ty = ts = cx = cy = cs = 0;
      layer.style.setProperty('--fx', '0');
      layer.style.setProperty('--fy', '0');
      layer.style.setProperty('--fs', '0px');
    }).observe(root, { attributes: true, attributeFilter: ['class'] });
  }
})();
