/* ═══ لوحتي + الصدارة ═══ */
(function () {
  'use strict';
  var ATH = window.ATH;
  var $ = ATH.$, $$ = ATH.$$;
  var st = ATH.state;
  var fmt = function () { return window.ATH.fmt; };
  var esc = function (s) { return fmt().escapeHtml(String(s == null ? '' : s)); };

  var MODE_AR = { explain: 'شرح', summarize: 'تلخيص', questions: 'أسئلة', homework: 'واجب', quiz: 'اختبار', practice: 'تدريب', voice: 'صوتي' };
  var GRADE_AR = ['', 'الأول الابتدائي', 'الثاني الابتدائي', 'الثالث الابتدائي', 'الرابع الابتدائي', 'الخامس الابتدائي', 'السادس الابتدائي',
    'الأول الإعدادي', 'الثاني الإعدادي', 'الثالث الإعدادي', 'الأول الثانوي', 'الثاني الثانوي', 'الثالث الثانوي'];

  function locked(title, sub, cta, action, demoRole) {
    var box = ATH.el('div', { class: 'card card-pad center' });
    box.style.display = 'grid';
    box.style.gap = 'var(--s3)';
    box.style.justifyItems = 'center';
    box.innerHTML = '<span class="state-icon"><svg class="ico" aria-hidden="true"><use href="#ic-lock"/></svg></span>' +
      '<h2 style="font-size:1.1rem">' + esc(title) + '</h2>' +
      '<p style="color:var(--ink-3);font-size:var(--t-sm);max-width:42ch">' + esc(sub) + '</p>';
    var b = ATH.el('button', { class: 'btn btn-primary', type: 'button' });
    b.textContent = cta;
    b.addEventListener('click', action || function () { ATH.openAuth('login'); });
    box.appendChild(b);
    if (!st.user && ATH.startDemo) {
      var d = ATH.el('button', { class: 'btn btn-quiet', type: 'button' });
      d.textContent = 'شوفها ببيانات تجريبية';
      d.addEventListener('click', function () { ATH.startDemo(demoRole || 'student'); });
      box.appendChild(d);
    }
    return box;
  }

  function skeletonDash() {
    return '<div class="kpi-row">' + Array(4).fill('<div class="stat"><div class="skeleton sk-line w-40"></div><div class="skeleton sk-line w-80"></div></div>').join('') + '</div>';
  }

  /* ── لوحة الطالب ── */
  ATH.views.dash = function () {
    var host = $('#dashBody');
    if (!st.user) {
      $('#dashTitle').textContent = 'لوحتي';
      $('#dashSub').textContent = 'سجّل دخولك تشوف سلسلتك ونقاطك وخطتك.';
      host.innerHTML = '';
      host.appendChild(locked('سجّل دخولك عشان تشوف لوحتك',
        'تقدر تسأل من غير حساب، لكن السلسلة والنقاط والأوسمة محتاجة حساب عشان تتحفظ وتفتحها من أي جهاز.',
        'تسجيل الدخول', null, 'student'));
      return;
    }
    host.innerHTML = skeletonDash() + '<div class="card card-pad" style="margin-top:var(--s4)"><div class="skeleton sk-line w-60"></div><div class="skeleton sk-line w-80"></div><div class="skeleton sk-line w-40"></div></div>';

    var name = (st.user.full_name || '').split(' ')[0] || 'صديقي';
    $('#dashTitle').textContent = 'أهلاً ' + name;
    $('#dashSub').textContent = 'ده ملخص تقدّمك. كل سؤال بيقرّبك من الهدف.';

    Promise.all([
      ATH.api('/api/streak').catch(function () { return {}; }),
      ATH.api('/api/badges').catch(function () { return { badges: [] }; }),
      ATH.api('/api/activity').catch(function () { return { activity: [] }; }),
      ATH.api('/api/study-plan').catch(function () { return { plan: null }; }),
      st.user.role === 'student' ? ATH.api('/api/student/pending-requests').catch(function () { return { requests: [] }; }) : Promise.resolve({ requests: [] })
    ]).then(function (res) {
      var streak = res[0] || {}, badges = res[1] || {}, activity = res[2] || {}, plan = (res[3] || {}).plan, requests = (res[4] || {}).requests || [];
      host.innerHTML = '';

      var kpi = ATH.el('div', { class: 'kpi-row' });
      [
        [streak.currentStreak || 0, 'يوم متتالي'],
        [streak.longestStreak || 0, 'أطول سلسلة'],
        [streak.points || 0, 'نقطة'],
        [(badges.earnedCount || 0) + '/' + (badges.totalCount || 0), 'أوسمة']
      ].forEach(function (k) {
        var c = ATH.el('div', { class: 'stat' });
        c.innerHTML = '<span class="stat-num">' + esc(k[0]) + '</span><span class="stat-lbl">' + esc(k[1]) + '</span>';
        kpi.appendChild(c);
      });
      host.appendChild(kpi);

      if (!streak.didToday) {
        var cta = ATH.el('div', { class: 'card card-pad row', style: 'margin-top:var(--s4);justify-content:space-between;gap:var(--s3)' });
        cta.innerHTML = '<div><div class="setting-title">لسه ماسألتش النهاردة</div>' +
          '<div class="setting-desc">سؤال واحد بس بيحافظ على سلسلتك.</div></div>';
        var go = ATH.el('button', { class: 'btn btn-primary btn-sm', type: 'button' });
        go.textContent = 'اسأل دلوقتي';
        go.addEventListener('click', function () { ATH.go('chat'); });
        cta.appendChild(go);
        host.appendChild(cta);
      }

      if (requests.length) {
        var rq = ATH.el('div', { class: 'card', style: 'margin-top:var(--s4)' });
        rq.innerHTML = '<div class="card-head"><h2 class="card-title">طلبات متابعة من أولياء الأمور</h2></div><div class="card-body"><div class="list" id="reqList"></div></div>';
        host.appendChild(rq);
        var list = $('#reqList', rq);
        requests.forEach(function (r) {
          var row = ATH.el('div', { class: 'list-row' });
          row.innerHTML = '<div class="avatar">' + esc((r.parent_name || '؟').charAt(0)) + '</div>' +
            '<div class="grow"><div class="list-title">' + esc(r.parent_name || 'ولي أمر') + '</div>' +
            '<div class="list-sub">' + esc(r.parent_email || '') + '</div></div>';
          var ok = ATH.el('button', { class: 'btn btn-brand btn-sm', type: 'button' });
          ok.textContent = 'موافق';
          ok.addEventListener('click', function () {
            ATH.api('/api/student/respond-request', { method: 'POST', body: { link_id: r.link_id, approve: true } })
              .then(function () { ATH.toast('تم الربط', 'ok'); row.remove(); })
              .catch(function (e) { ATH.toast(e.message, 'error'); });
          });
          var no = ATH.el('button', { class: 'btn btn-ghost btn-sm', type: 'button' });
          no.textContent = 'رفض';
          no.addEventListener('click', function () {
            ATH.api('/api/student/respond-request', { method: 'POST', body: { link_id: r.link_id, approve: false } })
              .then(function () { row.remove(); })
              .catch(function (e) { ATH.toast(e.message, 'error'); });
          });
          row.appendChild(ok); row.appendChild(no);
          list.appendChild(row);
        });
      }

      var planCard = ATH.el('div', { class: 'card', style: 'margin-top:var(--s4)' });
      planCard.innerHTML = '<div class="card-head"><h2 class="card-title">خطتك الأسبوعية</h2></div><div class="card-body" id="planPrev"></div>';
      host.appendChild(planCard);
      var prev = $('#planPrev', planCard);
      if (plan && plan.days && plan.days.length) {
        prev.innerHTML = '<div class="list">' + plan.days.slice(0, 4).map(function (d) {
          var n = (d.blocks || []).length;
          return '<div class="list-row"><div class="grow"><div class="list-title">' + esc(d.day) + '</div>' +
            '<div class="list-sub">' + (n ? (d.blocks || []).map(function (b) { return esc(b.subject || ''); }).filter(Boolean).join(' · ') : 'راحة') + '</div></div>' +
            '<span class="list-num">' + n + '</span></div>';
        }).join('') + '</div>';
      } else {
        prev.innerHTML = '<p style="color:var(--ink-3);font-size:var(--t-sm)">مفيش خطة محفوظة بعد.</p>';
      }
      var planBtn = ATH.el('button', { class: 'btn btn-quiet btn-sm', type: 'button', style: 'margin-top:var(--s3)' });
      planBtn.textContent = plan ? 'افتح الخطة' : 'اعمل خطة';
      planBtn.addEventListener('click', function () { ATH.go('plan'); });
      prev.appendChild(planBtn);

      var act = ATH.el('div', { class: 'card', style: 'margin-top:var(--s4)' });
      act.innerHTML = '<div class="card-head"><h2 class="card-title">آخر نشاطك</h2></div><div class="card-body"><div class="list" id="actList"></div></div>';
      host.appendChild(act);
      var actList = $('#actList', act);
      var items = activity.activity || [];
      if (!items.length) actList.innerHTML = '<p style="color:var(--ink-3);font-size:var(--t-sm)">لسه مفيش نشاط. أول سؤال هيظهر هنا.</p>';
      items.slice(0, 8).forEach(function (a) {
        var row = ATH.el('div', { class: 'list-row' });
        row.innerHTML = '<span class="badge badge-brand">' + esc(MODE_AR[a.mode] || a.mode || 'نشاط') + '</span>' +
          '<div class="grow"><div class="list-title">' + esc(a.snippet || '—') + '</div></div>' +
          '<span class="list-sub">' + esc(ATH.relative(a.created_at)) + '</span>';
        actList.appendChild(row);
      });

      var bg = ATH.el('div', { class: 'card', style: 'margin-top:var(--s4)' });
      bg.innerHTML = '<div class="card-head"><h2 class="card-title">الأوسمة</h2></div><div class="card-body"><div class="badge-grid" id="badgeGrid"></div></div>';
      host.appendChild(bg);
      var grid = $('#badgeGrid', bg);
      (badges.badges || []).forEach(function (b) {
        var cell = ATH.el('div', { class: 'badge-cell' + (b.earned ? ' is-earned' : '') });
        cell.innerHTML = '<div class="badge-medal" aria-hidden="true"><svg class="ico"><use href="#ic-award"/></svg></div>' +
          '<div class="badge-name">' + esc(b.title) + '</div>' +
          '<div class="badge-desc">' + esc(b.earned ? 'اتفتح' : b.desc) + '</div>';
        grid.appendChild(cell);
      });
    }).catch(function (e) {
      host.innerHTML = '';
      var err = ATH.el('div', { class: 'card card-pad state state-err' });
      err.innerHTML = '<span class="state-icon"><svg class="ico" aria-hidden="true"><use href="#ic-warn"/></svg></span>' +
        '<div class="state-title">مش قادر أحمل لوحتك دلوقتي</div>' +
        '<div class="state-sub">' + esc(e.message || '') + '</div>';
      var retry = ATH.el('button', { class: 'btn btn-quiet btn-sm', type: 'button' });
      retry.textContent = 'جرّب تاني';
      retry.addEventListener('click', function () { ATH.views.dash(); });
      err.appendChild(retry);
      host.appendChild(err);
    });
  };

  /* ── الصدارة ── */
  ATH.views.leaderboard = function () {
    var host = $('#lbBody');
    $$('#lbScope .seg-btn').forEach(function (b) { b.classList.toggle('is-on', b.dataset.scope === st.lbScope); });
    if (!st.user) {
      host.innerHTML = '';
      host.appendChild(locked('سجّل دخولك تشوف ترتيبك', 'النقاط بتتحسب من نشاطك اليومي والاختبارات، والترتيب بيتحدّث مع كل سؤال.', 'تسجيل الدخول', null, 'student'));
      return;
    }
    host.innerHTML = '<div class="card card-pad"><div class="skeleton sk-line w-80"></div><div class="skeleton sk-line w-60"></div><div class="skeleton sk-line w-80"></div></div>';
    ATH.api('/api/leaderboard?scope=' + encodeURIComponent(st.lbScope)).then(function (d) {
      host.innerHTML = '';
      if (d.noSchool) {
        host.appendChild(locked('حسابك مش مربوط بمدرسة', 'اطلب من مسؤول المدرسة يضيفك، أو شوف ترتيبك على مستوى المنصة.', 'الترتيب العام', function () {
          st.lbScope = 'global';
          ATH.views.leaderboard();
        }));
        return;
      }
      var card = ATH.el('div', { class: 'card' });
      var head = ATH.el('div', { class: 'card-head' });
      head.innerHTML = '<h2 class="card-title">' + (st.lbScope === 'school' ? 'ترتيب مدرستك' : 'ترتيب المنصة') + '</h2>';
      if (d.myRank) {
        var me = ATH.el('span', { class: 'badge badge-brand' });
        me.textContent = 'ترتيبك #' + d.myRank + ' · ' + (d.myPoints || 0) + ' نقطة';
        head.appendChild(me);
      }
      card.appendChild(head);
      var body = ATH.el('div', { class: 'card-body' });
      var list = ATH.el('div', { class: 'list' });
      if (!(d.top || []).length) list.innerHTML = '<p style="color:var(--ink-3);font-size:var(--t-sm)">لسه مفيش طلاب في الترتيب.</p>';
      (d.top || []).forEach(function (s, i) {
        var row = ATH.el('div', { class: 'rank-row' + (st.user && s.id === st.user.id ? ' is-me' : '') });
        row.innerHTML = '<span class="rank-pos">' + (i + 1) + '</span>' +
          '<span class="avatar">' + esc((s.full_name || '؟').charAt(0)) + '</span>' +
          '<div class="grow"><div class="list-title">' + esc(s.full_name || 'طالب') + '</div>' +
          '<div class="list-sub">' + esc(GRADE_AR[Number(s.grade)] || '') + '</div></div>' +
          '<span class="list-num">' + (s.points || 0) + '</span>';
        list.appendChild(row);
      });
      body.appendChild(list);
      card.appendChild(body);
      host.appendChild(card);
    }).catch(function (e) {
      host.innerHTML = '';
      var err = ATH.el('div', { class: 'card card-pad state state-err' });
      err.innerHTML = '<span class="state-icon"><svg class="ico" aria-hidden="true"><use href="#ic-warn"/></svg></span>' +
        '<div class="state-title">مش قادر أحمل الترتيب</div><div class="state-sub">' + esc(e.message || '') + '</div>';
      host.appendChild(err);
    });
  };

  ATH.initDash = function () {
    $('#lbScope').addEventListener('click', function (e) {
      var b = e.target.closest('.seg-btn');
      if (!b) return;
      st.lbScope = b.dataset.scope;
      ATH.views.leaderboard();
    });
  };
})();
