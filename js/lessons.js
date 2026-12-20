/* ═══ مكتبة الدروس ═══ */
(function () {
  'use strict';
  var ATH = window.ATH;
  var $ = ATH.$, $$ = ATH.$$;
  var st = ATH.state;
  var esc = function (s) { return window.ATH.fmt.escapeHtml(String(s == null ? '' : s)); };
  var GRADE_AR = ['', 'الأول الابتدائي', 'الثاني الابتدائي', 'الثالث الابتدائي', 'الرابع الابتدائي', 'الخامس الابتدائي', 'السادس الابتدائي',
    'الأول الإعدادي', 'الثاني الإعدادي', 'الثالث الإعدادي', 'الأول الثانوي', 'الثاني الثانوي', 'الثالث الثانوي'];
  var SUBJECT_AR = { math: 'رياضيات', science: 'علوم', physics: 'فيزياء', chemistry: 'كيمياء', biology: 'أحياء', arabic: 'لغة عربية', english: 'إنجليزي', history: 'تاريخ', geography: 'جغرافيا' };
  var cache = {};

  function buildSelects() {
    var g = $('#lessonGrade');
    g.innerHTML = GRADE_AR.slice(1).map(function (name, i) {
      return '<option value="' + (i + 1) + '">' + name + '</option>';
    }).join('');
    g.value = st.grade || '10';
    var s = $('#lessonSubject');
    s.innerHTML = '<option value="">كل المواد</option>' + Object.keys(SUBJECT_AR).map(function (k) {
      return '<option value="' + k + '">' + SUBJECT_AR[k] + '</option>';
    }).join('');
    if (st.subject) s.value = st.subject;
  }

  function render() {
    var host = $('#lessonsBody');
    var grade = $('#lessonGrade').value;
    var subject = $('#lessonSubject').value;
    host.innerHTML = '<div class="lesson-grid">' + Array(6).fill('<div class="lesson-card"><div class="skeleton sk-line w-40"></div><div class="skeleton sk-line w-80"></div></div>').join('') + '</div>';
    var load = cache[grade] ? Promise.resolve(cache[grade]) : ATH.api('/api/curriculum/' + grade);
    load.then(function (data) {
      cache[grade] = data;
      var subjects = (data.subjects || []).filter(function (s) { return !subject || s.slug === subject; });
      var lessons = [];
      subjects.forEach(function (s) {
        (s.lessons || []).forEach(function (l) { lessons.push({ lesson: l, subject: s }); });
      });
      host.innerHTML = '';
      if (!lessons.length) {
        var empty = ATH.el('div', { class: 'card card-pad state' });
        empty.innerHTML = '<span class="state-icon"><svg class="ico" aria-hidden="true"><use href="#ic-book"/></svg></span>' +
          '<div class="state-title">مفيش دروس متاحة للصف ده لسه</div>' +
          '<div class="state-sub">تقدر تسأل أي سؤال من المحادثة على طول — مش محتاج درس محدد.</div>';
        var b = ATH.el('button', { class: 'btn btn-primary btn-sm', type: 'button' });
        b.textContent = 'افتح المحادثة';
        b.addEventListener('click', function () { ATH.go('chat'); });
        empty.appendChild(b);
        host.appendChild(empty);
        return;
      }
      var grid = ATH.el('div', { class: 'lesson-grid' });
      lessons.forEach(function (item) {
        var l = item.lesson;
        var card = ATH.el('button', { class: 'lesson-card', type: 'button' });
        card.innerHTML = '<span class="lesson-unit">' + esc(item.subject.name_ar || SUBJECT_AR[item.subject.slug] || '') + (l.unit_ar ? ' · ' + esc(l.unit_ar) : '') + '</span>' +
          '<span class="lesson-title">' + esc(l.title) + '</span>' +
          '<span class="lesson-meta">' + (l.question_count ? l.question_count + ' سؤال' : (l.minutes ? l.minutes + ' دقيقة' : 'درس')) + '</span>';
        card.addEventListener('click', function () {
          st.grade = String(grade);
          st.subject = item.subject.slug;
          st.lesson = { id: l.id, title: l.title };
          ATH.go('chat');
          var input = $('#chatInput');
          input.value = 'اشرحلي درس ' + l.title + ' بطريقة سهلة';
          input.focus();
          ATH.toast('الدرس اتحدد — ابعت السؤال');
        });
        grid.appendChild(card);
      });
      host.appendChild(grid);
    }).catch(function (e) {
      host.innerHTML = '';
      var err = ATH.el('div', { class: 'card card-pad state state-err' });
      err.innerHTML = '<span class="state-icon"><svg class="ico" aria-hidden="true"><use href="#ic-warn"/></svg></span>' +
        '<div class="state-title">مش قادر أحمل الدروس</div><div class="state-sub">' + esc(e.message || '') + '</div>';
      var b = ATH.el('button', { class: 'btn btn-quiet btn-sm', type: 'button' });
      b.textContent = 'جرّب تاني';
      b.addEventListener('click', render);
      err.appendChild(b);
      host.appendChild(err);
    });
  }

  ATH.views.lessons = function () {
    if (!$('#lessonGrade').options.length) buildSelects();
    render();
  };

  ATH.initLessons = function () {
    $('#lessonGrade').addEventListener('change', render);
    $('#lessonSubject').addEventListener('change', render);
  };
})();
