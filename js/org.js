/* ═══ لوحات المدرسة والمعلم وولي الأمر والوزارة ═══ */
(function () {
  'use strict';
  var ATH = window.ATH;
  var $ = ATH.$, $$ = ATH.$$;
  var st = ATH.state;
  var esc = function (s) { return window.ATH.fmt.escapeHtml(String(s == null ? '' : s)); };
  var GRADE_AR = ['', 'الأول الابتدائي', 'الثاني الابتدائي', 'الثالث الابتدائي', 'الرابع الابتدائي', 'الخامس الابتدائي', 'السادس الابتدائي',
    'الأول الإعدادي', 'الثاني الإعدادي', 'الثالث الإعدادي', 'الأول الثانوي', 'الثاني الثانوي', 'الثالث الثانوي'];

  var TABS = {
    school: { role: 'school_admin', label: 'مسؤول مدرسة', title: 'لوحة المدرسة' },
    teacher: { role: 'teacher', label: 'معلم', title: 'لوحة المعلم' },
    parent: { role: 'parent', label: 'ولي أمر', title: 'لوحة ولي الأمر' },
    ministry: { role: 'ministry', label: 'الوزارة', title: 'لوحة الوزارة' }
  };

  function gate(tab) {
    var host = $('#orgBody');
    var info = TABS[tab];
    host.innerHTML = '';
    if (!st.user) {
      var c = ATH.el('div', { class: 'card card-pad center' });
      c.style.display = 'grid'; c.style.gap = 'var(--s3)'; c.style.justifyItems = 'center';
      c.innerHTML = '<span class="state-icon"><svg class="ico" aria-hidden="true"><use href="#ic-lock"/></svg></span>' +
        '<h2 style="font-size:1.1rem">' + esc(info.title) + ' محتاجة تسجيل دخول</h2>' +
        '<p style="color:var(--ink-3);font-size:var(--t-sm);max-width:46ch">اللوحة دي بتفتح لحساب "' + esc(info.label) + '". سجّل دخولك أو اعمل حساب من النوع ده.</p>';
      var b = ATH.el('button', { class: 'btn btn-primary', type: 'button' });
      b.textContent = 'تسجيل الدخول';
      b.addEventListener('click', function () { ATH.openAuth('login'); });
      c.appendChild(b);
      if (ATH.startDemo) {
        var d = ATH.el('button', { class: 'btn btn-quiet', type: 'button' });
        d.textContent = 'شوف اللوحة ببيانات تجريبية';
        d.addEventListener('click', function () { ATH.startDemo(info.role, 'org', tab); });
        c.appendChild(d);
      }
      host.appendChild(c);
      return true;
    }
    if (st.user.role !== info.role) {
      var w = ATH.el('div', { class: 'card card-pad' });
      w.innerHTML = '<div class="row" style="gap:12px;align-items:flex-start">' +
        '<span class="state-icon" style="flex:none"><svg class="ico" aria-hidden="true"><use href="#ic-lock"/></svg></span>' +
        '<div><h2 style="font-size:1.05rem">' + esc(info.title) + ' لحسابات "' + esc(info.label) + '" بس</h2>' +
        '<p style="color:var(--ink-3);font-size:var(--t-sm);margin-top:6px;line-height:1.8">' +
        'إنت داخل بحساب ' + esc(ATH.roleLabel(st.user.role)) + '. لو محتاج تدخل اللوحة دي، سجّل خروج واعمل حساب ' + esc(info.label) +
        ' — حسابات المعلم والوزارة بتتعمل من إدارة المدرسة والمنصة.</p></div></div>';
      host.appendChild(w);
      return true;
    }
    return false;
  }

  function loading(host) {
    host.innerHTML = '<div class="card card-pad"><div class="skeleton sk-line w-80"></div><div class="skeleton sk-line w-60"></div><div class="skeleton sk-line w-80"></div><div class="skeleton sk-line w-40"></div></div>';
  }

  function errorBox(host, e, retry) {
    host.innerHTML = '';
    var err = ATH.el('div', { class: 'card card-pad state state-err' });
    err.innerHTML = '<span class="state-icon"><svg class="ico" aria-hidden="true"><use href="#ic-warn"/></svg></span>' +
      '<div class="state-title">مش قادر أحمل اللوحة دلوقتي</div>' +
      '<div class="state-sub">' + esc(e && e.message ? e.message : '') + '</div>';
    var b = ATH.el('button', { class: 'btn btn-quiet btn-sm', type: 'button' });
    b.textContent = 'جرّب تاني';
    b.addEventListener('click', retry);
    err.appendChild(b);
    host.appendChild(err);
  }

  function statCards(host, items) {
    var row = ATH.el('div', { class: 'kpi-row' });
    items.forEach(function (it) {
      var c = ATH.el('div', { class: 'stat' });
      c.innerHTML = '<span class="stat-num">' + esc(it[0]) + '</span><span class="stat-lbl">' + esc(it[1]) + '</span>';
      row.appendChild(c);
    });
    host.appendChild(row);
  }

  function peopleCard(title, rows, renderRow) {
    var card = ATH.el('div', { class: 'card', style: 'margin-top:var(--s4)' });
    card.innerHTML = '<div class="card-head"><h2 class="card-title">' + esc(title) + '</h2></div><div class="card-body"><div class="list"></div></div>';
    var list = card.querySelector('.list');
    if (!rows.length) list.innerHTML = '<p style="color:var(--ink-3);font-size:var(--t-sm)">مفيش بيانات هنا لحد دلوقتي.</p>';
    rows.forEach(function (r) { list.appendChild(renderRow(r)); });
    return card;
  }

  /* ── المدرسة ── */
  function school() {
    var host = $('#orgBody');
    loading(host);
    ATH.api('/api/school/dashboard').then(function (d) {
      host.innerHTML = '';
      host.appendChild(ATH.el('h2', { class: 'section-title', style: 'font-size:1.2rem;margin-bottom:var(--s4)' }, esc(d.school && d.school.name ? d.school.name : 'مدرستك')));
      statCards(host, [
        [d.stats.totalTeachers, 'معلم'],
        [d.stats.totalStudents, 'طالب'],
        [d.stats.activeToday, 'نشط النهاردة'],
        [d.stats.avgStreak, 'متوسط السلسلة']
      ]);
      host.appendChild(peopleCard('المعلمون', d.teachers || [], function (t) {
        var row = ATH.el('div', { class: 'list-row' });
        row.innerHTML = '<span class="avatar">' + esc((t.full_name || '؟').charAt(0)) + '</span>' +
          '<div class="grow"><div class="list-title">' + esc(t.full_name || '—') + '</div><div class="list-sub">' + esc(t.email || '') + '</div></div>';
        return row;
      }));
      host.appendChild(peopleCard('الطلاب', (d.students || []).slice(0, 40), function (s) {
        var row = ATH.el('div', { class: 'list-row' });
        /* «6 يوم» لوحدها كانت مش مفهومة: مين 6 يوم؟ بقى مكتوب جنب الصف إنها سلسلة متتالية */
        row.innerHTML = '<span class="avatar">' + esc((s.full_name || '؟').charAt(0)) + '</span>' +
          '<div class="grow"><div class="list-title">' + esc(s.full_name || '—') + '</div>' +
          '<div class="list-sub">' + esc(GRADE_AR[Number(s.grade)] || '') +
          (s.current_streak ? ' · ' + s.current_streak + ' يوم متتالي' : '') + '</div></div>';
        return row;
      }));
    }).catch(function (e) { errorBox(host, e, function () { school(); }); });
  }

  /* ── المعلم ── */
  var teacherStudents = [];
  function teacher() {
    var host = $('#orgBody');
    loading(host);
    ATH.api('/api/teacher/dashboard').then(function (d) {
      host.innerHTML = '';
      if (!d.school) {
        var c = ATH.el('div', { class: 'card card-pad' });
        c.innerHTML = '<h2 style="font-size:1.05rem">حسابك مش مربوط بمدرسة</h2>' +
          '<p style="color:var(--ink-3);font-size:var(--t-sm);margin-top:6px">لوحة المعلم بتعرض طلاب مدرستك. اطلب من مسؤول المدرسة يضيف حسابك للمدرسة، وبعدها هتلاقي طلابك هنا.</p>';
        host.appendChild(c);
        return;
      }
      teacherStudents = d.students || [];
      host.appendChild(ATH.el('h2', { class: 'section-title', style: 'font-size:1.2rem;margin-bottom:var(--s4)' }, esc(d.school.name || '')));
      statCards(host, [
        [d.stats.totalStudents, 'طالب'],
        [d.stats.activeThisWeek, 'نشط الأسبوع ده'],
        [d.stats.avgPoints, 'متوسط النقاط'],
        [d.stats.totalHomeworkSolved, 'واجب اتحل']
      ]);

      var attention = teacherStudents.filter(function (s) { return s.needsAttention; });
      if (attention.length) {
        var warn = ATH.el('div', { class: 'card', style: 'margin-top:var(--s4);border-color:#F0D6AE' });
        warn.innerHTML = '<div class="card-head"><h2 class="card-title">محتاجين متابعة</h2><span class="badge badge-warn">' + attention.length + '</span></div><div class="card-body"><div class="list"></div></div>';
        var list = warn.querySelector('.list');
        attention.slice(0, 8).forEach(function (s) {
          var row = ATH.el('div', { class: 'list-row' });
          row.innerHTML = '<span class="avatar">' + esc((s.full_name || '؟').charAt(0)) + '</span>' +
            '<div class="grow"><div class="list-title">' + esc(s.full_name || '—') + '</div>' +
            '<div class="list-sub">' + (s.last_activity_at ? 'آخر نشاط ' + esc(ATH.relative(s.last_activity_at)) : 'مفيش نشاط مسجّل') + '</div></div>';
          list.appendChild(row);
        });
        host.appendChild(warn);
      }

      var card = ATH.el('div', { class: 'card', style: 'margin-top:var(--s4)' });
      card.innerHTML = '<div class="card-head"><h2 class="card-title">كل الطلاب</h2>' +
        '<select class="select" id="teacherGrade" style="max-width:170px"><option value="">كل الصفوف</option></select></div>' +
        '<div class="card-body"><div class="list" id="teacherList"></div></div>';
      host.appendChild(card);
      var grades = {};
      teacherStudents.forEach(function (s) { if (s.grade) grades[s.grade] = true; });
      var sel = $('#teacherGrade', card);
      Object.keys(grades).sort(function (a, b) { return Number(a) - Number(b); }).forEach(function (g) {
        var o = ATH.el('option', { value: g });
        o.textContent = GRADE_AR[Number(g)] || ('صف ' + g);
        sel.appendChild(o);
      });
      var renderList = function () {
        var g = sel.value;
        var rows = teacherStudents.filter(function (s) { return !g || String(s.grade) === String(g); });
        var list = $('#teacherList', card);
        list.innerHTML = '';
        if (!rows.length) list.innerHTML = '<p style="color:var(--ink-3);font-size:var(--t-sm)">مفيش طلاب في الصف ده.</p>';
        rows.forEach(function (s) {
          var row = ATH.el('div', { class: 'list-row' });
          row.innerHTML = '<span class="avatar">' + esc((s.full_name || '؟').charAt(0)) + '</span>' +
            '<div class="grow"><div class="list-title">' + esc(s.full_name || '—') + '</div>' +
            '<div class="list-sub">' + esc(GRADE_AR[Number(s.grade)] || '') + ' · ' + (s.total_activity || 0) + ' نشاط · ' + (s.homework_count || 0) + ' واجب</div></div>' +
            '<span class="list-num">' + (s.points || 0) + '</span>';
          list.appendChild(row);
        });
      };
      sel.addEventListener('change', renderList);
      renderList();
    }).catch(function (e) { errorBox(host, e, function () { teacher(); }); });
  }

  /* ── ولي الأمر ── */
  function parent() {
    var host = $('#orgBody');
    loading(host);
    Promise.all([
      ATH.api('/api/parent/dashboard').catch(function (e) { return { __err: e }; }),
      ATH.api('/api/parent/links').catch(function () { return { links: [] }; })
    ]).then(function (res) {
      var d = res[0], links = (res[1] || {}).links || [];
      if (d.__err) { errorBox(host, d.__err, function () { parent(); }); return; }
      host.innerHTML = '';

      var add = ATH.el('div', { class: 'card card-pad' });
      add.innerHTML = '<h2 class="card-title">اربط حساب ابنك أو بنتك</h2>' +
        '<p class="setting-desc" style="margin-bottom:var(--s3)">هيوصل للطالب طلب موافقة، وبعد ما يوافق هتشوف نشاطه ونقاطه هنا.</p>' +
        '<div class="row" style="gap:8px;flex-wrap:wrap"><input class="input" type="email" id="childEmail" placeholder="البريد الإلكتروني بتاع حساب الطالب" dir="ltr" style="flex:1;min-width:220px" />' +
        '<button class="btn btn-primary" type="button" id="childAdd">إرسال طلب</button></div>' +
        '<p class="form-error" id="childErr" role="alert"></p>';
      host.appendChild(add);

      $('#childAdd', add).addEventListener('click', function () {
        var email = $('#childEmail', add).value.trim();
        var err = $('#childErr', add);
        err.classList.remove('is-on');
        if (!email) { err.textContent = 'اكتب بريد الطالب'; err.classList.add('is-on'); return; }
        ATH.api('/api/parent/link-request', { method: 'POST', body: { student_email: email } })
          .then(function () {
            ATH.toast('الطلب اتبعت للطالب', 'ok');
            $('#childEmail', add).value = '';
            parent();
          })
          .catch(function (e) { err.textContent = e.message || 'حصل خطأ'; err.classList.add('is-on'); });
      });

      if (links.length) {
        host.appendChild(peopleCard('طلبات في الانتظار', links, function (l) {
          var row = ATH.el('div', { class: 'list-row' });
          row.innerHTML = '<div class="grow"><div class="list-title">' + esc(l.student_name || l.full_name || 'طالب') + '</div>' +
            '<div class="list-sub">' + esc(l.status === 'approved' ? 'مقبول' : 'مستني موافقة الطالب') + '</div></div>';
          return row;
        }));
      }

      var kids = d.children || [];
      if (!kids.length) {
        var empty = ATH.el('div', { class: 'card card-pad state', style: 'margin-top:var(--s4)' });
        empty.innerHTML = '<span class="state-icon"><svg class="ico" aria-hidden="true"><use href="#ic-users"/></svg></span>' +
          '<div class="state-title">لسه مفيش طالب مربوط</div>' +
          '<div class="state-sub">ابعت طلب من الفورم فوق، وبعد موافقة الطالب هيظهر تقريره هنا.</div>';
        host.appendChild(empty);
        return;
      }

      kids.forEach(function (k) {
        var card = ATH.el('div', { class: 'card', style: 'margin-top:var(--s4)' });
        card.innerHTML = '<div class="card-head"><div class="row"><span class="avatar">' + esc((k.full_name || '؟').charAt(0)) + '</span>' +
          '<div><div class="card-title">' + esc(k.full_name || 'طالب') + '</div>' +
          '<div class="setting-desc">' + esc(GRADE_AR[Number(k.grade)] || '') + '</div></div></div>' +
          '<span class="badge badge-brand">' + (k.currentStreak || 0) + ' يوم متتالي</span></div>' +
          '<div class="card-body">' +
          '<div class="kpi-row" style="grid-template-columns:repeat(3,1fr)">' +
            '<div class="stat"><span class="stat-num">' + (k.currentStreak || 0) + '</span><span class="stat-lbl">سلسلة حالية</span></div>' +
            '<div class="stat"><span class="stat-num">' + (k.longestStreak || 0) + '</span><span class="stat-lbl">أطول سلسلة</span></div>' +
            '<div class="stat"><span class="stat-num">' + (k.points || 0) + '</span><span class="stat-lbl">نقطة</span></div>' +
          '</div>' +
          (k.planSummary ? '<p class="setting-desc" style="margin-top:var(--s3)">الخطة: ' + esc(k.planSummary) + '</p>' : '') +
          '<div class="list" style="margin-top:var(--s3)" id="kidActs' + k.id + '"></div>' +
          '</div>';
        host.appendChild(card);
        var acts = $('#kidActs' + k.id, card);
        if (!(k.recentActivity || []).length) acts.innerHTML = '<p style="color:var(--ink-3);font-size:var(--t-sm)">مفيش نشاط حديث.</p>';
        (k.recentActivity || []).forEach(function (a) {
          var row = ATH.el('div', { class: 'list-row' });
          row.innerHTML = '<span class="badge">' + esc(a.mode || 'نشاط') + '</span>' +
            '<div class="grow"><div class="list-title">' + esc(a.snippet || '') + '</div></div>' +
            '<span class="list-sub">' + esc(ATH.relative(a.created_at)) + '</span>';
          acts.appendChild(row);
        });
      });
    });
  }

  /* ── الوزارة ── */
  function ministry() {
    var host = $('#orgBody');
    loading(host);
    ATH.api('/api/ministry/dashboard').then(function (d) {
      host.innerHTML = '';
      statCards(host, [
        [d.stats.totalSchools, 'مدرسة'],
        [d.stats.totalStudents, 'طالب'],
        [d.stats.totalTeachers, 'معلم'],
        [d.stats.activeToday, 'نشط النهاردة']
      ]);

      var grades = d.gradeDistribution || [];
      var max = grades.reduce(function (m, g) { return Math.max(m, g.count); }, 1);
      var gCard = ATH.el('div', { class: 'card', style: 'margin-top:var(--s4)' });
      gCard.innerHTML = '<div class="card-head"><h2 class="card-title">توزيع الطلاب على الصفوف</h2></div><div class="card-body"></div>';
      var gBody = gCard.querySelector('.card-body');
      if (!grades.length) gBody.innerHTML = '<p style="color:var(--ink-3);font-size:var(--t-sm)">مفيش بيانات صفوف بعد.</p>';
      grades.forEach(function (g) {
        var row = ATH.el('div', { class: 'row', style: 'gap:10px;margin-bottom:8px' });
        row.innerHTML = '<span style="min-width:120px;font-size:var(--t-xs);color:var(--ink-2)">' + esc(GRADE_AR[Number(g.grade)] || ('صف ' + g.grade)) + '</span>' +
          '<span style="flex:1;height:8px;border-radius:99px;background:var(--paper-2);overflow:hidden"><span style="display:block;height:100%;width:' + Math.round(g.count / max * 100) + '%;background:var(--brand);border-radius:99px"></span></span>' +
          '<span class="list-num" style="min-width:36px;text-align:end">' + g.count + '</span>';
        gBody.appendChild(row);
      });
      host.appendChild(gCard);

      var tCard = ATH.el('div', { class: 'card', style: 'margin-top:var(--s4)' });
      tCard.innerHTML = '<div class="card-head"><h2 class="card-title">المدارس</h2><span class="badge">' + (d.schools || []).length + '</span></div>' +
        '<div class="card-body"><div class="table-wrap"><table class="table"><thead><tr><th>المدرسة</th><th>طلاب</th><th>معلمين</th><th>نشط النهاردة</th><th>متوسط السلسلة</th></tr></thead>' +
        '<tbody>' + ((d.schools || []).length ? (d.schools || []).map(function (s) {
          return '<tr><td>' + esc(s.name) + '</td><td>' + (s.student_count || 0) + '</td><td>' + (s.teacher_count || 0) + '</td><td>' + (s.active_today || 0) + '</td><td>' + (s.avg_streak || 0) + '</td></tr>';
        }).join('') : '<tr><td colspan="5">مفيش مدارس مسجّلة بعد.</td></tr>') + '</tbody></table></div></div>';
      host.appendChild(tCard);
    }).catch(function (e) { errorBox(host, e, function () { ministry(); }); });
  }

  ATH.views.org = function () {
    var tab = st.orgTab;
    $$('#orgTabs .seg-btn').forEach(function (b) { b.classList.toggle('is-on', b.dataset.org === tab); });
    if (gate(tab)) return;
    if (tab === 'school') school();
    else if (tab === 'teacher') teacher();
    else if (tab === 'parent') parent();
    else ministry();
  };

  ATH.initOrg = function () {
    $('#orgTabs').addEventListener('click', function (e) {
      var b = e.target.closest('.seg-btn');
      if (!b) return;
      st.orgTab = b.dataset.org;
      ATH.views.org();
    });
  };
})();
