/* ═══ الإقلاع: تنقل، حساب، صفحة تعريفية، دوك ═══ */
(function () {
  'use strict';
  var ATH = window.ATH;
  var $ = ATH.$, $$ = ATH.$$;
  var st = ATH.state;
  var esc = function (s) { return window.ATH.fmt.escapeHtml(String(s == null ? '' : s)); };
  var GRADE_AR = ['', 'الأول الابتدائي', 'الثاني الابتدائي', 'الثالث الابتدائي', 'الرابع الابتدائي', 'الخامس الابتدائي', 'السادس الابتدائي',
    'الأول الإعدادي', 'الثاني الإعدادي', 'الثالث الإعدادي', 'الأول الثانوي', 'الثاني الثانوي', 'الثالث الثانوي'];

  function enterApp(view) {
    ATH.go(view || 'chat');
    if (!st.threads.length && st.user) ATH.refreshThreadList();
  }

  /* ── التنقل ── */
  function wireNav() {
    $$('[data-view]').forEach(function (b) {
      b.addEventListener('click', function () { enterApp(b.dataset.view); });
    });
    $$('[data-goto-site]').forEach(function (a) {
      a.addEventListener('click', function (e) {
        e.preventDefault();
        history.replaceState(null, '', location.pathname + '#top');
        ATH.showSite();
      });
    });
    $('#newThreadBtn').addEventListener('click', function () { ATH.newThread(); });
    $('#appbarNew').addEventListener('click', function () { ATH.newThread(); });
    $('#userChip').addEventListener('click', function (e) { ATH.openUserMenu(e.currentTarget); });
    $('#appbarUser').addEventListener('click', function (e) { ATH.openUserMenu(e.currentTarget); });

    document.addEventListener('click', function (e) {
      if (!e.target.closest('#userMenu') && !e.target.closest('#userChip') && !e.target.closest('#appbarUser') && !e.target.closest('.mnav-btn')) {
        ATH.closeMenus();
      }
    });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') { ATH.closeMoreSheet(); ATH.closeMenus(); ATH.closeAuth(); }
    });
  }

  /* ── الصفحة التعريفية ── */
  function wireSite() {
    var header = $('#siteHeader');
    var onScroll = function () {
      header.classList.toggle('is-stuck', window.scrollY > 8);
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    onScroll();

    $('#navToggle').addEventListener('click', function () {
      var open = header.classList.toggle('is-open');
      $('#navToggle').setAttribute('aria-expanded', open ? 'true' : 'false');
    });
    $$('#siteNav a').forEach(function (a) {
      a.addEventListener('click', function () { header.classList.remove('is-open'); $('#navToggle').setAttribute('aria-expanded', 'false'); });
    });

    ['siteStartBtn', 'heroStart', 'ctaStart'].forEach(function (id) {
      var b = document.getElementById(id);
      if (b) b.addEventListener('click', function () { enterApp('chat'); });
    });
    var login = $('#siteLoginBtn');
    if (login) login.addEventListener('click', function () { ATH.openAuth('login'); });
    $$('[data-open-auth]').forEach(function (b) {
      b.addEventListener('click', function () { ATH.openAuth(b.dataset.openAuth); });
    });
  }

  /* ── نافذة الحساب ── */
  function wireAuth() {
    $('#authClose').addEventListener('click', ATH.closeAuth);
    $('#authDialog').addEventListener('click', function (e) { if (e.target.id === 'authDialog') ATH.closeAuth(); });
    $$('[data-authtab]').forEach(function (b) {
      b.addEventListener('click', function () { ATH.authTab(b.dataset.authtab); });
    });

    var gradeSel = $('#regGrade');
    gradeSel.innerHTML = GRADE_AR.slice(1).map(function (g, i) { return '<option value="' + (i + 1) + '">' + g + '</option>'; }).join('');

    $('#regRole').addEventListener('change', function () {
      var role = $('#regRole').value;
      $('#regGradeWrap').hidden = role !== 'student';
      $('#regSchoolWrap').hidden = role !== 'school_admin';
    });

    function showErr(id, msg) {
      var el = document.getElementById(id);
      el.textContent = msg;
      el.classList.add('is-on');
    }
    function clearErr(id) { document.getElementById(id).classList.remove('is-on'); }

    $('#loginForm').addEventListener('submit', function (e) {
      e.preventDefault();
      clearErr('loginError');
      var btn = $('#loginSubmit');
      btn.disabled = true; btn.textContent = 'بيدخل…';
      ATH.api('/api/auth/login', {
        method: 'POST',
        body: { email: $('#loginEmail').value.trim(), password: $('#loginPassword').value }
      }).then(function (d) {
        st.user = d.user;
        ATH.renderUser();
        ATH.closeAuth();
        ATH.toast('أهلاً بيك ' + (d.user.full_name || '').split(' ')[0], 'ok');
        afterAuth();
      }).catch(function (err) {
        showErr('loginError', err.message || 'مش قادر أدخلك');
      }).then(function () {
        btn.disabled = false; btn.textContent = 'دخول';
      });
    });

    $('#registerForm').addEventListener('submit', function (e) {
      e.preventDefault();
      clearErr('registerError');
      var role = $('#regRole').value;
      var btn = $('#registerSubmit');
      btn.disabled = true; btn.textContent = 'بيعمل الحساب…';
      var body = {
        full_name: $('#regName').value.trim(),
        email: $('#regEmail').value.trim(),
        password: $('#regPassword').value,
        role: role
      };
      if (role === 'student') body.grade = $('#regGrade').value;
      if (role === 'school_admin') body.school_name = $('#regSchoolName').value.trim();
      ATH.api('/api/auth/register', { method: 'POST', body: body }).then(function (d) {
        st.user = d.user;
        ATH.renderUser();
        ATH.closeAuth();
        ATH.toast('الحساب اتعمل، أهلاً بيك', 'ok');
        afterAuth();
      }).catch(function (err) {
        showErr('registerError', err.message || 'مش قادر أعمل الحساب');
      }).then(function () {
        btn.disabled = false; btn.textContent = 'إنشاء الحساب';
      });
    });
  }

  function afterAuth() {
    if (st.threadId) {
      ATH.api('/api/thread/claim', { method: 'POST', body: { thread_id: st.threadId } }).catch(function () {});
    }
    ATH.refreshThreadList();
    if (st.user && st.user.role === 'student') ATH.api('/api/streak/migrate', { method: 'POST', body: {} }).catch(function () {});
    if (st.view === 'dash' || st.view === 'leaderboard' || st.view === 'org') ATH.go(st.view);
  }

  /* ── الدوك: أدوات سريعة ── */
  function wireDock() {
    var list = $('#fgDockList');
    if (!list) return;
    list.addEventListener('click', function (e) {
      var item = e.target.closest('.fg-dock-item');
      if (!item) return;
      var kind = item.getAttribute('data-fg');
      if (kind === 'voice') { ATH.showApp(); $('#voiceOpenBtn').click(); }
      else if (kind === 'ask') {
        ATH.showApp(); ATH.go('chat');
        setTimeout(function () { $('#chatInput').focus(); }, 120);
      } else if (kind === 'help') { location.href = '/accessibility'; }
    });
  }

  /* ── الراوتر ── */
  function route() {
    var hash = location.hash || '';
    var m = hash.match(/^#\/app\/([a-z]+)/);
    if (m && m[1] === 'more') {
      if (!document.querySelector('.view.is-on')) ATH.go('chat');
      else ATH.showApp();
      ATH.openMoreSheet({ fromRoute: true });
      return;
    }
    /* أي هاش تاني معناه إن الشيت لازم يتقفل (زرار الرجوع في الموبايل مثلًا) */
    ATH.closeMoreSheet({ keepHistory: true, silent: true });
    if (m) {
      ATH.go(m[1]);
      return;
    }
    ATH.showSite();
  }

  /* ── مفيش نت ──
     الشريط بيظهر بس لما المتصفح يقول إن الشبكة راحت، وبينزل لوحده أول ما ترجع.
     مفيش أي حاجة بتتعطّل: اللي مفتوح بيفضل شغال، والطلبات بتفشل بنفس رسايلها. */
  function wireOffline() {
    var bar = document.getElementById('offlineBar');
    if (!bar) return;
    var sync = function () {
      var off = navigator.onLine === false;
      bar.hidden = !off;
      document.documentElement.classList.toggle('is-offline', off);
    };
    window.addEventListener('online', sync);
    window.addEventListener('offline', sync);
    sync();
  }

  function boot() {
    ATH.loadA11y();
    ATH.initChat();
    ATH.initPlan();
    ATH.initDash();
    ATH.initOrg();
    ATH.initLessons();
    ATH.initVoice();
    wireNav();
    wireSite();
    wireAuth();
    wireDock();

    ATH.checkSession().then(function () {
      ATH.chatBoot();
      if (st.user) ATH.refreshThreadList();
    });

    wireOffline();
    window.addEventListener('hashchange', route);
    route();

    /* KaTeX بعد ما أول رسمة تخلص، مش قبلها */
    if (window.requestIdleCallback) requestIdleCallback(function () { ATH.loadKatex(); }, { timeout: 2500 });
    else setTimeout(function () { ATH.loadKatex(); }, 1600);
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
