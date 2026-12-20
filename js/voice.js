/* ═══ المحادثة الصوتية ═══ */
(function () {
  'use strict';
  var ATH = window.ATH;
  var $ = ATH.$, $$ = ATH.$$;
  var st = ATH.state;

  var recog = null;
  var listening = false;
  var history = [];

  function supported() {
    return !!(window.SpeechRecognition || window.webkitSpeechRecognition);
  }

  function openDialog() {
    var d = $('#voiceDialog');
    if (!d) return;
    d.hidden = false;
    requestAnimationFrame(function () { d.classList.add('is-on'); });
    var log = $('#voiceLog');
    log.innerHTML = '';
    history.forEach(function (m) {
      var line = ATH.el('div', { class: 'voice-line ' + (m.role === 'user' ? 'u' : 'a') });
      line.textContent = m.text;
      log.appendChild(line);
    });
    if (!supported()) {
      $('#voiceStatus').textContent = 'المتصفح ده مش بيدعم التعرّف على الكلام. جرّب Chrome على الكمبيوتر أو Android.';
    }
    setTimeout(function () { $('#voiceMic').focus(); }, 80);
  }

  function closeDialog() {
    var d = $('#voiceDialog');
    if (!d) return;
    stopListening();
    if (window.speechSynthesis) window.speechSynthesis.cancel();
    d.classList.remove('is-on');
    setTimeout(function () { d.hidden = true; }, 200);
  }

  function addLine(role, text) {
    var log = $('#voiceLog');
    var line = ATH.el('div', { class: 'voice-line ' + (role === 'user' ? 'u' : 'a') });
    line.textContent = text;
    log.appendChild(line);
    log.scrollTop = log.scrollHeight;
    history.push({ role: role, text: text });
    if (history.length > 12) history.splice(0, history.length - 12);
  }

  function speak(text) {
    if (!window.speechSynthesis) return;
    window.speechSynthesis.cancel();
    var u = new SpeechSynthesisUtterance(String(text).replace(/[#*`$]/g, ' ').slice(0, 1200));
    u.lang = 'ar-EG';
    u.rate = 0.95;
    var voices = window.speechSynthesis.getVoices() || [];
    var ar = voices.filter(function (v) { return /^ar/i.test(v.lang); })[0];
    if (ar) u.voice = ar;
    u.onstart = function () { $('#voiceStatus').textContent = 'بيتكلم…'; };
    u.onend = function () { $('#voiceStatus').textContent = 'اضغط على الميكروفون وكلّمه تاني'; };
    window.speechSynthesis.speak(u);
  }

  function stopListening() {
    listening = false;
    var btn = $('#voiceMic');
    if (btn) btn.classList.remove('is-live');
    if (recog) { try { recog.stop(); } catch (e) {} }
  }

  function startListening() {
    if (!supported()) { ATH.toast('المتصفح ده مش بيدعم التعرّف على الكلام', 'error'); return; }
    var SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    recog = new SR();
    recog.lang = 'ar-EG';
    recog.interimResults = false;
    recog.maxAlternatives = 1;
    recog.onstart = function () {
      listening = true;
      $('#voiceMic').classList.add('is-live');
      $('#voiceStatus').textContent = 'بسمعك… اتكلم';
    };
    recog.onerror = function (e) {
      stopListening();
      $('#voiceStatus').textContent = e && e.error === 'not-allowed'
        ? 'المتصفح مش سامح بالمايك. اسمح بالوصول للمايك وجرّب تاني.'
        : 'مش سامعك، جرّب تاني.';
    };
    recog.onend = function () {
      $('#voiceMic').classList.remove('is-live');
      listening = false;
    };
    recog.onresult = function (ev) {
      var text = ev.results && ev.results[0] && ev.results[0][0] ? ev.results[0][0].transcript : '';
      if (!text) return;
      stopListening();
      ask(text);
    };
    try { recog.start(); } catch (e) { stopListening(); }
  }

  function ask(text) {
    addLine('user', text);
    $('#voiceStatus').textContent = 'بيفكر…';
    ATH.api('/ask-ai', {
      method: 'POST',
      body: {
        question: text,
        mode: 'voice',
        lang: 'ar',
        thread_id: st.threadId,
        history: history.map(function (m) { return { role: m.role, content: m.text }; })
      }
    }).then(function (d) {
      addLine('assistant', d.answer || '');
      speak(d.answer || '');
    }).catch(function (e) {
      $('#voiceStatus').textContent = e.message || 'حصل خطأ';
      ATH.toast(e.message || 'حصل خطأ', 'error');
    });
  }

  ATH.initVoice = function () {
    $('#voiceOpenBtn').addEventListener('click', openDialog);
    $('#voiceClose').addEventListener('click', closeDialog);
    $('#voiceDialog').addEventListener('click', function (e) { if (e.target.id === 'voiceDialog') closeDialog(); });
    $('#voiceMic').addEventListener('click', function () {
      if (listening) stopListening();
      else startListening();
    });
    if (window.speechSynthesis) {
      try { window.speechSynthesis.getVoices(); } catch (e) {}
    }
  };
})();
