/* Host by HosPRO (formerly HosBIZ) — Brandon Hall directors' app. v10.
   One app, modules shown by permission. Sign in with first name + 4-digit PIN.
   Finance data: glData (Guestline closed days, same feed as HosBUSINESS), glAFGet (06:00 A&F, locked to Rezlynx),
   glLiveGet (intraday pull), fbCovers and glItems (F&B detail). Formulas match HosBUSINESS tradingTally:
   rooms revenue = A − ROOM_HIRE, other = ROOM_HIRE + C + M + S, occupancy on 114 lettable rooms, all net of VAT.
   Operations modules (maintenance, housekeeping, rota) live in ops.js and use the same Firestore data as
   HosFIX, HosHouse, HosDesk and the staff rota. */
(function () {
  'use strict';

  var BASE = 'https://europe-west2-brandonhall-7bdef.cloudfunctions.net/';
  var API = BASE + 'glData', AF_API = BASE + 'glAFGet', LIVE_API = BASE + 'glLiveGet';
  var PDF_LIST = BASE + 'glAFPdfList', PDF_GET = BASE + 'glAFPdfGet';
  var COVERS_API = BASE + 'fbCovers', ITEMS_API = BASE + 'glItems';
  var LOGIN_API = BASE + 'hosbizLogin', PINSET_API = BASE + 'hosbizPinSet';
  var TKEY = 'hosbiz_token', UKEY = 'hosbiz_uid', NKEY = 'hosbiz_name';
  var LET = 114;
  var AF_SOURCES = { 'soap-snapshot': 1, 'rezlynx-pdf': 1, 'rezlynx-email': 1 };

  /* ---------- people and permissions ----------
     modules: which tabs each person sees. fix: their HosFIX id (jobs they raise are logged under it). */
  var ALL = ['home', 'today', 'stats', 'fb', 'otb', 'rota', 'time', 'desk', 'maint', 'hk', 'sales', 'venue', 'spa', 'finance', 'host', 'create', 'brand', 'pace', 'comp', 'perf', 'gm', 'viz', 'report', 'social', 'staff', 'events'];
  var HOST_KEY = 'aria_token', HOST_USER = 'aria_user';   // the Host AI (/host/) reads these on the same site
  var USERS = {
    ajay: { name: 'Ajay Kawa', first: 'Ajay', init: 'AK', role: 'Chief Commercial Officer', modules: ALL, uid: 'hosbiz_ajay', fix: 'ajay', rotaEdit: true },
    raj:  { name: 'Raj Kumar', first: 'Raj',  init: 'RK', role: 'Global COO',               modules: ALL, uid: 'hosbiz_raj',  fix: 'raj',  rotaEdit: true },
    alia: { name: 'Alia Taub', first: 'Alia', init: 'AT', role: 'General Manager',          modules: ALL, uid: 'hosbiz_alia', fix: 'alia', rotaEdit: true }
  };
  /* nav: shown in the bottom bar. The rest open from the Home tiles. */
  var ICON = {
    home: '<rect x="3" y="3" width="7.5" height="7.5" rx="1.5"/><rect x="13.5" y="3" width="7.5" height="7.5" rx="1.5"/><rect x="3" y="13.5" width="7.5" height="7.5" rx="1.5"/><rect x="13.5" y="13.5" width="7.5" height="7.5" rx="1.5"/>',
    today: '<path d="M4 19V9M10 19V5M16 19v-7M22 19H2"/>',
    fb: '<path d="M6 3v8a3 3 0 0 0 3 3v7M9 3v8M15 3c-2 2-2 6 0 8v10"/>',
    otb: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/>',
    rota: '<circle cx="9" cy="8" r="3.2"/><path d="M3 20c0-3.3 2.7-6 6-6s6 2.7 6 6M16 4.5a3 3 0 0 1 0 6M21 20c0-2.6-1.6-4.8-4-5.6"/>',
    desk: '<path d="M4 17h16M6 17a6 6 0 0 1 12 0M12 8V6M10 6h4M3 20h18"/>',
    maint: '<path d="M14.7 6.3a4 4 0 0 0-5.4 5.4L3 18l3 3 6.3-6.3a4 4 0 0 0 5.4-5.4l-2.5 2.5-2.4-.6-.6-2.4z"/>',
    hk: '<path d="M3 18v-6a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v6M3 15h18M6 10V7a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v3M3 18v2M21 18v2"/>',
    sales: '<rect x="3" y="7" width="18" height="13" rx="2"/><path d="M8 7V5a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2M3 12h18"/>',
    stats: '<path d="M3 16a9 9 0 0 1 18 0"/><path d="M12 16l4.2-5"/><circle cx="12" cy="16" r="1.4"/><path d="M3 20h18"/>',
    host: '<path d="M6.3 18.4A8.2 8.2 0 1 1 17.7 18.4"/><circle cx="9.4" cy="11" r="1" fill="currentColor" stroke="none"/><circle cx="14.6" cy="11" r="1" fill="currentColor" stroke="none"/><path d="M9.2 14.3q2.8 2.3 5.6 0"/>',
    create: '<path d="M12 3l1.9 4.9L19 9.8l-5.1 1.9L12 16.6l-1.9-4.9L5 9.8l5.1-1.9z"/><path d="M18.5 15.5l.8 2 2 .8-2 .8-.8 2-.8-2-2-.8 2-.8z"/>',
    venue: '<path d="M3 21h18M5 21V9l7-5 7 5v12"/><path d="M9 21v-6h6v6M9 11h.01M15 11h.01"/>',
    spa: '<path d="M12 21c-4.5 0-8-3-8-7 3 0 6 1.5 8 4 2-2.5 5-4 8-4 0 4-3.5 7-8 7z"/><path d="M12 18c-2-2.5-2.6-6 0-11 2.6 5 2 8.5 0 11z"/>',
    finance: '<path d="M4 20h16M6 16V10M10 16V6M14 16v-4M18 16V8"/>',
    time: '<circle cx="12" cy="13" r="8"/><path d="M12 9v4l2.5 2.5M9.5 2h5"/>',
    gm: '<path d="M9 4h6l1 2h3a1 1 0 0 1 1 1v13a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h3z"/><path d="M8 12l2.5 2.5L16 9"/>',
    perf: '<path d="M4 20V10"/><path d="M10 20V4"/><path d="M16 20v-7"/><path d="M22 20H2"/><path d="M15 5h6v6"/>',
    pace: '<path d="M3 17l5-5 4 4 8-8"/><path d="M15 8h5v5"/>',
    comp: '<circle cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="4.5"/><circle cx="12" cy="12" r="1" fill="currentColor" stroke="none"/>',
    viz: '<path d="M4 20V4M4 20h16"/><path d="M7 15l4-4 3 3 5-6"/><circle cx="19" cy="8" r="1.2" fill="currentColor" stroke="none"/>',
    report: '<path d="M6 3h9l4 4v14H6z"/><path d="M15 3v4h4M9 13h7M9 17h5M9 9h3"/>',
    social: '<path d="M4 5h16v11H9l-5 4z"/><path d="M8.5 10.5h.01M12 10.5h.01M15.5 10.5h.01"/>',
    events: '<rect x="3.5" y="5" width="17" height="15" rx="2"/><path d="M3.5 10h17M8 3v4M16 3v4"/><path d="M8 14h3v3H8z"/>',
    staff: '<rect x="4" y="3" width="16" height="18" rx="2"/><circle cx="12" cy="10" r="3"/><path d="M7.5 18c.8-2.3 2.5-3.5 4.5-3.5s3.7 1.2 4.5 3.5"/>',
    brand: '<path d="M12 3a9 9 0 1 0 0 18c1.2 0 2-.8 2-1.8 0-1.4-1.2-1.7-1.2-2.9 0-1 .8-1.8 1.8-1.8H17a4 4 0 0 0 4-4C21 6.6 17 3 12 3z"/><circle cx="7.5" cy="11.5" r="1.1"/><circle cx="10" cy="7.5" r="1.1"/><circle cx="14.8" cy="7.5" r="1.1"/>'
  };
  /* nav: the bottom bar (Home · Biz · Host · F&B · Forecast). Everything else opens from the Home tiles.
     tint/desc: the Home tile's colour and one-line description. */
  var MODULES = {
    home:   { label: 'Home', title: 'Home', nav: true },
    today:  { label: 'Biz', title: 'Biz', nav: true, tint: 'navy', desc: 'Trading, month and last night' },
    host:   { label: 'Host', title: 'Ask Host', nav: true, tint: 'host', desc: 'Ask anything, by voice or text' },
    stats:  { label: 'Facts', title: 'Facts and figures', tint: 'violet', desc: 'Occupancy, ADR, RevPAR, revenue' },
    gm:     { label: 'GM summary', title: 'GM summary', tint: 'navy', desc: 'The five-minute morning review' },
    perf:   { label: 'Performance', title: 'Performance', tint: 'gold', desc: 'Targets, F&amp;B, payroll, events, year, alerts' },
    pace:   { label: 'Pace', title: 'Pace and pick up', tint: 'green', desc: 'Rooms gained since yesterday, channels' },
    comp:   { label: 'Comp set', title: 'Comp set', tint: 'teal', desc: 'Rivals’ rates against ours' },
    fb:     { label: 'F&amp;B', title: 'Food and beverage', nav: true, chips: true, tint: 'claret', desc: 'Tills, food, covers, discounts' },
    otb:    { label: 'Forecast', title: 'Forecast', nav: true, tint: 'green', desc: 'Booked plus pick up, room types' },
    rota:   { label: 'Rota', title: 'Rota and staff costs', tint: 'brass', desc: 'Who’s on and what it costs' },
    time:   { label: 'Attendance', title: 'Attendance and lates', tint: 'teal', desc: 'Clock-ins and lates against the rota' },
    venue:  { label: 'Events and venue', title: 'Events and venue', tint: 'blue', desc: 'Functions booked and held, venue tools' },
    spa:    { label: 'Spa', title: 'Brandon Spa', tint: 'green', desc: 'Members, visits, classes, income' },
    finance:{ label: 'Finance', title: 'Finance', tint: 'navy', desc: 'P&amp;L, costs and cash since March' },
    sales:  { label: 'Sales', title: 'Sales pipeline', tint: 'blue', desc: 'Guestline functions and group blocks' },
    desk:   { label: 'Front Desk', title: 'Front Desk', tint: 'slate', desc: 'Shifts, notes, parcels, keys' },
    maint:  { label: 'Maintenance', title: 'Maintenance', tint: 'amber', desc: 'Open jobs, raise a job' },
    hk:     { label: 'Housekeeping', title: 'Housekeeping', tint: 'plum', desc: 'Rooms, priorities, requests' },
    create: { label: 'Create', title: 'Create', tint: 'rose', desc: 'Brochures, flyers, posts, menus' },
    brand:  { label: 'Brand', title: 'Brand resources', tint: 'gold', desc: 'Logos, guidelines, menus, photos' },
    viz:    { label: 'Visualise', title: 'Visualise', tint: 'violet', desc: 'Line, bar and pie charts, build a report' },
    report: { label: 'Report', title: 'Your report', tint: 'violet', desc: 'Charts you added, ready to share' },
    social: { label: 'Social', title: 'Social', tint: 'rose', desc: 'Facebook and Instagram posts and reach' },
    events: { label: 'Events', title: 'Conference & Events', tint: 'blue', desc: 'Functions booked, live from Guestline' },
    staff:  { label: 'Staff directory', title: 'Staff directory', tint: 'slate', desc: 'Everyone, who’s on now, call or text' }
  };
  Object.keys(MODULES).forEach(function (k) { MODULES[k].icon = ICON[k]; });
  function me() { return USERS[ls(UKEY) || ''] || null; }
  function canSee(m) { var u = me(); return !!(u && u.modules.indexOf(m) >= 0); }

  var MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  var MONTHS_L = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  var DOW = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  var DOW_L = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

  /* ---------- helpers ---------- */
  function $(id) { return document.getElementById(id); }
  function ls(k, v) {
    try { if (v === undefined) return localStorage.getItem(k);
          if (v === null) localStorage.removeItem(k); else localStorage.setItem(k, v); }
    catch (e) { return null; }
  }
  function ok(n) { return n != null && isFinite(n); }
  function r2(n) { return Math.round((n + Number.EPSILON) * 100) / 100; }
  function fmtGBP(n) { if (!ok(n)) return '–'; return (n < 0 ? '−£' : '£') + Math.abs(Math.round(n)).toLocaleString('en-GB'); }
  function fmtGBP2(n) { if (!ok(n)) return '–'; return (n < 0 ? '−£' : '£') + Math.abs(n).toLocaleString('en-GB', { minimumFractionDigits: 2, maximumFractionDigits: 2 }); }
  function fmtPct(n, dp) { if (!ok(n)) return '–'; dp = dp == null ? 1 : dp; return n.toLocaleString('en-GB', { minimumFractionDigits: dp, maximumFractionDigits: dp }) + '%'; }
  function fmtInt(n) { if (!ok(n)) return '–'; return Math.round(n).toLocaleString('en-GB'); }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function pad(n) { return (n < 10 ? '0' : '') + n; }
  function iso(d) { return d.getUTCFullYear() + '-' + pad(d.getUTCMonth() + 1) + '-' + pad(d.getUTCDate()); }
  function parseDay(s) { return new Date(s + 'T12:00:00Z'); }
  function shift(s, n) { var d = parseDay(s); d.setUTCDate(d.getUTCDate() + n); return iso(d); }
  function diffDays(a, b) { return Math.round((parseDay(b) - parseDay(a)) / 864e5); }
  function dowLong(s) { return DOW_L[parseDay(s).getUTCDay()]; }
  function labelShort(s) { var d = parseDay(s); return DOW[d.getUTCDay()] + ' ' + d.getUTCDate() + ' ' + MONTHS[d.getUTCMonth()]; }
  function labelLong(s) { var d = parseDay(s); return d.getUTCDate() + ' ' + MONTHS[d.getUTCMonth()] + ' ' + d.getUTCFullYear(); }
  function labelDay(s) { var d = parseDay(s); return DOW_L[d.getUTCDay()] + ' ' + d.getUTCDate() + ' ' + MONTHS_L[d.getUTCMonth()]; }
  function monthLabel(ym) { return MONTHS[+ym.slice(5, 7) - 1] + ' ' + ym.slice(0, 4); }
  function monthName(ym) { return MONTHS_L[+ym.slice(5, 7) - 1]; }
  function daysInMonth(ym) { return new Date(Date.UTC(+ym.slice(0, 4), +ym.slice(5, 7), 0)).getUTCDate(); }
  function shiftMonth(ym, n) {
    var y = +ym.slice(0, 4), m = +ym.slice(5, 7) - 1 + n;
    y += Math.floor(m / 12); m = ((m % 12) + 12) % 12;
    return y + '-' + pad(m + 1);
  }
  function londonNow() {
    var p = {};
    try {
      new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/London', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hour12: false })
        .formatToParts(new Date()).forEach(function (x) { p[x.type] = x.value; });
      return { day: p.year + '-' + p.month + '-' + p.day, hour: +p.hour % 24, time: p.hour + ':' + p.minute };
    } catch (e) { var d = new Date(); return { day: iso(new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate(), 12))), hour: d.getHours(), time: pad(d.getHours()) + ':' + pad(d.getMinutes()) }; }
  }
  function toast(msg) {
    var t = document.createElement('div'); t.className = 'toast'; t.textContent = msg;
    document.body.appendChild(t); setTimeout(function () { t.remove(); }, 2800);
  }
  function getToken() {
    var t = ls(TKEY); if (!t) return null;
    try { return (+t.split('.')[0]) * 1000 > Date.now() + 60000 ? t : null; } catch (e) { return null; }
  }
  function authGet(url) {
    return fetch(url, { headers: { 'Authorization': 'Bearer ' + getToken() }, cache: 'no-store' }).then(function (r) {
      if (r.status === 401 || r.status === 403) { var e = new Error('auth'); e.auth = true; throw e; }
      if (!r.ok) throw new Error('http ' + r.status);
      return r.json();
    });
  }
  function seg(id, items, on) {
    return '<div class="seg" id="' + id + '">' + items.map(function (x) {
      return '<button type="button" data-k="' + x[0] + '" class="' + (x[0] === on ? 'on' : '') + '">' + x[1] + '</button>';
    }).join('') + '</div>';
  }
  function bar(v, max, cls) { var w = max > 0 ? Math.max(0, Math.min(100, v / max * 100)) : 0; return '<div class="hbar"><span class="' + (cls || '') + '" style="width:' + w.toFixed(1) + '%"></span></div>'; }

  /* ---------- state ---------- */
  var S = {
    data: null, af: null, live: null, pdfDates: {},
    byDay: {}, closedDays: [], forwardDays: [], latestClosed: null, today: null,
    range: 'y', view: 'home', sales: null, cost: {}, stale: false, off: false, loadedAt: 0,
    covers: null, items: {}, itemsDay: null, otb: { mode: '14', from: null, to: null },
    otbOpen: {}, books: null, st: { mode: '7' }, photos: null
  };
  function isClosed(x) { return !!x.cl; }
  function indexData(data) {
    S.data = data; S.byDay = {}; S.closedDays = []; S.forwardDays = [];
    (data.days || []).forEach(function (x) {
      if (!x || !x.d || x.ok === false) return;
      S.byDay[x.d] = x;
      if (isClosed(x)) S.closedDays.push(x.d); else S.forwardDays.push(x.d);
    });
    S.closedDays.sort(); S.forwardDays.sort();
    S.latestClosed = S.closedDays.length ? S.closedDays[S.closedDays.length - 1] : null;
    S.today = londonNow().day;
    S.stale = data.built ? (Date.now() - new Date(data.built).getTime()) > 26 * 3600 * 1000 : false;
    S.off = false;
  }

  /* ---------- the HosBUSINESS tally ---------- */
  function dayParts(x) {
    var g = x.g || {}, c = x.c || {}, hire = +c.ROOM_HIRE || 0;
    var A = +g.A || 0, F = +g.F || 0, B = +g.B || 0, C = +g.C || 0, M = +g.M || 0, Sg = +g.S || 0;
    return { acc: A - hire, food: F, bev: B, oth: hire + C + M + Sg };
  }
  function tally(days) {
    var acc = 0, food = 0, bev = 0, oth = 0, rooms = 0, sleepers = 0, oos = 0, oosLoss = 0;
    var bkIn = 0, bkInV = 0, bkPaid = 0, bkPaidV = 0, tillRoom = 0, tillPaid = 0;
    days.forEach(function (x) {
      var p = dayParts(x), sold = +x.so || 0, oo = +x.oo || 0;
      acc += p.acc; food += p.food; bev += p.bev; oth += p.oth;
      rooms += sold; sleepers += +x.sl || 0; oos += oo;
      if (sold > 0) oosLoss += oo * (p.acc / sold);
      if (Array.isArray(x.bk)) { bkIn += x.bk[0] || 0; bkInV += x.bk[1] || 0; bkPaid += Math.max(0, x.bk[2] || 0); bkPaidV += Math.max(0, x.bk[3] || 0); }
      if (Array.isArray(x.tl)) { tillRoom += x.tl[0] || 0; tillPaid += x.tl[1] || 0; }
    });
    var fb = food + bev, total = acc + fb + oth, nights = days.length, avail = LET * nights;
    return {
      nights: nights, rooms: rooms, sleepers: sleepers, avail: avail,
      acc: r2(acc), food: r2(food), bev: r2(bev), fb: r2(fb), oth: r2(oth), total: r2(total),
      oos: oos, oosLoss: r2(oosLoss),
      occ: avail ? rooms / avail * 100 : null,
      adr: rooms ? acc / rooms : null,
      revpar: avail ? acc / avail : null,
      trevpar: avail ? total / avail : null,
      trevpor: rooms ? total / rooms : null,
      bk: { inRate: bkIn, inRateV: r2(bkInV), paid: bkPaid, paidV: r2(bkPaidV), total: bkIn + bkPaid, value: r2(bkInV + bkPaidV) },
      till: { room: r2(tillRoom), paid: r2(tillPaid) }
    };
  }
  function closedIn(from, to) {
    return S.closedDays.filter(function (d) { return d >= from && d <= to; }).map(function (d) { return S.byDay[d]; });
  }

  /* ---------- A&F snapshot ---------- */
  function afFresh() { var a = S.af; return !!(a && a.monthForecast && a.monthForecast.monthEnd && a.asOfDate === S.today && AF_SOURCES[a.source]); }
  function afLocked() { return afFresh() && S.af.source !== 'soap-snapshot'; }
  function afRow(d) {
    var rows = (S.af && S.af.rows) || [];
    for (var i = 0; i < rows.length; i++) if (rows[i] && (rows[i].date || rows[i].d) === d) return rows[i];
    return null;
  }
  function rowTotal(r) {
    if (!r) return null;
    if (ok(r.total)) return +r.total;
    if (ok(r.revenueNet)) return +r.revenueNet;
    var a = +r.accomNet || 0, f = +r.fbNet || 0, o = +r.otherNet || 0;
    return (a || f || o) ? a + f + o : null;
  }
  function mfBlock(o) { return o ? { total: +o.total || 0, rooms: +o.rooms || 0, nights: +o.nights || 0, acc: +o.accomNet || 0, fb: +o.fbNet || 0, oth: +o.otherNet || 0 } : null; }
  function nightOf(d) {
    var r = afRow(d), x = S.byDay[d];
    if (r) return { so: +r.roomsSold || +r.rooms || 0, acc: +r.accomNet || 0, total: rowTotal(r), src: 'af' };
    if (x && !isClosed(x)) { var p = dayParts(x); return { so: +x.so || 0, acc: p.acc, total: p.acc + p.food + p.bev + p.oth, src: 'gl' }; }
    return null;
  }
  /* ---------- occupancy forecast ----------
     Same method as the HosBUSINESS Forecast tab: for each weekday, the average final rooms sold over the last
     183 closed nights. A night's forecast is that average, never below what is already on the books.
     Accuracy is measured honestly: each of the last 30 closed nights is re-forecast using only the
     six months before it, then compared with what actually sold. */
  var FC = null;
  function fcModel() {
    if (FC && FC.key === S.latestClosed + S.today) return FC;
    var start = shift(S.today, -183), sum = [0, 0, 0, 0, 0, 0, 0], n = [0, 0, 0, 0, 0, 0, 0], acc = [0, 0, 0, 0, 0, 0, 0], sl = [0, 0, 0, 0, 0, 0, 0];
    var hist = S.closedDays.filter(function (d) { return d >= start && d < S.today; });
    hist.forEach(function (d) {
      var x = S.byDay[d], di = parseDay(d).getUTCDay(), so = +x.so || 0;
      sum[di] += so; n[di]++; acc[di] += dayParts(x).acc; sl[di] += +x.sl || 0;
    });
    var avg = sum.map(function (v, i) { return n[i] ? v / n[i] : null; });
    var adr = acc.map(function (v, i) { return sum[i] ? v / sum[i] : null; });
    var slp = sl.map(function (v, i) { return sum[i] ? v / sum[i] : null; });
    var errs = [];
    S.closedDays.slice(-30).forEach(function (d) {
      var di = parseDay(d).getUTCDay(), from = shift(d, -183), s2 = 0, n2 = 0;
      S.closedDays.forEach(function (h) { if (h >= from && h < d && parseDay(h).getUTCDay() === di) { s2 += +S.byDay[h].so || 0; n2++; } });
      if (n2) errs.push((+S.byDay[d].so || 0) - Math.round(s2 / n2));
    });
    var mae = errs.length ? errs.reduce(function (a, e) { return a + Math.abs(e); }, 0) / errs.length : null;
    var bias = errs.length ? errs.reduce(function (a, e) { return a + e; }, 0) / errs.length : null;
    FC = { key: S.latestClosed + S.today, avg: avg, adr: adr, slp: slp, mae: mae, bias: bias, nights: hist.length, tested: errs.length };
    return FC;
  }
  function forecastNight(d) {
    var m = fcModel(), ob = nightOf(d) || { so: 0, acc: 0 }, di = parseDay(d).getUTCDay(), base = m.avg[di];
    var fc = base == null ? ob.so : Math.min(LET, Math.max(ob.so, Math.round(base)));
    var adr = ob.so ? ob.acc / ob.so : (m.adr[di] || 0);
    return { ob: ob, fc: fc, pickup: fc - ob.so, fcRev: ob.acc + (fc - ob.so) * adr, guests: Math.round(fc * (m.slp[di] || 1.3)), has: !!nightOf(d) };
  }
  /* Month-end forecast: closed nights + each remaining night's forecast.
     F&B and other revenue for remaining nights use this month's closed per-room spend (last 28 days if none yet). */
  function monthForecast(ym, mp) {
    var last = ym + '-' + pad(daysInMonth(ym)), rooms = mp.act.rooms, accR = mp.act.acc, nights = mp.act.nights, booked = mp.act.rooms;
    var base = mp.act.rooms ? mp.act : tally(closedIn(shift(S.latestClosed || S.today, -27), S.latestClosed || S.today));
    var fbPer = base.rooms ? base.fb / base.rooms : 0, othPer = base.rooms ? base.oth / base.rooms : 0;
    for (var d = S.today > ym + '-01' ? S.today : ym + '-01'; d <= last; d = shift(d, 1)) {
      var f = forecastNight(d); rooms += f.fc; accR += f.fcRev; booked += f.ob.so; nights++;
    }
    var fwdRooms = rooms - mp.act.rooms;
    return { rooms: rooms, nights: nights, occ: nights ? rooms / (LET * nights) * 100 : null, occBooked: nights ? booked / (LET * nights) * 100 : null,
      acc: accR, total: accR + mp.act.fb + mp.act.oth + fwdRooms * (fbPer + othPer) };
  }
  function monthPosition(ym) {
    if (afFresh() && S.today.slice(0, 7) === ym) {
      var mf = S.af.monthForecast, act = mfBlock(mf.actual), bks = mfBlock(mf.onBooks);
      return { act: act, bks: bks, total: mfBlock(mf.monthEnd).total, rooms: act.rooms + bks.rooms, nights: act.nights + bks.nights, locked: true };
    }
    var first = ym + '-01', last = ym + '-' + pad(daysInMonth(ym));
    var t = tally(closedIn(first, last));
    var act2 = { total: t.total, rooms: t.rooms, nights: t.nights, acc: t.acc, fb: t.fb, oth: t.oth };
    var b = { total: 0, rooms: 0, nights: 0, acc: 0, fb: 0, oth: 0 };
    for (var c = (S.today > first ? S.today : first); c <= last; c = shift(c, 1)) {
      var r = afRow(c), x = S.byDay[c];
      if (r) { b.rooms += +r.roomsSold || +r.rooms || 0; b.acc += +r.accomNet || 0; b.fb += +r.fbNet || 0; b.oth += +r.otherNet || 0; b.total += rowTotal(r) || 0; b.nights++; }
      else if (x && !isClosed(x)) { var p = dayParts(x); b.rooms += +x.so || 0; b.acc += p.acc; b.fb += p.food + p.bev; b.oth += p.oth; b.total += p.acc + p.food + p.bev + p.oth; b.nights++; }
    }
    return { act: act2, bks: b, total: r2(act2.total + b.total), rooms: act2.rooms + b.rooms, nights: act2.nights + b.nights, locked: false };
  }

  /* ================= TODAY ================= */
  function freshnessHtml() {
    if (afLocked()) {
      var pdf = S.pdfDates[S.today] ? ' · <a class="pdf" href="' + PDF_GET + '?date=' + encodeURIComponent(S.today) + '&tok=' + encodeURIComponent(getToken() || '') + '" target="_blank" rel="noopener">A&amp;F PDF</a>' : '';
      return '<div class="stamp good">Locked to Rezlynx 06:00 A&amp;F · ' + esc(S.af.asOfTimeShort || '06:00') + ' ' + labelShort(S.today) + pdf + '</div>';
    }
    if (afFresh()) return '<div class="stamp warn">Estimate from Guestline bookings · Rezlynx A&amp;F not received today</div>';
    if (londonNow().hour < 7) return '<div class="stamp warn">Waiting for today’s 06:00 A&amp;F · month figures are a live estimate</div>';
    return '<div class="stamp warn">06:00 A&amp;F not loaded today · month figures are a live estimate</div>';
  }
  function mBox(label, value, sub, split, cls, badge, drill) {
    return '<div class="mbox ' + cls + (drill ? ' tap" role="button" tabindex="0" data-drill="' + drill : '') + '"><div class="ml">' + label + '</div><div class="mv">' + value + '</div>' +
      '<div class="ms">' + sub + '</div>' + (split ? '<div class="ms split">' + split + '</div>' : '') + (badge ? '<div class="ms badge">' + badge + (drill ? ' · tap for detail' : '') + '</div>' : '') + '</div>';
  }
  function splitLine(o) { return 'Rooms ' + fmtGBP(o.acc) + ' · F&amp;B ' + fmtGBP(o.fb) + ' · Other ' + fmtGBP(o.oth); }
  /* drill: optional key; the tile opens a breakdown sheet when tapped (see openDrill) */
  /* What each figure means, in plain words. Opened with the small (i) on a tile. */
  var HELP = {
    occ: ['Occupancy', 'The share of rooms we could sell that were sold: rooms sold \u00f7 ' + LET + ' lettable rooms. Out-of-service and staff rooms are not counted as lettable.'],
    rooms: ['Rooms sold', 'Rooms occupied by paying or complimentary guests that night, from Guestline.'],
    adr: ['ADR (average daily rate)', 'What an occupied room earned on average: rooms revenue \u00f7 rooms sold, net of VAT. It is also RevPAR worked out per occupied room.'],
    revpar: ['RevPAR (revenue per available room)', 'Rooms revenue \u00f7 every lettable room (' + LET + '), sold or not. It combines rate and occupancy in one number: it rises if you sell more rooms or sell them for more. Worked out per occupied room instead, it is the same as ADR.'],
    trevpar: ['TRevPAR (total revenue per available room)', 'All revenue (rooms, food, drink, conference, room hire, spa and other) \u00f7 every lettable room (' + LET + '). It shows how much the whole hotel earns for each room it has, whether the room is full or empty.'],
    trevpor: ['TRevPOR (total revenue per occupied room)', 'All revenue \u00f7 rooms sold. It shows how much each staying room brings in across the whole hotel, so it tells you how well we sell food, drink and extras to the guests we have. It is not affected by empty rooms.'],
    acc: ['Rooms revenue', 'Accommodation revenue from Guestline, net of VAT. Breakfast included in a rate is counted under food.'],
    fb: ['Food and beverage', 'Restaurant, bar, breakfast and room service takings from Guestline, net of VAT.'],
    total: ['Total revenue', 'Everything the hotel took that day, net of VAT: rooms, food and drink, conference, room hire and other income.'],
    sleepers: ['Sleepers', 'Guests staying overnight, adults and children. Divide by rooms sold to see guests per room.'],
    bk: ['Breakfasts', 'Breakfasts served the next morning: those included in the room rate plus those paid for separately.'],
    oos: ['Lost to out of service', 'Rooms that could not be sold because they were out of service, multiplied by that night\u2019s ADR: the revenue they would have earned.'],
    oth: ['Other revenue', 'Room hire, conference packages, miscellaneous and sundries.'],
    fc: ['With pick up', 'Rooms on the books plus the bookings we usually still take before the night, based on recent pick-up.']
  };
  function helpKey(label) {
    var l = String(label).replace(/<[^>]+>/g, '').toLowerCase().replace(/&amp;/g, '&');
    if (/^trevpor/.test(l)) return 'trevpor'; if (/^trevpar/.test(l)) return 'trevpar'; if (/^revpar/.test(l)) return 'revpar';
    if (/^adr/.test(l)) return 'adr'; if (/^occupancy/.test(l)) return 'occ'; if (/^with pick up/.test(l)) return 'fc'; if (/^rooms sold/.test(l)) return 'rooms';
    if (/^rooms revenue/.test(l)) return 'acc'; if (/^(food|f&b)/.test(l)) return 'fb'; if (/^(total revenue|revenue on the books)/.test(l)) return 'total';
    if (/^sleepers/.test(l)) return 'sleepers'; if (/^breakfasts/.test(l)) return 'bk'; if (/^lost to out of service/.test(l)) return 'oos'; if (/^other/.test(l)) return 'oth';
    return null;
  }
  function helpDrill(k) {
    var H = HELP[k]; if (!H) return '';
    return drillHead(esc(H[0]), 'What this figure means') + '<p class="help-p">' + esc(H[1]) + '</p>' +
      (k === 'revpar' || k === 'trevpar' || k === 'trevpor' || k === 'adr' ? '<div class="help-cmp"><b>Two ways to divide revenue</b><span><i>Per available room</i> (RevPAR, TRevPAR): \u00f7 all ' + LET + ' lettable rooms. Shows what the hotel earns from everything it has.</span><span><i>Per occupied room</i> (ADR, TRevPOR): \u00f7 rooms sold. Shows what each staying guest room is worth.</span></div>' : '');
  }
  function kpi(label, value, sub, drill) {
    var hk = helpKey(label);
    if (hk) label = label + ' <button type="button" class="kpi-i" data-drill="help:' + hk + '" aria-label="What is ' + esc(String(label).replace(/<[^>]+>/g, '')) + '?">i</button>';
    return '<div class="tile' + (drill ? ' tap" role="button" tabindex="0" data-drill="' + esc(drill) : '') + '"><div class="l">' + label + (drill ? '<i class="chev">›</i>' : '') + '</div><div class="v">' + value + '</div>' + (sub ? '<div class="d">' + sub + '</div>' : '') + '</div>';
  }
  function deltaTxt(a, b, f) {
    if (!ok(a) || !ok(b) || !b) return '';
    var v = (a - b) / Math.abs(b) * 100;
    return '<span class="' + (v >= 0 ? 'up' : 'dn') + '">' + (v >= 0 ? '▲ ' : '▼ ') + Math.abs(v).toFixed(0) + '%</span> vs ' + (f || 'last week');
  }

  function viewToday() {
    var yd = S.latestClosed;
    if (!yd) return '<div class="empty">No closed trading days in the Guestline feed yet.</div>';
    var ym = S.today.slice(0, 7), mName = monthName(ym), mp = monthPosition(ym);
    var y = tally([S.byDay[yd]]), lwDay = S.byDay[shift(yd, -7)], lw = lwDay && isClosed(lwDay) ? tally([lwDay]) : null;
    var ydName = dowLong(yd), lwName = 'last ' + ydName;
    var occAll = mp.nights ? mp.rooms / (LET * mp.nights) * 100 : null;
    var pm = shiftMonth(ym, -1), pmDays = closedIn(pm + '-01', pm + '-31'), pmT = tally(pmDays), pmFull = pmDays.length === daysInMonth(pm);
    var tag = mp.locked ? (afLocked() ? 'Locked 06:00' : 'Estimate') : 'Live estimate';

    // The greeting lives on Home; Biz opens straight on the figures
    var head = '<div class="bhead slim"><div class="bdate">' + labelDay(S.today) + '</div>' + freshnessHtml() + '</div>';

    // Month position — the HosBUSINESS coloured boxes, now at the top. Each opens a breakdown.
    var cards = '<div class="mgrid">' +
      mBox('Revenue closed · ' + MONTHS[+ym.slice(5) - 1], fmtGBP(mp.act.total), fmtInt(mp.act.rooms) + ' rooms sold · 1st → ' + (mp.act.nights ? labelShort(yd).replace(/^\w+ /, '') : 'yesterday'), mp.act.nights ? splitLine(mp.act) : 'No closed nights yet this month', 'red', tag, 'mclosed') +
      mBox('Revenue on books', fmtGBP(mp.bks.total), fmtInt(mp.bks.rooms) + ' rooms · today → month end', splitLine(mp.bks), 'amber', tag, 'mbooks') +
      mBox('Total for ' + mName, fmtGBP(mp.total), fmtPct(occAll) + ' occupancy · closed + on books', splitLine({ acc: mp.act.acc + mp.bks.acc, fb: mp.act.fb + mp.bks.fb, oth: mp.act.oth + mp.bks.oth }), 'green', tag, 'mtotal') +
      (pmT.nights ? mBox(monthLabel(pm) + (pmFull ? ' · final' : ' · ' + pmT.nights + ' nights'), fmtGBP(pmT.total), fmtInt(pmT.rooms) + ' rooms · ' + fmtPct(pmT.occ) + ' occ · ' + fmtGBP2(pmT.adr) + ' ADR', splitLine(pmT), 'navy', pmFull ? 'Closed' : 'Part month', 'mprev') : '') +
      '</div>';

    // Month-end forecast
    var mf = monthForecast(ym, mp), m = fcModel();
    var fcCard = '<div class="fcast tap" role="button" tabindex="0" data-go="otb"><div class="fc-h"><span>' + mName + ' forecast</span><em>closed, booked and pick up</em></div>' +
      '<div class="fc-row"><div><b>' + fmtPct(mf.occ) + '</b><span>occupancy</span></div><div><b>' + fmtGBP(mf.total) + '</b><span>total revenue</span></div><div><b>' + fmtInt(mf.rooms) + '</b><span>room nights</span></div></div>' +
      '<div class="fc-bar"><span class="b" style="width:' + Math.min(100, mf.occBooked || 0).toFixed(1) + '%"></span><span class="p" style="width:' + Math.max(0, Math.min(100, (mf.occ || 0)) - Math.min(100, mf.occBooked || 0)).toFixed(1) + '%"></span></div>' +
      '<div class="fc-key"><span class="kb">Closed and booked ' + fmtPct(mf.occBooked, 0) + '</span><span class="kp">Pick up</span>' + (ok(m.mae) ? '<span class="acc">Within ±' + Math.round(m.mae) + ' rooms a night, last ' + m.tested + ' nights</span>' : '') + '</div></div>';

    // Live
    var pdfDays = Object.keys(S.pdfDates).sort(), pdfDay = S.pdfDates[S.today] ? S.today : pdfDays[pdfDays.length - 1];
    var pdfBtn = pdfDay ? '<a class="pdf-btn" href="' + PDF_GET + '?date=' + encodeURIComponent(pdfDay) + '&tok=' + encodeURIComponent(getToken() || '') + '" target="_blank" rel="noopener">Open the ' + (pdfDay === S.today ? 'today’s' : labelShort(pdfDay) + '') + ' A&amp;F report (PDF)</a>' : '';
    var liveBtn = pdfBtn + '<button type="button" class="live-btn" id="see-live">' + (S.live ? 'Refresh live' : 'See live') + '</button>';
    var liveBox = S.live ? liveHtml() : '';

    // Last night
    var fbNote = y.fb < 0 || y.bev < 0 ? '<div class="note warn">Beverage posted ' + fmtGBP2(y.bev) + ' in Guestline on ' + ydName + ', so F&amp;B is negative. Usually a correction or transfer; worth checking with the bar.</div>' : '';
    var last = '<h2 class="bsec">Last night · ' + labelShort(yd) + '</h2>' +
      '<div class="hero tap" role="button" tabindex="0" data-drill="k:total"><div class="hl">Total revenue<i class="chev">›</i></div><div class="rev">' + fmtGBP2(y.total) + '</div><div class="sub">' + (lw ? deltaTxt(y.total, lw.total, lwName) : '') + '</div></div>' +
      '<div class="grid2">' +
      kpi('Rooms sold', fmtInt(y.rooms) + ' <small>of ' + LET + '</small>', fmtPct(y.occ, 2) + ' occupancy · ' + fmtInt(y.sleepers) + ' sleepers', 'k:rooms') +
      kpi('ADR', fmtGBP2(y.adr), lw ? deltaTxt(y.adr, lw.adr, lwName) : 'net of VAT', 'k:adr') +
      kpi('RevPAR', fmtGBP2(y.revpar), 'per available room · rooms revenue ÷ ' + LET + ' · per occupied room it is the ADR', 'k:revpar') +
      kpi('TRevPAR', fmtGBP2(y.trevpar), 'per available room · all revenue ÷ ' + LET, 'k:trevpar') +
      kpi('TRevPOR', fmtGBP2(y.trevpor), 'per occupied room · all revenue ÷ ' + fmtInt(y.rooms) + ' rooms sold', 'k:trevpor') +
      kpi('Rooms revenue', fmtGBP(y.acc), lw ? deltaTxt(y.acc, lw.acc, lwName) : '', 'k:acc') +
      kpi('Food &amp; beverage', fmtGBP(y.fb), 'Food ' + fmtGBP(y.food) + ' · Bev ' + fmtGBP(y.bev), 'k:fb') +
      kpi('Breakfasts · ' + labelShort(shift(yd, 1)).split(' ')[0] + ' morning', fmtInt(y.bk.total), fmtInt(y.bk.inRate) + ' in rate · ' + fmtInt(y.bk.paid) + ' paid · ' + fmtGBP(y.bk.value), 'k:bk') +
      kpi('Other revenue', fmtGBP(y.oth), 'room hire, conference, misc', 'k:oth') +
      kpi('Lost to out of service', fmtGBP(y.oosLoss), fmtInt(y.oos) + ' room nights × ADR', 'k:oos') +
      (function () { var f = forecastNight(S.today), n = f.ob; return kpi('Tonight', fmtInt(n.so) + ' <small>booked · ' + fmtPct(n.so / LET * 100, 0) + '</small>',
        'Booked plus pick up ' + fmtInt(f.fc) + ' (' + fmtPct(f.fc / LET * 100, 0) + ')' + (n.so ? ' · ' + fmtGBP2(n.acc / n.so) + ' ADR' : ''), 'n:' + S.today); })() +
      '</div>' + fbNote;

    var alertCard = (window.HosAlerts && !window.HosAlerts.on()) ? '<div class="acard"><b>Morning alerts</b><span>Low occupancy, missing A&amp;F, revenue under forecast and more, at 07:15.</span><button type="button" id="alert-cta">Set up alerts</button></div>' : '';
    var foot = alertCard + '<button class="share" type="button" id="share">Share brief</button>' +
      '<div class="foot-note">Closed days from Guestline to ' + labelShort(yd) + '. Net of VAT. Occupancy on ' + LET + ' lettable rooms.</div>';
    return head + cards + evTile() + fcCard + liveBtn + liveBox + last + foot;
  }

  function liveHtml() {
    var L = S.live;
    if (L.error) return '<div class="note warn">' + esc(L.error) + '</div>';
    var locked = nightOf(S.today);
    var rows = '<div class="lrow"><span>Tonight · rooms</span><b>' + fmtInt(L.rooms) + '</b>' + (locked ? '<em>06:00: ' + fmtInt(locked.so) + '</em>' : '') + '</div>' +
      '<div class="lrow"><span>Tonight · rooms revenue</span><b>' + fmtGBP(L.rev) + '</b>' + (locked ? '<em>06:00: ' + fmtGBP(locked.acc) + '</em>' : '') + '</div>' +
      (ok(L.arrivals) ? '<div class="lrow"><span>Arrivals today</span><b>' + fmtInt(L.arrivals) + '</b></div>' : '') +
      (ok(L.inhouse) ? '<div class="lrow"><span>In house</span><b>' + fmtInt(L.inhouse) + '</b></div>' : '');
    return '<div class="livebox' + (L.stale ? ' stale' : '') + '"><div class="lh">Live from Guestline · pulled ' + esc(L.at || '–') + (L.stale ? ' · over an hour old' : '') + '</div>' + rows +
      '<div class="lnote">Live pulls are intraday and can undercount until guests are checked in. The 06:00 figures stay the reference.</div></div>';
  }
  function loadLive() {
    var b = $('see-live'); if (b) { b.disabled = true; b.textContent = 'Getting live figures…'; }
    Promise.all([authGet(LIVE_API).catch(function () { return null; }), refreshCore()]).then(function (res) {
      var j = res[0];
      if (!j || !j.ok || !j.hasData || !j.today) { S.live = { error: 'No live pull is available right now. The figures above have been refreshed.' }; }
      else {
        var at = j.pulledAt && j.pulledAt._seconds ? new Date(j.pulledAt._seconds * 1000) : j.pulledAt ? new Date(j.pulledAt) : null;
        var t = j.today;
        S.live = {
          rooms: +t.rooms || 0, rev: +(t.accomNet != null ? t.accomNet : t.revenueNet) || 0,
          arrivals: ok(t.arrivals) ? +t.arrivals : null, inhouse: ok(t.inHouse) ? +t.inHouse : ok(t.inhouse) ? +t.inhouse : null,
          at: at && !isNaN(at) ? at.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', timeZone: 'Europe/London' }) : null,
          stale: at ? (Date.now() - at.getTime()) > 3600000 : true
        };
      }
      paint();
    });
  }

  /* ================= DRILL-DOWNS =================
     Every card and tile with data-drill opens a breakdown sheet. Keys:
       mclosed / mbooks / mtotal / mprev  the four month cards
       k:<metric>                          a metric night by night (last 14 closed nights, or the F&B range)
       pos:<block> / out:<till>            a till and meal period, or a whole till, day by day
       n:<date>                            one night ahead: booked, pick up, room types
       st:<past|ahead>:<metric>            a Stats figure night by night */
  var METRIC = {
    total:   { l: 'Total revenue', f: function (t) { return t.total; }, fmt: fmtGBP },
    rooms:   { l: 'Rooms sold', f: function (t) { return t.rooms; }, fmt: fmtInt, sub: function (t) { return fmtPct(t.occ, 0) + ' occ'; } },
    occ:     { l: 'Occupancy', f: function (t) { return t.occ; }, fmt: function (v) { return fmtPct(v, 1); }, sub: function (t) { return fmtInt(t.rooms) + ' rooms'; } },
    adr:     { l: 'ADR', f: function (t) { return t.adr; }, fmt: fmtGBP2, sub: function (t) { return fmtInt(t.rooms) + ' rooms'; } },
    revpar:  { l: 'RevPAR', f: function (t) { return t.revpar; }, fmt: fmtGBP2 },
    trevpar: { l: 'TRevPAR', f: function (t) { return t.trevpar; }, fmt: fmtGBP2, sub: function (t) { return fmtGBP(t.total) + ' total'; } },
    trevpor: { l: 'TRevPOR', f: function (t) { return t.trevpor; }, fmt: fmtGBP2, sub: function (t) { return fmtGBP(t.total) + ' ÷ ' + fmtInt(t.rooms) + ' rooms'; } },
    acc:     { l: 'Rooms revenue', f: function (t) { return t.acc; }, fmt: fmtGBP },
    fb:      { l: 'Food and beverage', f: function (t) { return t.fb; }, fmt: fmtGBP, sub: function (t) { return 'Food ' + fmtGBP(t.food) + ' · Bev ' + fmtGBP(t.bev); } },
    bk:      { l: 'Breakfasts', f: function (t) { return t.bk.total; }, fmt: fmtInt, sub: function (t) { return fmtInt(t.bk.inRate) + ' in rate · ' + fmtInt(t.bk.paid) + ' paid'; } },
    bkin:    { l: 'Breakfasts in the rate', f: function (t) { return t.bk.inRate; }, fmt: fmtInt, sub: function (t) { return fmtGBP(t.bk.inRateV); } },
    bkpaid:  { l: 'Breakfasts paid on the day', f: function (t) { return t.bk.paid; }, fmt: fmtInt, sub: function (t) { return fmtGBP(t.bk.paidV); } },
    oth:     { l: 'Other revenue', f: function (t) { return t.oth; }, fmt: fmtGBP },
    sleep:   { l: 'Sleepers', f: function (t) { return t.sleepers; }, fmt: fmtInt, sub: function (t) { return t.rooms ? (t.sleepers / t.rooms).toFixed(2) + ' a room' : ''; } },
    oos:     { l: 'Lost to out of service', f: function (t) { return t.oosLoss; }, fmt: fmtGBP, sub: function (t) { return fmtInt(t.oos) + ' rooms out'; } }
  };
  function drillHead(title, sub) { return '<h3>' + title + '</h3>' + (sub ? '<div class="fsub">' + sub + '</div>' : ''); }
  function drillRows(rows, fmt) {
    var mx = 0; rows.forEach(function (r) { if (ok(r.v) && Math.abs(r.v) > mx) mx = Math.abs(r.v); });
    return '<div class="dl">' + rows.map(function (r) {
      return '<div class="dr' + (r.go ? ' tap" data-drill="' + r.go : '') + '"><div class="dt"><span>' + r.l + (r.tag ? ' <em class="tg">' + r.tag + '</em>' : '') + '</span><b class="' + (ok(r.v) && r.v < 0 ? 'dn' : '') + '">' + (fmt || fmtGBP)(r.v) + '</b></div>' +
        (ok(r.v) && r.v > 0 ? bar(r.v, mx, r.cls || 'c1') : '') + (r.s ? '<div class="ds">' + r.s + '</div>' : '') + '</div>';
    }).join('') + '</div>';
  }
  function splitTable(cols) {
    // cols: [[heading, {acc, fb, oth, total, rooms}], ...]
    var row = function (lbl, k, f) { return '<tr><th>' + lbl + '</th>' + cols.map(function (c) { return '<td>' + (f || fmtGBP)(c[1][k]) + '</td>'; }).join('') + '</tr>'; };
    return '<table class="dtab"><thead><tr><th></th>' + cols.map(function (c) { return '<th>' + c[0] + '</th>'; }).join('') + '</tr></thead><tbody>' +
      row('Rooms', 'acc') + row('F&amp;B', 'fb') + row('Other', 'oth') + row('Total', 'total') + row('Room nights', 'rooms', fmtInt) + '</tbody></table>';
  }
  function closedRow(d) {
    var t = tally([S.byDay[d]]);
    return { l: labelShort(d), v: t.total, s: fmtInt(t.rooms) + ' rooms · ' + fmtPct(t.occ, 0) + ' · ' + fmtGBP2(t.adr) + ' ADR · F&amp;B ' + fmtGBP(t.fb), go: 'd:' + d };
  }
  function aheadRow(d) {
    var n = nightOf(d), r = afRow(d), f = forecastNight(d);
    var fb = r ? +r.fbNet || 0 : null, tot = n ? n.total : 0;
    return { l: labelShort(d), v: tot, tag: d === S.today ? 'Tonight' : '', s: fmtInt(n ? n.so : 0) + ' booked' + (f.pickup > 0 ? ' · +' + f.pickup + ' pick up' : '') + ' · ' + fmtPct((n ? n.so : 0) / LET * 100, 0) + (n && n.so ? ' · ' + fmtGBP2(n.acc / n.so) + ' ADR' : '') + (fb ? ' · F&amp;B ' + fmtGBP(fb) : ''), go: 'n:' + d, cls: 'c3' };
  }
  function drillLast(n, end) {
    var e = end || S.latestClosed; return S.closedDays.filter(function (d) { return d <= e; }).slice(-n);
  }
  function drillDays() {
    // Days for a metric drill: the F&B range when on F&B and it is longer than a day; otherwise the last 14 closed nights.
    var sp = rangeSpan();
    if (S.view === 'fb' && sp && sp.start !== sp.end) return closedIn(sp.start, sp.end).map(function (x) { return x.d; });
    return drillLast(14, sp && S.view === 'fb' ? sp.end : null);
  }
  function drillHtml(key) {
    var ym = S.today.slice(0, 7), mp = monthPosition(ym), yd = S.latestClosed, parts = key.split(':'), kind = parts[0];
    if (kind === 'cs') return compDrill(parts[1]);
    if (kind === 'sal') return salesDrill(parts[1]);
    if (kind === 'ev') return evDrill(parts.slice(1).join(':'));
    if (kind === 'att') return attDrill(parts[1]);
    if (kind === 'cnb') return cnbDrill(key.slice(4));
    if (kind === 'mclosed') {
      var days = S.closedDays.filter(function (d) { return d >= ym + '-01' && d <= S.today; });
      var t = tally(days.map(function (d) { return S.byDay[d]; }));
      var diff = Math.abs(t.total - mp.act.total) > 1 ? '<div class="note">The card shows ' + fmtGBP(mp.act.total) + ' from the 06:00 A&amp;F; Guestline’s closed days below add to ' + fmtGBP(t.total) + '.</div>' : '';
      return drillHead('Revenue closed · ' + monthName(ym), fmtInt(days.length) + ' nights · ' + fmtInt(t.rooms) + ' rooms · ' + fmtPct(t.occ) + ' occ · ' + fmtGBP2(t.adr) + ' ADR · ' + fmtGBP2(t.trevpar) + ' TRevPAR') +
        '<div class="grid2">' + kpi('Rooms', fmtGBP(t.acc), t.total ? fmtPct(t.acc / t.total * 100, 0) + ' of revenue' : '') + kpi('F&amp;B', fmtGBP(t.fb), 'Food ' + fmtGBP(t.food) + ' · Bev ' + fmtGBP(t.bev)) +
        kpi('Other', fmtGBP(t.oth), 'room hire, conference, misc') + kpi('Breakfasts', fmtInt(t.bk.total), fmtInt(t.bk.inRate) + ' in rate · ' + fmtInt(t.bk.paid) + ' paid') + '</div>' + diff +
        '<h2 class="bsec">Night by night</h2>' + drillRows(days.slice().reverse().map(closedRow));
    }
    if (kind === 'mbooks') {
      var last = ym + '-' + pad(daysInMonth(ym)), rows = [];
      for (var d = S.today; d <= last; d = shift(d, 1)) rows.push(aheadRow(d));
      var bks = mp.bks;
      return drillHead('Revenue on the books', labelShort(S.today) + ' to ' + labelShort(last) + ' · ' + fmtInt(bks.rooms) + ' rooms · ' + (bks.rooms ? fmtGBP2(bks.acc / bks.rooms) + ' ADR' : '')) +
        '<div class="grid2">' + kpi('Rooms', fmtGBP(bks.acc), '') + kpi('F&amp;B', fmtGBP(bks.fb), 'pre-booked, e.g. dinner packages') + kpi('Other', fmtGBP(bks.oth), 'room hire, events') + kpi('Total', fmtGBP(bks.total), fmtInt(rows.length) + ' nights') + '</div>' +
        '<h2 class="bsec">Night by night</h2>' + drillRows(rows) + '<div class="foot-note">Tap a night for booked, pick up and room types.</div>';
    }
    if (kind === 'mtotal') {
      var tot = { acc: mp.act.acc + mp.bks.acc, fb: mp.act.fb + mp.bks.fb, oth: mp.act.oth + mp.bks.oth, total: mp.total, rooms: mp.rooms };
      var mf = monthForecast(ym, mp);
      return drillHead('Total for ' + monthName(ym), 'Closed nights plus what is on the books') + splitTable([['Closed', mp.act], ['On books', mp.bks], ['Total', tot]]) +
        '<div class="grid2">' + kpi('Occupancy', fmtPct(mp.nights ? mp.rooms / (LET * mp.nights) * 100 : null), fmtInt(mp.rooms) + ' of ' + fmtInt(LET * mp.nights) + ' room nights') +
        kpi('ADR', fmtGBP2(tot.rooms ? tot.acc / tot.rooms : null), 'closed and booked') +
        kpi('Forecast with pick up', fmtGBP(mf.total), fmtPct(mf.occ) + ' occupancy') + kpi('Pick up still to come', fmtInt(mf.rooms - mp.rooms) + ' rooms', 'forecast, not booked yet') + '</div>' +
        '<button type="button" class="primary dbtn" data-go="otb">Open the forecast</button>';
    }
    if (kind === 'mprev') {
      var pm = shiftMonth(ym, -1), pd = S.closedDays.filter(function (d) { return d.slice(0, 7) === pm; }), pt = tally(pd.map(function (d) { return S.byDay[d]; }));
      return drillHead(monthLabel(pm), fmtInt(pt.rooms) + ' rooms · ' + fmtPct(pt.occ) + ' occ · ' + fmtGBP2(pt.adr) + ' ADR · ' + fmtGBP2(pt.revpar) + ' RevPAR · ' + fmtGBP2(pt.trevpar) + ' TRevPAR') +
        splitTable([[monthLabel(pm), pt]]) + '<h2 class="bsec">Night by night</h2>' + drillRows(pd.slice().reverse().map(closedRow));
    }
    if (kind === 'd') return dayDrill(parts[1]);
    if (kind === 'help') return helpDrill(parts[1]);
    if (kind === 'n') return nightDrill(parts[1]);
    if (kind === 'k') {
      var M = METRIC[parts[1]]; if (!M) return '';
      var ds = drillDays(), all = tally(ds.map(function (d) { return S.byDay[d]; }));
      var rows2 = ds.slice().reverse().map(function (d) { var t1 = tally([S.byDay[d]]); return { l: labelShort(d), v: M.f(t1), s: M.sub ? M.sub(t1) : '', go: 'd:' + d }; });
      var extra = '';
      if (parts[1] === 'fb' || parts[1] === 'total') extra = '<h2 class="bsec">' + (ds.length === 1 ? labelShort(ds[0]) : 'This period') + ' by till and meal</h2>' + posDrill(ds);
      if (parts[1] === 'oth') extra = othDrill(ds);
      var avg = /adr|revpar|trevpar|trevpor|occ/.test(parts[1]) ? M.f(all) : M.f(all) / (ds.length || 1);
      return drillHead(M.l, labelShort(ds[0]) + ' to ' + labelShort(ds[ds.length - 1]) + ' · ' + (/adr|revpar|trevpar|trevpor|occ/.test(parts[1]) ? 'period ' : 'a night on average ') + M.fmt(avg)) + extra +
        '<h2 class="bsec">Night by night</h2>' + drillRows(rows2, M.fmt);
    }
    if (kind === 'pos' || kind === 'out') {
      var blocks = POS_BLOCKS.filter(function (b) { return kind === 'pos' ? b.key === parts[1] : b.outlet === parts.slice(1).join(':'); });
      if (!blocks.length) return '';
      var ds2 = drillDays(), title = kind === 'pos' ? blocks[0].outlet + (blocks[0].meal ? ' · ' + blocks[0].meal : '') : blocks[0].outlet;
      var codeT = {}, rows3 = ds2.slice().reverse().map(function (d) {
        var c = S.byDay[d].c || {}, v = 0;
        blocks.forEach(function (b) { b.codes.forEach(function (k) { var x = +c[k] || 0; v += x; codeT[k] = (codeT[k] || 0) + x; }); });
        return { l: labelShort(d), v: r2(v), go: 'd:' + d, cls: blocks[0].cls };
      });
      var sum = rows3.reduce(function (a, r) { return a + r.v; }, 0);
      var codes = Object.keys(codeT).filter(function (k) { return codeT[k]; }).map(function (k) { return { l: esc(k) + ' <small class="sub2">' + esc(ITEM_GROUP[k] || '') + '</small>', v: r2(codeT[k]) }; });
      return drillHead(title, labelShort(ds2[0]) + ' to ' + labelShort(ds2[ds2.length - 1]) + ' · ' + fmtGBP(sum) + ' · ' + fmtGBP(sum / (ds2.length || 1)) + ' a day') +
        (codes.length ? '<h2 class="bsec">By Guestline code</h2>' + drillRows(codes) : '') + '<h2 class="bsec">Day by day</h2>' + drillRows(rows3) +
        '<button type="button" class="primary dbtn" data-fbtab="items">See what sold</button>';
    }
    if (kind === 'st') return statsDrill(parts[1], parts[2]);
    if (kind === 'cov') return covDrill(parts[1]);
    if (kind === 'dsc') return dscDrill();
    if (kind === 'sal') return salesDrill(parts[1]);
    if (kind === 'enq') return enqDrill(+parts[1], parts[2]);
    if (kind === 'spa') return spaDrill(parts[1]);
    return '';
  }
  /* Covers night by night: b, l, d, all, rbev, barbev */
  function covDrill(k) {
    if (!S.covers || !S.covers.daily) return '';
    var sp = rangeSpan(), daily = S.covers.daily.filter(function (x) { return x.date >= sp.start && x.date <= sp.end; });
    if (daily.length < 2) daily = S.covers.daily.filter(function (x) { return x.date <= sp.end; }).slice(-14);
    var L = { b: 'Breakfast covers', l: 'Lunch covers', d: 'Dinner covers', all: 'All covers', rbev: 'Drinks, restaurant till', barbev: 'Drinks, bar till' }[k];
    var money = k === 'rbev' || k === 'barbev';
    var rows = daily.slice().reverse().map(function (x) {
      var v = k === 'b' ? x.breakfast.covers : k === 'l' ? x.lunch.covers : k === 'd' ? x.dinner.covers : k === 'all' ? x.breakfast.covers + x.lunch.covers + x.dinner.covers :
        k === 'rbev' ? (x.beverage && x.beverage.restaurant ? x.beverage.restaurant.revenue : 0) : (x.beverage && x.beverage.bar ? x.beverage.bar.revenue : 0);
      var rev = k === 'b' ? x.breakfast.revenue : k === 'l' ? x.lunch.revenue : k === 'd' ? x.dinner.revenue : null;
      return { l: labelShort(x.date), v: v, s: !money && rev != null && v ? fmtGBP2(rev / v) + ' a cover · ' + fmtGBP(rev) : '', go: S.byDay[x.date] ? 'd:' + x.date : '' };
    });
    var sum = rows.reduce(function (a, r) { return a + (+r.v || 0); }, 0);
    return drillHead(L, labelShort(daily[0].date) + ' to ' + labelShort(daily[daily.length - 1].date) + ' · ' + (money ? fmtGBP(sum) : fmtInt(sum)) + ' · ' + (money ? fmtGBP(sum / rows.length) : fmtInt(sum / rows.length)) + ' a day') + drillRows(rows, money ? fmtGBP : fmtInt);
  }
  /* Hand postings and discounts, last 14 closed days (loads the till lines) */
  function dscDrill() {
    var ds = drillLast(14, S.itemsDay || S.latestClosed), R = itemsRange(ds);
    if (!R.ok) { setTimeout(function () { if (S._drill === 'dsc' && $('fsheet').classList.contains('on')) openDrill('dsc'); }, 1500); return drillHead('Corrections and discounts', 'Loading the till lines: ' + R.wait + ' of ' + ds.length + ' days…'); }
    var tm = 0, td = 0;
    var rows = ds.slice().reverse().map(function (d) {
      var m = 0, x = 0, n = 0;
      (S.items[d].items || []).forEach(function (it) { var v = +it.n || 0; if (isManual(it) && v < 0) { m += v; n++; } else if (v < 0 || DISC_RE.test(it.d || '')) x += v; });
      tm += m; td += x;
      return { l: labelShort(d), v: r2(m + x), s: (m ? 'Posted by hand ' + fmtGBP2(m) + ' (' + n + ')' : 'No hand postings') + (x ? ' · discounts ' + fmtGBP2(x) : ''), go: 'day:' + d };
    });
    return drillHead('Corrections and discounts', labelShort(ds[0]) + ' to ' + labelShort(ds[ds.length - 1]) + ' · posted by hand ' + fmtGBP(tm) + ' · discounts ' + fmtGBP(td)) + drillRows(rows, fmtGBP2) +
      '<div class="foot-note">Tap a day to open its lines on the Discounts tab.</div>';
  }
  function salesDrill(k) {
    var sa = S.sales; if (!sa || sa.error) return '';
    var t = S.today || londonNow().day;
    if (k === 'pipe') {
      var l = sa.followUps.slice().sort(function (a, b) { return (+b.value || 0) - (+a.value || 0); });
      return drillHead('Pipeline', fmtInt(l.length) + ' open enquiries and provisionals · ' + fmtGBP(sa.values.open)) + drillRows(l.map(function (e) {
        return { l: esc(e.company || e.name || 'Enquiry'), v: +e.value || 0, s: esc([EVENT_NAME[e.event] || e.event, e.date ? labelShort(e.date) : '', e.pax ? e.pax + ' guests' : '', (STATUS_PILL[e.status] || [e.status])[0], e.owner].filter(Boolean).join(' · ')), go: 'enq:' + sa.followUps.indexOf(e) + ':f' };
      }));
    }
    if (k === 'conf') return drillHead('Confirmed events coming up', fmtGBP(sa.values.confirmedNext90) + ' in the next 90 days') + drillRows(sa.upcoming.map(function (e, i) {
      return { l: labelShort(e.date) + ' · ' + esc(e.company || e.name || ''), v: +e.value || 0, s: esc([EVENT_NAME[e.event] || e.event, e.pax ? e.pax + ' guests' : '', e.owner].filter(Boolean).join(' · ')), go: 'enq:' + i + ':u', cls: 'c1' };
    }));
    var list = k === 'conv' ? sa.byOwner : sa.bySource;
    return drillHead(k === 'conv' ? 'Open enquiries by owner' : 'Where enquiries came from, 90 days', k === 'conv' ? fmtInt(sa.won90) + ' won · ' + fmtInt(sa.lost90) + ' lost' + (sa.conversion90 != null ? ' · ' + sa.conversion90 + '% converted' : '') : fmtInt(sa.counts.newLast30) + ' new in the last 30 days') +
      drillRows((list || []).map(function (x) { return { l: esc(EVENT_NAME[x.name] || x.name), v: x.n, s: x.value ? fmtGBP(x.value) : '' }; }), fmtInt);
  }
  function enqDrill(i, which) {
    var e = (which === 'u' ? S.sales.upcoming : S.sales.followUps)[i]; if (!e) return '';
    var st = STATUS_PILL[e.status] || [e.status, 'grey'], t = S.today || londonNow().day, rows = [
      ['Event', EVENT_NAME[e.event] || e.event], ['Date', e.date ? labelDay(e.date) : ''], ['Guests', e.pax], ['Value', e.value ? fmtGBP(e.value) : ''], ['Status', st[0]],
      ['Owner', e.owner], ['Source', e.source], ['Enquiry made', e.enquiryDate ? labelShort(e.enquiryDate) : ''], ['Follow up', e.followUp ? labelShort(e.followUp) + (e.followUp < t ? ' · overdue' : '') : 'Not set'], ['Contact', e.name]];
    return drillHead(esc(e.company || e.name || 'Enquiry'), esc(EVENT_NAME[e.event] || e.event || '')) + detailList(rows);
  }
  function detailList(rows) {
    return '<div class="dl">' + rows.filter(function (r) { return r[1] != null && r[1] !== ''; }).map(function (r) { return '<div class="dr kv"><span>' + r[0] + '</span><b>' + esc(String(r[1])) + '</b></div>'; }).join('') + '</div>';
  }
  function posDrill(ds) {
    var p = posFor(ds.map(function (d) { return S.byDay[d]; }));
    return drillRows(POS_BLOCKS.filter(function (b) { return p.by[b.key]; }).map(function (b) { return { l: b.outlet + (b.meal ? ' · ' + b.meal : ''), v: r2(p.by[b.key]), go: 'pos:' + b.key, cls: b.cls, s: p.by[b.key] < 0 ? 'negative: a correction or refund' : '' }; }));
  }
  function othDrill(ds) {
    var hire = 0, C = 0, M = 0, Sg = 0;
    ds.forEach(function (d) { var x = S.byDay[d], g = x.g || {}, c = x.c || {}; hire += +c.ROOM_HIRE || 0; C += +g.C || 0; M += +g.M || 0; Sg += +g.S || 0; });
    return '<h2 class="bsec">What makes up other revenue</h2>' + drillRows([{ l: 'Room hire', v: r2(hire) }, { l: 'Conference', v: r2(C) }, { l: 'Miscellaneous', v: r2(M) }, { l: 'Sundries', v: r2(Sg) }]);
  }
  function dayDrill(d) {
    var x = S.byDay[d]; if (!x) return '';
    var t = tally([x]), lw = S.byDay[shift(d, -7)], l = lw && isClosed(lw) ? tally([lw]) : null;
    return drillHead(labelDay(d), 'Closed day in Guestline' + (l ? ' · compared with ' + labelShort(shift(d, -7)) : '')) +
      '<div class="grid2">' + kpi('Total revenue', fmtGBP2(t.total), l ? deltaTxt(t.total, l.total, 'a week before') : '') + kpi('Rooms sold', fmtInt(t.rooms), fmtPct(t.occ, 1) + ' · ' + fmtInt(t.sleepers) + ' sleepers') +
      kpi('ADR', fmtGBP2(t.adr), l ? deltaTxt(t.adr, l.adr, 'a week before') : '') + kpi('RevPAR', fmtGBP2(t.revpar), 'per available room') + kpi('TRevPAR', fmtGBP2(t.trevpar), 'per available room') + kpi('TRevPOR', fmtGBP2(t.trevpor), 'per occupied room') +
      kpi('F&amp;B', fmtGBP(t.fb), 'Food ' + fmtGBP(t.food) + ' · Bev ' + fmtGBP(t.bev)) + kpi('Breakfasts', fmtInt(t.bk.total), fmtInt(t.bk.inRate) + ' in rate · ' + fmtInt(t.bk.paid) + ' paid') + kpi('Other', fmtGBP(t.oth), '') + '</div>' +
      '<h2 class="bsec">By till and meal</h2>' + posDrill([d]) + othDrill([d]);
  }
  function nightDrill(d) {
    var f = forecastNight(d), n = f.ob, rt = roomTypesHtml(d);
    return drillHead(labelDay(d), d === S.today ? 'Tonight' : diffDays(S.today, d) + ' nights ahead') +
      '<div class="grid2">' + kpi('Booked', fmtInt(n.so) + ' <small>of ' + LET + '</small>', fmtPct(n.so / LET * 100, 0) + ' occupancy') +
      kpi('Booked plus pick up', fmtInt(f.fc), fmtPct(f.fc / LET * 100, 0) + (f.pickup > 0 ? ' · +' + f.pickup + ' expected' : ' · no pick up expected')) +
      kpi('ADR on the books', n.so ? fmtGBP2(n.acc / n.so) : '–', 'net of VAT') + kpi('Rooms revenue booked', fmtGBP(n.acc), 'forecast ' + fmtGBP(f.fcRev)) +
      kpi('Total on the books', fmtGBP(n.total), 'rooms, F&amp;B and other') + kpi('Forecast guests', fmtInt(f.guests), 'from the usual guests per room') + '</div>' +
      '<h2 class="bsec">Room types booked</h2>' + rt;
  }
  function openDrill(key) {
    if (/^tab:/.test(key)) { closeForm(); fbTab = key.slice(4); setView('fb'); window.scrollTo(0, 0); return; }
    if (/^go:/.test(key)) { closeForm(); setView(key.slice(3)); return; }
    if (/^pt:/.test(key)) { closeForm(); S.perfTab = key.slice(3); setView('perf'); window.scrollTo(0, 0); return; }
    if (key === 'tgt') { openTargets(); return; }
    if (key === 'fire') { openForm('<div class="drill">' + fireDrill() + '</div><button type="button" class="dclose">Close</button>', function (el) { el.querySelector('.dclose').addEventListener('click', closeForm); }); return; }
    if (key === 'cov') { openForm('<div class="drill">' + coverageHtml() + '</div><button type="button" class="dclose">Close</button>', function (el) { el.querySelector('.dclose').addEventListener('click', closeForm); }); return; }
    if (/^day:/.test(key)) { closeForm(); S.itemsDay = key.slice(4); fbTab = 'disc'; setView('fb'); window.scrollTo(0, 0); return; }
    var html = drillHtml(key); if (!html) return;
    openForm('<div class="drill">' + html + '</div><button type="button" class="dclose">Close</button>', function (el) {
      Array.prototype.forEach.call(el.querySelectorAll('[data-drill]'), function (x) { x.addEventListener('click', function (e) { e.stopPropagation(); openDrill(x.getAttribute('data-drill')); }); });
      Array.prototype.forEach.call(el.querySelectorAll('[data-go]'), function (x) { x.addEventListener('click', function () { closeForm(); setView(x.getAttribute('data-go')); }); });
      Array.prototype.forEach.call(el.querySelectorAll('[data-fbtab]'), function (x) { x.addEventListener('click', function () { closeForm(); fbTab = x.getAttribute('data-fbtab'); setView('fb'); }); });
      Array.prototype.forEach.call(el.querySelectorAll('[data-portal]'), function (x) { x.addEventListener('click', function () { closeForm(); openPortal(x.getAttribute('data-portal')); }); });
      Array.prototype.forEach.call(el.querySelectorAll('[data-host]'), function (x) { x.addEventListener('click', function () { closeForm(); openHost(x.getAttribute('data-host'), x.getAttribute('data-q') || ''); }); });
      var c = el.querySelector('.dclose'); if (c) c.addEventListener('click', closeForm);
      var card = $('fsheet').querySelector('.sheet-card'); if (card) card.scrollTop = 0;
    });
    S._drill = key;
    if (/^n:/.test(key) && !S.books) loadBooks();
  }

  /* ---------- room types on the books (hosrevBooks, same feed as HosBUSINESS Revenue) ---------- */
  var ROOM_TYPES = [
    ['classic_dbl', 'Classic double', 25], ['classic_twn', 'Classic twin', 21], ['exec_dbl', 'Executive double', 48], ['exec_dbl_a', 'Executive double accessible', 3],
    ['exec_trp', 'Executive triple', 5], ['exec_twn', 'Executive twin', 5], ['exec_twn_a', 'Executive twin accessible', 1], ['jr_suite', 'Junior Suite', 4], ['priv_dbl', 'Privilege double', 8]
  ];
  function rtInfo(k) {
    for (var i = 0; i < ROOM_TYPES.length; i++) if (ROOM_TYPES[i][0] === k) return { l: ROOM_TYPES[i][1], stock: ROOM_TYPES[i][2], o: i };
    return { l: String(k).replace(/_/g, ' '), stock: null, o: 99 };
  }
  function loadBooks() {
    if (S._booksLoading) return; S._booksLoading = true;
    authGet(BASE + 'hosrevBooks').then(function (j) {
      if (!j || !j.ok || !j.snapshot || !Array.isArray(j.snapshot.days)) { S.books = { error: 'Room types aren’t available from Guestline right now.' }; return; }
      var by = {}; j.snapshot.days.forEach(function (d) { if (d && d.date) by[d.date] = { rt: d.byRoomType || {}, pk: d.byPackage || {}, totals: d.totals || {} }; });
      S.books = { by: by, builtAt: j.snapshot.builtAt || j.snapshot.ts, end: j.snapshot.windowEnd };
    }).catch(function (e) { S.books = { error: e && e.auth ? 'Sign in again to see room types.' : 'Room types couldn’t be loaded. Check your signal and try again.' }; })
      .then(function () {
        S._booksLoading = false;
        if (S.view === 'otb') paint();
        if (S._drill && /^n:/.test(S._drill) && $('fsheet').classList.contains('on')) openDrill(S._drill);
      });
  }
  function rtNum(v) { return v == null ? 0 : typeof v === 'object' ? +(v.rooms != null ? v.rooms : v.n != null ? v.n : v.count) || 0 : +v || 0; }
  function rtRev(v) { return v && typeof v === 'object' ? +(v.rev != null ? v.rev : v.revenue != null ? v.revenue : v.nett != null ? v.nett : v.net) || 0 : 0; }
  function roomTypesHtml(d) {
    if (!S.books) { loadBooks(); return '<div class="empty"><span class="spin dark"></span> &nbsp;Loading room types…</div>'; }
    if (S.books.error) return '<div class="note">' + esc(S.books.error) + '</div>';
    var b = S.books.by[d];
    if (!b || !Object.keys(b.rt).length) return '<div class="note">No room-type split for ' + labelShort(d) + ' yet' + (S.books.end && d > S.books.end ? ' (the room-type feed runs to ' + labelShort(S.books.end) + ')' : '') + '.</div>';
    var list = Object.keys(b.rt).map(function (k) { var i = rtInfo(k); return { k: k, l: i.l, o: i.o, stock: i.stock, n: rtNum(b.rt[k]), rev: rtRev(b.rt[k]) }; })
      .filter(function (x) { return x.n; }).sort(function (a, c) { return a.o - c.o || c.n - a.n; });
    var tot = list.reduce(function (a, x) { return a + x.n; }, 0);
    var h = '<div class="dl">' + list.map(function (x) {
      return '<div class="dr"><div class="dt"><span>' + esc(x.l) + '</span><b>' + fmtInt(x.n) + (x.stock ? ' <small>of ' + x.stock + '</small>' : '') + '</b></div>' + bar(x.n, x.stock || tot, x.stock && x.n >= x.stock ? 'c2' : 'c3') +
        '<div class="ds">' + (x.stock ? fmtPct(x.n / x.stock * 100, 0) + ' of this type sold' + (x.n >= x.stock ? ' · full' : ' · ' + (x.stock - x.n) + ' left') : '') + (x.rev ? ' · ' + fmtGBP2(x.rev / x.n) + ' ADR' : '') + '</div></div>';
    }).join('') + '</div>';
    var pk = Object.keys(b.pk || {}).map(function (k) { return { l: k, n: rtNum(b.pk[k]) }; }).filter(function (x) { return x.n; }).sort(function (a, c) { return c.n - a.n; }).slice(0, 8);
    if (pk.length) h += '<h2 class="bsec">Rate packages</h2><div class="dl">' + pk.map(function (x) { return '<div class="dr"><div class="dt"><span>' + esc(x.l) + '</span><b>' + fmtInt(x.n) + '</b></div></div>'; }).join('') + '</div>';
    return h + '<div class="foot-note">' + fmtInt(tot) + ' named rooms in the Guestline bookings feed' + (S.books.builtAt ? ', updated ' + relTime(S.books.builtAt) : '') + '. Held group blocks not yet named are not split by type.</div>';
  }

  /* Plain-text brief in WhatsApp format */
  function briefText() {
    var yd = S.latestClosed; if (!yd) return '';
    var ym = S.today.slice(0, 7), mp = monthPosition(ym), y = tally([S.byDay[yd]]), n = nightOf(S.today), L = [];
    L.push('Brandon Hall · ' + labelDay(S.today));
    L.push('');
    L.push(monthName(ym) + ' revenue closed: ' + fmtGBP2(mp.act.total));
    L.push('On the books: ' + fmtGBP2(mp.bks.total));
    L.push('Total for ' + monthName(ym) + ': ' + fmtGBP2(mp.total));
    L.push('');
    L.push('Last night (' + labelShort(yd) + '): ' + fmtGBP2(y.total));
    L.push('Occupancy ' + fmtPct(y.occ, 2) + ' · ' + fmtInt(y.rooms) + ' rooms · ' + fmtInt(y.sleepers) + ' sleepers');
    L.push('ADR ' + fmtGBP2(y.adr) + ' · RevPAR ' + fmtGBP2(y.revpar) + ' · TRevPAR ' + fmtGBP2(y.trevpar));
    L.push('F&B ' + fmtGBP2(y.fb) + ' · Breakfasts ' + fmtInt(y.bk.total));
    if (n) L.push('Tonight on the books: ' + fmtInt(n.so) + ' rooms (' + fmtPct(n.so / LET * 100, 0) + ')');
    L.push('');
    L.push(afLocked() ? 'Locked to Rezlynx 06:00 A&F' : afFresh() ? 'Estimate · Rezlynx A&F not received today' : 'Live estimate from Guestline');
    return L.join('\n');
  }
  function shareBrief() {
    var txt = briefText(); if (!txt) return;
    if (navigator.share) { navigator.share({ text: txt }).catch(function () {}); return; }
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(txt).then(function () { toast('Brief copied, ready to paste into WhatsApp'); });
    else window.open('https://wa.me/?text=' + encodeURIComponent(txt), '_blank');
  }

  /* ================= F&B ================= */
  var POS_BLOCKS = [
    { key: 'rest_brk', outlet: 'Restaurant till', meal: 'Breakfast', codes: ['RES1_BRK'], cls: 'c1' },
    { key: 'rest_lun', outlet: 'Restaurant till', meal: 'Lunch', codes: ['RES1_LUN', 'RES1BEV_LUN'], cls: 'c2' },
    { key: 'rest_din', outlet: 'Restaurant till', meal: 'Dinner', codes: ['RES1_DIN', 'RES1BEV_DIN', 'REST_BEV'], cls: 'c2' },
    { key: 'aft_tea', outlet: 'Restaurant till', meal: 'Afternoon tea', codes: ['AFT_TEA'], cls: 'c4' },
    { key: 'bar_lun', outlet: 'Bar till', meal: 'Lunch', codes: ['BAR1_LUN', 'BAR1BEV_LUN'], cls: 'c3' },
    { key: 'bar_din', outlet: 'Bar till', meal: 'Dinner', codes: ['BAR1_DIN', 'BAR1BEV_DIN', 'BAR_BER', 'SOFT_BEV'], cls: 'c3' },
    { key: 'rs', outlet: 'Room service', meal: '', codes: ['RS_FOOD', 'RS_BEV'], cls: 'c4' },
    { key: 'funcs', outlet: 'Functions and conference', meal: '', codes: ['FUN_LUN', 'FUN_DIN', 'FUN_BEV_LUN', 'FUN_BEV_DIN', 'BAR2_PCK', 'CON_LUN', 'CON_DIN'], cls: 'c5' }
  ];
  var ITEM_GROUP = {
    RES1_BRK: 'Breakfast', AFT_TEA: 'Afternoon tea',
    RES1_LUN: 'Restaurant food', RES1_DIN: 'Restaurant food', RS_FOOD: 'Room service',
    BAR1_LUN: 'Bar food', BAR1_DIN: 'Bar food',
    RES1BEV_LUN: 'Restaurant drinks', RES1BEV_DIN: 'Restaurant drinks', REST_BEV: 'Restaurant drinks',
    BAR1BEV_LUN: 'Bar drinks', BAR1BEV_DIN: 'Bar drinks', BAR_BER: 'Bar drinks', SOFT_BEV: 'Bar drinks', CORK: 'Bar drinks', BAR2_PCK: 'Bar drinks',
    RS_BEV: 'Room service', FUN_LUN: 'Functions', FUN_DIN: 'Functions', FUN_BEV_LUN: 'Functions', FUN_BEV_DIN: 'Functions',
    CON_LUN: 'Conference', CON_DIN: 'Conference', PKL_FOOD: 'Pack lunches', PKL_BEV: 'Pack lunches'
  };
  function tillOf(c) {
    c = String(c || '');
    if (/^RS_/.test(c)) return 'Room service';
    if (/^(FUN|CON)_|^BAR2_/.test(c)) return 'Functions and conference';
    if (/^PKL_/.test(c)) return 'Pack lunches';
    if (/^(BAR1|BAR_|SOFT_|CORK)/.test(c)) return 'Bar till';
    if (/^(RES1|REST_|AFT_)/.test(c)) return 'Restaurant till';
    return 'Other';
  }
  var DISC_RE = /discount|disc\b|% ?off|\bcomp\b|complimentary|staff (meal|disc)|promo|voucher|reduction|refund|void|allowance|adjust/i;
  function itemPerson(it) { return it.user || it.clerk || it.u || it.op || it.operator || it.staff || it.server || null; }
  function shareTxt(v, all) { return all > 0 && v > 0 ? fmtPct(v / all * 100, 0) + ' of till sales' : v < 0 ? 'negative: a correction or refund' : ''; }
  function posFor(days) {
    var by = {}, all = 0; POS_BLOCKS.forEach(function (b) { by[b.key] = 0; });
    days.forEach(function (x) { var c = x.c || {}; POS_BLOCKS.forEach(function (b) { var v = 0; b.codes.forEach(function (k) { v += +c[k] || 0; }); by[b.key] += v; all += v; }); });
    return { by: by, all: r2(all) };
  }
  function rangeSpan() {
    if (!S.latestClosed) return null;
    var end = S.latestClosed, start;
    if (S.range === 'y') start = end;
    else if (S.range === '7') start = shift(end, -6);
    else if (S.range === '28') start = shift(end, -27);
    else if (S.range === 'mtd') start = end.slice(0, 8) + '01';
    else if (S.range === 'lm') { var pm = shiftMonth(end.slice(0, 7), -1); start = pm + '-01'; end = pm + '-' + pad(daysInMonth(pm)); }
    return { start: start, end: end };
  }
  function rangeLabel() { var s = rangeSpan(); if (!s) return ''; return S.range === 'y' ? labelLong(s.end) : labelShort(s.start) + ' – ' + labelShort(s.end); }

  var fbTab = 'sum';
  function viewFB() {
    var sp = rangeSpan(); if (!sp) return '<div class="empty">No closed days yet.</div>';
    var days = closedIn(sp.start, sp.end);
    if (!days.length) return '<div class="empty">No closed days in this range yet.</div>';
    var t = tally(days);
    var h = fbTab === 'sum' ? '' : '<div class="hero tap" role="button" tabindex="0" data-drill="k:fb"><div class="hl">F&amp;B revenue in Guestline<i class="chev">›</i></div><div class="when">' + rangeLabel() + '</div><div class="rev">' + fmtGBP(t.fb) + '</div>' +
      '<div class="sub">Food ' + fmtGBP(t.food) + ' · Beverage ' + fmtGBP(t.bev) + (t.rooms ? ' · ' + fmtGBP2(t.fb / t.rooms) + ' per occupied room' : '') + '</div></div>';
    h = seg('fbseg', [['sum', 'Overview'], ['food', 'Food'], ['cov', 'Covers'], ['items', 'Items'], ['disc', 'Discounts']], fbTab) + h;
    if (fbTab === 'food') return h + fbFood(sp);
    if (fbTab === 'cov') return h + fbCovers(sp, t);
    if (fbTab === 'items') return h + fbItems();
    if (fbTab === 'disc') return h + fbDiscounts();
    return h + fbOverview(sp, days, t);
  }

  /* ---------- F&B overview: what was sold, where, and what came off ----------
     Built from Guestline's till lines when they're loaded (up to 31 days), so lines posted by hand
     (corrections, transfers, refunds) are shown apart from what the tills actually sold. */
  var MEALS = ['Breakfast', 'Lunch', 'Dinner and evening', 'Afternoon tea', 'Room service', 'Functions', 'Pack lunches'];
  var MEAL_BLOCK = { 'Breakfast': 'rest_brk', 'Lunch': 'rest_lun', 'Dinner and evening': 'rest_din', 'Afternoon tea': 'aft_tea', 'Room service': 'rs', 'Functions': 'funcs' };
  function codeMeal(c) {
    c = String(c || '');
    if (/_BRK$/.test(c)) return 'Breakfast'; if (/^AFT_/.test(c)) return 'Afternoon tea'; if (/^RS_/.test(c)) return 'Room service';
    if (/^(FUN|CON)_|^BAR2_/.test(c)) return 'Functions'; if (/^PKL_/.test(c)) return 'Pack lunches'; if (/_LUN$/.test(c)) return 'Lunch';
    return 'Dinner and evening';
  }
  function codeDrink(c) { return /BEV|BER|CORK|PCK/.test(String(c || '')); }
  function isFBCode(c) { return !!ITEM_GROUP[c] || /^(RES1|BAR1|BAR_|REST_|SOFT_|RS_|FUN_|CON_|AFT_|PKL_|BAR2_)/.test(String(c || '')); }
  function itemsRange(dayList) {
    var miss = dayList.filter(function (d) { return !S.items[d]; });
    miss.slice(0, 6).forEach(loadItems);
    return miss.length ? { wait: dayList.length - miss.length } : { ok: true };
  }
  function fbOverview(sp, days, t) {
    var dl = days.map(function (x) { return x.d; }), useItems = dl.length <= 31, R = useItems ? itemsRange(dl) : { ok: false };
    var M = {}; MEALS.forEach(function (m) { M[m] = { food: 0, drink: 0 }; });
    var sold = 0, man = 0, manN = 0, disc = 0, room = 0, direct = 0, auto = 0, src = 'codes', till = {};
    if (R.ok) {
      src = 'items';
      dl.forEach(function (d) {
        (S.items[d].items || []).forEach(function (it) {
          if (!isFBCode(it.c)) return;
          var n = +it.n || 0;
          if (isManual(it) && n < 0) { man += n; manN++; return; }
          if (n < 0 || DISC_RE.test(it.d || '')) { disc += n; return; }
          var m = codeMeal(it.c); M[m][codeDrink(it.c) ? 'drink' : 'food'] += n; sold += n; var tl = tillOf(it.c); till[tl] = (till[tl] || 0) + n;
          if (it.b === 'auto') auto += n; else if (it.e === 'room') room += n; else direct += n;
        });
      });
    } else {
      days.forEach(function (x) { var c = x.c || {}; Object.keys(c).forEach(function (k) { if (!isFBCode(k)) return; var n = +c[k] || 0, m = codeMeal(k); M[m][codeDrink(k) ? 'drink' : 'food'] += n; sold += n; }); });
    }
    var net = r2(sold + man + disc), hasMan = src === 'items' && man < -0.5;
    var h = '';
    if (R.wait != null && !R.ok) h += '<div class="note"><span class="spin dark"></span> &nbsp;Loading the till lines (' + R.wait + ' of ' + dl.length + ' days) to separate corrections from sales…</div>';
    h += '<div class="fbsum"><div class="fs-main tap" role="button" tabindex="0" data-drill="k:fb"><span>Sold at the tills</span><b>' + fmtGBP(src === 'items' ? sold : t.fb) + '</b><small>' + rangeLabel() + (t.rooms ? ' · ' + fmtGBP2((src === 'items' ? sold : t.fb) / t.rooms) + ' per occupied room' : '') + '</small></div>' +
      (hasMan || disc < -0.5 ? '<div class="fs-side tap" role="button" tabindex="0" data-fbtab="disc">' +
        (hasMan ? '<div><span>Posted by hand</span><b class="dn">' + fmtGBP(man) + '</b><small>' + manN + ' correction' + (manN === 1 ? '' : 's') + '</small></div>' : '') +
        (disc < -0.5 ? '<div><span>Discounts and voids</span><b class="dn">' + fmtGBP(disc) + '</b></div>' : '') +
        '<div class="fs-net"><span>Net in Guestline</span><b class="' + (net < 0 ? 'dn' : '') + '">' + fmtGBP(net) + '</b></div></div>' : '') + '</div>';
    if (hasMan && man < -sold * 0.25) h += '<div class="note warn">' + fmtGBP(-man) + ' was taken off guests’ bills by hand in this period, so Guestline’s F&amp;B figure is lower than what was sold. Tap it to see the lines.</div>';
    // where it was sold: meal × food / drinks
    var rows = MEALS.filter(function (m) { return Math.abs(M[m].food) + Math.abs(M[m].drink) > 0.5; });
    var colF = rows.reduce(function (a, m) { return a + M[m].food; }, 0), colD = rows.reduce(function (a, m) { return a + M[m].drink; }, 0);
    h += '<h2 class="bsec">What sold, by meal</h2><div class="card mtab">' +
      '<div class="mt-h"><span></span><span>Food</span><span>Drinks</span><span>Total</span></div>' +
      rows.map(function (m) {
        var tot = M[m].food + M[m].drink, blk = MEAL_BLOCK[m];
        return '<div class="mt-r' + (blk ? ' tap" role="button" tabindex="0" data-drill="pos:' + blk : '') + '"><span>' + m + '</span><span>' + fmtGBP(M[m].food) + '</span><span>' + fmtGBP(M[m].drink) + '</span><b>' + fmtGBP(tot) + '</b></div>';
      }).join('') +
      '<div class="mt-r mt-t"><span>Total</span><span>' + fmtGBP(colF) + '</span><span>' + fmtGBP(colD) + '</span><b>' + fmtGBP(colF + colD) + '</b></div></div>';
    // by till
    var p = posFor(days), byOut = {};
    if (src === 'items') byOut = till; else POS_BLOCKS.forEach(function (b) { byOut[b.outlet] = (byOut[b.outlet] || 0) + p.by[b.key]; });
    var outAll = Object.keys(byOut).reduce(function (a, k) { return a + byOut[k]; }, 0);
    h += '<h2 class="bsec">Sold by till</h2><div class="grid2">' + Object.keys(byOut).filter(function (k) { return Math.abs(byOut[k]) > 0.5; }).sort(function (a, b) { return byOut[b] - byOut[a]; }).map(function (k) {
      return kpi(k, fmtGBP(byOut[k]), byOut[k] < 0 ? 'includes hand postings' : shareTxt(byOut[k], outAll), 'out:' + k);
    }).join('') + '</div>';
    // how it was paid
    if (src === 'items' && sold > 0) {
      var tot2 = room + direct + auto;
      h += '<h2 class="bsec">How it was paid</h2><div class="card tap" role="button" tabindex="0" data-fbtab="items"><div class="split3">' +
        '<span class="a" style="width:' + (direct / tot2 * 100).toFixed(1) + '%"></span><span class="b" style="width:' + (room / tot2 * 100).toFixed(1) + '%"></span><span class="c"></span></div>' +
        '<div class="leg"><span><i class="a"></i>Paid at the till ' + fmtGBP(direct) + '</span><span><i class="b"></i>Charged to a room ' + fmtGBP(room) + '</span><span><i class="c"></i>In packages ' + fmtGBP(auto) + '</span></div>' +
        '<div class="bs2">Packages are breakfasts and dinners included in the room rate, posted automatically.</div></div>';
    }
    h += '<h2 class="bsec">Breakfasts</h2><div class="grid2">' +
      kpi('Breakfasts served', fmtInt(t.bk.total), fmtInt(t.nights) + ' morning' + (t.nights === 1 ? '' : 's') + ' · ' + (t.nights ? fmtInt(t.bk.total / t.nights) + ' a day' : ''), 'k:bk') +
      kpi('Take-up', t.sleepers ? fmtPct(t.bk.total / t.sleepers * 100, 0) : '–', 'of ' + fmtInt(t.sleepers) + ' sleepers', 'k:bk') +
      kpi('In the rate', fmtInt(t.bk.inRate), fmtGBP(t.bk.inRateV) + ' value', 'k:bkin') +
      kpi('Paid on the day', fmtInt(t.bk.paid), fmtGBP(t.bk.paidV), 'k:bkpaid') + '</div>';
    return h + '<div class="foot-note">Net of VAT. ' + (src === 'items' ? 'From Guestline’s till lines; “posted by hand” lines are corrections made in Guestline, not till sales.' : 'Ranges over 31 days use Guestline’s code totals, which include any hand postings.') +
      ' The bar till posts some sales to restaurant codes, so the till split is approximate; totals are not affected.</div>';
  }

  var FOOD_MEAL = { RES1_BRK: 'Breakfast', RES1_LUN: 'Lunch', BAR1_LUN: 'Lunch', RES1_DIN: 'Dinner', BAR1_DIN: 'Dinner', AFT_TEA: 'Afternoon tea', RS_FOOD: 'Room service',
    FUN_LUN: 'Functions', FUN_DIN: 'Functions', CON_LUN: 'Conference', CON_DIN: 'Conference', PKL_FOOD: 'Pack lunches' };
  function fbFood(sp) {
    var days = closedIn(sp.start, sp.end).map(function (x) { return x.d; }).slice(-14);
    var missing = days.filter(function (d) { return !S.items[d]; });
    missing.slice(0, 4).forEach(loadItems);
    if (missing.length) return '<div class="empty"><span class="spin dark"></span> &nbsp;Loading till lines: ' + (days.length - missing.length) + ' of ' + days.length + ' days</div>';
    var dish = {}, drink = {}, meal = {}, foodN = 0, foodQ = 0, drinkN = 0;
    days.forEach(function (d) {
      (S.items[d].items || []).forEach(function (it) {
        var n = +it.n || 0, q = +it.q || 0, k = it.d || '(unnamed)';
        if (n <= 0 || DISC_RE.test(k)) return;
        if (FOOD_MEAL[it.c]) {
          var m = FOOD_MEAL[it.c]; meal[m] = meal[m] || { n: 0, q: 0 }; meal[m].n += n; meal[m].q += q;
          var r = dish[k] = dish[k] || { d: k, n: 0, q: 0, meal: {} }; r.n += n; r.q += q; r.meal[m] = 1; foodN += n; foodQ += q;
        } else { var r2 = drink[k] = drink[k] || { d: k, n: 0, q: 0 }; r2.n += n; r2.q += q; drinkN += n; }
      });
    });
    var dl = Object.keys(dish).map(function (k) { return dish[k]; }), top = dl.slice().sort(function (a, b) { return b.n - a.n; });
    var topSet = {}; top.slice(0, 15).forEach(function (x) { topSet[x.d] = 1; });
    var slow = dl.filter(function (x) { return x.q > 0 && !topSet[x.d]; }).sort(function (a, b) { return a.q - b.q || a.n - b.n; }).slice(0, 8);
    var label = days.length === 1 ? labelShort(days[0]) : labelShort(days[0]) + ' to ' + labelShort(days[days.length - 1]);
    var h = '<div class="grid2">' + kpi('Food sold', fmtGBP(foodN), fmtInt(foodQ) + ' items · ' + (foodQ ? fmtGBP2(foodN / foodQ) + ' average' : ''), 'tab:items') +
      kpi('Drinks sold', fmtGBP(drinkN), foodN + drinkN ? fmtPct(drinkN / (foodN + drinkN) * 100, 0) + ' of till sales' : '', 'tab:items') + '</div>';
    var ml = Object.keys(meal).sort(function (a, b) { return meal[b].n - meal[a].n; }), mx = ml.length ? meal[ml[0]].n : 1;
    h += '<h2 class="bsec">Food by meal</h2><div class="card">' + ml.map(function (m) {
      return '<div class="brow"><div class="bt"><span>' + m + ' · ' + fmtInt(meal[m].q) + ' items</span><b>' + fmtGBP(meal[m].n) + '</b></div>' + bar(meal[m].n, mx, 'c1') + '<div class="bs2">' + (meal[m].q ? fmtGBP2(meal[m].n / meal[m].q) + ' an item · ' : '') + fmtPct(meal[m].n / (foodN || 1) * 100, 0) + ' of food</div></div>';
    }).join('') + '</div>';
    h += '<h2 class="bsec">Best-selling dishes</h2><div class="card list">' + top.slice(0, 15).map(function (x, i) {
      return '<div class="irow"><span>' + esc(x.d) + '<small class="sub2">' + Object.keys(x.meal).join(', ') + ' · ' + fmtGBP2(x.n / (x.q || 1)) + ' each</small></span><em>×' + fmtInt(x.q) + '</em><b>' + fmtGBP(x.n) + '</b></div>';
    }).join('') + '</div>';
    if (slow.length) h += '<h2 class="bsec">Slowest sellers</h2><div class="card list">' + slow.map(function (x) {
      return '<div class="irow"><span>' + esc(x.d) + '<small class="sub2">' + Object.keys(x.meal).join(', ') + '</small></span><em>×' + fmtInt(x.q) + '</em><b>' + fmtGBP(x.n) + '</b></div>';
    }).join('') + '</div>';
    var dtop = Object.keys(drink).map(function (k) { return drink[k]; }).sort(function (a, b) { return b.n - a.n; }).slice(0, 10);
    if (dtop.length) h += '<h2 class="bsec">Top drinks</h2><div class="card list">' + dtop.map(function (x) {
      return '<div class="irow"><span>' + esc(x.d) + '</span><em>×' + fmtInt(x.q) + '</em><b>' + fmtGBP(x.n) + '</b></div>';
    }).join('') + '</div>';
    return h + '<div class="foot-note">' + label + (closedIn(sp.start, sp.end).length > 14 ? ' (the most recent 14 days of the range)' : '') + '. From Guestline’s till lines, net of VAT, before discounts. Breakfasts included in the room rate aren’t till sales.</div>';
  }
  function fbCovers(sp, t) {
    if (!S.covers) { loadCovers(); return '<div class="empty"><span class="spin dark"></span> &nbsp;Loading covers…</div>'; }
    if (S.covers.error) return '<div class="note warn">' + esc(S.covers.error) + '</div>';
    var daily = (S.covers.daily || []).filter(function (x) { return x.date >= sp.start && x.date <= sp.end; });
    if (!daily.length) return '<div class="empty">No covers recorded for this range.</div>';
    var c = { b: 0, l: 0, d: 0, bRev: 0, lRev: 0, dRev: 0, rBev: 0, barBev: 0 };
    daily.forEach(function (x) {
      c.b += x.breakfast.covers; c.l += x.lunch.covers; c.d += x.dinner.covers;
      c.bRev += x.breakfast.revenue; c.lRev += x.lunch.revenue; c.dRev += x.dinner.revenue;
      c.rBev += (x.beverage && x.beverage.restaurant ? x.beverage.restaurant.revenue : 0); c.barBev += (x.beverage && x.beverage.bar ? x.beverage.bar.revenue : 0);
    });
    var tot = c.b + c.l + c.d, bevTot = c.rBev + c.barBev;
    var h = '<div class="grid2">' +
      kpi('Breakfast covers', fmtInt(c.b), c.b ? fmtGBP2(c.bRev / c.b) + ' avg · ' + fmtGBP(c.bRev) : '', 'cov:b') +
      kpi('Lunch covers', fmtInt(c.l), c.l ? fmtGBP2(c.lRev / c.l) + ' avg food · ' + fmtGBP(c.lRev) : '', 'cov:l') +
      kpi('Dinner covers', fmtInt(c.d), c.d ? fmtGBP2(c.dRev / c.d) + ' avg food · ' + fmtGBP(c.dRev) : '', 'cov:d') +
      kpi('All covers', fmtInt(tot), fmtInt(tot / daily.length) + ' a day', 'cov:all') +
      kpi('Drinks · restaurant till', fmtGBP(c.rBev), bevTot ? fmtPct(c.rBev / bevTot * 100, 0) + ' of drinks' : '', 'cov:rbev') +
      kpi('Drinks · bar till', fmtGBP(c.barBev), bevTot ? fmtPct(c.barBev / bevTot * 100, 0) + ' of drinks' : '', 'cov:barbev') +
      '</div>';
    if (daily.length > 1) {
      h += '<h2 class="bsec">By day</h2><div class="card list">' + daily.slice().reverse().map(function (x) {
        var n = x.breakfast.covers + x.lunch.covers + x.dinner.covers;
        return '<div class="lrow2"><span>' + labelShort(x.date) + '</span><span class="m">B ' + x.breakfast.covers + ' · L ' + x.lunch.covers + ' · D ' + x.dinner.covers + '</span><b>' + n + '</b></div>';
      }).join('') + '</div>';
    }
    return h + '<div class="foot-note">Lunch and dinner covers are counted from main courses on the tills; breakfast from priced breakfasts. Sharing a main counts once.</div>';
  }
  function loadCovers() {
    if (S._coversLoading) return; S._coversLoading = true;
    authGet(COVERS_API + '?days=62').then(function (j) { S.covers = j && j.ok ? j : { error: 'Covers couldn’t be loaded' + (j && j.error ? ': ' + j.error : '') }; })
      .catch(function () { S.covers = { error: 'Covers couldn’t be loaded. Check your signal and try again.' }; })
      .then(function () { S._coversLoading = false; if (S.view === 'fb' || S.view === 'perf' || S.view === 'gm') paint(); });
  }

  var itemsOpen = {};
  function dayPicker() {
    var days = S.closedDays.slice(-60).reverse(), d = S.itemsDay || S.latestClosed;
    return '<label class="pick">Day <select id="items-day">' + days.map(function (x) { return '<option value="' + x + '"' + (x === d ? ' selected' : '') + '>' + labelShort(x) + '</option>'; }).join('') + '</select></label>';
  }
  function itemsFor() {
    var d = S.itemsDay || S.latestClosed, data = S.items[d];
    if (!data) { loadItems(d); return { wait: '<div class="empty"><span class="spin dark"></span> &nbsp;Loading the till lines…</div>' }; }
    if (data.error) return { wait: '<div class="note warn">' + esc(data.error) + '</div>' };
    if (!data.items || !data.items.length) return { wait: '<div class="empty">No till lines for ' + labelShort(d) + '.</div>' };
    return { d: d, items: data.items };
  }
  /* Manual postings (Guestline "posted by hand") are corrections or transfers, not till discounts, so they are
     shown on their own and kept out of the discount share. */
  function isManual(it) { return it.b === 'manual' || /posted by hand/i.test(String(it.d || '')); }
  function fbDiscounts() {
    var pick = dayPicker(), r = itemsFor(); if (r.wait) return pick + r.wait;
    var lines = r.items.filter(function (it) { return (+it.n || 0) < 0 || DISC_RE.test(it.d || ''); });
    var man = lines.filter(isManual), disc = lines.filter(function (it) { return !isManual(it); });
    var gross = r.items.reduce(function (a, it) { return a + Math.max(0, +it.n || 0); }, 0);
    var sum = function (l) { return l.reduce(function (a, it) { return a + (+it.n || 0); }, 0); };
    var dTot = sum(disc), mTot = sum(man);
    var h = pick + '<div class="grid2">' +
      kpi('Till discounts and voids', fmtGBP2(dTot), fmtInt(disc.length) + ' line' + (disc.length === 1 ? '' : 's') + ' on ' + labelShort(r.d), 'dsc') +
      kpi('Share of till sales', gross ? fmtPct(Math.abs(dTot) / gross * 100, 1) : '–', 'of ' + fmtGBP(gross) + ' sold', 'dsc') +
      (man.length ? kpi('Corrections posted by hand', fmtGBP2(mTot), fmtInt(man.length) + ' manual posting' + (man.length === 1 ? '' : 's') + ' in Guestline', 'dsc') : '') + '</div>';
    if (man.length && Math.abs(mTot) > gross * 0.5) h += '<div class="note warn">' + fmtGBP2(mTot) + ' was posted by hand against the till codes on ' + labelShort(r.d) +
      '. That is why F&amp;B shows low or negative for the day. It usually means a transfer or a correction of an earlier day; worth checking with the F&amp;B manager or accounts.</div>';
    if (!lines.length) return h + '<div class="empty">No discounts, refunds or voids on ' + labelShort(r.d) + '.</div>';
    function list(title, l) {
      if (!l.length) return '';
      var byTill = {};
      l.forEach(function (it) { var k = tillOf(it.c); byTill[k] = byTill[k] || { n: 0, c: 0 }; byTill[k].n += +it.n || 0; byTill[k].c++; });
      return '<h2 class="bsec">' + title + '</h2><div class="card">' + Object.keys(byTill).sort(function (a, b) { return byTill[a].n - byTill[b].n; }).map(function (k) {
        return '<div class="bt brow"><span>' + esc(k) + ' · ' + byTill[k].c + '</span><b>' + fmtGBP2(byTill[k].n) + '</b></div>';
      }).join('') + '</div><div class="card list">' + l.slice().sort(function (a, b) { return (+a.n || 0) - (+b.n || 0); }).map(function (it) {
        var who = itemPerson(it);
        return '<div class="irow"><span>' + esc(it.d || '(no description)') + '<small class="sub2">' + esc(tillOf(it.c)) + (it.c ? ' · ' + esc(it.c) : '') + (who ? ' · ' + esc(who) : '') + (it.t || it.time ? ' · ' + esc(it.t || it.time) : '') + '</small></span><em>×' + fmtInt(+it.q || 0) + '</em><b class="' + ((+it.n || 0) < 0 ? 'dn' : '') + '">' + fmtGBP2(+it.n || 0) + '</b></div>';
      }).join('') + '</div>';
    }
    h += list('Discounts, voids and refunds', disc) + list('Corrections posted by hand', man);
    return h + '<div class="foot-note">Discounts are lines that take money off (negative values) or are named as a discount, comp, voucher, refund or void in Guestline’s till lines, net of VAT. Postings made by hand in Guestline are listed separately.' +
      (r.items.some(itemPerson) ? '' : ' Guestline’s item feed doesn’t say which staff member rang each line through yet, so lines can’t be traced to a person here.') + '</div>';
  }
  function fbItems() {
    var pick = dayPicker(), r = itemsFor(); if (r.wait) return pick + r.wait;
    var d = r.d, data = { items: r.items };
    var by = {}, totN = 0, totQ = 0;
    data.items.forEach(function (it) {
      var g = ITEM_GROUP[it.c] || it.c || 'Other', k = it.d || '(unnamed)';
      by[g] = by[g] || {}; var r = by[g][k] || (by[g][k] = { q: 0, n: 0 });
      r.q += +it.q || 0; r.n += +it.n || 0; totN += +it.n || 0; totQ += +it.q || 0;
    });
    var groups = Object.keys(by).map(function (g) {
      var rows = Object.keys(by[g]).map(function (k) { return { d: k, q: by[g][k].q, n: by[g][k].n }; }).sort(function (a, b) { return b.n - a.n; });
      return { g: g, rows: rows, n: rows.reduce(function (s, x) { return s + x.n; }, 0), q: rows.reduce(function (s, x) { return s + x.q; }, 0) };
    }).sort(function (a, b) { return b.n - a.n; });
    var h = pick + '<div class="bs2" style="margin:2px 4px 8px">' + fmtInt(totQ) + ' items · ' + fmtGBP(totN) + ' net on ' + labelShort(d) + '</div>';
    var tills = {}, people = {}, hasPerson = false;
    data.items.forEach(function (it) {
      var t = tillOf(it.c), who = itemPerson(it), n = +it.n || 0;
      tills[t] = (tills[t] || 0) + n;
      if (who) { hasPerson = true; var k = who + '|' + t; people[k] = people[k] || { who: who, till: t, n: 0, q: 0 }; people[k].n += n; people[k].q += +it.q || 0; }
    });
    h += '<h2 class="bsec">By till</h2><div class="card">' + Object.keys(tills).sort(function (a, b) { return tills[b] - tills[a]; }).map(function (k) {
      return '<div class="bt brow"><span>' + esc(k) + '</span><b>' + fmtGBP(tills[k]) + '</b></div>'; }).join('') + '</div>';
    h += '<h2 class="bsec">By person</h2>' + (hasPerson ? '<div class="card list">' + Object.keys(people).map(function (k) { return people[k]; }).sort(function (a, b) { return b.n - a.n; }).map(function (p) {
      return '<div class="irow"><span>' + esc(p.who) + '<small class="sub2">' + esc(p.till) + '</small></span><em>' + fmtInt(p.q) + ' items</em><b>' + fmtGBP(p.n) + '</b></div>'; }).join('') + '</div>'
      : '<div class="note">Sales by person need the staff name on each till line. Guestline’s item feed doesn’t include it yet: ask Guestline (Glen) to add the clerk or operator column to the HOSPRO_ITEMS report. This section fills in by itself once it’s there.</div>');
    h += '<h2 class="bsec">What sold</h2>';
    groups.forEach(function (g) {
      var open = !!itemsOpen[g.g], show = open ? g.rows : g.rows.slice(0, 6);
      h += '<div class="card"><div class="gh"><b>' + esc(g.g) + '</b><span>' + fmtInt(g.q) + ' · ' + fmtGBP(g.n) + '</span></div>' +
        show.map(function (r) { return '<div class="irow"><span>' + esc(r.d) + '</span><em>×' + fmtInt(r.q) + '</em><b>' + fmtGBP(r.n) + '</b></div>'; }).join('') +
        (g.rows.length > 6 ? '<button type="button" class="more" data-g="' + esc(g.g) + '">' + (open ? 'Show fewer' : 'Show all ' + g.rows.length) + '</button>' : '') + '</div>';
    });
    return h;
  }
  function loadItems(d) {
    if (S.items[d] || S['_il' + d]) return; S['_il' + d] = 1;
    authGet(ITEMS_API + '?date=' + encodeURIComponent(d)).then(function (j) { S.items[d] = j && j.ok ? j : { error: 'Items couldn’t be loaded' + (j && j.error ? ': ' + j.error : '') }; })
      .catch(function () { S.items[d] = { error: 'Items couldn’t be loaded. Check your signal and try again.' }; })
      .then(function () { delete S['_il' + d]; if (S.view === 'fb') paint(); });
  }

  /* ================= HOME ================= */
  function tile(k, value, sub, cls) {
    return '<button type="button" class="ht ' + (cls || '') + '" data-go="' + k + '"><span class="ht-top"><svg viewBox="0 0 24 24">' + ICON[k] + '</svg><span>' + MODULES[k].label + '</span></span>' +
      '<b>' + value + '</b><span class="ht-s">' + (sub || '') + '</span></button>';
  }
  function loadSales() {
    if (S._salesLoading) return; S._salesLoading = true;
    authGet(BASE + 'hosbizSales').then(function (j) { S.sales = j && j.ok ? j : { error: (j && j.error) || 'Sales couldn’t be loaded' }; })
      .catch(function (e) { S.sales = { error: e && e.auth ? 'Sign in again to see sales.' : 'Sales and events aren’t switched on yet, or there’s no signal.' }; })
      .then(function () { S._salesLoading = false; if (S.view === 'sales' || S.view === 'home' || S.view === 'perf' || S.view === 'gm') paint(); });
  }
  function loadCost(d) {
    if (S.cost[d] || S['_cl' + d]) return; S['_cl' + d] = 1;
    authGet(BASE + 'hosbizStaffCost?date=' + d).then(function (j) { S.cost[d] = j && j.ok ? j : { error: 'Staff costs couldn’t be loaded' }; })
      .catch(function () { S.cost[d] = { error: 'Staff costs aren’t switched on yet, or there’s no signal.' }; })
      .then(function () { delete S['_cl' + d]; if (['home', 'rota'].indexOf(S.view) >= 0) paint(); });
  }
  function viewHome() {
    var u = me(), h = londonNow().hour, greet = h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening';
    var order = ['gm', 'today', 'events', 'perf', 'stats', 'viz', 'pace', 'comp', 'fb', 'otb', 'sales', 'venue', 'spa', 'finance', 'social', 'rota', 'time', 'staff', 'desk', 'maint', 'hk', 'create', 'brand'].filter(canSee);
    var html = '<div class="bhead"><h1>' + greet + (u ? ', ' + esc(u.first) : '') + '</h1><div class="bdate">' + labelDay(S.today || londonNow().day) + '</div></div>';
    html += '<div class="tgrid">' + order.map(function (k) {
      var m = MODULES[k];
      var d = m.desc;
      if (k === 'events') { var F = fnReady(); if (F) d = '<b class="tl-k">' + fmtInt(F.next14.count) + '</b> in the next 14 days · ' + fmtGBP(F.next14.revenue); }
      return '<button type="button" class="tl t-' + m.tint + '" data-go="' + k + '"><span class="tl-ic"><svg viewBox="0 0 24 24">' + ICON[k] + '</svg></span><b>' + m.label + '</b><span class="tl-d">' + d + '</span></button>';
    }).join('') + '</div>';
    return html + '<div class="foot-note">Host by HosPRO · Brandon Hall Hotel &amp; Spa</div>';
  }

  /* ================= STATS =================
     Last 7 closed nights and the next 7 nights by default; presets or any dates.
     Past = Guestline closed days (same tally as HosBUSINESS). Ahead = on the books (06:00 A&F rows, else Guestline forward days). */
  function statsRange() {
    var st = S.st, end = S.latestClosed || shift(S.today, -1);
    if (st.mode === 'custom') return st;
    var n = st.mode === '28' ? 28 : 7;
    if (st.mode === 'month') {
      var ym = S.today.slice(0, 7);
      return { pf: ym + '-01' > end ? shift(end, -6) : ym + '-01', pt: end, ff: S.today, ft: ym + '-' + pad(daysInMonth(ym)) };
    }
    return { pf: shift(end, -(n - 1)), pt: end, ff: S.today, ft: shift(S.today, n - 1) };
  }
  function aheadTally(from, to) {
    var t = { nights: 0, rooms: 0, acc: 0, total: 0, fc: 0, fcRev: 0, guests: 0, fb: 0 };
    for (var d = from; d <= to && t.nights < 400; d = shift(d, 1)) {
      var n = nightOf(d), f = forecastNight(d), r = afRow(d);
      t.nights++; t.rooms += n ? n.so : 0; t.acc += n ? n.acc : 0; t.total += n ? n.total || 0 : 0; t.fc += f.fc; t.fcRev += f.fcRev; t.guests += f.guests; t.fb += r ? +r.fbNet || 0 : 0;
    }
    var avail = LET * t.nights;
    t.occ = avail ? t.rooms / avail * 100 : null; t.adr = t.rooms ? t.acc / t.rooms : null; t.revpar = avail ? t.acc / avail : null; t.trevpar = avail ? t.total / avail : null; t.trevpor = t.rooms ? t.total / t.rooms : null;
    t.fcOcc = avail ? t.fc / avail * 100 : null;
    return t;
  }
  function viewStats() {
    if (!S.latestClosed) return '<div class="empty">No closed trading days yet.</div>';
    var R = statsRange(), past = tally(closedIn(R.pf, R.pt)), ahead = aheadTally(R.ff, R.ft);
    var len = diffDays(R.pf, R.pt) + 1, prev = tally(closedIn(shift(R.pf, -len), shift(R.pf, -1)));
    var h = seg('stseg', [['7', '7 days'], ['28', '28 days'], ['month', 'This month'], ['custom', 'Pick dates']], S.st.mode);
    if (S.st.mode === 'custom') h += '<div class="dates"><label>Past from<input type="date" id="st-pf" value="' + R.pf + '"></label><label>to<input type="date" id="st-pt" value="' + R.pt + '"></label></div>' +
      '<div class="dates"><label>Ahead from<input type="date" id="st-ff" value="' + R.ff + '"></label><label>to<input type="date" id="st-ft" value="' + R.ft + '"></label></div>';
    var vs = 'the ' + len + ' days before';
    h += '<h2 class="bsec">Past · ' + labelShort(R.pf) + ' to ' + labelShort(R.pt) + '</h2><div class="grid2">' +
      kpi('Occupancy', fmtPct(past.occ), fmtInt(past.rooms) + ' rooms · ' + deltaTxt(past.occ, prev.occ, vs), 'st:past:occ') +
      kpi('ADR', fmtGBP2(past.adr), deltaTxt(past.adr, prev.adr, vs), 'st:past:adr') +
      kpi('RevPAR', fmtGBP2(past.revpar), 'per available room · ' + deltaTxt(past.revpar, prev.revpar, vs), 'st:past:revpar') +
      kpi('TRevPAR', fmtGBP2(past.trevpar), 'per available room · ' + deltaTxt(past.trevpar, prev.trevpar, vs), 'st:past:trevpar') +
      kpi('TRevPOR', fmtGBP2(past.trevpor), 'per occupied room · ' + deltaTxt(past.trevpor, prev.trevpor, vs), 'st:past:trevpor') +
      kpi('Total revenue', fmtGBP(past.total), deltaTxt(past.total, prev.total, vs), 'st:past:total') +
      kpi('Rooms revenue', fmtGBP(past.acc), fmtGBP(past.acc / (past.nights || 1)) + ' a night', 'st:past:acc') +
      kpi('F&amp;B', fmtGBP(past.fb), past.rooms ? fmtGBP2(past.fb / past.rooms) + ' per occupied room' : '', 'st:past:fb') +
      kpi('Breakfasts', fmtInt(past.bk.total), past.sleepers ? fmtPct(past.bk.total / past.sleepers * 100, 0) + ' of sleepers' : '', 'st:past:bk') +
      kpi('Sleepers', fmtInt(past.sleepers), past.rooms ? (past.sleepers / past.rooms).toFixed(2) + ' a room' : '', 'st:past:sleep') +
      kpi('Lost to out of service', fmtGBP(past.oosLoss), fmtInt(past.oos) + ' room nights', 'st:past:oos') + '</div>';
    h += '<h2 class="bsec">Ahead · ' + labelShort(R.ff) + ' to ' + labelShort(R.ft) + '</h2><div class="grid2">' +
      kpi('Occupancy booked', fmtPct(ahead.occ), fmtInt(ahead.rooms) + ' rooms on the books', 'st:ahead:occ') +
      kpi('With pick up', fmtPct(ahead.fcOcc), fmtInt(ahead.fc) + ' rooms forecast', 'st:ahead:fc') +
      kpi('ADR on the books', fmtGBP2(ahead.adr), 'net of VAT', 'st:ahead:adr') +
      kpi('RevPAR on the books', fmtGBP2(ahead.revpar), 'per available room', 'st:ahead:revpar') +
      kpi('TRevPAR on the books', fmtGBP2(ahead.trevpar), 'per available room', 'st:ahead:trevpar') +
      kpi('TRevPOR on the books', fmtGBP2(ahead.trevpor), 'per occupied room', 'st:ahead:trevpor') +
      kpi('Revenue on the books', fmtGBP(ahead.total), 'forecast rooms ' + fmtGBP(ahead.fcRev), 'st:ahead:total') + '</div>';
    return h + '<div class="foot-note">Tap a figure for night by night. Past from Guestline closed days; ahead from the 06:00 A&amp;F where it covers the night, otherwise Guestline bookings. Net of VAT, ' + LET + ' lettable rooms.</div>';
  }
  function statsDrill(side, m) {
    var R = statsRange(), rows = [], fmt = fmtGBP, title;
    if (side === 'past') {
      var M = METRIC[m]; if (!M) return ''; title = M.l; fmt = M.fmt;
      closedIn(R.pf, R.pt).slice().reverse().forEach(function (x) { var t = tally([x]); rows.push({ l: labelShort(x.d), v: M.f(t), s: M.sub ? M.sub(t) : '', go: 'd:' + x.d }); });
    } else {
      var F = { occ: ['Occupancy booked', function (n, f) { return n.so / LET * 100; }, function (v) { return fmtPct(v, 0); }],
        fc: ['Occupancy with pick up', function (n, f) { return f.fc / LET * 100; }, function (v) { return fmtPct(v, 0); }],
        adr: ['ADR on the books', function (n) { return n.so ? n.acc / n.so : null; }, fmtGBP2],
        revpar: ['RevPAR on the books', function (n) { return n.acc / LET; }, fmtGBP2],
        trevpar: ['TRevPAR on the books', function (n) { return (n.total || 0) / LET; }, fmtGBP2],
        trevpor: ['TRevPOR on the books', function (n) { return n.so ? (n.total || 0) / n.so : null; }, fmtGBP2],
        total: ['Revenue on the books', function (n) { return n.total || 0; }, fmtGBP] }[m];
      if (!F) return ''; title = F[0]; fmt = F[2];
      for (var d = R.ff; d <= R.ft; d = shift(d, 1)) {
        var f = forecastNight(d), n = nightOf(d) || { so: 0, acc: 0, total: 0 };
        rows.push({ l: labelShort(d), v: F[1](n, f), tag: d === S.today ? 'Tonight' : '', s: fmtInt(n.so) + ' booked' + (f.pickup > 0 ? ' · +' + f.pickup + ' pick up' : ''), go: 'n:' + d, cls: 'c3' });
      }
    }
    return drillHead(title, side === 'past' ? labelShort(R.pf) + ' to ' + labelShort(R.pt) : labelShort(R.ff) + ' to ' + labelShort(R.ft)) + drillRows(rows, fmt);
  }

  /* ================= EVENTS AND VENUE (HosSALES + HosVENUE tools) ================= */
  var VENUE_TOOLS = [
    ['HosSALES', [['eventPack', 'Event Pack', 'Build an event pack to send to a client'], ['profit', 'Profit Tool', 'Cost an event and see the margin'], ['quotes', 'Quotes and proposals', 'Quotes and signed proposals']]],
    ['HosVENUE', [['rooms', 'Meeting Rooms', 'Rooms, capacities and availability'], ['groupconfig', 'Room Configurator', 'Layouts and set-ups for each room'], ['corpdb', 'Corporate Database', 'Corporate accounts and bookers'], ['corprates', 'Corporate Rates', 'Agreed rates by company'], ['packages', 'Packages', 'Day delegate and event packages']]]
  ];
  function viewVenue() {
    var h = cnbSection().replace('<h2 class="bsec">Guestline functions</h2>', '');
    h += '<h2 class="bsec">HosPRO venue tools</h2><div class="bs2" style="margin:0 4px 8px">These are working tools rather than reports, so they open inside HosPRO and need your HosPRO sign-in the first time.</div>';
    VENUE_TOOLS.forEach(function (g) {
      h += '<div class="tools">' + g[1].map(function (t) {
        return '<button type="button" class="tool" data-portal="' + t[0] + '"><b>' + t[1] + '</b><span>' + t[2] + '</span><i class="chev">›</i></button>';
      }).join('') + '</div>';
    });
    h += '<button type="button" class="live-btn" data-host="ask" data-q="Build me a quote for a 40-person day conference next month with lunch and a projector">Ask Host to build a quote</button>';
    return h;
  }

  function openUrl(url, title) {
    frameBox(); var fr = $('af-portal'); S._frame = 'portal'; clearInterval(S._portalPoll);
    showFrame('portal', title || 'HosPRO', ['Full screen', function () { window.open(url, '_blank'); }]); markNav();
    fr.onload = null; fr.setAttribute('src', url);
  }

  /* ================= v16 · a line at the top of every screen ================= */
  var INTRO = {
    today: 'Last night’s trading and where the month stands, straight from Guestline. Figures are net of VAT and match HosBUSINESS.',
    gm: 'The morning review in one place: what needs attention first, then each area against its target. Tap any line for the detail behind it.',
    perf: 'How each part of the hotel is doing against its target this month. Move between areas with the tabs; Targets changes the goals.',
    stats: 'The key hotel numbers (occupancy, ADR, RevPAR and revenue) for the days just closed and the nights ahead. Pick a period, then tap a figure to see it night by night.',
    pace: 'Rooms gained or lost since yesterday’s 06:00 Guestline snapshot, night by night, and which channels the next 30 nights are coming from.',
    comp: 'The cheapest room each nearby rival hotel is advertising today, set against our own average rate tonight. Host checks their websites at 06:40, 11:40 and 17:40.',
    fb: 'Food and drink takings from the tills and Guestline: covers, spend per head and what sold.',
    otb: 'Rooms booked for each night ahead, plus the pick up expected before the day, from the 06:00 Guestline report.',
    sales: 'Our business pipeline from Guestline: function bookings coming up, new ones taken this month, releases and cancellations, and group room blocks held. Until HosSALES is in daily use, everything here comes from Guestline.',
    venue: 'Functions and conferences booked and held in Guestline, with room, times and value, followed by the HosPRO tools for event packs, quotes and room set-ups.',
    spa: 'Brandon Spa from ClubRight: members, visits, classes and membership income. Club totals only, with no member details, updated every hour.',
    finance: 'The hotel’s accounts since reopening: the 7H management accounts for March to September 2026, then Xero from October, with Guestline revenue for months not yet in the accounts.',
    rota: 'Who is working each day and what it costs, with clock-ins and lates from HosTIME for the same day.',
    time: 'HosTIME clock-ins against the rota: who was on time, who was late and by how much, who didn’t clock in or out, and anyone who clocked in without a shift.',
    desk: 'Live arrivals and rooms from Guestline, with the front desk’s shift notes, parcels and keys.',
    maint: 'Maintenance jobs from HosFIX: what is open, how urgent it is and how long it has been waiting.',
    hk: 'Housekeeping from HosHouse: rooms to clean, priorities and guest requests.',
    create: 'Ask Host to make brochures, flyers, posts and menus in the Brandon Hall style.',
    viz: 'Turn any of Host’s figures into a line, bar or pie chart. Add the ones you want to a report, then share it or save it as a PDF.',
    report: 'The charts you added from Visualise, each with a one-line summary. Share the summary or save the whole report as a PDF.',
    social: 'What Brandon Hall has posted on Facebook and Instagram, and how each post did: reactions, comments, shares and reach. Read-only.',
    events: 'Every conference, meeting and wedding booked in Guestline, refreshed each morning at 07:15. Filter by the next 7, 14 or 30 days, all forward or cancelled, and tap a row for the full booking.',
    staff: 'Everyone on the team by department, with today’s shift and who is on now. Tap a name for their week and to call, text or WhatsApp them.',
    brand: 'Logos, brand guidelines, menus and photos, ready to download.'
  };
  function introHtml(v) { return INTRO[v] ? '<p class="intro">' + INTRO[v] + '</p>' : ''; }

  /* ================= v16 · SALES = the Guestline pipeline ================= */
  function sumNet(l) { return l.reduce(function (a, x) { return a + (x.net || 0); }, 0); }
  function groupBy(l, f) { var o = {}, order = []; l.forEach(function (x) { var k = f(x) || 'Not set'; if (!o[k]) { o[k] = { name: k, n: 0, net: 0 }; order.push(k); } o[k].n++; o[k].net += x.net || 0; }); return order.map(function (k) { return o[k]; }); }
  function blockNights(from, n) {
    var out = [];
    for (var i = 0; i < n; i++) { var d = shift(from, i), r = afRow(d); if (r && +r.roomsBlocks > 0) out.push({ date: d, blocks: +r.roomsBlocks, sold: +r.roomsSold || 0 }); }
    return out;
  }
  function fnRow(x, extra) {
    return '<div class="dr tap" data-drill="cnb:' + esc(x.ref) + '"><div class="dt"><span>' + esc(x.name) + '</span><b>' + (x.net ? fmtGBP(x.net) : '£0') + '</b></div><div class="ds">' + labelShort(x.date) + ' · ' + fnLine(x) + (extra ? ' · ' + extra : '') + '</div></div>';
  }
  function viewSales() {
    var C = cnbReady();
    if (!C) return S.cnb && S.cnb.error ? '<div class="note warn">' + esc(S.cnb.error) + '</div><button type="button" class="live-btn" id="cnb-retry">Try again</button>' : '<div class="empty"><span class="spin dark"></span> &nbsp;Reading Guestline…</div>';
    var t = C.totals || {}, ym = S.today.slice(0, 7), ahead = C.ahead || [];
    var newM = ahead.concat(C.held || []).filter(function (x) { return (x.created || '').slice(0, 7) === ym; });
    var canc = (C.cancelledList || []).filter(function (x) { return x.date >= S.today; });
    var bl = blockNights(S.today, 90), blTot = bl.reduce(function (a, x) { return a + x.blocks; }, 0);
    var h = '<div class="grid2">' +
      kpi('Functions booked ahead', fmtInt(t.aheadCount), fmtGBP(t.aheadNet) + ' net over the next six months', 'sal:ahead') +
      kpi('New this month', fmtInt(newM.length), fmtGBP(sumNet(newM)) + ' net taken since 1 ' + MONTHS[+ym.slice(5) - 1], 'sal:new') +
      kpi('Group rooms held', fmtInt(blTot), blTot ? 'room nights in blocks over ' + bl.length + ' nights in the next 90' : 'no blocks in the next 90 nights', 'sal:blocks') +
      kpi('Released or cancelled', fmtInt(canc.length), canc.length ? fmtGBP(sumNet(canc)) + ' of future dates' : 'none for future dates', 'sal:canc') + '</div>';
    var months = groupBy(ahead, function (x) { return x.date.slice(0, 7); });
    if (months.length) { var mx = Math.max.apply(null, months.map(function (m) { return m.net; })) || 1;
      h += '<h2 class="bsec">Functions on the books by month</h2><div class="card">' + months.map(function (m) {
        return '<div class="brow"><div class="bt"><span>' + monthLabel(m.name) + ' · ' + m.n + ' function' + (m.n === 1 ? '' : 's') + '</span><b>' + fmtGBP(m.net) + '</b></div>' + bar(m.net, mx, 'c1') + '</div>';
      }).join('') + '</div>'; }
    var segs = groupBy(ahead, function (x) { return x.segment; }).sort(function (a, b) { return b.net - a.net; });
    if (segs.length > 1) { var sx = segs[0].net || 1;
      h += '<h2 class="bsec">By market segment</h2><div class="card">' + segs.map(function (m) {
        return '<div class="brow"><div class="bt"><span>' + esc(m.name) + ' · ' + m.n + '</span><b>' + fmtGBP(m.net) + '</b></div>' + bar(m.net, sx, 'c3') + '</div>';
      }).join('') + '</div>'; }
    var next = ahead.slice(0, 12);
    h += '<h2 class="bsec">Next functions</h2>' + (next.length ? '<div class="dl">' + next.map(function (x) { return fnRow(x); }).join('') + '</div>' : '<div class="empty">No functions booked ahead.</div>');
    if (newM.length) h += '<h2 class="bsec">Booked this month</h2><div class="dl">' + newM.slice().sort(function (a, b) { return String(b.created).localeCompare(String(a.created)); }).slice(0, 12).map(function (x) { return fnRow(x, 'booked ' + labelShort(x.created)); }).join('') + '</div>';
    if (bl.length) h += '<h2 class="bsec">Group room blocks · next 90 nights</h2>' + drillRows(bl.slice(0, 20).map(function (x) {
      return { l: labelShort(x.date), v: x.blocks, s: fmtInt(x.sold) + ' rooms sold that night · ' + fmtPct(x.sold / LET * 100, 0) + ' full', go: 'n:' + x.date, cls: 'c1' };
    }), fmtInt) + (bl.length > 20 ? '<div class="foot-note">' + (bl.length - 20) + ' more nights with blocks.</div>' : '');
    if (canc.length) h += '<h2 class="bsec">Released or cancelled</h2><div class="dl">' + canc.slice(0, 10).map(function (x) { return fnRow(x, esc(x.status || 'Cancelled')); }).join('') + '</div>';
    return h + '<div class="foot-note">Functions from Guestline, pulled ' + sinceTxt(C.pulledAt) + ' (05:40, 11:40 and 16:40), covering 30 days back to six months ahead. Group blocks are rooms held for groups and not yet taken up, from the 06:00 A&amp;F. Values net of VAT. Guestline marks a released provisional hold as cancelled, so that list includes both.</div>';
  }
  function salesDrill(k) {
    var C = cnbReady(); if (!C) return '';
    var ym = S.today.slice(0, 7);
    if (k === 'ahead') return drillHead('Functions booked ahead', 'Next six months, net of VAT') + '<div class="dl">' + (C.ahead || []).map(function (x) { return fnRow(x); }).join('') + '</div>';
    if (k === 'new') { var l = (C.ahead || []).concat(C.held || []).filter(function (x) { return (x.created || '').slice(0, 7) === ym; });
      return drillHead('Booked this month', fmtGBP(sumNet(l)) + ' net') + '<div class="dl">' + l.map(function (x) { return fnRow(x, 'booked ' + labelShort(x.created)); }).join('') + '</div>'; }
    if (k === 'canc') { var c = (C.cancelledList || []).filter(function (x) { return x.date >= S.today; });
      return drillHead('Released or cancelled', 'Future dates') + '<div class="dl">' + c.map(function (x) { return fnRow(x); }).join('') + '</div>'; }
    if (k === 'blocks') { var bl = blockNights(S.today, 90);
      return drillHead('Group room blocks', 'Rooms held for groups, next 90 nights') + drillRows(bl.map(function (x) { return { l: labelShort(x.date), v: x.blocks, s: fmtInt(x.sold) + ' sold', go: 'n:' + x.date, cls: 'c1' }; }), fmtInt); }
    return '';
  }

  /* hosbizSpa (ClubRight AI connection) still feeds the Performance spa tab with money taken by plan. */
  function loadSpa() {
    if (S._spaLoading) return; S._spaLoading = true;
    authGet(BASE + 'hosbizSpa').then(function (j) { S.spa = j && j.ok ? j : { error: (j && j.error) || 'The spa figures couldn’t be loaded.' }; S._spaAt = Date.now(); })
      .catch(function (e) { S.spa = { error: e && e.auth ? 'Sign in again to see the spa.' : 'The spa figures couldn’t be loaded. Check your signal and try again.' }; S._spaAt = Date.now(); })
      .then(function () { S._spaLoading = false; if (S.view === 'perf' || S.view === 'gm') paint(); });
  }
  /* ================= v16 · SPA from the ClubRight dashboard data ================= */
  function loadCrd() {
    if (S._crdLoading) return; S._crdLoading = true;
    fetch('/clubright/data.json?t=' + Date.now(), { cache: 'no-store' }).then(function (r) { if (!r.ok) throw new Error('http'); return r.json(); })
      .then(function (j) { S.crd = j && j.kpi ? j : { error: 'The spa figures are empty.' }; S._crdAt = Date.now(); })
      .catch(function () { S.crd = { error: 'The spa figures couldn’t be loaded. Check your signal and try again.' }; S._crdAt = Date.now(); })
      .then(function () { S._crdLoading = false; if (['spa', 'gm', 'perf', 'viz', 'report'].indexOf(S.view) >= 0) paint(); });
  }
  function crdReady() { if (!S.crd || Date.now() - (S._crdAt || 0) > 10 * 60000) loadCrd(); return S.crd && !S.crd.error ? S.crd : null; }
  function barsOf(list, f, fmt, cls, sub) {
    var mx = Math.max.apply(null, list.map(f).concat([1]));
    return '<div class="card">' + list.map(function (x) { return '<div class="brow"><div class="bt"><span>' + esc(x[0]) + (sub ? ' <small class="sub2">' + sub(x) + '</small>' : '') + '</span><b>' + (fmt || fmtInt)(f(x)) + '</b></div>' + bar(f(x), mx, cls || 'c3') + '</div>'; }).join('') + '</div>';
  }
  function viewSpa() {
    var c = crdReady();
    if (!c) return S.crd && S.crd.error ? '<div class="note warn">' + esc(S.crd.error) + '</div><button type="button" class="live-btn" id="spa-refresh">Try again</button>' : '<div class="empty"><span class="spin dark"></span> &nbsp;Reading ClubRight…</div>';
    var k = c.kpi || {}, v = c.visits || {}, net = (k.newMonth || 0) - (k.leftMonth || 0);
    var h = '<div class="hero"><div class="hl">Active members</div><div class="rev">' + fmtInt(k.activeMembers) + '</div><div class="sub">' + fmtInt(k.activeMemberships) + ' active memberships · ' + fmtGBP(k.recurringCurrent) + ' recurring income this month</div></div>';
    h += '<div class="stats">' + kpiStat(k.inClub || 0, 'In the club now', 'navy') + kpiStat(k.doorToday || 0, 'Door check-ins today', '') + kpiStat(k.newToday || 0, 'Joined today', k.newToday ? 'green' : '') + '</div>';
    h += '<h2 class="bsec">This month</h2><div class="grid2">' +
      kpi('New members', fmtInt(k.newMonth), fmtInt(k.leftMonth) + ' left · net ' + (net >= 0 ? '+' : '') + net) +
      kpi('Recurring income', fmtGBP(k.recurringCurrent), 'last month ' + fmtGBP(k.recurringPrevious) + ' ' + pctTxt(k.recurringCurrent, k.recurringPrevious)) +
      kpi('Expected next month', fmtGBP(k.nextMonthExpected), fmtInt(k.nextMonthMemberships) + ' memberships due to pay') +
      kpi('Overdue', fmtInt(k.overdueCount), k.overdueCount ? fmtGBP(k.overdueAmount) + ' owed' : 'nobody owes anything') +
      kpi('Failed payments', fmtInt(k.failed92), 'last 92 days') +
      kpi('Till today', fmtGBP2(k.tillToday), 'spa till takings') + '</div>';
    h += '<h2 class="bsec">Member health</h2><div class="grid2">' +
      kpi('Red alert', fmtInt(k.redAlert), 'memberships ClubRight flags as at risk') + kpi('Amber alert', fmtInt(k.amberAlert), 'starting to slip') +
      kpi('Sleeping', fmtInt(k.sleeping), 'not been in for a while') + kpi('Frozen', fmtInt(k.frozen), 'paused memberships') + '</div>';
    h += '<h2 class="bsec">Visits · last 30 days</h2><div class="grid2">' +
      kpi('Visits', fmtInt(v.total), fmtInt(v.unique) + ' different members') +
      kpi('Come back again', v.returningPct != null ? v.returningPct + '%' : '–', 'of members who visited') +
      kpi('Busiest', esc(v.busiestDay || '–'), 'peak hour ' + esc(v.peakHour || '–')) +
      kpi('Check-ins', fmtInt(v.door) + ' door', fmtInt(v.staff) + ' by staff · ' + fmtInt(v.classVisits) + ' for classes') + '</div>';
    if (v.firstCheckIn) h += '<div class="bs2" style="margin:0 4px 8px">Door check-ins are recorded from ' + labelShort(v.firstCheckIn) + '. Average first visit ' + esc(v.avgFirstIn || '–') + ', last ' + esc(v.avgLastIn || '–') + '.</div>';
    if ((c.daily || []).length) h += '<h2 class="bsec">Visits by day</h2>' + barsOf(c.daily, function (x) { return (x[1] || 0) + (x[2] || 0); }, fmtInt, 'c1', function (x) { return x[2] ? x[2] + ' to classes' : ''; });
    if ((c.hours || []).length) h += '<h2 class="bsec">Visits by hour</h2>' + barsOf(c.hours.map(function (x) { return [x[0] + ':00', x[1], x[2]]; }), function (x) { return (x[1] || 0) + (x[2] || 0); }, fmtInt, 'c3', function (x) { return x[1] + ' weekday · ' + x[2] + ' weekend'; });
    if ((c.bands || []).length) h += '<h2 class="bsec">Time of day</h2>' + barsOf(c.bands, function (x) { return x[1]; }, fmtInt, 'c1', function (x) { return x[2] + ' members'; });
    if ((c.freq || []).length) h += '<h2 class="bsec">How often members came</h2>' + barsOf(c.freq, function (x) { return x[1]; }, fmtInt, 'c4');
    if ((c.plans || []).length) h += '<h2 class="bsec">Memberships by plan</h2>' + barsOf(c.plans, function (x) { return x[1]; }, fmtInt, 'c1', function (x) { return x[2] + ' memberships'; });
    if ((c.methods || []).length) h += '<h2 class="bsec">How members pay</h2>' + barsOf(c.methods, function (x) { return x[1]; }, fmtInt, 'c3', function (x) { return x[2] + ' members' + (x[3] ? ' · ' + x[3] + ' with a mandate' : ''); });
    if ((c.forecast || []).length) h += '<h2 class="bsec">Membership income, next six months</h2>' + drillRows(c.forecast.map(function (x) { return { l: esc(x[0]), v: (x[1] || 0) + (x[2] || 0), s: fmtGBP(x[1]) + ' paid · ' + fmtGBP(x[2]) + ' to collect', cls: 'c1' }; }), fmtGBP);
    if ((c.util || []).length) h += '<h2 class="bsec">Classes · how full, last 90 days</h2>' + barsOf(c.util, function (x) { return x[1]; }, function (n) { return Math.round(n) + '%'; }, 'c3', function (x) { return esc(x[2]) + ' places'; });
    if ((c.tt || []).length) h += '<h2 class="bsec">Timetable · next two weeks</h2><div class="dl">' + c.tt.map(function (x) {
      return '<div class="dr"><div class="dt"><span>' + esc(x[1]) + '</span><b>' + fmtInt(x[4]) + ' booked</b></div><div class="ds">' + esc(x[0]) + ' · ' + esc(x[3]) + ' · ' + esc(x[2]) + ' · ' + fmtInt(x[5]) + ' places left</div></div>';
    }).join('') + '</div>';
    if ((c.load || []).length) h += '<h2 class="bsec">Classes per instructor</h2>' + barsOf(c.load, function (x) { return x[1]; }, fmtInt, 'c1');
    if ((c.growth || []).length) h += '<h2 class="bsec">Joined and left by month</h2>' + drillRows(c.growth.map(function (x) { return { l: esc(x[0]), v: x[1] - x[2], s: x[1] + ' joined · ' + x[2] + ' left', cls: x[1] >= x[2] ? 'c3' : 'c4' }; }), function (n) { return (n >= 0 ? '+' : '') + n; });
    if ((c.sources || []).length) h += '<h2 class="bsec">Where new contacts came from · 12 months</h2>' + barsOf(c.sources, function (x) { return x[1]; }, fmtInt, 'c3');
    if ((c.bench || []).length) h += '<h2 class="bsec">Against similar clubs</h2><div class="dl">' + c.bench.map(function (x) {
      return '<div class="dr"><div class="dt"><span>' + esc(x[0]) + '</span><b>' + esc(x[1]) + '</b></div><div class="ds">similar clubs ' + esc(x[2]) + ' · we rank ' + esc(x[3]) + ' percentile</div></div>';
    }).join('') + '</div>';
    return h + '<div class="foot-note">From ClubRight, updated ' + relTime(c.updatedAt) + '. The same figures as the spa dashboard; member names and contact details are never shown here.</div>' +
      '<button type="button" class="ghost" id="spa-refresh">Refresh</button>';
  }

  /* ================= v16 · FINANCE from the 7H accounts, Xero and Guestline ================= */
  function loadScript(src, key, done) {
    if (window[key]) { done(); return; }
    var s = document.createElement('script'); s.src = src + '?t=' + Math.floor(Date.now() / 3600000);
    s.onload = done; s.onerror = done; document.head.appendChild(s);
  }
  function loadXero() {
    if (S._xLoading || S.xero) return; S._xLoading = true;
    loadScript('/business/data/accounts-data.js', 'ACCOUNTS_DATA', function () {
      S.xero = window.ACCOUNTS_DATA || { error: 'The Xero accounts couldn’t be loaded.' }; S._xLoading = false; if (['finance', 'viz', 'report'].indexOf(S.view) >= 0) paint();
    });
  }
  function loadCostsX() {
    if (S._cxLoading || S.costsX) return; S._cxLoading = true;
    loadScript('/business/data/costs-data.js', 'COSTS_DATA', function () {
      S.costsX = window.COSTS_DATA || { rows: [] }; S._cxLoading = false; if (S.view === 'finance') paint();
    });
  }
  var XMON = { january: '01', february: '02', march: '03', april: '04', may: '05', june: '06', july: '07', august: '08', september: '09', october: '10', november: '11', december: '12' };
  function xeroYm(X) { var m = /(\d{1,2})\s+([A-Za-z]+)\s+(\d{4})/.exec((X && X.period) || ''); return m ? m[3] + '-' + XMON[m[2].toLowerCase()] : null; }
  function xsum(list, col) { return (list || []).reduce(function (a, r) { return a + (+r[col] || 0); }, 0); }
  function finMonths() {
    var out = [], A = S.acc && S.acc.months ? S.acc.months : [], X = S.xero && !S.xero.error ? S.xero : null, xm = xeroYm(X);
    A.forEach(function (m) { out.push({ ym: m.meta.id, src: '7h', label: m.meta.period, rev: accLine(m, 'pl', 'TOTAL REVENUE'), profit: accLine(m, 'pl', 'Net Operating Profit'), m: m }); });
    if (X && xm) {
      var s = X.summary || {};
      out.push({ ym: xm, src: 'xero', label: monthLabel(xm), rev: (s.Income || [])[0], profit: (s['Profit (loss)'] || [])[0], x: X });
    }
    var have = {}; out.forEach(function (o) { have[o.ym] = 1; });
    for (var ym = '2026-03'; ym <= S.today.slice(0, 7); ym = shift(ym + '-28', 5).slice(0, 7)) {
      if (have[ym]) continue;
      var a = monthActual(ym), cur = ym === S.today.slice(0, 7);
      out.push({ ym: ym, src: 'gl', label: monthLabel(ym), rev: cur ? monthPosition(ym).total : a.total, closed: cur ? monthPosition(ym).act.total : a.total, profit: null, gl: a, cur: cur });
    }
    return out.sort(function (a, b) { return a.ym < b.ym ? -1 : 1; });
  }
  function finRow(l, a, b, sub, cls) { return '<div class="dr' + (cls ? ' ' + cls : '') + '"><div class="dt"><span>' + l + '</span><b>' + a + '</b></div>' + (b || sub ? '<div class="ds">' + [b, sub].filter(Boolean).join(' · ') + '</div>' : '') + '</div>'; }
  function vsB(a, b) { return ok(a) && ok(b) && b ? 'budget ' + fmtGBP(b) + ' ' + pctTxt(a, b) : ''; }
  function viewFinance() {
    loadAccounts(); loadXero(); loadCostsX();
    if (!S.acc || !S.xero) return '<div class="empty"><span class="spin dark"></span> &nbsp;Reading the accounts…</div>';
    var M = finMonths(), sel = S.finM && M.some(function (m) { return m.ym === S.finM; }) ? S.finM : (M.filter(function (m) { return m.src !== 'gl'; }).pop() || M[M.length - 1]).ym;
    var cur = M.filter(function (m) { return m.ym === sel; })[0];
    var withP = M.filter(function (m) { return ok(m.profit); }), revAll = M.reduce(function (a, m) { return a + (+(m.closed != null ? m.closed : m.rev) || 0); }, 0), profAll = withP.reduce(function (a, m) { return a + m.profit; }, 0);
    var h = '<div class="grid2">' +
      kpi('Revenue since March', fmtGBP(revAll), 'taken so far: accounts, then Guestline closed days') +
      kpi('Profit in the accounts', '<span class="' + (profAll < 0 ? 'dn' : 'up') + '">' + fmtGBP(profAll) + '</span>', monthLabel(withP[0] ? withP[0].ym : '') + ' to ' + monthLabel(withP.length ? withP[withP.length - 1].ym : '')) + '</div>';
    var mx = Math.max.apply(null, M.map(function (m) { return Math.abs(+m.rev || 0); }).concat([1]));
    h += '<h2 class="bsec">Month by month</h2><div class="card">' + M.map(function (m) {
      var src = m.src === '7h' ? '7H accounts' : m.src === 'xero' ? 'Xero' : m.cur ? 'Guestline, closed and on the books' : 'Guestline revenue only';
      return '<div class="brow tap' + (m.ym === sel ? ' sel' : '') + '" role="button" tabindex="0" data-finm="' + m.ym + '"><div class="bt"><span>' + monthLabel(m.ym) + ' <small class="sub2">' + src + (ok(m.profit) ? ' · profit <span class="' + (m.profit < 0 ? 'dn' : 'up') + '">' + fmtGBP(m.profit) + '</span>' : '') + '</small></span><b>' + fmtGBP(m.rev) + '</b></div>' + bar(+m.rev || 0, mx, m.src === 'gl' ? 'c3' : 'c1') + '</div>';
    }).join('') + '</div>';
    h += '<h2 class="bsec">' + monthLabel(sel) + ' in detail</h2>';
    if (cur.src === '7h') {
      var a = cur.m, L = function (l, k) { return accLine(a, 'pl', l, k); };
      h += '<div class="dl">' +
        finRow('Total revenue', fmtGBP(L('TOTAL REVENUE')), vsB(L('TOTAL REVENUE'), L('TOTAL REVENUE', 'mb'))) +
        finRow('Rooms', fmtGBP(L('Rooms - Revenue')), vsB(L('Rooms - Revenue'), L('Rooms - Revenue', 'mb')), '', 'sub') +
        finRow('Food and beverage', fmtGBP(L('F & B - Revenue')), vsB(L('F & B - Revenue'), L('F & B - Revenue', 'mb')), '', 'sub') +
        (ok(L('Leisure - Revenue')) ? finRow('Leisure', fmtGBP(L('Leisure - Revenue')), vsB(L('Leisure - Revenue'), L('Leisure - Revenue', 'mb')), '', 'sub') : '') +
        finRow('Department costs', fmtGBP(L('TOTAL DEPT COSTS')), vsB(L('TOTAL DEPT COSTS'), L('TOTAL DEPT COSTS', 'mb'))) +
        finRow('Gross operating income', fmtGBP(L('GROSS OPERATING INCOME')), vsB(L('GROSS OPERATING INCOME'), L('GROSS OPERATING INCOME', 'mb'))) +
        finRow('Overheads (admin, sales, utilities, repairs)', fmtGBP(L('TOTAL UNDISTRIBUTED EXPENSES')), 'admin ' + fmtGBP(L('A & G')) + ' · sales ' + fmtGBP(L('S & M')) + ' · utilities ' + fmtGBP(L('Utilities')) + ' · repairs ' + fmtGBP(L('R & M'))) +
        finRow('Gross operating profit', fmtGBP(L('GROSS OPERATING PROFIT')), vsB(L('GROSS OPERATING PROFIT'), L('GROSS OPERATING PROFIT', 'mb'))) +
        finRow('EBITDA', fmtGBP(L('EBITDA')), vsB(L('EBITDA'), L('EBITDA', 'mb'))) +
        finRow('<b>Net operating profit</b>', '<span class="' + (L('Net Operating Profit') < 0 ? 'dn' : 'up') + '">' + fmtGBP(L('Net Operating Profit')) + '</span>', vsB(L('Net Operating Profit'), L('Net Operating Profit', 'mb')), ok(L('Net Operating Profit % Sales')) ? fmtPct(L('Net Operating Profit % Sales') * 100, 0) + ' of sales' : '') +
        finRow('Payroll', fmtGBP(L('Total Manning')), ok(L('Total Payroll % Sales')) ? fmtPct(L('Total Payroll % Sales') * 100, 0) + ' of sales' : '') + '</div>';
      var st = [['Occupancy', L('Occupancy'), function (v) { return fmtPct(v <= 1 ? v * 100 : v, 1); }], ['ADR', L('Average Daily Rate'), fmtGBP2], ['RevPAR', L('REVPAR'), fmtGBP2], ['TRevPAR', L('TREVPAR'), fmtGBP2]].filter(function (x) { return ok(x[1]); });
      if (st.length) h += '<div class="grid2">' + st.map(function (x) { return kpi(x[0], x[2](x[1]), 'from the accounts'); }).join('') + '</div>';
      h += '<div class="grid2">' + kpi('Revenue, year to date', fmtGBP(L('TOTAL REVENUE', 'ya')), vsB(L('TOTAL REVENUE', 'ya'), L('TOTAL REVENUE', 'yb'))) +
        kpi('Profit, year to date', fmtGBP(L('Net Operating Profit', 'ya')), vsB(L('Net Operating Profit', 'ya'), L('Net Operating Profit', 'yb'))) + '</div>';
      h += '<div class="foot-note">' + esc(a.meta.periodNo || '') + ', financial year to ' + esc(a.meta.ye || '') + ', against ' + esc(a.meta.budgetName || 'budget') + '. Management accounts prepared by 7H.</div>';
    } else if (cur.src === 'xero') {
      var X = cur.x, s = X.summary || {}, P = X.pl || {}, g = function (k, i) { return (s[k] || [])[i || 0]; };
      h += '<div class="dl">' +
        finRow('Income', fmtGBP(g('Income')), 'September ' + fmtGBP(g('Income', 1)) + ' ' + pctTxt(g('Income'), g('Income', 1))) +
        (P['Trading Income'] || []).filter(function (r) { return r[1]; }).map(function (r) { return finRow(esc(r[0]), fmtGBP(r[1]), 'September ' + fmtGBP(r[2]), '', 'sub'); }).join('') +
        finRow('Direct costs', fmtGBP(g('Direct costs')), 'September ' + fmtGBP(g('Direct costs', 1))) +
        (P['Cost of Sales'] || []).filter(function (r) { return r[1]; }).sort(function (a, b) { return b[1] - a[1]; }).map(function (r) { return finRow(esc(r[0]), fmtGBP(r[1]), 'September ' + fmtGBP(r[2]), '', 'sub'); }).join('') +
        finRow('Gross profit', fmtGBP(g('Gross profit (loss)')), ok(g('Gross profit margin (%)')) ? g('Gross profit margin (%)') + '% margin' : '') +
        finRow('Overheads', fmtGBP(g('Expenses')), 'September ' + fmtGBP(g('Expenses', 1))) +
        (P['Operating Expenses'] || []).filter(function (r) { return Math.abs(r[1]) >= 500; }).sort(function (a, b) { return b[1] - a[1]; }).map(function (r) { return finRow(esc(r[0]), fmtGBP(r[1]), 'September ' + fmtGBP(r[2]), '', 'sub'); }).join('') +
        finRow('<b>Profit (loss)</b>', '<span class="' + (g('Profit (loss)') < 0 ? 'dn' : 'up') + '">' + fmtGBP(g('Profit (loss)')) + '</span>', 'September ' + fmtGBP(g('Profit (loss)', 1))) + '</div>';
      h += '<h2 class="bsec">Cash and balances · ' + esc(X.period) + '</h2><div class="grid2">' +
        kpi('Bank balance', fmtGBP(g('Closing bank balance')), 'cash in ' + fmtGBP(g('Cash received')) + ' · out ' + fmtGBP(g('Cash spent'))) +
        kpi('Owed to suppliers', fmtGBP(g('Creditors')), ok(g('Average creditor days')) ? Math.round(g('Average creditor days')) + ' days on average' : '') +
        kpi('Owed to us', fmtGBP(g('Debtors')), X.ar ? X.ar.count + ' accounts' : '') +
        kpi('Short-term cash forecast', fmtGBP(g('Short term cash forecast')), 'Xero’s view of the next weeks') + '</div>';
      if (X.ap && X.ap.buckets) h += '<h2 class="bsec">Supplier bills by age</h2>' + drillRows(X.ap.buckets.map(function (b, i) { return { l: esc(b), v: X.ap.totals[i] || 0, cls: i > 1 ? 'c4' : 'c1' }; }), fmtGBP) +
        ((X.ap.top || []).length ? '<h2 class="bsec">Largest balances owed</h2>' + drillRows(X.ap.top.slice(0, 10).map(function (r) { return { l: esc(r[0]), v: r[1], s: r[2] ? fmtGBP(r[2]) + ' overdue' : 'not overdue', cls: r[2] ? 'c4' : 'c1' }; }), fmtGBP) : '');
      h += '<div class="foot-note">From the Xero management report for the month to ' + esc(X.period) + '. Xero replaced 7H’s accounts from October.</div>';
    } else {
      var gl = cur.cur ? monthPosition(sel) : null, ga = cur.gl;
      h += '<div class="dl">' + finRow('Revenue', fmtGBP(cur.rev), cur.cur ? 'closed ' + fmtGBP(gl.act.total) + ' + on the books ' + fmtGBP(gl.bks.total) : 'closed days, net of VAT') +
        (!cur.cur ? finRow('Rooms', fmtGBP(ga.acc), '', '', 'sub') + finRow('Food and beverage', fmtGBP(ga.fb), '', '', 'sub') + finRow('Other', fmtGBP(ga.oth), '', '', 'sub') : '') + '</div>' +
        '<div class="note">' + monthLabel(sel) + ' isn’t in the accounts yet, so only Guestline revenue is shown. Costs and profit appear once the Xero management report for the month is loaded into HosBUSINESS.</div>';
    }
    var CX = S.costsX && S.costsX.rows ? S.costsX.rows.filter(function (r) { return r.date.slice(0, 7) === sel; }) : [];
    if (CX.length) {
      var byS = {}; CX.forEach(function (r) { var k = r.contact || 'Other'; byS[k] = (byS[k] || 0) + (+r.debit || 0) - (+r.credit || 0); });
      var byA = {}; CX.forEach(function (r) { var k = r.account || 'Other'; byA[k] = (byA[k] || 0) + (+r.debit || 0) - (+r.credit || 0); });
      var top = Object.keys(byS).map(function (k) { return [k, byS[k]]; }).sort(function (a, b) { return b[1] - a[1]; });
      h += '<h2 class="bsec">Supplier spend · ' + monthLabel(sel) + '</h2>' + drillRows(Object.keys(byA).map(function (k) { return { l: esc(k), v: byA[k], cls: 'c1' }; }).sort(function (a, b) { return b.v - a.v; }), fmtGBP) +
        drillRows(top.slice(0, 10).map(function (x) { return { l: esc(x[0]), v: x[1], cls: 'c3' }; }), fmtGBP) +
        '<div class="foot-note">Bar, restaurant and room supplies from Xero, net of VAT: ' + CX.length + ' transactions' + (top.length > 10 ? ', ' + (top.length - 10) + ' more suppliers' : '') + '.</div>';
    }
    return h + '<div class="tools"><button type="button" class="tool" data-host="ask" data-q="Summarise the latest month’s P&amp;L against budget and the biggest cost movements"><b>Ask Host about the accounts</b><span>P&amp;L, costs, suppliers and cash</span><i class="chev">›</i></button></div>';
  }

  /* ================= v16 · ATTENDANCE (HosTIME against the rota) ================= */
  var ATT_LABEL = { on_time: ['On time', 'green'], late: ['Late', 'red'], missed_in: ['Not clocked in', 'amber'], upcoming: ['Not started', 'grey'], in: ['In early', 'green'], unrostered: ['No shift', 'amber'], not_linked: ['No HosTIME code', 'grey'] };
  function loadAttend(day, force) {
    S.att = S.att || {}; if (S.att['_l' + day]) return; S.att['_l' + day] = 1;
    authGet(BASE + 'hosbizAttendance?day=' + day + (force ? '&t=' + Date.now() : '')).then(function (j) { S.att[day] = j && j.ok ? j : { error: (j && j.error) || 'Attendance couldn’t be loaded.' }; S.att['_a' + day] = Date.now(); })
      .catch(function (e) { S.att[day] = { error: e && e.auth ? 'Sign in again to see attendance.' : 'Attendance isn’t switched on yet, or there’s no signal.' }; })
      .then(function () { delete S.att['_l' + day]; if (S.view === 'time' || S.view === 'rota') paint(); });
  }
  function attFor(day) { S.att = S.att || {}; var a = S.att[day]; if (!a || Date.now() - (S.att['_a' + day] || 0) > 3 * 60000) loadAttend(day); return a; }
  function attRow(r) {
    var L = ATT_LABEL[r.status] || [r.status, 'grey'];
    var det = [r.shift, r.inAt ? 'in ' + r.inAt : '', r.outAt ? 'out ' + r.outAt : '', r.status === 'late' ? r.lateMins + ' min late' : '', r.noOut ? 'no clock-out' : '', r.leftEarlyMins ? 'left ' + r.leftEarlyMins + ' min early' : ''].filter(Boolean).join(' · ');
    return '<div class="arow"><span class="an">' + esc(r.name) + '<small>' + esc(r.deptName || '') + ' · ' + esc(det) + '</small></span><span class="pill ' + L[1] + '">' + L[0] + '</span></div>';
  }
  function attendCard(day, compact) {
    var A = attFor(day);
    if (!A) return '<div class="foot-note"><span class="spin dark"></span> &nbsp;Reading HosTIME clock-ins…</div>';
    if (A.error) return '<div class="note">' + esc(A.error) + '</div>';
    var s = A.summary, w = A.week;
    var fromDraft = (A.draftDays || []).indexOf(day) >= 0 ? '<div class="note">Shifts for ' + labelShort(day) + ' come from the heads of department’s draft rotas, which nobody has approved yet. Approve them in Rota approval to make them live.</div>' : '';
    var noRota = s.rostered === 0 ? '<div class="note warn">There are no shifts in the live rota for ' + labelShort(day) + ', so clock-ins can’t be checked against anyone’s shift' + (s.unrostered ? ': the ' + s.unrostered + ' people who clocked in show as “No shift”' : '') + '. Publish this week’s rota from the main menu’s Weekly Rota (or approve the HOD rotas) and this fills in straight away.</div>' : '';
    var h = fromDraft + noRota + '<div class="stats">' + kpiStat(s.onTime, 'On time', 'green', 'att:on') + kpiStat(s.late, 'Late', s.late ? 'red' : '', 'att:late') + kpiStat(s.missedIn, 'Not clocked in', s.missedIn ? 'amber' : '', 'att:missed') + '</div>';
    h += '<div class="bs2" style="margin:0 4px 10px">' + (s.due ? fmtPct(s.onTimePct, 0) + ' on time of ' + s.due + ' shifts started' : 'No shifts have started yet') + (s.late ? ' · average ' + s.avgLate + ' min late' : '') + (s.noOut ? ' · ' + s.noOut + ' didn’t clock out' : '') + (s.unrostered ? ' · ' + s.unrostered + ' clocked in with no shift' : '') + (s.upcoming ? ' · ' + s.upcoming + ' still to start' : '') + '.</div>';
    if (compact) return '<div class="card"><div class="gh tap" role="button" tabindex="0" data-go="time"><b>Clock-ins · ' + labelShort(day) + '</b><span>Attendance <i class="chev">›</i></span></div>' + h +
      (A.rows.filter(function (r) { return r.status === 'late' || r.status === 'missed_in'; }).slice(0, 6).map(attRow).join('') || '<div class="bs2">Nobody late or missing.</div>') + '</div>';
    var order = { late: 0, missed_in: 1, unrostered: 2, not_linked: 3, on_time: 4, in: 5, upcoming: 6 };
    h += '<h2 class="bsec">Everyone rostered · ' + labelShort(day) + '</h2><div class="card">' + (A.rows.length ? A.rows.slice().sort(function (a, b) { return (order[a.status] - order[b.status]) || String(a.start).localeCompare(String(b.start)); }).map(attRow).join('') : '<div class="bs2">Nobody rostered.</div>') + '</div>';
    if ((A.byDept || []).length) h += '<h2 class="bsec">By department</h2>' + drillRows(A.byDept.map(function (d) { return { l: esc(d.name), v: d.rostered, s: d.onTime + ' on time · ' + d.late + ' late · ' + d.missedIn + ' not in', cls: d.late ? 'c4' : 'c3' }; }), fmtInt);
    h += '<h2 class="bsec">Last seven days</h2><div class="grid2">' + kpi('On time', fmtPct(w.onTimePct, 0), w.onTime + ' of ' + w.due + ' shifts') + kpi('Lates', fmtInt(w.late), w.late ? 'average ' + w.avgLate + ' min · ' + w.lateMins + ' min in all' : 'none') +
      kpi('Not clocked in', fmtInt(w.missedIn), 'rostered but no clock-in') + kpi('No clock-out', fmtInt(w.noOut), w.unrostered + ' clock-ins with no shift') + '</div>' +
      drillRows(A.days.slice().reverse().map(function (d) { return { l: esc(d.label), v: d.summary.late, s: d.summary.onTime + ' on time · ' + d.summary.missedIn + ' not in · ' + d.summary.rostered + ' rostered', cls: d.summary.late ? 'c4' : 'c3' }; }), function (n) { return n + ' late'; });
    if ((A.repeat || []).length) h += '<h2 class="bsec">Late more than once this week</h2>' + drillRows(A.repeat.map(function (x) { return { l: esc(x.name), v: x.times, s: esc(x.deptName || '') + ' · ' + x.mins + ' min in all', cls: 'c4' }; }), function (n) { return n + ' times'; });
    if ((A.lates || []).length) h += '<h2 class="bsec">Every late this week</h2><div class="dl">' + A.lates.map(function (l) { return '<div class="dr"><div class="dt"><span>' + esc(l.name) + '</span><b class="dn">' + l.lateMins + ' min</b></div><div class="ds">' + esc(l.label) + ' · ' + esc(l.deptName || '') + ' · shift ' + esc(l.shift) + ' · in ' + esc(l.inAt) + '</div></div>'; }).join('') + '</div>';
    if ((A.notLinked || []).length) h += '<div class="note">' + A.notLinked.length + ' rostered ' + (A.notLinked.length === 1 ? 'person has' : 'people have') + ' no HosTIME code, so their clock-ins can’t be matched: ' + A.notLinked.slice(0, 8).map(esc).join(', ') + (A.notLinked.length > 8 ? '…' : '') + '.</div>';
    return h + '<div class="foot-note">HosTIME clock-ins against the live rota, read ' + relTime(A.at) + '. Up to 5 minutes after the start counts as on time.</div>';
  }
  function viewTime() {
    var day = S.attDay || S.today;
    var h = '<div class="daynav"><button type="button" id="at-prev" aria-label="Previous day">‹</button><div><b>' + labelDay(day) + '</b><small>' + (day === S.today ? 'Today' : '<a href="#" id="at-today">Back to today</a>') + '</small></div><button type="button" id="at-next" aria-label="Next day"' + (day >= S.today ? ' disabled' : '') + '>›</button></div>';
    return h + attendCard(day, false);
  }
  function attDrill(k) {
    var day = S.view === 'rota' && window.HB && HB.rotaDay ? HB.rotaDay() : (S.attDay || S.today), A = (S.att || {})[day]; if (!A || A.error) return '';
    var st = { on: 'on_time', late: 'late', missed: 'missed_in' }[k];
    return drillHead((ATT_LABEL[st] || [''])[0], labelShort(day)) + '<div class="card">' + (A.rows.filter(function (r) { return r.status === st; }).map(attRow).join('') || '<div class="bs2">Nobody.</div>') + '</div>';
  }

  /* ================= v18 · EVENTS (live Conference & Events from hosfunc_functions) =================
     Same feed and rules as the HOD Daily Report Section 8: functions keyed by bookRef, refreshed daily at 07:15.
     The tile counts PreArrival + Resident functions arriving today to today+14, revenue = totalCostGross. */
  var EV_STATUS = { PreArrival: ['Booked', 'amber'], Resident: ['In house', 'green'], CheckedOut: ['Checked out', 'grey'], Cancelled: ['Cancelled', 'red'] };
  /* Friendly names for Guestline function type codes. Fill these in from the hotel's list; until then the code shows. */
  var EV_TYPES = { WED: 'Wedding', BEC: 'Beech', WOD: 'Woodlands', ALK: 'Alkins', DDR_L: 'Day delegate rate (L)', DDR_W: 'Day delegate rate (W)' };
  /* Rooms: Guestline holds them as codes too (from Natalie, 15 Dec) */
  var EV_ROOMS = { BEC: 'Beech', WOD: 'Woodlands', ALK: 'Alkins' };
  function evRoom(c) { return c ? (EV_ROOMS[c] || c) : '–'; }
  var EV_FILTERS = [['n7', 'Next 7 days'], ['n14', 'Next 14 days'], ['n30', 'Next 30 days'], ['fwd', 'All forward'], ['canc', 'Cancelled']];
  function loadFunc(force) {
    if (S._fnLoading) return; S._fnLoading = true;
    authGet(BASE + 'hosbizFunctions' + (force ? '?t=' + Date.now() : '')).then(function (j) { S.fn = j && j.ok ? j : { error: (j && j.error) || 'Events couldn’t be loaded.' }; S._fnAt = Date.now(); })
      .catch(function (e) { S.fn = { error: e && e.auth ? 'Sign in again to see events.' : 'Events aren’t switched on yet, or there’s no signal.' }; S._fnAt = Date.now(); })
      .then(function () { S._fnLoading = false; if (['events', 'today', 'home'].indexOf(S.view) >= 0) paint(); });
  }
  function fnReady() { if (!S.fn || Date.now() - (S._fnAt || 0) > 5 * 60000) loadFunc(); return S.fn && !S.fn.error ? S.fn : null; }
  function evType(c) { return c ? (EV_TYPES[c] ? EV_TYPES[c] : c) : '–'; }
  function evRange(r) { return r.to && r.to !== r.from ? labelShort(r.from) + ' → ' + labelShort(r.to) : labelShort(r.from); }
  function evPill(s) { var L = EV_STATUS[s] || [s || '–', 'grey']; return '<span class="pill ' + L[1] + '">' + L[0] + '</span>'; }
  function evFilter(rows, k) {
    var t = S.today, live = function (r) { return r.status === 'PreArrival' || r.status === 'Resident'; };
    if (k === 'canc') return rows.filter(function (r) { return r.status === 'Cancelled'; });
    if (k === 'fwd') return rows.filter(function (r) { return live(r) && r.to >= t; });
    var n = k === 'n7' ? 7 : k === 'n30' ? 30 : 14, end = shift(t, n);
    return rows.filter(function (r) { return live(r) && r.from <= end && r.to >= t; });
  }
  function evTile() {
    var F = fnReady();
    if (!F) return S.fn && S.fn.error ? '' : '<div class="ev-tile"><span class="spin dark"></span> &nbsp;Reading events…</div>';
    var x = F.next14;
    return '<button type="button" class="ev-tile" data-go="events"><span class="ev-l">Events · next 14 days</span><span class="ev-n"><b>' + fmtInt(x.count) + '</b> function' + (x.count === 1 ? '' : 's') + '</span><span class="ev-v">' + fmtGBP(x.revenue) + ' <small>forward revenue, inc VAT</small></span>' +
      '<span class="ev-s">' + (x.delegates ? fmtInt(x.delegates) + ' delegates · ' : '') + (F.today ? F.today + ' on today · ' : '') + 'tap for every event <i class="chev">›</i></span></button>';
  }
  function viewEvents() {
    var F = fnReady();
    if (!F) return S.fn && S.fn.error ? '<div class="note warn">' + esc(S.fn.error) + '</div><button type="button" class="live-btn" id="ev-retry">Try again</button>' : '<div class="empty"><span class="spin dark"></span> &nbsp;Reading Conference &amp; Events…</div>';
    var k = S.evF || 'n14', rows = evFilter(F.rows || [], k), tot = rows.reduce(function (a, r) { return a + (r.revenue || 0); }, 0), del = rows.reduce(function (a, r) { return a + (r.delegates || 0); }, 0);
    var lbl = { n7: 'Next 7 days', n14: 'Next 14 days', n30: 'Next 30 days', fwd: 'All forward', canc: 'Cancelled' }[k];
    /* Filters sit at the top and the boxes beneath them follow the filter picked, so a tap visibly changes the screen */
    var h = seg('evf', EV_FILTERS, k);
    h += '<div class="grid2">' + kpi(lbl, fmtInt(rows.length) + ' function' + (rows.length === 1 ? '' : 's'), k === 'canc' ? 'no longer happening' : (F.today && k !== 'canc' ? F.today + ' on today' : 'booked in Guestline')) +
      kpi(k === 'canc' ? 'Value cancelled' : 'Revenue', fmtGBP(tot), 'inc VAT' + (del ? ' · ' + fmtInt(del) + ' delegates' : '')) + '</div>';
    if (!rows.length) return h + '<div class="empty">No functions ' + (k === 'canc' ? 'cancelled' : 'in this period') + '.</div>' + evFoot(F);
    h += '<div class="ev-wrap"><table class="ev-t"><thead><tr><th>Dates</th><th>Type</th><th>Location</th><th>Contact</th><th>Company</th><th>Description</th><th class="r">Delegates</th><th>Status</th><th class="r">Revenue</th></tr></thead><tbody>' +
      rows.map(function (r) {
        return '<tr class="tap" data-drill="ev:' + esc(r.bookRef) + '"><td class="nw">' + evRange(r) + '</td><td>' + esc(evType(r.functionType)) + '</td><td>' + esc(evRoom(r.location)) + '</td><td>' + esc(r.contact || '–') + '</td><td>' + esc(r.company || '–') + '</td><td class="ev-d">' + esc(r.description || '') + '</td><td class="r">' + (r.delegates != null ? fmtInt(r.delegates) : '–') + '</td><td>' + evPill(r.status) + '</td><td class="r nw">' + fmtGBP(r.revenue) + '</td></tr>';
      }).join('') + '</tbody></table></div>';
    h += '<div class="ev-cards">' + rows.map(function (r) {
      return '<button type="button" class="ev-c" data-drill="ev:' + esc(r.bookRef) + '"><span class="ev-c1"><b>' + evRange(r) + '</b>' + evPill(r.status) + '</span>' +
        '<span class="ev-c2">' + esc(r.company || r.contact || '–') + (r.company && r.contact ? ' · ' + esc(r.contact) : '') + '</span>' +
        (r.description ? '<span class="ev-c3">' + esc(r.description) + '</span>' : '') +
        '<span class="ev-c4"><span>' + esc(evType(r.functionType) === evRoom(r.location) ? evRoom(r.location) : evType(r.functionType) + ' · ' + evRoom(r.location)) + (r.delegates != null ? ' · ' + fmtInt(r.delegates) + ' delegates' : '') + '</span><b>' + fmtGBP(r.revenue) + '</b></span></button>';
    }).join('') + '</div>';
    return h + evFoot(F);
  }
  function evFoot(F) {
    return '<div class="foot-note">Live from Guestline (hosfunc_functions), refreshed daily at 07:15' + (F.pulledAt ? ', last pulled ' + sinceTxt(F.pulledAt) : '') + '. Revenue is the booking’s total including VAT. Tap a row for the full booking' + (glFnUrl('X') ? ' and a link into Guestline' : '') + '.</div>';
  }
  /* Guestline deep link: pattern from Firestore hosbiz_meta/config.glFunctionUrl (with {bookRef}), sent by hosbizFunctions; empty until Guestline confirms it. */
  function glFnUrl(ref) { var p = (S.fn && S.fn.glFunctionUrl) || ''; return p && ref ? p.replace(/\{bookRef\}/g, encodeURIComponent(ref)) : null; }
  function evDrill(ref) {
    var F = S.fn || {}, r = (F.rows || []).filter(function (x) { return x.bookRef === ref; })[0];
    if (!r) return '';
    var url = glFnUrl(r.bookRef);
    var stamp = function (iso) { var t = new Date(iso); return isNaN(t) ? '–' : t.toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', timeZone: 'Europe/London' }); };
    return drillHead(esc(r.description || r.company || 'Function'), evRange(r)) + '<div class="ev-dpill">' + evPill(r.status) + '</div>' + detailList([
      ['Type', evType(r.functionType) + (r.functionType && EV_TYPES[r.functionType] ? ' (' + r.functionType + ')' : '')], ['Room', evRoom(r.location)],
      ['Segment', r.segment || '–'], ['Contact', r.contact || '–'], ['Company', r.company || '–'], ['Delegates', r.delegates != null ? fmtInt(r.delegates) : '–'],
      ['Revenue', fmtGBP2(r.revenue) + ' inc VAT · ' + fmtGBP2(r.revenueNet) + ' net'], ['Guestline ref', r.bookRef], ['Last edited in Guestline', r.lastEdited ? stamp(r.lastEdited) : '–']]) +
      (url ? '<a class="primary dbtn" href="' + esc(url) + '" target="_blank" rel="noopener">Open in Guestline</a>' : '<button type="button" class="ghost dbtn" data-copy="' + esc(r.bookRef) + '">Copy ' + esc(r.bookRef) + ' to search Guestline</button>');
  }

  /* ================= v17 · VISUALISE (charts from Host's own data) and REPORT ================= */
  var VZ_MEASURES = {
    rev:     { l: 'Total revenue', kind: 'day', fmt: 'gbp', sum: true },
    acc:     { l: 'Rooms revenue', kind: 'day', fmt: 'gbp', sum: true },
    fb:      { l: 'Food and beverage revenue', kind: 'day', fmt: 'gbp', sum: true },
    occ:     { l: 'Occupancy', kind: 'day', fmt: 'pct' },
    adr:     { l: 'ADR (average room rate)', kind: 'day', fmt: 'gbp2' },
    revpar:  { l: 'RevPAR (per available room)', kind: 'day', fmt: 'gbp2' },
    trevpar: { l: 'TRevPAR (per available room)', kind: 'day', fmt: 'gbp2' },
    trevpor: { l: 'TRevPOR (per occupied room)', kind: 'day', fmt: 'gbp2' },
    rooms:   { l: 'Rooms sold', kind: 'day', fmt: 'int', sum: true },
    sleepers:{ l: 'Sleepers (guests in house)', kind: 'day', fmt: 'int', sum: true },
    m_rev:   { l: 'Revenue by month', kind: 'month', fmt: 'gbp' },
    mix_rev: { l: 'Revenue mix by department', kind: 'mix', fmt: 'gbp' },
    mix_seg: { l: 'Functions booked ahead by segment', kind: 'mix', fmt: 'gbp' },
    mix_plan:{ l: 'Spa members by plan', kind: 'mix', fmt: 'int' },
    mix_pay: { l: 'Spa members by payment method', kind: 'mix', fmt: 'int' }
  };
  var VZ_PERIODS = [['l7', 'Last 7 days'], ['l30', 'Last 30 days'], ['l90', 'Last 90 days'], ['mtd', 'This month'], ['n30', 'Next 30 days']];
  function vzFmt(f) { return f === 'gbp' ? fmtGBP : f === 'gbp2' ? fmtGBP2 : f === 'pct' ? function (v) { return fmtPct(v, 1); } : fmtInt; }
  function vzRange(p) {
    var end = S.latestClosed || shift(S.today, -1);
    if (p === 'l7') return [shift(end, -6), end];
    if (p === 'l90') return [shift(end, -89), end];
    if (p === 'mtd') { var ym = S.today.slice(0, 7); return [ym + '-01', lastDayOf(ym)]; }
    if (p === 'n30') return [S.today, shift(S.today, 29)];
    return [shift(end, -29), end];
  }
  function vzDay(d) {
    var x = S.byDay && S.byDay[d];
    /* closed days: the same Guestline tally as Facts and HosBUSINESS */
    if (x && isClosed(x)) { var t = tally([x]); return { rev: t.total, acc: t.acc, fb: t.fb, rooms: t.rooms, occ: t.rooms / LET * 100, adr: t.rooms ? t.acc / t.rooms : null, revpar: t.acc / LET, trevpar: t.total / LET, trevpor: t.rooms ? t.total / t.rooms : null, sleepers: t.sleepers, fut: false }; }
    var n = nightOf(d), r = afRow(d), fb = null, sl = null;
    if (r) { fb = +r.fbNet || ((+r.foodNet || 0) + (+r.bevNet || 0)); sl = (+r.sleepersAd || 0) + (+r.sleepersCh || 0) + (+r.sleepersIn || 0); }
    else if (x && !isClosed(x)) { var pp = dayParts(x); fb = pp.food + pp.bev; }
    if (!n) return null;
    return { rev: n.total, acc: n.acc, fb: fb, rooms: n.so, occ: n.so / LET * 100, adr: n.so ? n.acc / n.so : null, revpar: n.acc / LET, trevpar: (n.total || 0) / LET, trevpor: n.so ? (n.total || 0) / n.so : null, sleepers: sl, fut: d > (S.latestClosed || shift(S.today, -1)) };
  }
  /* The data behind one chart: { title, sub, kind: 'series'|'mix', points:[{l,v,d,fut}], fmt, note } */
  function vzData(m, p) {
    var M = VZ_MEASURES[m], f = M.fmt;
    if (M.kind === 'day') {
      var rg = vzRange(p), pts = [];
      for (var d = rg[0]; d <= rg[1] && pts.length < 120; d = shift(d, 1)) { var v = vzDay(d); pts.push({ l: labelShort(d), d: d, v: v && ok(v[m]) ? v[m] : null, fut: v ? v.fut : d >= S.today }); }
      var have = pts.filter(function (x) { return ok(x.v); });
      var tot = M.sum ? have.reduce(function (a, x) { return a + x.v; }, 0) : null;
      var avg = have.length ? have.reduce(function (a, x) { return a + x.v; }, 0) / have.length : null;
      var hi = have.slice().sort(function (a, b) { return b.v - a.v; })[0], lo = have.slice().sort(function (a, b) { return a.v - b.v; })[0];
      var fut = pts.some(function (x) { return x.fut; });
      return { title: M.l, sub: labelShort(rg[0]) + ' to ' + labelShort(rg[1]), kind: 'series', points: pts, fmt: f,
        summary: (tot != null ? 'Total ' + vzFmt(f)(tot) + ', ' : '') + 'average ' + vzFmt(f)(avg) + ' a day' + (hi ? '. Highest ' + hi.l + ' (' + vzFmt(f)(hi.v) + ')' : '') + (lo && lo !== hi ? ', lowest ' + lo.l + ' (' + vzFmt(f)(lo.v) + ')' : '') + '.',
        note: fut ? 'Future nights are what is on the books now (06:00 Guestline A&F), shown dashed.' : 'Closed days from Guestline, net of VAT.' };
    }
    if (m === 'm_rev') {
      loadAccounts(); loadXero();
      var ms = S.acc && S.xero ? finMonths() : [];
      return { title: M.l, sub: 'Since March 2026', kind: 'series', bars: true, fmt: f, points: ms.map(function (x) { return { l: MONTHS[+x.ym.slice(5) - 1] + ' ' + x.ym.slice(2, 4), v: x.closed != null ? x.closed : x.rev, fut: !!x.cur }; }),
        summary: ms.length ? 'Revenue by month from the accounts (7H to September, Xero from October), then Guestline closed days.' : 'Loading the accounts…', note: 'This month shows closed days only.' };
    }
    if (m === 'mix_rev') {
      var rg2 = vzRange(p === 'n30' ? 'l30' : p), t = { Rooms: 0, Food: 0, Drinks: 0, Other: 0 };
      for (var d2 = rg2[0]; d2 <= rg2[1] && d2 <= (S.latestClosed || S.today); d2 = shift(d2, 1)) {
        var r = afRow(d2), x2 = S.byDay && S.byDay[d2];
        if (!(x2 && isClosed(x2)) && r && r.source === 'actual') { t.Rooms += +r.accomNet || 0; t.Food += +r.foodNet || 0; t.Drinks += +r.bevNet || 0; t.Other += (+r.otherNet || 0) + (+r.confNet || 0); if (!r.foodNet && !r.bevNet) t.Food += +r.fbNet || 0; }
        else if (x2 && isClosed(x2)) { var q = dayParts(x2); t.Rooms += q.acc; t.Food += q.food; t.Drinks += q.bev; t.Other += q.oth; }
      }
      return { title: M.l, sub: labelShort(rg2[0]) + ' to ' + labelShort(rg2[1] > S.latestClosed ? S.latestClosed : rg2[1]), kind: 'mix', fmt: f, points: Object.keys(t).map(function (k) { return { l: k, v: Math.max(0, t[k]) }; }), note: 'Closed days, net of VAT.' };
    }
    if (m === 'mix_seg') {
      var C = cnbReady(), g = C ? groupBy(C.ahead || [], function (x) { return x.segment; }) : [];
      return { title: M.l, sub: 'Next six months, net of VAT', kind: 'mix', fmt: f, points: g.map(function (x) { return { l: x.name, v: x.net }; }), note: C ? 'Guestline function bookings.' : 'Loading Guestline…' };
    }
    if (m === 'mix_plan' || m === 'mix_pay') {
      var c = crdReady(), rows = c ? (m === 'mix_plan' ? c.plans : c.methods) || [] : [];
      return { title: M.l, sub: 'Brandon Spa today', kind: 'mix', fmt: f, points: rows.map(function (x) { return { l: x[0], v: +x[1] || 0 }; }), note: c ? 'From ClubRight.' : 'Loading ClubRight…' };
    }
    return { title: M.l, kind: 'series', points: [], fmt: f };
  }
  function vzMix(points) {
    var p = points.filter(function (x) { return x.v > 0; }).sort(function (a, b) { return b.v - a.v; });
    if (p.length > 6) { var rest = p.slice(5).reduce(function (a, x) { return a + x.v; }, 0); p = p.slice(0, 5).concat([{ l: 'Other', v: rest }]); }
    return p;
  }
  var VZ_W = 640, VZ_H = 300, VZ_PAD = { l: 78, r: 14, t: 30, b: 40 };
  function vzNice(max) { if (!(max > 0)) return 1; var e = Math.pow(10, Math.floor(Math.log10(max))), n = max / e; return (n <= 1 ? 1 : n <= 2 ? 2 : n <= 2.5 ? 2.5 : n <= 5 ? 5 : 10) * e; }
  function vzAxisFmt(f, v) { if (f === 'pct') return Math.round(v) + '%'; if (f === 'int') return fmtInt(v); return v >= 1000 ? '£' + (v / 1000).toFixed(v >= 10000 ? 0 : 1) + 'k' : '£' + Math.round(v); }
  function vzSeriesSvg(D, asBars, id) {
    var pts = D.points, F = vzFmt(D.fmt), vals = pts.map(function (x) { return ok(x.v) ? x.v : 0; });
    var top = vzNice(Math.max.apply(null, vals.concat([0]))), W = VZ_W - VZ_PAD.l - VZ_PAD.r, H = VZ_H - VZ_PAD.t - VZ_PAD.b, n = pts.length || 1;
    var xAt = function (i) { return VZ_PAD.l + (asBars ? (i + 0.5) * W / n : (n === 1 ? W / 2 : i * W / (n - 1))); };
    var yAt = function (v) { return VZ_PAD.t + H - (v / top) * H; };
    var s = '<svg class="vz-svg" viewBox="0 0 ' + VZ_W + ' ' + VZ_H + '" role="img" aria-label="' + esc(D.title) + '" data-vz="' + id + '">';
    for (var k = 0; k <= 4; k++) { var gv = top * k / 4, gy = yAt(gv); s += '<line class="vz-grid" x1="' + VZ_PAD.l + '" x2="' + (VZ_W - VZ_PAD.r) + '" y1="' + gy + '" y2="' + gy + '"/><text class="vz-tick" x="' + (VZ_PAD.l - 8) + '" y="' + (gy + 4) + '" text-anchor="end">' + vzAxisFmt(D.fmt, gv) + '</text>'; }
    var every = Math.max(1, Math.ceil(n / 5));
    pts.forEach(function (p, i) { if ((i % every === 0 && n - 1 - i >= every * 0.7) || i === n - 1) s += '<text class="vz-tick" x="' + xAt(i) + '" y="' + (VZ_H - 10) + '" text-anchor="' + (i === n - 1 && !asBars ? 'end' : i === 0 && !asBars ? 'start' : 'middle') + '">' + esc(p.l.replace(/^[A-Z][a-z]{2} (?=\d+ [A-Z])/, '')) + '</text>'; });
    if (asBars) {
      var bw = Math.max(3, Math.min(36, W / n - 4));
      pts.forEach(function (p, i) { if (!ok(p.v) || p.v <= 0) return; var y = yAt(p.v), x = xAt(i) - bw / 2, h = VZ_PAD.t + H - y, rr = Math.min(4, bw / 2, h);
        s += '<path class="vz-bar' + (p.fut ? ' fut' : '') + '" d="M' + x + ',' + (y + h) + 'V' + (y + rr) + 'Q' + x + ',' + y + ' ' + (x + rr) + ',' + y + 'H' + (x + bw - rr) + 'Q' + (x + bw) + ',' + y + ' ' + (x + bw) + ',' + (y + rr) + 'V' + (y + h) + 'Z"/>'; });
    } else {
      var past = '', fut = '', lastPast = null;
      pts.forEach(function (p, i) { if (!ok(p.v)) return; var c = xAt(i) + ',' + yAt(p.v); if (!p.fut) { past += (past ? 'L' : 'M') + c; lastPast = c; } else { fut += (fut ? 'L' : 'M' + (lastPast || c) + 'L') + c; } });
      if (past) s += '<path class="vz-line" d="' + past + '"/>';
      if (fut) s += '<path class="vz-line fut" d="' + fut + '"/>';
      var li = -1; pts.forEach(function (p, i) { if (ok(p.v)) li = i; });
      if (li >= 0) s += '<circle class="vz-dot" cx="' + xAt(li) + '" cy="' + yAt(pts[li].v) + '" r="7"/><text class="vz-lab" x="' + Math.min(xAt(li), VZ_W - VZ_PAD.r - 2) + '" y="' + (yAt(pts[li].v) - 14) + '" text-anchor="end">' + F(pts[li].v) + '</text>';
    }
    s += '<line class="vz-cross" x1="0" x2="0" y1="' + VZ_PAD.t + '" y2="' + (VZ_PAD.t + H) + '" style="display:none"/>';
    s += '<rect class="vz-hit" x="' + VZ_PAD.l + '" y="' + VZ_PAD.t + '" width="' + W + '" height="' + H + '" fill="transparent"/></svg>';
    S._vz = S._vz || {}; S._vz[id] = { pts: pts, n: n, bars: asBars, fmt: D.fmt, W: W };
    return s;
  }
  function vzDonutSvg(D, id) {
    var P = vzMix(D.points), tot = P.reduce(function (a, x) { return a + x.v; }, 0), F = vzFmt(D.fmt);
    if (!tot) return '<div class="empty">Nothing to show for this period.</div>';
    var cx = 110, cy = 110, R = 96, r = 58, a0 = -Math.PI / 2, s = '<div class="vz-donut"><svg viewBox="0 0 220 220" role="img" aria-label="' + esc(D.title) + '">';
    P.forEach(function (x, i) {
      var a1 = a0 + x.v / tot * Math.PI * 2, big = a1 - a0 > Math.PI ? 1 : 0;
      if (P.length === 1) { s += '<circle cx="' + cx + '" cy="' + cy + '" r="' + ((R + r) / 2) + '" fill="none" stroke-width="' + (R - r) + '" class="vz-s' + (i + 1) + '-st"/>'; }
      else s += '<path class="vz-slice vz-s' + (i + 1) + '" data-tip="' + esc(x.l) + ': ' + F(x.v) + ' (' + Math.round(x.v / tot * 100) + '%)" d="M' + (cx + R * Math.cos(a0)) + ',' + (cy + R * Math.sin(a0)) + 'A' + R + ',' + R + ' 0 ' + big + ' 1 ' + (cx + R * Math.cos(a1)) + ',' + (cy + R * Math.sin(a1)) + 'L' + (cx + r * Math.cos(a1)) + ',' + (cy + r * Math.sin(a1)) + 'A' + r + ',' + r + ' 0 ' + big + ' 0 ' + (cx + r * Math.cos(a0)) + ',' + (cy + r * Math.sin(a0)) + 'Z"/>';
      a0 = a1;
    });
    s += '<text x="110" y="106" text-anchor="middle" class="vz-ctr">' + F(tot) + '</text><text x="110" y="126" text-anchor="middle" class="vz-ctr2">in total</text></svg><div class="vz-legend">' +
      P.map(function (x, i) { return '<div><i class="vz-s' + (i + 1) + '"></i><span>' + esc(x.l) + '</span><b>' + F(x.v) + '</b><em>' + Math.round(x.v / tot * 100) + '%</em></div>'; }).join('') + '</div></div>';
    D.summary = P.length ? esc(P[0].l) + ' is the largest share at ' + Math.round(P[0].v / tot * 100) + '% (' + F(P[0].v) + ')' + (P[1] ? ', then ' + esc(P[1].l) + ' at ' + Math.round(P[1].v / tot * 100) + '%' : '') + '.' : '';
    return s;
  }
  function vzChart(m, p, t, id) {
    var D = vzData(m, p), kind = D.kind, body;
    if (kind === 'mix' && t === 'pie') body = vzDonutSvg(D, id);
    else if (kind === 'mix') { var P = vzMix(D.points), F = vzFmt(D.fmt); body = P.length ? drillRows(P.map(function (x, i) { return { l: esc(x.l), v: x.v, cls: 'c1' }; }), F) : '<div class="empty">Nothing to show.</div>';
      var tt = P.reduce(function (a, x) { return a + x.v; }, 0); D.summary = P.length ? esc(P[0].l) + ' is the largest at ' + Math.round(P[0].v / tt * 100) + '%.' : ''; }
    else if (!D.points.some(function (x) { return ok(x.v); })) body = '<div class="empty"><span class="spin dark"></span> &nbsp;' + esc(D.summary && /Loading/.test(D.summary) ? 'Loading the accounts…' : 'No figures for this period yet.') + '</div>';
    else body = vzSeriesSvg(D, t === 'bar' || D.bars, id);
    var table = kind === 'mix' ? vzMix(D.points) : D.points;
    return { D: D, html: '<div class="vz-card"><div class="vz-h"><b>' + esc(D.title) + '</b><span>' + esc(D.sub || '') + '</span></div>' + body +
      (D.summary ? '<p class="vz-sum">' + D.summary + '</p>' : '') +
      '<details class="vz-tab"><summary>Show the figures</summary><div class="dl">' + table.map(function (x) { return '<div class="dr"><div class="dt"><span>' + esc(x.l) + (x.fut ? ' <small class="sub2">on the books</small>' : '') + '</span><b>' + (ok(x.v) ? vzFmt(D.fmt)(x.v) : '–') + '</b></div></div>'; }).join('') + '</div></details>' +
      (D.note ? '<div class="foot-note">' + D.note + '</div>' : '') + '</div>' };
  }
  function viewViz() {
    var V = S.vzSel = S.vzSel || { m: 'rev', p: 'l30', t: 'line' }, M = VZ_MEASURES[V.m];
    var types = M.kind === 'mix' ? [['pie', 'Pie'], ['bar', 'Bars']] : [['line', 'Line'], ['bar', 'Bars']];
    if (!types.some(function (x) { return x[0] === V.t; })) V.t = types[0][0];
    var h = '<div class="vz-ctl"><label class="vz-sel"><span>Show</span><select id="vz-m">' + Object.keys(VZ_MEASURES).map(function (k) { return '<option value="' + k + '"' + (k === V.m ? ' selected' : '') + '>' + VZ_MEASURES[k].l + '</option>'; }).join('') + '</select></label>' +
      (M.kind === 'month' || V.m === 'mix_seg' || V.m === 'mix_plan' || V.m === 'mix_pay' ? '' : seg('vzp', VZ_PERIODS.filter(function (x) { return M.kind === 'day' || x[0] !== 'n30'; }), V.p)) + seg('vzt', types, V.t) + '</div>';
    var c = vzChart(V.m, V.p, V.t, 'main');
    h += c.html;
    var n = (S.rep || []).length;
    h += '<div class="vz-actions"><button type="button" class="primary" id="vz-add">Add to report</button><button type="button" class="ghost" id="vz-open"' + (n ? '' : ' disabled') + '>Open report' + (n ? ' (' + n + ')' : '') + '</button></div>';
    h += '<div class="foot-note">Charts are built from the same Guestline, accounts, ClubRight and Guestline function figures as the rest of Host. Add the charts you want to a report, then share it or save it as a PDF.</div>';
    return h;
  }
  function repLoad() { if (S.rep) return S.rep; try { S.rep = JSON.parse(ls('host_report') || '[]') || []; } catch (e) { S.rep = []; } return S.rep; }
  function repSave() { try { ls('host_report', JSON.stringify(S.rep || [])); } catch (e) {} }
  function viewReport() {
    var R = repLoad(), u = me();
    if (!R.length) return '<div class="empty">Your report is empty. Open Visualise, pick a chart and tap “Add to report”.</div><button type="button" class="primary" data-go="viz">Open Visualise</button>';
    var h = '<div class="rep-head"><b>Brandon Hall Hotel &amp; Spa</b><span>Report prepared by ' + esc(u ? u.name : 'Host') + ' · ' + labelDay(S.today) + '</span></div>';
    var sums = [];
    R.forEach(function (x, i) { var c = vzChart(x.m, x.p, x.t, 'r' + i); sums.push(c.D.title + ' (' + (c.D.sub || '') + '): ' + String(c.D.summary || '').replace(/<[^>]+>/g, ''));
      h += '<div class="rep-item">' + c.html + '<button type="button" class="linkbtn rep-del" data-rdel="' + i + '">Remove from report</button></div>'; });
    S._repText = 'Brandon Hall report, ' + labelDay(S.today) + '\n\n' + sums.join('\n\n');
    return h + '<div class="vz-actions no-print"><button type="button" class="primary" id="rep-share">Share</button><button type="button" class="ghost" id="rep-print">Save as PDF or print</button><button type="button" class="ghost" id="rep-clear">Clear report</button></div>' +
      '<div class="foot-note no-print">Share sends the summary as text (WhatsApp, email, Messages). Save as PDF keeps the charts: choose “Save as PDF” in the print screen.</div>';
  }
  function vzTip(svg) {
    var id = svg.getAttribute('data-vz'), st = (S._vz || {})[id]; if (!st) return;
    var wrap = svg.parentNode, tip = document.createElement('div'); tip.className = 'vz-tipbox'; tip.style.display = 'none'; wrap.style.position = 'relative'; wrap.appendChild(tip);
    var cross = svg.querySelector('.vz-cross'), hit = svg.querySelector('.vz-hit'), F = vzFmt(st.fmt);
    function at(ev) {
      var b = svg.getBoundingClientRect(), cx = ((ev.touches ? ev.touches[0].clientX : ev.clientX) - b.left) / b.width * VZ_W;
      var rel = (cx - VZ_PAD.l) / st.W, i = st.bars ? Math.floor(rel * st.n) : Math.round(rel * (st.n - 1)); i = Math.max(0, Math.min(st.n - 1, i));
      var p = st.pts[i]; if (!p) return;
      var x = VZ_PAD.l + (st.bars ? (i + 0.5) * st.W / st.n : (st.n === 1 ? st.W / 2 : i * st.W / (st.n - 1)));
      cross.setAttribute('x1', x); cross.setAttribute('x2', x); cross.style.display = '';
      tip.innerHTML = '<b>' + esc(p.l) + '</b>' + (ok(p.v) ? F(p.v) : 'no figure') + (p.fut ? '<small>on the books</small>' : '');
      tip.style.display = 'block'; var px = x / VZ_W * b.width; tip.style.left = Math.max(4, Math.min(b.width - 130, px - 60)) + 'px'; tip.style.top = '4px';
    }
    function off() { tip.style.display = 'none'; cross.style.display = 'none'; }
    hit.addEventListener('mousemove', at); hit.addEventListener('touchstart', at, { passive: true }); hit.addEventListener('touchmove', at, { passive: true });
    hit.addEventListener('mouseleave', off); hit.addEventListener('touchend', function () { setTimeout(off, 1800); });
  }
  function wireViz() {
    var b;
    Array.prototype.forEach.call(document.querySelectorAll('#main svg[data-vz]'), vzTip);
    Array.prototype.forEach.call(document.querySelectorAll('#main .vz-slice'), function (sl) { sl.addEventListener('click', function () { toast(sl.getAttribute('data-tip')); }); });
    var vm = $('vz-m'); if (vm) vm.addEventListener('change', function () { S.vzSel.m = vm.value; var K = VZ_MEASURES[vm.value].kind; S.vzSel.t = K === 'mix' ? 'pie' : K === 'month' ? 'bar' : 'line'; paint(); });
    segWire('vzp', function (k) { S.vzSel.p = k; paint(); });
    segWire('vzt', function (k) { S.vzSel.t = k; paint(); });
    if ((b = $('vz-add'))) b.addEventListener('click', function () { repLoad().push({ m: S.vzSel.m, p: S.vzSel.p, t: S.vzSel.t }); repSave(); toast('Added to your report'); paint(); });
    if ((b = $('vz-open'))) b.addEventListener('click', function () { setView('report'); });
    Array.prototype.forEach.call(document.querySelectorAll('#main [data-rdel]'), function (x) { x.addEventListener('click', function () { repLoad().splice(+x.getAttribute('data-rdel'), 1); repSave(); paint(); }); });
    if ((b = $('rep-clear'))) b.addEventListener('click', function () { S.rep = []; repSave(); paint(); });
    if ((b = $('rep-print'))) b.addEventListener('click', function () { document.body.classList.add('printing'); setTimeout(function () { window.print(); document.body.classList.remove('printing'); }, 60); });
    if ((b = $('rep-share'))) b.addEventListener('click', function () {
      var t = S._repText || '';
      if (navigator.share) navigator.share({ title: 'Brandon Hall report', text: t }).catch(function () {});
      else if (navigator.clipboard) navigator.clipboard.writeText(t).then(function () { toast('Report copied: paste it into an email or message'); });
    });
  }

  /* ================= v17 · SOCIAL (Facebook page and Instagram, read-only) ================= */
  function loadSocial(force) {
    if (S._socLoading) return; S._socLoading = true;
    authGet(BASE + 'hosbizSocial' + (force ? '?fresh=1' : '')).then(function (j) { S.soc = j && j.ok ? j : { error: (j && j.error) || 'Social couldn’t be loaded.' }; S._socAt = Date.now(); })
      .catch(function (e) { S.soc = { error: e && e.auth ? 'Sign in again to see Social.' : 'Social isn’t switched on yet: the Meta token needs setting and the server update deploying.' }; S._socAt = Date.now(); })
      .then(function () { S._socLoading = false; if (S.view === 'social') paint(); });
  }
  function viewSocial() {
    if (!S.soc || Date.now() - (S._socAt || 0) > 10 * 60000) loadSocial();
    var X = S.soc;
    if (!X) return '<div class="empty"><span class="spin dark"></span> &nbsp;Reading Facebook and Instagram…</div>';
    if (X.error) return '<div class="note warn">' + esc(X.error) + '</div><button type="button" class="live-btn" id="soc-refresh">Try again</button>';
    var fb = X.facebook || {}, ig = X.instagram, f30 = fb.last30 || {}, i30 = ig ? ig.last30 || {} : {};
    var filt = S.socF || 'all', posts = (X.posts || []).filter(function (p) { return filt === 'all' || p.platform === filt; });
    var h = '<div class="grid2">' +
      kpi('Facebook followers', fmtInt(fb.followers), (f30.posts || 0) + ' posts in 30 days · ' + fmtInt(f30.engagement || 0) + ' reactions, comments and shares') +
      (ig ? kpi('Instagram followers', fmtInt(ig.followers), (i30.posts || 0) + ' posts in 30 days · ' + fmtInt(i30.engagement || 0) + ' likes and comments') : kpi('Instagram', '–', 'not linked to the page yet')) +
      kpi('Reach · 30 days', fmtInt((f30.reach || 0) + (i30.reach || 0)), 'people who saw the posts, where Meta reports it') +
      kpi('Posts · 30 days', fmtInt((f30.posts || 0) + (i30.posts || 0)), 'Facebook and Instagram') + '</div>';
    var top = (X.posts || []).filter(function (p) { return p.id === X.top; })[0];
    if (top) h += '<h2 class="bsec">Best post this month</h2>' + socPost(top, true);
    h += seg('socf', [['all', 'All'], ['facebook', 'Facebook'], ['instagram', 'Instagram']], filt);
    h += posts.length ? '<div class="soc-feed">' + posts.map(function (p) { return socPost(p); }).join('') + '</div>' : '<div class="empty">No posts yet.</div>';
    return h + ((X.notes || []).length ? '<div class="note">' + X.notes.map(esc).join('<br>') + '</div>' : '') +
      '<div class="foot-note">From Meta, read-only, updated ' + relTime(X.at) + ' (refreshes every 30 minutes). Tap a post to open it on Facebook or Instagram.</div><button type="button" class="ghost" id="soc-refresh">Refresh now</button>';
  }
  function socPost(p, big) {
    var eng = [p.likes ? fmtInt(p.likes) + (p.platform === 'facebook' ? ' reactions' : ' likes') : '', p.comments ? fmtInt(p.comments) + ' comments' : '', p.shares ? fmtInt(p.shares) + ' shares' : '', p.reach ? fmtInt(p.reach) + ' reached' : ''].filter(Boolean).join(' · ') || 'No engagement yet';
    return '<a class="soc-post' + (big ? ' big' : '') + '" href="' + esc(p.link || '#') + '" target="_blank" rel="noopener">' + (p.image ? '<img src="' + esc(p.image) + '" alt="" loading="lazy">' : '') +
      '<div class="soc-b"><div class="soc-m"><span class="soc-pl ' + p.platform + '">' + (p.platform === 'facebook' ? 'Facebook' : 'Instagram') + '</span><span>' + esc(relTime(p.at)) + '</span></div>' +
      '<p>' + esc((p.text || '').slice(0, big ? 280 : 160)) + ((p.text || '').length > (big ? 280 : 160) ? '…' : '') + '</p><div class="soc-e">' + eng + '</div></div></a>';
  }

  /* ================= CREATE (made by Host) ================= */
  var CREATE_KINDS = [
    ['brochure', 'Brochure', 'Multi-page, with our photos'], ['flyer', 'Flyer', 'A5, ready to print'], ['poster', 'Poster', 'A4, ready to print'],
    ['social', 'Social post', 'Instagram or Facebook'], ['story', 'Story', 'Portrait, for stories'], ['menu', 'Menu', 'Restaurant, festive, events'],
    ['newsletter', 'Newsletter', 'Email to our list'], ['wedding', 'Wedding pack', 'Our wedding photos'], ['canva', 'Canva design', 'Opens in Canva to edit']
  ];
  function viewCreate() {
    return '<div class="lead-card"><b>Tell Host what to make</b><span>Host uses Brandon Hall’s brand, photos and real prices, asks a few questions, then makes it ready to share or download.</span>' +
      '<textarea id="cre-q" rows="3" placeholder="e.g. A brochure for our Christmas party nights, £45 per person"></textarea>' +
      '<button type="button" class="primary" id="cre-go">Create with Host</button></div>' +
      '<h2 class="bsec">Or pick one</h2><div class="cgrid">' + CREATE_KINDS.map(function (c) {
        return '<button type="button" class="ck" data-ck="' + c[0] + '"><b>' + c[1] + '</b><span>' + c[2] + '</span></button>';
      }).join('') + '</div>' +
      '<button type="button" class="live-btn" data-go="brand">Brand resources: logos, guidelines, menus, photos</button>';
  }

  /* ================= BRAND RESOURCES ================= */
  var BRAND = [
    ['Logos', [['Logo, blue', '/assets/marketing/logos/logo-blue-transparent.png', 'PNG, transparent'], ['Logo, gold', '/assets/marketing/logos/logo-gold-transparent.png', 'PNG, transparent'],
      ['Logo, white', '/assets/marketing/logos/logo-white-transparent.png', 'PNG, for dark backgrounds', 'dark'], ['Logo, vector', '/assets/marketing/logos/logo-vector-blue.svg', 'SVG, any size'],
      ['Logo, vector white', '/assets/marketing/logos/logo-vector-white.svg', 'SVG, for dark backgrounds', 'dark']]],
    ['Guidelines', [['Brand guidelines', '/assets/marketing/guidelines/brand-guidelines.pdf', 'PDF · colours, type, logo use', '', '/assets/marketing/thumbs/brand-guidelines.png']]],
    ['Menus', [['All menus 2026', '/fb/menus/brandon-hall-menus-2026.pdf', 'PDF'], ['The Clarendon · From the grill', '/clarendon-from-the-grill.pdf', 'PDF'], ['The Clarendon · Sunday lunch', '/clarendon-sunday-lunch.pdf', 'PDF'],
      ['The Clarendon · Desserts', '/clarendon-desserts.pdf', 'PDF'], ['The Clarendon · Children’s menu', '/clarendon-childrens-menu.pdf', 'PDF'], ['The Bar', '/clarendon-the-bar.pdf', 'PDF']]],
    ['Festive', [['Christmas at Brandon Hall', '/festive-christmas-at-brandon-hall.pdf', 'PDF brochure'], ['Christmas party nights', '/festive-christmas-party-nights.pdf', 'PDF'],
      ['New Year’s Eve dinner', '/festive-new-years-eve-dinner.pdf', 'PDF'], ['Festive afternoon tea', '/festive-afternoon-tea.pdf', 'PDF']]],
    ['Sales and marketing', [['Wedding presentation', '/assets/marketing/wedding-presentation.html', 'Web page', '', '/assets/marketing/thumbs/wedding-presentation.jpg'],
      ['Agent rate card', '/assets/marketing/ratecards/agent-rates-50.pdf', 'PDF', '', '/assets/marketing/thumbs/agent-rates-50.png'],
      ['Match day accommodation', '/assets/marketing/posters/match-day-accommodation.pdf', 'PDF poster', '', '/assets/marketing/thumbs/match-day-accommodation.png'],
      ['TripAdvisor poster', '/assets/marketing/posters/tripadvisor-poster.pdf', 'PDF poster', '', '/assets/marketing/thumbs/tripadvisor-poster.png'],
      ['Business cards', '/assets/marketing/posters/business-cards.pdf', 'PDF', '', '/assets/marketing/thumbs/business-cards.png'],
      ['Spa drinks poster', '/assets/marketing/posters/spa-poster-drinks.png', 'PNG', '', '/assets/marketing/posters/spa-poster-drinks.png']]]
  ];
  var HOTEL_PICS = ['exterior-front', 'exterior-dusk', 'exterior-lawn', 'terrace', 'reception', 'restaurant', 'bar-lounge', 'pool', 'suite-bay', 'bedroom-teal', 'bedroom-yellow'];
  var brandTab = 'files';
  function viewBrand() {
    var h = seg('brseg', [['files', 'Files'], ['photos', 'Photos']], brandTab);
    if (brandTab === 'photos') {
      if (!S.photos) { loadPhotos(); return h + '<div class="empty"><span class="spin dark"></span> &nbsp;Loading the photo library…</div>'; }
      var cats = [{ label: 'The hotel', images: HOTEL_PICS.map(function (k) { return { t: 'assets/hotel/' + k + '.png', f: 'assets/hotel/' + k + '.png', alt: k.replace(/-/g, ' ') }; }) }]
        .concat(S.photos.lib || [])
        .concat([{ label: 'Weddings', images: Array.apply(null, Array(10)).map(function (_, i) { return { t: 'assets/weddings/wedding-0' + i + '.jpg', f: 'assets/weddings/wedding-0' + i + '.jpg', alt: 'Wedding ' + (i + 1) }; }) }]);
      cats.forEach(function (c) {
        h += '<h2 class="bsec">' + esc(c.label) + ' <small class="sub2">' + c.images.length + '</small></h2><div class="pgrid">' + c.images.map(function (im) {
          return '<a href="/' + esc(im.f) + '" target="_blank" rel="noopener" class="ph"><img loading="lazy" src="/' + esc(im.t) + '" alt="' + esc(im.alt) + '"></a>';
        }).join('') + '</div>';
      });
      return h + '<div class="foot-note">Tap a photo to open it full size, then save or share it. Ask Host to use any of these in a design.</div>';
    }
    BRAND.forEach(function (g) {
      h += '<h2 class="bsec">' + g[0] + '</h2><div class="card list">' + g[1].map(function (x) {
        var th = x[4] ? '<img loading="lazy" src="' + x[4] + '" alt="">' : /\.(png|svg)$/i.test(x[1]) ? '<img loading="lazy" src="' + x[1] + '" alt="">' : '<span class="ft">' + (x[1].split('.').pop().toUpperCase()) + '</span>';
        return '<a class="res" href="' + x[1] + '" target="_blank" rel="noopener"><span class="rth' + (x[3] === 'dark' ? ' dark' : '') + '">' + th + '</span><span class="rtx"><b>' + esc(x[0]) + '</b><small>' + esc(x[2]) + '</small></span><i class="chev">›</i></a>';
      }).join('') + '</div>';
    });
    return h + '<div class="foot-note">The same files HosPRO and Host use. Brand colours: navy #1a2b47 and gold #bb9979.</div>';
  }
  function loadPhotos() {
    if (S._photosLoading) return; S._photosLoading = true;
    fetch('/photos-data.js', { cache: 'no-store' }).then(function (r) { return r.ok ? r.text() : ''; }).then(function (t) {
      var lib = [];
      try { var a = t.indexOf('[', t.indexOf('HP_PHOTO_LIB =')), b = t.lastIndexOf('];'); if (a >= 0 && b > a) lib = JSON.parse(t.slice(a, b + 1)); } catch (e) { lib = []; }
      S.photos = { lib: lib };
    }).catch(function () { S.photos = { lib: [] }; }).then(function () { S._photosLoading = false; if (S.view === 'brand') paint(); });
  }

  /* ================= v11 · PACE, COMP SET, FRONT DESK LIVE =================
     One server call (hosbizHotel) reads the same Guestline/Rezlynx snapshots HosBUSINESS uses:
     pick up = this morning's 06:00 rows against yesterday's and last week's, channels = hourly Guestline
     bookings, arrivals = the 15-minute live Guestline pull, comp set = Host's latest market check. */
  function loadHotel(force) {
    if (S._hotelLoading) return; S._hotelLoading = true;
    authGet(BASE + 'hosbizHotel' + (force ? '?fresh=1' : '')).then(function (j) { S.hotel = j && j.ok ? j : { error: (j && j.error) || 'The hotel figures couldn’t be loaded.' }; S._hotelAt = Date.now(); })
      .catch(function (e) { S.hotel = { error: e && e.auth ? 'Sign in again to see these figures.' : 'The hotel figures couldn’t be loaded. Check your signal and try again.' }; })
      .then(function () { S._hotelLoading = false; if (['pace', 'comp', 'desk', 'perf', 'gm'].indexOf(S.view) >= 0) paint(); });
  }
  function hotelReady() {
    if (!S.hotel || Date.now() - (S._hotelAt || 0) > 5 * 60000) loadHotel();
    if (!S.hotel) return '<div class="empty"><span class="spin dark"></span> &nbsp;Reading Guestline…</div>';
    if (S.hotel.error) return '<div class="note warn">' + esc(S.hotel.error) + '</div><button type="button" class="live-btn" id="hotel-retry">Try again</button>';
    return '';
  }
  function signed(n, f) { return !ok(n) ? '–' : (n > 0 ? '+' : n < 0 ? '−' : '') + (f || fmtInt)(Math.abs(n)); }
  function sinceTxt(iso) { if (!iso) return ''; var t = new Date(iso); return isNaN(t) ? '' : t.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', timeZone: 'Europe/London' }); }

  function viewPace() {
    var w = hotelReady(); if (w) return w;
    var H = S.hotel, tab = S.paceTab || 'day', p = H.pickup && H.pickup[tab];
    var h = seg('paceseg', [['day', 'Since yesterday'], ['week', 'Since last week']], tab);
    if (!p) return h + '<div class="note">There’s no ' + (tab === 'day' ? 'yesterday' : 'last week') + ' snapshot to compare with yet.</div>';
    h += '<div class="grid2">' +
      kpi('Rooms picked up', '<span class="' + (p.rooms < 0 ? 'dn' : 'up') + '">' + signed(p.rooms) + '</span>', fmtInt(p.gained) + ' gained · ' + fmtInt(p.lost) + ' lost') +
      kpi('Room revenue', '<span class="' + (p.revenue < 0 ? 'dn' : 'up') + '">' + signed(p.revenue, fmtGBP) + '</span>', 'net of VAT, all nights ahead') +
      '</div>';
    h += '<div class="foot-note">This morning’s 06:00 Guestline snapshot against ' + (p.asOf ? labelShort(p.asOf) + '’s' : 'the earlier one') + ', across the next ' + p.nights + ' nights. Same figures as HosBUSINESS.</div>';
    var list = p.byNight.slice().sort(function (a, b) { return a.date < b.date ? -1 : 1; });
    h += '<h2 class="bsec">Nights that moved</h2>';
    h += list.length ? drillRows(list.slice(0, 40).map(function (n) {
      return { l: labelShort(n.date), v: n.rooms, tag: n.date === S.today ? 'Tonight' : '', go: 'n:' + n.date, cls: n.rooms < 0 ? 'c4' : 'c3',
        s: 'now ' + fmtInt(n.now) + ' rooms (was ' + fmtInt(n.was) + ') · ' + signed(n.revenue, fmtGBP) };
    }), function (v) { return signed(v); }) + (list.length > 40 ? '<div class="foot-note">' + (list.length - 40) + ' more nights further out.</div>' : '')
      : '<div class="note">No night has changed.</div>';
    var C = H.channels || {};
    if (C.list && C.list.length) {
      h += '<h2 class="bsec">Channel mix · next 30 nights</h2>' + drillRows(C.list.map(function (c) {
        return { l: esc(c.name), v: c.rooms, s: fmtPct(c.share * 100, 0) + ' of rooms · ' + fmtGBP(c.net) + ' net' + (c.adr ? ' · ' + fmtGBP2(c.adr) + ' a room' : ''), cls: 'c1' };
      }), fmtInt) + '<div class="foot-note">' + fmtInt(C.total.rooms) + ' room nights, ' + fmtGBP(C.total.net) + ' net, from Guestline bookings' + (C.builtAt ? ', updated ' + sinceTxt(C.builtAt) : '') + '. Group blocks are not in this split.</div>';
    }
    return h;
  }

  function viewComp() {
    var w = hotelReady(); if (w) return w;
    var M = S.hotel.market, t = (S.hotel.nights || [])[0];
    if (!M) return '<div class="note">Host hasn’t checked the rival hotels yet today. It checks at 06:40, 11:40 and 17:40.</div>' + compButtons();
    var st = M.stance || {}, net = t && t.adr ? t.adr : null, our = ok(net) ? net * 1.2 : null, gap = ok(our) && M.median != null ? our - M.median : null, h = '';   /* rivals advertise with VAT, so ours is shown with VAT too */
    /* where we sit: our rate against the middle of theirs, in one line */
    h += '<div class="lead-card"><b>' + (gap == null ? 'Rivals’ cheapest rates: £' + M.low + ' to £' + M.high : 'We are ' + fmtGBP(Math.abs(gap)) + (gap >= 0 ? ' above' : ' below') + ' the middle rival rate tonight') + '</b>' +
      '<span>' + (ok(our) ? 'Our average room rate tonight is ' + fmtGBP2(our) + ' with VAT (' + fmtGBP2(net) + ' net, ' + fmtInt(t.rooms) + ' rooms booked); the middle of the rivals’ cheapest ' + esc(M.basis || 'room only') + ' rates is ' + fmtGBP(M.median) + ', with the range £' + M.low + ' to £' + M.high + '.' : '') +
      (M.summary ? ' ' + esc(M.summary) : '') + '</span></div>';
    /* one ranked list, with us in it */
    var list = M.comps.map(function (c, i) { return { l: esc(c.name), v: c.leadIn, s: esc(c.signal) + (c.roomOnly === false && M.basis === 'room only' ? ' <em class="tg">not room only</em>' : ''), go: 'cs:' + i, cls: M.median != null && c.leadIn < M.median ? 'c4' : 'c1' }; });
    if (ok(our)) list.push({ l: '<b>Brandon Hall</b>', v: Math.round(our), s: 'our average rate tonight with VAT (' + fmtGBP2(net) + ' net) · ' + fmtInt(t.rooms) + ' rooms', go: 'n:' + t.date, cls: 'c3', tag: 'Us' });
    list.sort(function (a, b) { return a.v - b.v; });
    h += '<h2 class="bsec">Cheapest advertised rate, lowest first</h2>' + drillRows(list, function (v) { return '£' + fmtInt(v); });
    if (M.actions && M.actions.length) h += '<h2 class="bsec">What Host suggests</h2><div class="dl">' + M.actions.map(function (a) {
      return '<div class="dr"><div class="dt"><span>' + esc(a.title) + '</span><b class="' + (a.priority === 'high' ? 'dn' : '') + '">' + esc(a.priority || '') + '</b></div><div class="ds">' + esc(a.detail) + '</div></div>';
    }).join('') + '</div>';
    if (M.events && M.events.length) h += '<h2 class="bsec">Local events that bring demand</h2><div class="dl">' + M.events.map(function (e) {
      return '<div class="dr"><div class="dt"><span>' + esc(e.name) + '</span><b>' + esc(e.date || '') + '</b></div><div class="ds">' + esc(e.where || '') + (e.impact ? ' · ' + esc(e.impact) : '') + '</div></div>';
    }).join('') + '</div>';
    return h + compButtons() + '<div class="foot-note">Checked ' + esc(M.slot || '') + ' ' + labelShort(M.date) + (M.runAt ? ', ' + sinceTxt(M.runAt) : '') + (st.label ? '. Host’s view: ' + esc(st.label) : '') + '. Each rival’s cheapest advertised rate for any night, found on the web, not a night-by-night rate shop; tap a hotel for its offers. Night-by-night rates will come from Lighthouse once its API is switched on.</div>';
  }
  function compButtons() {
    return '<div class="tools"><button type="button" class="tool" data-host="comp"><b>Check live rates</b><span>Host shops the comp set for any nights</span></button>' +
      '<button type="button" class="tool" data-host="ask" data-q="How are we positioned against the comp set for the next 14 nights?"><b>Ask about positioning</b><span>Host compares our rates with theirs</span></button></div>';
  }
  function compDrill(i) {
    var c = ((S.hotel && S.hotel.market) || {}).comps; c = c && c[+i]; if (!c) return '';
    return '<h2>' + esc(c.name) + '</h2>' + detailList([['Lowest advertised', '£' + c.leadIn], ['Basis', c.basis]]) +
      '<p class="dnote">' + esc(c.signal) + '</p>' +
      (c.offers.length ? '<h3>Offers seen</h3><div class="dl">' + c.offers.map(function (o) {
        return '<div class="dr"><div class="dt"><span>' + esc(o.name) + '</span>' + (o.url && /^https:\/\//.test(o.url) ? '<a href="' + esc(o.url) + '" target="_blank" rel="noopener">Open</a>' : '') + '</div><div class="ds">' + esc(o.detail) + '</div></div>';
      }).join('') + '</div>' : '');
  }

  /* Front desk live, shown above the HosDesk shift notes. */
  function deskLive() {
    var w = hotelReady(); if (w) return w;
    var D = S.hotel.desk || {}, a = D.arrivals;
    return '<div class="lcard"><div class="lc-h"><b>Front desk live</b><span>' + (D.liveAt ? 'Guestline · ' + sinceTxt(D.liveAt) : 'Guestline') + '</span></div><div class="grid3">' +
      kpi('Arriving', a ? fmtInt(a.rooms) : '–', a ? fmtInt(a.adults) + ' adults' + (a.children ? ', ' + a.children + ' children' : '') : 'no live pull today') +
      kpi('Checking out', D.departures != null ? fmtInt(D.departures) : '–', 'worked out') +
      kpi('Staying tonight', D.staying != null ? fmtInt(D.staying) : '–', D.occ != null ? fmtPct(D.occ * 100, 0) + (D.blocks ? ' · ' + D.blocks + ' in groups' : '') : '', D.staying != null ? 'n:' + S.today : '') +
      '</div>' + (D.guests ? '<div class="foot-note">' + fmtInt(D.guests) + ' guests sleeping tonight. Check-outs are last night’s rooms plus arrivals less tonight’s rooms.</div>' : '') + '</div>';
  }

  /* ================= v13 · PERFORMANCE (nine tabs) =================
     Every money figure comes from the same places as the rest of the app, so the tabs agree with Biz:
     closed days = glData (tally), the rest of the month = monthPosition (06:00 A&F when it has landed),
     forward nights = the A&F rows. hosbizPerf adds what only the server can see: each morning's forecast
     for that day, rostered payroll, HosSALES month totals and the targets. Management accounts
     (/pl/data, published monthly) give costs, budgets and margins for closed months. */
  var PT = [['rev', 'Revenue'], ['fb', 'F&amp;B'], ['fwd', 'Forward'], ['pay', 'Payroll'], ['evt', 'Events'], ['spa', 'Spa'], ['fin', 'Finance'], ['year', 'Year'], ['alerts', 'Alerts']];
  var T_DEF = { monthlyRevenue: 250000, months: {}, foodPerSleeper: 17, bevPerSleeper: 8, fbPerSleeper: 25, payrollPct: 32, lowOccPct: 50, cancelRooms: 5,
    eventsMonthly: null, spaMonthly: null, annual2027: 3000000, hkMinsPerRoom: 30, breakfastPerServer: 25 };
  function TG() { return (S.perf && S.perf.targets) || T_DEF; }
  function monthTarget(ym) { var t = TG(); return t.months && ok(t.months[ym]) ? +t.months[ym] : +t.monthlyRevenue; }
  function loadPerf(force) {
    if (S._perfLoading) return; S._perfLoading = true;
    authGet(BASE + 'hosbizPerf' + (force ? '?fresh=1' : '')).then(function (j) { S.perf = j && j.ok ? j : { error: (j && j.error) || 'The performance figures couldn’t be loaded.' }; S._perfAt = Date.now(); })
      .catch(function (e) { S.perf = { error: e && e.auth ? 'Sign in again to see these figures.' : 'Performance figures aren’t switched on yet, or there’s no signal.' }; })
      .then(function () { S._perfLoading = false; if (S.view === 'perf' || S.view === 'gm') paint(); });
  }
  function loadAccounts() {
    if (S._accLoading || S.acc) return; S._accLoading = true;
    fetch('/pl/data/index.json', { cache: 'no-cache' }).then(function (r) { return r.json(); }).then(function (ix) {
      return Promise.all((ix.months || []).map(function (m) { return fetch('/pl/data/' + m.id + '.json', { cache: 'no-cache' }).then(function (r) { return r.json(); }).catch(function () { return null; }); }))
        .then(function (list) { S.acc = { index: ix, months: list.filter(Boolean) }; });
    }).catch(function () { S.acc = { error: 'Management accounts couldn’t be loaded.' }; })
      .then(function () { S._accLoading = false; if (['perf', 'gm', 'finance', 'viz', 'report'].indexOf(S.view) >= 0) paint(); });
  }
  function accLine(m, sect, label, key) {
    var rows = sect === 'pl' ? m.pl : sect === 'payroll' ? m.payroll : (m.depts || {})[sect] || [];
    for (var i = 0; i < rows.length; i++) if (rows[i].label === label) return rows[i][key || 'ma'];
    return null;
  }
  function pctTxt(a, b) { if (!ok(a) || !ok(b) || !b) return ''; var v = (a - b) / Math.abs(b) * 100; return '<span class="' + (v >= 0 ? 'up' : 'dn') + '">' + (v >= 0 ? '+' : '−') + Math.abs(v).toFixed(1) + '%</span>'; }
  function vsTarget(v, t, money) { if (!ok(v) || !ok(t)) return ''; var good = v >= t; return '<span class="' + (good ? 'up' : 'dn') + '">' + (good ? '▲ ' : '▼ ') + (money ? fmtGBP2(Math.abs(v - t)) : fmtPct(Math.abs(v - t), 1)) + (good ? ' above' : ' below') + '</span> target ' + (money ? fmtGBP2(t) : fmtPct(t, 0)); }
  /* A closed month from the A&F rows (the same rows HosBUSINESS and the accounts agree with); glData if the rows aren't there. */
  function monthActual(m, uptoDay) {
    var last = uptoDay ? m + '-' + pad(Math.min(uptoDay, daysInMonth(m))) : lastDayOf(m), o = { total: 0, acc: 0, fb: 0, oth: 0, n: 0 };
    ((S.af && S.af.rows) || []).forEach(function (r) {
      var d = r.date || r.d; if (!d || d < m + '-01' || d > last || r.source !== 'actual' || d > S.latestClosed) return;
      o.total += rowTotal(r) || 0; o.acc += +r.accomNet || 0; o.fb += +r.fbNet || 0; o.oth += (+r.otherNet || 0) + (+r.confNet || 0); o.n++;
    });
    if (o.n) return o;
    var t = tally(closedIn(m + '-01', last)); return { total: t.total, acc: t.acc, fb: t.fb, oth: t.oth, n: t.nights };
  }
  function lastDayOf(ym) { return ym + '-' + pad(daysInMonth(ym)); }
  function na(title, why) { return '<div class="nacard"><b>' + title + '</b><span>' + why + '</span></div>'; }
  function ptLink(tab, label) { return '<button type="button" class="linkbtn" data-drill="pt:' + tab + '">' + label + '</button>'; }

  function viewPerf() {
    if (!S.perf || Date.now() - (S._perfAt || 0) > 5 * 60000) loadPerf();
    if (!S.hotel || Date.now() - (S._hotelAt || 0) > 5 * 60000) loadHotel();
    var tab = S.perfTab || 'rev', h = seg('perftab', PT, tab);
    h += '<div class="perf-tools"><button type="button" class="linkbtn" id="perf-targets">Targets</button></div>';
    if (!S.data || !S.latestClosed) return h + '<div class="empty"><span class="spin dark"></span> &nbsp;Reading Guestline…</div>';
    if (S.perf && S.perf.error) h += '<div class="note warn">' + esc(S.perf.error) + ' Figures from Guestline still show; targets use £' + fmtInt(T_DEF.monthlyRevenue) + ' a month.</div>';
    var f = { rev: pRev, fb: pFB, fwd: pFwd, pay: pPay, evt: pEvt, spa: pSpa, fin: pFin, year: pYear, alerts: pAlerts }[tab];
    return h + f();
  }

  /* ---- 1 · Revenue performance ---- */
  function pRev() {
    var ym = S.today.slice(0, 7), mp = monthPosition(ym), tgt = monthTarget(ym), gap = tgt - mp.total;
    var left = 0; for (var c = S.today; c <= lastDayOf(ym); c = shift(c, 1)) left++;
    var h = '<div class="grid2">' +
      kpi('Month to date', fmtGBP(mp.act.total), fmtInt(mp.act.rooms) + ' rooms · ' + mp.act.nights + ' nights closed', 'mclosed') +
      kpi('Full-month forecast', fmtGBP(mp.total), 'closed ' + fmtGBP(mp.act.total) + ' + on books ' + fmtGBP(mp.bks.total), 'mtotal') +
      kpi('Monthly target', fmtGBP(tgt), monthLabel(ym) + ' · tap to change', 'tgt') +
      kpi(gap > 0 ? 'Short of target' : 'Ahead of target', '<span class="' + (gap > 0 ? 'dn' : 'up') + '">' + fmtGBP(Math.abs(gap)) + '</span>', fmtPct(mp.total / tgt * 100, 0) + ' of target on the books') +
      '</div>';
    h += '<div class="lcard">' + progress([[mp.act.total, 'c1', 'Closed'], [mp.bks.total, 'c3', 'On books'], [Math.max(0, gap), 'gap', 'Still to find']], tgt) +
      (gap > 0 ? '<div class="pnote">To reach ' + fmtGBP(tgt) + ' the hotel needs another <b>' + fmtGBP(gap / Math.max(1, left)) + ' a day</b> on top of what is booked, for the ' + left + ' days left including today.</div>'
        : '<div class="pnote">The month is ' + fmtGBP(-gap) + ' ahead of target on what is closed and booked.</div>') + '</div>';
    var P = S.perf && !S.perf.error ? S.perf : null, fc = P ? P.forecast || {} : {};
    var y = S.latestClosed, ya = tally([S.byDay[y]]).total, yf = fc[y] ? fc[y].t : null;
    h += '<h2 class="bsec">' + labelShort(y) + ' · actual against that morning’s forecast</h2><div class="grid2">' +
      kpi('Actual', fmtGBP(ya), 'closed in Guestline', 'd:' + y) +
      kpi('Forecast at 06:00', ok(yf) ? fmtGBP(yf) : '–', ok(yf) ? pctTxt(ya, yf) + ' variance' : (P ? 'no snapshot that morning' : 'loading…')) + '</div>';
    var days = S.closedDays.filter(function (d) { return d.slice(0, 7) === ym; }).reverse();
    if (days.length) h += '<h2 class="bsec">Each day this month</h2><div class="dl">' + days.map(function (d) {
      var a = tally([S.byDay[d]]).total, fv = fc[d] ? fc[d].t : null;
      return '<div class="dr tap" data-drill="d:' + d + '"><div class="dt"><span>' + labelShort(d) + '</span><b>' + fmtGBP(a) + '</b></div><div class="ds">' +
        (ok(fv) ? 'forecast ' + fmtGBP(fv) + ' · ' + pctTxt(a, fv) : 'no 06:00 forecast kept for this day') + '</div></div>';
    }).join('') + '</div>';
    var pu = S.hotel && S.hotel.pickup && S.hotel.pickup.day;
    h += '<h2 class="bsec">Pick up since yesterday</h2><div class="grid2">' +
      kpi('Room nights', pu ? '<span class="' + (pu.rooms < 0 ? 'dn' : 'up') + '">' + signed(pu.rooms) + '</span>' : '–', pu ? fmtInt(pu.gained) + ' gained · ' + fmtInt(pu.lost) + ' lost' : 'loading…', 'go:pace') +
      kpi('Room revenue', pu ? '<span class="' + (pu.revenue < 0 ? 'dn' : 'up') + '">' + signed(pu.revenue, fmtGBP) + '</span>' : '–', 'net, all nights ahead', 'go:pace') + '</div>';
    var pm = shiftMonth(ym, -1), pmT = monthActual(pm), dd = +y.slice(8, 10), pmSame = monthActual(pm, dd);
    h += '<h2 class="bsec">Against ' + monthLabel(pm) + '</h2><div class="grid2">' +
      kpi(monthLabel(pm) + ' total', fmtGBP(pmT.total), 'this month’s forecast ' + pctTxt(mp.total, pmT.total)) +
      kpi('Same days last month', fmtGBP(pmSame.total), '1–' + dd + ' ' + MONTHS[+pm.slice(5, 7) - 1] + ' · this month ' + pctTxt(mp.act.total, pmSame.total)) + '</div>';
    return h;
  }
  function progress(parts, max) {
    var tot = Math.max(max, parts.reduce(function (a, p) { return a + Math.max(0, p[0]); }, 0)) || 1;
    return '<div class="pbar">' + parts.map(function (p) { return '<span class="' + p[1] + '" style="width:' + (Math.max(0, p[0]) / tot * 100).toFixed(1) + '%"></span>'; }).join('') + '</div>' +
      '<div class="pleg">' + parts.map(function (p) { return '<span><i class="' + p[1] + '"></i>' + p[2] + ' ' + fmtGBP(p[0]) + '</span>'; }).join('') + '</div>';
  }

  /* ---- 2 · Food and beverage ---- */
  function pFB() {
    var per = S.perfFb || 'mtd', y = S.latestClosed, ym = y.slice(0, 7), from, to;
    if (per === 'y') { from = to = y; } else if (per === 'lm') { var pm = shiftMonth(S.today.slice(0, 7), -1); from = pm + '-01'; to = lastDayOf(pm); } else { from = ym + '-01'; to = y; }
    var t = tally(closedIn(from, to)), T = TG(), sl = t.sleepers || 0;
    var h = seg('perffb', [['y', 'Yesterday'], ['mtd', 'Month to date'], ['lm', 'Last month']], per);
    if (!t.nights) return h + '<div class="empty">No closed days in this range.</div>';
    var fps = sl ? t.food / sl : null, bps = sl ? t.bev / sl : null, tps = sl ? t.fb / sl : null;
    h += '<div class="grid2">' +
      kpi('Food per sleeper', fmtGBP2(fps), vsTarget(fps, T.foodPerSleeper, true)) +
      kpi('Drinks per sleeper', fmtGBP2(bps), vsTarget(bps, T.bevPerSleeper, true)) +
      kpi('F&amp;B per sleeper', fmtGBP2(tps), vsTarget(tps, T.fbPerSleeper, true)) +
      kpi('F&amp;B per occupied room', fmtGBP2(t.rooms ? t.fb / t.rooms : null), fmtInt(t.rooms) + ' rooms · ' + fmtInt(sl) + ' sleepers') +
      kpi('Food revenue', fmtGBP(t.food), labelShort(from) + (from !== to ? ' – ' + labelShort(to) : ''), 'tab:sum') +
      kpi('Drinks revenue', fmtGBP(t.bev), 'net of VAT', 'tab:sum') +
      kpi('F&amp;B share of revenue', fmtPct(t.total ? t.fb / t.total * 100 : null, 1), fmtGBP(t.fb) + ' of ' + fmtGBP(t.total)) +
      '</div>';
    if (per !== 'y') {
      var dl = closedIn(from, to).map(function (x) { return x.d; }).reverse();
      h += '<h2 class="bsec">F&amp;B per sleeper each day · target ' + fmtGBP2(T.fbPerSleeper) + '</h2><div class="dl">' + dl.map(function (d) {
        var u = tally([S.byDay[d]]), v = u.sleepers ? u.fb / u.sleepers : null;
        return '<div class="dr tap" data-drill="d:' + d + '"><div class="dt"><span>' + labelShort(d) + '</span><b class="' + (ok(v) && v < T.fbPerSleeper ? 'dn' : 'up') + '">' + fmtGBP2(v) + '</b></div>' +
          '<div class="ds">food ' + fmtGBP2(u.sleepers ? u.food / u.sleepers : null) + ' · drinks ' + fmtGBP2(u.sleepers ? u.bev / u.sleepers : null) + ' · ' + fmtInt(u.sleepers) + ' sleepers</div></div>';
      }).join('') + '</div>';
    }
    if (!S.covers) loadCovers();
    var cv = S.covers && S.covers.daily ? S.covers.daily.filter(function (x) { return x.date >= from && x.date <= to; }) : null;
    if (cv && cv.length) {
      var c = { b: 0, l: 0, d: 0, rev: 0, dRev: 0 };
      cv.forEach(function (x) { c.b += x.breakfast.covers; c.l += x.lunch.covers; c.d += x.dinner.covers; c.rev += x.breakfast.revenue + x.lunch.revenue + x.dinner.revenue; c.dRev += x.dinner.revenue; });
      var n = c.b + c.l + c.d;
      h += '<h2 class="bsec">Restaurant covers</h2><div class="grid2">' +
        kpi('Covers', fmtInt(n), 'breakfast ' + c.b + ' · lunch ' + c.l + ' · dinner ' + c.d, 'tab:cov') +
        kpi('Average food spend', fmtGBP2(n ? c.rev / n : null), 'dinner ' + fmtGBP2(c.d ? c.dRev / c.d : null) + ' a cover', 'tab:cov') +
        kpi('Dinner covers to sleepers', fmtPct(sl ? c.d / sl * 100 : null, 0), 'residents and non-residents together') +
        kpi('Breakfasts to sleepers', fmtPct(sl ? c.b / sl * 100 : null, 0), 'priced breakfasts at the till') + '</div>' +
        '<div class="foot-note">The tills don’t mark which diners are staying, so the share of residents dining is shown as dinner covers against sleepers.</div>';
    }
    loadAccounts();
    var A = S.acc && S.acc.months && S.acc.months.length ? S.acc.months[S.acc.months.length - 1] : null;
    if (A) {
      var fc = accLine(A, 'F&B', 'Food COS % Revenue'), bc = accLine(A, 'F&B', 'Beverage COS % Revenue'), fbm = accLine(A, 'F&B', 'Food COS % Revenue', 'mb');
      h += '<h2 class="bsec">Gross profit · ' + esc(A.meta.period) + ' accounts</h2><div class="grid2">' +
        kpi('Food gross profit', fmtPct(ok(fc) ? (1 - fc) * 100 : null, 0), 'budget ' + fmtPct(ok(fbm) ? (1 - fbm) * 100 : null, 0)) +
        kpi('Drinks gross profit', fmtPct(ok(bc) ? (1 - bc) * 100 : null, 0), 'cost of drinks ' + fmtGBP(accLine(A, 'F&B', 'Cost of Beverage Sales'))) + '</div>' +
        '<div class="foot-note">From the latest published management accounts. The accounts’ drinks cost is far below what Xero shows was bought, so treat the drinks margin as provisional (see HosBUSINESS Profitability).</div>';
    }
    return h;
  }

  /* ---- 3 · Forward bookings and occupancy ---- */
  function fwdNights(n) {
    var out = [], rows = {}; ((S.perf && S.perf.rows) || []).forEach(function (r) { rows[r.date] = r; });
    for (var i = 0; i < n; i++) {
      var d = shift(S.today, i), x = nightOf(d), a = afRow(d) || {}, pr = rows[d] || {};
      out.push({ date: d, rooms: x ? x.so : 0, total: x ? x.total || 0 : 0, acc: +a.accomNet || (x ? x.acc : 0), fb: +a.fbNet || 0, oth: +a.otherNet || 0, sleepers: pr.sleepers, blocks: pr.blocks, roos: pr.roos });
    }
    return out;
  }
  function pFwd() {
    var T = TG(), n30 = fwdNights(30), n7 = n30.slice(0, 7);
    var occ = function (l) { var r = l.reduce(function (a, x) { return a + x.rooms; }, 0); return { rooms: r, occ: r / (LET * l.length) * 100 }; };
    var o7 = occ(n7), o30 = occ(n30), D = S.hotel && S.hotel.desk;
    var h = '<div class="grid2">' +
      kpi('Next 7 nights', fmtPct(o7.occ, 0), fmtInt(o7.rooms) + ' room nights booked') +
      kpi('Next 30 nights', fmtPct(o30.occ, 0), fmtInt(o30.rooms) + ' room nights booked') +
      kpi('Arriving today', D && D.arrivals ? fmtInt(D.arrivals.rooms) : '–', D && D.departures != null ? fmtInt(D.departures) + ' checking out (worked out)' : 'live from Guestline', 'go:desk') +
      kpi('Staying tonight', fmtInt(n30[0].rooms), n30[0].sleepers ? fmtInt(n30[0].sleepers) + ' sleepers' : '', 'n:' + S.today) + '</div>';
    var tot = n30.reduce(function (a, x) { a.acc += x.acc; a.fb += x.fb; a.oth += x.oth; a.t += x.total; return a; }, { acc: 0, fb: 0, oth: 0, t: 0 });
    h += '<h2 class="bsec">Forward revenue by department · next 30 nights</h2>' + drillRows([
      { l: 'Rooms', v: tot.acc, cls: 'c1' }, { l: 'Food and drink', v: tot.fb, cls: 'c3' }, { l: 'Other', v: tot.oth, cls: 'c2' }, { l: '<b>Total on the books</b>', v: tot.t, cls: 'c1' }]);
    var pu = S.hotel && S.hotel.pickup && S.hotel.pickup.day;
    h += '<h2 class="bsec">Changes since yesterday</h2><div class="grid2">' +
      kpi('Rooms cancelled or reduced', pu ? '<span class="' + (pu.lost >= T.cancelRooms ? 'dn' : '') + '">' + fmtInt(pu.lost) + '</span>' : '–', 'room nights lost across all dates', 'go:pace') +
      kpi('Group block pick up', pu ? signed(pu.blocks || 0) : '–', 'group rooms gained or released', 'go:pace') + '</div>' +
      '<div class="foot-note">Cancellations are rooms that dropped off between yesterday’s and today’s 06:00 snapshots. Guestline’s API doesn’t give amendments as a list, so changes of dates show as a loss on one night and a gain on another.</div>';
    var low = n30.filter(function (x) { return x.rooms / LET * 100 < T.lowOccPct; });
    h += '<h2 class="bsec">Low occupancy · under ' + T.lowOccPct + '% in the next 30 nights</h2>' + (low.length ? drillRows(low.map(function (x) {
      return { l: labelShort(x.date), v: x.rooms, s: fmtPct(x.rooms / LET * 100, 0) + ' · ' + fmtInt(LET - x.rooms) + ' rooms to sell · ' + fmtGBP(x.total) + ' on the books', go: 'n:' + x.date, cls: 'c4' };
    }), fmtInt) + '<div class="tools"><button type="button" class="tool" data-host="ask" data-q="Suggest a promotion to fill our low occupancy dates in the next 30 nights"><b>Ask Host for a promotion</b><span>Ideas for these dates</span></button></div>'
      : '<div class="note">No night in the next 30 is below ' + T.lowOccPct + '%.</div>');
    h += '<h2 class="bsec">Night by night · next 14</h2><div class="dl">' + n30.slice(0, 14).map(function (x) {
      return '<div class="dr tap" data-drill="n:' + x.date + '"><div class="dt"><span>' + labelShort(x.date) + '</span><b>' + fmtInt(x.rooms) + ' rooms</b></div>' + bar(x.rooms, LET, x.rooms / LET * 100 < T.lowOccPct ? 'c4' : 'c1') +
        '<div class="ds">' + fmtPct(x.rooms / LET * 100, 0) + (x.sleepers ? ' · ' + fmtInt(x.sleepers) + ' sleepers' : '') + (x.blocks ? ' · ' + x.blocks + ' in groups' : '') + ' · ' + fmtGBP(x.total) + '</div></div>';
    }).join('') + '</div><div class="foot-note">Arrivals and check-outs for later dates aren’t in the Guestline feed yet; today’s come from the live arrivals pull.</div>';
    return h;
  }

  /* ---- 4 · Payroll and productivity ---- */
  function pPay() {
    var P = S.perf; if (!P || P.error) return P && P.error ? '' : '<div class="empty"><span class="spin dark"></span> &nbsp;Reading the rota…</div>';
    var T = TG(), y = S.latestClosed, ym = S.today.slice(0, 7), days = P.payroll.days;
    var mtd = days.filter(function (d) { return d.date <= y && d.date.slice(0, 7) === ym; });
    var cost = mtd.reduce(function (a, d) { return a + d.cost; }, 0), rev = tally(closedIn(ym + '-01', y)), pct = rev.total ? cost / rev.total * 100 : null;
    var hk = 0; mtd.forEach(function (d) { d.depts.forEach(function (x) { if (x.dept === 'housekeeping') hk += x.cost; }); });
    var tday = days.filter(function (d) { return d.date === S.today; })[0];
    var h = '<div class="grid2">' +
      kpi('Payroll today', tday ? fmtGBP(tday.cost) : '–', tday ? fmtInt(tday.people) + ' people · ' + tday.hours + ' hours rostered' : '', 'go:rota') +
      kpi('Payroll month to date', fmtGBP(cost), 'rostered, 1st to ' + labelShort(y)) +
      kpi('Payroll % of revenue', '<span class="' + (ok(pct) && pct > T.payrollPct ? 'dn' : 'up') + '">' + fmtPct(pct, 1) + '</span>', 'target ' + T.payrollPct + '% · revenue ' + fmtGBP(rev.total)) +
      kpi('Housekeeping per occupied room', fmtGBP2(rev.rooms ? hk / rev.rooms : null), fmtGBP(hk) + ' over ' + fmtInt(rev.rooms) + ' rooms') + '</div>';
    if (tday && tday.depts.length) h += '<h2 class="bsec">Today by department</h2>' + drillRows(tday.depts.map(function (x) { return { l: esc(x.name), v: x.cost, s: x.people + ' people · ' + x.hours + ' hours', cls: 'c3' }; }));
    h += '<h2 class="bsec">Recommended against rostered · next 7 days</h2><div class="dl">' + days.filter(function (d) { return d.date >= S.today; }).slice(0, 7).map(function (d) {
      var pd = shift(d.date, -1), nt = nightOf(pd), rooms = nt ? nt.so : (S.byDay[pd] ? +S.byDay[pd].so || 0 : 0), rows = {}; (P.rows || []).forEach(function (r) { rows[r.date] = r; });
      var sl = (rows[pd] || {}).sleepers || (S.byDay[pd] ? +S.byDay[pd].sl || null : null), hkRec = rooms * T.hkMinsPerRoom / 60, bfRec = ok(sl) ? Math.ceil(sl / T.breakfastPerServer) : null;
      var dep = function (k) { var x = d.depts.filter(function (z) { return z.dept === k; })[0]; return x || { hours: 0, people: 0 }; };
      var hkR = dep('housekeeping'), rs = dep('restaurant');
      var ev = (S.sales && S.sales.upcoming || []).filter(function (e) { return e.date === d.date; });
      return '<div class="dr"><div class="dt"><span>' + labelShort(d.date) + '</span><b>' + fmtGBP(d.cost) + '</b></div><div class="ds">' +
        'Housekeeping ' + hkR.hours + 'h rostered · <b class="' + (hkR.hours + 0.5 < hkRec ? 'dn' : '') + '">' + hkRec.toFixed(1) + 'h needed</b> for ' + rooms + ' rooms<br>' +
        'Restaurant ' + rs.people + ' rostered' + (bfRec != null ? ' · ' + bfRec + ' for breakfast (' + sl + ' sleepers)' : '') +
        (ev.length ? '<br>' + ev.length + ' event' + (ev.length > 1 ? 's' : '') + ' · ' + ev.reduce(function (a, e) { return a + (e.pax || 0); }, 0) + ' guests' : '') + '</div></div>';
    }).join('') + '</div><div class="foot-note">Needed hours use ' + T.hkMinsPerRoom + ' minutes a room for last night’s rooms and one breakfast server for every ' + T.breakfastPerServer + ' sleepers. Change these under Targets. ' + esc(P.payroll.note) + '</div>';
    loadAccounts();
    var A = S.acc && S.acc.months && S.acc.months.length ? S.acc.months[S.acc.months.length - 1] : null;
    if (A) {
      var ag = accLine(A, 'payroll', 'Agency'), cas = 0; (A.payroll || []).forEach(function (r) { if (/Casuals/.test(r.label) && ok(r.ma)) cas += r.ma; });
      h += '<h2 class="bsec">Agency and casual staff · ' + esc(A.meta.period) + '</h2><div class="grid2">' +
        kpi('Agency spend', fmtGBP(ag), 'from the management accounts') + kpi('Casual staff', fmtGBP(cas), 'all departments') +
        kpi('Payroll % of sales', fmtPct((accLine(A, 'pl', 'Total Payroll % Sales') || 0) * 100, 0), 'budget ' + fmtPct((accLine(A, 'pl', 'Total Payroll % Sales', 'mb') || 0) * 100, 0)) +
        kpi('Total payroll', fmtGBP(accLine(A, 'pl', 'Total Manning')), 'budget ' + fmtGBP(accLine(A, 'pl', 'Total Manning', 'mb'))) + '</div>' +
        '<div class="foot-note">Agency hours aren’t recorded anywhere the app can read; spend comes from the monthly accounts.</div>';
    }
    return h;
  }

  /* ---- 5 · Conference, weddings and events ---- */
  function pEvt() {
    if (!S.sales) loadSales();
    var sa = S.sales, P = S.perf && !S.perf.error ? S.perf : null, T = TG();
    var top = cnbSection() + '<h2 class="bsec">HosSALES enquiries</h2><div class="bs2" style="margin:0 4px 8px">HosSALES isn’t in daily use yet, so these may be incomplete. Guestline above is the figure to go by.</div>';
    if (!sa) return top + '<div class="empty"><span class="spin dark"></span> &nbsp;Reading HosSALES…</div>';
    if (sa.error) return top + '<div class="note warn">' + esc(sa.error) + '</div>';
    var c = sa.counts || {}, v = sa.values || {}, E = P ? P.events : null;
    var pax90 = (sa.upcoming || []).filter(function (e) { return e.date <= shift(S.today, 90); }).reduce(function (a, e) { return a + (e.pax || 0); }, 0);
    var h = top + '<div class="grid2">' +
      kpi('Confirmed events', fmtInt(c.confirmedNext90), 'next 90 days · ' + fmtInt(pax90) + ' delegates and guests') +
      kpi('Forward event revenue', fmtGBP(v.confirmedNext90), 'confirmed, next 90 days') +
      kpi('New enquiries', fmtInt(E ? E.received : c.newLast30), E ? 'this month · ' + fmtInt(c.newLast30) + ' in the last 30 days' : 'last 30 days') +
      kpi('Conversion', ok(sa.conversion90) ? sa.conversion90 + '%' : '–', 'enquiries to bookings, last 90 days · ' + sa.won90 + ' won, ' + sa.lost90 + ' lost') +
      kpi('Provisional', fmtInt(c.provisional), fmtGBP(v.provisional) + ' on hold') +
      kpi('Open enquiries', fmtInt(c.enquiry), fmtGBP(v.open) + ' in the pipeline') + '</div>';
    if (E) {
      var tg = T.eventsMonthly;
      h += '<h2 class="bsec">' + monthLabel(E.month) + ' sales</h2><div class="grid2">' +
        kpi('Booked this month', fmtGBP(E.receivedConfirmedValue), E.receivedConfirmed + ' of ' + E.received + ' enquiries received this month are confirmed') +
        kpi('Monthly sales target', ok(tg) ? fmtGBP(tg) : 'Not set', ok(tg) ? vsTarget(E.receivedConfirmedValue, tg) : 'tap Targets to set one', 'tgt') +
        kpi('Events taking place', fmtInt(E.takingPlace), fmtGBP(E.takingPlaceValue) + ' · ' + fmtInt(E.takingPlacePax) + ' guests') +
        kpi('Still provisional', fmtInt(E.provisionalThisMonth), 'events this month not yet confirmed') + '</div>';
      h += E.deposits ? '<div class="lcard"><div class="lc-h"><b>Deposits recorded</b><span>HosSALES</span></div>' + fmtGBP(E.deposits.total) + ' recorded on ' + E.deposits.count + ' upcoming bookings (' + E.deposits.recorded + ' have a deposit field).</div>'
        : na('Outstanding deposits and payments', 'HosSALES enquiries don’t record deposits yet, and Guestline’s deposit ledger isn’t in the API the hotel has switched on.');
    }
    if ((sa.upcoming || []).length) h += '<h2 class="bsec">Next confirmed in HosSALES</h2>' + drillRows(sa.upcoming.slice(0, 10).map(function (e, i) {
      return { l: esc(e.event || e.company || e.name || 'Event'), v: e.value, s: labelShort(e.date) + (e.pax ? ' · ' + e.pax + ' guests' : '') + (e.company ? ' · ' + esc(e.company) : ''), go: 'enq:' + i + ':u', cls: 'c3' };
    }));
    return h;
  }

  /* ---- 6 · Spa and leisure ---- */
  function pSpa() {
    if (!S.spa || Date.now() - (S._spaAt || 0) > 15 * 60000) loadSpa();
    var sp = S.spa, T = TG();
    if (!sp) return '<div class="empty"><span class="spin dark"></span> &nbsp;Reading ClubRight…</div>';
    if (sp.error || sp.connected === false) return '<div class="note warn">' + esc(sp.error || 'ClubRight isn’t connected.') + '</div>' + ptLink('rev', 'Back to revenue');
    var m = sp.members || {}, M = sp.month || {}, rev = M.revenue || (M.pay ? { total: M.pay.total, memberships: M.pay.memberships } : null), tg = T.spaMonthly;
    var h = '<div class="grid2">' +
      kpi('Active members', fmtInt(m.active), fmtInt(m.activeMemberships) + ' memberships', 'go:spa') +
      kpi('New this month', M.joiners ? fmtInt(M.joiners.count) : '–', M.cancels ? fmtInt(M.cancels.count) + ' cancelled this month' : '', 'go:spa') +
      kpi('Monthly recurring', sp.recurring && ok(sp.recurring.now) ? fmtGBP(sp.recurring.now) : '–', sp.recurring && ok(sp.recurring.prev) ? 'last month ' + fmtGBP(sp.recurring.prev) : 'membership income expected') +
      kpi('Taken this month', rev ? fmtGBP(rev.total) : '–', rev && ok(rev.memberships) ? 'memberships ' + fmtGBP(rev.memberships) : '') +
      kpi('Monthly spa target', ok(tg) ? fmtGBP(tg) : 'Not set', ok(tg) && rev ? vsTarget(rev.total, tg) : 'tap Targets to set one', 'tgt') +
      kpi('Overdue members', fmtInt(m.overdue), m.overdueValue ? fmtGBP(m.overdueValue) + ' owed' : '', 'go:spa') + '</div>';
    if (M.byPlan && M.byPlan.length) {
      var swim = M.byPlan.filter(function (p) { return /swim\s*school|lesson/i.test(p.plan); }), pool = M.byPlan.filter(function (p) { return /pool|swim/i.test(p.plan) && !/school|lesson/i.test(p.plan); });
      h += '<h2 class="bsec">Taken by plan this month</h2>' + drillRows(M.byPlan.map(function (p) { return { l: esc(p.plan), v: p.taken, cls: 'c2' }; })) +
        (swim.length ? '' : na('Swim school', 'No swim school plan has taken money in ClubRight this month.')) + (pool.length ? '' : na('Pool admissions', 'No pool or swim pass has taken money in ClubRight this month.'));
    }
    h += na('Spa treatments', 'Treatments aren’t booked through ClubRight, so their revenue isn’t in this feed. Guestline’s “other” revenue is on the Revenue tab.');
    return h + '<div class="foot-note">ClubRight’s records start on 2 December 2026, so earlier months show nothing here.</div>';
  }

  /* ---- 7 · Finance and profitability ---- */
  function pFin() {
    loadAccounts();
    var h = '', A = S.acc;
    if (!A) return '<div class="empty"><span class="spin dark"></span> &nbsp;Reading the management accounts…</div>';
    if (A.error) h += '<div class="note warn">' + esc(A.error) + '</div>';
    var ms = A.months || [];
    if (ms.length) {
      var last = ms[ms.length - 1], rev = accLine(last, 'pl', 'TOTAL REVENUE'), nop = accLine(last, 'pl', 'Net Operating Profit');
      h += '<div class="grid2">' +
        kpi(esc(last.meta.periodShort) + ' revenue', fmtGBP(rev), 'budget ' + fmtGBP(accLine(last, 'pl', 'TOTAL REVENUE', 'mb'))) +
        kpi('Operating costs', fmtGBP(ok(rev) && ok(nop) ? rev - nop : null), 'everything above net operating profit') +
        kpi('Net operating profit', '<span class="' + (nop < 0 ? 'dn' : 'up') + '">' + fmtGBP(nop) + '</span>', fmtPct(rev ? nop / rev * 100 : null, 0) + ' of revenue · budget ' + fmtGBP(accLine(last, 'pl', 'Net Operating Profit', 'mb'))) +
        kpi('Gross operating profit', fmtGBP(accLine(last, 'pl', 'GROSS OPERATING PROFIT')), 'budget ' + fmtGBP(accLine(last, 'pl', 'GROSS OPERATING PROFIT', 'mb'))) + '</div>';
      h += '<h2 class="bsec">Revenue against operating costs by month</h2><div class="dl">' + ms.slice().reverse().map(function (m) {
        var r = accLine(m, 'pl', 'TOTAL REVENUE'), n = accLine(m, 'pl', 'Net Operating Profit');
        return '<div class="dr"><div class="dt"><span>' + esc(m.meta.period) + '</span><b class="' + (n < 0 ? 'dn' : 'up') + '">' + fmtGBP(n) + '</b></div>' + bar(Math.max(0, r - n), r, 'c4') +
          '<div class="ds">revenue ' + fmtGBP(r) + ' · costs ' + fmtGBP(r - n) + ' · payroll ' + fmtPct((accLine(m, 'pl', 'Total Payroll % Sales') || 0) * 100, 0) + ' of sales</div></div>';
      }).join('') + '</div>';
      var recent = ms.slice(-3), ratio = recent.reduce(function (a, m) { var r = accLine(m, 'pl', 'TOTAL REVENUE'), n = accLine(m, 'pl', 'Net Operating Profit'); return r ? a + n / r : a; }, 0) / recent.length;
      var ym = S.today.slice(0, 7), mp = monthPosition(ym);
      h += '<h2 class="bsec">' + monthLabel(ym) + ' estimate</h2><div class="grid2">' +
        kpi('Revenue forecast', fmtGBP(mp.total), 'closed and on the books') +
        kpi('Estimated operating profit', fmtGBP(mp.total * ratio), 'rough: at the last 3 months’ margin of ' + fmtPct(ratio * 100, 0)) + '</div>' +
        '<div class="foot-note">Costs come from the management accounts, published monthly; the latest is ' + esc(last.meta.period) + '. Daily operating costs need the Xero feed, which isn’t connected to the app yet.</div>';
    }
    h += '<h2 class="bsec">End-of-day report against Guestline postings</h2>' + discrepancies();
    h += na('Outstanding guest balances and sales ledger', 'Guestline’s ledger and balance reports aren’t in the API methods the hotel has switched on. Ask Guestline to enable the ledger methods and these can be added.');
    h += na('Deposits held', 'Same as above: deposits sit in Guestline’s ledger.');
    return h;
  }
  /* The A&F report (Rezlynx end of day) against what Guestline posted to each department, per closed day. */
  function discrepancies() {
    var ym = S.today.slice(0, 7), out = [];
    closedIn(ym + '-01', S.latestClosed).forEach(function (x) {
      var r = afRow(x.d); if (!r) return;
      var p = dayParts(x), gl = { acc: p.acc, food: p.food, bev: p.bev, oth: p.oth }, eod = { acc: +r.accomNet || 0, food: +r.foodNet || 0, bev: +r.bevNet || 0, oth: (+r.otherNet || 0) + (+r.confNet || 0) };
      var diffs = []; [['acc', 'Rooms'], ['food', 'Food'], ['bev', 'Drinks'], ['oth', 'Other']].forEach(function (k) { var dv = r2(eod[k[0]] - gl[k[0]]); if (Math.abs(dv) >= 20) diffs.push(k[1] + ' ' + (dv > 0 ? '+' : '−') + fmtGBP2(Math.abs(dv)).replace('−', '')); });
      if (diffs.length) out.push({ d: x.d, s: diffs.join(' · '), v: r2((eod.acc + eod.food + eod.bev + eod.oth) - (gl.acc + gl.food + gl.bev + gl.oth)) });
    });
    if (!out.length) return '<div class="note">No day this month differs by £20 or more in any department.</div>';
    return drillRows(out.reverse().map(function (o) { return { l: labelShort(o.d), v: o.v, s: o.s + ' (end-of-day report less Guestline postings)', go: 'day:' + o.d, cls: 'c4' }; })) +
      '<div class="foot-note">A difference usually means a charge was moved or posted by hand to another code after the end of day. Tap a day to see its postings.</div>';
  }

  /* ---- 8 · Annual business performance ---- */
  function monthsSince(start) { var out = [], m = start, end = S.today.slice(0, 7); while (m <= end) { out.push(m); m = shiftMonth(m, 1); } return out; }
  function pYear() {
    var ym = S.today.slice(0, 7), list = monthsSince('2026-03').map(function (m) {
      if (m === ym) { var mp = monthPosition(m); return { m: m, total: mp.total, acc: mp.act.acc + mp.bks.acc, fb: mp.act.fb + mp.bks.fb, oth: mp.act.oth + mp.bks.oth, closed: mp.act.total, part: true }; }
      var t = monthActual(m); return { m: m, total: t.total, acc: t.acc, fb: t.fb, oth: t.oth, closed: t.total };
    });
    var fwd = {}; ((S.af && S.af.rows) || []).forEach(function (r) { var d = r.date || r.d; if (d > lastDayOf(ym)) { var k = d.slice(0, 7); fwd[k] = (fwd[k] || 0) + (rowTotal(r) || 0); } });
    var cum = list.reduce(function (a, x) { return a + x.closed; }, 0), withFwd = list.reduce(function (a, x) { return a + x.total; }, 0) + Object.keys(fwd).reduce(function (a, k) { return a + fwd[k]; }, 0);
    var mx = Math.max.apply(null, list.map(function (x) { return x.total; }).concat([monthTarget(ym)]));
    var h = '<div class="ybars">' + list.map(function (x) {
      var hgt = function (v) { return (Math.max(0, v) / mx * 100).toFixed(1) + '%'; };
      return '<div class="yb' + (x.part ? ' part' : '') + '"><div class="ycol"><span class="c1" style="height:' + hgt(x.acc) + '"></span><span class="c3" style="height:' + hgt(x.fb) + '"></span><span class="c2" style="height:' + hgt(x.oth) + '"></span></div><b>' + fmtK(x.total) + '</b><i>' + MONTHS[+x.m.slice(5, 7) - 1] + '</i></div>';
    }).join('') + '<div class="ytgt" style="bottom:' + (44 + monthTarget(ym) / mx * 0.78 * 202).toFixed(0) + 'px"><span>£' + fmtK(monthTarget(ym)) + ' target</span></div></div>' +
      '<div class="pleg"><span><i class="c1"></i>Rooms</span><span><i class="c3"></i>F&amp;B</span><span><i class="c2"></i>Other</span><span>' + monthLabel(ym) + ' includes what is on the books</span></div>';
    h += '<div class="grid2">' +
      kpi('Since reopening', fmtGBP(cum), 'actual, 3 Mar 2026 to ' + labelShort(S.latestClosed)) +
      kpi('Including forward bookings', fmtGBP(withFwd), 'to 31 Dec 2026') + '</div>';
    h += '<h2 class="bsec">Month by month</h2><div class="dl">' + list.slice().reverse().map(function (x, i, arr) {
      var prev = arr[i + 1];
      return '<div class="dr"><div class="dt"><span>' + monthLabel(x.m) + (x.part ? ' <em class="tg">forecast</em>' : '') + '</span><b>' + fmtGBP(x.total) + '</b></div><div class="ds">rooms ' + fmtGBP(x.acc) + ' · F&amp;B ' + fmtGBP(x.fb) + ' · other ' + fmtGBP(x.oth) + (prev ? ' · ' + pctTxt(x.total, prev.total) + ' on ' + MONTHS[+prev.m.slice(5, 7) - 1] : '') + '</div></div>';
    }).join('') + '</div>';
    loadAccounts();
    var A = S.acc && S.acc.months && S.acc.months.length ? S.acc.months[S.acc.months.length - 1] : null;
    if (A && A.forecast) {
      var fr = (A.forecast.rows || []).filter(function (r) { return r.label === 'TOTAL REVENUE'; })[0];
      if (fr) h += '<h2 class="bsec">Financial year Apr 2026 – Mar 2027</h2><div class="grid2">' +
        kpi('Budget', fmtGBP(fr.fb), 'full year, BUDGET 26') + kpi('Latest forecast', fmtGBP(fr.fy), pctTxt(fr.fy, fr.fb) + ' against budget · accounts ' + esc(A.meta.periodShort)) + '</div>';
    }
    var T = TG(), last3 = list.filter(function (x) { return !x.part; }).slice(-3), avg = last3.reduce(function (a, x) { return a + x.total; }, 0) / Math.max(1, last3.length);
    h += '<h2 class="bsec">2027 target · ' + fmtGBP(T.annual2027) + '</h2><div class="lcard">' + progress([[avg * 12, 'c1', 'Run rate'], [Math.max(0, T.annual2027 - avg * 12), 'gap', 'Gap']], T.annual2027) +
      '<div class="pnote">The last three full months averaged <b>' + fmtGBP(avg) + '</b>, a run rate of ' + fmtGBP(avg * 12) + ' a year. £3m needs <b>' + fmtGBP(T.annual2027 / 12) + ' a month</b>, ' + fmtGBP(T.annual2027 / 12 - avg) + ' more than now.</div></div>';
    return h;
  }
  function fmtK(n) { return !ok(n) ? '–' : n >= 1e6 ? (n / 1e6).toFixed(2) + 'm' : n >= 1000 ? Math.round(n / 1000) + 'k' : Math.round(n) + ''; }

  /* ---- 9 · Automated management alerts ---- */
  function perfAlerts() {
    var T = TG(), out = [], ym = S.today.slice(0, 7);
    if (!S.data || !S.latestClosed) return out;
    var low = fwdNights(7).filter(function (x) { return x.rooms / LET * 100 < T.lowOccPct; });
    if (low.length) out.push({ sev: low.some(function (x) { return x.rooms / LET * 100 < T.lowOccPct / 2; }) ? 'red' : 'amber', t: low.length + ' of the next 7 nights under ' + T.lowOccPct + '% occupancy',
      s: low.map(function (x) { return labelShort(x.date).replace(/ \w+$/, '') + ' ' + fmtPct(x.rooms / LET * 100, 0); }).join(' · '), go: 'pt:fwd' });
    var pu = S.hotel && S.hotel.pickup && S.hotel.pickup.day;
    if (pu && pu.lost >= T.cancelRooms) out.push({ sev: 'red', t: pu.lost + ' room nights cancelled since yesterday', s: 'net pick up ' + signed(pu.rooms) + ' · ' + signed(pu.revenue, fmtGBP), go: 'go:pace' });
    var y = tally([S.byDay[S.latestClosed]]); if (y.sleepers && y.fb / y.sleepers < T.fbPerSleeper) out.push({ sev: 'amber', t: 'F&B below target ' + labelShort(S.latestClosed), s: fmtGBP2(y.fb / y.sleepers) + ' a sleeper against ' + fmtGBP2(T.fbPerSleeper), go: 'pt:fb' });
    if (S.perf && S.perf.payroll) {
      var cost = S.perf.payroll.days.filter(function (d) { return d.date <= S.latestClosed && d.date.slice(0, 7) === ym; }).reduce(function (a, d) { return a + d.cost; }, 0), rev = tally(closedIn(ym + '-01', S.latestClosed)).total;
      if (rev && cost / rev * 100 > T.payrollPct) out.push({ sev: 'amber', t: 'Payroll ' + fmtPct(cost / rev * 100, 0) + ' of revenue', s: 'target ' + T.payrollPct + '% · ' + fmtGBP(cost) + ' rostered this month', go: 'pt:pay' });
    }
    var mt = tally(closedIn(ym + '-01', S.latestClosed));
    if (mt.oos) out.push({ sev: 'amber', t: mt.oos + ' room nights out of service this month', s: 'about ' + fmtGBP(mt.oosLoss) + ' of room revenue at this month’s rates', go: 'pt:fwd' });
    var mc = window.HB && window.HB.maintCounts ? window.HB.maintCounts() : null;
    if (mc && (mc.urgent || mc.over)) out.push({ sev: mc.urgent ? 'red' : 'amber', t: mc.open + ' maintenance jobs open', s: mc.urgent + ' urgent · ' + mc.over + ' open over 24 hours', go: 'go:maint' });
    var mp = monthPosition(ym), gap = monthTarget(ym) - mp.total;
    if (gap > 0) out.push({ sev: gap > monthTarget(ym) * 0.1 ? 'red' : 'amber', t: fmtGBP(gap) + ' short of the ' + monthLabel(ym) + ' target', s: 'forecast ' + fmtGBP(mp.total) + ' against ' + fmtGBP(monthTarget(ym)), go: 'pt:rev' });
    return out;
  }
  function pAlerts() {
    var a = perfAlerts(), h = '';
    h += a.length ? '<div class="dl">' + a.map(function (x) {
      return '<div class="dr tap alert-' + x.sev + '" data-drill="' + x.go + '"><div class="dt"><span><i class="sev ' + x.sev + '"></i>' + esc(x.t) + '</span><b>›</b></div><div class="ds">' + x.s + '</div></div>';
    }).join('') + '</div>' : '<div class="note">Nothing needs attention right now.</div>';
    h += na('Unresolved guest complaints', 'There’s no complaints log in HosDesk or Guestline that the app can read yet. If reception logs complaints as HosDesk notes with a “complaint” tag, they can be counted here.');
    return h + '<div class="foot-note">Checked each time you open this tab. The 07:30 morning push also carries low occupancy and the month’s gap to target. Thresholds are under Targets.</div>';
  }

  /* ---- Targets ---- */
  var T_FIELDS = [['monthlyRevenue', 'Monthly revenue target', '£'], ['monthThis', 'This month only', '£'], ['foodPerSleeper', 'Food per sleeper', '£'], ['bevPerSleeper', 'Drinks per sleeper', '£'],
    ['fbPerSleeper', 'F&B per sleeper', '£'], ['payrollPct', 'Payroll % of revenue', '%'], ['lowOccPct', 'Low occupancy alert below', '%'], ['cancelRooms', 'Cancellation alert at', 'rooms'],
    ['eventsMonthly', 'Events sales target a month', '£'], ['spaMonthly', 'Spa and leisure target a month', '£'], ['annual2027', '2027 annual target', '£'],
    ['hkMinsPerRoom', 'Housekeeping minutes a room', 'min'], ['breakfastPerServer', 'Breakfast guests per server', '']];
  function openTargets() {
    var t = TG(), ym = S.today.slice(0, 7);
    var val = function (k) { var v = k === 'monthThis' ? (t.months || {})[ym] : t[k]; return ok(v) ? v : ''; };
    openForm('<div class="drill"><h2>Targets</h2><p class="dnote">Shared by everyone who uses Host. Leave “This month only” empty to use the monthly target for ' + monthLabel(ym) + '.</p><div class="tform">' +
      T_FIELDS.map(function (f) { return '<label><span>' + f[1] + (f[0] === 'monthThis' ? ' (' + monthLabel(ym) + ')' : '') + '</span><div><em>' + f[2] + '</em><input type="number" inputmode="decimal" min="0" step="any" data-k="' + f[0] + '" value="' + val(f[0]) + '"></div></label>'; }).join('') +
      '</div><h3>Who is accountable</h3><p class="dnote">Named in the GM summary’s actions.</p><div class="tform">' +
      Object.keys(OWN_DEF).map(function (k) { return '<label><span>' + OWN_LABEL[k] + '</span><div><input type="text" maxlength="60" data-o="' + k + '" value="' + esc(owner(k)) + '"></div></label>'; }).join('') +
      '</div><div class="tmsg" id="tmsg"></div><button type="button" class="primary" id="tsave">Save targets</button></div><button type="button" class="dclose">Close</button>', function (el) {
      el.querySelector('.dclose').addEventListener('click', closeForm);
      el.querySelector('#tsave').addEventListener('click', function () {
        var nt = {}, months = Object.assign({}, t.months || {});
        Array.prototype.forEach.call(el.querySelectorAll('input[data-k]'), function (i) {
          var k = i.getAttribute('data-k'), v = i.value.trim();
          if (k === 'monthThis') { if (v === '') delete months[ym]; else months[ym] = +v; return; }
          if (v === '') { if (k === 'eventsMonthly' || k === 'spaMonthly') nt[k] = null; return; }
          nt[k] = +v;
        });
        nt.months = months; nt.owners = {};
        Array.prototype.forEach.call(el.querySelectorAll('input[data-o]'), function (i) { var v = i.value.trim(); if (v) nt.owners[i.getAttribute('data-o')] = v; });
        var u = me(), msg = $('tmsg'); msg.textContent = 'Saving…';
        fetch(BASE + 'hosbizTargets', { method: 'POST', headers: { 'Authorization': 'Bearer ' + getToken(), 'Content-Type': 'application/json' }, body: JSON.stringify({ targets: nt, by: u ? u.name : '' }) })
          .then(function (r) { return r.json(); }).then(function (j) {
            if (!j || !j.ok) throw new Error((j && j.error) || 'not saved');
            if (S.perf && !S.perf.error) S.perf.targets = j.targets; else S.perf = null;
            msg.textContent = 'Saved.'; setTimeout(function () { closeForm(); paint(); }, 500);
          }).catch(function (e) { msg.textContent = 'Not saved: ' + (e.message || 'no signal') + '. Try again.'; });
      });
    });
  }

  /* ---- v15 · Guestline conference and banqueting, HosFIRE ---- */
  function loadCnb(force) {
    if (S._cnbLoading) return; S._cnbLoading = true;
    authGet(BASE + 'hosbizEvents' + (force ? '?fresh=1' : '')).then(function (j) { S.cnb = j && j.ok ? j : { error: (j && j.error) || 'Guestline events couldn’t be loaded.' }; S._cnbAt = Date.now(); })
      .catch(function (e) { S.cnb = { error: e && e.auth ? 'Sign in again.' : 'Guestline events aren’t switched on yet.' }; })
      .then(function () { S._cnbLoading = false; if (['perf', 'gm', 'sales', 'venue', 'viz', 'report'].indexOf(S.view) >= 0) paint(); });
  }
  function cnbReady() { if (!S.cnb || Date.now() - (S._cnbAt || 0) > 10 * 60000) loadCnb(); return S.cnb && !S.cnb.error ? S.cnb : null; }
  function fnLine(x) { return [x.start ? x.start + (x.end ? '–' + x.end : '') : '', x.room ? esc(x.room) : '', x.delegates ? x.delegates + ' delegates' : '', x.layout ? esc(String(x.layout).replace(/^\d+_/, '').replace(/_/g, ' ').toLowerCase()) + ' layout' : '', x.event && x.event !== x.name ? esc(x.event) : '', x.type ? esc(x.type) : '', x.segment ? esc(x.segment) : '', x.company ? esc(x.company) : ''].filter(Boolean).join(' · '); }
  function cnbSection() {
    var C = cnbReady();
    if (!C) return S.cnb && S.cnb.error ? na('Guestline conference and banqueting', esc(S.cnb.error)) : '<div class="foot-note"><span class="spin dark"></span> &nbsp;Reading Guestline functions…</div>';
    var t = C.totals || {}, h = '<h2 class="bsec">Guestline functions</h2><div class="grid2">' +
      kpi('Today', fmtInt(C.today.length), fmtGBP(C.today.reduce(function (a, x) { return a + (x.net || 0); }, 0)) + ' net') +
      kpi('Next 7 days', fmtInt(C.next7.length), fmtGBP(C.next7.reduce(function (a, x) { return a + (x.net || 0); }, 0)) + ' net') +
      kpi('Booked ahead', fmtInt(t.aheadCount), fmtGBP(t.aheadNet) + ' net' + (t.aheadDelegates ? ' · ' + fmtInt(t.aheadDelegates) + ' delegates' : '') + ', next six months') +
      kpi('Held · last 30 days', fmtInt(t.heldCount), fmtGBP(t.heldNet) + ' net') +
      kpi('New this month', fmtInt(t.bookedThisMonth), fmtGBP(t.bookedThisMonthNet) + ' booked in Guestline') +
      kpi('Released or cancelled', fmtInt(t.cancelled), 'provisional holds let go count here too') + '</div>';
    var up = C.today.concat(C.ahead.filter(function (x) { return x.date !== S.today; })).slice(0, 15);
    if (up.length) h += '<h2 class="bsec">Coming up</h2><div class="dl">' + up.map(function (x) {
      return '<div class="dr tap" data-drill="cnb:' + x.ref + '"><div class="dt"><span>' + esc(x.name) + '</span><b>' + (x.net ? fmtGBP(x.net) : '') + '</b></div><div class="ds">' + labelShort(x.date) + ' · ' + fnLine(x) + '</div></div>';
    }).join('') + '</div>';
    var held = C.held.slice(-8).reverse();
    if (held.length) h += '<h2 class="bsec">Held recently</h2><div class="dl">' + held.map(function (x) {
      return '<div class="dr tap" data-drill="cnb:' + x.ref + '"><div class="dt"><span>' + esc(x.name) + '</span><b>' + (x.net ? fmtGBP(x.net) : '') + '</b></div><div class="ds">' + labelShort(x.date) + ' · ' + fnLine(x) + '</div></div>';
    }).join('') + '</div>';
    return h + '<div class="foot-note">From Guestline function bookings, pulled ' + sinceTxt(C.pulledAt) + ' (05:40, 11:40 and 16:40 each day). Values are net of VAT as booked. ' + (C.cnbModule === 'on' ? 'Delegates, layout and event names come from Guestline’s conference and banqueting records (' + fmtInt(C.withDetail) + ' functions).' : 'Delegate numbers and layouts aren’t held in Guestline (they need its separate Advanced C&amp;B module), so they come from HosSALES and the events team.') + '</div>';
  }
  function cnbDrill(ref) {
    var C = S.cnb || {}, x = (C.ahead || []).concat(C.held || [], C.today || [], C.cancelledList || []).filter(function (y) { return y.ref === ref; })[0]; if (!x) return '';
    return '<h2>' + esc(x.name) + '</h2>' + detailList([['Date', labelLong(x.date)], ['Time', (x.start || '–') + (x.end ? ' to ' + x.end : '')], ['Event', x.event || '–'], ['Type', x.type || '–'],
      ['Room', x.room || '–'], ['Delegates', x.delegates ? fmtInt(x.delegates) : '–'], ['Layout', x.layout || '–'], ['Segment', x.segment || '–'], ['Company', x.company || '–'], ['Status', x.status || '–'], ['Value', fmtGBP(x.net) + ' net · ' + fmtGBP(x.gross) + ' gross'], ['Booked', x.created ? labelShort(x.created) : '–']]);
  }
  function fireReady() { return S.perf && S.perf.fire && !S.perf.fire.error ? S.perf.fire : null; }
  function daysSince(d) { return d ? Math.round((Date.parse(S.today + 'T12:00:00Z') - Date.parse(d + 'T12:00:00Z')) / 864e5) : null; }
  function fireRows() {
    var F = fireReady(); if (!F) return [kr({ l: 'Fire safety (HosFIRE)', a: '–', h: S.perf && S.perf.fire && S.perf.fire.error ? esc(S.perf.fire.error) : 'loading…' })];
    var dr = daysSince(F.lastDrill);
    return [
      kr({ l: 'Fire checks done this period', a: F.doneNow + ' of ' + F.total, h: F.missedLast.length ? F.missedLast.length + ' missed last period: ' + F.missedLast.slice(0, 3).map(function (c) { return esc(c.name); }).join(', ') + (F.missedLast.length > 3 ? '…' : '') : 'none missed last period', rag: F.missedLast.length ? (F.missedLast.length > 2 ? 'r' : 'a') : 'g', go: 'fire' }),
      kr({ l: 'Fire safety actions open', a: fmtInt(F.actions.open), t: '0 overdue', h: F.actions.overdue + ' overdue · ' + F.actions.high + ' high priority', rag: F.actions.overdue ? 'r' : F.actions.open ? 'a' : 'g', go: 'fire' }),
      kr({ l: 'Last fire drill', a: F.lastDrill ? labelShort(F.lastDrill) : 'none recorded', h: dr != null ? dr + ' days ago · ' + F.alarmsThisMonth + ' alarm events this month' : F.alarmsThisMonth + ' alarm events this month', rag: dr == null || dr > 183 ? 'r' : dr > 150 ? 'a' : 'g', go: 'fire' })
    ];
  }
  function fireDrill() {
    var F = fireReady(); if (!F) return '';
    var per = { daily: 'today', weekly: 'this week', monthly: 'this month' };
    return '<h2>Fire safety · HosFIRE</h2><div class="dl">' + F.checks.map(function (c) {
      return '<div class="dr"><div class="dt"><span><i class="rag ' + (c.done ? 'g' : c.missedLast ? 'r' : 'a') + '"></i> ' + esc(c.name) + '</span><b>' + (c.done ? 'Done' : 'Not yet') + ' ' + per[c.freq] + '</b></div><div class="ds">' + esc(c.owner) + ' · last ' + (c.last ? labelShort(c.last) : 'never') + (c.missedLast ? ' · ' + ({ daily: 'missed yesterday', weekly: 'missed last week', monthly: 'missed last month' })[c.freq] : '') + '</div></div>';
    }).join('') + '</div>' + (F.actions.list.length ? '<h3>Open actions</h3><div class="dl">' + F.actions.list.map(function (a) {
      return '<div class="dr"><div class="dt"><span>' + esc(a.ref ? a.ref + ' · ' : '') + esc(a.title) + '</span><b class="' + (a.due && a.due < S.today ? 'dn' : '') + '">' + (a.due ? labelShort(a.due) : '') + '</b></div><div class="ds">' + esc(a.priority) + ' · ' + esc(a.status) + (a.owner ? ' · ' + esc(a.owner) : '') + '</div></div>';
    }).join('') + '</div>' : '') + '<div class="tools"><a class="tool" href="/hosfire.html" target="_blank" rel="noopener"><b>Open HosFIRE</b><span>Full fire log and actions</span></a></div>';
  }

  /* ================= v14 · GM EXECUTIVE SUMMARY =================
     One screen for the morning review. Exceptions first, then an automatic narrative with named owners,
     then the ten KPI sections: each row shows actual, target, variance and a comparison, with a RAG dot,
     and opens the detail behind it. Everything is worked out on the phone from the feeds the other
     screens already use, so the figures agree with Biz and Performance. */
  var OWN_DEF = { revenue: 'Ajay Kawa', sales: 'Nicola Cartwright', events: 'Natalie Freeman', fb: 'Glenn Tarry', frontOffice: 'Patrik Vlach',
    housekeeping: 'Ruth Addison', maintenance: 'Maintenance lead', fire: 'Fire safety lead', spa: 'Spa manager', finance: 'Finance', payroll: 'Heads of department' };
  var OWN_LABEL = { revenue: 'Revenue', sales: 'Sales', events: 'Events', fb: 'F&B', frontOffice: 'Front office', housekeeping: 'Housekeeping', maintenance: 'Maintenance', fire: 'Fire safety', spa: 'Spa and leisure', finance: 'Finance', payroll: 'Payroll' };
  function owner(k) { var o = (TG().owners || {})[k]; return o || OWN_DEF[k] || OWN_LABEL[k]; }
  function ragOf(actual, target, higherBetter, amberPct) {
    if (!ok(actual) || !ok(target) || !target) return '';
    var v = (actual - target) / Math.abs(target) * 100 * (higherBetter === false ? -1 : 1), a = amberPct == null ? 10 : amberPct;
    return v >= 0 ? 'g' : v >= -a ? 'a' : 'r';
  }
  function varTxt(actual, target, money) {
    if (!ok(actual) || !ok(target) || !target) return '–';
    var d = actual - target, p = d / Math.abs(target) * 100;
    return '<span class="' + (d >= 0 ? 'up' : 'dn') + '">' + (d >= 0 ? '+' : '−') + (money === false ? fmtInt(Math.abs(d)) : money === 'pct' ? Math.abs(d).toFixed(1) + 'pt' : money === 2 ? fmtGBP2(Math.abs(d)).replace('−', '') : fmtGBP(Math.abs(d)).replace('−', '')) + ' · ' + Math.abs(p).toFixed(0) + '%</span>';
  }
  /* A KPI row: label, actual, target, variance, comparison, RAG, drill key. */
  function kr(o) {
    return '<div class="kr' + (o.go ? ' tap" role="button" tabindex="0" data-drill="' + o.go : '') + '"><i class="rag ' + (o.rag || '') + '"></i><div class="kl">' + o.l + (o.h ? '<small>' + o.h + '</small>' : '') + '</div>' +
      '<div class="ka">' + o.a + (o.t != null ? '<small>' + (o.tl || 'target') + ' ' + o.t + '</small>' : '') + '</div><div class="kv">' + (o.v || '') + '</div></div>';
  }
  function ksec(n, title, rows, note) {
    return '<section class="ksec"><h2 class="bsec"><b class="kn">' + n + '</b>' + title + '</h2><div class="kcard">' + rows.join('') + '</div>' + (note ? '<div class="foot-note">' + note + '</div>' : '') + '</section>';
  }

  function gmData() {
    var T = TG(), y = S.latestClosed, ym = S.today.slice(0, 7), P = S.perf && !S.perf.error ? S.perf : null, H = S.hotel && !S.hotel.error ? S.hotel : null;
    var d = { T: T, y: y, ym: ym, P: P, H: H };
    d.yt = tally([S.byDay[y]]); d.lw = S.byDay[shift(y, -7)] ? tally([S.byDay[shift(y, -7)]]) : null;
    d.yf = P && P.forecast && P.forecast[y] ? P.forecast[y].t : null;
    d.dayTarget = monthTarget(y.slice(0, 7)) / daysInMonth(y.slice(0, 7));
    d.mp = monthPosition(ym); d.tgt = monthTarget(ym); d.gap = d.tgt - d.mp.total;
    d.left = 0; for (var c = S.today; c <= lastDayOf(ym); c = shift(c, 1)) d.left++;
    d.mtd = tally(closedIn(ym + '-01', y));
    var pm = shiftMonth(ym, -1); d.pm = pm; d.pmSame = monthActual(pm, +y.slice(8, 10)); d.pmAll = monthActual(pm);
    d.n7 = fwdNights(7); d.n7rooms = d.n7.reduce(function (a, x) { return a + x.rooms; }, 0); d.n7rev = d.n7.reduce(function (a, x) { return a + x.total; }, 0);
    d.n7occ = d.n7rooms / (LET * 7) * 100; d.low7 = d.n7.filter(function (x) { return x.rooms / LET * 100 < T.lowOccPct; });
    d.pu = H && H.pickup ? H.pickup.day : null; d.puWeek = H && H.pickup ? H.pickup.week : null;
    if (d.pu) { var e7 = shift(S.today, 6); d.pu7 = d.pu.byNight.filter(function (n) { return n.date <= e7; }).reduce(function (a, n) { a.rooms += n.rooms; a.rev += n.revenue; return a; }, { rooms: 0, rev: 0 }); }
    d.desk = H ? H.desk : null; d.tonight = d.n7[0];
    d.evToday = (S.sales && S.sales.upcoming || []).filter(function (e) { return e.date === S.today; });
    if (P) {
      d.payToday = P.payroll.days.filter(function (x) { return x.date === S.today; })[0];
      d.payMtd = P.payroll.days.filter(function (x) { return x.date <= y && x.date.slice(0, 7) === ym; }).reduce(function (a, x) { return a + x.cost; }, 0);
      d.payPct = d.mtd.total ? d.payMtd / d.mtd.total * 100 : null;
      var hk = d.payToday ? d.payToday.depts.filter(function (z) { return z.dept === 'housekeeping'; })[0] : null;
      d.hkHours = hk ? hk.hours : 0; d.hkNeed = (d.yt.rooms || 0) * T.hkMinsPerRoom / 60;
    }
    d.cov = S.covers && S.covers.daily ? S.covers.daily.filter(function (x) { return x.date === y; })[0] : null;
    d.covLw = S.covers && S.covers.daily ? S.covers.daily.filter(function (x) { return x.date === shift(y, -7); })[0] : null;
    d.mc = window.HB && window.HB.maintCounts ? window.HB.maintCounts() : null;
    d.acc = S.acc && S.acc.months && S.acc.months.length ? S.acc.months[S.acc.months.length - 1] : null;
    d.disc = gmDiscrepancy(y);
    var list = monthsSince('2026-03').filter(function (m) { return m < ym; }).map(function (m) { return { m: m, t: monthActual(m).total }; });
    d.months = list; d.cum = list.reduce(function (a, x) { return a + x.t; }, 0) + d.mp.act.total;
    return d;
  }
  function gmDiscrepancy(day) {
    var x = S.byDay[day], r = afRow(day); if (!x || !r) return null;
    var p = dayParts(x), eod = (+r.accomNet || 0) + (+r.foodNet || 0) + (+r.bevNet || 0) + (+r.otherNet || 0) + (+r.confNet || 0);
    return r2(eod - (p.acc + p.food + p.bev + p.oth));
  }

  /* The narrative: positives, concerns, opportunities and actions, each with an owner. */
  function gmNarrative(d) {
    var T = d.T, pos = [], con = [], opp = [], act = [];
    if (ok(d.yf) && d.yt.total >= d.yf * 1.05) pos.push(['Yesterday beat its 06:00 forecast by ' + fmtGBP(d.yt.total - d.yf) + ' (' + pctTxt(d.yt.total, d.yf) + ').', 'revenue', 'pt:rev']);
    if (d.lw && d.yt.total > d.lw.total * 1.05) pos.push(['Yesterday’s revenue was ' + fmtGBP(d.yt.total) + ', ' + pctTxt(d.yt.total, d.lw.total) + ' on the same day last week.', 'revenue', 'd:' + d.y]);
    if (d.mp.act.total > d.pmSame.total * 1.05) pos.push(['Month to date is ' + pctTxt(d.mp.act.total, d.pmSame.total) + ' on the same days of ' + monthLabel(d.pm) + '.', 'revenue', 'pt:rev']);
    if (d.pu && d.pu.rooms > 0) pos.push(['Picked up ' + d.pu.rooms + ' room nights (' + signed(d.pu.revenue, fmtGBP) + ') since yesterday.', 'sales', 'go:pace']);
    if (d.yt.sleepers && d.yt.fb / d.yt.sleepers >= T.fbPerSleeper) pos.push(['F&B reached ' + fmtGBP2(d.yt.fb / d.yt.sleepers) + ' a sleeper, above the ' + fmtGBP2(T.fbPerSleeper) + ' target.', 'fb', 'pt:fb']);
    if (ok(d.payPct) && d.payPct <= T.payrollPct) pos.push(['Payroll is ' + fmtPct(d.payPct, 1) + ' of revenue this month, inside the ' + T.payrollPct + '% target.', 'payroll', 'pt:pay']);
    if (d.tonight && d.tonight.rooms / LET >= 0.85) pos.push(['Tonight is ' + fmtPct(d.tonight.rooms / LET * 100, 0) + ' occupied.', 'frontOffice', 'n:' + S.today]);

    if (d.gap > 0) {
      con.push(['The month is forecast at ' + fmtGBP(d.mp.total) + ', ' + fmtGBP(d.gap) + ' short of the ' + fmtGBP(d.tgt) + ' target.', 'revenue', 'pt:rev', d.gap > d.tgt * 0.1 ? 'r' : 'a']);
      act.push(['Find ' + fmtGBP(d.gap / Math.max(1, d.left)) + ' a day of extra revenue for the rest of ' + monthLabel(d.ym) + ': rate, packages and group business.', 'revenue', 'pt:rev']);
    }
    if (ok(d.yf) && d.yt.total < d.yf * 0.95) con.push(['Yesterday closed ' + fmtGBP(d.yf - d.yt.total) + ' below its forecast (' + pctTxt(d.yt.total, d.yf) + ').', 'revenue', 'd:' + d.y, 'a']);
    if (d.yt.sleepers && d.yt.fb / d.yt.sleepers < T.fbPerSleeper) {
      var fps = d.yt.fb / d.yt.sleepers;
      con.push(['F&B was ' + fmtGBP2(fps) + ' a sleeper against ' + fmtGBP2(T.fbPerSleeper) + ' (food ' + fmtGBP2(d.yt.food / d.yt.sleepers) + ', drinks ' + fmtGBP2(d.yt.bev / d.yt.sleepers) + ').', 'fb', 'pt:fb', fps < T.fbPerSleeper * 0.8 ? 'r' : 'a']);
      act.push([fps < 0 ? 'Check yesterday’s F&B postings: they net to a negative, which usually means a manual correction.' : 'Brief the restaurant team on dinner and drinks upselling to residents tonight.', 'fb', fps < 0 ? 'day:' + d.y : 'pt:fb']);
    }
    if (ok(d.payPct) && d.payPct > T.payrollPct) { con.push(['Payroll is ' + fmtPct(d.payPct, 1) + ' of revenue this month against a ' + T.payrollPct + '% target.', 'payroll', 'pt:pay', d.payPct > T.payrollPct + 5 ? 'r' : 'a']); act.push(['Review this week’s rota against occupancy: cut hours on the low nights.', 'payroll', 'go:rota']); }
    if (d.low7.length) {
      con.push([d.low7.length + ' of the next 7 nights are under ' + T.lowOccPct + '% occupancy.', 'sales', 'pt:fwd', d.low7.length >= 4 ? 'r' : 'a']);
      act.push(['Launch a short-lead offer for ' + d.low7.slice(0, 3).map(function (x) { return labelShort(x.date); }).join(', ') + (d.low7.length > 3 ? ' and others' : '') + '.', 'sales', 'pt:fwd']);
    }
    if (d.pu && d.pu.lost >= T.cancelRooms) { con.push([d.pu.lost + ' room nights were cancelled or reduced since yesterday.', 'frontOffice', 'go:pace', 'a']); act.push(['Check the cancellations for a pattern (group, channel, rate) and re-sell the dates.', 'frontOffice', 'go:pace']); }
    if (d.mc && (d.mc.urgent || d.mc.over)) { con.push([d.mc.urgent + ' urgent and ' + d.mc.over + ' overdue maintenance jobs open.', 'maintenance', 'go:maint', d.mc.urgent ? 'r' : 'a']); act.push(['Clear the urgent HosFIX jobs before arrivals this afternoon.', 'maintenance', 'go:maint']); }
    if (ok(d.disc) && Math.abs(d.disc) >= 50) { con.push(['The end-of-day report and Guestline postings differ by ' + fmtGBP(Math.abs(d.disc)) + ' for ' + labelShort(d.y) + '.', 'finance', 'pt:fin', 'a']); act.push(['Reconcile ' + labelShort(d.y) + '’s postings with the end-of-day report.', 'finance', 'pt:fin']); }
    if (d.hkNeed && d.hkHours + 1 < d.hkNeed) { con.push(['Housekeeping has ' + d.hkHours + ' hours rostered today against about ' + d.hkNeed.toFixed(0) + ' needed.', 'housekeeping', 'pt:pay', 'a']); act.push(['Add housekeeping cover today or prioritise arrival rooms.', 'housekeeping', 'go:hk']); }
    var sa = S.sales && !S.sales.error ? S.sales : null;
    var ck = S.crd && S.crd.kpi;
    if (ck && ck.leftMonth > ck.newMonth) con.push(['More spa members left (' + ck.leftMonth + ') than joined (' + ck.newMonth + ') this month.', 'spa', 'go:spa', 'a']);
    if (ck && ck.overdueCount) con.push([ck.overdueCount + ' spa members are overdue, owing ' + fmtGBP(ck.overdueAmount) + '.', 'spa', 'go:spa', 'a']);

    var Cf = cnbReady();
    if (Cf && Cf.today.length) pos.push([Cf.today.length + ' function' + (Cf.today.length > 1 ? 's' : '') + ' today worth ' + fmtGBP(Cf.today.reduce(function (a, x) { return a + (x.net || 0); }, 0)) + ' net.', 'events', 'pt:evt']);
    var mk = d.H && d.H.market;
    if (mk && mk.events) d.low7.concat(fwdNights(30).filter(function (x) { return x.rooms / LET * 100 < T.lowOccPct; })).forEach(function (x) {
      mk.events.forEach(function (e) { var ed = parseEvDate(e.date); if (ed === x.date && !opp.some(function (o) { return o[0].indexOf(e.name) >= 0; })) opp.push([e.name + ' on ' + labelShort(ed) + ' while we are ' + fmtPct(x.rooms / LET * 100, 0) + ' full: a package for it could fill rooms.', 'sales', 'n:' + ed]); });
    });
    if (mk && mk.median != null && d.tonight && d.tonight.rooms) { var adr = (afRow(S.today) || {}).accomNet / d.tonight.rooms * 1.2; if (ok(adr) && adr > mk.median * 1.15) opp.push(['Our average rate tonight (' + fmtGBP(adr) + ' with VAT) is well above the rivals’ middle room-only rate (' + fmtGBP(mk.median) + '): value packages may win share on low nights.', 'revenue', 'go:comp']); }
    if (d.cov && d.yt.sleepers && d.cov.dinner.covers / d.yt.sleepers < 0.25) opp.push(['Only ' + fmtPct(d.cov.dinner.covers / d.yt.sleepers * 100, 0) + ' of sleepers dined last night: a resident dinner offer at check-in could lift F&B.', 'fb', 'pt:fb']);
    return { pos: pos, con: con, opp: opp, act: act };
  }
  function parseEvDate(s) {
    var m = /(\d{1,2})\s+([A-Za-z]{3})[a-z]*\s+(\d{4})/.exec(String(s || '')); if (!m) return null;
    var i = MONTHS.indexOf(m[2].charAt(0).toUpperCase() + m[2].slice(1, 3).toLowerCase()); return i < 0 ? null : m[3] + '-' + pad(i + 1) + '-' + pad(+m[1]);
  }

  function viewGM() {
    if (!S.perf || Date.now() - (S._perfAt || 0) > 5 * 60000) loadPerf();
    if (!S.hotel || Date.now() - (S._hotelAt || 0) > 5 * 60000) loadHotel();
    if (!S.covers) loadCovers(); loadAccounts(); cnbReady();
    crdReady();
    if (!S.data || !S.latestClosed) return '<div class="empty"><span class="spin dark"></span> &nbsp;Reading Guestline…</div>';
    var d = gmData(), T = d.T, n = gmNarrative(d), y = d.y;
    var waiting = [!S.perf && 'targets and payroll', !S.hotel && 'pick up', !S.cnb && 'functions', !S.covers && 'covers'].filter(Boolean);
    var red = n.con.filter(function (c) { return c[3] === 'r'; }).length, amber = n.con.length - red;
    var h = '<div class="gmhead"><div><b>Executive summary</b><span>' + DOW_L[new Date(S.today + 'T12:00:00Z').getUTCDay()] + ' ' + labelLong(S.today) + ' · trading to ' + labelShort(y) + '</span></div>' +
      '<div class="gmrag"><span class="r">' + red + '</span><span class="a">' + amber + '</span><span class="g">' + n.pos.length + '</span></div></div>';
    if (waiting.length) h += '<div class="foot-note"><span class="spin dark"></span> &nbsp;Still loading ' + waiting.join(', ') + '…</div>';

    /* 11 · the automatic narrative, shown first */
    var li = function (list, cls) { return list.map(function (x) { return '<li class="' + cls + (x[3] ? ' ' + x[3] : '') + '" data-drill="' + x[2] + '"><span>' + x[0] + '</span><em>' + esc(owner(x[1])) + ' · ' + OWN_LABEL[x[1]] + '</em></li>'; }).join(''); };
    h += '<div class="gmnar">' +
      (n.con.length ? '<h3>Needs attention</h3><ul>' + li(n.con.sort(function (a, b) { return a[3] === 'r' ? -1 : b[3] === 'r' ? 1 : 0; }), 'con') + '</ul>' : '<h3>Needs attention</h3><p class="dnote">Nothing is off target this morning.</p>') +
      (n.act.length ? '<h3>Actions today</h3><ul>' + li(n.act, 'act') + '</ul>' : '') +
      (n.opp.length ? '<h3>Opportunities</h3><ul>' + li(n.opp, 'opp') + '</ul>' : '') +
      (n.pos.length ? '<h3>Going well</h3><ul>' + li(n.pos, 'pos') + '</ul>' : '') + '</div>';

    /* 1 · yesterday */
    var yt = d.yt, lw = d.lw;
    h += ksec(1, labelShort(y) + ' against forecast, target and last week', [
      kr({ l: 'Revenue', a: fmtGBP(yt.total), tl: 'forecast', t: ok(d.yf) ? fmtGBP(d.yf) : null, v: ok(d.yf) ? varTxt(yt.total, d.yf) : '–', h: 'daily target ' + fmtGBP(d.dayTarget) + ' ' + varTxt(yt.total, d.dayTarget) + (lw ? ' · last week ' + fmtGBP(lw.total) + ' ' + pctTxt(yt.total, lw.total) : ''), rag: ragOf(yt.total, ok(d.yf) ? d.yf : d.dayTarget, true, 5), go: 'd:' + y }),
      kr({ l: 'Rooms sold', a: fmtInt(yt.rooms), v: lw ? varTxt(yt.rooms, lw.rooms, false) : '', h: 'occupancy ' + fmtPct(yt.occ, 0) + (lw ? ' · last week ' + fmtInt(lw.rooms) : ''), rag: lw ? ragOf(yt.rooms, lw.rooms, true, 10) : '', go: 'k:occ' }),
      kr({ l: 'ADR', a: fmtGBP2(yt.adr), v: lw ? varTxt(yt.adr, lw.adr, 2) : '', h: lw ? 'last week ' + fmtGBP2(lw.adr) : '', rag: lw ? ragOf(yt.adr, lw.adr, true, 5) : '', go: 'k:adr' }),
      kr({ l: 'RevPAR', a: fmtGBP2(yt.revpar), v: lw ? varTxt(yt.revpar, lw.revpar, 2) : '', h: lw ? 'last week ' + fmtGBP2(lw.revpar) : '', rag: lw ? ragOf(yt.revpar, lw.revpar, true, 5) : '', go: 'k:revpar' })
    ], 'Daily target is the month’s ' + fmtGBP(monthTarget(y.slice(0, 7))) + ' spread evenly. Monthly budgets in the accounts run only to September, so the target stands in for budget.');

    /* 2 · month */
    var mp = d.mp;
    h += ksec(2, monthLabel(d.ym) + ' revenue', [
      kr({ l: 'Month to date', a: fmtGBP(mp.act.total), v: varTxt(mp.act.total, d.pmSame.total), h: 'same days of ' + monthLabel(d.pm) + ' ' + fmtGBP(d.pmSame.total), rag: ragOf(mp.act.total, d.pmSame.total, true, 5), go: 'mclosed' }),
      kr({ l: 'Month forecast', a: fmtGBP(mp.total), t: fmtGBP(d.tgt), v: varTxt(mp.total, d.tgt), h: 'closed + on the books · ' + monthLabel(d.pm) + ' finished at ' + fmtGBP(d.pmAll.total), rag: ragOf(mp.total, d.tgt, true, 10), go: 'mtotal' }),
      kr({ l: d.gap > 0 ? 'Shortfall' : 'Ahead of target', a: '<span class="' + (d.gap > 0 ? 'dn' : 'up') + '">' + fmtGBP(Math.abs(d.gap)) + '</span>', h: d.gap > 0 ? fmtGBP(d.gap / Math.max(1, d.left)) + ' a day needed for ' + d.left + ' days' : 'on what is closed and booked', rag: d.gap > 0 ? (d.gap > d.tgt * 0.1 ? 'r' : 'a') : 'g', go: 'pt:rev' })
    ]);

    /* 3 · F&B */
    var mt = d.mtd, fy = yt.sleepers ? yt.fb / yt.sleepers : null, fm = mt.sleepers ? mt.fb / mt.sleepers : null;
    h += ksec(3, 'Food and beverage', [
      kr({ l: 'F&amp;B per sleeper · yesterday', a: fmtGBP2(fy), t: fmtGBP2(T.fbPerSleeper), v: varTxt(fy, T.fbPerSleeper, 2), h: 'food ' + fmtGBP2(yt.sleepers ? yt.food / yt.sleepers : null) + ' (target ' + fmtGBP2(T.foodPerSleeper) + ') · drinks ' + fmtGBP2(yt.sleepers ? yt.bev / yt.sleepers : null) + ' (target ' + fmtGBP2(T.bevPerSleeper) + ')', rag: ragOf(fy, T.fbPerSleeper, true, 10), go: 'pt:fb' }),
      kr({ l: 'F&amp;B per sleeper · month', a: fmtGBP2(fm), t: fmtGBP2(T.fbPerSleeper), v: varTxt(fm, T.fbPerSleeper, 2), h: fmtGBP(mt.fb) + ' over ' + fmtInt(mt.sleepers) + ' sleepers', rag: ragOf(fm, T.fbPerSleeper, true, 10), go: 'pt:fb' }),
      kr({ l: 'F&amp;B per occupied room', a: fmtGBP2(yt.rooms ? yt.fb / yt.rooms : null), v: lw && lw.rooms ? varTxt(yt.fb / yt.rooms, lw.fb / lw.rooms, 2) : '', h: 'month ' + fmtGBP2(mt.rooms ? mt.fb / mt.rooms : null) + (lw && lw.rooms ? ' · last week ' + fmtGBP2(lw.fb / lw.rooms) : ''), go: 'pt:fb' }),
      kr({ l: 'Covers', a: d.cov ? fmtInt(d.cov.breakfast.covers + d.cov.lunch.covers + d.cov.dinner.covers) : '–', v: d.cov && d.covLw ? varTxt(d.cov.breakfast.covers + d.cov.lunch.covers + d.cov.dinner.covers, d.covLw.breakfast.covers + d.covLw.lunch.covers + d.covLw.dinner.covers, false) : '', h: d.cov ? 'breakfast ' + d.cov.breakfast.covers + ' · lunch ' + d.cov.lunch.covers + ' · dinner ' + d.cov.dinner.covers + (yt.sleepers ? ' · ' + fmtPct(d.cov.dinner.covers / yt.sleepers * 100, 0) + ' of sleepers dined' : '') : 'loading…', go: 'tab:cov' })
    ]);

    /* 4 · today */
    var D = d.desk || {}, tn = d.tonight || { rooms: 0 }, C = cnbReady(), fnToday = C ? C.today : null;
    h += ksec(4, 'Today', [
      kr({ l: 'Occupancy tonight', a: fmtPct(tn.rooms / LET * 100, 0), t: T.lowOccPct + '%', v: '', h: fmtInt(tn.rooms) + ' rooms' + (tn.sleepers ? ' · ' + tn.sleepers + ' sleepers' : '') + (tn.blocks ? ' · ' + tn.blocks + ' in groups' : ''), rag: ragOf(tn.rooms / LET * 100, T.lowOccPct, true, 0), go: 'n:' + S.today }),
      kr({ l: 'Arrivals and departures', a: (D.arrivals ? fmtInt(D.arrivals.rooms) : '–') + ' / ' + (D.departures != null ? fmtInt(D.departures) : '–'), h: D.arrivals ? fmtInt(D.arrivals.adults) + ' adults arriving · departures worked out' : 'live from Guestline', go: 'go:desk' }),
      fnToday ? kr({ l: 'Functions today', a: fmtInt(fnToday.length), h: fnToday.length ? fnToday.map(function (x) { return esc(x.name) + (x.start ? ' ' + x.start : '') + (x.room ? ' · ' + esc(x.room) : ''); }).join(' · ') : 'none in Guestline', go: 'pt:evt' })
        : kr({ l: 'Events today', a: fmtInt(d.evToday.length), h: d.evToday.length ? d.evToday.map(function (e) { return esc(e.event || e.company || 'Event') + (e.pax ? ' (' + e.pax + ')' : ''); }).join(' · ') : 'none confirmed in HosSALES', go: 'go:venue' }),
      kr({ l: 'Staff rostered', a: d.payToday ? fmtInt(d.payToday.people) : '–', h: d.payToday ? fmtGBP(d.payToday.cost) + ' · ' + d.payToday.hours + ' hours · housekeeping ' + d.hkHours + 'h for about ' + d.hkNeed.toFixed(0) + 'h of rooms' : 'loading…', rag: d.payToday && d.hkNeed ? (d.hkHours + 1 >= d.hkNeed ? 'g' : 'a') : '', go: 'go:rota' })
    ]);

    /* 5 · next 7 days */
    h += ksec(5, 'Next seven days', [
      kr({ l: 'Occupancy', a: fmtPct(d.n7occ, 0), t: T.lowOccPct + '%', v: '', h: fmtInt(d.n7rooms) + ' room nights · ' + d.low7.length + ' nights under ' + T.lowOccPct + '%', rag: d.low7.length >= 4 ? 'r' : d.low7.length ? 'a' : 'g', go: 'pt:fwd' }),
      kr({ l: 'Revenue on the books', a: fmtGBP(d.n7rev), t: fmtGBP(d.dayTarget * 7), v: varTxt(d.n7rev, d.dayTarget * 7), h: 'against 7 days of the daily target', rag: ragOf(d.n7rev, d.dayTarget * 7, true, 20), go: 'pt:fwd' }),
      kr({ l: 'Pick up since yesterday', a: d.pu7 ? signed(d.pu7.rooms) + ' rooms' : '–', h: d.pu7 ? signed(d.pu7.rev, fmtGBP) + ' in the next 7 nights · ' + signed(d.pu.rooms) + ' rooms on all dates' : 'loading…', rag: d.pu7 ? (d.pu7.rooms >= 0 ? 'g' : 'a') : '', go: 'go:pace' }),
      kr({ l: 'Cancelled or reduced', a: d.pu ? fmtInt(d.pu.lost) + ' rooms' : '–', t: '< ' + T.cancelRooms, h: d.puWeek ? 'net ' + signed(d.puWeek.rooms) + ' rooms over the last week' : '', rag: d.pu ? (d.pu.lost >= T.cancelRooms ? 'r' : 'g') : '', go: 'go:pace' })
    ]);

    /* 6 · payroll and profitability */
    var A = d.acc, nop = A ? accLine(A, 'pl', 'Net Operating Profit') : null, rev = A ? accLine(A, 'pl', 'TOTAL REVENUE') : null, nopB = A ? accLine(A, 'pl', 'Net Operating Profit', 'mb') : null;
    var depts = d.payToday ? d.payToday.depts.slice(0, 3).map(function (x) { return esc(x.name) + ' ' + fmtGBP(x.cost); }).join(' · ') : '';
    h += ksec(6, 'Payroll and profitability', [
      kr({ l: 'Payroll % of revenue · month', a: fmtPct(d.payPct, 1), t: T.payrollPct + '%', v: ok(d.payPct) ? varTxt(d.payPct, T.payrollPct, 'pct').replace('up', 'x').replace('dn', 'up').replace('x', 'dn') : '', h: d.P ? fmtGBP(d.payMtd) + ' rostered against ' + fmtGBP(d.mtd.total) + ' revenue' : 'loading…', rag: ragOf(d.payPct, T.payrollPct, false, 10), go: 'pt:pay' }),
      kr({ l: 'Today by department', a: d.payToday ? fmtGBP(d.payToday.cost) : '–', h: depts, go: 'pt:pay' }),
      kr({ l: 'Net operating profit · ' + (A ? esc(A.meta.periodShort) : 'accounts'), a: fmtGBP(nop), t: ok(nopB) ? fmtGBP(nopB) : null, v: varTxt(nop, nopB), h: rev ? fmtPct(nop / rev * 100, 0) + ' of revenue · payroll ' + fmtPct((accLine(A, 'pl', 'Total Payroll % Sales') || 0) * 100, 0) + ' of sales' : 'loading accounts…', rag: ragOf(nop, nopB, true, 20), go: 'pt:fin' })
    ], 'Rostered cost excludes employer NI, pension, holiday pay and agency. Profit comes from the latest published management accounts.');

    /* 7 · sales and marketing */
    var sa = S.sales && !S.sales.error ? S.sales : null, E = d.P ? d.P.events : null, ch = d.H && d.H.channels, ota = ch && ch.list ? ch.list.filter(function (c) { return c.name === 'OTA'; })[0] : null, sp = S.spa && S.spa.month;
    var mk = d.H && d.H.market, hn = d.H && d.H.nights && d.H.nights[0], adrT = hn && hn.adr ? hn.adr : d.tonight && d.tonight.rooms ? (+(afRow(S.today) || {}).accomNet || 0) / d.tonight.rooms : null;
    h += ksec(7, 'Sales and marketing', [
      kr({ l: 'Rooms pick up · all dates', a: d.pu ? signed(d.pu.rooms) : '–', h: d.pu ? signed(d.pu.revenue, fmtGBP) + ' since yesterday' + (ota ? ' · OTA ' + fmtPct(ota.share * 100, 0) + ' of the next 30 nights' : '') : '', rag: d.pu ? (d.pu.rooms >= 0 ? 'g' : 'a') : '', go: 'go:pace' }),
      kr({ l: 'Functions booked this month', a: C ? fmtGBP(C.totals.bookedThisMonthNet) : '–', t: ok(T.eventsMonthly) ? fmtGBP(T.eventsMonthly) : null, v: ok(T.eventsMonthly) && C ? varTxt(C.totals.bookedThisMonthNet, T.eventsMonthly) : '', h: C ? C.totals.bookedThisMonth + ' new function bookings in Guestline since the 1st' : 'loading Guestline…', rag: ok(T.eventsMonthly) && C ? ragOf(C.totals.bookedThisMonthNet, T.eventsMonthly * (+S.today.slice(8, 10) / daysInMonth(d.ym)), true, 15) : '', go: 'go:sales' }),
      C ? kr({ l: 'Functions on the books', a: fmtInt(C.totals.aheadCount), h: fmtGBP(C.totals.aheadNet) + ' net over the next six months', go: 'go:sales' }) : '',
      kr({ l: 'Spa members', a: S.crd && S.crd.kpi ? fmtInt(S.crd.kpi.activeMembers) : '–', h: S.crd && S.crd.kpi ? S.crd.kpi.newMonth + ' joined · ' + S.crd.kpi.leftMonth + ' left this month' : 'ClubRight', rag: S.crd && S.crd.kpi ? (S.crd.kpi.newMonth >= S.crd.kpi.leftMonth ? 'g' : 'a') : '', go: 'go:spa' }),
      kr({ l: 'Rivals’ cheapest rates', a: mk && mk.median != null ? fmtGBP(mk.median) : '–', h: mk ? 'middle of ' + mk.comps.length + ' rivals · ours tonight ' + fmtGBP2(ok(adrT) ? adrT * 1.2 : null) + ' with VAT' : 'loading…', go: 'go:comp' })
    ]);

    /* 8 · guests, maintenance, health and safety */
    h += ksec(8, 'Guests and maintenance', [
      kr({ l: 'Maintenance jobs open', a: d.mc ? fmtInt(d.mc.open) : '–', t: '0 urgent', h: d.mc ? d.mc.urgent + ' urgent · ' + d.mc.over + ' open over 24 hours' : 'loading HosFIX…', rag: d.mc ? (d.mc.urgent ? 'r' : d.mc.over ? 'a' : 'g') : '', go: 'go:maint' }),
      kr({ l: 'Rooms out of service · month', a: fmtInt(d.mtd.oos), h: 'about ' + fmtGBP(d.mtd.oosLoss) + ' of room revenue lost', rag: d.mtd.oos ? 'a' : 'g', go: 'pt:fwd' }),
      kr({ l: 'Guest satisfaction and complaints', a: '–', h: 'not connected: needs review scores and a complaints log' })
    ]);

    /* 9 · financial position */
    h += ksec(9, 'Financial position', [
      kr({ l: 'End of day against Guestline · ' + labelShort(y), a: ok(d.disc) ? fmtGBP(d.disc) : '–', t: '£0', h: 'difference between the end-of-day report and what was posted', rag: ok(d.disc) ? (Math.abs(d.disc) >= 50 ? 'a' : 'g') : '', go: 'pt:fin' }),
      kr({ l: 'Outstanding guest balances', a: '–', h: 'not connected: Guestline ledger methods aren’t switched on' }),
      kr({ l: 'Sales ledger and deposits held', a: '–', h: 'not connected: Guestline ledger and Xero' })
    ]);

    /* 10 · since reopening */
    var lm = d.months[d.months.length - 1], pm2 = d.months[d.months.length - 2];
    h += ksec(10, 'Since reopening', [
      kr({ l: 'Cumulative revenue', a: fmtGBP(d.cum), h: '3 Mar 2026 to ' + labelShort(y), go: 'pt:year' }),
      kr({ l: lm ? monthLabel(lm.m) + ' against ' + monthLabel(pm2.m) : 'Last month', a: lm ? fmtGBP(lm.t) : '–', v: lm && pm2 ? varTxt(lm.t, pm2.t) : '', h: lm && pm2 ? monthLabel(pm2.m) + ' ' + fmtGBP(pm2.t) : '', rag: lm && pm2 ? ragOf(lm.t, pm2.t, true, 5) : '', go: 'pt:year' }),
      kr({ l: '2027 run rate', a: fmtGBP(d.months.slice(-3).reduce(function (a, x) { return a + x.t; }, 0) / 3 * 12), t: fmtGBP(T.annual2027), v: varTxt(d.months.slice(-3).reduce(function (a, x) { return a + x.t; }, 0) / 3 * 12, T.annual2027), h: 'last three months × 4', rag: ragOf(d.months.slice(-3).reduce(function (a, x) { return a + x.t; }, 0) / 3 * 12, T.annual2027, true, 15), go: 'pt:year' })
    ]);

    h += '<div class="tools"><button type="button" class="tool" data-drill="cov"><b>What’s automated</b><span>And what needs another system connected</span></button>' +
      '<button type="button" class="tool" data-host="ask" data-q="Give me today’s GM executive summary for Brandon Hall in five bullet points"><b>Ask Host</b><span>Talk it through</span></button></div>';
    return h;
  }

  /* Which parts are automatic today, which are partial, and what each missing one needs. */
  var COVERAGE = [
    ['Automatic now', 'g', [
      'Yesterday, month to date and month forecast from Guestline and the 06:00 A&amp;F, against the morning forecast, target, last week and last month',
      'Rooms, occupancy, ADR, RevPAR, pick up and cancellations by night',
      'F&amp;B revenue per sleeper and per room, F&amp;B share, covers and spend per cover (Guestline and the tills)',
      'Arrivals today, rooms and sleepers tonight, 7 and 30 night outlook, low-occupancy dates',
      'Rostered payroll by department and as a % of revenue (rota × pay rates)',
      'Function bookings, new business and group room blocks (Guestline)',
      'Spa members, visits, joiners, leavers and membership income (ClubRight)',
      'Maintenance jobs (HosFIX), rooms out of service, end-of-day against Guestline postings',
      'Functions today, booked ahead and held, with room, times and value (Guestline function bookings; delegates come from HosSALES)',
      'Rival rates, offers and local events (Host’s market check)',
      'Cumulative revenue and month-on-month growth since reopening']],
    ['Partly automatic', 'a', [
      'Budget: the accounts hold monthly budgets only to September 2026, so the £250,000 target stands in',
      'Profit, payroll %, agency and F&amp;B gross profit: from the monthly management accounts, a month or more behind',
      'Departures: worked out from rooms and arrivals, not Guestline’s departure list',
      'Staffing: rostered hours, not hours actually clocked (MyHos clock-ins could replace this)',
      'Residents dining: dinner covers against sleepers, because the tills don’t mark residents']],
    ['Needs another system connected', 'r', [
      '<b>Finance:</b> Xero live feed for daily costs, purchases, cash and the sales ledger; Guestline ledger methods for guest balances, deposits and city ledger',
      '<b>HR:</b> actual hours from clock-ins or payroll, agency hours, sickness and absence',
      '<b>F&amp;B:</b> supplier invoices matched to sales for live gross profit (HosBUSINESS has the start of this), restaurant table bookings',
      '<b>Sales and marketing:</b> website and booking-engine conversion, email and social results',
      '<b>Spa:</b> treatment bookings and revenue, swim school and pool admissions',
      '<b>Guests:</b> Google, TripAdvisor and Booking.com review scores, a complaints log in HosDesk',
      '<b>Health and safety:</b> the accident book and food safety records']]
  ];
  function coverageHtml() {
    return '<h2>What the summary can do on its own</h2>' + COVERAGE.map(function (g) {
      return '<h3><i class="rag ' + g[1] + '"></i>' + g[0] + '</h3><ul class="covl">' + g[2].map(function (x) { return '<li>' + x + '</li>'; }).join('') + '</ul>';
    }).join('');
  }

  /* ================= HOST (the AI general manager) =================
     Host lives at /host/ on the same site. It opens full screen over this app, signed in with the same person
     (the sign-in passes its token through). Create tiles start Host's own guided design conversation. */
  /* In-app frames: Host and the HosPRO portal tools open inside the app, between its header and bottom bar,
     so everything stays in one place and one look. Same site, so the frames can be driven directly. */
  function frameBox() {
    var ov = $('appframe');
    if (!ov) {
      ov = document.createElement('div'); ov.id = 'appframe'; ov.className = 'appframe';
      ov.innerHTML = '<div class="af-bar" id="af-bar"><button type="button" id="af-back">‹ Back</button><b id="af-title"></b><button type="button" id="af-act"></button></div>' +
        '<iframe id="af-host" title="Host" allow="microphone; clipboard-write"></iframe><iframe id="af-portal" title="HosPRO"></iframe>';
      document.body.appendChild(ov);
      $('af-back').addEventListener('click', function () { closeFrames(); if (S.view === 'host') setView('home'); });
      window.addEventListener('resize', placeFrame);
    }
    return ov;
  }
  function placeFrame() {
    var ov = $('appframe'); if (!ov) return;
    var top = document.querySelector('.top'), nav = $('nav');
    ov.style.top = (top ? top.getBoundingClientRect().bottom : 0) + 'px';
    ov.style.bottom = (nav ? nav.getBoundingClientRect().height : 0) + 'px';
  }
  function showFrame(which, title, act) {
    var ov = frameBox(); ov.classList.add('on'); ov.setAttribute('data-f', which); document.body.classList.add('framed');
    $('af-title').textContent = title; var ab = $('af-act'); ab.textContent = act ? act[0] : ''; ab.style.visibility = act ? 'visible' : 'hidden'; ab.onclick = act ? act[1] : null;
    placeFrame();
  }
  function closeFrames() { var ov = $('appframe'); if (ov) ov.classList.remove('on'); document.body.classList.remove('framed'); S._frame = null; markNav(); }
  function closeHost() { closeFrames(); }
  /* Light/dark. Stored per phone; "auto" follows the phone's own setting. */
  var THEME_KEY = 'host_theme';
  function themeChoice() { try { return localStorage.getItem(THEME_KEY) || 'light'; } catch (e) { return 'light'; } }
  function themeNow() { var t = themeChoice(); return t === 'auto' ? (window.matchMedia && matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light') : t; }
  function applyTheme(t) {
    if (t) { try { localStorage.setItem(THEME_KEY, t); } catch (e) {} }
    var now = themeNow(); document.documentElement.setAttribute('data-theme', now);
    var m = document.querySelector('meta[name="theme-color"]'); if (m) m.setAttribute('content', now === 'dark' ? '#060e1f' : '#14232f');
    Array.prototype.forEach.call(document.querySelectorAll('#s-theme button'), function (b) { b.classList.toggle('on', b.getAttribute('data-t') === themeChoice()); });
    var fr = $('af-host'); if (fr && fr.getAttribute('src')) themeHost(fr.contentWindow);
  }
  /* Host's own page is dark navy. In light mode the app lays its light stylesheet over it; the frame stays
     hidden until that stylesheet has loaded, so there is no dark flash. In dark mode Host keeps its own look. */
  function themeHost(w, done) {
    var finish = function () { if (done) { var d0 = done; done = null; d0(); } };
    try {
      var d = w.document, want = themeNow() === 'dark' ? 'host-dark' : 'host-light';
      if (!d || !d.head) { finish(); return; }
      if (!d.getElementById('host-font')) { var f = d.createElement('link'); f.id = 'host-font'; f.rel = 'stylesheet'; f.href = 'https://fonts.googleapis.com/css2?family=IBM+Plex+Sans:wght@400;500;600&display=swap'; d.head.appendChild(f); }
      if (d.getElementById(want)) { finish(); return; }
      ['host-light', 'host-dark'].forEach(function (id) { var o = d.getElementById(id); if (o) o.parentNode.removeChild(o); });
      var l = d.createElement('link'); l.id = want; l.rel = 'stylesheet'; l.href = '/biz/' + want + '.css?v=12';
      l.onload = finish; l.onerror = finish; d.head.appendChild(l);
      setTimeout(finish, 2500);
    } catch (e) { finish(); }
  }
  function openHost(act, arg) {
    frameBox(); var fr = $('af-host'); S._frame = 'host';
    showFrame('host', 'Ask Host', ['New chat', function () { hostCall('home'); }]); markNav();
    S._hostAct = [act, arg];
    if (!fr.getAttribute('src')) {
      fr.style.opacity = '0';
      fr.addEventListener('load', function () {
        themeHost(fr.contentWindow, function () { fr.style.opacity = '1'; });
        setTimeout(function () { var a = S._hostAct; S._hostAct = null; if (a) hostCall(a[0], a[1]); }, 600);
      });
      fr.setAttribute('src', '/host/');
    } else { S._hostAct = null; themeHost(fr.contentWindow); hostCall(act, arg); }
  }
  function hostCall(act, arg) {
    try {
      var w = $('af-host').contentWindow; if (!w) return;
      if (act === 'create' && w.openCreate) { if (arg && w.startCreate && /^[a-z]+$/.test(arg)) w.startCreate(arg); else w.openCreate(arg || ''); }
      else if (act === 'ask' && w.ask && arg) w.ask(arg, { fresh: true });
      else if (act === 'comp' && w.openComp) w.openComp();
      else if (act === 'reports' && w.openReports) w.openReports();
      else if (act === 'today' && w.goToday) w.goToday();
      else if (act === 'home' && w.goHome) w.goHome(false);
    } catch (e) {}
  }
  /* HosPRO portal tools (HosSALES, HosVENUE, HosTIME). The portal keeps its own sign-in; once signed in,
     the tool opens straight on the right tab. */
  var PORTAL = {
    eventPack: ['Event Pack', 'HosSALES'], profit: ['Profit Tool', 'HosSALES'], pipeline: ['Sales Pipeline', 'HosSALES'], quotes: ['Quotes and proposals', 'HosSALES'],
    rooms: ['Meeting Rooms', 'HosVENUE'], groupconfig: ['Room Configurator', 'HosVENUE'], corpdb: ['Corporate Database', 'HosVENUE'], corprates: ['Corporate Rates', 'HosVENUE'], packages: ['Packages', 'HosVENUE'],
    rotaTime: ['Live attendance', 'HosTIME']
  };
  function openPortal(tab) {
    var p = PORTAL[tab] || [tab, 'HosPRO'];
    frameBox(); var fr = $('af-portal'); S._frame = 'portal';
    showFrame('portal', p[0], ['Full screen', function () { window.open('/#' + tab, '_blank'); }]); markNav();
    S._portalTab = tab; clearInterval(S._portalPoll);
    function go() {
      var w = fr.contentWindow, tries = 0;
      S._portalPoll = setInterval(function () {
        tries++;
        try {
          var signed = w.eval('typeof SESSION !== "undefined" && !!SESSION');
          if (signed && typeof w.switchTab === 'function') { clearInterval(S._portalPoll); w.switchTab(S._portalTab); }
        } catch (e) {}
        if (tries > 400) clearInterval(S._portalPoll);   // stop after ~3 minutes waiting for the sign-in
      }, 450);
    }
    var cur = fr.getAttribute('src');
    if (cur !== '/') { fr.onload = go; fr.setAttribute('src', '/'); } else go();
  }
  function markNav() {
    Array.prototype.forEach.call(document.querySelectorAll('#nav button'), function (b) {
      var v = b.getAttribute('data-v'); b.classList.toggle('on', S._frame === 'host' ? v === 'host' : S._frame ? false : (v === S.view || (v === 'home' && !(MODULES[S.view] || {}).nav)));
    });
  }
  function hostSignedIn(j) {
    // Store Host's token when the sign-in gave one, so Host opens without asking again.
    try { if (j && j.hostToken) { localStorage.setItem(HOST_KEY, j.hostToken); localStorage.setItem(HOST_USER, JSON.stringify(j.hostUser || {})); } } catch (e) {}
  }

  /* ================= SALES ================= */
  var EVENT_NAME = { wedding: 'Wedding', meeting: 'Meeting or conference', birthday: 'Birthday', celebration: 'Celebration', funeral: 'Celebration of life', christmas: 'Christmas or New Year', other: 'Other' };
  var STATUS_PILL = { enquiry: ['Enquiry', 'grey'], provisional: ['Provisional', 'amber'], confirmed: ['Confirmed', 'green'], cancelled: ['Cancelled', 'red'] };
  function kpiStat(v, l, cls, drill) { return '<div class="stat ' + (cls || '') + (drill ? ' tap" role="button" tabindex="0" data-drill="' + drill : '') + '"><b>' + fmtInt(v) + '</b><span>' + l + '</span></div>'; }

  /* ================= ON THE BOOKS + FORECAST ================= */
  function viewOTB() {
    var o = S.otb, from, to;
    if (o.mode === 'custom' && o.from && o.to) { from = o.from; to = o.to < o.from ? o.from : o.to; }
    else { var n = +o.mode || 14; from = S.today; to = shift(S.today, n - 1); }
    if (diffDays(from, to) > 92) to = shift(from, 92);
    var m = fcModel();
    var h = seg('otbseg', [['7', '7 nights'], ['14', '14 nights'], ['30', '30 nights'], ['custom', 'Pick dates']], o.mode);
    if (o.mode === 'custom') {
      h += '<div class="dates"><label>From<input type="date" id="otb-from" value="' + (o.from || S.today) + '"></label><label>To<input type="date" id="otb-to" value="' + (o.to || shift(S.today, 13)) + '"></label></div>';
    }
    var list = [], booked = 0, fcRooms = 0, rev = 0, fcRev = 0, nights = 0, guests = 0, low = 0;
    for (var d = from; d <= to; d = shift(d, 1)) {
      var x = S.byDay[d], r;
      if (d < S.today && x && isClosed(x)) { var p = dayParts(x); r = { d: d, actual: true, so: +x.so || 0, fc: +x.so || 0, acc: p.acc, fcRev: p.acc, guests: +x.sl || 0 }; }
      else { var f = forecastNight(d); r = { d: d, so: f.ob.so, fc: f.fc, acc: f.ob.acc, fcRev: f.fcRev, guests: f.guests, has: f.has }; }
      list.push(r); nights++; booked += r.so; fcRooms += r.fc; rev += r.acc; fcRev += r.fcRev; guests += r.guests;
      if (r.fc / LET < 0.3) low++;
    }
    var avail = LET * nights;
    h += '<div class="hero fc"><div class="hl">' + labelShort(from) + ' to ' + labelShort(to) + '</div>' +
      '<div class="two"><div><div class="rev">' + fmtPct(fcRooms / avail * 100, 0) + '</div><div class="sub">booked plus pick up</div></div>' +
      '<div><div class="rev muted">' + fmtPct(booked / avail * 100, 0) + '</div><div class="sub">booked now</div></div></div>' +
      '<div class="fc-bar"><span class="b" style="width:' + (booked / avail * 100).toFixed(1) + '%"></span><span class="p" style="width:' + ((fcRooms - booked) / avail * 100).toFixed(1) + '%"></span></div>' +
      '<div class="hstats"><div><b>' + fmtInt(booked) + '</b><span>rooms booked</span></div><div><b>+' + fmtInt(fcRooms - booked) + '</b><span>pick up</span></div>' +
      '<div><b>' + fmtGBP(fcRev) + '</b><span>forecast rooms revenue</span></div><div><b>' + fmtInt(guests) + '</b><span>forecast guests</span></div></div></div>';
    if (!S.books) loadBooks();
    h += '<div class="bs2" style="margin:0 4px 8px">Tap a night to see the room types booked.</div>';
    if (low) h += '<div class="note warn">' + low + ' night' + (low > 1 ? 's are' : ' is') + ' under 30% even with pick up.</div>';
    h += '<div class="card list">' + list.map(function (r) {
      var occ = r.fc / LET * 100, cls = occ < 30 ? 'low' : occ >= 90 ? 'high' : '';
      var tag = r.d === S.today ? 'Tonight' : r.actual ? 'Actual' : '';
      var open = !r.actual && S.otbOpen[r.d];
      return '<div class="orow tap ' + cls + (open ? ' open' : '') + '" role="button" tabindex="0" data-od="' + r.d + '"><div class="od"><b>' + labelShort(r.d) + '</b>' + (tag ? '<small>' + tag + '</small>' : '') + '</div>' +
        '<div class="ob"><div class="hbar two"><span class="bk" style="width:' + (r.so / LET * 100).toFixed(1) + '%"></span><span class="pk" style="width:' + ((r.fc - r.so) / LET * 100).toFixed(1) + '%"></span></div>' +
        '<small>' + fmtInt(r.so) + ' booked' + (r.fc > r.so ? ' · +' + (r.fc - r.so) + ' pick up' : '') + (r.so ? ' · ' + fmtGBP(r.acc / r.so) + ' ADR' : '') + '</small></div>' +
        '<div class="ov"><b>' + fmtPct(occ, 0) + '</b><small>' + fmtInt(r.fc) + ' rooms</small></div></div>' + (open ? otbExpand(r) : '');
    }).join('') + '</div>' +
      '<div class="foot-note">Forecast = the average final rooms for that weekday over the last six months, never below what is already booked. ' +
      (ok(m.mae) ? 'Over the last ' + m.tested + ' nights it was within ±' + Math.round(m.mae) + ' rooms on average' + (ok(m.bias) && Math.abs(m.bias) >= 1 ? ', and tends to ' + (m.bias > 0 ? 'under' : 'over') + '-forecast by about ' + Math.round(Math.abs(m.bias)) : '') + '. ' : '') +
      'Same method as the HosBUSINESS Forecast tab. Net of VAT.</div>';
    return h;
  }

  function otbExpand(r) {
    var f = forecastNight(r.d), n = f.ob;
    return '<div class="oexp"><div class="ostats">' +
      '<div><b>' + fmtInt(n.so) + '</b><span>booked</span></div><div><b>+' + fmtInt(Math.max(0, f.pickup)) + '</b><span>pick up</span></div>' +
      '<div><b>' + (n.so ? fmtGBP2(n.acc / n.so) : '–') + '</b><span>ADR</span></div><div><b>' + fmtGBP(n.total) + '</b><span>on the books</span></div></div>' +
      '<div class="oh">Room types booked</div>' + roomTypesHtml(r.d) +
      '<button type="button" class="more" data-drill="n:' + r.d + '">More for ' + labelShort(r.d) + '</button></div>';
  }

  /* ---------- feed strip ---------- */
  function relTime(isoS) {
    var d = new Date(isoS); if (isNaN(d.getTime())) return 'recently';
    var m = Math.round((Date.now() - d.getTime()) / 60000);
    if (m < 1) return 'just now'; if (m < 60) return m + ' min ago';
    var h = Math.round(m / 60); if (h < 24) return h + ' h ago';
    return Math.round(h / 24) + ' d ago';
  }
  function paintGl() {
    var g = $('glstat'); if (!g) return;
    var st = S.off ? 'off' : S.stale ? 'stale' : S.data && S.data.built ? 'live' : 'wait';
    g.className = 'gl ' + st;
    g.title = st === 'live' ? 'Guestline connected, updated ' + relTime(S.data.built) : st === 'stale' ? 'Guestline may be out of date' : st === 'off' ? 'Guestline not connected' : 'Checking Guestline';
  }
  function paintFeed() {
    paintGl();
    var el = $('feed'); if (!el) return;
    el.className = 'feed-strip'; el.onclick = loadData;
    if (['desk', 'maint', 'hk', 'rota'].indexOf(S.view) >= 0) { el.textContent = 'Live from ' + ({ desk: 'Front Desk', maint: 'HosFIX', hk: 'HosHouse', rota: 'the staff rota' })[S.view]; return; }
    if (S.view === 'sales') { el.textContent = 'Live from HosSALES enquiries'; return; }
    if (S.view === 'create' || S.view === 'brand') { el.textContent = 'Brandon Hall brand, photos and menus'; el.onclick = null; return; }
    if (S.off) { el.classList.add('off'); el.textContent = 'Not connected · tap to retry'; }
    else if (S.stale && S.data && S.data.built) { el.classList.add('stale'); el.textContent = 'Guestline updated ' + relTime(S.data.built) + ' · may be stale'; }
    else if (S.data && S.data.built) el.textContent = 'Guestline · to ' + (S.latestClosed ? labelShort(S.latestClosed) : '–') + ' · updated ' + relTime(S.data.built);
    else { el.textContent = 'Checking feed…'; el.onclick = null; }
  }

  /* ---------- paint ---------- */
  var external = {};   // modules registered by ops.js: { render(host), after(host) }
  function paint() {
    paintFeed();
    var mod = MODULES[S.view] || {};
    document.body.classList.toggle('no-chips', !mod.chips);
    var main = $('main'), host = main;
    if (!mod.nav) {
      main.innerHTML = '<div class="secbar"><button type="button" class="back" id="go-home">‹ Home</button><h1>' + mod.title + '</h1></div>' + introHtml(S.view) + '<div id="sec" class="sec"></div>';
      host = $('sec'); $('go-home').addEventListener('click', function () { setView('home'); });
    }
    if (S.view === 'desk' && external.desk) { host.innerHTML = '<div id="fdlive">' + deskLive() + '</div><div id="opsdesk"></div>'; wireView(); external.desk.render($('opsdesk')); return; }
    if (external[S.view]) { external[S.view].render(host); return; }
    if (S.view === 'home') { host.innerHTML = viewHome(); wireView(); return; }
    if (S.view === 'sales') { host.innerHTML = viewSales(); wireView(); return; }
    if (S.view === 'create') { host.innerHTML = viewCreate(); wireView(); return; }
    if (S.view === 'venue') { host.innerHTML = viewVenue(); wireView(); return; }
    if (S.view === 'spa') { host.innerHTML = viewSpa(); wireView(); return; }
    if (S.view === 'pace') { host.innerHTML = viewPace(); wireView(); return; }
    if (S.view === 'perf') { host.innerHTML = viewPerf(); wireView(); return; }
    if (S.view === 'gm') { host.innerHTML = viewGM(); wireView(); return; }
    if (S.view === 'comp') { host.innerHTML = viewComp(); wireView(); return; }
    if (S.view === 'finance') { host.innerHTML = viewFinance(); wireView(); return; }
    if (S.view === 'time') { host.innerHTML = viewTime(); wireView(); return; }
    if (S.view === 'viz') { host.innerHTML = viewViz(); wireView(); wireViz(); return; }
    if (S.view === 'report') { host.innerHTML = viewReport(); wireView(); wireViz(); return; }
    if (S.view === 'social') { host.innerHTML = viewSocial(); wireView(); return; }
    if (S.view === 'events') { host.innerHTML = viewEvents(); wireView(); return; }
    if (S.view === 'brand') { host.innerHTML = viewBrand(); wireView(); return; }
    if (!S.data) { if (S.view === 'stats' || S.view === 'today') host.innerHTML = '<div class="empty"><span class="spin dark"></span> &nbsp;Loading Guestline…</div>'; return; }
    if (S.view === 'stats') { host.innerHTML = viewStats(); wireView(); return; }
    host.innerHTML = introHtml(S.view) + (S.view === 'fb' ? viewFB() : S.view === 'otb' ? viewOTB() : viewToday());
    wireView();
  }
  function wireView() {
    var b;
    if ((b = $('share'))) b.addEventListener('click', shareBrief);
    if ((b = $('alert-cta'))) b.addEventListener('click', openSheet);
    if ((b = $('see-live'))) b.addEventListener('click', loadLive);
    Array.prototype.forEach.call(document.querySelectorAll('#main [data-go]'), function (x) { x.addEventListener('click', function () { setView(x.getAttribute('data-go')); }); });
    if ((b = $('sales-retry'))) b.addEventListener('click', function () { S.sales = null; paint(); });
    if ((b = $('hotel-retry'))) b.addEventListener('click', function () { S.hotel = null; paint(); });
    segWire('paceseg', function (k) { S.paceTab = k; paint(); });
    segWire('perftab', function (k) { S.perfTab = k; paint(); window.scrollTo(0, 0); });
    segWire('perffb', function (k) { S.perfFb = k; paint(); });
    if ((b = $('perf-targets'))) b.addEventListener('click', openTargets);
    segWire('fbseg', function (k) { fbTab = k; paint(); });
    segWire('otbseg', function (k) { S.otb.mode = k; if (k === 'custom' && !S.otb.from) { S.otb.from = S.today; S.otb.to = shift(S.today, 13); } paint(); });
    if ((b = $('otb-from'))) b.addEventListener('change', function () { S.otb.from = this.value; paint(); });
    if ((b = $('otb-to'))) b.addEventListener('change', function () { S.otb.to = this.value; paint(); });
    if ((b = $('items-day'))) b.addEventListener('change', function () { S.itemsDay = this.value; paint(); });
    Array.prototype.forEach.call(document.querySelectorAll('#main [data-drill]'), function (x) {
      x.addEventListener('click', function (e) { e.stopPropagation(); openDrill(x.getAttribute('data-drill')); });
      x.addEventListener('keydown', function (e) { if (e.key === 'Enter' && e.target === x) openDrill(x.getAttribute('data-drill')); });
    });
    Array.prototype.forEach.call(document.querySelectorAll('[data-od]'), function (x) {
      x.addEventListener('click', function () { var d = x.getAttribute('data-od'); S.otbOpen[d] = !S.otbOpen[d]; paint(); });
    });
    segWire('stseg', function (k) {
      if (k === 'custom') { var R = statsRange(); S.st = { mode: 'custom', pf: R.pf, pt: R.pt, ff: R.ff, ft: R.ft }; } else S.st = { mode: k };
      paint();
    });
    ['pf', 'pt', 'ff', 'ft'].forEach(function (k) { var el = $('st-' + k); if (el) el.addEventListener('change', function () { if (this.value) { S.st[k] = this.value; if (S.st.pt < S.st.pf) S.st.pt = S.st.pf; if (S.st.ft < S.st.ff) S.st.ft = S.st.ff; paint(); } }); });
    segWire('brseg', function (k) { brandTab = k; paint(); });
    Array.prototype.forEach.call(document.querySelectorAll('#main [data-portal]'), function (x) { x.addEventListener('click', function () { openPortal(x.getAttribute('data-portal')); }); });
    Array.prototype.forEach.call(document.querySelectorAll('#main [data-url]'), function (x) { x.addEventListener('click', function () { openUrl(x.getAttribute('data-url'), x.getAttribute('data-title')); }); });
    Array.prototype.forEach.call(document.querySelectorAll('#main [data-fbtab]'), function (x) { x.addEventListener('click', function () { fbTab = x.getAttribute('data-fbtab'); paint(); window.scrollTo(0, 0); }); });
    Array.prototype.forEach.call(document.querySelectorAll('#main [data-host]'), function (x) { x.addEventListener('click', function () { openHost(x.getAttribute('data-host'), x.getAttribute('data-q') || ''); }); });
    if ((b = $('spa-refresh'))) b.addEventListener('click', function () { S.crd = null; S._crdAt = 0; paint(); });
    if ((b = $('cnb-retry'))) b.addEventListener('click', function () { S.cnb = null; S._cnbAt = 0; paint(); });
    if ((b = $('soc-refresh'))) b.addEventListener('click', function () { S.soc = null; loadSocial(true); paint(); });
    segWire('socf', function (k) { S.socF = k; paint(); });
    segWire('evf', function (k) { S.evF = k; paint(); });
    if ((b = $('ev-retry'))) b.addEventListener('click', function () { S.fn = null; loadFunc(true); paint(); });
    Array.prototype.forEach.call(document.querySelectorAll('#main [data-finm]'), function (x) { x.addEventListener('click', function () { S.finM = x.getAttribute('data-finm'); paint(); }); });
    if ((b = $('at-prev'))) b.addEventListener('click', function () { S.attDay = shift(S.attDay || S.today, -1); paint(); });
    if ((b = $('at-next'))) b.addEventListener('click', function () { var d = shift(S.attDay || S.today, 1); S.attDay = d > S.today ? S.today : d; paint(); });
    if ((b = $('at-today'))) b.addEventListener('click', function (e) { e.preventDefault(); S.attDay = null; paint(); });
    if ((b = $('cre-go'))) b.addEventListener('click', function () { openHost('create', ($('cre-q').value || '').trim()); });
    Array.prototype.forEach.call(document.querySelectorAll('[data-ck]'), function (x) { x.addEventListener('click', function () { openHost('create', x.getAttribute('data-ck')); }); });
    Array.prototype.forEach.call(document.querySelectorAll('.more[data-g]'), function (x) {
      x.addEventListener('click', function () { var g = x.getAttribute('data-g'); itemsOpen[g] = !itemsOpen[g]; paint(); });
    });
  }
  function segWire(id, fn) {
    var el = $(id); if (!el) return;
    Array.prototype.forEach.call(el.querySelectorAll('button'), function (b) { b.addEventListener('click', function () { fn(b.getAttribute('data-k')); }); });
  }

  /* ---------- networking ---------- */
  function refreshCore() {
    var afP = authGet(AF_API).then(function (j) { return j && j.ok && j.hasData ? j : null; }).catch(function () { return null; });
    return authGet(API).then(function (j) {
      indexData(j);
      return afP.then(function (af) { S.af = af; S.loadedAt = Date.now(); });
    });
  }
  function loadData() {
    if (!getToken()) { showSignIn(); return; }
    var f = $('feed'); f.className = 'feed-strip'; f.textContent = 'Refreshing…';
    S.covers = null; S.items = {};
    refreshCore().then(function () { paint(); loadPdfList(); })
      .catch(function (e) {
        if (e && e.auth) { ls(TKEY, null); showSignIn('Your session ended. Enter your PIN to carry on.'); return; }
        S.off = true; paintFeed(); if (external[S.view]) paint();
      });
  }
  function loadPdfList() {
    authGet(PDF_LIST).then(function (j) {
      var map = {}; ((j && j.items) || []).forEach(function (it) { if (it && it.date) map[it.date] = 1; });
      S.pdfDates = map; if (S.view === 'today' && map[S.today]) paint();
    }).catch(function () {});
  }

  /* ================= SIGN-IN (name + PIN) ================= */
  var lgMode = 'pin';   // 'pin' | 'setup' | 'password'
  function pinValue() { return Array.prototype.map.call(document.querySelectorAll('#pinboxes input'), function (i) { return i.value; }).join(''); }
  function clearPin() { Array.prototype.forEach.call(document.querySelectorAll('#pinboxes input'), function (i) { i.value = ''; }); }
  function setLgMode(m, msg) {
    lgMode = m;
    $('setup-extra').style.display = m === 'pin' ? 'none' : '';
    document.querySelector('label[for="pin1"]').textContent = m === 'setup' ? 'Choose a 4-digit PIN' : '4-digit PIN';
    $('pinboxes').style.display = m === 'password' ? 'none' : '';
    document.querySelector('label[for="pin1"]').style.display = m === 'password' ? 'none' : '';
    document.querySelector('label[for="lg-pw"]').textContent = m === 'password' ? 'Your HosBUSINESS password' : 'Your HosBUSINESS password (once only)';
    $('go').textContent = m === 'setup' ? 'Set PIN and sign in' : 'Sign in';
    $('lg-mode').textContent = m === 'pin' ? 'First time? Set your PIN' : 'Back to PIN sign-in';
    $('lg-mode').style.display = m === 'password' ? 'none' : '';
    $('err').textContent = msg || '';
  }
  function showSignIn(msg) {
    document.body.classList.remove('ready');
    var nm = ls(NKEY) || '';
    $('lg-name').value = nm;
    $('lg-hello').textContent = nm ? 'Welcome back, ' + nm + '.' : 'Good to see you.';
    clearPin(); $('lg-pw').value = '';
    setLgMode('pin', msg);
    setTimeout(function () { (nm ? $('pin1') : $('lg-name')).focus(); }, 80);
  }
  function findUser(name) { var f = String(name || '').trim().toLowerCase().split(/\s+/)[0]; return USERS[f] ? f : null; }
  function signedIn(id, token) {
    ls(TKEY, token); ls(UKEY, id); ls(NKEY, USERS[id].first);
    showApp(); loadData();
  }
  function postJSON(url, body) {
    return fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
      .then(function (r) { return r.json().then(function (j) { j._status = r.status; return j; }, function () { return { _status: r.status, _notJson: true }; }); });
  }
  function doSignIn(ev) {
    if (ev) ev.preventDefault();
    var id = findUser($('lg-name').value);
    if (!id) { $('err').textContent = 'Enter your first name: Ajay, Raj or Alia'; return; }
    var pin = pinValue(), pw = $('lg-pw').value;
    if (lgMode !== 'password' && !/^\d{4}$/.test(pin)) { $('err').textContent = 'Enter all 4 digits of your PIN'; return; }
    if (lgMode !== 'pin' && !pw) { $('err').textContent = 'Enter your HosBUSINESS password'; return; }
    var btn = $('go'), label = btn.textContent; btn.disabled = true; btn.textContent = 'Signing in…'; $('err').textContent = '';
    var done = function () { btn.disabled = false; btn.textContent = label; };
    var p;
    if (lgMode === 'password') p = postJSON(API, { u: USERS[id].name, p: pw }).then(function (j) { return j && j.ok && j.token ? j : { ok: false, error: 'Name or password not recognised' }; });
    else if (lgMode === 'setup') p = postJSON(PINSET_API, { name: USERS[id].name, password: pw, pin: pin });
    else p = postJSON(LOGIN_API, { name: USERS[id].name, pin: pin });
    p.then(function (j) {
      done();
      if (j && j.ok && j.token) { hostSignedIn(j); signedIn(id, j.token); return; }
      if (j && j._notJson) { setLgMode('password', 'PIN sign-in isn’t switched on yet. Use your HosBUSINESS password for now.'); return; }
      if (j && j.needsSetup) { setLgMode('setup', j.error || 'Set your PIN first'); return; }
      clearPin(); $('err').textContent = (j && j.error) || 'Name or PIN not recognised';
      $('pin1').focus();
    }).catch(function () { done(); setLgMode('password', 'PIN sign-in isn’t reachable. Use your HosBUSINESS password for now.'); });
  }
  function wirePin() {
    var boxes = document.querySelectorAll('#pinboxes input');
    Array.prototype.forEach.call(boxes, function (b, i) {
      b.addEventListener('input', function () {
        b.value = b.value.replace(/\D/g, '').slice(-1);
        if (b.value && i < 3) boxes[i + 1].focus();
        if (i === 3 && b.value && lgMode === 'pin') doSignIn();
      });
      b.addEventListener('keydown', function (e) { if (e.key === 'Backspace' && !b.value && i > 0) boxes[i - 1].focus(); });
    });
    $('pinform').addEventListener('submit', doSignIn);
    $('lg-mode').addEventListener('click', function () { setLgMode(lgMode === 'pin' ? 'setup' : 'pin'); });
  }

  function showApp() {
    var u = me(); if (!u) { showSignIn(); return; }
    if ($('who')) $('who').textContent = u.name + ' · ' + u.role;
    $('avatar').textContent = u.init;
    $('s-name').textContent = u.name; $('s-role').textContent = u.role;
    $('nav').innerHTML = Object.keys(MODULES).filter(function (k) { return canSee(k) && MODULES[k].nav; }).map(function (k) {
      return '<button type="button" data-v="' + k + '"><svg viewBox="0 0 24 24">' + MODULES[k].icon + '</svg>' + MODULES[k].label + '</button>';
    }).join('');
    Array.prototype.forEach.call(document.querySelectorAll('#nav button'), function (b) { b.addEventListener('click', function () { setView(b.getAttribute('data-v')); }); });
    document.body.classList.add('ready');
    setView(canSee(S.view) ? S.view : 'home');
  }
  function doSignOut() {
    ls(TKEY, null); ls(UKEY, null); ls(HOST_KEY, null); ls(HOST_USER, null);
    S.books = null; S.otbOpen = {}; closeHost();
    S.data = null; S.af = null; S.live = null; S.byDay = {}; S.closedDays = []; S.covers = null; S.items = {};
    closeSheet(); showSignIn();
  }
  function setView(v) {
    if (!canSee(v)) return;
    if (v === 'host') { if (S._frame === 'host') hostCall('home'); else openHost('home'); return; }
    if (MODULES[v] && MODULES[v].portal) { openPortal(MODULES[v].portal); return; }
    closeFrames();
    S.view = v;
    Array.prototype.forEach.call(document.querySelectorAll('#nav button'), function (o) { var k = o.getAttribute('data-v'); o.classList.toggle('on', k === v || (k === 'home' && !(MODULES[v] || {}).nav)); });
    paint(); window.scrollTo(0, 0);
  }

  /* ---------- sheets ---------- */
  function openSheet() { if (window.HosAlerts) window.HosAlerts.paint(); $('sheet').classList.add('on'); }
  function closeSheet() { $('sheet').classList.remove('on'); }
  function openForm(html, wire) { $('fbody').innerHTML = html; $('fsheet').classList.add('on'); if (wire) wire($('fbody')); }
  function closeForm() { $('fsheet').classList.remove('on'); $('fbody').innerHTML = ''; }

  function wire() {
    wirePin();
    Array.prototype.forEach.call(document.querySelectorAll('#chips .chip'), function (b) {
      b.addEventListener('click', function () {
        S.range = b.getAttribute('data-r');
        Array.prototype.forEach.call(document.querySelectorAll('#chips .chip'), function (o) { o.classList.remove('on'); });
        b.classList.add('on'); paint();
      });
    });
    $('avatar').addEventListener('click', openSheet);
    $('sheet').addEventListener('click', function (e) { if (e.target === $('sheet')) closeSheet(); });
    $('fsheet').addEventListener('click', function (e) { if (e.target === $('fsheet')) closeForm(); });
    $('s-close').addEventListener('click', closeSheet);
    $('s-refresh').addEventListener('click', function () { closeSheet(); S.hotel = null; S.perf = null; S.acc = null; loadData(); });
    Array.prototype.forEach.call(document.querySelectorAll('#s-theme button'), function (b) { b.addEventListener('click', function () { applyTheme(b.getAttribute('data-t')); }); });
    if (window.matchMedia) { var mq = matchMedia('(prefers-color-scheme: dark)'); var onMq = function () { if (themeChoice() === 'auto') applyTheme(); }; if (mq.addEventListener) mq.addEventListener('change', onMq); else if (mq.addListener) mq.addListener(onMq); }
    applyTheme();
    $('s-out').addEventListener('click', doSignOut);
    document.addEventListener('visibilitychange', function () {
      if (document.visibilityState !== 'visible' || !getToken() || !S.data) return;
      if (Date.now() - S.loadedAt > 15 * 60000 || londonNow().day !== S.today) loadData();
    });
  }

  function boot() {
    wire();
    var hv = (location.hash || '').slice(1); if (hv && MODULES[hv]) S.view = hv;
    document.addEventListener('click', function (e) {
      var c = e.target.closest && e.target.closest('[data-copy]'); if (!c) return;
      var v = c.getAttribute('data-copy');
      if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(v).then(function () { toast(v + ' copied'); }); else toast(v);
    });
    if (getToken() && me()) { showApp(); loadData(); }
    else showSignIn(ls(UKEY) && !getToken() ? 'Enter your PIN to carry on.' : '');
  }

  /* Shared with ops.js and the alerts code */
  window.HB = {
    $: $, ls: ls, esc: esc, toast: toast, fmtInt: fmtInt, fmtPct: fmtPct, fmtGBP: fmtGBP, fmtGBP2: fmtGBP2,
    shift: shift, labelShort: labelShort, labelDay: labelDay, londonNow: londonNow, seg: seg, segWire: segWire, bar: bar, kpi: kpi, kpiStat: kpiStat,
    me: me, canSee: canSee, openForm: openForm, closeForm: closeForm, paint: paint, getToken: getToken, BASE: BASE,
    register: function (id, mod) { external[id] = mod; if (S.view === id && document.body.classList.contains('ready')) paint(); },
    _S: S, _index: indexData, _tally: tally, _text: briefText, _setView: setView, _fc: fcModel, _fn: forecastNight, authGet: authGet, loadCost: loadCost, openDrill: openDrill, openHost: openHost, openPortal: openPortal, attendCard: attendCard, setView: setView
  };

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
