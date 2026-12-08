/* HosBIZ — Brandon Hall directors' app. v4.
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
  var ALL = ['home', 'today', 'fb', 'otb', 'rota', 'desk', 'maint', 'hk', 'sales'];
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
    sales: '<rect x="3" y="7" width="18" height="13" rx="2"/><path d="M8 7V5a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2M3 12h18"/>'
  };
  var MODULES = {
    home:  { label: 'Home', title: 'Home', nav: true },
    today: { label: 'Today', title: 'Trading today', nav: true },
    fb:    { label: 'F&amp;B', title: 'Food and beverage', nav: true, chips: true },
    otb:   { label: 'Forecast', title: 'Forecast', nav: true },
    rota:  { label: 'Rota', title: 'Rota and staff costs', nav: true },
    desk:  { label: 'Front Desk', title: 'Front Desk' },
    maint: { label: 'Maintenance', title: 'Maintenance' },
    hk:    { label: 'Housekeeping', title: 'Housekeeping' },
    sales: { label: 'Sales', title: 'Sales and events' }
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
    covers: null, items: {}, itemsDay: null, otb: { mode: '14', from: null, to: null }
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
  function mBox(label, value, sub, split, cls, badge) {
    return '<div class="mbox ' + cls + '"><div class="ml">' + label + '</div><div class="mv">' + value + '</div>' +
      '<div class="ms">' + sub + '</div>' + (split ? '<div class="ms split">' + split + '</div>' : '') + (badge ? '<div class="ms badge">' + badge + '</div>' : '') + '</div>';
  }
  function splitLine(o) { return 'Rooms ' + fmtGBP(o.acc) + ' · F&amp;B ' + fmtGBP(o.fb) + ' · Other ' + fmtGBP(o.oth); }
  function kpi(label, value, sub) {
    return '<div class="tile"><div class="l">' + label + '</div><div class="v">' + value + '</div>' + (sub ? '<div class="d">' + sub + '</div>' : '') + '</div>';
  }
  function deltaTxt(a, b, f) {
    if (!ok(a) || !ok(b) || !b) return '';
    var v = (a - b) / Math.abs(b) * 100;
    return '<span class="' + (v >= 0 ? 'up' : 'dn') + '">' + (v >= 0 ? '▲ ' : '▼ ') + Math.abs(v).toFixed(0) + '%</span> vs ' + (f || 'last week');
  }

  function viewToday() {
    var yd = S.latestClosed;
    if (!yd) return '<div class="empty">No closed trading days in the Guestline feed yet.</div>';
    var u = me(), h = londonNow().hour, greet = h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening';
    var ym = S.today.slice(0, 7), mName = monthName(ym), mp = monthPosition(ym);
    var y = tally([S.byDay[yd]]), lwDay = S.byDay[shift(yd, -7)], lw = lwDay && isClosed(lwDay) ? tally([lwDay]) : null;
    var ydName = dowLong(yd), lwName = 'last ' + ydName;
    var occAll = mp.nights ? mp.rooms / (LET * mp.nights) * 100 : null;
    var pm = shiftMonth(ym, -1), pmDays = closedIn(pm + '-01', pm + '-31'), pmT = tally(pmDays), pmFull = pmDays.length === daysInMonth(pm);
    var tag = mp.locked ? (afLocked() ? 'Locked 06:00' : 'Estimate') : 'Live estimate';

    var head = '<div class="bhead"><h1>' + greet + (u ? ', ' + esc(u.first) : '') + '</h1><div class="bdate">' + labelDay(S.today) + '</div>' + freshnessHtml() + '</div>';

    // Month position — the HosBUSINESS coloured boxes, now at the top
    var cards = '<div class="mgrid">' +
      mBox('Revenue closed · ' + MONTHS[+ym.slice(5) - 1], fmtGBP(mp.act.total), fmtInt(mp.act.rooms) + ' rooms sold · 1st → ' + (mp.act.nights ? labelShort(yd).replace(/^\w+ /, '') : 'yesterday'), mp.act.nights ? splitLine(mp.act) : 'No closed nights yet this month', 'red', tag) +
      mBox('Revenue on books', fmtGBP(mp.bks.total), fmtInt(mp.bks.rooms) + ' rooms · today → month end', splitLine(mp.bks), 'amber', tag) +
      mBox('Total for ' + mName, fmtGBP(mp.total), fmtPct(occAll) + ' occupancy · closed + on books', splitLine({ acc: mp.act.acc + mp.bks.acc, fb: mp.act.fb + mp.bks.fb, oth: mp.act.oth + mp.bks.oth }), 'green', tag) +
      (pmT.nights ? mBox(monthLabel(pm) + (pmFull ? ' · final' : ' · ' + pmT.nights + ' nights'), fmtGBP(pmT.total), fmtInt(pmT.rooms) + ' rooms · ' + fmtPct(pmT.occ) + ' occ · ' + fmtGBP2(pmT.adr) + ' ADR', splitLine(pmT), 'navy') : '') +
      '</div>';

    // Month-end forecast
    var mf = monthForecast(ym, mp), m = fcModel();
    var fcCard = '<div class="fcast"><div class="fc-h"><span>' + mName + ' forecast</span><em>closed, booked and pick up</em></div>' +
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
      '<div class="hero"><div class="hl">Total revenue</div><div class="rev">' + fmtGBP2(y.total) + '</div><div class="sub">' + (lw ? deltaTxt(y.total, lw.total, lwName) : '') + '</div></div>' +
      '<div class="grid2">' +
      kpi('Rooms sold', fmtInt(y.rooms) + ' <small>of ' + LET + '</small>', fmtPct(y.occ, 2) + ' occupancy · ' + fmtInt(y.sleepers) + ' sleepers') +
      kpi('ADR', fmtGBP2(y.adr), lw ? deltaTxt(y.adr, lw.adr, lwName) : 'net of VAT') +
      kpi('RevPAR', fmtGBP2(y.revpar), 'rooms revenue ÷ ' + LET) +
      kpi('TRevPAR', fmtGBP2(y.trevpar), 'all revenue ÷ ' + LET) +
      kpi('Rooms revenue', fmtGBP(y.acc), lw ? deltaTxt(y.acc, lw.acc, lwName) : '') +
      kpi('Food &amp; beverage', fmtGBP(y.fb), 'Food ' + fmtGBP(y.food) + ' · Bev ' + fmtGBP(y.bev)) +
      kpi('Breakfasts · ' + labelShort(shift(yd, 1)).split(' ')[0] + ' morning', fmtInt(y.bk.total), fmtInt(y.bk.inRate) + ' in rate · ' + fmtInt(y.bk.paid) + ' paid · ' + fmtGBP(y.bk.value)) +
      kpi('Other revenue', fmtGBP(y.oth), 'room hire, conference, misc') +
      kpi('Lost to out of service', fmtGBP(y.oosLoss), fmtInt(y.oos) + ' room nights × ADR') +
      (function () { var f = forecastNight(S.today), n = f.ob; return kpi('Tonight', fmtInt(n.so) + ' <small>booked · ' + fmtPct(n.so / LET * 100, 0) + '</small>',
        'Booked plus pick up ' + fmtInt(f.fc) + ' (' + fmtPct(f.fc / LET * 100, 0) + ')' + (n.so ? ' · ' + fmtGBP2(n.acc / n.so) + ' ADR' : '')); })() +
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
    var h = '<div class="hero"><div class="hl">F&amp;B revenue</div><div class="when">' + rangeLabel() + '</div><div class="rev">' + fmtGBP(t.fb) + '</div>' +
      '<div class="sub">Food ' + fmtGBP(t.food) + ' · Beverage ' + fmtGBP(t.bev) + (t.rooms ? ' · ' + fmtGBP2(t.fb / t.rooms) + ' per occupied room' : '') + '</div></div>';
    h += seg('fbseg', [['sum', 'Tills'], ['food', 'Food'], ['cov', 'Covers'], ['items', 'Items'], ['disc', 'Discounts']], fbTab);
    if (fbTab === 'food') return h + fbFood(sp);
    if (fbTab === 'cov') return h + fbCovers(sp, t);
    if (fbTab === 'items') return h + fbItems();
    if (fbTab === 'disc') return h + fbDiscounts();
    // outlets and tills
    var p = posFor(days), max = 0;
    POS_BLOCKS.forEach(function (b) { if (p.by[b.key] > max) max = p.by[b.key]; });
    var negNote = p.all <= 0 ? '<div class="note warn">Till sales net to ' + fmtGBP(p.all) + ' for this range because of a negative posting. Pick a longer range to see the normal mix.</div>' : '';
    var rows = POS_BLOCKS.map(function (b) {
      var v = p.by[b.key];
      return '<div class="brow"><div class="bt"><span>' + b.outlet + (b.meal ? ' · ' + b.meal : '') + '</span><b>' + fmtGBP(v) + '</b></div>' + bar(v, max, b.cls) +
        '<div class="bs2">' + shareTxt(v, p.all) + '</div></div>';
    }).join('');
    var byOut = {}; POS_BLOCKS.forEach(function (b) { byOut[b.outlet] = (byOut[b.outlet] || 0) + p.by[b.key]; });
    var outTiles = Object.keys(byOut).map(function (k) { return kpi(k, fmtGBP(byOut[k]), shareTxt(byOut[k], p.all)); }).join('');
    var tillTot = t.till.room + t.till.paid, tillOk = t.till.room >= 0 && t.till.paid >= 0 && tillTot > 0;
    h += '<h2 class="bsec">By till and meal period</h2>' + negNote + '<div class="card">' + rows + '</div>' +
      '<h2 class="bsec">By till</h2><div class="grid2">' + outTiles + '</div>' +
      '<h2 class="bsec">Charged to room vs paid at till</h2><div class="card">' +
      (tillOk ? '<div class="split2"><span class="a" style="width:' + (t.till.room / tillTot * 100).toFixed(1) + '%"></span><span class="b"></span></div>' : '') +
      '<div class="bt"><span>Room ' + fmtGBP(t.till.room) + '</span><span>Till ' + fmtGBP(t.till.paid) + '</span></div>' +
      (tillOk ? '' : '<div class="bs2">Includes a negative posting (a correction or refund), so the split isn’t shown.</div>') +
      '<div class="bs2">Room = added to a guest’s bill. Till = paid at the point of sale. Breakfasts in the rate are not included.</div></div>' +
      '<h2 class="bsec">Breakfasts</h2><div class="grid2">' +
      kpi('Breakfasts served', fmtInt(t.bk.total), fmtInt(t.nights) + ' morning' + (t.nights === 1 ? '' : 's') + ' · ' + (t.nights ? fmtInt(t.bk.total / t.nights) + ' a day' : '')) +
      kpi('In the rate', fmtInt(t.bk.inRate), fmtGBP(t.bk.inRateV) + ' value') +
      kpi('Paid on the day', fmtInt(t.bk.paid), fmtGBP(t.bk.paidV)) +
      kpi('Take-up', t.rooms ? fmtPct(t.bk.total / t.sleepers * 100, 0) : '–', 'of sleepers · ' + fmtInt(t.sleepers) + ' sleepers') +
      '</div>' +
      '<div class="foot-note">Till figures from Guestline analysis codes, net of VAT. The bar till currently posts some sales to the restaurant codes, so Restaurant can include bar sales; totals are not affected.</div>';
    return h;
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
    var h = '<div class="grid2">' + kpi('Food sold', fmtGBP(foodN), fmtInt(foodQ) + ' items · ' + (foodQ ? fmtGBP2(foodN / foodQ) + ' average' : '')) +
      kpi('Drinks sold', fmtGBP(drinkN), foodN + drinkN ? fmtPct(drinkN / (foodN + drinkN) * 100, 0) + ' of till sales' : '') + '</div>';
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
      kpi('Breakfast covers', fmtInt(c.b), c.b ? fmtGBP2(c.bRev / c.b) + ' avg · ' + fmtGBP(c.bRev) : '') +
      kpi('Lunch covers', fmtInt(c.l), c.l ? fmtGBP2(c.lRev / c.l) + ' avg food · ' + fmtGBP(c.lRev) : '') +
      kpi('Dinner covers', fmtInt(c.d), c.d ? fmtGBP2(c.dRev / c.d) + ' avg food · ' + fmtGBP(c.dRev) : '') +
      kpi('All covers', fmtInt(tot), fmtInt(tot / daily.length) + ' a day') +
      kpi('Drinks · restaurant till', fmtGBP(c.rBev), bevTot ? fmtPct(c.rBev / bevTot * 100, 0) + ' of drinks' : '') +
      kpi('Drinks · bar till', fmtGBP(c.barBev), bevTot ? fmtPct(c.barBev / bevTot * 100, 0) + ' of drinks' : '') +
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
  function fbDiscounts() {
    var pick = dayPicker(), r = itemsFor(); if (r.wait) return pick + r.wait;
    var lines = r.items.filter(function (it) { return (+it.n || 0) < 0 || DISC_RE.test(it.d || ''); });
    var gross = r.items.reduce(function (a, it) { return a + Math.max(0, +it.n || 0); }, 0);
    var total = lines.reduce(function (a, it) { return a + (+it.n || 0); }, 0);
    var byTill = {};
    lines.forEach(function (it) { var k = tillOf(it.c); byTill[k] = byTill[k] || { n: 0, c: 0 }; byTill[k].n += +it.n || 0; byTill[k].c++; });
    var h = pick + '<div class="grid2">' +
      kpi('Discounts and corrections', fmtGBP2(total), fmtInt(lines.length) + ' line' + (lines.length === 1 ? '' : 's') + ' on ' + labelShort(r.d)) +
      kpi('Share of till sales', gross ? fmtPct(Math.abs(total) / gross * 100, 1) : '–', 'of ' + fmtGBP(gross) + ' sold') + '</div>';
    if (!lines.length) return h + '<div class="empty">No discounts, refunds or voids on ' + labelShort(r.d) + '.</div>';
    h += '<h2 class="bsec">By till</h2><div class="card">' + Object.keys(byTill).sort(function (a, b) { return byTill[a].n - byTill[b].n; }).map(function (k) {
      return '<div class="bt brow"><span>' + esc(k) + ' · ' + byTill[k].c + '</span><b>' + fmtGBP2(byTill[k].n) + '</b></div>';
    }).join('') + '</div>';
    h += '<h2 class="bsec">Every line</h2><div class="card list">' + lines.sort(function (a, b) { return (+a.n || 0) - (+b.n || 0); }).map(function (it) {
      var who = itemPerson(it);
      return '<div class="irow"><span>' + esc(it.d || '(no description)') + '<small class="sub2">' + esc(tillOf(it.c)) + (who ? ' · ' + esc(who) : '') + (it.t || it.time ? ' · ' + esc(it.t || it.time) : '') + '</small></span><em>×' + fmtInt(+it.q || 0) + '</em><b class="' + ((+it.n || 0) < 0 ? 'dn' : '') + '">' + fmtGBP2(+it.n || 0) + '</b></div>';
    }).join('') + '</div>';
    return h + '<div class="foot-note">Lines that take money off (negative values) or are named as a discount, comp, voucher, refund or void in Guestline’s till lines, net of VAT.' +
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
    var ops = HB._ops || {}, O = ops.O || {}, D = ops.D || {}, R = ops.R || {};
    if (HB._opsStart) HB._opsStart();
    if (!S.sales) loadSales();
    loadCost(S.today || londonNow().day);
    var html = '<div class="bhead"><h1>' + greet + (u ? ', ' + esc(u.first) : '') + '</h1><div class="bdate">' + labelDay(S.today || londonNow().day) + '</div></div><div class="hgrid">';
    // Trading
    if (S.data && S.latestClosed) {
      var y = tally([S.byDay[S.latestClosed]]), mp = monthPosition(S.today.slice(0, 7));
      html += tile('today', fmtGBP(y.total), labelShort(S.latestClosed).split(' ')[0] + ' · ' + fmtPct(y.occ, 0) + ' occ · ' + monthName(S.today.slice(0, 7)).slice(0, 3) + ' ' + fmtGBP(mp.total), 'lead');
      html += tile('fb', fmtGBP(y.fb), 'Last night · ' + fmtInt(y.bk.total) + ' breakfasts');
      var fr = 0, fb2 = 0; for (var i = 0; i < 7; i++) { var f = forecastNight(shift(S.today, i)); fr += f.fc; fb2 += f.ob.so; }
      html += tile('otb', fmtPct(fr / (LET * 7) * 100, 0), 'Next 7 nights · ' + fmtPct(fb2 / (LET * 7) * 100, 0) + ' booked now');
    } else {
      html += tile('today', '…', 'Loading trading', 'lead') + tile('fb', '…', '') + tile('otb', '…', '');
    }
    // Rota and cost
    var c = S.cost[S.today || londonNow().day];
    var onToday = R.doc ? (R.doc.staff || []).filter(function (st) { var x = R.doc.rota && R.doc.rota[S.today] ? R.doc.rota[S.today][st.id] : null; if (x && typeof x === 'object') x = x.shift; x = String(x || '').toLowerCase(); return x && ['off', 'holiday', 'sick', 'on call', 'in lieu', 'unavailable'].indexOf(x) < 0; }).length : null;
    html += tile('rota', c && !c.error ? fmtGBP(c.total.cost) : onToday != null ? fmtInt(onToday) + ' on' : '…', (onToday != null ? fmtInt(onToday) + ' working today' : '') + (c && !c.error ? ' · staff cost' : ''));
    // Front desk
    var notes = Array.isArray(D.notes) ? D.notes.filter(function (n) { return !n.done; }).length : null, parcels = Array.isArray(D.parcels) ? D.parcels.length : null;
    html += tile('desk', notes != null ? fmtInt(notes) + ' <small>notes</small>' : '…', parcels != null ? fmtInt(parcels) + ' parcel' + (parcels === 1 ? '' : 's') + ' waiting' : '');
    // Maintenance
    var open = Array.isArray(O.jobs) ? O.jobs.filter(function (j) { return ['complete', 'completed', 'done', 'closed', 'resolved'].indexOf(String(j.status || '').toLowerCase()) < 0; }) : null;
    var urg = open ? open.filter(function (j) { return j.priority === 'urgent'; }).length : 0;
    html += tile('maint', open ? fmtInt(open.length) + ' <small>open</small>' : '…', open ? (urg ? urg + ' urgent' : 'None urgent') : '', urg ? 'alert' : '');
    // Housekeeping
    var rooms = Array.isArray(O.rooms) ? O.rooms : null, done = rooms ? rooms.filter(function (r) { return r.status === 'done'; }).length : 0;
    html += tile('hk', rooms ? done + ' <small>of ' + rooms.length + '</small>' : '…', rooms ? 'rooms done today' + (Array.isArray(O.reqs) && O.reqs.length ? ' · ' + O.reqs.length + ' requests' : '') : '');
    // Sales
    var sa = S.sales;
    html += tile('sales', sa && !sa.error ? fmtInt(sa.counts.enquiry + sa.counts.provisional) + ' <small>open</small>' : '…',
      sa && !sa.error ? fmtGBP(sa.values.confirmedNext90) + ' confirmed, next 90 days' + (sa.counts.overdue ? ' · <span class="dn">' + sa.counts.overdue + ' overdue</span>' : '') : sa && sa.error ? 'Not switched on yet' : '');
    html += '</div>';
    return html + '<div class="foot-note">Tap a section for the detail. Trading figures are from Guestline and the 06:00 A&amp;F; the rest is live.</div>';
  }

  /* ================= SALES ================= */
  var EVENT_NAME = { wedding: 'Wedding', meeting: 'Meeting or conference', birthday: 'Birthday', celebration: 'Celebration', funeral: 'Celebration of life', christmas: 'Christmas or New Year', other: 'Other' };
  var STATUS_PILL = { enquiry: ['Enquiry', 'grey'], provisional: ['Provisional', 'amber'], confirmed: ['Confirmed', 'green'], cancelled: ['Cancelled', 'red'] };
  function viewSales() {
    var sa = S.sales;
    if (!sa) { loadSales(); return '<div class="empty"><span class="spin dark"></span> &nbsp;Loading enquiries…</div>'; }
    if (sa.error) return '<div class="note warn">' + esc(sa.error) + '</div><button type="button" class="live-btn" id="sales-retry">Try again</button>';
    var c = sa.counts, v = sa.values, t = S.today || londonNow().day;
    var h = '<div class="stats">' + kpiStat(c.enquiry, 'Enquiries', 'navy') + kpiStat(c.provisional, 'Provisional', 'amber') + kpiStat(c.overdue, 'Follow-ups overdue', c.overdue ? 'red' : 'green') + '</div>';
    h += '<div class="grid2">' + kpi('Pipeline value', fmtGBP(v.open), 'enquiries and provisionals') + kpi('Confirmed, next 90 days', fmtGBP(v.confirmedNext90), fmtInt(c.confirmedNext90) + ' event' + (c.confirmedNext90 === 1 ? '' : 's')) +
      kpi('Conversion, 90 days', sa.conversion90 == null ? '–' : sa.conversion90 + '%', sa.won90 + ' won · ' + sa.lost90 + ' lost') + kpi('New enquiries', fmtInt(c.newLast30), 'last 30 days') + '</div>';
    h += '<h2 class="bsec">Follow up</h2>' + (sa.followUps.length ? '<div class="card list">' + sa.followUps.map(function (e) {
      var over = e.followUp && e.followUp < t, st = STATUS_PILL[e.status] || [e.status, 'grey'];
      return '<div class="job"><div class="jt"><b>' + esc(e.company || e.name || 'Enquiry') + '</b><span class="age' + (over ? ' over' : '') + '">' + (e.followUp ? (over ? 'Overdue · ' : '') + labelShort(e.followUp) : 'No follow-up') + '</span></div>' +
        '<div class="jm">' + esc([EVENT_NAME[e.event] || e.event, e.date ? labelShort(e.date) : '', e.pax ? e.pax + ' guests' : '', e.value ? fmtGBP(e.value) : ''].filter(Boolean).join(' · ')) + '</div>' +
        '<div class="jp">' + '<span class="pill ' + st[1] + '">' + st[0] + '</span>' + (e.owner ? '<span class="who">' + esc(e.owner) + '</span>' : '') + (e.source ? '<span class="who">· ' + esc(e.source) + '</span>' : '') + '</div></div>';
    }).join('') + '</div>' : '<div class="empty">No open enquiries.</div>');
    h += '<h2 class="bsec">Coming up</h2>' + (sa.upcoming.length ? '<div class="card list">' + sa.upcoming.map(function (e) {
      return '<div class="lrow2"><span><b>' + labelShort(e.date) + '</b></span><span class="m">' + esc(e.company || e.name || '') + '<small class="sub2">' + esc([EVENT_NAME[e.event] || e.event, e.pax ? e.pax + ' guests' : ''].filter(Boolean).join(' · ')) + '</small></span><b>' + (e.value ? fmtGBP(e.value) : '') + '</b></div>';
    }).join('') + '</div>' : '<div class="empty">No confirmed events coming up.</div>');
    function bars(list) { var mx = list.length ? list[0].n : 1; return '<div class="card">' + list.slice(0, 8).map(function (x) { return '<div class="brow"><div class="bt"><span>' + esc(EVENT_NAME[x.name] || x.name) + '</span><b>' + x.n + '</b></div>' + bar(x.n, mx, 'c3') + '</div>'; }).join('') + '</div>'; }
    if (sa.byType.length) h += '<h2 class="bsec">Enquiries by type, 90 days</h2>' + bars(sa.byType);
    if (sa.bySource.length) h += '<h2 class="bsec">Where they came from, 90 days</h2>' + bars(sa.bySource);
    return h + '<div class="foot-note">From the HosSALES enquiries pipeline (' + fmtInt(sa.total) + ' records). Add and update enquiries in HosSALES as usual.</div>';
  }
  function kpiStat(v, l, cls) { return '<div class="stat ' + (cls || '') + '"><b>' + fmtInt(v) + '</b><span>' + l + '</span></div>'; }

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
    if (low) h += '<div class="note warn">' + low + ' night' + (low > 1 ? 's are' : ' is') + ' under 30% even with pick up.</div>';
    h += '<div class="card list">' + list.map(function (r) {
      var occ = r.fc / LET * 100, cls = occ < 30 ? 'low' : occ >= 90 ? 'high' : '';
      var tag = r.d === S.today ? 'Tonight' : r.actual ? 'Actual' : '';
      return '<div class="orow ' + cls + '"><div class="od"><b>' + labelShort(r.d) + '</b>' + (tag ? '<small>' + tag + '</small>' : '') + '</div>' +
        '<div class="ob"><div class="hbar two"><span class="bk" style="width:' + (r.so / LET * 100).toFixed(1) + '%"></span><span class="pk" style="width:' + ((r.fc - r.so) / LET * 100).toFixed(1) + '%"></span></div>' +
        '<small>' + fmtInt(r.so) + ' booked' + (r.fc > r.so ? ' · +' + (r.fc - r.so) + ' pick up' : '') + (r.so ? ' · ' + fmtGBP(r.acc / r.so) + ' ADR' : '') + '</small></div>' +
        '<div class="ov"><b>' + fmtPct(occ, 0) + '</b><small>' + fmtInt(r.fc) + ' rooms</small></div></div>';
    }).join('') + '</div>' +
      '<div class="foot-note">Forecast = the average final rooms for that weekday over the last six months, never below what is already booked. ' +
      (ok(m.mae) ? 'Over the last ' + m.tested + ' nights it was within ±' + Math.round(m.mae) + ' rooms on average' + (ok(m.bias) && Math.abs(m.bias) >= 1 ? ', and tends to ' + (m.bias > 0 ? 'under' : 'over') + '-forecast by about ' + Math.round(Math.abs(m.bias)) : '') + '. ' : '') +
      'Same method as the HosBUSINESS Forecast tab. Net of VAT.</div>';
    return h;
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
    if (external[S.view]) { external[S.view].render(host); return; }
    if (S.view === 'home') { host.innerHTML = viewHome(); wireView(); return; }
    if (S.view === 'sales') { host.innerHTML = viewSales(); wireView(); return; }
    if (!S.data) return;
    host.innerHTML = S.view === 'fb' ? viewFB() : S.view === 'otb' ? viewOTB() : viewToday();
    wireView();
  }
  function wireView() {
    var b;
    if ((b = $('share'))) b.addEventListener('click', shareBrief);
    if ((b = $('alert-cta'))) b.addEventListener('click', openSheet);
    if ((b = $('see-live'))) b.addEventListener('click', loadLive);
    Array.prototype.forEach.call(document.querySelectorAll('[data-go]'), function (x) { x.addEventListener('click', function () { setView(x.getAttribute('data-go')); }); });
    if ((b = $('sales-retry'))) b.addEventListener('click', function () { S.sales = null; paint(); });
    segWire('fbseg', function (k) { fbTab = k; paint(); });
    segWire('otbseg', function (k) { S.otb.mode = k; if (k === 'custom' && !S.otb.from) { S.otb.from = S.today; S.otb.to = shift(S.today, 13); } paint(); });
    if ((b = $('otb-from'))) b.addEventListener('change', function () { S.otb.from = this.value; paint(); });
    if ((b = $('otb-to'))) b.addEventListener('change', function () { S.otb.to = this.value; paint(); });
    if ((b = $('items-day'))) b.addEventListener('change', function () { S.itemsDay = this.value; paint(); });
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
      if (j && j.ok && j.token) { signedIn(id, j.token); return; }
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
    $('who').textContent = u.name + ' · ' + u.role;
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
    ls(TKEY, null); ls(UKEY, null);
    S.data = null; S.af = null; S.live = null; S.byDay = {}; S.closedDays = []; S.covers = null; S.items = {};
    closeSheet(); showSignIn();
  }
  function setView(v) {
    if (!canSee(v)) return;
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
    $('s-refresh').addEventListener('click', function () { closeSheet(); loadData(); });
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
    _S: S, _index: indexData, _tally: tally, _text: briefText, _setView: setView, _fc: fcModel, _fn: forecastNight, authGet: authGet, loadCost: loadCost
  };

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
