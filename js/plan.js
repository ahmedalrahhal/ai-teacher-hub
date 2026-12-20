/* ═══ خطتي الدراسية ═══ */
(function () {
  'use strict';
  var ATH = window.ATH;
  var $ = ATH.$, $$ = ATH.$$;
  var st = ATH.state;
  var fmt = function () { return window.ATH.fmt; };

  var DAYS = ['السبت', 'الأحد', 'الاثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة'];
  var SUBJECTS = [['math', 'رياضيات'], ['science', 'علوم'], ['physics', 'فيزياء'], ['chemistry', 'كيمياء'], ['biology', 'أحياء']];
  var selectedDays = {};
  var selectedSubjects = {};
  var goal = 'general';

  function chip(label, on, attr) {
    var b = ATH.el('button', { class: 'chip' + (on ? ' is-on' : ''), type: 'button' });
    b.textContent = label;
    if (attr) Object.keys(attr).forEach(function (k) { b.dataset[k] = attr[k]; });
    return b;
  }

  function buildForm() {
    var daysHost = $('#planDays');
    daysHost.innerHTML = '';
    DAYS.forEach(function (d) {
      var b = chip(d, !!selectedDays[d], { day: d });
      b.addEventListener('click', function () {
        selectedDays[d] = !selectedDays[d];
        b.classList.toggle('is-on', selectedDays[d]);
      });
      daysHost.appendChild(b);
    });

    var subHost = $('#planSubjects');
    subHost.innerHTML = '';
    SUBJECTS.forEach(function (s) {
      var b = chip(s[1], !!selectedSubjects[s[0]], { subject: s[0] });
      b.addEventListener('click', function () {
        selectedSubjects[s[0]] = !selectedSubjects[s[0]];
        b.classList.toggle('is-on', selectedSubjects[s[0]]);
      });
      subHost.appendChild(b);
    });

    $$('#planGoal .chip').forEach(function (b) {
      b.addEventListener('click', function () {
        goal = b.dataset.goal;
        $$('#planGoal .chip').forEach(function (x) { x.classList.toggle('is-on', x === b); });
        $('#planExamField').hidden = goal !== 'exam';
      });
    });
  }

  function planTable(plan) {
    var rows = (plan.days || []).map(function (day) {
      var blocks = (day.blocks || []).filter(function (b) { return b && (b.time || b.subject || b.task); });
      var band = '<tr class="plan-day-band"><th scope="colgroup" colspan="3">' +
        '<span class="day">' + fmt().escapeHtml(day.day || '') + '</span>' +
        '<span class="count">' + (blocks.length ? ATH.arCount(blocks.length, ['حصة', 'حصتين', 'حصص', 'حصة']) : 'راحة') + '</span></th></tr>';
      if (!blocks.length) {
        return band + '<tr><td>—</td><td>راحة</td><td>يوم راحة، مفيش مهام</td></tr>';
      }
      return band + blocks.map(function (b) {
        var idx = 0;
        SUBJECTS.forEach(function (s, i) { if (s[1] === b.subject) idx = i; });
        return '<tr><td><span class="plan-time-chip">' + fmt().escapeHtml(b.time || '—') + '</span></td>' +
          '<td><span class="plan-subj subj-' + idx + '"><i></i>' + fmt().escapeHtml(b.subject || '—') + '</span></td>' +
          '<td>' + fmt().escapeHtml(b.task || '—') + '</td></tr>';
      }).join('');
    }).join('');

    return '<div class="card">' +
      '<div class="card-head"><h2 class="card-title">جدولك الأسبوعي</h2>' +
      '<div class="row"><button class="btn btn-quiet btn-sm" type="button" id="planPrint"><svg class="ico" aria-hidden="true"><use href="#ic-download"/></svg> اطبع</button>' +
      '<button class="btn btn-ghost btn-sm" type="button" id="planEdit">عدّل</button></div></div>' +
      '<div class="card-body">' +
      (plan.summary ? '<p style="margin-bottom:var(--s4);color:var(--ink-2);font-size:var(--t-sm)">' + fmt().escapeHtml(plan.summary) + '</p>' : '') +
      '<div class="table-wrap"><table class="plan-table"><thead><tr><th>الوقت</th><th>المادة</th><th>المهمة</th></tr></thead>' +
      '<tbody>' + (rows || '<tr><td colspan="3">مفيش مهام في الجدول ده.</td></tr>') + '</tbody></table></div>' +
      (plan.tips && plan.tips.length ? '<div class="plan-tips" style="margin-top:var(--s4)"><div class="label">نصايح سريعة</div>' +
        plan.tips.map(function (t) { return '<div class="plan-tip">' + fmt().escapeHtml(t) + '</div>'; }).join('') + '</div>' : '') +
      '</div></div>';
  }

  function renderPlan(plan) {
    st.plan = plan;
    var host = $('#planResult');
    host.innerHTML = planTable(plan);
    $('#planForm').hidden = true;
    var printBtn = $('#planPrint');
    if (printBtn) printBtn.addEventListener('click', function () { window.print(); });
    var edit = $('#planEdit');
    if (edit) edit.addEventListener('click', function () {
      $('#planForm').hidden = false;
      host.innerHTML = '';
      host.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
  }

  function loadSaved() {
    if (!st.user) return Promise.resolve();
    return ATH.api('/api/study-plan').then(function (d) {
      if (d && d.plan) {
        selectedDays = {};
        (d.plan.days || []).forEach(function (day) { if (day && day.day) selectedDays[day.day] = true; });
        renderPlan(d.plan);
      }
    }).catch(function () {});
  }

  ATH.views.plan = function () {
    if (!$('#planDays').children.length) buildForm();
    if (st.plan) { renderPlan(st.plan); return; }
    loadSaved();
  };

  ATH.initPlan = function () {
    buildForm();
    $('#planForm').addEventListener('submit', function (e) {
      e.preventDefault();
      var days = DAYS.filter(function (d) { return selectedDays[d]; });
      var subjects = SUBJECTS.map(function (s) { return s[0]; }).filter(function (s) { return selectedSubjects[s]; });
      var err = $('#planError');
      err.classList.remove('is-on');
      if (!days.length || !subjects.length) {
        err.textContent = 'اختار يوم واحد على الأقل ومادة واحدة على الأقل';
        err.classList.add('is-on');
        return;
      }
      var btn = $('#planSubmit');
      btn.disabled = true;
      btn.textContent = 'بيجهّز…';
      ATH.api('/generate-study-plan', {
        method: 'POST',
        body: {
          availableDays: days,
          hoursPerDay: Number($('#planHours').value) || 2,
          subjects: subjects,
          examDate: $('#planExam').value || null,
          goal: goal
        }
      }).then(function (data) {
        btn.disabled = false;
        btn.textContent = 'جهّز جدولي';
        if (!data.plan) throw new Error('مش قادر أجهّز الجدول دلوقتي');
        renderPlan(data.plan);
        if (st.user) {
          ATH.api('/api/study-plan', { method: 'POST', body: { plan: data.plan } }).catch(function () {});
        }
        ATH.announce('الجدول جاهز');
        window.scrollTo({ top: 0, behavior: 'smooth' });
      }).catch(function (ex) {
        btn.disabled = false;
        btn.textContent = 'جهّز جدولي';
        err.textContent = ex.message || 'حصل خطأ، جرّب تاني';
        err.classList.add('is-on');
      });
    });
  };
})();
