/* ═══ الشريط: سطح حقيقي أول ما الصفحة تتحرّك ═══
   البيل بيفضل هو السطح الأساسي، والشريط بياخد خلفية ضبابية بس وقت التمرير
   عشان اللوجو ما يبقاش فوق نص الكروت اللي بيمرّ من وراه. */
(function () {
  var el = document.querySelector('.header');
  if (!el) return;
  var raf = 0;
  function apply() {
    raf = 0;
    el.classList.toggle('is-scrolled', window.scrollY > 8);
  }
  function queue() {
    if (raf) return;
    raf = window.requestAnimationFrame ? window.requestAnimationFrame(apply) : setTimeout(apply, 16);
  }
  window.addEventListener('scroll', queue, { passive: true });
  apply();
})();
