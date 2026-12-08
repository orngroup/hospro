/* HosBIZ — server-side data the phone should not read directly.

   hosbizSales      GET  — HosSALES enquiries pipeline (Firestore `enquiries`, which needs a portal login to read).
   hosbizStaffCost  GET ?date=YYYY-MM-DD — rostered staff cost by department for that day and its week,
                    from the live rota (hospro_public/rota) and pay rates held only on the server (hosbiz-rates.js).
                    Only totals leave the server; no one's pay is sent to the phone.

   Both need the person's HosBIZ sign-in (the glData token, sent as "Authorization: Bearer …").
   The token is checked by asking glAFPdfList, which accepts the same token. */

const { onRequest } = require("firebase-functions/v2/https");
const admin = require("firebase-admin");
const RATES = require("./hosbiz-rates");

const CHECK_URL = "https://europe-west2-brandonhall-7bdef.cloudfunctions.net/glAFPdfList";
const OK_TOKENS = new Map();
const LEAVE = ["off", "holiday", "sick", "on call", "in lieu", "unavailable"];
const DNAME = { admin: "Admin / Events", reception: "Reception", nights: "Nights", maintenance: "Maintenance", kitchen: "Kitchen", bar: "Bar", restaurant: "Restaurant F&B", housekeeping: "Housekeeping", spa: "Spa" };

async function authorised(req) {
  const m = /^Bearer\s+(.+)$/i.exec(req.get("authorization") || "");
  if (!m) return false;
  const tok = m[1].trim(), exp = +tok.split(".")[0] * 1000;
  if (!exp || exp < Date.now()) return false;
  const hit = OK_TOKENS.get(tok);
  if (hit && hit > Date.now()) return true;
  try {
    const r = await fetch(CHECK_URL, { headers: { Authorization: "Bearer " + tok } });
    if (!r.ok) return false;
    const j = await r.json().catch(() => null);
    if (!j || j.ok === false) return false;
    OK_TOKENS.set(tok, Math.min(exp, Date.now() + 10 * 60000));
    return true;
  } catch (e) { return false; }
}
function pre(req, res) {
  if (req.method === "OPTIONS") { res.status(204).send(""); return false; }
  if (req.method !== "GET") { res.status(405).json({ ok: false }); return false; }
  return true;
}
function londonToday() {
  const p = {};
  new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/London", year: "numeric", month: "2-digit", day: "2-digit" }).formatToParts(new Date()).forEach(x => { p[x.type] = x.value; });
  return `${p.year}-${p.month}-${p.day}`;
}
function shift(d, n) { const t = new Date(d + "T12:00:00Z"); t.setUTCDate(t.getUTCDate() + n); return t.toISOString().slice(0, 10); }
function mondayOf(d) { const t = new Date(d + "T12:00:00Z"); return shift(d, -((t.getUTCDay() + 6) % 7)); }

/* ---------------- staff cost ---------------- */
function shiftHours(v) {
  const parts = String(v || "").split(/&|,/).map(x => x.trim()).filter(Boolean);
  let mins = 0;
  parts.forEach(p => {
    const m = /(\d{1,2}):(\d{2})\s*-\s*(\d{1,2}):(\d{2})/.exec(p); if (!m) return;
    let a = +m[1] * 60 + +m[2], b = +m[3] * 60 + +m[4]; if (b <= a) b += 1440; mins += b - a;
  });
  return mins / 60;
}
/* Pure: cost of one day. rota = hospro_public/rota doc, rates = { staffCode: {r,w,b,h,d} } */
function dayCost(rota, rates, date) {
  const cells = (rota.rota || {})[date] || {}, by = {}, total = { people: 0, hours: 0, cost: 0, noRate: 0 };
  (rota.staff || []).forEach(s => {
    let c = cells[s.id]; const dept = (c && typeof c === "object" && c.dept) || s.dept || "other";
    if (c && typeof c === "object") c = c.shift;
    const v = String(c || "").trim();
    if (!v || LEAVE.includes(v.toLowerCase())) return;
    const hrs = shiftHours(v); if (!hrs) return;
    const rate = rates[String(s.staffCode || "")];
    const row = by[dept] = by[dept] || { dept, name: DNAME[dept] || dept, people: 0, hours: 0, cost: 0, noRate: 0 };
    let cost = 0;
    if (rate && rate.b === "salary" && rate.w) cost = rate.w / 5;              // salaried: a fifth of the weekly wage per day worked
    else if (rate && rate.r) cost = hrs * rate.r;                               // hourly: hours × rate
    else { row.noRate++; total.noRate++; }
    row.people++; row.hours += hrs; row.cost += cost;
    total.people++; total.hours += hrs; total.cost += cost;
  });
  const depts = Object.values(by).map(r => ({ ...r, hours: Math.round(r.hours * 10) / 10, cost: Math.round(r.cost) })).sort((a, b) => b.cost - a.cost);
  return { date, depts, total: { ...total, hours: Math.round(total.hours * 10) / 10, cost: Math.round(total.cost) } };
}

