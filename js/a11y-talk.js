/* المساعد الصوتي في جزء الإعاقة: دفع للتكلّم، رد بصوت عربي، وكتابة كبديل.
   الإشارة على فقرة: الرد من نص الفقرة نفسها (مصدره الصفحة).
   السؤال الحر: بيروح لـ /ask-ai بتاع الموقع، والرد بيقول إن مصدره المدرّس الذكي. */
(function () {
  'use strict';

  var box = null, recog = null, listening = false, aiming = false, aimBar = null;
  var watch = 0, pending = false;

  function el(tag, cls, html) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (html != null) e.innerHTML = html;
    return e;
  }

  function arVoice() {
    if (!window.speechSynthesis) return null;
    var vs = window.speechSynthesis.getVoices() || [];
    return vs.filter(function (v) { return /^ar/i.test(v.lang); })[0] || null;
  }
  function speak(text) {
    if (!window.speechSynthesis) return;
    try { window.speechSynthesis.cancel(); } catch (e) {}
    var u = new SpeechSynthesisUtterance(String(text).slice(0, 900));
    u.lang = 'ar-EG';
    var v = arVoice(); if (v) u.voice = v;
    u.rate = 0.95;
    window.speechSynthesis.speak(u);
  }

  function build() {
    box = el('div', 'talk-screen');
    box.hidden = true;
    box.setAttribute('role', 'dialog');
    box.setAttribute('aria-modal', 'true');
    box.setAttribute('aria-label', 'المساعد الصوتي');
    box.innerHTML =
      '<div class="talk-head"><h2>كلّم المساعد</h2>' +
      '<button type="button" class="talk-x" aria-label="إغلاق">\u00D7</button></div>' +
      '<div class="talk-mid">' +
      '<button type="button" class="talk-ptt" id="talkPtt"><span aria-hidden="true">🎙️</span><span class="talk-ptt-lbl">اضغط واتكلم</span><small>سيب لما تخلص</small></button>' +
      '<p class="talk-state" id="talkState">جاهز. اضغط الزرار واتكلم، أو اكتب سؤالك تحت.</p>' +
      '<div class="talk-log" id="talkLog" aria-live="polite"></div>' +
      '</div>' +
      '<div class="talk-foot">' +
      '<div class="talk-fb" id="talkFb" hidden><label class="talk-lbl" for="talkInput">اكتب سؤالك</label>' +
      '<input id="talkInput" type="text" autocomplete="off" placeholder="اكتب سؤالك هنا">' +
      '<button type="button" class="talk-btn" id="talkSend">ابعت</button></div>' +
      '<button type="button" class="talk-btn talk-aim-btn" id="talkAim">أشِر على حاجة في الصفحة</button>' +
      '</div>';
    document.body.appendChild(box);
    box.querySelector('.talk-x').addEventListener('click', close);
    box.querySelector('#talkPtt').addEventListener('click', toggleListen);
    box.querySelector('#talkSend').addEventListener('click', function () {
      var i = box.querySelector('#talkInput');
      if (i.value.trim()) { ask(i.value.trim()); i.value = ''; }
    });
    box.querySelector('#talkInput').addEventListener('keydown', function (e) {
      if (e.key === 'Enter') { e.preventDefault(); box.querySelector('#talkSend').click(); }
    });
    box.querySelector('#talkAim').addEventListener('click', startAim);
  }

  function open() {
    if (!box) build();
    box.hidden = false;
    document.documentElement.style.overflow = 'hidden';
    setupRecognition();
    if (box.querySelector('#talkFb').hidden) {
      box.querySelector('#talkState').textContent = 'اضغط الزرار واتكلم، أو اكتب سؤالك تحت.';
    }
    setTimeout(function () { box.querySelector('#talkPtt').focus(); }, 60);
  }
  function close() {
    if (!box) return;
    box.hidden = true;
    document.documentElement.style.overflow = '';
    stopListening();
    try { if (window.speechSynthesis) window.speechSynthesis.cancel(); } catch (e) {}
  }

  function showFallback(msg) {
    if (!box) return;
    box.querySelector('#talkFb').hidden = false;
    box.querySelector('#talkState').textContent = msg;
    box.querySelector('#talkPtt').classList.remove('is-live');
    stopListening();
  }

  function setupRecognition() {
    var SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    var fb = box.querySelector('#talkFb');
    var ptt = box.querySelector('#talkPtt');
    if (!SR) {
      fb.hidden = false;
      ptt.disabled = true;
      ptt.querySelector('.talk-ptt-lbl').textContent = 'الصوت مش متاح هنا';
      box.querySelector('#talkState').textContent = 'الكتابة شغالة، والرد بيتقال بصوت. اكتب سؤالك تحت.';
      return;
    }
    if (recog) return;
    recog = new SR();
    recog.lang = 'ar-EG';
    recog.interimResults = true;
    recog.continuous = false;
    recog.onstart = function () {
      listening = true;
      ptt.classList.add('is-live');
      box.querySelector('#talkState').textContent = 'بسمعك… سيب الزرار لما تخلص.';
    };
    recog.onresult = function (ev) {
      var t = '';
      for (var i = 0; i < ev.results.length; i++) t += ev.results[i][0].transcript;
      box.querySelector('#talkState').textContent = '«' + t + '»';
      if (ev.results[ev.results.length - 1].isFinal) ask(t);
    };
    recog.onerror = function (ev) {
      listening = false;
      ptt.classList.remove('is-live');
      showFallback('التعرّف على الصوت مش متاح (' + ((ev && ev.error) || 'خطأ') + '). اكتب سؤالك تحت والرد هيطلع بصوت.');
    };
    recog.onend = function () {
      listening = false;
      ptt.classList.remove('is-live');
    };
  }

  function stopListening() {
    listening = false;
    clearTimeout(watch);
    if (box) {
      var p = box.querySelector('#talkPtt');
      if (p) p.classList.remove('is-live');
    }
    try { if (recog) recog.stop(); } catch (e) {}
  }

  function toggleListen() {
    if (!recog) return;
    if (listening) { stopListening(); return; }
    /* مساعد واحد بس بيسمع في نفس الوقت */
    if (window.__a11yTalkBusy) { stopListening(); return; }
    window.__a11yTalkBusy = true;
    try { window.speechSynthesis && window.speechSynthesis.cancel(); } catch (e) {}
    try { recog.start(); } catch (e) {
      showFallback('مش قادر أفتح المايك. اكتب سؤالك تحت والرد هيطلع بصوت.');
      return;
    }
    clearTimeout(watch);
    watch = setTimeout(function () {
      if (!listening) return;
      var got = (box.querySelector('#talkState').textContent || '');
      if (got.indexOf('«') === -1) showFallback('مفيش صوت وصل من المايك. اكتب سؤالك تحت والرد هيطلع بصوت.');
    }, 6000);
  }

  function logLine(role, text) {
    var log = box.querySelector('#talkLog');
    var p = el('p', role === 'u' ? 'talk-q' : 'talk-a');
    p.textContent = text;
    log.appendChild(p);
    log.scrollTop = log.scrollHeight;
  }

  /* سؤال حر: بيروح للمدرّس الذكي بتاع الموقع، والرد بيقول مصدره */
  function ask(q) {
    if (pending) return;
    pending = true;
    logLine('u', q);
    box.querySelector('#talkState').textContent = 'بسأل المدرّس الذكي…';
    fetch('/ask-ai', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'same-origin',
      body: JSON.stringify({ question: q, mode: 'voice', lang: 'ar', brief: true })
    }).then(function (r) { return r.ok ? r.json() : null; })
      .then(function (d) {
        var a = (d && d.answer) ? String(d.answer).replace(/[#*_`>]/g, ' ').replace(/\s+/g, ' ').trim() : '';
        if (!a) throw new Error('empty');
        /* تلات جمل بالكتير، والباقي بيتشال قبل ما يتقال */
        var parts = a.split(/(?<=[.!؟])\s+/).filter(function (x) { return x.trim(); });
        if (parts.length > 3) a = parts.slice(0, 3).join(' ');
        logLine('a', a);
        logLine('src', 'المصدر: المدرّس الذكي.');
        box.querySelector('#talkState').textContent = 'خلّصت. اسأل تاني أو اقفل.';
        speak(a);
      })
      .catch(function () {
        logLine('src', 'المصدر: مفيش — مش قادر أوصل للمدرّس الذكي دلوقتي.');
        showFallback('مش قادر أوصل للمدرّس الذكي دلوقتي. تقدر تكتب سؤالك، أو تلمس أي فقرة في الصفحة وأنا أقراها.');
      })
      .then(function () { pending = false; });
  }

  /* الإشارة: الرد من نص الفقرة نفسها */
  function startAim() {
    aiming = true;
    close();
    if (!aimBar) {
      aimBar = el('div', 'talk-aim-bar');
      aimBar.innerHTML = '<span>وضع الإشارة شغّال — المس أي فقرة وأنا أقراها وأبسّطها.</span>' +
        '<button type="button" class="talk-btn">إيقاف</button>';
      aimBar.querySelector('button').addEventListener('click', stopAim);
      document.body.appendChild(aimBar);
    }
    aimBar.hidden = false;
    document.addEventListener('click', aimClick, true);
  }
  function stopAim() {
    aiming = false;
    if (aimBar) aimBar.hidden = true;
    document.removeEventListener('click', aimClick, true);
    var t = document.querySelectorAll('.talk-aim-target');
    for (var i = 0; i < t.length; i++) t[i].classList.remove('talk-aim-target');
  }
  function aimClick(e) {
    if (!aiming) return;
    var t = e.target.closest && (e.target.closest('main p, main li, main h2, main h3, .acc-lbl, .acc-desc') ||
      e.target.closest('.acc-block, .acc-row'));
    if (!t) return;
    e.preventDefault();
    e.stopPropagation();
    var old = document.querySelectorAll('.talk-aim-target');
    for (var i = 0; i < old.length; i++) old[i].classList.remove('talk-aim-target');
    t.classList.add('talk-aim-target');
    var txt = (t.innerText || '').replace(/\s+/g, ' ').trim().slice(0, 400);
    speak('الحتة دي بتقول: ' + txt);
    if (aimBar) aimBar.querySelector('span').textContent = 'المصدر: الصفحة. المس فقرة تانية أو اقفل الوضع.';
  }

  document.addEventListener('DOMContentLoaded', function () {
    var b = document.getElementById('accTalkOpen');
    if (b) b.addEventListener('click', open);
  });
})();
