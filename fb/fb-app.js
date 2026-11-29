/* THE CLARENDON F&B TRAINING ACADEMY — brandon.hospro.co.uk/fb/
   Sign in: tap your name (or type your clock-in code) + PIN 2222. Your own HosTIME clock-in PIN also works.
   Trainer sign-off: the trainer's clock-in code + their HosTIME clock-in PIN (not 2222), so only trainers can sign.
   Progress: Firestore fb_training/{clock-in code}. Falls back to this device if the database can't be reached. */
(function () {
  'use strict';
  var C = window.FB_CONTENT;
  var CFG = { apiKey: "AIzaSyDnPWrPGInDRTCF1Go710XC_8_77l_72i0", authDomain: "brandonhall-7bdef.firebaseapp.com",
    projectId: "brandonhall-7bdef", storageBucket: "brandonhall-7bdef.firebasestorage.app",
    messagingSenderId: "391317900568", appId: "1:391317900568:web:643c9d6691f7f16d65226d" };
  var COL = 'fb_training';
  var STAFF_PIN = '2222';                 // everyone's default PIN for the academy
  var SIGNOFF_NEEDS_HOSTIME_PIN = true;   // trainers sign off with their own HosTIME PIN; set false to allow 2222
  var MENU_PASS = 80, ALLERGEN_PASS = 100, MENU_Q = 20;
  var PDF = 'menus/brandon-hall-menus-2026.pdf';
  var F_DEPTS = ['restaurant', 'bar', 'kitchen', 'fb', 'f&b'];

  var BY_ID = {}; C.sections.forEach(function (s) { BY_ID[s.id] = s; });
  var TRAINER = {}; C.trainers.forEach(function (t) { TRAINER[t.code] = t; });

  /* The four simple sections (plus supervisors) */
  var PLAN = [
    { id: 's1', n: 1, title: 'Start here', when: 'Before your first shift', items: ['m1', 'm2'] },
    { id: 's2', n: 2, title: 'Service basics', when: 'Week 1', items: ['m3', 'm4', 'm5', 'm6', 'food'] },
    { id: 's3', n: 3, title: 'Bar, wine, breakfast and Sunday', when: 'Week 2', items: ['m7', 'm8', 'm9', 'm10', 'drinks'] },
    { id: 's4', n: 4, title: 'Selling, complaints, bills and events', when: 'Weeks 3–4', items: ['m11', 'm12', 'm13', 'm14', 'festive'] },
    { id: 's5', n: 5, title: 'Supervisors and shift leaders', when: 'Gold level only', items: ['m15'], gold: true }
  ];
  var KITCHEN_PLAN = [{ id: 'k1', n: 1, title: 'Kitchen: allergens and menus', when: 'Before your next service', items: ['m2', 'food', 'festive'] }];
  var LEVELS = {
    Bronze: { sections: ['s1', 's2'], tests: [], text: 'Sections 1 and 2 signed off. Can serve a section with a supervisor on shift.' },
    Silver: { sections: ['s1', 's2', 's3', 's4'], tests: ['menu', 'allergen'], text: 'Sections 1–4 signed off and both tests passed. Can run a section and train new starters.' },
    Gold: { sections: ['s1', 's2', 's3', 's4', 's5'], tests: ['menu', 'allergen'], text: 'Silver plus the supervisor module. Can open, run and close a service.' },
    Kitchen: { sections: ['k1'], tests: ['allergen'], text: 'Allergens and all menus signed off by the Head Chef, allergen test passed.' }
  };
  var SECT = {}; PLAN.concat(KITCHEN_PLAN).forEach(function (p) { SECT[p.id] = p; });
  var AL = { Ce: 'celery', Cr: 'crustaceans', F: 'fish', Mi: 'milk', Mu: 'mustard', P: 'peanuts', So: 'soya', G: 'gluten', E: 'eggs', L: 'lupin', Mo: 'molluscs', TN: 'tree nuts', Se: 'sesame', Su: 'sulphites' };

  /* ---------- helpers ---------- */
  function $(s, el) { return (el || document).querySelector(s); }
  function $$(s, el) { return Array.prototype.slice.call((el || document).querySelectorAll(s)); }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function shuffle(a) { a = a.slice(); for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)); var t = a[i]; a[i] = a[j]; a[j] = t; } return a; }
  function pick(a, n) { return shuffle(a).slice(0, n); }
  function initials(n) { return String(n || '?').split(/\s+/).map(function (w) { return w[0]; }).slice(0, 2).join('').toUpperCase(); }
  function first(n) { return String(n || '').split(' ')[0]; }
  function fmtDate(t) { if (!t) return ''; return new Date(t).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }); }
  function toast(msg, cls) { var t = $('#toast'); t.textContent = msg; t.className = 'show ' + (cls || ''); clearTimeout(toast.h); toast.h = setTimeout(function () { t.className = ''; }, 2600); }
  function alWords(codes) {
    if (!codes || /none|ask/i.test(codes)) return codes || '';
    return codes.split(/[;,]\s*/).map(function (c) { c = c.trim(); var mc = c.match(/^M\/C\s+(.*)/); if (mc) return 'may contain ' + (AL[mc[1]] || mc[1]); return AL[c] || c; }).filter(function (x) { return x && x !== 'GFA'; }).join(', ');
  }
  function clockHash(pin, code) { var s = String(code).toLowerCase() + ':' + String(pin) + ':bhclock'; var h = 5381; for (var i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) >>> 0; return h.toString(16); }
  function itemLabel(id) { var s = BY_ID[id]; return s.kind === 'menu' ? s.title : 'Module ' + s.num + ': ' + s.title; }

  /* ---------- storage ---------- */
  var db = null, DEMO = false, ROSTER = null, ROSTER_LIVE = false, CACHE = {};
  try { firebase.initializeApp(CFG); db = firebase.firestore(); } catch (e) { db = null; }
  function lsAll() { try { return JSON.parse(localStorage.getItem('fbt_local') || '{}'); } catch (e) { return {}; } }
  function lsSave(all) { try { localStorage.setItem('fbt_local', JSON.stringify(all)); } catch (e) {} }
  function deepMerge(a, b) { Object.keys(b).forEach(function (k) { if (b[k] && typeof b[k] === 'object' && !Array.isArray(b[k])) a[k] = deepMerge(a[k] && typeof a[k] === 'object' ? a[k] : {}, b[k]); else a[k] = b[k]; }); return a; }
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

  /* Staff list = training list + anyone in a F&B department on the live HosTIME roster */
  function deptOf(p) { var d = String(p.dept || '').toLowerCase(); return d === 'bar' ? 'bar' : d === 'kitchen' ? 'kitchen' : d === 'managers' ? 'managers' : 'restaurant'; }
  function loadRoster() {
    if (ROSTER) return Promise.resolve(ROSTER);
    function build(live) {
      var byCode = {};
      C.team.forEach(function (t) { byCode[t.code] = { code: t.code, name: t.name, role: t.role, dept: t.dept, target: t.target }; });
      (live || []).forEach(function (s) {
        var code = String(s.code || '').trim(); if (!code) return;
        if (byCode[code]) { byCode[code].pinHash = s.pinHash; return; }
        var d = String(s.dept || '').toLowerCase();
        if (F_DEPTS.indexOf(d) < 0) return;
        byCode[code] = { code: code, name: s.name, role: s.role || (d === 'kitchen' ? 'Kitchen team' : 'F&B team'), dept: d === 'kitchen' ? 'kitchen' : d === 'bar' ? 'bar' : 'restaurant', target: d === 'kitchen' ? 'Kitchen' : 'Silver', pinHash: s.pinHash };
      });
      ROSTER = Object.keys(byCode).map(function (k) { return byCode[k]; });
      return ROSTER;
    }
    if (!db) return Promise.resolve(build(null));
    return withTimeout(db.collection('clock_roster').doc('current').get(), 8000).then(function (d) {
      var st = d.exists && d.data().staff; ROSTER_LIVE = !!(st && st.length); return build(st);
    }).catch(function () { return build(null); });
  }
  function findPerson(code) { code = String(code || '').trim().toLowerCase(); return (ROSTER || []).find(function (p) { return String(p.code).toLowerCase() === code; }); }
  function checkStaff(code, pin) {
    return loadRoster().then(function () {
      var p = findPerson(code);
      if (!p) throw new Error('Clock-in code not found. Use the code you clock in with on HosTIME.');
      pin = String(pin || '').trim();
      if (pin !== STAFF_PIN && !(p.pinHash && clockHash(pin, p.code) === p.pinHash)) throw new Error('Wrong PIN. The PIN is ' + STAFF_PIN + ' unless your manager has told you otherwise.');
      return p;
    });
  }
  function checkTrainer(code, pin) {
    return loadRoster().then(function () {
      var p = findPerson(code);
      if (!p || !TRAINER[p.code]) throw new Error('Only a trainer can sign off: Glenn, Manjinder, Jomy or the chefs.');
      pin = String(pin || '').trim();
      if (p.pinHash) { if (clockHash(pin, p.code) !== p.pinHash) throw new Error('Use your own HosTIME clock-in PIN to sign off (not 2222).'); }
      else if (SIGNOFF_NEEDS_HOSTIME_PIN && ROSTER_LIVE) throw new Error('Your HosTIME PIN is not on the published roster yet. Ask Ajay to republish it from HosPEOPLE.');
      else if (pin !== STAFF_PIN) throw new Error('Wrong PIN.');
      return p;
    });
  }
  function targetOf(code) { var p = findPerson(code) || C.team.find(function (t) { return t.code === code; }); return (p && p.target) || 'Silver'; }
  function planFor(code) { var t = targetOf(code); return t === 'Kitchen' ? KITCHEN_PLAN : PLAN.filter(function (p) { return !p.gold || t === 'Gold'; }); }

  /* ---------- session ---------- */
  var ME = null, MYDATA = null;
  try { ME = JSON.parse(localStorage.getItem('fbt_user') || 'null'); } catch (e) { ME = null; }
  function setMe(p) { ME = p ? { code: p.code, name: p.name } : null; if (ME) localStorage.setItem('fbt_user', JSON.stringify(ME)); else localStorage.removeItem('fbt_user'); MYDATA = null; drawWho(); }
  function isTrainer() { return !!(ME && TRAINER[ME.code]); }
  function drawWho() {
    var w = $('#who');
    if (!ME) { w.innerHTML = '<a class="btn btn-gold" style="min-height:36px;padding:6px 16px;font-size:14px" href="#/signin">Sign in</a>'; return; }
    w.innerHTML = '<span class="av" title="' + esc(ME.name) + '">' + esc(initials(ME.name)) + '</span><span class="small" style="color:#fff">' + esc(first(ME.name)) + '</span><button id="out">Sign out</button>';
    $('#out').onclick = function () { setMe(null); location.hash = '#/'; };
  }
  function myData() { if (!ME) return Promise.resolve(null); if (MYDATA) return Promise.resolve(MYDATA); return Store.get(ME.code).then(function (d) { MYDATA = d || {}; return MYDATA; }); }
  function saveMine(patch) { patch.code = ME.code; patch.name = ME.name; return Store.save(ME.code, patch).then(function () { MYDATA = deepMerge(MYDATA || {}, patch); }); }

  /* ---------- progress maths ---------- */
  function itemState(d, id) { d = d || {}; if (d.signoff && d.signoff[id]) return 's'; if (d.quiz && d.quiz[id] && d.quiz[id].passed) return 'q'; if (d.read && d.read[id]) return 'r'; return ''; }
  function testPassed(d, t) { return !!(d && d.tests && d.tests[t] && d.tests[t].passed); }
  function sectionDone(d, sid) { return SECT[sid].items.every(function (i) { return itemState(d, i) === 's'; }); }
  function sectionCount(d, sid) { return SECT[sid].items.filter(function (i) { return itemState(d, i) === 's'; }).length; }
  function levelOf(d, code) {
    var order = targetOf(code) === 'Kitchen' ? ['Kitchen'] : ['Bronze', 'Silver', 'Gold'], got = '';
    order.forEach(function (L) { var lv = LEVELS[L]; if (lv.sections.every(function (s) { return sectionDone(d, s); }) && lv.tests.every(function (t) { return testPassed(d, t); })) got = L; });
    return got;
  }
  function pct(d, code) {
    var L = LEVELS[targetOf(code)] || LEVELS.Silver, items = [], k = 0;
    L.sections.forEach(function (s) { items = items.concat(SECT[s].items); });
    items.forEach(function (i) { var s = itemState(d, i); k += s === 's' ? 1 : s === 'q' ? 0.6 : s === 'r' ? 0.25 : 0; });
    L.tests.forEach(function (t) { if (testPassed(d, t)) k += 1; });
    return Math.round(k / (items.length + L.tests.length) * 100);
  }
  function tick(s) { return s === 's' ? '<span class="tk s" title="Signed off">✓</span>' : s === 'q' ? '<span class="tk q" title="Check passed, waiting for sign-off">●</span>' : s === 'r' ? '<span class="tk r" title="Opened">○</span>' : '<span class="tk" title="Not started"></span>'; }
  function lvBadge(l) { return l ? '<span class="badge ' + l.toLowerCase() + '">' + l + '</span>' : ''; }

  /* ---------- views ---------- */
  var app = $('#app');
  function view(html) { app.innerHTML = html; window.scrollTo(0, 0); }

  function sectionCard(p, d, open) {
    var done = sectionCount(d, p.id), n = p.items.length, full = done === n;
    return '<details class="sect' + (full ? ' done' : '') + '"' + (open ? ' open' : '') + '><summary><span class="sn">' + (full ? '✓' : p.n) + '</span><span class="st"><b>' + esc(p.title) + '</b><span>' + esc(p.when) + (ME ? ' · ' + done + ' of ' + n + ' signed off' : ' · ' + n + ' parts') + '</span></span>' +
      (ME ? '<span class="bar" style="width:70px"><i style="width:' + Math.round(done / n * 100) + '%"></i></span>' : '') + '<span class="chev">›</span></summary><div class="sect-list">' +
      p.items.map(function (id) { var s = BY_ID[id]; return '<a href="#/m/' + id + '" class="sect-row">' + (ME ? tick(itemState(d, id)) : '') + '<span class="num ' + (s.kind === 'menu' ? 'menu' : '') + '">' + esc(s.num) + '</span><span><b>' + esc(s.title) + '</b><span class="muted small">' + esc(s.lead) + '</span></span></a>'; }).join('') + '</div></details>';
  }

  function home() {
    Promise.all([myData(), loadRoster(), Store.all()]).then(function (r) {
      var d = r[0] || {}, all = r[2];
      if (ME && MYDATA) all[ME.code] = deepMerge(all[ME.code] || {}, MYDATA);
      var plan = ME ? planFor(ME.code) : PLAN.filter(function (p) { return !p.gold; });
      var nextSec = ME ? plan.find(function (p) { return !sectionDone(d, p.id); }) : plan[0];
      var lvl = ME ? levelOf(d, ME.code) : '', p = ME ? pct(d, ME.code) : 0, target = ME ? targetOf(ME.code) : '';
      var me = ME ? '<div class="panel me"><div class="ring" style="--p:' + p + '"><span>' + p + '%</span></div><div><h2 style="font-size:26px;color:var(--navy)">Hello, ' + esc(first(ME.name)) + '</h2>' +
        '<div class="muted small">' + (lvl ? 'Level reached ' + lvBadge(lvl) + ' · ' : '') + 'Aiming for <b>' + esc(target) + '</b> · Allergen test: ' + testLine(d, 'allergen') + (target !== 'Kitchen' ? ' · Menu test: ' + testLine(d, 'menu') : '') + '</div></div>' +
        '<div class="btns"><a class="btn btn-gold" href="#/next">Continue</a></div></div>'
        : '<div class="panel me"><div class="ring" style="--p:0"><span>0%</span></div><div><h2 style="font-size:26px;color:var(--navy)">Sign in to start</h2><div class="muted small">Tap your name and enter PIN ' + STAFF_PIN + '.</div></div><div class="btns"><a class="btn btn-gold" href="#/signin">Sign in</a></div></div>';
      view(
        '<section class="hero slim"><div class="eyebrow">Brandon Hall Hotel and Spa</div><h1>The Clarendon Training Academy</h1>' +
        '<p>Four short sections. Read each part, answer the quick check, and your trainer signs you off on shift.</p></section>' +
        me +
        '<div class="sec"><h2>' + (ME && target === 'Kitchen' ? 'Your training' : 'Training in four sections') + '</h2><span class="rule"></span></div>' +
        '<div class="steps3"><span><b>1</b> Read it</span><span><b>2</b> Quick check</span><span><b>3</b> Trainer signs off</span></div>' +
        '<div class="sects">' + plan.map(function (s) { return sectionCard(s, d, nextSec && s.id === nextSec.id); }).join('') + '</div>' +
        '<div class="grid" style="margin-top:12px">' +
        '<a class="card" href="#/test/allergen"><div class="row"><span class="num" style="background:var(--bad);color:#fff">10</span><h3>Allergen test</h3></div><p>Everyone. Pass mark 100%.</p><div class="foot">' + (ME ? testBadge(d, 'allergen') : '') + '</div></a>' +
        (target !== 'Kitchen' ? '<a class="card" href="#/test/menu"><div class="row"><span class="num menu">20</span><h3>Menu test</h3></div><p>Front of house. Pass mark ' + MENU_PASS + '%.</p><div class="foot">' + (ME ? testBadge(d, 'menu') : '') + '</div></a>' : '') +
        '<a class="card" href="#/cards"><div class="row"><span class="num menu">✦</span><h3>Menu flashcards</h3></div><p>Tap to learn every dish and its allergens.</p></a>' +
        '<a class="card" href="' + PDF + '" target="_blank" rel="noopener"><div class="row"><span class="num menu" style="font-size:12px">PDF</span><h3>Printed menus 2026</h3></div><p>The menus as guests see them.</p></a></div>' +
        teamBoard(all) +
        '<div class="sec"><h2>Levels</h2><span class="rule"></span></div><div class="levels">' + ['Bronze', 'Silver', 'Gold'].map(function (L) { return '<div class="lv lv-' + L.toLowerCase() + (lvl === L ? ' on' : '') + '"><h3>' + L + '</h3><p>' + LEVELS[L].text + '</p></div>'; }).join('') + '</div>' +
        '<p class="small muted" style="margin-top:12px">Kitchen team: Module 2 Allergens plus the food and festive menus, signed off by the Head Chef, and the allergen test.</p>' +
        '<div class="btns" style="margin-top:18px"><a class="btn btn-ghost" href="#/about">How the training works (full guide)</a><a class="btn btn-ghost" href="qr.html">QR codes to print</a>' + (isTrainer() ? '<a class="btn btn-line" href="#/team">Trainer view</a>' : '') + '</div>' +
        '<p class="foot-note"><b>THE CLARENDON</b><br>Brandon Hall Hotel and Spa · Main Street, Brandon, Coventry CV8 3FW</p>'
      );
      $$('.tb-filter button').forEach(function (b) { b.onclick = function () { $$('.tb-filter button').forEach(function (x) { x.classList.toggle('on', x === b); }); $$('.tb-row').forEach(function (r) { r.classList.toggle('hidden', b.dataset.f !== 'all' && r.dataset.dept !== b.dataset.f); }); }; });
    });
  }

  /* Team dashboard: everyone, who has done what */
  function teamBoard(all) {
    var people = (ROSTER || []).slice();
    var order = { managers: 0, restaurant: 1, bar: 2, kitchen: 3 };
    people.sort(function (a, b) { return (order[deptOf(a)] - order[deptOf(b)]) || a.name.localeCompare(b.name); });
    var totals = { staff: people.length, bronze: 0, silver: 0, gold: 0, kitchen: 0, allergen: 0 };
    var rows = people.map(function (p) {
      var d = all[p.code] || {}, lv = levelOf(d, p.code), pc = pct(d, p.code), plan = planFor(p.code);
      if (lv) totals[lv.toLowerCase()]++; if (testPassed(d, 'allergen')) totals.allergen++;
      var secs = plan.filter(function (s) { return !s.gold || targetOf(p.code) === 'Gold'; }).map(function (s) {
        var c = sectionCount(d, s.id), n = s.items.length;
        return '<span class="sc ' + (c === n ? 'full' : c ? 'part' : '') + '" title="' + esc(s.title) + ': ' + c + ' of ' + n + '">' + (plan === KITCHEN_PLAN ? 'K' : s.n) + '</span>';
      }).join('');
      var link = isTrainer() ? '#/person/' + encodeURIComponent(p.code) : null;
      return '<' + (link ? 'a href="' + link + '"' : 'div') + ' class="tb-row" data-dept="' + deptOf(p) + '"><span class="av2">' + esc(initials(p.name)) + '</span><span class="nm"><b>' + esc(p.name) + '</b><span>' + esc(p.role || '') + '</span></span>' +
        '<span class="secs">' + secs + '</span><span class="al" title="Allergen test">' + (testPassed(d, 'allergen') ? '<span class="badge ok">Allergens ✓</span>' : '<span class="badge">Allergens</span>') + '</span>' +
        '<span class="lvl">' + (lvBadge(lv) || '<span class="muted small">Aim: ' + esc(p.target || '') + '</span>') + '</span><span class="pc"><span class="bar"><i style="width:' + pc + '%"></i></span><span class="small">' + pc + '%</span></span></' + (link ? 'a' : 'div') + '>';
    }).join('');
    return '<div class="sec"><h2>Team dashboard</h2><span class="rule"></span></div>' +
      '<div class="kpis"><div><b>' + totals.staff + '</b>team members</div><div><b>' + totals.allergen + '</b>allergen test passed</div><div><b>' + totals.bronze + '</b>Bronze</div><div><b>' + totals.silver + '</b>Silver</div><div><b>' + totals.gold + '</b>Gold</div><div><b>' + totals.kitchen + '</b>Kitchen signed off</div></div>' +
      '<div class="tb-filter chips" style="margin:12px 0"><button class="chip on" data-f="all">Everyone</button><button class="chip" data-f="managers">Managers</button><button class="chip" data-f="restaurant">Restaurant</button><button class="chip" data-f="bar">Bar</button><button class="chip" data-f="kitchen">Kitchen</button></div>' +
      '<div class="tb"><div class="tb-head"><span></span><span>Name</span><span>Sections</span><span>Allergens</span><span>Level</span><span>Progress</span></div>' + rows + '</div>' +
      '<p class="small muted">Section boxes: <span class="sc full">1</span> signed off · <span class="sc part">1</span> started · <span class="sc">1</span> not started.' + (isTrainer() ? ' Tap a name to sign off.' : '') + '</p>';
  }
  function testLine(d, t) { var x = d && d.tests && d.tests[t]; return x ? (x.passed ? 'passed' : 'best ' + x.best + '%') : 'not taken'; }
  function testBadge(d, t) { var x = d && d.tests && d.tests[t]; return x ? (x.passed ? '<span class="badge ok">Passed ' + x.best + '%</span>' : '<span class="badge bad">Best ' + x.best + '%</span>') : '<span class="badge">Not taken</span>'; }

  function next() {
    if (!ME) { location.hash = '#/signin'; return; }
    myData().then(function (d) {
      var ids = []; planFor(ME.code).forEach(function (p) { if (!p.gold || targetOf(ME.code) === 'Gold') ids = ids.concat(p.items); });
      var n = ids.find(function (id) { return !itemState(d, id); }) || ids.find(function (id) { return itemState(d, id) === 'r'; });
      if (n) location.replace('#/m/' + n);
      else if (!testPassed(d, 'allergen')) location.replace('#/test/allergen');
      else if (targetOf(ME.code) !== 'Kitchen' && !testPassed(d, 'menu')) location.replace('#/test/menu');
      else { toast('All done: ask your trainer for any sign-offs still waiting.', 'ok'); location.replace('#/'); }
    });
  }
  function sectionOf(id) { return PLAN.find(function (p) { return p.items.indexOf(id) >= 0; }); }

  function moduleView(id) {
    var s = BY_ID[id]; if (!s) return home();
    var sec = sectionOf(id), idx = sec.items.indexOf(id), prev = sec.items[idx - 1], nxt = sec.items[idx + 1];
    var bank = C.quiz[id] || [];
    myData().then(function (d) {
      if (ME && !(d.read && d.read[id])) { var p = { read: {} }; p.read[id] = Date.now(); saveMine(p); }
      var so = d && d.signoff && d.signoff[id], qz = d && d.quiz && d.quiz[id];
      view('<div class="crumbs"><a href="#/">Academy</a> › Section ' + sec.n + ': ' + esc(sec.title) + '</div>' +
        '<div class="mhead"><span class="num ' + (s.kind === 'menu' ? 'menu' : '') + '">' + esc(s.num) + '</span><div><h1>' + esc(s.title) + '</h1>' +
        (ME ? '<div class="status" style="margin:6px 0 0">' + (so ? '<span class="badge ok">Signed off</span>' : qz && qz.passed ? '<span class="badge warn">Check passed · waiting for sign-off</span>' : '<span class="badge">In progress</span>') + '</div>' : '') + '</div></div>' +
        '<div class="steps3 mini"><span class="on"><b>1</b> Read</span><span class="' + (qz && qz.passed ? 'on' : '') + '"><b>2</b> Quick check</span><span class="' + (so ? 'on' : '') + '"><b>3</b> Sign-off</span></div>' +
        '<article class="doc">' + s.html + '</article>' +
        (s.kind === 'menu' ? '<div class="btns" style="margin-top:14px"><a class="btn btn-navy" href="#/cards/' + id + '">Flashcards</a><a class="btn btn-line" href="' + PDF + '" target="_blank" rel="noopener">Printed menus (PDF)</a></div>' : '') +
        (bank.length ? '<div class="box no-print"><h3>Quick check</h3>' + (qz && qz.passed ? '<p><span class="badge ok">Passed ' + fmtDate(qz.at) + '</span> You can practise again.</p>' : '<p class="muted small">' + bank.length + ' questions. Get them all right to pass; try as often as you like.</p>') + '<div id="quiz"></div></div>' : '') +
        '<div class="box no-print ' + (so ? 'signed' : '') + '"><h3>Trainer sign-off</h3>' +
        (so ? '<p>Signed off by <b>' + esc(so.byName) + '</b> on ' + fmtDate(so.at) + '.</p>' : '<p class="muted">Show your trainer you can do it on shift. They sign here with their own code and HosTIME PIN.</p>' + (ME ? '<button class="btn btn-gold" id="signBtn">Trainer: sign off ' + esc(first(ME.name)) + '</button>' : '<p><a href="#/signin">Sign in</a> first.</p>')) + '</div>' +
        '<div class="pager no-print">' + (prev ? '<a class="btn btn-ghost" href="#/m/' + prev + '">‹ Previous</a>' : '<a class="btn btn-ghost" href="#/">‹ Sections</a>') + (nxt ? '<a class="btn btn-navy" href="#/m/' + nxt + '">Next ›</a>' : '<a class="btn btn-navy" href="#/">Back to sections</a>') + '</div>');
      var sb = $('#signBtn'); if (sb) sb.onclick = function () { trainerSign(ME, [id], function () { moduleView(id); }); };
      if (bank.length) runQuiz($('#quiz'), bank.map(function (q) { return { q: q[0], right: q[1], opts: shuffle(q.slice(1)) }; }), function (score, total) {
        if (!ME) { toast('Sign in to save your result'); return; }
        var p = { quiz: {} }; p.quiz[id] = { score: score, total: total, passed: score === total || !!(qz && qz.passed), at: Date.now() };
        saveMine(p).then(function () { if (score === total) toast('Passed. Now ask your trainer to sign you off.', 'ok'); });
      }, 100);
    });
  }

  /* quiz engine */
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
      $('#qres', el).innerHTML = '<div class="result ' + (pass ? 'pass' : 'fail') + '"><b>' + score + ' out of ' + qs.length + ' (' + p + '%)</b>' + (pass ? 'Passed. Well done.' : 'Not passed this time. The right answers are in green; have another go.') + '</div><div class="btns" style="margin-top:10px"><button class="btn btn-line" id="qagain">Try again</button></div>';
      $('#qsub', el).classList.add('hidden');
      $('#qagain', el).onclick = function () { runQuiz(el, qs.map(function (x) { return { q: x.q, right: x.right, opts: shuffle(x.opts) }; }), done, passPct); el.scrollIntoView({ behavior: 'smooth' }); };
      done(score, qs.length, p, pass);
    };
  }

  /* ---------- tests ---------- */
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
    pick(withAl, 7).forEach(function (d) { addQ('Which allergens are in the ' + d.name + ' (' + d.menu + ')?', alWords(d.allergens), withAl.map(function (x) { return alWords(x.allergens); })); });
    pick(dishes, 6).forEach(function (d) { addQ('What is served with the ' + d.name + '?', d.desc, dishes.filter(function (x) { return x.menu === d.menu; }).map(function (x) { return x.desc; })); });
    pick(dishes, 3).forEach(function (d) { addQ('Which dish is this: "' + d.desc + '"?', d.name, dishes.map(function (x) { return x.name; })); });
    var priced = C.dishes.filter(function (d) { return d.price; });
    pick(priced, 2).forEach(function (d) { addQ('How much is the ' + d.name + ' on the ' + d.menu + ' menu?', d.price, priced.map(function (x) { return x.price; })); });
    var ck = C.drinks.filter(function (x) { return x.kind === 'Cocktail'; });
    pick(ck, 2).forEach(function (d) { addQ('What is in a ' + d.name.replace(/ \(signature\)/, '') + '?', d.desc, ck.map(function (x) { return x.desc; })); });
    var wines = C.drinks.filter(function (x) { return x.kind !== 'Cocktail'; });
    pick(wines, 2).forEach(function (d) { addQ('Which wine is described as "' + d.desc + '"?', d.name, wines.map(function (x) { return x.name; })); });
    var veg = C.dishes.filter(function (d) { return /VE/.test(d.diet) || /^Vegan/.test(d.name); });
    if (veg.length) { var v = pick(veg, 1)[0]; addQ('Which of these dishes is vegan?', v.name, C.dishes.filter(function (d) { return !/V/.test(d.diet) && !/Vegan|Pithivier|Peppers|Ice Creams|Brownie|Pasta|\(V\)/i.test(d.name); }).map(function (d) { return d.name; })); }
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
        saveMine(patch).then(function () { toast(ok ? 'Passed and saved.' : 'Result saved', ok ? 'ok' : ''); });
      }, pass);
    });
  }

  /* ---------- flashcards ---------- */
  function cardsView(id) {
    var groups = { food: ['À la carte', 'Bar and grill', 'Sunday lunch', "Children's menu"], drinks: ['Cocktail', 'White wine', 'Rosé wine', 'Red wine', 'Sparkling'], festive: ['Festive dining and party nights', 'Christmas Day Lunch', "New Year's Eve", 'Festive Afternoon Tea'] };
    var all = C.dishes.map(function (d) { return { g: d.menu, t: d.name, k: d.menu + (d.course ? ' · ' + d.course : ''), b: d.desc, al: d.allergens, diet: d.diet, price: d.price }; })
      .concat(C.drinks.map(function (d) { return { g: d.kind, t: d.name, k: d.kind, b: d.desc, al: '', diet: '', price: d.price }; }));
    var filt = id && groups[id], chips = filt || [].concat(groups.food, groups.drinks, groups.festive), cur = chips[0], i = 0;
    function draw() {
      var L = all.filter(function (c) { return c.g === cur; }), c = L[i % L.length];
      view('<div class="crumbs"><a href="#/">Academy</a> › Flashcards</div><h1 style="color:var(--navy);font-size:34px;margin-bottom:12px">Menu flashcards</h1>' +
        '<div class="chips">' + chips.map(function (g) { return '<button class="chip ' + (g === cur ? 'on' : '') + '" data-g="' + esc(g) + '">' + esc(g) + '</button>'; }).join('') + (filt ? '<a class="chip" href="#/cards">All menus</a>' : '') + '</div>' +
        '<div class="fc-wrap"><div class="fc" id="fc" tabindex="0" role="button" aria-label="Flip card"><div class="fc-in"><div class="fc-f"><span class="k">' + esc(c.k) + '</span><h3>' + esc(c.t) + '</h3><span class="small" style="color:var(--gold-lt)">Tap to see what is in it</span></div>' +
        '<div class="fc-b"><b style="font-size:18px;color:var(--navy)">' + esc(c.t) + (c.price ? ' · ' + esc(c.price) : '') + '</b><div style="margin-top:8px">' + esc(c.b || '') + '</div>' +
        (c.al ? '<div class="al">Allergens: ' + esc(alWords(c.al)) + ' <span class="muted small">(' + esc(c.al) + ')</span></div>' : '') + (c.diet ? '<div class="badge ok" style="margin:10px auto 0">' + esc(c.diet) + '</div>' : '') + '</div></div></div></div>' +
        '<div class="btns" style="justify-content:center"><button class="btn btn-ghost" id="pv">‹ Previous</button><span class="muted" style="align-self:center">' + ((i % L.length) + 1) + ' of ' + L.length + '</span><button class="btn btn-navy" id="nx">Next ›</button></div>' +
        '<p class="muted small" style="text-align:center;margin-top:14px">Always check allergens with the chef before serving: recipes and suppliers can change.</p>');
      $('#fc').onclick = $('#fc').onkeydown = function (e) { if (e.type === 'keydown' && e.key !== 'Enter' && e.key !== ' ') return; this.classList.toggle('flip'); };
      $('#nx').onclick = function () { i = (i + 1) % L.length; draw(); };
      $('#pv').onclick = function () { i = (i - 1 + L.length) % L.length; draw(); };
      $$('button.chip').forEach(function (b) { b.onclick = function () { cur = b.dataset.g; i = 0; draw(); }; });
    }
    draw();
  }

  /* ---------- sign-in: tap your name, PIN 2222 ---------- */
  function signinView() {
    view('<p class="muted">Loading staff list…</p>');
    loadRoster().then(function (people) {
      var groups = [['managers', 'Managers'], ['restaurant', 'Restaurant'], ['bar', 'Bar'], ['kitchen', 'Kitchen']];
      view('<div class="crumbs"><a href="#/">Academy</a> › Sign in</div><h1 style="color:var(--navy);font-size:34px">Tap your name</h1><p class="muted">Then enter PIN <b>' + STAFF_PIN + '</b>.</p>' +
        '<input class="in" id="find" placeholder="Search your name or clock-in code" autocomplete="off" style="max-width:420px;margin:6px 0 14px">' +
        groups.map(function (g) {
          var list = people.filter(function (p) { return deptOf(p) === g[0]; }).sort(function (a, b) { return a.name.localeCompare(b.name); });
          if (!list.length) return '';
          return '<h3 class="grp">' + g[1] + '</h3><div class="names">' + list.map(function (p) { return '<button class="nm-btn" data-code="' + esc(p.code) + '" data-s="' + esc((p.name + ' ' + p.code).toLowerCase()) + '"><span class="av2">' + esc(initials(p.name)) + '</span>' + esc(p.name) + '</button>'; }).join('') + '</div>';
        }).join(''));
      $('#find').oninput = function () { var q = this.value.trim().toLowerCase(); $$('.nm-btn').forEach(function (b) { b.classList.toggle('hidden', q && b.dataset.s.indexOf(q) < 0); }); };
      $$('.nm-btn').forEach(function (b) { b.onclick = function () { pinModal(findPerson(b.dataset.code)); }; });
    });
  }
  function pinModal(p) {
    var m = document.createElement('div'); m.className = 'modal';
    m.innerHTML = '<div class="panel"><h2 style="color:var(--navy);font-size:26px">Hello, ' + esc(first(p.name)) + '</h2><p class="muted small">' + esc(p.name) + ' · clock-in code ' + esc(p.code) + '</p>' +
      '<label class="f">PIN<input class="in" id="pin" type="password" inputmode="numeric" autocomplete="off" placeholder="' + STAFF_PIN + '"></label><div class="err" id="err"></div>' +
      '<div class="btns"><button class="btn btn-gold" id="go">Sign in</button><button class="btn btn-ghost" id="x">Not me</button></div></div>';
    document.body.appendChild(m); $('#pin', m).focus();
    $('#x', m).onclick = function () { m.remove(); };
    function go() { checkStaff(p.code, $('#pin', m).value).then(function (pp) { m.remove(); setMe(pp); toast('Welcome, ' + first(pp.name), 'ok'); location.hash = '#/'; }).catch(function (e) { $('#err', m).textContent = e.message; }); }
    $('#go', m).onclick = go; $('#pin', m).onkeydown = function (e) { if (e.key === 'Enter') go(); };
  }

  /* trainer sign-off modal */
  function trainerSign(trainee, ids, after) {
    var m = document.createElement('div'); m.className = 'modal';
    m.innerHTML = '<div class="panel"><h2 style="color:var(--navy);font-size:26px">Trainer sign-off</h2><p class="muted small">Signing off <b>' + esc(trainee.name) + '</b> for:<br>' + ids.map(function (id) { return esc(itemLabel(id)); }).join('<br>') + '</p>' +
      '<p class="small">I have watched them do this on shift and asked the check questions.</p>' +
      '<label class="f">Trainer clock-in code<input class="in" id="temp" inputmode="numeric" autocomplete="off"></label><label class="f">Trainer HosTIME PIN<input class="in" id="tpin" type="password" inputmode="numeric" autocomplete="off"></label><div class="err" id="terr"></div>' +
      '<div class="btns"><button class="btn btn-gold" id="tgo">Sign off</button><button class="btn btn-ghost" id="tx">Cancel</button></div></div>';
    document.body.appendChild(m); $('#temp', m).focus();
    $('#tx', m).onclick = function () { m.remove(); };
    $('#tgo', m).onclick = function () {
      var code = $('#temp', m).value.trim(); $('#terr', m).textContent = '';
      if (code === trainee.code) { $('#terr', m).textContent = 'You cannot sign off your own training. Ask another trainer.'; return; }
      checkTrainer(code, $('#tpin', m).value).then(function (t) {
        var patch = { code: trainee.code, name: trainee.name, signoff: {} };
        ids.forEach(function (id) { patch.signoff[id] = { by: t.code, byName: t.name, at: Date.now() }; });
        return Store.save(trainee.code, patch).then(function () { if (ME && ME.code === trainee.code) MYDATA = deepMerge(MYDATA || {}, patch); m.remove(); toast('Signed off by ' + t.name, 'ok'); after && after(); });
      }).catch(function (e) { $('#terr', m).textContent = e.message; });
    };
  }

  /* ---------- trainer view ---------- */
  function teamView() {
    if (!isTrainer()) { view('<div class="panel signin"><h2 style="color:var(--navy)">Trainers only</h2><p class="muted">Sign in as Glenn, Manjinder, Jomy or a chef to see this page.</p><a class="btn btn-gold" href="#/signin">Sign in</a></div>'); return; }
    view('<p class="muted">Loading team…</p>');
    Promise.all([loadRoster(), Store.all()]).then(function (r) {
      view('<div class="crumbs"><a href="#/">Academy</a> › Trainer view</div><h1 style="color:var(--navy);font-size:34px">Trainer view</h1><p class="muted">Tap a name to sign off a whole section at once, or print their record.</p>' +
        teamBoard(r[1]) + '<div class="btns no-print" style="margin-top:14px"><button class="btn btn-line" onclick="print()">Print</button><a class="btn btn-ghost" href="qr.html">QR codes</a></div>');
      $$('.tb-filter button').forEach(function (b) { b.onclick = function () { $$('.tb-filter button').forEach(function (x) { x.classList.toggle('on', x === b); }); $$('.tb-row').forEach(function (row) { row.classList.toggle('hidden', b.dataset.f !== 'all' && row.dataset.dept !== b.dataset.f); }); }; });
    });
  }
  function personView(code) {
    if (!isTrainer()) { location.hash = '#/team'; return; }
    loadRoster().then(function () {
      var t = findPerson(code) || { code: code, name: code };
      Store.get(code).then(function (d) {
        d = d || {};
        var plan = planFor(code), lv = levelOf(d, code);
        view('<div class="crumbs"><a href="#/">Academy</a> › <a href="#/team">Trainer view</a> › ' + esc(t.name) + '</div>' +
          '<div class="mhead"><span class="num">' + esc(initials(t.name)) + '</span><div><h1>' + esc(t.name) + '</h1><div class="muted">' + esc(t.role || '') + ' · Clock-in code ' + esc(code) + ' · Aiming for ' + esc(targetOf(code)) + (lv ? ' · Level ' + lv : '') + '</div></div></div>' +
          '<div class="status">' + testBadge(d, 'allergen').replace('Passed', 'Allergen test passed').replace('Best', 'Allergen best').replace('Not taken', 'Allergen test not taken') + (targetOf(code) !== 'Kitchen' ? testBadge(d, 'menu').replace('Passed', 'Menu test passed').replace('Best', 'Menu best').replace('Not taken', 'Menu test not taken') : '') + '</div>' +
          plan.map(function (p) {
            return '<div class="cl" style="margin-bottom:12px"><div class="cl-head"><b>Section ' + p.n + ': ' + esc(p.title) + '</b><label class="no-print small"><input type="checkbox" class="pickall" data-s="' + p.id + '"> Tick whole section</label></div>' +
              p.items.map(function (id) {
                var s = BY_ID[id], so = d.signoff && d.signoff[id], qz = d.quiz && d.quiz[id];
                return '<div class="cl-row"><span class="num ' + (s.kind === 'menu' ? 'menu' : '') + '">' + esc(s.num) + '</span><div class="t"><b>' + esc(s.title) + '</b><span>' +
                  (so ? 'Signed off by ' + esc(so.byName) + ', ' + fmtDate(so.at) : [d.read && d.read[id] ? 'Opened ' + fmtDate(d.read[id]) : 'Not opened', qz ? 'check ' + qz.score + '/' + qz.total + (qz.passed ? ' passed' : '') : ''].filter(Boolean).join(' · ')) + '</span></div>' +
                  (so ? '<span class="badge ok">✓</span>' : '<label class="no-print"><input type="checkbox" class="pick" data-s="' + p.id + '" value="' + id + '"> Sign</label>') + '</div>';
              }).join('') + '</div>';
          }).join('') +
          '<div class="btns no-print" style="margin-top:14px"><button class="btn btn-gold" id="sel">Sign off ticked</button><button class="btn btn-line" onclick="print()">Print record</button><a class="btn btn-ghost" href="#/team">Back</a></div>' +
          '<p class="small muted" style="margin-top:24px">Trainee signature: ____________________ &nbsp; F&amp;B Manager: ____________________ &nbsp; Date: __________</p>');
        $$('.pickall').forEach(function (c) { c.onchange = function () { $$('.pick[data-s="' + c.dataset.s + '"]').forEach(function (x) { x.checked = c.checked; }); }; });
        $('#sel').onclick = function () { var ids = $$('.pick:checked').map(function (x) { return x.value; }); if (!ids.length) { toast('Tick what to sign off first'); return; } trainerSign({ code: code, name: t.name }, ids, function () { personView(code); }); };
      });
    });
  }

  function aboutView() {
    view('<div class="crumbs"><a href="#/">Academy</a> › How the training works</div><h1 style="color:var(--navy);font-size:34px;margin-bottom:12px">How the training works</h1><div class="doc">' + C.intro + '</div>' +
      '<div class="box"><h3>Signing in</h3><p>Tap your name and enter PIN <b>' + STAFF_PIN + '</b>. Your clock-in code is the number you use on HosTIME. Trainers sign off with their own HosTIME PIN, so only trainers can sign.</p></div>');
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
    if (h[0] === 'about') return aboutView();
    if (h[0] === 'person' && h[1]) return personView(decodeURIComponent(h[1]));
    home();
  }
  window.addEventListener('hashchange', route);
  loadRoster().then(route);
})();
