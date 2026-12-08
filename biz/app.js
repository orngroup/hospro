/* HosBIZ — mobile companion for Brandon Hall.
   v2 · Phase 1 — Morning brief.
   Data: glData (Guestline closed days, same feed as HosBUSINESS) and glAFGet (06:00 A&F snapshot,
   locked to Rezlynx). Formulas are copied from HosBUSINESS tradingTally so the figures match the dashboard:
   rooms revenue = A − ROOM_HIRE, other = ROOM_HIRE + C + M + S, occupancy on 114 lettable rooms, all net of VAT. */
(function () {
  'use strict';

  var BASE = 'https://europe-west2-brandonhall-7bdef.cloudfunctions.net/';
  var API = BASE + 'glData';
  var AF_API = BASE + 'glAFGet';
  var PDF_LIST = BASE + 'glAFPdfList';
  var PDF_GET = BASE + 'glAFPdfGet';
  var TKEY = 'hosbiz_token';
  var UKEY = 'hosbiz_user';
  var HKEY = 'hosbiz_hist';          // morning snapshots seen on this device, for "since yesterday" and "vs forecast"
  var LET = 114;                     // lettable rooms: 120 − 5 staff − 1 storage (same as HosBUSINESS)
  var AF_SOURCES = { 'soap-snapshot': 1, 'rezlynx-pdf': 1, 'rezlynx-email': 1 };

  var ROLES = {
    'Alia Taub':    { init: 'AT', role: 'General Manager', uid: 'hosbiz_alia' },
    'Raj Kumar':    { init: 'RK', role: 'Global COO', uid: 'hosbiz_raj' },
    'Ajay Kawa':    { init: 'AK', role: 'Chief Commercial Officer', uid: 'hosbiz_ajay' },
    'Patrik Vlach': { init: 'PV', role: 'Front Office Manager', uid: 'hosbiz_patrik' }
  };
  var MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  var MONTHS_L = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  var DOW = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  var DOW_L = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

  /* ---------- tiny helpers ---------- */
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
      return { day: p.year + '-' + p.month + '-' + p.day, hour: +p.hour % 24 };
    } catch (e) { var d = new Date(); return { day: iso(new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate(), 12))), hour: d.getHours() }; }
  }

  /* ---------- token ---------- */
  function getToken() {
    var t = ls(TKEY); if (!t) return null;
    try { return (+t.split('.')[0]) * 1000 > Date.now() + 60000 ? t : null; } catch (e) { return null; }
  }

  /* ---------- state ---------- */
  var S = {
    data: null, af: null, pdfDates: {},
    byDay: {}, closedDays: [], forwardDays: [],
    latestClosed: null, today: null,
    range: 'y', view: 'brief',
    stale: false, off: false, loadedAt: 0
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
    S.stale = false;
    if (data.built) S.stale = (Date.now() - new Date(data.built).getTime()) > 26 * 3600 * 1000;
    S.off = false;
  }

  /* ---------- the HosBUSINESS tally (tradingTally) ---------- */
  function dayParts(x) {
    var g = x.g || {}, c = x.c || {}, hire = +c.ROOM_HIRE || 0;
    var A = +g.A || 0, F = +g.F || 0, B = +g.B || 0, C = +g.C || 0, M = +g.M || 0, Sg = +g.S || 0;
    return { acc: A - hire, food: F, bev: B, oth: hire + C + M + Sg };
  }
  function tally(days) {
    var acc = 0, food = 0, bev = 0, oth = 0, rooms = 0, sleepers = 0, oos = 0, oosLoss = 0;
    days.forEach(function (x) {
      var p = dayParts(x), sold = +x.so || 0, oo = +x.oo || 0;
      acc += p.acc; food += p.food; bev += p.bev; oth += p.oth;
      rooms += sold; sleepers += +x.sl || 0; oos += oo;
      if (sold > 0) oosLoss += oo * (p.acc / sold);
    });
    var fb = food + bev, total = acc + fb + oth, nights = days.length, avail = LET * nights;
    return {
      nights: nights, rooms: rooms, sleepers: sleepers, avail: avail,
      acc: r2(acc), food: r2(food), bev: r2(bev), fb: r2(fb), oth: r2(oth), total: r2(total),
      oos: oos, oosLoss: r2(oosLoss),
      occ: avail ? rooms / avail * 100 : null,
      adr: rooms ? acc / rooms : null,
      revpar: avail ? acc / avail : null,
      trevpar: avail ? total / avail : null
    };
  }
  function closedIn(from, to) {
    return S.closedDays.filter(function (d) { return d >= from && d <= to; }).map(function (d) { return S.byDay[d]; });
  }

  /* ---------- A&F snapshot helpers ---------- */
  function afFresh() {
    var a = S.af;
    return !!(a && a.monthForecast && a.monthForecast.monthEnd && a.asOfDate === S.today && AF_SOURCES[a.source]);
  }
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
  function mfBlock(o) {
    if (!o) return null;
    return { total: +o.total || 0, rooms: +o.rooms || 0, nights: +o.nights || 0, acc: +o.accomNet || 0, fb: +o.fbNet || 0, oth: +o.otherNet || 0 };
  }

  /* Month position: closed, on the books, total. Locked to the 06:00 A&F when it has landed today,
     otherwise worked out from Guestline closed days plus nights on the books (flagged as an estimate). */
  function monthPosition(ym) {
    if (afFresh() && S.today.slice(0, 7) === ym) {
      var mf = S.af.monthForecast, act = mfBlock(mf.actual), bks = mfBlock(mf.onBooks);
      var all = mfBlock(mf.monthEnd);
      return { act: act, bks: bks, total: all.total, rooms: act.rooms + bks.rooms, nights: act.nights + bks.nights, locked: true };
    }
    var first = ym + '-01', last = ym + '-' + pad(daysInMonth(ym));
    var t = tally(closedIn(first, last));
    var act2 = { total: t.total, rooms: t.rooms, nights: t.nights, acc: t.acc, fb: t.fb, oth: t.oth };
    var b = { total: 0, rooms: 0, nights: 0, acc: 0, fb: 0, oth: 0 };
    var c = S.today > first ? S.today : first;
    while (c <= last) {
      var r = afRow(c), x = S.byDay[c];
      if (r) {
        b.rooms += +r.roomsSold || +r.rooms || 0; b.acc += +r.accomNet || 0; b.fb += +r.fbNet || 0; b.oth += +r.otherNet || 0;
        b.total += rowTotal(r) || 0; b.nights++;
      } else if (x && !isClosed(x)) {
        var p = dayParts(x); b.rooms += +x.so || 0; b.acc += p.acc; b.fb += p.food + p.bev; b.oth += p.oth;
        b.total += p.acc + p.food + p.bev + p.oth; b.nights++;
      }
      c = shift(c, 1);
    }
    return { act: act2, bks: b, total: r2(act2.total + b.total), rooms: act2.rooms + b.rooms, nights: act2.nights + b.nights, locked: false };
  }

  /* Complete months in the Guestline feed, for the "monthly record" flag. */
  function fullMonths() {
    var by = {};
    S.closedDays.forEach(function (d) { var m = d.slice(0, 7); (by[m] = by[m] || []).push(S.byDay[d]); });
    return Object.keys(by).filter(function (m) { return by[m].length === daysInMonth(m); })
      .map(function (m) { return { ym: m, total: tally(by[m]).total }; });
  }

  /* ---------- device history of morning snapshots ---------- */
  function hist() { try { return JSON.parse(ls(HKEY) || '{}') || {}; } catch (e) { return {}; } }
  function saveHist() {
    if (!afFresh()) return;
    var H = hist(), fc = {};
    for (var i = 0; i < 8; i++) { var d = shift(S.today, i), r = afRow(d), t = rowTotal(r); if (ok(t)) fc[d] = r2(t); }
    H[S.today] = { ym: S.today.slice(0, 7), me: r2(+S.af.monthForecast.monthEnd.total || 0), fc: fc, src: S.af.source };
    var keys = Object.keys(H).sort(); while (keys.length > 45) delete H[keys.shift()];
    ls(HKEY, JSON.stringify(H));
  }

  /* ---------- the morning brief ---------- */
  function computeBrief() {
    var yd = S.latestClosed; if (!yd) return null;
    var ym = S.today.slice(0, 7);
    var H = hist();
    var mp = monthPosition(ym);
    var y = tally([S.byDay[yd]]);
    var lwDay = S.byDay[shift(yd, -7)];
    var lw = lwDay && isClosed(lwDay) ? tally([lwDay]) : null;

    // Tile 1 — month including bookings, change since yesterday's 06:00 snapshot
    var prev = H[shift(S.today, -1)];
    var sinceY = (mp.locked && prev && prev.ym === ym) ? r2(mp.total - prev.me) : null;

    // Tile 2 — actual month; on the 1st there are no closed days yet, so show last month final
    var actYm = mp.act.nights ? ym : yd.slice(0, 7);
    var actual = actYm === ym ? mp.act.total : tally(closedIn(actYm + '-01', actYm + '-31')).total;
    var others = fullMonths().filter(function (m) { return m.ym !== actYm; });
    var best = others.slice().sort(function (a, b) { return b.total - a.total; })[0] || null;
    var rank = 1; others.forEach(function (m) { if (m.total > actual) rank++; });
    var record = best ? actual > best.total : false;

    // Tile 3 — yesterday's revenue against the forecast held for that night at 06:00 the morning before
    var fc = H[yd] && H[yd].fc ? H[yd].fc[yd] : null;
    var vsFc = ok(fc) && fc > 0 ? (y.total / fc - 1) * 100 : null;
    var vsLw = lw && lw.total ? (y.total / lw.total - 1) * 100 : null;

    // Tonight on the books
    var tr = afRow(S.today), tx = S.byDay[S.today], tonight = null;
    if (tr) tonight = { rooms: +tr.roomsSold || +tr.rooms || 0, acc: +tr.accomNet || 0 };
    else if (tx && !isClosed(tx)) tonight = { rooms: +tx.so || 0, acc: dayParts(tx).acc };

    // Last month, final
    var pm = shiftMonth(ym, -1), pmDays = closedIn(pm + '-01', pm + '-31'), pmT = tally(pmDays);

    return {
      yd: yd, ym: ym, actYm: actYm, mp: mp, y: y, lw: lw, lwDate: shift(yd, -7),
      sinceY: sinceY, actual: actual, record: record, best: best, rank: rank, monthsCompared: others.length + 1,
      fc: fc, vsFc: vsFc, vsLw: vsLw, tonight: tonight,
      pm: pm, pmT: pmT, pmFull: pmDays.length === daysInMonth(pm),
      sleepers: +S.byDay[yd].sl || 0
    };
  }

  function signed(n, f) { return (n >= 0 ? '+' : '−') + f(Math.abs(n)); }
  function pctWord(p) { return fmtPct(Math.abs(p), 1) + (p >= 0 ? ' above' : ' below'); }

  function freshnessHtml() {
    var lnow = londonNow();
    if (afLocked()) {
      var pdf = S.pdfDates[S.today] ? ' · <a class="pdf" href="' + PDF_GET + '?date=' + encodeURIComponent(S.today) + '&tok=' + encodeURIComponent(getToken() || '') + '" target="_blank" rel="noopener">View A&amp;F PDF</a>' : '';
      return '<div class="stamp good">Locked to Rezlynx 06:00 A&amp;F · ' + esc(S.af.asOfTimeShort || '06:00') + ' ' + labelShort(S.today) + pdf + '</div>';
    }
    if (afFresh()) return '<div class="stamp warn">Estimate from Guestline bookings · Rezlynx A&amp;F not received today</div>';
    if (lnow.hour < 7) return '<div class="stamp warn">Waiting for today’s 06:00 A&amp;F · showing live Guestline figures</div>';
    return '<div class="stamp warn">06:00 A&amp;F not loaded today · month figures are a live estimate</div>';
  }

  function bTile(label, value, sub, cls) {
    return '<div class="btile"><div class="bl">' + label + '</div><div class="bv">' + value + '</div>' +
      (sub ? '<div class="bs ' + (cls || '') + '">' + sub + '</div>' : '') + '</div>';
  }
  function kpi(label, value, sub) {
    return '<div class="tile"><div class="l">' + label + '</div><div class="v">' + value + '</div>' + (sub ? '<div class="d">' + sub + '</div>' : '') + '</div>';
  }
  function mBox(label, value, sub, split, cls) {
    return '<div class="mbox ' + cls + '"><div class="ml">' + label + '</div><div class="mv">' + value + '</div>' +
      '<div class="ms">' + sub + '</div>' + (split ? '<div class="ms split">' + split + '</div>' : '') + '</div>';
  }
  function splitLine(o) { return 'Rooms ' + fmtGBP(o.acc) + ' · F&amp;B ' + fmtGBP(o.fb) + ' · Other ' + fmtGBP(o.oth); }

  function viewBrief() {
    var B = computeBrief();
    if (!B) return '<div class="empty">No closed trading days in the Guestline feed yet.</div>';
    var u = ls(UKEY) || '', first = u.split(' ')[0];
    var h = londonNow().hour, greet = h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening';
    var ydName = dowLong(B.yd), mName = monthName(B.ym), y = B.y, mp = B.mp;

    var head = '<div class="bhead"><h1>' + greet + (first ? ', ' + esc(first) : '') + '</h1>' +
      '<div class="bdate">' + labelDay(S.today) + '</div>' + freshnessHtml() + '</div>';

    // 1 · Daily performance dashboard (Alia's four tiles)
    var t1sub = ok(B.sinceY) ? signed(B.sinceY, fmtGBP2) + ' since yesterday' : (mp.locked ? 'Change since yesterday shows from tomorrow' : 'Closed + on the books');
    var t1cls = ok(B.sinceY) ? (B.sinceY >= 0 ? 'up' : 'dn') : 'mute';
    var t2label = B.actYm === B.ym ? 'Actual ' + mName + ' revenue' : monthName(B.actYm) + ' revenue · final';
    var t2sub, t2cls;
    if (B.record) { t2sub = 'New monthly record'; t2cls = 'up'; }
    else if (B.best) { t2sub = 'Best: ' + monthLabel(B.best.ym) + ' ' + fmtGBP(B.best.total); t2cls = 'mute'; }
    else { t2sub = B.mp.act.rooms ? fmtInt(mp.act.rooms) + ' rooms sold' : ''; t2cls = 'mute'; }
    var t3sub, t3cls;
    if (ok(B.vsFc)) { t3sub = pctWord(B.vsFc) + ' forecast'; t3cls = B.vsFc >= 0 ? 'up' : 'dn'; }
    else if (ok(B.vsLw)) { t3sub = pctWord(B.vsLw) + ' last ' + ydName; t3cls = B.vsLw >= 0 ? 'up' : 'dn'; }
    else { t3sub = ''; t3cls = 'mute'; }
    var sec1 = '<h2 class="bsec">1. Daily performance</h2><div class="grid2">' +
      bTile(mName + ' revenue including bookings', fmtGBP2(mp.total), t1sub, t1cls) +
      bTile(t2label, fmtGBP2(B.actual), t2sub, t2cls) +
      bTile(ydName + ' revenue', fmtGBP2(y.total), t3sub, t3cls) +
      bTile(ydName + ' occupancy', fmtPct(y.occ, 2), fmtInt(y.rooms) + ' rooms · ' + fmtInt(B.sleepers) + ' sleepers', 'mute') +
      '</div>';

    // Yesterday's KPIs — the same set as the HosBUSINESS Business Today tiles
    var fbNote = y.fb < 0 || y.bev < 0 ? '<div class="note warn">' + ydName + '’s beverage posted ' + fmtGBP2(y.bev) + ' in Guestline, so F&amp;B is negative. This is usually a correction or transfer; worth checking with the bar.</div>' : '';
    var tn = B.tonight;
    var sec2 = '<h2 class="bsec">' + ydName + '’s KPIs</h2><div class="grid2">' +
      kpi('Rooms sold', fmtInt(y.rooms) + ' <small>of ' + LET + '</small>', fmtPct(y.occ) + ' occupancy · ' + fmtGBP(y.acc) + ' rooms') +
      kpi('ADR', fmtGBP2(y.adr), 'average daily rate, net of VAT') +
      kpi('RevPAR', fmtGBP2(y.revpar), 'rooms revenue ÷ ' + LET + ' lettable') +
      kpi('TRevPAR', fmtGBP2(y.trevpar), 'all revenue ÷ ' + LET + ' lettable') +
      kpi('Food &amp; beverage', fmtGBP(y.fb), 'Food ' + fmtGBP(y.food) + ' · Bev ' + fmtGBP(y.bev) + (y.rooms ? ' · ' + fmtGBP2(y.fb / y.rooms) + ' per room' : '')) +
      kpi('Other revenue', fmtGBP(y.oth), 'room hire, conference, misc, sundries') +
      kpi('Revenue lost to OOS', fmtGBP(y.oosLoss), fmtInt(y.oos) + ' room nights × that night’s ADR') +
      kpi('Tonight, on the books', tn ? fmtInt(tn.rooms) + ' <small>rooms</small>' : '–', tn && tn.rooms ? fmtGBP2(tn.acc / tn.rooms) + ' ADR · ' + fmtGBP(tn.acc) + ' rooms revenue' : '') +
      '</div>' + fbNote;

    // Month position — the dashboard's coloured boxes
    var occAll = mp.nights ? (mp.rooms / (LET * mp.nights)) * 100 : null;
    var tag = mp.locked ? (afLocked() ? 'Locked 06:00 A&amp;F' : 'Estimate · A&amp;F not received') : 'Live estimate';
    var sec3 = '<h2 class="bsec">' + mName + ' position <span class="tag">' + tag + '</span></h2><div class="mgrid">' +
      mBox('Revenue closed', fmtGBP(mp.act.total), fmtInt(mp.act.rooms) + ' rooms sold · 1st → yesterday', mp.act.nights ? splitLine(mp.act) : '', 'red') +
      mBox('Revenue on books', fmtGBP(mp.bks.total), fmtInt(mp.bks.rooms) + ' rooms · today → month end', splitLine(mp.bks), 'amber') +
      mBox('Total for ' + mName, fmtGBP(mp.total), fmtPct(occAll) + ' occupancy · closed + on books', splitLine({ acc: mp.act.acc + mp.bks.acc, fb: mp.act.fb + mp.bks.fb, oth: mp.act.oth + mp.bks.oth }), 'green') +
      (B.pmT.nights ? mBox(monthLabel(B.pm) + (B.pmFull ? ' · final' : ' · ' + B.pmT.nights + ' nights'), fmtGBP(B.pmT.total), fmtInt(B.pmT.rooms) + ' rooms · ' + fmtPct(B.pmT.occ) + ' occ · ' + fmtGBP2(B.pmT.adr) + ' ADR', splitLine(B.pmT), 'navy') : '') +
      '</div>';

    var alertCard = alertsOn() ? '' : '<div class="acard"><b>Morning alerts</b><span>Low occupancy, missing A&amp;F, revenue under forecast and more, at 07:15.</span><button type="button" id="alert-cta">Set up alerts</button></div>';
    var share = alertCard + '<button class="share" type="button" id="share">Share brief</button>' +
      '<div class="foot-note">Closed days from Guestline to ' + labelShort(B.yd) + '. Net of VAT. Occupancy on ' + LET + ' lettable rooms.</div>';

    S._brief = B;
    return head + sec1 + sec2 + sec3 + share;
  }

  /* Plain-text brief in Alia's WhatsApp format, for the share sheet. */
  function briefText() {
    var B = S._brief; if (!B) return '';
    var y = B.y, mName = monthName(B.ym), ydName = dowLong(B.yd), mp = B.mp, L = [];
    L.push('Brandon Hall · morning brief · ' + labelDay(S.today));
    L.push('');
    L.push('1. Daily performance');
    L.push('• ' + mName + ' revenue including bookings: ' + fmtGBP2(mp.total) + (ok(B.sinceY) ? ' (' + signed(B.sinceY, fmtGBP2) + ' since yesterday)' : ''));
    L.push('• Actual ' + monthName(B.actYm) + ' revenue: ' + fmtGBP2(B.actual) + (B.record ? ' (new monthly record)' : ''));
    L.push('• ' + ydName + ' revenue: ' + fmtGBP2(y.total) + (ok(B.vsFc) ? ' (' + pctWord(B.vsFc) + ' forecast)' : ok(B.vsLw) ? ' (' + pctWord(B.vsLw) + ' last ' + ydName + ')' : ''));
    L.push('• ' + ydName + ' occupancy: ' + fmtPct(y.occ, 2) + ' · ' + fmtInt(y.rooms) + ' rooms · ' + fmtInt(B.sleepers) + ' sleepers');
    L.push('');
    L.push(ydName + ': ADR ' + fmtGBP2(y.adr) + ' · RevPAR ' + fmtGBP2(y.revpar) + ' · TRevPAR ' + fmtGBP2(y.trevpar) + ' · F&B ' + fmtGBP2(y.fb));
    if (B.tonight) L.push('Tonight on the books: ' + fmtInt(B.tonight.rooms) + ' rooms');
    L.push('');
    L.push(afLocked() ? 'Locked to Rezlynx 06:00 A&F' : afFresh() ? 'Estimate from Guestline bookings · Rezlynx A&F not received today' : 'Live estimate from Guestline');
    return L.join('\n');
  }
  function shareBrief() {
    var txt = briefText(); if (!txt) return;
    if (navigator.share) { navigator.share({ text: txt }).catch(function () {}); return; }
    var done = function () { toast('Brief copied, ready to paste into WhatsApp'); };
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(txt).then(done, function () { window.open('https://wa.me/?text=' + encodeURIComponent(txt), '_blank'); });
    else window.open('https://wa.me/?text=' + encodeURIComponent(txt), '_blank');
  }
  function toast(msg) {
    var t = document.createElement('div'); t.className = 'toast'; t.textContent = msg;
    document.body.appendChild(t); setTimeout(function () { t.remove(); }, 2600);
  }

  /* ---------- Explore (range chips) ---------- */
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
  function rangeLabel() {
    var s = rangeSpan(); if (!s) return '';
    return S.range === 'y' ? labelLong(s.end) : labelShort(s.start) + ' – ' + labelShort(s.end);
  }
  function rangeDays() { var s = rangeSpan(); return s ? closedIn(s.start, s.end) : []; }
  function chipLabel(r) {
    return r === 'y' ? 'Yesterday' : r === '7' ? 'Last 7 days' : r === '28' ? 'Last 28 days' : r === 'mtd' ? 'Month to date' : r === 'lm' ? 'Last month' : '';
  }
  function heroBlock(label, when, value, sub) {
    return '<div class="hero"><div class="hl">' + label + '</div>' + (when ? '<div class="when">' + when + '</div>' : '') +
      '<div class="rev">' + value + '</div>' + (sub ? '<div class="sub">' + sub + '</div>' : '') + '</div>';
  }

  function viewExplore() {
    var days = rangeDays();
    if (!days.length) return '<div class="empty">No closed days in this range yet.</div>';
    var t = tally(days);
    return heroBlock('Revenue – ' + chipLabel(S.range), rangeLabel(), fmtGBP(t.total), fmtPct(t.occ) + ' occupancy · ' + fmtInt(t.rooms) + ' rooms sold') +
      '<div class="grid2">' +
      kpi('Occupancy', fmtPct(t.occ), fmtInt(t.rooms) + ' of ' + fmtInt(t.avail) + ' lettable') +
      kpi('ADR', fmtGBP2(t.adr), 'net of VAT') +
      kpi('RevPAR', fmtGBP2(t.revpar), 'rooms revenue ÷ ' + LET + ' lettable') +
      kpi('TRevPAR', fmtGBP2(t.trevpar), 'all revenue ÷ ' + LET + ' lettable') +
      kpi('F&amp;B revenue', fmtGBP(t.fb), 'Food + beverage') +
      kpi('Other revenue', fmtGBP(t.oth), 'room hire, conference, misc') +
      kpi('Sleepers', fmtInt(t.sleepers), t.rooms ? (t.sleepers / t.rooms).toFixed(2) + ' per room' : '') +
      kpi('Revenue lost to OOS', fmtGBP(t.oosLoss), fmtInt(t.oos) + ' room nights') +
      '</div>';
  }

  function viewFB() {
    var days = rangeDays();
    if (!days.length) return '<div class="empty">No closed days in this range yet.</div>';
    var t = tally(days);
    var perOcc = t.rooms ? t.fb / t.rooms : 0;
    var foodPct = t.fb ? (t.food / t.fb) * 100 : 0, bevPct = t.fb ? (t.bev / t.fb) * 100 : 0;
    var bkIn = 0, bkPaid = 0;
    days.forEach(function (d) { if (d.bk) { bkIn += d.bk[0] || 0; bkPaid += Math.max(0, d.bk[2] || 0); } });
    return heroBlock('F&amp;B revenue – ' + chipLabel(S.range), rangeLabel(), fmtGBP(t.fb), fmtGBP2(perOcc) + ' per occupied room') +
      '<div class="grid2">' +
      kpi('Food revenue', fmtGBP(t.food), fmtPct(foodPct) + ' of F&amp;B') +
      kpi('Beverage revenue', fmtGBP(t.bev), fmtPct(bevPct) + ' of F&amp;B') +
      kpi('Breakfasts', fmtInt(bkIn + bkPaid), fmtInt(bkIn) + ' in rate · ' + fmtInt(bkPaid) + ' paid') +
      kpi('Nights in view', fmtInt(t.nights), fmtInt(t.rooms) + ' rooms sold') +
      '</div>';
  }

  function viewOTB() {
    if (!S.today) return '<div class="empty">No forward data yet.</div>';
    function nightOf(d) {
      var r = afRow(d), x = S.byDay[d];
      if (r) return { so: +r.roomsSold || +r.rooms || 0, acc: +r.accomNet || 0 };
      if (x && !isClosed(x)) return { so: +x.so || 0, acc: dayParts(x).acc };
      return { so: 0, acc: 0 };
    }
    var sold7 = 0, rev7 = 0;
    for (var i = 1; i <= 7; i++) { var n = nightOf(shift(S.today, i)); sold7 += n.so; rev7 += n.acc; }
    var h = heroBlock('Next 7 nights', labelShort(shift(S.today, 1)) + ' – ' + labelShort(shift(S.today, 7)),
      fmtInt(sold7) + ' <span style="font-size:18px;font-weight:600;color:#52514e">rooms</span>',
      fmtPct(sold7 / (LET * 7) * 100) + ' occupancy · ' + fmtGBP(rev7) + ' rooms revenue on the books');
    var rows = '';
    for (var j = 0; j < 14; j++) {
      var d = shift(S.today, j), nn = nightOf(d);
      rows += '<div class="row"><div class="a">' + labelShort(d) + (j === 0 ? '<small style="color:#86847d;font-weight:500"> · tonight</small>' : '') + '</div>' +
        '<div class="b">' + (nn.so ? fmtInt(nn.so) : '–') + ' <small>rooms · ' + (nn.so ? fmtPct(nn.so / LET * 100, 0) : '') + '</small> ' + (nn.so ? fmtGBP2(nn.acc / nn.so) : '') + ' <small>ADR</small></div></div>';
    }
    return h + '<div class="fwd"><h3>Next 14 nights</h3>' + rows + '</div>';
  }

  /* ---------- feed strip ---------- */
  function relTime(isoS) {
    var d = new Date(isoS); if (isNaN(d.getTime())) return 'recently';
    var m = Math.round((Date.now() - d.getTime()) / 60000);
    if (m < 1) return 'just now';
    if (m < 60) return m + ' min ago';
    var h = Math.round(m / 60);
    if (h < 24) return h + ' h ago';
    return Math.round(h / 24) + ' d ago';
  }
  function paintFeed() {
    var el = $('feed'); if (!el) return;
    el.className = 'feed-strip'; el.onclick = loadData;
    if (S.off) { el.classList.add('off'); el.textContent = 'Not connected · tap to retry'; }
    else if (S.stale && S.data && S.data.built) { el.classList.add('stale'); el.textContent = 'Guestline updated ' + relTime(S.data.built) + ' · may be stale'; }
    else if (S.data && S.data.built) { el.textContent = 'Guestline · to ' + (S.latestClosed ? labelShort(S.latestClosed) : '–') + ' · updated ' + relTime(S.data.built); }
    else { el.textContent = 'Checking feed…'; el.onclick = null; }
  }

  /* ---------- paint ---------- */
  function paint() {
    paintFeed();
    document.body.classList.toggle('no-chips', S.view === 'brief' || S.view === 'otb');
    if (!S.data) return;
    var html = S.view === 'fb' ? viewFB() : S.view === 'otb' ? viewOTB() : S.view === 'explore' ? viewExplore() : viewBrief();
    $('main').innerHTML = html;
    var sb = $('share'); if (sb) sb.addEventListener('click', shareBrief);
    var ac = $('alert-cta'); if (ac) ac.addEventListener('click', openSheet);
  }

  /* ---------- networking ---------- */
  function authGet(url) {
    var t = getToken();
    return fetch(url, { headers: { 'Authorization': 'Bearer ' + t }, cache: 'no-store' }).then(function (r) {
      if (r.status === 401 || r.status === 403) { var e = new Error('auth'); e.auth = true; throw e; }
      if (!r.ok) throw new Error('http ' + r.status);
      return r.json();
    });
  }
  function loadData() {
    var t = getToken();
    if (!t) { showSignIn(); return; }
    $('feed').className = 'feed-strip';
    $('feed').textContent = 'Refreshing…';
    var afP = authGet(AF_API).then(function (j) { return j && j.ok && j.hasData ? j : null; }).catch(function () { return null; });
    authGet(API)
      .then(function (j) {
        indexData(j);
        return afP.then(function (af) { S.af = af; S.loadedAt = Date.now(); saveHist(); paint(); loadPdfList(); });
      })
      .catch(function (e) {
        if (e && e.auth) { ls(TKEY, null); showSignIn(); return; }
        S.off = true; paintFeed();
      });
  }
  function loadPdfList() {
    authGet(PDF_LIST).then(function (j) {
      var map = {};
      ((j && j.items) || []).forEach(function (it) { if (it && it.date) map[it.date] = 1; });
      S.pdfDates = map;
      if (S.view === 'brief' && map[S.today]) paint();
    }).catch(function () {});
  }


  /* ---------- morning alerts (push) ----------
     Same Firebase Cloud Messaging set-up as HosFIX: the phone gets a push address for the /biz/ service worker
     and saves it under fcm_tokens/hosbiz_<name> through the existing /register endpoint.
     The 07:15 hosbizAlertsDaily function sends to those addresses. */
  var FB_CONFIG = {
    apiKey: 'AIzaSyDnPWrPGInDRTCF1Go710XC_8_77l_72i0', authDomain: 'brandonhall-7bdef.firebaseapp.com',
    projectId: 'brandonhall-7bdef', storageBucket: 'brandonhall-7bdef.firebasestorage.app',
    messagingSenderId: '391317900568', appId: '1:391317900568:web:643c9d6691f7f16d65226d'
  };
  var FB_VAPID = 'BEBKqO0IojcBixBGbEb8hH-aCuy9J6MwQct5dp08xs6J2CjpPEStpSNoJuDpqHcvWuYpRviNVzfDKy4gQUigQPI';
  var REGISTER = 'https://europe-west1-brandonhall-7bdef.cloudfunctions.net/register';
  var ALERT_TEST = BASE + 'hosbizAlertTest';
  var AKEY = 'hosbiz_alerts';
  var fbMsg = null;

  function myUid() { var r = ROLES[ls(UKEY) || '']; return r ? r.uid : null; }
  function isIOS() { return /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1); }
  function isStandalone() { return (window.matchMedia && window.matchMedia('(display-mode: standalone)').matches) || window.navigator.standalone === true; }
  function alertsOn() { return ls(AKEY) === myUid() && typeof Notification !== 'undefined' && Notification.permission === 'granted'; }
  function loadScript(src) {
    return new Promise(function (res, rej) { var s = document.createElement('script'); s.src = src; s.onload = res; s.onerror = function () { rej(new Error('could not load ' + src)); }; document.head.appendChild(s); });
  }
  function withTimeout(p, ms, msg) { return Promise.race([p, new Promise(function (_, rej) { setTimeout(function () { rej(new Error(msg)); }, ms); })]); }
  function messaging() {
    if (fbMsg) return Promise.resolve(fbMsg);
    var v = 'https://www.gstatic.com/firebasejs/10.7.1/';
    return loadScript(v + 'firebase-app-compat.js').then(function () { return loadScript(v + 'firebase-messaging-compat.js'); }).then(function () {
      var app = firebase.apps.length ? firebase.app() : firebase.initializeApp(FB_CONFIG);
      fbMsg = firebase.messaging(app);
      fbMsg.onMessage(function (p) { var d = p.data || {}; toast((d.title || 'HosBIZ') + (d.body ? ': ' + d.body : '')); });
      return fbMsg;
    });
  }
  function alertStatusHtml() {
    if (typeof Notification === 'undefined' || !('serviceWorker' in navigator)) {
      return isIOS() && !isStandalone()
        ? 'To get alerts on iPhone, open this page in Safari, tap Share, then “Add to Home Screen”, and open HosBIZ from the new icon.'
        : 'This browser can’t receive alerts.';
    }
    if (isIOS() && !isStandalone()) return 'To get alerts on iPhone, tap Share, then “Add to Home Screen”, and open HosBIZ from the new icon.';
    if (Notification.permission === 'denied') return 'Notifications are blocked for HosBIZ. Turn them on in your phone’s Settings, then try again.';
    return alertsOn() ? 'Alerts are on for this phone. They arrive at 07:15.' : 'Morning alerts are off on this phone.';
  }
  function paintAlerts() {
    var st = $('s-alert-status'), on = $('s-alerts'), tst = $('s-alert-test'), pv = $('s-alert-preview');
    if (!st) return;
    st.textContent = alertStatusHtml();
    var can = typeof Notification !== 'undefined' && !(isIOS() && !isStandalone()) && Notification.permission !== 'denied';
    on.style.display = can && !alertsOn() ? '' : 'none';
    tst.style.display = alertsOn() ? '' : 'none';
    pv.style.display = alertsOn() ? '' : 'none';
  }
  function turnOnAlerts() {
    var uid = myUid(), btn = $('s-alerts');
    if (!uid) return;
    btn.disabled = true; btn.textContent = 'Turning on…';
    Notification.requestPermission().then(function (perm) {
      if (perm !== 'granted') throw new Error('Notifications weren’t allowed');
      return withTimeout(navigator.serviceWorker.register('sw.js'), 8000, 'couldn’t install');
    }).then(function (reg) {
      return messaging().then(function (m) { return withTimeout(m.getToken({ vapidKey: FB_VAPID, serviceWorkerRegistration: reg }), 15000, 'push address timed out'); });
    }).then(function (tok) {
      if (!tok) throw new Error('no push address');
      return fetch(REGISTER, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ userId: uid, token: tok }) })
        .then(function (r) { if (!r.ok) throw new Error('couldn’t save this phone'); });
    }).then(function () {
      ls(AKEY, uid); toast('Alerts on. Sending a test…'); sendAlertTest('test');
    }).catch(function (e) {
      toast('Alerts not turned on: ' + (e && e.message ? e.message : 'try again'));
    }).then(function () { btn.disabled = false; btn.textContent = 'Turn on morning alerts'; paintAlerts(); });
  }
  function sendAlertTest(mode) {
    var uid = myUid(); if (!uid) return;
    fetch(ALERT_TEST, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ userId: uid, mode: mode }) })
      .then(function (r) { return r.json(); })
      .then(function (j) {
        var sent = 0; ((j && j.results) || []).forEach(function (x) { (Array.isArray(x) ? x : [x]).forEach(function (y) { sent += y.sent || 0; }); });
        if (!j || !j.ok) toast('Alert service not reachable yet');
        else if (!sent) toast('No phone registered for ' + (ls(UKEY) || 'you') + ' yet');
        else if (mode === 'preview') toast((j.alerts || []).length + ' alert' + ((j.alerts || []).length === 1 ? '' : 's') + ' sent to this phone');
      })
      .catch(function () { toast('Alert service not reachable yet'); });
  }

  /* ---------- sign-in / out ---------- */
  var selectedUser = null;

  function showSignIn() {
    document.body.classList.remove('ready');
    selectedUser = null;
    Array.prototype.forEach.call(document.querySelectorAll('.lg-user'), function (b) { b.classList.remove('on'); });
    $('pwform').style.display = 'none';
    $('pw').value = '';
    $('err').textContent = '';
  }

  function showApp() {
    var u = ls(UKEY) || '';
    var info = ROLES[u] || { init: (u.slice(0, 1) || '').toUpperCase(), role: '' };
    $('who').textContent = u ? u + ' · ' + info.role : '';
    $('avatar').textContent = info.init;
    $('s-name').textContent = u || '';
    $('s-role').textContent = info.role;
    document.body.classList.add('ready');
    setView('brief');
  }

  function doSignIn(ev) {
    if (ev) ev.preventDefault();
    if (!selectedUser) return;
    var pw = $('pw').value || '';
    if (!pw) { $('err').textContent = 'Enter your password to continue'; return; }
    var btn = $('go');
    btn.disabled = true; btn.textContent = 'Signing in…';
    $('err').textContent = '';
    fetch(API, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ u: selectedUser, p: pw }) })
      .then(function (r) { return r.json().catch(function () { return { ok: false }; }); })
      .then(function (j) {
        btn.disabled = false; btn.textContent = 'Sign in';
        if (j && j.ok && j.token) { ls(TKEY, j.token); ls(UKEY, selectedUser); showApp(); loadData(); }
        else $('err').textContent = 'Name or password not recognised';
      })
      .catch(function () { btn.disabled = false; btn.textContent = 'Sign in'; $('err').textContent = 'Couldn’t reach the server. Try again.'; });
  }

  function doSignOut() {
    ls(TKEY, null); ls(UKEY, null);
    S.data = null; S.af = null; S.byDay = {}; S.closedDays = []; S.forwardDays = [];
    closeSheet(); showSignIn();
  }

  function openSheet() { paintAlerts(); $('sheet').classList.add('on'); }
  function closeSheet() { $('sheet').classList.remove('on'); }

  function setView(v) {
    S.view = v;
    Array.prototype.forEach.call(document.querySelectorAll('#nav button'), function (o) { o.classList.toggle('on', o.getAttribute('data-v') === v); });
    paint(); window.scrollTo(0, 0);
  }

  /* ---------- wiring ---------- */
  function wire() {
    Array.prototype.forEach.call(document.querySelectorAll('.lg-user'), function (b) {
      b.addEventListener('click', function () {
        selectedUser = b.getAttribute('data-u');
        Array.prototype.forEach.call(document.querySelectorAll('.lg-user'), function (o) { o.classList.remove('on'); });
        b.classList.add('on');
        $('pwform').style.display = '';
        setTimeout(function () { $('pw').focus(); }, 60);
      });
    });
    $('pwform').addEventListener('submit', doSignIn);
    Array.prototype.forEach.call(document.querySelectorAll('#chips .chip'), function (b) {
      b.addEventListener('click', function () {
        S.range = b.getAttribute('data-r');
        Array.prototype.forEach.call(document.querySelectorAll('#chips .chip'), function (o) { o.classList.remove('on'); });
        b.classList.add('on'); paint();
      });
    });
    Array.prototype.forEach.call(document.querySelectorAll('#nav button'), function (b) {
      b.addEventListener('click', function () { setView(b.getAttribute('data-v')); });
    });
    $('avatar').addEventListener('click', openSheet);
    $('sheet').addEventListener('click', function (e) { if (e.target === $('sheet')) closeSheet(); });
    $('s-close').addEventListener('click', closeSheet);
    $('s-refresh').addEventListener('click', function () { closeSheet(); loadData(); });
    $('s-out').addEventListener('click', doSignOut);
    $('s-alerts').addEventListener('click', turnOnAlerts);
    $('s-alert-test').addEventListener('click', function () { sendAlertTest('test'); toast('Test alert on its way'); });
    $('s-alert-preview').addEventListener('click', function () { sendAlertTest('preview'); toast('Checking today’s alerts…'); });
    // Coming back to the app after 15 minutes (or on a new day) pulls fresh figures
    document.addEventListener('visibilitychange', function () {
      if (document.visibilityState !== 'visible' || !getToken() || !S.data) return;
      if (Date.now() - S.loadedAt > 15 * 60000 || londonNow().day !== S.today) loadData();
    });
  }

  function boot() {
    wire();
    var t = getToken(), u = ls(UKEY);
    if (t && u && ROLES[u]) { showApp(); loadData(); }
    else showSignIn();
  }

  // Exposed for testing only
  window.HosBIZ = { _S: S, _index: indexData, _paint: paint, _tally: tally, _brief: computeBrief, _text: briefText, _setView: setView };

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
