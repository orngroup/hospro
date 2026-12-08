/* HosBIZ — morning alerts for Brandon Hall directors.
   Runs at 07:15 London every day, after the 06:00 Rezlynx A&F has been locked into gl_af/latest.
   Reads only gl_af/latest (the same figures as HosBUSINESS and the HosBIZ brief) and its own history.

   Alerts (one push each, only when the rule fires):
     1. low_occ      — tonight or any of the next 6 nights under 30% occupancy
     2. af_missing   — today's 06:00 A&F is missing, or is a Guestline estimate because the Rezlynx email didn't arrive
     3. below_fc     — yesterday's revenue 20% or more below the forecast held for it at 06:00 the morning before
     4. wash         — a night in the next 14 lost 5 or more rooms on the books since yesterday morning
     5. high_demand  — a night in the next 14 newly reached 90% (rate opportunity)
     6. neg_fb       — yesterday's F&B posted negative in Guestline (usually a correction worth checking)

   Thresholds and recipients can be changed without a redeploy in Firestore: hosbiz_meta/alerts
     { lowOcc: 0.30, highOcc: 0.90, belowFc: 0.20, washRooms: 5, users: ["hosbiz_ajay", ...], off: ["wash"] }
   Phones register under fcm_tokens/hosbiz_<firstname> through the existing /register endpoint. */

const { onSchedule } = require("firebase-functions/v2/scheduler");
const { onRequest } = require("firebase-functions/v2/https");
const admin = require("firebase-admin");

const LET = 114;
const DEFAULTS = {
  lowOcc: 0.30, highOcc: 0.90, belowFc: 0.20, washRooms: 5,
  users: ["hosbiz_alia", "hosbiz_raj", "hosbiz_ajay", "hosbiz_patrik"],
  off: []
};
const DOW = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const MON = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const DEAD = ["messaging/registration-token-not-registered", "messaging/invalid-registration-token", "messaging/invalid-argument"];

/* ---------- pure helpers (unit-tested) ---------- */
function londonToday(now) {
  const p = {};
  new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/London", year: "numeric", month: "2-digit", day: "2-digit" })
    .formatToParts(now || new Date()).forEach(x => { p[x.type] = x.value; });
  return `${p.year}-${p.month}-${p.day}`;
}
function shift(d, n) { const t = new Date(d + "T12:00:00Z"); t.setUTCDate(t.getUTCDate() + n); return t.toISOString().slice(0, 10); }
function label(d) { const t = new Date(d + "T12:00:00Z"); return `${DOW[t.getUTCDay()]} ${t.getUTCDate()} ${MON[t.getUTCMonth()]}`; }
function gbp(n) { return (n < 0 ? "−£" : "£") + Math.abs(Math.round(n)).toLocaleString("en-GB"); }
function pct(n) { return Math.round(n * 100) + "%"; }
function num(v) { return v == null || v === "" || !isFinite(+v) ? null : +v; }
function rowDate(r) { return r && (r.date || r.d); }
function rowRooms(r) { return num(r.roomsSold) ?? num(r.rooms) ?? 0; }
function rowTotal(r) {
  if (num(r.total) != null) return +r.total;
  if (num(r.revenueNet) != null) return +r.revenueNet;
  const a = num(r.accomNet) || 0, f = num(r.fbNet) || 0, o = num(r.otherNet) || 0;
  return a || f || o ? a + f + o : null;
}
function rowsByDate(af) {
  const m = {};
  ((af && af.rows) || []).forEach(r => { const d = rowDate(r); if (d) m[d] = r; });
  return m;
}

/* What we keep each morning, so tomorrow's run (and the app later) can compare against it. */
function historyEntry(af, today) {
  const by = rowsByDate(af), nights = {};
  for (let i = 0; i < 31; i++) {
    const d = shift(today, i), r = by[d];
    if (r) nights[d] = { rooms: rowRooms(r), total: rowTotal(r) };
  }
  const mf = af.monthForecast || {};
  return {
    asOfDate: today, source: af.source || null,
    monthEnd: mf.monthEnd ? num(mf.monthEnd.total) : null,
    actual: mf.actual ? num(mf.actual.total) : null,
    nights
  };
}

