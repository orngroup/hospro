/* The Clarendon — operations (22 Dec 2026, v3): Staff menu, Staff cost, P&L, breakfast, Guestline import.
   Loaded before the main script; everything here runs only when a tab is opened, so it can use S, Data, nav, esc, gbp, pct, num, dishCost etc.
   Firestore docs (collection "clarendon", The Clarendon's own copy):
     cfg__staffmenu   { length: 7|14, start: 'YYYY-MM-DD', heads, days: [{ items:[{dish, portions}] }] }
     staff__<id>      { id, name, dept, rate }                         (people and hourly pay)
     labour__<date>   { date, rows: [{ staff, name, dept, hours, rate }] }
     sales__<date>    { date, v:2, items: [{ c, d, q, n }], bk: [inclusive, inclValue, paid, paidValue] | null, bkEdit?: {incl, walk}, importedAt, by }
                      (Guestline till items for the trading day, net of VAT; bk = breakfasts eaten that morning)
     cfg__itemmap     { map: { <normalised till name>: dishId | '__ignore' } }
     cfg__pl          { outlets: [..], unmatchedPct, onCostPct } */

/* ── shared ── */
const OPS = {
  doc: (id) => S.docs[id],
  async put(id, x) { x.updatedBy = S.user; x.updatedAt = Date.now(); const clean = JSON.parse(JSON.stringify(x)); S.docs[id] = clean; return Data.putDoc(id, clean); },   // Firestore refuses fields that are undefined, so they are dropped before saving
  plCfg() { return Object.assign({ outlets: ["Restaurant food", "Bar food", "Room service", "Afternoon tea"], unmatchedPct: 0.30, onCostPct: 0 }, S.docs["cfg__pl"] || {}); },
  day: (d, n) => { const t = new Date(d + "T12:00:00Z"); t.setUTCDate(t.getUTCDate() + n); return t.toISOString().slice(0, 10); },
  days(a, b) { const o = []; for (let d = a; d <= b; d = OPS.day(d, 1)) o.push(d); return o; },
  yesterday() { return OPS.day(new Date().toISOString().slice(0, 10), -1); },
  monday(d) { const t = new Date(d + "T12:00:00Z"), w = (t.getUTCDay() + 6) % 7; return OPS.day(d, -w); },
  label(d) { return new Date(d + "T12:00:00Z").toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short" }); },
  DOW: ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"]
};

/* ═════════ STAFF MENU ═════════ */
function smCfg() { return S.docs["cfg__staffmenu"] || (S.docs["cfg__staffmenu"] = { length: 7, start: OPS.monday(new Date().toISOString().slice(0, 10)), heads: 25, days: Array.from({ length: 14 }, () => ({ items: [] })) }); }
function smDayCost(cfg, i) { const day = cfg.days[i] || { items: [] }; return day.items.reduce((t, it) => { const d = S.dishes[it.dish]; return t + (d ? dishCost(d) * (num(it.portions) || 0) : 0); }, 0); }
function staffFoodOn(date) { const c = S.docs["cfg__staffmenu"]; if (!c || !c.start || (c.from && date < c.from)) return 0;   // "from": first day the menu is served (cycle still counts from the Monday "start")
  const n = Math.round((new Date(date + "T12:00:00Z") - new Date(c.start + "T12:00:00Z")) / 864e5); if (n < 0) return 0; return smDayCost(c, n % c.length); }
function vStaffMenu() {
  const c = smCfg(), L = c.length, weeks = L / 7, tot = Array.from({ length: L }, (_, i) => smDayCost(c, i)).reduce((a, b) => a + b, 0);
  const cell = (i) => { const day = c.days[i] || { items: [] }, cost = smDayCost(c, i), heads = num(c.heads) || 0;
    return `<td style="vertical-align:top;min-width:150px;cursor:pointer" onclick="smEdit(${i})"><div class="muted small" style="font-weight:800">${OPS.DOW[i % 7]} · day ${i + 1}</div>
      ${day.items.map((it) => { const d = S.dishes[it.dish]; return `<div style="margin:4px 0">${esc(d ? d.name : "—")} <span class="muted small">× ${it.portions}</span></div>`; }).join("") || '<div class="muted small" style="margin:6px 0">Tap to add dishes</div>'}
      <div style="border-top:1px solid var(--soft);margin-top:6px;padding-top:4px"><b>${gbp(cost)}</b> <span class="muted small">${heads ? gbp(cost / heads) + " a head" : ""}</span></div></td>`; };
  $("#app").innerHTML = `<div class="row"><h1>Staff menu</h1><span class="sp"></span><button class="btn ghost sm noprint" onclick="print()">🖨 Print grid</button></div>
  ${c.note ? `<div class="card" style="border-left:4px solid var(--gold,#b08d3c)"><b>${esc(c.note)}</b></div>` : ""}<p class="sub">Staff meals are a cost only — nothing is sold. Build a ${L}-day cycle: tap a day to choose dishes and portions. The cost of each day goes into the P&L on the matching date.</p>
  <div class="card noprint"><div class="row"><div><label class="l">Cycle</label><select class="in" style="width:140px" onchange="smSet('length',+this.value)"><option value="7" ${L === 7 ? "selected" : ""}>7 days</option><option value="14" ${L === 14 ? "selected" : ""}>14 days</option></select></div>
   <div><label class="l">Day 1 is (a Monday)</label><input class="in" type="date" style="width:170px" value="${c.start}" onchange="smSet('start',this.value)"></div>
   <div><label class="l">Served from</label><input class="in" type="date" style="width:170px" value="${c.from || c.start}" onchange="smSet('from',this.value)"></div>
   <div><label class="l">Staff fed a day</label><input class="in" style="width:110px" inputmode="numeric" value="${c.heads ?? ""}" onchange="smSet('heads',num(this.value))"></div>
   <span class="sp"></span><button class="btn gold" onclick="smNewDish()">+ New staff dish</button></div></div>
  ${typeof smCheapestCard === "function" && !c.note ? smCheapestCard() : ""}
  <div class="kpis"><div class="kpi"><div class="l">Cycle cost</div><div class="v">${gbp(tot)}</div><div class="d">${L} days</div></div><div class="kpi"><div class="l">A week</div><div class="v">${gbp(tot / weeks)}</div></div>
   <div class="kpi"><div class="l">A day (average)</div><div class="v">${gbp(tot / L)}</div></div><div class="kpi"><div class="l">A head a day</div><div class="v">${c.heads ? gbp(tot / L / c.heads) : "—"}</div><div class="d">${c.heads || "?"} staff</div></div></div>
  <div class="card"><div class="scroll"><table>${Array.from({ length: weeks }, (_, w) => `<tr>${Array.from({ length: 7 }, (_, k) => cell(w * 7 + k)).join("")}</tr>`).join("")}</table></div></div>`;
}
async function smSet(k, v) { const c = smCfg(); c[k] = v; while (c.days.length < 14) c.days.push({ items: [] }); await OPS.put("cfg__staffmenu", c); vStaffMenu(); }
function smEdit(i) {
  const c = smCfg(); if (!c.days[i]) c.days[i] = { items: [] }; const ds = Object.values(S.dishes).sort((a, b) => (b.staff ? 1 : 0) - (a.staff ? 1 : 0) || a.name.localeCompare(b.name));
  const rows = () => smCfg().days[i].items.map((it, j) => `<tr><td><select class="in" onchange="smItem(${i},${j},'dish',this.value)">${ds.map((d) => `<option value="${d.id}" ${d.id === it.dish ? "selected" : ""}>${d.staff ? "★ " : ""}${esc(d.name)}</option>`).join("")}</select></td><td><input class="num" value="${it.portions}" onchange="smItem(${i},${j},'portions',this.value)"></td><td class="n">${gbp(S.dishes[it.dish] ? dishCost(S.dishes[it.dish]) * (num(it.portions) || 0) : 0)}</td><td><button class="del" onclick="smItem(${i},${j},'del')">✕</button></td></tr>`).join("");
  modal(`<h2>${OPS.DOW[i % 7]} · day ${i + 1}</h2><p class="muted small">★ = staff dishes. Portions start at the number of staff fed (${c.heads || 0}).</p>
    <div class="scroll"><table><tr><th>Dish</th><th>Portions</th><th class="n">Cost</th><th></th></tr><tbody id="smr">${rows()}</tbody></table></div>
    <div class="row" style="margin-top:10px"><button class="btn ghost sm" onclick="smItem(${i},-1,'add')">+ Add a dish</button><button class="btn ghost sm" onclick="smCopy(${i})">Copy another day</button><span class="sp"></span><button class="btn" onclick="closeModal();vStaffMenu()">Done</button></div>`);
  window._smRows = rows;
}
async function smItem(i, j, k, v) { const c = smCfg(), day = c.days[i]; const first = Object.values(S.dishes).find((d) => d.staff) || Object.values(S.dishes)[0];
  if (k === "add") day.items.push({ dish: first.id, portions: num(c.heads) || 1 }); else if (k === "del") day.items.splice(j, 1); else day.items[j][k] = k === "portions" ? num(v) || 0 : v;
  await OPS.put("cfg__staffmenu", c); const t = $("#smr"); if (t) t.innerHTML = window._smRows(); }
async function smCopy(i) { const c = smCfg(), f = prompt(`Copy dishes from which day? (1–${c.length})`); const k = (+f || 0) - 1; if (k < 0 || k >= c.length || k === i) return; c.days[i] = JSON.parse(JSON.stringify(c.days[k])); await OPS.put("cfg__staffmenu", c); closeModal(); smEdit(i); }
async function smNewDish() { const n = prompt("Name of the staff dish (e.g. Chicken curry and rice)"); if (!n || !n.trim()) return; const d = { id: uid("d"), name: n.trim(), section: "Staff meals", desc: "", allergens: "", lines: [], by: S.user, checked: false, note: "Staff meal — costed per portion.", staff: true }; await Data.put("dishes", d); nav("dish", d.id); }

/* ═════════ STAFF COST ═════════
   Upload two files on the Staff cost page: the HosTIME export (who clocked what hours) and the payroll "staff costs" export.
   Worked out in the browser; only department totals per day are saved (labour__<date>, src "payroll") — no names, rates or
   personal details leave the device.
   · salaried F&B staff: a day's pay (salary ÷ 260: 40 h a week over 5 days) for each shift worked (clocked in or on the rota);
     before the rota existed (Nov — salaried staff rarely clock in), salary ÷ 364 a day
   · zero-hours F&B staff: hours × hourly rate — clocked hours, or their rota shift if they didn't clock in (rota from 1 Dec)
   · days with no hourly data (before HosTIME started): hourly part estimated from the average of the same weekday
   · days after the last upload: whole day estimated from the average of the same weekday
   On-costs % (employer NI, pension, holiday) from P&L settings are added on top. */
const STAFF_DEPTS = ["Kitchen", "Restaurant", "Bar"];
const PAY_DEPT = { Kitchen: "Kitchen", Restaurant: "Restaurant", Bar: "Bar", "F&B Admin": "Restaurant" };
let ROTA = null;   // loaded once in Data.load (read-only)
function shiftHours(v) { let mins = 0; String(v || "").split(/&|,/).forEach((p) => { const m = /(\d{1,2}):(\d{2})\s*-\s*(\d{1,2}):(\d{2})/.exec(p); if (!m) return; let a = +m[1] * 60 + +m[2], b = +m[3] * 60 + +m[4]; if (b <= a) b += 1440; mins += b - a; }); return mins / 60; }
/* hourly pay actually paid, from the Xero pay bills (xpay__YYYY-MM); compared with what the HosTIME hours come to for the same person and month */
function xpayFor(date) {
  /* hourly pay actually paid, from the Xero pay bills (xpay__YYYY-MM), set against what each person's rota and clocked hours come to.
     Someone with shifts: their shifts are scaled so the month adds up to what Xero paid (the cost stays on the days they worked).
     Someone with no shifts: what Xero paid is spread evenly over the days. A month whose pay run isn't in Xero yet uses the latest month that is:
     each person's shifts are scaled by the same factor as that month, and anyone with no shifts gets that month's daily rate. Marked as an estimate. */
  if (OPS.plCfg().xeroPay === false) return null;
  const m = date.slice(0, 7), own = S.docs["xpay__" + m], prev = Object.keys(S.docs).filter((k) => k.startsWith("xpay__") && k.slice(6) < m).sort().pop(), X = own || (prev && S.docs[prev]); if (!X) return null;
  const srcM = own ? m : prev.slice(6), dim = (mm) => new Date(Date.UTC(+mm.slice(0, 4), +mm.slice(5, 7), 0)).getUTCDate();
  const key = m + srcM + (X.at || 0) + ":" + ((S.docs.cfg__payroll || {}).at || 0); xpayFor._c = xpayFor._c || {}; if (xpayFor._c[m] && xpayFor._c[m].key === key) return xpayFor._c[m];
  const cov = (mm) => OPS.days(mm + "-01", mm + "-" + String(dim(mm)).padStart(2, "0")).filter((d) => S.docs["labour__" + d] && S.docs["labour__" + d].src === "payroll");
  const appOf = (days) => { const a = {}; days.forEach((d) => (S.docs["labour__" + d].people || []).forEach((q) => { if (q.pay === "hourly") a[q.n] = (a[q.n] || 0) + (q.c || 0); })); return a; };
  const covered = cov(m), app = appOf(covered), srcCov = own ? covered : cov(srcM), srcApp = own ? app : appOf(srcCov);
  const all = (X.people || []).filter((p) => p.pay !== "salaried").map((p) => {
    const a = app[p.n] || 0, paidSrc = (p.net / dim(srcM)) * srcCov.length, fSrc = srcApp[p.n] ? paidSrc / srcApp[p.n] : null;
    let paid; if (own) paid = (p.net / dim(m)) * covered.length;
    else paid = a > 0 && fSrc && fSrc >= 0.4 && fSrc <= 2.5 ? a * fSrc : a;   // estimate: no shifts this month = not working, so nothing is added
    const f = a > 0 ? paid / a : null, scale = f != null && f <= 2.5 ? f : null, gap = scale != null ? 0 : paid - a;   // >2.5× what the shifts show: keep the shifts, add the rest evenly
    return { ...p, paid, app: a, f: scale, gap, day: covered.length && gap > 0.5 ? gap / covered.length : 0 }; });
  return (xpayFor._c[m] = { key, all, top: all.filter((p) => p.day > 0), scale: all.filter((p) => p.f != null && Math.abs(p.f - 1) > 0.005), est: !own, srcM, days: covered.length, dim: dim(m), at: X.at, label: X.label || "" });
}
function labourOn(date) {
  const on = 1 + (OPS.plCfg().onCostPct || 0), L = S.docs["labour__" + date];
  if (L && L.src === "payroll-xero") return { total: L.total || 0, by: { ...(L.by || {}) }, hours: L.hours || 0, people: (L.people || []).map((x) => ({ ...x })), src: "payroll+xero" };   // from the staffing workbook: already Xero pay, employer costs in
  if (L && L.src === "payroll") {
    const xp = xpayFor(date);
    if (xp) { /* Xero has what was actually paid that month: use the people rows (no same-weekday estimate) and top up anyone paid for more than HosTIME shows */
      const people = (L.people || []).map((x) => ({ ...x })), by = {};
      const mn = (mm) => new Date(mm + "-15").toLocaleDateString("en-GB", { month: "long" }), tag = xp.est ? "Est. from " + mn(xp.srcM) + " pay" : "Xero pay top-up",
        why = (t) => xp.est ? `${mn(xp.srcM)}'s Xero pay at the same daily rate would be ${gbp(t.paid)} for these days; HosTIME hours cover ${gbp(t.app)}` : `paid ${gbp(t.paid)} in Xero for ${mn(xp.srcM)}; HosTIME hours cover ${gbp(t.app)}`;
      xp.scale.forEach((t) => people.forEach((q) => { if (q.n === t.n && q.pay === "hourly") { q.c *= t.f; q.how = (q.how || "") + ` · × ${t.f.toFixed(2)} so the month matches ${xp.est ? "the estimate from " + mn(xp.srcM) + "'s Xero pay" : "what Xero paid"} (${gbp(t.paid)} against ${gbp(t.app)} on the rota and clock)`; } }));
      xp.top.forEach((t) => { const q = people.find((y) => y.n === t.n); if (q) { q.c += t.day; q.top = (q.top || 0) + t.day; q.u = q.u || tag; q.how = (q.how || "") + ` · plus ${gbp(t.day)} a day: ` + why(t); }
        else people.push({ n: t.n, dept: t.dept, shift: "", h: 0, c: t.day, top: t.day, pay: "hourly", how: why(t) + " — the rest is spread evenly over the days", u: tag }); });
      people.forEach((x) => { x.c *= on; if (x.top) x.top *= on; by[x.dept] = (by[x.dept] || 0) + x.c; });
      return { total: Object.values(by).reduce((t, v) => t + v, 0), by, hours: L.hours || 0, people, src: xp.est ? "payroll+xero-estimate" : "payroll+xero" }; }
    const by = {}; Object.entries(L.by || {}).forEach(([k, v]) => (by[k] = v * on)); return { total: (L.total || 0) * on, by, hours: L.hours || 0, people: (L.people || []).map((x) => ({ ...x, c: x.c * on })), src: L.hourlyEst ? "part-estimate" : "payroll" }; }
  if (OPS.plCfg().estimate === false) return null;
  const a = weekdayAvg()[new Date(date + "T12:00:00Z").getUTCDay()]; if (!a) return null;
  const by = {}; Object.entries(a.by).forEach(([k, v]) => (by[k] = v * on)); return { total: a.total * on, by, hours: a.hours, src: "estimate" };
}
function weekdayAvg() {   // for days after the last staff upload: the average of the same weekday, Xero top-ups included
  const ks = Object.keys(S.docs).filter((k) => k.startsWith("labour__") && S.docs[k].src === "payroll" && (!S.docs[k].hourlyEst || xpayFor(k.slice(8)))), on = 1 + (OPS.plCfg().onCostPct || 0),
    key = ks.length + ":" + (S.docs.cfg__payroll || {}).at + ":" + Object.keys(S.docs).filter((k) => k.startsWith("xpay__")).join() + ":" + OPS.plCfg().xeroPay;
  if (weekdayAvg._k === key) return weekdayAvg._v; const acc = {};
  ks.forEach((k) => { const d = k.slice(8), L = labourOn(d), w = new Date(d + "T12:00:00Z").getUTCDay(), a = acc[w] || (acc[w] = { n: 0, total: 0, hours: 0, by: {} }); a.n++; a.total += L.total / on; a.hours += L.hours || 0; Object.entries(L.by || {}).forEach(([x, v]) => (a.by[x] = (a.by[x] || 0) + v / on)); });
  const out = {}; Object.entries(acc).forEach(([w, a]) => { const by = {}; Object.entries(a.by).forEach(([k, v]) => (by[k] = v / a.n)); out[w] = { total: a.total / a.n, hours: a.hours / a.n, by }; });
  weekdayAvg._k = key; weekdayAvg._v = out; return out;
}
/* small CSV reader (quotes, commas, ="…" cells from payroll exports) */
function parseCSV(text) {
  const rows = []; let row = [], cell = "", q = false; text = text.replace(/^\uFEFF/, "");
  for (let i = 0; i < text.length; i++) { const ch = text[i];
    if (q) { if (ch === '"') { if (text[i + 1] === '"') { cell += '"'; i++; } else q = false; } else cell += ch; }
    else if (ch === '"') q = true; else if (ch === ",") { row.push(cell); cell = ""; } else if (ch === "\n" || ch === "\r") { if (ch === "\r" && text[i + 1] === "\n") i++; row.push(cell); rows.push(row); row = []; cell = ""; } else cell += ch; }
  if (cell !== "" || row.length) { row.push(cell); rows.push(row); }
  const head = (rows.shift() || []).map((h) => h.trim()); return rows.filter((r) => r.length > 1).map((r) => { const o = {}; head.forEach((h, i) => (o[h] = String(r[i] == null ? "" : r[i]).replace(/^=/, "").trim())); return o; });
}
async function readRotaFile(f) {
  await loadXLSX(); const wb = XLSX.read(await f.arrayBuffer(), { type: "array", cellDates: true }), sh = wb.Sheets["Shifts (people)"] || wb.Sheets[wb.SheetNames.find((n) => /shift/i.test(n))];
  if (!sh) throw new Error("no 'Shifts (people)' sheet");
  const DEP = { Kitchen: "Kitchen", "Restaurant / F&B": "Restaurant", Restaurant: "Restaurant", "Restaurant F&B": "Restaurant", Bar: "Bar" };
  const rows = XLSX.utils.sheet_to_json(sh, { header: 1, raw: true, defval: "" }).slice(1).filter((r) => r[0] && DEP[String(r[2]).trim()]).map((r) => [ymd(r[0]), DEP[String(r[2]).trim()], String(r[3]).trim(), String(r[4]).trim(), +r[5] || 0]).filter((r) => r[0]);
  const dc = wb.Sheets["Daily cost by dept"], dept = [];
  if (dc) { const A = XLSX.utils.sheet_to_json(dc, { header: 1, raw: true, defval: "" }), hd = A.find((r) => r[0] === "Date") || []; const ix = (k) => hd.indexOf(k);
    A.forEach((r) => { const d = r[0] instanceof Date ? ymd(r[0]) : ""; if (d) dept.push([d, +r[ix("Kitchen")] || 0, +r[ix("Restaurant / F&B")] || 0, +r[ix("Bar")] || 0]); }); }
  const ds = rows.map((r) => r[0]).sort(); return { rows, dept, from: ds[0], to: ds[ds.length - 1] };
}
async function payUpload() {
  const f1 = $("#pfH").files[0], f2 = $("#pfC").files[0]; if (!f1 || !f2) return toast("Choose both files first");
  const H = parseCSV(await f1.text()), C = parseCSV(await f2.text());
  /* the daily rota (Excel, "Shifts (people)" sheet): who was on each F&B shift, 1 Nov onwards. Optional — once uploaded it's kept and used again */
  const f3 = $("#pfR") && $("#pfR").files[0]; let RF = null;
  if (f3) { try { RF = await readRotaFile(f3); } catch (e) { return toast("Couldn't read the rota file: " + e.message); } await OPS.put("cfg__rotafile", { at: Date.now(), by: S.user, file: f3.name, from: RF.from, to: RF.to, n: RF.rows.length, rowsJson: JSON.stringify(RF.rows), deptJson: JSON.stringify(RF.dept) }); }
  else if (S.docs.cfg__rotafile) { try { RF = { rows: JSON.parse(S.docs.cfg__rotafile.rowsJson || "[]"), dept: JSON.parse(S.docs.cfg__rotafile.deptJson || "[]") }; } catch (e) { RF = null; } }
  if (!H.length || !("Actual hours" in H[0])) return toast("The first file doesn't look like the HosTIME export");
  if (!C.length || !("r1_hourly_rate" in C[0])) return toast("The second file doesn't look like the staff costs export");
  const staff = C.filter((r) => PAY_DEPT[r.department_desc]).map((r) => ({ disp: (r.employee_first_name + " " + r.employee_last_name).trim().replace(/\b([A-Z])([A-Z]+)\b/g, (m, a, b) => a + b.toLowerCase()), name: (r.employee_first_name + " " + r.employee_last_name).trim().toLowerCase(), known: (r.per_known_as_name || r.employee_first_name || "").trim().toLowerCase(), code: r.employee_code, dept: PAY_DEPT[r.department_desc], salaried: /salary/i.test(r.payroll_method_desc) && +r.salary > 0, salary: +r.salary || 0, rate: +r.r1_hourly_rate || 0, from: r.hotel_start_date || "", to: r.termination_date || "" }));
  /* people Xero paid for F&B work who aren't in the staff costs export (Ashleigh Weston, Madhura Devasthali …): hourly, so the rota and HosTIME can find them */
  Object.keys(S.docs).filter((k) => k.startsWith("xpay__")).forEach((k) => (S.docs[k].people || []).forEach((x) => { const nm = x.n.trim().toLowerCase(); if (x.pay === "salaried" || staff.some((p) => p.name === nm)) return;
    staff.push({ disp: x.n.trim(), name: nm, code: "", dept: x.dept, salaried: false, salary: 0, rate: num(OPS.plCfg().defaultRate) || 12.71, unknown: true, xeroOnly: true, from: "", to: "" }); }));
  const byName = {}; staff.forEach((p) => (byName[p.name] = p)); const byCode = {}; staff.forEach((p) => p.code && (byCode[p.code] = p));
  /* HosTIME sometimes has first names only ("Archie", "Glenn") or nicknames ("Stelios") — match them to payroll where it's clear */
  const ALIAS = { stelios: "stylianos panouchos", niven: "nevin babu", ash: "ashley mahers", david: "david damms-ingle" }, HDEPT = { Kitchen: "Kitchen", "Restaurant F&B": "Restaurant", Bar: "Bar" }, unknown = {};
  const findP = (raw, hdept) => { raw = String(raw || "").replace(/\s*\*+\s*$/, "").replace(/\s+-\s+.*$/, "").trim(); const n = raw.toLowerCase(); /* "Stelios *" → Stelios, "David - Head chef" → David */ if (byName[n]) return byName[n]; if (ALIAS[n] && byName[ALIAS[n]]) return byName[ALIAS[n]];
    const first = staff.filter((p) => p.name.split(" ")[0] === n.split(" ")[0] && (n.includes(" ") ? p.name.endsWith(n.split(" ").slice(-1)[0]) : true)); if (first.length === 1) return first[0];
    if (!HDEPT[hdept]) return null;   // not F&B
    if (unknown[n]) return unknown[n];
    /* on the F&B rota but paid under another department (e.g. Reception): their hourly rate, shown in the F&B department */
    const other = C.filter((r) => !PAY_DEPT[r.department_desc] && (r.employee_first_name || "").trim().toLowerCase() === n.split(" ")[0] && (!n.includes(" ") || (r.employee_last_name || "").trim().toLowerCase() === n.split(" ").slice(-1)[0]));
    if (other.length === 1 && !first.length) { const r = other[0], sal = /salar/i.test(r.payroll_method_desc);
      return (unknown[n] = { disp: (r.employee_first_name + " " + r.employee_last_name).trim(), name: n, code: r.employee_code, dept: HDEPT[hdept], salaried: false, salary: 0, rate: sal ? 0 : num(r.r1_hourly_rate) || 0, other: r.department_desc, from: "", to: "" }); }
    const f0 = n.split(" ")[0], like = (full) => { const f = String(full || "").trim().toLowerCase().split(" ")[0]; return f !== f0 && (f.startsWith(f0) || f0.startsWith(f)) || (f === f0 && String(full).trim().includes(" ")); };
    const amb = [...new Set([...staff.map((p) => p.disp), ...((ROTA && ROTA.staff) || []).filter((t) => /kitchen|restaurant|bar/.test(t.dept)).map((t) => t.name.trim())].filter(like).map((x) => x.replace(/\b([A-Z])([A-Z]+)\b/g, (m, a, b) => a + b.toLowerCase())))];
    if (amb.length === 1) { const one = staff.find((p) => p.disp === amb[0]); if (one) return one; }
    /* clocked in under F&B but not in the payroll file: cost at the default hourly rate and flag it */
    return (unknown[n] = { disp: raw.trim(), name: n, code: "", dept: HDEPT[hdept], salaried: false, salary: 0, rate: num((OPS.plCfg().defaultRate)) || 12.71, unknown: true, amb: amb.length > 1 ? amb : null, from: "", to: "" }); };
  const hDates = H.map((r) => r.Date).filter(Boolean).sort(), first = hDates[0].slice(0, 8) + "01", last = [hDates[hDates.length - 1], OPS.yesterday()].sort()[0];
  const days = OPS.days(first < "2026-11-01" ? "2026-11-01" : first, last), clocked = {};
  const seen = {};   // person|date rows HosTIME has (any status) — the clock is the record, so the rota isn't used for those
  const RS = {};   // what the rota said for each person and day (HosTIME carries the rostered shift once the rota is published)
  H.forEach((r) => { const p = findP(r.Staff, r.Department); if (!p) return; if ((+r["Actual hours"] || 0) > 0 || /no show/i.test(r.Status || "")) seen[(p.code || p.name) + "|" + r.Date] = 1;
    const rs = String(r["Rostered shift"] || "").trim(); if (rs && rs !== "—") (RS[r.Date] = RS[r.Date] || {})[p.disp] = { p, rs: rs.replace(/\s+/g, ""), rh: +r["Scheduled hours"] || shiftHours(rs), st: String(r.Status || "").trim() }; });
  H.forEach((r) => { const p = findP(r.Staff, r.Department), h = +r["Actual hours"] || 0; if (!p || !(h > 0)) return; const ci = r["Clock in"], co = r["Clock out"];
    (clocked[r.Date] = clocked[r.Date] || {})[p.code || p.name] = { p, h, shift: ci && co && ci !== "—" && co !== "—" ? ci + "–" + co : "clocked", how: "clock-in" }; });
  const rotaStaff = (ROTA && ROTA.staff) || [], RFD = {};
  ((RF && RF.rows) || []).forEach(([d, dept, nm, shift, h]) => { const p = findP(nm, dept === "Restaurant" ? "Restaurant F&B" : dept); if (!p || !(h > 0)) return; (RFD[d] = RFD[d] || []).push({ p, shift: String(shift || "").trim().replace(/\s+/g, " + ").replace(/-/g, "–"), h: +h });
    const r = (RS[d] = RS[d] || {}), sh = String(shift || "").trim().replace(/\s+/g, " + ").replace(/-/g, "–");
    if (!r[p.disp]) r[p.disp] = { p, rs: sh, rh: +h, st: "", fromFile: true }; else if (r[p.disp].fromFile) { r[p.disp].rh += +h; r[p.disp].rs += " + " + sh; } });
  /* pass 1 — who worked each day: clocked in, or a shift on the rota (holiday on the rota counts as a paid day for salaried staff) */
  const W = {};
  days.forEach((d) => {
    const worked = {}; Object.entries(clocked[d] || {}).forEach(([k, w]) => (worked[k] = w));
    const cells = ((ROTA && ROTA.rota) || {})[d] || {};
    rotaStaff.forEach((s) => { const p = byCode[s.staffCode]; if (!p || worked[p.code] || (!p.salaried && seen[p.code + "|" + d])) return; let c = cells[s.id]; if (c && typeof c === "object") c = c.shift; const h = shiftHours(c);
      if (h) worked[p.code] = { p, h, shift: String(c).replace(/\s+/g, ""), how: "rota" }; else if (p.salaried && /holiday|hol\b|annual/i.test(String(c || ""))) worked[p.code] = { p, h: 0, shift: "holiday", how: "rota" }; });
    (RFD[d] || []).forEach(({ p, shift, h }) => { const k = p.code || p.name; if (!p.salaried && seen[k + "|" + d]) return;   // the clock wins; a no-show isn't paid
      if (!worked[k]) worked[k] = { p, h, shift, how: "rota" }; else if (worked[k].how === "rota") { worked[k].h += h; worked[k].shift += " + " + shift; } });   // split shifts add up
    W[d] = worked;
  });
  /* rota against pay: what the rota planned for each person each month, and what they clocked */
  const plan = {}, pl = (d, p) => { const m = d.slice(0, 7), r = ((plan[m] = plan[m] || {})[p.disp] = (plan[m] || {})[p.disp] || { dept: p.dept, pay: p.salaried ? "salaried" : "hourly", shifts: 0, h: 0, cost: 0, ch: 0, cd: 0 }); return r; };
  days.forEach((d) => { (RFD[d] || []).forEach(({ p, h }) => { const r = pl(d, p); r.shifts++; r.h += h; if (!p.salaried) r.cost += h * p.rate; });
    Object.values(clocked[d] || {}).forEach(({ p, h }) => { const r = pl(d, p); r.ch += h; r.cd++; }); });
  const out = {}; days.forEach((d) => (out[d] = { by: {}, hby: {}, hours: 0, hourHours: 0, hourly: 0, people: [] }));
  const add = (d, k, v) => (out[d].by[k] = (out[d].by[k] || 0) + v);
  /* salaried: the salary is paid every week whatever the rota says (salary ÷ 52 a week, ÷ 364 a day). Each week's pay is put on the days they
     worked — 5 shifts = salary ÷ 260 a shift — and spread evenly over the week when there's no clock-in or rota record */
  const weeks = {}; days.forEach((d) => { const m = OPS.monday(d); (weeks[m] = weeks[m] || []).push(d); });
  staff.forEach((p) => { if (!p.salaried) return;
    Object.values(weeks).forEach((wd) => { const E = wd.filter((d) => !(p.from && p.from > d) && !(p.to && p.to < d)); if (!E.length) return;
      const budget = p.salary / 364 * E.length, onAll = E.filter((d) => W[d][p.code || p.name]),
        on = onAll.length >= Math.min(5, E.length) ? onAll : [];   // a full week of records → pay by shift; patchy clock-ins → spread evenly so one day doesn't carry the whole week
      (on.length ? on : E).forEach((d) => { const w = W[d][p.code || p.name], c = budget / (on.length || E.length);
        add(d, p.dept, c); if (w) out[d].hours += w.h;
        out[d].people.push({ n: p.disp, dept: p.dept, shift: w ? w.shift : "", h: w ? Math.round(w.h * 10) / 10 : 0, c: Math.round(c * 100) / 100, pay: "salaried", how: w ? w.how + (on.length ? "" : " · salary spread evenly over the week (not every shift was recorded)") : "salary spread evenly over the week" }); }); }); });
  /* hourly (zero-hours): hours × rate */
  days.forEach((d) => { const x = out[d];
    Object.values(W[d]).forEach(({ p, h, shift, how }) => { if (p.salaried) return; const c = h * p.rate; x.people.push({ n: p.disp, dept: p.dept, shift, h: Math.round(h * 10) / 10, c: Math.round(c * 100) / 100, pay: "hourly", how: p.unknown ? how + " · not in payroll, £" + p.rate + "/h" : p.other ? how + " · paid under " + p.other : how, u: p.unknown ? (p.amb ? "Which " + p.amb.join(" or ") + "?" : "Not in payroll") : p.other ? "Paid under " + p.other : "" });
      add(d, p.dept, c); x.hby[p.dept] = (x.hby[p.dept] || 0) + c; x.hourly += c; x.hours += h; x.hourHours += h; });
    x.hasHourly = x.hourly > 0; });
  /* rota vs worked: put the rostered shift beside what was worked, and list rota shifts nobody worked (no-shows) at £0 */
  days.forEach((d) => { const x = out[d], rs = { ...(RS[d] || {}) }, cells = ((ROTA && ROTA.rota) || {})[d];
    if (cells) rotaStaff.forEach((t) => { const p = byCode[t.staffCode]; if (!p || rs[p.disp]) return; let c = cells[t.id]; if (c && typeof c === "object") c = c.shift; const h = shiftHours(c); if (h) rs[p.disp] = { p, rs: String(c).replace(/\s+/g, ""), rh: h, st: "" }; });
    Object.values(rs).forEach((r) => { const q = x.people.find((y) => y.n === r.p.disp);
      if (q) { q.rs = r.rs; q.rh = Math.round(r.rh * 10) / 10; if (/late|early/i.test(r.st)) q.st = r.st; else if (/no show/i.test(r.st) && !(q.h > 0)) q.st = "No clock-in"; }
      else x.people.push({ n: r.p.disp, dept: r.p.dept, shift: "", h: 0, c: 0, pay: r.p.salaried ? "salaried" : "hourly", how: "on the rota, didn't clock in", rs: r.rs, rh: Math.round(r.rh * 10) / 10, st: "No show", u: r.p.unknown ? (r.p.amb ? "Which " + r.p.amb.join(" or ") + "?" : "Not in payroll") : r.p.other ? "Paid under " + r.p.other : "" }); }); });
  /* hourly part for days with none (before clock-ins started): same-weekday average */
  const acc = {}; Object.entries(out).forEach(([d, x]) => { if (!x.hasHourly) return; const w = new Date(d + "T12:00:00Z").getUTCDay(), a = acc[w] || (acc[w] = { n: 0, by: {}, hours: 0 }); a.n++; a.hours += x.hourHours;
    Object.entries(x.hby).forEach(([k, v]) => (a.by[k] = (a.by[k] || 0) + v)); });
  let n = 0;
  for (const [d, x] of Object.entries(out)) {
    let est = false; if (!x.hasHourly) { const a = acc[new Date(d + "T12:00:00Z").getUTCDay()]; if (a) { Object.entries(a.by).forEach(([k, v]) => { x.by[k] = (x.by[k] || 0) + v / a.n; x.estAmt = (x.estAmt || 0) + v / a.n; }); x.hours += a.hours / a.n; est = true; } }
    const by = {}; Object.entries(x.by).forEach(([k, v]) => (by[k] = Math.round(v * 100) / 100));
    await OPS.put("labour__" + d, { date: d, src: "payroll", people: x.people.sort((a, b) => STAFF_DEPTS.indexOf(a.dept) - STAFF_DEPTS.indexOf(b.dept) || a.n.localeCompare(b.n)), by, total: Object.values(by).reduce((t, v) => t + v, 0), hours: Math.round(x.hours * 10) / 10, hourlyEst: est, est: Math.round((x.estAmt || 0) * 100) / 100, at: Date.now(), by_user: S.user }); n++;
  }
  /* checks: who's costed how, so the totals can be tallied */
  const per = {}; Object.values(out).forEach((x) => x.people.forEach((q) => { const k = q.n; const r = per[k] || (per[k] = { n: q.n, dept: q.dept, pay: q.pay, h: 0, c: 0, days: 0 }); r.h += q.h || 0; r.c += q.c; if (q.c || q.h) r.days++; }));
  const noHours = staff.filter((p) => !p.salaried && (!p.from || p.from <= days[days.length - 1]) && !(per[p.disp] && per[p.disp].c > 0)).map((p) => p.disp);
  const fix = Object.values(unknown).filter((p) => p.amb).map((p) => ({ n: p.disp, dept: p.dept, could: p.amb }));
  const unk = Object.values(unknown).filter((p) => p.unknown).map((p) => ({ n: p.disp, dept: p.dept, h: Math.round((per[p.disp] || { h: 0 }).h * 10) / 10, rate: p.rate })).filter((x) => x.h > 0);
  const sumBy = (f) => Math.round(Object.values(per).filter(f).reduce((t, r) => t + r.c, 0) * 100) / 100;
  let dups = 0; Object.values(out).forEach((x) => { const seenN = {}; x.people.forEach((q) => { if (seenN[q.n]) dups++; seenN[q.n] = 1; }); });
  Object.values(plan).forEach((pm) => Object.values(pm).forEach((r) => { r.h = Math.round(r.h * 10) / 10; r.ch = Math.round(r.ch * 10) / 10; r.cost = Math.round(r.cost * 100) / 100; }));
  const estAdd = Math.round(Object.values(out).reduce((t, x) => t + (x.estAmt || 0), 0) * 100) / 100;
  await OPS.put("cfg__payroll", { at: Date.now(), by: S.user, from: days[0], to: days[days.length - 1], people: staff.length,
    plan, dups, rotaFrom: RF && RF.rows.length ? RF.rows.map((r) => r[0]).sort()[0] : null,
    checks: { salaried: sumBy((r) => r.pay === "salaried"), hourly: sumBy((r) => r.pay === "hourly"), estimated: estAdd, perPerson: Object.values(per).map((r) => ({ ...r, h: Math.round(r.h * 10) / 10, c: Math.round(r.c * 100) / 100 })).sort((a, b) => STAFF_DEPTS.indexOf(a.dept) - STAFF_DEPTS.indexOf(b.dept) || b.c - a.c), noHours, unknown: unk, fix } });
  weekdayAvg._k = null; toast(`Staff cost worked out for ${n} days`); vLabour();
}
let LWEEK = null, LDEPT = "Kitchen";
/* when each source was last brought in — shown at the top of the P&L, staff, purchases and overview pages */
function freshStrip() {
  const t = (ms) => (ms ? new Date(ms).toLocaleString("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }) : "never"), sd = Object.keys(S.docs).filter((k) => k.startsWith("sales__")).sort(), lastSale = sd.length ? sd[sd.length - 1].slice(7) : null;
  const lr = S.docs.cfg__importlog, up = S.docs.cfg__payroll, buys = Object.keys(S.docs).filter((k) => k.startsWith("buy__")).map((k) => S.docs[k]), bAt = Math.max(0, ...buys.map((b) => b.at || 0)), bTo = buys.flatMap((b) => (b.lines || []).map((l) => l.d)).sort().pop(), bSrc = buys.some((b) => b.src === "xero") ? "Xero (live pull)" : "Xero file";
  const item = (lbl, when, to, stale) => `<span style="display:inline-block;margin-right:16px"><b>${lbl}</b> ${when}${to ? ` · to ${OPS.label(to)}` : ""}${stale ? ' <span class="bdg warn" style="display:inline-block;font-size:11px;padding:1px 6px;border-radius:9px;background:#fdf0d5;color:#8a5a00">check</span>' : ""}</span>`;
  const y = OPS.yesterday();
  return `<div class="note small" style="margin-bottom:12px"><span style="float:right"><a href="#" onclick="nav('settings');return false">Where the figures come from ›</a></span>Data last brought in: ${item("Guestline sales (automatic, 06:20)", t(lr && lr.lastRun), lastSale, lastSale && lastSale < OPS.day(y, -1))}${S.docs.cfg__staffbook ? item("Staff (workbook upload)", t(S.docs.cfg__staffbook.at), S.docs.cfg__staffbook.to, S.docs.cfg__staffbook.to < OPS.day(y, -7)) : item("Staff (HosTIME + payroll upload — staffing workbook not uploaded yet)", t(up && up.at), up && up.to, up && up.to < OPS.day(y, -7))}${item(bSrc + " purchases", t(bAt), bTo, bTo && bTo < OPS.day(y, -10))}${item("David's costings", t(S.docs.cfg__sync && S.docs.cfg__sync.at))}</div>`;
}
/* a person's day: on a shift if they clocked hours or were on the rota; the rest of their cost that day (salary on days off, Xero top-up) is "not on a shift" */
let RVX_M = null;
const onShift = (p) => (p.h || 0) > 0 || !!p.rs, shiftCost = (p) => ((p.h || 0) > 0 ? p.c - (p.top || 0) : 0);
function vLabour() {
  const mon = LWEEK || OPS.monday(OPS.yesterday()), days = OPS.days(mon, OPS.day(mon, 6)), cfg = OPS.plCfg(), up = S.docs.cfg__payroll, target = cfg.splh || 30, yd = OPS.yesterday();
  const D = days.map((d) => { if (d > yd) return { d, L: null, sales: 0, qty: 0, future: true }; const P = plDay(d); return { d, L: labourOn(d), sales: P.sales, qty: P.qty }; });
  const inDept = (p) => LDEPT === "All" || p.dept === LDEPT, ppl = (x) => ((x.L && x.L.people) || []).filter(inDept);
  D.forEach((x) => { const P = ppl(x); x.rota = P.some((p) => p.rs); x.onRota = P.filter((p) => p.rs).length; x.worked = P.filter((p) => p.h > 0).length;
    x.rh = P.reduce((t, p) => t + (p.rh || 0), 0); x.wh = P.reduce((t, p) => t + (p.h || 0), 0); x.cost = LDEPT === "All" ? (x.L ? x.L.total : 0) : (x.L && x.L.by[LDEPT]) || 0;
    x.shift = P.reduce((t, p) => t + shiftCost(p), 0); x.extra = x.cost - x.shift; });
  const week = D.reduce((t, x) => t + x.cost, 0), wsales = D.reduce((t, x) => t + x.sales, 0), wh = D.reduce((t, x) => t + x.wh, 0), wrh = D.reduce((t, x) => t + x.rh, 0), wshift = D.reduce((t, x) => t + x.shift, 0);
  const names = {}; D.forEach((x) => ppl(x).forEach((p) => { const k = p.n, r = names[k] || (names[k] = { n: p.n, dept: p.dept, pay: p.pay, days: {}, c: 0, sc: 0, h: 0, rh: 0, shifts: 0, u: "" }); r.days[x.d] = p; r.c += p.c; r.sc += shiftCost(p); r.h += p.h || 0; r.rh += p.rh || 0; if (onShift(p)) r.shifts++; if (p.u) r.u = p.u; }));
  const sortP = (a, b) => STAFF_DEPTS.indexOf(a.dept) - STAFF_DEPTS.indexOf(b.dept) || (a.pay === b.pay ? 0 : a.pay === "salaried" ? -1 : 1) || a.n.localeCompare(b.n);
  const list = Object.values(names).filter((r) => r.shifts > 0).sort(sortP), off = Object.values(names).filter((r) => r.shifts === 0 && r.c > 0.005).sort(sortP);
  const h1 = (v) => (Math.round(v * 10) / 10).toString(), badge = (t, cls) => `<span class="bdg ${cls}">${t}</span>`;
  const cell = (p, x) => { if (!p || !onShift(p)) return "";
    let b = ""; if (p.st === "No show") b = badge("No show", "bad");
    else if (x.rota && !p.rs && p.h > 0) b = badge("Not on rota", "warn");
    else if (p.rs && p.h > 0 && p.h - p.rh >= 0.5) b = badge("+" + h1(p.h - p.rh) + "h over rota", "warn");
    else if (p.rs && p.h > 0 && p.rh - p.h >= 0.5) b = badge(h1(p.rh - p.h) + "h short", "info");
    if (p.st && /late|early|no clock/i.test(p.st)) b += badge(esc(p.st), "info");
    if (p.u && /^Which|^Not in|^Paid under/.test(p.u)) b += badge(esc(p.u), /^Which/.test(p.u) ? "bad" : "warn");
    const sc = shiftCost(p);
    return `<div class="sc" title="${esc(p.how || "")}">${p.h > 0 ? `<div class="t">${p.shift && p.shift !== "clocked" ? esc(p.shift) : "clocked"}</div><div class="small">${h1(p.h)}h ${/^rota/.test(p.how || "") ? '<span class="muted">rota, no clock-in</span>' : "clocked"}</div>` : ""}${p.rs ? `<div class="small muted">Rota ${esc(p.rs)}${p.h > 0 ? "" : " · " + h1(p.rh) + "h"}</div>` : ""}${p.h > 0 ? `<b>${gbp(sc)}</b>` : ""}${b ? "<div>" + b + "</div>" : ""}</div>`; };
  const flagged = list.reduce((t, p) => t + Object.values(p.days).filter((q) => q.st === "No show").length, 0);
  const X = xpayFor(mon) || xpayFor(OPS.day(mon, 6));
  $("#app").innerHTML = `<h1>Staff cost</h1><p class="sub">F&B staff cost by department and by person, tied to Xero pay, with the rota for each day. People with no shift in a week aren't in the grid — their pay is in one line underneath, so the totals still add up.</p>
  ${freshStrip()}
  <style>.bdg{display:inline-block;font-size:11px;padding:1px 6px;border-radius:9px;margin-top:3px;font-weight:600}.bdg.bad{background:#fde2e1;color:#a4261d}.bdg.warn{background:#fdf0d5;color:#8a5a00}.bdg.info{background:#e6eef8;color:#2b4c7e}
   .sgrid{font-size:12.5px}.sgrid td,.sgrid th{padding:6px 7px}.sgrid td{vertical-align:top}.sgrid .sc{min-width:76px}.sgrid td:first-child{min-width:120px}.sgrid .sc .t{font-weight:600;font-size:12px}.sgrid td.wk{background:#f5f8fa}.sgrid tr.foot td{border-top:2px solid var(--line)}</style>
  ${S.docs.cfg__staffbook ? sbSections(mon) : ""}
  ${!S.docs.cfg__staffbook && up && up.checks ? (() => { const k = up.checks, grand = k.salaried + k.hourly + k.estimated; const live = OPS.days(up.from, up.to).reduce((t, d) => { const L = labourOn(d); return t + (L ? L.total : 0); }, 0);
   return `<div class="card"><h2>Totals: ${OPS.label(up.from)} to ${OPS.label(up.to)}</h2>
   <table style="margin-top:8px;max-width:680px"><tr><td>Salaried staff (full salary for the days employed)</td><td class="n"><b>${gbp(k.salaried)}</b></td></tr><tr><td>Hourly staff: clocked hours, or rota hours where nobody clocked in, × rate</td><td class="n"><b>${gbp(k.hourly)}</b></td></tr>
   <tr><td>Adjusted to what Xero paid each person (estimated from the last Xero pay run for months not in Xero yet)</td><td class="n"><b>${gbp(live / (1 + (cfg.onCostPct || 0)) - k.salaried - k.hourly)}</b></td></tr>
   ${(() => { const rf = S.docs.cfg__rotafile; if (!rf || !rf.deptJson) return ""; let D2 = []; try { D2 = JSON.parse(rf.deptJson); } catch (e) {} const ms = {}; D2.forEach(([d, k, r, b]) => { if (d < up.from || d > up.to) return; const m = d.slice(0, 7), x = ms[m] || (ms[m] = { file: 0, app: 0 }); x.file += k + r + b; const L = labourOn(d); x.app += L ? L.total : 0; });
     return Object.entries(ms).map(([m, x]) => `<tr><td class="muted small">Cross-check ${new Date(m + "-15").toLocaleDateString("en-GB", { month: "long" })}: the rota file's F&B cost (rota hours × rate, scaled hotel-wide to Xero) is ${gbp(x.file)}; this page has ${gbp(x.app)} from payroll salaries and each person's Xero pay</td><td class="n muted small">${x.app - x.file >= 0 ? "+" : ""}${gbp(x.app - x.file)}</td></tr>`).join(""); })()}
   <tr class="foot"><td><b>Staff cost used in the P&L</b>${cfg.onCostPct ? " (plus " + pct(cfg.onCostPct) + " on-costs)" : " (no on-costs added yet)"}</td><td class="n"><b>${gbp(live)}</b></td></tr></table>
   <p class="small" style="margin:8px 0 0">${up.dups === 0 ? "✓ " : ""}Each person is counted once a day: nicknames on the rota and in HosTIME (Stelios, Niven, Ash, "David - Head chef") are merged with their payroll name, split shifts are added together, and a clock-in replaces the rota shift rather than adding to it.${up.dups ? ` <b class="gp-bad">${up.dups} duplicate rows found — tell Claude.</b>` : ""}</p>
   ${(k.fix || []).length ? `<div class="note" style="margin-top:10px"><b>Rota names to fix</b> — first names only, and more than one person could be meant: ${k.fix.map((x) => `${esc(x.n)} (${esc(x.dept)}: ${x.could.map(esc).join(" or ")}?)`).join(", ")}. Put the full name on the rota and in HosTIME.</div>` : ""}
   ${k.unknown.length ? `<div class="note" style="margin-top:10px"><b>Clocked in but not in the payroll file</b>, costed at £${(k.unknown[0].rate || 12.71).toFixed(2)} an hour: ${k.unknown.map((x) => `${esc(x.n)} (${esc(x.dept)}, ${x.h}h)`).join(", ")}.</div>` : ""}</div>`; })() : ""}
  ${S.docs.cfg__staffbook ? "" : (() => { const plan = (up && up.plan) || {}, months = [...new Set([...Object.keys(plan), ...Object.keys(S.docs).filter((k) => k.startsWith("xpay__")).map((k) => k.slice(6))])].sort(); if (!months.length) return "";
    const m = RVX_M && months.includes(RVX_M) ? RVX_M : months.includes(mon.slice(0, 7)) ? mon.slice(0, 7) : months[months.length - 1], X = xpayFor(m + "-15"), P = plan[m] || {}, nm = (mm) => new Date(mm + "-15").toLocaleDateString("en-GB", { month: "long" });
    const sal = {}; Object.keys(S.docs).filter((k) => k.startsWith("labour__" + m)).forEach((k) => (S.docs[k].people || []).forEach((q) => { if (q.pay === "salaried") sal[q.n] = (sal[q.n] || 0) + q.c; }));
    const xa = {}; ((X && X.all) || []).forEach((p) => (xa[p.n] = p));
    const names = [...new Set([...Object.keys(P), ...Object.keys(xa), ...Object.keys(sal)])];
    const rows = names.map((n) => { const r = P[n] || {}, x = xa[n], isSal = (r.pay || (sal[n] ? "salaried" : "hourly")) === "salaried";
      return { n, dept: r.dept || (x && x.dept) || "", sal: isSal, shifts: r.shifts || 0, h: r.h || 0, ch: r.ch || 0, rota: isSal ? null : r.cost || 0, paid: isSal ? sal[n] || 0 : x ? x.paid : null, uses: isSal ? sal[n] || 0 : x ? x.paid : x === undefined ? null : 0, how: x ? (x.f != null ? "shifts × " + x.f.toFixed(2) : x.app ? "shifts + rest evenly" : "spread evenly") : "" }; })
      .sort((a, b) => (a.sal === b.sal ? 0 : a.sal ? 1 : -1) || STAFF_DEPTS.indexOf(a.dept) - STAFF_DEPTS.indexOf(b.dept) || Math.abs((b.paid || 0) - (b.rota || 0)) - Math.abs((a.paid || 0) - (a.rota || 0)));
    const hr = rows.filter((r) => !r.sal), sr = rows.filter((r) => r.sal), tRota = hr.reduce((t, r) => t + (r.rota || 0), 0), tPaid = hr.filter((r) => r.paid != null).reduce((t, r) => t + r.paid, 0), tRotaX = hr.filter((r) => r.paid != null).reduce((t, r) => t + (r.rota || 0), 0), notX = hr.filter((r) => r.paid == null && r.rota);
    const tr = (r) => `<tr><td>${esc(r.n)}</td><td>${esc(r.dept)}</td><td class="n">${r.shifts || "—"}</td><td class="n">${r.h ? (Math.round(r.h * 10) / 10) + "h" : "—"}</td><td class="n">${r.ch ? (Math.round(r.ch * 10) / 10) + "h" : "—"}</td>
      <td class="n">${r.sal ? '<span class="muted">salary</span>' : gbp(r.rota)}</td><td class="n"><b>${r.paid == null ? '<span class="muted">not in Xero</span>' : gbp(r.paid)}</b></td>
      <td class="n ${!r.sal && r.paid != null && Math.abs(r.paid - r.rota) > 100 ? "gp-warn" : ""}">${r.sal || r.paid == null ? "" : (r.paid - r.rota >= 0 ? "+" : "") + gbp(r.paid - r.rota)}</td><td class="small muted">${r.sal ? "contract salary" : r.how || "rota/clock × rate"}</td></tr>`;
    return `<div class="card"><div class="row"><h2 style="margin:0">Rota against Xero: ${nm(m)}${X && X.est ? " (estimate)" : ""}</h2><span class="sp"></span>${months.map((k) => `<button class="btn ${k === m ? "" : "ghost"} sm" onclick="RVX_M='${k}';vLabour()">${nm(k)}</button>`).join("")}<button class="btn ghost sm" onclick="const t=document.getElementById('rvx');t.hidden=!t.hidden">Each person</button></div>
     <div class="kpis" style="margin:12px 0 4px"><div class="kpi"><div class="l">Hourly staff on the rota</div><div class="v">${gbp(tRota)}</div><div class="d">${Math.round(hr.reduce((t, r) => t + r.h, 0)).toLocaleString("en-GB")} rota hours × each person's rate</div></div>
      <div class="kpi"><div class="l">${X && X.est ? "Estimated pay" : "Paid in Xero"}</div><div class="v">${gbp(tPaid)}</div><div class="d">${X && X.est ? "December's pay run isn't in Xero yet: each person's rota × their " + nm(X.srcM) + " factor" : "hourly F&B staff, from the pay bills" + (X && X.days < X.dim ? ` (for the ${X.days} days covered)` : "")}</div></div>
      <div class="kpi"><div class="l">Rota against pay</div><div class="v ${tPaid - tRotaX > 0 ? "gp-bad" : "gp-ok"}">${tPaid - tRotaX >= 0 ? "+" : ""}${gbp(tPaid - tRotaX)}</div><div class="d">${tRotaX ? pct((tPaid - tRotaX) / tRotaX) + (tPaid < tRotaX ? " less paid than rota'd: cut shifts, no-shows, rota changes" : " more paid than rota'd: extra shifts not on the rota") : ""}</div></div>
      <div class="kpi"><div class="l">Salaried</div><div class="v">${gbp(sr.reduce((t, r) => t + r.paid, 0))}</div><div class="d">${sr.length} people, contract salary for the days (Xero shows their net pay)</div></div></div>
     <p class="muted small">The P&L uses what Xero paid: each person's rota and clocked shifts are scaled to their pay, so the cost stays on the days they worked.${notX.length ? ` Not in the Xero pay bills, so costed at rota/clock × rate: ${notX.map((r) => esc(r.n)).join(", ")}.` : ""}</p>
     <div id="rvx" hidden style="margin-top:10px"><div class="scroll"><table><tr><th>Person</th><th>Dept</th><th class="n">Rota shifts</th><th class="n">Rota hours</th><th class="n">Clocked</th><th class="n">Rota cost</th><th class="n">${X && X.est ? "Est. pay" : "Paid (Xero)"}</th><th class="n">Paid − rota</th><th>P&L uses</th></tr>
      ${hr.map(tr).join("")}<tr class="foot"><td colspan="5"><b>Hourly</b></td><td class="n"><b>${gbp(tRota)}</b></td><td class="n"><b>${gbp(tPaid)}</b></td><td class="n"><b>${tPaid - tRotaX >= 0 ? "+" : ""}${gbp(tPaid - tRotaX)}</b></td><td></td></tr>
      <tr class="sec"><td colspan="9">Salaried</td></tr>${sr.map(tr).join("")}</table></div></div></div>`; })()}
  <div class="card"><div class="row"><h2 style="margin:0">Week of ${OPS.label(mon)}</h2><span class="sp"></span>${["Kitchen", "Restaurant", "Bar", "All"].map((k) => `<button class="btn ${LDEPT === k ? "" : "ghost"} sm" onclick="LDEPT='${k}';vLabour()">${k}</button>`).join("")}<button class="btn ghost sm" onclick="LWEEK=OPS.day('${mon}',-7);vLabour()">‹ Previous</button><button class="btn ghost sm" onclick="LWEEK=OPS.day('${mon}',7);vLabour()">Next ›</button></div>
   <p class="muted small" style="margin:6px 0 0">${D.some((x) => x.rota) ? "" : "No rota is saved for this week, so only clocked shifts are shown. "}Red = food & drink sales per hour worked below £${target}. ${flagged ? flagged + " no-show" + (flagged > 1 ? "s" : "") + " this week." : ""}</p>
   <div class="scroll" style="margin-top:10px"><table class="sgrid"><tr><th>Person</th>${D.map((x) => `<th class="n">${OPS.label(x.d)}</th>`).join("")}<th class="n">Week</th></tr>
   ${list.map((p) => `<tr><td><b>${esc(p.n)}</b><div class="muted small">${esc(p.dept)} · ${p.pay}</div></td>${D.map((x) => `<td class="n">${cell(p.days[x.d], x)}</td>`).join("")}<td class="n wk"><b>${gbp(p.c)}</b><div class="small">${p.shifts} shift${p.shifts === 1 ? "" : "s"} · ${h1(p.h)}h</div>${p.c - p.sc > 0.5 ? `<div class="small muted">${gbp(p.sc)} on shifts + ${gbp(p.c - p.sc)} ${p.pay === "salaried" ? "salary on other days" : "pay not in HosTIME"}</div>` : ""}</td></tr>`).join("") || `<tr><td colspan="9" class="muted">${up ? (D.every((x) => x.future || (x.L && x.L.src === "estimate")) ? "No staff files cover this week yet, so its cost is an estimate." : "Nobody in this department clocked in or was on the rota this week.") : "Upload the two files below to see each person."}</td></tr>`}
   ${off.length ? `<tr><td colspan="8" class="small"><b>Paid this week but no shift recorded</b> (${off.length}): ${off.map((r) => `${esc(r.n)} <span class="muted">${esc(r.dept)}</span> ${gbp(r.c)}`).join(" · ")}</td><td class="n wk"><b>${gbp(off.reduce((t, r) => t + r.c, 0))}</b></td></tr>` : ""}
   <tr class="foot"><td class="muted">People: rota / worked</td>${D.map((x) => `<td class="n">${x.future ? "" : (x.rota ? x.onRota + " / " : "") + x.worked}</td>`).join("")}<td class="n wk"></td></tr>
   <tr><td class="muted">Hours: rota / worked</td>${D.map((x) => `<td class="n">${x.future ? "" : (x.rota ? h1(x.rh) + " / " : "") + h1(x.wh)}</td>`).join("")}<td class="n wk">${wrh ? h1(wrh) + " / " : ""}${h1(wh)}</td></tr>
   <tr><td class="muted">Shift cost</td>${D.map((x) => `<td class="n">${x.L ? gbp(x.shift) : ""}</td>`).join("")}<td class="n wk">${gbp(wshift)}</td></tr>
   <tr><td class="muted">+ paid, not on a shift</td>${D.map((x) => `<td class="n muted">${x.L ? gbp(x.extra) : ""}</td>`).join("")}<td class="n wk muted">${gbp(week - wshift)}</td></tr>
   <tr><td><b>Staff cost${LDEPT === "All" ? "" : " — " + LDEPT}</b></td>${D.map((x) => `<td class="n"><b>${x.L ? gbp(x.cost) : x.future ? "" : "—"}</b>${x.L && /estimate/.test(x.L.src) ? `<div class="muted small">${x.L.src === "estimate" ? "estimate" : "part est."}</div>` : ""}</td>`).join("")}<td class="n wk"><b>${gbp(week)}</b></td></tr>
   <tr><td class="muted">Food & drink sales</td>${D.map((x) => `<td class="n muted">${x.sales ? gbp(x.sales) : ""}</td>`).join("")}<td class="n wk muted">${gbp(wsales)}</td></tr>
   <tr><td class="muted">Dishes sold</td>${D.map((x) => `<td class="n muted">${x.qty || ""}</td>`).join("")}<td class="n wk muted">${D.reduce((t, x) => t + (x.qty || 0), 0)}</td></tr>
   <tr><td class="muted">Sales per hour worked</td>${D.map((x) => `<td class="n ${x.wh && x.sales / x.wh < target ? "gp-bad" : ""}">${x.wh && x.sales ? gbp(x.sales / x.wh) : ""}</td>`).join("")}<td class="n wk"><b>${wh && wsales ? gbp(wsales / wh) : "—"}</b></td></tr>
   <tr><td class="muted">Staff % of sales</td>${D.map((x) => `<td class="n ${x.sales && x.cost / x.sales > 0.35 ? "gp-bad" : ""}">${x.sales && x.L ? pct(x.cost / x.sales) : ""}</td>`).join("")}<td class="n wk"><b>${wsales ? pct(week / wsales) : "—"}</b></td></tr></table></div>
   <p class="muted small" style="margin-top:8px">Salaried: the full salary is always counted (÷ 52 a week); with a full week of shifts it's split across those shifts, otherwise spread evenly over the week. Hourly: hours × rate, topped up to what Xero paid. Hover a shift to see where the figures came from.${cfg.onCostPct ? " Plus " + pct(cfg.onCostPct) + " on-costs." : " No on-costs (employer NI, pension, holiday) added yet — set them in P&L settings."}</p></div>
  <div class="card"><h2>Update from the staffing workbook</h2>
   <p class="muted small">The "Brandon Staffing & Occupancy" Excel: the rota by person, Xero pay by person and Xero pay by department. This is the most exact source — it replaces the HosTIME/payroll figures for its dates. Individual pay stays inside The Clarendon (management only); nothing from the file is published.</p>
   ${S.docs.cfg__staffbook ? `<p class="small">In use: <b>${esc(S.docs.cfg__staffbook.file)}</b>, ${OPS.label(S.docs.cfg__staffbook.from)} to ${OPS.label(S.docs.cfg__staffbook.to)} (uploaded ${new Date(S.docs.cfg__staffbook.at).toLocaleDateString("en-GB")}).</p>` : ""}
   <div class="f3"><div><label class="l">Staffing workbook (Excel)</label><input type="file" id="sbf" accept=".xlsx"></div><div><label class="l">HosTIME export (clock-ins) — optional</label><input type="file" id="sbh" accept=".csv"><div class="muted small">${S.docs.cfg__hostime ? `In use: ${esc(S.docs.cfg__hostime.file || "HosTIME")}, ${OPS.label(S.docs.cfg__hostime.from)} – ${OPS.label(S.docs.cfg__hostime.to)}. Leave empty to keep it.` : "Adds who actually clocked in, and when."}</div></div></div>
   <div class="row" style="margin-top:10px;gap:8px"><button class="btn gold" onclick="staffBookUpload()">Use these files</button><button class="btn" onclick="hostimeLive()">↻ Clock-ins from HosTIME (live)</button>${S.docs.cfg__hostime && S.docs.cfg__hostime.live ? `<span class="muted small">Last brought in ${new Date(S.docs.cfg__hostime.live.at).toLocaleString("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}, to ${OPS.label(S.docs.cfg__hostime.to)}</span>` : ""}</div>
   <p class="muted small" style="margin:6px 0 0">"Clock-ins from HosTIME" reads the clock-ins straight from HosTIME (your HosPRO login) for the days since the last export, then rebuilds the staff days from the workbook already uploaded — no need to export or upload again.</p></div>
  <div class="card"><h2>Update from HosTIME and payroll</h2>
   <p class="muted small">Choose the two exports and press the button. Uploading again replaces the earlier figures for those dates, so nothing is counted twice. Names, shifts, hours and cost are kept; bank details, NI numbers and addresses in the payroll file are never saved.</p>
   <div class="f3"><div><label class="l">HosTIME export (hours)</label><input type="file" id="pfH" accept=".csv"></div><div><label class="l">Staff costs export (pay)</label><input type="file" id="pfC" accept=".csv"></div><div><label class="l">Daily rota (Excel) — optional</label><input type="file" id="pfR" accept=".xlsx,.xls"></div></div>
   <p class="muted small" style="margin:8px 0 0">${S.docs.cfg__rotafile ? `Rota in use: <b>${esc(S.docs.cfg__rotafile.file || "rota file")}</b>, ${S.docs.cfg__rotafile.n} F&B shifts, ${OPS.label(S.docs.cfg__rotafile.from)} to ${OPS.label(S.docs.cfg__rotafile.to)} (uploaded ${new Date(S.docs.cfg__rotafile.at).toLocaleDateString("en-GB")}). Leave the rota box empty to keep using it.` : "The rota file fills in shifts where nobody clocked in, so hours and the cost of each day are complete."}</p>
   <div style="margin-top:12px"><button class="btn gold" onclick="payUpload()">Work out staff cost</button></div></div>`;
}

/* ═════════ GUESTLINE, BREAKFAST AND P&L ═════════ */
const GL = { BASE: "https://europe-west2-brandonhall-7bdef.cloudfunctions.net/", TK: "hosbiz_token" };
GL.token = () => { try { const t = localStorage.getItem(GL.TK); return t && (+t.split(".")[0]) * 1000 > Date.now() + 60000 ? t : null; } catch (e) { return null; } };
GL.get = async (path) => { const r = await fetch(GL.BASE + path, { headers: { Authorization: "Bearer " + GL.token() }, cache: "no-store" }); if (r.status === 401 || r.status === 403) { localStorage.removeItem(GL.TK); throw new Error("Sign-in expired — sign in again."); } return r.json(); };
const OUTLET = (c) => { c = String(c || ""); if (/^RES1BEV|^REST_BEV/.test(c)) return "Restaurant drinks"; if (/^RES1_BRK/.test(c)) return "Breakfast"; if (/^RES1_/.test(c)) return "Restaurant food"; if (/^BAR1BEV|^BAR_BER|^SOFT_BEV|^CORK|^BAR2_PCK/.test(c)) return "Bar drinks"; if (/^BAR1_/.test(c)) return "Bar food"; if (/^RS_BEV/.test(c)) return "Room service drinks"; if (/^RS_/.test(c)) return "Room service"; if (/^(FUN|CON)_|^BAR2/.test(c)) return "Events and functions"; if (/^AFT_TEA/.test(c)) return "Afternoon tea"; if (/^PKL_/.test(c)) return "Pack lunches"; return "Other"; };
const TILL = (c) => { c = String(c || ""); if (/^RS_/.test(c)) return "Room service"; if (/^(FUN|CON)_|^BAR2_/.test(c)) return "Functions"; if (/^(BAR1|BAR_|SOFT_|CORK)/.test(c)) return "Bar till"; if (/^(RES1|REST_|AFT_|PKL_)/.test(c)) return "Restaurant till"; return "Other"; };
/* meal for the overview chart and the P&L split: lunch / dinner come from the analysis code (RES1_LUN, BAR1_DIN …) */
const MEAL = (c) => { c = String(c || ""); if (/BRK/.test(c)) return "Breakfast"; if (/AFT_TEA/.test(c)) return "Afternoon tea"; if (/^RS_/.test(c)) return "Room service"; if (/_LUN\b|_LUN$/.test(c)) return "Lunch"; if (/_DIN\b|_DIN$/.test(c)) return "Dinner"; return "Other food"; };
const MEALS = ["Breakfast", "Lunch", "Dinner", "Afternoon tea", "Room service", "Other food"];
/* Guestline posts many bar drinks under the bar "food" codes (BAR1_DIN, BAR1_LUN), so drinks are spotted by name too.
   Anything matched to a dish is food; otherwise a drink name, or any BAR1_ item, counts as drinks. */
const DRINK = /\b(dbl|sgl|single|double|half|pint|bottle|glass|carafe|\d+ ?ml|wine|beer|lager|ale|ipa|stout|cider|guinness|peroni|moretti|heineken|neck oil|corona|asahi|madri|camden|aspall|smirnoff|absolut|grey goose|gordons?|tanqueray|bombay|hendricks|grouse|bells|jameson|jack daniels?|malibu|bacardi|captain morgan|kraken|baileys|disaronno|tia maria|whisk(e)?y|vodka|gin|rum|tequila|brandy|cognac|port|sherry|prosecco|champagne|cava|rose|ros[eé]|sauvignon|chardonnay|merlot|cabernet|pinot|rioja|malbec|shiraz|nyala|coke|pepsi|lemonade|tonic|soda|j2o|j20|juice|water|fever ?tree|fanta|sprite|tango|irn bru|red bull|melonade|cappuc+ino|latte|americano|espresso|flat white|mocha|macchiato|coffee|hot chocolate|mocktail|cocktail|spritz|aperol|pimms|shot|mixer|cordial|squash|crisp|nuts)\b/i;
const FOODW = /(\d+ for £\d+|\bfunction food\b)|\b(dinner|lunch|lighter lunch|meal|menu|kids|starters?|desserts?|mains?|tapas|sausage|mash|peppers|penne|pomodoro|mousse|tiramisu|tirimasu|ice ?cream|onion rings?|battered|fish|chips?|fries|burger|steak|chicken|pie|pudding|sauce|gravy|roast|salad|soup|sandwich|wrap|platter|nachos|risotto|pasta|curry|mussels|cheesecake|sundae|brownie|crumble|tart|cake|scampi|calamari|wings|ribs|bread|toast)\b/i;
const isDrink = (it, o, matched) => /drinks/.test(o) || (!matched && !/^AFT_/.test(it.c || "") && !FOODW.test(it.d || "") && (DRINK.test(it.d || "") || /^BAR1_/.test(it.c || "")));   // a till item matched to a dish is always food
const ALL_OUTLETS = ["Restaurant food", "Bar food", "Room service", "Afternoon tea", "Events and functions", "Pack lunches"];
const DISC = /discount|disc\b|% ?off|\bcomp\b|complimentary|staff (meal|disc)|promo|voucher|reduction|refund|void|allowance|adjust/i;
const norm = (s) => String(s || "").toLowerCase().replace(/[’']/g, "").replace(/&/g, " and ").replace(/[^a-z0-9]+/g, " ").replace(/\b(the|and|with|of|a|oz|10oz|8oz|4oz|homemade|chefs?)\b/g, " ").replace(/\s+/g, " ").trim();
function itemMap() { return (S.docs["cfg__itemmap"] || { map: {} }).map; }
function matchDish(name) {
  const k = norm(name), m = itemMap(); if (m[k] !== undefined && (m[k] === "__ignore" || S.dishes[m[k]])) return m[k] === "__ignore" ? null : m[k];   // a match to a dish that has since been deleted falls back to matching by name
  if (!matchDish._c) { matchDish._c = Object.values(S.dishes).map((d) => ({ id: d.id, n: norm(d.name), w: new Set(norm(d.name).split(" ").filter(Boolean)) })); setTimeout(() => (matchDish._c = null), 2000); }
  const W = new Set(k.split(" ").filter(Boolean)); let best = null, bs = 0;
  for (const d of matchDish._c) { if (d.n === k) return d.id; const inter = [...W].filter((w) => d.w.has(w)).length, sc = inter / Math.max(1, Math.min(W.size, d.w.size)); const s2 = d.n.includes(k) || k.includes(d.n) ? 0.9 : sc; if (s2 > bs) { bs = s2; best = d.id; } }
  return bs >= 0.67 ? best : null;
}

/* nearest dish for a till item that isn't matched: most words in common, ignoring small words */
function nearestDish(name) {
  const stop = new Set(["the", "and", "with", "of", "a", "on", "in", "add", "side", "extra", "large", "small", "x"]), W = norm(name).split(" ").filter((w) => w.length > 2 && !stop.has(w)); if (!W.length) return null;
  let best = null, bs = 0; Object.values(S.dishes).forEach((d) => { const D = new Set(norm(d.name).split(" ").filter((w) => w.length > 2 && !stop.has(w))); if (!D.size) return;
    const hit = W.filter((w) => D.has(w) || [...D].some((x) => (x.length > 4 && w.length > 4 && (x.startsWith(w.slice(0, 5)) || w.startsWith(x.slice(0, 5)))))).length, sc = hit / Math.max(W.length, D.size); if (sc > bs) { bs = sc; best = d; } });
  return best && bs >= 0.34 ? { id: best.id, name: best.name, score: bs } : null;
}
async function plAlignAll() { const L = (window._tc && window._tc.unm) || [], m = S.docs["cfg__itemmap"] || { map: {} }; let n = 0, h = 0;
  L.forEach((t) => { const nd = nearestDish(t.name); if (nd && nd.score >= 0.5) { m.map[norm(t.name)] = nd.id; n++; } else { m.map[norm(t.name)] = "__ignore"; h++; } });
  await OPS.put("cfg__itemmap", m); toast(`${n} matched to the nearest dish, ${h} hidden as not a dish on the menus`); render(); }
async function plUnhide() { const m = S.docs["cfg__itemmap"] || { map: {} }; Object.keys(m.map).forEach((k) => { if (m.map[k] === "__ignore") delete m.map[k]; }); await OPS.put("cfg__itemmap", m); toast("Hidden till items are back in the list"); render(); }

/* ── breakfast: covers × price, covers × cost of the average cover ── */
function bkCfg() { return Object.assign({ incl: 8.70, walk: 12.50, incVat: true, dish: "d-bk-cover", src: "prices" }, S.settings.bk || {}); }
function bkCoverCost() { const c = bkCfg(), d = S.dishes[c.dish]; return d ? dishCost(d) : 0; }
const bkNet = (p) => (bkCfg().incVat ? p / (1 + S.settings.vat) : p);
function bkDay(date) {
  const doc = S.docs["sales__" + date], c = bkCfg(), e = (doc && doc.bkEdit) || {}, bk = doc && Array.isArray(doc.bk) ? doc.bk : null;
  let incl = e.incl != null ? e.incl : bk ? +bk[0] || 0 : null, walk = e.walk != null ? e.walk : bk ? +bk[2] || 0 : null, from = e.incl != null || e.walk != null ? "typed" : bk ? "Guestline" : null;
  if (incl == null && walk == null && doc) { const q = (doc.items || []).filter((it) => /BRK/.test(it.c) && (+it.n || 0) > 0).reduce((t, it) => t + (+it.q || 0), 0); if (q) { incl = 0; walk = q; from = "till items"; } }
  if (incl == null && walk == null) return { date, have: false, incl: 0, walk: 0, covers: 0, net: 0, cost: 0, from: null };
  incl = incl || 0; walk = walk || 0;
  let net = c.src === "guestline" && bk && e.incl == null && e.walk == null ? (+bk[1] || 0) + (+bk[3] || 0) : bkNet(incl * c.incl) + bkNet(walk * c.walk);
  const inclNet = c.src === "guestline" && bk ? +bk[1] || 0 : bkNet(incl * c.incl), walkNet = net - inclNet;
  return { date, have: true, incl, walk, covers: incl + walk, net, inclNet, walkNet, cost: (incl + walk) * bkCoverCost(), from };
}

/* ── one day of the P&L ── */
/* ═════════ FOOD COST MODE: menu costing (theoretical) or actual purchases from Xero ═════════ */
const MODE = () => { try { return localStorage.getItem("cl_mode") === "actual" ? "actual" : "menu"; } catch (e) { return "menu"; } };
function setMode(m, redraw) { try { localStorage.setItem("cl_mode", m); } catch (e) {} (window[redraw] || render)(); }
function modeBar(redraw) { const m = MODE(), has = Object.keys(S.docs).some((k) => k.startsWith("buy__"));
  return `<div class="row" style="gap:6px;margin-bottom:10px"><span class="small muted" style="margin-right:4px">Food & drink cost from</span><button class="btn ${m === "menu" ? "" : "ghost"} sm" onclick="setMode('menu','${redraw}')">Menu costing</button><button class="btn ${m === "actual" ? "" : "ghost"} sm" onclick="setMode('actual','${redraw}')">Actual purchases (Xero)</button>${m === "actual" && !has ? '<span class="small" style="color:var(--bad);font-weight:700">No purchases uploaded yet — see Food purchases</span>' : ""}</div>`; }
/* purchases: buy__YYYY-MM { month, lines:[{id,d,sup,desc,ref,net,cat}] } — cat Food | Drinks | Non-food */
function buyIndex() { const ks = Object.keys(S.docs).filter((k) => k.startsWith("buy__")), key = ks.map((k) => k + (S.docs[k].at || 0) + (S.docs[k].lines || []).length).join("|");
  if (buyIndex._k === key) return buyIndex._v; const by = { Food: {}, Drinks: {} }; ks.forEach((k) => (S.docs[k].lines || []).forEach((l) => { if (by[l.cat]) by[l.cat][l.d] = (by[l.cat][l.d] || 0) + (+l.net || 0); }));
  let last = ""; ks.forEach((k) => (S.docs[k].lines || []).forEach((l) => { if (l.d > last) last = l.d; })); by._last = last || null; buyIndex._k = key; buyIndex._v = by; return by; }
const buyOn = (d, cat) => buyIndex()[cat || "Food"][d] || 0;
const MAINS = /^(mains|from the grill|the sunday roast|sundays only|main)/i;   // a main course = one cover
function plDay(date) {
  const cfg = OPS.plCfg(), S_ = S.docs["sales__" + date], out = { date, have: !!S_, qty: 0, net: 0, disc: 0, food: 0, foodKnown: 0, unmatchedNet: 0, drinks: 0, drinkQty: 0, drinkLines: {}, drinkTills: {}, lines: [], tills: {}, meals: {}, mealDrinks: {} };
  MEALS.forEach((m) => (out.meals[m] = { net: 0, cost: 0, q: 0, mains: 0, mainsKnown: true }));
  out.adj = []; const tillNet = {}; if (S_) (S_.items || []).forEach((it) => (tillNet[it.c] = (tillNet[it.c] || 0) + (+it.n || 0)));
  Object.entries(tillNet).forEach(([c, v]) => { if (v < -0.005) out.adj.push({ c, till: TILL(c), n: v }); });
  if (S_) (S_.items || []).forEach((it) => {
    const o = OUTLET(it.c), n = +it.n || 0, q = +it.q || 0;
    if (tillNet[it.c] < -0.005) return;                              // the till is below zero for the day: a hand-posted correction of another day (e.g. a function charge reversed) — left out and shown as an adjustment
    if (/^FUN_?BEV/.test(it.c || "") && !cfg.drinkEvents) return;    // function-room drinks (tea, coffee, bar packages) are events, not the restaurant and bar
    if (o === "Breakfast") return;                                   // breakfast is counted by covers, below
    const id0 = /drinks/.test(o) ? null : matchDish(it.d);
    if (isDrink(it, o, !!id0)) { if (n > 0 && !DISC.test(it.d || "") && (o !== "Events and functions" || cfg.drinkEvents)) { const k = String(it.d || "?").trim(), t = TILL(it.c), x = out.drinkLines[k] || (out.drinkLines[k] = { q: 0, n: 0 });
        out.drinks += n; out.drinkQty += q; x.q += q; x.n += n; out.drinkTills[t] = (out.drinkTills[t] || 0) + n; out.mealDrinks[MEAL(it.c)] = (out.mealDrinks[MEAL(it.c)] || 0) + n; } return; }
    if (!cfg.outlets.includes(o) && !(MODE() === "actual" && o === "Events and functions")) return;   // actual purchases also feed events, so their food sales count too
    if (n < 0 || DISC.test(it.d || "")) { out.disc += n; out.net += n; return; }
    const id = id0; const c = id && S.dishes[id] ? dishCost(S.dishes[id]) * q : null;
    const cost = c != null ? c : n * (cfg.unmatchedPct || 0), meal = out.meals[MEAL(it.c)];
    out.qty += q; out.net += n; out.tills[TILL(it.c)] = (out.tills[TILL(it.c)] || 0) + n; meal.net += n; meal.cost += cost; meal.q += q; if (id && S.dishes[id]) { meal.known = (meal.known || 0) + n; if (MAINS.test(S.dishes[id].section || "")) meal.mains += q; }
    if (c != null) { out.food += c; out.foodKnown += n; } else { out.unmatchedNet += n; out.food += cost; }
    out.lines.push({ d: it.d, c: it.c, o, q, n, id, cost: c });
  });
  out.bk = bkDay(date);
  if (cfg.breakfast !== false && out.bk.have) { out.net += out.bk.net; out.food += out.bk.cost; out.meals.Breakfast = { net: out.bk.net, cost: out.bk.cost, q: out.bk.covers }; out.have = true; }
  out.staffFood = staffFoodOn(date); const L = labourOn(date); out.labour = L ? L.total : 0; out.labourSet = !!L; out.labourSrc = L ? L.src : null;
  out.menuFood = out.food + out.staffFood;
  const lastBuy = buyIndex()._last; out.costEst = MODE() === "actual" && (!lastBuy || date > lastBuy);
  if (MODE() === "actual" && !out.costEst) { out.food = buyOn(date); out.staffFood = 0; }   // after the last Xero bill the day keeps its menu costing, so it doesn't show £0 food cost   // staff food and breakfast food are inside the purchases
  /* drinks: sales from the tills; cost from Xero drinks purchases (actual) or a % of sales until the stocktake gives cost per pour */
  if (cfg.drinksOn === false) { out.drinks = 0; out.drinkQty = 0; out.drinkLines = {}; out.drinkTills = {}; }
  out.drinkCost = cfg.drinksOn === false ? 0 : MODE() === "actual" && !out.costEst ? buyOn(date, "Drinks") : out.drinks * (cfg.drinkPct == null ? 0.3 : cfg.drinkPct);
  out.sales = out.net + out.drinks; out.dgp = out.drinks - out.drinkCost;
  out.util = utilDay(date); out.gp = out.net - out.food; out.profit = out.gp + out.dgp - out.staffFood - out.labour - out.util; return out;
}
/* utilities (gas, electricity, water): the monthly bill x F&B's share, spread evenly over the days of the month */
function utilDay(date) { const c = OPS.plCfg(); if (c.utilOn === false) return 0; const m = date.slice(0, 7), dim = new Date(Date.UTC(+m.slice(0, 4), +m.slice(5, 7), 0)).getUTCDate();
  return ((c.utilMonth == null ? 30000 : c.utilMonth) * (c.utilShare == null ? 0.3 : c.utilShare)) / dim; }
function plSum(D) {
  const sum = (k) => D.reduce((t, x) => t + (x[k] || 0), 0), meals = {};
  MEALS.forEach((m) => (meals[m] = D.reduce((t, x) => ({ net: t.net + x.meals[m].net, cost: t.cost + x.meals[m].cost, q: t.q + x.meals[m].q }), { net: 0, cost: 0, q: 0 })));
  const net = sum("net"), food = sum("food"), sf = sum("staffFood"), lab = sum("labour"), util = sum("util"), drinks = sum("drinks"), dcost = sum("drinkCost");
  const dl = {}, dt = {}; D.forEach((x) => { Object.entries(x.drinkLines || {}).forEach(([k, v]) => { const r = dl[k] || (dl[k] = { q: 0, n: 0 }); r.q += v.q; r.n += v.n; }); Object.entries(x.drinkTills || {}).forEach(([k, v]) => (dt[k] = (dt[k] || 0) + v)); });
  return { menuFood: sum("menuFood"), net, food, sf, lab, gp: net - food, util, dcost, dgp: drinks - dcost, sales: net + drinks, drinkQty: sum("drinkQty"), drinkLines: dl, drinkTills: dt, profit: net - food + drinks - dcost - sf - lab - util, qty: sum("qty"), um: sum("unmatchedNet"), disc: sum("disc"), drinks: sum("drinks"), meals,
    bk: D.reduce((t, x) => ({ incl: t.incl + x.bk.incl, walk: t.walk + x.bk.walk, net: t.net + x.bk.net, cost: t.cost + x.bk.cost }), { incl: 0, walk: 0, net: 0, cost: 0 }) };
}

/* ── period picker shared by Overview, Breakfast and P&L ── */
let PL = { from: null, to: null };
function periodBar(redraw) {
  const y = OPS.yesterday(); PL.from = PL.from || "2026-11-01"; PL.to = PL.to || y;
  const days = OPS.days(PL.from, PL.to), missing = days.filter((d) => d <= y && !(S.docs["sales__" + d] && (S.docs["sales__" + d].v || 1) >= 2));
  const imp = days.filter((d) => S.docs["sales__" + d]).length, lr = S.docs.cfg__importlog;
  /* first visit this session with days missing: fetch them straight away, no button needed */
  if (missing.length && !sessionStorage.getItem("cl_auto")) { sessionStorage.setItem("cl_auto", "1"); setTimeout(plRefresh, 300); }
  return `<div class="card noprint period">${modeBar(redraw)}<div class="row">${[["Yesterday", y, y], ["Last 7 days", OPS.day(y, -6), y], ["Last 30 days", OPS.day(y, -29), y], ["This month", y.slice(0, 8) + "01", y], ["Since 1 Nov", "2026-11-01", y]].map(([l, a, b]) => `<button class="btn ${PL.from === a && PL.to === b ? "" : "ghost"} sm" onclick="PL.from='${a}';PL.to='${b}';${redraw}()">${l}</button>`).join("")}
   <span class="row" style="gap:6px"><input class="in" type="date" style="width:150px" value="${PL.from}" onchange="PL.from=this.value;${redraw}()"> to <input class="in" type="date" style="width:150px" value="${PL.to}" onchange="PL.to=this.value;${redraw}()"></span>
   <span class="sp"></span><button class="btn gold sm" onclick="plRefresh()">↻ Refresh sales</button></div>
   <p class="muted small" style="margin:8px 0 0" id="plmsg">${imp} of ${days.length} days in.${missing.length ? " Waiting: " + missing.slice(0, 5).map(OPS.label).join(", ") + (missing.length > 5 ? "…" : "") + "." : ""} Sales, breakfasts and rota staff cost come in from Guestline automatically every morning${lr ? " · last update " + new Date(lr.lastRun).toLocaleString("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }) : ""}.</p></div>`;
}
/* one button, no sign-in: asks the HosPRO cloud function to fetch any missing days now, then reloads */
async function plRefresh() {
  const m = $("#plmsg") || $("#plmsg-x"); if (m) m.textContent = "Fetching the latest from Guestline… this can take a minute or two the first time."; else toast("Fetching the latest from Guestline…");
  try { const r = await fetch(GL.BASE + "clarendonRunNow", { method: "POST" }); const j = await r.json().catch(() => ({}));
    if (!j.ok) throw new Error(j.error || "Not available yet");
    toast(j.sales ? `Updated ${j.sales} day${j.sales === 1 ? "" : "s"}` : "Already up to date"); setTimeout(() => location.reload(), 600); }
  catch (e) { if (m) m.textContent = "Couldn't refresh: " + e.message + ". The daily import still runs every morning."; }
}

function unmatchedSold() {
  const cfg = OPS.plCfg(), t = {};
  Object.keys(S.docs).filter((k) => k.startsWith("sales__")).forEach((k) => (S.docs[k].items || []).forEach((it) => { const o = OUTLET(it.c), n = +it.n || 0; if (o === "Breakfast" || !cfg.outlets.includes(o) || n <= 0 || DISC.test(it.d || "")) return;
    const id = matchDish(it.d); if (id || isDrink(it, o, false)) return; const x = t[it.d] || (t[it.d] = { name: it.d, q: 0, n: 0 }); x.q += +it.q || 0; x.n += n; }));
  return Object.values(t).sort((a, b) => b.n - a.n);
}
function toCost() {
  /* dishes on a menu that David hasn't ticked, or that cost nothing yet */
  const onMenu = new Set(); Object.values(S.menus).forEach((m) => (m.items || []).forEach((it) => onMenu.add(it.dish)));
  return Object.values(S.dishes).filter((d) => (onMenu.has(d.id) || d.staff) && (!d.checked || !(dishCost(d) > 0))).map((d) => ({ d, menus: Object.values(S.menus).filter((m) => (m.items || []).some((it) => it.dish === d.id)).map((m) => m.name), cost: dishCost(d) }))
    .sort((a, b) => a.d.name.localeCompare(b.d.name));
}
/* who worked a day: rota shift, what HosTIME shows they clocked, the hours used and the cost */
function dayPeople(ppl, date) {
  const h1 = (v) => Math.round(v * 10) / 10, bd = (t, c) => `<span class="bdg ${c}" style="display:inline-block;font-size:11px;padding:1px 6px;border-radius:9px;font-weight:600;margin-left:4px;background:${c === "bad" ? "#fde2e1;color:#a4261d" : c === "warn" ? "#fdf0d5;color:#8a5a00" : "#e6eef8;color:#2b4c7e"}">${t}</span>`;
  const anyClock = ppl.some((p) => p.ch != null) || (typeof clockFor === "function" && date && ppl.some((p) => clockFor(p.n, date)));
  return `<table class="small"><tr><th>Person</th><th>Team</th><th>Rota</th><th>Clocked in HosTIME</th><th class="n">Hours used</th><th class="n">Cost</th><th></th></tr>${ppl.map((p) => {
    const rota = p.rs ? `${esc(p.rs)} <span class="muted">(${h1(p.rh || 0)}h)</span>` : '<span class="muted">not on the rota</span>';
    if (!(p.ch > 0) && typeof clockFor === "function" && date) { const c = clockFor(p.n, date); if (c && (c.h > 0 || c.clk)) { p = { ...p, ch: c.h, shift: c.clk, st: c.h > 0 ? "" : c.st || "No clock-out" }; } }
    const clk = p.ch > 0 ? `<b>${esc(p.shift || "")}</b> · ${h1(p.ch)}h` : p.st === "No clock-out" && p.shift ? `<b>${esc(p.shift)}</b> <span class="muted">no clock-out</span>` : p.st === "No show" || p.st === "No clock-in" ? '<span style="color:#a4261d">no clock-in</span>' : /^rota/.test(p.how || "") || !p.rs ? `<span class="muted">${/doesn't use/.test(p.how || "") ? "doesn't clock in" : /before HosTIME/.test(p.how || "") ? "before HosTIME" : "—"}</span>` : '<span class="muted">—</span>';
    let b = ""; if (p.st === "No show" || p.st === "No clock-in") b += bd(p.st, "bad"); else if (p.st) b += bd(esc(p.st), /no clock-out/i.test(p.st) ? "warn" : "info");
    if (p.ch > 0 && !p.rs) b += bd("Not on rota", "warn"); else if (p.ch > 0 && p.rs && p.ch - (p.rh || 0) >= 0.5) b += bd("+" + h1(p.ch - p.rh) + "h over rota", "warn"); else if (p.ch > 0 && p.rs && (p.rh || 0) - p.ch >= 0.5) b += bd(h1(p.rh - p.ch) + "h short", "info");
    if (p.u && /Paid under/.test(p.u)) b += bd(esc(p.u), "warn");
    return `<tr title="${esc(p.how || "")}"><td>${esc(p.n)}</td><td class="muted">${esc(p.dept)} · ${p.pay}</td><td>${rota}</td><td>${clk}</td><td class="n">${p.h ? h1(p.h) + "h" : "—"}</td><td class="n"><b>${gbp(p.c)}</b></td><td>${b}</td></tr>`; }).join("")}</table>${anyClock ? "" : '<p class="muted small" style="margin:6px 0 0">No HosTIME clock-ins for this day yet — on Staff cost, press “Clock-ins from HosTIME (live)” to bring them in.</p>'}`;
}
function vPL() {
  const bar = periodBar("vPL");
  const D = OPS.days(PL.from, PL.to).map(plDay), T = plSum(D), { net, food, sf, lab, util, gp, profit, qty, um, drinks, dcost, sales } = T, gross = net * (1 + S.settings.vat), cfg = OPS.plCfg();
  const P = (v) => (net ? pct(v / net) : "—"), labS = (x) => (/estimate/.test(x.labourSrc || "") ? ' <span class="muted small">est.</span>' : "");
  const top = {}; D.forEach((x) => x.lines.forEach((l) => { const k = l.id || "?" + l.d; const t = top[k] || (top[k] = { name: l.id ? S.dishes[l.id].name : l.d, id: l.id, q: 0, n: 0, cost: 0, known: !!l.id }); t.q += l.q; t.n += l.n; t.cost += l.cost || 0; }));
  const ignored = (t) => itemMap()[norm(t.name)] === "__ignore", allD = Object.values(top).sort((a, b) => b.n - a.n), dishes = allD.filter((t) => t.known), offMenu = allD.filter((t) => !t.known), unm = offMenu.filter((t) => !ignored(t)), hid = offMenu.filter(ignored), tills = {}; D.forEach((x) => Object.entries(x.tills).forEach(([k, v]) => (tills[k] = (tills[k] || 0) + v)));
  if (T.bk.net) tills["Breakfast (covers)"] = T.bk.net;
  const weeks = {}; D.forEach((x) => { const w = OPS.monday(x.date); (weeks[w] = weeks[w] || []).push(x); });
  const est = D.filter((x) => /estimate/.test(x.labourSrc || "")).length, rotaDays = D.filter((x) => /payroll/.test(x.labourSrc || "")).length, tc = toCost();
  const row = (lab1, x, bold) => { const g = x.net - x.food, pr = g + x.drinks - x.dcost - x.sf - x.lab - x.util; const B = (v) => (bold ? `<b>${v}</b>` : v);
    return `<tr><td>${lab1}</td><td class="n">${B(gbp(x.net))}</td><td class="n">${B(gbp(x.food))}</td><td class="n ${gpClass(x.net ? g / x.net : null)}">${x.net ? pct(g / x.net) : "—"}</td><td class="n">${B(gbp(x.drinks))}</td><td class="n">${B(gbp(x.dcost))}</td><td class="n">${B(gbp(x.sf))}</td><td class="n">${B(gbp(x.lab))}${x.estN ? ' <span class="muted small">' + x.estN + " est.</span>" : ""}</td><td class="n">${B(gbp(x.util))}</td><td class="n">${B(gbp(pr))}</td><td class="n">${x.net + x.drinks ? pct(pr / (x.net + x.drinks)) : "—"}</td></tr>`; };
  const sumOf = (arr) => ({ net: arr.reduce((t, x) => t + x.net, 0), food: arr.reduce((t, x) => t + x.food, 0), sf: arr.reduce((t, x) => t + x.staffFood, 0), lab: arr.reduce((t, x) => t + x.labour, 0), drinks: arr.reduce((t, x) => t + (x.drinks || 0), 0), dcost: arr.reduce((t, x) => t + (x.drinkCost || 0), 0), util: arr.reduce((t, x) => t + (x.util || 0), 0), estN: arr.filter((x) => /estimate/.test(x.labourSrc || "")).length });
  const head = '<tr><th></th><th class="n">Food sales</th><th class="n">Food cost</th><th class="n">Food GP %</th><th class="n">Drinks sales</th><th class="n">Drinks cost</th><th class="n">Staff meals</th><th class="n">Staff cost</th><th class="n">Utilities</th><th class="n">Profit</th><th class="n">% of sales</th></tr>';
  $("#app").innerHTML = `<div class="row"><h1>P&L</h1><span class="sp"></span><button class="btn ghost sm noprint" onclick="print()">🖨 Print</button><button class="btn ghost sm noprint" onclick="plSettings()">Settings</button></div>
  <p class="sub">Food and drinks: food sales from Guestline against ${MODE() === "actual" ? "actual food purchases from Xero" : "the cost of each dish"}, plus breakfast covers; drinks sales against ${MODE() === "actual" ? "drinks bought (Xero bar costs)" : (cfg.drinksOn === false ? "nothing — drinks are switched off" : pct(cfg.drinkPct == null ? 0.3 : cfg.drinkPct) + " of drinks sales until the stocktake gives a cost per pour")}; less staff meals, Kitchen, Restaurant and Bar staff, and F&B's share of utilities. Net of VAT unless marked gross.</p>${freshStrip()}${bar}
  <div class="kpis"><div class="kpi go" onclick="goKpi('','pl-dish')"><div class="l">Dishes sold</div><div class="v">${Math.round(qty).toLocaleString("en-GB")}</div><div class="d">+ ${Math.round(T.bk.incl + T.bk.walk).toLocaleString("en-GB")} breakfasts</div></div>
   <div class="kpi go" onclick="goKpi('','pl-tills')"><div class="l">Food & drink sales</div><div class="v">${gbp(sales)}</div><div class="d">food ${gbp(net)} · drinks ${gbp(drinks)}</div></div>
   <div class="kpi go" onclick="goKpi('','pl-meal')"><div class="l">Food sales</div><div class="v">${gbp(net)}</div><div class="d">${gbp(gross)} gross inc VAT</div></div>
   <div class="kpi go" onclick="${MODE() === 'actual' ? "goKpi('buy')" : "goKpi('','pl-dish')"}"><div class="l">Food cost${MODE() === "actual" ? " (actual)" : ""}</div><div class="v">${gbp(food)}</div><div class="d">${P(food)} of sales${MODE() === "actual" ? " · menu costing " + P(T.menuFood) : ""}</div></div>
   <div class="kpi go" onclick="goKpi('','pl-dish')"><div class="l">Gross profit</div><div class="v ${gpClass(net ? gp / net : null)}">${gbp(gp)}</div><div class="d">GP ${P(gp)} · target ${pct(S.settings.target)}</div></div>
   <div class="kpi go" onclick="goKpi('drinks')"><div class="l">Drinks sales</div><div class="v">${gbp(drinks)}</div><div class="d">${Math.round(T.drinkQty).toLocaleString("en-GB")} sold · cost ${gbp(dcost)} · GP ${drinks ? pct((drinks - dcost) / drinks) : "—"}</div></div>
   <div class="kpi go" onclick="goKpi('staffmenu')"><div class="l">Staff meals</div><div class="v">${gbp(sf)}</div><div class="d">${P(sf)} of sales</div></div>
   <div class="kpi go" onclick="goKpi('labour')"><div class="l">Staff cost</div><div class="v">${gbp(lab)}</div><div class="d">${sales ? pct(lab / sales) : "—"} of food & drink sales · ${rotaDays} days from payroll${est ? " · " + est + " part or fully estimated" : ""}</div></div>
   <div class="kpi go" onclick="plSettings()"><div class="l">Utilities (F&B share)</div><div class="v">${gbp(util)}</div><div class="d">${cfg.utilOn === false ? "switched off" : pct(cfg.utilShare == null ? 0.3 : cfg.utilShare) + " of " + gbp(cfg.utilMonth == null ? 30000 : cfg.utilMonth) + " a month · " + P(util) + " of sales"}</div></div>
   <div class="kpi go" onclick="goKpi('','pl-days')"><div class="l">Profit</div><div class="v ${profit >= 0 ? "gp-ok" : "gp-bad"}">${gbp(profit)}</div><div class="d">${sales ? pct(profit / sales) : "—"} of food & drink sales</div></div></div>
  <div class="card"><div class="row"><h2 style="margin:0">Every day: sales, costs and profit</h2><span class="sp"></span><button class="btn ghost sm noprint" onclick="nav('busy')">Busy days analysis ›</button></div><div id="pltl" style="margin-top:6px"></div></div>
  ${MODE() === "actual" ? `<div class="note" style="margin-bottom:14px"><b>Food cost here is what was actually bought (food invoices in Xero, by invoice date).</b> Staff meals and breakfast food are inside those purchases, so they aren't added again; events and functions food sales are included because their food comes off the same invoices. Purchases are lumpy day to day — read it by week or month.<br>Menu costing says food should have cost <b>${gbp(T.menuFood)}</b> (${P(T.menuFood)}); actual purchases were <b>${gbp(food)}</b> (${P(food)}). The difference of <b>${gbp(food - T.menuFood)}</b> is waste, portion sizes, price changes, stock on the shelves and anything not costed yet.</div>` : ""}
  ${(() => { const A = D.flatMap((x) => (x.adj || []).map((a) => ({ ...a, d: x.date }))); return A.length ? `<div class="note" style="margin-bottom:14px"><b>Adjustments left out (${A.length}):</b> ${A.map((a) => `${OPS.label(a.d)} ${esc(a.till)} ${gbp(a.n)}`).join(" · ")}. On these days a till came to less than nothing because of a hand-posted correction in Guestline (for example a function charge reversed after being posted to the wrong day). Counting it would make the day look like negative sales, so that till is left out for that day only.</div>` : ""; })()}
  ${um > 0 ? `<div class="note" style="margin-bottom:14px">${gbp(um)} of sales (${P(um)}) are till items not yet matched to a dish, so their cost is estimated at ${pct(cfg.unmatchedPct)} of their sales. Match them in "Still to cost" below.</div>` : ""}
  ${est ? `<div class="note" style="margin-bottom:14px">Staff cost for ${est} day${est === 1 ? "" : "s"} is partly or fully estimated: December's hourly pay is estimated from November's Xero pay until December's pay run is in Xero, and any days after the last staff upload use the same-weekday average.</div>` : ""}
  <div class="card" id="pl-week"><h2>By week</h2><div class="scroll"><table>${head.replace("<th></th>", "<th>Week of</th>")}
   ${Object.entries(weeks).map(([w, arr]) => row(OPS.label(w) + (arr.length < 7 ? ` <span class="muted small">(${arr.length} day${arr.length === 1 ? "" : "s"})</span>` : ""), sumOf(arr))).join("")}${row("<b>Total</b>", sumOf(D), true)}</table></div></div>
  <div class="card" id="pl-meal"><h2>By meal</h2><div class="scroll"><table><tr><th>Meal</th><th class="n">Covers / sold</th><th class="n">Sales</th><th class="n">Food cost</th><th class="n">GP</th><th class="n">GP %</th><th class="n">% of sales</th></tr>
   ${MEALS.filter((m) => T.meals[m].net || T.meals[m].q).map((m) => { const x = T.meals[m]; return `<tr><td><span class="dot" style="background:${MEAL_COL[m]}"></span>${m}${m === "Breakfast" ? ` <span class="muted small">${Math.round(T.bk.incl)} inclusive · ${Math.round(T.bk.walk)} walk-in</span>` : ""}</td><td class="n">${Math.round(x.q)}</td><td class="n">${gbp(x.net)}</td><td class="n">${gbp(x.cost)}</td><td class="n">${gbp(x.net - x.cost)}</td><td class="n ${gpClass(x.net ? (x.net - x.cost) / x.net : null)}">${x.net ? pct((x.net - x.cost) / x.net) : "—"}</td><td class="n">${P(x.net)}</td></tr>`; }).join("") || '<tr><td colspan="7" class="muted">No sales for these days yet.</td></tr>'}</table></div></div>
  <div class="card" id="pl-dish"><h2>By dish (${dishes.length})</h2><div class="scroll"><table><tr><th>Dish</th><th class="n">Sold</th><th class="n">Avg price (net)</th><th class="n">Cost a portion</th><th class="n">Sales</th><th class="n">Food cost</th><th class="n">GP</th><th class="n">GP %</th><th class="n">% of sales</th></tr>
   ${T.bk.net ? `<tr><td>Breakfast (covers)</td><td class="n">${Math.round(T.bk.incl + T.bk.walk)}</td><td class="n">${gbp(T.bk.net / Math.max(1, T.bk.incl + T.bk.walk))}</td><td class="n">${gbp(bkCoverCost())}</td><td class="n">${gbp(T.bk.net)}</td><td class="n">${gbp(T.bk.cost)}</td><td class="n">${gbp(T.bk.net - T.bk.cost)}</td><td class="n ${gpClass((T.bk.net - T.bk.cost) / T.bk.net)}">${pct((T.bk.net - T.bk.cost) / T.bk.net)}</td><td class="n">${P(T.bk.net)}</td></tr>` : ""}
   ${dishes.map((t) => `<tr${t.id ? ` class="click" onclick="nav('dish','${t.id}')"` : ""}><td>${esc(t.name)}${t.known ? (S.dishes[t.id].checked ? "" : ' <span class="chip c-blue">estimate</span>') : ' <span class="chip c-warn">not matched</span>'}</td><td class="n">${Math.round(t.q)}</td><td class="n">${t.q ? gbp(t.n / t.q) : "—"}</td><td class="n">${t.known ? gbp(dishCost(S.dishes[t.id])) : "—"}</td><td class="n">${gbp(t.n)}</td><td class="n">${t.known ? gbp(t.cost) : "—"}</td><td class="n">${t.known ? gbp(t.n - t.cost) : "—"}</td><td class="n ${t.known ? gpClass(t.n ? (t.n - t.cost) / t.n : null) : ""}">${t.known && t.n ? pct((t.n - t.cost) / t.n) : "—"}</td><td class="n">${P(t.n)}</td></tr>`).join("") || '<tr><td colspan="9" class="muted">No sales for these days yet.</td></tr>'}${offMenu.length ? `<tr class="foot"><td>Till items not on David's menus (${offMenu.length}) <span class="muted small">— hidden here; their sales still count, costed at ${pct(cfg.unmatchedPct)}</span></td><td class="n">${Math.round(offMenu.reduce((t, x) => t + x.q, 0))}</td><td></td><td></td><td class="n">${gbp(offMenu.reduce((t, x) => t + x.n, 0))}</td><td class="n">${gbp(offMenu.reduce((t, x) => t + x.n, 0) * cfg.unmatchedPct)}</td><td></td><td></td><td class="n">${P(offMenu.reduce((t, x) => t + x.n, 0))}</td></tr>` : ""}</table></div></div>
  <div class="card" id="pl-days"><h2>Day by day</h2><p class="muted small" style="margin-top:-4px">Sales against food cost and staff cost for each day. Tap a day to see who worked, their shifts and cost.</p><div class="scroll"><table><tr><th>Day</th><th class="n">Dishes</th><th class="n">Breakfasts</th><th class="n">Food sales</th><th class="n">Food cost</th><th class="n">GP %</th><th class="n">Drinks</th><th class="n">Kitchen staff</th><th class="n">Restaurant & bar staff</th><th class="n">Staff % of sales</th><th class="n">Staff meals</th><th class="n">Utilities</th><th class="n">Profit</th><th class="n">Profit %</th></tr>
   ${D.map((x) => { const L = labourOn(x.date), k = L ? L.by.Kitchen || 0 : 0, f = L ? (L.by.Restaurant || 0) + (L.by.Bar || 0) : 0, ppl = (L && L.people) || [];
     return `<tr class="click" onclick="const r=document.getElementById('pd-${x.date}');if(r)r.hidden=!r.hidden"><td>${OPS.label(x.date)}${x.have ? "" : ' <span class="chip c-grey">not in yet</span>'}</td><td class="n">${x.have ? Math.round(x.qty) : "—"}</td><td class="n">${x.bk.have ? x.bk.covers : "—"}</td><td class="n">${x.have ? gbp(x.net) : "—"}</td><td class="n">${x.have ? gbp(x.food) : "—"}${x.costEst && x.have ? '<div class="muted small">menu cost — no Xero bills yet</div>' : ""}</td><td class="n ${gpClass(x.net ? x.gp / x.net : null)}">${x.net ? pct(x.gp / x.net) : "—"}</td><td class="n">${x.have ? gbp(x.drinks) : "—"}</td><td class="n">${L ? gbp(k) : "—"}</td><td class="n">${L ? gbp(f) : "—"}${labS(x)}</td><td class="n ${x.sales && x.labour / x.sales > 0.35 ? "gp-bad" : ""}">${x.sales && L ? pct(x.labour / x.sales) : "—"}</td><td class="n">${gbp(x.staffFood)}</td><td class="n">${gbp(x.util)}</td><td class="n"><b>${x.have ? gbp(x.profit) : "—"}</b></td><td class="n">${x.sales ? pct(x.profit / x.sales) : "—"}</td></tr>
     ${ppl.length ? `<tr id="pd-${x.date}" hidden><td colspan="14" style="background:#f5f8fa">${dayPeople(ppl, x.date)}</td></tr>` : ""}`; }).join("")}</table></div></div>
  ${drinks ? `<div class="card"><div class="row"><h2 style="margin:0">Drinks</h2><span class="sp"></span><button class="btn ghost sm noprint" onclick="nav('drinks')">Drinks & bar ›</button></div><p class="muted small" style="margin:6px 0 0">${gbp(drinks)} sales · cost ${gbp(dcost)} · GP ${pct((drinks - dcost) / drinks)}. Every drink is on the Drinks & bar page.</p></div>` : ""}
  <div class="two"><div>
   <div class="card" id="pl-tills"><h2>By till</h2><table>${Object.entries(tills).sort((a, b) => b[1] - a[1]).map(([k, v]) => `<tr><td>${esc(k)}</td><td class="n"><b>${gbp(v)}</b></td><td class="n muted">${P(v)}</td></tr>`).join("") || '<tr><td class="muted">—</td></tr>'}</table>
   <p class="muted small">Discounts, voids and comps: ${gbp(T.disc)} (already taken off food sales).</p></div></div>
  <div><div class="card"><div class="row"><h2 style="margin:0">Still to cost</h2><span class="sp"></span><button class="btn ghost sm noprint" onclick="tcCsv()">Download list</button></div>
   <h3 style="margin-top:12px">Sold on the till, not matched to a dish (${unm.length})</h3><p class="muted small">Choose the dish once and it's remembered. The nearest dish on David's menus is suggested; "Match or hide all" takes every close suggestion and hides the rest as not on the menus (their sales still count).${hid.length ? ` ${hid.length} hidden already.` : ""}</p>
   <div class="row noprint" style="gap:8px;margin:6px 0">${unm.length ? '<button class="btn sm" onclick="plAlignAll()">Match or hide all</button>' : ""}${hid.length ? `<button class="btn ghost sm" onclick="plUnhide()">Show the ${hid.length} hidden</button>` : ""}</div>
   ${unm.slice(0, 60).map((t) => `<div style="margin:8px 0"><div class="small"><b>${esc(t.name)}</b> <span class="muted">· ${Math.round(t.q)} sold · ${gbp(t.n)}</span></div>${(() => { const nd = nearestDish(t.name); return `${nd ? `<div class="small muted">Nearest: <b>${esc(nd.name)}</b> <button class="btn ghost sm" onclick="plMap(${JSON.stringify(t.name).replace(/"/g, "&quot;")},'${nd.id}')">Use</button></div>` : '<div class="small muted">No close dish on the menus</div>'}<select class="in" onchange="plMap(${JSON.stringify(t.name).replace(/"/g, "&quot;")},this.value)"><option value="">Choose a dish…</option><option value="__ignore">Not on the menus (hide)</option>${Object.values(S.dishes).sort((a, b) => a.name.localeCompare(b.name)).map((d) => `<option value="${d.id}">${esc(d.name)}</option>`).join("")}</select>`; })()}</div>`).join("") || '<p class="muted small">Everything sold is matched.</p>'}
   <h3 style="margin-top:16px">On the menus, not yet checked by David (${tc.length})</h3>
   <table>${tc.map((x) => `<tr class="click" onclick="nav('dish','${x.d.id}')"><td>${esc(x.d.name)}<div class="muted small">${esc(x.menus.join(", ") || (x.d.staff ? "Staff menu" : ""))}</div></td><td class="n">${x.cost > 0 ? gbp(x.cost) : '<span class="chip c-warn">no cost</span>'}</td></tr>`).join("") || '<tr><td class="muted small">All menu dishes are checked.</td></tr>'}</table></div></div></div>`;
  window._tc = { unm, tc };
  if (typeof plChart === "function") plChart("#pltl", OPS.days(PL.from, PL.to).filter((d) => d <= OPS.yesterday()).map(dayFacts));
}
function tcCsv() { const { unm, tc } = window._tc || { unm: [], tc: [] }, rows = [["Type", "Name", "Menus", "Sold", "Sales (net)", "Current cost a portion"]];
  unm.forEach((t) => rows.push(["Sold, not matched to a dish", t.name, "", Math.round(t.q), t.n.toFixed(2), ""]));
  tc.forEach((x) => rows.push(["On the menu, not checked by David", x.d.name, x.menus.join(" / "), "", "", x.cost.toFixed(2)]));
  const b = new Blob([rows.map((r) => r.map((x) => `"${String(x).replace(/"/g, '""')}"`).join(",")).join("\n")], { type: "text/csv" }), a = document.createElement("a"); a.href = URL.createObjectURL(b); a.download = "clarendon-still-to-cost.csv"; a.click(); }
async function plMap(name, id) { if (!id) return; const m = S.docs["cfg__itemmap"] || { map: {} }; m.map[norm(name)] = id; await OPS.put("cfg__itemmap", m); toast("Matched — remembered for every day"); render(); }
function plSettings() { const c = OPS.plCfg();
  modal(`<h2>P&L settings</h2><label class="l">Outlets in the food P&L</label><div style="columns:2">${ALL_OUTLETS.map((o) => `<label class="row small" style="gap:6px;margin:4px 0"><input type="checkbox" value="${o}" ${c.outlets.includes(o) ? "checked" : ""} class="plo"> ${o}</label>`).join("")}</div>
  <label class="row small" style="gap:6px;margin:10px 0"><input type="checkbox" id="pb" ${c.breakfast !== false ? "checked" : ""}> Include breakfast (covers × price, covers × cost per cover — see Breakfast)</label>
  <label class="row small" style="gap:6px;margin:10px 0"><input type="checkbox" id="pdk" ${c.drinksOn !== false ? "checked" : ""}> Include drinks (bar, restaurant and room-service drinks)</label>
  <label class="row small" style="gap:6px;margin:10px 0"><input type="checkbox" id="pdv" ${c.drinkEvents ? "checked" : ""}> Include drinks sold at events and functions</label>
  <label class="row small" style="gap:6px;margin:10px 0"><input type="checkbox" id="pe" ${c.estimate !== false ? "checked" : ""}> Estimate staff cost for days without payroll data (average of the same weekday)</label>
  <div class="f3"><div><label class="l">Unmatched items costed at % of sales</label><input class="in" id="pu" value="${Math.round(c.unmatchedPct * 100)}"></div><div><label class="l">Staff on-costs %</label><input class="in" id="po" value="${Math.round(c.onCostPct * 100)}"></div><div><label class="l">Default £ an hour (people not in payroll)</label><input class="in" id="pr" value="${c.defaultRate || 12.71}"></div><div><label class="l">Overstaffed below £ sales per hour worked</label><input class="in" id="ps" value="${c.splh || 30}"></div><div><label class="l">Staff aim: % of food & drink sales</label><input class="in" id="psp" value="${Math.round((c.staffPctMax || 0.35) * 100)}"></div><div><label class="l">Staff aim: % of whole-hotel revenue</label><input class="in" id="psh" value="${Math.round((c.hotelStaffMax || 0.45) * 100)}"></div><div><label class="l">Drinks cost % of sales (until the stocktake)</label><input class="in" id="pdp" value="${Math.round((c.drinkPct == null ? 0.3 : c.drinkPct) * 100)}"></div><div><label class="l">Utility bills £ a month</label><input class="in" id="pum" value="${c.utilMonth == null ? 30000 : c.utilMonth}"></div><div><label class="l">F&B share of utilities %</label><input class="in" id="pus" value="${Math.round((c.utilShare == null ? 0.3 : c.utilShare) * 100)}"></div><div><label class="l">Hourly pay</label><select class="in" id="px"><option value="1" ${c.xeroPay !== false ? "selected" : ""}>Top up to what Xero paid</option><option value="0" ${c.xeroPay === false ? "selected" : ""}>HosTIME hours only</option></select></div></div>
  <div class="row" style="margin-top:16px"><span class="sp"></span><button class="btn ghost" onclick="closeModal()">Cancel</button><button class="btn" id="ok">Save</button></div>`);
  $("#ok").onclick = async () => { c.outlets = $$(".plo").filter((x) => x.checked).map((x) => x.value); c.breakfast = $("#pb").checked; c.estimate = $("#pe").checked; c.unmatchedPct = (num($("#pu").value) || 0) / 100; c.onCostPct = (num($("#po").value) || 0) / 100; c.defaultRate = num($("#pr").value) || 12.71; c.splh = num($("#ps").value) || 30; c.staffPctMax = (num($("#psp").value) || 35) / 100; c.hotelStaffMax = (num($("#psh").value) || 45) / 100; c.xeroPay = $("#px").value !== "0"; c.utilMonth = num($("#pum").value) ?? 30000; c.utilShare = (num($("#pus").value) ?? 30) / 100; c.drinksOn = $("#pdk").checked; c.drinkEvents = $("#pdv").checked; c.drinkPct = (num($("#pdp").value) ?? 30) / 100; xpayFor._c = {}; await OPS.put("cfg__pl", c); closeModal(); render(); }; }
function plSignIn() {
  modal(`<h2>Director sign-in</h2><p class="muted small">Only needed to import or re-import days straight away — new days come in automatically every morning. Use your HosBIZ PIN. Lasts 12 hours on this device.</p><label class="l">First name</label><select class="in" id="pn"><option value="Ajay Kawa">Ajay</option><option value="Raj Kumar">Raj</option><option value="Alia Taub">Alia</option></select>
  <label class="l">HosBIZ PIN</label><input class="in" id="pp" type="password" inputmode="numeric" maxlength="4"><p id="pe" style="color:var(--bad);font-weight:700"></p>
  <div class="row"><span class="sp"></span><button class="btn ghost" onclick="closeModal()">Cancel</button><button class="btn" id="ok">Sign in</button></div>`);
  $("#pp").onkeydown = (e) => { if (e.key === "Enter") $("#ok").click(); };
  $("#ok").onclick = async () => { $("#pe").textContent = ""; try { const r = await fetch(GL.BASE + "hosbizLogin", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ name: $("#pn").value, pin: $("#pp").value.trim() }) }); const j = await r.json(); if (!j.ok || !j.token) throw new Error(j.error || "Name or PIN not recognised"); localStorage.setItem(GL.TK, j.token); closeModal(); render(); plImport(true); } catch (e) { $("#pe").textContent = e.message; } }; }
