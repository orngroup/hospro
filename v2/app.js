/* HosPRO 2 — one sign-in, a home screen for each role.
   Phase 1: shell, sign-in checked on the server (hospro2Login), first-time PIN with a setup code,
   role-based Home with a "needs attention" strip, Team sign-in for directors and heads of department.
   Directors' Host session is saved under Host's own keys, so Host's screens open already signed in. */
(function () {
  'use strict';
  var VERSION = '2.0.0';
  var BASE = 'https://europe-west2-brandonhall-7bdef.cloudfunctions.net/';
  var API = { login: BASE + 'hospro2Login', pinset: BASE + 'hospro2PinSet', me: BASE + 'hospro2Me', attention: BASE + 'hospro2Attention', admin: BASE + 'hospro2Admin' };
  var SKEY = 'hp2_session', UKEY = 'hp2_user';
  var HOST_KEYS = ['hosbiz_token', 'hosbiz_uid', 'hosbiz_name'];
  var K = window.HP2_CATALOGUE, ICON = K.ICON;
  var TIER_LABEL = { director: 'Director', hod: 'Head of department', supervisor: 'Supervisor', staff: 'Staff' };

  var S = { user: null, att: null, attErr: null, attAt: 0, team: null, teamErr: null, view: 'home', arg: null };

  /* ---------- helpers ---------- */
  function $(id) { return document.getElementById(id); }
  function ls(k, v) {
    try { if (v === undefined) return localStorage.getItem(k);
      if (v === null) localStorage.removeItem(k); else localStorage.setItem(k, v); } catch (e) { return null; }
  }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function svg(k) { return '<svg viewBox="0 0 24 24" aria-hidden="true">' + (ICON[k] || ICON.home) + '</svg>'; }
  function toast(msg) {
    var t = document.createElement('div'); t.className = 'toast'; t.textContent = msg; document.body.appendChild(t);
    setTimeout(function () { t.remove(); }, 3200);
  }
  function londonNow() {
    var p = {};
    new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/London', weekday: 'long', day: 'numeric', month: 'long', hour: '2-digit', hour12: false })
      .formatToParts(new Date()).forEach(function (x) { p[x.type] = x.value; });
    return { hour: +p.hour % 24, label: p.weekday + ' ' + p.day + ' ' + p.month };
  }
  function ago(t) {
    var m = Math.round((Date.now() - t) / 60000);
    return m < 1 ? 'just now' : m < 60 ? m + ' min ago' : Math.round(m / 60) + ' h ago';
  }
  function fmtWhen(t) {
    return new Date(t).toLocaleString('en-GB', { timeZone: 'Europe/London', weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
  }

  /* All server calls. The session goes in the Authorization header; a 401 with auth:true means sign in again. */
  function call(url, body) {
    var ctl = window.AbortController ? new AbortController() : null;
    var timer = setTimeout(function () { if (ctl) ctl.abort(); }, 20000);
    var headers = { 'Content-Type': 'application/json' }, s = ls(SKEY);
    if (s) headers.Authorization = 'Bearer ' + s;
    return fetch(url, { method: 'POST', headers: headers, body: JSON.stringify(body || {}), signal: ctl ? ctl.signal : undefined })
      .then(function (r) {
        return r.text().then(function (txt) {
          var j; try { j = JSON.parse(txt); } catch (e) { j = { ok: false, error: 'HosPRO 2’s server isn’t answering yet. Try again in a minute', offline: true }; }
          j._status = r.status; return j;
        });
      }, function () { return { ok: false, error: 'No connection. Check the Wi-Fi and try again', offline: true }; })
      .then(function (j) { clearTimeout(timer); if (j && j.auth) signOut('Your session ended. Enter your PIN to carry on.'); return j; });
  }

  /* ---------- sign-in ---------- */
  var mode = 'pin'; // 'pin' | 'code' | 'director'
  function boxes(id) { return Array.prototype.slice.call($(id).querySelectorAll('input')); }
  function boxVal(id) { return boxes(id).map(function (i) { return i.value; }).join(''); }
  function clearBoxes(id) { boxes(id).forEach(function (i) { i.value = ''; }); }
  function wireBoxes(id, onFull) {
    var list = boxes(id);
    list.forEach(function (inp, i) {
      /* No maxlength on the boxes: a box that already holds a digit takes the newest one, so typing never gets stuck. */
      inp.addEventListener('focus', function () { try { inp.select(); } catch (e) {} });
      inp.addEventListener('input', function () {
        inp.value = inp.value.replace(/\D/g, '').slice(-1);
        if (inp.value && list[i + 1]) list[i + 1].focus();
        if (boxVal(id).length === 4 && onFull) onFull();
      });
      inp.addEventListener('keydown', function (e) { if (e.key === 'Backspace' && !inp.value && list[i - 1]) { list[i - 1].focus(); list[i - 1].value = ''; } });
      inp.addEventListener('paste', function (e) {
        var t = ((e.clipboardData || window.clipboardData).getData('text') || '').replace(/\D/g, '').slice(0, 4);
        if (!t) return; e.preventDefault(); t.split('').forEach(function (d, k) { if (list[k]) list[k].value = d; });
        if (t.length === 4 && onFull) onFull();
      });
    });
  }
  function setMode(m, msg) {
    mode = m;
    $('f-code').hidden = m !== 'code';
    $('f-pw').hidden = m !== 'director';
    $('f-pin2').hidden = m !== 'code';
    $('lg-dir').hidden = m === 'pin';
    $('lg-dir').textContent = m === 'director' ? 'Back to setup code' : 'Director? Use your HosBUSINESS password instead';
    $('pin-label').textContent = m === 'pin' ? '4-digit PIN' : 'Choose a 4-digit PIN';
    $('go').textContent = m === 'pin' ? 'Sign in' : 'Set PIN and sign in';
    $('lg-mode').textContent = m === 'pin' ? 'First time, or have a setup code? Set your PIN' : 'Back to sign in';
    $('lg-hello').textContent = m === 'pin' ? 'Sign in once for everything you use at work.' : m === 'code' ? 'Set your own PIN. Your manager gives you a setup code.' : 'Set your PIN with your HosBUSINESS password.';
    $('err').textContent = msg || '';
    clearBoxes('pinboxes'); clearBoxes('pinboxes2');
  }
  function showSignIn(msg) {
    document.body.classList.remove('ready');
    setMode('pin', msg);
    var last = ls('hp2_last_name'); if (last && !$('lg-name').value) $('lg-name').value = last;
    ($('lg-name').value ? $('pin1') : $('lg-name')).focus();
  }
  var busy = false;
  function submit(e) {
    if (e) e.preventDefault();
    if (busy) return;
    var name = $('lg-name').value.trim(), pin = boxVal('pinboxes');
    $('err').textContent = '';
    if (!name) { $('err').textContent = 'Enter your name or employee number'; $('lg-name').focus(); return; }
    if (!/^\d{4}$/.test(pin)) { $('err').textContent = 'Enter all 4 digits of your PIN'; $('pin1').focus(); return; }
    var url, body;
    if (mode === 'pin') { url = API.login; body = { name: name, pin: pin }; }
    else if (mode === 'code') {
      var code = $('lg-code').value.replace(/\D/g, '');
      if (code.length !== 6) { $('err').textContent = 'Enter the 6-digit setup code from your manager'; $('lg-code').focus(); return; }
      if (boxVal('pinboxes2') !== pin) { $('err').textContent = 'The two PINs don’t match. Type them again'; clearBoxes('pinboxes2'); $('pin2a').focus(); return; }
      url = API.pinset; body = { name: name, code: code, pin: pin };
    } else {
      var pw = $('lg-pw').value;
      if (!pw) { $('err').textContent = 'Enter your HosBUSINESS password'; $('lg-pw').focus(); return; }
      url = API.pinset; body = { name: name, password: pw, pin: pin };
    }
    busy = true; $('go').disabled = true; $('go').innerHTML = '<span class="spin"></span>';
    call(url, body).then(function (j) {
      busy = false; $('go').disabled = false; $('go').textContent = mode === 'pin' ? 'Sign in' : 'Set PIN and sign in';
      if (j && j.ok && j.session) { $('lg-pw').value = ''; $('lg-code').value = ''; signedIn(j, name); return; }
      if (j && j.needsSetup && mode === 'pin') { setMode(j.director ? 'director' : 'code', j.error); return; }
      $('err').textContent = (j && j.error) || 'Something went wrong. Try again';
      clearBoxes('pinboxes'); if (mode === 'code') clearBoxes('pinboxes2');
      $('pin1').focus();
    });
  }
  function signedIn(j, typed) {
    ls(SKEY, j.session); ls(UKEY, JSON.stringify(j.user)); ls('hp2_last_name', typed);
    /* Directors: hand Host its token so Host's screens open without a second sign-in. */
    if (j.host && j.host.token) { ls('hosbiz_token', j.host.token); ls('hosbiz_uid', j.host.uid || j.user.id); ls('hosbiz_name', j.host.first || j.user.first); }
    S.user = j.user; S.att = null; S.team = null;
    start();
  }
  function signOut(msg) {
    ls(SKEY, null); ls(UKEY, null); HOST_KEYS.forEach(function (k) { ls(k, null); });
    S.user = null; S.att = null; S.team = null;
    closeSheets();
    showSignIn(msg || '');
  }

  /* ---------- routes: #home · #areas · #area/<id> · #attention/<key> · #team ---------- */
  function parseHash() {
    var h = (location.hash || '#home').slice(1).split('/');
    var v = h[0] || 'home';
    if (['home', 'areas', 'area', 'attention', 'team'].indexOf(v) < 0) v = 'home';
    if (v === 'team' && !canTeam()) v = 'home';
    S.view = v; S.arg = h[1] ? decodeURIComponent(h[1]) : null;
  }
  function go(hash) { if (location.hash !== hash) location.hash = hash; else route(); }
  function route() { parseHash(); paint(); window.scrollTo(0, 0); }
  function canTeam() { return S.user && (S.user.tier === 'director' || S.user.tier === 'hod'); }

  /* ---------- cards and usage order ---------- */
  function useKey() { return 'hp2_use_' + (S.user ? S.user.id : ''); }
  function usage() { try { return JSON.parse(ls(useKey()) || '{}'); } catch (e) { return {}; } }
  function bump(id) { var u = usage(); u[id] = (u[id] || 0) + 1; ls(useKey(), JSON.stringify(u)); }
  function myCards() {
    var list = K.cardsFor(S.user), order = K.ORDER[S.user.tier] || [], u = usage();
    var pos = function (c) { var i = order.indexOf(c.id); return i < 0 ? 100 + K.CARDS.indexOf(c) : i; };
    return list.slice().sort(function (a, b) {
      var ua = (u[a.id] || 0) >= 3 ? u[a.id] : 0, ub = (u[b.id] || 0) >= 3 ? u[b.id] : 0;
      return ub - ua || pos(a) - pos(b);
    });
  }
  function cardHtml(c) {
    return '<a class="tl t-' + c.tint + '" href="' + esc(c.href) + '" data-card="' + c.id + '">' +
      '<span class="tl-ic">' + svg(c.icon) + '</span><b>' + c.label + (c.old ? '<i class="tl-old" title="Opens the current page">&#8599;</i>' : '') + '</b>' +
      '<span class="tl-d">' + c.desc + '</span></a>';
  }
  function areasFor() {
    var mine = K.cardsFor(S.user);
    return K.AREAS.map(function (a) { return { id: a.id, label: a.label, cards: mine.filter(function (c) { return c.area === a.id; }) }; })
      .filter(function (a) { return a.cards.length; });
  }

  /* ---------- needs attention ---------- */
  function loadAttention(force) {
    if (S.attBusy || (!force && S.att && Date.now() - S.attAt < 120000)) return;
    S.attBusy = true;
    call(API.attention, {}).then(function (j) {
      S.attBusy = false;
      if (j && j.ok) { S.att = j.items || []; S.attErr = null; S.attAt = Date.now(); S.attPartial = !!j.partial; }
      else if (j && !j.auth) S.attErr = j.error || 'Couldn’t read the latest';
      if (['home', 'attention'].indexOf(S.view) >= 0 && S.user) paint();
    });
  }
  function attTile(it) {
    var n = it.count == null ? '' : it.count;
    var big = it.count == null ? '<b class="hp2-at-t">' + esc(it.text || '') + '</b>' : '<b>' + n + '</b>';
    return '<a class="hp2-at tone-' + it.tone + '" href="#attention/' + encodeURIComponent(it.key) + '">' +
      '<span class="hp2-at-l"><i class="rag ' + it.tone + '"></i>' + esc(it.label) + '</span>' + big + '</a>';
  }
  function attStrip() {
    var h = '<section class="hp2-attn" aria-label="Needs attention"><div class="hp2-sh">Needs attention' +
      (S.attAt ? '<small>' + ago(S.attAt) + '</small>' : '') + '</div>';
    if (S.att) {
      var items = S.att.slice().sort(function (a, b) { var r = { r: 0, a: 1, g: 2 }; return (a.key === 'shift' ? -1 : 0) - (b.key === 'shift' ? -1 : 0) || r[a.tone] - r[b.tone]; });
      h += items.length ? '<div class="hp2-at-row">' + items.map(attTile).join('') + '</div>' : '<div class="note">Nothing needs you right now.</div>';
      if (S.attPartial) h += '<div class="foot-note">Some figures couldn’t be read just now.</div>';
    } else if (S.attErr) {
      h += '<div class="note warn">' + esc(S.attErr) + ' <button type="button" class="linkbtn" data-act="att-retry">Try again</button></div>';
    } else h += '<div class="hp2-at-row"><div class="hp2-at hp2-at-wait"><span class="spin dark"></span></div></div>';
    return h + '</section>';
  }

  /* ---------- views ---------- */
  function secbar(title) {
    return '<div class="secbar"><button type="button" class="back" data-act="back" aria-label="Back">&larr; Back</button><h1>' + title + '</h1></div>';
  }
  function viewHome() {
    var u = S.user, n = londonNow(), greet = n.hour < 12 ? 'Good morning' : n.hour < 17 ? 'Good afternoon' : 'Good evening';
    var intro = u.tier === 'director' ? 'Today across the hotel: what needs a decision first, then Host’s live figures and every department.'
      : u.tier === 'hod' ? 'Your department today: what needs attention, then the tools your team uses.'
      : u.tier === 'supervisor' ? 'Your shift today: what needs attention, then your department’s tools.'
      : 'Your shift today and the things you use at work.';
    var cards = myCards();
    var h = '<div class="bhead"><h1>' + greet + ', ' + esc(u.first) + '</h1><div class="bdate">' + esc(n.label) + '</div></div>';
    h += '<p class="intro">' + intro + '</p>';
    h += attStrip();
    h += '<div class="hp2-sh">Your cards</div><div class="tgrid hp2-grid">' + cards.map(cardHtml).join('') + '</div>';
    if (cards.some(function (c) { return c.old; })) h += '<p class="foot-note">&#8599; opens the current page, which may ask for its own sign-in until it moves into HosPRO 2.</p>';
    return h + footer();
  }
  function viewAreas() {
    var h = secbar('By area') + '<p class="intro">Everything you can open, grouped the way the hotel is run.</p>';
    areasFor().forEach(function (a) {
      h += '<div class="hp2-sh"><a href="#area/' + a.id + '">' + esc(a.label) + '</a><small>' + a.cards.length + '</small></div>';
      h += '<div class="tgrid hp2-grid">' + a.cards.map(cardHtml).join('') + '</div>';
    });
    return h + footer();
  }
  function viewArea() {
    var a = areasFor().filter(function (x) { return x.id === S.arg; })[0];
    if (!a) return viewAreas();
    return secbar(esc(a.label)) + '<div class="tgrid hp2-grid">' + a.cards.map(cardHtml).join('') + '</div>' + footer();
  }
  function viewAttention() {
    if (!S.att) { loadAttention(); return secbar('Needs attention') + (S.attErr ? '<div class="note warn">' + esc(S.attErr) + '</div>' : '<div class="empty"><span class="spin dark"></span> &nbsp;Reading the latest&hellip;</div>'); }
    var it = S.att.filter(function (x) { return x.key === S.arg; })[0];
    if (!it) return secbar('Needs attention') + '<div class="empty">This list isn’t part of your view.</div>';
    var h = secbar(esc(it.label));
    h += '<p class="intro">' + (it.count == null ? 'From the published rota.' : (it.count ? it.count + (it.count === 1 ? ' item' : ' items') + ', read ' + ago(S.attAt) + '.' : 'Nothing here right now.')) + '</p>';
    if (it.rows && it.rows.length) h += '<div class="hp2-list">' + it.rows.map(function (r) { return '<div class="hp2-row"><b>' + esc(r.t) + '</b><span>' + esc(r.s) + '</span></div>'; }).join('') + '</div>';
    if (it.href) h += '<a class="hp2-open" href="' + esc(it.href) + '">Open where this is worked &#8599;</a>';
    return h + footer();
  }
  function viewTeam() {
    var h = secbar('Team sign-in');
    h += '<p class="intro">' + (S.user.tier === 'director' ? 'Give anyone a setup code so they can choose their own PIN, reset a forgotten PIN, or change someone’s tier.'
      : 'Give your team a setup code so they can choose their own PIN, or reset a forgotten one.') + ' A code works once, for 48 hours. Tell the person in person.</p>';
    if (!S.team) {
      if (!S.teamBusy) { S.teamBusy = true; call(API.admin, { action: 'list' }).then(function (j) { S.teamBusy = false; if (j.ok) { S.team = j.people; S.teamErr = null; } else S.teamErr = j.error; if (S.view === 'team') paint(); }); }
      return h + (S.teamErr ? '<div class="note warn">' + esc(S.teamErr) + ' <button type="button" class="linkbtn" data-act="team-retry">Try again</button></div>' : '<div class="empty"><span class="spin dark"></span> &nbsp;Reading your team&hellip;</div>');
    }
    var q = (S.teamQ || '').toLowerCase();
    var list = S.team.filter(function (p) { return !q || (p.name + ' ' + p.deptLabel + ' ' + p.role).toLowerCase().indexOf(q) >= 0; });
    var counts = { pin: 0, code: 0, none: 0 }; S.team.forEach(function (p) { counts[p.status]++; });
    h += '<div class="hp2-teamsum"><span><i class="rag g"></i>' + counts.pin + ' PIN set</span><span><i class="rag a"></i>' + counts.code + ' code waiting</span><span><i class="rag"></i>' + counts.none + ' not set up</span></div>';
    h += '<input class="hp2-search" id="team-q" type="search" placeholder="Find someone" value="' + esc(S.teamQ || '') + '" aria-label="Find someone">';
    if (!list.length) return h + '<div class="empty">' + (S.team.length ? 'No one matches.' : 'No one in your team yet.') + '</div>' + footer();
    var lastDept = null;
    h += '<div class="hp2-list">';
    list.forEach(function (p) {
      if (S.user.tier === 'director' && p.deptLabel !== lastDept) { lastDept = p.deptLabel; h += '<div class="hp2-dept">' + esc(p.deptLabel || 'No department') + '</div>'; }
      var pill = p.status === 'pin' ? '<span class="pill green">PIN set</span>' : p.status === 'code' ? '<span class="pill amber">Code waiting</span>' : '<span class="pill grey">Not set up</span>';
      h += '<button type="button" class="hp2-row tap" data-person="' + esc(p.id) + '"><b>' + esc(p.name) + '</b><span>' + esc(p.tierLabel) + (p.role ? ' · ' + esc(p.role) : '') +
        (p.lastSignIn ? ' · last in ' + esc(fmtWhen(p.lastSignIn)) : '') + '</span>' + pill + '</button>';
    });
    return h + '</div>' + footer();
  }
  function footer() {
    return '<footer class="hp2-foot">HosPRO 2 &middot; v' + VERSION + ' &middot; ' + esc(S.user ? S.user.name + ' · ' + (TIER_LABEL[S.user.tier] || '') : '') + '</footer>';
  }

  function paint() {
    if (!S.user) return;
    var v = S.view, html;
    html = v === 'areas' ? viewAreas() : v === 'area' ? viewArea() : v === 'attention' ? viewAttention() : v === 'team' ? viewTeam() : viewHome();
    $('main').innerHTML = html;
    if (v === 'home') loadAttention();
    var q = $('team-q');
    if (q) { q.addEventListener('input', function () { S.teamQ = q.value; var pos = q.selectionStart; paint(); var n = $('team-q'); n.focus(); try { n.setSelectionRange(pos, pos); } catch (e) {} }); }
    paintNav(); paintSide();
  }
  function navBtn(id, label, icon, hash, on) {
    return '<button type="button" data-hash="' + hash + '" class="' + (on ? 'on' : '') + '">' + svg(icon) + '<span>' + label + '</span></button>';
  }
  function paintNav() {
    var v = S.view, h = navBtn('home', 'Home', 'home', '#home', v === 'home' || v === 'attention');
    h += navBtn('areas', 'By area', 'portal', '#areas', v === 'areas' || v === 'area');
    if (canTeam()) h += navBtn('team', 'Team', 'key', '#team', v === 'team');
    h += '<button type="button" data-act="account">' + svg('staff') + '<span>Account</span></button>';
    $('nav').innerHTML = h;
  }
  function paintSide() {
    var v = S.view, a = S.arg;
    var link = function (hash, label, icon, on) { return '<a href="' + hash + '" class="' + (on ? 'on' : '') + '">' + svg(icon) + '<span>' + label + '</span></a>'; };
    var h = '<div class="hp2-side-h">' + esc(S.user.name) + '<small>' + esc((TIER_LABEL[S.user.tier] || '') + (S.user.deptLabel && S.user.tier !== 'director' ? ' · ' + S.user.deptLabel : '')) + '</small></div>';
    h += link('#home', 'Home', 'home', v === 'home');
    var IC = { management: 'gm', rooms: 'hk', maintenance: 'maint', revenue: 'sales', fb: 'fb', people: 'rota', safety: 'fire', leisure: 'spa', back: 'finance' };
    areasFor().forEach(function (x) { h += link('#area/' + x.id, esc(x.label), IC[x.id] || 'portal', v === 'area' && a === x.id); });
    if (canTeam()) h += link('#team', 'Team sign-in', 'key', v === 'team');
    h += '<button type="button" data-act="account">' + svg('staff') + '<span>Account</span></button>';
    $('side').innerHTML = h;
  }

  /* ---------- sheets ---------- */
  function closeSheets() { $('sheet').classList.remove('on'); $('fsheet').classList.remove('on'); }
  function openAccount() {
    $('s-name').textContent = S.user.name;
    $('s-role').textContent = [TIER_LABEL[S.user.tier], S.user.role, S.user.tier !== 'director' ? S.user.deptLabel : ''].filter(Boolean).join(' · ');
    $('s-ver').textContent = 'HosPRO 2 · version ' + VERSION;
    paintTheme();
    $('sheet').classList.add('on');
  }
  function paintTheme() {
    var t = ls('host_theme') || 'light';
    Array.prototype.forEach.call($('s-theme').querySelectorAll('button'), function (b) { b.classList.toggle('on', b.getAttribute('data-t') === t); });
  }
  function setTheme(t) {
    ls('host_theme', t);
    var x = t === 'auto' ? (matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light') : t;
    document.documentElement.setAttribute('data-theme', x);
    paintTheme();
  }
  function personSheet(id) {
    var p = (S.team || []).filter(function (x) { return x.id === id; })[0]; if (!p) return;
    var h = '<h3>' + esc(p.name) + '</h3><div class="who">' + esc([p.tierLabel, p.role, p.deptLabel].filter(Boolean).join(' · ')) + '</div>';
    if (p.status === 'pin') h += '<p class="hp2-p">' + esc(p.first) + ' has set a PIN. A new code clears it and signs them out everywhere, so only do this if they’ve forgotten it.</p>';
    else if (p.status === 'code') h += '<p class="hp2-p">A code is waiting until ' + esc(fmtWhen(p.codeExpires)) + '. A new one replaces it.</p>';
    else h += '<p class="hp2-p">' + esc(p.first) + ' hasn’t set a PIN for HosPRO 2 yet.</p>';
    h += '<button type="button" class="primary action" data-act="issue" data-id="' + esc(p.id) + '">' + (p.status === 'pin' ? 'Reset PIN and give a code' : 'Give a setup code') + '</button>';
    if (S.user.tier === 'director') {
      h += '<div class="s-h">Tier and department</div><div class="hp2-pair"><select id="t-tier" aria-label="Tier">' +
        ['hod', 'supervisor', 'staff'].map(function (t) { return '<option value="' + t + '"' + (p.tier === t ? ' selected' : '') + '>' + TIER_LABEL[t] + '</option>'; }).join('') +
        '</select><select id="t-dept" aria-label="Department">' + [['frontoffice', 'Front office'], ['housekeeping', 'Housekeeping'], ['fb', 'Food and beverage'], ['kitchen', 'Kitchen'], ['maintenance', 'Maintenance'], ['sales', 'Sales and events'], ['spa', 'Spa and leisure'], ['management', 'Management']]
          .map(function (d) { return '<option value="' + d[0] + '"' + (p.dept === d[0] ? ' selected' : '') + '>' + d[1] + '</option>'; }).join('') + '</select></div>' +
        '<button type="button" data-act="tier" data-id="' + esc(p.id) + '">Save tier and department</button>';
    }
    h += '<button type="button" data-act="close">Close</button>';
    $('fbody').innerHTML = h; $('fsheet').classList.add('on');
  }
  function issue(id, btn) {
    btn.disabled = true; btn.innerHTML = '<span class="spin"></span>';
    call(API.admin, { action: 'issueCode', id: id }).then(function (j) {
      if (!j.ok) { btn.disabled = false; btn.textContent = 'Try again'; toast(j.error || 'Couldn’t make a code'); return; }
      $('fbody').innerHTML = '<h3>Setup code for ' + esc(j.name) + '</h3><div class="who">Works once, until ' + esc(fmtWhen(j.expires)) + '</div>' +
        '<div class="hp2-code" aria-label="Setup code">' + esc(j.code.slice(0, 3)) + ' ' + esc(j.code.slice(3)) + '</div>' +
        '<p class="hp2-p">Tell them in person. They open HosPRO, tap “Set your PIN”, enter their name, this code and a PIN only they know. This is the only time the code is shown.</p>' +
        '<button type="button" class="primary action" data-act="close">Done</button>';
      S.team = null; if (S.view === 'team') paint();
    });
  }
  function saveTier(id, btn) {
    btn.disabled = true;
    call(API.admin, { action: 'tier', id: id, tier: $('t-tier').value, dept: $('t-dept').value }).then(function (j) {
      btn.disabled = false;
      if (!j.ok) { toast(j.error || 'Couldn’t save'); return; }
      toast('Saved. They’ll be asked to sign in again'); closeSheets(); S.team = null; paint();
    });
  }

  /* ---------- events ---------- */
  document.addEventListener('click', function (e) {
    var t = e.target.closest('[data-act],[data-hash],[data-person],[data-card]');
    if (!t) { if (e.target.classList && e.target.classList.contains('sheet')) closeSheets(); return; }
    if (t.hasAttribute('data-card')) { bump(t.getAttribute('data-card')); return; } // the link itself opens the page
    if (t.hasAttribute('data-hash')) { go(t.getAttribute('data-hash')); return; }
    if (t.hasAttribute('data-person')) { personSheet(t.getAttribute('data-person')); return; }
    var a = t.getAttribute('data-act');
    if (a === 'back') { if (S.cameFromApp) history.back(); else go('#home'); }
    else if (a === 'account') openAccount();
    else if (a === 'att-retry') { S.attErr = null; loadAttention(true); paint(); }
    else if (a === 'team-retry') { S.teamErr = null; paint(); }
    else if (a === 'issue') issue(t.getAttribute('data-id'), t);
    else if (a === 'tier') saveTier(t.getAttribute('data-id'), t);
    else if (a === 'close') closeSheets();
  });
  $('avatar').addEventListener('click', openAccount);
  $('avatar').addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); openAccount(); } });
  $('s-close').addEventListener('click', closeSheets);
  $('s-out').addEventListener('click', function () { signOut(''); });
  $('s-refresh').addEventListener('click', function () { closeSheets(); S.att = null; S.team = null; loadAttention(true); paint(); });
  $('s-theme').addEventListener('click', function (e) { var b = e.target.closest('button'); if (b) setTheme(b.getAttribute('data-t')); });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape') closeSheets(); });
  window.addEventListener('hashchange', function () { S.cameFromApp = true; route(); });
  document.addEventListener('visibilitychange', function () { if (document.visibilityState === 'visible' && S.user && S.view === 'home') loadAttention(); });
  $('pinform').addEventListener('submit', submit);
  $('lg-mode').addEventListener('click', function () { setMode(mode === 'pin' ? 'code' : 'pin'); });
  $('lg-dir').addEventListener('click', function () { setMode(mode === 'director' ? 'code' : 'director'); });
  $('lg-code').addEventListener('input', function () { this.value = this.value.replace(/\D/g, '').slice(0, 6); if (this.value.length === 6) $('pin1').focus(); });
  wireBoxes('pinboxes', function () { if (mode === 'pin') submit(); else if (mode === 'code') $('pin2a').focus(); else submit(); });
  wireBoxes('pinboxes2', function () { submit(); });

  /* ---------- start ---------- */
  function start() {
    document.body.classList.add('ready');
    var u = S.user;
    $('avatar').textContent = (u.name || '').split(' ').map(function (w) { return w[0]; }).join('').slice(0, 2).toUpperCase();
    $('top-sub').textContent = u.tier === 'director' ? 'Brandon Hall Hotel & Spa' : (u.deptLabel || 'Brandon Hall Hotel & Spa');
    route();
  }
  $('lg-ver').textContent = 'HosPRO 2 · v' + VERSION;
  var cached = null; try { cached = JSON.parse(ls(UKEY) || 'null'); } catch (e) {}
  if (ls(SKEY) && cached) {
    S.user = cached; start();
    /* Check the session is still good (and pick up a changed tier) without holding up the screen. */
    call(API.me, {}).then(function (j) {
      if (j && j.ok && j.user) {
        var changed = JSON.stringify(j.user) !== JSON.stringify(S.user);
        S.user = j.user; ls(UKEY, JSON.stringify(j.user)); if (changed) start();
      }
    });
  } else showSignIn('');
})();
