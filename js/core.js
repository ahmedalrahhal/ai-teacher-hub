/* ═══ الأساس: حالة، نداءات، تنقل، حساب، تفضيلات ═══ */
(function () {
  'use strict';

  var ATH = window.ATH = window.ATH || {};
  var $ = function (sel, root) { return (root || document).querySelector(sel); };
  var $$ = function (sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); };

  var state = ATH.state = {
    user: null,
    view: 'chat',
    threadId: null,
    turns: [],
    mode: 'explain',
    image: null,
    grade: '',
    subject: '',
    lesson: null,
    lbScope: 'global',
    orgTab: 'school',
    plan: null,
    a11y: {},
    busy: false,
    threads: []
  };

  var AR_NUM = ['صفر', 'واحد', 'اتنين', 'تلاتة', 'أربعة', 'خمسة', 'ستة', 'سبعة', 'تمانية', 'تسعة', 'عشرة'];

  ATH.$ = $;
  ATH.$$ = $$;
  ATH.el = function (tag, attrs, html) {
    var node = document.createElement(tag);
    if (attrs) Object.keys(attrs).forEach(function (k) {
      if (k === 'class') node.className = attrs[k];
      else if (k === 'text') node.textContent = attrs[k];
      else if (k.indexOf('on') === 0) node.addEventListener(k.slice(2), attrs[k]);
      else if (attrs[k] != null) node.setAttribute(k, attrs[k]);
    });
    if (html != null) node.innerHTML = html;
    return node;
  };

  ATH.arCount = function (n, forms) {
    n = Number(n) || 0;
    if (n === 0) return 'مفيش';
    if (n === 1) return forms[0];
    if (n === 2) return forms[1];
    if (n >= 3 && n <= 10) return n + ' ' + forms[2];
    return n + ' ' + forms[3];
  };

  ATH.relative = function (sqliteUtc) {
    if (!sqliteUtc) return '';
    var t = Date.parse(String(sqliteUtc).replace(' ', 'T') + (/[zZ]|[+-]\d\d:?\d\d$/.test(String(sqliteUtc)) ? '' : 'Z'));
    if (!t) return '';
    var diff = Math.round((Date.now() - t) / 60000);
    if (diff < 1) return 'الآن';
    if (diff < 60) return 'قبل ' + ATH.arCount(diff, ['دقيقة', 'دقيقتين', 'دقايق', 'دقيقة']);
    if (diff < 1440) { var h = Math.round(diff / 60); return 'قبل ' + ATH.arCount(h, ['ساعة', 'ساعتين', 'ساعات', 'ساعة']); }
    var d = Math.round(diff / 1440);
    if (d < 30) return 'قبل ' + ATH.arCount(d, ['يوم', 'يومين', 'أيام', 'يوم']);
    return new Date(t).toLocaleDateString('ar-EG', { day: 'numeric', month: 'long' });
  };

  /* ── نداءات ── */
  ATH.api = function (path, opts) {
    opts = opts || {};
    var init = {
      method: opts.method || 'GET',
      credentials: 'same-origin',
      headers: { 'Content-Type': 'application/json' }
    };
    if (opts.body !== undefined) init.body = JSON.stringify(opts.body);
    return fetch(path, init).then(function (res) {
      return res.json().catch(function () { return {}; }).then(function (data) {
        if (!res.ok) {
          var err = new Error(data && data.error ? data.error : 'حصل خطأ، جرّب تاني');
          err.status = res.status;
          err.data = data;
          throw err;
        }
        return data;
      });
    }).catch(function (err) {
      /* fetch نفسه بيفشل من غير رد (النت واقف أو السيرفر مش موجود)، وساعتها
         رسالة المتصفح إنجليزي ("Failed to fetch"). بنحوّلها لعربي هنا مرة واحدة
         بدل ما كل شاشة تعرض نص إنجليزي. */
      if (err && err.status) throw err;
      var e = new Error(navigator.onLine === false
        ? 'مفيش نت دلوقتي. جرّب تاني أول ما الاتصال يرجع.'
        : 'مش قادر أوصل للسيرفر. جرّب تاني بعد شوية.');
      e.network = true;
      throw e;
    });
  };

  /* ── إعلان وتنبيه ── */
  var live = $('#a11yLive');
  ATH.announce = function (text) {
    if (!live || !text) return;
    live.textContent = '';
    setTimeout(function () { live.textContent = text; }, 60);
  };

  var toastEl = $('#toast');
  var toastTimer = null;
  ATH.toast = function (msg, kind) {
    if (!toastEl) return;
    toastEl.textContent = msg;
    toastEl.className = 'toast is-on' + (kind === 'error' ? ' is-err' : kind === 'ok' ? ' is-ok' : '');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { toastEl.className = 'toast'; }, 3600);
  };

  /* ── تفضيلات الوصول: محلية + على الحساب ── */
  var A11Y_KEY = 'ath-a11y-v1';
  var A11Y_BOOLS = ['contrast', 'reduceMotion', 'ruler', 'autoRead', 'boldText', 'bigTargets', 'underline'];

  ATH.applyA11y = function () {
    var a = state.a11y || {};
    var root = document.documentElement;
    root.classList.toggle('a11y-contrast', !!a.contrast);
    root.classList.toggle('a11y-reduce-motion', !!a.reduceMotion);
    root.classList.toggle('a11y-ruler-on', !!a.ruler);
    root.classList.toggle('a11y-underline', !!a.underline);
    root.classList.toggle('a11y-bold', !!a.boldText);
    root.setAttribute('data-fontlevel', String(a.fontLevel || 0));
  };

  ATH.loadA11y = function () {
    var local = {};
    try { local = JSON.parse(localStorage.getItem(A11Y_KEY) || '{}') || {}; } catch (e) {}
    state.a11y = local;
    ATH.applyA11y();
    return ATH.api('/api/settings').then(function (data) {
      if (data && data.a11y) {
        state.a11y = Object.assign({}, state.a11y, data.a11y);
        ATH.applyA11y();
      }
    }).catch(function () {});
  };

  ATH.saveA11y = function (patch) {
    state.a11y = Object.assign({}, state.a11y, patch);
    ATH.applyA11y();
    try { localStorage.setItem(A11Y_KEY, JSON.stringify(state.a11y)); } catch (e) {}
    if (state.user) {
      var body = { a11y: {} };
      A11Y_BOOLS.forEach(function (k) { body.a11y[k] = !!state.a11y[k]; });
      body.a11y.fontLevel = Number(state.a11y.fontLevel) || 0;
      ATH.api('/api/settings', { method: 'PUT', body: body }).catch(function () {});
    }
  };

  /* ── التنقل ── */
  var VIEW_TITLES = {
    chat: 'المحادثة', plan: 'خطتي', dash: 'لوحتي', leaderboard: 'الصدارة',
    lessons: 'الدروس', org: 'لوحات المدرسة', settings: 'الإعدادات'
  };

  ATH.showSite = function () {
    $('#site').hidden = false;
    $('#app').classList.remove('is-on');
    document.body.classList.remove('in-app');
    document.title = 'AI Teacher Hub — مدرّسك الذكي في كل المواد العلمية';
    window.scrollTo({ top: 0, behavior: 'auto' });
  };

  ATH.showApp = function () {
    $('#site').hidden = true;
    $('#app').classList.add('is-on');
    document.body.classList.add('in-app');
  };

  ATH.go = function (view, opts) {
    /* «المزيد» مش شاشة في .view، هو شيت — لازم يتفحص قبل تحويل أي view مش معروف
       لـ«المحادثة»، وإلا بيتحوّل لـchat والشيت ما بيفتحش خالص. */
    if (view === 'more') { ATH.openMoreSheet(); return; }
    if (!VIEW_TITLES[view]) view = 'chat';
    state.view = view;
    ATH.showApp();
    $$('.view').forEach(function (v) { v.classList.toggle('is-on', v.id === 'view-' + view); });
    $$('.nav-item[data-view]').forEach(function (b) { b.classList.toggle('is-on', b.dataset.view === view); });
    $$('.mnav-btn[data-view]').forEach(function (b) { b.classList.toggle('is-on', b.dataset.view === view); });
    var title = VIEW_TITLES[view];
    $('#appbarTitle').textContent = title;
    document.title = title + ' — AI Teacher Hub';
    var hash = '#/app/' + view;
    if (location.hash !== hash) history.replaceState(null, '', hash);
    var run = ATH.views && ATH.views[view];
    if (run) { try { run(opts); } catch (e) { console.error(e); } }
    if (view === 'chat') ATH.loadKatex();
    try { document.dispatchEvent(new CustomEvent('ath:view', { detail: view })); } catch (e) {}
  };

  /* KaTeX 78KB مش لازمة أول ما الصفحة تفتح. كانت script في index.html، يعني كل
     زائر للصفحة التعريفية كان بينزّلها قبل ما يشوف حاجة. بقت بتتحمّل لما الصفحة
     تهدى أو أول ما المحادثة تفتح. لو ما وصلتش، format.js بيرجع لنص عادي. */
  var katexState = 0;
  ATH.loadKatex = function () {
    if (katexState) return;
    katexState = 1;
    var s = document.createElement('script');
    s.src = '/vendor/katex/katex.min.js';
    s.async = true;
    s.onload = function () { katexState = 2; };
    s.onerror = function () { katexState = 0; };
    document.head.appendChild(s);
  };

  /* ── شيت «المزيد»: وجهات التطبيق اللي مش في التاب بار ── */
  var moreSheet = null;
  var MORE_ITEMS = [
    ['lessons', 'ic-book', 'مكتبة الدروس', 'كل الدروس والتمارين'],
    ['org', 'ic-school', 'لوحات المدرسة', 'متابعة الفصل والمدرسة'],
    ['settings', 'ic-settings', 'الإعدادات', 'حسابك وشكل الموقع'],
    ['/accessibility', 'ic-a11y', 'سهولة الوصول', 'خط أكبر، تباين، وقارئ شاشة']
  ];

  function buildMoreSheet() {
    var wrap = ATH.el('div', { class: 'sheet', id: 'moreSheet', role: 'presentation' });
    wrap.hidden = true;
    wrap.innerHTML =
      '<div class="sheet-card" role="dialog" aria-modal="true" aria-labelledby="moreSheetTitle">' +
        '<span class="sheet-grip" aria-hidden="true"></span>' +
        '<div class="sheet-head">' +
          '<h2 class="sheet-title" id="moreSheetTitle">المزيد</h2>' +
          '<button class="btn-icon sheet-x" type="button" aria-label="إغلاق">' +
            '<svg class="ico" aria-hidden="true"><use href="#ic-close"/></svg></button>' +
        '</div>' +
        '<div class="sheet-body" id="moreSheetBody"></div>' +
      '</div>';
    document.body.appendChild(wrap);
    wrap.addEventListener('click', function (e) { if (e.target === wrap) ATH.closeMoreSheet(); });
    wrap.querySelector('.sheet-x').addEventListener('click', function () { ATH.closeMoreSheet(); });
    wrap.addEventListener('keydown', function (e) {
      if (e.key !== 'Tab') return;
      var f = wrap.querySelectorAll('button, a[href]');
      if (!f.length) return;
      var first = f[0], last = f[f.length - 1];
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    });
    return wrap;
  }

  function sheetItem(view, icon, label, sub) {
    var b = ATH.el('button', { class: 'sheet-item', type: 'button' });
    b.innerHTML =
      '<span class="sheet-ico"><svg class="ico" aria-hidden="true"><use href="#' + icon + '"/></svg></span>' +
      '<span class="sheet-txt"><b>' + label + '</b><i>' + sub + '</i></span>';
    b.addEventListener('click', function () {
      ATH.closeMoreSheet({ keepHistory: true, silent: true });
      if (view.charAt(0) === '/') location.href = view;
      else ATH.go(view);
    });
    return b;
  }

  function sheetRow(icon, label, onClick) {
    var b = ATH.el('button', { class: 'sheet-row', type: 'button' });
    b.innerHTML = '<svg class="ico" aria-hidden="true"><use href="#' + icon + '"/></svg> ' + label;
    b.addEventListener('click', onClick);
    return b;
  }

  ATH.openMoreSheet = function (opts) {
    opts = opts || {};
    if (!moreSheet) moreSheet = buildMoreSheet();
    var body = moreSheet.querySelector('#moreSheetBody');
    body.innerHTML = '';

    var grid = ATH.el('div', { class: 'sheet-grid' });
    MORE_ITEMS.forEach(function (it) { grid.appendChild(sheetItem(it[0], it[1], it[2], it[3])); });
    body.appendChild(grid);

    var foot = ATH.el('div', { class: 'sheet-foot' });
    if (state.user) {
      foot.appendChild(sheetRow('ic-door', 'تسجيل الخروج', function () {
        ATH.closeMoreSheet({ keepHistory: true, silent: true });
        ATH.logout();
      }));
    } else {
      foot.appendChild(sheetRow('ic-lock', 'تسجيل الدخول', function () {
        ATH.closeMoreSheet({ keepHistory: true, silent: true });
        ATH.openAuth('login');
      }));
    }
    foot.appendChild(sheetRow('ic-globe', 'الصفحة الرئيسية', function () {
      ATH.closeMoreSheet({ keepHistory: true, silent: true });
      ATH.showSite();
    }));
    body.appendChild(foot);
    body.scrollTop = 0;

    /* التاب يبان مختار طول ما الشيت مفتوح، ونرجّعه لشاشته الحقيقية عند الإغلاق */
    $$('.mnav-btn[data-view]').forEach(function (b) { b.classList.toggle('is-on', b.dataset.view === 'more'); });
    if (!opts.fromRoute && location.hash !== '#/app/more') {
      try { history.pushState({ more: 1 }, '', '#/app/more'); } catch (e) {}
    }
    document.body.classList.add('sheet-open');
    moreSheet.hidden = false;
    requestAnimationFrame(function () { moreSheet.classList.add('is-on'); });
    var x = moreSheet.querySelector('.sheet-x');
    if (x) x.focus({ preventScroll: true });
  };

  ATH.closeMoreSheet = function (opts) {
    opts = opts || {};
    if (!moreSheet || moreSheet.hidden) return;
    moreSheet.classList.remove('is-on');
    document.body.classList.remove('sheet-open');
    moreSheet.hidden = true;
    var v = state.view || 'chat';
    $$('.mnav-btn[data-view]').forEach(function (b) { b.classList.toggle('is-on', b.dataset.view === v); });
    if (!opts.keepHistory && location.hash === '#/app/more') {
      /* replaceState بدل history.back عشان الشاشة اللي ورا الشيت متتعملش رندر تاني */
      try { history.replaceState(null, '', '#/app/' + v); } catch (e) {}
    }
    if (!opts.silent) {
      var tab = $('.mnav-btn[data-view="more"]');
      if (tab) tab.focus({ preventScroll: true });
    }
  };

  ATH.closeMenus = function () {
    $$('.menu').forEach(function (m) { m.hidden = true; });
  };

  ATH.openMenuAt = function (menu, anchor) {
    ATH.closeMenus();
    if (!anchor) return;
    menu.hidden = false;
    var r = anchor.getBoundingClientRect();
    var w = menu.offsetWidth || 220;
    var h = menu.offsetHeight || 0;
    var left = Math.min(window.innerWidth - w - 12, Math.max(12, r.left));
    var top = r.bottom + 8;
    if (top + h > window.innerHeight - 12) top = Math.max(12, r.top - h - 8);
    menu.style.left = left + 'px';
    menu.style.top = top + 'px';
    menu.style.position = 'fixed';
  };

  /* ── الحساب ── */
  var ROLE_LABELS = { student: 'طالب', parent: 'ولي أمر', school_admin: 'مسؤول مدرسة', teacher: 'معلم', ministry: 'الوزارة' };
  ATH.roleLabel = function (role) { return ROLE_LABELS[role] || 'حساب'; };

  ATH.renderUser = function () {
    var u = state.user;
    var name = u ? (u.full_name || 'حسابي') : 'زائر';
    var avatar = $('#userAvatar');
    var userName = $('#userName');
    var userRole = $('#userRole');
    if (avatar) avatar.textContent = u ? String(name).trim().charAt(0) : '؟';
    if (userName) userName.textContent = name;
    if (userRole) userRole.textContent = u ? ATH.roleLabel(u.role) : 'سجّل دخولك تحفظ شغلك';
    var appbarUser = $('#appbarUser');
    if (appbarUser) appbarUser.setAttribute('aria-label', u ? 'الحساب: ' + name : 'تسجيل الدخول');
  };

  ATH.checkSession = function () {
    return ATH.api('/api/auth/me').then(function (data) {
      state.user = data.user || null;
      ATH.renderUser();
      return state.user;
    }).catch(function () {
      state.user = null;
      ATH.renderUser();
      return null;
    });
  };

  ATH.openAuth = function (tab) {
    var d = $('#authDialog');
    if (!d) return;
    d.hidden = false;
    requestAnimationFrame(function () { d.classList.add('is-on'); });
    ATH.authTab(tab || 'login');
    setTimeout(function () {
      var f = tab === 'register' ? $('#regName') : $('#loginEmail');
      if (f) f.focus();
    }, 60);
  };

  ATH.closeAuth = function () {
    var d = $('#authDialog');
    if (!d) return;
    d.classList.remove('is-on');
    setTimeout(function () { d.hidden = true; }, 200);
  };

  ATH.authTab = function (tab) {
    $$('[data-authtab]').forEach(function (b) { b.classList.toggle('is-on', b.dataset.authtab === tab); });
    $('#loginForm').hidden = tab !== 'login';
    $('#registerForm').hidden = tab !== 'register';
    $('#authTitle').textContent = tab === 'login' ? 'أهلاً بيك تاني' : 'حساب جديد في دقيقة';
  };

  ATH.logout = function () {
    ATH.api('/api/auth/logout', { method: 'POST' }).catch(function () {});
    state.user = null;
    state.threads = [];
    state.threadId = null;
    state.turns = [];
    ATH.renderUser();
    ATH.closeMenus();
    ATH.toast('خرجت من حسابك');
    if (ATH.renderThreadList) ATH.renderThreadList();
    ATH.go('chat');
  };

  ATH.openUserMenu = function (anchor) {
    var menu = $('#userMenu');
    menu.innerHTML = '';
    var u = state.user;
    if (u) {
      var head = ATH.el('div', { class: 'nav-label' });
      head.textContent = (u.full_name || '') + ' · ' + ATH.roleLabel(u.role);
      menu.appendChild(head);
      [['dash', 'ic-dash', 'لوحتي'], ['settings', 'ic-settings', 'الإعدادات']].forEach(function (it) {
        var b = ATH.el('button', { type: 'button' });
        b.innerHTML = '<svg class="ico" aria-hidden="true"><use href="#' + it[1] + '"/></svg> ' + it[2];
        b.addEventListener('click', function () { ATH.closeMenus(); ATH.go(it[0]); });
        menu.appendChild(b);
      });
      var out = ATH.el('button', { type: 'button' });
      out.innerHTML = '<svg class="ico" aria-hidden="true"><use href="#ic-door"/></svg> تسجيل الخروج';
      out.addEventListener('click', ATH.logout);
      menu.appendChild(out);
    } else {
      var b1 = ATH.el('button', { type: 'button' });
      b1.innerHTML = '<svg class="ico" aria-hidden="true"><use href="#ic-lock"/></svg> تسجيل الدخول';
      b1.addEventListener('click', function () { ATH.closeMenus(); ATH.openAuth('login'); });
      menu.appendChild(b1);
      var b2 = ATH.el('button', { type: 'button' });
      b2.innerHTML = '<svg class="ico" aria-hidden="true"><use href="#ic-plus"/></svg> حساب جديد';
      b2.addEventListener('click', function () { ATH.closeMenus(); ATH.openAuth('register'); });
      menu.appendChild(b2);
    }
    ATH.openMenuAt(menu, anchor);
  };

  ATH.views = ATH.views || {};
})();
