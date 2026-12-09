/* إعدادات سهولة الوصول بتمشي مع الحساب: بتتحفظ على السيرفر وبتتطبّق على أي جهاز.
   النسخة اللي في المتصفح (نفس المفتاح) لسه هي الأساس للضيف ولو السيرفر مش متاح.
   القاعدة: آخر تعديل عملته على الجهاز ده بيكسب (DIRTY)، وغير كده إعدادات الحساب بتتطبّق. */
(function () {
  'use strict';
  var KEY = 'aiTeacherA11ySettings', DIRTY = 'aiTeacherA11yDirty';
  var timer = 0, pulling = false, lastPull = 0;

  function readLocal() { try { return JSON.parse(localStorage.getItem(KEY) || '{}') || {}; } catch (e) { return {}; } }
  function flag(on) { try { if (on) localStorage.setItem(DIRTY, '1'); else localStorage.removeItem(DIRTY); } catch (e) {} }
  function isDirty() { try { return localStorage.getItem(DIRTY) === '1'; } catch (e) { return false; } }

  function flush() {
    return fetch('/api/settings', {
      method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ a11y: readLocal() })
    }).then(function (r) {
      /* مش مسجّل دخول: الإعداد يفضل على الجهاز ومعلّم، وأول ما يسجّل دخول بيتحفظ على حسابه */
      if (r.ok) flag(false);
    }).catch(function () {});
  }
  function push() {
    flag(true);
    clearTimeout(timer);
    timer = setTimeout(flush, 700);
  }
  function pull() {
    if (pulling) return Promise.resolve();
    pulling = true; lastPull = Date.now();
    return fetch('/api/settings').then(function (r) { return r.ok ? r.json() : null; }).then(function (d) {
      if (!d || !d.logged_in) return;
      var local = readLocal();
      if (isDirty() || (d.a11y == null && Object.keys(local).length)) return flush();
      if (d.a11y && JSON.stringify(d.a11y) !== JSON.stringify(local)) {
        try { localStorage.setItem(KEY, JSON.stringify(d.a11y)); } catch (e) { return; }
        window.dispatchEvent(new Event('a11y-synced'));
      }
    }).catch(function () {}).then(function () { pulling = false; });
  }
  window.A11ySync = { push: push, pull: pull };

  pull();
  document.addEventListener('visibilitychange', function () {
    if (document.visibilityState === 'visible' && Date.now() - lastPull > 30000) pull();
  });
})();
