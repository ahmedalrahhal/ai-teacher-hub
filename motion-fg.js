/* ============================================================
   motion-fg.js — كورة نحاسية بتتسحب وبتلف، ونور واحد على الصفحة،
   وهيرو ديوراما. rAF واحدة، transform/opacity بس، وكل حاجة بتقف
   مع تقليل الحركة (الكورة نفسها بتفضل شغالة وبتتسحب).
   ============================================================ */
(function () {
  'use strict';

  var root = document.documentElement;
  var mq = window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)') : null;
  var MAX_ORB = 6;       /* أقصى ميل للكورة */
  var TAP_SLOP = 8;      /* أقل مسافة تعتبر سحب مش لمسة (بكسل) */

  function allowed() {
    return !(mq && mq.matches) && !root.classList.contains('a11y-reduce-motion');
  }
  function clamp(v, lo, hi) { return v < lo ? lo : v > hi ? hi : v; }
  function lerp(a, b, t) { return a + (b - a) * t; }

  /* ───────────── ١. الكورة ───────────── */
  var dock = document.getElementById('fgDock');
  var handle = document.getElementById('fgDockHandle');
  var tiltEl = document.getElementById('fgOrbTilt');
  var back = document.getElementById('fgDockList');

  var SIZE = 60, EDGE = 14, GAP = 10;
  /* على الموبايل الكرة 44 مش 60: مساحة لمس كافية وجَتَر أضيق للمحتوى.
     الحجم بيتكتب على العنصر نفسه عشان الـ CSS مايحتاجش يعرف.
     الهامش 12 مش 8: الكتاب جوّه الصندوق عرضه 60 وهو متوسّط في صندوق 44، يعني
     بيخرج 8px من كل ناحية. بـ 8 كان حرفه اليمين بيقع على حرف الشاشة بالظبط
     ويتقص، وعلى 364 كان بيلمس عمود النص. 12 بيسيبه 4px جوه الشاشة. */
  function syncSize() {
    var phone = window.innerWidth < 900;
    SIZE = phone ? 44 : 60;
    EDGE = phone ? 12 : 14;
    dock.style.width = SIZE + 'px';
    dock.style.height = SIZE + 'px';
    /* تغيّر العرض بفرق كبير والمكان اللي كان محفوظ ما بقاش منطقي: نرجّعه للبيت */
    if (orb.ready && widthJump(orb.w, window.innerWidth)) {
      tabTopCache = 0;
      homePlace();
      savePos();
    }
  }
  var orb = {
    x: 0, y: 0, vx: 0, vy: 0, sx: 0, sy: 0,
    drag: false, id: null, moved: 0, gx: 0, gy: 0,
    lx: 0, ly: 0, lt: 0, spring: false, open: false, ready: false, w: 0
  };
  var hx = 0, hy = 0;          /* الميل الحالي (متدرّج) */
  var gx = 0, gy = 0;          /* ميل الجيروسكوب */
  var light = { x: 0.5, y: 0.35, dirty: false };

  function vw() { return window.innerWidth || 360; }
  function vh() { return window.innerHeight || 780; }
  /* التاب بار ثابت، فبنقيسه مرة ونخزّنه — مفيش layout reads جوه الحلقة */
  var tabTopCache = 0, tabTopAt = 0;
  function tabTop() {
    var now = Date.now();
    if (tabTopCache && now - tabTopAt < 250) return tabTopCache;
    var t = document.getElementById('tabBar');
    var r = t ? t.getBoundingClientRect() : null;
    tabTopCache = r && r.height ? r.top : vh();
    tabTopAt = now;
    return tabTopCache;
  }
  /* شريط السؤال ثابت فوق التاب بار: الكرة لازم تفضل فوقه هو كمان مش فوق التاب بار بس */
  function composerTop() {
    var c = document.getElementById('threadComposer');
    if (!c) return vh();
    var cs = getComputedStyle(c);
    if (cs.display === 'none' || cs.visibility === 'hidden') return vh();
    var r = c.getBoundingClientRect();
    return r.height ? r.top : vh();
  }
  /* على الموبايل جَتَر اليمين هو المكان الوحيد اللي مش فوق كلام، فالكتاب بيتحرك
     فوق وتحت جواه بس. من 900 وطالع المساحة على اليمين واسعة فحر زي الأول. */
  var GUTTER = 56;
  function limits() {
    var phone = vw() < 900;
    var rightX = Math.max(EDGE, vw() - SIZE - EDGE);
    return {
      minX: EDGE,
      maxX: rightX,
      minY: 62,
      maxY: Math.max(62, Math.min(tabTop(), composerTop()) - SIZE - GAP)
    };
  }
  function place(x, y) {
    /* أي مكان برّه الصندوق المسموح (تحت الشاشة مثلًا، لو القياس سبق رسم التاب بار)
       بيتردّ جوه. من غير ده الكتاب كان بيفضل مستخبي تحت الشاشة. */
    var b = limits();
    x = clamp(x, b.minX, b.maxX);
    y = clamp(y, b.minY, b.maxY);
    orb.x = x; orb.y = y;
    dock.style.setProperty('--fg-ox', x.toFixed(1) + 'px');
    dock.style.setProperty('--fg-oy', y.toFixed(1) + 'px');
  }
  function savePos() {
    /* بنخزّن العرض اللي اتحفظ عليه المكان: من غيره، مكان محفوظ على 390 بيتفتح على 1280 في نص الكلام */
    orb.w = vw();
    try {
      sessionStorage.setItem('fgOrbV3', JSON.stringify({ x: Math.round(orb.x), y: Math.round(orb.y), w: Math.round(vw()) }));
    } catch (e) {}
  }

  /* البيت الافتراضي: الركن اليمين تحت، في الشريط الفاضي فوق التاب بار.
     (كان نص الشاشة، وكان بيقعد فوق الكروت على الموبايل والتاب في كل شاشة) */
  function homePlace() {
    var h = homeSpot();
    place(h.x, h.y);
    orb.w = vw();
  }
  /* المكان المحفوظ بيتحترم بس لو العرض اللي اتخزن عليه قريب من العرض الحالي.
     عدّى حد الموبايل/الديسكتوب، أو فرق أكتر من 160px، يبقى ده مكان تاني خلاص. */
  var HOME_DELTA = 160;
  function widthJump(then, now) {
    if (typeof then !== 'number' || !isFinite(then)) return false;
    if ((then < 900) !== (now < 900)) return true;
    return Math.abs(then - now) > HOME_DELTA;
  }

  function setOpen(open, save) {
    orb.open = open;
    dock.setAttribute('data-open', open ? '1' : '0');
    dock.setAttribute('data-side', orb.x + SIZE / 2 < vw() / 2 ? 'left' : 'right');
    if (handle) handle.setAttribute('aria-expanded', open ? 'true' : 'false');
    if (open) {
      var b = limits();
      var PANEL_H = 168;
      dock.setAttribute('data-v', orb.y + PANEL_H > tabTop() - 6 ? 'up' : 'down');
      if (dock.getAttribute('data-v') === 'up' && orb.y - PANEL_H + SIZE < 62) {
        place(orb.x, Math.min(b.maxY, 62 + PANEL_H - SIZE));
      }
      if (orb.x + SIZE / 2 < vw() / 2 && orb.x + 196 + EDGE > vw()) place(vw() - 196 - EDGE, orb.y);
      if (orb.x + SIZE / 2 >= vw() / 2 && orb.x - 196 + SIZE - EDGE < 0) place(196 + EDGE - SIZE, orb.y);
      if (orb.y < 62) place(orb.x, b.minY);
    }
    if (save) { try { sessionStorage.setItem('fgDock', open ? '1' : '0'); } catch (e) {} }
  }

  /* مكان قانوني: مش فوق خانة كتابة ولا التاب بار ولا صندوق السؤال */
  function legalAt(x, y) {
    var pts = [[x + SIZE / 2, y + SIZE / 2], [x + 6, y + SIZE - 6], [x + SIZE - 6, y + 6], [x + SIZE / 2, y - 4], [x + SIZE / 2, y + SIZE + 4]];
    for (var i = 0; i < pts.length; i++) {
      var el = underAt(pts[i][0], pts[i][1]);
      if (!el) continue;
      if (el.closest && el.closest('#tabBar')) return false;
      if (el.tagName && /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName)) return false;
      if (el.closest && el.closest('[contenteditable="true"]')) return false;
      if (el.closest && el.closest('textarea, input, [contenteditable="true"]')) return false;
    }
    return true;
  }
  /* العنصر اللي تحت النقطة، مع تجاهل الكرة نفسها: elementFromPoint بيرجّع الكرة
     لأنها مغطّية المكان، فكانت خانة الكتابة تحتها مستخبية ومش بتتكشف. */
  function underAt(px, py) {
    var list = document.elementsFromPoint ? document.elementsFromPoint(px, py) : [document.elementFromPoint(px, py)];
    for (var i = 0; i < list.length; i++) {
      var el = list[i];
      if (!el) continue;
      if (el.closest && el.closest('#fgDock')) continue;
      return el;
    }
    return null;
  }
  /* مستطيلات خانات الإدخال الظاهرة: الحافة مش بتنضّف خانة عرضها شبه كامل،
     فالحل فوقها أو تحتها. */
  function fieldRects() {
    var out = [], els = document.querySelectorAll('textarea, input:not([type=hidden]), select, [contenteditable="true"]');
    for (var i = 0; i < els.length; i++) {
      var el = els[i];
      if (el.closest && el.closest('#fgDock')) continue;
      var cs = getComputedStyle(el);
      if (cs.visibility === 'hidden' || cs.display === 'none' || parseFloat(cs.opacity) === 0) continue;
      var r = el.getBoundingClientRect();
      if (r.width < 2 || r.height < 2) continue;
      if (r.bottom < 0 || r.top > vh()) continue;
      out.push(r);
    }
    return out;
  }
  function clearsFields(x, y) {
    var rs = fieldRects();
    for (var i = 0; i < rs.length; i++) {
      var r = rs[i];
      if (x + SIZE > r.left && x < r.right && y + SIZE > r.top && y < r.bottom) return false;
    }
    return true;
  }
  function settleLegal() {
    var b = limits();
    if (clearsFields(orb.x, orb.y) && legalAt(orb.x, orb.y)) return;
    var rs = fieldRects(), hit = null, i;
    for (i = 0; i < rs.length; i++) {
      var r = rs[i];
      if (orb.x + SIZE > r.left && orb.x < r.right && orb.y + SIZE > r.top && orb.y < r.bottom) { hit = r; break; }
    }
    if (hit) {
      var cands = [hit.top - SIZE - 8, hit.bottom + 8];
      for (var c = 0; c < cands.length; c++) {
        var y = clamp(cands[c], b.minY, b.maxY);
        if (clearsFields(orb.x, y) && legalAt(orb.x, y)) { place(orb.x, y); return; }
      }
    }
    if (clearsFields(orb.x, orb.y)) return;
    var otherX = orb.x + SIZE / 2 < vw() / 2 ? b.maxX : b.minX;
    if (clearsFields(otherX, orb.y) && legalAt(otherX, orb.y)) { place(otherX, orb.y); return; }
    place(otherX, b.maxY);
  }

  /* ── الكتاب ميقفش على محتوى ──
     الكروت والكلام محتوى، والكتاب مساعد عايم. المكان الافتراضي بقى الركن اللي فوق
     التاب بار على طول: .view-inner بيحجز الشريط ده فاضي (96px) فمفيش حاجة تحته.
     وأي وقت يلاقي الكتاب نفسه فوق كلام — سحب، سكرول، تغيير شاشة — بيرجع للركن ده.
     الكشف بيقيس اللي تحت نقط الكتاب نفسه، مش قايمة selectors: القايمة القديمة كانت
     بتشاور على .th-empty اللي اتشال من الماركب زمان، فالمكان مكنش بيتصحّح خالص
     والكتاب كان بيقعد في نص الشاشة فوق الكارت. */
  var CONTENT_SEL = 'p,h1,h2,h3,h4,li,label,a,button,input,textarea,select,img,video,' +
    '.card,.starter,.starter-grid,.msg,.bubble,.view-head,.list-row,.rank-row,.setting-row,' +
    '.kpi,.sheet-item,.sheet-row,.thread-item,.nav-item,.user-chip,.footer,.seg,.chip,.badge,.prose';

  function contentAt(x, y) {
    if (!document.elementsFromPoint) return false;
    var pts = [[x + SIZE / 2, y + SIZE / 2], [x + 5, y + 5], [x + SIZE - 5, y + 5],
      [x + 5, y + SIZE - 5], [x + SIZE - 5, y + SIZE - 5]];
    for (var i = 0; i < pts.length; i++) {
      var list = document.elementsFromPoint(pts[i][0], pts[i][1]);
      for (var j = 0; j < list.length; j++) {
        var el = list[j];
        if (!el || !el.closest || el.closest('#fgDock')) continue;
        if (el.matches && el.matches(CONTENT_SEL)) return true;
      }
    }
    return false;
  }
  /* الركن: آخر نقطة في الشريط الفاضي فوق التاب بار (أو فوق شريط السؤال في المحادثة) */
  var HIT_SEL = 'button,a[href],input,select,textarea,label,[role=switch],.switch,.toggle,' +
    '.seg,.seg-btn,.chip,.btn,.mnav-btn,.sheet-item,.sheet-row,.nav-item,.thread-item,.drill-opt';

  /* 0 = فاضي، 1 = كارت أو كلام، 2 = عنصر بيتلمس */
  function hitInfo(x, y) {
    if (!document.elementsFromPoint) return 0;
    var score = 0;
    var pts = [[x + SIZE / 2, y + SIZE / 2], [x + 6, y + 6], [x + SIZE - 6, y + 6],
      [x + 6, y + SIZE - 6], [x + SIZE - 6, y + SIZE - 6]];
    for (var i = 0; i < pts.length; i++) {
      var list = document.elementsFromPoint(pts[i][0], pts[i][1]);
      for (var j = 0; j < list.length; j++) {
        var el = list[j];
        if (!el || !el.closest || el.closest('#fgDock')) continue;
        if (el.closest && el.closest(HIT_SEL)) return 2;
        if (el.matches && el.matches(CONTENT_SEL)) score = 1;
      }
    }
    return score;
  }

  /* الركن: آخر نقطة في الشريط الفاضي فوق التاب بار (أو فوق شريط السؤال).
     على الموبايل الأولوية للشمال: في العربي الكلام والأزرار بتبدأ من اليمين، فالشمال
     بيغطّي آخر السطر مش أول الكلام. لو الشمال فوق سويتش أو زرار (زي صفوف الإعدادات)
     بينقل للركن اليمين. على الديسكتوب الركن اليمين جوّه الشريط اللي السايدبار بيحجزه. */
  function homeSpot() {
    var b = limits();
    var phone = vw() < 900;
    var first = phone ? b.minX : b.maxX;
    var second = phone ? b.maxX : b.minX;
    if (hitInfo(first, b.maxY) < 2) return { x: first, y: b.maxY };
    if (hitInfo(second, b.maxY) < 2) return { x: second, y: b.maxY };
    /* الركنين الاتنين فوق حاجة بتتلمس (زي شاشة الإعدادات اللي الكارت فيها واصل
       لآخر الشاشة). بنطلع بالكتاب لفوق على نفس الجنب لحد أول مسافة فاضية، بدل ما
       يقعد فوق سويتش أو زرار. لو مفيش، بيرجع للركن الشمال زي الأول. */
    /* بس في آخر 120px فوق الركن. من غير الحد ده الكتاب كان بيطلع نص الشاشة في
       مكتبة الدروس (كل الكروت أزرار) ويبان كأنه عايم في الهوا. */
    var floorY = Math.max(b.minY, b.maxY - 120);
    for (var y = b.maxY - 16; y > floorY; y -= 16) {
      if (hitInfo(first, y) < 2) return { x: first, y: y };
      if (hitInfo(second, y) < 2) return { x: second, y: y };
    }
    return { x: first, y: b.maxY };
  }
  function atHome(h) {
    return Math.abs(orb.x - h.x) < 2 && Math.abs(orb.y - h.y) < 2;
  }
  function parkClearOfContent() {
    if (!orb.ready || orb.drag) return;
    var h = homeSpot();
    if (atHome(h)) return;
    var b = limits();
    var outside = orb.x < b.minX - 1 || orb.x > b.maxX + 1 || orb.y < b.minY - 1 || orb.y > b.maxY + 1;
    if (!outside && !hitInfo(orb.x, orb.y)) return;
    place(h.x, h.y);
    savePos();
  }
  function settleAndPark() { settleLegal(); parkClearOfContent(); }

  function onDown(e) {
    if (e.button != null && e.button !== 0) return;
    orb.drag = true; orb.id = e.pointerId; orb.moved = 0; orb.spring = false;
    orb.gx = e.clientX; orb.gy = e.clientY;
    orb.sx = orb.x; orb.sy = orb.y;
    orb.lx = e.clientX; orb.ly = e.clientY; orb.lt = performance.now();
    orb.vx = orb.vy = 0;
    try { handle.setPointerCapture(e.pointerId); } catch (err) {}
    dock.classList.add('is-dragging');
    armOrientation();
  }
  function onMove(e) {
    if (!orb.drag || e.pointerId !== orb.id) return;
    var dx = e.clientX - orb.gx, dy = e.clientY - orb.gy;
    orb.moved = Math.max(orb.moved, Math.sqrt(dx * dx + dy * dy));
    if (orb.moved > TAP_SLOP && orb.open) setOpen(false, true);
    var b = limits();
    var nx = clamp(orb.sx + dx, b.minX, b.maxX);
    var ny = clamp(orb.sy + dy, b.minY, b.maxY);
    var now = performance.now(), dt = Math.max(12, now - orb.lt);
    orb.vx = (e.clientX - orb.lx) / dt * 1000;
    orb.vy = (e.clientY - orb.ly) / dt * 1000;
    orb.lx = e.clientX; orb.ly = e.clientY; orb.lt = now;
    place(nx, ny);
    if (e.cancelable) e.preventDefault();
  }
  function onUp(e) {
    if (!orb.drag || (e.pointerId != null && e.pointerId !== orb.id)) return;
    orb.drag = false;
    dock.classList.remove('is-dragging');
    if (orb.moved < TAP_SLOP) {
      orb.vx = orb.vy = 0;
      setOpen(!orb.open, true);
    } else {
      orb.spring = true;
      /* ضمانة أخيرة: لو حلقة السبرينج ما وصلتش لحالة السكون، بنثبّت المكان
         القانوني بعد ما الحركة تهدى. */
      clearTimeout(orb.settleT);
      orb.settleT = setTimeout(function () { if (!orb.drag) { settleAndPark(); savePos(); } }, 650);
    }
  }

  if (dock && handle) {
    syncSize();
    /* البداية: على اليمين في نص الشاشة، والذاكرة بتفوز */
    var b0 = limits();
    var savedPos = null;
    /* المفتاح اتغيّر لـ V3: أي مكان محفوظ من نسخة قديمة (مكان على الشمال مثلاً)
       بيتشال مرة واحدة، والكتاب بيرجع للبيت على اليمين. أي سحب بعد كده بيتحفظ عادي. */
    try { savedPos = JSON.parse(sessionStorage.getItem('fgOrbV3') || 'null'); } catch (e) {}
    try { sessionStorage.removeItem('fgOrbV2'); } catch (e) {}
    if (savedPos && typeof savedPos.x === 'number' && !widthJump(savedPos.w, vw())) {
      place(clamp(savedPos.x, b0.minX, b0.maxX), clamp(savedPos.y, b0.minY, b0.maxY));
    } else {
      homePlace();
    }
    orb.w = vw();
    orb.ready = true;
    savePos();

    var savedOpen = '0';
    try { savedOpen = sessionStorage.getItem('fgDock') || '0'; } catch (e) {}
    setOpen(savedOpen === '1', false);
    setTimeout(settleAndPark, 400);
    /* الفوتر بيتحرّك مع السكرول، فبنعيد الحساب بعد ما السكرول يهدى — مش
       أثناءه، عشان الكتاب ما يرقّصش وهو بيتسحب مع الصفحة */
    var parkScrollT = 0;
    window.addEventListener('scroll', function () {
      if (!orb.ready || orb.drag) return;
      clearTimeout(parkScrollT);
      parkScrollT = setTimeout(function () { if (!orb.drag) parkClearOfContent(); }, 160);
    }, { passive: true, capture: true });
    /* الحالة الفاضية بتظهر وتختفي مع كلاس th-ask على الـ body، والبلوك بيتغيّر
       مكانه مع تغيّر الكلام اللي جواه، فبنعيد الحساب بعد أي تغيير فيها */
    var parkT = 0;
    if (window.MutationObserver) {
      new MutationObserver(function () {
        clearTimeout(parkT);
        parkT = setTimeout(function () { if (orb.ready && !orb.drag) parkClearOfContent(); }, 120);
      }).observe(document.body, { attributes: true, attributeFilter: ['class'] });
    }

    /* الشاشة بتتغيّر من غير ما كلاس body يتغيّر (ATH.go)، فبنسمع التنقل نفسه */
    document.addEventListener('ath:view', function () {
      /* الشاشة بتبني محتواها بعد نداء للـ API، فالقياس بعد 280ms ممكن يسبق
         الكروت. بنعيده تلات مرات بدل مرة. */
      [280, 900, 1900].forEach(function (ms) {
        setTimeout(function () { if (!orb.drag) settleAndPark(); }, ms);
      });
    });

    /* لوحة المفاتيح: الزرار ده <button> فيه aria-expanded، بس الفتح كان على pointerup بس،
       فـEnter والمسافة ما كانوش بيعملوا حاجة (تم القياس: 0 في data-open بعد الاتنين). الكليك اللي جاي
       من الكيبورد رقمه 0 في detail، والماوس واللمس بيتعاملوا في onUp، فالشرط ده
       بيمنع الفتح والغلق مرتين على نفس الضغطة. */
    handle.addEventListener('click', function (e) {
      if (e.detail !== 0) return;
      setOpen(!orb.open, true);
    });
    handle.addEventListener('pointerdown', onDown);
    handle.addEventListener('pointermove', onMove, { passive: false });
    handle.addEventListener('pointerup', onUp);
    handle.addEventListener('pointercancel', onUp);

    dock.addEventListener('click', function (e) {
      var item = e.target.closest ? e.target.closest('.fg-dock-item') : null;
      var closer = e.target.closest ? e.target.closest('.fg-orb-close') : null;
      if (closer) { setOpen(false, true); return; }
      if (!item) return;
      var kind = item.getAttribute('data-fg');
      setOpen(false, true);
      if (kind === 'voice') {
        var v = document.getElementById('voiceEntryBtn');
        if (v) v.click();
      } else if (kind === 'ask') {
        var q = document.getElementById('questionInput');
        if (q) {
          q.scrollIntoView({ behavior: allowed() ? 'smooth' : 'auto', block: 'center' });
          setTimeout(function () { try { q.focus({ preventScroll: true }); } catch (err) { q.focus(); } }, allowed() ? 320 : 0);
        }
      } else if (kind === 'help') {
        var r = document.getElementById('responseCard');
        if (r) r.scrollIntoView({ behavior: allowed() ? 'smooth' : 'auto', block: 'center' });
      }
    });

    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && orb.open) setOpen(false, true);
    });

    document.addEventListener('focusin', function (e) {
      var t = e.target;
      if (t && t.tagName && /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName)) dock.classList.add('fg-dock-hidden');
    });
    document.addEventListener('focusout', function (e) {
      var t = e.target;
      if (t && t.tagName && /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName)) dock.classList.remove('fg-dock-hidden');
    });

    window.addEventListener('resize', function () {
      if (!orb.ready) return;
      var b = limits();
      place(clamp(orb.x, b.minX, b.maxX), clamp(orb.y, b.minY, b.maxY));
      parkClearOfContent();
    }, { passive: true });
  }

  /* ───────────── حلقة واحدة للكورة والنور ───────────── */
  var last = 0, t0 = 0;
  function loop(now) {
    if (!t0) t0 = now;
    var dt = last ? Math.min(0.05, (now - last) / 1000) : 0.016;
    last = now;
    if (!dock || !tiltEl) return;

    var speed = Math.sqrt(orb.vx * orb.vx + orb.vy * orb.vy);

    if (!orb.drag) {
      var b = limits();
      if (speed > 40) {
        /* قذفة بتخف بالاحتكاك */
        orb.x += orb.vx * dt; orb.y += orb.vy * dt;
        var f = Math.pow(0.05, dt);
        orb.vx *= f; orb.vy *= f;
        if (orb.x < b.minX || orb.x > b.maxX) { orb.vx *= -0.32; orb.x = clamp(orb.x, b.minX, b.maxX); }
        if (orb.y < b.minY || orb.y > b.maxY) { orb.vy *= -0.32; orb.y = clamp(orb.y, b.minY, b.maxY); }
        place(orb.x, orb.y);
        speed = Math.sqrt(orb.vx * orb.vx + orb.vy * orb.vy);
      } else if (orb.spring) {
        /* زنبرك مخمّد ناحية أقرب حرف */
        var targetX = orb.x + SIZE / 2 < vw() / 2 ? b.minX : b.maxX;
        var targetY = clamp(orb.y, b.minY, b.maxY);
        var k = 140, c = 2 * Math.sqrt(k) * 0.95;
        orb.vx += (k * (targetX - orb.x) - c * orb.vx) * dt;
        orb.vy += (k * (targetY - orb.y) - c * orb.vy) * dt;
        orb.x += orb.vx * dt; orb.y += orb.vy * dt;
        place(orb.x, orb.y);
        if (Math.abs(targetX - orb.x) < 1.2 && Math.abs(orb.vx) < 12) {
          place(targetX, targetY); orb.vx = orb.vy = 0; orb.spring = false;
          settleAndPark(); savePos();
        }
      }
    }

    /* ميل الكورة: من السحب، أو الجيروسكوب، أو الواي المايل وقت السكون */
    var thx = 0, thy = 0;
    if (orb.drag) {
      thx = clamp(-orb.vy * 0.02, -MAX_ORB, MAX_ORB);
      thy = clamp(orb.vx * 0.02, -MAX_ORB, MAX_ORB);
    } else if (speed > 40) {
      thx = clamp(-orb.vy * 0.012, -MAX_ORB, MAX_ORB);
      thy = clamp(orb.vx * 0.012, -MAX_ORB, MAX_ORB);
    } else {
      thx = gx + Math.sin(now * 0.00085) * 2;          /* تنفّس ±٢ درجة */
      thy = gy + Math.sin(now * 0.00112 + 1.3) * 2;
    }
    if (allowed()) {
      hx = lerp(hx, thx, 0.18);
      hy = lerp(hy, thy, 0.18);
    } else { hx = 0; hy = 0; }

    /* سحق بسيط في اتجاه الحركة، ٦٪ كحد أقصى */
    var sq = Math.min(0.06, speed / 2200);
    var nx = speed ? Math.abs(orb.vx) / speed : 0;
    var ny = speed ? Math.abs(orb.vy) / speed : 0;
    var sx = 1, sy = 1;
    if (nx >= ny) { sx = 1 + sq * nx; sy = 1 - sq * nx; }
    else { sx = 1 - sq * ny; sy = 1 + sq * ny; }

    /* طفو ٢ بكسل وقت السكون، وظل التلامس بيبعد ويلين مع الطفو */
    var idle = !orb.drag && speed < 40;
    var fl = allowed() && idle ? -Math.sin(now * 0.0009) * 2 : 0;

    tiltEl.style.setProperty('--fg-hx', hx.toFixed(2) + 'deg');
    tiltEl.style.setProperty('--fg-hy', hy.toFixed(2) + 'deg');
    tiltEl.style.setProperty('--fg-sx', sx.toFixed(3));
    tiltEl.style.setProperty('--fg-sy', sy.toFixed(3));
    tiltEl.style.setProperty('--fg-float', fl.toFixed(2) + 'px');

    /* النور على الجسم بيتحرك ضد الميل */
    var lx = clamp(-hy * 0.9, -7, 7);
    var ly = clamp(-hx * 0.9, -6, 6);
    dock.style.setProperty('--fg-lsx', lx.toFixed(2) + 'px');
    dock.style.setProperty('--fg-lsy', ly.toFixed(2) + 'px');
    var lift = Math.abs(fl);
    dock.style.setProperty('--fg-shadow-y', (lift * 1.4).toFixed(2) + 'px');
    dock.style.setProperty('--fg-shadow-s', (1 - lift * 0.09).toFixed(3));
    dock.style.setProperty('--fg-shadow-o', (0.55 - lift * 0.09).toFixed(3));

    /* النور العام على الصفحة */
    if (light.dirty) {
      light.dirty = false;
      var shx = (light.x - 0.5) * 260, shy = (light.y - 0.4) * 260;
      root.style.setProperty('--fg-shx', shx.toFixed(0) + 'px');
      root.style.setProperty('--fg-shy', shy.toFixed(0) + 'px');
      root.style.setProperty('--fg-lit-k', (1 - Math.abs(light.x - 0.5) * 2).toFixed(2));
    }
    requestAnimationFrame(loop);
  }
  if (dock && tiltEl) requestAnimationFrame(loop);

  /* ───────────── النور الواحد بيتبع الصباع ───────────── */
  function moveLight(x, y) {
    light.x = clamp(x / vw(), 0, 1);
    light.y = clamp(y / vh(), 0, 1);
    light.dirty = true;
  }
  if (dock && window.matchMedia && window.matchMedia('(max-width:900px)').matches) {
    document.addEventListener('pointermove', function (e) { moveLight(e.clientX, e.clientY); }, { passive: true });
    document.addEventListener('touchmove', function (e) {
      if (e.touches && e.touches[0]) moveLight(e.touches[0].clientX, e.touches[0].clientY);
    }, { passive: true });
    /* لو مفيش لمس، النور بيهدى ويدور ببطء */
    if (allowed()) {
      var drift = 0;
      setInterval(function () {
        drift += 0.012;
        moveLight(vw() * (0.5 + Math.sin(drift) * 0.28), vh() * (0.34 + Math.cos(drift * 0.8) * 0.12));
      }, 260);
    }
  }

  /* ───────────── أرقام بتعد ───────────── */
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
    var dur = 600, t0c = 0;
    function step(t) {
      if (!t0c) t0c = t;
      var p = Math.min(1, (t - t0c) / dur);
      var e = 1 - Math.pow(1 - p, 3);
      el.textContent = pre + Math.round(target * e) + post;
      if (p < 1) requestAnimationFrame(step);
      else el.textContent = pre + target + post;
    }
    requestAnimationFrame(step);
  }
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

  var vhNow = window.innerHeight || 800;
  cards.forEach(function (c) {
    c.classList.add('fg-depth');
    if (c.getBoundingClientRect().top > vhNow * 0.92) {
      c.classList.add('fg-enter');
      io && io.observe(c);
    }
  });

  /* ───────────── عمق مع السكرول ───────────── */
  var ticking = false;
  var heroParallax = document.querySelector('.hero');
  function depth() {
    var h = window.innerHeight || 800;
    var y = window.pageYOffset || 0;
    root.style.setProperty('--fg-scroll', clamp(y * -0.06, -34, 34).toFixed(1) + 'px');
    if (heroParallax) heroParallax.style.setProperty('--fg-py', clamp(y * 0.045, -30, 30).toFixed(1) + 'px');
    for (var i = 0; i < cards.length; i++) {
      var c = cards[i];
      var r = c.getBoundingClientRect();
      if (r.bottom < -120 || r.top > h + 120) continue;
      var p = clamp((h - r.top) / (h * 0.85), 0, 1);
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

  /* ───────────── ميل الهيرو (ديوراما) ───────────── */
  var hero = document.querySelector('.hero');
  var orientArmed = false;
  function onOrient(e) {
    if (e.beta == null && e.gamma == null) return;
    if (onOrient.b == null && e.beta != null) { onOrient.b = e.beta; onOrient.g = e.gamma || 0; }
    var db = (e.beta || 0) - onOrient.b;
    var dg = (e.gamma || 0) - onOrient.g;
    gx = clamp(db * 0.28, -MAX_ORB, MAX_ORB);
    gy = clamp(dg * 0.28, -MAX_ORB, MAX_ORB);
  }
  function armOrientation() {
    if (orientArmed || !window.DeviceOrientationEvent) return;
    orientArmed = true;
    if (typeof window.DeviceOrientationEvent.requestPermission === 'function') {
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

  /* الكروت ثابتة: مفيش أي ميل بالصباع ولا بالإصبع */

  /* ───────────── تشغيل/إيقاف حسب تقليل الحركة ───────────── */
  function sync() {
    var on = allowed();
    root.classList.toggle('fg-3d', on);
    root.classList.toggle('fg-lit', on);
    if (!on) {
      cards.forEach(function (c) {
        c.style.removeProperty('--fg-z');
        c.style.removeProperty('--fg-s');
        c.style.removeProperty('--fg-y');
        c.classList.add('fg-enter-in');
      });
      root.style.setProperty('--fg-scroll', '0px');
      if (dock) { dock.style.setProperty('--fg-lsx', '0px'); dock.style.setProperty('--fg-lsy', '0px'); }
    }
  }

  sync();
  if (mq && mq.addEventListener) mq.addEventListener('change', sync);
  else if (mq && mq.addListener) mq.addListener(sync);
  if (window.MutationObserver) {
    new MutationObserver(sync).observe(root, { attributes: true, attributeFilter: ['class'] });
  }

  window.addEventListener('scroll', onScroll, { passive: true });
  window.addEventListener('resize', function () { syncSize(); vhNow = window.innerHeight || 800; onScroll(); }, { passive: true });
  if (allowed()) requestAnimationFrame(depth);
})();