/* The rules. af = gl_af/latest, prev = yesterday's history entry (or null), today = YYYY-MM-DD London. */
function buildAlerts(af, prev, today, cfg) {
  cfg = Object.assign({}, DEFAULTS, cfg || {});
  const out = [];
  const add = (kind, title, body) => { if (!cfg.off.includes(kind)) out.push({ kind, title, body }); };

  // 2 · A&F freshness first: if today's snapshot isn't there, nothing else can be trusted
  if (!af || af.asOfDate !== today) {
    add("af_missing", "06:00 A&F hasn't arrived",
      "Today's Actual & Forecast snapshot isn't in yet" + (af && af.asOfDate ? ` (latest is ${label(af.asOfDate)})` : "") + ". The brief is showing live estimates.");
    return out;
  }
  if (af.source === "soap-snapshot") {
    add("af_missing", "Rezlynx A&F email not received",
      "Today's figures are an estimate from Guestline bookings. Check the 06:00 Rezlynx email was sent.");
  }

  const by = rowsByDate(af), yd = shift(today, -1);

  // 1 · Low occupancy, tonight and the next 6 nights, in one message
  const low = [];
  for (let i = 0; i < 7; i++) {
    const d = shift(today, i), r = by[d];
    if (!r) continue;
    const occ = rowRooms(r) / LET;
    if (occ < cfg.lowOcc) low.push(`${i === 0 ? "Tonight" : label(d)} ${pct(occ)} (${rowRooms(r)} rooms)`);
  }
  if (low.length) add("low_occ", `Occupancy under ${pct(cfg.lowOcc)}`, low.join(" · "));

  // 3 · Yesterday against the forecast held for it the morning before
  const yr = by[yd], fc = prev && prev.nights && prev.nights[yd] ? num(prev.nights[yd].total) : null;
  const act = yr ? rowTotal(yr) : null;
  if (act != null && fc && fc > 0 && act < fc * (1 - cfg.belowFc)) {
    add("below_fc", `${label(yd)} revenue below forecast`,
      `${gbp(act)} against ${gbp(fc)} forecast (${pct(1 - act / fc)} below).`);
  }

  // 6 · Negative F&B posting yesterday
  if (yr && num(yr.fbNet) != null && +yr.fbNet < 0) {
    add("neg_fb", `Negative F&B posted ${label(yd)}`,
      `F&B for ${label(yd)} is ${gbp(+yr.fbNet)} in Guestline. Usually a correction or transfer; worth checking with the bar.`);
  }

  // 4 & 5 · Movement on the books since yesterday morning, next 14 nights
  if (prev && prev.nights) {
    const wash = [], hot = [];
    for (let i = 0; i < 14; i++) {
      const d = shift(today, i), r = by[d], p = prev.nights[d];
      if (!r) continue;
      const rooms = rowRooms(r);
      if (p && num(p.rooms) != null && p.rooms - rooms >= cfg.washRooms) wash.push(`${label(d)} −${p.rooms - rooms} (now ${rooms})`);
      const was = p && num(p.rooms) != null ? p.rooms / LET : 0;
      if (rooms / LET >= cfg.highOcc && was < cfg.highOcc) hot.push(`${label(d)} ${pct(rooms / LET)} (${rooms} rooms)`);
    }
    if (wash.length) add("wash", "Rooms dropped off the books", wash.join(" · ") + " since yesterday morning.");
    if (hot.length) add("high_demand", `Strong demand: ${pct(cfg.highOcc)}+ reached`, hot.join(" · ") + ". Check rates.");
  }
  return out;
}

/* ---------- Firestore + push ---------- */
function db() { return admin.firestore(); }

async function loadConfig() {
  const s = await db().collection("hosbiz_meta").doc("alerts").get().catch(() => null);
  return Object.assign({}, DEFAULTS, s && s.exists ? s.data() : {});
}

