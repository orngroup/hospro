/* MyHos — staff app server side.

   myhosAttendance  POST { code }  — the person's last 30 days: each rostered shift against their HosTIME
                    clock-ins and clock-outs (clock_punches can only be read server-side, so the app asks here).
   myhosRotaWatch   runs whenever hospro_public/rota changes (from HosBIZ, the rota publish page, anywhere)
                    and pushes "your rota changed" to each affected person's phone for the next 28 days.
                    Phones register under fcm_tokens/myhos_<employee number> via the existing /register endpoint. */

const { onRequest } = require("firebase-functions/v2/https");
const { onDocumentUpdated } = require("firebase-functions/v2/firestore");
const admin = require("firebase-admin");

const DOW = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const MON = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const LEAVE = ["off", "holiday", "sick", "on call", "in lieu", "unavailable"];
const GRACE_MIN = 5;          // up to 5 minutes after the start counts as on time
const DEAD = ["messaging/registration-token-not-registered", "messaging/invalid-registration-token", "messaging/invalid-argument"];

function londonNow(now) {
  const p = {};
  new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/London", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hour12: false })
    .formatToParts(now || new Date()).forEach(x => { p[x.type] = x.value; });
  return { day: `${p.year}-${p.month}-${p.day}`, mins: (+p.hour % 24) * 60 + +p.minute };
}
function shift(d, n) { const t = new Date(d + "T12:00:00Z"); t.setUTCDate(t.getUTCDate() + n); return t.toISOString().slice(0, 10); }
function label(d) { const t = new Date(d + "T12:00:00Z"); return `${DOW[t.getUTCDay()]} ${t.getUTCDate()} ${MON[t.getUTCMonth()]}`; }
function cellShift(c) { if (c && typeof c === "object") c = c.shift; return String(c || "off").trim(); }
function cellDept(c) { return c && typeof c === "object" ? (c.dept || "") : ""; }
function isWork(v) { v = String(v || "").toLowerCase(); return !!v && !LEAVE.includes(v); }
function toMins(hhmm) { const m = /^(\d{1,2}):(\d{2})/.exec(hhmm || ""); return m ? +m[1] * 60 + +m[2] : null; }
/* "07:00-15:00" → {start, end} in minutes from midnight of the shift day; overnight ends roll past 24:00.
   Split shifts ("07:00-11:00 & 17:00-22:00") use the first start and the last end. */
function parseShift(v) {
  const parts = String(v || "").split(/&|,/).map(x => x.trim()).filter(Boolean);
  const all = parts.map(p => { const m = /(\d{1,2}:\d{2})\s*-\s*(\d{1,2}:\d{2})/.exec(p); return m ? [toMins(m[1]), toMins(m[2])] : null; }).filter(Boolean);
  if (!all.length) return null;
  const start = all[0][0]; let end = all[all.length - 1][1];
  if (end <= start) end += 1440;
  return { start, end, hours: all.reduce((a, [s, e]) => a + ((e <= s ? e + 1440 : e) - s), 0) / 60 };
}

/* Pure: compare rostered shifts with punches. punches: [{date, mins, type:'in'|'out', ts}] */
function attendance(rotaFor, punches, today, nowMins, days) {
  const byDay = {};
  punches.forEach(p => { (byDay[p.date] = byDay[p.date] || []).push(p); });
  Object.values(byDay).forEach(l => l.sort((a, b) => (a.mins || 0) - (b.mins || 0)));
  const rows = [];
  const s = { shifts: 0, onTime: 0, late: 0, lateMins: 0, early: 0, missedIn: 0, missedOut: 0, rosteredHrs: 0, workedHrs: 0, unrostered: 0 };
  for (let i = days - 1; i >= 0; i--) {
    const d = shift(today, -i), v = rotaFor(d), sh = isWork(v) ? parseShift(v) : null;
    const list = byDay[d] || [];
    // an overnight shift's clock-out lands on the next day before ~noon
    const nextOut = sh && sh.end > 1440 ? (byDay[shift(d, 1)] || []).find(p => p.type === "out" && p.mins < 720) : null;
    const ins = list.filter(p => p.type === "in"), outs = list.filter(p => p.type === "out" && !(sh && sh.end > 1440 && p.mins < 720));
    const inP = ins[0] || null, outP = nextOut || outs[outs.length - 1] || null;
    if (!sh) {
      if (inP) { s.unrostered++; rows.push({ date: d, label: label(d), shift: v, status: "unrostered", inAt: inP.time || null, outAt: outP ? outP.time : null }); }
      else if (!isWork(v) && v.toLowerCase() !== "off") rows.push({ date: d, label: label(d), shift: v, status: "leave" });
      continue;
    }
    const started = d < today || nowMins >= sh.start + 30;
    const finished = d < shift(today, -1) || (d === shift(today, -1) && (sh.end <= 1440 || nowMins >= sh.end - 1440 + 60)) || (d === today && sh.end <= 1440 && nowMins >= sh.end + 60);
    if (!started) { rows.push({ date: d, label: label(d), shift: v, status: "upcoming" }); continue; }
    s.shifts++; s.rosteredHrs += sh.hours;
    const r = { date: d, label: label(d), shift: v, inAt: inP ? inP.time : null, outAt: outP ? outP.time : null };
    if (!inP) { r.status = "missed_in"; s.missedIn++; }
    else {
      const late = (inP.mins || 0) - sh.start;
      r.lateMins = late;
      if (late > GRACE_MIN) { r.status = "late"; s.late++; s.lateMins += late; } else { r.status = "on_time"; s.onTime++; }
    }
    if (finished && inP && !outP) { r.noOut = true; s.missedOut++; }
    if (outP) {
      const outM = (outP === nextOut ? 1440 : 0) + (outP.mins || 0);
      r.leftEarlyMins = sh.end - outM > GRACE_MIN ? sh.end - outM : 0;
      if (r.leftEarlyMins) s.early++;
      if (inP) s.workedHrs += Math.max(0, outM - inP.mins) / 60;
    }
    rows.push(r);
  }
  s.rosteredHrs = Math.round(s.rosteredHrs * 10) / 10; s.workedHrs = Math.round(s.workedHrs * 10) / 10;
  s.avgLate = s.late ? Math.round(s.lateMins / s.late) : 0;
  return { summary: s, days: rows.reverse() };
}

