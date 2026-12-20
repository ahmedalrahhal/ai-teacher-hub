/* ═══ الإعدادات: حساب، شكل، سهولة وصول ═══ */
(function () {
  'use strict';
  var ATH = window.ATH;
  var $ = ATH.$, $$ = ATH.$$;
  var st = ATH.state;
  var esc = function (s) { return window.ATH.fmt.escapeHtml(String(s == null ? '' : s)); };

  function switchRow(title, desc, on, onChange) {
    var row = ATH.el('div', { class: 'setting-row' });
    var left = ATH.el('div', { class: 'grow' });
    left.innerHTML = '<div class="setting-title">' + esc(title) + '</div>' + (desc ? '<div class="setting-desc">' + esc(desc) + '</div>' : '');
    var sw = ATH.el('button', { class: 'switch', type: 'button', role: 'switch', 'aria-checked': on ? 'true' : 'false', 'aria-label': title });
    sw.addEventListener('click', function () {
      var next = sw.getAttribute('aria-checked') !== 'true';
      sw.setAttribute('aria-checked', next ? 'true' : 'false');
      onChange(next);
    });
    row.appendChild(left);
    row.appendChild(sw);
    return row;
  }

  ATH.views.settings = function () {
    var host = $('#settingsBody');
    host.innerHTML = '';
    var a = st.a11y || {};

    /* الحساب */
    var acc = ATH.el('div', { class: 'card' });
    acc.innerHTML = '<div class="card-head"><h2 class="card-title">الحساب</h2></div><div class="card-body" id="accBody"></div>';
    host.appendChild(acc);
    var accBody = $('#accBody', acc);
    if (st.user) {
      accBody.innerHTML = '<div class="row" style="gap:12px;margin-bottom:var(--s3)">' +
        '<span class="avatar avatar-lg">' + esc((st.user.full_name || '؟').charAt(0)) + '</span>' +
        '<div><div class="setting-title">' + esc(st.user.full_name || '') + '</div>' +
        '<div class="setting-desc">' + esc(st.user.email || '') + ' · ' + esc(ATH.roleLabel(st.user.role)) + '</div></div></div>';
      var out = ATH.el('button', { class: 'btn btn-outline btn-sm', type: 'button' });
      out.innerHTML = '<svg class="ico" aria-hidden="true"><use href="#ic-door"/></svg> تسجيل الخروج';
      out.addEventListener('click', ATH.logout);
      accBody.appendChild(out);
    } else {
      accBody.innerHTML = '<p class="setting-desc" style="margin-bottom:var(--s3)">إنت بتستخدم المنصة كزائر. تقدر تسأل عادي، لكن المحادثات والنقاط والخطة مش بتتحفظ.</p>';
      var row = ATH.el('div', { class: 'row', style: 'gap:8px;flex-wrap:wrap' });
      var login = ATH.el('button', { class: 'btn btn-primary btn-sm', type: 'button' });
      login.textContent = 'تسجيل الدخول';
      login.addEventListener('click', function () { ATH.openAuth('login'); });
      var reg = ATH.el('button', { class: 'btn btn-quiet btn-sm', type: 'button' });
      reg.textContent = 'حساب جديد';
      reg.addEventListener('click', function () { ATH.openAuth('register'); });
      row.appendChild(login); row.appendChild(reg);
      accBody.appendChild(row);
    }

    /* شكل الموقع */
    var look = ATH.el('div', { class: 'card', style: 'margin-top:var(--s4)' });
    look.innerHTML = '<div class="card-head"><h2 class="card-title">شكل الموقع</h2></div><div class="card-body" id="lookBody"></div>';
    host.appendChild(look);
    var lookBody = $('#lookBody', look);

    var sizeRow = ATH.el('div', { class: 'setting-row' });
    sizeRow.innerHTML = '<div class="grow"><div class="setting-title">حجم الخط</div>' +
      '<div class="setting-desc">بيكبّر النص في كل الشاشات، مش في صفحة واحدة.</div></div>';
    var seg = ATH.el('div', { class: 'seg' });
    [['عادي', 0], ['كبير', 1], ['أكبر', 2]].forEach(function (opt) {
      var b = ATH.el('button', { class: 'seg-btn' + ((Number(a.fontLevel) || 0) === opt[1] ? ' is-on' : ''), type: 'button' });
      b.textContent = opt[0];
      b.addEventListener('click', function () {
        $$('.seg-btn', seg).forEach(function (x) { x.classList.toggle('is-on', x === b); });
        ATH.saveA11y({ fontLevel: opt[1] });
      });
      seg.appendChild(b);
    });
    sizeRow.appendChild(seg);
    lookBody.appendChild(sizeRow);

    lookBody.appendChild(switchRow('تباين عالي', 'نص أسود على خلفية بيضاء وحدود واضحة.', !!a.contrast, function (v) { ATH.saveA11y({ contrast: v }); }));
    lookBody.appendChild(switchRow('تقليل الحركة', 'بيوقف الأنيميشن والانتقالات.', !!a.reduceMotion, function (v) { ATH.saveA11y({ reduceMotion: v }); }));
    lookBody.appendChild(switchRow('خط أعرض', 'بيزوّد سماكة النص لسهولة القراءة.', !!a.boldText, function (v) { ATH.saveA11y({ boldText: v }); }));
    lookBody.appendChild(switchRow('مسطرة قراءة', 'شريط بيمشي مع المؤشر يساعدك ما تتوهش في السطر.', !!a.ruler, function (v) { ATH.saveA11y({ ruler: v }); }));
    lookBody.appendChild(switchRow('قراءة تلقائية للردود', 'يقرأ الرد بصوت عالي أول ما يوصل.', !!a.autoRead, function (v) { ATH.saveA11y({ autoRead: v }); }));

    var more = ATH.el('div', { class: 'card card-pad', style: 'margin-top:var(--s4)' });
    more.innerHTML = '<div class="row" style="justify-content:space-between;gap:var(--s3);flex-wrap:wrap">' +
      '<div><div class="setting-title">وضع سهولة الوصول الكامل</div>' +
      '<div class="setting-desc">صفحة فيها كل الخيارات: تباين، تكبير، مسطرة، مفتاح واحد، وقارئ شاشة — مع شرح لكل خيار.</div></div>' +
      '<a class="btn btn-quiet btn-sm" href="/accessibility">افتح الصفحة</a></div>';
    host.appendChild(more);
  };
})();
