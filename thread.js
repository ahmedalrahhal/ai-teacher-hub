/* ═══ سطح السؤال كخيط محادثة ═══
   مش بيعيد بناء منطق السؤال: بياخد بطاقة السؤال القديمة وبيحوّلها خيط فقاعات.
   askAI الأصلي هو اللي بيجيب الإجابة (بث أو JSON)، وإحنا بس بنلفّه ونحط الناتج في فقاعة. */
(function () {
  'use strict';
  var panel = document.getElementById('tab-ask');
  var qInput = document.getElementById('questionInput');
  var respCard = document.getElementById('responseCard');
  if (!panel || !qInput || !respCard || !window.askAI) return;

  var qCard = qInput.closest('.question-card');
  var respBody = document.getElementById('responseBody');
  var imagePreview = document.getElementById('imagePreview');
  var imageThumb = document.getElementById('imagePreviewThumb');
  var imageInput = document.getElementById('imageInput');
  var imagePrompt = document.getElementById('imageAttachPrompt');
  var charCount = document.getElementById('charCount');
  var actionButtons = qCard ? qCard.querySelector('.action-buttons') : null;
  qInput.rows = 1;
  qInput.placeholder = 'اكتب سؤالك…';
  var lastMode = 'explain';
  var liveBubble = null;
  /* كل تبديل بيزوّد الرقم ده، فأي رسم لسه في الطريق بيتلغي بدل ما يرسم فوق سطح جديد */
  var surfaceGen = 0;
  var sending = false;

  /* ── الهيكل ── */
  var root = document.createElement('div');
  root.className = 'thread-root';
  var list = document.createElement('div');
  list.className = 'thread';
  list.id = 'threadList';
  list.setAttribute('role', 'log');
  /* كانت polite: كل رد كان بيتعلن كله تاني مع كل جزء من البث. الإعلان بقى من
     #a11yLive في setUIState (تحضير / جاهز / فشل) مرة واحدة لكل حالة. */
  list.setAttribute('aria-live', 'off');
  list.setAttribute('aria-label', 'المحادثة مع المعلم الذكي');
  /* شريط بيقول الدرس اللي الأسئلة بتتحسب عليه، عشان ما يبقاش سكوب مخفي */
  var scopeChip = document.createElement('div');
  scopeChip.className = 'th-scope';
  scopeChip.hidden = true;
  scopeChip.setAttribute('role', 'status');
  scopeChip.innerHTML = '<span class="th-scope-txt"></span><button type="button" class="th-scope-x" aria-label="شيل الدرس من الأسئلة">مسح</button>';
  var scopeTxt = scopeChip.querySelector('.th-scope-txt');
  scopeChip.querySelector('.th-scope-x').addEventListener('click', function(){
    var sel = document.getElementById('lessonSelect');
    if (sel) { sel.value = ''; sel.dispatchEvent(new Event('change', { bubbles: true })); }
    syncScope();
  });
  function syncScope() {
    var sel = document.getElementById('lessonSelect');
    var name = '';
    if (sel && sel.value) {
      var opt = sel.options[sel.selectedIndex];
      name = opt ? (opt.textContent || '').trim() : '';
    }
    if (name) {
      scopeTxt.innerHTML = 'الأسئلة هنا بتتحسب على درس: <b>' + name + '</b>';
      scopeChip.hidden = false;
    } else {
      scopeTxt.textContent = '';
      scopeChip.hidden = true;
    }
  }
  window.__syncLessonScope = syncScope;
  ['lessonSelect', 'gradeSelect'].forEach(function (id) {
    var el = document.getElementById(id);
    if (el) el.addEventListener('change', function () { setTimeout(syncScope, 0); });
  });
  setTimeout(syncScope, 0);
  root.appendChild(list);
  root.insertBefore(scopeChip, list);

  var composer = document.createElement('div');
  composer.className = 'composer';
  composer.id = 'threadComposer';
  /* الشريط ده بيتنقل لآخر <body> فبقى بره <main>، وكل محتواه كان بيبقى خارج أي معلم
     (axe: region). دور region باسم واضح بيرجّعه معلمًا ويوصّف نفسه لقارئ الشاشة. */
  composer.setAttribute('role', 'region');
  composer.setAttribute('aria-label', 'كتابة السؤال وإرساله');

  var attachRow = document.createElement('div');
  attachRow.className = 'th-attach';
  if (imagePreview) attachRow.appendChild(imagePreview);
  if (charCount) attachRow.appendChild(charCount);

  composer.appendChild(attachRow);
  if (actionButtons) { actionButtons.classList.add('th-modes'); composer.appendChild(actionButtons); }

  /* الصف بيلف بدل ما يتزحلق: مفيش طرف مستخبي، فمفيش تخفيف على أي ناحية */
  if (actionButtons) actionButtons.classList.remove('fade-left', 'fade-right');

  var bar = document.createElement('div');
  bar.className = 'th-bar';
  var wrap = qCard ? qCard.querySelector('.textarea-wrap') : null;
  if (wrap) bar.appendChild(wrap);
  var sendBtn = document.createElement('button');
  sendBtn.type = 'button';
  sendBtn.className = 'th-btn th-send';
  sendBtn.id = 'threadSend';
  sendBtn.setAttribute('aria-label', 'ابعت السؤال');
  sendBtn.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M4 12h15"/><path d="M13 6l6 6-6 6"/></svg>';
  bar.appendChild(sendBtn);
  composer.appendChild(bar);
  /* الكاميرا جوه الحقل نفسه: صف واحد فيه النص والميكروفون والكاميرا، والإرسال جنبه */
  if (imagePrompt) { imagePrompt.classList.add('th-photo'); wrap.appendChild(imagePrompt); }

  panel.appendChild(root);
  panel.classList.add('th-thread');
  function syncAsk() { document.body.classList.toggle('th-ask', panel.classList.contains('active')); }
  syncAsk();
  /* ارتفاع الشريط بيتغيّر مع الأوضاع ولفّ الشرايط، والخيط لازم يسيب مساحته بالظبط */
  function syncComposerH() {
    try {
      document.documentElement.style.setProperty('--composer-h', Math.round(composer.getBoundingClientRect().height) + 'px');
      /* ارتفاع الرأس الفعلي بدل رقم مفترض: الخيط يبدأ تحته بالظبط */
      var band = headBand();
      if (band > 0) document.documentElement.style.setProperty('--thread-head', Math.round(band) + 'px');
    } catch (e) {}
  }
  if (window.ResizeObserver) { try { new ResizeObserver(syncComposerH).observe(composer); } catch (e) {} }
  window.addEventListener('resize', syncComposerH);
  setTimeout(syncComposerH, 0);
  document.addEventListener('click', function () { setTimeout(syncAsk, 60); }, true);
  document.body.appendChild(composer);
  if (qCard) qCard.classList.add('th-original');

  /* ── الحالة الفاضية ── */
  var empty = document.createElement('div');
  empty.className = 'th-empty';
  var greetName = '';
  try {
    var un = document.getElementById('authUserName');
    if (un && un.textContent.trim()) greetName = un.textContent.trim().split(/\s+/)[0];
  } catch (e) {}
  empty.innerHTML = '<div class="th-empty-mark" aria-hidden="true"><svg viewBox="0 0 24 24" focusable="false"><path d="M13.4 1.5 4.2 13.4c-.4.5 0 1.3.7 1.3h5.2l-1 7.6c-.1.8.9 1.2 1.4.5l9.3-12c.4-.5 0-1.3-.7-1.3h-5.3l.9-7.4c.1-.8-.9-1.2-1.3-.6Z" fill="currentColor"/></svg></div>' +
    '<h2 class="th-greet">مرحبًا' + (greetName ? '، ' + greetName : '') + '</h2>' +
    '<p class="th-greet-sub">اسأل أي حاجة عشان نبدأ</p>' +
    /* أمثلة أسئلة حقيقية بدل أسماء الأوضاع: الشريط تحت فيه أسماء الأوضاع خلاص،
       فالبطاقات هنا بتوريه الشكل اللي السؤال بياخده بدل ما تكرّر نفس الكلام. */
    '<div class="th-starters">' +
    '<button type="button" class="th-starter" data-start="explain" data-q="اشرحلي درس الضوء بطريقة سهلة">اشرحلي درس الضوء بطريقة سهلة</button>' +
    '<button type="button" class="th-starter" data-start="homework" data-q="حلّي معايا مسألة السرعة خطوة بخطوة">حلّي معايا مسألة السرعة خطوة بخطوة</button>' +
    '<button type="button" class="th-starter" data-start="quiz" data-q="اختبرني في درس الضوء بـ٣ أسئلة">اختبرني في درس الضوء بـ٣ أسئلة</button>' +
    '</div>';
  list.appendChild(empty);

  /* البطاقة بتحطّ الوضع وتكتب السؤال في الشريط، وبس. مفيش إرسال من غير ما هو
     يدوس: الأمثلة دي عشان يشوف شكل السؤال اللي المفروض يكتبه، ويقدر يعدّله. */
  list.addEventListener('click', function (e) {
    var b = e.target.closest('[data-start]');
    if (!b) return;
    lastMode = b.getAttribute('data-start') || lastMode;
    qInput.value = b.getAttribute('data-q') || '';
    qInput.focus();
    qInput.dispatchEvent(new Event('input', { bubbles: true }));
  });

  /* ── المحادثات: قائمة محفوظة على الجهاز، وسطح بيختار منها ── */
  var LIST_KEY = 'aithreads-v1';
  var MAX_THREADS = 40;
  function readList() {
    try { var a = JSON.parse(localStorage.getItem(LIST_KEY) || '[]'); return Array.isArray(a) ? a : []; } catch (e) { return []; }
  }
  function writeList(a) { try { localStorage.setItem(LIST_KEY, JSON.stringify(a.slice(0, MAX_THREADS))); } catch (e) {} }
  function entryIndex(a, id) { for (var i = 0; i < a.length; i++) if (a[i] && a[i].id === id) return i; return -1; }
  /* بيحرّك المحادثة لأول القائمة ويحدّث عنوانها/تاريخها من غير ما يضيع حاجة */
  function touchThread(id, patch) {
    if (!id) return null;
    var a = readList();
    var i = entryIndex(a, id);
    var e = i >= 0 ? a.splice(i, 1)[0] : { id: id, title: '', updated_at: '' };
    if (patch) {
      if (patch.title) e.title = patch.title;
      if (patch.updated_at) e.updated_at = patch.updated_at;
    }
    if (!e.updated_at) e.updated_at = new Date().toISOString();
    a.unshift(e);
    writeList(a);
    return e;
  }
  function currentThreadId() {
    try { return localStorage.getItem(THREAD_KEY) || window.__threadId || null; } catch (e) { return window.__threadId || null; }
  }
  function setCurrentThread(id) {
    window.__threadId = id;
    try { localStorage.setItem(THREAD_KEY, id); } catch (e) {}
  }
  /* ── القائمة بقت من السيرفر لما يكون مسجّل دخول ──
     قبل كده كانت على الجهاز بس، فمحادثاته على التليفون مكانتش موجودة على اللابتوب.
     لو مش مسجّل دخول (أو السيرفر ما ردّش) بيفضل شغّال على النسخة المحلية زي الأول. */
  function mergeServerList(serverThreads) {
    var local = readList();
    var localById = {};
    local.forEach(function (e) { if (e && e.id) localById[e.id] = e; });
    var seen = {};
    var out = [];
    serverThreads.forEach(function (s) {
      if (!s || !s.id || seen[s.id]) return;
      seen[s.id] = 1;
      var prev = localById[s.id];
      out.push({ id: s.id, title: s.title || (prev && prev.title) || '', updated_at: s.updated_at || (prev && prev.updated_at) || '' });
    });
    /* محادثة اتعملت قبل الدخول: بتفضل في القائمة لحد ما تتنسب للحساب */
    local.forEach(function (e) { if (e && e.id && !seen[e.id]) out.push(e); });
    writeList(out);
  }
  function syncFromServer(done) {
    /* done(ok): ok=false لو السيرفر مردّش، عشان السطح يفرّق بين «مفيش محادثات» و«مقدرناش نجيبها» */
    fetch('/api/threads', { credentials: 'same-origin' })
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (d) {
        if (d && d.logged_in && Array.isArray(d.threads)) mergeServerList(d.threads);
        if (typeof done === 'function') done(!!d);
      })
      .catch(function () { if (typeof done === 'function') done(false); });
  }
  function claimCurrentThread() {
    var id = currentThreadId();
    if (!id) return;
    fetch('/api/thread/claim', {
      method: 'POST', credentials: 'same-origin',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ thread_id: id })
    }).then(function () { syncFromServer(); }).catch(function () {});
  }

  function titleFrom(text) {
    var t = String(text || '').replace(/\s+/g, ' ').trim();
    if (!t) return '';
    return t.length > 40 ? t.slice(0, 40).trim() + '…' : t;
  }
  function arDate(iso) {
    var d = iso ? new Date(iso) : null;
    if (!d || isNaN(d.getTime())) return '';
    var diff = Math.floor((Date.now() - d.getTime()) / 86400000);
    if (diff <= 0) return 'النهاردة';
    if (diff === 1) return 'امبارح';
    if (diff < 7) return 'آخر ' + diff + ' أيام';
    var p = function (n) { return (n < 10 ? '0' : '') + n; };
    return p(d.getDate()) + '/' + p(d.getMonth() + 1);
  }

  /* الصف: محادثة جديدة على بداية السطر، العنوان في النص، المحادثات على الطرف التاني */
  var headRow = document.createElement('div');
  headRow.className = 'th-head';
  headRow.setAttribute('role', 'group');
  headRow.setAttribute('aria-label', 'المحادثات');

  var newBtn = document.createElement('button');
  newBtn.type = 'button';
  newBtn.className = 'th-head-btn th-new';
  newBtn.setAttribute('aria-label', 'محادثة جديدة');
  newBtn.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M12 5v14"/><path d="M5 12h14"/></svg>';

  /* عنوان المحادثة هو عنوان الصفحة الفعلي على شاشة «اسأل»، وبيبقى موجود في كل الحالات
     (قبل أي سؤال وبعد ما المحادثة تمتلي). span كان بيسيب الصفحة من غير h1 خالص. */
  var headTitle = document.createElement('h1');
  headTitle.className = 'th-head-title';
  headTitle.textContent = 'محادثة جديدة';

  var listBtn = document.createElement('button');
  listBtn.type = 'button';
  listBtn.className = 'th-head-btn th-list-btn';
  listBtn.setAttribute('aria-label', 'المحادثات السابقة');
  listBtn.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M4 6h16"/><path d="M4 12h16"/><path d="M4 18h16"/></svg>';

  /* المحادثة الصوتية من هنا: قبل كده كانت متاحة بس من زرار مخفي في الهيرو */
  var voiceChatBtn = document.createElement('button');
  voiceChatBtn.type = 'button';
  voiceChatBtn.className = 'th-head-btn th-voice-btn';
  voiceChatBtn.setAttribute('aria-label', 'المحادثة الصوتية');
  voiceChatBtn.title = 'المحادثة الصوتية';
  voiceChatBtn.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M12 3a3 3 0 0 1 3 3v5a3 3 0 0 1-6 0V6a3 3 0 0 1 3-3z"/><path d="M19 11a7 7 0 0 1-14 0"/><path d="M12 18v3"/></svg>';
  voiceChatBtn.addEventListener('click', function () {
    if (typeof window.__openVoiceChat === 'function') window.__openVoiceChat();
  });

  headRow.appendChild(newBtn);
  headRow.appendChild(headTitle);
  headRow.appendChild(voiceChatBtn);
  headRow.appendChild(listBtn);
  /* الصف بيدخل جوه صف اللوجو نفسه: سطح السؤال ليه صف واحد فوق، مش صفين */
  var brandBar = document.querySelector('.logos-bar');
  if (brandBar) { brandBar.appendChild(headRow); } else { root.insertBefore(headRow, list); }

  function setHeadTitle(t) { headTitle.textContent = t || 'محادثة جديدة'; }

  /* سطح المحادثات: نفس شكل السطح السفلي اللي في الموقع */
  var sheet = document.createElement('div');
  sheet.className = 'th-sheet hidden';
  sheet.id = 'threadSheet';
  sheet.setAttribute('role', 'dialog');
  sheet.setAttribute('aria-modal', 'true');
  sheet.setAttribute('aria-label', 'المحادثات السابقة');
  sheet.innerHTML = '<div class="th-sheet-inner">'
    + '<div class="th-sheet-head"><span>المحادثات السابقة</span>'
    + '<button type="button" class="th-sheet-close" aria-label="إغلاق">✕</button></div>'
    + '<div class="th-sheet-list" role="list"></div></div>';
  document.body.appendChild(sheet);

  /* state: 'loading' لسه بيجيب، 'failed' فشل. القائمة المحلية بتتعرض في الحالتين لو فيها حاجة */
  function renderSheet(state) {
    var box = sheet.querySelector('.th-sheet-list');
    box.innerHTML = '';
    /* مدخل من غير عنوان = محادثة اتفتحت ومحدش سأل فيها (العنوان بيتحط مع أول سؤال)، فمش بتتعرض */
    var a = readList().filter(function (e) { return e && e.title; });
    var cur = currentThreadId();
    if (!a.length) {
      var p = document.createElement('p');
      p.className = 'th-sheet-empty';
      if (state === 'loading') {
        p.setAttribute('role', 'status');
        p.textContent = 'بنحمّل محادثاتك…';
      } else if (state === 'failed') {
        p.setAttribute('role', 'alert');
        p.textContent = 'مقدرناش نجيب محادثاتك دلوقتي. ';
        var rb = document.createElement('button');
        rb.type = 'button';
        rb.className = 'th-sheet-retry';
        rb.textContent = 'حاول تاني';
        rb.addEventListener('click', openSheet);
        p.appendChild(rb);
      } else {
        p.textContent = 'مفيش محادثات محفوظة لسه';
      }
      box.appendChild(p);
      return;
    }
    a.forEach(function (e) {
      var row = document.createElement('button');
      row.type = 'button';
      row.className = 'th-sheet-row' + (e.id === cur ? ' is-current' : '');
      row.setAttribute('role', 'listitem');
      var t = document.createElement('span');
      t.className = 'th-sheet-title';
      t.textContent = e.title || 'محادثة من غير عنوان';
      var d = document.createElement('span');
      d.className = 'th-sheet-date';
      d.textContent = arDate(e.updated_at);
      row.appendChild(t);
      row.appendChild(d);
      row.addEventListener('click', function () { openThread(e.id); });
      box.appendChild(row);
    });
  }
  function openSheet() {
    renderSheet('loading');
    sheet.classList.remove('hidden');
    /* القائمة بتتحدّث من السيرفر كل مرة يتفتح السطح: جهاز تاني بيدخل من هنا */
    syncFromServer(function (ok) { if (!sheet.classList.contains('hidden')) renderSheet(ok ? undefined : 'failed'); });
  }
  function closeSheet() { sheet.classList.add('hidden'); }
  sheet.addEventListener('click', function (e) {
    if (e.target === sheet || (e.target.closest && e.target.closest('.th-sheet-close'))) closeSheet();
  });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape') closeSheet(); });

  /* ── تبديل المحادثة ── */
  function switchFail(msg) {
    if (window.showToast) { try { window.showToast(msg, 'error'); } catch (e) {} }
  }
  /* الصورة والوضع مش بينقلوا لمحادثة تانية: الطالب ممكن يبعت سؤال في محادثة جديدة
     والإجابة تطلع عن صورة حطها قبل كده */
  function clearImageAttachment() {
    if (typeof window.__clearAttachment === 'function') { try { window.__clearAttachment(); return; } catch (e) {} }
    if (imagePreview) imagePreview.classList.add('hidden');
    if (imagePrompt) imagePrompt.classList.remove('hidden');
    if (imageThumb) imageThumb.removeAttribute('src');
  }
  function resetMode() {
    lastMode = 'explain';
    var chips = document.querySelectorAll('.composer .action-btn');
    for (var i = 0; i < chips.length; i++) { chips[i].classList.remove('active-btn'); chips[i].setAttribute('aria-pressed', 'false'); }
    if (chips.length) { chips[0].classList.add('active-btn'); chips[0].setAttribute('aria-pressed', 'true'); }
    if (typeof window.__resetMode === 'function') { try { window.__resetMode(); } catch (e) {} }
  }
  function clearRetry() {
    if (typeof window.__clearRetry === 'function') { try { window.__clearRetry(); } catch (e) {} }
  }

  var switching = false;
  function newChat(quiet) {
    if (switching) return;
    switching = true;
    var gen = ++surfaceGen;    /* من هنا أي رسم قديم مش مسموح له يملا السطح */
    clearImageAttachment();
    resetMode();
    clearRetry();
    qInput.value = '';
    qInput.dispatchEvent(new Event('input', { bubbles: true }));
    /* السطح بيتفضّى هنا على طول، مش لما رد السيرفر يرجع: لو الطالب كتب وبعت
       السؤال في الفترة دي، كان الرد المتأخر بيمسحه */
    list.innerHTML = '';
    list.appendChild(empty);
    syncLive();
    setHeadTitle('');
    closeSheet();
    if (quiet !== true) { qInput.focus(); if (window.scrollTo) window.scrollTo(0, 0); }
    return jpost('/api/thread/start', {}).then(function (d) {
      switching = false;
      if (gen !== surfaceGen) return;          /* الطالب بدّل تاني وهو في الطريق */
      if (!d || !d.thread_id) { switchFail('مقدرتش أبدأ محادثة جديدة، جرّب تاني.'); return; }
      setCurrentThread(d.thread_id);
      if (window.__clearThreadHistory) window.__clearThreadHistory();
      touchThread(d.thread_id, { title: '' });
    }, function () { switching = false; switchFail('مقدرتش أبدأ محادثة جديدة، جرّب تاني.'); });
  }
  function openThread(id) {
    if (!id || switching) return;
    switching = true;
    var gen = ++surfaceGen;    /* الرسم ده بس هو اللي مسموح له يملا السطح */
    closeSheet();
    clearImageAttachment();
    resetMode();
    clearRetry();
    return fetch('/api/thread/' + encodeURIComponent(id))
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (data) {
        switching = false;
        if (gen !== surfaceGen) return;         /* السطح اتبدّل وهو في الطريق: النتيجة بتترمي */
        if (!data || !data.thread_id) { switchFail('مقدرتش أفتح المحادثة، جرّب تاني.'); return; }
        setCurrentThread(data.thread_id);
        if (window.__clearThreadHistory) window.__clearThreadHistory();
        list.innerHTML = '';
        (data.turns || []).forEach(renderTurn);
        if (!(data.turns || []).length) list.appendChild(empty);
        var first = (data.turns || []).filter(function (t) { return t && t.role === 'user' && typeof t.text === 'string' && t.text.trim(); })[0];
        var title = titleFrom(first ? first.text : '');
        touchThread(data.thread_id, { title: title, updated_at: data.updated_at || new Date().toISOString() });
        setHeadTitle(title);
        if (window.scrollTo) window.scrollTo(0, 0);
      })
      .catch(function () {
        switching = false;
        if (gen === surfaceGen) switchFail('مقدرتش أفتح المحادثة، جرّب تاني.');
      });
  }
  newBtn.addEventListener('click', function () { newChat(); });
  listBtn.addEventListener('click', function () { openSheet(); });

  /* ── فقاعات ── */
  function nearBottom() {
    return window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 160;
  }
  function toBottom() { window.scrollTo(0, document.documentElement.scrollHeight); }

  /* المحادثة الحيّة: شريط الشركاء مش جزء منها */
  function syncLive() {
    document.body.classList.toggle('th-live', !!list.querySelector('.turn'));
  }
  function addUserTurn(text, thumb, missing) {
    if (empty.parentNode) empty.parentNode.removeChild(empty);
    syncLive();
    var turn = document.createElement('div');
    turn.className = 'turn user';
    var b = document.createElement('div');
    b.className = 'bubble';
    if (thumb) {
      var im = document.createElement('img');
      im.className = 'th-photo-bubble';
      im.src = thumb; im.alt = 'الصورة المرفقة';
      im.onerror = function () { if (im.parentNode) im.parentNode.removeChild(im); };
      b.appendChild(im);
    }
    if (missing) {
      var miss = document.createElement('div');
      miss.className = 'th-photo-missing';
      miss.textContent = 'الصورة مش محفوظة';
      b.appendChild(miss);
    }
    if (text) {
      var p = document.createElement('div');
      p.className = 'th-text';
      p.textContent = text;
      b.appendChild(p);
    }
    turn.appendChild(b);
    list.appendChild(turn);
    if (nearBottom()) toBottom();
    return turn;
  }

  function addAiTurn() {
    var turn = document.createElement('div');
    turn.className = 'turn ai';
    var b = document.createElement('div');
    b.className = 'bubble ai-live';
    /* كارت الرد واحد بيتنقل بين الأدوار: لازم يتفضّى قبل ما يتنقل.
       من غير التفريغ، أي مسار ما بيكتبش نص جديد (زي فشل البث + فشل المسار العادي)
       بيسيب إجابة الدور اللي قبله في الدور الجديد، وfinalize بتقراها كأنها إجابة. */
    if (respBody) respBody.innerHTML = '';
    var staleErr = respCard.querySelector('.error-state');
    if (staleErr) staleErr.classList.add('hidden');
    b.appendChild(respCard);
    turn.appendChild(b);
    list.appendChild(turn);
    syncLive();
    if (nearBottom()) toBottom();
    return turn;
  }

  /* أول الإجابة يبان تحت الشريط المثبّت، مش مستخبّي وراه */
  function headBand() {
    var tops = [document.querySelector('.header-nav'), document.querySelector('.header')];
    var out = 0;
    for (var i = 0; i < tops.length; i++) {
      if (!tops[i]) continue;
      var r = tops[i].getBoundingClientRect();
      if (r.height && r.bottom > out) out = Math.round(r.bottom);
    }
    return out;
  }
  function settleAnswer(turn) {
    function apply() {
      if (!turn || !turn.querySelector) return;
      var bubble = turn.querySelector('.bubble');
      if (!bubble) return;
      var band = headBand() + 12;
      var r = bubble.getBoundingClientRect();
      var comp = document.getElementById('threadComposer');
      var cr = comp ? comp.getBoundingClientRect() : null;
      var room = (cr ? cr.top : window.innerHeight) - band - 12;
      if (r.height > room) { toBottom(); return; }
      var target = Math.round(window.scrollY + r.top - band);
      if (target > 0 && Math.abs(target - window.scrollY) > 1) window.scrollTo(0, target);
    }
    apply();
    if (window.requestAnimationFrame) requestAnimationFrame(apply);
    setTimeout(apply, 140);
    setTimeout(apply, 380);
  }

  function finalize(turn) {
    if (!turn) return;
    var bubble = turn.querySelector('.bubble');
    if (!bubble) return;
    var html = respBody ? respBody.innerHTML : '';
    var txt = respBody ? (respBody.innerText || '').trim() : '';
    var typing = bubble.querySelector('.th-typing');
    if (typing) typing.parentNode.removeChild(typing);
    bubble.classList.remove('ai-live');
    if (!txt) {
      /* الفشل دايمًا بشكل الخيط الجديد، مش بكارت الخطأ القديم.
         رسالة السيرفر بتتسجل في الكونسول للتشخيص، مش بتتعرض للطالب:
         الواجهة عربية بالكامل ورسالة السيرفر إنجليزي غالبًا. */
      var em = document.getElementById('errorMsg');
      var detail = em ? (em.innerText || '').trim() : '';
      if (detail && window.console) console.warn('[ask-ai] failure:', detail);
      /* حد المعدل مش عطل في الموديل: بنقول للطالب يستنى قد إيه بدل الرسالة العامة */
      var special = (window.__thFailKind === 'photo-minute' && window.__thFailText) ? window.__thFailText : '';
      window.__thFailKind = null;
      window.__thFailText = null;
      var failBox = document.createElement('div');
      failBox.className = 'th-fail';
      var failMsg = document.createElement('span');
      failMsg.textContent = special || 'مقدرتش أجيب إجابة. جرّب تاني.';
      var rb = document.createElement('button');
      rb.type = 'button';
      rb.className = 'th-retry';
      rb.textContent = 'أعد المحاولة';
      rb.addEventListener('click', function () {
        if (typeof retryPayload === 'undefined' || !retryPayload) return;
        /* الإعادة بتروح للمحادثة الحالية، مش للمحادثة اللي كانت مفتوحة وقت الفشل */
        var rp = Object.assign({}, retryPayload.payload, { thread_id: currentThreadId() });
        ask(retryPayload.mode, rp);
      });
      failBox.appendChild(failMsg);
      failBox.appendChild(rb);
      bubble.innerHTML = '';
      bubble.appendChild(failBox);
      return;
    }
    var snap = document.createElement('div');
    snap.className = 'th-answer';
    snap.innerHTML = html;
    bubble.innerHTML = '';
    bubble.appendChild(snap);
    var tools = document.createElement('div');
    tools.className = 'th-tools';
    var copy = document.createElement('button');
    copy.type = 'button'; copy.textContent = 'نسخ';
    copy.addEventListener('click', function () {
      navigator.clipboard.writeText(txt).then(function () {
        copy.textContent = 'تم النسخ';
        setTimeout(function () { copy.textContent = 'نسخ'; }, 1600);
      });
    });
    var listen = document.createElement('button');
    listen.type = 'button'; listen.textContent = 'استمع';
    listen.addEventListener('click', function () { if (window.speak) window.speak(txt, listen); });
    tools.appendChild(copy); tools.appendChild(listen);
    bubble.appendChild(tools);
    clearTimeout(follow);
    settleAnswer(turn);
  }

  /* ── اللف حول askAI ── */
  var origAsk = window.askAI;
  function ask(mode, reuse) {
    lastMode = mode || lastMode;
    var text = (reuse && typeof reuse.question === 'string') ? reuse.question.trim() : (qInput.value || '').trim();
    var thumb = (imagePreview && !imagePreview.classList.contains('hidden') && imageThumb) ? (imageThumb.currentSrc || imageThumb.src) : null;
    var willRun = !!(text || thumb);
    if (!willRun) return origAsk.apply(window, arguments);
    /* دبل تاب أو Enter مرتين: سؤال واحد بس، وإلا الاتنين بيتخانقوا على نفس الفقاعة */
    if (sending) return;
    sending = true;
    sendBtn.disabled = true;
    var userTurn = addUserTurn(text, thumb);
    var aiTurn = addAiTurn();
    liveBubble = aiTurn;
    var out;
    try { out = origAsk.apply(window, arguments); }
    catch (e) { sending = false; sendBtn.disabled = false; finalize(aiTurn); throw e; }
    return Promise.resolve(out).then(function (r) {
      sending = false;
      sendBtn.disabled = false;
      finalize(aiTurn);
      /* الحقل بيتفضّى بعد إجابة فعلية بس: النص محفوظ في retryPayload، والإعادة بتقرأ منه */
      if (aiTurn.querySelector('.th-answer')) {
        qInput.value = '';
        qInput.dispatchEvent(new Event('input', { bubbles: true }));
        /* الصورة بتتشال بعد إجابة فعلية، مش بتفضل معلّقة على السؤال اللي بعده */
        if (thumb) clearImageAttachment();
      }
      /* المحادثة الحالية بتاخد عنوانها من أول سؤال ناجح، وبترجع لأول القائمة */
      if (aiTurn.querySelector('.th-answer')) {
        var curId = currentThreadId();
        if (curId) {
          var curList = readList();
          var idx = entryIndex(curList, curId);
          var hadTitle = idx >= 0 && curList[idx] && curList[idx].title;
          var ttl = hadTitle ? curList[idx].title : titleFrom(text || (thumb ? 'صورة مرفقة' : ''));
          touchThread(curId, { title: ttl, updated_at: new Date().toISOString() });
          setHeadTitle(ttl);
        }
      }
      setTimeout(function () { if (respCard.parentNode === aiTurn.querySelector('.bubble')) { /* snapshot already taken */ } }, 0);
      return r;
    }, function (err) {
      sending = false;
      sendBtn.disabled = false;
      finalize(aiTurn);
      throw err;
    });
  }
  window.askAI = ask;

  sendBtn.addEventListener('click', function () { ask(lastMode); });
  qInput.addEventListener('keydown', function (e) {
    if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); ask(lastMode); }
  });
  /* الوضع المختار لازم يبان على طول: الدوس على الشريحة بيحط الوضع للسؤال الجاي
     وبيلوّنها ليموني، مش بس بينقل المؤشر على مربع الكتابة. */
  function markMode(chip) {
    if (!actionButtons) return;
    var chips = actionButtons.querySelectorAll('[data-mode]');
    for (var i = 0; i < chips.length; i++) {
      var on = chips[i] === chip;
      chips[i].classList.toggle('active-btn', on);
      chips[i].setAttribute('aria-pressed', on ? 'true' : 'false');
    }
  }
  if (actionButtons) {
    actionButtons.addEventListener('click', function (e) {
      var b = e.target.closest('[data-mode]');
      if (!b) return;
      lastMode = b.getAttribute('data-mode');
      markMode(b);
    }, true);
    markMode(actionButtons.querySelector('.action-btn.active-btn'));
  }

  /* ── الخيط على السيرفر: start / get ── */
  var THREAD_KEY = 'aithread-v1';
  window.__threadId = null;
  function jpost(url, body) {
    return fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body || {}) })
      .then(function (r) { return r.ok ? r.json() : null; }).catch(function () { return null; });
  }
  function turnText(turn) { return (turn && typeof turn.text === 'string') ? turn.text : ''; }
  function renderTurn(turn) {
    if (!turn) return;
    if (turn.role === 'user') {
      var tu = turn.image ? (turn.image.thumb || turn.image.thumb_url || null) : null;
      addUserTurn(turnText(turn), tu, !!turn.image && !tu);
      return;
    }
    var tr = document.createElement('div');
    tr.className = 'turn ai';
    setTimeout(syncLive, 0);
    var bb = document.createElement('div');
    bb.className = 'bubble';
    if (turn.status === 'pending') {
      /* دور محفوظ وحالته لسه pending: يعني الطلب ده ما خلصش أبداً.
         لو فيه نص بنعرضه زي أي إجابة، ولو مفيش بنقول الحقيقة بدل سبينر بيلف للأبد */
      if (!turnText(turn).trim()) {
        bb.innerHTML = '<div class="th-fail">الإجابة دي ما وصلتش. ابعت السؤال تاني.</div>';
        tr.appendChild(bb); list.appendChild(tr); return;
      }
    }
    if (turn.mode === 'quiz' && turn.quiz && Array.isArray(turn.quiz.questions) && turn.quiz.questions.length && window.mountQuiz) {
      var qsnap = document.createElement('div');
      qsnap.className = 'th-answer response-body';
      window.mountQuiz(qsnap, turn.quiz, { thread_id: window.__threadId, turn_id: turn.turn_id }, turn.answers || {}, !!turn.graded);
      bb.appendChild(qsnap);
      tr.appendChild(bb); list.appendChild(tr);
      return;
    }
    var snap = document.createElement('div');
    snap.className = 'th-answer response-body';
    var shownText = turnText(turn), chip = '';
    /* حلّ الواجب: سطر النوع/التقييم مش بيتعرض كنص، وبيتحوّل لشريط التقييم زي ما كان وقت الإجابة */
    if (turn.mode === 'homework' && window.stripHomeworkMarker && window.homeworkChipHtml) {
      var hw = window.stripHomeworkMarker(shownText);
      shownText = hw.clean;
      chip = window.homeworkChipHtml({ type: hw.type, score: hw.score });
    }
    snap.innerHTML = window.formatAiText ? chip + window.formatAiText(shownText) : '';
    bb.appendChild(snap);
    tr.appendChild(bb); list.appendChild(tr);
  }
  /* عنوان المحادثة = أول سؤال فيها، والقائمة بتتزرع من المحادثة الموجودة
     عشان المحادثة اللي عنده دلوقتي تظهر أول واحدة ومفيش حاجة تضيع */
  function seedFromTurns(id, turns, updatedAt) {
    var first = (turns || []).filter(function (t) { return t && t.role === 'user' && typeof t.text === 'string' && t.text.trim(); })[0];
    var title = titleFrom(first ? first.text : '');
    touchThread(id, { title: title, updated_at: updatedAt || new Date().toISOString() });
    setHeadTitle(title);
  }
  function boot() {
    var gen = ++surfaceGen;
    var stored = null;
    try { stored = localStorage.getItem(THREAD_KEY); } catch (e) {}
    /* لو المحادثة المحفوظة مش موجودة لازم نبدأ واحدة جديدة، وإلا كل سؤال بعد كده
       بيتبعت من غير thread_id ومبيتحفظش خالص */
    function startFresh() {
      return jpost('/api/thread/start', {}).then(function (d) {
        if (gen !== surfaceGen) return;      /* الطالب بدّل وهو في الطريق */
        if (!d || !d.thread_id) { switchFail('مقدرتش أبدأ محادثة، جرّب تاني.'); return; }
        window.__threadId = d.thread_id;
        try { localStorage.setItem(THREAD_KEY, d.thread_id); } catch (e) {}
        touchThread(d.thread_id, { title: '' });
      }, function () {
        if (gen === surfaceGen) switchFail('مقدرتش أبدأ محادثة، جرّب تاني.');
      });
    }
    if (!stored) return startFresh();
    return fetch('/api/thread/' + encodeURIComponent(stored))
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (data) {
        if (gen !== surfaceGen) return;        /* سطح جديد اتبنى: ممنوع نرسم فوقه */
        if (!data || !data.thread_id) throw new Error('no thread');
        window.__threadId = data.thread_id;
        (data.turns || []).forEach(renderTurn);
        if ((data.turns || []).length && empty.parentNode) empty.parentNode.removeChild(empty);
        seedFromTurns(data.thread_id, data.turns, data.updated_at);
      })
      .catch(function () {
        try { localStorage.removeItem(THREAD_KEY); } catch (e) {}
        if (gen !== surfaceGen) return;
        list.innerHTML = '';
        list.appendChild(empty);
        return startFresh();
      });
  }
  boot();
  claimCurrentThread();

  /* المحادثة الصوتية بتكتب في نفس الخيط: الأدوار الجديدة بتتحط في السطح من غير إعادة تحميل،
     و"محادثة جديدة" من جواها بتبدأ خيط جديد زي زرار الرأس */
  window.__threadAddTurns = function (turns) {
    (turns || []).forEach(renderTurn);
    if ((turns || []).length && empty.parentNode) empty.parentNode.removeChild(empty);
    if (typeof toBottom === 'function') { try { toBottom(); } catch (e) {} }
  };
  window.__threadNewChat = function () { return newChat(true); };

  /* ── متابعة البث ── */
  var follow = 0;
  function tick() {
    if (!liveBubble || !liveBubble.querySelector('.bubble.ai-live')) return;
    if (!nearBottom()) return;
    toBottom();
  }
  if (respBody && window.MutationObserver) {
    new MutationObserver(function () {
      var t = liveBubble;
      if (!t || !t.querySelector('.bubble.ai-live')) return;
      clearTimeout(follow);
      follow = setTimeout(tick, 60);
    }).observe(respBody, { childList: true, subtree: true, characterData: true });
  }

  /* ── الكيبورد على الموبايل: الشريط يفضل فوقه ── */
  function tabBarH() {
    var tabBar = document.getElementById('tabBar');
    if (!tabBar) return 0;
    var r = tabBar.getBoundingClientRect();
    if (!r.height || r.bottom < window.innerHeight - 2) return 0;
    return Math.round(r.height);
  }
  function sizeComposer() {
    var tb = tabBarH();
    document.documentElement.style.setProperty('--tabbar-h', tb + 'px');
    var h = (composer.offsetHeight || 76) + tb;
    document.documentElement.style.setProperty('--composer-h', h + 'px');
  }
  sizeComposer();
  window.addEventListener('resize', sizeComposer);
  window.addEventListener('load', function () { sizeComposer(); setTimeout(sizeComposer, 400); });
  document.addEventListener('click', function (e) { if (e.target.closest('.tabbar-btn, [data-goto]')) setTimeout(sizeComposer, 260); }, true);
  /* الحقل بيكبر مع الكتابة */
  function grow() {
    qInput.style.height = 'auto';
    qInput.style.height = Math.min(124, Math.max(56, qInput.scrollHeight)) + 'px';
    var hasText = !!(qInput.value || '').trim();
    if (charCount) charCount.classList.toggle('th-hide', !hasText);
    if (attachRow) attachRow.classList.toggle('th-off', !hasText && imagePreview && imagePreview.classList.contains('hidden'));
    sizeComposer();
  }
  qInput.addEventListener('input', grow);
  grow();
  if (window.ResizeObserver) new ResizeObserver(sizeComposer).observe(composer);
  if (window.visualViewport) {
    var vv = window.visualViewport;
    var applyKb = function () {
      var kb = Math.max(0, Math.round(window.innerHeight - vv.height - vv.offsetTop));
      document.documentElement.style.setProperty('--kb', (kb > 90 ? kb : 0) + 'px');
    };
    vv.addEventListener('resize', applyKb);
    vv.addEventListener('scroll', applyKb);
    applyKb();
  }
})();
