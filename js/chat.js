/* ═══ المحادثة: شرح، واجب من صورة، تدريب، خيوط محفوظة ═══ */
(function () {
  'use strict';
  var ATH = window.ATH;
  var $ = ATH.$, $$ = ATH.$$;
  var st = ATH.state;
  var fmt = function () { return window.ATH.fmt; };

  var MODE_LABEL = { explain: 'شرح', summarize: 'تلخيص', homework: 'حل واجب', practice: 'تدريب', quiz: 'اختبار', voice: 'صوتي' };
  var GREETING = 'أهلاً بيك. أنا المدرّس الذكي بتاعك — اسألني في أي حاجة في الرياضيات أو العلوم، أو ارفع صورة الواجب وأنا أحلهولك خطوة بخطوة.';

  var streamEl = function () { return $('#chatStream'); };
  var scrollEl = function () { return $('#chatScroll'); };

  function scrollBottom(smooth) {
    var el = scrollEl();
    if (!el) return;
    requestAnimationFrame(function () {
      el.scrollTo({ top: el.scrollHeight, behavior: smooth ? 'smooth' : 'auto' });
    });
  }

  /* ── رسم ── */
  function userBubble(turn) {
    var wrap = ATH.el('div', { class: 'msg msg-user' });
    var bubble = ATH.el('div', { class: 'bubble' });
    if (turn.image && turn.image.thumb) {
      var img = ATH.el('img', { alt: 'الصورة المرفقة' });
      img.src = turn.image.thumb;
      bubble.appendChild(img);
    }
    if (turn.text) bubble.appendChild(document.createTextNode(turn.text));
    wrap.appendChild(bubble);
    var meta = ATH.el('div', { class: 'msg-meta' });
    meta.textContent = (turn.mode && MODE_LABEL[turn.mode] ? MODE_LABEL[turn.mode] : '') + (turn.created_at ? ' · ' + ATH.relative(turn.created_at) : '');
    wrap.appendChild(meta);
    return wrap;
  }

  function aiBlock(turn, opts) {
    opts = opts || {};
    var wrap = ATH.el('div', { class: 'msg msg-ai' });
    var head = ATH.el('div', { class: 'ai-head' });
    head.innerHTML = '<span class="ai-avatar" aria-hidden="true"><svg class="ico"><use href="#ic-spark"/></svg></span>' +
      '<span class="ai-name">المدرّس الذكي</span>' +
      (turn.mode && MODE_LABEL[turn.mode] ? '<span class="badge">' + MODE_LABEL[turn.mode] + '</span>' : '') +
      (turn.cached ? '<span class="badge badge-brand">من الذاكرة</span>' : '');
    wrap.appendChild(head);

    var body = ATH.el('div', { class: 'ai-body' });
    var prose = ATH.el('div', { class: 'prose' });
    prose.innerHTML = fmt().formatAiText(turn.text || '');
    body.appendChild(prose);
    wrap.appendChild(body);

    var foot = ATH.el('div', { class: 'ai-foot' });
    var copyBtn = ATH.el('button', { class: 'btn-icon', type: 'button', 'aria-label': 'انسخ الرد' });
    copyBtn.innerHTML = '<svg class="ico" aria-hidden="true"><use href="#ic-copy"/></svg>';
    copyBtn.addEventListener('click', function () {
      var text = (turn.text || '');
      if (navigator.clipboard) navigator.clipboard.writeText(text).then(function () { ATH.toast('اتنسخ', 'ok'); });
      else ATH.toast('النسخ مش متاح على المتصفح ده', 'error');
    });
    foot.appendChild(copyBtn);

    var soundBtn = ATH.el('button', { class: 'btn-icon', type: 'button', 'aria-label': 'اسمع الرد' });
    soundBtn.innerHTML = '<svg class="ico" aria-hidden="true"><use href="#ic-sound"/></svg>';
    soundBtn.addEventListener('click', function () {
      if (!window.speechSynthesis) { ATH.toast('الصوت مش متاح على المتصفح ده', 'error'); return; }
      window.speechSynthesis.cancel();
      var u = new SpeechSynthesisUtterance(String(turn.text || '').replace(/[#*`$]/g, ' ').slice(0, 3000));
      u.lang = 'ar-EG';
      window.speechSynthesis.speak(u);
      ATH.announce('بيتم قراءة الرد بصوت عالي');
    });
    foot.appendChild(soundBtn);

    var drillBtn = ATH.el('button', { class: 'btn btn-quiet btn-sm', type: 'button' });
    drillBtn.innerHTML = '<svg class="ico" aria-hidden="true"><use href="#ic-target"/></svg> تدرّب على ده';
    drillBtn.addEventListener('click', function () {
      var topic = (turn.lesson && turn.lesson.title) || st.lastQuestion || 'الدرس';
      setMode('practice');
      var input = $('#chatInput');
      input.value = topic;
      input.focus();
      ATH.toast('اكتب الموضوع اللي عايز تتدرب عليه وابعت');
    });
    foot.appendChild(drillBtn);

    if (turn.model) {
      var model = ATH.el('span', { class: 'badge' });
      model.textContent = String(turn.model).split('/').pop().slice(0, 22);
      foot.appendChild(model);
    }
    wrap.appendChild(foot);
    return wrap;
  }

  function renderEmpty() {
    var stream = streamEl();
    stream.innerHTML = '';
    var box = ATH.el('div', { class: 'starters' });
    box.innerHTML =
      '<div class="row" style="gap:12px;margin-bottom:var(--s3)">' +
        '<span class="ai-avatar" aria-hidden="true" style="width:36px;height:36px"><svg class="ico"><use href="#ic-spark"/></svg></span>' +
        '<div><h2 style="font-size:1.15rem">إزاي أقدر أساعدك النهاردة؟</h2>' +
        '<p style="margin-top:2px">' + GREETING + '</p></div>' +
      '</div>' +
      '<div class="starter-grid">' +
        '<button class="starter" type="button" data-starter="explain" data-q="اشرحلي قانون نيوتن التاني بطريقة سهلة">' +
          '<span class="starter-top"><svg class="ico" aria-hidden="true"><use href="#ic-spark"/></svg> اشرحلي درس</span>' +
          '<span class="starter-sub">قانون نيوتن التاني بطريقة سهلة</span></button>' +
        '<button class="starter" type="button" data-starter="homework" data-q="">' +
          '<span class="starter-top"><svg class="ico" aria-hidden="true"><use href="#ic-camera"/></svg> حلّ واجب من صورة</span>' +
          '<span class="starter-sub">صوّر المسألة وهحلها خطوة بخطوة</span></button>' +
        '<button class="starter" type="button" data-starter="practice" data-q="الضوء والانعكاس">' +
          '<span class="starter-top"><svg class="ico" aria-hidden="true"><use href="#ic-target"/></svg> اختبرني</span>' +
          '<span class="starter-sub">خمس أسئلة على الضوء والانعكاس</span></button>' +
        '<button class="starter" type="button" data-starter="explain" data-q="لخصلي الفرق بين الانكسار والانعكاس في نقاط">' +
          '<span class="starter-top"><svg class="ico" aria-hidden="true"><use href="#ic-pen"/></svg> لخّصلي</span>' +
          '<span class="starter-sub">الفرق بين الانكسار والانعكاس في نقاط</span></button>' +
      '</div>';
    stream.appendChild(box);
    $$('.starter', box).forEach(function (b) {
      b.addEventListener('click', function () {
        var mode = b.dataset.starter;
        if (mode === 'homework') {
          setMode('homework');
          $('#imageInput').click();
          return;
        }
        setMode(mode);
        $('#chatInput').value = b.dataset.q || '';
        $('#chatInput').focus();
      });
    });
  }

  function renderAll() {
    var stream = streamEl();
    stream.innerHTML = '';
    if (!st.turns.length) { renderEmpty(); return; }
    st.turns.forEach(function (t) {
      if (!t || !t.role) return;
      if (t.role === 'user') stream.appendChild(userBubble(t));
      else if (t.role === 'assistant') {
        if (t.mode === 'practice' && t.status === 'pending') {
          stream.appendChild(aiBlock({ text: t.text, mode: 'practice' }, {}));
        } else {
          stream.appendChild(aiBlock(t, {}));
        }
      }
    });
    scrollBottom(false);
  }

  /* ── أنواع الطلب ── */
  function setMode(mode) {
    st.mode = mode;
    $$('#modeChips .mode-chip').forEach(function (b) { b.classList.toggle('is-on', b.dataset.mode === mode); });
    var input = $('#chatInput');
    if (mode === 'homework') input.placeholder = 'اكتب سؤالك عن الصورة… أو ابعت الصورة على طول';
    else if (mode === 'practice') input.placeholder = 'اكتب الموضوع اللي عايز تتدرب عليه… مثال: الضوء والانعكاس';
    else input.placeholder = 'اكتب سؤالك… أو ارفق صورة الواجب';
  }

  /* ── الصورة ── */
  function shrink(file, maxDim, quality) {
    return new Promise(function (resolve, reject) {
      var reader = new FileReader();
      reader.onload = function () {
        var img = new Image();
        img.onload = function () {
          var w = img.width, h = img.height;
          var scale = Math.min(1, maxDim / Math.max(w, h));
          var c = document.createElement('canvas');
          c.width = Math.round(w * scale); c.height = Math.round(h * scale);
          c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
          resolve({ full: c.toDataURL('image/jpeg', quality), thumb: null, canvas: c });
        };
        img.onerror = reject;
        img.src = reader.result;
      };
      reader.onerror = reject;
      reader.readAsDataURL(file);
    });
  }

  function makeThumb(file) {
    return shrink(file, 320, 0.7).then(function (r) {
      var c2 = document.createElement('canvas');
      c2.width = r.canvas.width; c2.height = r.canvas.height;
      c2.getContext('2d').drawImage(r.canvas, 0, 0);
      return c2.toDataURL('image/jpeg', 0.66);
    });
  }

  function renderAttach() {
    var host = $('#attachPreview');
    host.innerHTML = '';
    if (!st.image) return;
    var box = ATH.el('div', { class: 'attach-preview' });
    var img = ATH.el('img', { alt: 'معاينة الصورة' });
    img.src = st.image.thumb;
    box.appendChild(img);
    var info = ATH.el('div', { class: 'grow' });
    info.innerHTML = '<div class="t">صورة مرفقة</div><div class="s">هتتحلل مع سؤالك</div>';
    box.appendChild(info);
    var rm = ATH.el('button', { class: 'btn-icon', type: 'button', 'aria-label': 'شيل الصورة' });
    rm.innerHTML = '<svg class="ico" aria-hidden="true"><use href="#ic-close"/></svg>';
    rm.addEventListener('click', function () { st.image = null; renderAttach(); });
    box.appendChild(rm);
    host.appendChild(box);
  }

  function handleFile(file) {
    if (!file) return;
    if (!/^image\/(png|jpeg|webp)$/.test(file.type)) { ATH.toast('الصيغة دي مش مدعومة. استخدم JPG أو PNG', 'error'); return; }
    if (file.size > 8 * 1024 * 1024) { ATH.toast('الصورة كبيرة، جرّب صورة أصغر', 'error'); return; }
    Promise.all([shrink(file, 1280, 0.82), makeThumb(file)]).then(function (res) {
      st.image = { full: res[0].full, thumb: res[1] };
      renderAttach();
      setMode('homework');
      ATH.announce('الصورة اترفعت');
    }).catch(function () { ATH.toast('مش قادر أقرا الصورة، جرّب تاني', 'error'); });
  }

  /* ── إرسال ── */
  function setBusy(on) {
    st.busy = on;
    $('#chatSend').disabled = on;
  }

  function pendingBlock() {
    var wrap = ATH.el('div', { class: 'msg msg-ai', id: 'pendingMsg' });
    wrap.innerHTML = '<div class="ai-head"><span class="ai-avatar" aria-hidden="true"><svg class="ico"><use href="#ic-spark"/></svg></span>' +
      '<span class="ai-name">المدرّس الذكي</span></div>' +
      '<div class="ai-body"><div class="prose" id="pendingProse"><span class="typing" aria-label="بيتم تحضير الرد"><i></i><i></i><i></i></span></div></div>';
    return wrap;
  }

  /* الرد اللي فشل: بيفضل في الشات مع زرار «جرّب تاني» بدل ما يختفي. قبل كده
     كان بيتمسح وبس toast بيعدّي، فسؤال الطالب يفضل معلّق من غير تفسير ولا طريقة
     يكمّل بيها غير إنه يكتبه تاني. */
  function errorBlock(msg, onRetry) {
    var wrap = ATH.el('div', { class: 'msg msg-ai' });
    wrap.innerHTML = '<div class="ai-head">' +
      '<span class="ai-avatar is-err" aria-hidden="true"><svg class="ico"><use href="#ic-warn"/></svg></span>' +
      '<span class="ai-name">الرد ما وصلش</span></div>' +
      '<div class="ai-body"><div class="msg-error" role="alert">' +
      '<p class="msg-error-t"></p>' +
      '<p class="msg-error-s">سؤالك لسه هنا. جرّب تاني ومش هتكتبه من الأول.</p>' +
      '<div class="msg-error-a"></div></div></div>';
    wrap.querySelector('.msg-error-t').textContent = msg;
    var b = ATH.el('button', { class: 'btn btn-primary btn-sm', type: 'button' });
    b.textContent = 'جرّب تاني';
    b.addEventListener('click', function () {
      b.disabled = true;
      b.textContent = 'بحاول…';
      if (onRetry) onRetry();
    });
    wrap.querySelector('.msg-error-a').appendChild(b);
    return wrap;
  }

  function ensureThread() {
    if (st.threadId) return Promise.resolve(st.threadId);
    return ATH.api('/api/thread/start', { method: 'POST', body: {} }).then(function (d) {
      st.threadId = d.thread_id;
      try { localStorage.setItem('ath-thread', st.threadId); } catch (e) {}
      return st.threadId;
    }).catch(function () { return null; });
  }

  function recordStreak() {
    if (!st.user) return;
    ATH.api('/api/streak/record', { method: 'POST', body: {} }).then(function (d) {
      if (d && d.milestone) ATH.toast('سلسلة ' + d.currentStreak + ' أيام! كمّل', 'ok');
    }).catch(function () {});
  }

  /* المسار الواحد للإرسال: الفورم وزرار «جرّب تاني» بينادوا عليه هو نفسه،
     فإعادة المحاولة مش نسخة تانية من الكود. */
  function runSend() {
    var l = st.lastSend;
    if (!l || st.busy) return;
    setBusy(true);
    var done = function () { setBusy(false); if (ATH.refreshThreadList) ATH.refreshThreadList(); };
    var fail = function (err) {
      var p = $('#pendingMsg');
      if (p) p.remove();
      var off = navigator.onLine === false;
      var msg = off ? 'مفيش نت دلوقتي، فالرد مش قادر يوصل.'
        : ((err && err.message) ? err.message : 'حصل خطأ وأنا بجهّز الرد.');
      streamEl().appendChild(errorBlock(msg, function () { runSend(); }));
      scrollBottom(true);
      ATH.toast(off ? 'مفيش نت — جرّب تاني لما الشبكة ترجع' : 'مش قادر أكمّل الرد', 'error');
      ATH.announce('حصل خطأ في الرد');
      done();
    };
    ensureThread().then(function () {
      if (l.mode === 'practice') return practiceStart(l.text || 'مراجعة').then(done, fail);
      return sendExplain(l.text, l.image, l.mode).then(done, fail);
    });
  }

  function sendExplain(question, image, modeIn) {
    var mode = modeIn || st.mode;
    ATH.loadKatex();
    var stream = streamEl();
    var stream0 = stream;
    var pending = pendingBlock();
    stream0.appendChild(pending);
    scrollBottom(true);

    var acc = '';
    var body = {
      question: question,
      mode: mode === 'practice' ? 'explain' : (mode === 'homework' ? 'homework' : 'explain'),
      lesson: st.lesson,
      thread_id: st.threadId,
      lang: 'ar'
    };
    if (image) {
      body.image = image.full;
      body.image_thumb = image.thumb;
    }

    var url = (image || body.mode === 'homework') ? '/ask-ai' : '/ask-ai/stream';
    if (url === '/ask-ai') {
      return ATH.api('/ask-ai', { method: 'POST', body: body }).then(function (data) {
        pending.remove();
        var turn = { role: 'assistant', text: data.answer, mode: data.mode, model: data.model, cached: data.cached, lesson: st.lesson };
        st.turns.push(turn);
        streamEl().appendChild(aiBlock(turn));
        scrollBottom(true);
        ATH.announce('الرد جاهز');
        recordStreak();
      });
    }

    return fetch('/ask-ai/stream', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'same-origin',
      body: JSON.stringify(body)
    }).then(function (res) {
      if (!res.ok || !res.body) throw new Error('تعذّر الاتصال');
      var reader = res.body.getReader();
      var dec = new TextDecoder();
      var buf = '';
      var doneInfo = null;
      var prose = function () { return $('#pendingProse'); };
      function pump() {
        return reader.read().then(function (r) {
          if (r.done) return;
          buf += dec.decode(r.value, { stream: true });
          var parts = buf.split('\n\n');
          buf = parts.pop();
          parts.forEach(function (chunk) {
            chunk.split('\n').forEach(function (line) {
              if (line.indexOf('data: ') !== 0) return;
              var obj;
              try { obj = JSON.parse(line.slice(6)); } catch (e) { return; }
              if (obj.error) { doneInfo = { error: obj.error }; return; }
              if (typeof obj.d === 'string') {
                acc += obj.d;
                var p = prose();
                if (p) p.innerHTML = fmt().formatAiText(acc);
                scrollBottom(false);
              }
              if (typeof obj.replace === 'string') {
                acc = obj.replace;
                var p2 = prose();
                if (p2) p2.innerHTML = fmt().formatAiText(acc);
              }
              if (obj.done) doneInfo = obj;
            });
          });
          return pump();
        });
      }
      return pump().then(function () { return doneInfo; });
    }).then(function (info) {
      var p = $('#pendingMsg');
      if (info && info.error) {
        if (p) p.remove();
        throw new Error(info.error);
      }
      if (p) p.remove();
      if (info && info.thread_id) {
        st.threadId = info.thread_id;
        try { localStorage.setItem('ath-thread', st.threadId); } catch (e) {}
      }
      var turn = { role: 'assistant', text: acc, mode: st.mode === 'practice' ? 'explain' : st.mode, model: info && info.model, cached: info && info.cached, lesson: st.lesson };
      st.turns.push(turn);
      streamEl().appendChild(aiBlock(turn));
      scrollBottom(true);
      ATH.announce('الرد جاهز');
      recordStreak();
      if (ATH.refreshThreadList) ATH.refreshThreadList();
    });
  }

  /* ── تدريب ── */
  function practiceStart(topic) {
    var stream = streamEl();
    stream.appendChild(userBubble({ role: 'user', text: 'عايز أتدرب على: ' + topic, mode: 'practice', created_at: new Date().toISOString() }));
    var pending = pendingBlock();
    stream.appendChild(pending);
    scrollBottom(true);

    return ensureThread().then(function () {
      return ATH.api('/api/practice/start', {
        method: 'POST',
        body: { topic: topic, grade: parseInt(st.grade, 10) || 10, count: 5, thread_id: st.threadId }
      });
    }).then(function (data) {
      pending.remove();
      var card = drillCard(data, topic);
      streamEl().appendChild(card);
      scrollBottom(true);
      ATH.announce('الأسئلة جاهزة، جاوب عليها');
      recordStreak();
      if (ATH.refreshThreadList) ATH.refreshThreadList();
    });
  }

  function drillCard(data, topic) {
    var wrap = ATH.el('div', { class: 'msg msg-ai' });
    var head = ATH.el('div', { class: 'ai-head' });
    head.innerHTML = '<span class="ai-avatar" aria-hidden="true"><svg class="ico"><use href="#ic-target"/></svg></span>' +
      '<span class="ai-name">تدريب: ' + fmt().escapeHtml(topic) + '</span>' +
      '<span class="badge">' + data.count + ' أسئلة</span>';
    wrap.appendChild(head);

    var body = ATH.el('div', { class: 'ai-body' });
    var drill = ATH.el('div', { class: 'drill' });
    var answers = {};

    data.questions.forEach(function (q) {
      var qBox = ATH.el('div', { class: 'drill-q' });
      var p = ATH.el('div', { class: 'drill-prompt' });
      p.textContent = (q.index + 1) + '. ' + q.prompt;
      qBox.appendChild(p);
      var opts = ATH.el('div', { class: 'drill-options' });
      q.options.forEach(function (opt, i) {
        var b = ATH.el('button', { class: 'drill-opt', type: 'button' });
        b.innerHTML = '<span class="k">' + 'أبجد'[i] + '</span><span>' + fmt().escapeHtml(opt) + '</span>';
        b.addEventListener('click', function () {
          if (drill.dataset.graded === '1') return;
          answers[q.index] = i;
          $$('.drill-opt', opts).forEach(function (x) { x.classList.remove('is-picked'); });
          b.classList.add('is-picked');
        });
        opts.appendChild(b);
      });
      qBox.appendChild(opts);
      drill.appendChild(qBox);
    });

    var actions = ATH.el('div', { class: 'row' });
    var submit = ATH.el('button', { class: 'btn btn-primary', type: 'button' });
    submit.textContent = 'صحّح إجاباتي';
    submit.addEventListener('click', function () {
      if (Object.keys(answers).length < data.count) { ATH.toast('جاوب على كل الأسئلة الأول'); return; }
      submit.disabled = true;
      submit.textContent = 'بيتصحح…';
      ATH.api('/api/practice/check', {
        method: 'POST',
        body: { session_id: data.session_id, answers: answers, thread_id: st.threadId }
      }).then(function (res) {
        drill.dataset.graded = '1';
        submit.remove();
        res.results.forEach(function (r) {
          var qBox = drill.children[r.index];
          if (!qBox) return;
          $$('.drill-opt', qBox).forEach(function (b, i) {
            if (i === r.correct_index) b.classList.add('is-right');
            else if (i === r.chosen) b.classList.add('is-wrong');
          });
          if (r.explanation) {
            var exp = ATH.el('div', { class: 'drill-exp' });
            exp.textContent = r.explanation;
            qBox.appendChild(exp);
          }
        });
        var score = ATH.el('div', { class: 'drill-score' });
        score.innerHTML = '<span class="n">' + res.score + '/' + res.total + '</span><span>نتيجتك — ' +
          (res.score === res.total ? 'كامل صح، برافو' : res.score >= res.total / 2 ? 'كويس، راجع الشرح تحت' : 'محتاج تراجع الدرس تاني') + '</span>';
        drill.appendChild(score);
        scrollBottom(true);
        ATH.announce('النتيجة ' + res.score + ' من ' + res.total);
        if (st.user) {
          ATH.api('/api/quiz/submit-score', { method: 'POST', body: { score: res.score, total: res.total, topic: topic } })
            .then(function (d) { if (d && d.bonusPoints) ATH.toast('+' + d.bonusPoints + ' نقطة', 'ok'); })
            .catch(function () {});
        }
      }).catch(function (e) {
        submit.disabled = false;
        submit.textContent = 'صحّح إجاباتي';
        ATH.toast(e.message || 'مش قادر أصحح دلوقتي', 'error');
      });
    });
    actions.appendChild(submit);
    drill.appendChild(actions);
    body.appendChild(drill);
    wrap.appendChild(body);
    return wrap;
  }

  /* ── الخيوط ── */
  ATH.renderThreadList = function () {
    var host = $('#threadList');
    if (!host) return;
    host.innerHTML = '';
    if (!st.threads.length) {
      var empty = ATH.el('div', { class: 'thread-meta', style: 'padding:8px 12px' });
      empty.textContent = st.user ? 'مفيش محادثات محفوظة بعد' : 'سجّل دخولك تحفظ محادثاتك';
      host.appendChild(empty);
      return;
    }
    st.threads.forEach(function (t) {
      var b = ATH.el('button', { class: 'thread-item' + (t.id === st.threadId ? ' is-on' : ''), type: 'button' });
      b.innerHTML = '<span class="thread-title">' + fmt().escapeHtml(t.title || 'محادثة') + '</span>' +
        '<span class="thread-meta">' + ATH.relative(t.updated_at) + '</span>';
      b.addEventListener('click', function () { ATH.openThread(t.id); ATH.go('chat'); });
      host.appendChild(b);
    });
  };

  ATH.refreshThreadList = function () {
    if (!st.user) { st.threads = []; ATH.renderThreadList(); return Promise.resolve(); }
    return ATH.api('/api/threads').then(function (d) {
      st.threads = (d && d.threads) || [];
      ATH.renderThreadList();
    }).catch(function () {});
  };

  ATH.openThread = function (id) {
    st.threadId = id;
    try { localStorage.setItem('ath-thread', id); } catch (e) {}
    ATH.renderThreadList();
    return ATH.api('/api/thread/' + encodeURIComponent(id)).then(function (d) {
      st.turns = (d.turns || []).filter(function (t) { return t && t.status !== 'error'; });
      renderAll();
    }).catch(function () {
      st.turns = [];
      renderAll();
    });
  };

  ATH.newThread = function () {
    st.threadId = null;
    st.turns = [];
    try { localStorage.removeItem('ath-thread'); } catch (e) {}
    renderAll();
    ATH.go('chat');
    ATH.renderThreadList();
    setTimeout(function () { $('#chatInput').focus(); }, 80);
  };

  /* ── سياق الدرس ── */
  var GRADES = ['', 'الأول الابتدائي', 'الثاني الابتدائي', 'الثالث الابتدائي', 'الرابع الابتدائي', 'الخامس الابتدائي', 'السادس الابتدائي',
    'الأول الإعدادي', 'الثاني الإعدادي', 'الثالث الإعدادي', 'الأول الثانوي', 'الثاني الثانوي', 'الثالث الثانوي'];
  var SUBJECTS = [['math', 'رياضيات'], ['science', 'علوم'], ['physics', 'فيزياء'], ['chemistry', 'كيمياء'], ['biology', 'أحياء']];

  function renderCtx() {
    $('#ctxGrade').textContent = st.grade ? 'الصف ' + GRADES[Number(st.grade)] : 'الصف';
    var sub = SUBJECTS.filter(function (s) { return s[0] === st.subject; })[0];
    $('#ctxSubject').textContent = sub ? sub[1] : 'المادة';
    $('#ctxLesson').textContent = st.lesson && st.lesson.title ? st.lesson.title : 'الدرس';
    $('#ctxGrade').classList.toggle('is-on', !!st.grade);
    $('#ctxSubject').classList.toggle('is-on', !!st.subject);
    $('#ctxLesson').classList.toggle('is-on', !!st.lesson);
  }

  function openCtx() {
    var d = ATH.el('div', { class: 'dialog' });
    d.innerHTML = '<div class="dialog-card" role="dialog" aria-modal="true" aria-label="اختيار الصف والمادة والدرس">' +
      '<div class="dialog-head"><div><h2 class="dialog-title">خلي الشرح على مقاسك</h2>' +
      '<p class="dialog-sub">اختار صفك ومادتك — والدرس لو حبيت — والرد هيبقى بمستوى منهجك.</p></div>' +
      '<button class="btn-icon" data-close type="button" aria-label="إغلاق"><svg class="ico" aria-hidden="true"><use href="#ic-close"/></svg></button></div>' +
      '<div class="stack">' +
      '<div class="field"><label class="label" for="ctxGradeSel">الصف الدراسي</label><select class="select" id="ctxGradeSel"></select></div>' +
      '<div class="field"><label class="label" for="ctxSubjectSel">المادة</label><select class="select" id="ctxSubjectSel"></select></div>' +
      '<div class="field"><label class="label" for="ctxLessonSel">الدرس (اختياري)</label><select class="select" id="ctxLessonSel"><option value="">من غير درس محدد</option></select></div>' +
      '</div></div>';
    document.body.appendChild(d);
    requestAnimationFrame(function () { d.classList.add('is-on'); });
    var close = function () { d.classList.remove('is-on'); setTimeout(function () { d.remove(); }, 200); };
    d.addEventListener('click', function (e) { if (e.target === d || e.target.closest('[data-close]')) close(); });

    var gSel = $('#ctxGradeSel', d), sSel = $('#ctxSubjectSel', d), lSel = $('#ctxLessonSel', d);
    gSel.innerHTML = '<option value="">كل الصفوف</option>' + GRADES.slice(1).map(function (g, i) {
      return '<option value="' + (i + 1) + '"' + (String(st.grade) === String(i + 1) ? ' selected' : '') + '>' + g + '</option>';
    }).join('');
    sSel.innerHTML = '<option value="">كل المواد</option>' + SUBJECTS.map(function (s) {
      return '<option value="' + s[0] + '"' + (st.subject === s[0] ? ' selected' : '') + '>' + s[1] + '</option>';
    }).join('');

    function loadLessons() {
      lSel.innerHTML = '<option value="">من غير درس محدد</option>';
      if (!gSel.value) return;
      ATH.api('/api/curriculum/' + gSel.value).then(function (data) {
        (data.subjects || []).forEach(function (sub) {
          if (sSel.value && sub.slug !== sSel.value) return;
          (sub.lessons || []).forEach(function (l) {
            var o = ATH.el('option', { value: String(l.id) });
            o.textContent = l.title;
            lSel.appendChild(o);
          });
        });
      }).catch(function () {});
    }
    gSel.addEventListener('change', loadLessons);
    sSel.addEventListener('change', loadLessons);
    loadLessons();

    var save = ATH.el('button', { class: 'btn btn-primary btn-block', type: 'button' });
    save.textContent = 'تمام';
    save.style.marginTop = 'var(--s4)';
    save.addEventListener('click', function () {
      st.grade = gSel.value;
      st.subject = sSel.value;
      var opt = lSel.options[lSel.selectedIndex];
      st.lesson = lSel.value ? { id: Number(lSel.value), title: opt ? opt.textContent : '' } : null;
      renderCtx();
      close();
    });
    d.querySelector('.dialog-card').appendChild(save);
  }

  /* ── تهيئة ── */
  ATH.initChat = function () {
    renderCtx();
    setMode('explain');

    $('#modeChips').addEventListener('click', function (e) {
      var b = e.target.closest('.mode-chip');
      if (!b) return;
      setMode(b.dataset.mode);
      if (b.dataset.mode === 'homework' && !st.image) $('#imageInput').click();
      $('#chatInput').focus();
    });

    $('#attachBtn').addEventListener('click', function () { $('#imageInput').click(); });
    $('#imageInput').addEventListener('change', function (e) {
      handleFile(e.target.files && e.target.files[0]);
      e.target.value = '';
    });

    var input = $('#chatInput');
    input.addEventListener('input', function () {
      input.style.height = 'auto';
      input.style.height = Math.min(180, input.scrollHeight) + 'px';
    });
    input.addEventListener('keydown', function (e) {
      if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); $('#chatForm').requestSubmit(); }
    });

    $('#chatForm').addEventListener('submit', function (e) {
      e.preventDefault();
      if (st.busy) return;
      var text = input.value.trim();
      var mode = st.mode;
      if (!text && !st.image) { ATH.toast('اكتب سؤالك أو ارفق صورة'); input.focus(); return; }
      if (mode === 'homework' && !st.image) { ATH.toast('حل الواجب محتاج صورة — اضغط على الكاميرا'); $('#imageInput').click(); return; }

      st.lastQuestion = text || 'صورة الواجب';
      var image = st.image;
      st.lastSend = { text: text, image: image, mode: mode };
      st.turns.push({ role: 'user', text: text, mode: mode, image: image ? { thumb: image.thumb } : null, created_at: new Date().toISOString() });
      input.value = '';
      input.style.height = 'auto';
      st.image = null;
      renderAttach();
      renderAll();
      scrollBottom(true);

      runSend();
    });

    $('#ctxGrade').addEventListener('click', openCtx);
    $('#ctxSubject').addEventListener('click', openCtx);
    $('#ctxLesson').addEventListener('click', openCtx);

    ATH.views.chat = function () { scrollBottom(false); };
  };

  ATH.chatBoot = function () {
    var saved = null;
    try { saved = localStorage.getItem('ath-thread'); } catch (e) {}
    if (saved) {
      st.threadId = saved;
      ATH.openThread(saved).then(function () { if (!st.turns.length) st.threadId = saved; });
    } else {
      renderEmpty();
    }
  };
})();
