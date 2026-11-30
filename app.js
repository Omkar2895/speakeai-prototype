(function () {
  'use strict';
  var P = window.SpeakeParser;
  var KEY = 'speakeai.ledger.v1';
  var $ = function (id) { return document.getElementById(id); };

  var SEED = [
    { name: 'Sharma ji', amount: 2000, due: null, demo: true },
    { name: 'Gupta saab', amount: 480, due: null, demo: true },
    { name: 'Verma ji', amount: 350, due: null, demo: true }
  ];

  var ledger = load();
  var pending = null;      // entry waiting for confirmation
  var recog = null;
  var listening = false;
  var failCount = 0;
  var SR = window.SpeechRecognition || window.webkitSpeechRecognition;

  function load() {
    try {
      var s = localStorage.getItem(KEY);
      if (s) return JSON.parse(s);
    } catch (e) {}
    return JSON.parse(JSON.stringify(SEED));
  }
  function save() { try { localStorage.setItem(KEY, JSON.stringify(ledger)); } catch (e) {} }

  function rupees(n) { return '₹' + Number(n).toLocaleString('en-IN'); }
  function today() { return new Date(); }

  // ---------- rendering ----------
  function renderList() {
    var ul = $('list'); ul.innerHTML = '';
    var total = 0, now = today(), todayIso = P.isoDate(now);
    ledger.forEach(function (e) {
      total += e.amount;
      var li = document.createElement('li');
      var left = document.createElement('div');
      var who = document.createElement('div'); who.className = 'who'; who.textContent = e.name;
      if (e.demo) { var d = document.createElement('span'); d.className = 'demo'; d.textContent = 'demo'; who.appendChild(d); }
      var when = document.createElement('div'); when.className = 'when';
      if (e.due) {
        var late = e.due < todayIso;
        var info = P.describeDue(e.due, now);
        when.textContent = late ? 'Der ho gayi: ' + e.due : 'Dega: ' + info.roman + ' (' + e.due.slice(8) + '/' + e.due.slice(5, 7) + ')';
        if (late) when.className = 'when late';
      } else when.textContent = 'Date tay nahi';
      left.appendChild(who); left.appendChild(when);
      var amt = document.createElement('div'); amt.className = 'amt'; amt.textContent = rupees(e.amount);
      li.appendChild(left); li.appendChild(amt); ul.appendChild(li);
    });
    $('empty').hidden = ledger.length > 0;
    $('total').innerHTML = ledger.length ? '<span>Kul baaki</span><b>' + rupees(total) + '</b>' : '';
    $('demoBadge').hidden = !ledger.some(function (e) { return e.demo; });
  }

  function setStatus(t, live) { var s = $('status'); s.textContent = t; s.className = 'status' + (live ? ' live' : ''); }
  function showHeard(t) { var h = $('heard'); h.textContent = t || ''; h.hidden = !t; }
  function clearReply() { $('reply').hidden = true; $('confirmRow').hidden = true; $('reminder').hidden = true; }
  function showReply(html, confirm) {
    var r = $('reply'); r.innerHTML = html; r.hidden = false; $('confirmRow').hidden = !confirm;
  }
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }

  // ---------- speech out ----------
  var hindiVoice = null;
  function pickVoice() {
    if (!window.speechSynthesis) return;
    var vs = speechSynthesis.getVoices();
    hindiVoice = vs.filter(function (v) { return /^hi/i.test(v.lang); })[0] || null;
  }
  if (window.speechSynthesis) { pickVoice(); speechSynthesis.onvoiceschanged = pickVoice; }

  function speak(text, done) {
    if (!window.speechSynthesis || !hindiVoice) { if (done) setTimeout(done, 50); return; }
    try {
      speechSynthesis.cancel();
      var u = new SpeechSynthesisUtterance(text);
      u.voice = hindiVoice; u.lang = hindiVoice.lang; u.rate = 0.95;
      var fired = false;
      var fin = function () { if (!fired) { fired = true; if (done) done(); } };
      u.onend = fin; u.onerror = fin;
      setTimeout(fin, 12000);
      speechSynthesis.speak(u);
    } catch (e) { if (done) done(); }
  }

  // ---------- speech in ----------
  function stopListening() {
    listening = false; $('micBtn').classList.remove('live');
    try { if (recog) recog.abort(); } catch (e) {}
  }

  function listen(mode) {
    if (!SR) { setStatus('Is browser mein awaaz nahi chalti. Neeche likhiye.'); return; }
    if (listening) { stopListening(); setStatus('Mic band'); return; }
    try { if (window.speechSynthesis) speechSynthesis.cancel(); } catch (e) {}
    recog = new SR();
    recog.lang = 'hi-IN';
    recog.interimResults = true;
    recog.maxAlternatives = 1;
    var finalText = '', gotResult = false;
    recog.onstart = function () { listening = true; $('micBtn').classList.add('live'); setStatus('Sun raha hoon... boliye', true); };
    recog.onresult = function (ev) {
      var interim = '';
      for (var i = ev.resultIndex; i < ev.results.length; i++) {
        var r = ev.results[i];
        if (r.isFinal) { finalText += r[0].transcript; gotResult = true; } else interim += r[0].transcript;
      }
      showHeard(finalText + interim);
    };
    recog.onerror = function (ev) {
      listening = false; $('micBtn').classList.remove('live');
      failCount++;
      var msg = 'Samajh nahi aaya. Dobara boliye.';
      if (ev.error === 'not-allowed' || ev.error === 'service-not-allowed') msg = 'Mic ki ijazat nahi mili. Browser mein mic allow kijiye, ya neeche likhiye.';
      else if (ev.error === 'no-speech') msg = 'Awaaz nahi suni. Mic dabakar dobara boliye.';
      else if (ev.error === 'network') msg = 'Internet nahi hai, awaaz nahi chalegi. Neeche likh sakte hain.';
      else if (ev.error === 'aborted') return;
      setStatus(msg);
      if (failCount >= 2) $('typeInput').focus();
    };
    recog.onend = function () {
      var wasListening = listening;
      listening = false; $('micBtn').classList.remove('live');
      if (gotResult && finalText.trim()) { failCount = 0; route(finalText.trim()); }
      else if (wasListening && !gotResult) { failCount++; setStatus('Kuch sunai nahi diya. Dobara try kijiye.'); if (failCount >= 2) $('typeInput').focus(); }
    };
    try { recog.start(); } catch (e) { setStatus('Mic shuru nahi hua. Dobara dabaiye.'); }
  }

  // ---------- logic ----------
  function findCustomer(name) {
    if (!name) return null;
    var b = P.baseName(name), best = null, bestD = 99;
    ledger.forEach(function (e) {
      var d = P.editDistance(P.baseName(e.name), b);
      if (d < bestD) { bestD = d; best = e; }
    });
    var limit = b.length <= 4 ? 1 : 2;
    return bestD <= limit ? best : null;
  }

  function route(text) {
    showHeard(text);
    if (pending) return handleConfirmUtterance(text);
    handleCommand(text);
  }

  function handleCommand(text) {
    clearReply();
    var now = today();
    var p = P.parse(text, now);
    if (p.intent === 'balance') return doBalance(p);
    if (p.intent === 'unknown' || (!p.amount && p.intent !== 'balance')) {
      var m = 'Mujhe amount samajh nahi aaya. Aise boliye: "Mishra ji ka dedh sau likh lo".';
      setStatus('Samajh nahi aaya');
      showReply('<div class="line">' + esc(m) + '</div>', false);
      speak('मुझे रकम समझ नहीं आई। जैसे बोलिए, मिश्रा जी का डेढ़ सौ लिख लो।');
      return;
    }
    if (!p.name) {
      setStatus('Naam batayiye');
      showReply('<div class="line">Amount ' + rupees(p.amount) + ' suna, lekin naam samajh nahi aaya. Naam ke saath dobara boliye.</div>', false);
      speak('रकम ' + P.hindiNumber(p.amount) + ' रुपये सुनी, लेकिन नाम समझ नहीं आया। नाम के साथ दोबारा बोलिए।');
      return;
    }
    var existing = findCustomer(p.name);
    var displayName = existing ? existing.name : p.name;
    if (p.intent === 'pay') {
      if (!existing) {
        showReply('<div class="line">' + esc(p.name) + ' ka koi khata nahi mila.</div>', false);
        setStatus('Khata nahi mila');
        speak(p.name + ' का कोई खाता नहीं मिला।');
        return;
      }
      pending = { kind: 'pay', name: existing.name, amount: p.amount, due: null };
    } else {
      pending = { kind: 'add', name: displayName, amount: p.amount, due: p.due, isNew: !existing };
    }
    askConfirm();
  }

  function dueText(due) {
    if (!due) return null;
    return P.describeDue(due, today());
  }

  function askConfirm() {
    var e = pending, big = e.amount >= 10000;
    var verb = e.kind === 'pay' ? 'se mile' : 'ka udhaar';
    var due = dueText(e.due);
    var html = '<div class="big">' + esc(e.name) + ' ' + rupees(e.amount) + '</div>' +
      '<div class="line">' + (e.kind === 'pay' ? 'Paisa mila (jama)' : 'Udhaar likhna hai') + '</div>' +
      (due ? '<div class="sub">Dene ki date: ' + esc(due.roman) + '</div>' : '') +
      (e.kind === 'add' && e.isNew ? '<div class="sub">Naya khata banega</div>' : '') +
      (big ? '<div class="warn">Badi rakam hai. Ek baar aur dekh lijiye.</div>' : '');
    showReply(html, true);
    setStatus('Sahi hai? Haan ya Nahi boliye', true);
    var words = e.kind === 'pay'
      ? e.name + ' से ' + P.hindiNumber(e.amount) + ' रुपये मिले। सही है?'
      : e.name + ' का ' + P.hindiNumber(e.amount) + ' रुपये उधार' + (due ? ', ' + due.deva + ' तक' : '') + '। सही है?';
    if (big) words += ' यह बड़ी रकम है।';
    speak(words, function () { if (pending && SR) listen('confirm'); });
  }

  function handleConfirmUtterance(text) {
    if (P.isYes(text)) return commit();
    if (P.isNo(text)) {
      var c = P.parse(text, today());
      if (c.amount && c.amount !== pending.amount) { pending.amount = c.amount; if (c.due) pending.due = c.due; return askConfirm(); }
      return cancel('Theek hai, nahi likha. Dobara boliye.');
    }
    var c2 = P.parse(text, today());
    if (c2.amount) { pending.amount = c2.amount; if (c2.due) pending.due = c2.due; return askConfirm(); }
    setStatus('Haan ya Nahi boliye, ya button dabaiye');
    speak('हाँ या नहीं बोलिए।', function () { if (pending && SR) listen('confirm'); });
  }

  function commit() {
    var e = pending; pending = null;
    var entry = findCustomer(e.name);
    if (e.kind === 'pay') {
      entry.amount = Math.max(0, entry.amount - e.amount);
      var left = entry.amount;
      if (left === 0) ledger = ledger.filter(function (x) { return x !== entry; });
      save(); renderList(); clearReply();
      var msg = e.name + ' ka ' + rupees(e.amount) + ' jama. Baaki: ' + rupees(left) + '.';
      setStatus(msg);
      speak(e.name + ' से ' + P.hindiNumber(e.amount) + ' रुपये जमा हो गए। बाकी ' + P.hindiNumber(left) + ' रुपये।');
      return;
    }
    if (entry) { entry.amount += e.amount; if (e.due) entry.due = e.due; entry.demo = false; }
    else { entry = { name: e.name, amount: e.amount, due: e.due, demo: false }; ledger.push(entry); }
    save(); renderList(); clearReply();
    setStatus('Likh liya: ' + entry.name + ' ' + rupees(entry.amount));
    speak('लिख लिया। ' + entry.name + ' का कुल ' + P.hindiNumber(entry.amount) + ' रुपये बाकी।');
    showReminder(entry);
  }

  function cancel(msg) {
    pending = null; clearReply(); setStatus(msg);
    speak('ठीक है, नहीं लिखा। फिर से बोलिए।');
  }

  function doBalance(p) {
    clearReply();
    if (!p.name) {
      var total = ledger.reduce(function (a, e) { return a + e.amount; }, 0);
      setStatus('Kul baaki ' + rupees(total));
      showReply('<div class="big">' + rupees(total) + '</div><div class="line">Kul baaki, ' + ledger.length + ' khate</div>', false);
      speak('कुल बाकी ' + P.hindiNumber(total) + ' रुपये, ' + ledger.length + ' खाते।');
      return;
    }
    var e = findCustomer(p.name);
    if (!e) { setStatus('Khata nahi mila'); showReply('<div class="line">' + esc(p.name) + ' ka khata nahi mila.</div>', false); speak(p.name + ' का खाता नहीं मिला।'); return; }
    setStatus(e.name + ': ' + rupees(e.amount));
    showReply('<div class="big">' + esc(e.name) + ' ' + rupees(e.amount) + '</div>', false);
    speak(e.name + ' का ' + P.hindiNumber(e.amount) + ' रुपये बाकी है।');
    showReminder(e);
  }

  function showReminder(e) {
    var due = e.due ? P.describeDue(e.due, today()) : null;
    var t = 'नमस्ते ' + e.name + ', आपका ' + P.hindiNumber(e.amount) + ' रुपये (' + rupees(e.amount) + ') बाकी है' +
      (due ? ', ' + due.deva + ' तक देना था' : '') + '। कृपया सुविधा से चुका दीजिए। धन्यवाद।';
    $('reminderText').textContent = t;
    $('reminder').hidden = false;
  }

  // ---------- wiring ----------
  $('micBtn').addEventListener('click', function () { listen(pending ? 'confirm' : 'command'); });
  $('yesBtn').addEventListener('click', function () { if (pending) { stopListening(); commit(); } });
  $('noBtn').addEventListener('click', function () { if (pending) { stopListening(); cancel('Theek hai, nahi likha.'); } });
  $('typeForm').addEventListener('submit', function (ev) {
    ev.preventDefault();
    var v = $('typeInput').value.trim(); if (!v) return;
    $('typeInput').value = ''; stopListening(); route(v);
  });
  $('copyBtn').addEventListener('click', function () {
    var t = $('reminderText').textContent;
    var done = function () { $('copyBtn').textContent = 'Copy ho gaya'; setTimeout(function () { $('copyBtn').textContent = 'Sandesh copy karein'; }, 1500); };
    if (navigator.clipboard) navigator.clipboard.writeText(t).then(done, done); else done();
  });
  $('resetBtn').addEventListener('click', function () {
    ledger = JSON.parse(JSON.stringify(SEED)); pending = null; save(); renderList(); clearReply(); showHeard('');
    setStatus('Demo data wapas laga diya');
  });

  var EX = ['Mishra ji ka dedh sau likh lo, Shanivaar tak dega', 'Sharma ji ne paune do sau diye', 'Gupta saab ka kitna baaki hai', 'Kul kitna baaki hai'];
  EX.forEach(function (t) {
    var b = document.createElement('button'); b.type = 'button'; b.className = 'chip'; b.textContent = t;
    b.addEventListener('click', function () { stopListening(); route(t); });
    $('chips').appendChild(b);
  });

  document.querySelectorAll('.tabs button').forEach(function (b) {
    b.addEventListener('click', function () {
      document.querySelectorAll('.tabs button').forEach(function (x) { x.classList.toggle('on', x === b); });
      document.querySelectorAll('.view').forEach(function (v) { v.hidden = v.id !== b.getAttribute('data-view'); });
    });
  });

  if (!SR) {
    var sb = $('support');
    sb.hidden = false;
    sb.textContent = 'Awaaz sirf Chrome (internet ke saath) mein chalti hai. Is browser mein neeche likhkar ya example dabakar try kijiye.';
  }
  renderList();
})();