exports.myhosAttendance = onRequest({ cors: true, region: "europe-west2" }, async (req, res) => {
  if (req.method === "OPTIONS") { res.status(204).send(""); return; }
  if (req.method !== "POST") { res.status(405).json({ ok: false }); return; }
  const code = String((req.body || {}).code || "").trim();
  if (!/^[A-Za-z0-9_-]{1,20}$/.test(code)) { res.status(400).json({ ok: false, error: "Employee number needed" }); return; }
  const db = admin.firestore();
  const [hr, rotaSnap, punchSnap] = await Promise.all([
    db.collection("clock_roster").doc("hr").get(),
    db.collection("hospro_public").doc("rota").get(),
    db.collection("clock_punches").where("staffCode", "==", code).get()
  ]);
  const person = ((hr.exists && hr.data().staff) || []).find(s => String(s.code || "").toLowerCase() === code.toLowerCase());
  if (!person) { res.status(404).json({ ok: false, error: "Employee number not found" }); return; }
  const rota = rotaSnap.exists ? rotaSnap.data() : { staff: [], rota: {} };
  const me = (rota.staff || []).find(s => String(s.staffCode || "") === String(person.code)) || (rota.staff || []).find(s => String(s.name || "").toLowerCase() === String(person.name || "").toLowerCase());
  const now = londonNow(), from = shift(now.day, -31);
  const punches = punchSnap.docs.map(d => d.data()).filter(p => p.date >= from)
    .map(p => ({ date: p.date, mins: p.mins != null ? p.mins : toMins(p.time), time: p.time || null, type: p.type }));
  const rotaFor = d => me ? cellShift(rota.rota && rota.rota[d] && rota.rota[d][me.id]) : "off";
  const out = attendance(rotaFor, punches, now.day, now.mins, 30);
  res.json({ ok: true, matched: !!me, rotaId: me ? me.id : null, ...out });
});

exports.myhosRotaWatch = onDocumentUpdated({ document: "hospro_public/rota", region: "europe-west2" }, async (event) => {
  const before = event.data.before.data() || {}, after = event.data.after.data() || {};
  const today = londonNow().day, changes = {};
  for (let i = 0; i < 28; i++) {
    const d = shift(today, i), b = (before.rota || {})[d] || {}, a = (after.rota || {})[d] || {};
    new Set([...Object.keys(b), ...Object.keys(a)]).forEach(sid => {
      const was = cellShift(b[sid]), now = cellShift(a[sid]), wd = cellDept(b[sid]), nd = cellDept(a[sid]);
      if (was.toLowerCase() !== now.toLowerCase() || wd !== nd) (changes[sid] = changes[sid] || []).push({ d, was, now, dept: nd });
    });
  }
  const staff = after.staff || [], db = admin.firestore();
  for (const sid of Object.keys(changes)) {
    const s = staff.find(x => x.id === sid); if (!s || !s.staffCode) continue;
    const doc = await db.collection("fcm_tokens").doc("myhos_" + s.staffCode).get();
    const tokens = doc.exists ? (doc.data().tokens || []) : [];
    if (!tokens.length) continue;
    const list = changes[sid], first = list[0];
    const pretty = v => (isWork(v) ? v : v.charAt(0).toUpperCase() + v.slice(1));
    const body = list.length === 1
      ? `${label(first.d)}: now ${pretty(first.now)} (was ${pretty(first.was)}).`
      : list.slice(0, 3).map(c => `${label(c.d)} ${pretty(c.now)}`).join(" · ") + (list.length > 3 ? ` and ${list.length - 3} more` : "");
    for (const token of tokens) {
      try {
        await admin.messaging().send({
          token,
          data: { title: "Your rota has changed", body, kind: "rota", url: "/myhos/", tag: "myhos-rota-" + Date.now() },
          webpush: { headers: { Urgency: "high", TTL: "86400" }, fcm_options: { link: "/myhos/" } }
        });
      } catch (err) {
        if (DEAD.includes(err.code)) await doc.ref.set({ tokens: admin.firestore.FieldValue.arrayRemove(token) }, { merge: true }).catch(() => {});
      }
    }
  }
});

exports._test = { attendance, parseShift };