/* glData: one call for every closed day (breakfast counts live there); breakfasts posted on trading day D are eaten on D+1 */
async function glDays() { if (GL._days && GL._at > Date.now() - 600000) return GL._days; const j = await GL.get("glData"); const m = {}; (j.days || []).forEach((x) => { if (x && x.d && x.ok !== false) m[x.d] = x; }); GL._days = m; GL._at = Date.now(); return m; }
async function plImport(onlyMissing, from, to) {
  if (!GL.token()) return plSignIn(); if (PL.busy) return toast("Already importing…"); const y = OPS.yesterday();
  const ds = OPS.days(from || PL.from, to || PL.to).filter((d) => d <= y && (!onlyMissing || !(S.docs["sales__" + d] && (S.docs["sales__" + d].v || 1) >= 2)));
  const msg = (t) => { const m = $("#plmsg"); if (m) m.textContent = t; }; let ok = 0, fail = 0, gd = {};
  try { gd = await glDays(); } catch (e) { if (/Sign-in/.test(e.message)) { msg(e.message); return; } }
  PL.busy = true; try {
  for (let i = 0; i < ds.length; i++) { const d = ds[i]; msg(`Importing ${OPS.label(d)} (${i + 1} of ${ds.length})…`);
    try { const j = await GL.get("glItems?date=" + d); if (!j.ok) throw new Error(j.error || "no items");
      const old = S.docs["sales__" + d] || {}, prev = gd[OPS.day(d, -1)];
      const items = (j.items || []).map((it) => ({ c: it.c || "", d: it.d || "", q: +it.q || 0, n: +it.n || 0 }));
      const x = { date: d, v: 2, items, bk: prev && Array.isArray(prev.bk) ? prev.bk : old.bk || null, importedAt: Date.now(), by: S.user, src: "browser" }; if (old.bkEdit) x.bkEdit = old.bkEdit;
      await OPS.put("sales__" + d, x); ok++; }
    catch (e) { fail++; if (/Sign-in/.test(e.message)) { msg(e.message); return; } } }
  } finally { PL.busy = false; }
  toast(`Imported ${ok} day${ok === 1 ? "" : "s"}${fail ? ` · ${fail} not available` : ""}`); render(); }
function plImportFrom() { if (!confirm("Import every day from 1 November 2026 to yesterday that isn't already in? This can take a few minutes.")) return; PL.from = "2026-11-01"; PL.to = OPS.yesterday(); plImport(true, "2026-11-01", OPS.yesterday()); }

