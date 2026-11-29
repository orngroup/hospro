/* THE CLARENDON F&B TRAINING ACADEMY — brandon.hospro.co.uk/fb/
   Staff sign in with their HosTIME employee number and clock-in PIN (clock_roster/current).
   Progress lives in Firestore: fb_training/{employee number}. Falls back to this device if the database can't be reached. */
(function () {
  'use strict';
  var C = window.FB_CONTENT;
  var CFG = { apiKey: "AIzaSyDnPWrPGInDRTCF1Go710XC_8_77l_72i0", authDomain: "brandonhall-7bdef.firebaseapp.com",
    projectId: "brandonhall-7bdef", storageBucket: "brandonhall-7bdef.firebasestorage.app",
    messagingSenderId: "391317900568", appId: "1:391317900568:web:643c9d6691f7f16d65226d" };
  var COL = 'fb_training';
  var MENU_PASS = 80, ALLERGEN_PASS = 100, MENU_Q = 20;
  var SECTIONS = C.sections;
  var BY_ID = {}; SECTIONS.forEach(function (s) { BY_ID[s.id] = s; });
  var MODULES = SECTIONS.filter(function (s) { return s.kind === 'module'; });
  var MENUS = SECTIONS.filter(function (s) { return s.kind === 'menu'; });
  var TRAINER = {}; C.trainers.forEach(function (t) { TRAINER[t.code] = t; });
  var LEVELS = {
    Bronze: { items: ['m1', 'm2', 'm3', 'm4', 'm5', 'm6', 'food'], tests: [], text: 'Modules 1–6 and the food menus signed off. Can serve a section with a supervisor on shift.' },
    Silver: { items: ['m1', 'm2', 'm3', 'm4', 'm5', 'm6', 'm7', 'm8', 'm9', 'm10', 'm11', 'm12', 'm13', 'm14', 'food', 'drinks', 'festive'], tests: ['menu', 'allergen'], text: 'All 14 team modules, all menus and both tests passed. Can run a section and train new starters.' },
    Gold: { items: ['m1', 'm2', 'm3', 'm4', 'm5', 'm6', 'm7', 'm8', 'm9', 'm10', 'm11', 'm12', 'm13', 'm14', 'm15', 'food', 'drinks', 'festive'], tests: ['menu', 'allergen'], text: 'Silver plus Module 15. Can open, run and close a service as shift leader.' }
  };
  var AL = { Ce: 'celery', Cr: 'crustaceans', F: 'fish', Mi: 'milk', Mu: 'mustard', P: 'peanuts', So: 'soya', G: 'gluten', E: 'eggs', L: 'lupin', Mo: 'molluscs', TN: 'tree nuts', Se: 'sesame', Su: 'sulphites' };

  /* ---------- helpers ---------- */
  function $(s, el) { return (el || document).querySelector(s); }
  function $$(s, el) { return Array.prototype.slice.call((el || document).querySelectorAll(s)); }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function shuffle(a) { a = a.slice(); for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)); var t = a[i]; a[i] = a[j]; a[j] = t; } return a; }
  function pick(a, n) { return shuffle(a).slice(0, n); }
  function initials(n) { return String(n || '?').split(/\s+/).map(function (w) { return w[0]; }).slice(0, 2).join('').toUpperCase(); }
  function fmtDate(t) { if (!t) return ''; var d = new Date(t); return d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }); }
  function toast(msg, cls) { var t = $('#toast'); t.textContent = msg; t.className = 'show ' + (cls || ''); clearTimeout(toast.h); toast.h = setTimeout(function () { t.className = ''; }, 2600); }
  function alWords(codes) {
    if (!codes || /none|ask/i.test(codes)) return codes || '';
    return codes.split(/[;,]\s*/).map(function (c) { c = c.trim(); var mc = c.match(/^M\/C\s+(.*)/); if (mc) return 'may contain ' + (AL[mc[1]] || mc[1]); return AL[c] || c; }).filter(function (x) { return x && x !== 'GFA'; }).join(', ');
  }
  function clockHash(pin, code) { var s = String(code).toLowerCase() + ':' + String(pin) + ':bhclock'; var h = 5381; for (var i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) >>> 0; return h.toString(16); }

  /* ---------- storage ---------- */
  var db = null, DEMO = false, ROSTER = null, CACHE = {};
  try { firebase.initializeApp(CFG); db = firebase.firestore(); } catch (e) { db = null; }
  function lsAll() { try { return JSON.parse(localStorage.getItem('fbt_local') || '{}'); } catch (e) { return {}; } }
  function lsSave(all) { try { localStorage.setItem('fbt_local', JSON.stringify(all)); } catch (e) {} }
  function deepMerge(a, b) { Object.keys(b).forEach(function (k) { if (b[k] && typeof b[k] === 'object' && !Array.isArray(b[k])) { a[k] = deepMerge(a[k] && typeof a[k] === 'object' ? a[k] : {}, b[k]); } else a[k] = b[k]; }); return a; }
  function goDemo() { if (!DEMO) { DEMO = true; $('#demo').classList.remove('hidden'); } }
  function withTimeout(p, ms) { return Promise.race([p, new Promise(function (_, rej) { setTimeout(function () { rej(new Error('timeout')); }, ms); })]); }

  var Store = {
    get: function (code) {
      if (DEMO || !db) { goDemo(); return Promise.resolve(lsAll()[code] || null); }
      return withTimeout(db.collection(COL).doc(String(code)).get(), 8000).then(function (d) { var v = d.exists ? d.data() : null; CACHE[code] = v; return v; })
        .catch(function () { goDemo(); return lsAll()[code] || null; });
    },
    save: function (code, patch) {
      patch.updatedAt = Date.now();
      if (DEMO || !db) { goDemo(); var all = lsAll(); all[code] = deepMerge(all[code] || {}, patch); lsSave(all); return Promise.resolve(all[code]); }
      return withTimeout(db.collection(COL).doc(String(code)).set(patch, { merge: true }), 8000).then(function () { CACHE[code] = deepMerge(CACHE[code] || {}, patch); return CACHE[code]; })
        .catch(function () { goDemo(); return Store.save(code, patch); });
    },
    all: function () {
      if (DEMO || !db) { goDemo(); return Promise.resolve(lsAll()); }
      return withTimeout(db.collection(COL).get(), 10000).then(function (qs) { var o = {}; qs.forEach(function (d) { o[d.id] = d.data(); }); return o; })
        .catch(function () { goDemo(); return lsAll(); });
    }
  };
  function loadRoster() {
    if (ROSTER) return Promise.resolve(ROSTER);
    var fallback = C.team.map(function (t) { return { code: t.code, name: t.name, dept: 'fb' }; });
    if (!db) { ROSTER = fallback; return Promise.resolve(ROSTER); }
    return withTimeout(db.collection('clock_roster').doc('current').get(), 8000).then(function (d) {
      var st = d.exists && d.data().staff; ROSTER = (st && st.length) ? st : fallback; return ROSTER;
    }).catch(function () { ROSTER = fallback; return ROSTER; });
  }
  function checkPerson(code, pin) {
    code = String(code || '').trim();
    return loadRoster().then(function (r) {
      var p = r.find(function (s) { return String(s.code || '').trim().toLowerCase() === code.toLowerCase(); });
      if (!p) throw new Error('Employee number not found. Use the number you clock in with.');
      if (p.pinHash && clockHash(String(pin || ''), p.code) !== p.pinHash) throw new Error('PIN not recognised. Use your HosTIME clock-in PIN.');
      return { code: String(p.code), name: p.name, dept: p.dept || '' };
    });
  }

  /* ---------- session ---------- */
  var ME = null, MYDATA = null;
  try { ME = JSON.parse(localStorage.getItem('fbt_user') || 'null'); } catch (e) { ME = null; }
  function setMe(p) { ME = p; if (p) localStorage.setItem('fbt_user', JSON.stringify(p)); else localStorage.removeItem('fbt_user'); MYDATA = null; drawWho(); }
  function isTrainer() { return !!(ME && TRAINER[ME.code]); }
  function drawWho() {
    var w = $('#who');
    if (!ME) { w.innerHTML = '<a class="btn btn-gold" style="min-height:36px;padding:6px 16px;font-size:14px" href="#/signin">Sign in</a>'; return; }
    w.innerHTML = (isTrainer() ? '<a href="#/team" style="color:#fff;font-size:13px;margin-right:6px">Team</a>' : '') +
      '<span class="av" title="' + esc(ME.name) + '">' + esc(initials(ME.name)) + '</span><button id="out">Sign out</button>';
    $('#out').onclick = function () { setMe(null); location.hash = '#/'; };
  }
  function myData() { if (!ME) return Promise.resolve(null); if (MYDATA) return Promise.resolve(MYDATA); return Store.get(ME.code).then(function (d) { MYDATA = d || {}; return MYDATA; }); }
  function saveMine(patch) { patch.code = ME.code; patch.name = ME.name; return Store.save(ME.code, patch).then(function (d) { MYDATA = deepMerge(MYDATA || {}, patch); return d; }); }

  /* ---------- progress maths ---------- */
  function itemState(d, id) {
    d = d || {};
    if (d.signoff && d.signoff[id]) return 's';
    if (d.quiz && d.quiz[id] && d.quiz[id].passed) return 'q';
    if (d.read && d.read[id]) return 'r';
    return '';
  }
  function testPassed(d, t) { return !!(d && d.tests && d.tests[t] && d.tests[t].passed); }
  function levelOf(d) {
    var got = '';
    ['Bronze', 'Silver', 'Gold'].forEach(function (L) {
      var lv = LEVELS[L];
      var ok = lv.items.every(function (i) { return itemState(d, i) === 's'; }) && lv.tests.every(function (t) { return testPassed(d, t); });
      if (ok) got = L;
    });
    return got;
  }
  function targetOf(code) { var t = C.team.find(function (x) { return x.code === code; }); return (t && t.target.split(' ')[0]) || 'Silver'; }
  function pct(d, target) {
    var lv = LEVELS[target || 'Silver'], n = lv.items.length + lv.tests.length, k = 0;
    lv.items.forEach(function (i) { var s = itemState(d, i); k += s === 's' ? 1 : s === 'q' ? 0.6 : s === 'r' ? 0.3 : 0; });
    lv.tests.forEach(function (t) { if (testPassed(d, t)) k += 1; });
    return Math.round(k / n * 100);
  }
  function stateBadge(s) { return s === 's' ? '<span class="badge ok">Signed off</span>' : s === 'q' ? '<span class="badge warn">Check passed</span>' : s === 'r' ? '<span class="badge">Read</span>' : '<span class="badge">Not started</span>'; }
  function pips(s) { return '<span class="pips" title="Read · Check · Signed off"><i class="pip ' + (s ? (s === 's' ? 'done' : 'on') : '') + '"></i><i class="pip ' + (s === 'q' || s === 's' ? (s === 's' ? 'done' : 'on') : '') + '"></i><i class="pip ' + (s === 's' ? 'done' : '') + '"></i></span>'; }

  /* ---------- views ---------- */
  var app = $('#app');
  function view(html) { app.innerHTML = html; window.scrollTo(0, 0); }

  function cardFor(s, d) {
    var st = itemState(d, s.id);
    return '<a class="card" href="#/m/' + s.id + '"><div class="row"><span class="num ' + (s.kind === 'menu' ? 'menu' : '') + '">' + esc(s.num) + '</span><h3>' + esc(s.title) + '</h3></div>' +
      '<p>' + esc(s.lead) + '</p><div class="foot">' + (ME ? stateBadge(st) : '') + (s.supervisor ? '<span class="badge gold">Supervisors</span>' : '') + (ME ? pips(st) : '') + '</div></a>';
  }

  function home() {
    myData().then(function (d) {
      var lvl = d ? levelOf(d) : '', target = ME ? targetOf(ME.code) : 'Silver', p = d ? pct(d, target) : 0;
      var meBox = ME ? '<div class="panel me"><div class="ring" style="--p:' + p + '"><span>' + p + '%</span></div><div><h2 style="font-size:26px;color:var(--navy)">Welcome, ' + esc(ME.name.split(' ')[0]) + '</h2>' +
        '<div class="muted small">Level reached: ' + (lvl ? '<span class="badge ' + lvl.toLowerCase() + '">' + lvl + '</span>' : 'none yet') + ' · Aiming for <b>' + target + '</b></div>' +
        '<div class="muted small" style="margin-top:4px">Menu test: ' + testLine(d, 'menu') + ' · Allergen test: ' + testLine(d, 'allergen') + '</div></div>' +
        '<div class="btns"><a class="btn btn-gold" href="#/next">Continue training</a>' + (isTrainer() ? '<a class="btn btn-line" href="#/team">Team tracker</a>' : '') + '</div></div>'
        : '<div class="panel me"><div class="ring" style="--p:0"><span>0%</span></div><div><h2 style="font-size:26px;color:var(--navy)">Sign in to track your training</h2><div class="muted small">Use your HosTIME employee number and clock-in PIN. You can read every module without signing in.</div></div><div class="btns"><a class="btn btn-gold" href="#/signin">Sign in</a></div></div>';
      view(
        '<section class="hero"><div class="eyebrow">Brandon Hall Hotel and Spa</div><h1>The Clarendon Training Academy</h1>' +
        '<p>Everything the food and beverage team needs to deliver Brandon Hall service: 15 modules, our menus, and two short tests. Scan a QR code at your station or pick a module below.</p>' +
        '<div class="stats"><div><b>15</b>service modules</div><div><b>3</b>menu modules</div><div><b>' + C.dishes.length + '</b>dishes to know</div><div><b>6</b>weeks to Silver</div></div></section>' +
        meBox +
        '<div class="sec"><h2>How training works</h2><span class="rule"></span></div>' +
        '<div class="process">' + [['Read it', 'With your trainer, 10–20 min'], ['Watch it', 'Done on a live shift'], ['Do it', 'On shift, trainer beside you'], ['Get checked', 'Quick check here, then on the floor'], ['Sign off', 'Your trainer signs it here']].map(function (s, i) { return '<div class="step"><span class="n">' + (i + 1) + '</span><b>' + s[0] + '</b><span>' + s[1] + '</span></div>'; }).join('') + '</div>' +
        '<div class="sec"><h2>Levels</h2><span class="rule"></span></div><div class="levels">' + ['Bronze', 'Silver', 'Gold'].map(function (L) { return '<div class="lv lv-' + L.toLowerCase() + (lvl === L ? ' on' : '') + '"><h3>' + L + '</h3><p>' + LEVELS[L].text + '</p></div>'; }).join('') + '</div>' +
        '<div class="sec"><h2>Service modules</h2><span class="rule"></span></div><div class="grid">' + MODULES.map(function (s) { return cardFor(s, d); }).join('') + '</div>' +
        '<div class="sec"><h2>Menu knowledge</h2><span class="rule"></span></div><div class="grid">' + MENUS.map(function (s) { return cardFor(s, d); }).join('') +
        '<a class="card" href="#/cards"><div class="row"><span class="num menu">✦</span><h3>Menu flashcards</h3></div><p>Tap a card to see what is in each dish and its allergens. Best way to learn the menus.</p></a>' +
        '<a class="card" href="' + PDF + '" target="_blank" rel="noopener"><div class="row"><span class="num menu" style="font-size:12px">PDF</span><h3>Printed menus 2026</h3></div><p>The menus exactly as guests see them: à la carte, bar, grill, desserts, children, Sunday lunch and all festive menus.</p></a></div>' +
        '<div class="sec"><h2>Tests</h2><span class="rule"></span></div><div class="grid">' +
        '<a class="card" href="#/test/menu"><div class="row"><span class="num menu">20</span><h3>Menu test</h3></div><p>20 questions from all our menus. Pass mark ' + MENU_PASS + '%.</p><div class="foot">' + (ME ? testBadge(d, 'menu') : '') + '</div></a>' +
        '<a class="card" href="#/test/allergen"><div class="row"><span class="num" style="background:var(--bad);color:#fff">10</span><h3>Allergen test</h3></div><p>10 questions. Pass mark 100%. Must be passed before taking allergy orders alone.</p><div class="foot">' + (ME ? testBadge(d, 'allergen') : '') + '</div></a>' +
        '<a class="card" href="qr.html"><div class="row"><span class="num">▦</span><h3>QR codes</h3></div><p>Print a QR card for every module to place at each station.</p></a>' +
        (isTrainer() ? '<a class="card" href="#/team"><div class="row"><span class="num">✓</span><h3>Team tracker</h3></div><p>See everyone\'s progress and sign off modules.</p></a>' : '') + '</div>' +
        '<div class="sec"><h2>About this academy</h2><span class="rule"></span></div><div class="doc">' + C.intro + '</div>' +
        '<p class="foot-note"><b>THE CLARENDON</b><br>Brandon Hall Hotel and Spa · Main Street, Brandon, Coventry CV8 3FW<br>Content version ' + esc(C.version) + '</p>'
      );
    });
  }
  function testLine(d, t) { var x = d && d.tests && d.tests[t]; return x ? (x.passed ? 'passed (' + x.best + '%)' : 'best ' + x.best + '%') : 'not taken'; }
  function testBadge(d, t) { var x = d && d.tests && d.tests[t]; return x ? (x.passed ? '<span class="badge ok">Passed ' + x.best + '%</span>' : '<span class="badge bad">Best ' + x.best + '%</span>') : '<span class="badge">Not taken</span>'; }

  function next() {
    if (!ME) { location.hash = '#/signin'; return; }
    myData().then(function (d) {
      var order = MODULES.map(function (s) { return s.id; }).concat(['food', 'drinks', 'festive']);
      var n = order.find(function (id) { return !itemState(d, id); }) || order.find(function (id) { return itemState(d, id) !== 's'; });
      if (n) location.replace('#/m/' + n);
      else if (!testPassed(d, 'allergen')) location.replace('#/test/allergen');
      else if (!testPassed(d, 'menu')) location.replace('#/test/menu');
      else { toast('All done. Well done!', 'ok'); location.replace('#/'); }
    });
  }

  function moduleView(id) {
    var s = BY_ID[id]; if (!s) return home();
    var i = SECTIONS.indexOf(s), prev = SECTIONS[i - 1], nxt = SECTIONS[i + 1];
    var bank = (C.quiz[id] || []);
    myData().then(function (d) {
      var st = itemState(d, id), so = d && d.signoff && d.signoff[id];
      view('<div class="crumbs"><a href="#/">Academy</a> › ' + (s.kind === 'menu' ? 'Menu knowledge' : 'Module ' + s.num) + '</div>' +
        '<div class="mhead"><span class="num ' + (s.kind === 'menu' ? 'menu' : '') + '">' + esc(s.num) + '</span><div><h1>' + esc(s.title) + '</h1>' + (s.supervisor ? '<span class="badge gold">Supervisors and managers</span>' : '') + '</div></div>' +
        (ME ? '<div class="status">' + stateBadge(st) + (d && d.read && d.read[id] ? '<span class="badge">Read ' + fmtDate(d.read[id]) + '</span>' : '') + (d && d.quiz && d.quiz[id] ? '<span class="badge">Check ' + d.quiz[id].score + '/' + d.quiz[id].total + '</span>' : '') + '</div>' : '') +
        '<article class="doc">' + s.html + '</article>' +
        (s.kind === 'menu' ? '<div class="btns" style="margin-top:14px"><a class="btn btn-navy" href="#/cards/' + id + '">Practise with flashcards</a><a class="btn btn-line" href="' + PDF + '" target="_blank" rel="noopener">Printed menus (PDF)</a><a class="btn btn-line" href="#/test/' + (id === 'food' || id === 'festive' ? 'allergen' : 'menu') + '">Take the ' + (id === 'food' || id === 'festive' ? 'allergen' : 'menu') + ' test</a></div>' : '') +
        '<div class="box no-print"><h3>1 · I have read this</h3>' + (ME ? (d && d.read && d.read[id] ? '<p class="muted">Marked as read on ' + fmtDate(d.read[id]) + '.</p>' : '<p class="muted">Read it with your trainer, then tap below.</p><button class="btn btn-navy" id="readBtn">Mark as read</button>') : '<p class="muted"><a href="#/signin">Sign in</a> to record your training.</p>') + '</div>' +
        (bank.length ? '<div class="box no-print"><h3>2 · Quick check</h3>' + (d && d.quiz && d.quiz[id] && d.quiz[id].passed ? '<p><span class="badge ok">Passed ' + fmtDate(d.quiz[id].at) + '</span> You can practise again below.</p>' : '') + '<p class="muted small">' + bank.length + ' questions. Get them all right to pass; you can try again.</p><div id="quiz"></div></div>' : '') +
        '<div class="box no-print ' + (so ? 'signed' : '') + '"><h3>' + (bank.length ? '3' : '2') + ' · Trainer sign-off</h3>' +
        (so ? '<p>Signed off by <b>' + esc(so.byName) + '</b> on ' + fmtDate(so.at) + '.</p>' : '<p class="muted">When you have done this on shift, your trainer watches you and signs it off here with their own employee number and PIN.</p>' + (ME ? '<button class="btn btn-gold" id="signBtn">Trainer: sign off ' + esc(ME.name.split(' ')[0]) + '</button>' : '')) + '</div>' +
        '<div class="pager no-print">' + (prev ? '<a class="btn btn-ghost" href="#/m/' + prev.id + '">‹ ' + esc(prev.kind === 'menu' ? prev.title : 'Module ' + prev.num) + '</a>' : '<span></span>') + (nxt ? '<a class="btn btn-ghost" href="#/m/' + nxt.id + '">' + esc(nxt.kind === 'menu' ? nxt.title : 'Module ' + nxt.num) + ' ›</a>' : '') + '</div>');
      var rb = $('#readBtn'); if (rb) rb.onclick = function () { var p = { read: {} }; p.read[id] = Date.now(); saveMine(p).then(function () { toast('Marked as read', 'ok'); moduleView(id); }); };
      var sb = $('#signBtn'); if (sb) sb.onclick = function () { trainerSign(ME, [id], function () { moduleView(id); }); };
      if (bank.length) runQuiz($('#quiz'), bank.map(function (q) { return { q: q[0], right: q[1], opts: shuffle(q.slice(1)) }; }), function (score, total) {
        if (!ME) { toast('Sign in to save your result'); return; }
        var p = { quiz: {} }; p.quiz[id] = { score: score, total: total, passed: score === total, at: Date.now() };
        if (!(d && d.read && d.read[id])) { p.read = {}; p.read[id] = Date.now(); }
        saveMine(p).then(function () { if (score === total) toast('Check passed. Now ask your trainer to sign you off.', 'ok'); });
      }, 100);
    });
  }

  /* quiz engine: qs = [{q,right,opts}] */
  function runQuiz(el, qs, done, passPct) {
    var answers = {};
    el.innerHTML = qs.map(function (x, i) {
      return '<div class="q" data-i="' + i + '"><span class="qn">Question ' + (i + 1) + ' of ' + qs.length + '</span><b>' + esc(x.q) + '</b><div class="opts">' +
        x.opts.map(function (o, j) { return '<button type="button" class="opt" data-j="' + j + '">' + esc(o) + '</button>'; }).join('') + '</div></div>';
    }).join('') + '<div class="btns" style="margin-top:14px"><button class="btn btn-navy" id="qsub" disabled>Check my answers</button></div><div id="qres"></div>';
    $$('.opt', el).forEach(function (b) {
      b.onclick = function () {
        var q = b.closest('.q'), i = +q.dataset.i; if (q.dataset.locked) return;
        $$('.opt', q).forEach(function (x) { x.classList.remove('sel'); }); b.classList.add('sel'); answers[i] = qs[i].opts[+b.dataset.j];
        $('#qsub', el).disabled = Object.keys(answers).length < qs.length;
      };
    });
    $('#qsub', el).onclick = function () {
      var score = 0;
      $$('.q', el).forEach(function (q) {
        var i = +q.dataset.i; q.dataset.locked = 1;
        $$('.opt', q).forEach(function (b) { var o = qs[i].opts[+b.dataset.j]; if (o === qs[i].right) b.classList.add('right'); else if (b.classList.contains('sel')) b.classList.add('wrong'); b.disabled = true; });
        if (answers[i] === qs[i].right) score++;
      });
      var p = Math.round(score / qs.length * 100), pass = p >= passPct;
      $('#qres', el).innerHTML = '<div class="result ' + (pass ? 'pass' : 'fail') + '"><b>' + score + ' out of ' + qs.length + ' (' + p + '%)</b>' + (pass ? 'Passed. Well done.' : 'Not passed this time. The right answers are shown in green; have another go.') + '</div><div class="btns" style="margin-top:10px"><button class="btn btn-line" id="qagain">Try again</button></div>';
      $('#qsub', el).classList.add('hidden');
      $('#qagain', el).onclick = function () { runQuiz(el, qs.map(function (x) { return { q: x.q, right: x.right, opts: shuffle(x.opts) }; }), done, passPct); el.scrollIntoView({ behavior: 'smooth' }); };
      done(score, qs.length, p, pass);
    };
  }

  /* ---------- menu test generator ---------- */
  var PDF = 'menus/brandon-hall-menus-2026.pdf';
  function dishPool() {
    var names = {}; C.dishes.forEach(function (d) { (names[d.desc] = names[d.desc] || {})[d.name] = 1; });
    return C.dishes.filter(function (d) { return d.name && d.desc && d.desc.length > 8 && Object.keys(names[d.desc]).length === 1; });
  }
  function genMenuTest() {
    var dishes = dishPool(), qs = [], used = {};
    var withAl = C.dishes.filter(function (d) { return d.allergens && !/none|ask/i.test(d.allergens); });
    function addQ(q, right, wrongs) {
      wrongs = wrongs.filter(function (w, i, a) { return w && w !== right && a.indexOf(w) === i; });
      if (wrongs.length < 3 || used[q]) return; used[q] = 1;
      qs.push({ q: q, right: right, opts: shuffle([right].concat(pick(wrongs, 3))) });
    }
    pick(withAl, 7).forEach(function (d) { addQ('Which allergens are in the ' + d.name + (d.menu ? ' (' + d.menu + ')' : '') + '?', alWords(d.allergens), withAl.map(function (x) { return alWords(x.allergens); })); });
    pick(dishes, 6).forEach(function (d) { addQ('What is served with the ' + d.name + '?', d.desc, dishes.filter(function (x) { return x.menu === d.menu; }).map(function (x) { return x.desc; })); });
    pick(dishes, 3).forEach(function (d) { addQ('Which dish is this: "' + d.desc + '"?', d.name, dishes.map(function (x) { return x.name; })); });
    var priced = C.dishes.filter(function (d) { return d.price; });
    pick(priced, 2).forEach(function (d) { addQ('How much is the ' + d.name + ' on the ' + d.menu + ' menu?', d.price, priced.map(function (x) { return x.price; })); });
    var ck = C.drinks.filter(function (x) { return x.kind === 'Cocktail'; });
    pick(ck, 2).forEach(function (d) { addQ('What is in a ' + d.name.replace(/ \(signature\)/, '') + '?', d.desc, ck.map(function (x) { return x.desc; })); });
    var wines = C.drinks.filter(function (x) { return x.kind !== 'Cocktail'; });
    pick(wines, 2).forEach(function (d) { addQ('Which wine is described as "' + d.desc + '"?', d.name, wines.map(function (x) { return x.name; })); });
    var veg = C.dishes.filter(function (d) { return /VE/.test(d.diet) || /^Vegan/.test(d.name); });
    if (veg.length) { var v = pick(veg, 1)[0]; addQ('Which of these dishes is vegan?', v.name, C.dishes.filter(function (d) { return !/V/.test(d.diet) && !/Vegan|Pithivier|Peppers|Ice Creams|Brownie|Pasta/i.test(d.name); }).map(function (d) { return d.name; })); }
    return shuffle(qs).slice(0, MENU_Q);
  }
  function testView(kind) {
    var isMenu = kind === 'menu';
    var qs = isMenu ? genMenuTest() : C.allergenTest.map(function (q) { return { q: q[0], right: q[1], opts: shuffle(q.slice(1)) }; });
    var pass = isMenu ? MENU_PASS : ALLERGEN_PASS;
    myData().then(function (d) {
      view('<div class="crumbs"><a href="#/">Academy</a> › Tests</div><div class="mhead"><span class="num ' + (isMenu ? 'menu' : '') + '" ' + (isMenu ? '' : 'style="background:var(--bad);color:#fff"') + '>' + qs.length + '</span><div><h1>' + (isMenu ? 'Menu test' : 'Allergen test') + '</h1><div class="muted">Pass mark ' + pass + '%. ' + (isMenu ? 'Questions change every time.' : 'Everyone must pass this before taking allergy orders alone.') + '</div></div></div>' +
        (ME ? '<div class="status">' + testBadge(d, kind) + '</div>' : '<p class="muted"><a href="#/signin">Sign in</a> to save your result.</p>') +
        (isMenu ? '' : '<div class="doc" style="padding:12px 20px"><p class="small"><b>Allergen codes:</b> Ce celery · Cr crustaceans · F fish · Mi milk · Mu mustard · P peanuts · So soya · G gluten · E eggs · L lupin · Mo molluscs · TN tree nuts · Se sesame · Su sulphites · M/C may contain</p></div>') +
        '<div class="box"><div id="quiz"></div></div>');
      runQuiz($('#quiz'), qs, function (score, total, p, ok) {
        if (!ME) return;
        var prevBest = (d && d.tests && d.tests[kind] && d.tests[kind].best) || 0;
        var patch = { tests: {} }; patch.tests[kind] = { last: p, best: Math.max(prevBest, p), passed: ok || testPassed(d, kind), at: Date.now() };
        if (ok) patch.tests[kind].passedAt = Date.now();
        saveMine(patch).then(function () { toast(ok ? 'Result saved. Passed!' : 'Result saved', ok ? 'ok' : ''); });
      }, pass);
    });
  }

  /* ---------- flashcards ---------- */
  function cardsView(id) {
    var groups = { food: ['À la carte', 'Bar and grill', 'Sunday lunch', "Children's menu"], festive: ['Festive dining and party nights', 'Christmas Day Lunch', "New Year's Eve", 'Festive Afternoon Tea'], drinks: ['Cocktail', 'White wine', 'Rosé wine', 'Red wine', 'Sparkling'] };
    var all = C.dishes.map(function (d) { return { g: d.menu, t: d.name, k: d.menu + (d.course ? ' · ' + d.course : ''), b: d.desc, al: d.allergens, diet: d.diet, price: d.price }; })
      .concat(C.drinks.map(function (d) { return { g: d.kind, t: d.name, k: d.kind, b: d.desc, al: '', diet: '', price: d.price }; }));
    var filt = id && groups[id] ? groups[id] : null, cur = filt ? filt[0] : 'À la carte', i = 0;
    var chips = [].concat(groups.food, groups.drinks, groups.festive);
    function list() { return all.filter(function (c) { return c.g === cur; }); }
    function draw() {
      var L = list(), c = L[i % L.length];
      view('<div class="crumbs"><a href="#/">Academy</a> › Flashcards</div><h1 style="color:var(--navy);font-size:34px;margin-bottom:12px">Menu flashcards</h1>' +
        '<div class="chips">' + chips.map(function (g) { return '<button class="chip ' + (g === cur ? 'on' : '') + '" data-g="' + esc(g) + '">' + esc(g) + '</button>'; }).join('') + '</div>' +
        '<div class="fc-wrap"><div class="fc" id="fc" tabindex="0" role="button" aria-label="Flip card"><div class="fc-in"><div class="fc-f"><span class="k">' + esc(c.k) + '</span><h3>' + esc(c.t) + '</h3><span class="small" style="color:var(--gold-lt)">Tap to see what is in it</span></div>' +
        '<div class="fc-b"><b style="font-size:18px;color:var(--navy)">' + esc(c.t) + (c.price ? ' · ' + esc(c.price) : '') + '</b><div style="margin-top:8px">' + esc(c.b || '') + '</div>' +
        (c.al ? '<div class="al">Allergens: ' + esc(alWords(c.al)) + ' <span class="muted small">(' + esc(c.al) + ')</span></div>' : '') + (c.diet ? '<div class="badge ok" style="margin:10px auto 0">' + esc(c.diet) + '</div>' : '') + '</div></div></div></div>' +
        '<div class="btns" style="justify-content:center"><button class="btn btn-ghost" id="pv">‹ Previous</button><span class="muted" style="align-self:center">' + ((i % L.length) + 1) + ' of ' + L.length + '</span><button class="btn btn-navy" id="nx">Next ›</button></div>' +
        '<p class="muted small" style="text-align:center;margin-top:14px">Always check allergens with the chef before serving: recipes and suppliers can change.</p>');
      $('#fc').onclick = $('#fc').onkeydown = function (e) { if (e.type === 'keydown' && e.key !== 'Enter' && e.key !== ' ') return; this.classList.toggle('flip'); };
      $('#nx').onclick = function () { i = (i + 1) % L.length; draw(); };
      $('#pv').onclick = function () { i = (i - 1 + L.length) % L.length; draw(); };
      $$('.chip').forEach(function (b) { b.onclick = function () { cur = b.dataset.g; i = 0; draw(); }; });
    }
    draw();
  }

  /* ---------- sign-in ---------- */
  function signinView() {
    view('<div class="signin panel"><h1 style="color:var(--navy);font-size:32px">Sign in</h1><p class="muted">Use the employee number and PIN you clock in with on HosTIME.</p>' +
      '<label class="f">Employee number<input class="in" id="emp" inputmode="numeric" autocomplete="off"></label>' +
      '<label class="f">HosTIME PIN<input class="in" id="pin" type="password" inputmode="numeric" autocomplete="off"></label><div class="err" id="err"></div>' +
      '<button class="btn btn-gold" style="width:100%" id="go">Sign in</button><p class="muted small" style="margin-top:14px">Forgotten your PIN? Ask Glenn Tarry or your supervisor.</p></div>');
    $('#emp').focus();
    function go() {
      $('#err').textContent = ''; $('#go').disabled = true;
      checkPerson($('#emp').value, $('#pin').value).then(function (p) { setMe(p); toast('Welcome, ' + p.name.split(' ')[0], 'ok'); location.hash = '#/'; })
        .catch(function (e) { $('#err').textContent = e.message; $('#go').disabled = false; });
    }
    $('#go').onclick = go; $('#pin').onkeydown = function (e) { if (e.key === 'Enter') go(); };
  }

  /* trainer sign-off modal: trainee {code,name}, ids [] */
  function trainerSign(trainee, ids, after) {
    var m = document.createElement('div'); m.className = 'modal';
    var titles = ids.map(function (id) { var s = BY_ID[id]; return s.kind === 'menu' ? s.title : 'Module ' + s.num + ': ' + s.title; });
    m.innerHTML = '<div class="panel"><h2 style="color:var(--navy);font-size:26px">Trainer sign-off</h2><p class="muted small">Signing off <b>' + esc(trainee.name) + '</b> for:<br>' + titles.map(esc).join('<br>') + '</p>' +
      '<p class="small">I have watched them do this on shift and asked the check questions.</p>' +
      '<label class="f">Trainer employee number<input class="in" id="temp" inputmode="numeric" autocomplete="off"></label><label class="f">Trainer PIN<input class="in" id="tpin" type="password" inputmode="numeric" autocomplete="off"></label><div class="err" id="terr"></div>' +
      '<div class="btns"><button class="btn btn-gold" id="tgo">Sign off</button><button class="btn btn-ghost" id="tx">Cancel</button></div></div>';
    document.body.appendChild(m); $('#temp', m).focus();
    $('#tx', m).onclick = function () { m.remove(); };
    $('#tgo', m).onclick = function () {
      var code = $('#temp', m).value.trim();
      $('#terr', m).textContent = '';
      if (!TRAINER[code]) { $('#terr', m).textContent = 'Only an F&B trainer can sign off (F&B Manager, supervisors or chefs).'; return; }
      if (code === trainee.code) { $('#terr', m).textContent = 'You cannot sign off your own training. Ask another trainer.'; return; }
      checkPerson(code, $('#tpin', m).value).then(function (t) {
        var patch = { code: trainee.code, name: trainee.name, signoff: {} };
        ids.forEach(function (id) { patch.signoff[id] = { by: t.code, byName: t.name, at: Date.now() }; });
        return Store.save(trainee.code, patch).then(function () { if (ME && ME.code === trainee.code) MYDATA = deepMerge(MYDATA || {}, patch); m.remove(); toast('Signed off by ' + t.name, 'ok'); after && after(); });
      }).catch(function (e) { $('#terr', m).textContent = e.message; });
    };
  }

  /* ---------- team tracker (trainers) ---------- */
  var COLS = MODULES.map(function (s) { return { id: s.id, h: String(s.num) }; }).concat([{ id: 'food', h: 'Food' }, { id: 'drinks', h: 'Drinks' }, { id: 'festive', h: 'Fest.' }]);
  function teamView() {
    if (!isTrainer()) { view('<div class="panel signin"><h2 style="color:var(--navy)">Trainers only</h2><p class="muted">Sign in with a trainer\'s employee number to see the team tracker.</p><a class="btn btn-gold" href="#/signin">Sign in</a></div>'); return; }
    view('<p class="muted">Loading team…</p>');
    Store.all().then(function (all) {
      var people = C.team.map(function (t) { return { code: t.code, name: t.name, role: t.role, target: targetOf(t.code), d: all[t.code] || {} }; });
      Object.keys(all).forEach(function (k) { if (!people.some(function (p) { return p.code === k; })) people.push({ code: k, name: all[k].name || k, role: 'Added', target: 'Silver', d: all[k] }); });
      var signedTotal = 0;
      var rows = people.map(function (p) {
        var lv = levelOf(p.d), pc = pct(p.d, p.target);
        return '<tr><td><a href="#/person/' + esc(p.code) + '">' + esc(p.name) + '</a><div class="muted small">' + esc(p.role) + '</div></td>' +
          COLS.map(function (c) { var s = itemState(p.d, c.id); if (s === 's') signedTotal++; return '<td><span class="dot ' + s + '" title="' + c.h + '"></span></td>'; }).join('') +
          '<td>' + testLine2(p.d, 'menu') + '</td><td>' + testLine2(p.d, 'allergen') + '</td><td>' + (lv ? '<span class="badge ' + lv.toLowerCase() + '">' + lv + '</span>' : '–') + '</td><td>' + p.target + '</td><td><div class="bar" style="width:70px"><i style="width:' + pc + '%"></i></div><span class="small">' + pc + '%</span></td></tr>';
      }).join('');
      view('<div class="crumbs"><a href="#/">Academy</a> › Team tracker</div><h1 style="color:var(--navy);font-size:34px">Team tracker</h1>' +
        '<p class="muted">' + people.length + ' people · ' + signedTotal + ' sign-offs recorded. Tap a name to sign off modules or print their record.</p>' +
        '<div class="legend"><span><i class="dot"></i>Not started</span><span><i class="dot r"></i>Read</span><span><i class="dot q"></i>Check passed</span><span><i class="dot s"></i>Signed off</span></div>' +
        '<div class="tt"><table><thead><tr><th>Name</th>' + COLS.map(function (c) { return '<th>' + c.h + '</th>'; }).join('') + '<th>Menu test</th><th>Allergen</th><th>Level</th><th>Target</th><th>Progress</th></tr></thead><tbody>' + rows + '</tbody></table></div>' +
        '<div class="btns no-print" style="margin-top:14px"><button class="btn btn-line" onclick="print()">Print tracker</button><a class="btn btn-ghost" href="qr.html">QR codes</a></div>');
    });
  }
  function testLine2(d, t) { var x = d && d.tests && d.tests[t]; return x ? (x.passed ? '<span class="badge ok">' + x.best + '%</span>' : '<span class="badge bad">' + x.best + '%</span>') : '–'; }

  function personView(code) {
    if (!isTrainer()) { location.hash = '#/team'; return; }
    loadRoster().then(function (r) {
      var t = C.team.find(function (x) { return x.code === code; }) || r.find(function (x) { return String(x.code) === code; }) || { code: code, name: code };
      Store.get(code).then(function (d) {
        d = d || {};
        var target = targetOf(code), lv = levelOf(d);
        var items = MODULES.concat(MENUS);
        view('<div class="crumbs"><a href="#/">Academy</a> › <a href="#/team">Team tracker</a> › ' + esc(t.name) + '</div>' +
          '<div class="mhead"><span class="num">' + esc(initials(t.name)) + '</span><div><h1>' + esc(t.name) + '</h1><div class="muted">' + esc(t.role || '') + ' · Employee ' + esc(code) + ' · Target ' + target + ' · Level ' + (lv || 'none yet') + '</div></div></div>' +
          '<div class="status">' + testBadge(d, 'menu').replace('Passed', 'Menu test passed').replace('Best', 'Menu test best') + testBadge(d, 'allergen').replace('Passed', 'Allergen test passed').replace('Best', 'Allergen test best') + '</div>' +
          '<div class="cl">' + items.map(function (s) {
            var st = itemState(d, s.id), so = d.signoff && d.signoff[s.id];
            return '<div class="cl-row"><span class="num ' + (s.kind === 'menu' ? 'menu' : '') + '">' + esc(s.num) + '</span><div class="t"><b>' + esc(s.title) + '</b><span>' +
              (so ? 'Signed off by ' + esc(so.byName) + ', ' + fmtDate(so.at) : [d.read && d.read[s.id] ? 'Read ' + fmtDate(d.read[s.id]) : 'Not read', d.quiz && d.quiz[s.id] ? 'check ' + d.quiz[s.id].score + '/' + d.quiz[s.id].total : ''].filter(Boolean).join(' · ')) + '</span></div>' +
              (so ? '<span class="badge ok">✓</span>' : '<label class="no-print"><input type="checkbox" class="pick" value="' + s.id + '"> Sign</label>') + '</div>';
          }).join('') + '</div>' +
          '<div class="btns no-print" style="margin-top:14px"><button class="btn btn-gold" id="sel">Sign off selected</button><button class="btn btn-line" onclick="print()">Print record</button><a class="btn btn-ghost" href="#/team">Back to team</a></div>' +
          '<p class="small muted" style="margin-top:24px">Trainee signature: ____________________ &nbsp; F&amp;B Manager: ____________________ &nbsp; Date: __________</p>');
        $('#sel').onclick = function () { var ids = $$('.pick:checked').map(function (x) { return x.value; }); if (!ids.length) { toast('Tick the modules to sign off first'); return; } trainerSign({ code: code, name: t.name }, ids, function () { personView(code); }); };
      });
    });
  }

  /* ---------- router ---------- */
  function route() {
    var h = location.hash.replace(/^#\/?/, '').split('/');
    drawWho();
    if (h[0] === 'm' && h[1]) return moduleView(h[1]);
    if (h[0] === 'test') return testView(h[1] === 'allergen' ? 'allergen' : 'menu');
    if (h[0] === 'cards') return cardsView(h[1]);
    if (h[0] === 'signin') return signinView();
    if (h[0] === 'next') return next();
    if (h[0] === 'team') return teamView();
    if (h[0] === 'person' && h[1]) return personView(h[1]);
    home();
  }
  window.addEventListener('hashchange', route);
  route();
})();
