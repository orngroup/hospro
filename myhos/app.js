/* MyHos — Brandon Hall staff app. v1.
   Signs in with the employee number (the same as HosME and HosTIME).
   Reads the same data as HosME: clock_roster/hr (who you are, holiday), the live rota (hospro_public/rota),
   leave_requests, and HosDesk notices (hosinfo). Clock-ins come from HosTIME's camera clock, summarised by the
   myhosAttendance function. When anyone changes the rota, the myhosRotaWatch function sends a push alert,
   and an open app updates on the spot. */
(function () {
  'use strict';
  var FB_CONFIG = {
    apiKey: 'AIzaSyDnPWrPGInDRTCF1Go710XC_8_77l_72i0', authDomain: 'brandonhall-7bdef.firebaseapp.com',
    projectId: 'brandonhall-7bdef', storageBucket: 'brandonhall-7bdef.firebasestorage.app',
    messagingSenderId: '391317900568', appId: '1:391317900568:web:643c9d6691f7f16d65226d'
  };
  var FB_VAPID = 'BEBKqO0IojcBixBGbEb8hH-aCuy9J6MwQct5dp08xs6J2CjpPEStpSNoJuDpqHcvWuYpRviNVzfDKy4gQUigQPI';
  var ATTEND_API = 'https://europe-west2-brandonhall-7bdef.cloudfunctions.net/myhosAttendance';
  var REGISTER = 'https://europe-west1-brandonhall-7bdef.cloudfunctions.net/register';
  var CKEY = 'myhos_code', LEAVE = ['off', 'holiday', 'sick', 'on call', 'in lieu', 'unavailable'];
  var DEPTNAME = { reception: 'Reception', admin: 'Admin / Events', nights: 'Nights', maintenance: 'Maintenance', kitchen: 'Kitchen', bar: 'Bar', restaurant: 'Food & Beverage', housekeeping: 'Housekeeping', spa: 'Spa' };
  var DOW = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'], DOW_L = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  var MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'], MON_L = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  var NAV = [
    ['home', 'Home', '<path d="M3 10.5 12 4l9 6.5V20a1 1 0 0 1-1 1h-5v-6h-6v6H4a1 1 0 0 1-1-1z"/>'],
    ['rota', 'Rota', '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/>'],
    ['time', 'Clock-ins', '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>'],
    ['hol', 'Holiday', '<path d="M12 3v18M5 8c2-3 5-4 7-4s5 1 7 4H5zM12 21c-2 0-3-1-3-2"/>'],
    ['info', 'Notices', '<path d="M6 3h9l4 4v14H6zM14 3v5h5M9 13h7M9 17h5"/>']
  ];

  /* ---------- helpers ---------- */
  function $(id) { return document.getElementById(id); }
  function ls(k, v) { try { if (v === undefined) return localStorage.getItem(k); if (v === null) localStorage.removeItem(k); else localStorage.setItem(k, v); } catch (e) { return null; } }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function pad(n) { return (n < 10 ? '0' : '') + n; }
  function iso(d) { return d.getUTCFullYear() + '-' + pad(d.getUTCMonth() + 1) + '-' + pad(d.getUTCDate()); }
  function parseDay(s) { return new Date(s + 'T12:00:00Z'); }
  function shift(s, n) { var d = parseDay(s); d.setUTCDate(d.getUTCDate() + n); return iso(d); }
  function today() {
    try { var p = {}; new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/London', year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(new Date()).forEach(function (x) { p[x.type] = x.value; }); return p.year + '-' + p.month + '-' + p.day; }
    catch (e) { var d = new Date(); return iso(new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate(), 12))); }
  }
  function lbl(s) { var d = parseDay(s); return DOW[d.getUTCDay()] + ' ' + d.getUTCDate() + ' ' + MON[d.getUTCMonth()]; }
  function lblLong(s) { var d = parseDay(s); return DOW_L[d.getUTCDay()] + ' ' + d.getUTCDate() + ' ' + MON_L[d.getUTCMonth()]; }
  function cap(s) { s = String(s || ''); return s.charAt(0).toUpperCase() + s.slice(1); }
  function isWork(v) { v = String(v || '').toLowerCase(); return !!v && LEAVE.indexOf(v) < 0; }
  function hrsToDays(h, dh) { if (h == null || h === '') return '–'; return String(Math.round(h / (dh || 8) * 10) / 10); }
  function fmtH(h) { return h == null || h === '' ? '–' : (Math.round(h * 10) / 10) + 'h'; }
  function toast(m) { var t = document.createElement('div'); t.className = 'toast'; t.textContent = m; document.body.appendChild(t); setTimeout(function () { t.remove(); }, 3200); }
  function mondayOf(d) { var x = parseDay(d), dow = (x.getUTCDay() + 6) % 7; return shift(d, -dow); }
  function stat(v, l, cls) { return '<div class="stat ' + (cls || '') + '"><b>' + v + '</b><span>' + l + '</span></div>'; }

  /* ---------- state ---------- */
  var db = null, M = { me: null, roster: null, rota: null, reqs: [], notices: null, att: null, view: 'home', wk: 0, changes: [] };
  try { firebase.initializeApp(FB_CONFIG); db = firebase.firestore(); } catch (e) { console.warn(e); }
  var unsubs = [];

  function rotaId() {
    if (!M.rota || !M.me) return null;
    var staff = M.rota.staff || [], code = String(M.me.code);
    var m = staff.filter(function (s) { return String(s.staffCode || '') === code; })[0] ||
      staff.filter(function (s) { return String(s.name || '').toLowerCase() === String(M.me.name || '').toLowerCase(); })[0];
    return m ? m.id : (M.me.id || null);
  }
  function cell(d) { var id = rotaId(), c = id && M.rota && M.rota.rota && M.rota.rota[d] ? M.rota.rota[d][id] : null; return c; }
  function shiftOn(d) { var c = cell(d); if (c && typeof c === 'object') c = c.shift; return String(c || '').trim() || 'off'; }
  function deptOn(d) { var c = cell(d); return c && typeof c === 'object' && c.dept ? c.dept : null; }

  /* Rota changes since the person last looked: compare the next 28 days with what this phone last saw */
  function seenKey() { return 'myhos_seen_' + M.me.code; }
  function snapshotMine() { var o = {}; for (var i = 0; i < 28; i++) { var d = shift(today(), i); o[d] = shiftOn(d) + (deptOn(d) ? '@' + deptOn(d) : ''); } return o; }
  function diffRota() {
    var seen = null; try { seen = JSON.parse(ls(seenKey()) || 'null'); } catch (e) {}
    var now = snapshotMine();
    if (!seen) { ls(seenKey(), JSON.stringify(now)); M.changes = []; return; }
    M.changes = Object.keys(now).filter(function (d) { return seen[d] != null && seen[d] !== now[d]; })
      .map(function (d) { return { d: d, was: seen[d].split('@')[0], now: now[d].split('@')[0], dept: now[d].split('@')[1] || null }; });
  }
  function markSeen() { ls(seenKey(), JSON.stringify(snapshotMine())); M.changes = []; paint(); }

  /* ---------- sign-in ---------- */
  function loadRoster() {
    if (M.roster) return Promise.resolve(M.roster);
    return db.collection('clock_roster').doc('hr').get().then(function (s) { M.roster = s.exists ? (s.data() || {}).staff || [] : []; return M.roster; });
  }
  function findStaff(code) { code = String(code || '').trim().toLowerCase(); return (M.roster || []).filter(function (s) { return String(s.code || '').toLowerCase() === code; })[0] || null; }
  function signIn(ev) {
    if (ev) ev.preventDefault();
    var code = $('emp').value.trim();
    if (!code) { $('err').textContent = 'Enter your employee number'; return; }
    $('go').disabled = true; $('go').textContent = 'Signing in…';
    loadRoster().then(function () {
      var s = findStaff(code);
      $('go').disabled = false; $('go').textContent = 'Sign in';
      if (!s) { $('err').textContent = 'That number wasn’t found. Check your payslip or ask reception.'; return; }
      ls(CKEY, s.code); start(s);
    }).catch(function () { $('go').disabled = false; $('go').textContent = 'Sign in'; $('err').textContent = 'Couldn’t connect. Check your signal and try again.'; });
  }
  function start(s) {
    M.me = s;
    var first = String(s.name || '').split(' ')[0];
    $('who').textContent = s.name + (s.role ? ' · ' + s.role : '');
    $('avatar').textContent = String(s.name || '?').split(' ').map(function (x) { return x.charAt(0); }).slice(0, 2).join('').toUpperCase();
    $('s-name').textContent = s.name; $('s-role').textContent = (s.role || '') + (s.dept ? ' · ' + (DEPTNAME[s.dept] || cap(s.dept)) : '') + ' · No. ' + s.code;
    $('nav').innerHTML = NAV.map(function (n) { return '<button type="button" data-v="' + n[0] + '"><svg viewBox="0 0 24 24">' + n[2] + '</svg>' + n[1] + '</button>'; }).join('');
    Array.prototype.forEach.call(document.querySelectorAll('#nav button'), function (b) { b.addEventListener('click', function () { setView(b.getAttribute('data-v')); }); });
    document.body.classList.add('ready');
    $('feed').textContent = 'Hi ' + first + ' · live from Brandon Hall';
    unsubs.forEach(function (u) { try { u(); } catch (e) {} }); unsubs = [];
    unsubs.push(db.collection('hospro_public').doc('rota').onSnapshot(function (snap) {
      var first = !M.rota;
      M.rota = snap.exists ? (snap.data() || {}) : { staff: [], rota: {} };
      var before = M.changes.length; diffRota();
      if (!first && M.changes.length > before) toast('Your rota has just changed');
      paint();
    }, function () { M.rota = { staff: [], rota: {} }; paint(); }));
    unsubs.push(db.collection('leave_requests').where('staffCode', '==', String(s.code)).onSnapshot(function (qs) {
      M.reqs = qs.docs.map(function (d) { var v = d.data() || {}; v._id = d.id; return v; }).sort(function (a, b) { return String(b.createdAt || '').localeCompare(String(a.createdAt || '')); });
      paint();
    }, function () {}));
    unsubs.push(db.collection('hosinfo').onSnapshot(function (qs) {
      M.notices = qs.docs.map(function (d) { var v = d.data() || {}; v._id = d.id; return v; }).sort(function (a, b) { return (b.num || 0) - (a.num || 0); }); paint();
    }, function () { M.notices = 'blocked'; paint(); }));
    loadAttendance();
    setView(M.view);
  }
  function loadAttendance() {
    M.att = null;
    fetch(ATTEND_API, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ code: M.me.code }) })
      .then(function (r) { return r.json(); }).then(function (j) { M.att = j && j.ok ? j : { error: (j && j.error) || 'Clock-ins couldn’t be loaded' }; paint(); })
      .catch(function () { M.att = { error: 'Clock-ins aren’t available yet. Check your signal, or ask a manager if this keeps happening.' }; paint(); });
  }
  function signOut() {
    unsubs.forEach(function (u) { try { u(); } catch (e) {} }); unsubs = [];
    ls(CKEY, null); M.me = null; M.rota = null; M.att = null; closeSheet();
    document.body.classList.remove('ready'); $('emp').value = ''; $('err').textContent = '';
  }

  /* ---------- views ---------- */
  function setView(v) {
    M.view = v;
    Array.prototype.forEach.call(document.querySelectorAll('#nav button'), function (b) { b.classList.toggle('on', b.getAttribute('data-v') === v); });
    paint(); window.scrollTo(0, 0);
  }
  function paint() {
    if (!M.me) return;
    var h = M.view === 'rota' ? viewRota() : M.view === 'time' ? viewTime() : M.view === 'hol' ? viewHol() : M.view === 'info' ? viewInfo() : viewHome();
    $('main').innerHTML = h; wire();
  }
  function shiftPill(v) { var w = isWork(v); return '<span class="rs ' + (w ? 'work' : v === 'off' ? 'off' : 'leave') + '">' + esc(w ? v : cap(v)) + '</span>'; }
  function changesBanner() {
    if (!M.changes.length) return '';
    return '<div class="chg"><b>Your rota has changed</b>' + M.changes.slice(0, 5).map(function (c) {
      return '<div class="lrow2"><span>' + lbl(c.d) + '</span><span class="m"><s>' + esc(isWork(c.was) ? c.was : cap(c.was)) + '</s></span>' + shiftPill(c.now) + '</div>';
    }).join('') + (M.changes.length > 5 ? '<div class="bs2">and ' + (M.changes.length - 5) + ' more</div>' : '') + '<button type="button" class="action" id="seen">Got it</button></div>';
  }
  function viewHome() {
    var s = M.me, t = today(), first = String(s.name || '').split(' ')[0];
    var todays = M.rota ? shiftOn(t) : null, next = null;
    if (M.rota) for (var i = 1; i < 28; i++) { var d = shift(t, i); if (isWork(shiftOn(d))) { next = { d: d, v: shiftOn(d) }; break; } }
    var todayAtt = M.att && M.att.days ? M.att.days.filter(function (x) { return x.date === t; })[0] : null;
    var clockState = todayAtt && todayAtt.inAt ? (todayAtt.outAt ? 'Clocked out at ' + todayAtt.outAt : 'Clocked in at ' + todayAtt.inAt) : null;
    var h = changesBanner();
    h += '<div class="idcard"><div class="idtop"><span class="idmark">BH</span><span>Brandon Hall Hotel &amp; Spa</span></div>' +
      '<div class="idname">' + esc(s.name) + '</div><div class="idrole">' + esc(s.role || '') + '</div>' +
      '<div class="idgrid"><div><span>Employee no.</span><b>' + esc(s.code) + '</b></div><div><span>Department</span><b>' + esc(DEPTNAME[s.dept] || cap(s.dept || '')) + '</b></div>' +
      (s.contractType ? '<div><span>Contract</span><b>' + esc(s.contractType) + (s.weeklyHours ? ', ' + esc(s.weeklyHours) + 'h a week' : '') + '</b></div>' : '') +
      (s.start ? '<div><span>Started</span><b>' + esc(s.start) + '</b></div>' : '') + '</div></div>';
    h += '<div class="hero"><div class="hl">Today, ' + lblLong(t) + '</div>' +
      '<div class="rev">' + (todays == null ? '…' : isWork(todays) ? esc(todays) : esc(cap(todays))) + '</div>' +
      '<div class="sub">' + (deptOn(t) ? 'Covering ' + esc(DEPTNAME[deptOn(t)] || deptOn(t)) + ' · ' : '') + (clockState ? esc(clockState) : todays && isWork(todays) ? 'Not clocked in yet' : 'Enjoy your day') + '</div>' +
      (next ? '<div class="hstats one"><div><b>' + esc(next.v) + '</b><span>Next shift: ' + lblLong(next.d) + '</span></div></div>' : '') + '</div>';
    h += '<a class="action clock" href="/hostime.html?code=' + encodeURIComponent(s.code) + '">Clock in or out</a>' +
      '<div class="foot-note">Opens the camera clock. It checks you’re at the hotel and takes a quick photo, the same as the QR code at work.</div>';
    var hol = hrsToDays(s.outstandingHrs, s.dayHrs);
    var a = M.att && M.att.summary;
    h += '<div class="stats">' + stat(hol, 'Holiday days left', 'green') + stat(a ? a.late : '…', 'Late, 30 days', a && a.late ? 'amber' : '') + stat(a ? a.missedIn + a.missedOut : '…', 'Missed clock-ins/outs', a && (a.missedIn + a.missedOut) ? 'red' : '') + '</div>';
    if (!alertsOn()) h += '<div class="acard"><b>Rota alerts</b><span>Get a notification the moment your shifts change.</span><button type="button" id="alert-cta">Turn on alerts</button></div>';
    return h;
  }
  function viewRota() {
    if (!M.rota) return '<div class="empty"><span class="spin dark"></span> &nbsp;Loading your rota…</div>';
    if (!rotaId()) return '<div class="empty">We couldn’t find you on the published rota yet. Ask your manager to check your name is on it.</div>';
    var mon = shift(mondayOf(today()), M.wk * 7), t = today(), changed = {};
    M.changes.forEach(function (c) { changed[c.d] = c; });
    var h = changesBanner() + '<div class="seg" id="wkseg">' + [[0, 'This week'], [1, 'Next week'], [2, 'Week after']].map(function (w) { return '<button type="button" data-k="' + w[0] + '" class="' + (M.wk === w[0] ? 'on' : '') + '">' + w[1] + '</button>'; }).join('') + '</div>';
    var hrs = 0, rows = '';
    for (var i = 0; i < 7; i++) {
      var d = shift(mon, i), v = shiftOn(d), dep = deptOn(d), m = /(\d{1,2}):(\d{2})\s*-\s*(\d{1,2}):(\d{2})/.exec(v);
      if (m) { var a = +m[1] * 60 + +m[2], b = +m[3] * 60 + +m[4]; if (b <= a) b += 1440; hrs += (b - a) / 60; }
      rows += '<div class="rrow' + (d === t ? ' today' : '') + '"><span class="rn">' + lblLong(d).replace(/ \w+$/, '') + (d === t ? '<small>Today</small>' : dep ? '<small>Covering ' + esc(DEPTNAME[dep] || dep) + '</small>' : '') +
        (changed[d] ? '<small class="chgtag">Changed · was ' + esc(isWork(changed[d].was) ? changed[d].was : cap(changed[d].was)) + '</small>' : '') + '</span>' + shiftPill(v) + '</div>';
    }
    h += '<div class="card list">' + rows + '</div>';
    h += '<div class="foot-note">About ' + Math.round(hrs * 10) / 10 + ' hours rostered this week. This updates live: if your manager changes it, you’ll see it here straight away.' + (M.rota.updated ? ' Last change ' + new Date(M.rota.updated).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) + '.' : '') + '</div>';
    return h;
  }
  function viewTime() {
    var A = M.att;
    if (!A) return '<div class="empty"><span class="spin dark"></span> &nbsp;Loading your clock-ins…</div>';
    if (A.error) return '<div class="note warn">' + esc(A.error) + '</div>';
    var s = A.summary;
    var h = '<div class="hero"><div class="hl">Last 30 days</div><div class="rev">' + s.onTime + '<span class="unit"> of ' + s.shifts + ' shifts on time</span></div>' +
      '<div class="sub">' + s.workedHrs + ' hours clocked against ' + s.rosteredHrs + ' rostered</div></div>' +
      '<div class="stats">' + stat(s.late, 'Late' + (s.late ? ', avg ' + s.avgLate + ' min' : ''), s.late ? 'amber' : 'green') + stat(s.missedIn, 'Missed clock-in', s.missedIn ? 'red' : 'green') +
      stat(s.missedOut, 'Missed clock-out', s.missedOut ? 'red' : 'green') + stat(s.early, 'Left early', s.early ? 'amber' : '') + stat(s.unrostered, 'Unrostered', '') + stat(s.shifts, 'Shifts', 'navy') + '</div>';
    var rows = A.days.filter(function (x) { return x.status !== 'upcoming'; });
    h += '<h2 class="bsec">Day by day</h2>' + (rows.length ? '<div class="card list">' + rows.map(function (x) {
      var tag = { on_time: ['On time', 'green'], late: ['Late ' + x.lateMins + ' min', 'amber'], missed_in: ['No clock-in', 'red'], unrostered: ['Not on rota', 'grey'], leave: [cap(x.shift), 'blue'] }[x.status] || [x.status, 'grey'];
      var detail = x.inAt ? 'In ' + x.inAt + (x.outAt ? ' · out ' + x.outAt : '') : '';
      if (x.status === 'on_time' && x.lateMins < 0) detail += ' · ' + Math.abs(x.lateMins) + ' min early';
      if (x.leftEarlyMins) detail += ' · left ' + x.leftEarlyMins + ' min early';
      if (x.noOut) detail += ' · no clock-out';
      return '<div class="job"><div class="jt"><b>' + esc(x.label) + '</b><span class="pill ' + tag[1] + '">' + esc(tag[0]) + '</span></div><div class="jm">' + esc(isWork(x.shift) ? 'Shift ' + x.shift : '') + (detail ? (isWork(x.shift) ? ' · ' : '') + esc(detail) : '') + '</div></div>';
    }).join('') + '</div>' : '<div class="empty">No shifts in the last 30 days.</div>');
    return h + '<div class="foot-note">From HosTIME clock-ins compared with your published rota. Up to 5 minutes after your start time counts as on time. If something looks wrong, tell your manager.</div>';
  }
  function viewHol() {
    var s = M.me, dh = s.dayHrs || 8;
    var h = '<div class="hero"><div class="hl">Holiday left to take</div><div class="rev">' + hrsToDays(s.outstandingHrs, dh) + '<span class="unit"> days</span></div><div class="sub">' + fmtH(s.outstandingHrs) + (s.asAt ? ' · as at ' + esc(s.asAt) : '') + '</div>' +
      '<div class="hstats"><div><b>' + hrsToDays(s.entHrs, dh) + '</b><span>days a year</span></div><div><b>' + hrsToDays(s.takenHrs, dh) + '</b><span>days taken</span></div>' +
      '<div><b>' + hrsToDays(s.scheduledHrs, dh) + '</b><span>days booked in</span></div><div><b>' + fmtH(s.yearEndHrs) + '</b><span>year-end balance</span></div></div></div>';
    h += '<button type="button" class="action" id="new-req">Request time off</button>';
    var st = { awaiting: ['Waiting', 'amber'], approved: ['Approved', 'green'], declined: ['Declined', 'red'] };
    h += '<h2 class="bsec">My requests</h2>' + (M.reqs.length ? '<div class="card list">' + M.reqs.map(function (r) {
      var t = st[r.status] || [cap(r.status), 'grey'];
      return '<div class="job"><div class="jt"><b>' + lbl(r.from) + (r.to && r.to !== r.from ? ' to ' + lbl(r.to) : '') + '</b><span class="pill ' + t[1] + '">' + t[0] + '</span></div><div class="jm">' + esc(r.days ? r.days + ' day' + (r.days == 1 ? '' : 's') + ' · ' : '') + esc(r.reason || r.type || '') + '</div></div>';
    }).join('') + '</div>' : '<div class="empty">No requests yet.</div>');
    return h;
  }
  function viewInfo() {
    if (M.notices == null) return '<div class="empty"><span class="spin dark"></span> &nbsp;Loading notices…</div>';
    if (M.notices === 'blocked') return '<div class="note warn">Notices aren’t available in MyHos yet. Ask your manager.</div>';
    if (!M.notices.length) return '<div class="empty">No notices or policies posted.</div>';
    var name = M.me.name;
    return '<div class="foot-note">Policies and notices from management. Tap “I’ve read this” once you have.</div>' + M.notices.map(function (n) {
      var read = (n.acks || []).some(function (a) { return a && a.name === name; });
      return '<div class="card"><div class="gh"><b>' + esc(n.title || 'Notice') + '</b><span>' + (n.num ? 'No. ' + esc(n.num) : '') + '</span></div><div class="jm pre" style="padding:8px 0">' + esc(n.body || '') + '</div>' +
        (read ? '<div class="bs2 up">You’ve read this</div>' : '<button type="button" class="more ack" data-id="' + esc(n._id) + '">I’ve read this</button>') + '</div>';
    }).join('');
  }

  /* ---------- forms ---------- */
  function openForm(html, w) { $('fbody').innerHTML = html; $('fsheet').classList.add('on'); if (w) w(); }
  function closeForm() { $('fsheet').classList.remove('on'); }
  function reqForm() {
    var t = today();
    openForm('<h3>Request time off</h3><p class="fsub">Your manager approves it, and you’ll see the answer here.</p>' +
      '<div class="dates"><label class="fl">From<input type="date" id="r-from" value="' + t + '" min="' + t + '"></label><label class="fl">To<input type="date" id="r-to" value="' + t + '" min="' + t + '"></label></div>' +
      '<label class="fl">Type<select id="r-type"><option>Holiday</option><option>Day off</option><option>Unpaid leave</option><option>Appointment</option><option>Other</option></select></label>' +
      '<label class="fl">Days<input id="r-days" type="number" min="0.5" step="0.5" value="1" inputmode="decimal"></label>' +
      '<label class="fl">Note (optional)<input id="r-note" type="text" placeholder="Family wedding"></label>' +
      '<div class="ferr" id="r-err"></div><button type="button" class="action" id="r-send">Send request</button><button type="button" class="ghost" id="r-cancel">Cancel</button>', function () {
      function calc() { var f = $('r-from').value, to = $('r-to').value; if (f && to && to >= f) $('r-days').value = Math.round((parseDay(to) - parseDay(f)) / 864e5) + 1; }
      $('r-from').addEventListener('change', function () { if ($('r-to').value < this.value) $('r-to').value = this.value; calc(); });
      $('r-to').addEventListener('change', calc);
      $('r-cancel').addEventListener('click', closeForm);
      $('r-send').addEventListener('click', function () {
        var f = $('r-from').value, to = $('r-to').value, days = parseFloat($('r-days').value || '0'), type = $('r-type').value, note = $('r-note').value.trim(), btn = this;
        if (!f || !to) { $('r-err').textContent = 'Choose both dates'; return; }
        if (to < f) { $('r-err').textContent = 'The end date is before the start date'; return; }
        if (!(days > 0)) { $('r-err').textContent = 'Enter how many days'; return; }
        btn.disabled = true; btn.textContent = 'Sending…';
        db.collection('leave_requests').add({ staffId: M.me.id || '', staffCode: String(M.me.code), name: M.me.name || '', dept: M.me.dept || '', from: f, to: to, days: days, type: type,
          reason: type + (note ? ' — ' + note : ''), status: 'awaiting', createdAt: new Date().toISOString() })
          .then(function () { closeForm(); toast('Request sent'); })
          .catch(function (e) { btn.disabled = false; btn.textContent = 'Send request'; $('r-err').textContent = 'Couldn’t send (' + (e && e.code || 'error') + '). Try again.'; });
      });
    });
  }

  /* ---------- rota alerts (push) ---------- */
  function isIOS() { return /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1); }
  function isStandalone() { return (window.matchMedia && window.matchMedia('(display-mode: standalone)').matches) || window.navigator.standalone === true; }
  function alertsOn() { return M.me && ls('myhos_alerts') === String(M.me.code) && typeof Notification !== 'undefined' && Notification.permission === 'granted'; }
  function paintAlerts() {
    var st = $('s-alert-status'), b = $('s-alerts');
    if (isIOS() && !isStandalone()) st.textContent = 'On iPhone, add MyHos to your Home Screen first (Share, then Add to Home Screen) and open it from the icon.';
    else if (typeof Notification === 'undefined' || !('serviceWorker' in navigator)) st.textContent = 'This browser can’t receive alerts.';
    else if (Notification.permission === 'denied') st.textContent = 'Notifications are blocked. Turn them on for MyHos in your phone’s Settings.';
    else st.textContent = alertsOn() ? 'Alerts are on. You’ll be told when your shifts change.' : 'Rota alerts are off on this phone.';
    b.style.display = !alertsOn() && typeof Notification !== 'undefined' && Notification.permission !== 'denied' && !(isIOS() && !isStandalone()) ? '' : 'none';
  }
  function turnOn() {
    var b = $('s-alerts'); b.disabled = true; b.textContent = 'Turning on…';
    Notification.requestPermission().then(function (p) {
      if (p !== 'granted') throw new Error('notifications weren’t allowed');
      return navigator.serviceWorker.register('sw.js');
    }).then(function (reg) {
      return firebase.messaging().getToken({ vapidKey: FB_VAPID, serviceWorkerRegistration: reg });
    }).then(function (tok) {
      if (!tok) throw new Error('no push address');
      return fetch(REGISTER, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ userId: 'myhos_' + M.me.code, token: tok }) })
        .then(function (r) { if (!r.ok) throw new Error('couldn’t save this phone'); });
    }).then(function () { ls('myhos_alerts', String(M.me.code)); toast('Rota alerts are on'); })
      .catch(function (e) { toast('Alerts not turned on: ' + (e && e.message || 'try again')); })
      .then(function () { b.disabled = false; b.textContent = 'Turn on rota alerts'; paintAlerts(); paint(); });
  }
  try { firebase.messaging().onMessage(function (p) { var d = p.data || {}; toast((d.title || 'MyHos') + (d.body ? ': ' + d.body : '')); }); } catch (e) {}

  /* ---------- wiring ---------- */
  function openSheet() { paintAlerts(); $('sheet').classList.add('on'); }
  function closeSheet() { $('sheet').classList.remove('on'); }
  function wire() {
    var b;
    if ((b = $('seen'))) b.addEventListener('click', markSeen);
    if ((b = $('alert-cta'))) b.addEventListener('click', openSheet);
    if ((b = $('new-req'))) b.addEventListener('click', reqForm);
    var w = $('wkseg'); if (w) Array.prototype.forEach.call(w.querySelectorAll('button'), function (x) { x.addEventListener('click', function () { M.wk = +x.getAttribute('data-k'); paint(); }); });
    Array.prototype.forEach.call(document.querySelectorAll('.ack'), function (x) {
      x.addEventListener('click', function () {
        x.disabled = true;
        db.collection('hosinfo').doc(x.getAttribute('data-id')).set({ acks: firebase.firestore.FieldValue.arrayUnion({ name: M.me.name, at: new Date().toISOString(), via: 'MyHos' }) }, { merge: true })
          .then(function () { toast('Thanks, marked as read'); }).catch(function () { x.disabled = false; toast('Couldn’t save. Try again'); });
      });
    });
  }
  function boot() {
    $('lgform').addEventListener('submit', signIn);
    $('avatar').addEventListener('click', openSheet);
    $('sheet').addEventListener('click', function (e) { if (e.target === $('sheet')) closeSheet(); });
    $('fsheet').addEventListener('click', function (e) { if (e.target === $('fsheet')) closeForm(); });
    $('s-close').addEventListener('click', closeSheet);
    $('s-out').addEventListener('click', signOut);
    $('s-alerts').addEventListener('click', turnOn);
    document.addEventListener('visibilitychange', function () { if (document.visibilityState === 'visible' && M.me) loadAttendance(); });
    var code = ls(CKEY);
    if (code && db) loadRoster().then(function () { var s = findStaff(code); if (s) start(s); else ls(CKEY, null); }).catch(function () {});
  }
  window.MyHos = { _M: M, _paint: paint, _setView: setView };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
})();
