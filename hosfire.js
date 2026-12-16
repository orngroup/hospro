/* ============================================================
   HosFIRE — fire safety records for Brandon Hall Hotel and Spa
   Standalone module: loaded only by hosfire.html. Uses its own
   Firestore collections (hosfire_*) and Storage folder (hosfire/),
   so nothing else in HosPRO is read or changed.
   ?demo=1 runs it without Firebase (data kept in this browser only).
   ============================================================ */
(function () {
"use strict";

/* ---------- helpers ---------- */
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => Array.from(el.querySelectorAll(s));
const h = (v) => String(v == null ? "" : v).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const MON = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const DOW = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const pad = (n) => String(n).padStart(2, "0");
const ymd = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const parse = (s) => { if (!s) return null; const [y, m, d] = String(s).slice(0, 10).split("-").map(Number); return new Date(y, m - 1, d); };
const today = () => ymd(new Date());
const addDays = (s, n) => { const d = parse(s); d.setDate(d.getDate() + n); return ymd(d); };
const addMonths = (s, n) => { const d = parse(s); const day = d.getDate(); d.setDate(1); d.setMonth(d.getMonth() + n); const last = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate(); d.setDate(Math.min(day, last)); return ymd(d); };
const daysBetween = (a, b) => Math.round((parse(b) - parse(a)) / 86400000);
const mondayOf = (s) => { const d = parse(s); const off = (d.getDay() + 6) % 7; d.setDate(d.getDate() - off); return ymd(d); };
const fd = (s) => { if (!s) return ""; const d = parse(s); return `${DOW[d.getDay()]} ${d.getDate()} ${MON[d.getMonth()]} ${d.getFullYear()}`; };
const fds = (s) => { if (!s) return ""; const d = parse(s); return `${d.getDate()} ${MON[d.getMonth()]} ${d.getFullYear()}`; };
const ms = (t) => (t && t.toMillis ? t.toMillis() : (typeof t === "number" ? t : (t && t.seconds ? t.seconds * 1000 : Date.now())));
const fdt = (t) => { const d = new Date(ms(t)); return `${d.getDate()} ${MON[d.getMonth()]} ${d.getFullYear()} ${pad(d.getHours())}:${pad(d.getMinutes())}`; };
const natRef = (a, b) => String(a || "").localeCompare(String(b || ""), "en", { numeric: true });
const DEMO = /[?&]demo=1/.test(location.search);
const CHECK = Object.fromEntries(HF_CHECKS.map((c) => [c.id, c]));

function toast(msg) { const t = document.createElement("div"); t.className = "toast"; t.textContent = msg; document.body.appendChild(t); setTimeout(() => t.remove(), 2600); }
function modal(html) {
  const m = document.createElement("div"); m.className = "modal";
  m.innerHTML = `<div class="mbox">${html}</div>`;
  m.close = () => { if (!m.isConnected) return; m.remove(); if (m.onclose) m.onclose(); };
  m.addEventListener("mousedown", (e) => { if (e.target === m) m.close(); });
  document.body.appendChild(m);
  $$("[data-close]", m).forEach((b) => (b.onclick = () => m.close()));
  return m;
}
const pill = (txt) => {
  const map = { "Completed": "p-ok", "In progress": "p-amb", "Not started": "p-red", "High": "p-red", "Medium": "p-amb", "Low": "p-grey",
    "Overdue": "p-red", "Due soon": "p-amb", "OK": "p-ok", "No date": "p-grey", "Done": "p-ok", "Due": "p-amb", "Missed": "p-red", "Planned": "p-navy", "Pass": "p-ok", "Fail": "p-red" };
  return `<span class="pill ${map[txt] || "p-grey"}">${h(txt)}</span>`;
};

/* ---------- logins ---------- */
const LOGINS = {};
Object.entries(typeof FB_LOGINS !== "undefined" ? FB_LOGINS : {}).forEach(([k, v]) => { if (!v.spare) LOGINS[k] = v; });
Object.assign(LOGINS, HF_EXTRA_LOGINS);
const keyByEmail = (e) => Object.keys(LOGINS).find((k) => LOGINS[k].email === e);

/* ---------- store ---------- */
const COLS = { records: "hosfire_records", actions: "hosfire_actions", registers: "hosfire_registers", diary: "hosfire_diary", audit: "hosfire_audit", config: "hosfire_config", sigs: "hosfire_signatures", tlog: "hosfire_training", kitchen: "hosfire_kitchen" };
const S = { live: false, user: null, key: null, tab: "dash", data: { records: [], actions: [], registers: [], diary: [], audit: [], config: [], sigs: [], tlog: [], kitchen: [] }, f: {} };
let fb = null;

function fbInit() {
  if (DEMO) return false;
  try {
    if (typeof firebase === "undefined" || typeof firebaseConfig === "undefined") return false;
    const app = firebase.apps.length ? firebase.app() : firebase.initializeApp(firebaseConfig);
    fb = { app, auth: firebase.auth(), db: firebase.firestore(), st: firebase.storage ? firebase.storage() : null };
    return true;
  } catch (e) { console.warn("HosFIRE: Firebase not available", e); return false; }
}

const demoKey = "hosfire_demo_v1";
function demoLoad() { try { const j = JSON.parse(localStorage.getItem(demoKey) || "null"); if (j) Object.assign(S.data, j); } catch (e) {} }
function demoSave() { try { localStorage.setItem(demoKey, JSON.stringify(S.data)); } catch (e) {} }

let rerenderT = null;
const rerender = () => { clearTimeout(rerenderT); rerenderT = setTimeout(() => { if (!S.hold) render(); }, 60); };
const unsub = [];
function listen() {
  if (!S.live) { demoLoad(); render(); autoCatchup(); return; }
  Object.entries(COLS).forEach(([k, col]) => {
    const q = k === "kitchen" ? fb.db.collection(col).where("date", ">=", (() => { const d = new Date(); d.setDate(d.getDate() - 120); return ymd(d); })()) : fb.db.collection(col);
    unsub.push(q.onSnapshot((snap) => {
      S.data[k] = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
      if (k === "actions") autoCatchup();
      rerender();
    }, (err) => { console.warn(col, err); if (k === "kitchen") return; if (k === "records") toast("Cannot read HosFIRE data — check the Firestore rules have been published."); }));
  });
}
let catchupT = null;
function autoCatchup() {
  if (!S.user || S.hold) return;
  clearTimeout(catchupT);
  catchupT = setTimeout(async () => {
    const worked = (a) => a.status === "Not started" && ((a.photos || []).length || (typeof a.pct === "number" && a.pct > 0)
      || (a.steps || []).some((x) => x.done && !/starting data/i.test(x.by || ""))
      || (a.history || []).some((x) => x.note && !/starting data|^created$|^edited$/i.test(x.note) && /HosFIRE Mobile|Progress set|Done:/i.test(x.note)));
    const list = S.data.actions.filter(worked);
    for (const a of list) await put("actions", a.id, { status: "In progress", history: (a.history || []).concat([{ at: Date.now(), by: "HosFIRE (automatic)", status: "In progress", note: "Status updated — work had been recorded on this job" }]) });
    if (list.length) audit(`Automatic status update: ${list.map((a) => a.ref).join(", ")} moved to In progress`);
  }, 1500);
}
const stamp = () => ({ byName: S.user.name, byEmail: S.user.email });
const now = () => (S.live ? firebase.firestore.FieldValue.serverTimestamp() : Date.now());
async function add(k, obj) {
  const doc = { ...obj, ...stamp(), createdAt: now() };
  if (S.live) { const r = await fb.db.collection(COLS[k]).add(doc); return r.id; }
  const id = "d" + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  S.data[k].push({ id, ...doc }); demoSave(); rerender(); return id;
}
async function put(k, id, obj, merge = true) {
  const doc = { ...obj, updatedBy: S.user.name, updatedAt: now() };
  if (S.live) {
    await fb.db.collection(COLS[k]).doc(id).set(doc, { merge });
    // show the change straight away; the live listener confirms it a moment later
    const i = S.data[k].findIndex((x) => x.id === id), loc = { ...obj, updatedBy: S.user.name, updatedAt: Date.now() };
    if (i >= 0) S.data[k][i] = merge ? { ...S.data[k][i], ...loc } : { id, ...loc }; else S.data[k].push({ id, ...loc });
    rerender(); return;
  }
  const i = S.data[k].findIndex((x) => x.id === id);
  if (i >= 0) S.data[k][i] = merge ? { ...S.data[k][i], ...doc } : { id, ...doc }; else S.data[k].push({ id, ...doc });
  demoSave(); rerender();
}
async function del(k, id) {
  if (S.live) { await fb.db.collection(COLS[k]).doc(id).delete(); return; }
  S.data[k] = S.data[k].filter((x) => x.id !== id); demoSave(); rerender();
}
function audit(what, ref) { add("audit", { what, ref: ref || "" }).catch(() => {}); }
async function upload(folder, file) {
  if (!S.live || !fb.st) throw new Error("File upload needs the live system (not demo mode).");
  if (file.size > 25 * 1024 * 1024) throw new Error("File is over 25 MB.");
  const safe = file.name.replace(/[^\w.\- ]+/g, "_");
  const path = `hosfire/${folder}/${Date.now()}_${safe}`;
  await fb.st.ref(path).put(file, { contentType: file.type || "application/octet-stream" });
  return { path, name: file.name, size: file.size, uploadedBy: S.user.name, uploadedAt: Date.now() };
}
async function openFile(f) {
  if (!f || !f.path) return;
  try { const url = await fb.st.ref(f.path).getDownloadURL(); window.open(url, "_blank", "noopener"); }
  catch (e) { toast("Could not open the file: " + e.message); }
}
const isAdmin = () => HF_ADMINS.includes(S.key) || (DEMO && S.key);
const reg = (kind) => S.data.registers.filter((r) => r.kind === kind);
const cfg = () => S.data.config.find((c) => c.id === "main") || {};
const siteOf = () => { const c = cfg().site || {}, d = typeof HF_SITE_DEFAULT !== "undefined" ? HF_SITE_DEFAULT : {}, o = { ...d }; Object.entries(c).forEach(([k, v]) => { if (v) o[k] = v; }); return o; };
const marshals = () => (cfg().marshals && cfg().marshals.length ? cfg().marshals : HF_MARSHALS);
const rotaStart = () => cfg().rotaStart || HF_ROTA_START;

/* ---------- rota ---------- */
function rotaWeek(i) {
  const wc = addDays(rotaStart(), 7 * i);
  const off = ((i % 3) + 3) % 3, m = marshals();
  return { i, wc, day: addDays(wc, off), dayName: HF_ROTA_DAYS[off], marshal: m[((i % m.length) + m.length) % m.length] };
}
const rotaIndex = (s) => Math.floor(daysBetween(rotaStart(), mondayOf(s)) / 7);
const recs = (type) => S.data.records.filter((r) => r.type === type && !r.correctionOf);
const effective = (r) => S.data.records.find((x) => x.correctionOf === r.id) || r;
function weekStatus(w) {
  const done = recs("weekly_alarm").filter((r) => r.date >= w.wc && r.date <= addDays(w.wc, 6)).sort((a, b) => natRef(a.date, b.date));
  if (done.length) return { st: "Done", rec: done[0] };
  if (today() > addDays(w.wc, 6)) return { st: "Missed" };
  if (today() > w.day) return { st: "Overdue" };
  if (today() >= w.wc) return { st: "Due" };
  return { st: "Planned" };
}

/* ---------- check status ---------- */
function periodStart(freq, d = today()) { if (freq === "daily") return d; if (freq === "weekly") return mondayOf(d); if (freq === "monthly") return d.slice(0, 8) + "01"; return null; }
function checkStatus(c) {
  const all = recs(c.id).sort((a, b) => natRef(b.date, a.date));
  const last = all[0];
  if (c.freq === "event") return { st: last ? "Recorded" : "None yet", last };
  const ps = periodStart(c.freq);
  const done = all.find((r) => r.date >= ps);
  return { st: done ? "Done" : "Due", last, done };
}
function resultOf(r) {
  const vals = Object.values(r.items || {});
  const fails = vals.filter((v) => v === "fail").length;
  return fails ? `${fails} fail${fails > 1 ? "s" : ""}` : (vals.length ? "All pass" : "Recorded");
}

/* ---------- certificates ---------- */
function certState(c) {
  if (!c.last || !c.months) return { next: "", st: "No date" };
  const next = addMonths(c.last, Number(c.months));
  const d = daysBetween(today(), next);
  return { next, st: d < 0 ? "Overdue" : d <= 30 ? "Due soon" : "OK", days: d };
}

/* ---------- action progress (from its steps) ---------- */
function progressOf(a) {
  if (a.status === "Completed") return 100;
  if (typeof a.pct === "number" && a.pct !== null) return a.pct;
  const st = a.steps || [];
  if (st.length) return Math.round((st.filter((x) => x.done).length / st.length) * 100);
  return a.status === "Completed" ? 100 : 0;
}
const progBar = (pc, w = 120) => `<div title="${pc}% complete" style="display:flex;align-items:center;gap:6px"><div style="width:${w}px;height:8px;background:#ebe7df;border-radius:4px;overflow:hidden"><div style="width:${pc}%;height:100%;background:${pc >= 100 ? "var(--c-done)" : pc > 0 ? "var(--c-prog)" : "transparent"};border-radius:4px"></div></div><b style="font-size:12px">${pc}%</b></div>`;

/* ---------- simple accessible bar charts (HTML, hover titles, legend) ---------- */
const SC = { "Completed": "var(--c-done)", "In progress": "var(--c-prog)", "Not started": "var(--c-not)" };
function stackedBars(rows, keys) { // rows: [{label, counts:{key:n}}]
  const max = Math.max(1, ...rows.map((r) => keys.reduce((t, k) => t + (r.counts[k] || 0), 0)));
  return `<div class="legend">${keys.map((k) => `<span><i style="background:${SC[k]}"></i>${h(k)}</span>`).join("")}</div>
  ${rows.map((r) => { const tot = keys.reduce((t, k) => t + (r.counts[k] || 0), 0);
    return `<div class="bar-row"><div class="bl">${h(r.label)}</div><div class="bt"><div class="bs" style="width:${(tot / max) * 100}%">${keys.filter((k) => r.counts[k]).map((k) =>
      `<div class="seg2" style="flex:${r.counts[k]};background:${SC[k]}" title="${h(r.label)} — ${h(k)}: ${r.counts[k]}">${r.counts[k]}</div>`).join("")}</div></div><div class="bv">${tot}</div></div>`; }).join("")}`;
}
function simpleBars(rows, unit = "%", max = 100, color = "var(--navy)") { // rows: [{label, value, note}]
  return rows.map((r) => `<div class="bar-row" title="${h(r.label)}: ${r.value}${unit}${r.note ? " — " + h(r.note) : ""}"><div class="bl">${h(r.label)}</div><div class="bt"><div class="bs" style="width:${Math.max(0, Math.min(100, (r.value / max) * 100))}%;background:${color};border-radius:0 4px 4px 0"></div></div><div class="bv">${r.value}${unit}${r.note ? `<span class="muted"> ${h(r.note)}</span>` : ""}</div></div>`).join("");
}

/* ============================================================ LOGIN */
function buildLogin() {
  const sel = $("#lg-user");
  sel.innerHTML = `<option value="">Choose your name…</option>` + Object.entries(LOGINS).sort((a, b) => a[1].name.localeCompare(b[1].name))
    .map(([k, v]) => `<option value="${h(k)}">${h(v.name)}</option>`).join("");
  try { const last = localStorage.getItem("hosfire_last_user"); if (last && LOGINS[last]) sel.value = last; } catch (e) {}
  $("#lg-code").placeholder = "HosFIRE code";
  $("#lg-code").addEventListener("keydown", (e) => { if (e.key === "Enter") $("#lg-go").click(); });
  $("#lg-go").onclick = async () => {
    const k = sel.value, code = $("#lg-code").value.trim().toUpperCase(), err = $("#lg-err");
    err.textContent = "";
    if (!k) { err.textContent = "Choose your name."; return; }
    const m = LOGINS[k];
    if (code !== HF_ACCESS_CODE && code !== String(m.code).toUpperCase()) { err.textContent = "Incorrect access code."; return; }
    try { sessionStorage.setItem("hosfire_gate", "1"); localStorage.setItem("hosfire_last_user", k); } catch (e) {}
    if (!S.live) { enter(k); return; }
    try { await fb.auth.signInWithEmailAndPassword(m.email, m.pw); /* onAuthStateChanged enters */ }
    catch (e) {
      err.textContent = (e.code === "auth/user-not-found" || e.code === "auth/invalid-credential" || e.code === "auth/invalid-login-credentials")
        ? "This login has not been set up in Firebase yet. Ask Ajay (Settings tab shows how)." : e.message;
    }
  };
  $("#logout").onclick = async (e) => { e.preventDefault(); unsub.splice(0).forEach((u) => u()); if (S.live) await fb.auth.signOut(); location.reload(); };
}
function gate(k) {
  let ok = false; try { ok = sessionStorage.getItem("hosfire_gate") === "1"; } catch (e) {}
  if (ok) { enter(k); return; }
  const card = $(".lgcard");
  card.innerHTML = `<img src="assets/marketing/logos/logo-blue-transparent.png" onerror="this.src='assets/bh-logo.svg'" alt="Brandon Hall">
    <h1>Hos<span>FIRE</span></h1><p>Signed in as <b>${h(LOGINS[k].name)}</b></p>
    <label>HosFIRE access code</label><input id="gt-code" type="password" inputmode="numeric" autocomplete="off" autofocus>
    <button class="btn red block" id="gt-go">Open HosFIRE</button><div class="err" id="gt-err"></div>
    <p class="muted" style="margin-top:10px"><a href="index.html">← Back to HosPRO</a></p>`;
  const go = () => { if ($("#gt-code").value.trim() === HF_ACCESS_CODE) { try { sessionStorage.setItem("hosfire_gate", "1"); } catch (e) {} enter(k); } else $("#gt-err").textContent = "Incorrect code."; };
  $("#gt-go").onclick = go; $("#gt-code").addEventListener("keydown", (e) => { if (e.key === "Enter") go(); }); setTimeout(() => $("#gt-code").focus(), 50);
}
function enter(k) {
  try { sessionStorage.setItem("hosfire_gate", "1"); } catch (e) {}
  S.key = k; S.user = LOGINS[k];
  { const hs = location.hash.slice(1); if (hs && VIEWS[hs]) S.tab = hs; }
  $("#login").classList.add("hide"); $("#app").classList.remove("hide");
  $("#who-name").textContent = S.user.name;
  const b = $("#mode-badge"); b.textContent = !S.live ? "DEMO" : k === HF_FIRE_MANAGER.key ? "Fire Safety Manager" : isAdmin() ? "Admin" : "Fire team"; if (!S.live) b.classList.add("demo");
  const sub = $("header .sub"); if (sub) sub.innerHTML = `Fire Safety Manager: <b>${h(HF_FIRE_MANAGER.name)}</b> · ${h(HF_HOTEL.name)}`;
  listen();
}

/* ============================================================ NAV */
const TABS = [
  ["dash", "Dashboard"], ["procs", "Procedures"], ["checks", "Record a check"], ["log", "Logbook"], ["rota", "Weekly tests"], ["back", "Back-records"], ["actions", "Actions"],
  ["audit", "Audit readiness"], ["coshh", "Housekeeping training"], ["kitchen", "Kitchen compliance"], ["venues", "Venues & events"], ["certs", "Certificates"], ["docs", "Documents"], ["training", "Training"], ["drills", "Drills, PEEPs, permits"],
  ["diary", "Diary"], ["regs", "Regulations"], ["pack", "Inspector pack"], ["settings", "Settings"]
];
/* Side navigation, grouped into sections */
const NAV = [
  ["Overview", [["focus", "🎯", "Inspection focus"], ["dash", "📊", "Dashboard"], ["procs", "🔥", "Procedures"], ["audit", "✅", "Audit readiness"], ["diary", "📅", "Diary"]]],
  ["Checks and records", [["checks", "📝", "Record a check"], ["rota", "🔔", "Weekly tests"], ["log", "📖", "Logbook"], ["back", "🗂", "Back-records"], ["drills", "🚪", "Drills, PEEPs, permits"]]],
  ["Actions and contractors", [["actions", "📋", "Actions"], ["certs", "📜", "Certificates"], ["ext", "🧯", "Extinguishers"], ["venues", "💍", "Venues & events"]]],
  ["People", [["training", "🎓", "Training"], ["coshh", "🧴", "Housekeeping"], ["kitchen", "🍳", "Kitchen"]]],
  ["Library", [["sign", "✍️", "Documents to Sign"], ["docs", "📁", "Documents"], ["regs", "⚖️", "Regulations"], ["pack", "🖨", "Inspector pack"], ["folder", "📘", "Hotel fire folder"], ["landlord", "🏠", "Landlord pack"], ["fra", "🧾", "FRA request"]]],
  ["Admin", [["settings", "⚙️", "Settings"]]]
];
function placeNav() { const hh = ($("header") || {}).offsetHeight || 66; const nv = $("#nav"); if (!nv) return; nv.style.top = hh + "px"; nv.style.height = window.innerWidth > 900 ? `calc(100vh - ${hh}px)` : ""; }
function nav() {
  const badge = { actions: S.data.actions.filter((a) => a.status !== "Completed" && a.priority === "High").length,
    checks: HF_CHECKS.filter((c) => c.freq !== "event" && checkStatus(c).st === "Due").length, sign: myToSign().length, focus: focusLists().before.filter((a) => a.status !== "Completed").length };
  $("#nav").innerHTML = NAV.map(([g, items]) => `<div class="ng">${g}</div>` + items.map(([k, i, l]) => `<button data-t="${k}" class="${S.tab === k ? "on" : ""}"><span class="ni">${i}</span>${l}${badge[k] ? `<span class="nb" title="${k === "actions" ? "High-priority actions open" : k === "focus" ? "Jobs to finish before the inspection" : "Checks due now"}">${badge[k]}</span>` : ""}</button>`).join("")).join("");
  $$("#nav button").forEach((b) => (b.onclick = () => { S.hold = false; S.tab = b.dataset.t; $("#nav").classList.remove("open"); render(); window.scrollTo(0, 0); }));
  const mb = $("#menu-btn"); if (mb) mb.onclick = () => $("#nav").classList.toggle("open");
  placeNav(); if (!window._hfNavRs) { window._hfNavRs = 1; window.addEventListener("resize", placeNav); }
}
function render() {
  if (!S.user) return;
  nav();
  const v = $("#view");
  const fn = VIEWS[S.tab] || VIEWS.dash;
  v.innerHTML = fn();
  (BIND[S.tab] || (() => {}))(v);
}

/* ============================================================ DASHBOARD */
const VIEWS = {}, BIND = {};
VIEWS.dash = () => {
  const A = S.data.actions;
  const open = A.filter((a) => a.status !== "Completed");
  const highOpen = open.filter((a) => a.priority === "High");
  const done = A.filter((a) => a.status === "Completed").length;
  const certs = reg("cert").map((c) => ({ ...c, ...certState(c) }));
  const overdue = certs.filter((c) => c.st === "Overdue");
  const soon = certs.filter((c) => c.st === "Due soon");
  const wi = rotaIndex(today()), w = wi >= 0 ? rotaWeek(wi) : rotaWeek(0), ws = weekStatus(w);
  const insp = HF_HOTEL.inspection, dIns = daysBetween(today(), insp.date);
  const due = HF_CHECKS.filter((c) => c.freq !== "event").map((c) => ({ c, s: checkStatus(c) }));
  const dueNow = due.filter((x) => x.s.st === "Due");
  const recent = S.data.records.slice().sort((a, b) => ms(b.createdAt) - ms(a.createdAt)).slice(0, 8);
  const drills = recs("drill").filter((r) => r.date >= addMonths(today(), -12));
  const empty = !A.length && !reg("cert").length;
  return `
  <h2>Fire safety <span class="fl">dashboard</span></h2>
  <p class="lead">${h(HF_HOTEL.name)} · ${fd(today())}</p>
  ${myToSign().length ? `<div class="warn"><b>✍️ ${myToSign().length} document${myToSign().length > 1 ? "s" : ""} waiting for your signature.</b> <a href="#" data-go="sign">Sign now →</a></div>` : ""}
  ${empty ? `<div class="warn"><b>No starting data loaded yet.</b> ${isAdmin() ? `Go to <a href="#" data-go="settings">Settings</a> and load the HosFIRE starting data file.` : "Ask a fire safety manager to load the starting data."}</div>` : ""}
  ${dIns >= 0 && dIns <= 60 ? `<div class="warn"><b>Fire Safety Order audit: ${fd(insp.date)} at ${h(insp.time)}</b> — ${h(insp.inspector)}, ${h(insp.body)} (ref ${h(insp.ref)}). ${dIns === 0 ? "Today." : dIns + " day" + (dIns > 1 ? "s" : "") + " to go."}</div>` : ""}
  ${(() => { const ar = auditScore(); const overall = A.length ? Math.round(A.reduce((t, a) => t + progressOf(a), 0) / A.length) : 0;
    return `<div class="grid g5">
    <div class="card tile ${ar.pc >= 80 ? "g" : ar.pc >= 50 ? "a" : "r"}" data-go="audit" style="cursor:pointer"><div class="n">${ar.pc}%</div><div class="l">Audit readiness (${ar.ready} of ${ar.total} ready)</div></div>
    <div class="card tile r" data-go="actions" data-goset="open|High" style="cursor:pointer"><div class="n">${highOpen.length}</div><div class="l">High-priority actions open</div></div>
    <div class="card tile a" data-go="actions" data-goset="open|" style="cursor:pointer"><div class="n">${open.length}</div><div class="l">Actions open (of ${A.length})</div></div>
    <div class="card tile" data-go="actions" data-goset="|" style="cursor:pointer"><div class="n">${overall}%</div><div class="l">Overall action progress</div></div>
    <div class="card tile ${overdue.length ? "r" : "g"}" data-go="certs" style="cursor:pointer"><div class="n">${overdue.length}</div><div class="l">Certificates overdue${soon.length ? ` · ${soon.length} due soon` : ""}</div></div>
  </div>`; })()}
  ${A.length ? (() => {
    const cats = HF_ACTION_CATS.filter((c) => A.some((a) => a.category === c));
    const byCat = cats.map((c) => { const l = A.filter((a) => a.category === c); return { label: c, counts: Object.fromEntries(HF_STATUS.map((s) => [s, l.filter((a) => a.status === s).length])) }; });
    const prog = cats.map((c) => { const l = A.filter((a) => a.category === c); return { label: c, value: Math.round(l.reduce((t, a) => t + progressOf(a), 0) / l.length), note: `(${l.length})` }; });
    const ar = HF_AUDIT.map((g) => { const sc = auditScore(g); return { label: g.t.replace(/ \(.*\)$/, "").replace(/^Function rooms, events and room bookings/, "Events & rooms").replace(/^People: /, "").replace(/^Fire risk assessment and management/, "FRA & management").replace(/^Firefighting equipment and hazards/, "Equipment & hazards").replace(/^Escape routes, doors and lighting/, "Escape, doors, lighting"), value: sc.pc }; });
    const bw = backWeeks(), bm = {}; bw.forEach((wc) => { const k = wc.slice(0, 7); bm[k] = bm[k] || { n: 0, d: 0 }; bm[k].n++; if (inRange("weekly_alarm", wc, addDays(wc, 6)).length) bm[k].d++; });
    return `<div class="grid g4c" style="margin-top:12px">
      <div class="card"><h3 style="margin-top:0">Action status by category</h3>${stackedBars(byCat, HF_STATUS)}</div>
      <div class="card"><h3 style="margin-top:0">Progress by category</h3><p class="muted" style="margin-top:-4px">Average % complete</p>${simpleBars(prog)}</div>
      <div class="card"><h3 style="margin-top:0">Audit readiness by area</h3><p class="muted" style="margin-top:-4px">From the Audit readiness tab</p>${simpleBars(ar, "%", 100, "var(--red)")}</div>
      <div class="card"><h3 style="margin-top:0">Weekly alarm tests evidenced</h3><p class="muted" style="margin-top:-4px">Feb–Oct 2026, weeks with a back-record</p>
        ${simpleBars(Object.keys(bm).map((k) => ({ label: `${MON[+k.slice(5) - 1]} ${k.slice(0, 4)}`, value: bm[k].d, note: `of ${bm[k].n}` })), "", 5, "var(--navy)")}</div>
    </div>`; })() : ""}
  <div class="grid g2" style="margin-top:12px">
    <div class="card">
      <h3 style="margin-top:0">This week's fire alarm test</h3>
      ${wi < 0 ? `<p class="muted">Rota starts ${fd(rotaStart())}. First test: ${h(w.dayName)} ${fds(w.day)} — ${h(w.marshal)}.</p>` : `
      <div class="row"><div class="grow"><b>${h(w.dayName)} ${fds(w.day)}</b><br><span class="muted">Planned marshal: ${h(w.marshal)}</span></div>${pill(ws.st)}</div>
      ${ws.rec ? `<p class="muted">Done by ${h(ws.rec.byName)} on ${fd(ws.rec.date)} at ${h((ws.rec.fields || {}).time || "")} — call point ${h((ws.rec.fields || {}).callpoint || "")}.</p>` : `<button class="btn red sm" data-rec="weekly_alarm" style="margin-top:8px">Record this week's test</button>`}`}
      <h3>Checks due now</h3>
      ${dueNow.length ? dueNow.map((x) => `<div class="row" style="padding:4px 0;border-bottom:1px solid var(--line)"><div class="grow">${h(x.c.name)} <span class="muted">· ${h(x.c.freq)}</span></div><button class="btn sm ghost" data-rec="${x.c.id}">Record</button></div>`).join("") : `<p class="muted">All daily, weekly and monthly checks are recorded for this period.</p>`}
      <h3>Drills in the last 12 months</h3>
      <p>${drills.length} recorded · day ${drills.filter((d) => (d.fields || {}).shift === "Day").length} · night ${drills.filter((d) => (d.fields || {}).shift === "Night").length} ${drills.filter((d) => (d.fields || {}).shift === "Night").length ? "" : pill("Night drill needed")}</p>
    </div>
    <div class="card">
      <h3 style="margin-top:0">Open high-priority actions</h3>
      ${highOpen.length ? highOpen.sort((a, b) => natRef(a.ref, b.ref)).map((a) => `<div style="display:flex;gap:10px;align-items:center;padding:6px 0;border-bottom:1px solid var(--line)"><b style="flex:0 0 40px">${h(a.ref)}</b><div style="flex:1">${h(a.title)}</div><div style="flex:0 0 auto">${progBar(progressOf(a), 50)}</div></div>`).join("") : `<p class="muted">None.</p>`}
    </div>
  </div>
  <h3 class="row"><span class="grow">Our fire procedure at a glance</span><a href="#" data-go="procs" style="font-size:13px;color:var(--red)">All procedures →</a></h3>
  ${procStrip()}
  <h3>Latest entries</h3>
  ${recent.length ? `<div class="tw"><table><tr><th>Check</th><th>Date</th><th>Result</th><th>By</th><th>Entered</th></tr>
    ${recent.map((r) => `<tr><td>${h((CHECK[r.type] || {}).name || r.type)}${r.imported ? `<span class="imp">PAST RECORD</span>` : ""}</td><td>${fds(r.date)}</td><td>${h(resultOf(r))}</td><td>${h(r.byName)}</td><td class="muted">${fdt(r.createdAt)}</td></tr>`).join("")}</table></div>` : `<p class="muted">Nothing recorded yet.</p>`}`;
};
BIND.dash = (v) => { bindRec(v); $$("[data-go]", v).forEach((a) => (a.onclick = (e) => { e.preventDefault();
  if (a.dataset.goset !== undefined) { const [st, pr] = a.dataset.goset.split("|"); S.f.act = { cat: "", st, q: "", pri: pr || "" }; }
  S.tab = a.dataset.go; render(); window.scrollTo(0, 0); })); };
function bindRec(v) { $$("[data-rec]", v).forEach((b) => (b.onclick = () => openCheck(b.dataset.rec))); }

/* ============================================================ RECORD A CHECK */
VIEWS.checks = () => {
  const groups = [["daily", "Daily"], ["weekly", "Weekly"], ["monthly", "Monthly"], ["event", "When it happens"]];
  return `<h2>Record a <span class="fl">check</span></h2>
  <p class="lead">Record the check when you do it. Your name, the date and the time you saved it are recorded automatically. Items marked <b style="color:var(--red)">★</b> must be checked every time.</p>
  ${groups.map(([f, l]) => `<h3>${l}</h3><div class="grid g4">${HF_CHECKS.filter((c) => c.freq === f).map((c) => {
    const s = checkStatus(c);
    return `<div class="card" style="border-top:4px solid ${s.st === "Due" ? "var(--red)" : "var(--navy)"}">
      <div class="row"><b class="grow">${h(c.name)}</b>${f === "event" ? "" : pill(s.st)}</div>
      <div class="muted">${h(c.ref)} · ${h(c.owner)}</div>
      <div class="muted">Last: ${s.last ? `${fds(s.last.date)} (${h(s.last.byName)})` : "none"}</div>
      <button class="btn ${s.st === "Due" ? "red" : ""} sm" data-rec="${c.id}" style="margin-top:8px">Record</button></div>`;
  }).join("")}</div>`).join("")}
  ${isAdmin() ? `<h3>Records from before HosFIRE</h3><div class="note">Past records can be entered only as a copy of something recorded at the time (panel event log, Saeker, a paper form, a contractor report). Each one is labelled <span class="imp">PAST RECORD</span> with its source and the date it was entered, in the logbook and in the inspector pack.</div>
  <button class="btn ghost" id="past-btn">Enter a past record from a source</button>` : ""}`;
};
BIND.checks = (v) => { bindRec(v); const p = $("#past-btn", v); if (p) p.onclick = () => openCheck(null, { past: true }); };

function openCheck(typeId, opt = {}) {
  const past = !!opt.past;
  const typeSel = past ? `<label>Check type</label><select data-k="__type">${HF_CHECKS.map((c) => `<option value="${c.id}" ${c.id === typeId ? "selected" : ""}>${h(c.name)}</option>`).join("")}</select>` : "";
  const m = modal(`<h3>${past ? "Enter a past record from a source" : h(CHECK[typeId].name)}</h3>${typeSel}<div id="ck-body"></div>
    <div class="row" style="margin-top:14px"><button class="btn red" id="ck-save">Save record</button><button class="btn ghost" data-close>Cancel</button></div><div class="err" id="ck-err"></div>`);
  const body = $("#ck-body", m);
  const draw = (id) => {
    const c = CHECK[id];
    const w = id === "weekly_alarm" ? rotaWeek(rotaIndex(today())) : null;
    body.innerHTML = `
      <p class="muted">${h(c.ref)} · ${h(c.std)} · ${h(c.owner)}</p>
      <div class="note">${h(c.intro)}</div>
      ${w && !past && rotaIndex(today()) >= 0 ? `<p class="muted">Rota this week: <b>${h(w.dayName)} ${fds(w.day)}</b>, planned marshal <b>${h(w.marshal)}</b>. If you are covering, record it under your own name.</p>` : ""}
      ${past && opt.min ? `<p><b>Period: ${fds(opt.min)} to ${fds(opt.max)}</b> — pick the date shown in Saeker.</p>` : ""}
      ${past ? `<div class="warn">Copy only what the source shows. Do not fill in anything the source does not record — leave it as "N/A" with a note.</div>
        <div class="f2"><div><label>Source</label><select data-k="__source">${HF_SOURCES.map((s) => `<option>${h(s)}</option>`).join("")}</select></div>
        <div><label>Source reference (Saeker task ID, page or event number)</label><input data-k="__sourceRef" placeholder="e.g. Saeker task 10482"></div></div>
        <label>Name of the person who did the check (as shown in the source)</label><input data-k="__doneBy">
        <div class="f2"><div><label>Scanned testing sheet (if from a paper sheet)</label><select data-k="__scan"><option value="">None</option>${reg("scan").filter((x) => !x.checkType || x.checkType === id).sort((a, b) => natRef(b.period, a.period)).map((x) => `<option value="${x.id}">${h(x.title)}</option>`).join("")}</select></div>
        <div><label>…or upload the scan now</label><input type="file" data-k="__scanfile" accept="image/*,.pdf"></div></div>` : ""}
      <div class="f2"><div><label>Date of the check</label><input type="date" data-k="__date" value="${past ? "" : today()}" ${past ? `min="${h(opt.min || "")}" max="${h(opt.max && opt.max < today() ? opt.max : addDays(today(), -1))}"` : `min="${addDays(today(), -7)}" max="${today()}"`}></div><div></div></div>
      ${!past ? `<p class="muted" style="margin-top:2px">You can record a check up to 7 days late. The time you save it is shown next to it.</p>` : ""}
      ${c.fields.map(([k, l, t, req]) => {
        const lab = `<label>${h(l)}${req ? ' <b style="color:var(--red)">*</b>' : ""}</label>`;
        if (t === "venue") return lab + `<select data-f="${k}"><option value="">Choose…</option>${reg("venue").sort((a, b) => natRef(a.name, b.name)).map((x) => `<option>${h(x.name)}</option>`).join("")}<option>Other (write in notes)</option></select>`;
        if (t.startsWith("select:")) return lab + `<select data-f="${k}"><option value="">Choose…</option>${t.slice(7).split("|").map((o) => `<option>${h(o)}</option>`).join("")}</select>`;
        if (t === "textarea") return lab + `<textarea data-f="${k}"></textarea>`;
        return lab + `<input type="${t === "number" ? "number" : t === "time" ? "time" : t === "date" ? "date" : "text"}" data-f="${k}">`;
      }).join("")}
      ${c.items.length ? `<label style="margin-top:14px">Checks</label>` : ""}
      ${c.items.map(([k, l, must]) => `<div class="chk ${must ? "must" : ""}"><div class="t">${must ? '<b style="color:var(--red)">★</b> ' : ""}${h(l)}</div>
        <div class="seg" data-i="${k}"><button data-v="pass" class="pass">Pass</button><button data-v="fail" class="fail">Fail</button><button data-v="na" class="na">N/A</button></div></div>`).join("")}
      <label>Notes (required for any Fail or N/A)</label><textarea data-k="__notes"></textarea>
      ${c.items.length ? `<label class="row" style="text-transform:none;font-size:14px;color:var(--ink)"><input type="checkbox" data-k="__mkact" checked style="width:auto"> Create an action for each Fail</label>` : ""}
      <label class="row" style="text-transform:none;font-size:14px;color:var(--ink)"><input type="checkbox" data-k="__confirm" style="width:auto">
        ${past ? "I confirm this is copied from the source named above and nothing has been added." : "I confirm I carried out this check myself on the date shown."}</label>`;
    const sc = $("[data-k=__scan]", body), sf = $("[data-k=__scanfile]", body);
    const toPaper = () => { const so = $("[data-k=__source]", body); if (so) so.value = HF_SOURCES.find((x) => /paper/i.test(x)); const sr = $("[data-k=__sourceRef]", body); if (sr && !sr.value && sc && sc.value) sr.value = sc.options[sc.selectedIndex].text; };
    if (sc) sc.onchange = toPaper; if (sf) sf.onchange = toPaper;
    $$(".seg", body).forEach((sg) => $$("button", sg).forEach((b) => (b.onclick = () => { $$("button", sg).forEach((x) => x.classList.remove("on")); b.classList.add("on"); })));
  };
  const typeEl = $("[data-k=__type]", m);
  draw(typeId || (typeEl && typeEl.value) || HF_CHECKS[0].id);
  if (typeEl) typeEl.onchange = () => draw(typeEl.value);
  $("#ck-save", m).onclick = async () => {
    const id = typeEl ? typeEl.value : typeId, c = CHECK[id], err = $("#ck-err", m);
    const val = (k) => { const el = $(`[data-k=${k}]`, m); return el ? (el.type === "checkbox" ? el.checked : el.value.trim()) : ""; };
    const date = val("__date"), notes = val("__notes");
    const fields = {}; $$("[data-f]", m).forEach((el) => (fields[el.dataset.f] = el.value.trim()));
    const items = {}; $$(".seg", m).forEach((sg) => { const on = $("button.on", sg); items[sg.dataset.i] = on ? on.dataset.v : ""; });
    if (!date) return (err.textContent = "Enter the date of the check.");
    if (!past && (date > today() || date < addDays(today(), -7))) return (err.textContent = "Date must be within the last 7 days. Older records go in as past records from a source.");
    if (past && date >= today()) return (err.textContent = "A past record must be dated before today.");
    const missF = c.fields.filter(([k, , , req]) => req && !fields[k]).map(([, l]) => l);
    if (missF.length) return (err.textContent = "Please complete: " + missF.join(", "));
    const missI = c.items.filter(([k]) => !items[k]).map(([, l]) => l);
    if (missI.length) return (err.textContent = `Answer every check (${missI.length} not answered).`);
    if (Object.values(items).some((x) => x === "fail" || x === "na") && !notes) return (err.textContent = "Add a note explaining each Fail or N/A.");
    if (past && (!val("__sourceRef") || !val("__doneBy"))) return (err.textContent = "Give the source reference and the name shown in the source.");
    if (!val("__confirm")) return (err.textContent = "Tick the confirmation box.");
    const rec = { type: id, ref: c.ref, date, fields, items, notes };
    if (id === "event") {
      const vn = reg("venue").find((x) => x.name === fields.venue), lim = vn && vn.fire && Number(vn.fire[fields.layout]);
      if (lim && Number(fields.guests) > lim) {
        if (items.capacity === "pass") return (err.textContent = `${fields.guests} is over the fire limit of ${lim} for ${fields.venue} (${fields.layout}). Reduce numbers or mark "Numbers within limit" as Fail.`);
        rec.overCapacity = { limit: lim };
      }
    }
    if (id === "weekly_alarm") { const w = rotaWeek(rotaIndex(date)); if (w.i >= 0) rec.rota = { wc: w.wc, plannedDay: w.day, plannedMarshal: w.marshal }; }
    if (past) Object.assign(rec, { imported: true, source: val("__source"), sourceRef: val("__sourceRef"), doneBy: val("__doneBy") });
    try {
      $("#ck-save", m).disabled = true;
      if (past) {
        const sfi = $("[data-k=__scanfile]", m);
        if (sfi && sfi.files[0]) {
          err.textContent = "Uploading scan…";
          const file = await upload("scans", sfi.files[0]);
          rec.scanId = await add("registers", { kind: "scan", title: `${c.name} — ${sfi.files[0].name}`, checkType: id, period: date.slice(0, 7), file });
          rec.scanFile = file;
        } else if (val("__scan")) { const sx = S.data.registers.find((x) => x.id === val("__scan")); rec.scanId = sx.id; rec.scanFile = sx.file || null; }
      }
      const rid = await add("records", rec);
      if (val("__mkact") && !past) {
        for (const [k, l] of c.items.filter(([k]) => items[k] === "fail")) {
          await add("actions", { ref: nextRef("C"), title: `${c.short}: ${l} — failed`, detail: notes, category: "Other", priority: "High", owner: "", due: addDays(today(), 7),
            status: "Not started", source: `${c.ref} on ${fds(date)}`, recordId: rid, history: [{ at: Date.now(), by: S.user.name, status: "Not started", note: "Raised from a failed check" }] });
        }
      }
      m.close(); toast("Saved under " + S.user.name);
    } catch (e) { $("#ck-save", m).disabled = false; err.textContent = "Could not save: " + e.message; }
  };
}
function nextRef(prefix) {
  const n = S.data.actions.map((a) => String(a.ref || "")).filter((r) => r.startsWith(prefix)).map((r) => parseInt(r.slice(prefix.length), 10) || 0);
  return prefix + (Math.max(0, ...n) + 1);
}

/* ============================================================ LOGBOOK */
VIEWS.log = () => {
  const f = S.f.log || (S.f.log = { type: "", month: "", q: "" });
  const months = Array.from(new Set(S.data.records.map((r) => (r.date || "").slice(0, 7)))).sort().reverse();
  let rows = S.data.records.filter((r) => !r.correctionOf).slice();
  if (f.type) rows = rows.filter((r) => r.type === f.type);
  if (f.month) rows = rows.filter((r) => (r.date || "").startsWith(f.month));
  if (f.q) { const q = f.q.toLowerCase(); rows = rows.filter((r) => JSON.stringify([r.byName, r.doneBy, r.notes, r.fields, r.source, r.sourceRef]).toLowerCase().includes(q)); }
  rows.sort((a, b) => natRef(b.date, a.date) || ms(b.createdAt) - ms(a.createdAt));
  return `<h2>Fire safety <span class="fl">logbook</span></h2>
  <p class="lead">Every check, test, drill and alarm event. Records cannot be edited or deleted — a mistake is put right with a correction, which keeps the original.</p>
  <div class="row" style="margin-bottom:10px">
    <select id="lf-type" style="width:auto"><option value="">All checks</option>${HF_CHECKS.map((c) => `<option value="${c.id}" ${f.type === c.id ? "selected" : ""}>${h(c.name)}</option>`).join("")}</select>
    <select id="lf-month" style="width:auto"><option value="">All months</option>${months.map((mo) => `<option ${f.month === mo ? "selected" : ""} value="${mo}">${MON[+mo.slice(5) - 1]} ${mo.slice(0, 4)}</option>`).join("")}</select>
    <input id="lf-q" placeholder="Search name, note, call point…" value="${h(f.q)}" style="width:240px">
    <span class="muted">${rows.length} record${rows.length === 1 ? "" : "s"}</span>
  </div>
  <div class="tw"><table><tr><th>Date</th><th>Check</th><th>Detail</th><th>Result</th><th>Done by</th><th>Saved</th></tr>
  ${rows.map((r) => { const c = CHECK[r.type] || { name: r.type }; const corr = S.data.records.find((x) => x.correctionOf === r.id);
    const fl = r.fields || {};
    const det = r.type === "weekly_alarm" ? `Call point ${h(fl.callpoint)} · zone ${h(fl.zone)} · ${h(fl.time)}` : r.type === "drill" ? `${h(fl.shift)} · ${h(fl.evac)} min · ${h(fl.staff)} staff` : r.type === "alarm_event" ? `${h(fl.kind)} · ${h(fl.zone)}` : r.type === "contractor" ? `${h(fl.contractor)} · ${h(fl.jobref)}` : h((r.notes || "").slice(0, 70));
    const late = !r.imported && daysBetween(r.date, ymd(new Date(ms(r.createdAt)))) > 0;
    return `<tr data-id="${r.id}" style="cursor:pointer"><td><b>${fds(r.date)}</b></td><td>${h(c.name)}${r.imported ? `<span class="imp">PAST RECORD</span>` : ""}${corr ? `<span class="imp" style="background:var(--ambbg);color:var(--amber)">CORRECTED</span>` : ""}</td>
      <td>${det}</td><td>${resultOf(effective(r)).includes("fail") ? pill(resultOf(effective(r))) : h(resultOf(effective(r)))}</td><td>${h(r.imported ? r.doneBy : r.byName)}</td>
      <td class="muted">${fdt(r.createdAt)}${late ? " (late)" : ""}${r.imported ? `<br>by ${h(r.byName)} from ${h(r.source)}` : ""}</td></tr>`; }).join("") || `<tr><td colspan="6" class="muted">No records.</td></tr>`}
  </table></div>`;
};
BIND.log = (v) => {
  const f = S.f.log;
  $("#lf-type", v).onchange = (e) => { f.type = e.target.value; render(); };
  $("#lf-month", v).onchange = (e) => { f.month = e.target.value; render(); };
  $("#lf-q", v).onchange = (e) => { f.q = e.target.value; render(); };
  $$("tr[data-id]", v).forEach((tr) => (tr.onclick = () => viewRecord(tr.dataset.id)));
};
function recordHTML(r) {
  const c = CHECK[r.type] || { name: r.type, fields: [], items: [] };
  return `<table>
    <tr><td style="width:38%"><b>Date of check</b></td><td>${fd(r.date)}</td></tr>
    <tr><td><b>Done by</b></td><td>${h(r.imported ? r.doneBy : r.byName)}</td></tr>
    <tr><td><b>Saved</b></td><td>${fdt(r.createdAt)} by ${h(r.byName)}</td></tr>
    ${r.imported ? `<tr><td><b>Source</b></td><td>${h(r.source)} — ${h(r.sourceRef)}</td></tr>` : ""}
    ${r.rota ? `<tr><td><b>Rota</b></td><td>Planned ${fds(r.rota.plannedDay)} · ${h(r.rota.plannedMarshal)}</td></tr>` : ""}
    ${c.fields.map(([k, l]) => `<tr><td><b>${h(l)}</b></td><td>${h((r.fields || {})[k])}</td></tr>`).join("")}
    ${c.items.map(([k, l, must]) => `<tr><td>${must ? "★ " : ""}${h(l)}</td><td>${pill({ pass: "Pass", fail: "Fail", na: "N/A" }[(r.items || {})[k]] || "—")}</td></tr>`).join("")}
    <tr><td><b>Notes</b></td><td>${h(r.notes)}</td></tr></table>`;
}
function viewRecord(id) {
  const r = S.data.records.find((x) => x.id === id); if (!r) return;
  const corr = S.data.records.filter((x) => x.correctionOf === id);
  const m = modal(`<h3>${h((CHECK[r.type] || {}).name || r.type)}${r.imported ? ' <span class="imp">PAST RECORD</span>' : ""}</h3>${recordHTML(r)}
    ${corr.map((c) => `<div class="note"><b>Correction</b> saved ${fdt(c.createdAt)} by ${h(c.byName)}:<br>${h(c.notes)}</div>`).join("")}
    ${r.scanFile ? `<p><a href="#" id="scan-open">📎 View the scanned testing sheet</a></p>` : ""}
    <div class="row" style="margin-top:12px"><button class="btn ghost" id="corr">Add a correction</button><button class="btn" data-close>Close</button></div>`);
  const so = $("#scan-open", m); if (so) so.onclick = (e) => { e.preventDefault(); openFile(r.scanFile); };
  $("#corr", m).onclick = () => {
    m.close();
    const m2 = modal(`<h3>Correction</h3><p class="muted">The original record stays as it is. Explain what was wrong and what is correct.</p>
      <textarea id="cn"></textarea><div class="row" style="margin-top:10px"><button class="btn red" id="cs">Save correction</button><button class="btn ghost" data-close>Cancel</button></div>`);
    $("#cs", m2).onclick = async () => {
      const t = $("#cn", m2).value.trim(); if (!t) return;
      await add("records", { type: r.type, date: r.date, correctionOf: r.id, notes: t, fields: r.fields || {}, items: r.items || {} });
      m2.close(); toast("Correction saved");
    };
  };
}

/* ============================================================ WEEKLY TESTS (rota) */
VIEWS.rota = () => {
  const ci = Math.max(0, rotaIndex(today()));
  const from = Math.max(0, ci - 6), to = ci + 20;
  const weeks = []; for (let i = from; i <= to; i++) weeks.push(rotaWeek(i));
  const pre = recs("weekly_alarm").filter((r) => r.date < rotaStart()).sort((a, b) => natRef(b.date, a.date));
  const ms4 = marshals();
  return `<h2>Weekly fire alarm <span class="fl">tests</span></h2>
  <p class="lead">One call point each week (BS 5839-1). The day rotates Monday → Tuesday → Wednesday and the marshal rotates each week. If the planned marshal is away, another marshal does the test under their own name.</p>
  <div class="grid g4" style="margin-bottom:12px">${ms4.map((n) => { const mine = recs("weekly_alarm").filter((r) => (r.imported ? r.doneBy : r.byName) === n);
    return `<div class="card tile"><div class="l">${h(n)}</div><div class="n" style="font-size:24px">${mine.length}</div><div class="muted">tests recorded · last ${mine.length ? fds(mine.sort((a, b) => natRef(b.date, a.date))[0].date) : "—"}</div></div>`; }).join("")}</div>
  <div class="tw"><table><tr><th>Week commencing</th><th>Planned day</th><th>Planned marshal</th><th>Status</th><th>Actual test</th><th>Done by</th></tr>
  ${weeks.map((w) => { const s = weekStatus(w); const r = s.rec; const fl = (r && r.fields) || {};
    return `<tr style="${w.i === ci ? "background:#fff7f5" : ""}"><td>${fds(w.wc)}${w.i === ci ? " <b style='color:var(--red)'>this week</b>" : ""}</td><td>${h(w.dayName)} ${fds(w.day)}</td><td>${h(w.marshal)}</td><td>${pill(s.st)}</td>
    <td>${r ? `${fd(r.date)} ${h(fl.time || "")} · CP ${h(fl.callpoint || "")}` : (s.st === "Due" || s.st === "Overdue") ? `<button class="btn red sm" data-rec="weekly_alarm">Record</button>` : ""}</td><td>${r ? h(r.imported ? r.doneBy : r.byName) : ""}</td></tr>`; }).join("")}
  </table></div>
  <h3>Before the rota started (${fds(rotaStart())})</h3>
  ${pre.length ? `<div class="tw"><table><tr><th>Date</th><th>Call point</th><th>Done by</th><th>Source</th></tr>${pre.map((r) => `<tr><td>${fd(r.date)}</td><td>${h((r.fields || {}).callpoint)}</td><td>${h(r.imported ? r.doneBy : r.byName)}</td><td>${r.imported ? `<span class="imp">PAST RECORD</span> ${h(r.source)} — ${h(r.sourceRef)}` : "Recorded in HosFIRE"}</td></tr>`).join("")}</table></div>`
    : `<p class="muted">None entered. Tests carried out before the rota started can be entered from the panel event log or Saeker by a fire safety manager (Record a check → Enter a past record from a source).</p>`}`;
};
BIND.rota = bindRec;


/* ============================================================ BACK-RECORDS (Feb 2026 → rota start) */
const BACK_WEEKLY = ["weekly_alarm", "el_weekly", "doors_weekly", "kitchen", "spa"];
const BACK_MONTHLY = ["el_monthly", "doors_monthly", "extinguishers", "co_alarm", "walkround"];
function backWeeks() { const out = []; for (let wc = mondayOf(HF_BACKFILL_FROM); wc < rotaStart() && wc <= today(); wc = addDays(wc, 7)) out.push(wc); return out; }
function backMonths() { const out = []; for (let m = HF_BACKFILL_FROM.slice(0, 8) + "01"; m < rotaStart() && m <= today(); m = addMonths(m, 1)) out.push(m); return out; }
const inRange = (type, a, b) => recs(type).filter((r) => r.date >= a && r.date <= b);
VIEWS.back = () => {
  const W = backWeeks(), M = backMonths();
  const cell = (type, a, b) => { const r = inRange(type, a, b); return r.length ? `<td style="background:var(--okbg)"><b style="color:var(--ok)">✓ ${fds(r[0].date).replace(/ \d{4}$/, "")}${r[0].scanFile ? " 📎" : ""}</b><br><span class="muted">${h(r[0].doneBy || r[0].byName)}</span></td>`
    : `<td>${isAdmin() ? `<button class="btn sm ghost" data-bf="${type}" data-a="${a}" data-b="${b}">Enter</button>` : `<span class="muted">—</span>`}</td>`; };
  const doneW = W.filter((wc) => inRange("weekly_alarm", wc, addDays(wc, 6)).length).length;
  return `<h2>Back-records <span class="fl">February to October 2026</span></h2>
  <p class="lead">Every week and month from ${fd(HF_BACKFILL_FROM)} until the rota starts on ${fds(rotaStart())}. A slot turns green only when a record is entered from evidence — a scanned testing sheet (📎) or Saeker — so the inspector can see exactly what is evidenced.</p>
  <div class="grid g4" style="margin-bottom:12px">
    <div class="card tile ${doneW === W.length ? "g" : "a"}"><div class="n">${doneW} / ${W.length}</div><div class="l">Weekly alarm tests entered</div></div>
    <div class="card tile"><div class="n">${S.data.records.filter((r) => r.imported && r.date < rotaStart()).length}</div><div class="l">Back-records entered in total</div></div>
  </div>
  ${isAdmin() ? `<div class="card" style="margin-bottom:14px"><h3 style="margin-top:0">Fastest way: import the Saeker export</h3>
    <p class="muted">Export the completed tasks from Saeker as a CSV file (Feb 2026 to date) and load it here. You match each Saeker task name to a HosFIRE check, then every completed task becomes a back-record with its Saeker reference. Nothing is created for weeks Saeker does not show.</p>
    <input type="file" id="sk-file" accept=".csv,text/csv"><div id="sk-map"></div></div>
  <div class="card" style="margin-bottom:14px"><h3 style="margin-top:0">Scanned testing sheets</h3>
    <p class="muted">Upload each scanned sheet with the check and month it covers. Then click "Enter" in the grid below and pick the scan: every entry made from it links back to the sheet, and the inspector pack lists it as the source.</p>
    <div class="f2"><div><label>Check on the sheet</label><select id="sc-type"><option value="">Several / mixed</option>${HF_CHECKS.map((c) => `<option value="${c.id}">${h(c.name)}</option>`).join("")}</select></div>
    <div><label>Month covered</label><input type="month" id="sc-month" min="2026-02" max="${today().slice(0, 7)}"></div></div>
    <label>Scanned files (PDF or photos — you can choose several)</label><input type="file" id="sc-files" multiple accept="image/*,.pdf">
    <button class="btn red" id="sc-up" style="margin-top:8px">Upload scans</button> <span class="muted" id="sc-msg"></span>
    ${reg("scan").length ? `<div class="tw" style="margin-top:10px"><table><tr><th>Scan</th><th>Check</th><th>Month</th><th>Entries made from it</th><th></th></tr>
    ${reg("scan").sort((a, b) => natRef(a.period, b.period)).map((x) => { const n = S.data.records.filter((r) => r.scanId === x.id).length;
      return `<tr><td>${h(x.title)}</td><td>${h((CHECK[x.checkType] || {}).name || "Several")}</td><td>${x.period ? MON[+x.period.slice(5) - 1] + " " + x.period.slice(0, 4) : ""}</td><td>${n ? n : pill("None yet")}</td><td>${x.file ? `<a href="#" data-scan="${x.id}">View</a>` : ""}</td></tr>`; }).join("")}</table></div>` : ""}
  </div>
  <div class="card" style="margin-bottom:14px"><h3 style="margin-top:0">Import transcribed paper sheets</h3>
    <p class="muted">For a batch of scanned sheets that has been typed up into a HosFIRE paper-sheets file (.json). Choose the .json file <b>and</b> all the single-page PDFs together. Every sheet is uploaded as a scan; a past record is created only for the rows you tick. Rows with an overwritten date or no name are left unticked — the person who did the check confirms the date and name before you tick them.</p>
    <input type="file" id="pi-files" multiple accept=".json,application/json,.pdf,application/pdf"><div id="pi-box"></div></div>` : ""}
  <h3>Weekly checks</h3>
  <div class="tw"><table><tr><th>Week commencing</th>${BACK_WEEKLY.map((t) => `<th>${h(CHECK[t].short)}</th>`).join("")}</tr>
  ${W.map((wc) => `<tr><td><b>${fds(wc)}</b></td>${BACK_WEEKLY.map((t) => cell(t, wc, addDays(wc, 6))).join("")}</tr>`).join("")}</table></div>
  <h3>Monthly checks</h3>
  <div class="tw"><table><tr><th>Month</th>${BACK_MONTHLY.map((t) => `<th>${h(CHECK[t].short)}</th>`).join("")}</tr>
  ${M.map((m) => `<tr><td><b>${MON[+m.slice(5, 7) - 1]} ${m.slice(0, 4)}</b></td>${BACK_MONTHLY.map((t) => cell(t, m, addDays(addMonths(m, 1), -1))).join("")}</tr>`).join("")}</table></div>`;
};
/* Import a typed-up batch of paper sheets (hosfire-paper-sheets JSON + one PDF per sheet) */
function bindPaperImport(v) {
  const inp = $("#pi-files", v), box = $("#pi-box", v); if (!inp) return;
  inp.onchange = async () => {
    const files = Array.from(inp.files), jf = files.find((f) => /\.json$/i.test(f.name));
    if (!jf) { box.innerHTML = `<p class="err">Include the .json file with the PDFs.</p>`; return; }
    let man; try { man = JSON.parse(await jf.text()); } catch (e) { box.innerHTML = `<p class="err">The .json file could not be read.</p>`; return; }
    if (man.kind !== "hosfire-paper-sheets" || !Array.isArray(man.entries)) { box.innerHTML = `<p class="err">This is not a HosFIRE paper-sheets file.</p>`; return; }
    S.hold = true;
    const pdf = {}; files.forEach((f) => (pdf[f.name] = f));
    const E = man.entries.map((e, i) => {
      const scan = reg("scan").find((x) => x.sourceFile === e.file);
      const rec = S.data.records.find((r) => r.imported && r.sourceRef === e.sourceRef);
      return { ...e, i, f: pdf[e.file], scan, rec };
    });
    const missing = E.filter((e) => !e.f && !e.scan).length;
    box.innerHTML = `<p class="muted">${E.length} sheets in ${h(jf.name)} · ${E.filter((e) => e.ready).length} ready to import · ${E.filter((e) => e.type && !e.ready).length} need a date or name confirmed · ${E.filter((e) => !e.type).length} scan only${missing ? ` · <b style="color:var(--red)">${missing} PDF${missing === 1 ? "" : "s"} not chosen</b>` : ""}</p>
    <div class="tw"><table><tr><th>Import</th><th>Sheet</th><th>Check</th><th>Date on sheet</th><th>Date</th><th>Done by</th><th>Points to check</th></tr>
    ${E.map((e) => `<tr ${e.rec ? 'style="opacity:.55"' : ""}><td>${!e.type ? "Scan only" : e.rec ? pill("Done") : `<input type="checkbox" data-pp="${e.i}" style="width:auto" ${e.ready ? "checked" : ""}>`}</td>
      <td>${h(e.sourceRef)}${e.f ? ` <a href="#" data-ppv="${e.i}">view</a>` : e.scan ? " (held)" : ' <span style="color:var(--red)">PDF missing</span>'}</td>
      <td>${h(e.type ? CHECK[e.type].short : e.title)}${e.fields && e.fields.callpoint ? `<br><span class="muted">${h(e.fields.callpoint)}</span>` : ""}</td>
      <td>${h(e.dateRead)}</td>
      <td>${e.type && !e.rec ? `<input type="date" data-ppd="${e.i}" value="${h(e.date || "")}" max="${addDays(today(), -1)}" style="min-width:130px">` : fds(e.date || "") || "—"}</td>
      <td>${e.type && !e.rec ? `<input data-ppn="${e.i}" value="${h(e.doneBy || "")}" placeholder="${e.signed ? "Signed — name not printed" : "Not signed"}" style="min-width:130px">` : h(e.doneBy || (e.rec && e.rec.doneBy) || "—")}</td>
      <td style="font-size:12px">${e.flags.length ? e.flags.map((x) => `• ${h(x)}`).join("<br>") : '<span class="muted">Clear, named and signed</span>'}</td></tr>`).join("")}</table></div>
    <label class="row" style="text-transform:none;font-size:14px;color:var(--ink);margin-top:10px"><input type="checkbox" id="pi-ok" style="width:auto">
      I have compared each ticked row with its scan. Any date or name not clear on the sheet has been confirmed by the person who did the check.</label>
    <button class="btn ghost sm" id="pi-all" style="margin-top:8px">Tick all rows</button> <button class="btn ghost sm" id="pi-none" style="margin-top:8px">Untick all</button><br>
    <button class="btn red" id="pi-go" style="margin-top:8px">Upload scans and create ticked records</button> <button class="btn ghost" id="pi-x">Cancel</button> <span class="muted" id="pi-msg"></span>`;
    $$("[data-ppv]", box).forEach((a) => (a.onclick = (ev) => { ev.preventDefault(); window.open(URL.createObjectURL(E[+a.dataset.ppv].f), "_blank"); }));
    $("#pi-all", box).onclick = () => $$("[data-pp]", box).forEach((c) => (c.checked = true));
    $("#pi-none", box).onclick = () => $$("[data-pp]", box).forEach((c) => (c.checked = false));
    $("#pi-x", box).onclick = () => { S.hold = false; inp.value = ""; render(); };
    $("#pi-go", box).onclick = async () => {
      const msg = $("#pi-msg", box);
      const pick = E.filter((e) => e.type && !e.rec && $(`[data-pp="${e.i}"]`, box) && $(`[data-pp="${e.i}"]`, box).checked);
      for (const e of pick) {
        e.useDate = $(`[data-ppd="${e.i}"]`, box).value; e.useBy = $(`[data-ppn="${e.i}"]`, box).value.trim();
        if (!e.useDate || e.useDate >= today()) { msg.textContent = `${e.sourceRef}: enter a past date, or untick it.`; return; }
        if (!e.useBy) { msg.textContent = `${e.sourceRef}: enter who did the check, or untick it.`; return; }
      }
      if (pick.length && !$("#pi-ok", box).checked) { msg.textContent = "Tick the confirmation box."; return; }
      $("#pi-go", box).disabled = true; let ns = 0, nr = 0;
      try {
        for (const e of E) {
          if (!e.scan && e.f) {
            msg.textContent = `Uploading scan ${ns + 1}…`;
            const file = S.live ? await upload("scans", e.f) : null;
            const sid = await add("registers", { kind: "scan", title: `${e.title} — ${e.sourceRef} (sheet date ${e.dateRead})`, checkType: e.type || "", period: (e.date || "2026-08").slice(0, 7),
              file, sourceFile: e.file, flags: e.flags || [] });
            e.scan = { id: sid, file }; ns++;
          }
        }
        for (const e of pick) {
          if (!e.scan) continue;
          const extra = [];
          if (!e.dateClear || e.useDate !== e.date) extra.push(`Date ${fds(e.useDate)} confirmed on import by ${S.user.name}; the sheet reads "${e.dateRead}".`);
          if (e.useBy !== (e.doneBy || "")) extra.push(`Name "${e.useBy}" confirmed on import by ${S.user.name}; ${e.doneBy ? `the sheet reads "${e.doneBy}"` : e.signed ? "the sheet is signed but no name is printed" : "the sheet has no name or signature"}.`);
          await add("records", { type: e.type, ref: CHECK[e.type].ref, date: e.useDate, fields: e.fields || {}, items: e.items || {}, notes: [e.notes, ...extra].join(" "),
            imported: true, source: man.source || HF_SOURCES.find((x) => /paper/i.test(x)), sourceRef: e.sourceRef, doneBy: e.useBy, scanId: e.scan.id, scanFile: e.scan.file || null });
          nr++; msg.textContent = `Created ${nr} of ${pick.length} records…`;
        }
        audit(`Paper sheets imported from ${jf.name}: ${ns} scan(s) uploaded, ${nr} past record(s) created`);
        S.hold = false; inp.value = ""; render(); toast(`${ns} scans uploaded · ${nr} records created`);
      } catch (err) { $("#pi-go", box).disabled = false; msg.textContent = "Stopped: " + err.message + " — run it again; anything already done is skipped."; }
    };
  };
}
function parseCSV(text) {
  const rows = []; let row = [], f = "", q = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (q) { if (c === '"') { if (text[i + 1] === '"') { f += '"'; i++; } else q = false; } else f += c; }
    else if (c === '"') q = true; else if (c === ",") { row.push(f); f = ""; }
    else if (c === "\n" || c === "\r") { if (c === "\r" && text[i + 1] === "\n") i++; row.push(f); rows.push(row); row = []; f = ""; }
    else f += c;
  }
  if (f || row.length) { row.push(f); rows.push(row); }
  return rows.filter((r) => r.some((x) => x.trim()));
}
function parseDateTime(s) {
  s = String(s || "").trim(); let m, d = null, t = "";
  if ((m = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/))) d = `${m[1]}-${pad(m[2])}-${pad(m[3])}`;
  else if ((m = s.match(/^(\d{1,2})[\/.\-](\d{1,2})[\/.\-](\d{2,4})/))) d = `${m[3].length === 2 ? "20" + m[3] : m[3]}-${pad(m[2])}-${pad(m[1])}`;
  const tm = s.match(/(\d{1,2}):(\d{2})/); if (tm && d) t = `${pad(tm[1])}:${tm[2]}`;
  return d && parse(d) && !isNaN(parse(d)) ? { d, t } : null;
}
BIND.back = (v) => {
  $$("[data-bf]", v).forEach((b) => (b.onclick = () => openCheck(b.dataset.bf, { past: true, min: b.dataset.a, max: b.dataset.b })));
  $$("[data-scan]", v).forEach((a) => (a.onclick = (e) => { e.preventDefault(); openFile(S.data.registers.find((x) => x.id === a.dataset.scan).file); }));
  const up = $("#sc-up", v);
  if (up) up.onclick = async () => {
    const files = Array.from($("#sc-files", v).files), type = $("#sc-type", v).value, mo = $("#sc-month", v).value, msg = $("#sc-msg", v);
    if (!files.length || !mo) { msg.textContent = "Choose the month and at least one file."; return; }
    S.hold = true; let n = 0;
    try {
      for (const f of files) { msg.textContent = `Uploading ${n + 1} of ${files.length}…`; const file = await upload("scans", f);
        await add("registers", { kind: "scan", title: `${type ? CHECK[type].short : "Testing sheet"} ${MON[+mo.slice(5) - 1]} ${mo.slice(0, 4)} — ${f.name}`, checkType: type, period: mo, file }); n++; }
      audit(`Uploaded ${n} scanned testing sheet(s) for ${mo}`);
      S.hold = false; render(); toast(`${n} scan${n === 1 ? "" : "s"} uploaded`);
    } catch (e) { S.hold = false; render(); toast("Upload stopped: " + e.message); }
  };
  bindPaperImport(v);
  const fi = $("#sk-file", v); if (!fi) return;
  fi.onchange = async () => {
    const file = fi.files[0]; if (!file) return;
    const rows = parseCSV(await file.text()); if (rows.length < 2) { $("#sk-map", v).innerHTML = `<p class="err">No rows found in the file.</p>`; return; }
    const head = rows[0], data = rows.slice(1);
    const pick = (res) => { for (const re of res) { const i = head.findIndex((x) => re.test(x.trim())); if (i >= 0) return i; } return -2; };
    const G = { date: pick([/^(completed|done) ?(date|on|at)/i, /date/i, /^completed$/i]), task: pick([/^task( name| title)?$/i, /title|task name/i, /^(name|check)$/i, /task/i]),
      by: pick([/completed by|done by/i, /^(user|staff|assignee|by)$/i, /assign|user|staff/i]), ref: pick([/task ?id|^id$/i, /ref|number|no\.?$/i]), status: pick([/status|state/i]) };
    const colSel = (id, label, g, optional) => `<div><label>${label}</label><select id="${id}">${optional ? `<option value="-1">(none)</option>` : ""}${head.map((x, i) => `<option value="${i}" ${i === g ? "selected" : ""}>${h(x)}</option>`).join("")}</select></div>`;
    const box = $("#sk-map", v);
    box.innerHTML = `<p class="muted">${data.length} rows in ${h(file.name)}. Choose the columns:</p>
      <div class="f2">${colSel("sk-date", "Date completed", G.date)}${colSel("sk-task", "Task name", G.task)}
      ${colSel("sk-by", "Completed by", G.by)}${colSel("sk-ref", "Saeker task ID / reference", G.ref, true)}
      ${colSel("sk-status", "Status column (optional)", G.status, true)}<div><label>Status value meaning completed</label><input id="sk-done" value="Completed"></div></div>
      <button class="btn" id="sk-next" style="margin-top:10px">Next: match task names</button><div id="sk-tasks"></div>`;
    $("#sk-next", box).onclick = () => {
      const ci = (id) => +$("#" + id, box).value;
      const [cD, cT, cB, cR, cS] = ["sk-date", "sk-task", "sk-by", "sk-ref", "sk-status"].map(ci), doneVal = $("#sk-done", box).value.trim().toLowerCase();
      const ok = data.filter((r) => cS < 0 || String(r[cS] || "").trim().toLowerCase() === doneVal);
      const names = Array.from(new Set(ok.map((r) => String(r[cT] || "").trim()).filter(Boolean))).sort();
      const auto = (n) => { const x = n.toLowerCase();
        if (/alarm|call ?point|mcp/.test(x) && !/event|false/.test(x)) return "weekly_alarm"; if (/emergency light|e\.?l\.?\b/.test(x)) return /month/.test(x) ? "el_monthly" : "el_weekly";
        if (/door/.test(x)) return /month/.test(x) ? "doors_monthly" : "doors_weekly"; if (/extinguish/.test(x)) return "extinguishers"; if (/extract|filter|kitchen|ansul/.test(x)) return "kitchen";
        if (/lint|dryer|laundry/.test(x)) return "laundry"; if (/spa|sauna|pool/.test(x)) return "spa"; if (/\bco\b|carbon|gas/.test(x)) return "co_alarm"; if (/drill|evacuat/.test(x)) return "drill";
        if (/walk|audit|inspection/.test(x)) return "walkround"; if (/daily|exit|route/.test(x)) return "daily"; return ""; };
      $("#sk-tasks", box).innerHTML = `<p class="muted">${ok.length} completed rows, ${names.length} different task names. Match each to a HosFIRE check, or leave as "Ignore".</p>
        <div class="tw"><table><tr><th>Saeker task name</th><th>Rows</th><th>HosFIRE check</th></tr>${names.map((n, i) => `<tr><td>${h(n)}</td><td>${ok.filter((r) => String(r[cT]).trim() === n).length}</td>
        <td><select data-tn="${i}"><option value="">Ignore</option>${HF_CHECKS.map((c) => `<option value="${c.id}" ${auto(n) === c.id ? "selected" : ""}>${h(c.name)}</option>`).join("")}</select></td></tr>`).join("")}</table></div>
        <label class="row" style="text-transform:none;font-size:14px;color:var(--ink)"><input type="checkbox" id="sk-conf" style="width:auto"> I confirm this file is an export from Saeker and has not been edited.</label>
        <button class="btn red" id="sk-go" style="margin-top:8px">Import</button> <span class="muted" id="sk-msg"></span>`;
      $("#sk-go", box).onclick = async () => {
        const msg = $("#sk-msg", box); if (!$("#sk-conf", box).checked) { msg.textContent = "Tick the confirmation box."; return; }
        const map = {}; $$("[data-tn]", box).forEach((s) => { if (s.value) map[names[+s.dataset.tn]] = s.value; });
        let n = 0, skip = 0, bad = 0; $("#sk-go", box).disabled = true; S.hold = true;
        for (let i = 0; i < data.length; i++) {
          const r = data[i]; if (!ok.includes(r)) continue;
          const type = map[String(r[cT] || "").trim()]; if (!type) continue;
          const dt = parseDateTime(r[cD]); if (!dt || dt.d >= today()) { bad++; continue; }
          const sref = `${file.name} row ${i + 2}${cR >= 0 && r[cR] ? " · Saeker " + String(r[cR]).trim() : ""}`;
          if (S.data.records.some((x) => x.type === type && x.date === dt.d && x.sourceRef === sref)) { skip++; continue; }
          await add("records", { type, ref: CHECK[type].ref, date: dt.d, fields: dt.t ? { time: dt.t } : {}, items: {}, imported: true, source: "Saeker task history",
            sourceRef: sref, doneBy: String(r[cB] || "").trim(), saekerTask: String(r[cT]).trim(),
            notes: `Saeker shows task "${String(r[cT]).trim()}" completed. Individual check items were not recorded in Saeker.` });
          n++; if (n % 20 === 0) msg.textContent = `Imported ${n}…`;
        }
        audit(`Saeker import from ${file.name}: ${n} back-records${skip ? `, ${skip} already there` : ""}${bad ? `, ${bad} rows with no usable date` : ""}`);
        S.hold = false; render();
        const done = `Imported ${n} back-records from Saeker${skip ? `, ${skip} already there` : ""}${bad ? `, ${bad} rows skipped (no usable date)` : ""}.`;
        modal(`<h3>Saeker import finished</h3><p>${h(done)}</p><button class="btn" data-close>OK</button>`);
      };
    };
  };
};

/* ============================================================ ACTIONS */
VIEWS.actions = () => {
  const f = S.f.act || (S.f.act = { cat: "", st: "open", q: "" });
  let rows = S.data.actions.slice();
  if (f.cat) rows = rows.filter((a) => a.category === f.cat);
  if (f.pri) rows = rows.filter((a) => a.priority === f.pri);
  if (f.st === "open") rows = rows.filter((a) => a.status !== "Completed"); else if (f.st === "overdue") rows = rows.filter((a) => a.status !== "Completed" && a.due && a.due < today()); else if (f.st) rows = rows.filter((a) => a.status === f.st);
  if (f.q) { const q = f.q.toLowerCase(); rows = rows.filter((a) => JSON.stringify([a.ref, a.title, a.detail, a.owner, a.notes]).toLowerCase().includes(q)); }
  const pr = { High: 0, Medium: 1, Low: 2 }, so = { "Not started": 0, "In progress": 1, "Completed": 2 };
  rows.sort((a, b) => (so[a.status] - so[b.status]) || (pr[a.priority] - pr[b.priority]) || natRef(a.ref, b.ref));
  const scope = f.cat ? S.data.actions.filter((a) => a.category === f.cat) : S.data.actions;
  const cnt = (s) => scope.filter((a) => a.status === s).length;
  const overdue = scope.filter((a) => a.status !== "Completed" && a.due && a.due < today()).length, dueWk = scope.filter((a) => a.status !== "Completed" && a.due && a.due >= today() && a.due <= addDays(today(), 7)).length;
  const catPc = (c) => { const L = S.data.actions.filter((a) => a.category === c); return L.length ? Math.round(L.reduce((t, a) => t + progressOf(a), 0) / L.length) : 0; };
  return `<h2>Action <span class="fl">tracker</span></h2>
  <p class="lead">Every fire safety action in one line: FRA actions A1–A19, Leader Systems work, emergency lighting, gas appliances and anything raised from a failed check. Change the status in the line; each change is logged with your name.</p>
  <div class="grid g5" style="margin-bottom:12px">
    <div class="card tile ctile ${f.st === "" ? "on" : ""}" data-ast=""><div class="n">${scope.length ? Math.round(scope.reduce((t, a) => t + progressOf(a), 0) / scope.length) : 0}%</div><div class="l">${f.cat ? h(f.cat) + " progress" : "Overall progress"} — show all ${scope.length}</div><div class="fx-bar"><i style="width:${scope.length ? Math.round(scope.reduce((t, a) => t + progressOf(a), 0) / scope.length) : 0}%"></i></div></div>
    <div class="card tile r ctile ${f.st === "Not started" ? "on" : ""}" data-ast="Not started"><div class="n">${cnt("Not started")}</div><div class="l">Not started</div></div>
    <div class="card tile a ctile ${f.st === "In progress" ? "on" : ""}" data-ast="In progress"><div class="n">${cnt("In progress")}</div><div class="l">In progress</div></div>
    <div class="card tile g ctile ${f.st === "Completed" ? "on" : ""}" data-ast="Completed"><div class="n">${cnt("Completed")}</div><div class="l">Completed</div></div>
    <div class="card tile ${overdue ? "r" : "g"} ctile ${f.st === "overdue" ? "on" : ""}" data-ast="overdue"><div class="n">${overdue}</div><div class="l">Overdue${dueWk ? ` · ${dueWk} due in 7 days` : ""}</div></div>
  </div>
  <div class="catcards">${HF_ACTION_CATS.filter((c) => S.data.actions.some((a) => a.category === c)).map((c) => { const L = S.data.actions.filter((a) => a.category === c), dn = L.filter((a) => a.status === "Completed").length, ip = L.filter((a) => a.status === "In progress").length, pc = catPc(c);
    return `<button data-cat="${h(c)}" class="catcard ${f.cat === c ? "on" : ""}"><b>${h(c)}</b><span>${dn}/${L.length} done · ${ip} in progress</span><div class="fx-bar"><i style="width:${pc}%"></i></div><small>${pc}%</small></button>`; }).join("")}
    <button data-cat="" class="catcard ${!f.cat ? "on" : ""}"><b>All sections</b><span>${S.data.actions.filter((a) => a.status === "Completed").length}/${S.data.actions.length} done</span></button></div>
  <div class="row" style="margin-bottom:10px">
    <select id="af-st" style="width:auto">${[["open", "Open (not completed)"], ["", "All statuses"], ...HF_STATUS.map((s) => [s, s])].map(([v, l]) => `<option value="${v}" ${f.st === v ? "selected" : ""}>${l}</option>`).join("")}</select>
    <input id="af-q" placeholder="Search…" value="${h(f.q)}" style="width:220px">${f.pri ? `<span class="pill p-red">${h(f.pri)} priority only <a href="#" id="af-pri" style="color:inherit">✕</a></span>` : ""}<div class="grow"></div>
    <button class="btn red" id="a-new">+ Add action</button>
  </div>
  <div class="tw"><table><tr><th style="width:56px">Ref</th><th>Action</th><th>Category</th><th>Priority</th><th>Owner</th><th>Due</th><th style="width:150px">Status</th><th style="width:150px">Progress</th><th>Last update</th><th></th></tr>
  ${rows.map((a) => { const late = a.due && a.status !== "Completed" && a.due < today(); const last = (a.history || []).slice(-1)[0];
    const sc = HF_SOURCE_OF(a);
    return `<tr style="box-shadow:inset 4px 0 0 ${sc.color}"><td><b style="color:${sc.color}">${h(a.ref)}</b><div><span class="pill" style="background:${sc.color};color:#fff;font-size:10px">${h(sc.label)}</span></div></td><td><a href="#" data-edit="${a.id}" style="color:var(--navy);font-weight:700;text-decoration:none">${h(a.title)}</a>${(a.photos || []).length ? ` <span class="pill p-navy" title="Photos from HosFIRE Mobile">📷 ${a.photos.length}</span>` : ""}${a.notes ? `<div class="muted">${h(a.notes)}</div>` : ""}</td>
    <td class="muted">${h(a.category)}</td><td>${pill(a.priority)}</td><td>${h(a.owner)}</td><td style="${late ? "color:var(--red);font-weight:700" : ""}">${a.due ? fds(a.due) : ""}</td>
    <td><select data-st="${a.id}" style="padding:6px;font-weight:700;color:${a.status === "Completed" ? "var(--ok)" : a.status === "In progress" ? "var(--amber)" : "var(--red)"}">${HF_STATUS.map((s) => `<option ${a.status === s ? "selected" : ""}>${s}</option>`).join("")}</select></td>
    <td><div class="pct">${[0, 25, 50, 75, 100].map((n) => `<button data-pct="${a.id}" data-n="${n}" class="${progressOf(a) === n ? "on" : ""}" title="Set ${n}%">${n}</button>`).join("")}</div>
    <a href="#" data-edit="${a.id}" style="text-decoration:none;color:inherit">${progBar(progressOf(a), 80)}${typeof a.pct === "number" && a.pct !== null && a.status !== "Completed" ? `<span class="muted">set by hand</span>` : (a.steps || []).length ? `<span class="muted">${a.steps.filter((x) => x.done).length} of ${a.steps.length} steps</span>` : ""}</a></td>
    <td class="muted">${last ? `${fdt(last.at)}<br>${h(last.by)}` : ""}</td><td><button class="btn sm ${a.status === "Completed" ? "ghost" : ""}" data-upd="${a.id}">✏️ Update</button></td></tr>`; }).join("") || `<tr><td colspan="10" class="muted">No actions match.</td></tr>`}
  </table></div>`;
};
BIND.actions = (v) => {
  const f = S.f.act;
  $$("[data-cat]", v).forEach((b) => (b.onclick = () => { f.cat = b.dataset.cat; render(); }));
  $$("[data-ast]", v).forEach((b) => (b.onclick = () => { f.st = b.dataset.ast; f.pri = ""; render(); const t = $(".tw", v); if (t) t.scrollIntoView({ behavior: "smooth" }); }));
  $("#af-st", v).onchange = (e) => { f.st = e.target.value; render(); };
  $("#af-q", v).onchange = (e) => { f.q = e.target.value; render(); };
  const ap = $("#af-pri", v); if (ap) ap.onclick = (e) => { e.preventDefault(); f.pri = ""; render(); };
  $("#a-new", v).onclick = () => editAction(null);
  $$("[data-edit]", v).forEach((a) => (a.onclick = (e) => { e.preventDefault(); editAction(a.dataset.edit); }));
  $$("[data-upd]", v).forEach((b) => (b.onclick = () => editAction(b.dataset.upd)));
  $$("[data-pct]", v).forEach((b) => (b.onclick = async () => {
    const a = S.data.actions.find((x) => x.id === b.dataset.pct), n = +b.dataset.n;
    const status = n === 100 ? "Completed" : n === 0 ? (a.status === "Completed" ? "In progress" : a.status) : "In progress";
    const upd = { pct: n, status, history: (a.history || []).concat([{ at: Date.now(), by: S.user.name, status, note: `Progress set to ${n}%` }]) };
    if (status === "Completed" && a.status !== "Completed") upd.completedOn = today();
    await put("actions", a.id, upd); audit(`Action ${a.ref} progress → ${n}%`, a.ref); toast(`${a.ref}: ${n}%`);
  }));
  $$("[data-st]", v).forEach((s) => (s.onchange = () => {
    const a = S.data.actions.find((x) => x.id === s.dataset.st);
    const status = s.value;
    const m = modal(`<h3>${h(a.ref)} → ${h(status)}</h3><label>What has been done / evidence (optional)</label><textarea id="sn" placeholder="e.g. Leader job sheet T-09110 filed; photo uploaded to Documents"></textarea>
      <div class="row" style="margin-top:10px"><button class="btn red" id="ss">Save</button><button class="btn ghost" data-close>Cancel</button></div>`);
    m.onclose = render;
    $("#ss", m).onclick = async () => {
      const note = $("#sn", m).value.trim();
      const history = (a.history || []).concat([{ at: Date.now(), by: S.user.name, status, note }]);
      const upd = { status, history }; if (status === "Completed") upd.completedOn = today();
      if (note) upd.notes = note;
      await put("actions", a.id, upd); audit(`Action ${a.ref} status → ${status}${note ? ": " + note : ""}`, a.ref); m.close(); render(); toast("Updated");
    };
  }));
};
/* ============================================================ INSPECTION FOCUS */
function focusLists() {
  const ins = HF_HOTEL.inspection.date, open = (a) => a.status !== "Completed";
  const isBefore = (a) => ["Inspection", "Records"].includes(a.category) || (a.due && a.due <= ins);
  const before = S.data.actions.filter((a) => isBefore(a) && (open(a) || (a.completedOn || "") >= addDays(ins, -14)));
  const high = S.data.actions.filter((a) => open(a) && !isBefore(a) && a.priority === "High");
  return { before, high };
}
VIEWS.focus = () => {
  const ins = HF_HOTEL.inspection, { before, high } = focusLists();
  const at = parse(ins.date); const [hh, mm] = ins.time.split(":"); at.setHours(+hh, +mm, 0, 0);
  const hrs = Math.round((at - Date.now()) / 36e5), when = hrs > 48 ? `in ${Math.round(hrs / 24)} days` : hrs > 0 ? `in ${hrs} hour${hrs === 1 ? "" : "s"}` : "today";
  const done = before.filter((a) => a.status === "Completed").length, pc = before.length ? Math.round((done / before.length) * 100) : 100;
  const ord = (a, b) => (a.status === "Completed") - (b.status === "Completed") || natRef(a.due || "9999", b.due || "9999") || ({ High: 0, Medium: 1, Low: 2 }[a.priority] - { High: 0, Medium: 1, Low: 2 }[b.priority]) || natRef(a.ref, b.ref);
  const late = (a) => a.status !== "Completed" && a.due && a.due < today();
  const row = (a) => { const last = (a.history || []).filter((x) => x.note && !/starting data/i.test(x.note)).slice(-1)[0];
    return `<tr class="fx-row ${a.status === "Completed" ? "fx-done" : ""}" data-edit="${a.id}" title="Open this job">
      <td style="width:34px;font-size:18px;text-align:center">${a.status === "Completed" ? "✅" : a.status === "In progress" ? "🟠" : "⭕"}</td>
      <td><b>${h(a.ref)}</b> ${h(a.title)}${a.notes ? `<div class="muted" style="font-size:12px">${h(a.notes)}</div>` : ""}${last && last.note ? `<div style="font-size:12px;color:var(--navy)">Latest: ${h(last.note)} <span class="muted">(${h(last.by || "")}${last.at ? ", " + fdt(last.at) : ""})</span></div>` : ""}</td>
      <td>${h(a.owner || "—")}</td><td>${a.due ? `<span style="${late(a) ? "color:var(--red);font-weight:800" : ""}">${fds(a.due)}${late(a) ? " · late" : ""}</span>` : '<span class="muted">—</span>'}</td>
      <td>${pill(a.priority)}</td><td>${pill(a.status)}<div class="muted" style="font-size:11px">${progressOf(a)}%</div></td></tr>`; };
  const tbl = (L) => `<div class="tw"><table><tr><th></th><th>Job</th><th>Owner</th><th>Due</th><th>Priority</th><th>Status</th></tr>${L.sort(ord).map(row).join("") || `<tr><td colspan="6" class="muted">Nothing here.</td></tr>`}</table></div>`;
  // readiness checks (not jobs)
  const site = siteOf(), miss = [["assembly", "assembly point"], ["mainPanel", "main panel location"], ["spaPanel", "spa panel location"], ["granite", "Granite Leisure contact"]].filter(([k]) => !site[k]).map(([, l]) => l);
  const pend = reg("scan").filter((x) => (x.flags || []).length && x.checkType && !S.data.records.some((r) => r.scanId === x.id));
  const dup = pend.filter((x) => (x.flags || []).some((f) => /not a separate check/i.test(f))).length, unconf = pend.length - dup;
  const gapDone = S.data.actions.some((a) => a.ref === "R5" && a.status === "Completed") || !!((S.data.registers.find((r) => r.id === "doc-st-06") || {}).file && /1\.1/.test((S.data.registers.find((r) => r.id === "doc-st-06") || {}).version || ""));
  const flagged = gapDone ? 0 : unconf;
  const RC = HF_COURSES.find((c) => c[0] === "reception"), TR = reg("training"), rc = TR.filter((t) => courseApplies(t, RC)), rcOk = rc.filter((t) => (t.courses || {}).reception).length;
  const sg = signItems().filter((x) => !x.sig).length, notReady = HF_AUDIT.flatMap((g) => g.items).filter(([id]) => ((S.data.registers.find((r) => r.id === "audit-" + id) || {}).status || "Not ready") !== "Ready").length;
  const packed = S.data.audit.some((x) => /Inspector pack/.test(x.what || "") && ms(x.createdAt) >= parse(addDays(ins.date, -1)).getTime());
  const chk = [
    [!miss.length, "Site facts on the procedure pages", miss.length ? `Still blank: ${miss.join(", ")}` : "All filled in", "settings"],
    [!flagged, "Paper sheets entered, or explained in the Records Gap Statement", flagged ? `${unconf} unconfirmed sheet${unconf === 1 ? "" : "s"} — enter them, or complete R5 (gap statement) to explain them${dup ? ` · ${dup} second sheets kept as scans (not separate checks)` : ""}` : `All confirmed sheets entered${unconf ? ` · ${unconf} unconfirmed sheet${unconf === 1 ? "" : "s"} explained in the Records Gap Statement` : ""}${dup ? ` · ${dup} second sheets kept as scans` : ""}`, "back"],
    [rc.length && rcOk === rc.length, "Reception and night staff briefed on the alarm procedure", `${rcOk} of ${rc.length} recorded`, "training"],
    [!sg, "Documents to Sign", sg ? `${sg} still to sign` : "All signed", "sign"],
    [!notReady, "Audit readiness checklist", notReady ? `${notReady} item${notReady === 1 ? "" : "s"} not marked Ready` : "All ready", "audit"],
    [packed, "Inspector pack printed and in the binder", packed ? "Printed since yesterday" : "Print it last, after today's updates", "pack"]];
  return `<div class="row"><div class="grow"><h2>Inspection <span class="fl">focus</span></h2>
    <p class="lead"><b>${fd(ins.date)} at ${h(ins.time)}</b> (${when}) — ${h(ins.inspector)}, ${h(ins.body)}. Everything to finish or have ready, in one place. Click any job to open it and update it.</p></div></div>
  <div class="grid g4" style="margin-bottom:12px">
    <div class="card tile ${pc === 100 ? "g" : "a"}"><div class="n">${done} / ${before.length}</div><div class="l">Jobs for the inspection done</div><div class="fx-bar"><i style="width:${pc}%"></i></div></div>
    <div class="card tile ${before.filter(late).length ? "r" : "g"}"><div class="n">${before.filter(late).length}</div><div class="l">Past their due date</div></div>
    <div class="card tile ${high.length ? "r" : "g"}"><div class="n">${high.length}</div><div class="l">Other high-priority jobs open</div></div>
    <div class="card tile ${chk.every((c) => c[0]) ? "g" : "a"}"><div class="n">${chk.filter((c) => c[0]).length} / ${chk.length}</div><div class="l">Readiness checks done</div></div>
  </div>
  <h3>1. Finish before the inspection</h3><p class="muted">Inspection and records jobs, and anything due by ${fds(ins.date)}. Completed ones stay listed (ticked) so you can see progress.</p>${tbl(before)}
  <h3>2. Have ready for the inspector</h3>
  <div class="tw"><table>${chk.map(([ok, t, d, tab]) => `<tr class="fx-row" data-gotab="${tab}" title="Open"><td style="width:34px;font-size:18px;text-align:center">${ok ? "✅" : "⭕"}</td><td><b>${h(t)}</b><div class="muted" style="font-size:12px">${h(d)}</div></td><td style="text-align:right;color:var(--navy);font-weight:700">Open →</td></tr>`).join("")}</table></div>
  <h3>3. Other high-priority jobs — be ready to explain</h3><p class="muted">These will not all be finished by tomorrow. What matters is that each one has an owner, a due date and an up-to-date note of where it stands.</p>${tbl(high)}`;
};
BIND.focus = (v) => {
  $$("[data-edit]", v).forEach((r) => (r.onclick = () => editAction(r.dataset.edit)));
  $$("[data-gotab]", v).forEach((r) => (r.onclick = () => { S.tab = r.dataset.gotab; render(); window.scrollTo(0, 0); }));
};
function editAction(id) {
  const a = id ? S.data.actions.find((x) => x.id === id) : { ref: nextRef("N"), status: "Not started", priority: "Medium", category: "Other" };
  const sel = (k, opts) => `<select data-k="${k}">${opts.map((o) => `<option ${a[k] === o ? "selected" : ""}>${h(o)}</option>`).join("")}</select>`;
  const m = modal(`<h3>${id ? "Update action " + h(a.ref) : "New action"}${id ? " " + pill(a.status) : ""}</h3>
    <div class="f2"><div><label>Ref</label><input data-k="ref" value="${h(a.ref)}"></div><div><label>Category</label>${sel("category", HF_ACTION_CATS)}</div></div>
    <label>Action</label><input data-k="title" value="${h(a.title)}">
    <label>Detail</label><textarea data-k="detail">${h(a.detail)}</textarea>
    <div class="f2"><div><label>Priority</label>${sel("priority", HF_PRIORITY)}</div><div><label>Status</label>${sel("status", HF_STATUS)}</div>
    <div><label>Owner</label><input data-k="owner" value="${h(a.owner)}"></div><div><label>Contractor</label><input data-k="contractor" value="${h(a.contractor)}"></div>
    <div><label>Due date</label><input type="date" data-k="due" value="${h(a.due)}"></div><div><label>Source</label><input data-k="source" value="${h(a.source)}"></div></div>
    ${(a.photos || []).length ? `<label>Photos from the app (${a.photos.length})</label><div id="ph" style="display:flex;gap:8px;flex-wrap:wrap"></div>` : ""}
    ${id ? `<label>Add photos or evidence</label><input type="file" id="a-ph" accept="image/*,.pdf" multiple><input id="a-phc" placeholder="Caption (optional), e.g. new fitting in corridor 128" style="margin-top:6px">` : ""}
    <label>Progress</label><div class="pct" id="a-pct">${[0, 25, 50, 75, 100].map((n) => `<button type="button" data-n="${n}" class="${id && progressOf(a) === n ? "on" : ""}">${n}%</button>`).join("")}</div>
    <label>Progress steps</label><div id="steps"></div>
    <div class="row"><input id="step-new" placeholder="Add a step, e.g. Quote approved" class="grow" style="width:auto;flex:1"><button class="btn sm ghost" id="step-add">Add step</button></div>
    <label>Latest note</label><textarea data-k="notes">${h(a.notes)}</textarea>
    ${(a.history || []).length ? `<label>History</label><div class="tw"><table>${a.history.slice().reverse().map((x) => `<tr><td class="muted" style="width:150px">${fdt(x.at)}</td><td>${h(x.by)}</td><td>${pill(x.status)}</td><td>${h(x.note)}</td></tr>`).join("")}</table></div>` : ""}
    <div class="row" style="margin-top:12px"><button class="btn red" id="as">Save</button><button class="btn ghost" data-close>Cancel</button><div class="grow"></div>${id && isAdmin() ? `<button class="btn ghost" id="ad" style="color:var(--red)">Delete</button>` : ""}</div><div class="err" id="ae"></div>`);
  const steps = JSON.parse(JSON.stringify(a.steps || [])), was = JSON.stringify(steps);
  if ((a.photos || []).length && S.live && fb.st) {
    a.photos.forEach(async (ph) => { try { const url = await fb.st.ref(ph.path).getDownloadURL();
      const el = document.createElement("a"); el.href = url; el.target = "_blank"; el.title = `${ph.caption || ""} — ${ph.by}, ${fdt(ph.at)}`;
      el.innerHTML = `<img src="${url}" style="width:96px;height:96px;object-fit:cover;border-radius:8px;border:1px solid var(--line)">`; const box = $("#ph", m); if (box) box.appendChild(el); } catch (e) {} });
  }
  const drawSteps = () => {
    const pc = steps.length ? Math.round((steps.filter((x) => x.done).length / steps.length) * 100) : null;
    $("#steps", m).innerHTML = (pc === null ? `<p class="muted">No steps yet. Add the steps needed to close this action; progress is worked out from them.</p>` : progBar(pc, 200)) +
      steps.map((x, i) => `<div class="chk"><input type="checkbox" data-si="${i}" ${x.done ? "checked" : ""} style="width:auto"><div class="t">${h(x.t)}${x.done && x.by ? `<br><span class="muted">Done ${x.on ? fds(x.on) : ""} · ${h(x.by)}</span>` : ""}</div><button class="btn sm ghost" data-sd="${i}" title="Remove step">✕</button></div>`).join("");
    $$("[data-si]", m).forEach((cb) => (cb.onchange = () => { const x = steps[+cb.dataset.si]; x.done = cb.checked; x.by = cb.checked ? S.user.name : ""; x.on = cb.checked ? today() : ""; drawSteps(); }));
    $$("[data-sd]", m).forEach((b) => (b.onclick = () => { steps.splice(+b.dataset.sd, 1); drawSteps(); }));
  };
  drawSteps();
  let setPct = null;
  $$("#a-pct button", m).forEach((b) => (b.onclick = () => { setPct = +b.dataset.n; $$("#a-pct button", m).forEach((x) => x.classList.toggle("on", x === b));
    const st = $("[data-k=status]", m); if (setPct === 100) st.value = "Completed"; else if (setPct > 0 && st.value !== "In progress") st.value = "In progress"; }));
  $("#step-add", m).onclick = () => { const t = $("#step-new", m).value.trim(); if (!t) return; steps.push({ t, done: false }); $("#step-new", m).value = ""; drawSteps(); };
  $("#as", m).onclick = async () => {
    const o = {}; $$("[data-k]", m).forEach((el) => (o[el.dataset.k] = el.value.trim()));
    if (!o.title) return ($("#ae", m).textContent = "Enter the action.");
    o.steps = steps; if (JSON.stringify(steps) !== was) o.pct = null;
    if (JSON.stringify(steps) !== was && steps.length) {
      const allDone = steps.every((x) => x.done), any = steps.some((x) => x.done);
      if (allDone && o.status !== "Completed") o.status = "Completed";
      else if (!allDone && any && o.status === "Not started") o.status = "In progress";
      if (!o.notes || o.notes === (a.notes || "")) { const nd = steps.filter((x, i) => x.done && !((a.steps || [])[i] || {}).done).map((x) => x.t); if (nd.length) o.notes = "Done: " + nd.join("; "); }
    }
    if (!id || o.status !== a.status || o.notes !== (a.notes || "")) o.history = (a.history || []).concat([{ at: Date.now(), by: S.user.name, status: o.status, note: id ? (o.notes !== (a.notes || "") ? o.notes : "Edited") : "Created" }]);
    if (setPct !== null) { o.pct = setPct; if (setPct > 0 && setPct < 100 && o.status === "Not started") o.status = "In progress"; }
    if (o.status === "Completed" && a.status !== "Completed") o.completedOn = today();
    const phf = $("#a-ph", m), newPh = phf ? Array.from(phf.files) : [];
    if (newPh.length) {
      if (!S.live) return ($("#ae", m).textContent = "Photos need the live system (not demo mode).");
      const photos = (a.photos || []).slice(), cap = ($("#a-phc", m).value || "").trim();
      for (let i = 0; i < newPh.length; i++) { $("#ae", m).textContent = `Uploading ${i + 1} of ${newPh.length}…`; const fl = await upload("actions", newPh[i]); photos.push({ path: fl.path, name: fl.name, caption: cap, at: Date.now(), by: S.user.name }); }
      o.photos = photos;
      const ph = `${newPh.length} photo${newPh.length === 1 ? "" : "s"} added${cap ? ": " + cap : ""}`;
      o.history = (o.history || (a.history || []).slice()).concat([{ at: Date.now(), by: S.user.name, status: o.status, note: ph }]);
    }
    if (setPct !== null && !newPh.length && (!o.history || o.history.length === (a.history || []).length)) o.history = (a.history || []).concat([{ at: Date.now(), by: S.user.name, status: o.status, note: `Progress set to ${setPct}%` }]);
    if (id) await put("actions", id, o); else await add("actions", o);
    audit(`${id ? "Updated" : "Added"} action ${o.ref}: ${o.title}`, o.ref); m.close(); render(); toast("Saved");
  };
  const d = $("#ad", m); if (d) d.onclick = async () => { if (!confirmBox(m, "Delete this action? It will be removed from the tracker.")) return; await del("actions", id); audit(`Deleted action ${a.ref}`, a.ref); m.close(); };
}
function confirmBox(m, msg) { const e = $(".err", m); if (e && e.dataset.sure !== "1") { e.textContent = msg + " Press again to confirm."; e.dataset.sure = "1"; return false; } return true; }

/* ============================================================ AUDIT READINESS */
/* ---------- audit readiness: what the records show ---------- */
function auditSuggest(id) {
  const A = S.data.actions, byRef = (r) => A.filter((a) => a.ref === r), done = (refs) => refs.every((r) => byRef(r).length && byRef(r).every((a) => a.status === "Completed"));
  const started = (refs) => refs.some((r) => byRef(r).some((a) => a.status !== "Not started"));
  const cat = (c) => { const L = A.filter((a) => a.category === c); return L.length ? Math.round(L.reduce((t, a) => t + progressOf(a), 0) / L.length) : 0; };
  const doc = (d) => S.data.registers.find((r) => r.id === d), held = (d) => !!(doc(d) && doc(d).file);
  const signed = (d) => { const L = signItems().filter((x) => x.docId === d); return L.length && L.every((x) => x.sig); };
  const cert = (c) => certState(S.data.registers.find((r) => r.id === c) || {}).st, inDate = (c) => ["OK", "Due soon"].includes(cert(c));
  const within = (t, days) => recs(t).filter((r) => r.date >= addDays(today(), -days)).length;
  const R = (st, why) => ({ st, why });
  const actWhy = (refs) => refs.map((r) => `${r}: ${(byRef(r)[0] || {}).status || "—"}`).join(" · ");
  const TR = reg("training"), pcInd = TR.length ? TR.filter((t) => (t.courses || {}).induction).length / TR.length : 0, pcConf = TR.length ? TR.filter((t) => evOf(t, "induction").confirmed).length / TR.length : 0;
  switch (id) {
    case "fra": return held("doc-fra-rev1") || held("doc-fra-2026") ? (inDate("cert-11") && (held("doc-fra-rev1")) ? R(done(["S2"]) ? "Ready" : "Partly ready", `FRA held (Rev 1 ${held("doc-fra-rev1") ? "uploaded" : "not uploaded"}); spa / Woodlands / function rooms coverage (S2): ${(byRef("S2")[0] || {}).status || "—"}`) : R("Partly ready", "FRA held but Rev 1 not uploaded or review date passed")) : R("Not ready", "No FRA file uploaded");
    case "fraplan": { const c = cat("FRA action"); return R(c >= 80 ? "Ready" : c >= 30 ? "Partly ready" : "Not ready", `FRA actions ${c}% complete on average`); }
    case "rp": return signed("doc-st-03") ? R("Ready", "Responsibilities statement signed") : R("Partly ready", "Glenn Randell named as Fire Safety Manager; responsibilities statement (BHH-ST-03) not fully signed");
    case "coop": return done(["A16", "O1"]) ? R("Ready", actWhy(["A16", "O1"])) : started(["A16", "O1"]) ? R("Partly ready", actWhy(["A16", "O1"])) : R("Not ready", actWhy(["A16", "O1"]));
    case "policy": return (signed("doc-st-02") && held("doc-manual")) ? R("Ready", "Fire action procedure signed and manual held") : (held("doc-manual") || held("doc-st-02")) ? R("Partly ready", "Procedure / manual held but not all signatures done") : R("Not ready", "Procedure and manual not uploaded");
    case "weekly": { const W = backWeeks(), dn = W.filter((wc) => inRange("weekly_alarm", wc, addDays(wc, 6)).length).length, rec = within("weekly_alarm", 14);
      return R(rec && dn >= W.length * 0.75 ? "Ready" : rec || dn ? "Partly ready" : "Not ready", `${dn} of ${W.length} weeks since Feb evidenced; ${rec} test(s) in the last 2 weeks`); }
    case "service": return inDate("cert-01") ? R("Ready", "Fire alarm service certificate in date") : held("cert-01") || held("doc-ldr-fas-250226") ? R("Partly ready", `Certificates held (latest 25 Feb 2026) but quarterly visits missed — ${cert("cert-01")}`) : R("Not ready", "No current fire alarm certificate");
    case "faults": return done(["A1", "A2", "L1", "L2"]) ? R("Ready", actWhy(["A1", "A2", "L1", "L2"])) : R("Partly ready", actWhy(["A1", "A2", "L1", "L2"]) + " — explain interim measures");
    case "false": return done(["A6"]) ? R("Ready", actWhy(["A6"])) : (recs("alarm_event").length || started(["A6", "A5"])) ? R("Partly ready", `${recs("alarm_event").length} alarm events logged; ${actWhy(["A5", "A6"])}`) : R("Not ready", "No alarm events logged; " + actWhy(["A6"]));
    case "zones": return done(["A4"]) || done(["L3"]) ? R("Ready", actWhy(["A4", "L3"])) : R(started(["A4", "L3"]) ? "Partly ready" : "Not ready", actWhy(["A4", "L3"]));
    case "999": return held("doc-proc-reception") || held("doc-st-02") ? R(done(["I14"]) ? "Ready" : "Partly ready", `Reception procedure / fire action procedure held; monitoring confirmed with Leader (I14): ${(byRef("I14")[0] || {}).status || "—"}`) : R("Not ready", "Procedure not uploaded");
    case "routes": { const n = within("daily", 7); return R(n >= 5 ? "Ready" : n || done(["I5"]) ? "Partly ready" : "Not ready", `${n} daily check(s) in the last 7 days; walk-round I5: ${(byRef("I5")[0] || {}).status || "—"}`); }
    case "doors": return inDate("cert-08") ? R("Ready", "Fire door inspection certificate in date") : (within("doors_weekly", 31) || started(["A12"])) ? R("Partly ready", `${within("doors_weekly", 31)} fire door check(s) this month; annual inspection A12: ${(byRef("A12")[0] || {}).status || "—"}`) : R("Not ready", "No fire door inspection or checks recorded");
    case "el": { const c = cat("Emergency lighting"); return inDate("cert-02") && c >= 80 ? R("Ready", `3-hour certificate in date; EL actions ${c}%`) : R(c >= 50 || within("el_monthly", 45) ? "Partly ready" : "Not ready", `EL actions ${c}% complete; 3-hour certificate: ${cert("cert-02")}`); }
    case "notices": return done(["I6"]) ? R("Ready", actWhy(["I6"])) : R(started(["I6"]) ? "Partly ready" : "Not ready", actWhy(["I6"]));
    case "ext": { const ok = inDate("cert-03"), open = A.filter((a) => a.category === "Extinguishers" && a.status !== "Completed" && a.priority === "High").length, mon = within("extinguishers", 31) || reg("ext").some((e) => e.check && e.check >= addDays(today(), -31));
      return R(ok && !open && mon ? "Ready" : ok ? "Partly ready" : "Not ready", `Annual service ${cert("cert-03")}; ${open} high-priority extinguisher job(s) open; monthly check ${mon ? "recorded" : "not recorded"}`); }
    case "kitchen": return inDate("cert-04") && done(["A10", "A18"]) ? R("Ready", actWhy(["A10", "A18"])) : R(inDate("cert-04") ? "Partly ready" : "Not ready", `Ansul service ${cert("cert-04")}; ${actWhy(["A10", "A18"])}`);
    case "gas": { const c = cat("Gas appliances"); return inDate("cert-05") && c >= 90 ? R("Ready", `Gas safety record in date; gas actions ${c}%`) : R(c >= 50 ? "Partly ready" : "Not ready", `Gas actions ${c}% complete; gas safety record ${cert("cert-05")}`); }
    case "elec": return inDate("cert-06") && inDate("cert-07") ? R("Ready", "EICR and PAT in date") : R("Partly ready", `EICR ${cert("cert-06")}; PAT ${cert("cert-07")}`);
    case "laundry": return done(["A19"]) || within("laundry", 7) >= 3 ? R("Ready", `${within("laundry", 7)} laundry check(s) this week`) : R(within("laundry", 31) || started(["A19"]) ? "Partly ready" : "Not ready", `${within("laundry", 31)} laundry check(s) this month; ${actWhy(["A19"])}`);
    case "hotwork": return held("doc-hotwork-form") ? R(done(["R2"]) ? "Ready" : "Partly ready", `Hot work permit form held; ${actWhy(["R2"])}`) : R("Not ready", "No hot work permit form");
    case "spa_fra": return done(["S2"]) ? R("Ready", actWhy(["S2"])) : R("Partly ready", "FRA covers the spa in part; " + actWhy(["S2"]));
    case "spa_evac": return done(["I12"]) ? R("Ready", actWhy(["I12"])) : R(started(["I12"]) ? "Partly ready" : "Not ready", actWhy(["I12"]));
    case "spa_alarm": case "spa_chem": case "spa_heat": { const n = within("spa", 14); return n ? R("Ready", `${n} spa check(s) in the last 2 weeks`) : within("spa", 60) ? R("Partly ready", "Spa checks recorded but not in the last 2 weeks") : null; }
    case "spa_panel": return done(["A4"]) ? R("Ready", actWhy(["A4"])) : R(started(["A4", "L3"]) ? "Partly ready" : "Not ready", actWhy(["A4", "L3"]));
    case "occ": { const V = reg("venue"), withLim = V.filter((v) => Object.values(v.fire || {}).some(Boolean)).length; return done(["I11"]) || (V.length && withLim === V.length) ? R("Ready", `${withLim} of ${V.length} rooms have a fire limit`) : R(withLim ? "Partly ready" : "Not ready", `${withLim} of ${V.length} rooms have a fire limit; ${actWhy(["I11"])}`); }
    case "layout": case "decor": { const n = within("event", 90); return n ? R(done(["I13"]) ? "Ready" : "Partly ready", `${n} pre-event check(s) in the last 3 months`) : R(started(["I13"]) ? "Partly ready" : "Not ready", "No pre-event checks recorded; " + actWhy(["I13"])); }
    case "ceremony": return done(["I10"]) ? R("Ready", actWhy(["I10"])) : R(started(["I10"]) ? "Partly ready" : "Not ready", actWhy(["I10"]));
    case "bedrooms": return reg("peep").length ? R("Partly ready", `${reg("peep").length} PEEP(s) recorded — check-in question in use`) : null;
    case "train": return R(pcConf >= 0.9 ? "Ready" : pcInd >= 0.5 ? "Partly ready" : "Not ready", `${Math.round(pcInd * 100)}% of staff have a training date; ${Math.round(pcConf * 100)}% evidenced`);
    case "marshals": { const M = marshals(), n = M.filter((m) => { const t = TR.find((x) => x.name === m); return t && (t.courses || {}).marshal; }).length; return R(n === M.length ? "Ready" : n ? "Partly ready" : "Not ready", `${n} of ${M.length} marshals have a course date`); }
    case "drills": { const D = recs("drill").filter((d) => d.date >= addMonths(today(), -12)), night = D.some((d) => (d.fields || {}).shift === "Night"); return R(D.length >= 2 && night ? "Ready" : D.length ? "Partly ready" : "Not ready", `${D.length} drill(s) in 12 months${night ? " incl. night" : ""}`); }
    case "night": return done(["I9"]) ? R("Ready", actWhy(["I9"])) : R(started(["I9", "R8"]) ? "Partly ready" : "Not ready", actWhy(["I9", "R8"]));
    case "peeps": return done(["A13"]) ? R(reg("peep").length ? "Ready" : "Partly ready", actWhy(["A13"])) : R(started(["A13"]) || reg("peep").length ? "Partly ready" : "Not ready", actWhy(["A13"]));
  }
  return null;
}
function auditScore(group) {
  const items = group ? group.items : HF_AUDIT.flatMap((g) => g.items);
  const st = (id) => (S.data.registers.find((r) => r.id === "audit-" + id) || {}).status || "Not ready";
  const pts = items.reduce((t, [id]) => t + ({ "Ready": 1, "Partly ready": 0.5 }[st(id)] || 0), 0);
  return { pc: items.length ? Math.round((pts / items.length) * 100) : 0, ready: items.filter(([id]) => st(id) === "Ready").length, total: items.length };
}
VIEWS.audit = () => {
  const get = (id) => S.data.registers.find((r) => r.id === "audit-" + id) || {};
  const sc = auditScore();
  return `<h2>Audit <span class="fl">readiness</span></h2>
  <p class="lead">What the fire safety officer will look at during the Fire Safety Order audit — including the spa and the function / ceremony rooms. Mark each one and note where the evidence is. "What the records show" is worked out from the live actions, certificates, documents, signatures, training and checks.</p>
  ${(() => { const diff = HF_AUDIT.flatMap((g) => g.items).filter(([id]) => { const sg = auditSuggest(id); return sg && sg.st !== (get(id).status || "Not ready"); }); const ev = (() => { const its = HF_AUDIT.flatMap((g) => g.items); const pts = its.reduce((t, [id]) => { const sg = auditSuggest(id); const st = sg ? sg.st : (get(id).status || "Not ready"); return t + ({ "Ready": 1, "Partly ready": 0.5 }[st] || 0); }, 0); return Math.round(100 * pts / its.length); })();
    return diff.length ? `<div class="warn"><b>${diff.length} item${diff.length === 1 ? "" : "s"}</b> marked differently from what the records show (records suggest <b>${ev}%</b> overall). <button class="btn sm red" id="au-all">Update all ${diff.length} to match the records</button> <span class="muted">or use the "Use" button on each line. You can still change any item by hand afterwards.</span></div>` : `<div class="note">Every item matches what the records show.</div>`; })()}
  <div class="grid g5" style="margin-bottom:12px">
    <div class="card tile ${sc.pc >= 80 ? "g" : sc.pc >= 50 ? "a" : "r"}"><div class="n">${sc.pc}%</div><div class="l">Overall readiness</div></div>
    ${["Ready", "Partly ready", "Not ready"].map((x, i) => `<div class="card tile ${["g", "a", "r"][i]}"><div class="n">${HF_AUDIT.flatMap((g) => g.items).filter(([id]) => (get(id).status || "Not ready") === x).length}</div><div class="l">${x}</div></div>`).join("")}
  </div>
  ${HF_AUDIT.map((g) => { const gs = auditScore(g); return `<h3 class="row"><span class="grow">${h(g.t)}</span><span style="font-size:13px">${progBar(gs.pc, 120)}</span></h3>
  <div class="tw"><table><tr><th>What he will look at</th><th style="width:150px">Where the evidence is</th><th style="width:250px">Status</th><th style="width:22%">What the records show</th><th style="width:20%">Notes</th></tr>
  ${g.items.map(([id, t, ev]) => { const r = get(id), st = r.status || "Not ready", sg = auditSuggest(id); return `<tr><td>${h(t)}</td><td class="muted">${h(ev)}</td>
    <td><div class="seg">${HF_READY.map((x) => `<button data-au="${id}" data-v="${x}" class="${st === x ? "on " + (x === "Ready" ? "pass" : x === "Not ready" ? "fail" : "na") : ""}" style="font-size:12px">${x}</button>`).join("")}</div>
    ${r.updatedBy ? `<div class="muted" style="font-size:11px;margin-top:3px">${h(r.updatedBy)} · ${fdt(r.updatedAt)}</div>` : ""}</td>
    <td style="font-size:12px">${sg ? `${pill(sg.st === "Ready" ? "Done" : sg.st === "Partly ready" ? "Due" : "Missed").replace(/>(Done|Due|Missed)</, ">" + h(sg.st) + "<")}${sg.st !== st ? ` <button class="btn sm ghost" data-aus="${id}" data-v="${sg.st}">Use</button>` : ' <span class="muted">✓ matches</span>'}<div class="muted">${h(sg.why)}</div>` : '<span class="muted">Check by eye</span>'}</td>
    <td><input data-aun="${id}" value="${h(r.note)}" placeholder="e.g. in the red folder, tab 3"></td></tr>`; }).join("")}</table></div>`; }).join("")}`;
};
BIND.audit = (v) => {
  $$("[data-aus]", v).forEach((b) => (b.onclick = async () => { const sg = auditSuggest(b.dataset.aus); await put("registers", "audit-" + b.dataset.aus, { kind: "audit", status: b.dataset.v, basis: sg ? sg.why : "" }); audit(`Audit readiness: ${b.dataset.aus} → ${b.dataset.v} (from the records)`); }));
  const all = $("#au-all", v); if (all) all.onclick = async () => { all.disabled = true; S.hold = true; let n = 0;
    for (const [id] of HF_AUDIT.flatMap((g) => g.items)) { const sg = auditSuggest(id), cur = (S.data.registers.find((r) => r.id === "audit-" + id) || {}).status || "Not ready"; if (sg && sg.st !== cur) { await put("registers", "audit-" + id, { kind: "audit", status: sg.st, basis: sg.why }); n++; } }
    audit(`Audit readiness updated from the records: ${n} item(s)`); S.hold = false; render(); toast(`${n} item${n === 1 ? "" : "s"} updated`); };
  $$("[data-au]", v).forEach((b) => (b.onclick = async () => { await put("registers", "audit-" + b.dataset.au, { kind: "audit", status: b.dataset.v }); audit(`Audit readiness: ${b.dataset.au} → ${b.dataset.v}`); }));
  $$("[data-aun]", v).forEach((i) => (i.onchange = async () => { await put("registers", "audit-" + i.dataset.aun, { kind: "audit", note: i.value.trim() }); }));
};

/* ============================================================ VENUES & EVENTS */
const LAYOUTS = [["boardroom", "Boardroom"], ["ushape", "U-shape"], ["theatre", "Theatre"], ["cabaret", "Cabaret"], ["reception", "Reception"]];
VIEWS.venues = () => {
  const V = reg("venue").sort((a, b) => natRef(a.name, b.name));
  const ev = recs("event").sort((a, b) => natRef(b.date, a.date));
  return `<h2>Venues and <span class="fl">events</span></h2>
  <p class="lead">Fire information for every function and ceremony room, and a pre-event fire check for each booking. The fire limit is the maximum number agreed with the fire risk assessor; until it is confirmed, the sales capacity is shown for reference only.</p>
  <div class="row" style="margin-bottom:10px"><button class="btn red" data-rec="event">Record a pre-event check</button><div class="grow"></div>${isAdmin() ? `<button class="btn ghost" id="v-new">+ Add room</button>` : ""}</div>
  <div class="tw"><table><tr><th>Room</th><th>Ceremony licence</th><th>Exits</th><th>Alarm zone</th><th>Fire limit by layout<br><span style="font-weight:400;text-transform:none">(sales capacity)</span></th><th>Last event check</th></tr>
  ${V.map((x) => { const last = ev.find((e) => (e.fields || {}).venue === x.name);
    return `<tr><td><a href="#" data-v="${x.id}" style="color:var(--navy);font-weight:700;text-decoration:none">${h(x.name)}</a>${x.m2 ? `<div class="muted">${h(x.m2)} m²</div>` : ""}</td><td>${x.ceremony ? h(x.ceremony) : '<span class="muted">—</span>'}</td>
    <td>${h(x.exits || "—")}</td><td>${h(x.zone || "—")}</td>
    <td style="font-size:12px">${LAYOUTS.map(([k, l]) => { const f = (x.fire || {})[k], sc = (x.sales || {})[k]; return sc || f ? `<span style="white-space:nowrap">${l}: <b style="color:${f ? "var(--ok)" : "var(--amber)"}">${f || "?"}</b> <span class="muted">(${sc || "–"})</span></span>` : ""; }).filter(Boolean).join(" · ")}</td>
    <td>${last ? `${fds(last.date)}<br><span class="muted">${h((last.fields || {}).bookingRef)}</span>` : '<span class="muted">None</span>'}</td></tr>`; }).join("") || `<tr><td colspan="6" class="muted">No rooms yet — load the starting data or add a room.</td></tr>`}
  </table></div>
  <h3>Pre-event checks</h3>
  <div class="tw"><table><tr><th>Date</th><th>Room</th><th>Booking</th><th>Type</th><th>Guests</th><th>Result</th><th>Checked by</th></tr>
  ${ev.map((e) => { const f = e.fields || {}; return `<tr data-id="${e.id}" style="cursor:pointer"><td>${fds(e.date)}</td><td>${h(f.venue)}</td><td>${h(f.bookingRef)}</td><td>${h(f.eventType)}</td><td>${h(f.guests)} ${h(f.layout)}${e.overCapacity ? " " + pill("Over limit") : ""}</td><td>${h(resultOf(e))}</td><td>${h(e.byName)}</td></tr>`; }).join("") || `<tr><td colspan="7" class="muted">No pre-event checks yet.</td></tr>`}
  </table></div>`;
};
BIND.venues = (v) => {
  bindRec(v);
  $$("tr[data-id]", v).forEach((tr) => (tr.onclick = () => viewRecord(tr.dataset.id)));
  const edit = (id) => {
    const x = id ? S.data.registers.find((r) => r.id === id) : { kind: "venue", fire: {}, sales: {} };
    const m = modal(`<h3>${id ? h(x.name) : "Add room"}</h3>
      <div class="f2"><div><label>Room name</label><input data-k="name" value="${h(x.name)}"></div><div><label>Floor area (m²)</label><input data-k="m2" value="${h(x.m2)}"></div>
      <div><label>On the marriage licence (ceremony room)</label><select data-k="ceremony">${["", "Yes", "Applied for", "No"].map((o) => `<option ${x.ceremony === o ? "selected" : ""}>${o}</option>`).join("")}</select></div>
      <div><label>Number of exits</label><input data-k="exits" value="${h(x.exits)}"></div>
      <div><label>Fire alarm zone</label><input data-k="zone" value="${h(x.zone)}"></div><div><label>Assembly point</label><input data-k="assembly" value="${h(x.assembly)}"></div></div>
      <label>Fire occupancy limit by layout (agreed with the fire risk assessor)</label>
      <div class="f2">${LAYOUTS.map(([k, l]) => `<div><label style="text-transform:none">${l} <span class="muted">(sales ${h((x.sales || {})[k] || "–")})</span></label><input type="number" data-fl="${k}" value="${h((x.fire || {})[k])}"></div>`).join("")}</div>
      <label>Notes (escape routes, layout rules, refuges)</label><textarea data-k="notes">${h(x.notes)}</textarea>
      <div class="row" style="margin-top:12px"><button class="btn red" id="vs">Save</button><button class="btn ghost" data-close>Cancel</button></div><div class="err"></div>`);
    $("#vs", m).onclick = async () => {
      const o = { kind: "venue", fire: {}, sales: x.sales || {} }; $$("[data-k]", m).forEach((el) => (o[el.dataset.k] = el.value.trim()));
      $$("[data-fl]", m).forEach((el) => { if (el.value) o.fire[el.dataset.fl] = Number(el.value); });
      if (!o.name) return;
      if (id) await put("registers", id, o); else await add("registers", o);
      audit(`Venue ${o.name} updated`); m.close(); toast("Saved");
    };
  };
  const nb = $("#v-new", v); if (nb) nb.onclick = () => edit(null);
  $$("[data-v]", v).forEach((a) => (a.onclick = (e) => { e.preventDefault(); edit(a.dataset.v); }));
};

/* ============================================================ SIGNATURES */
/* Each person signs for themselves, on their own login: a drawn signature, the time,
   and their account are stored together and can never be edited or deleted. */
const sigsFor = (docId) => S.data.sigs.filter((x) => x.docId === docId);
const sigOf = (docId, role, who) => S.data.sigs.find((x) => x.docId === docId && x.role === role && x.signerKey === who);
function signItems() {
  const out = [];
  Object.entries(HF_SIGN_REQ).forEach(([docId, req]) => {
    const d = S.data.registers.find((r) => r.id === docId) || { id: docId, title: docId };
    req.forEach((q) => out.push({ docId, title: d.title, version: d.version || "", file: d.file, ...q, sig: sigOf(docId, q.role, q.who || "ext:" + q.ext) }));
  });
  HF_RETRO.forEach(([k, n]) => { const st = S.data.registers.find((r) => r.id === "retro-" + k);
    out.push({ docId: "retro-" + k, title: `Retrospective statement — ${n} (BHH-FS-22)`, version: st && st.writtenOn ? "written " + fds(st.writtenOn) : "not written yet", who: k, role: "Fire marshal", retro: true, written: !!(st && st.rows && st.rows.length), sig: sigOf("retro-" + k, "Fire marshal", k) }); });
  return out;
}
const myToSign = () => (S.key ? signItems().filter((x) => x.who === S.key && !x.sig) : []);
function sigPad(m) {
  const c = $("canvas", m), ctx = c.getContext("2d"); let down = false, drawn = false;
  const r = window.devicePixelRatio || 1; c.width = c.clientWidth * r; c.height = c.clientHeight * r; ctx.scale(r, r);
  ctx.lineWidth = 2.4; ctx.lineCap = "round"; ctx.strokeStyle = "#14243A";
  const pos = (e) => { const b = c.getBoundingClientRect(), t = e.touches ? e.touches[0] : e; return [t.clientX - b.left, t.clientY - b.top]; };
  const start = (e) => { e.preventDefault(); down = true; const [x, y] = pos(e); ctx.beginPath(); ctx.moveTo(x, y); };
  const move = (e) => { if (!down) return; e.preventDefault(); const [x, y] = pos(e); ctx.lineTo(x, y); ctx.stroke(); drawn = true; };
  const end = () => (down = false);
  c.addEventListener("mousedown", start); c.addEventListener("mousemove", move); window.addEventListener("mouseup", end);
  c.addEventListener("touchstart", start, { passive: false }); c.addEventListener("touchmove", move, { passive: false }); c.addEventListener("touchend", end);
  return { clear: () => { ctx.clearRect(0, 0, c.width, c.height); drawn = false; }, has: () => drawn, png: () => c.toDataURL("image/png") };
}
function signModal(item, after, witness) {
  const signer = witness ? { key: item.who, name: (LOGINS[item.who] || {}).name || item.who } : { key: S.key, name: S.user.name };
  const m = modal(`<h3>Sign: ${h(item.title)}</h3>
    ${witness ? `<div class="note"><b>Signing in person.</b> ${h(signer.name)} must be with you and draw their own signature on this screen. You confirm that you saw them sign.</div>` : ""}
    <div class="tw" style="margin:6px 0 10px"><table>
      <tr><td style="width:34%"><b>Signing as</b></td><td>${h(item.role)}</td></tr>
      <tr><td><b>Name</b></td><td>${h(signer.name)}</td></tr>
      ${item.date ? `<tr><td><b>Document dated</b></td><td>${fd(item.date)}</td></tr>` : ""}
      <tr><td><b>Date of signature</b></td><td>${fd(today())} <span class="muted">(today — filled in automatically)</span></td></tr>
      ${item.version ? `<tr><td><b>Document version</b></td><td>${h(item.version)}</td></tr>` : ""}</table></div>
    ${item.file ? `<p><button class="btn ghost" id="sg-open">📄 Open the document to read it first</button></p>` : ""}
    <label>Your signature — draw it below with your finger or mouse</label>
    <canvas style="width:100%;height:160px;border:1.5px dashed var(--line);border-radius:10px;background:#fff;touch-action:none"></canvas>
    <div class="row"><button class="btn sm ghost" id="sg-clear">Clear</button></div>
    <label>${h(signer.name)}'s personal code <span class="muted" style="text-transform:none">(not 999 — only the signer should know it)</span></label><input id="sg-code" type="password" autocomplete="off" style="max-width:200px">
    <label class="row" style="text-transform:none;font-size:14px;color:var(--ink)"><input type="checkbox" id="sg-ok" style="width:auto"><span>I, <b>${h(signer.name)}</b>, have read this document and this is my signature as ${h(item.role)}.</span></label>
    ${witness ? `<label class="row" style="text-transform:none;font-size:14px;color:var(--ink)"><input type="checkbox" id="sg-wit" style="width:auto"><span>I, <b>${h(S.user.name)}</b>, saw ${h(signer.name)} sign this in person on ${fd(today())}.</span></label>` : ""}
    <div class="row" style="margin-top:12px"><button class="btn red" id="sg-go">Sign</button><button class="btn ghost" data-close>Cancel</button></div><div class="err" id="sg-e"></div>`);
  const pad = sigPad(m);
  const op = $("#sg-open", m); if (op) op.onclick = (e) => { e.preventDefault(); openFile(item.file); };
  $("#sg-clear", m).onclick = () => pad.clear();
  $("#sg-go", m).onclick = async () => {
    const e = $("#sg-e", m);
    if (!pad.has()) return (e.textContent = "Draw your signature.");
    const pc = String((LOGINS[signer.key] || {}).code || "").toUpperCase();
    if (pc && $("#sg-code", m).value.trim().toUpperCase() !== pc) return (e.textContent = `Enter ${signer.name}'s personal code.`);
    if (!$("#sg-ok", m).checked) return (e.textContent = "Tick the declaration.");
    if (witness && !$("#sg-wit", m).checked) return (e.textContent = "Tick the witness confirmation.");
    try {
      $("#sg-go", m).disabled = true;
      await add("sigs", { docId: item.docId, docTitle: item.title, version: item.version || "", role: item.role, signerKey: signer.key, name: signer.name, sig: pad.png(), signedOn: today(), device: navigator.userAgent.slice(0, 120),
        method: witness ? "in person" : "own login", ...(witness ? { witness: S.user.name } : {}) });
      audit(`Signed: ${item.title} — ${item.role} — ${signer.name}${witness ? ` (in person, witnessed by ${S.user.name})` : ""}`); m.close(); toast("Signed"); if (after) after();
    } catch (err) { $("#sg-go", m).disabled = false; e.textContent = "Could not sign: " + err.message; }
  };
}
function paperModal(item) {
  const nm = item.ext || (LOGINS[item.who] || {}).name || item.who;
  const m = modal(`<h3>Record a paper signature</h3><p class="muted">${h(item.title)} · ${h(item.role)}</p>
    <p>Use this when <b>${h(nm)}</b> has signed the printed document. Upload the scan or photo of the signed page as the evidence.</p>
    <div class="f2"><div><label>Signed by (name as written)</label><input id="pp-n" value="${h(item.ext ? "" : nm)}" placeholder="${h(item.ext ? "e.g. name of the Granite Leisure manager" : "")}"></div>
    <div><label>Date on the signed page</label><input type="date" id="pp-d" value="${h(item.date || (/^Prepared/.test(item.role) ? "2026-10-25" : /^Approved|^Signatory/.test(item.role) ? "2026-10-26" : today()))}"><div class="muted" style="font-size:11px">${item.date ? "Date typed on the document — change it if they wrote a different date" : "Today's date — change it to the date written on the page"}</div></div></div>
    <label>Scan or photo of the signed page</label><input type="file" id="pp-f" accept="image/*,.pdf">
    <label class="row" style="text-transform:none;font-size:14px;color:var(--ink)"><input type="checkbox" id="pp-ok" style="width:auto"><span>I confirm this is a true copy of the document as signed by ${h(nm)}.</span></label>
    <div class="row" style="margin-top:12px"><button class="btn red" id="pp-go">Save paper signature</button><button class="btn ghost" data-close>Cancel</button></div><div class="err" id="pp-e"></div>`);
  $("#pp-go", m).onclick = async () => {
    const e = $("#pp-e", m), n = $("#pp-n", m).value.trim(), d = $("#pp-d", m).value, f = $("#pp-f", m).files[0];
    if (!n || !d) return (e.textContent = "Enter the name and the date on the page.");
    if (!f) return (e.textContent = "Upload the signed page.");
    if (!$("#pp-ok", m).checked) return (e.textContent = "Tick the confirmation.");
    try {
      $("#pp-go", m).disabled = true; e.textContent = "Uploading…";
      const file = await upload("signed", f);
      await add("sigs", { docId: item.docId, docTitle: item.title, version: item.version || "", role: item.role, signerKey: item.who || "ext:" + item.ext, name: n, signedOn: d, method: "paper", file, recordedBy: S.user.name });
      audit(`Paper signature recorded: ${item.title} — ${item.role} — ${n} (${d})`); m.close(); toast("Paper signature saved");
    } catch (err) { $("#pp-go", m).disabled = false; e.textContent = err.message; }
  };
}
function sigCertHTML(docId) {
  const items = signItems().filter((x) => x.docId === docId); const first = items[0] || {};
  const st = S.data.registers.find((r) => r.id === docId) || {};
  const retro = docId.startsWith("retro-") ? `<h2>Statement</h2><p><b>Fire marshal:</b> ${h(st.name || "")} · <b>Period covered:</b> February 2026 to 25 October 2026 · <b>Written on:</b> ${st.writtenOn ? fd(st.writtenOn) : "—"}</p>
    <p style="font-style:italic">This statement was written on the date shown about tests and drills carried out earlier in 2026. It is not a record made at the time. Each line lists the source that supports it.</p>
    <table><tr><th>Date</th><th>Test or drill</th><th>Call point / area</th><th>Source</th><th>Certain / probable</th></tr>${(st.rows || []).map((r) => `<tr><td>${r.date ? fds(r.date) : ""}</td><td>${h(r.what)}</td><td>${h(r.area)}</td><td>${h(r.source)}${r.ref ? " — " + h(r.ref) : ""}</td><td>${h(r.cert)}</td></tr>`).join("") || `<tr><td colspan="5">No entries.</td></tr>`}</table>
    ${st.notes ? `<p>${h(st.notes)}</p>` : ""}<p>I confirm that this statement is true to the best of my knowledge and is based on the sources listed.</p>` : "";
  return `<div style="display:flex;align-items:center;gap:12px;border-bottom:3px solid #B3261E;padding-bottom:6px;margin-bottom:10px"><img src="assets/marketing/logos/logo-blue-transparent.png" style="height:48px" onerror="this.style.display='none'"><div><h1 style="margin:0">${docId.startsWith("retro-") ? "Fire marshal retrospective statement" : "Signature certificate"}</h1><div>${h(HF_HOTEL.name)}</div></div></div>
    <table><tr><td style="width:28%"><b>Document</b></td><td>${h(first.title || docId)}</td></tr><tr><td><b>Version</b></td><td>${h(first.version || "")}</td></tr></table>
    ${retro}<h2>Signatures</h2><table><tr><th>Role</th><th>Name</th><th>Signature</th><th>Signed</th></tr>
    ${items.map((x) => x.sig ? `<tr><td>${h(x.role)}</td><td>${h(x.sig.name)}</td><td>${x.sig.sig ? `<img src="${x.sig.sig}" style="height:54px">` : "Signed on paper — scan held in HosFIRE"}</td><td>${x.sig.method === "paper" ? `${fds(x.sig.signedOn)}<br><span style="font-size:9px">paper signature recorded by ${h(x.sig.recordedBy || x.sig.byName)} on ${fdt(x.sig.createdAt)}</span>` : `${fdt(x.sig.createdAt)}<br><span style="font-size:9px">${x.sig.method === "in person" ? `signed in person, witnessed by ${h(x.sig.witness)} (${h(x.sig.byEmail)})` : `signed electronically in HosFIRE (${h(x.sig.byEmail)})`}</span>`}</td></tr>`
      : `<tr><td>${h(x.role)}</td><td>${h(x.ext || (LOGINS[x.who] || {}).name || "")}</td><td style="height:54px">${x.ext ? "Sign on paper" : "Not yet signed"}</td><td></td></tr>`).join("")}</table>
    <p style="font-size:10px;color:#555;margin-top:10px">Electronic signatures were drawn by each signer themselves — on their own HosFIRE login, or in person with the named witness present. Each is stored with the signer's account and the time it was made, and cannot be edited or deleted. Produced ${fdt(Date.now())} by ${h(S.user.name)}.</p>`;
}
VIEWS.sign = () => {
  const items = signItems(), mine = myToSign(), f = S.f.sign || (S.f.sign = { show: mine.length ? "mine" : "open" });
  const docs = [...new Set(items.map((x) => x.docId))].map((id) => { const rows = items.filter((x) => x.docId === id); return { id, rows, done: rows.every((x) => x.sig), mine: rows.some((x) => x.who === S.key && !x.sig) }; });
  const signed = items.filter((x) => x.sig).length;
  const shown = docs.filter((d) => f.show === "all" || (f.show === "mine" ? d.mine : f.show === "open" ? !d.done : d.done));
  const chip = (k, l, n) => `<button class="btn sm ${f.show === k ? "" : "ghost"}" data-sf="${k}">${l} (${n})</button>`;
  const status = (x) => x.sig ? `${pill("Signed")} <span class="muted">${x.sig.method === "paper" ? "on paper · " + fds(x.sig.signedOn) : fdt(x.sig.createdAt)}${x.sig.method === "in person" ? " · in person" : ""}</span>${x.sig.file ? ` <a href="#" data-sfile="${x.sig.id}">scan</a>` : ""}`
    : x.ext ? `<span class="pill p-amb">Signs on paper</span>` : x.retro && !x.written ? `<span class="pill p-red">Statement not written</span>` : `<span class="pill p-red">Waiting</span>`;
  const act = (x, i) => x.sig ? "" : x.ext ? (isAdmin() ? `<button class="btn sm ghost" data-paper="${x.docId}|${i}">📎 Record paper signature</button>` : "")
    : x.who === S.key ? (x.retro ? `<button class="btn sm red" data-retro="${x.who}">${x.written ? "✍️ Review and sign" : "✍️ Write my statement"}</button>` : `<button class="btn sm red" data-sign="${x.docId}|${i}">✍️ Sign now</button>`)
    : (isAdmin() && !x.retro ? `<button class="btn sm ghost" data-admsign="${x.docId}|${i}">Options</button>` : `<button class="btn sm ghost" data-other="${x.who}">Send link</button>`);
  return `<h2>Documents <span class="fl">to Sign</span></h2>
  <p class="lead">Open the document, read it, sign it, then download the signed copy. Each document shows the date it is dated (prepared or approved); your signature is stamped with the day you actually sign. Outside parties sign on paper and the signed page is uploaded.</p>
  <div class="grid g4" style="margin-bottom:12px">
    <div class="card tile ${mine.length ? "r" : "g"}"><div class="n">${mine.length}</div><div class="l">Waiting for your signature</div></div>
    <div class="card tile ${signed === items.length ? "g" : "a"}"><div class="n">${signed} / ${items.length}</div><div class="l">Signatures done</div></div>
    <div class="card tile g"><div class="n">${docs.filter((d) => d.done).length} / ${docs.length}</div><div class="l">Documents fully signed</div></div>
    <div class="card tile a"><div class="n">${items.filter((x) => x.ext && !x.sig).length}</div><div class="l">Paper signatures still to collect</div></div>
  </div>
  <div class="row" style="margin-bottom:10px">${chip("mine", "Waiting for me", docs.filter((d) => d.mine).length)}${chip("open", "Not fully signed", docs.filter((d) => !d.done).length)}${chip("done", "Fully signed", docs.filter((d) => d.done).length)}${chip("all", "All", docs.length)}</div>
  <div class="dts">${shown.map((d) => { const x0 = d.rows[0], reg0 = S.data.registers.find((r) => r.id === d.id) || {};
    return `<div class="card dts-card ${d.done ? "dts-done" : d.mine ? "dts-mine" : ""}">
      <div class="row" style="align-items:flex-start"><div class="grow"><div class="dts-t">${d.done ? "✅ " : ""}${h(x0.title)}</div>
        <div class="muted" style="font-size:12px">${[x0.version, reg0.date ? "Dated " + fds(reg0.date) : ""].filter(Boolean).map(h).join(" · ")}</div></div>
        <div class="row" style="gap:6px">${x0.file ? `<button class="btn sm ghost" data-docopen="${d.id}">📄 Open</button>` : x0.retro ? "" : `<span class="muted" style="font-size:11px">File not uploaded yet</span>`}
        ${d.rows.some((y) => y.sig) ? `<button class="btn sm ${d.done ? "red" : "ghost"}" data-dl="${d.id}">⬇ ${d.done ? "Download signed copy" : "Download (part signed)"}</button>` : ""}</div></div>
      <table class="dts-tb"><tr><th>Signer</th><th>Role</th><th>Document date</th><th>Status</th><th></th></tr>
      ${d.rows.map((x, i) => `<tr><td><b>${h(x.ext || (LOGINS[x.who] || {}).name || x.who)}</b></td><td class="muted">${h(x.role)}</td><td>${x.date ? fds(x.date) : '<span class="muted">—</span>'}</td><td>${status(x)}</td><td style="text-align:right">${act(x, i)}</td></tr>`).join("")}</table></div>`; }).join("") || `<p class="muted">Nothing in this list.</p>`}</div>
  <p class="muted" style="margin-top:8px">Signatures are made by each person on their own login with their personal code, or in person with a witness. Nobody can sign for someone else, and signed entries cannot be changed.</p>`;
};
/* Signed copy: the document itself (Word files are converted in the browser) followed by the signature page */
async function downloadSigned(docId) {
  const d = S.data.registers.find((r) => r.id === docId) || {}, f = d.file;
  let body = "", note = "";
  if (f && f.path && /\.docx$/i.test(f.name || f.path) && S.live) {
    toast("Preparing the signed copy…");
    try {
      if (!window.mammoth) await new Promise((res, rej) => { const sc = document.createElement("script"); sc.src = "https://cdnjs.cloudflare.com/ajax/libs/mammoth/1.6.0/mammoth.browser.min.js"; sc.onload = res; sc.onerror = rej; document.head.appendChild(sc); });
      const url = await fb.st.ref(f.path).getDownloadURL(); const buf = await (await fetch(url)).arrayBuffer();
      body = `<div class="sd-doc">${(await mammoth.convertToHtml({ arrayBuffer: buf })).value}</div><div style="page-break-before:always"></div>`;
    } catch (e) { note = "The document text could not be added automatically — print it from Documents and attach this signature page."; }
  } else if (f && f.path) note = "The document is a " + ((f.name || "").split(".").pop() || "file") + " — print it from Documents and attach this signature page.";
  $("#print").innerHTML = `<div class="sd">${body}${sigCertHTML(docId)}${note ? `<p style="font-size:10px;color:#B3261E">${h(note)}</p>` : ""}</div>`;
  audit(`Signed copy downloaded: ${d.title || docId}`);
  const imgs = $$("#print img"); await Promise.all(imgs.map((i) => (i.complete ? 1 : new Promise((r) => { i.onload = i.onerror = r; setTimeout(r, 5000); }))));
  setTimeout(() => window.print(), 300);
}
BIND.sign = (v) => {
  const items = signItems();
  $$("[data-sf]", v).forEach((b) => (b.onclick = () => { S.f.sign.show = b.dataset.sf; render(); }));
  $$("[data-dl]", v).forEach((b) => (b.onclick = () => downloadSigned(b.dataset.dl)));
  $$("[data-sign]", v).forEach((b) => (b.onclick = () => { const [id, i] = b.dataset.sign.split("|"); const it = items.filter((x) => x.docId === id)[+i];
    signModal(it, () => { const m = modal(`<h3>✅ Signed</h3><p>${h(it.title)} is signed and saved in HosFIRE.</p><div class="row"><button class="btn red" id="ds-dl">⬇ Download signed copy</button><button class="btn ghost" data-close>Close</button></div>`); $("#ds-dl", m).onclick = () => { m.close(); downloadSigned(id); }; }); }));
  $$("[data-cert]", v).forEach((b) => (b.onclick = () => { $("#print").innerHTML = sigCertHTML(b.dataset.cert); setTimeout(() => window.print(), 300); }));
  $$("[data-retro]", v).forEach((b) => (b.onclick = () => retroModal(b.dataset.retro)));
  $$("[data-paper]", v).forEach((b) => (b.onclick = () => { const [id, i] = b.dataset.paper.split("|"); paperModal(items.filter((x) => x.docId === id)[+i]); }));
  $$("[data-sfile]", v).forEach((a) => (a.onclick = (e) => { e.preventDefault(); const sg = S.data.sigs.find((x) => x.id === a.dataset.sfile); if (sg && sg.file) openFile(sg.file); }));
  $$("[data-admsign]", v).forEach((b) => (b.onclick = () => {
    const [id, i] = b.dataset.admsign.split("|"), it = items.filter((x) => x.docId === id)[+i], nm = (LOGINS[it.who] || {}).name || it.who;
    const link = location.href.split("#")[0].replace(/\?.*$/, "") + "#sign";
    const m = modal(`<h3>${h(it.title)}</h3><p class="muted">${h(it.role)} · <b>${h(nm)}</b></p>
      <div class="grid g2" style="margin-top:8px">
        <div class="card"><b>✍️ Sign in person</b><p class="muted">${h(nm)} is with you and draws their signature on this screen. You confirm you saw them sign.</p><button class="btn red" id="ad-in">Sign in person now</button></div>
        <div class="card"><b>📎 Record a paper signature</b><p class="muted">${h(nm)} has signed the printed copy. Upload the scan of the signed page.</p><button class="btn" id="ad-pp">Upload signed page</button></div>
        <div class="card"><b>🔗 Send them the link</b><p class="muted">They sign on their own login or phone; name and date are filled in.</p><button class="btn ghost" id="ad-ln">Copy link</button></div>
      </div><div class="row" style="margin-top:12px"><button class="btn ghost" data-close>Close</button></div>`);
    $("#ad-in", m).onclick = () => { m.close(); signModal(it, null, true); };
    $("#ad-pp", m).onclick = () => { m.close(); paperModal(it); };
    $("#ad-ln", m).onclick = () => { navigator.clipboard && navigator.clipboard.writeText(link); toast("Link copied"); };
  }));
  $$("[data-docopen]", v).forEach((b) => (b.onclick = () => { const d = S.data.registers.find((r) => r.id === b.dataset.docopen); if (d && d.file) openFile(d.file); }));
  $$("[data-other]", v).forEach((b) => (b.onclick = () => {
    const nm = (LOGINS[b.dataset.other] || {}).name || b.dataset.other, link = location.href.split("#")[0].replace(/\?.*$/, "") + "#sign";
    const m = modal(`<h3>${h(nm)} needs to sign this</h3><p>A signature only counts if the person makes it themselves, so ${h(nm)} signs on their own HosFIRE login (computer or the HosFIRE Mobile app). Their name and today's date are filled in for them — they just draw their signature and confirm.</p>
      <p>Send them this link:</p><div class="row"><input id="ol" value="${h(link)}" readonly class="grow" style="width:auto;flex:1"><button class="btn" id="oc">Copy</button></div>
      <div class="row" style="margin-top:12px"><button class="btn ghost" data-close>Close</button></div>`);
    $("#oc", m).onclick = () => { navigator.clipboard && navigator.clipboard.writeText(link); toast("Link copied"); };
  }));
};
function retroModal(k) {
  const id = "retro-" + k, st = S.data.registers.find((r) => r.id === id) || { rows: [] };
  const rows = JSON.parse(JSON.stringify(st.rows || []));
  const m = modal(`<h3>My retrospective statement (BHH-FS-22)</h3>
    <div class="warn">Write only what you can support from a source, and list the source on each line. Leave out anything you cannot support. This statement is dated today — it is not a record made at the time.</div>
    <p class="muted">Period covered: February 2026 to 25 October 2026 · Written on: <b>${fd(today())}</b></p>
    <div id="rt-rows"></div><button class="btn sm ghost" id="rt-add">+ Add a line</button>
    <label>Anything else to add</label><textarea id="rt-n">${h(st.notes || "")}</textarea>
    <div class="row" style="margin-top:12px"><button class="btn red" id="rt-save">Save and sign</button><button class="btn ghost" id="rt-draft">Save draft</button><button class="btn ghost" data-close>Cancel</button></div><div class="err" id="rt-e"></div>`);
  const draw = () => {
    $("#rt-rows", m).innerHTML = `<div class="tw"><table><tr><th>Date</th><th>Test or drill carried out</th><th>Call point / area</th><th>Source that confirms it</th><th>Source ref</th><th>Certain / probable</th><th></th></tr>${rows.map((r, i) => `<tr>
      <td><input type="date" data-r="${i}|date" value="${h(r.date)}" max="2026-10-25" min="2026-02-01" style="width:140px"></td>
      <td><select data-r="${i}|what">${["Weekly fire alarm test", "Fire drill", "Emergency lighting check", "Fire door check", "Extinguisher check", "Other"].map((o) => `<option ${r.what === o ? "selected" : ""}>${o}</option>`).join("")}</select></td>
      <td><input data-r="${i}|area" value="${h(r.area)}"></td>
      <td><select data-r="${i}|source">${["Paper testing sheet", ...HF_SOURCES.filter((x) => !/retrospective/i.test(x)), "My diary / phone / photos", "Duty handover notes"].map((o) => `<option ${r.source === o ? "selected" : ""}>${h(o)}</option>`).join("")}</select></td>
      <td><input data-r="${i}|ref" value="${h(r.ref)}" placeholder="page / task no."></td>
      <td><select data-r="${i}|cert">${["Certain", "Probable"].map((o) => `<option ${r.cert === o ? "selected" : ""}>${o}</option>`).join("")}</select></td>
      <td><button class="btn sm ghost" data-rd="${i}">✕</button></td></tr>`).join("") || `<tr><td colspan="7" class="muted">No lines yet.</td></tr>`}</table></div>`;
    $$("[data-r]", m).forEach((el) => (el.onchange = () => { const [i, f] = el.dataset.r.split("|"); rows[+i][f] = el.value; }));
    $$("[data-rd]", m).forEach((b) => (b.onclick = () => { rows.splice(+b.dataset.rd, 1); draw(); }));
  };
  draw();
  $("#rt-add", m).onclick = () => { rows.push({ date: "", what: "Weekly fire alarm test", area: "", source: "Paper testing sheet", ref: "", cert: "Certain" }); draw(); };
  const save = async (sign) => {
    const e = $("#rt-e", m);
    if (rows.some((r) => !r.date || !r.source)) return (e.textContent = "Every line needs a date and a source.");
    if (sign && !rows.length) return (e.textContent = "Add at least one line, or save a draft.");
    await put("registers", id, { kind: "retro", name: S.user.name, rows, notes: $("#rt-n", m).value.trim(), writtenOn: today() });
    audit(`Retrospective statement ${sign ? "saved for signing" : "draft saved"}: ${S.user.name}`); m.close();
    if (sign) setTimeout(() => signModal({ docId: id, title: `Retrospective statement — ${S.user.name} (BHH-FS-22)`, version: "written " + fds(today()), role: "Fire marshal" }), 200);
    else toast("Draft saved");
  };
  $("#rt-save", m).onclick = () => save(true); $("#rt-draft", m).onclick = () => save(false);
}

/* ============================================================ CERTIFICATES */
VIEWS.certs = () => {
  const rows = reg("cert").map((c) => ({ ...c, ...certState(c) })).sort((a, b) => natRef(a.ref, b.ref));
  return `<h2>Certificates and <span class="fl">service dates</span></h2>
  <p class="lead">Every contractor certificate, when it was last done and when it is next due. Upload the certificate PDF against each line.</p>
  <div class="row" style="margin-bottom:10px"><div class="grow"></div><button class="btn red" id="c-new">+ Add certificate</button></div>
  <div class="tw"><table><tr><th>Ref</th><th>Certificate</th><th>Contractor</th><th>Last done</th><th>Interval</th><th>Next due</th><th>Status</th><th>Certificate no.</th><th>File</th></tr>
  ${rows.map((c) => `<tr><td><b>${h(c.ref)}</b></td><td><a href="#" data-c="${c.id}" style="color:var(--navy);font-weight:700;text-decoration:none">${h(c.name)}</a>${c.notes ? `<div class="muted">${h(c.notes)}</div>` : ""}</td>
    <td>${h(c.contractor)}</td><td>${c.last ? fds(c.last) : "—"}</td><td>${c.months ? c.months + " months" : ""}</td><td>${c.next ? fds(c.next) : ""}</td><td>${pill(c.st)}</td><td>${h(c.certRef)}</td>
    <td>${c.file ? `<a href="#" data-open="${c.id}">View</a>` : `<span class="muted">Not uploaded</span>`}</td></tr>`).join("") || `<tr><td colspan="9" class="muted">No certificates yet.</td></tr>`}
  </table></div>`;
};
BIND.certs = (v) => {
  $("#c-new", v).onclick = () => editReg("cert", null);
  $$("[data-c]", v).forEach((a) => (a.onclick = (e) => { e.preventDefault(); editReg("cert", a.dataset.c); }));
  $$("[data-open]", v).forEach((a) => (a.onclick = (e) => { e.preventDefault(); openFile(S.data.registers.find((x) => x.id === a.dataset.open).file); }));
};

/* generic register editor (cert, doc, peep, permit) */
const REG_FIELDS = {
  cert: [["ref", "Ref"], ["name", "Certificate / service"], ["contractor", "Contractor"], ["last", "Last done", "date"], ["months", "Interval (months)", "number"], ["certRef", "Certificate / job number"], ["notes", "Notes", "textarea"]],
  doc: [["title", "Title"], ["cat", "Category", "select", HF_DOC_CATS], ["date", "Date of document", "date"], ["version", "Version / revision"], ["author", "Author / issued by"], ["notes", "Notes", "textarea"]],
  peep: [["guest", "Guest name / room"], ["needs", "Assistance needed"], ["plan", "Evacuation plan (who helps, route, refuge)", "textarea"], ["from", "From", "date"], ["to", "To", "date"], ["told", "Night staff told (name)"]],
  permit: [["no", "Permit number"], ["date", "Date", "date"], ["location", "Location"], ["work", "Work being done"], ["contractor", "Contractor / person doing the work"], ["authorisedBy", "Authorised by (hotel staff — not the contractor)"], ["watchEnd", "Fire watch ended (time)", "time"], ["closed", "Permit closed", "select", ["No", "Yes"]]]
};
const REG_FOLDER = { cert: "certificates", doc: "documents", peep: "peeps", permit: "permits" };
function editReg(kind, id) {
  const r = id ? S.data.registers.find((x) => x.id === id) : { kind };
  const fields = REG_FIELDS[kind];
  const m = modal(`<h3>${id ? "Edit" : "Add"} ${{ cert: "certificate", doc: "document", peep: "PEEP", permit: "hot work permit" }[kind]}</h3>
    ${fields.map(([k, l, t, opts]) => `<label>${h(l)}</label>${t === "textarea" ? `<textarea data-k="${k}">${h(r[k])}</textarea>` : t === "select" ? `<select data-k="${k}">${opts.map((o) => `<option ${r[k] === o ? "selected" : ""}>${h(o)}</option>`).join("")}</select>` : `<input type="${t || "text"}" data-k="${k}" value="${h(r[k])}">`}`).join("")}
    ${kind === "cert" || kind === "doc" || kind === "permit" ? `<label>File (PDF, photo or Word, up to 25 MB)</label>${r.file ? `<p class="muted">Current: <a href="#" id="rf-open">${h(r.file.name)}</a> · uploaded by ${h(r.file.uploadedBy)}. Choosing a new file replaces the link (the old file is kept in storage).</p>` : ""}<input type="file" id="rf">` : ""}
    <div class="row" style="margin-top:12px"><button class="btn red" id="rs">Save</button><button class="btn ghost" data-close>Cancel</button><div class="grow"></div>${id && isAdmin() ? `<button class="btn ghost" id="rd" style="color:var(--red)">Delete</button>` : ""}</div><div class="err" id="re"></div>`);
  const fo = $("#rf-open", m); if (fo) fo.onclick = (e) => { e.preventDefault(); openFile(r.file); };
  $("#rs", m).onclick = async () => {
    const o = { kind }; $$("[data-k]", m).forEach((el) => (o[el.dataset.k] = el.value.trim()));
    try {
      $("#rs", m).disabled = true;
      const fi = $("#rf", m); if (fi && fi.files[0]) { $("#re", m).textContent = "Uploading…"; o.file = await upload(REG_FOLDER[kind], fi.files[0]); }
      if (id) await put("registers", id, o); else await add("registers", o);
      audit(`${id ? "Updated" : "Added"} ${kind}: ${o.name || o.title || o.guest || o.no || ""}${o.file ? " (file uploaded)" : ""}`);
      m.close(); toast("Saved");
    } catch (e) { $("#rs", m).disabled = false; $("#re", m).textContent = e.message; }
  };
  const d = $("#rd", m); if (d) d.onclick = async () => { if (!confirmBox(m, "Delete this entry?")) return; await del("registers", id); audit(`Deleted ${kind} ${r.name || r.title || ""}`); m.close(); };
}

/* ============================================================ DOCUMENTS */
VIEWS.docs = () => {
  const f = S.f.doc || (S.f.doc = { cat: "" });
  let rows = reg("doc"); if (f.cat) rows = rows.filter((d) => d.cat === f.cat);
  rows.sort((a, b) => natRef(a.cat, b.cat) || natRef(b.date, a.date));
  return `<h2>Documents and <span class="fl">policies</span></h2>
  <p class="lead">Fire risk assessments (Soldorlet), the fire service letter, policies and procedures, contracts, statements and quotes. Files are stored privately in HosFIRE, never in the website code.</p>
  <div class="tabs2">${["", ...HF_DOC_CATS].map((c) => `<button data-dc="${h(c)}" class="${f.cat === c ? "on" : ""}">${c || "All"} (${c ? reg("doc").filter((d) => d.cat === c).length : reg("doc").length})</button>`).join("")}</div>
  <div class="row" style="margin-bottom:10px"><div class="grow"></div><button class="btn ghost" id="d-bulk">⬆ Upload several files</button><button class="btn red" id="d-new">+ Add document</button></div>
  <div class="tw"><table><tr><th>Document</th><th>Category</th><th>Date</th><th>Version</th><th>Issued by</th><th>File</th></tr>
  ${rows.map((d) => `<tr><td><a href="#" data-d="${d.id}" style="color:var(--navy);font-weight:700;text-decoration:none">${h(d.title)}</a>${d.notes ? `<div class="muted">${h(d.notes)}</div>` : ""}</td><td><select data-dcat="${d.id}" style="padding:5px 6px;font-size:13px;width:auto;max-width:170px">${(HF_DOC_CATS.includes(d.cat) ? HF_DOC_CATS : [d.cat, ...HF_DOC_CATS]).map((c) => `<option ${c === d.cat ? "selected" : ""}>${h(c)}</option>`).join("")}</select></td><td>${d.date ? fds(d.date) : ""}</td><td>${h(d.version)}</td><td>${h(d.author)}</td>
    <td>${d.file ? `<a href="#" data-open="${d.id}">View</a>` : `<span class="pill p-amb">Upload</span>`}</td></tr>`).join("") || `<tr><td colspan="6" class="muted">No documents.</td></tr>`}
  </table></div>`;
};
BIND.docs = (v) => {
  $$("[data-dc]", v).forEach((b) => (b.onclick = () => { S.f.doc.cat = b.dataset.dc; render(); }));
  $("#d-new", v).onclick = () => editReg("doc", null);
  $("#d-bulk", v).onclick = bulkUpload;
  $$("[data-dcat]", v).forEach((sl) => (sl.onchange = async () => { await put("registers", sl.dataset.dcat, { cat: sl.value }); toast("Moved to " + sl.value); }));
  $$("[data-d]", v).forEach((a) => (a.onclick = (e) => { e.preventDefault(); editReg("doc", a.dataset.d); }));
  $$("[data-open]", v).forEach((a) => (a.onclick = (e) => { e.preventDefault(); openFile(S.data.registers.find((x) => x.id === a.dataset.open).file); }));
};

/* Upload many files at once. A file named "doc-fra-rev1__Anything.pdf" (or
   "doc-eicr+cert-06__…") is attached to those entries; any other file becomes
   a new document named after the file. */
function bulkUpload() {
  const m = modal(`<h3>Upload several files</h3>
    <p class="muted">Choose all the files at once (you can select a whole folder's contents). Files from the "HosFIRE documents to upload" folder are matched to their entries automatically; any other file is added as a new document.</p>
    <div class="f2"><div><label>Category for new files</label><select id="bu-cat">${HF_DOC_CATS.map((c) => `<option ${c === "Other" ? "selected" : ""}>${h(c)}</option>`).join("")}</select></div><div></div></div>
    <input type="file" id="bu-f" multiple><div id="bu-list" class="muted" style="margin-top:8px"></div>
    <div class="row" style="margin-top:12px"><button class="btn red" id="bu-go">Upload</button><button class="btn ghost" data-close>Close</button></div><div class="err" id="bu-msg"></div>`);
  const fi = $("#bu-f", m);
  const plan = () => Array.from(fi.files).map((f) => { const i = f.name.indexOf("__"); const ids = i > 0 ? f.name.slice(0, i).split("+") : [];
    const known = ids.filter((id) => S.data.registers.some((r) => r.id === id)); return { f, ids, known, title: (i > 0 ? f.name.slice(i + 2) : f.name).replace(/\.[^.]+$/, "") }; });
  fi.onchange = () => { const P = plan(); $("#bu-list", m).innerHTML = `${P.length} files · ${P.filter((x) => x.known.length).length} match existing entries · ${P.filter((x) => !x.known.length).length} will be new documents`; };
  $("#bu-go", m).onclick = async () => {
    const P = plan(), msg = $("#bu-msg", m); if (!P.length) { msg.textContent = "Choose the files first."; return; }
    $("#bu-go", m).disabled = true; S.hold = true; let n = 0, fail = 0;
    for (const x of P) {
      msg.textContent = `Uploading ${n + fail + 1} of ${P.length}: ${x.title}`;
      try {
        const file = await upload("documents", x.f);
        if (x.known.length) { for (const id of x.known) await put("registers", id, { file }); }
        else {
          const kind = x.ids[0] && x.ids[0].startsWith("cert-") ? "cert" : "doc";
          await (x.ids[0] ? put("registers", x.ids[0], { kind, title: x.title, cat: $("#bu-cat", m).value, date: "", version: "", author: "", file }) : add("registers", { kind: "doc", title: x.title, cat: $("#bu-cat", m).value, date: "", version: "", author: "", file }));
        }
        n++;
      } catch (e) { fail++; console.warn(x.f.name, e); }
    }
    audit(`Bulk upload: ${n} file(s)${fail ? `, ${fail} failed` : ""}`);
    S.hold = false; render(); m.close();
    modal(`<h3>Upload finished</h3><p>${n} file${n === 1 ? "" : "s"} uploaded${fail ? `, <b style="color:var(--red)">${fail} failed</b> — try those again` : ""}.</p><button class="btn" data-close>OK</button>`);
  };
}

/* ============================================================ TRAINING */
function courseState(date, months) {
  if (!date) return { st: "missing" };
  if (!months) return { st: "ok" };
  const exp = addMonths(date, months), d = daysBetween(today(), exp);
  return { st: d < 0 ? "expired" : d <= 30 ? "soon" : "ok", exp };
}
const DEPTS = [["", "All departments"], ["admin", "Management / office"], ["reception", "Reception"], ["nights", "Nights"], ["maintenance", "Maintenance"], ["kitchen", "Kitchen"], ["bar", "Bar"], ["restaurant", "Restaurant / F&B"], ["housekeeping", "Housekeeping"], ["spa", "Spa"], ["other", "Other"]];
const deptName = (d) => (DEPTS.find((x) => x[0] === d) || [d, d || "—"])[1];
const evOf = (t, k) => ((t.ev || {})[k]) || {};
/* Department view of online training: induction, this month's refresher and HOD confirmation */
/* Online training — department summary, matrix and certificates */
const tSame = (a, b) => String(a || "").trim().toLowerCase() === String(b || "").trim().toLowerCase();
const tDeptOf = (x, all) => { const r = all.find((t) => tSame(t.name, x.name)); return (r && r.dept) || x.dept || "other"; };
function deptTrainTable(all, T) {
  const m1 = today().slice(0, 8) + "01", day = +today().slice(8, 10);
  const done = (t, mod) => T.some((x) => x.module === mod && tSame(x.name, t.name) && (mod !== "monthly" || (x.date || "") >= m1));
  const hasInd = (t) => done(t, "induction") || !!(t.courses || {}).induction;
  const bar = (n, of) => { const pc = of ? Math.round((n / of) * 100) : 0, col = n === of && of ? "var(--ok)" : day > 20 ? "var(--red)" : "var(--amber)";
    return `<div style="display:flex;align-items:center;gap:8px;min-width:130px"><b style="color:${col};min-width:44px">${n}/${of}</b><div style="flex:1;height:8px;background:#E6EAF0;border-radius:5px;overflow:hidden"><i style="display:block;height:100%;width:${pc}%;background:${col}"></i></div><span class="muted" style="min-width:34px;text-align:right">${pc}%</span></div>`; };
  let tot = { n: 0, ind: 0, mon: 0, hod: 0, depts: 0 };
  const rows = DEPTS.filter(([k]) => k).map(([k, l]) => {
    const ppl = all.filter((t) => (t.dept || "other") === k); if (!ppl.length && !T.some((x) => x.module === "hod" && x.dept === k)) return "";
    const noInd = ppl.filter((t) => !hasInd(t)), noMon = ppl.filter((t) => !done(t, "monthly"));
    const hod = T.filter((x) => x.module === "hod" && x.dept === k).sort((a, b) => ms(b.createdAt) - ms(a.createdAt))[0];
    tot.n += ppl.length; tot.ind += ppl.length - noInd.length; tot.mon += ppl.length - noMon.length; tot.depts++; if (hod) tot.hod++;
    return `<tr><td><b>${h(l)}</b><div class="muted">${ppl.length} staff</div></td><td>${bar(ppl.length - noInd.length, ppl.length)}</td><td>${bar(ppl.length - noMon.length, ppl.length)}</td>
      <td style="font-size:12px">${noInd.length ? `<b>Induction:</b> ${noInd.map((t) => h(t.name)).join(", ")}<br>` : ""}${noMon.length ? `<b>Refresher:</b> ${noMon.map((t) => h(t.name)).join(", ")}` : '<span class="muted">Nobody outstanding</span>'}${k === "housekeeping" ? (() => { const CC = HF_COURSES.find((c) => c[0] === "coshh"), ok = (t) => ["ok", "soon"].includes(courseState((t.courses || {}).coshh, CC[2]).st), no = ppl.filter((t) => !ok(t)); return `<div style="margin-top:6px;padding-top:6px;border-top:1px dashed var(--line)"><b style="color:#0E7C66">COSHH ${ppl.length - no.length}/${ppl.length}:</b> ${no.length ? no.map((t) => h(t.name)).join(", ") : "everyone in date"}</div>`; })() : ""}</td>
      <td>${hod ? `<a href="#" data-tcert="${hod.id}" style="color:var(--ok);font-weight:700;text-decoration:none">✓ ${h(hod.name)}</a><br><span class="muted">${fds(hod.date)}</span>` : '<span style="color:var(--red);font-weight:700">Not yet</span>'}</td></tr>`; }).join("");
  return `<details style="margin-top:8px" open><summary style="cursor:pointer;font-weight:700">By department — how many have done it, and who is outstanding (refresher deadline: 20th)</summary>
    <div class="tw"><table><tr><th>Department</th><th>Induction</th><th>${h(MON[+today().slice(5, 7) - 1])} refresher</th><th>Outstanding</th><th>HOD manual confirmed</th></tr>${rows}
    <tr style="background:#F2F5F9"><td><b>All departments</b><div class="muted">${tot.n} staff</div></td><td>${bar(tot.ind, tot.n)}</td><td>${bar(tot.mon, tot.n)}</td><td></td><td><b>${tot.hod}/${tot.depts}</b> confirmed</td></tr></table></div></details>`;
}
function tMatrix(all, T) {
  const cur = today().slice(0, 7), months = []; for (let m = "2026-10"; m <= cur && months.length < 12; m = addMonths(m + "-01", 1).slice(0, 7)) months.push(m);
  const first = (name, mod, ym) => T.filter((x) => x.module === mod && tSame(x.name, name) && (!ym || (x.date || "").slice(0, 7) === ym)).sort((a, b) => (a.date || "").localeCompare(b.date || ""))[0];
  const dd = (d) => { const p = parse(d); return `${p.getDate()} ${MON[p.getMonth()].slice(0, 3)}`; };
  const cellOf = (x, label) => x ? `<td style="background:var(--okbg);text-align:center"><a href="#" data-tcert="${x.id}" title="Show the certificate" style="color:var(--ok);font-weight:800;text-decoration:none">✓ ${dd(x.date)}</a></td>` : `<td style="text-align:center;color:#B0B8C4">${label || "—"}</td>`;
  const depts = DEPTS.filter(([k]) => k && all.some((t) => (t.dept || "other") === k));
  return `<details style="margin-top:8px"><summary style="cursor:pointer;font-weight:700">Training matrix by department — click a ✓ to see the certificate</summary>
    ${depts.map(([k, l]) => { const ppl = all.filter((t) => (t.dept || "other") === k).sort((a, b) => natRef(a.name, b.name));
      const nInd = ppl.filter((t) => first(t.name, "induction") || (t.courses || {}).induction).length, nMon = ppl.filter((t) => first(t.name, "monthly", cur)).length;
      return `<details style="margin:8px 0 0 10px"><summary style="cursor:pointer"><b>${h(l)}</b> <span class="muted">— induction ${nInd}/${ppl.length} · ${h(MON[+cur.slice(5, 7) - 1])} refresher ${nMon}/${ppl.length}</span></summary>
        <div class="tw"><table><tr><th>Name</th><th style="text-align:center">Induction</th>${months.map((m) => `<th style="text-align:center">${h(MON[+m.slice(5, 7) - 1].slice(0, 3))} ${m.slice(2, 4)}<br><span style="font-weight:400;text-transform:none">refresher</span></th>`).join("")}</tr>
        ${ppl.map((t) => { const ind = first(t.name, "induction"), off = !ind && (t.courses || {}).induction;
          return `<tr><td><b>${h(t.name)}</b>${t.role ? `<div class="muted">${h(t.role)}</div>` : ""}</td>${ind ? cellOf(ind) : off ? `<td style="text-align:center;background:#F4F6F8" title="Recorded on paper / in the matrix — not online">${dd(off)}<div class="muted" style="font-size:11px">recorded</div></td>` : cellOf(null)}${months.map((m) => cellOf(first(t.name, "monthly", m), m === cur ? "due" : "—")).join("")}</tr>`; }).join("")}</table></div></details>`; }).join("")}</details>`;
}
function tCert(x) {
  const all = reg("training"), dept = deptName(tDeptOf(x, all)), hod = x.module === "hod";
  const html = `<div style="border:3px solid #163C6A;border-top:10px solid #C62828;border-radius:12px;padding:26px 22px;text-align:center;font-family:inherit;color:#14243A;background:#fff">
    <img src="assets/marketing/logos/logo-blue-crop.png" style="height:64px" onerror="this.style.display='none'">
    <div style="letter-spacing:.16em;text-transform:uppercase;color:#C62828;font-weight:800;margin-top:12px">${hod ? "Head of department confirmation" : "Certificate of completion"}</div>
    <h2 style="margin:10px 0 4px;color:#163C6A">${h(x.title)}</h2>
    <p style="font-size:22px;margin:14px 0 4px"><b>${h(x.name)}</b></p><p class="muted" style="margin:0">${h(dept)}</p>
    <p style="margin:14px 0">${hod ? "confirmed" : `completed this ${x.module === "kt" ? "kitchen food safety, allergens and chemicals" : x.module === "hk" ? "housekeeping health, safety and standards" : x.module === "coshh" ? "health and safety" : x.module === "hkstd" ? "housekeeping" : "fire safety"} training`} on <b>${h(fd(x.date))}</b>${hod ? "" : `<br>Score ${x.score} out of ${x.total}`}${["coshh", "hkstd", "hk", "kt"].includes(x.module) ? `<br><span class="muted">Valid for 12 months</span>` : ""}</p>
    ${x.sig ? `<img src="${x.sig}" style="height:70px;border-bottom:1px solid #9AA5B1;padding:0 30px"><div class="muted">Signature</div>` : ""}
    <p class="muted" style="margin-top:16px;font-size:12px">${h(HF_HOTEL.name)} · recorded in HosFIRE ${x.createdAt ? "at " + new Date(ms(x.createdAt)).toLocaleString("en-GB") : ""} · ${x.module === "kt" ? "Kitchen compliance (HosFIRE → Kitchen)" : x.module === "hk" ? "Policy BHH-HK-01 Housekeeping Health, Safety and COSHH" : x.module === "coshh" ? "Policy BHH-HK-01 Housekeeping COSHH and Safe Cleaning" : x.module === "hkstd" ? "Housekeeping room standards: the 5-step loop and room inspection" : "Fire Safety Manager: " + h(HF_FIRE_MANAGER.name)}</p></div>`;
  const m = modal(`${html}<div class="row" style="margin-top:12px"><button class="btn red" id="tc-pr">🖨 Print certificate</button><button class="btn ghost" data-close>Close</button></div>`);
  $("#tc-pr", m).onclick = () => { $("#print").innerHTML = `<div style="padding:30mm 20mm">${html}</div>`; m.close(); printPortrait(); };
}
VIEWS.training = () => {
  const f = S.f.trn || (S.f.trn = { dept: "", q: "", show: "all" });
  const all = reg("training");
  let rows = all.slice();
  if (f.dept) rows = rows.filter((t) => (t.dept || "other") === f.dept);
  if (f.q) { const q = f.q.toLowerCase(); rows = rows.filter((t) => `${t.name} ${t.role}`.toLowerCase().includes(q)); }
  if (f.show === "gaps") rows = rows.filter((t) => !(t.courses || {}).induction || !evOf(t, "induction").confirmed || courseState((t.courses || {}).refresher, 12).st !== "ok");
  if (f.show === "unconfirmed") rows = rows.filter((t) => (t.courses || {}).induction && !evOf(t, "induction").confirmed);
  rows.sort((a, b) => (b.marshal ? 1 : 0) - (a.marshal ? 1 : 0) || natRef(a.dept, b.dept) || natRef(a.name, b.name));
  const n = all.length, ind = all.filter((t) => (t.courses || {}).induction).length, conf = all.filter((t) => evOf(t, "induction").confirmed).length;
  const ref = all.filter((t) => courseState((t.courses || {}).refresher, 12).st === "ok").length;
  const proc = all.filter((t) => (t.courses || {}).procedure).length;
  const night = all.filter((t) => t.shift === "Night"), nightOk = night.filter((t) => (t.courses || {}).induction).length;
  const RC = HF_COURSES.find((c) => c[0] === "reception"), recp = all.filter((t) => courseApplies(t, RC)), recpOk = recp.filter((t) => (t.courses || {}).reception).length;
  const bg = { missing: "#f4f4f4", ok: "var(--okbg)", soon: "var(--ambbg)", expired: "var(--redbg)" };
  const pc = (a) => (n ? Math.round((a / n) * 100) : 0);
  return `<div class="row"><div class="grow"><h2>Training <span class="fl">matrix</span></h2>
  <p class="lead">Fire training for every member of staff (RRO 2005 Art. 21): induction, annual refresher, fire marshal course, extinguisher use, the Fire Action Procedure briefing and drills. A date shows training was given; <b>✓</b> means the evidence (signed attendance sheet or certificate) has been seen.</p></div>
  <div class="row"><button class="btn ghost" id="t-cards">🪪 Training cards (PDF)</button><button class="btn ghost" id="t-records">📄 Attendance records (PDF)</button><button class="btn red" id="t-session">+ Record a training session</button></div></div>
  ${(() => { const base = location.href.split("#")[0].replace(/[^/]*$/, ""), m1 = today().slice(0, 8) + "01", T = S.data.tlog || [], ind = T.filter((x) => x.module === "induction"), mon = T.filter((x) => x.module === "monthly" && (x.date || "") >= m1), staffN = all.length;
    return `<div class="card" style="margin-bottom:12px;border-left:6px solid var(--red)"><div class="row" style="align-items:flex-start"><div class="grow"><h3 style="margin-top:0">🎓 HosFIRE Training — online for all staff</h3>
      <p class="muted" style="margin:0 0 6px">Every member of staff completes the <b>fire safety induction</b> (new starters before their first shift) and the <b>monthly refresher</b>. Each completion is signed and updates this matrix automatically. Staff code: <b>${h(HF_KIOSK_CODE)}</b>.</p>
      <div class="row" style="gap:8px;flex-wrap:wrap"><input readonly value="${h(base)}hosfire-training.html" style="flex:1;min-width:260px" onclick="this.select()"><button class="btn sm" id="t-qr">🖨 QR posters (training and checks)</button></div></div>
      <div style="min-width:220px"><div class="n" style="font-size:26px;font-weight:900;color:var(--navy)">${new Set(ind.map((x) => x.name)).size} / ${staffN}</div><div class="muted">completed the online induction</div>
      <div class="n" style="font-size:26px;font-weight:900;color:var(--navy);margin-top:6px">${new Set(mon.map((x) => x.name)).size} / ${staffN}</div><div class="muted">this month's refresher (${h(hfMonthlyTopic()[0])})</div></div></div>
      ${deptTrainTable(all, T)}
      ${T.length ? `<details style="margin-top:8px"><summary style="cursor:pointer;font-weight:700">Recent online completions (${T.length})</summary><div class="tw"><table><tr><th>Date</th><th>Name</th><th>Department</th><th>Training</th><th>Score</th><th>Signature</th><th></th></tr>${T.slice().sort((a, b) => ms(b.createdAt) - ms(a.createdAt)).slice(0, 60).map((x) => `<tr data-tcert="${x.id}" style="cursor:pointer" title="Show the certificate"><td>${fds(x.date)}</td><td><b>${h(x.name)}</b></td><td>${h(deptName(tDeptOf(x, all)))}</td><td>${h(x.title)}</td><td>${x.module === "hod" ? "—" : `${x.score}/${x.total}`}</td><td>${x.sig ? `<img src="${x.sig}" style="height:28px">` : ""}</td><td><span class="btn sm ghost">🎓 Certificate</span></td></tr>`).join("")}</table></div></details>` : ""}
      ${tMatrix(all, T)}</div>`; })()}
  <div class="grid g6" style="margin-bottom:12px">
    <div class="card tile"><div class="n">${n}</div><div class="l">Staff on the matrix</div></div>
    <div class="card tile ${pc(ind) >= 90 ? "g" : "a"}"><div class="n">${pc(ind)}%</div><div class="l">Fire training recorded (${ind})</div></div>
    <div class="card tile ${pc(conf) >= 90 ? "g" : "r"}"><div class="n">${pc(conf)}%</div><div class="l">Evidence confirmed (${conf})</div></div>
    <div class="card tile ${pc(proc) >= 90 ? "g" : "r"}"><div class="n">${proc}</div><div class="l">Briefed on Fire Action Procedure</div></div>
    <div class="card tile ${night.length && nightOk === night.length ? "g" : "r"}"><div class="n">${nightOk}/${night.length}</div><div class="l">Night staff trained</div></div>
    <div class="card tile ${recp.length && recpOk === recp.length ? "g" : "r"}"><div class="n">${recpOk}/${recp.length}</div><div class="l">Reception &amp; nights briefed on the alarm procedure</div></div>
  </div>
  <div class="grid g4" style="margin-bottom:12px">${marshals().map((nm) => { const t = all.find((r) => r.name === nm) || { courses: {} }; const c = t.courses || {};
    return `<div class="card tile ${c.marshal ? "g" : "r"}"><div class="l">Fire marshal</div><div style="font-weight:900;font-size:17px;color:var(--navy)">${h(nm)}</div><div class="muted">Marshal course: ${c.marshal ? fds(c.marshal) : "date not recorded"}</div></div>`; }).join("")}</div>
  <div class="row" style="margin-bottom:10px">
    <select id="tf-dept" style="width:auto">${DEPTS.map(([k, l]) => `<option value="${k}" ${f.dept === k ? "selected" : ""}>${l}${k ? ` (${all.filter((t) => (t.dept || "other") === k).length})` : ""}</option>`).join("")}</select>
    <select id="tf-show" style="width:auto">${[["all", "Everyone"], ["gaps", "Gaps only"], ["unconfirmed", "Date recorded, evidence not confirmed"]].map(([k, l]) => `<option value="${k}" ${f.show === k ? "selected" : ""}>${l}</option>`).join("")}</select>
    <input id="tf-q" placeholder="Search name or role" value="${h(f.q)}" style="width:220px"><span class="muted">${rows.length} shown</span><div class="grow"></div>
    <button class="btn ghost" id="t-new">+ Add staff member</button>
  </div>
  <div class="tw"><table><tr><th>Name</th><th>Role / department</th><th>Shift</th><th>Started</th>${HF_COURSES.map(([, l, mo]) => `<th>${h(l)}${mo ? `<br><span style="font-weight:400;text-transform:none">every ${mo} months</span>` : ""}</th>`).join("")}<th>Card</th></tr>
  ${rows.map((t) => `<tr><td><a href="#" data-t="${t.id}" style="color:var(--navy);font-weight:700;text-decoration:none">${h(t.name)}</a>${t.marshal ? ` <span class="pill p-red">Marshal</span>` : ""}${t.note ? `<div class="muted" style="font-size:11px">${h(t.note)}</div>` : ""}</td>
    <td>${h(t.role)}<div class="muted" style="font-size:11px">${h(deptName(t.dept))}</div></td><td>${h(t.shift || "")}</td><td>${t.start ? fds(t.start) : '<span class="muted">—</span>'}</td>
    ${HF_COURSES.map((cc) => { const [k, , mo] = cc; if (!courseApplies(t, cc)) return `<td class="muted" style="text-align:center">n/a</td>`; const d = (t.courses || {})[k]; const st = courseState(d, mo); const ev = evOf(t, k);
      return `<td class="tcell" data-cell="${t.id}|${k}" title="Click to add or change the date" style="background:${bg[st.st]};cursor:pointer">${d ? `${fds(d)} ${ev.confirmed ? '<b style="color:var(--ok)" title="Evidence seen">✓</b>' : '<span title="Evidence not yet confirmed" style="color:var(--amber);font-weight:900">?</span>'}<br><a href="#" data-ccard="${t.id}|${k}" title="Download the card for this course" style="text-decoration:none;font-size:12px">🪪 card</a>` : "—"}${st.exp && st.st !== "ok" ? `<br><small>due ${fds(st.exp)}</small>` : ""}</td>`; }).join("")}
    <td>${Object.values(t.courses || {}).some(Boolean) ? `<button class="btn sm ghost" data-card="${t.id}" title="All training on one card">🪪 Card</button>` : '<span class="muted">—</span>'}</td></tr>`).join("") || `<tr><td colspan="${5 + HF_COURSES.length}" class="muted">No staff match.</td></tr>`}
  </table></div>
  <p class="muted" style="margin-top:8px">Click any training cell to add or change a date. ✓ evidence seen · <b style="color:var(--amber)">?</b> date recorded, evidence still to be confirmed · green in date · amber due within 30 days · red overdue · grey no record.</p>`;
};
BIND.training = (v) => {
  $$("[data-tcert]", v).forEach((el) => (el.onclick = (e) => { e.preventDefault(); const x = (S.data.tlog || []).find((y) => y.id === el.dataset.tcert); if (x) tCert(x); }));
  const qb = $("#t-qr", v); if (qb) qb.onclick = async () => {
    const base = location.href.split("#")[0].replace(/[^/]*$/, "");
    if (!window.QRCode) await new Promise((res, rej) => { const sc = document.createElement("script"); sc.src = "https://cdnjs.cloudflare.com/ajax/libs/qrcodejs/1.0.0/qrcode.min.js"; sc.onload = res; sc.onerror = rej; document.head.appendChild(sc); });
    const P = [["HosFIRE Training", "Fire safety training for every member of staff", "New staff: complete the fire safety induction before your first shift. Everyone: the monthly refresher, every month. Scan, enter the staff code, choose your name and follow the steps — about 15 minutes for the induction, 3 for the refresher.", base + "hosfire-training.html"],
      ["HosFIRE Checks", "Front desk fire safety checks", "Daily, weekly and monthly fire checks, extinguisher checks and fire alarm activations. Scan, enter the staff code and your name, pick the check and record it. Anything wrong goes straight to the Fire Safety Manager.", base + "hosfire-checks.html"]];
    $("#print").innerHTML = P.map(([t, s2, d, u], i) => `<div style="${i ? "page-break-before:always;" : ""}text-align:center;padding:14mm 10mm;font-family:inherit"><img src="assets/marketing/logos/logo-blue-transparent.png" style="height:34mm"><h1 style="font-size:34px;color:#2C3E50;margin:8mm 0 2mm">${t}</h1><div style="font-size:18px;color:#B3261E;font-weight:800">${s2}</div><div id="qr${i}" style="display:inline-block;margin:10mm 0;padding:5mm;border:3px solid #2C3E50;border-radius:10px"></div><p style="font-size:15px;max-width:150mm;margin:0 auto 4mm">${d}</p><p style="font-size:13px;color:#555">${u}</p><p style="font-size:18px;margin-top:6mm">Staff code: <b>ask your manager</b></p></div>`).join("");
    P.forEach(([, , , u], i) => new QRCode($("#qr" + i), { text: u, width: 260, height: 260 }));
    setTimeout(() => printPortrait(), 600);
  };
  const f = S.f.trn;
  $("#tf-dept", v).onchange = (e) => { f.dept = e.target.value; render(); };
  $("#tf-show", v).onchange = (e) => { f.show = e.target.value; render(); };
  $("#tf-q", v).onchange = (e) => { f.q = e.target.value; render(); };
  const edit = (id) => {
    const t = id ? S.data.registers.find((x) => x.id === id) : { kind: "training", courses: {}, ev: {} };
    const m = modal(`<h3>${id ? h(t.name) : "Add staff member"}</h3>
      <div class="f2"><div><label>Name</label><input data-k="name" value="${h(t.name)}"></div><div><label>Role</label><input data-k="role" value="${h(t.role)}"></div>
      <div><label>Department</label><select data-k="dept">${DEPTS.slice(1).map(([k, l]) => `<option value="${k}" ${t.dept === k ? "selected" : ""}>${l}</option>`).join("")}</select></div>
      <div><label>Shift</label><select data-k="shift">${["Day", "Night", "Both"].map((x) => `<option ${t.shift === x ? "selected" : ""}>${x}</option>`).join("")}</select></div>
      <div><label>Start date</label><input type="date" data-k="start" value="${h(t.start)}"></div>
      <div><label>Fire marshal</label><select data-k="marshal"><option value="">No</option><option value="1" ${t.marshal ? "selected" : ""}>Yes</option></select></div></div>
      <label>Training</label>
      <div class="tw"><table><tr><th>Course</th><th>Date given</th><th>Evidence seen</th></tr>${HF_COURSES.map(([k, l]) => { const ev = evOf(t, k);
        return `<tr><td>${h(l)}</td><td><input type="date" data-c="${k}" value="${h((t.courses || {})[k])}"></td><td><label class="row" style="text-transform:none;margin:0;font-size:13px;color:var(--ink)"><input type="checkbox" data-e="${k}" ${ev.confirmed ? "checked" : ""} style="width:auto"> ${ev.confirmed ? `by ${h(ev.by || "")} ${ev.at ? fds(ev.at) : ""}` : "Confirm"}</label></td></tr>`; }).join("")}</table></div>
      <label>Note</label><input data-k="note" value="${h(t.note)}">
      <p class="muted">Only enter a date when the training was actually given. Tick "Evidence seen" once you have the signed attendance sheet or certificate (upload it with "Record a training session" or in Documents).</p>
      <div class="row" style="margin-top:12px"><button class="btn red" id="ts">Save</button><button class="btn ghost" data-close>Cancel</button><div class="grow"></div>${id && isAdmin() ? `<button class="btn ghost" id="td" style="color:var(--red)">Delete</button>` : ""}</div><div class="err"></div>`);
    $("#ts", m).onclick = async () => {
      const o = { kind: "training", courses: {}, ev: JSON.parse(JSON.stringify(t.ev || {})) };
      $$("[data-k]", m).forEach((el) => (o[el.dataset.k] = el.value.trim())); o.marshal = !!o.marshal;
      $$("[data-c]", m).forEach((el) => (o.courses[el.dataset.c] = el.value));
      $$("[data-e]", m).forEach((el) => { const k = el.dataset.e, was = !!(o.ev[k] || {}).confirmed;
        if (el.checked && !was) o.ev[k] = { ...(o.ev[k] || {}), confirmed: true, by: S.user.name, at: today() };
        if (!el.checked && was) o.ev[k] = { ...(o.ev[k] || {}), confirmed: false }; });
      if (!o.name) return;
      if (id) await put("registers", id, o, false); else await add("registers", o);
      audit(`Training record ${id ? "updated" : "added"}: ${o.name}`); m.close(); toast("Saved");
    };
    const d = $("#td", m); if (d) d.onclick = async () => { if (!confirmBox(m, "Delete this person from the matrix?")) return; await del("registers", id); m.close(); };
  };
  $("#t-new", v).onclick = () => edit(null);
  $$("[data-cell]", v).forEach((td) => (td.onclick = () => {
    const [id, k] = td.dataset.cell.split("|"), t = S.data.registers.find((x) => x.id === id), ev = evOf(t, k), lab = HF_COURSES.find((c) => c[0] === k)[1];
    const m = modal(`<h3>${h(t.name)} — ${h(lab)}</h3>
      <div class="f2"><div><label>Date training was given</label><input type="date" id="tc-d" max="${today()}" value="${h((t.courses || {})[k])}"></div><div><label>Trainer</label><input id="tc-t" value="${h(ev.trainer || HF_FIRE_MANAGER.name)}"></div></div>
      <label>Signed attendance sheet or certificate (optional)</label><input type="file" id="tc-f" accept="image/*,.pdf">
      <label class="row" style="text-transform:none;font-size:14px;color:var(--ink)"><input type="checkbox" id="tc-c" ${ev.confirmed ? "checked" : ""} style="width:auto"> Evidence seen (signed sheet or certificate)</label>
      ${ev.note ? `<p class="muted">${h(ev.note)}</p>` : ""}
      <div class="row" style="margin-top:12px"><button class="btn red" id="tc-s">Save</button><button class="btn ghost" data-close>Cancel</button><div class="grow"></div><button class="btn ghost" id="tc-x" style="color:var(--red)">Clear date</button></div><div class="err" id="tc-e"></div>`);
    const save = async (clear) => {
      try {
        const courses = { ...(t.courses || {}) }, evs = { ...(t.ev || {}) };
        if (clear) { delete courses[k]; delete evs[k]; }
        else {
          const d = $("#tc-d", m).value; if (!d) { $("#tc-e", m).textContent = "Enter the date."; return; }
          let sheet = (evs[k] || {}).sheet || ""; const fi = $("#tc-f", m).files[0];
          if (fi) { $("#tc-e", m).textContent = "Uploading…"; const up = await upload("training", fi); sheet = up.path;
            await add("registers", { kind: "doc", title: `Training evidence — ${t.name} — ${lab} — ${fds(d)}`, cat: "Training", date: d, version: "", author: $("#tc-t", m).value.trim(), file: up }); }
          courses[k] = d;
          const conf = $("#tc-c", m).checked;
          evs[k] = { ...(evs[k] || {}), confirmed: conf, trainer: $("#tc-t", m).value.trim(), sheet, ...(conf && !(evs[k] || {}).confirmed ? { by: S.user.name, at: today() } : {}) };
        }
        await put("registers", id, { courses, ev: evs }); audit(`Training ${clear ? "cleared" : "updated"}: ${t.name} — ${lab}`); m.close(); toast("Saved");
      } catch (e) { $("#tc-e", m).textContent = e.message; }
    };
    $("#tc-s", m).onclick = () => save(false); $("#tc-x", m).onclick = () => save(true);
  }));
  const cardHTML = (t) => { const c = t.courses || {}; const done = HF_COURSES.filter(([k]) => c[k]);
    return `<div class="tcard"><div class="tch"><img src="assets/marketing/logos/logo-blue-transparent.png" onerror="this.style.display='none'"><div><b>Fire safety training card</b><span>${h(HF_HOTEL.name)}</span></div></div>
      <div class="tcn">${h(t.name)}${t.marshal ? ' <span class="tcm">FIRE MARSHAL</span>' : ""}</div><div class="tcr">${h(t.role)} · ${h(deptName(t.dept))}${t.shift === "Night" ? " · Night" : ""}</div>
      <table>${done.map(([k, l, mo]) => { const ev = evOf(t, k), st = courseState(c[k], mo); return `<tr><td>${h(l)}</td><td>${fds(c[k])}</td><td>${mo ? "due " + fds(addMonths(c[k], mo)) : ""}</td><td>${ev.confirmed ? "✓ verified" : "to confirm"}</td></tr>`; }).join("") || `<tr><td colspan="4">No training recorded yet</td></tr>`}</table>
      <div class="tcf">Fire Safety Manager: ${h(HF_FIRE_MANAGER.name)} · Printed ${fds(today())} from HosFIRE</div></div>`; };
  const printCards = (list, title) => { $("#print").innerHTML = `<div class="tcards">${list.map(cardHTML).join("")}</div>`; audit(`Training cards printed: ${title}`); setTimeout(() => window.print(), 300); };
  $$("[data-card]", v).forEach((a) => (a.onclick = (e) => { e.preventDefault(); e.stopPropagation(); const t = S.data.registers.find((x) => x.id === a.dataset.card); printCards([t], t.name); }));
  const courseCard = (t, k) => { const [, l, mo] = HF_COURSES.find((c) => c[0] === k), d = (t.courses || {})[k], ev = evOf(t, k);
    return `<div class="tcard"><div class="tch"><img src="assets/marketing/logos/logo-blue-transparent.png" onerror="this.style.display='none'"><div><b>Fire training — completed</b><span>${h(HF_HOTEL.name)}</span></div></div>
      <div class="tcn">${h(t.name)}${t.marshal ? ' <span class="tcm">FIRE MARSHAL</span>' : ""}</div><div class="tcr">${h(t.role)} · ${h(deptName(t.dept))}</div>
      <table><tr><td><b>Course</b></td><td>${h(l)}</td></tr><tr><td><b>Completed</b></td><td>${fd(d)}</td></tr>
      <tr><td><b>Trainer</b></td><td>${h(ev.trainer || "")}</td></tr><tr><td><b>Next due</b></td><td>${mo ? fds(addMonths(d, mo)) : "No renewal"}</td></tr>
      <tr><td><b>Evidence</b></td><td>${ev.confirmed ? "✓ verified — signed sheet / certificate seen" : "to confirm — signed sheet not yet seen"}</td></tr></table>
      <div class="tcf">Fire Safety Manager: ${h(HF_FIRE_MANAGER.name)} · Printed ${fds(today())} from HosFIRE</div></div>`; };
  $$("[data-ccard]", v).forEach((a) => (a.onclick = (e) => { e.preventDefault(); e.stopPropagation();
    const [id, k] = a.dataset.ccard.split("|"), t = S.data.registers.find((x) => x.id === id);
    $("#print").innerHTML = `<div class="tcards">${courseCard(t, k)}</div>`; audit(`Training card printed: ${t.name} — ${k}`); setTimeout(() => window.print(), 300); }));
  $("#t-cards", v).onclick = () => {
    const all = reg("training");
    const m = modal(`<h3>Training cards</h3><p class="muted">A small card for each person showing their fire training, dates, when it is due and whether the evidence is verified. Eight cards print on each A4 page — choose "Save as PDF" to download.</p>
      <div class="f2"><div><label>Who</label><select id="tk-w"><option value="done">Everyone with training recorded (${all.filter((t) => (t.courses || {}).induction).length})</option><option value="verified">Only fully verified (${all.filter((t) => (t.courses || {}).induction && evOf(t, "induction").confirmed).length})</option><option value="all">Everyone (${all.length})</option></select></div>
      <div><label>Department</label><select id="tk-d">${DEPTS.map(([k, l]) => `<option value="${k}">${l}</option>`).join("")}</select></div></div>
      <div class="row" style="margin-top:12px"><button class="btn red" id="tk-go">⬇ Download cards (PDF)</button><button class="btn ghost" data-close>Close</button></div>`);
    $("#tk-go", m).onclick = () => { const w = $("#tk-w", m).value, d = $("#tk-d", m).value;
      let L = all.filter((t) => w === "all" || (t.courses || {}).induction); if (w === "verified") L = L.filter((t) => evOf(t, "induction").confirmed); if (d) L = L.filter((t) => (t.dept || "other") === d);
      L.sort((a, b) => natRef(a.dept, b.dept) || natRef(a.name, b.name)); m.close(); printCards(L, `${L.length} cards`); };
  };
  $("#t-records", v).onclick = () => {
    const sess = {};
    reg("training").forEach((t) => Object.entries(t.courses || {}).forEach(([k, d]) => { if (!d) return; const key = k + "|" + d; (sess[key] = sess[key] || []).push(t); }));
    const keys = Object.keys(sess).sort((a, b) => natRef(b.split("|")[1], a.split("|")[1]));
    const m = modal(`<h3>Training attendance records</h3><p class="muted">One record for each course and date recorded on the matrix. Download it as a PDF (choose "Save as PDF" in the print window) for the inspector or the staff file.</p>
      <div class="tw"><table><tr><th>Date</th><th>Course</th><th>Staff</th><th>Evidence seen</th><th></th></tr>
      ${keys.map((key) => { const [k, d] = key.split("|"), L = sess[key], c = L.filter((t) => evOf(t, k).confirmed).length;
        return `<tr><td>${fds(d)}</td><td>${h(HF_COURSES.find((x) => x[0] === k)[1])}</td><td>${L.length}</td><td>${c === L.length ? pill("Done") : `${c} of ${L.length}`}</td><td><button class="btn sm" data-pdf="${key}">⬇ PDF</button></td></tr>`; }).join("") || `<tr><td colspan="5" class="muted">No training dates recorded yet.</td></tr>`}</table></div>
      <div class="row" style="margin-top:12px"><button class="btn ghost" id="t-allpdf">⬇ Full training matrix (PDF)</button><div class="grow"></div><button class="btn" data-close>Close</button></div>`);
    const head = (title) => `<div style="display:flex;align-items:center;gap:12px;border-bottom:3px solid #B3261E;padding-bottom:6px;margin-bottom:10px"><img src="assets/marketing/logos/logo-blue-transparent.png" style="height:48px" onerror="this.style.display='none'"><div><h1 style="margin:0">${title}</h1><div>${h(HF_HOTEL.name)} · ${h(HF_HOTEL.address)}</div></div></div>`;
    const foot = `<p style="font-size:10px;color:#555;margin-top:10px">Produced from HosFIRE on ${fdt(Date.now())} by ${h(S.user.name)}. “Evidence seen” means the signed attendance sheet or certificate has been checked; “To confirm” means the training is recorded but the signed sheet has not yet been seen.</p>`;
    const sign = `<table style="margin-top:14px"><tr><th>Sign-off</th><th>Name</th><th>Signature</th><th>Date</th></tr><tr><td>Trainer</td><td></td><td style="height:34px"></td><td></td></tr><tr><td>Fire Safety Manager</td><td>${h(HF_FIRE_MANAGER.name)}</td><td></td><td></td></tr><tr><td>Manager</td><td>Patrik Vlach</td><td></td><td></td></tr></table>`;
    $$("[data-pdf]", m).forEach((b) => (b.onclick = () => {
      const [k, d] = b.dataset.pdf.split("|"), L = sess[b.dataset.pdf].slice().sort((a, b2) => natRef(a.dept, b2.dept) || natRef(a.name, b2.name)), lab = HF_COURSES.find((x) => x[0] === k)[1];
      const trainers = [...new Set(L.map((t) => evOf(t, k).trainer).filter(Boolean))].join(", ") || "";
      $("#print").innerHTML = head("Fire training attendance record") + `<table><tr><td style="width:30%"><b>Course</b></td><td>${h(lab)}</td></tr><tr><td><b>Date</b></td><td>${fd(d)}</td></tr><tr><td><b>Trainer</b></td><td>${h(trainers)}</td></tr><tr><td><b>Attendees</b></td><td>${L.length}</td></tr></table>
        <h2>Attendees</h2><table><tr><th>#</th><th>Name</th><th>Role</th><th>Department</th><th>Shift</th><th>Evidence</th><th style="width:22%">Signature</th></tr>${L.map((t, i) => `<tr><td>${i + 1}</td><td>${h(t.name)}</td><td>${h(t.role)}</td><td>${h(deptName(t.dept))}</td><td>${h(t.shift || "")}</td><td>${evOf(t, k).confirmed ? "Evidence seen" : "To confirm"}</td><td style="height:26px"></td></tr>`).join("")}</table>` + sign + foot;
      audit(`Attendance record PDF: ${lab} ${d}`); setTimeout(() => window.print(), 300);
    }));
    $("#t-allpdf", m).onclick = () => {
      const all = reg("training").sort((a, b) => natRef(a.dept, b.dept) || natRef(a.name, b.name));
      $("#print").innerHTML = head("Staff fire training matrix") + `<table><tr><th>Name</th><th>Role</th><th>Dept</th><th>Shift</th>${HF_COURSES.map((c) => `<th>${h(c[1])}</th>`).join("")}</tr>${all.map((t) => `<tr><td>${h(t.name)}${t.marshal ? " (marshal)" : ""}</td><td>${h(t.role)}</td><td>${h(deptName(t.dept))}</td><td>${h(t.shift || "")}</td>${HF_COURSES.map((cc) => { const k = cc[0]; if (!courseApplies(t, cc)) return "<td>n/a</td>"; const d = (t.courses || {})[k]; return `<td>${d ? fds(d) + (evOf(t, k).confirmed ? " ✓" : " (to confirm)") : "—"}</td>`; }).join("")}</tr>`).join("")}</table>` + foot;
      audit("Training matrix PDF"); setTimeout(() => window.print(), 300);
    };
  };
  $$("[data-t]", v).forEach((a) => (a.onclick = (e) => { e.preventDefault(); edit(a.dataset.t); }));
  $("#t-session", v).onclick = () => {
    const staff = reg("training").sort((a, b) => natRef(a.dept, b.dept) || natRef(a.name, b.name));
    const groups = {}; staff.forEach((t) => (groups[t.dept || "other"] = groups[t.dept || "other"] || []).push(t));
    const m = modal(`<h3>Record a training session</h3>
      <p class="muted">Use this for a real session that has taken place. Everyone you tick gets the date on the matrix, and the signed attendance sheet is stored as the evidence.</p>
      <div class="f2"><div><label>Course</label><select id="ss-c">${HF_COURSES.map(([k, l]) => `<option value="${k}">${h(l)}</option>`).join("")}</select></div>
      <div><label>Date of the session</label><input type="date" id="ss-d" max="${today()}"></div>
      <div><label>Trainer</label><input id="ss-t" value="${h(HF_FIRE_MANAGER.name)}"></div><div><label>Signed attendance sheet (photo or PDF)</label><input type="file" id="ss-f" accept="image/*,.pdf"></div></div>
      <label class="row" style="text-transform:none;font-size:14px;color:var(--ink)"><input type="checkbox" id="ss-conf" checked style="width:auto"> Mark as evidence seen (I have the signed attendance sheet)</label>
      <label>Who attended</label>
      ${Object.keys(groups).map((g) => `<div style="margin:6px 0"><label class="row" style="text-transform:none;font-size:13px;color:var(--navy);margin:0"><input type="checkbox" data-g="${g}" style="width:auto"> <b>${h(deptName(g))}</b> (select all)</label>
        <div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(200px,1fr));gap:2px 10px;padding-left:22px">${groups[g].map((t) => `<label class="row" style="text-transform:none;font-size:13px;color:var(--ink);margin:0"><input type="checkbox" data-p="${t.id}" data-pg="${g}" style="width:auto"> ${h(t.name)}</label>`).join("")}</div></div>`).join("")}
      <div class="row" style="margin-top:12px"><button class="btn red" id="ss-go">Save session</button><button class="btn ghost" data-close>Cancel</button></div><div class="err" id="ss-e"></div>`);
    $$("[data-g]", m).forEach((g) => (g.onchange = () => $$(`[data-pg="${g.dataset.g}"]`, m).forEach((x) => (x.checked = g.checked))));
    $("#ss-go", m).onclick = async () => {
      const k = $("#ss-c", m).value, d = $("#ss-d", m).value, tr = $("#ss-t", m).value.trim(), conf = $("#ss-conf", m).checked, e = $("#ss-e", m);
      const who = $$("[data-p]", m).filter((x) => x.checked).map((x) => x.dataset.p);
      if (!d) return (e.textContent = "Enter the date of the session.");
      if (!who.length) return (e.textContent = "Tick who attended.");
      try {
        $("#ss-go", m).disabled = true; S.hold = true;
        let sheet = null; const fi = $("#ss-f", m).files[0];
        if (fi) { e.textContent = "Uploading the attendance sheet…"; sheet = await upload("training", fi);
          await add("registers", { kind: "doc", title: `Training attendance — ${HF_COURSES.find((c) => c[0] === k)[1]} — ${fds(d)}`, cat: "Training", date: d, version: "", author: tr, notes: `${who.length} attendees`, file: sheet }); }
        for (const id of who) {
          const t = S.data.registers.find((x) => x.id === id); const courses = { ...(t.courses || {}), [k]: d };
          const ev = { ...(t.ev || {}), [k]: { confirmed: conf, by: S.user.name, at: today(), trainer: tr, sheet: sheet ? sheet.path : (((t.ev || {})[k]) || {}).sheet || "" } };
          await put("registers", id, { courses, ev });
        }
        audit(`Training session recorded: ${HF_COURSES.find((c) => c[0] === k)[1]} on ${d}, ${who.length} staff${sheet ? ", attendance sheet uploaded" : ""}`);
        S.hold = false; render(); m.close(); toast(`${who.length} staff updated`);
      } catch (err) { S.hold = false; $("#ss-go", m).disabled = false; e.textContent = err.message; }
    };
  };
};

/* ============================================================ DRILLS, PEEPs, PERMITS */
VIEWS.drills = () => {
  const dr = recs("drill").sort((a, b) => natRef(b.date, a.date));
  const yr = dr.filter((d) => d.date >= addMonths(today(), -12));
  const peeps = reg("peep").sort((a, b) => natRef(b.from, a.from));
  const permits = reg("permit").sort((a, b) => natRef(b.date, a.date));
  return `<h2>Drills, PEEPs and <span class="fl">hot work permits</span></h2>
  <h3>Fire drills</h3>
  <p class="muted">At least twice a year, with at least one involving night staff. Last 12 months: ${yr.length} drill${yr.length === 1 ? "" : "s"} (day ${yr.filter((d) => (d.fields || {}).shift === "Day").length}, night ${yr.filter((d) => (d.fields || {}).shift === "Night").length}).</p>
  <button class="btn red sm" data-rec="drill">Record a drill</button>
  <div class="tw" style="margin-top:8px"><table><tr><th>Date</th><th>Day / night</th><th>Evacuation time</th><th>Staff</th><th>Issues</th><th>Recorded by</th></tr>
  ${dr.map((d) => { const f = d.fields || {}; return `<tr data-id="${d.id}" style="cursor:pointer"><td>${fd(d.date)}${d.imported ? `<span class="imp">PAST RECORD</span>` : ""}</td><td>${h(f.shift)}</td><td>${h(f.evac)} min</td><td>${h(f.staff)}</td><td>${h(f.issues)}</td><td>${h(d.imported ? d.doneBy : d.byName)}</td></tr>`; }).join("") || `<tr><td colspan="6" class="muted">No drills recorded.</td></tr>`}
  </table></div>
  <h3>Guest PEEPs (personal emergency evacuation plans)</h3>
  <button class="btn red sm" data-new="peep">+ Add PEEP</button>
  <div class="tw" style="margin-top:8px"><table><tr><th>Guest / room</th><th>Assistance</th><th>Plan</th><th>Stay</th><th>Night staff told</th></tr>
  ${peeps.map((p) => `<tr><td><a href="#" data-r="${p.id}" data-kind="peep">${h(p.guest)}</a></td><td>${h(p.needs)}</td><td>${h(p.plan)}</td><td>${fds(p.from)} – ${fds(p.to)}</td><td>${h(p.told)}</td></tr>`).join("") || `<tr><td colspan="5" class="muted">None recorded.</td></tr>`}
  </table></div>
  <h3>Hot work permits</h3>
  <div class="note">The person who authorises a permit must be a member of hotel staff, not the contractor doing the work.</div>
  <button class="btn red sm" data-new="permit">+ Add permit</button>
  <div class="tw" style="margin-top:8px"><table><tr><th>No.</th><th>Date</th><th>Location / work</th><th>Contractor</th><th>Authorised by</th><th>Fire watch ended</th><th>Closed</th></tr>
  ${permits.map((p) => `<tr><td><a href="#" data-r="${p.id}" data-kind="permit">${h(p.no || "—")}</a></td><td>${fds(p.date)}</td><td>${h(p.location)}<br><span class="muted">${h(p.work)}</span></td><td>${h(p.contractor)}</td><td>${h(p.authorisedBy)}${p.authorisedBy && p.contractor && p.authorisedBy.trim().toLowerCase() === p.contractor.trim().toLowerCase() ? " " + pill("Same as contractor") : ""}</td><td>${h(p.watchEnd)}</td><td>${pill(p.closed === "Yes" ? "Done" : "Due")}</td></tr>`).join("") || `<tr><td colspan="7" class="muted">None recorded.</td></tr>`}
  </table></div>`;
};
BIND.drills = (v) => {
  bindRec(v);
  $$("tr[data-id]", v).forEach((tr) => (tr.onclick = () => viewRecord(tr.dataset.id)));
  $$("[data-new]", v).forEach((b) => (b.onclick = () => editReg(b.dataset.new, null)));
  $$("[data-r]", v).forEach((a) => (a.onclick = (e) => { e.preventDefault(); editReg(a.dataset.kind, a.dataset.r); }));
};

/* ============================================================ DIARY */
function diaryItems(from, to) {
  const out = [];
  const push = (date, title, kind, extra = {}) => { if (date >= from && date <= to) out.push({ date, title, kind, ...extra }); };
  // weekly alarm tests
  for (let i = Math.max(0, rotaIndex(from)); ; i++) { const w = rotaWeek(i); if (w.wc > to) break; const s = weekStatus(w); push(w.day, `Weekly fire alarm test — ${w.marshal}`, "Weekly test", { st: s.st }); }
  // monthly checks: first Monday of each month
  let mo = from.slice(0, 8) + "01";
  while (mo <= to) {
    let d = mo; while (parse(d).getDay() !== 1) d = addDays(d, 1);
    HF_CHECKS.filter((c) => c.freq === "monthly").forEach((c) => { const done = recs(c.id).some((r) => r.date.slice(0, 7) === mo.slice(0, 7)); push(d, `${c.name} (during ${MON[+mo.slice(5, 7) - 1]})`, "Monthly check", { st: done ? "Done" : (today() > addMonths(mo, 1) ? "Missed" : "Due") }); });
    mo = addMonths(mo, 1);
  }
  // monthly training cycle (Training Coordinator) — see the Fire Training Coordinator manual
  mo = from.slice(0, 8) + "01";
  const wday = (d, back) => { while ([0, 6].includes(parse(d).getDay())) d = addDays(d, back ? -1 : 1); return d; };
  while (mo <= to) {
    const ym = mo.slice(0, 7), T = (S.data.tlog || []).filter((x) => x.module === "monthly" && (x.date || "").slice(0, 7) === ym), n = reg("training").length, k = new Set(T.map((x) => x.name.toLowerCase())).size;
    if (mo < "2026-11-01") { mo = addMonths(mo, 1); continue; }   // monthly refresher cycle starts November 2026
    const topic = hfMonthlyTopic(parse(mo))[0], past = (d) => today() > d, last = wday(addDays(addMonths(mo, 1), -1), true);
    push(wday(mo), `Launch monthly refresher — ${topic} (message heads of department)`, "Training", { who: "Training Coordinator", st: "" });
    push(wday(ym + "-10"), `Refresher progress — send each department its outstanding list (${k}/${n} done)`, "Training", { who: "Training Coordinator", st: "" });
    push(wday(ym + "-20", true), `Refresher deadline — ${k}/${n} completed`, "Training", { who: "Heads of department", st: past(ym + "-20") ? (k >= n && n ? "Done" : "Missed") : "Due" });
    push(last, `Monthly training report to management and the Fire Safety Manager`, "Training", { who: "Training Coordinator", st: "" });
    mo = addMonths(mo, 1);
  }
  // certificates next due
  reg("cert").forEach((c) => { const s = certState(c); if (s.next) push(s.next < from ? from : s.next, `${c.name} due${s.next < from ? " (overdue since " + fds(s.next) + ")" : ""}`, "Contractor", { st: s.st }); });
  // actions due
  S.data.actions.filter((a) => a.due && a.status !== "Completed").forEach((a) => push(a.due, `${a.ref}: ${a.title}`, "Action due", { st: a.status }));
  // inspection
  push(HF_HOTEL.inspection.date, `Fire Safety Order audit ${HF_HOTEL.inspection.time} — ${HF_HOTEL.inspection.inspector}`, "Inspection");
  // custom
  S.data.diary.forEach((d) => push(d.date, d.title, d.kind || "Diary", { id: d.id, who: d.who, st: d.done ? "Done" : "Planned" }));
  return out.sort((a, b) => natRef(a.date, b.date));
}
VIEWS.diary = () => {
  const from = mondayOf(addDays(today(), -14)), to = addDays(mondayOf(today()), 7 * 16 + 6);
  const items = diaryItems(from, to);
  const weeks = {}; items.forEach((it) => { const k = mondayOf(it.date); (weeks[k] = weeks[k] || []).push(it); });
  return `<h2>Fire safety <span class="fl">diary</span></h2>
  <p class="lead">Weekly tests, monthly checks, contractor visits, certificates falling due, action deadlines and drills — two weeks back and sixteen weeks ahead.</p>
  <div class="row" style="margin-bottom:10px"><div class="grow"></div><button class="btn red" id="dy-new">+ Add to diary (drill, visit, training…)</button></div>
  ${Object.keys(weeks).sort().map((k) => `<div class="wk"><h4>Week commencing ${fd(k)}${k === mondayOf(today()) ? " — this week" : ""}</h4>
    ${weeks[k].map((it) => `<div class="di"><div class="d">${DOW[parse(it.date).getDay()]} ${parse(it.date).getDate()} ${MON[parse(it.date).getMonth()]}</div><div class="x">${h(it.title)}${it.who ? ` <span class="muted">· ${h(it.who)}</span>` : ""}<br><span class="muted">${h(it.kind)}</span></div>
      <div>${it.st ? pill(it.st === "Overdue" && it.kind === "Weekly test" ? "Overdue" : it.st) : ""}${it.id ? ` <button class="btn sm ghost" data-dd="${it.id}">${it.st === "Done" ? "Undo" : "Mark done"}</button>` : ""}</div></div>`).join("")}</div>`).join("")}`;
};
BIND.diary = (v) => {
  $("#dy-new", v).onclick = () => {
    const m = modal(`<h3>Add to diary</h3><div class="f2"><div><label>Date</label><input type="date" data-k="date" value="${today()}"></div>
      <div><label>Type</label><select data-k="kind">${["Fire drill (day)", "Fire drill (night)", "Contractor visit", "Training", "Meeting", "Other"].map((o) => `<option>${o}</option>`).join("")}</select></div></div>
      <label>What</label><input data-k="title"><label>Who</label><input data-k="who">
      <div class="row" style="margin-top:12px"><button class="btn red" id="ys">Save</button><button class="btn ghost" data-close>Cancel</button></div>`);
    $("#ys", m).onclick = async () => { const o = {}; $$("[data-k]", m).forEach((el) => (o[el.dataset.k] = el.value.trim())); if (!o.title || !o.date) return; await add("diary", o); m.close(); };
  };
  $$("[data-dd]", v).forEach((b) => (b.onclick = async () => { const d = S.data.diary.find((x) => x.id === b.dataset.dd); await put("diary", d.id, { done: !d.done }); }));
};

/* ============================================================ REGULATIONS */

/* ============================================================ PROCEDURES (infographics) */
/* Drawn from the Fire Action Procedure (BHH-ST-02) and the Fire Safety Manual v1.1.
   Site facts (assembly point, panel locations, contacts) are set in Settings. */
const siteFact = (k, fallback) => { const v = siteOf()[k]; return v ? h(v) : `<span class="tbc">${fallback || "to be confirmed"}</span>`; };
const ADDR = "Brandon Hall Hotel and Spa, Main Street, Brandon, Coventry CV8 3FW";
function procStrip() {
  const tile = (n, icon, t, d, col) => `<a href="#" data-go="procs" class="pstrip" style="--c:${col}"><div class="pn">${n}</div><div class="pi">${icon}</div><b>${t}</b><span>${d}</span></a>`;
  return `<div class="pstrip-row">
    ${tile(1, "🔥", "Discover a fire", "Break the nearest call point. Leave, closing doors behind you.", "#B3261E")}
    ${tile(2, "📞", "Call 999 — every time", "Reception (or anyone alone) calls 999 on every activation — never assume anyone else has.", "#C62828")}
    ${tile(3, "🧭", "Duty manager to the panel", "Identify the zone, take charge, sweep teams go.", "#2C3E50")}
    ${tile(4, "🚪", "Get everyone out", "Everyone leaves at once. Never use the lift.", "#1D4E89")}
    ${tile(5, "📋", "Assembly point & roll call", `${siteFact("assembly", "assembly point to be confirmed")}. Nobody goes back in.`, "#1E8A55")}
  </div>`;
}
VIEWS.procs = () => {
  const card = (icon, title, src, body, col = "var(--red)") => `<div class="pcard" style="--c:${col}"><div class="ph"><span class="pic">${icon}</span><div><h3>${title}</h3><div class="psrc">Source: ${src}</div></div></div>${body}</div>`;
  const steps = (arr) => `<ol class="psteps">${arr.map(([t, d]) => `<li><b>${t}</b>${d ? `<span>${d}</span>` : ""}</li>`).join("")}</ol>`;
  const roles = (arr) => `<div class="proles">${arr.map(([r, w, d]) => `<div class="prole"><div class="prr">${r}</div><div class="prw">${w}</div><div class="prd">${d}</div></div>`).join("")}</div>`;
  return `<div class="row"><div class="grow"><h2>Fire <span class="fl">procedures</span></h2>
    <p class="lead">What every member of staff does, in pictures. Taken from our Fire Action Procedure (BHH-ST-02), the Fire Safety Manual and the Reception Fire Alarm Activation Procedure — when those change, update them here too.</p></div>
    <button class="btn ghost" id="pr-print">🖨 Print as posters</button></div>
  <div class="pkeys">
    <div><b>Simultaneous evacuation</b><span>Everyone leaves when the alarm sounds</span></div>
    <div style="--c:#C62828"><b>Always call 999</b><span>On every activation — never assume a monitoring service has called</span></div>
    <div style="--c:#1D4E89"><b>Never use the lift</b><span>Stairs and final exits only</span></div>
    <div style="--c:#1E8A55"><b>Assembly point</b><span>${siteFact("assembly")}</span></div>
  </div>
  <div class="pgrid">
  ${card("🔥", "1. If you discover a fire", "BHH-ST-02 §1 · Manual §8", steps([
    ["Raise the alarm", "Break the nearest red call point."],
    ["Get out, close doors", "Leave the area and close doors behind you to hold the fire back."],
    ["Only tackle it if safe", "Small fire, you are trained, and your way out is behind you — otherwise leave it."],
    ["Report to the duty manager", "At the fire alarm panel or at the assembly point."]]))}
  ${card("📞", "2. Calling the fire service", "BHH-ST-02 §2 · Manual §7–8", `<div class="pbig">999</div>
    <p style="text-align:center;margin:4px 0 10px">on <b>every</b> activation — never assume the alarm or anyone else has called the fire service.</p>
    <div class="psay">“Fire at <b>${ADDR}</b>. The panel shows <b>[zone / location]</b>.”</div>
    <p class="muted" style="margin-top:8px">Reception makes the call in the day. At night, night staff 1 — or anyone working alone calls first.</p>`, "#C62828")}
  ${card("🏨", "3. When the alarm sounds — day", "BHH-ST-02 §2", roles([
    ["In charge", "Duty manager", "To the panel at " + siteFact("mainPanel", "main panel — location tbc") + ". Identify zone and device. Take control."],
    ["999 call", "Reception", "Call 999. Take arrivals list, staff rota and sign-in sheets to the assembly point."],
    ["Sweep bedrooms", "Allocated staff", "Walk your corridors, direct guests to the nearest exit, close doors. No lift."],
    ["Sweep public areas", "Allocated staff", "Bar, restaurant, Brandon & Wolston suites, meeting rooms, WCs."],
    ["Kitchen", "Head / senior chef", "Turn off cooking and gas if safe. Leave by the nearest exit."],
    ["Guests needing help", "Allocated staff", "Follow each guest's PEEP. Check refuge points."],
    ["Meet the fire service", "Named person", "At the main entrance with the guest list, panel information and anyone missing."]]), "#2C3E50")}
  ${card("🌙", "4. When the alarm sounds — night (2 staff)", "BHH-ST-02 §3 · Manual §22", roles([
    ["Night staff 1", "Night manager / porter", "Panel → identify zone → call 999 → guest list to the assembly point → meet the fire service."],
    ["Night staff 2", "Second night staff", "Sweep bedroom wings from the affected zone outwards, knocking on doors. Help guests with a PEEP."],
    ["Working alone", "Anyone", "<b>Call 999 first</b>, then the panel, then wake the affected wing. Tell the fire service what has not been checked."]]) +
    `<p class="muted" style="margin-top:8px">Night fire patrol after midnight: routes clear, exits unlocked, fire doors shut, panel normal, laundry and kitchen off.</p>`, "#1D4E89")}
  ${card("📋", "5. Assembly point and roll call", "BHH-ST-02 §4", steps([
    ["Go to the assembly point", siteFact("assembly")],
    ["Roll call", "Guest arrivals list, staff rota, visitor and contractor sign-in, spa sign-in sheet."],
    ["Report anyone missing", "Name and room number to the fire service."],
    ["Nobody goes back in", "Until the fire service gives the all-clear."]]), "#1E8A55")}
  ${card("🧖", "6. Spa, pool, gym and Woodlands", "BHH-ST-02 §5 · Manual §26", `${steps([
    ["Shared alarm", "Granite Leisure staff evacuate their areas under their own procedure."],
    ["Wet and in robes", "Clear the pool hall, sauna, steam room and changing rooms first. Robes and towels for guests outside."],
    ["Report in", "Granite Leisure report to the hotel duty manager at the assembly point, with the spa sign-in list."]])}
    <p class="muted">Granite Leisure contact: ${siteFact("granite")}</p>`, "#00897B")}
  ${card("💍", "7. Events, weddings and ceremonies", "Manual §24 · pre-event check BHH-FS-25", steps([
    ["Numbers within the room's fire limit", "See Venues & events. Never exceed it."],
    ["Exits, signs and gangways clear", "Layouts keep every route to a final exit open."],
    ["No naked flames", "Candles only in enclosed holders, away from drapes and exits. No pyrotechnics or haze without written agreement."],
    ["Brief the organiser", "Exits, assembly point, no lift. Suppliers sign in and get the fire information."]]), "#6A3FA0")}
  ${card("🔁", "8. After every activation", "BHH-ST-02 §6 · Manual §19", steps([
    ["Do not reset until the cause is found", "Duty manager checks the zone first."],
    ["Record it", "HosFIRE → Record a check → Fire alarm event (cause, 999 called, fire service attended)."],
    ["Repeat false alarm or fault?", "Report to Leader Systems the same day: " + (h(siteOf().leaderPhone || "01788 542 220")) + "."],
    ["Impairments", "Any isolation is authorised by the duty manager, logged with interim measures, and restored before the contractor leaves."]]), "#B36B00")}
  ${card("🔔", "9. Weekly fire alarm test", "Manual §7 · BS 5839-1", steps([
    ["Tell reception and the duty manager", ""],
    ["Operate one call point", "A different one each week, in rotation. Planned day and marshal are on the Weekly tests tab."],
    ["Check", "Panel shows the zone · sounders heard everywhere · panel reset · logbook entry."],
    ["Record it in HosFIRE", "Record a check → Weekly fire alarm test (or HosFIRE Mobile)."]]), "#1D4E89")}
  ${card("🛎️", "10. Reception — when the alarm sounds", "Reception Fire Alarm Activation Procedure (Front Office, Oct 2026)", steps(HF_RECEPTION_STEPS), "#C62828")}
  </div>`;
};
BIND.procs = (v) => {
  $$("[data-go]", v).forEach((a) => (a.onclick = (e) => { e.preventDefault(); S.tab = a.dataset.go; render(); }));
  $("#pr-print", v).onclick = () => {
    $("#print").innerHTML = `<div class="pposter"><div style="display:flex;align-items:center;gap:12px;border-bottom:3px solid #B3261E;padding-bottom:6px;margin-bottom:10px"><img src="assets/marketing/logos/logo-blue-transparent.png" style="height:48px" onerror="this.style.display='none'"><h1 style="margin:0">Brandon Hall Hotel and Spa — Fire procedures</h1></div>${$(".pkeys", v).outerHTML}<div class="pgrid">${$$(".pcard", v).map((c) => c.outerHTML).join("")}</div><p style="font-size:10px;color:#555">From the Fire Action Procedure (BHH-ST-02) and Fire Safety Manual v1.1. Printed ${fdt(Date.now())}.</p></div>`;
    setTimeout(() => window.print(), 300);
  };
};


VIEWS.regs = () => `<h2>Regulations and <span class="fl">standards</span></h2>
  <p class="lead">What the law and the British Standards require, and how HosFIRE records each one. This is a summary for the team, not legal advice.</p>
  ${HF_REGS.map((g) => `<h3>${h(g.t)}</h3><div class="tw"><table>${g.items.map(([a, b]) => `<tr><td style="width:210px"><b>${h(a)}</b></td><td>${h(b)}</td></tr>`).join("")}</table></div>`).join("")}
  <h3>Our checks</h3>
  <div class="tw"><table><tr><th>Ref</th><th>Check</th><th>How often</th><th>Who</th><th>Standard</th></tr>
  ${HF_CHECKS.map((c) => `<tr><td>${h(c.ref)}</td><td>${h(c.name)}</td><td>${h({ daily: "Daily", weekly: "Weekly", monthly: "Monthly", event: "Each time" }[c.freq])}</td><td>${h(c.owner)}</td><td class="muted">${h(c.std)}</td></tr>`).join("")}</table></div>
  <h3>Contractor intervals</h3>
  <div class="tw"><table>${HF_CALENDAR.map((c) => `<tr><td>${h(c.what)}</td><td>Every ${c.every} months</td></tr>`).join("")}</table></div>`;

/* ============================================================ INSPECTOR PACK */
const PACK_SECS = [["cover", "Cover and contents"], ["summary", "1. Premises, people and summary"], ["gaps", "2. Where our records are incomplete"], ["actions", "3. Fire risk assessment action plan"],
  ["procs", "4. Fire procedures"], ["plans", "5. Floor plans and escape routes"], ["checks", "6. Fire alarm tests, checks and drills"], ["certs", "7. Servicing, certificates and extinguishers"],
  ["training", "8. Staff training and fire marshals"], ["docs", "9. Fire safety documents"], ["venues", "10. Function rooms and occupancy"], ["visit", "11. Inspection visit record (for the inspector)"]];
VIEWS.pack = () => {
  const f = S.f.pack || (S.f.pack = { from: HF_BACKFILL_FROM, to: today() });
  return `<h2>Inspector <span class="fl">pack</span></h2>
  <p class="lead">One printable binder built from the live records, with our logo, a contents page and numbered tabs. In the print window choose your printer, or "Save as PDF". Past records entered from a source are labelled as such.</p>
  <div class="card" style="border-left:6px solid var(--red)"><h3 style="margin-top:0">Print everything</h3>
    <p class="muted">All ${PACK_SECS.length} sections, records from ${fd(HF_BACKFILL_FROM)} to today. Print it after the day's updates are in so the action tracker is current.</p>
    <button class="btn red" id="pk-all">🖨 Print the full inspector pack</button></div>
  <details class="card" style="margin-top:12px"><summary style="cursor:pointer;font-weight:700">Choose sections or dates</summary>
  <div class="f2" style="margin-top:10px"><div><label>Records from</label><input type="date" id="pk-from" value="${f.from}"></div><div><label>Records to</label><input type="date" id="pk-to" value="${f.to}"></div></div>
  <label>Sections</label>${PACK_SECS.map(([k, l]) => `<label class="row" style="text-transform:none;font-size:14px;color:var(--ink);margin:4px 0"><input type="checkbox" data-sec="${k}" checked style="width:auto"> ${l}</label>`).join("")}
  <button class="btn" id="pk-go" style="margin-top:10px">Print selected sections</button></details>`;
};
BIND.pack = (v) => {
  const go = async (from, to, on) => {
    S.planUrls = {};
    if (on.plans && S.live && fb.st) { toast("Preparing floor plans…");
      for (const d of reg("doc").filter((x) => x.cat === "Floor plan" && x.file && x.file.path)) { try { S.planUrls[d.id] = await fb.st.ref(d.file.path).getDownloadURL(); } catch (e) {} } }
    $("#print").innerHTML = packHTML(from, to, on); audit(`Inspector pack printed (${from} to ${to})`);
    const imgs = $$("#print img"); await Promise.all(imgs.map((i) => (i.complete ? 1 : new Promise((r) => { i.onload = i.onerror = r; setTimeout(r, 8000); }))));
    printLandscape();
  };
  $("#pk-all", v).onclick = () => go(HF_BACKFILL_FROM, today(), Object.fromEntries(PACK_SECS.map(([k]) => [k, true])));
  $("#pk-go", v).onclick = () => {
    const from = $("#pk-from", v).value, to = $("#pk-to", v).value; S.f.pack = { from, to };
    go(from, to, Object.fromEntries($$("[data-sec]", v).map((c) => [c.dataset.sec, c.checked])));
  };
};
/* ---------- shared print helpers (landscape packs) ---------- */
/* Margins are built into the page itself (spacer rows that repeat on every printed page, plus side padding),
   so the layout is the same whatever "Margins" setting is chosen in the print window. */
function pageWrap(kind) {
  const pr = $("#print"); if (!pr || pr.querySelector(":scope > table.pg-wrap")) return;
  pr.innerHTML = `<table class="pg-wrap pg-${kind}"><thead><tr><td><div class="pg-sp"></div></td></tr></thead><tfoot><tr><td><div class="pg-sp"></div></td></tr></tfoot><tbody><tr><td class="pg-body">${pr.innerHTML}</td></tr></tbody></table>`;
}
function printLandscape() {
  let st = document.getElementById("pg-land"); if (!st) { st = document.createElement("style"); st.id = "pg-land"; document.head.appendChild(st); }
  st.textContent = "@page{size:A4 landscape;margin:0}"; pageWrap("land");
  const off = () => { st.textContent = ""; window.removeEventListener("afterprint", off); }; window.addEventListener("afterprint", off);
  setTimeout(() => window.print(), 300);
}
const PK_LOGO = "assets/marketing/logos/logo-blue-transparent.png";
function pkCover(kick, title, rows, secs, note) {
  return `<div class="pk-cover"><div class="pk-cl"><img src="${PK_LOGO}" onerror="this.style.display='none'">
      <div class="pk-kick">${h(kick)}</div><h1>${h(title)}</h1><div class="pk-hotel">${h(HF_HOTEL.name)}<br>${h(HF_HOTEL.address)}</div>
      ${note ? `<p class="pk-note">${note}</p>` : ""}</div>
    <div class="pk-cr"><table class="pk-ct">${rows.map(([a, b]) => `<tr><td>${h(a)}</td><td>${b}</td></tr>`).join("")}</table>
      <h3>Contents</h3><div class="pk-toc2">${secs.map(([, l]) => { const m = l.match(/^(\d+)\.\s*(.*)$/); return `<div><span class="pk-tn">${m ? m[1] : ""}</span>${h(m ? m[2] : l)}</div>`; }).join("")}</div></div></div>`;
}
function pkSec(list, k, runTitle, extra = "") {
  const l = (list.find((x) => x[0] === k) || [k, k])[1], m = l.match(/^(\d+)\.\s*(.*)$/);
  return `<div class="pk-sec"><div class="pk-run"><img src="${PK_LOGO}" onerror="this.style.display='none'"><span>${h(HF_HOTEL.name)} · ${h(runTitle)}</span><span>Section ${m ? m[1] : ""}</span></div>
    <h2 class="pk-h"><span class="pk-tab">${m ? m[1] : ""}</span>${h(m ? m[2] : l)}</h2>${extra}`;
}
const pkTbl = (heads, rows, empty = "None recorded.") => `<table><thead><tr>${heads.map((x) => `<th>${h(x)}</th>`).join("")}</tr></thead>${rows.map((r) => `<tr>${r.map((c) => `<td>${c}</td>`).join("")}</tr>`).join("") || `<tr><td colspan="${heads.length}">${empty}</td></tr>`}</table>`;
const pkTiles = (T) => `<div class="pk-tiles">${T.map(([n, l, c]) => `<div class="pk-tile ${c || ""}"><b>${n}</b><span>${h(l)}</span></div>`).join("")}</div>`;
const trunc = (t, n) => { t = String(t || ""); return t.length > n ? t.slice(0, n - 1).replace(/\s+\S*$/, "") + "…" : t; };
function actEvidence(a) {
  const ph = (a.photos || []).length, st = a.steps || [], sd = st.filter((x) => x.done).length;
  const note = (a.history || []).some((x) => x.note && !/HosFIRE \(automatic\)/.test(x.by || "") && !/^(Progress set to \d+%|Edited|Created|Loaded from starting data|Raised from|Status (updated|caught up))/i.test(x.note.trim()));
  const parts = []; if (ph) parts.push(`📷 ${ph}`); if (st.length) parts.push(`${sd}/${st.length} steps`); if (note) parts.push("note");
  const closed = a.status === "Completed", ok = !closed || ph || (st.length && sd === st.length) || note;
  return { ok, html: (parts.join(" · ") || "—") + (closed && !ok ? '<br><i style="color:#B3261E">No closing note or photo attached yet</i>' : "") };
}
function keyDocsRows() {
  const sigs = signItems();
  return reg("doc").filter((d) => /^doc-(st-|fra|manual|proc-)/.test(d.id)).sort((a, b) => natRef(a.title, b.title)).map((d) => {
    const S2 = sigs.filter((x) => x.docId === d.id), dn = S2.filter((x) => x.sig).length;
    return [`<b>${h(d.title)}</b>`, h(d.version || ""), d.date ? fds(d.date) : "—", h(d.author || ""), S2.length ? (dn === S2.length ? "✓ Signed" : `${dn} of ${S2.length} signed`) : "—", d.file ? "Held" : "<i>To upload</i>"];
  });
}

function packHTML(from, to, on) {
  const ins = HF_HOTEL.inspection;
  const A = S.data.actions.slice();
  const R = S.data.records.filter((r) => !r.correctionOf && r.date >= from && r.date <= to).sort((a, b) => natRef(a.date, b.date));
  const tbl = (heads, rows, cls = "") => `<table class="${cls}"><thead><tr>${heads.map((x) => `<th>${h(x)}</th>`).join("")}</tr></thead>${rows.map((r) => `<tr>${r.map((c) => `<td>${c}</td>`).join("")}</tr>`).join("") || `<tr><td colspan="${heads.length}">None in this period.</td></tr>`}</table>`;
  const secs = PACK_SECS.filter(([k]) => on[k] && k !== "cover");
  const sec = (k, extra = "") => pkSec(PACK_SECS, k, "Fire safety records", extra);
  const end = "</div>";
  const site = siteOf(), tbc = (k) => (site[k] ? h(site[k]) : "<i>to be confirmed</i>");
  const pri = { High: 0, Medium: 1, Low: 2 };
  const halves = (L) => { const m = Math.ceil(L.length / 2); return [L.slice(0, m), L.slice(m)]; };
  const twin = (heads, rows, widths) => { const [x, y] = halves(rows), t = (L) => `<table class="pk-act"><thead><tr>${heads.map((hd, i) => `<th${widths ? ` style="width:${widths[i]}"` : ""}>${h(hd)}</th>`).join("")}</tr></thead>${L.map((r) => `<tr>${r.map((c) => `<td>${c}</td>`).join("")}</tr>`).join("")}</table>`; return `<div class="pk-twin"><div>${t(x)}</div><div>${y.length ? t(y) : ""}</div></div>`; };
  const doneBy = (r) => h(r.imported ? r.doneBy : r.byName);
  let out = "";

  if (on.cover) out += pkCover("Fire safety records", "Inspector pack", [
    ["Inspection", `<b>${fd(ins.date)} at ${h(ins.time)}</b>`], ["Inspecting officer", `${h(ins.inspector)}, ${h(ins.body)}`], ["Reference", h(ins.ref)],
    ["Responsible person", "7 Hospitality (UK) Limited (operator)"], ["Fire Safety Manager", h(HF_FIRE_MANAGER.name)], ["Fire marshals", h(marshals().join(", "))],
    ["Records covered", `${fd(from)} to ${fd(to)}`], ["Produced", `${fds(today())}, from HosFIRE`]], secs,
    "Records made in HosFIRE are saved under the name of the person who made them, with the date and time, and cannot be edited. Records from before HosFIRE (26 October 2026) were entered from the original paper sheets, which are held on file.");

  if (on.summary) {
    const open = A.filter((a) => a.status !== "Completed"), TR = reg("training"), cs = reg("cert");
    out += sec("summary") + `<div class="pk-twin pk-tw-6040"><div>` + tbl(["Item", "Details"], [
      ["Premises", `${h(HF_HOTEL.name)}, ${h(HF_HOTEL.address)}`],
      ["Use", "Hotel (120 bedrooms) with restaurant, bar, kitchen, function and meeting rooms. Spa, pool and Woodlands building leased to Granite Leisure (shared fire alarm)."],
      ["Fire Safety Manager", h(HF_FIRE_MANAGER.name)], ["Fire marshals", h(marshals().join(", "))],
      ["Evacuation strategy", "Simultaneous evacuation. Staff call 999 on every activation."],
      ["Assembly point", tbc("assembly")], ["Main fire alarm panel", tbc("mainPanel")], ["Spa", tbc("spaPanel")],
      ["Fire alarm contractor", "Leader Systems (contract SSD25-0415-01)"],
      ["Fire risk assessment", (() => { const F = HF_HOTEL.fra; return `Soldorlet (${h(F.assessor.split(",")[0])}), ${fds(F.date)}; ${h(F.rev1)}. Rating: ${h(F.rating.split("(")[0].trim())}. Review due ${fds(F.review)}.`; })()]], "pk-act") + `</div><div>`
      + pkTiles([[`${A.filter((a) => a.status === "Completed").length}/${A.length}`, "Actions completed", ""], [open.filter((a) => a.priority === "High").length, "High-priority actions open", "r"],
        [`${cs.filter((c) => certState(c).st === "OK").length}/${cs.length}`, "Certificates in date", ""], [`${TR.filter((t) => (t.courses || {}).induction).length}/${TR.length}`, "Staff with fire training recorded", ""]]).replace("pk-tiles", "pk-tiles pk-t2")
      + `<p class="pk-sm" style="margin-top:6px">From 26 October 2026 all checks, tests, drills, training and actions are recorded in HosFIRE on the day, under the name of the person who did them.</p></div></div>` + end;
  }

  if (on.gaps) {
    const G = [];
    const W = backWeeks().filter((wc) => wc >= from && !inRange("weekly_alarm", wc, addDays(wc, 6)).length);
    if (W.length) G.push(["Weekly fire alarm tests", `No record for ${W.length} weeks between ${fds(W[0])} and ${fds(W[W.length - 1])}.`, "Weekly tests on a named marshal rota from 26 Oct 2026, recorded in HosFIRE."]);
    G.push(["Daily checks, monthly emergency lighting, extinguisher and fire door checks", "Paper records held for parts of August to October 2026 only (section 6).", "All checks recorded in HosFIRE from 26 Oct 2026."]);
    if (!R.some((r) => r.type === "drill")) G.push(["Fire drills", "No drill recorded in 2026.", "Day and night drills scheduled; at least twice a year."]);
    const certs = reg("cert").filter((c) => certState(c).st === "Overdue");
    if (certs.length) G.push(["Contractor servicing", certs.map((c) => `${h(c.name.split(" (")[0])} — overdue`).join("<br>"), "Visits being booked with Leader Systems (section 7)."]);
    const TR = reg("training"), noT = TR.filter((t) => !(t.courses || {}).induction).length, unc = TR.filter((t) => (t.courses || {}).induction && !evOf(t, "induction").confirmed).length;
    if (noT || unc) G.push(["Training records", [noT ? `${noT} staff with no training date recorded (mostly joined after 1 Mar 2026).` : "", unc ? `${unc} staff with a training date but no signed attendance sheet located.` : ""].filter(Boolean).join("<br>"), "Induction for new starters being given and recorded with signed sheets."]);
    G.push(["Fire alarm logbook", "No logbook on site before October 2026 (noted by Leader Systems).", "Logbook at the main panel and in HosFIRE from 26 Oct 2026."]);
    out += sec("gaps", `<p>The full position is set out in our Records Gap Statement (BHH-ST-06), held in section 9.</p>`) + tbl(["Area", "Position", "What we have done"], G, "pk-act") + end;
  }

  if (on.actions) {
    const OA = A.filter((a) => a.status !== "Completed").sort((a, b) => pri[a.priority] - pri[b.priority] || natRef(a.due || "9999", b.due || "9999") || natRef(a.ref, b.ref));
    const CA = A.filter((a) => a.status === "Completed").sort((a, b) => natRef(a.ref, b.ref));
    out += sec("actions", `<p>${A.length} actions from the fire risk assessment, contractor reports and our own reviews: <b>${OA.length} open</b>, ${CA.length} completed.</p>`)
      + `<h3>Open actions</h3>` + tbl(["Ref", "Action", "Priority", "Owner", "Target date", "Status"], OA.map((a) => [`<b>${h(a.ref)}</b>`, h(a.title), h(a.priority), h(a.owner || "—"), a.due ? fds(a.due) : "—", `${h(a.status)} · ${progressOf(a)}%`]), "pk-act pk-open")
      + `<h3>Completed actions</h3>` + twin(["Ref", "Action", "Completed"], CA.map((a) => [`<b>${h(a.ref)}</b>`, h(trunc(a.title, 80)), a.completedOn ? fds(a.completedOn) : "—"]), ["9%", "73%", "18%"]) + end;
  }

  if (on.procs) { const tmp = document.createElement("div"); tmp.innerHTML = VIEWS.procs();
    const keys = (tmp.querySelector(".pkeys") || {}).outerHTML || "";
    const rows = Array.from(tmp.querySelectorAll(".pcard")).map((c) => { const t = (c.querySelector("h3") || {}).textContent || "", src = ((c.querySelector(".psrc") || {}).textContent || "").replace(/^Source:\s*/, "");
      const steps = Array.from(c.querySelectorAll(".psteps li b")).map((x) => x.textContent.trim()), roles = Array.from(c.querySelectorAll(".prole")).map((x) => `${(x.querySelector(".prr") || {}).textContent}: ${(x.querySelector(".prd") || {}).textContent}`);
      const body = steps.length ? steps.join(" → ") : roles.length ? roles.join(" · ") : (c.textContent || "").replace(t, "").replace(/Source:.*?(Manual[^ ]*|\d{4}\))/, "").trim().slice(0, 300);
      return [`<b>${h(t.replace(/^\d+\.\s*/, ""))}</b><div class="pk-sm">${h(src)}</div>`, `<span class="pk-sm">${h(body)}</span>`]; });
    out += sec("procs", `<p>Summary of our written procedures. Full copies: Fire Action Procedure (BHH-ST-02), Reception Fire Alarm Activation Procedure and the Fire Safety Manual (section 9); posters are displayed for staff.</p>`) + `<div class="pposter">${keys}</div>` + tbl(["Situation", "What staff do"], rows, "pk-act pk-proc") + end; }

  if (on.plans) { const P = reg("doc").filter((x) => x.cat === "Floor plan").sort((a, b) => natRef(b.title, a.title));
    out += P.length ? P.map((d) => sec("plans", `<h3>${h(d.title)}</h3><div class="pk-planbox">${(S.planUrls || {})[d.id] ? `<img src="${S.planUrls[d.id]}">` : `<p class="muted">Held in HosFIRE → Documents.</p>`}</div>`) + end).join("") : sec("plans", "<p>Floor plans held in the fire risk assessment.</p>") + end; }

  if (on.checks) {
    const WK = R.filter((r) => r.type === "weekly_alarm"), D = R.filter((r) => r.type === "drill"), O = R.filter((r) => !["weekly_alarm", "drill"].includes(r.type));
    const res = (r) => { const it = r.items || {}, f = []; if (it.panel === "fail") f.push("Panel fault (earth)"); if (it.routes === "fail") f.push("Escape route obstructed"); if (it.signs === "fail") f.push("Emergency light out");
      const q = (re) => { const m = (r.notes || "").match(re); return m ? m[1] : ""; }; const ex = [q(/explanation: "([^"]+)"/), q(/Location of the obstruction[^"]*"([^"]+)"/), q(/Further explanation[^"]*"([^"]+)"/)].filter(Boolean);
      return f.length ? `${f.join(", ")}${ex.length ? " — " + h(ex.join("; ")) : ""}` : "Satisfactory"; };
    const srcOf = (r) => (r.imported ? "Paper sheet" : "HosFIRE");
    out += sec("checks", `<p>Records from paper sheets kept at the time are marked "Paper sheet"; the originals are held on file. From 26 Oct 2026 checks are recorded in HosFIRE.</p>`)
      + `<h3>Weekly fire alarm tests (BS 5839-1)</h3>` + tbl(["Date", "Call point / zone", "Result", "Tested by", "Record"], WK.map((r) => { const f = r.fields || {}; return [fds(r.date), `${h(f.callpoint || "")}${f.zone ? " · zone " + h(f.zone) : ""}`, h(resultOf(effective(r))), doneBy(r), srcOf(r)]; }), "pk-act")
      + `<h3>Fire drills</h3>` + (D.length ? tbl(["Date", "Day / night", "Evacuation time", "Staff", "Issues"], D.map((r) => { const f = r.fields || {}; return [fds(r.date), h(f.shift), h(f.evac) + " min", h(f.staff), h(f.issues)]; }), "pk-act") : "<p>No drill recorded in this period. Day and night drills are scheduled from November 2026.</p>") 
      + `<h3>Daily and other checks</h3>` + twin(["Date", "Check", "Result", "By"], O.map((r) => [fds(r.date), h((CHECK[r.type] || {}).short || r.type), `<span class="pk-sm">${res(r)}</span>`, doneBy(r)]), ["17%", "14%", "47%", "22%"]) + end;
  }

  if (on.certs) {
    out += sec("certs") + tbl(["Service", "Contractor", "Last done", "Next due", "Status"], reg("cert").sort((a, b) => natRef(a.ref, b.ref)).map((c) => { const st = certState(c); return [h(c.name), h(c.contractor || "—"), c.last ? fds(c.last) : "—", st.next ? fds(st.next) : "—", `<b>${h(st.st)}</b>`]; }), "pk-act");
    const E = extRows();
    if (E.length) { const row = (e) => [String(e.no), `<b>${h(e.loc)}</b>`, h(e.type), h(e.tdr), extState(e) === "OK" ? "Pass" : e.result === "NOT INSPECTED" ? "Not inspected" : e.result === "PASS" ? "Pass" : "Fail"];
      out += `<h3>Extinguishers and fire blankets (Leader Systems service 13 Nov 2025, remedial visit 12 Jan 2026)</h3>` + twin(["No.", "Location", "Type", "Test due", "Result"], E.map(row), ["7%", "45%", "21%", "12%", "15%"]); }
    out += end;
  }

  if (on.training) { const TR = reg("training").sort((a, b) => natRef(a.dept, b.dept) || natRef(a.name, b.name)), RC = HF_COURSES.find((c) => c[0] === "reception");
    const c = (t, k) => { const d = (t.courses || {})[k]; return d ? fds(d) + (evOf(t, k).confirmed ? " ✓" : "") : "—"; };
    out += sec("training", `<p>Fire marshals: ${marshals().map((m) => { const t = TR.find((x) => x.name === m) || {}; return `<b>${h(m)}</b>${(t.courses || {}).marshal ? " (course " + fds(t.courses.marshal) + ")" : ""}`; }).join(", ")}. ✓ = signed attendance sheet or certificate held.</p>`)
      + `<div class="pk-small">` + twin(["Name", "Department", "Fire induction", "Refresher", "Marshal"], TR.map((t) => [h(t.name), h(deptName(t.dept)), c(t, "induction"), c(t, "refresher"), c(t, "marshal")]), ["30%", "22%", "17%", "17%", "14%"]) + `</div>` + end; }

  if (on.docs) { const keep = ["Fire risk assessment", "Statement", "Policy and procedure", "Certificate / report", "Inspection / enforcement", "Contract"];
    const D = reg("doc").filter((d) => keep.includes(d.cat) && d.file).sort((a, b) => keep.indexOf(a.cat) - keep.indexOf(b.cat) || natRef(a.title, b.title)), sg = signItems();
    const sgn = (d) => { const L = sg.filter((x) => x.docId === d.id); return L.length ? (L.every((x) => x.sig) ? "Signed" : "Being signed") : ""; };
    out += sec("docs", `<p>Copies of all of these are available on request, printed or electronically.</p>`) + twin(["Document", "Dated", ""], D.map((d) => [h(d.title.replace(/\s*\(draft for Granite Leisure\)/i, " (draft — with Granite Leisure)")), d.date ? fds(d.date) : "—", sgn(d)]), ["66%", "18%", "16%"]) + end; }

  if (on.venues) { const V = reg("venue").sort((a, b) => natRef(a.name, b.name)), EV = R.filter((r) => r.type === "event");
    out += sec("venues", `<p>Maximum numbers for each layout; fire limits are being confirmed with the fire risk assessor. A pre-event fire check is completed in HosFIRE before each function.</p>`)
      + twin(["Room", "Layouts (maximum)"], V.map((x) => [`<b>${h(x.name)}</b>${x.ceremony ? `<div class="pk-sm">Ceremony room</div>` : ""}`, `<span class="pk-sm">${LAYOUTS.map(([k, l]) => ((x.fire || {})[k] || (x.sales || {})[k]) ? `${l} ${(x.fire || {})[k] || (x.sales || {})[k]}` : "").filter(Boolean).join(" · ")}</span>`]), ["38%", "62%"])
      + (EV.length ? `<h3>Pre-event checks</h3>` + tbl(["Date", "Room", "Guests", "Result"], EV.map((r) => { const f = r.fields || {}; return [fds(r.date), h(f.venue), h(f.guests), h(resultOf(r))]; }), "pk-act") : "") + end; }

  if (on.visit) {
    const line = (l, n = 1) => `<tr><td style="width:30%"><b>${l}</b></td><td>${"<div class='pk-line'></div>".repeat(n)}</td></tr>`;
    out += sec("visit", `<p>For the inspecting officer's use.</p>`) + `<table class="pk-form">${line("Date and time of visit")}${line("Inspecting officer")}${line("Hotel representatives present")}${line("Areas inspected", 2)}${line("Records reviewed", 2)}${line("Observations", 3)}${line("Actions required and timescales", 3)}${line("Inspecting officer signature")}${line("Hotel representative name and signature")}</table>` + end;
  }
  return `<div class="pk">${out}</div>`;
}

/* ============================================================ EXTINGUISHERS */
const extRows = () => reg("ext").sort((a, b) => (a.no || 0) - (b.no || 0));
const extState = (e) => (e.result === "PASS" ? (e.tdr && /^\d{4}$/.test(e.tdr) && +e.tdr <= +today().slice(0, 4) ? "Test due" : "OK") : e.result === "NOT INSPECTED" ? "Not inspected" : "Action needed");
function extTable(L, edit) {
  const areas = [...new Set(L.map((e) => e.area))];
  return areas.map((ar) => `<h3>${h(ar)}</h3><table${edit ? "" : ' class="pk-log"'}><thead><tr><th style="width:5%">No.</th><th>Location</th><th style="width:13%">Type</th><th style="width:9%">Test due (TD/R)</th><th style="width:12%">Last service (12/01/26)</th><th>Notes</th>${edit ? "<th></th>" : '<th style="width:12%">Monthly check ✓ / date</th>'}</tr></thead>
    ${L.filter((e) => e.area === ar).map((e) => { const st = extState(e); return `<tr><td>${e.no}</td><td><b>${h(e.loc)}</b></td><td>${h(e.type)}</td><td>${h(e.tdr)}</td><td>${st === "OK" ? "Pass" : `<b style="color:#B3261E">${h(st === "Test due" ? "Pass — test due " + e.tdr : e.result === "NOT INSPECTED" ? "Not inspected" : "Fail")}</b>`}</td><td>${h(e.notes || "")}${e.check ? `<div style="font-size:11px;color:#1E8A55">Visual check ${fds(e.check)} · ${h(e.checkBy || "")}${e.checkNote ? " — " + h(e.checkNote) : ""}</div>` : ""}</td>${edit ? `<td><button class="btn sm ghost" data-ext="${e.id}">✏️ Update</button></td>` : "<td>&nbsp;</td>"}</tr>`; }).join("")}</table>`).join("");
}
VIEWS.ext = () => {
  const L = extRows(), f = S.f.ext || (S.f.ext = { show: "all" });
  const prob = L.filter((e) => extState(e) !== "OK"), shown = f.show === "prob" ? prob : L;
  const units = L.filter((e) => e.type !== "Unknown" && !/missing/i.test(e.notes || "")).length;
  return `<div class="row"><div class="grow"><h2>Fire <span class="fl">extinguishers</span></h2>
    <p class="lead">Where every extinguisher and fire blanket is, its type and test date, from Leader Systems' service reports (13 Nov 2025, updated by the remedial visit on 12 Jan 2026). Use it for the monthly visual check (BS 5306-3) — click Update to record what you found.</p></div>
    <div class="row"><button class="btn ghost" id="ex-print">🖨 Print the list</button><button class="btn red" id="ex-check">+ Record the monthly check</button></div></div>
  <div class="grid g4" style="margin-bottom:12px">
    <div class="card tile"><div class="n">${L.length}</div><div class="l">Positions listed (${units} units in place)</div></div>
    <div class="card tile g"><div class="n">${L.filter((e) => extState(e) === "OK").length}</div><div class="l">Passed and in date</div></div>
    <div class="card tile ${prob.length ? "r" : "g"} ctile" data-exs="prob"><div class="n">${prob.length}</div><div class="l">Need action — show them</div></div>
    <div class="card tile a"><div class="n">${L.filter((e) => /^\d{4}$/.test(e.tdr) && +e.tdr <= +today().slice(0, 4) + 1).length}</div><div class="l">Test date this year or next</div></div>
  </div>
  <div class="row" style="margin-bottom:8px"><button class="btn sm ${f.show === "all" ? "" : "ghost"}" data-exs="all">All (${L.length})</button><button class="btn sm ${f.show === "prob" ? "" : "ghost"}" data-exs="prob">Need action (${prob.length})</button></div>
  ${L.length ? `<div class="tw">${extTable(shown, true)}</div>` : `<p class="muted">No extinguisher list loaded yet — load the latest starting data in Settings.</p>`}
  <p class="muted" style="margin-top:8px">Next annual service by a competent person: by 13 Nov 2026 (Leader Systems). Actions EX1–EX6 in the Action tracker cover the problems found.</p>`;
};
BIND.ext = (v) => {
  $$("[data-exs]", v).forEach((b) => (b.onclick = () => { S.f.ext.show = b.dataset.exs; render(); }));
  const ck = $("#ex-check", v); if (ck) ck.onclick = () => openCheck(CHECK.extinguishers ? "extinguishers" : HF_CHECKS[0].id);
  $("#ex-print", v).onclick = () => { $("#print").innerHTML = `<div class="pk port">${pkSec([["x", "1. Fire extinguishers and fire blankets — locations"]], "x", "Fire extinguisher list", `<p>From Leader Systems' reports of 13/11/25 and 12/01/26. Printed ${fdt(Date.now())}. Tick and date each one at the monthly visual check.</p>`)}${extTable(extRows(), false)}</div></div>`; printPortrait(); };
  $$("[data-ext]", v).forEach((b) => (b.onclick = () => {
    const e = S.data.registers.find((x) => x.id === b.dataset.ext);
    const m = modal(`<h3>${h(e.loc)} — ${h(e.type)}</h3><p class="muted">No. ${e.no} · ${h(e.area)} · test due ${h(e.tdr)} · last service: ${h(e.result)}${e.notes ? " — " + h(e.notes) : ""}<br>13 Nov 2025: ${h(e.nov || "")}</p>
      <div class="f2"><div><label>Visual check date</label><input type="date" id="xe-d" value="${today()}" max="${today()}"></div>
      <div><label>Found</label><select id="xe-r"><option>In place, sign visible, gauge in green, pin and tag intact</option><option>Missing</option><option>Discharged / gauge out of green</option><option>Damaged</option><option>Sign or bracket missing</option><option>Blocked / not accessible</option></select></div></div>
      <label>Notes</label><input id="xe-n" placeholder="e.g. moved back to bracket, reported to Leader">
      ${isAdmin() ? `<details style="margin-top:10px"><summary>Change the details (after a service or replacement)</summary><div class="f2"><div><label>Location</label><input id="xe-l" value="${h(e.loc)}"></div><div><label>Type</label><input id="xe-t" value="${h(e.type)}"></div><div><label>Test due (year)</label><input id="xe-y" value="${h(e.tdr)}"></div><div><label>Service result</label><select id="xe-s">${["PASS", "FAIL", "NOT INSPECTED"].map((x) => `<option ${e.result === x ? "selected" : ""}>${x}</option>`).join("")}</select></div></div><label>Service notes</label><input id="xe-sn" value="${h(e.notes || "")}"></details>` : ""}
      <div class="row" style="margin-top:12px"><button class="btn red" id="xe-go">Save</button><button class="btn ghost" data-close>Cancel</button></div>`);
    $("#xe-go", m).onclick = async () => {
      const r = $("#xe-r", m).value, ok = /^In place/.test(r), note = $("#xe-n", m).value.trim();
      const upd = { check: $("#xe-d", m).value, checkBy: S.user.name, checkNote: ok ? note : r + (note ? " — " + note : "") };
      if ($("#xe-l", m)) Object.assign(upd, { loc: $("#xe-l", m).value.trim(), type: $("#xe-t", m).value.trim(), tdr: $("#xe-y", m).value.trim(), result: $("#xe-s", m).value, notes: $("#xe-sn", m).value.trim() });
      await put("registers", e.id, upd); audit(`Extinguisher ${e.no} (${e.loc}): ${upd.checkNote || "visual check OK"}`);
      if (!ok) await add("actions", { ref: nextRef("EX"), title: `Extinguisher ${e.no} — ${e.loc} (${e.type}): ${r}`, detail: note, category: "Extinguishers", priority: "High", owner: HF_FIRE_MANAGER.name, due: addDays(today(), 7), status: "Not started", source: `Visual check ${fds(upd.check)}`, history: [{ at: Date.now(), by: S.user.name, status: "Not started", note: "Raised from an extinguisher check" }] });
      m.close(); render(); toast(ok ? "Check recorded" : "Recorded — action raised");
    };
  }));
};
function printPortrait() {
  let st = document.getElementById("pg-land"); if (!st) { st = document.createElement("style"); st.id = "pg-land"; document.head.appendChild(st); }
  st.textContent = "@page{size:A4 portrait;margin:0}"; pageWrap("port");
  const off = () => { st.textContent = ""; window.removeEventListener("afterprint", off); }; window.addEventListener("afterprint", off);
  setTimeout(() => window.print(), 300);
}

/* ============================================================ HOTEL FIRE FOLDER (reception) */
const FOLDER_SECS = [["cover", "Cover and contents"], ["emerg", "1. Emergency information — read first"], ["procs", "2. Fire procedures"], ["recep", "3. Reception fire alarm procedure"],
  ["plans", "4. Floor plans and escape routes"], ["extl", "5. Fire extinguishers and blankets — where they are"], ["people", "6. Fire safety team and contacts"], ["rota", "7. Weekly fire alarm test rota"],
  ["alarmlog", "8. Fire alarm activation and fault log"], ["drilllog", "9. Fire drill log"], ["weeklylog", "10. Weekly fire alarm test log"], ["dailylog", "11. Daily fire safety check log"],
  ["peeplog", "12. Guests needing help to evacuate (PEEP register)"], ["contractor", "13. Contractor sign-in and hot work"], ["training", "14. Staff fire training summary"],
  ["certs", "15. Servicing and certificates"], ["index", "16. Document index"]];
VIEWS.folder = () => {
  const f = S.f.folder || (S.f.folder = { blanks: 15, recs: true });
  return `<h2>Hotel fire <span class="fl">folder</span></h2>
  <p class="lead">The working fire folder for reception and the duty manager — replaces the current paper fire folder. It prints the emergency information, procedures, plans, contacts and rota, plus the logs: entries already in HosFIRE are printed, followed by blank lines to fill in by hand. Reprint sections as they change.</p>
  <div class="card" style="border-left:6px solid var(--red)"><h3 style="margin-top:0">Print the whole folder</h3>
    <div class="f2"><div><label>Blank lines on each log</label><input type="number" id="fo-b" min="0" max="40" value="${f.blanks}"></div>
    <div><label>Include entries already in HosFIRE</label><select id="fo-r"><option value="1" ${f.recs ? "selected" : ""}>Yes — last 12 months</option><option value="0" ${f.recs ? "" : "selected"}>No — blank logs only</option></select></div></div>
    <button class="btn red" id="fo-all" style="margin-top:10px">🖨 Print the full hotel fire folder</button></div>
  <details class="card" style="margin-top:12px" open><summary style="cursor:pointer;font-weight:700">Print one section or a few (e.g. a new drill log for the folder)</summary>
    <div style="columns:2;margin-top:8px">${FOLDER_SECS.map(([k, l]) => `<label class="row" style="text-transform:none;font-size:14px;color:var(--ink);margin:4px 0;break-inside:avoid"><input type="checkbox" data-fsec="${k}" style="width:auto" ${["alarmlog", "drilllog"].includes(k) ? "checked" : ""}> ${h(l)}</label>`).join("")}</div>
    <button class="btn" id="fo-go" style="margin-top:8px">Print selected sections</button></details>
  <p class="muted" style="margin-top:10px">Paper entries are a back-up: put each one into HosFIRE the same day (Record a check), so the live records and the inspector pack stay complete.</p>`;
};
BIND.folder = (v) => {
  const go = async (on) => {
    const f = S.f.folder; f.blanks = Math.max(0, Math.min(40, +$("#fo-b", v).value || 0)); f.recs = $("#fo-r", v).value === "1";
    S.planUrls = {};
    if (on.plans && S.live && fb.st) for (const d of reg("doc").filter((x) => x.cat === "Floor plan" && x.file && x.file.path)) { try { S.planUrls[d.id] = await fb.st.ref(d.file.path).getDownloadURL(); } catch (e) {} }
    $("#print").innerHTML = folderHTML(on, f); audit("Hotel fire folder printed");
    const imgs = $$("#print img"); await Promise.all(imgs.map((i) => (i.complete ? 1 : new Promise((r) => { i.onload = i.onerror = r; setTimeout(r, 8000); }))));
    printPortrait();
  };
  $("#fo-all", v).onclick = () => go(Object.fromEntries(FOLDER_SECS.map(([k]) => [k, true])));
  $("#fo-go", v).onclick = () => go(Object.fromEntries($$("[data-fsec]", v).map((c) => [c.dataset.fsec, c.checked])));
};
function folderHTML(on, opt) {
  const RT = "Hotel fire folder", sec = (k, x) => pkSec(FOLDER_SECS, k, RT, x), end = "</div>", site = siteOf();
  const fact = (k, fb2) => (site[k] ? h(site[k]) : `<span class="pk-blank">${fb2 || ""}&nbsp;</span>`);
  const from = addMonths(today(), -12), recsIn = (t) => (opt.recs ? recs(t).filter((r) => r.date >= from).sort((a, b) => natRef(a.date, b.date)) : []);
  const blanks = (n, cols) => Array.from({ length: n }, () => Array(cols).fill("&nbsp;"));
  const logTbl = (heads, rows, widths) => `<table class="pk-log"><thead><tr>${heads.map((x, i) => `<th style="${widths && widths[i] ? "width:" + widths[i] : ""}">${h(x)}</th>`).join("")}</tr></thead>${rows.map((r) => `<tr>${r.map((c) => `<td>${c}</td>`).join("")}</tr>`).join("")}</table>`;
  const who = (r) => h(r.imported ? r.doneBy : r.byName);
  const secs = FOLDER_SECS.filter(([k]) => on[k] && k !== "cover");
  let out = "";
  if (on.cover) out += pkCover("Fire safety", "Hotel fire folder", [["Fire Safety Manager", h(HF_FIRE_MANAGER.name)], ["Fire marshals", h(marshals().join(", "))],
    ["Evacuation strategy", "Simultaneous evacuation — everyone leaves when the alarm sounds"], ["Fire service", "<b>Call 999 on every activation</b> (see section 1)"],
    ["Assembly point", fact("assembly", "to be confirmed")], ["Printed", `${fdt(Date.now())} by ${h(S.user.name)} from HosFIRE`]], secs,
    "Keep this folder at reception. Take it to the assembly point in an evacuation. Write paper log entries in pen and put each one into HosFIRE the same day.");
  if (on.emerg) out += sec("emerg") + `<div class="pk-2col"><div>
      <div class="pk-big">🔥 FIRE OR ALARM — CALL <b>999</b></div>
      <p style="font-size:14px">Reception (or whoever is free first at night) calls 999 on <b>every</b> activation. Never assume a monitoring service or anyone else has called.</p>
      <div class="pk-say">“Fire and Rescue please. <b>${h(ADDR)}</b>. The fire alarm is sounding in <b>[zone / area from the panel]</b>. <b>[Smoke / fire seen, or not]</b>. People at risk: <b>[number, anyone needing help]</b>. Call back on <b>${fact("phone", "hotel number")}</b>.”</div>
      ${pkTbl(["", ""], [["Evacuation", "Simultaneous — everyone out by the nearest safe exit. Never the lifts."], ["Assembly point", fact("assembly")], ["Main fire alarm panel", fact("mainPanel")], ["Spa panel", fact("spaPanel")], ["Take with you", "This folder · guest arrivals / in-house list · staff rota and sign-in · contractor and visitor sign-in · PEEP list"]])}
    </div><div>${pkTbl(["Who", "Contact"], [["Fire Safety Manager", h(HF_FIRE_MANAGER.name)], ["Duty manager", '<span class="pk-blank">&nbsp;</span>'], ["Fire marshals", h(marshals().join(", "))],
      ["Fire alarm contractor (Leader Systems)", `Fault line ${h(site.leaderPhone || "01788 542 220")}`], ["Spa and leisure (Granite Leisure)", fact("granite")], ["Gas emergency (National Gas)", "0800 111 999"], ["Electricity power cut (National Grid)", "105"]])}
      <p class="muted" style="font-size:11px">Fill in any blank boxes by hand if they have not been set in HosFIRE (Settings → Site facts).</p></div></div>` + end;
  if (on.procs) { const pv = VIEWS.procs(); out += sec("procs") + `<div class="pposter">${pv.slice(pv.indexOf('<div class="pkeys">'))}</div>` + end; }
  if (on.recep) out += sec("recep", `<p>From the Reception Fire Alarm Activation Procedure (Front Office). Reception and night staff are briefed on it and sign the briefing record.</p>`)
    + `<ol class="pk-steps">${HF_RECEPTION_STEPS.map(([t, d]) => `<li><b>${h(t)}</b><span>${h(d)}</span></li>`).join("")}</ol>` + end;
  if (on.plans) { const P = reg("doc").filter((x) => x.cat === "Floor plan").sort((a, b) => natRef(b.title, a.title));
    out += P.map((d, i) => sec("plans", `<h3>${h(d.title)}</h3>${(S.planUrls || {})[d.id] ? `<div class="pk-rot"><img src="${S.planUrls[d.id]}"></div>` : `<p class="muted">Held in HosFIRE → Documents. Print it from there if it does not show here.</p>`}`) + end).join("") || sec("plans", "<p>No floor plans uploaded yet.</p>") + end; }
  if (on.extl) out += sec("extl", `<p>From Leader Systems' service reports (13/11/25 and 12/01/26). Check each one monthly: in place, sign visible, gauge in the green, pin and tamper tag intact. Report anything missing or used straight away.</p>`) + extTable(extRows(), false) + end;
  if (on.people) { const TR = reg("training");
    out += sec("people") + `<h3>Fire safety team</h3>` + pkTbl(["Role", "Name", "Marshal course", "Notes"], [[ "Fire Safety Manager", h(HF_FIRE_MANAGER.name), "", "Day-to-day fire safety, checks, contractors, records"], ["Management approval", "Patrik Vlach", "", "Front Office Manager"],
      ...marshals().map((n) => { const t = TR.find((x) => x.name === n) || {}; return ["Fire marshal", h(n), (t.courses || {}).marshal ? fds(t.courses.marshal) : "<i>to record</i>", ""]; })])
      + `<h3>Contractors</h3>` + pkTbl(["Service", "Contractor", "Contact / notes"], [["Fire alarm, emergency lighting, extinguishers, Ansul", "Leader Systems (contract SSD25-0415-01)", `Fault line ${h(site.leaderPhone || "01788 542 220")}`],
      ["Gas appliances", "WarmFix Ltd", ""], ["Fire risk assessment", "Soldorlet — Gareth Jones", `Review due ${fds(HF_HOTEL.fra.review)}`], ["Spa and leisure", "Granite Leisure", fact("granite")]]) + end; }
  if (on.rota) { const i0 = Math.max(0, rotaIndex(today()));
    out += sec("rota", `<p>One manual call point each week, in rotation. Tell reception and the duty manager first. Record it in HosFIRE (or on the log in section 10).</p>`)
      + logTbl(["Week commencing", "Planned day", "Marshal", "Call point used", "Done (date / time)", "Initials"], Array.from({ length: 12 }, (_, k) => { const w = rotaWeek(i0 + k), st = weekStatus(w);
        return [fds(w.wc), `${h(w.dayName)} ${fds(w.day)}`, h(w.marshal), st.rec ? h((st.rec.fields || {}).callpoint || "") : "&nbsp;", st.rec ? `${fds(st.rec.date)} ${h((st.rec.fields || {}).time || "")}` : "&nbsp;", st.rec ? who(st.rec) : "&nbsp;"]; })) + end; }
  if (on.alarmlog) { const L = recsIn("alarm_event");
    out += sec("alarmlog", `<p>BS 5839-1 cl. 48 — record <b>every</b> activation (real, false or unwanted) and every fault shown on the panel. Report repeat false alarms and faults to Leader Systems the same day.</p>`)
      + logTbl(["Date", "Time", "Type", "Zone / device", "Cause", "999 called", "Fire service attended", "Action taken / reset by", "Name"], L.map((r) => { const x = r.fields || {}; return [fds(r.date) + (r.imported ? " †" : ""), h(x.time), h(x.kind), h(x.zone), h(x.cause), h(x.call999), h(x.frs), h(x.action), who(r)]; }).concat(blanks(opt.blanks, 9)), ["9%", "6%", "11%", "11%", "17%", "7%", "8%", "19%", "12%"]) + end; }
  if (on.drilllog) { const L = recsIn("drill");
    out += sec("drilllog", `<p>At least twice a year, including one with night staff. Record what really happened, including anything that went wrong.</p>`)
      + logTbl(["Date", "Day / night", "Alarm time", "Evacuation time (min)", "Staff taking part", "Marshals / staff", "Issues found and actions", "Led by"], L.map((r) => { const x = r.fields || {}; return [fds(r.date) + (r.imported ? " †" : ""), h(x.shift), h(x.time), h(x.evac), h(x.staff), h(x.names), h(x.issues), who(r)]; }).concat(blanks(Math.max(6, Math.round(opt.blanks / 2)), 8)), ["9%", "7%", "7%", "9%", "8%", "20%", "28%", "12%"]) + end; }
  if (on.weeklylog) { const L = recsIn("weekly_alarm");
    out += sec("weeklylog", `<p>BS 5839-1 cl. 45.2. ✓ = yes, ✗ = no (write what was wrong in Notes and report it).</p>`)
      + logTbl(["Date", "Time", "Call point", "Zone", "Panel showed zone", "Sounders heard everywhere", "Panel reset", "Notes", "Name"], L.map((r) => { const x = r.fields || {}, i = r.items || {}, t = (k) => ({ pass: "✓", fail: "✗", na: "N/A" }[i[k]] || ""); return [fds(r.date) + (r.imported ? " †" : ""), h(x.time), h(x.callpoint), h(x.zone), t("panel"), t("sounders"), t("reset"), h(r.imported ? "" : r.notes || ""), who(r)]; }).concat(blanks(opt.blanks, 9)), ["9%", "6%", "14%", "6%", "8%", "9%", "7%", "29%", "12%"]) + end; }
  if (on.dailylog) { const L = opt.recs ? recs("daily").filter((r) => r.date >= addDays(today(), -92)).sort((a, b) => natRef(a.date, b.date)) : [];
    const t = (r, k) => ({ pass: "✓", fail: "✗", na: "N/A" }[(r.items || {})[k]] || ""), tm = (r) => { const m = (r.notes || "").match(/Time on sheet: ([0-9.:]+)/); return m ? m[1].replace(/\.$/, "") : (r.fields || {}).time || ""; };
    out += sec("dailylog", `<p>Start of each day (night staff after midnight). ✓ = OK. Any ✗ is put right or reported straight away — write what and who was told.${L.length ? " Entries already in HosFIRE (last 3 months) are printed first; past records copied from paper sheets are marked †." : ""}</p>`)
      + logTbl(["Date", "Time", "Panel normal", "Escape routes clear", "Final exits unlocked", "Fire doors shut", "Extinguishers in place", "Emergency light LEDs", "Faults / who was told", "Name"],
        L.map((r) => [fds(r.date) + (r.imported ? " †" : ""), h(tm(r)), t(r, "panel"), t(r, "routes"), t(r, "exits"), t(r, "doors"), t(r, "ext"), t(r, "signs"), h(Object.values(r.items || {}).includes("fail") ? (r.notes || "").split(/(?<=\.)\s+/).filter((x) => /fault|obstruct|issue|earth|missing|damaged/i.test(x) && !/^Copied from|not on the paper form/i.test(x)).join(" ").slice(0, 160) : ""), who(r)]).concat(blanks(31, 10)), ["8%", "6%", "7%", "8%", "8%", "7%", "8%", "8%", "28%", "12%"]) + end; }
  if (on.peeplog) { const P = reg("peep").filter((p) => !p.to || p.to >= today());
    out += sec("peeplog", `<p>Guests who may need help to evacuate. Ask at check-in; agree the plan with the guest; tell the duty manager and night staff. Take this list to the assembly point.</p>`)
      + logTbl(["Guest", "Room", "From", "To", "Help needed", "Plan / who helps", "Night staff told", "Recorded by"], P.map((p) => [h(p.guest), h(p.room || ""), p.from ? fds(p.from) : "", p.to ? fds(p.to) : "", h(p.needs), h(p.plan), h(p.told || ""), h(p.byName || "")]).concat(blanks(opt.blanks, 8)), ["14%", "6%", "8%", "8%", "18%", "24%", "9%", "13%"]) + end; }
  if (on.contractor) out += sec("contractor", `<p>Every contractor signs in, is told the fire procedure and assembly point, and signs out. Hot work (welding, cutting, grinding, blow-torches) needs a hot work permit first.</p>`)
      + logTbl(["Date", "Name and company", "Work and location", "Fire briefing given", "Hot work permit no.", "Time in", "Time out", "Signed"], blanks(opt.blanks, 8), ["8%", "18%", "22%", "9%", "10%", "8%", "8%", "17%"]) + end;
  if (on.training) { const TR = reg("training").sort((a, b) => natRef(a.dept, b.dept) || natRef(a.name, b.name)), RC = HF_COURSES.find((c) => c[0] === "reception");
    out += sec("training", `<p>Summary from the HosFIRE training matrix. ✓ evidence seen · <i>to confirm</i> = date recorded, signed sheet not yet seen.</p>`)
      + pkTbl(["Name", "Role", "Department", "Shift", "Fire induction", "Annual refresher", "Marshal course", "Reception alarm briefing"], TR.map((t) => { const c = (t.courses || {}), cell = (k) => (c[k] ? fds(c[k]) + (evOf(t, k).confirmed ? " ✓" : " <i>to confirm</i>") : "—");
        return [h(t.name) + (t.marshal ? " (marshal)" : ""), h(t.role), h(deptName(t.dept)), h(t.shift || ""), cell("induction"), cell("refresher"), cell("marshal"), courseApplies(t, RC) ? cell("reception") : "n/a"]; })) + end; }
  if (on.certs) out += sec("certs") + pkTbl(["Ref", "Service / certificate", "Contractor", "Last done", "Next due", "Status"], reg("cert").sort((a, b) => natRef(a.ref, b.ref)).map((c) => { const st = certState(c); return [h(c.ref), h(c.name), h(c.contractor), c.last ? fds(c.last) : "—", st.next ? fds(st.next) : "", `<b>${h(st.st)}</b>`]; })) + end;
  if (on.index) out += sec("index", `<p>Full copies are held in HosFIRE → Documents.</p>`) + pkTbl(["Document", "Category", "Version", "Dated", "Signatures", "File"], reg("doc").filter((d) => !["Training", "Photo / evidence"].includes(d.cat)).sort((a, b) => natRef(a.cat, b.cat) || natRef(a.title, b.title)).map((d) => { const S2 = signItems().filter((x) => x.docId === d.id), dn = S2.filter((x) => x.sig).length;
      return [h(d.title), h(d.cat), h(d.version || ""), d.date ? fds(d.date) : "—", S2.length ? (dn === S2.length ? "✓ Signed" : `${dn} of ${S2.length}`) : "—", d.file ? "Held" : "<i>To upload</i>"]; })) + end;
  return `<div class="pk port">${out}</div>`;
}

/* ============================================================ SETTINGS */
VIEWS.settings = () => {
  const c = cfg();
  const au = S.data.audit.slice().sort((a, b) => ms(b.createdAt) - ms(a.createdAt)).slice(0, 40);
  return `<h2>Settings</h2>
  ${!isAdmin() ? `<p class="muted">Only fire safety managers can change settings.</p>` : `
  <div class="card"><h3 style="margin-top:0">Load starting data</h3>
  <p class="muted">Loads the actions, certificates, document list, training matrix and diary from the HosFIRE starting data file (hosfire-seed.json). Items already in HosFIRE are left alone unless you tick "replace". Check records are never loaded this way.</p>
  <input type="file" id="seed-file" accept=".json"><label class="row" style="text-transform:none;font-size:14px;color:var(--ink)"><input type="checkbox" id="seed-over" style="width:auto"> Replace items that already exist (same ID)</label>
  <button class="btn red" id="seed-go">Load</button> <span id="seed-msg" class="muted"></span>
  <p class="muted">Loaded version: ${h(c.seedVersion || "none")}</p></div>
  <div class="card" style="margin-top:12px"><h3 style="margin-top:0">Catch up job statuses</h3>
  <p class="muted">Moves any job that has had work recorded on it (a note, photo, ticked step or %) but still says "Not started" to "In progress". Nothing else is changed and nothing is deleted.</p>
  <button class="btn" id="catchup">Check jobs</button> <span class="muted" id="catchup-msg"></span></div>
  <div class="card" style="margin-top:12px"><h3 style="margin-top:0">Site facts used on the procedure pages</h3>
  <div class="f2">${[["assembly", "Assembly point"], ["mainPanel", "Main fire alarm panel location"], ["spaPanel", "Spa panel location"], ["granite", "Granite Leisure contact (name, phone)"], ["leaderPhone", "Leader Systems fault line"]].map(([k, l]) => `<div><label>${l}</label><input data-site="${k}" value="${h(siteOf()[k] || "")}"></div>`).join("")}</div>
  <button class="btn" id="site-save">Save site facts</button></div>
  <div class="card" style="margin-top:12px"><h3 style="margin-top:0">Fire marshals and rota</h3>
  <div class="f2"><div><label>Marshals, in rota order (one per line)</label><textarea id="st-m" rows="4">${h(marshals().join("\n"))}</textarea></div>
  <div><label>Rota starts (Monday)</label><input type="date" id="st-r" value="${h(rotaStart())}"><p class="muted">Changing these changes the planned rota for every week, past and future. Recorded tests are not affected.</p></div></div>
  <button class="btn" id="st-save">Save</button></div>
  <div class="card" style="margin-top:12px"><h3 style="margin-top:0">Backup</h3><p class="muted">Download everything in HosFIRE as a JSON file.</p><button class="btn ghost" id="bk">Download backup</button></div>`}
  <div class="card" style="margin-top:12px"><h3 style="margin-top:0">Logins</h3>
  <p class="muted">HosFIRE uses the HosPRO logins. Glenn Randell has a HosFIRE-only login: create it once in Firebase Console → Authentication → Add user with email <code>${h(HF_EXTRA_LOGINS["glenn.randell"].email)}</code>. His access code is ${h(HF_EXTRA_LOGINS["glenn.randell"].code)}.</p></div>
  <h3>Change log</h3>
  <div class="tw"><table><tr><th>When</th><th>Who</th><th>What</th></tr>${au.map((a) => `<tr><td class="muted">${fdt(a.createdAt)}</td><td>${h(a.byName)}</td><td>${h(a.what)}</td></tr>`).join("") || `<tr><td colspan="3" class="muted">Nothing yet.</td></tr>`}</table></div>`;
};
BIND.settings = (v) => {
  if (!isAdmin()) return;
  $("#seed-go", v).onclick = async () => {
    const fi = $("#seed-file", v).files[0], msg = $("#seed-msg", v); if (!fi) { msg.textContent = "Choose the file first."; return; }
    try {
      const j = JSON.parse(await fi.text()); const over = $("#seed-over", v).checked; let n = 0, skip = 0; S.hold = true;
      for (const k of ["actions", "registers", "diary"]) {
        for (const it of j[k] || []) {
          const { id, ...rest } = it; if (!id) continue;
          const ex = S.data[k].find((x) => x.id === id);
          // Documents / certificates already there (e.g. uploaded before the list was loaded): take the
          // title, category, date etc. from the starting data but keep the uploaded file.
          if (ex && k === "registers" && (rest.kind === "doc" || rest.kind === "cert")) {
            const meta = {}; ["kind", "title", "name", "ref", "cat", "date", "version", "author", "contractor", "last", "months", "certRef", "notes"].forEach((f) => { if (rest[f] !== undefined && rest[f] !== "") meta[f] = rest[f]; });
            await put(k, id, meta); n++; continue;
          }
          if (ex && k === "registers" && rest.kind === "training") {
            const patch = {}; ["role", "dept", "start", "shift", "note"].forEach((f) => { if (!ex[f] && rest[f]) patch[f] = rest[f]; });
            if (rest.marshal && !ex.marshal) patch.marshal = true;
            const courses = { ...(ex.courses || {}) }, ev = { ...(ex.ev || {}) };
            Object.entries(rest.courses || {}).forEach(([c, d]) => { if (d && !courses[c]) { courses[c] = d; if ((rest.ev || {})[c] && !ev[c]) ev[c] = rest.ev[c]; } });
            patch.courses = courses; patch.ev = ev;
            await put(k, id, patch); n++; continue;
          }
          if (!over && ex) { skip++; continue; }
          await put(k, id, { ...rest, seeded: j.version || true, ...(k === "actions" && !rest.history ? { history: [{ at: Date.now(), by: S.user.name, status: rest.status, note: "Loaded from starting data" }] } : {}) }, false); n++;
        }
      }
      if (j.site) { const cur = (cfg().site || {}), add = {}; Object.entries(j.site).forEach(([k, v]) => { if (v && !cur[k]) add[k] = v; }); if (Object.keys(add).length) { await put("config", "main", { site: { ...cur, ...add } }); n++; } }
      for (const fx of j.fixups || []) { const ex = (S.data[fx.col] || []).find((x) => x.id === fx.id); if (ex && Object.keys(fx.set).some((k) => ex[k] !== fx.set[k])) { await put(fx.col, fx.id, fx.set); n++; } }
      await put("config", "main", { seedVersion: j.version || "", marshals: (j.config && j.config.marshals) || marshals(), rotaStart: (j.config && j.config.rotaStart) || rotaStart() });
      audit(`Starting data ${j.version || ""} loaded: ${n} items${skip ? `, ${skip} already there` : ""}`);
      S.hold = false; render();
      modal(`<h3>Starting data loaded</h3><p>Loaded ${n} items${skip ? `, ${skip} already there (left alone)` : ""}.</p><button class="btn" data-close>OK</button>`);
    } catch (e) { S.hold = false; render(); toast("Could not load: " + e.message); }
  };
  $("#catchup", v).onclick = async () => {
    const worked = (a) => a.status === "Not started" && ((a.photos || []).length || (typeof a.pct === "number" && a.pct > 0)
      || (a.steps || []).some((x) => x.done && !/starting data/i.test(x.by || ""))
      || (a.history || []).some((x) => !/starting data|^created$/i.test(x.note || "") && x.note));
    const list = S.data.actions.filter(worked), msg = $("#catchup-msg", v);
    if (!list.length) { msg.textContent = "All job statuses are up to date."; return; }
    S.hold = true;
    for (const a of list) await put("actions", a.id, { status: "In progress", history: (a.history || []).concat([{ at: Date.now(), by: S.user.name, status: "In progress", note: "Status caught up — work had been recorded on this job" }]) });
    audit(`Status catch-up: ${list.length} job(s) moved to In progress (${list.map((a) => a.ref).join(", ")})`);
    S.hold = false; render(); toast(`${list.length} job${list.length === 1 ? "" : "s"} moved to In progress: ${list.map((a) => a.ref).join(", ")}`);
  };
  $("#site-save", v).onclick = async () => { const site = {}; $$("[data-site]", v).forEach((i) => (site[i.dataset.site] = i.value.trim())); await put("config", "main", { site }); audit("Site facts updated"); toast("Saved"); };
  $("#st-save", v).onclick = async () => {
    const ml = $("#st-m", v).value.split("\n").map((x) => x.trim()).filter(Boolean); const rs = $("#st-r", v).value;
    if (!ml.length || !rs || parse(rs).getDay() !== 1) { toast("Enter marshals and a Monday start date"); return; }
    await put("config", "main", { marshals: ml, rotaStart: rs }); audit(`Rota changed: ${ml.join(", ")} from ${rs}`); toast("Saved");
  };
  $("#bk", v).onclick = () => {
    const blob = new Blob([JSON.stringify({ exported: new Date().toISOString(), by: S.user.name, data: S.data }, (k, val) => (val && val.toMillis ? val.toMillis() : val), 2)], { type: "application/json" });
    const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = `hosfire-backup-${today()}.json`; a.click();
  };
};

/* ============================================================
   HosFIRE — Landlord pack
   Builds the password-protected page at /landlord (landlord/index.html).
   The draft is kept in hosfire_config/landlord (HosFIRE users only).
   "Publish" writes a snapshot to hosfire_share/<key>, where <key> is
   derived from the password (PBKDF2), so the landlord page holds no data
   and has no way back into HosFIRE or HosPRO. Files are shared as
   Firebase download links created at the time of publishing.
   ============================================================ */
const LL_SALT = "brandonhall-landlord-v1", LL_ITER = 150000;
async function llKey(pw) {
  const enc = new TextEncoder();
  const base = await crypto.subtle.importKey("raw", enc.encode(String(pw).trim()), "PBKDF2", false, ["deriveBits"]);
  const bits = await crypto.subtle.deriveBits({ name: "PBKDF2", salt: enc.encode(LL_SALT), iterations: LL_ITER, hash: "SHA-256" }, base, 256);
  return Array.from(new Uint8Array(bits)).map((b) => b.toString(16).padStart(2, "0")).join("");
}
const LL_GROUPS = ["Fire risk assessment", "Fire inspection", "Gas safety", "Electrical (EICR and PAT)", "Fire alarm and emergency lighting", "Fire extinguishers and kitchen suppression", "Fire doors and fire stopping", "Pool plant and leisure", "Water hygiene (legionella)", "Alterations and consents", "Floor plans and building", "Policies and procedures", "Other"];
const LL_REQUESTED = [["Gas safety certificates", "Gas safety"], ["Electrical installation condition report (EICR)", "Electrical (EICR and PAT)"], ["Fire risk assessment reports", "Fire risk assessment"], ["Pool plant testing reports", "Pool plant and leisure"]];
const llStrip = (t) => String(t || "").replace(/^\s*(FRA|Leader|HosHUB)\s+Documents\s*[—–-]\s*/i, "").replace(/\.(pdf|docx?|xlsx?|jpe?g|png)$/i, "");
function llGroupOf(r) {
  const t = `${llStrip(r.title || r.name || "")} ${r.cat || ""}`.toLowerCase();
  if (/legionella|disinfection|water hygiene|\btmv\b|sampling/.test(t)) return "Water hygiene (legionella)";
  if (/pool|swimming|spa plant|plant room log|chlorine/.test(t)) return "Pool plant and leisure";
  if (/risk assessment|\bfra\b|bs ?9792|pas ?79/.test(t)) return "Fire risk assessment";
  if (/fire and rescue|wfrs|fire safety order|inspection \/ enforcement/.test(t)) return "Fire inspection";
  if (/\bgas\b|gas safe|cp12|gas genie/.test(t)) return "Gas safety";
  if (/eicr|electrical|electical|\bpat\b|portable appliance/.test(t)) return "Electrical (EICR and PAT)";
  if (/fire alarm|emergency l|\beml\b|\bfas\b|fireclass|\bzone|fire certificate/.test(t)) return "Fire alarm and emergency lighting";
  if (/extinguish|\bext\b|suppression|ansul|duct|tr19|extract/.test(t)) return "Fire extinguishers and kitchen suppression";
  if (/fire door|fire stop/.test(t)) return "Fire doors and fire stopping";
  if (/consent|alteration|heat pump|\block|wi-?fi|access point|landlord|lease/.test(t)) return "Alterations and consents";
  if (/floor plan|escape route plan|roof/.test(t)) return "Floor plans and building";
  if (/policy|procedure|manual|statement/.test(t)) return "Policies and procedures";
  return "Other";
}
/* Internal working documents — not for the landlord unless deliberately ticked */
const LL_INTERNAL = /BHH-ST-0?(4|6|7|8|9|10|11)\b|records gap|interim measures|false alarm summary|letter of authority|cover letter|action plan progress|gas appliance isolation|fireclass|test rota|\bSKM_|retrospective|queries|job sheet|small-?works|\bcow\b/i;
const llInternal = (r) => LL_INTERNAL.test(`${r.title || r.name || ""} ${r.fileName || ""}`);
// Documents ticked by default the first time (the landlord's request plus the main compliance records)
const llDefaultOn = (r) => !!r.file && !llInternal(r) && !/quote|correspondence|form|training/i.test(r.cat || "") && !/retrospective|queries|email|to complete/i.test(r.title || "");

/* Wi-Fi access point schedule — from Quest's Ubiquiti design plan "Brandon Hall Hotel AP Locations", 29 Oct 2026 */
const LL_AP_SRC = "Quest — Ubiquiti access point location plan, 29 October 2026";
const LL_APS = [
  ...["Room 149–151", "Room 154", "Room 158", "Room 161–162", "Room 163"].map((r) => ["First floor", "B Block", r, "On cupboard door"]),
  ...["Room 128–130", "Room 124–126", "Room 120–122", "Room 116–118"].map((r) => ["First floor", "A Block", r, "In cupboard"]),
  ...["Room 62", "Room 61", "Room 51–52", "Room 49", "Room 43–44", "Room 25–27", "Room 33–35", "Room 37–39"].map((r) => ["First floor", "Main building", r, "On hallway ceiling"]),
  ["First floor", "Main building", "Room 48", "Inside ceiling panel"], ["First floor", "Main building", "Room 41", "Above stairs"],
  ["First floor", "Main building", "Room 41", "In nearby cleaning cupboard"], ["First floor", "Main building", "Restaurant entrance", "—"],
  ...["Room 131–132", "Room 136", "Room 140", "Room 142–144", "Room 146"].map((r) => ["Ground floor", "B Block", r, "On hallway ceiling"]),
  ...["Room 113–114", "Room 109–110", "Room 107–108", "Room 103–104"].map((r) => ["Ground floor", "A Block", r, "On hallway ceiling"]),
  ...["Room 3–4", "Room 7–8", "Room 13–14", "Room 17–18"].map((r) => ["Ground floor", "Main building", r, "On hallway ceiling"]),
  ["Ground floor", "Main building", "Boiler room", "—"], ["Ground floor", "Main building", "Restaurant (left)", "—"], ["Ground floor", "Main building", "Restaurant (right)", "—"],
  ["Ground floor", "Main building", "Warwick Room hallway", "In hatch"], ["Ground floor", "Main building", "Reception", "—"], ["Ground floor", "Main building", "Office", "—"],
  ["Ground floor", "Main building", "Brandon Suite", "—"], ["Ground floor", "Main building", "Wolfston Suite 1", "On wall"], ["Ground floor", "Main building", "Wolfston Suite 3", "Hatch above door"],
  ["Ground floor", "Main building", "Beech Room corridor", "—"]
].map(([floor, block, loc, mount]) => ({ floor, block, loc, mount, door: /door/i.test(mount) && !/above door/i.test(mount) }));
const LL_WIFI_FACTS = "Quest, the hotel's Wi-Fi provider, has supplied a plan of every Wi-Fi access point (Ubiquiti design plan dated 29 October 2026, in the document library below). It shows 44 access points — 21 on the first floor and 23 on the ground floor — with network switches in the B Block, A Block, server cabinet and comms locations.\n\nFive first-floor access points in B Block are fixed on cupboard doors (near rooms 149–151, 154, 158, 161–162 and 163), and four first-floor access points in A Block are inside cupboards (near rooms 116–130). All other access points are on hallway ceilings or in public areas.\n\nWe have asked Quest to confirm the installation dates, who carried out the work and how the cabling passes into each cupboard.";
/* Bedroom door locks — supplier's quote/supply list and dormakaba fire test report (received 29 Oct 2026) */
const LL_LOCK = {
  what: "New bedroom door locks — dormakaba Saflok RT+ RFID/BLE mortice locks (79/RT Series), 135 bedroom doors",
  cert: "Fire test report DMT-DO-50-582-R1 (DMT Test Laboratory for Fire Protection, 14 May 2019), tested to EN 1634-1:2014+A1:2018 on 44 mm timber fire doors: the 79/RT Series lock did not significantly affect the door's integrity or insulation for at least 30 minutes (results 43–46 minutes). Each lock installed with intumescent wrap to the lock case; holes left by the old locks (behind the cover plates) packed with intumescent roll. Supply included intumescent material for 135 doors, 2 intumescent rolls, retrofit internal/external cover plates and extended strike plates.",
  status: "Installed",
  date: "2026-07-06",
  contractor: "dormakaba UK (Lodging Products) — supplied and installed; system set-up and staff training 2–3 July 2026, lock installation week commencing 6 July 2026"
};
const LL_DEFAULT = () => ({
  password: "3132",
  addressee: "",
  noticeFrom: "",
  noticeDate: "",
  intro: "Thank you for your letter. This page brings together the compliance certificates, reports and fire safety policies for Brandon Hall Hotel and Spa that you asked for, together with our response on the Wi-Fi access points and the other alterations you raised. Every document can be viewed and downloaded below. We will update this page as works are completed and further documents become available.",
  wifiFacts: LL_WIFI_FACTS,
  showAps: true,
  wifiResponse: "",
  works: [
    { work: "Relocate the five B Block first-floor access points fixed on cupboard doors (near rooms 149–151, 154, 158, 161–162 and 163) so that no apparatus is fixed to, or cabled through, a fire door; check the four A Block cupboard access points in the same way", contractor: "Quest", target: "", status: "Not started", evidence: "" },
    { work: "Fire-stop all cable penetrations into the service risers using a tested and certified fire-stopping system", contractor: "", target: "", status: "Not started", evidence: "" },
    { work: "Replace the damaged riser door blanks with certified fire doorsets of the required rating, installed by a third-party certificated installer", contractor: "", target: "", status: "Not started", evidence: "" },
    { work: "Inspection of the completed doors and fire stopping by a competent fire door inspector, and notification to the fire risk assessor", contractor: "", target: "", status: "Not started", evidence: "" }
  ],
  alts: [
    { what: "Wi-Fi access points (service risers)", date: "", contractor: "", consent: "", cert: "", status: "" },
    { what: LL_LOCK.what, date: LL_LOCK.date, contractor: LL_LOCK.contractor, consent: "", cert: LL_LOCK.cert, status: LL_LOCK.status },
    { what: "Heat pump hot water system", date: "", contractor: "", consent: "", cert: "", status: "" }
  ],
  consents: "",
  contact: "",
  docs: {},
  hub: {},
  certs: {},
  certNotes: {}
});
const llDraft = () => {
  if (S.f.ll) return S.f.ll;
  const saved = S.data.config.find((c) => c.id === "landlord") || {};
  const d = Object.assign(LL_DEFAULT(), JSON.parse(JSON.stringify(saved.draft || {})));
  if (!d.wifiFacts) d.wifiFacts = LL_WIFI_FACTS;
  if (d.showAps === undefined) d.showAps = true;
  d.certNotes = d.certNotes || {};
  (d.alts || []).forEach((a) => { if (/bedroom door locks/i.test(a.what)) { if (!a.cert) { a.what = LL_LOCK.what; a.cert = LL_LOCK.cert; } if (!a.status) a.status = LL_LOCK.status; if (!a.date) a.date = LL_LOCK.date; if (!a.contractor) a.contractor = LL_LOCK.contractor; } });
  if ((d.v || 0) < 2) {   // one-off clean-up (2 Nov 2026): automatic sections, internal documents unticked, stale notes cleared, door-blank work restored
    Object.values(d.docs || {}).forEach((x) => { delete x.group; delete x.keep; }); Object.values(d.hub || {}).forEach((x) => { delete x.group; delete x.keep; });
    reg("doc").forEach((r) => { if (llInternal(r)) d.docs[r.id] = { on: false }; });
    reg("cert").forEach((c) => { if (/will be provided once completed/i.test(d.certNotes[c.id] || "") && certState(c).st === "OK") d.certNotes[c.id] = ""; });
    if (!(d.works || []).some((w) => /door blank|fire doorset/i.test(w.work))) d.works.splice(2, 0, { work: "Replace the damaged riser door blanks with certified fire doorsets of the required rating, installed by a third-party certificated installer", contractor: "", target: "", status: "Not started", evidence: "" });
    d.v = 2; S.f.llMigrated = true;
  }
  if (!(d.alts || []).some((a) => /wi-?fi/i.test(a.what))) d.alts.unshift({ what: "Wi-Fi access points (service risers)", date: "", contractor: "Quest (hotel Wi-Fi provider) — to be confirmed", consent: "", cert: "", status: "" });
  S.f.ll = d; S.f.llMeta = { shareId: saved.shareId || "", publishedAt: saved.publishedAt || 0, publishedBy: saved.publishedBy || "" };
  return d;
};
const llDocs = () => S.data.registers.filter((r) => r.kind === "doc").sort((a, b) => natRef(llGroupOf(a), llGroupOf(b)) || natRef(b.date || "", a.date || ""));
const llDocOn = (d, r) => (d.docs[r.id] && (d.docs[r.id].keep || !llInternal(r)) ? d.docs[r.id].on : llDefaultOn(r));
const llDocGroup = (d, r) => (d.docs[r.id] && d.docs[r.id].group) || llGroupOf(r);
const llCertOn = (d, c) => (c.id in d.certs ? d.certs[c.id] : !!c.last);
const LL_STATUS = ["Not started", "Booked", "In progress", "Completed"];
// HosHUB documents (hoshub_docs: name, tab, type, fileUrl). Readable by HosPRO staff logins.
const LL_HUB_WANT = /eicr|electrical|gas|cp12|fire risk|\bfra\b|pool|plant|legionella|water|asbestos|epc|lift|loler|boiler|insurance/i;
async function llLoadHub() {
  if (S.f.llHub) return;
  S.f.llHub = { loading: true, rows: [], err: "" };
  try {
    if (!S.live) { let rows = []; try { rows = JSON.parse(localStorage.getItem("hoshub_docs") || "[]").filter((r) => r.fileUrl); } catch (e) {} S.f.llHub = { rows, err: "" }; render(); return; }
    const snap = await fb.db.collection("hoshub_docs").get();
    S.f.llHub = { rows: snap.docs.map((x) => ({ id: x.id, ...x.data() })).filter((r) => r.fileUrl).sort((a, b) => String(a.name).localeCompare(String(b.name))), err: "" };
  } catch (e) { S.f.llHub = { rows: [], err: "Could not read HosHUB (" + (e.code || e.message) + "). Sign in with your HosPRO login to include HosHUB documents." }; }
  render();
}
const llHubTitle = (r) => llStrip(r.name || r.fileName || "Document");
const llHubOn = (d, r) => (d.hub[r.id] && (d.hub[r.id].keep || !llInternal(r)) ? d.hub[r.id].on : !llInternal(r) && LL_HUB_WANT.test(`${r.name} ${r.type} ${r.tab}`));
const llHubGroup = (d, r) => (d.hub[r.id] && d.hub[r.id].group) || llGroupOf({ title: `${r.name} ${r.type || ""}`, cat: "" });

// 20 working days from the notice date (England bank holidays 2026–27)
const LL_BH = ["2026-12-25", "2026-12-28", "2027-01-01", "2027-03-26", "2027-03-29", "2027-05-03", "2027-05-31", "2027-08-30", "2027-12-27", "2027-12-28"];
function llWorkingDays(from, n) { let d = from, k = 0; while (k < n) { d = addDays(d, 1); const w = parse(d).getDay(); if (w !== 0 && w !== 6 && !LL_BH.includes(d)) k++; } return d; }

VIEWS.landlord = () => {
  const d = llDraft(), M = S.f.llMeta, base = location.href.split("#")[0].replace(/[^/]*$/, "");
  const adm = isAdmin();
  const docs = llDocs(), certs = reg("cert").map((c) => ({ ...c, ...certState(c) })).sort((a, b) => natRef(a.ref, b.ref));
  const due = d.noticeDate ? llWorkingDays(d.noticeDate, 20) : "";
  const inp = (k, ph, type = "text") => `<input type="${type}" data-ll="${k}" value="${h(d[k])}" placeholder="${h(ph || "")}">`;
  const ta = (k, ph, rows = 4) => `<textarea data-ll="${k}" rows="${rows}" placeholder="${h(ph)}">${h(d[k])}</textarea>`;
  const hubRows = (S.f.llHub || {}).rows || [];
  const reqRows = LL_REQUESTED.map(([label, g]) => { const n = docs.filter((r) => llDocOn(d, r) && r.file && llDocGroup(d, r) === g).length + hubRows.filter((r) => llHubOn(d, r) && llHubGroup(d, r) === g).length;
    return `<tr><td>${h(label)}</td><td>${n ? `<span class="pill p-ok">${n} included</span>` : `<span class="pill p-amb">To follow</span> <span class="muted">Upload in Documents, then tick it below</span>`}</td></tr>`; }).join("");
  return `<div class="row"><div class="grow"><h2>Landlord <span class="fl">pack</span></h2>
    <p class="lead">A separate, password-protected page for the landlord with the certificates, reports and policies you choose, plus your response to their letter. It has no links into HosFIRE or HosPRO. Blank fields show on the page as <b>To be confirmed</b>.</p></div></div>
  <div class="card" style="border-left:6px solid var(--red);margin-bottom:12px"><div class="row" style="align-items:flex-end;gap:10px;flex-wrap:wrap">
    <div style="flex:1;min-width:260px"><label>Link to share</label><input readonly value="${h(base)}landlord/" onclick="this.select()"></div>
    <div style="width:140px"><label>Password</label>${inp("password", "Password")}</div>
    <div>${M.publishedAt ? `<span class="pill p-ok">Published ${h(fds(ymd(new Date(M.publishedAt))))} by ${h(M.publishedBy)}</span>` : `<span class="pill p-grey">Not published yet</span>`}</div></div>
    <div class="row" style="margin-top:10px;gap:8px;flex-wrap:wrap">
      <button class="btn ghost" id="ll-save">Save draft</button>
      <button class="btn red" id="ll-pub" ${adm ? "" : "disabled title='HosFIRE administrators only'"}>${M.publishedAt ? "Update the landlord page" : "Publish the landlord page"}</button>
      <button class="btn ghost" id="ll-view">Open the landlord page</button>
      <button class="btn ghost" id="ll-pdf">🖨 Landlord pack (PDF)</button>
      ${M.shareId && adm ? `<button class="btn ghost" id="ll-off" style="color:var(--red)">Take the page down</button>` : ""}
      <span class="muted" id="ll-msg"></span></div>
    <p class="muted" style="margin:8px 0 0">Changes are only shown to the landlord after you press <b>${M.publishedAt ? "Update" : "Publish"}</b>. Changing the password and publishing again stops the old password working. A 4-digit password is easy to guess, so for anything sensitive use a longer one.</p></div>

  ${S.f.llMigrated ? `<div class="card" style="margin-bottom:12px;border-left:6px solid var(--ok)"><b>Tidied up for you:</b> documents are now sorted into the right sections automatically, internal working documents (statements ST-04 and ST-06 to ST-11, FireClass manuals, the test rota, unnamed scans and job sheets) are unticked, "Will be provided once completed" notes on certificates already in date are cleared, and the riser door replacement work is back in the timetable. Duplicate copies are left out when you publish. Check the sections below, then press <b>Save draft</b> and <b>Update the landlord page</b>.</div>` : ""}
  <div class="card" style="margin-bottom:12px"><h3 style="margin-top:0">1. Their letter</h3>
    <div class="f2"><div><label>Addressed to (landlord / agent)</label>${inp("addressee", "e.g. the landlord's surveyor")}</div><div><label>Letter from</label>${inp("noticeFrom", "Name and company")}</div></div>
    <div class="f2"><div><label>Date of the letter</label>${inp("noticeDate", "", "date")}</div><div><label>20 working days ends</label><input readonly value="${due ? h(fd(due)) : "Enter the letter date"}"></div></div>
    <label>Introduction shown at the top of the page</label>${ta("intro", "", 4)}</div>

  <div class="card" style="margin-bottom:12px"><h3 style="margin-top:0">2. Documents requested</h3>
    <div class="tw"><table><tr><th>Requested</th><th>On the landlord page</th></tr>${reqRows}</table></div>
    <p class="muted">Pool plant testing reports are kept by Granite Leisure. Ask them for copies, upload them in Documents (category “Certificate / report”, with “pool” in the title) and tick them below.</p></div>

  <div class="card" style="margin-bottom:12px"><h3 style="margin-top:0">3. Wi-Fi access points and the riser fire doors</h3>
    <label>What was installed, when, by whom, and which doors are affected</label>${ta("wifiFacts", "e.g. number of access points, floors and riser doors affected, installer, date of installation", 4)}
    <label>Your response</label>${ta("wifiResponse", "Your response to the points raised (consider taking advice before admitting any breach of the lease)", 4)}
    <label style="margin-top:12px;display:flex;gap:8px;align-items:center;text-transform:none;font-size:14px"><input type="checkbox" data-ll-chk="showAps" ${d.showAps ? "checked" : ""} style="width:auto">Show the access point schedule on the landlord page (${LL_APS.length} access points — ${h(LL_AP_SRC)})</label>
    <details><summary class="muted" style="cursor:pointer">See the schedule (${LL_APS.filter((a) => a.door).length} on doors, ${LL_APS.filter((a) => /in cupboard/i.test(a.mount)).length} in cupboards)</summary><div class="tw"><table><tr><th>Floor</th><th>Block</th><th>Location</th><th>Mounting</th></tr>${LL_APS.map((a) => `<tr style="${a.door ? "background:var(--redbg)" : ""}"><td>${h(a.floor)}</td><td>${h(a.block)}</td><td>${h(a.loc)}</td><td>${h(a.mount)}</td></tr>`).join("")}</table></div>
    <p class="muted">Upload Quest's PDF (“Brandon Hall Hotel AP Locations”) in Documents so it appears in the landlord's document library.</p></details>
    <label style="margin-top:12px">Remedial works and timetable</label>
    <div class="tw"><table><tr><th>Work</th><th style="width:16%">Contractor</th><th style="width:12%">Target date</th><th style="width:12%">Status</th><th style="width:20%">Evidence (certificates, photos)</th><th></th></tr>
    ${d.works.map((w, i) => `<tr><td><textarea rows="2" data-w="${i}|work">${h(w.work)}</textarea></td><td><input data-w="${i}|contractor" value="${h(w.contractor)}"></td><td><input type="date" data-w="${i}|target" value="${h(w.target)}"></td>
      <td><select data-w="${i}|status">${LL_STATUS.map((s) => `<option ${w.status === s ? "selected" : ""}>${s}</option>`).join("")}</select></td><td><input data-w="${i}|evidence" value="${h(w.evidence)}"></td><td><button class="btn sm ghost" data-wdel="${i}">✕</button></td></tr>`).join("")}</table></div>
    <button class="btn sm ghost" id="ll-wadd">+ Add a work item</button></div>

  <div class="card" style="margin-bottom:12px"><h3 style="margin-top:0">4. Alterations since 1 December 2025 and the consents relied on</h3>
    <div class="tw"><table><tr><th>Alteration</th><th style="width:11%">Date</th><th style="width:15%">Contractor</th><th style="width:19%">Consent sought / relied on</th><th style="width:19%">Certificates / approvals</th><th style="width:11%">Status</th><th></th></tr>
    ${d.alts.map((a, i) => `<tr><td><input data-a="${i}|what" value="${h(a.what)}"></td><td><input type="date" data-a="${i}|date" value="${h(a.date)}"></td><td><input data-a="${i}|contractor" value="${h(a.contractor)}"></td>
      <td><textarea rows="2" data-a="${i}|consent">${h(a.consent)}</textarea></td><td><textarea rows="2" data-a="${i}|cert">${h(a.cert)}</textarea></td><td><input data-a="${i}|status" value="${h(a.status)}"></td><td><button class="btn sm ghost" data-adel="${i}">✕</button></td></tr>`).join("")}</table></div>
    <button class="btn sm ghost" id="ll-aadd">+ Add an alteration</button>
    <details style="margin-top:8px"><summary class="muted" style="cursor:pointer">What evidence to gather for each (internal note — not shown to the landlord)</summary><ul class="muted" style="font-size:13px">
      <li><b>Bedroom door locks (fire test report received 29 Oct):</b> the test covers 44 mm timber fire doors — confirm our bedroom doors are 44 mm FD30 doors, add the supplier/installer name, the install date and any consent. Upload the test report in Documents.</li>
      <li><b>Bedroom door locks (general):</b> bedroom doors are usually fire doors — the lock supplier's certificate that the lock is fire-tested for that door type, confirmation intumescent protection was fitted, and that the doors still close and latch. Fire door inspector's sign-off if available.</li>
      <li><b>Heat pump hot water:</b> installer and date, building regulations compliance certificate (competent person scheme), electrical installation certificate, unvented cylinder (G3) certificate, MCS certificate and DNO notification if applicable, F-gas record, and any planning or noise approval.</li>
      <li><b>Wi-Fi access points:</b> installer, date, photos of the doors before and after, the fire-stopping product data sheet and installer's certificate, new door certificates.</li></ul></details></div>

  <div class="card" style="margin-bottom:12px"><h3 style="margin-top:0">5. Consents and contact</h3>
    <label>Consents (requested, granted or to be applied for)</label>${ta("consents", "e.g. retrospective consent being sought for…", 3)}
    <label>Contact for this matter</label>${ta("contact", "Name, role, email and phone", 2)}</div>

  <div class="card" style="margin-bottom:12px"><h3 style="margin-top:0">6. Certificates and servicing <span class="muted" style="font-weight:400">(${certs.filter((c) => llCertOn(d, c)).length} of ${certs.length} shown to the landlord)</span></h3>
    <p class="muted">Update each line here — contractor, the date it was last done, how often, the certificate number, who is arranging it and the next booked date. Changes save straight into HosFIRE → Certificates. Upload the certificate itself with 📎 and it becomes a download link on the landlord page. The note is shown to the landlord (e.g. "Service booked for 4 November 2026"); "Arranged by" stays internal.</p>
    ${certs.map((c) => { const miss = []; if (!c.contractor) miss.push("contractor"); if (!c.last) miss.push("date last done"); if (!c.file) miss.push("certificate file"); if ((c.st === "Overdue" || c.st === "Due soon") && !c.booked && !d.certNotes[c.id]) miss.push("booking date or note");
      return `<div style="border:1px solid var(--line);border-left:5px solid ${c.st === "Overdue" ? "var(--red)" : c.st === "Due soon" ? "var(--amber)" : c.st === "OK" ? "var(--ok)" : "#B0B8C4"};border-radius:10px;padding:10px 12px;margin-bottom:8px">
      <div class="row" style="align-items:center;gap:10px;flex-wrap:wrap"><input type="checkbox" data-cert="${c.id}" ${llCertOn(d, c) ? "checked" : ""} style="width:auto" title="Show on the landlord page"><b style="flex:1;min-width:220px">${h(c.name)}</b>${pill(c.st)}<span class="muted">${c.next ? "Next due " + fds(c.next) : "No due date yet"}</span>
        ${c.file ? `<a href="#" data-cfo="${c.id}" class="btn sm ghost">View certificate</a>` : ""}<label class="btn sm ghost" style="margin:0;cursor:pointer">📎 ${c.file ? "Replace" : "Upload"} certificate<input type="file" data-cf="${c.id}" class="hide" accept=".pdf,.jpg,.jpeg,.png,.doc,.docx"></label></div>
      <div style="display:grid;grid-template-columns:2fr 1.1fr .8fr 1.1fr 1.2fr 1.1fr;gap:8px;margin-top:8px">
        <div><label>Contractor / engineer</label><input data-ce="${c.id}|contractor" value="${h(c.contractor || "")}"></div>
        <div><label>Last done</label><input type="date" data-ce="${c.id}|last" value="${h(c.last || "")}"></div>
        <div><label>Every (months)</label><input type="number" min="0" data-ce="${c.id}|months" value="${h(c.months || "")}"></div>
        <div><label>Certificate / job no.</label><input data-ce="${c.id}|certRef" value="${h(c.certRef || "")}"></div>
        <div><label>Next visit booked</label><input type="date" data-ce="${c.id}|booked" value="${h(c.booked || "")}"></div>
        <div><label>Arranged by</label><input data-ce="${c.id}|arrangedBy" value="${h(c.arrangedBy || "")}" placeholder="e.g. Glenn"></div></div>
      <label>Note for the landlord</label><input data-cn="${c.id}" value="${h(d.certNotes[c.id] || "")}" placeholder="${c.st === "Overdue" || c.st === "Due soon" ? "e.g. Service booked for …" : "Optional"}">
      ${miss.length ? `<div class="muted" style="color:var(--amber);margin-top:4px">Missing: ${miss.join(", ")}</div>` : ""}</div>`; }).join("")}
    <div class="row" style="margin-top:6px"><button class="btn sm ghost" id="ll-adoc">📎 Add another document (alteration, consent, photos…)</button></div></div>

  <div class="card"><h3 style="margin-top:0">7. Documents to share <span class="muted" style="font-weight:400">(${docs.filter((r) => r.file && llDocOn(d, r)).length} ticked)</span></h3>
    <p class="muted">Only documents with a file uploaded can be shared. Quotes, emails, forms and internal statements are left unticked to start with — tick anything else you want the landlord to see.</p>
    <div class="tw"><table><tr><th></th><th>Document</th><th>Date</th><th>Section on the landlord page</th></tr>
    ${docs.map((r) => `<tr style="${r.file ? "" : "opacity:.55"}"><td>${r.file ? `<input type="checkbox" data-doc="${r.id}" ${llDocOn(d, r) ? "checked" : ""} style="width:auto">` : ""}</td><td><b>${h(r.title)}</b><div class="muted">${h(r.cat || "")}${r.file ? "" : " · no file uploaded"}</div></td><td>${r.date ? fds(r.date) : ""}</td>
      <td><select data-dg="${r.id}" style="width:auto;max-width:240px">${LL_GROUPS.map((g) => `<option ${llDocGroup(d, r) === g ? "selected" : ""}>${g}</option>`).join("")}</select></td></tr>`).join("")}</table></div></div>
  <div class="card" style="margin-top:12px"><h3 style="margin-top:0">8. Documents from HosHUB <span class="muted" style="font-weight:400">(${hubRows.filter((r) => llHubOn(d, r)).length} ticked)</span></h3>
    <p class="muted">Certificates and reports already stored in HosPRO → HosHUB (EICR, gas, pool plant, legionella and so on). Ones that match the landlord's request are ticked to start with — check each one is the latest version.</p>
    ${!S.f.llHub || S.f.llHub.loading ? '<p class="muted">Loading HosHUB documents…</p>' : S.f.llHub.err ? `<p class="muted" style="color:var(--red)">${h(S.f.llHub.err)}</p>` : hubRows.length ? `<div class="tw"><table><tr><th></th><th>Document</th><th>HosHUB section</th><th>Added</th><th>Section on the landlord page</th><th></th></tr>
    ${hubRows.map((r) => `<tr><td><input type="checkbox" data-hub="${r.id}" ${llHubOn(d, r) ? "checked" : ""} style="width:auto"></td><td><b>${h(llHubTitle(r))}</b>${r.notes ? `<div class="muted">${h(r.notes)}</div>` : ""}</td><td class="muted">${h([r.tab, r.type].filter(Boolean).join(" · "))}</td><td class="muted">${h(r.date || "")}</td>
      <td><select data-hg="${r.id}" style="width:auto;max-width:240px">${LL_GROUPS.map((g) => `<option ${llHubGroup(d, r) === g ? "selected" : ""}>${g}</option>`).join("")}</select></td><td><a href="${h(r.fileUrl)}" target="_blank" rel="noopener">View</a></td></tr>`).join("")}</table></div>` : '<p class="muted">No HosHUB documents with files found.</p>'}</div>`;
};

function llRead(v) {
  const d = llDraft();
  $$("[data-ll]", v).forEach((el) => (d[el.dataset.ll] = el.value.trim()));
  $$("[data-ll-chk]", v).forEach((el) => (d[el.dataset.llChk] = el.checked));
  $$("[data-w]", v).forEach((el) => { const [i, k] = el.dataset.w.split("|"); d.works[+i][k] = el.value.trim(); });
  $$("[data-a]", v).forEach((el) => { const [i, k] = el.dataset.a.split("|"); d.alts[+i][k] = el.value.trim(); });
  $$("[data-cert]", v).forEach((el) => (d.certs[el.dataset.cert] = el.checked));
  $$("[data-cn]", v).forEach((el) => (d.certNotes[el.dataset.cn] = el.value.trim()));
  const hubRow = (id) => ((S.f.llHub || {}).rows || []).find((x) => x.id === id), docRow = (id) => S.data.registers.find((x) => x.id === id);
  $$("[data-doc]", v).forEach((el) => { const r = docRow(el.dataset.doc); d.docs[el.dataset.doc] = Object.assign({}, d.docs[el.dataset.doc], { on: el.checked }, r && llInternal(r) && el.checked ? { keep: true } : {}); });
  $$("[data-hub]", v).forEach((el) => { const r = hubRow(el.dataset.hub); d.hub[el.dataset.hub] = Object.assign({}, d.hub[el.dataset.hub], { on: el.checked }, r && llInternal(r) && el.checked ? { keep: true } : {}); });
  $$("[data-hg]", v).forEach((el) => { const r = hubRow(el.dataset.hg); if (!r) return; const auto = llGroupOf({ title: `${r.name} ${r.type || ""}`, cat: "" }); const o = Object.assign({ on: llHubOn(d, r) }, d.hub[el.dataset.hg]); if (el.value === auto) delete o.group; else o.group = el.value; d.hub[el.dataset.hg] = o; });
  $$("[data-dg]", v).forEach((el) => { const r = docRow(el.dataset.dg); if (!r) return; const o = Object.assign({ on: llDocOn(d, r) }, d.docs[el.dataset.dg]); if (el.value === llGroupOf(r)) delete o.group; else o.group = el.value; d.docs[el.dataset.dg] = o; });
  return d;
}
async function llSaveDraft(v, extra = {}) {
  const d = llRead(v);
  await put("config", "landlord", { draft: JSON.parse(JSON.stringify(d)), ...extra });
}
async function llFileUrl(f) {
  if (!f || !f.path) return "";
  if (!S.live) return "#demo-file";
  return await fb.st.ref(f.path).getDownloadURL();
}
async function llBuild(d, msg) {
  msg.textContent = "Preparing documents…";
  const docs = [];
  for (const r of llDocs().filter((x) => x.file && llDocOn(d, x))) {
    try { docs.push({ title: r.title, cat: r.cat || "", group: llDocGroup(d, r), date: r.date || "", version: r.version || "", issuer: r.author || "", name: r.file.name || "", url: await llFileUrl(r.file), size: r.file.size || 0 }); }
    catch (e) { msg.textContent = `Could not prepare “${r.title}”: ${e.message}`; return null; }
  }
  for (const r of ((S.f.llHub || {}).rows || []).filter((x) => llHubOn(d, x)))
    docs.push({ title: llHubTitle(r), cat: r.type || "", group: llHubGroup(d, r), date: "", version: "", issuer: r.date ? "Added " + r.date : "", name: r.fileName || "", url: r.fileUrl, size: r.size || 0 });
  // remove duplicates: same file (size + name) or same title — keeps the first (HosFIRE documents come before HosHUB copies)
  { const seen = new Set(), norm = (x) => llStrip(x).toLowerCase().replace(/^\d{10,}_/, "").replace(/[^a-z0-9]+/g, ""), keep = [];
    for (const x of docs) { const keys = [norm(x.title), x.name ? norm(x.name) : "", x.size ? "s" + x.size : ""].filter(Boolean); if (keys.some((k) => seen.has(k))) continue; keys.forEach((k) => seen.add(k)); keep.push(x); }
    d._dupes = docs.length - keep.length; docs.length = 0; docs.push(...keep); }
  const certs = [];
  for (const c of reg("cert").filter((x) => llCertOn(d, x))) { const st = certState(c); let url = ""; if (c.file) { try { url = await llFileUrl(c.file); } catch (e) {} }
    certs.push({ name: c.name, contractor: c.contractor || "", last: c.last || "", next: st.next || "", status: st.st, certRef: c.certRef || "", booked: c.booked || "", note: (d.certNotes || {})[c.id] || "", url }); }
  certs.sort((a, b) => natRef(a.name, b.name));
  const payload = { v: 1, hotel: HF_HOTEL.name, address: HF_HOTEL.address, preparedBy: S.user.name, publishedAt: Date.now(),
    addressee: d.addressee, noticeFrom: d.noticeFrom, noticeDate: d.noticeDate, deadline: d.noticeDate ? llWorkingDays(d.noticeDate, 20) : "",
    intro: d.intro, wifiFacts: d.wifiFacts, aps: d.showAps ? LL_APS : [], apSrc: LL_AP_SRC, wifiResponse: d.wifiResponse, works: d.works, alts: d.alts, consents: d.consents, contact: d.contact,
    requested: LL_REQUESTED.map(([label, g]) => ({ label, group: g, n: docs.filter((x) => x.group === g).length })), groups: LL_GROUPS, certs, docs,
    fra: { date: HF_HOTEL.fra.date, assessor: HF_HOTEL.fra.assessor, review: HF_HOTEL.fra.review, rev: HF_HOTEL.fra.rev1 },
    inspection: { date: HF_HOTEL.inspection.date, body: HF_HOTEL.inspection.body } };
  return payload;
}
/* Printable landlord pack (portrait PDF via the browser) — same content as the landlord page, with live links */
function llPackHTML(P) {
  const fdd = (x) => (x ? fds(x) : ""), tbc = (x, f) => (x && String(x).trim() ? (f ? f(x) : h(x)) : '<span style="color:#9A6200;font-weight:700">To be confirmed</span>');
  const para = (x) => `<p style="white-space:pre-wrap;margin:0 0 3mm">${x && x.trim() ? h(x) : tbc("")}</p>`;
  const H = (t) => `<h2 style="font-size:15pt;color:#1F3448;border-bottom:2px solid #BB9979;padding-bottom:1.5mm;margin:7mm 0 3mm">${t}</h2>`;
  const T = (head, rows) => `<table style="width:100%;border-collapse:collapse;font-size:9.5pt;margin-bottom:3mm"><tr>${head.map((x) => `<th style="text-align:left;background:#F2EDE4;color:#1F3448;padding:2mm;border-bottom:1px solid #DDD">${x}</th>`).join("")}</tr>${rows.map((r) => `<tr style="page-break-inside:avoid">${r.map((x) => `<td style="padding:2mm;border-bottom:1px solid #E2DCD1;vertical-align:top">${x}</td>`).join("")}</tr>`).join("")}</table>`;
  const L = (u, t) => (u ? `<a href="${h(u)}" style="color:#1D4E89">${t || "View / download"}</a>` : "");
  const groups = (P.groups || []).filter((g) => P.docs.some((x) => x.group === g));
  return `<div style="font-family:inherit;color:#1B2733;font-size:10.5pt;line-height:1.45">
    <div style="border-bottom:4px solid #BB9979;padding-bottom:4mm;display:flex;align-items:center;gap:6mm"><img src="assets/marketing/logos/logo-blue-crop.png" style="height:20mm"><div><div style="font-size:20pt;font-weight:800;color:#1F3448">Compliance documents and response</div><div>${h(P.hotel)}, ${h(P.address)}</div><div style="color:#5F6B78">${P.addressee ? "Prepared for " + h(P.addressee) + " · " : ""}${fds(ymd(new Date(P.publishedAt)))}</div></div></div>
    ${P.noticeDate || P.noticeFrom ? `<p style="margin-top:4mm"><b>Your letter:</b> ${tbc(P.noticeDate, fdd)}${P.noticeFrom ? " from " + h(P.noticeFrom) : ""}${P.deadline ? ` · 20 working days ends <b>${fdd(P.deadline)}</b>` : ""}</p>` : ""}
    ${para(P.intro)}
    <p style="background:#F7F3EC;padding:3mm;border-radius:2mm">Fire risk assessment: ${fdd(P.fra.date)}, ${h(P.fra.assessor)}${P.fra.rev ? " (" + h(P.fra.rev) + ")" : ""}; next review ${fdd(P.fra.review)}. Fire Safety Order inspection: ${fdd(P.inspection.date)}, ${h(P.inspection.body)}. Secure online copy of this pack: brandon.hospro.co.uk/landlord</p>
    ${H("1. Documents you requested")}${T(["Requested", "Status"], (P.requested || []).map((r) => [h(r.label), r.n ? `${r.n} document${r.n > 1 ? "s" : ""} — see section 5` : '<b style="color:#9A6200">To follow</b>']))}
    ${H("2. Wi-Fi access points and the riser fire doors")}<h3 style="font-size:11.5pt;margin:2mm 0">What was installed</h3>${para(P.wifiFacts)}
    ${(P.aps || []).length ? `<h3 style="font-size:11.5pt;margin:2mm 0">Access point locations</h3><p style="color:#5F6B78;margin:0 0 2mm">${h(P.apSrc)} · ${P.aps.length} access points</p><p style="margin:0 0 2mm">Access points fixed to doors (to be relocated):</p>${T(["Floor", "Block", "Location", "Mounting"], P.aps.filter((a) => a.door).map((a) => [h(a.floor), h(a.block), h(a.loc), h(a.mount)]))}<p style="color:#5F6B78;margin:0 0 3mm">The full list of all ${P.aps.length} access points is on the online page and in Quest's plan in the document library.</p>` : ""}
    <h3 style="font-size:11.5pt;margin:2mm 0">Our response</h3>${para(P.wifiResponse)}
    <h3 style="font-size:11.5pt;margin:2mm 0">Remedial works and timetable</h3>${T(["Work", "Contractor", "Target", "Status", "Evidence"], (P.works || []).filter((w) => w.work).map((w) => [h(w.work), tbc(w.contractor), tbc(w.target, fdd), h(w.status || "Not started"), tbc(w.evidence)]))}
    ${H("3. Alterations since 1 December 2025 and consents")}${(P.alts || []).filter((a) => a.what).map((a) => `<div style="border:1px solid #E2DCD1;border-radius:2mm;padding:3mm;margin-bottom:3mm;page-break-inside:avoid"><b>${h(a.what)}</b> — ${tbc(a.status)}<table style="width:100%;font-size:9.5pt;margin-top:1.5mm"><tr><td style="width:22%;color:#5F6B78">Date</td><td>${tbc(a.date, fdd)}</td></tr><tr><td style="color:#5F6B78">Contractor</td><td>${tbc(a.contractor)}</td></tr><tr><td style="color:#5F6B78">Consent</td><td>${tbc(a.consent)}</td></tr><tr><td style="color:#5F6B78;vertical-align:top">Certificates / approvals</td><td>${tbc(a.cert)}</td></tr></table></div>`).join("")}
    <h3 style="font-size:11.5pt;margin:2mm 0">Consents</h3>${para(P.consents)}
    ${H("4. Certificates and servicing")}${T(["Certificate / service", "Contractor", "Last done", "Next due", "Status", "Certificate"], (P.certs || []).map((c) => [`<b>${h(c.name)}</b>${c.certRef ? `<br><span style="color:#5F6B78">${h(c.certRef)}</span>` : ""}`, tbc(c.contractor), tbc(c.last, fdd), c.next ? fdd(c.next) : "—", `${h(c.status === "No date" ? "Date to be confirmed" : c.status)}${c.booked ? `<br>Booked: ${fdd(c.booked)}` : ""}${c.note ? `<br><span style="color:#5F6B78">${h(c.note)}</span>` : ""}`, L(c.url, "View certificate") || "—"]))}
    ${H("5. Document library")}${groups.map((g) => `<h3 style="font-size:11.5pt;margin:3mm 0 1mm">${h(g)}</h3>${T(["Document", "Date", "Link"], P.docs.filter((x) => x.group === g).map((x) => [`<b>${h(x.title)}</b>${x.issuer ? `<br><span style="color:#5F6B78">${h(x.issuer)}</span>` : ""}`, x.date ? fdd(x.date) : "", L(x.url)]))}`).join("") || "<p>Documents to follow.</p>"}
    ${H("6. Contact")}${para(P.contact)}
    <p style="color:#5F6B78;font-size:9pt;margin-top:6mm">Confidential — prepared for the landlord of ${h(P.hotel)}. Links open the documents online. Prepared by ${h(P.preparedBy)}.</p></div>`;
}
async function llPrint(v) {
  const d = llRead(v), msg = $("#ll-msg", v);
  const P = await llBuild(d, msg); if (!P) return; msg.textContent = "";
  $("#print").innerHTML = llPackHTML(P); printPortrait();
}
async function llPublish(v) {
  const d = llRead(v), msg = $("#ll-msg", v);
  if (!d.password || d.password.length < 4) { msg.textContent = "Enter a password of at least 4 characters."; return; }
  const payload = await llBuild(d, msg); if (!payload) return; const docs = payload.docs, certs = payload.certs;
  msg.textContent = "Publishing…";
  const key = await llKey(d.password), old = S.f.llMeta.shareId;
  const doc = { kind: "landlord", json: JSON.stringify(payload), updatedAt: Date.now(), byName: S.user.name };
  if (S.live) {
    await fb.db.collection("hosfire_share").doc(key).set(doc);
    if (old && old !== key) await fb.db.collection("hosfire_share").doc(old).delete().catch(() => {});
  } else {
    const all = JSON.parse(localStorage.getItem("hosfire_share_demo") || "{}"); if (old && old !== key) delete all[old]; all[key] = doc; localStorage.setItem("hosfire_share_demo", JSON.stringify(all));
  }
  S.f.llMeta = { shareId: key, publishedAt: payload.publishedAt, publishedBy: S.user.name };
  await put("config", "landlord", { draft: JSON.parse(JSON.stringify(d)), ...S.f.llMeta });
  audit(`Landlord page published (${docs.length} documents, ${certs.length} certificates)`);
  toast(`Landlord page published${d._dupes ? ` — ${d._dupes} duplicate document${d._dupes > 1 ? "s" : ""} left out` : ""}`); delete d._dupes; render();
}
BIND.landlord = (v) => {
  v.addEventListener("input", () => llRead(v));
  llLoadHub();
  const re = () => { llRead(v); render(); };
  $("#ll-save", v).onclick = async () => { await llSaveDraft(v); toast("Draft saved"); };
  $("#ll-pub", v).onclick = () => llPublish(v).catch((e) => ($("#ll-msg", v).textContent = "Could not publish: " + e.message));
  $("#ll-view", v).onclick = () => window.open(`landlord/${DEMO ? "?demo=1" : ""}`, "_blank", "noopener");
  $("#ll-pdf", v).onclick = () => llPrint(v).catch((e) => ($("#ll-msg", v).textContent = "Could not build the PDF: " + e.message));
  $$("[data-ce]", v).forEach((el) => (el.onchange = async () => { const [id, k] = el.dataset.ce.split("|"); llRead(v); await put("registers", id, { [k]: k === "months" ? Number(el.value) || "" : el.value.trim() }); audit(`Certificate updated from the landlord pack: ${k}`); toast("Saved"); }));
  $$("[data-cf]", v).forEach((el) => (el.onchange = async () => { const f = el.files[0]; if (!f) return; try { toast("Uploading…"); llRead(v); const file = await upload("certificates", f); await put("registers", el.dataset.cf, { file }); audit(`Certificate file uploaded from the landlord pack: ${f.name}`); toast("Certificate uploaded"); } catch (e) { toast(e.message); } }));
  $$("[data-cfo]", v).forEach((a) => (a.onclick = (e) => { e.preventDefault(); openFile(S.data.registers.find((x) => x.id === a.dataset.cfo).file); }));
  const ad = $("#ll-adoc", v); if (ad) ad.onclick = () => { llRead(v); editReg("doc", null); };
  const off = $("#ll-off", v); if (off) off.onclick = async () => {
    const key = S.f.llMeta.shareId; if (!key) return;
    if (off.dataset.sure !== "1") { off.dataset.sure = "1"; off.textContent = "Press again to take it down"; return; }
    if (S.live) await fb.db.collection("hosfire_share").doc(key).delete(); else { const all = JSON.parse(localStorage.getItem("hosfire_share_demo") || "{}"); delete all[key]; localStorage.setItem("hosfire_share_demo", JSON.stringify(all)); }
    S.f.llMeta = { shareId: "", publishedAt: 0, publishedBy: "" }; await put("config", "landlord", { draft: JSON.parse(JSON.stringify(llRead(v))), shareId: "", publishedAt: 0, publishedBy: "" });
    audit("Landlord page taken down"); toast("Landlord page taken down"); render();
  };
  $("#ll-wadd", v).onclick = () => { llRead(v).works.push({ work: "", contractor: "", target: "", status: "Not started", evidence: "" }); render(); };
  $("#ll-aadd", v).onclick = () => { llRead(v).alts.push({ what: "", date: "", contractor: "", consent: "", cert: "", status: "" }); render(); };
  $$("[data-wdel]", v).forEach((b) => (b.onclick = () => { llRead(v).works.splice(+b.dataset.wdel, 1); render(); }));
  $$("[data-adel]", v).forEach((b) => (b.onclick = () => { llRead(v).alts.splice(+b.dataset.adel, 1); render(); }));
  $$('[data-ll="noticeDate"], [data-doc], [data-cert], [data-dg], [data-hub], [data-hg]', v).forEach((el) => (el.onchange = re));
};

/* ============================================================
   FRA REQUEST — answers to the fire officer's follow-up questions.
   Draft kept in hosfire_config/fra_request. "Publish" writes a snapshot to
   hosfire_share/<key> (kind "inspector"), opened at /fra with its own password.
   ============================================================ */
const FR_KEY = (pw) => llKey("fra|" + String(pw).trim());
const FR_ITEMS = [
  { id: "pat", q: "The date that PAT testing was last completed at the premises.", match: /\bpat\b|portable appliance|eswo/i, cert: /portable appliance/i,
    answer: "Portable appliance testing was last completed on 12 December 2025 (report ESWO173507: 768 items tested, no failures recorded). The next test is due by December 2026.", date: "2025-12-12" },
  { id: "eicr", q: "Supply a copy of the last EICR report that was completed for the premises.", match: /eicr|electrical installation|40697526|yec/i, cert: /eicr|electrical installation/i,
    answer: "The last Electrical Installation Condition Report was completed on 25 November 2025 by YEC Electrical and Construction Services (certificate 40697526). The installation was reported as satisfactory. A copy is attached. The next inspection is due by 25 November 2028.", date: "2025-11-25" },
  { id: "gas", q: "The date that a gas safe check was last completed at the premises.", match: /gas safe|gas safety|cp12|gas genie|warmfix/i, cert: /gas/i,
    answer: "The last gas safety check was completed on 30 November 2025 by WarmFix Ltd (Gas Safe 639579). The appliances that did not pass were isolated and labelled and are not in use pending replacement.", date: "2025-11-30",
    hint: "Your landlord pack says \"Completed – Gas Genie\". If there is a newer check, change the date and wording and attach that certificate." },
  { id: "ansul", q: "The date the Ansul system was last serviced / maintained.", match: /ansul|suppression/i, cert: /ansul|suppression/i,
    answer: "The Ansul kitchen fire suppression system was last serviced on 13 November 2025 by Leader Systems (job 58152). The report is attached.", date: "2025-11-13",
    hint: "Your landlord pack says \"Leaders have completed\". If Leader have serviced it since, change the date and attach the new report." },
  { id: "drill", q: "Please could you confirm details of the last fire drill that was undertaken at the premises.", match: /drill/i, cert: null, auto: "drills",
    answer: "", date: "",
    hint: "Drills recorded in HosFIRE are listed automatically below the answer. If no drill has taken place, say so honestly and give the date the next day and night drills are booked." },
  { id: "training", q: "Do you keep a record of staff training? If yes, supply a copy of the record for the last time staff received fire safety training.", match: /training record|fire marshal|fire warden|BHH-ST-13|training and fire checks/i, cert: null, auto: "training",
    answer: "Yes. Staff fire safety training is recorded in HosFIRE, the hotel's fire safety records system. Since the audit every member of staff, including housekeeping, has been asked to complete an online fire safety induction, which they sign on completion, followed by a short refresher every month. The current training record is shown below, with each person's most recent training date.", date: "" }
];
const FR_DEFAULT = () => ({ password: "2710", to: "Ranjit Bahi, Warwickshire Fire and Rescue Service", ref: HF_HOTEL.inspection.ref,
  intro: "Thank you for your visit on 27 October 2026. Below are our answers to the points in your email, with copies of the certificates and records you asked for. Each document can be viewed or downloaded.",
  answers: {}, picks: {}, contact: "" });
const frDraft = () => {
  if (S.f.fr) return S.f.fr;
  const saved = S.data.config.find((c) => c.id === "fra_request") || {};
  const d = Object.assign(FR_DEFAULT(), JSON.parse(JSON.stringify(saved.draft || {})));
  FR_ITEMS.forEach((it) => { if (!d.answers[it.id]) d.answers[it.id] = { answer: it.answer, date: it.date }; });
  S.f.fr = d; S.f.frMeta = { shareId: saved.shareId || "", publishedAt: saved.publishedAt || 0, publishedBy: saved.publishedBy || "" };
  return d;
};
// documents that can be attached: HosFIRE documents and certificates with a file, and HosHUB documents
const frSources = () => {
  const a = [];
  reg("doc").filter((r) => r.file).forEach((r) => a.push({ key: "d:" + r.id, title: r.title, date: r.date || "", file: r.file, size: r.file.size || 0 }));
  reg("cert").filter((c) => c.file).forEach((c) => a.push({ key: "c:" + c.id, title: c.name + (c.certRef ? " — " + c.certRef : "") + " (certificate)", date: c.last || "", file: c.file, size: c.file.size || 0 }));
  (((S.f.llHub || {}).rows) || []).forEach((r) => a.push({ key: "h:" + r.id, title: llHubTitle(r), date: "", url: r.fileUrl, size: r.size || 0, hub: r.date || "" }));
  return a;
};
const frPicked = (d, it, src) => { const p = d.picks[it.id]; if (p && src.key in p) return p[src.key]; return it.match.test(src.title) && !llInternal({ title: src.title }); };
function frDrills() {
  return recs("drill").slice().sort((a, b) => (b.date || "").localeCompare(a.date || "")).map((r) => ({ date: r.date, by: r.byName || r.doneBy || "", shift: (r.fields || {}).shift || "", time: (r.fields || {}).time || "",
    evac: (r.fields || {}).evac || "", staff: (r.fields || {}).staff || "", names: (r.fields || {}).names || "", issues: (r.fields || {}).issues || r.notes || "",
    fails: Object.entries(r.items || {}).filter(([, v]) => v === "fail").map(([k]) => ((HF_CHECKS.find((c) => c.id === "drill") || { items: [] }).items.find((i) => i[0] === k) || [k, k])[1]) }));
}
function frTraining() {
  const T = S.data.tlog || [], same = (a, b) => String(a || "").trim().toLowerCase() === String(b || "").trim().toLowerCase();
  const rows = reg("training").map((t) => {
    const c = t.courses || {}, on = T.filter((x) => same(x.name, t.name) && x.module !== "hod").sort((a, b) => (b.date || "").localeCompare(a.date || ""));
    const ind = on.find((x) => x.module === "induction"), mon = on.find((x) => x.module === "monthly");
    const last = [c.induction, c.refresher, c.monthly, c.marshal, c.procedure].filter(Boolean).sort().pop() || "";
    return { name: t.name, dept: deptName(t.dept), role: t.role || "", induction: c.induction || "", how: ind ? `Online, signed (score ${ind.score}/${ind.total})` : c.induction ? (evOf(t, "induction").confirmed ? "Recorded — evidence seen" : "Recorded") : "", monthly: mon ? mon.date : (c.monthly || ""), marshal: c.marshal || "", last };
  }).sort((a, b) => a.dept.localeCompare(b.dept) || a.name.localeCompare(b.name));
  const done = rows.filter((r) => r.induction).length;
  return { rows, total: rows.length, done, lastDate: rows.map((r) => r.last).filter(Boolean).sort().pop() || "" };
}
VIEWS.fra = () => {
  const d = frDraft(), M = S.f.frMeta, base = location.href.split("#")[0].replace(/[^/]*$/, ""), src = frSources(), dr = frDrills(), tr = frTraining();
  return `<h2>FRA <span class="fl">request</span></h2>
  <p class="lead">Answers to the fire officer's follow-up questions after the ${h(fds(HF_HOTEL.inspection.date))} audit, with the documents attached. Publish it to a separate password link for ${h(HF_HOTEL.inspection.inspector)} — it has no access to HosFIRE.</p>
  <div class="card" style="border-left:6px solid var(--red);margin-bottom:12px"><div class="row" style="align-items:flex-end;gap:10px;flex-wrap:wrap">
    <div style="flex:1;min-width:240px"><label>Link to send</label><input readonly value="${h(base)}fra/" onclick="this.select()"></div>
    <div style="width:140px"><label>Password</label><input data-fr="password" value="${h(d.password)}"></div>
    <div>${M.publishedAt ? `<span class="pill p-ok">Published ${h(fds(ymd(new Date(M.publishedAt))))} by ${h(M.publishedBy)}</span>` : `<span class="pill p-grey">Not published yet</span>`}</div></div>
    <div class="row" style="margin-top:10px;gap:8px;flex-wrap:wrap"><button class="btn ghost" id="fr-save">Save draft</button><button class="btn red" id="fr-pub" ${isAdmin() ? "" : "disabled"}>${M.publishedAt ? "Update the FRA page" : "Publish the FRA page"}</button>
      <button class="btn ghost" id="fr-view">Open the FRA page</button><button class="btn ghost" id="fr-pdf">🖨 PDF</button><span class="muted" id="fr-msg"></span></div>
    <div class="f2" style="margin-top:8px"><div><label>For</label><input data-fr="to" value="${h(d.to)}"></div><div><label>Reference</label><input data-fr="ref" value="${h(d.ref)}"></div></div>
    <label>Introduction</label><textarea data-fr="intro" rows="2">${h(d.intro)}</textarea>
    <label>Contact (name, role, phone, email)</label><input data-fr="contact" value="${h(d.contact)}" placeholder="e.g. Ajay Kawa, Director — 07… — ajay@…"></div>
  ${FR_ITEMS.map((it, i) => { const a = d.answers[it.id] || {}, list = src.filter((s) => frPicked(d, it, s) || it.match.test(s.title)).concat(src.filter((s) => !(frPicked(d, it, s) || it.match.test(s.title))));
    const n = src.filter((s) => frPicked(d, it, s)).length;
    return `<div class="card" style="margin-bottom:12px"><h3 style="margin-top:0">${i + 1}. ${h(it.q)}</h3>
      ${it.hint ? `<p class="muted" style="color:var(--amber)">${h(it.hint)}</p>` : ""}
      <div class="f2"><div style="flex:3"><label>Our answer</label><textarea data-fa="${it.id}|answer" rows="3">${h(a.answer || "")}</textarea></div><div><label>Date</label><input type="date" data-fa="${it.id}|date" value="${h(a.date || "")}"></div></div>
      ${it.auto === "drills" ? `<p style="margin:8px 0 4px"><b>Drills recorded in HosFIRE:</b> ${dr.length ? dr.map((x) => `${fds(x.date)} (${h(x.shift || "")}${x.evac ? ", " + h(x.evac) + " min" : ""})`).join(" · ") : '<span style="color:var(--red);font-weight:700">none recorded</span>'}</p>` : ""}
      ${it.auto === "training" ? `<p style="margin:8px 0 4px"><b>Training record included automatically:</b> ${tr.done} of ${tr.total} staff with fire safety training recorded; most recent ${tr.lastDate ? fds(tr.lastDate) : "—"}.</p>` : ""}
      <details ${n ? "" : "open"}><summary style="cursor:pointer;font-weight:700">Documents attached (${n}) — tick to attach</summary><div style="max-height:220px;overflow:auto;border:1px solid var(--line);border-radius:8px;padding:6px 10px;margin-top:6px">
      ${list.map((s) => `<label style="display:flex;gap:8px;align-items:flex-start;text-transform:none;font-weight:400;font-size:14px;margin:4px 0;color:var(--ink)"><input type="checkbox" data-fp="${it.id}|${s.key}" ${frPicked(d, it, s) ? "checked" : ""} style="width:auto;margin-top:3px">${h(s.title)}${s.date ? ` <span class="muted">· ${fds(s.date)}</span>` : ""}${s.hub ? ' <span class="muted">· HosHUB</span>' : ""}</label>`).join("") || '<p class="muted">No documents with files yet — upload in Documents.</p>'}
      </div></details></div>`; }).join("")}`;
};
function frRead(v) {
  const d = frDraft();
  $$("[data-fr]", v).forEach((el) => (d[el.dataset.fr] = el.value.trim()));
  $$("[data-fa]", v).forEach((el) => { const [id, k] = el.dataset.fa.split("|"); d.answers[id] = Object.assign({}, d.answers[id], { [k]: el.value.trim() }); });
  $$("[data-fp]", v).forEach((el) => { const [id, ...rest] = el.dataset.fp.split("|"); const key = rest.join("|"); d.picks[id] = Object.assign({}, d.picks[id], { [key]: el.checked }); });
  return d;
}
async function frBuild(d, msg) {
  msg.textContent = "Preparing documents…";
  const src = frSources(), items = [];
  for (const it of FR_ITEMS) {
    const a = d.answers[it.id] || {}, docs = [];
    for (const s of src.filter((x) => frPicked(d, it, x))) { let url = s.url || ""; if (!url && s.file) { try { url = await llFileUrl(s.file); } catch (e) { msg.textContent = `Could not prepare “${s.title}”: ${e.message}`; return null; } } docs.push({ title: s.title, date: s.date, url }); }
    const seen = new Set(); items.push({ id: it.id, q: it.q, answer: a.answer || "", date: a.date || "", docs: docs.filter((x) => { const k = llStrip(x.title).toLowerCase().replace(/[^a-z0-9]+/g, ""); if (seen.has(k)) return false; seen.add(k); return true; }) });
  }
  return { v: 1, kind: "inspector", hotel: HF_HOTEL.name, address: HF_HOTEL.address, to: d.to, ref: d.ref, intro: d.intro, contact: d.contact, inspection: HF_HOTEL.inspection,
    items, drills: frDrills(), training: frTraining(), preparedBy: S.user.name, publishedAt: Date.now() };
}
function frHTML(P) {
  const T = (head, rows) => `<table style="width:100%;border-collapse:collapse;font-size:9pt;margin:2mm 0 3mm"><tr>${head.map((x) => `<th style="text-align:left;background:#F2EDE4;padding:1.6mm">${x}</th>`).join("")}</tr>${rows.map((r) => `<tr style="page-break-inside:avoid">${r.map((x) => `<td style="padding:1.6mm;border-bottom:1px solid #E2DCD1;vertical-align:top">${x}</td>`).join("")}</tr>`).join("")}</table>`;
  return `<div style="font-family:inherit;color:#1B2733;font-size:10.5pt;line-height:1.45">
  <div style="border-bottom:4px solid #C62828;padding-bottom:4mm;display:flex;gap:6mm;align-items:center"><img src="assets/marketing/logos/logo-blue-crop.png" style="height:18mm"><div><div style="font-size:18pt;font-weight:800;color:#163C6A">Fire Safety Order audit — follow-up information</div><div>${h(P.hotel)}, ${h(P.address)}</div><div style="color:#5F6B78">For ${h(P.to)} · Ref ${h(P.ref)} · ${fds(ymd(new Date(P.publishedAt)))}</div></div></div>
  <p style="margin-top:4mm">${h(P.intro)}</p>
  ${P.items.map((it, i) => `<div style="border:1px solid #DCE4EE;border-left:4px solid #163C6A;border-radius:2mm;padding:3mm 4mm;margin:3mm 0;page-break-inside:avoid"><b>${i + 1}. ${h(it.q)}</b><p style="white-space:pre-wrap;margin:2mm 0">${it.answer ? h(it.answer) : '<b style="color:#9A6200">To follow</b>'}</p>${it.date ? `<p style="margin:0"><b>Date:</b> ${fds(it.date)}</p>` : ""}${it.docs.length ? `<p style="margin:2mm 0 0"><b>Attached:</b> ${it.docs.map((x) => `<a href="${h(x.url)}" style="color:#1D4E89">${h(x.title)}</a>`).join(" · ")}</p>` : ""}
    ${it.id === "drill" ? (P.drills.length ? T(["Date", "Day / night", "Time", "Evacuation (min)", "Staff", "Recorded by", "Issues"], P.drills.map((x) => [fds(x.date), h(x.shift), h(x.time), h(x.evac), h(x.staff), h(x.by), h(x.issues || "None recorded")])) : "") : ""}</div>`).join("")}
  <h3 style="color:#163C6A;margin-top:6mm">Staff fire safety training record</h3><p>${P.training.done} of ${P.training.total} staff have fire safety training recorded. Most recent training: ${P.training.lastDate ? fds(P.training.lastDate) : "—"}.</p>
  ${T(["Name", "Department", "Fire induction", "How recorded", "Latest monthly refresher", "Fire marshal course"], P.training.rows.map((r) => [h(r.name), h(r.dept), r.induction ? fds(r.induction) : "—", h(r.how), r.monthly ? fds(r.monthly) : "—", r.marshal ? fds(r.marshal) : "—"]))}
  ${P.contact ? `<p><b>Contact:</b> ${h(P.contact)}</p>` : ""}</div>`;
}
BIND.fra = (v) => {
  v.addEventListener("input", () => frRead(v)); v.addEventListener("change", () => frRead(v));
  llLoadHub();
  $("#fr-save", v).onclick = async () => { await put("config", "fra_request", { draft: JSON.parse(JSON.stringify(frRead(v))) }); toast("Draft saved"); };
  $("#fr-view", v).onclick = () => window.open(`fra/${DEMO ? "?demo=1" : ""}`, "_blank", "noopener");
  $("#fr-pdf", v).onclick = async () => { const P = await frBuild(frRead(v), $("#fr-msg", v)); if (!P) return; $("#fr-msg", v).textContent = ""; $("#print").innerHTML = frHTML(P); printPortrait(); };
  $("#fr-pub", v).onclick = async () => {
    const d = frRead(v), msg = $("#fr-msg", v);
    try {
      if (!d.password || d.password.length < 4) { msg.textContent = "Enter a password of at least 4 characters."; return; }
      const P = await frBuild(d, msg); if (!P) return; msg.textContent = "Publishing…";
      const key = await FR_KEY(d.password), old = S.f.frMeta.shareId, doc = { kind: "inspector", json: JSON.stringify(P), updatedAt: Date.now(), byName: S.user.name };
      if (S.live) { await fb.db.collection("hosfire_share").doc(key).set(doc); if (old && old !== key) await fb.db.collection("hosfire_share").doc(old).delete().catch(() => {}); }
      else { const all = JSON.parse(localStorage.getItem("hosfire_share_demo") || "{}"); if (old && old !== key) delete all[old]; all[key] = doc; localStorage.setItem("hosfire_share_demo", JSON.stringify(all)); }
      S.f.frMeta = { shareId: key, publishedAt: P.publishedAt, publishedBy: S.user.name };
      await put("config", "fra_request", { draft: JSON.parse(JSON.stringify(d)), ...S.f.frMeta });
      audit("FRA request page published for the fire officer"); msg.textContent = ""; toast("FRA page published"); render();
    } catch (e) { msg.textContent = "Could not publish: " + e.message; }
  };
};

/* ============================================================
   HOUSEKEEPING — COSHH and room standards training (BHH-HK-01, 5-step loop)
   ============================================================ */
const HK_COURSES = [["coshh", "COSHH"], ["hkstd", "Room standards"]];
function hkData() {
  const T = (S.data.tlog || []).filter((x) => x.module === "coshh" || x.module === "hkstd" || x.module === "hk");
  const same = (a, b) => String(a || "").trim().toLowerCase() === String(b || "").trim().toLowerCase();
  const CC = HF_COURSES.find((c) => c[0] === "coshh");
  const hk = reg("training").filter((t) => courseApplies(t, CC)).sort((a, b) => natRef(a.name, b.name));
  const rows = hk.map((t) => ({ t, c: Object.fromEntries(HK_COURSES.map(([k]) => { const d = (t.courses || {})[k], cs = courseState(d, 12), last = T.filter((x) => (x.module === k || x.module === "hk") && same(x.name, t.name)).sort((a, b) => ms(b.createdAt) - ms(a.createdAt))[0]; return [k, { d, cs, last }]; })) }));
  return { T, hk, rows, same };
}
const HK_LAB = { ok: ["In date", "p-ok"], soon: ["Due within 30 days", "p-amb"], expired: ["Expired", "p-red"], missing: ["Not done", "p-red"] };
VIEWS.coshh = () => {
  const { T, hk, rows, same } = hkData();
  const good = (k) => rows.filter((r) => ["ok", "soon"].includes(r.c[k].cs.st)).length;
  const bothDone = rows.filter((r) => HK_COURSES.every(([k]) => ["ok", "soon"].includes(r.c[k].cs.st))).length;
  const pol = reg("doc").find((r) => /BHH-HK-01|COSHH/i.test(r.title || ""));
  const base = location.href.split("#")[0].replace(/[^/]*$/, "");
  const tile = (lab, v, col, extra = "") => `<div class="card"><div class="muted">${lab}</div><div style="font-size:30px;font-weight:800;color:${col}">${v}</div>${extra}</div>`;
  const bar = (n) => { const pc = hk.length ? Math.round((n / hk.length) * 100) : 0; return `<div style="height:8px;background:#E6EAF0;border-radius:5px;overflow:hidden;margin-top:6px"><i style="display:block;height:100%;width:${pc}%;background:${n === hk.length ? "var(--ok)" : "var(--amber)"}"></i></div>`; };
  const outstanding = (k) => rows.filter((r) => !["ok", "soon"].includes(r.c[k].cs.st)).map((r) => h(r.t.name));
  const cell = (x) => `<span class="pill ${HK_LAB[x.cs.st][1]}">${HK_LAB[x.cs.st][0]}</span><div class="muted" style="font-size:12px;margin-top:3px">${x.d ? fds(x.d) + (x.cs.exp ? " → " + fds(x.cs.exp) : "") : ""}${x.last ? ` · ${x.last.score}/${x.last.total}` : ""}</div>${x.last ? `<button class="btn sm ghost" style="margin-top:4px" data-tcert="${x.last.id}">🎓 Certificate</button>` : ""}`;
  const others = T.filter((x) => !hk.some((t) => same(t.name, x.name)));
  return `<h2>Housekeeping <span class="fl">training</span></h2>
  <p class="lead">Housekeeping and laundry team: one online course — Housekeeping standards: COSHH, hygiene and room cleaning (policy BHH-HK-01, guide BHH-HK-02). It covers our products, colour-coded cloths, hygiene, linen, the cleaning sequence and reporting faults, and records both COSHH and room standards below. Signed by the member of staff and renewed every 12 months.</p>
  <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(210px,1fr));gap:12px;margin-bottom:12px">
    ${tile("Trained and in date", `${bothDone}/${hk.length}`, bothDone === hk.length && hk.length ? "var(--ok)" : "var(--amber)", bar(bothDone))}
    ${tile("🧴 COSHH in date", `${good("coshh")}/${hk.length}`, good("coshh") === hk.length && hk.length ? "var(--ok)" : "var(--amber)", bar(good("coshh")))}
    ${tile("🛏 Room standards in date", `${good("hkstd")}/${hk.length}`, good("hkstd") === hk.length && hk.length ? "var(--ok)" : "var(--amber)", bar(good("hkstd")))}
    <div class="card"><div class="muted">Policy BHH-HK-01</div><div style="margin-top:6px">${pol && pol.file ? `<button class="btn sm" id="ch-pol">📄 Open the policy</button>` : `<a class="btn sm ghost" href="housekeeping/BHH-HK-01-Housekeeping-COSHH-Policy.pdf" target="_blank" rel="noopener">📄 Open the policy</a>`}</div></div>
  </div>
  <div class="card" style="margin-bottom:12px;border-left:6px solid #0E7C66"><div class="row" style="align-items:flex-end;gap:10px;flex-wrap:wrap">
    <div style="flex:1;min-width:260px"><label>Housekeeping staff page — training, cloths, products, 5-step loop and inspection checklist (staff code 999)</label><input readonly value="${h(base + "housekeeping/")}" onclick="this.select()"></div>
    <button class="btn ghost" id="ch-hub">Open the staff page</button><button class="btn ghost" id="ch-chk">🖨 Inspection checklist</button><button class="btn ghost" id="ch-print">🖨 Print the record</button></div>
    ${outstanding("coshh").length || outstanding("hkstd").length ? `<p style="margin:10px 0 0">${outstanding("coshh").length ? `<b>COSHH still to do:</b> ${outstanding("coshh").join(", ")}<br>` : ""}${outstanding("hkstd").length ? `<b>Room standards still to do:</b> ${outstanding("hkstd").join(", ")}` : ""}</p>` : hk.length ? '<p style="margin:10px 0 0;color:var(--ok);font-weight:700">Everyone in housekeeping is trained and in date.</p>' : ""}</div>
  <div class="card"><h3 style="margin-top:0">Housekeeping team — training record</h3>
    <div class="tw"><table><tr><th>Name</th><th>Role</th><th>🧴 COSHH and safe cleaning</th><th>🛏 Room standards</th></tr>
    ${rows.map(({ t, c }) => `<tr><td><b>${h(t.name)}</b></td><td>${h(t.role || "")}</td><td>${cell(c.coshh)}</td><td>${cell(c.hkstd)}</td></tr>`).join("") || '<tr><td colspan="4" class="muted">No housekeeping staff on the training list yet. Staff are added automatically when they complete a course and choose Housekeeping, or add them in Training.</td></tr>'}</table></div>
    ${others.length ? `<p class="muted">Also completed by staff outside housekeeping: ${others.map((x) => `<a href="#" data-tcert="${x.id}">${h(x.name)} (${x.module === "hk" ? "housekeeping standards" : x.module === "coshh" ? "COSHH" : "room standards"})</a>`).join(", ")}</p>` : ""}</div>
  <div class="card" style="margin-bottom:12px"><h3 style="margin-top:0">Colour-coded microfibre cloths</h3><div class="tw"><table><tr><th>Cloth</th><th>Use for</th></tr>${HF_HK_CLOTHS.map(([c, col, u]) => `<tr><td><span style="display:inline-block;width:14px;height:14px;border-radius:3px;border:1px solid #999;background:${col};vertical-align:-2px;margin-right:8px"></span><b>${h(c)}</b></td><td>${h(u)}</td></tr>`).join("")}</table></div></div>
  <div class="card"><h3 style="margin-top:0">The 5-step housekeeping loop</h3><div class="tw"><table><tr><th>Step</th><th>Action</th><th>What it means</th></tr>${HF_HK_LOOP.map(([n, a, b, c]) => `<tr><td><b>${n}. ${h(a)}</b></td><td>${h(b)}</td><td>${h(c)}</td></tr>`).join("")}</table></div></div>`;
};
function hkChecklistHTML() {
  return `<div style="font-family:inherit;font-size:10.5pt"><h2 style="color:#0E7C66;margin:0">Room inspection checklist</h2><p style="margin:2px 0 8px">${h(HF_HOTEL.name)} · Housekeeping · inside-out sequence</p>
  <table style="width:100%;border-collapse:collapse;margin-bottom:8px"><tr>${["Room", "Status (departure / stay-over / priority)", "Cleaned by", "Inspected by", "Date and time"].map((x) => `<td style="border:1px solid #999;padding:4px 6px;height:34px;vertical-align:top;font-size:8.5pt;color:#555">${x}</td>`).join("")}</tr></table>
  ${HF_HK_INSPECT.map(([t, items]) => `<div style="break-inside:avoid;margin-bottom:6px"><div style="background:#E3F3EE;color:#0E7C66;font-weight:800;padding:3px 6px">${h(t)}</div><table style="width:100%;border-collapse:collapse">${items.map((i) => `<tr><td style="border-bottom:1px solid #ddd;padding:3px 6px">${h(i)}</td><td style="border-bottom:1px solid #ddd;width:44px;text-align:center">☐ OK</td><td style="border-bottom:1px solid #ddd;width:52px;text-align:center">☐ Fix</td></tr>`).join("")}</table></div>`).join("")}
  <table style="width:100%;border-collapse:collapse;margin-top:8px"><tr><td style="border:1px solid #999;padding:4px 6px;height:56px;vertical-align:top;font-size:8.5pt;color:#555">Defects reported to maintenance (what, where, time)</td></tr></table>
  <p style="margin-top:8px"><b>Result:</b> ☐ Pass — released Clean and Ready at ______ &nbsp;&nbsp; ☐ Fail — returned to housekeeper &nbsp;&nbsp; ☐ Out of order &nbsp;&nbsp; Inspector's signature ____________________</p></div>`;
}
BIND.coshh = (v) => {
  $$("[data-tcert]", v).forEach((el) => (el.onclick = (e) => { e.preventDefault(); const x = (S.data.tlog || []).find((y) => y.id === el.dataset.tcert); if (x) tCert(x); }));
  $("#ch-hub", v).onclick = () => window.open(`housekeeping/${DEMO ? "?demo=1" : ""}`, "_blank", "noopener");
  const pb = $("#ch-pol", v); if (pb) pb.onclick = () => openFile(reg("doc").find((r) => /BHH-HK-01|COSHH/i.test(r.title || "")).file);
  $("#ch-chk", v).onclick = () => { $("#print").innerHTML = hkChecklistHTML(); printPortrait(); };
  $("#ch-print", v).onclick = () => {
    const { rows } = hkData(), td = (x) => `<td style="padding:4px;border-bottom:1px solid #ddd">${x}</td>`;
    const c = (x) => `${{ ok: "In date", soon: "Due soon", expired: "Expired", missing: "Not done" }[x.cs.st]}${x.d ? " · " + fds(x.d) : ""}${x.last ? " · " + x.last.score + "/" + x.last.total : ""}`;
    $("#print").innerHTML = `<div style="font-family:inherit"><h2 style="color:#0E7C66;margin:0">Housekeeping training record</h2><p>${h(HF_HOTEL.name)} · COSHH (policy BHH-HK-01) and room standards · printed ${fds(today())}</p>
      <table style="width:100%;border-collapse:collapse;font-size:10pt"><tr>${["Name", "Role", "COSHH", "Room standards"].map((x) => `<th style="text-align:left;border-bottom:2px solid #0E7C66;padding:4px">${x}</th>`).join("")}</tr>
      ${rows.map(({ t, c: cc }) => `<tr>${td(h(t.name))}${td(h(t.role || ""))}${td(c(cc.coshh))}${td(c(cc.hkstd))}</tr>`).join("")}</table></div>`;
    printPortrait();
  };
};

/* ============================================================
   KITCHEN COMPLIANCE — David's forms (BHK-01 to BHK-07), training and manager sign-off
   Data: hosfire_kitchen (last 120 days loaded). Staff page: /kitchen (code 999).
   ============================================================ */
const KF = (id) => HF_K_FORMS.find((f) => f.id === id);
const kAdd = (s, n) => { const d = parse(s); d.setDate(d.getDate() + n); return ymd(d); };
const kMon = (s) => { const d = parse(s); d.setDate(d.getDate() - ((d.getDay() + 6) % 7)); return ymd(d); };
const kOn = (form, d) => (S.data.kitchen || []).filter((r) => r.form === form && r.date === d).sort((a, b) => ms(a.createdAt) - ms(b.createdAt));
const kSigned = () => new Map((S.data.kitchen || []).filter((r) => r.form === "mgr").map((r) => [r.of, r]));
const kSig = (r) => (r && r.sig ? `<img src="${r.sig}" style="height:26px;vertical-align:middle">` : "");
const kTick = (v) => (v === "done" || v === true ? '<b style="color:#1E8A55">✓</b>' : v === "issue" || v === false ? '<b style="color:#C62828">✗</b>' : v === "na" ? "N/A" : "");
function kPending() {
  const sg = kSigned(), out = [], K = S.data.kitchen || [];
  K.filter((r) => (r.form === "open" || r.form === "close") && !sg.has(r.id)).forEach((r) => out.push({ of: r.id, target: r.form, forDate: r.date, label: `${KF(r.form).name} — ${fds(r.date)}`, by: r.byName }));
  Array.from(new Set(K.filter((r) => r.form === "weekly").map((r) => r.week))).filter((w) => !sg.has("week:" + w)).forEach((w) => out.push({ of: "week:" + w, target: "weekly", forDate: w, label: `Weekly cleaning — w/c ${fds(w)}`, by: "" }));
  return out.sort((a, b) => (a.forDate < b.forDate ? 1 : -1));
}
function kCheckHTML(f, d) {
  const R = kOn(f.id, d), sg = kSigned();
  if (!R.length) return `<p class="muted">Not completed.</p>`;
  return R.map((r) => `<p style="margin:4px 0">${h(f.head[0][1])}: <b>${h((r.fields || {}).time || "")}</b> · Staff member: <b>${h(r.byName)}</b> ${kSig(r)} · Manager: ${sg.has(r.id) ? `<b>${h(sg.get(r.id).byName)}</b> ${kSig(sg.get(r.id))}` : '<span style="color:#B36B00">not yet signed</span>'}</p>
    <table class="kt"><tr><th>Check</th><th style="width:60px">Result</th></tr>${f.sections.map(([t, items], si) => `<tr><td colspan="2" style="background:#EEF1F3;font-weight:700">${h(t)}</td></tr>` + items.map((q, i) => `<tr><td>${h(q)}</td><td>${kTick((r.items || {})["s" + si + "i" + i])}</td></tr>`).join("")).join("")}</table>
    ${r.notes ? `<p><b>Notes / corrective action:</b> ${h(r.notes)}</p>` : ""}`).join("<hr>");
}
function kTempsHTML(d) {
  const R = kOn("temps", d), P = (p) => R.filter((r) => r.part === p), L = HF_K_LIMITS;
  const fr = P("fridge"), cell = (slot, key, max) => { const x = fr.filter((r) => r.slot === slot && r.readings && r.readings[key] !== undefined).pop(); if (!x) return ""; const v = x.readings[key]; return `<span style="${v > max ? "color:#C62828;font-weight:800" : ""}">${v}°C</span>`; };
  const who = (slot) => fr.filter((r) => r.slot === slot).map((r) => `${h(r.byName)} ${h(r.time)}`).join(", ");
  const tb = (rows, cols) => rows.length ? `<table class="kt"><tr>${cols.map((c) => `<th>${c[0]}</th>`).join("")}</tr>${rows.map((r) => `<tr>${cols.map((c) => `<td style="${c[2] && r.flag ? "color:#C62828;font-weight:800" : ""}">${c[1](r)}</td>`).join("")}</tr>`).join("")}</table>` : '<p class="muted">None recorded.</p>';
  const ca = R.filter((r) => r.corrective).map((r) => `<li>${h(r.part)} ${h(r.time)} (${h(r.byName)}): ${h(r.corrective)}</li>`).join("");
  return `<div class="kg"><div><b>Fridge / freezer temperatures</b><table class="kt"><tr><th></th><th>AM</th><th>PM</th></tr>${HF_K_FRIDGES.map((n, i) => `<tr><td>${h(n)}</td><td>${cell("am", "f" + i, L.fridgeMax)}</td><td>${cell("pm", "f" + i, L.fridgeMax)}</td></tr>`).join("")}${HF_K_FREEZERS.map((n, i) => `<tr><td>${h(n)}</td><td>${cell("am", "z" + i, L.freezerMax)}</td><td>${cell("pm", "z" + i, L.freezerMax)}</td></tr>`).join("")}</table>
    <p class="muted" style="font-size:12px">AM: ${who("am") || "—"} · PM: ${who("pm") || "—"}</p>
    <b>Delivery temperatures</b>${tb(P("delivery"), [["Supplier", (r) => h(r.supplier) + (r.item ? " · " + h(r.item) : "")], ["Type", (r) => h(r.type)], ["Temp", (r) => (r.temp === "" ? "—" : r.temp + "°C"), 1], ["Sign", (r) => h(r.byName)]])}</div>
    <div><b>Cooking temperatures</b>${tb(P("cook"), [["Service", (r) => h(r.meal)], ["Item", (r) => h(r.item)], ["Temp", (r) => r.temp + "°C", 1], ["Time", (r) => h(r.time)], ["Sign", (r) => h(r.byName)]])}
    <b>Reheating temperatures</b>${tb(P("reheat"), [["Item", (r) => h(r.item)], ["Temp", (r) => r.temp + "°C", 1], ["Sign", (r) => h(r.byName)]])}
    <b>Cooling temperatures</b>${tb(P("cool"), [["Item", (r) => h(r.item)], ["Time", (r) => h(r.time)], ["Method", (r) => h(r.method)], ["Sign", (r) => h(r.byName)]])}</div></div>
    ${ca ? `<p><b>Corrective actions</b></p><ul>${ca}</ul>` : ""}<p>Sheet signed: ${P("signoff").map((r) => `<b>${h(r.byName)}</b> ${kSig(r)}`).join(", ") || '<span style="color:#B36B00">not signed</span>'}</p>`;
}
function kCleanHTML(d) {
  const f = KF("clean"), R = kOn("clean", d);
  return `<table class="kt"><tr><th>Area</th><th>Tasks</th><th>Responsible</th><th>Signed</th></tr>${f.areas.map(([n, resp, t], i) => { const x = R.filter((r) => r.area === i).pop();
    return `<tr><td><b>${h(n)}</b></td><td>${t.map((q, j) => `${x ? kTick(x.tasks[j]) : "·"} ${h(q)}`).join("<br>")}${x && x.notes ? `<br><i>${h(x.notes)}</i>` : ""}</td><td>${h(resp)}</td><td>${x ? `${h(x.byName)}<br>${kSig(x)}` : '<span style="color:#C62828">not signed</span>'}</td></tr>`; }).join("")}</table>`;
}
function kWeekHTML(d) {
  const f = KF("weekly"), w = kMon(d), R = (S.data.kitchen || []).filter((r) => r.form === "weekly" && r.week === w), m = kSigned().get("week:" + w);
  return `<p>Week commencing <b>${fds(w)}</b> · Manager: ${m ? `<b>${h(m.byName)}</b> ${kSig(m)}` : '<span style="color:#B36B00">not yet signed</span>'}</p><table class="kt"><tr><th>Day</th><th>Tasks</th><th>Sign</th></tr>${f.days.map(([dn, who, t]) => { const x = R.filter((r) => r.day === dn).pop();
    return `<tr><td><b>${h(dn)}</b></td><td>${t.map((q, j) => `${x ? kTick(x.tasks[j]) : "·"} ${h(q)}`).join("<br>")}${x && x.notes ? `<br><i>${h(x.notes)}</i>` : ""}</td><td>${x ? `${h(x.byName)}${x.late ? " (late)" : ""}<br>${kSig(x)}` : "—"}</td></tr>`; }).join("")}</table>`;
}
function kLogHTML(id, d) {
  const f = KF(id), R = kOn(id, d);
  return R.length ? `<table class="kt"><tr><th>Date</th><th>Time</th>${f.cols.map(([, l]) => `<th>${h(l)}</th>`).join("")}<th>Sign</th></tr>${R.map((r) => `<tr><td>${fds(r.date)}</td><td>${h(r.time)}</td>${f.cols.map(([k]) => `<td>${h(r[k])}</td>`).join("")}<td>${h(r.byName)}</td></tr>`).join("")}</table>` : '<p class="muted">No entries.</p>';
}
function kHotHTML(d) {
  const R = kOn("hothold", d);
  return R.length ? `<table class="kt"><tr><th>Date</th><th>Time</th><th>Item</th><th>Temp</th><th>Corrective action</th><th>Signed</th></tr>${R.map((r) => `<tr><td>${fds(r.date)}</td><td>${h(r.time)}</td><td>${h(r.item)}</td><td style="${r.flag ? "color:#C62828;font-weight:800" : ""}">${h(r.temp)}°C</td><td>${h(r.corrective || "")}</td><td>${h(r.byName)} ${kSig(r)}</td></tr>`).join("")}</table>` : '<p class="muted">No hot holding recorded.</p>';
}
function kProbeHTML(d) {
  const R = kOn("probe", d);
  return R.length ? `<table class="kt"><tr><th>Date</th>${HF_K_PROBES.map(([, n]) => `<th>${h(n)} (ice / boil)</th>`).join("")}<th>Corrective action</th><th>Signed</th></tr>${R.map((r) => `<tr><td>${fds(r.date)} ${h(r.time || "")}</td>${HF_K_PROBES.map(([k]) => { const p = (r.probes || {})[k] || {}; return `<td style="${p.pass === false ? "color:#C62828;font-weight:800" : ""}">${p.inUse === false ? "Not in use" : `${p.ice === "" || p.ice == null ? "—" : p.ice + "°C"} / ${p.boil === "" || p.boil == null ? "—" : p.boil + "°C"} ${p.pass === false ? "✗ fail" : "✓"}`}</td>`; }).join("")}<td>${h(r.corrective || "")}</td><td>${h(r.byName)} ${kSig(r)}</td></tr>`).join("")}</table>` : '<p class="muted">No probe calibration on this day.</p>';
}
function kDayHTML(d) {
  const sec = (f, body) => `<div class="kpage"><h3 style="margin:0 0 6px;color:#2B3A42">${f.icon} ${h(f.name)} <span class="muted" style="font-weight:400;font-size:13px">${h(f.ref)} · ${fd(d)}</span></h3>${body}</div>`;
  return sec(KF("open"), kCheckHTML(KF("open"), d)) + sec(KF("temps"), kTempsHTML(d)) + sec(KF("clean"), kCleanHTML(d)) + sec(KF("close"), kCheckHTML(KF("close"), d)) +
    sec(KF("hothold"), kHotHTML(d)) + sec(KF("probe"), kProbeHTML(d)) +
    sec(KF("staff_food"), kLogHTML("staff_food", d)) + sec(KF("waste"), kLogHTML("waste", d)) + sec(KF("weekly"), kWeekHTML(d));
}
const K_CSS = `<style>.kt{width:100%;border-collapse:collapse;font-size:13px;margin:4px 0 10px}.kt th,.kt td{border:1px solid #DCE2E6;padding:4px 6px;text-align:left;vertical-align:top}.kt th{background:#2B3A42;color:#fff;font-size:12px}.kg{display:grid;grid-template-columns:1fr 1fr;gap:14px}@media(max-width:800px){.kg{grid-template-columns:1fr}}.kpage{margin-bottom:18px}@media print{.kpage{break-inside:avoid-page}}</style>`;
VIEWS.kitchen = () => {
  const d = S.kdate || today(), K = S.data.kitchen || [], P = kPending(), from30 = kAdd(today(), -30);
  const flags = K.filter((r) => r.flag && r.date >= from30).sort((a, b) => ms(b.createdAt) - ms(a.createdAt));
  const tt = kOn("temps", d), am = tt.some((r) => r.part === "fridge" && r.slot === "am"), pm = tt.some((r) => r.part === "fridge" && r.slot === "pm");
  const areas = new Set(kOn("clean", d).map((r) => r.area)).size, wk = new Set(K.filter((r) => r.form === "weekly" && r.week === kMon(d)).map((r) => r.day)).size;
  const tile = (l, v, ok) => `<div class="card"><div class="muted">${l}</div><div style="font-size:24px;font-weight:800;color:${ok ? "var(--ok)" : "var(--amber)"}">${v}</div></div>`;
  const base = location.href.split("#")[0].replace(/[^/]*$/, "");
  const KS = reg("training").filter((t) => t.dept === "kitchen").sort((a, b) => natRef(a.name, b.name)), CS = HF_COURSES.filter((c) => KS.some((t) => courseApplies(t, c)) && ["kfood", "kallergen", "kcoshh", "induction", "monthly"].includes(c[0]));
  const lab = { ok: ["In date", "p-ok"], soon: ["Due soon", "p-amb"], expired: ["Expired", "p-red"], missing: ["Not done", "p-red"] };
  return K_CSS + `<h2>Kitchen <span class="fl">compliance</span></h2>
  <p class="lead">David's kitchen forms, now digital: opening and closing checks, temperatures, hot holding, probe calibration, daily and weekly cleaning, staff food and food waste. Kitchen staff fill them in on the kitchen page (staff code 999, no login); everything lands here with names, times and signatures.</p>
  <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:10px;margin-bottom:12px">
    ${tile("Opening", kOn("open", d).length ? "✓ Done" : "Not done", kOn("open", d).length)}${tile("Fridges AM / PM", `${am ? "✓" : "—"} / ${pm ? "✓" : "—"}`, am && pm)}
    ${tile("Daily cleaning", `${areas}/5 areas`, areas === 5)}${tile("Closing", kOn("close", d).length ? "✓ Done" : "Not done", kOn("close", d).length)}
    ${tile("Weekly cleaning", `${wk}/7 days`, wk === 7)}${tile("Flags (30 days)", flags.length, !flags.length)}${tile("Awaiting manager", P.length, !P.length)}
  </div>
  <div class="card" style="margin-bottom:12px;border-left:6px solid #D9631E"><div class="row" style="align-items:flex-end;gap:10px;flex-wrap:wrap">
    <div style="flex:1;min-width:260px"><label>Kitchen staff page — share this link or print the QR poster (staff code 999)</label><input readonly value="${h(base + "kitchen/")}" onclick="this.select()"></div>
    <button class="btn ghost" id="k-open">Open the kitchen page</button><a class="btn" href="kitchen/eho/${DEMO ? "?demo=1" : ""}" target="_blank" rel="noopener">📑 EHO inspection report</a><a class="btn ghost" href="kitchen/forms/" target="_blank" rel="noopener">Paper forms</a></div></div>
  ${P.length ? `<div class="card" style="margin-bottom:12px"><h3 style="margin-top:0">Awaiting manager sign-off</h3><div class="tw"><table><tr><th>Sheet</th><th>Completed by</th><th></th></tr>${P.map((p, i) => `<tr><td>${h(p.label)}</td><td>${h(p.by)}</td><td><button class="btn sm" data-kso="${i}">Sign off</button></td></tr>`).join("")}</table></div><p class="muted">Signing here records your HosFIRE login as the manager. The Head Chef can also sign with a signature on the kitchen page.</p></div>` : ""}
  <div class="card" style="margin-bottom:12px"><div class="row" style="align-items:center;gap:8px;flex-wrap:wrap"><h3 style="margin:0;flex:1">Daily sheets — ${fd(d)}</h3>
    <button class="btn sm ghost" id="k-prev">◀</button><input type="date" id="k-date" value="${d}" style="width:auto"><button class="btn sm ghost" id="k-next">▶</button><button class="btn sm ghost" id="k-today">Today</button><button class="btn sm" id="k-print">🖨 Print this day</button></div>
    <div id="k-day" style="margin-top:12px">${kDayHTML(d)}</div></div>
  <div class="card" style="margin-bottom:12px"><h3 style="margin-top:0">Out of range and not done — last 30 days</h3>${flags.length ? `<div class="tw"><table><tr><th>Date</th><th>Form</th><th>What</th><th>Corrective action / note</th><th>By</th></tr>${flags.map((r) => `<tr><td>${fds(r.date)}</td><td>${h(KF(r.form) ? KF(r.form).name : r.form)}</td><td>${h(r.form === "temps" ? `${r.part} ${r.item || r.supplier || ""} ${r.temp !== undefined && r.temp !== "" ? r.temp + "°C" : ""}${r.readings ? Object.entries(r.readings).filter(([k, v]) => v > (k[0] === "f" ? HF_K_LIMITS.fridgeMax : HF_K_LIMITS.freezerMax)).map(([k, v]) => (k[0] === "f" ? HF_K_FRIDGES : HF_K_FREEZERS)[+k.slice(1)] + " " + v + "°C").join(", ") + " (" + (r.slot || "").toUpperCase() + ")" : ""}` : r.form === "hothold" ? `${r.item} ${r.temp}°C (below 63°C)` : r.form === "probe" ? "Probe outside ±1°C: " + HF_K_PROBES.filter(([k]) => ((r.probes || {})[k] || {}).pass === false).map(([, n]) => n).join(", ") : r.areaName || r.day || `${r.issues || ""} issue(s)`)}</td><td>${h(r.corrective || r.notes || "")}</td><td>${h(r.byName)}</td></tr>`).join("")}</table></div>` : '<p style="color:var(--ok);font-weight:700">Nothing flagged.</p>'}</div>
  <div class="card"><h3 style="margin-top:0">Kitchen team — training</h3>
    <div class="tw"><table><tr><th>Name</th><th>Role</th>${CS.map((c) => `<th>${h(c[1])}</th>`).join("")}<th></th></tr>${KS.map((t) => `<tr><td><b>${h(t.name)}</b></td><td>${h(t.role || "")}</td>${CS.map((c) => { const s = courseState((t.courses || {})[c[0]], c[2]); return `<td><span class="pill ${lab[s.st][1]}">${lab[s.st][0]}</span>${(t.courses || {})[c[0]] ? `<div class="muted" style="font-size:12px">${fds((t.courses || {})[c[0]])}</div>` : ""}</td>`; }).join("")}<td>${(() => { const x = (S.data.tlog || []).filter((y) => y.module === "kt" && String(y.name || "").trim().toLowerCase() === String(t.name || "").trim().toLowerCase()).sort((a, b) => ms(b.createdAt) - ms(a.createdAt))[0]; return x ? `<button class="btn sm ghost" data-tcert="${x.id}">🎓 Certificate</button>` : ""; })()}</td></tr>`).join("") || `<tr><td colspan="${3 + CS.length}" class="muted">No kitchen staff on the training list yet. Staff are added automatically when they complete the kitchen course and choose Kitchen.</td></tr>`}</table></div>
    <div class="row" style="align-items:flex-end;gap:10px;flex-wrap:wrap;margin-top:10px"><div style="flex:1;min-width:260px"><label>Kitchen training link (staff code 999)</label><input readonly value="${h(base + "hosfire-training.html?course=kt")}" onclick="this.select()"></div><button class="btn ghost" id="k-train">Open the kitchen course</button></div>
    <p class="muted">One online course — Kitchen standards: food safety, allergens and chemicals — records all three kitchen columns and is renewed every 12 months. Fire training is on the <a href="fire/" target="_blank" rel="noopener">fire safety page</a>. It is not a substitute for an accredited food hygiene certificate where one is required.</p>
    <h3>Kitchen chemicals — types and safe use</h3><div class="tw"><table><tr><th>Product type</th><th>Used for</th><th>Safety</th></tr>${HF_K_CHEMICALS.map(([a, b, c]) => `<tr><td><b>${h(a)}</b></td><td>${h(b)}</td><td>${h(c)}</td></tr>`).join("")}</table></div>
    <p class="muted">Replace these product types with the actual product names once the Head Chef confirms them. Never mix chemicals; keep safety data sheets for every product.</p>
    <h3>Colour-coded chopping boards</h3><div class="tw"><table><tr><th>Board</th><th>Use for</th></tr>${HF_K_BOARDS.map(([c, col, u]) => `<tr><td><span style="display:inline-block;width:14px;height:14px;border-radius:3px;border:1px solid #999;background:${col};vertical-align:-2px;margin-right:8px"></span><b>${h(c)}</b></td><td>${h(u)}</td></tr>`).join("")}</table></div></div>`;
};
BIND.kitchen = (v) => {
  const go = (d) => { S.kdate = d; render(); };
  $("#k-date", v).onchange = (e) => go(e.target.value || today());
  $("#k-prev", v).onclick = () => go(kAdd(S.kdate || today(), -1)); $("#k-next", v).onclick = () => go(kAdd(S.kdate || today(), 1)); $("#k-today", v).onclick = () => go(today());
  $("#k-open", v).onclick = () => window.open(`kitchen/${DEMO ? "?demo=1" : ""}`, "_blank", "noopener");
  $("#k-train", v).onclick = () => window.open(`hosfire-training.html?course=kt${DEMO ? "&demo=1" : ""}`, "_blank", "noopener");
  $$("[data-tcert]", v).forEach((el) => (el.onclick = (e) => { e.preventDefault(); const x = (S.data.tlog || []).find((y) => y.id === el.dataset.tcert); if (x) tCert(x); }));
  $("#k-print", v).onclick = () => { const d = S.kdate || today(); $("#print").innerHTML = K_CSS + `<div style="font-family:inherit"><h2 style="margin:0;color:#2B3A42">Kitchen compliance — ${fd(d)}</h2><p>${h(HF_HOTEL.name)} · printed ${fds(today())} from HosFIRE</p>${kDayHTML(d)}</div>`; printPortrait(); };
  const P = kPending();
  $$("[data-kso]", v).forEach((b) => (b.onclick = async () => { const p = P[+b.dataset.kso]; if (!confirm(`Sign off "${p.label}" as ${S.user.name}?`)) return;
    b.disabled = true; await add("kitchen", { form: "mgr", of: p.of, target: p.target, forDate: p.forDate, date: today(), method: "HosFIRE login" }); audit(`Kitchen: ${p.label} signed off`); toast("Signed off"); }));
};

/* ============================================================ START */
document.addEventListener("DOMContentLoaded", () => {
  S.live = fbInit();
  buildLogin();
  if (DEMO) { const b = document.createElement("p"); b.className = "muted"; b.style.color = "#B3261E"; b.textContent = "DEMO MODE — nothing is saved to HosPRO. Data stays in this browser only."; $(".lgcard").appendChild(b); }
  if (S.live) fb.auth.onAuthStateChanged((u) => { if (u && !S.user) { const k = keyByEmail(u.email); if (k) gate(k); } });
});
})();