exports.hosbizStaffCost = onRequest({ cors: true, region: "europe-west2" }, async (req, res) => {
  if (!pre(req, res)) return;
  if (!(await authorised(req))) { res.status(401).json({ ok: false, error: "Sign in again" }); return; }
  const date = /^\d{4}-\d{2}-\d{2}$/.test(req.query.date || "") ? req.query.date : londonToday();
  const snap = await admin.firestore().collection("hospro_public").doc("rota").get();
  const rota = snap.exists ? snap.data() : { staff: [], rota: {} };
  const day = dayCost(rota, RATES, date), mon = mondayOf(date), week = [];
  for (let i = 0; i < 7; i++) { const d = shift(mon, i), c = dayCost(rota, RATES, d); week.push({ date: d, cost: c.total.cost, hours: c.total.hours, people: c.total.people }); }
  res.set("Cache-Control", "private, max-age=60");
  res.json({ ok: true, ...day, week, weekTotal: week.reduce((a, d) => a + d.cost, 0), note: "Rostered shifts × pay rate. Excludes employer NI, pension and holiday pay." });
});

/* ---------------- sales pipeline ---------------- */
const OPEN = ["enquiry", "provisional"];
function salesSummary(list, today) {
  const t = today, in90 = shift(t, 90), ago90 = shift(t, -90);
  const open = list.filter(e => OPEN.includes(e.status));
  const overdue = open.filter(e => e.followUp && e.followUp < t);
  const upcoming = list.filter(e => e.status === "confirmed" && (e.date || "") >= t).sort((a, b) => String(a.date).localeCompare(String(b.date)));
  const next90 = upcoming.filter(e => e.date <= in90);
  const recent = list.filter(e => (e.enquiryDate || String(e.created || "").slice(0, 10) || "") >= ago90);
  const won = recent.filter(e => e.status === "confirmed").length, lost = recent.filter(e => e.status === "cancelled").length;
  const sum = l => Math.round(l.reduce((a, e) => a + (+e.value || 0), 0));
  const count = (l, k) => { const o = {}; l.forEach(e => { const v = e[k] || "Other"; o[v] = (o[v] || 0) + 1; }); return Object.entries(o).sort((a, b) => b[1] - a[1]).map(([name, n]) => ({ name, n })); };
  const slim = e => ({ id: e.id || null, name: e.name || "", company: e.company || "", event: e.event || e.eventType || "", date: e.date || null, pax: +e.pax || null,
    value: +e.value || 0, status: e.status, owner: e.owner || "", source: e.source || "", followUp: e.followUp || null, enquiryDate: e.enquiryDate || null });
  return {
    counts: { enquiry: open.filter(e => e.status === "enquiry").length, provisional: open.filter(e => e.status === "provisional").length,
      overdue: overdue.length, confirmedNext90: next90.length, newLast30: list.filter(e => (e.enquiryDate || "") >= shift(t, -30)).length },
    values: { open: sum(open), provisional: sum(open.filter(e => e.status === "provisional")), confirmedNext90: sum(next90) },
    conversion90: won + lost ? Math.round(won / (won + lost) * 100) : null, won90: won, lost90: lost,
    byType: count(recent, "event"), bySource: count(recent, "source"), byOwner: count(open, "owner"),
    upcoming: upcoming.slice(0, 25).map(slim),
    followUps: open.sort((a, b) => String(a.followUp || "9").localeCompare(String(b.followUp || "9"))).slice(0, 25).map(slim)
  };
}
exports.hosbizSales = onRequest({ cors: true, region: "europe-west2" }, async (req, res) => {
  if (!pre(req, res)) return;
  if (!(await authorised(req))) { res.status(401).json({ ok: false, error: "Sign in again" }); return; }
  const qs = await admin.firestore().collection("enquiries").get();
  const list = qs.docs.map(d => ({ id: d.id, ...d.data() })).filter(e => !e.deleted && !e.archived);
  res.set("Cache-Control", "private, max-age=60");
  res.json({ ok: true, total: list.length, ...salesSummary(list, londonToday()) });
});

exports._test = { dayCost, salesSummary, shiftHours };
