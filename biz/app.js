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
  var ALL = ['home', 'today', 'stats', 'fb', 'otb', 'rota', 'time', 'desk', 'maint', 'hk', 'sales', 'venue', 'spa', 'finance', 'host', 'create', 'brand', 'pace', 'comp'];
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
    pace: '<path d="M3 17l5-5 4 4 8-8"/><path d="M15 8h5v5"/>',
    comp: '<circle cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="4.5"/><circle cx="12" cy="12" r="1" fill="currentColor" stroke="none"/>',
    brand: '<path d="M12 3a9 9 0 1 0 0 18c1.2 0 2-.8 2-1.8 0-1.4-1.2-1.7-1.2-2.9 0-1 .8-1.8 1.8-1.8H17a4 4 0 0 0 4-4C21 6.6 17 3 12 3z"/><circle cx="7.5" cy="11.5" r="1.1"/><circle cx="10" cy="7.5" r="1.1"/><circle cx="14.8" cy="7.5" r="1.1"/>'
  };
  /* nav: the bottom bar (Home · Biz · Host · F&B · Forecast). Everything else opens from the Home tiles.
     tint/desc: the Home tile's colour and one-line description. */
  var MODULES = {
    home:   { label: 'Home', title: 'Home', nav: true },
    today:  { label: 'Biz', title: 'Biz', nav: true, tint: 'navy', desc: 'Trading, month and last night' },
    host:   { label: 'Host', title: 'Ask Host', nav: true, tint: 'host', desc: 'Ask anything, by voice or text' },
    stats:  { label: 'Stats', title: 'Stats', tint: 'violet', desc: 'ADR, RevPAR, TRevPAR, occupancy' },
    pace:   { label: 'Pace', title: 'Pace and pick up', tint: 'green', desc: 'Rooms gained since yesterday, channels' },
    comp:   { label: 'Comp set', title: 'Comp set', tint: 'teal', desc: 'Rival rates, offers, local events' },
    fb:     { label: 'F&amp;B', title: 'Food and beverage', nav: true, chips: true, tint: 'claret', desc: 'Tills, food, covers, discounts' },
    otb:    { label: 'Forecast', title: 'Forecast', nav: true, tint: 'green', desc: 'Booked plus pick up, room types' },
    rota:   { label: 'Rota', title: 'Rota and staff costs', tint: 'brass', desc: 'Who’s on and what it costs' },
    time:   { label: 'Attendance', title: 'Live attendance', tint: 'teal', desc: 'Clock-ins against the rota', portal: 'rotaTime' },
    venue:  { label: 'Events and venue', title: 'Events and venue', tint: 'blue', desc: 'Event pack, profit, rooms, corporate' },
    spa:    { label: 'Spa', title: 'Brandon Spa', tint: 'green', desc: 'Members, classes, sales (ClubRight)' },
    finance:{ label: 'Finance', title: 'Finance', tint: 'navy', desc: 'Xero accounts, costs and P&amp;L' },
    sales:  { label: 'Sales', title: 'Sales and events', tint: 'blue', desc: 'Enquiries, events, follow-ups' },
    desk:   { label: 'Front Desk', title: 'Front Desk', tint: 'slate', desc: 'Shifts, notes, parcels, keys' },
    maint:  { label: 'Maintenance', title: 'Maintenance', tint: 'amber', desc: 'Open jobs, raise a job' },
    hk:     { label: 'Housekeeping', title: 'Housekeeping', tint: 'plum', desc: 'Rooms, priorities, requests' },
    create: { label: 'Create', title: 'Create', tint: 'rose', desc: 'Brochures, flyers, posts, menus' },
    brand:  { label: 'Brand', title: 'Brand resources', tint: 'gold', desc: 'Logos, guidelines, menus, photos' }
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
  function kpi(label, value, sub, drill) {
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
      kpi('RevPAR', fmtGBP2(y.revpar), 'rooms revenue ÷ ' + LET, 'k:revpar') +
      kpi('TRevPAR', fmtGBP2(y.trevpar), 'all revenue ÷ ' + LET, 'k:trevpar') +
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
    return head + cards + fcCard + liveBtn + liveBox + last + foot;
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
    if (kind === 'n') return nightDrill(parts[1]);
    if (kind === 'k') {
      var M = METRIC[parts[1]]; if (!M) return '';
      var ds = drillDays(), all = tally(ds.map(function (d) { return S.byDay[d]; }));
      var rows2 = ds.slice().reverse().map(function (d) { var t1 = tally([S.byDay[d]]); return { l: labelShort(d), v: M.f(t1), s: M.sub ? M.sub(t1) : '', go: 'd:' + d }; });
      var extra = '';
      if (parts[1] === 'fb' || parts[1] === 'total') extra = '<h2 class="bsec">' + (ds.length === 1 ? labelShort(ds[0]) : 'This period') + ' by till and meal</h2>' + posDrill(ds);
      if (parts[1] === 'oth') extra = othDrill(ds);
      var avg = /adr|revpar|trevpar|occ/.test(parts[1]) ? M.f(all) : M.f(all) / (ds.length || 1);
      return drillHead(M.l, labelShort(ds[0]) + ' to ' + labelShort(ds[ds.length - 1]) + ' · ' + (/adr|revpar|trevpar|occ/.test(parts[1]) ? 'period ' : 'a night on average ') + M.fmt(avg)) + extra +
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
    return drillHead(esc(e.company || e.name || 'Enquiry'), esc(EVENT_NAME[e.event] || e.event || '')) + detailList(rows) +
      '<button type="button" class="primary dbtn" data-portal="pipeline">Open in HosSALES</button>';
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
      kpi('ADR', fmtGBP2(t.adr), l ? deltaTxt(t.adr, l.adr, 'a week before') : '') + kpi('RevPAR', fmtGBP2(t.revpar), '') + kpi('TRevPAR', fmtGBP2(t.trevpar), '') +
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
      .then(function () { S._coversLoading = false; if (S.view === 'fb') paint(); });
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
      .then(function () { S._salesLoading = false; if (S.view === 'sales' || S.view === 'home') paint(); });
  }
  function loadCost(d) {
    if (S.cost[d] || S['_cl' + d]) return; S['_cl' + d] = 1;
    authGet(BASE + 'hosbizStaffCost?date=' + d).then(function (j) { S.cost[d] = j && j.ok ? j : { error: 'Staff costs couldn’t be loaded' }; })
      .catch(function () { S.cost[d] = { error: 'Staff costs aren’t switched on yet, or there’s no signal.' }; })
      .then(function () { delete S['_cl' + d]; if (['home', 'rota'].indexOf(S.view) >= 0) paint(); });
  }
  function viewHome() {
    var u = me(), h = londonNow().hour, greet = h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening';
    var order = ['today', 'stats', 'pace', 'comp', 'fb', 'otb', 'sales', 'venue', 'spa', 'finance', 'rota', 'time', 'desk', 'maint', 'hk', 'create', 'brand'].filter(canSee);
    var html = '<div class="bhead"><h1>' + greet + (u ? ', ' + esc(u.first) : '') + '</h1><div class="bdate">' + labelDay(S.today || londonNow().day) + '</div></div>';
    html += '<div class="tgrid">' + order.map(function (k) {
      var m = MODULES[k];
      return '<button type="button" class="tl t-' + m.tint + '" data-go="' + k + '"><span class="tl-ic"><svg viewBox="0 0 24 24">' + ICON[k] + '</svg></span><b>' + m.label + '</b><span class="tl-d">' + m.desc + '</span></button>';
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
    t.occ = avail ? t.rooms / avail * 100 : null; t.adr = t.rooms ? t.acc / t.rooms : null; t.revpar = avail ? t.acc / avail : null; t.trevpar = avail ? t.total / avail : null;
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
      kpi('RevPAR', fmtGBP2(past.revpar), deltaTxt(past.revpar, prev.revpar, vs), 'st:past:revpar') +
      kpi('TRevPAR', fmtGBP2(past.trevpar), deltaTxt(past.trevpar, prev.trevpar, vs), 'st:past:trevpar') +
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
      kpi('RevPAR on the books', fmtGBP2(ahead.revpar), '', 'st:ahead:revpar') +
      kpi('TRevPAR on the books', fmtGBP2(ahead.trevpar), '', 'st:ahead:trevpar') +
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
    ['HosSALES', [['eventPack', 'Event Pack', 'Build an event pack to send to a client'], ['profit', 'Profit Tool', 'Cost an event and see the margin'], ['quotes', 'Quotes and proposals', 'Quotes and signed proposals'], ['pipeline', 'Sales Pipeline', 'Every enquiry and its stage']]],
    ['HosVENUE', [['rooms', 'Meeting Rooms', 'Rooms, capacities and availability'], ['groupconfig', 'Room Configurator', 'Layouts and set-ups for each room'], ['corpdb', 'Corporate Database', 'Corporate accounts and bookers'], ['corprates', 'Corporate Rates', 'Agreed rates by company'], ['packages', 'Packages', 'Day delegate and event packages']]]
  ];
  function viewVenue() {
    var h = '';
    VENUE_TOOLS.forEach(function (g) {
      h += '<h2 class="bsec">' + g[0] + '</h2><div class="tools">' + g[1].map(function (t) {
        return '<button type="button" class="tool" data-portal="' + t[0] + '"><b>' + t[1] + '</b><span>' + t[2] + '</span><i class="chev">›</i></button>';
      }).join('') + '</div>';
    });
    h += '<button type="button" class="live-btn" data-host="ask" data-q="Build me a quote for a 40-person day conference next month with lunch and a projector">Ask Host to build a quote</button>';
    return h + '<div class="foot-note">These open the HosPRO tools inside Host. The first time, sign in to HosPRO as usual; after that each tool opens straight away.</div>';
  }

  /* ================= SPA (ClubRight) =================
     ClubRight connects through its AI connection (mcp.clubright.co.uk). A director connects it once with their
     ClubRight sign-in; the server keeps the connection and reads members, classes and sales from it. */
  function loadSpa() {
    if (S._spaLoading) return; S._spaLoading = true;
    var force = S._spaForce; S._spaForce = 0;
    authGet(BASE + 'hosbizSpa' + (force ? '?refresh=1' : '')).then(function (j) { S.spa = j && j.ok ? j : { error: (j && j.error) || 'The spa figures couldn’t be loaded.' }; S._spaAt = Date.now(); })
      .catch(function (e) { S.spa = { error: e && e.auth ? 'Sign in again to see the spa.' : 'The spa figures couldn’t be loaded. Check your signal and try again.' }; })
      .then(function () { S._spaLoading = false; if (S.view === 'spa') paint(); });
  }
  function spaConnect() {
    var b = $('spa-connect'); if (b) { b.disabled = true; b.textContent = 'Opening ClubRight…'; }
    authGet(BASE + 'hosbizSpa?action=connect&by=' + encodeURIComponent((me() || {}).name || '')).then(function (j) {
      if (j && j.url) { window.open(j.url, '_blank'); toast('Sign in to ClubRight, choose Allow access, then come back here'); S.spa = null; setTimeout(function () { if (S.view === 'spa') paint(); }, 800); }
      else toast((j && j.error) || 'Couldn’t start the ClubRight connection');
    }).catch(function () { toast('Couldn’t start the ClubRight connection'); }).then(function () { if (b) { b.disabled = false; b.textContent = 'Connect ClubRight'; } });
  }
  function spaVal(v) { return v == null ? '–' : typeof v === 'number' ? fmtInt(v) : esc(String(v)); }
  function viewSpa() {
    if (!S.spa || Date.now() - (S._spaAt || 0) > 10 * 60000) { if (!S.spa) { loadSpa(); return '<div class="empty"><span class="spin dark"></span> &nbsp;Checking ClubRight…</div>'; } loadSpa(); }
    var sp = S.spa;
    if (sp.error) return '<div class="note warn">' + esc(sp.error) + '</div><button type="button" class="live-btn" id="spa-refresh">Try again</button>';
    if (!sp.connected) {
      var me2 = me(), dir = me2 && me2.uid;
      return '<div class="lead-card"><b>Connect Brandon Spa’s ClubRight</b><span>Host reads members, classes, attendance and sales straight from ClubRight. Connect it once with your ClubRight sign-in; ClubRight asks you to allow read-only access. Nothing in ClubRight is changed.</span>' +
        (dir ? '<button type="button" class="primary" id="spa-connect">Connect ClubRight</button>' : '') + '</div>' +
        '<div class="foot-note">Uses ClubRight’s own AI connection (mcp.clubright.co.uk). You can remove the access in ClubRight under Settings, AI connections, at any time.</div>';
    }
    if (sp.v !== 2) return '<div class="note">ClubRight is connected. Tap Refresh to load the spa figures.</div><button type="button" class="live-btn" id="spa-refresh">Refresh</button>';
    var m = sp.members || {}, P = sp.periods || {}, tab = S.spaTab || 'week', per = P[tab] || {};
    var h = '<div class="hero"><div class="hl">Active members</div><div class="rev">' + spaVal(m.active) + '</div><div class="sub">' +
      [m.activeMemberships != null ? fmtInt(m.activeMemberships) + ' active memberships' : '', sp.recurring && sp.recurring.now != null ? fmtGBP(sp.recurring.now) + ' recurring a month' : ''].filter(Boolean).join(' · ') + '</div></div>';
    h += '<div class="stats">' + kpiStat(sp.inNow ? sp.inNow.count : 0, 'In now', 'navy', 'spa:now') + kpiStat(m.overdue || 0, 'Overdue', m.overdue ? 'red' : 'green', 'spa:members') + kpiStat(m.amber || 0, 'Amber alert', m.amber ? 'amber' : '', 'spa:members') + '</div>';
    h += seg('spaseg', [['today', 'Today'], ['week', 'This week'], ['last', 'Last week']], tab);
    var v = per.visits || {}, j = per.joiners || {}, c = per.cancels || {}, cl = per.classes, pay = per.pay;
    h += '<div class="grid2">' +
      kpi('Visits', spaVal(v.visits), v.people != null ? fmtInt(v.people) + ' different members' + (v.peakHour && tab !== 'today' ? ' · busiest ' + esc(v.peakHour) : '') : '', 'spa:visits') +
      kpi('New members', spaVal(j.count), j.mrr ? fmtGBP(j.mrr) + ' a month added' : '', 'spa:join') +
      kpi('Cancellations', spaVal(c.count), c.lost != null ? fmtInt(c.lost) + ' lost' + (c.returned ? ' · ' + fmtInt(c.returned) + ' came back' : '') : '', 'spa:cancel') +
      kpi('Net gain', j.count != null && c.lost != null ? (j.count - c.lost >= 0 ? '+' : '') + fmtInt(j.count - c.lost) : '–', 'new members less members lost', 'spa:join') +
      (cl ? kpi('Class bookings', spaVal(cl.booked), cl.attended != null ? fmtInt(cl.attended) + ' attended · ' + (cl.attendance != null ? cl.attendance + '%' : '') : '', 'spa:classes') +
        kpi('Classes full', cl.utilisation != null ? cl.utilisation + '%' : '–', fmtInt(cl.sessions || 0) + ' sessions run', 'spa:classes') : '') +
      (pay ? kpi('Money taken', pay.total != null ? fmtGBP2(pay.total) : '–', pay.memberships != null ? 'memberships ' + fmtGBP(pay.memberships) : '', 'spa:money') : '') +
      (tab === 'today' && per.tillToday != null ? kpi('Till today', fmtGBP2(per.tillToday), 'spa till takings', 'spa:money') : '') + '</div>';
    if (v.note && tab !== 'today') h += '<div class="bs2" style="margin:0 4px 8px">' + esc(v.note) + '</div>';
    h += '<h2 class="bsec">Members</h2><div class="grid2">' +
      kpi('Red alert', spaVal(m.red), 'memberships flagged by ClubRight', 'spa:members') + kpi('Sleeping', spaVal(m.sleeping), 'not been in for a while', 'spa:members') +
      kpi('Prospects', spaVal(m.prospects), 'leads not yet members', 'spa:members') +
      kpi('Retention, this month', m.retention && m.retention.percent != null ? m.retention.percent + '%' : '–', m.retention ? fmtInt(m.retention.renewed || 0) + ' renewed · ' + fmtInt(m.retention.lapsed || 0) + ' lapsed' : '', 'spa:members') + '</div>';
    if ((sp.byPlan || []).length) { var mx = sp.byPlan[0].n;
      h += '<h2 class="bsec">Active memberships by plan</h2><div class="card">' + sp.byPlan.slice(0, 10).map(function (x) { return '<div class="brow"><div class="bt"><span>' + esc(x.plan) + '</span><b>' + fmtInt(x.n) + '</b></div>' + bar(x.n, mx, 'c1') + '</div>'; }).join('') + '</div>'; }
    var wk = (P.week || {}).classes;
    if (wk && wk.byClass && wk.byClass.length) h += '<h2 class="bsec">Classes this week</h2><div class="card">' + wk.byClass.slice().sort(function (a, b) { return (b.utilisation || 0) - (a.utilisation || 0); }).map(function (x) {
      return '<div class="brow"><div class="bt"><span>' + esc(x.name) + ' · ' + fmtInt(x.sessions || 0) + ' session' + (x.sessions === 1 ? '' : 's') + '</span><b>' + fmtInt(x.booked || 0) + ' booked</b></div>' + bar(x.utilisation || 0, 100, 'c3') +
        '<div class="bs2">' + (x.utilisation != null ? x.utilisation + '% full' : '') + (x.attended != null ? ' · ' + fmtInt(x.attended) + ' attended' : '') + (x.max ? ' · ' + x.max + ' places a session' : '') + '</div></div>';
    }).join('') + '</div>';
    h += '<div class="bs2" style="margin:8px 4px">From ClubRight’s own reports' + (sp.at ? ', updated ' + relTime(sp.at) : '') + (sp.by ? '. Connected by ' + esc(sp.by) : '') + '.</div>';
    if (sp.tools && sp.tools.length) h += '<details class="tlist"><summary>What Host can read from ClubRight (' + sp.tools.length + ')</summary>' + sp.tools.map(function (t) { return '<div><b>' + esc(t.name.replace(/_/g, ' ')) + '</b><span>' + esc(t.description || '') + '</span></div>'; }).join('') + '</details>';
    return h + '<a class="live-btn" href="https://brandonhallhotelandspa.clubright.co.uk/" target="_blank" rel="noopener">Open ClubRight</a>' +
      '<button type="button" class="ghost" id="spa-refresh">Refresh</button>';
  }
  function spaDrill(k) {
    var sp = S.spa; if (!sp || !sp.periods) return '';
    var P = sp.periods, rows = [['Today', P.today], ['This week', P.week], ['Last week', P.last]], m = sp.members || {};
    function tbl(f, fmt) { return drillRows(rows.map(function (r) { var v = r[1] ? f(r[1]) : null; return { l: r[0], v: v == null ? 0 : v }; }), fmt || fmtInt); }
    if (k === 'visits') return drillHead('Visits', 'Check-ins at the door, by staff and for classes') + tbl(function (p) { return p.visits && p.visits.visits; }) +
      '<h2 class="bsec">Different members</h2>' + tbl(function (p) { return p.visits && p.visits.people; }) +
      detailList([['Busiest hour this week', P.week && P.week.visits && P.week.visits.peakHour], ['Busiest day this week', P.week && P.week.visits && P.week.visits.busiestDay], ['In the club now', sp.inNow && sp.inNow.count], ['Door check-ins today', sp.inNow && sp.inNow.doorToday], ['Last door scan', sp.inNow && sp.inNow.lastScan]]);
    if (k === 'now') return drillHead('In the club now', sp.inNow && sp.inNow.lastScan ? 'Last door scan ' + esc(sp.inNow.lastScan) : '') + detailList([['In now', sp.inNow && sp.inNow.count], ['Door check-ins today', sp.inNow && sp.inNow.doorToday]]);
    if (k === 'join') { var wj = (P.week && P.week.joiners) || {};
      return drillHead('New members', 'People who started a membership') + tbl(function (p) { return p.joiners && p.joiners.count; }) +
        '<h2 class="bsec">Monthly income added</h2>' + tbl(function (p) { return p.joiners && p.joiners.mrr; }, fmtGBP) +
        ((wj.byPlan || []).length ? '<h2 class="bsec">This week by plan</h2>' + drillRows(wj.byPlan.map(function (x) { return { l: esc(x.plan), v: x.n }; }), fmtInt) : ''); }
    if (k === 'cancel') return drillHead('Cancellations', 'Members whose membership ended') + tbl(function (p) { return p.cancels && p.cancels.count; }) +
      '<h2 class="bsec">Members lost (not come back)</h2>' + tbl(function (p) { return p.cancels && p.cancels.lost; }) +
      '<h2 class="bsec">Monthly income lost</h2>' + tbl(function (p) { return p.cancels && p.cancels.mrr; }, fmtGBP);
    if (k === 'classes') { var w = (P.week || {}).classes || {}, l = (P.last || {}).classes || {};
      return drillHead('Classes', 'This week against last week') + detailList([['Sessions run', (w.sessions || 0) + ' · last week ' + (l.sessions || 0)], ['Booked', (w.booked || 0) + ' · last week ' + (l.booked || 0)],
        ['Attended', (w.attended || 0) + ' · last week ' + (l.attended || 0)], ['Places filled', (w.utilisation != null ? w.utilisation + '%' : '–') + ' · last week ' + (l.utilisation != null ? l.utilisation + '%' : '–')],
        ['Attendance of bookings', (w.attendance != null ? w.attendance + '%' : '–')], ['No-shows', w.noShows]]) +
        ((w.byClass || []).length ? '<h2 class="bsec">By class, this week</h2>' + drillRows(w.byClass.map(function (x) { return { l: esc(x.name), v: x.booked || 0, s: (x.attended || 0) + ' attended · ' + (x.utilisation != null ? x.utilisation + '% full' : ''), cls: 'c3' }; }), fmtInt) : ''); }
    if (k === 'money') { var mp = sp.month && sp.month.pay;
      return drillHead('Money taken', 'Collected in ClubRight, before provider fees') + drillRows([['Today', P.today && P.today.pay], ['This week', P.week && P.week.pay], ['Month to date', mp]].map(function (r) { return { l: r[0], v: r[1] && r[1].total || 0, s: r[1] ? 'memberships ' + fmtGBP(r[1].memberships || 0) + ' · till ' + fmtGBP(r[1].till || 0) : '' }; }), fmtGBP2) +
        (sp.recurring ? detailList([['Recurring a month', sp.recurring.now != null ? fmtGBP(sp.recurring.now) : ''], ['A month ago', sp.recurring.prev != null ? fmtGBP(sp.recurring.prev) : '']]) : ''); }
    if (k === 'members') return drillHead('Members', 'ClubRight’s Members hub') + detailList([['Active', m.active], ['Active memberships', m.activeMemberships], ['Overdue', m.overdue], ['Overdue value', m.overdueValue != null ? fmtGBP(m.overdueValue) : ''], ['Frozen', m.frozen],
      ['Red alert', m.red], ['Amber alert', m.amber], ['Sleeping', m.sleeping], ['Prospects', m.prospects], ['Birthdays today', m.birthdaysToday], ['Retention this month', m.retention && m.retention.percent != null ? m.retention.percent + '%' : ''], ['Retention last month', m.retention && m.retention.prev != null ? m.retention.prev + '%' : '']]) +
      '<button type="button" class="primary dbtn" data-host="ask" data-q="Which spa members are at risk of leaving and what should we do this week?">Ask Host what to do</button>';
    return '';
  }

  /* ================= FINANCE (Xero) ================= */
  function viewFinance() {
    return '<div class="tools">' +
      '<button type="button" class="tool" data-url="/business/" data-title="HosBUSINESS"><b>Accounts and P&amp;L</b><span>Xero management accounts, departmental costs and profitability in HosBUSINESS</span><i class="chev">›</i></button>' +
      '<button type="button" class="tool" data-url="/pl/" data-title="P&amp;L dashboard"><b>Management accounts</b><span>The monthly P&amp;L dashboard</span><i class="chev">›</i></button>' +
      '<button type="button" class="tool" data-host="ask" data-q="Summarise last month’s P&amp;L against budget, and the biggest cost movements"><b>Ask Host about the accounts</b><span>P&amp;L, costs, creditors and cash</span><i class="chev">›</i></button></div>' +
      '<div class="note"><b>Live Xero is the next step.</b> Today these pages use the Xero exports loaded into HosBUSINESS. A live link to Brandon Hall’s Xero needs a Xero app set up on your Xero login (free for one organisation) and a check that it can read the P&amp;L report.</div>';
  }
  function openUrl(url, title) {
    frameBox(); var fr = $('af-portal'); S._frame = 'portal'; clearInterval(S._portalPoll);
    showFrame('portal', title || 'HosPRO', ['Full screen', function () { window.open(url, '_blank'); }]); markNav();
    fr.onload = null; fr.setAttribute('src', url);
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
     bookings, arrivals = the 15-minute live Guestline pull, comp set = ARIA's latest market brief. */
  function loadHotel(force) {
    if (S._hotelLoading) return; S._hotelLoading = true;
    authGet(BASE + 'hosbizHotel' + (force ? '?fresh=1' : '')).then(function (j) { S.hotel = j && j.ok ? j : { error: (j && j.error) || 'The hotel figures couldn’t be loaded.' }; S._hotelAt = Date.now(); })
      .catch(function (e) { S.hotel = { error: e && e.auth ? 'Sign in again to see these figures.' : 'The hotel figures couldn’t be loaded. Check your signal and try again.' }; })
      .then(function () { S._hotelLoading = false; if (['pace', 'comp', 'desk'].indexOf(S.view) >= 0) paint(); });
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
    if (!M) return '<div class="note">ARIA hasn’t written a market brief today yet. It runs at 06:40, 11:40 and 17:40.</div>' + compButtons();
    var st = M.stance || {}, h = '';
    h += '<div class="lead-card"><b>' + esc(M.headline) + '</b><span>' + esc(M.summary) + '</span></div>';
    h += '<div class="grid2">' +
      kpi('Their lowest rates', M.low != null ? '£' + M.low + '–£' + M.high : '–', 'middle £' + (M.median != null ? Math.round(M.median) : '–') + ', ' + esc(M.basis || 'room only')) +
      kpi('Our ADR tonight', t && t.adr ? fmtGBP2(t.adr) : '–', t ? fmtInt(t.rooms) + ' rooms on the books, net' : '', t ? 'n:' + t.date : '') +
      '</div>';
    if (st.label) h += '<div class="foot-note">ARIA’s stance: ' + esc(st.label) + ' · brief from ' + esc(M.slot || '') + ' ' + labelShort(M.date) + (M.runAt ? ' at ' + sinceTxt(M.runAt) : '') + '.</div>';
    h += '<h2 class="bsec">Comp set, lowest advertised rate</h2>' + drillRows(M.comps.map(function (c, i) {
      return { l: esc(c.name), v: c.leadIn, s: esc(c.signal) + (c.roomOnly === false && M.basis === 'room only' ? ' <em class="tg">not room only</em>' : ''), go: 'cs:' + i, cls: M.median != null && c.leadIn < M.median ? 'c4' : 'c1' };
    }), function (v) { return '£' + fmtInt(v); });
    if (M.actions && M.actions.length) h += '<h2 class="bsec">What ARIA suggests</h2><div class="dl">' + M.actions.map(function (a) {
      return '<div class="dr"><div class="dt"><span>' + esc(a.title) + '</span><b class="' + (a.priority === 'high' ? 'dn' : '') + '">' + esc(a.priority || '') + '</b></div><div class="ds">' + esc(a.detail) + '</div></div>';
    }).join('') + '</div>';
    if (M.events && M.events.length) h += '<h2 class="bsec">Local demand</h2><div class="dl">' + M.events.map(function (e) {
      return '<div class="dr"><div class="dt"><span>' + esc(e.name) + '</span><b>' + esc(e.date || '') + '</b></div><div class="ds">' + esc(e.where || '') + (e.impact ? ' · ' + esc(e.impact) : '') + '</div></div>';
    }).join('') + '</div>';
    return h + compButtons() + '<div class="foot-note">These are each hotel’s lowest advertised rate found on the web, not a night-by-night rate shop. For a live check of particular nights, ask Host. Night-by-night rates will come from Lighthouse once its API is switched on.</div>';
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
  function viewSales() {
    var sa = S.sales;
    if (!sa) { loadSales(); return '<div class="empty"><span class="spin dark"></span> &nbsp;Loading enquiries…</div>'; }
    if (sa.error) return '<div class="note warn">' + esc(sa.error) + '</div><button type="button" class="live-btn" id="sales-retry">Try again</button>';
    var c = sa.counts, v = sa.values, t = S.today || londonNow().day;
    var h = '<div class="stats">' + kpiStat(c.enquiry, 'Enquiries', 'navy', 'sal:pipe') + kpiStat(c.provisional, 'Provisional', 'amber', 'sal:pipe') + kpiStat(c.overdue, 'Follow-ups overdue', c.overdue ? 'red' : 'green', 'sal:pipe') + '</div>';
    h += '<div class="grid2">' + kpi('Pipeline value', fmtGBP(v.open), 'enquiries and provisionals', 'sal:pipe') + kpi('Confirmed, next 90 days', fmtGBP(v.confirmedNext90), fmtInt(c.confirmedNext90) + ' event' + (c.confirmedNext90 === 1 ? '' : 's'), 'sal:conf') +
      kpi('Conversion, 90 days', sa.conversion90 == null ? '–' : sa.conversion90 + '%', sa.won90 + ' won · ' + sa.lost90 + ' lost', 'sal:conv') + kpi('New enquiries', fmtInt(c.newLast30), 'last 30 days', 'sal:src') + '</div>';
    h += '<h2 class="bsec">Follow up</h2>' + (sa.followUps.length ? '<div class="card list">' + sa.followUps.map(function (e) {
      var over = e.followUp && e.followUp < t, st = STATUS_PILL[e.status] || [e.status, 'grey'];
      return '<div class="job tap" role="button" tabindex="0" data-drill="enq:' + sa.followUps.indexOf(e) + ':f"><div class="jt"><b>' + esc(e.company || e.name || 'Enquiry') + '</b><span class="age' + (over ? ' over' : '') + '">' + (e.followUp ? (over ? 'Overdue · ' : '') + labelShort(e.followUp) : 'No follow-up') + '</span></div>' +
        '<div class="jm">' + esc([EVENT_NAME[e.event] || e.event, e.date ? labelShort(e.date) : '', e.pax ? e.pax + ' guests' : '', e.value ? fmtGBP(e.value) : ''].filter(Boolean).join(' · ')) + '</div>' +
        '<div class="jp">' + '<span class="pill ' + st[1] + '">' + st[0] + '</span>' + (e.owner ? '<span class="who">' + esc(e.owner) + '</span>' : '') + (e.source ? '<span class="who">· ' + esc(e.source) + '</span>' : '') + '</div></div>';
    }).join('') + '</div>' : '<div class="empty">No open enquiries.</div>');
    h += '<h2 class="bsec">Coming up</h2>' + (sa.upcoming.length ? '<div class="card list">' + sa.upcoming.map(function (e, i) {
      return '<div class="lrow2 tap" role="button" tabindex="0" data-drill="enq:' + i + ':u"><span><b>' + labelShort(e.date) + '</b></span><span class="m">' + esc(e.company || e.name || '') + '<small class="sub2">' + esc([EVENT_NAME[e.event] || e.event, e.pax ? e.pax + ' guests' : ''].filter(Boolean).join(' · ')) + '</small></span><b>' + (e.value ? fmtGBP(e.value) : '') + '</b></div>';
    }).join('') + '</div>' : '<div class="empty">No confirmed events coming up.</div>');
    function bars(list) { var mx = list.length ? list[0].n : 1; return '<div class="card">' + list.slice(0, 8).map(function (x) { return '<div class="brow"><div class="bt"><span>' + esc(EVENT_NAME[x.name] || x.name) + '</span><b>' + x.n + '</b></div>' + bar(x.n, mx, 'c3') + '</div>'; }).join('') + '</div>'; }
    if (sa.byType.length) h += '<h2 class="bsec">Enquiries by type, 90 days</h2>' + bars(sa.byType);
    if (sa.bySource.length) h += '<h2 class="bsec">Where they came from, 90 days</h2>' + bars(sa.bySource);
    return h + '<div class="foot-note">From the HosSALES enquiries pipeline (' + fmtInt(sa.total) + ' records). Add and update enquiries in HosSALES as usual.</div>';
  }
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
  function paintFeed() {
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
      main.innerHTML = '<div class="secbar"><button type="button" class="back" id="go-home">‹ Home</button><h1>' + mod.title + '</h1></div><div id="sec" class="sec"></div>';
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
    if (S.view === 'comp') { host.innerHTML = viewComp(); wireView(); return; }
    if (S.view === 'finance') { host.innerHTML = viewFinance(); wireView(); return; }
    if (S.view === 'brand') { host.innerHTML = viewBrand(); wireView(); return; }
    if (!S.data) { if (S.view === 'stats' || S.view === 'today') host.innerHTML = '<div class="empty"><span class="spin dark"></span> &nbsp;Loading Guestline…</div>'; return; }
    if (S.view === 'stats') { host.innerHTML = viewStats(); wireView(); return; }
    host.innerHTML = S.view === 'fb' ? viewFB() : S.view === 'otb' ? viewOTB() : viewToday();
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
    segWire('fbseg', function (k) { fbTab = k; paint(); });
    segWire('otbseg', function (k) { S.otb.mode = k; if (k === 'custom' && !S.otb.from) { S.otb.from = S.today; S.otb.to = shift(S.today, 13); } paint(); });
    if ((b = $('otb-from'))) b.addEventListener('change', function () { S.otb.from = this.value; paint(); });
    if ((b = $('otb-to'))) b.addEventListener('change', function () { S.otb.to = this.value; paint(); });
    if ((b = $('items-day'))) b.addEventListener('change', function () { S.itemsDay = this.value; paint(); });
    Array.prototype.forEach.call(document.querySelectorAll('#main [data-drill]'), function (x) {
      x.addEventListener('click', function (e) { e.stopPropagation(); openDrill(x.getAttribute('data-drill')); });
      x.addEventListener('keydown', function (e) { if (e.key === 'Enter') openDrill(x.getAttribute('data-drill')); });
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
    if ((b = $('spa-connect'))) b.addEventListener('click', spaConnect);
    segWire('spaseg', function (k) { S.spaTab = k; paint(); });
    if ((b = $('spa-refresh'))) b.addEventListener('click', function () { S.spa = null; S._spaAt = 0; S._spaForce = 1; paint(); });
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
    $('s-refresh').addEventListener('click', function () { closeSheet(); S.hotel = null; loadData(); });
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
    if (getToken() && me()) { showApp(); loadData(); }
    else showSignIn(ls(UKEY) && !getToken() ? 'Enter your PIN to carry on.' : '');
  }

  /* Shared with ops.js and the alerts code */
  window.HB = {
    $: $, ls: ls, esc: esc, toast: toast, fmtInt: fmtInt, fmtPct: fmtPct, fmtGBP: fmtGBP, fmtGBP2: fmtGBP2,
    shift: shift, labelShort: labelShort, labelDay: labelDay, londonNow: londonNow, seg: seg, segWire: segWire, bar: bar, kpi: kpi,
    me: me, canSee: canSee, openForm: openForm, closeForm: closeForm, paint: paint, getToken: getToken, BASE: BASE,
    register: function (id, mod) { external[id] = mod; if (S.view === id && document.body.classList.contains('ready')) paint(); },
    _S: S, _index: indexData, _tally: tally, _text: briefText, _setView: setView, _fc: fcModel, _fn: forecastNight, authGet: authGet, loadCost: loadCost, openDrill: openDrill, openHost: openHost, openPortal: openPortal
  };

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