async function tokensFor(userId) {
  const doc = await db().collection("fcm_tokens").doc(userId).get();
  if (!doc.exists) return [];
  const d = doc.data() || {};
  const list = Array.isArray(d.tokens) ? d.tokens.slice() : [];
  if (d.token && !list.includes(d.token)) list.push(d.token);
  return list;
}

async function push(userIds, alert, today) {
  const results = [];
  for (const userId of [...new Set(userIds)]) {
    const tokens = await tokensFor(userId);
    let sent = 0;
    for (const token of tokens) {
      try {
        await admin.messaging().send({
          token,
          data: { title: alert.title, body: alert.body, kind: alert.kind, url: "/biz/", tag: `hosbiz-${alert.kind}-${today}` },
          webpush: { headers: { Urgency: "high", TTL: "43200" }, fcm_options: { link: "/biz/" } }
        });
        sent++;
      } catch (err) {
        if (DEAD.includes(err.code)) {
          await db().collection("fcm_tokens").doc(userId)
            .set({ tokens: admin.firestore.FieldValue.arrayRemove(token) }, { merge: true }).catch(() => {});
        }
      }
    }
    results.push({ userId, sent, devices: tokens.length });
  }
  return results;
}

async function runChecks({ dryRun = false } = {}) {
  const today = londonToday();
  const cfg = await loadConfig();
  const afSnap = await db().collection("gl_af").doc("latest").get();
  const af = afSnap.exists ? afSnap.data() : null;
  const hist = db().collection("hosbiz_af_history");
  const prevSnap = await hist.doc(shift(today, -1)).get();
  const prev = prevSnap.exists ? prevSnap.data() : null;
  const alerts = buildAlerts(af, prev, today, cfg);
  if (!dryRun && af && af.asOfDate === today) {
    await hist.doc(today).set(Object.assign(historyEntry(af, today), { savedAt: admin.firestore.FieldValue.serverTimestamp() }));
  }
  return { today, cfg, alerts };
}

/* Daily at 07:15 London */
exports.hosbizAlertsDaily = onSchedule(
  { schedule: "15 7 * * *", timeZone: "Europe/London", region: "europe-west2", retryCount: 0 },
  async () => {
    const { today, cfg, alerts } = await runChecks();
    const log = [];
    for (const a of alerts) log.push({ kind: a.kind, title: a.title, body: a.body, results: await push(cfg.users, a, today) });
    await db().collection("hosbiz_alert_log").doc(today).set({ ranAt: admin.firestore.FieldValue.serverTimestamp(), alerts: log });
  }
);

/* From the app: POST { userId, mode: "test" | "preview" }
   test    — one test notification to this person's phones
   preview — runs today's checks now and sends the results only to this person (nothing saved) */
exports.hosbizAlertTest = onRequest({ cors: true, region: "europe-west2" }, async (req, res) => {
  if (req.method === "OPTIONS") { res.status(204).send(""); return; }
  if (req.method !== "POST") { res.status(405).send("Method not allowed"); return; }
  const { userId, mode } = req.body || {};
  if (!/^hosbiz_[a-z]+$/.test(userId || "") || !DEFAULTS.users.concat(["hosbiz_test"]).includes(userId)) {
    res.status(400).json({ ok: false, error: "unknown user" }); return;
  }
  const today = londonToday();
  if (mode === "preview") {
    const { alerts } = await runChecks({ dryRun: true });
    const list = alerts.length ? alerts : [{ kind: "all_clear", title: "No alerts today", body: "Nothing needs your attention this morning." }];
    const results = [];
    for (const a of list) results.push(await push([userId], a, today));
    res.json({ ok: true, alerts: list, results }); return;
  }
  const results = await push([userId], { kind: "test", title: "HosBIZ alerts are on", body: "You'll get the morning alerts on this phone from 07:15." }, today);
  res.json({ ok: true, results });
});

exports._test = { buildAlerts, historyEntry, londonToday };
