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
  async put(id, x) { x.updatedBy = S.user; x.updatedAt = Date.now(); S.docs[id] = x; return Data.putDoc(id, x); },
  plCfg() { return Object.assign({ outlets: ["Restaurant food", "Bar food", "Room service", "Afternoon tea"], unmatchedPct: 0.30, onCostPct: 0 }, S.docs["cfg__pl"] || {}); },
  day: (d, n) => { const t = new Date(d + "T12:00:00Z"); t.setUTCDate(t.getUTCDate() + n); return t.toISOString().slice(0, 10); },
  days(a, b) { const o = []; for (let d = a; d <= b; d = OPS.day(d, 1)) o.push(d); return o; },
  yesterday() { return OPS.day(new Date().toISOString().slice(0, 10), -1); },
  monday(d) { const t = new Date(d + "T12:00:00Z"), w = (t.getUTCDay() + 6) % 7; return OPS.day(d, -w); },
  label(d) { return new Date(d + "T12:00:00Z").toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short" }); },
  DOW: ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"]
};
const STAFF_DEPTS = ["Kitchen", "Restaurant", "Bar", "Breakfast", "Other"];

/* ═════════ STAFF MENU ═════════ */
function smCfg() { return S.docs["cfg__staffmenu"] || (S.docs["cfg__staffmenu"] = { length: 7, start: OPS.monday(new Date().toISOString().slice(0, 10)), heads: 25, days: Array.from({ length: 14 }, () => ({ items: [] })) }); }
function smDayCost(cfg, i) { const day = cfg.days[i] || { items: [] }; return day.items.reduce((t, it) => { const d = S.dishes[it.dish]; return t + (d ? dishCost(d) * (num(it.portions) || 0) : 0); }, 0); }
function staffFoodOn(date) { const c = S.docs["cfg__staffmenu"]; if (!c || !c.start) return 0; const n = Math.round((new Date(date + "T12:00:00Z") - new Date(c.start + "T12:00:00Z")) / 864e5); if (n < 0) return 0; return smDayCost(c, n % c.length); }
function vStaffMenu() {
  const c = smCfg(), L = c.length, weeks = L / 7, tot = Array.from({ length: L }, (_, i) => smDayCost(c, i)).reduce((a, b) => a + b, 0);
  const cell = (i) => { const day = c.days[i] || { items: [] }, cost = smDayCost(c, i), heads = num(c.heads) || 0;
    return `<td style="vertical-align:top;min-width:150px;cursor:pointer" onclick="smEdit(${i})"><div class="muted small" style="font-weight:800">${OPS.DOW[i % 7]} · day ${i + 1}</div>
      ${day.items.map((it) => { const d = S.dishes[it.dish]; return `<div style="margin:4px 0">${esc(d ? d.name : "—")} <span class="muted small">× ${it.portions}</span></div>`; }).join("") || '<div class="muted small" style="margin:6px 0">Tap to add dishes</div>'}
      <div style="border-top:1px solid var(--soft);margin-top:6px;padding-top:4px"><b>${gbp(cost)}</b> <span class="muted small">${heads ? gbp(cost / heads) + " a head" : ""}</span></div></td>`; };
  $("#app").innerHTML = `<div class="row"><h1>Staff menu</h1><span class="sp"></span><button class="btn ghost sm noprint" onclick="print()">🖨 Print grid</button></div>
  <p class="sub">Staff meals are a cost only — nothing is sold. Build a ${L}-day cycle: tap a day to choose dishes and portions. The cost of each day goes into the P&L on the matching date.</p>
  <div class="card noprint"><div class="row"><div><label class="l">Cycle</label><select class="in" style="width:140px" onchange="smSet('length',+this.value)"><option value="7" ${L === 7 ? "selected" : ""}>7 days</option><option value="14" ${L === 14 ? "selected" : ""}>14 days</option></select></div>
   <div><label class="l">Day 1 is (a Monday)</label><input class="in" type="date" style="width:170px" value="${c.start}" onchange="smSet('start',this.value)"></div>
   <div><label class="l">Staff fed a day</label><input class="in" style="width:110px" inputmode="numeric" value="${c.heads ?? ""}" onchange="smSet('heads',num(this.value))"></div>
   <span class="sp"></span><button class="btn gold" onclick="smNewDish()">+ New staff dish</button></div></div>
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

/* ═════════ STAFF COST ═════════ */
const people = () => Object.keys(S.docs).filter((k) => k.startsWith("staff__")).map((k) => S.docs[k]).sort((a, b) => STAFF_DEPTS.indexOf(a.dept) - STAFF_DEPTS.indexOf(b.dept) || a.name.localeCompare(b.name));
function labourOn(date) { const L = S.docs["labour__" + date]; if (!L) return null; const on = 1 + (OPS.plCfg().onCostPct || 0); const by = {}; let t = 0; (L.rows || []).forEach((r) => { const c = (num(r.hours) || 0) * (num(r.rate) || 0) * on; t += c; by[r.dept || "Other"] = (by[r.dept || "Other"] || 0) + c; }); return { total: t, by, hours: (L.rows || []).reduce((s, r) => s + (num(r.hours) || 0), 0) }; }
let LDATE = null;
function vLabour() {
  const d = LDATE || OPS.yesterday(), L = S.docs["labour__" + d] || { date: d, rows: [] }, P = people(), cfg = OPS.plCfg(), on = 1 + (cfg.onCostPct || 0);
  const wk = OPS.days(OPS.day(d, -6), d).map((x) => ({ d: x, l: labourOn(x) }));
  $("#app").innerHTML = `<h1>Staff cost</h1><p class="sub">Who worked, their hours and hourly pay, by day. This goes into the P&L. Each morning Kitchen, Restaurant and Bar are filled in from the rota (rostered shifts × pay rates). You can also type people in — a day you've typed is never overwritten.</p>
  <div class="two"><div><div class="card"><div class="row"><h2 style="margin:0">Day sheet</h2><span class="sp"></span><button class="btn ghost sm" onclick="LDATE=OPS.day('${d}',-1);vLabour()">‹</button><input class="in" type="date" style="width:170px" value="${d}" onchange="LDATE=this.value;vLabour()"><button class="btn ghost sm" onclick="LDATE=OPS.day('${d}',1);vLabour()">›</button></div>
   <div class="scroll" style="margin-top:10px"><table><tr><th>Name</th><th>Department</th><th>Hours</th><th class="n">£ an hour</th><th class="n">Cost</th><th></th></tr>
   ${L.rows.map((r, i) => `<tr><td>${String(r.staff || "").startsWith("rota-") ? `<b>${esc(r.name)}</b>` : `<select class="in" onchange="lbRow(${i},'staff',this.value)"><option value="">Choose…</option>${P.map((p) => `<option value="${p.id}" ${p.id === r.staff ? "selected" : ""}>${esc(p.name)}</option>`).join("")}</select>`}</td><td>${esc(r.dept || "")}</td>
     <td><input class="num" value="${r.hours ?? ""}" onchange="lbRow(${i},'hours',this.value)"></td><td class="n">£<input class="num" value="${r.rate ?? ""}" onchange="lbRow(${i},'rate',this.value)"></td><td class="n"><b>${gbp((num(r.hours) || 0) * (num(r.rate) || 0) * on)}</b></td><td><button class="del" onclick="lbRow(${i},'del')">✕</button></td></tr>`).join("") || '<tr><td colspan="6" class="muted">No one on this day yet.</td></tr>'}
   <tr><td colspan="4"><b>Total ${on > 1 ? "(incl. " + pct(cfg.onCostPct) + " on-costs)" : ""}</b></td><td class="n"><b>${gbp((labourOn(d) || { total: 0 }).total)}</b></td><td></td></tr></table></div>
   <div class="row" style="margin-top:10px"><button class="btn ghost sm" onclick="lbRow(-1,'add')">+ Add a person</button><button class="btn ghost sm" onclick="lbAll('${d}')">+ Add everyone</button><button class="btn ghost sm" onclick="lbCopy('${d}')">Copy another day</button></div>${L.src === "rota" ? '<p class="muted small">Filled from the rota (rostered shifts × pay rates, before on-costs). Change any row to override.</p>' : ""}</div>
   <div class="card"><h2>Last 7 days</h2><div class="scroll"><table><tr><th>Day</th>${STAFF_DEPTS.map((x) => `<th class="n">${x}</th>`).join("")}<th class="n">Hours</th><th class="n">Total</th></tr>${wk.map(({ d: x, l }) => `<tr class="click" onclick="LDATE='${x}';vLabour()"><td>${OPS.label(x)}</td>${STAFF_DEPTS.map((k) => `<td class="n">${l && l.by[k] ? gbp(l.by[k]) : "—"}</td>`).join("")}<td class="n">${l ? l.hours : "—"}</td><td class="n"><b>${l ? gbp(l.total) : "—"}</b></td></tr>`).join("")}</table></div></div></div>
  <div><div class="card"><div class="row"><h2 style="margin:0">Staff and pay</h2><span class="sp"></span><button class="btn gold sm" onclick="stEdit()">+ Add</button></div>
   <p class="muted small">Hourly rate before on-costs. On-costs (employer NI, pension, holiday) are added at ${pct(cfg.onCostPct)} — change in P&L settings.</p>
   <div class="scroll"><table>${P.map((p) => `<tr class="click" onclick="stEdit('${p.id}')"><td><b>${esc(p.name)}</b><div class="muted small">${esc(p.dept)}</div></td><td class="n">${p.rate != null ? "£" + (+p.rate).toFixed(2) : '<span class="chip c-warn">rate?</span>'}</td></tr>`).join("") || '<tr><td class="muted">No staff added yet.</td></tr>'}</table></div></div></div></div>`;
}
async function lbSave(d, L, src) { L.date = d; L.src = src || "manual"; await OPS.put("labour__" + d, L); vLabour(); }
async function lbRow(i, k, v) { const d = LDATE || OPS.yesterday(), L = S.docs["labour__" + d] || { date: d, rows: [] };
  if (k === "add") L.rows.push({ staff: "", name: "", dept: "", hours: 8, rate: null }); else if (k === "del") L.rows.splice(i, 1);
  else if (k === "staff") { const p = S.docs["staff__" + v]; Object.assign(L.rows[i], { staff: v, name: p ? p.name : "", dept: p ? p.dept : "", rate: p ? p.rate : null }); } else L.rows[i][k] = num(v);
  await lbSave(d, L); }
async function lbAll(d) { const L = S.docs["labour__" + d] || { date: d, rows: [] }, have = new Set(L.rows.map((r) => r.staff)); people().forEach((p) => { if (!have.has(p.id)) L.rows.push({ staff: p.id, name: p.name, dept: p.dept, hours: null, rate: p.rate }); }); await lbSave(d, L); }
async function lbCopy(d) { const f = prompt("Copy from which date? (YYYY-MM-DD)", OPS.day(d, -7)); const src = f && S.docs["labour__" + f]; if (!src) return toast("Nothing saved on that day."); await lbSave(d, { date: d, rows: JSON.parse(JSON.stringify(src.rows)) }); }
function stEdit(id) { const p = id ? S.docs["staff__" + id] : { id: uid("s"), name: "", dept: "Kitchen", rate: null };
  modal(`<h2>${id ? "Edit" : "Add"} staff member</h2><label class="l">Name</label><input class="in" id="sn" value="${esc(p.name)}"><div class="f3"><div><label class="l">Department</label><select class="in" id="sd">${STAFF_DEPTS.map((x) => `<option ${x === p.dept ? "selected" : ""}>${x}</option>`).join("")}</select></div><div><label class="l">£ an hour</label><input class="in" id="sr" inputmode="decimal" value="${p.rate ?? ""}"></div></div>
  <div class="row" style="margin-top:16px">${id ? '<button class="btn red sm" id="sx">Remove</button>' : ""}<span class="sp"></span><button class="btn ghost" onclick="closeModal()">Cancel</button><button class="btn" id="ok">Save</button></div>`);
  $("#ok").onclick = async () => { p.name = $("#sn").value.trim(); if (!p.name) return; p.dept = $("#sd").value; p.rate = num($("#sr").value); await OPS.put("staff__" + p.id, p); closeModal(); vLabour(); };
  if (id) $("#sx").onclick = async () => { if (!confirm("Remove " + p.name + "? Past day sheets keep their hours.")) return; delete S.docs["staff__" + id]; await Data.delDoc("staff__" + id); closeModal(); vLabour(); }; }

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
const isDrink = (it, o, matched) => /drinks/.test(o) || (!matched && !/^AFT_/.test(it.c || "") && (DRINK.test(it.d || "") || /^BAR1_/.test(it.c || "")));   // a till item matched to a dish is always food
const ALL_OUTLETS = ["Restaurant food", "Bar food", "Room service", "Afternoon tea", "Events and functions", "Pack lunches", "Restaurant drinks", "Bar drinks", "Room service drinks"];
const DISC = /discount|disc\b|% ?off|\bcomp\b|complimentary|staff (meal|disc)|promo|voucher|reduction|refund|void|allowance|adjust/i;
const norm = (s) => String(s || "").toLowerCase().replace(/[’']/g, "").replace(/&/g, " and ").replace(/[^a-z0-9]+/g, " ").replace(/\b(the|and|with|of|a|oz|10oz|8oz|4oz|homemade|chefs?)\b/g, " ").replace(/\s+/g, " ").trim();
function itemMap() { return (S.docs["cfg__itemmap"] || { map: {} }).map; }
function matchDish(name) {
  const k = norm(name), m = itemMap(); if (m[k] !== undefined) return m[k] === "__ignore" ? null : m[k];
  if (!matchDish._c) { matchDish._c = Object.values(S.dishes).map((d) => ({ id: d.id, n: norm(d.name), w: new Set(norm(d.name).split(" ").filter(Boolean)) })); setTimeout(() => (matchDish._c = null), 2000); }
  const W = new Set(k.split(" ").filter(Boolean)); let best = null, bs = 0;
  for (const d of matchDish._c) { if (d.n === k) return d.id; const inter = [...W].filter((w) => d.w.has(w)).length, sc = inter / Math.max(1, Math.min(W.size, d.w.size)); const s2 = d.n.includes(k) || k.includes(d.n) ? 0.9 : sc; if (s2 > bs) { bs = s2; best = d.id; } }
  return bs >= 0.67 ? best : null;
}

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
function plDay(date) {
  const cfg = OPS.plCfg(), S_ = S.docs["sales__" + date], out = { date, have: !!S_, qty: 0, net: 0, disc: 0, food: 0, foodKnown: 0, unmatchedNet: 0, drinks: 0, lines: [], tills: {}, meals: {} };
  MEALS.forEach((m) => (out.meals[m] = { net: 0, cost: 0, q: 0 }));
  if (S_) (S_.items || []).forEach((it) => {
    const o = OUTLET(it.c), n = +it.n || 0, q = +it.q || 0;
    if (o === "Breakfast") return;                                   // breakfast is counted by covers, below
    const id0 = /drinks/.test(o) ? null : matchDish(it.d);
    if (isDrink(it, o, !!id0)) { if (n > 0 && !DISC.test(it.d || "")) out.drinks += n; return; }
    if (!cfg.outlets.includes(o)) return;
    if (n < 0 || DISC.test(it.d || "")) { out.disc += n; out.net += n; return; }
    const id = id0; const c = id && S.dishes[id] ? dishCost(S.dishes[id]) * q : null;
    const cost = c != null ? c : n * (cfg.unmatchedPct || 0), meal = out.meals[MEAL(it.c)];
    out.qty += q; out.net += n; out.tills[TILL(it.c)] = (out.tills[TILL(it.c)] || 0) + n; meal.net += n; meal.cost += cost; meal.q += q;
    if (c != null) { out.food += c; out.foodKnown += n; } else { out.unmatchedNet += n; out.food += cost; }
    out.lines.push({ d: it.d, c: it.c, o, q, n, id, cost: c });
  });
  out.bk = bkDay(date);
  if (cfg.breakfast !== false && out.bk.have) { out.net += out.bk.net; out.food += out.bk.cost; out.meals.Breakfast = { net: out.bk.net, cost: out.bk.cost, q: out.bk.covers }; out.have = true; }
  out.staffFood = staffFoodOn(date); const L = labourOn(date); out.labour = L ? L.total : 0; out.labourSet = !!L;
  out.gp = out.net - out.food; out.profit = out.gp - out.staffFood - out.labour; return out;
}
function plSum(D) {
  const sum = (k) => D.reduce((t, x) => t + (x[k] || 0), 0), meals = {};
  MEALS.forEach((m) => (meals[m] = D.reduce((t, x) => ({ net: t.net + x.meals[m].net, cost: t.cost + x.meals[m].cost, q: t.q + x.meals[m].q }), { net: 0, cost: 0, q: 0 })));
  const net = sum("net"), food = sum("food"), sf = sum("staffFood"), lab = sum("labour");
  return { net, food, sf, lab, gp: net - food, profit: net - food - sf - lab, qty: sum("qty"), um: sum("unmatchedNet"), disc: sum("disc"), drinks: sum("drinks"), meals,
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
  return `<div class="card noprint period"><div class="row">${[["Yesterday", y, y], ["Last 7 days", OPS.day(y, -6), y], ["Last 30 days", OPS.day(y, -29), y], ["This month", y.slice(0, 8) + "01", y], ["Since 1 Nov", "2026-11-01", y]].map(([l, a, b]) => `<button class="btn ${PL.from === a && PL.to === b ? "" : "ghost"} sm" onclick="PL.from='${a}';PL.to='${b}';${redraw}()">${l}</button>`).join("")}
   <span class="row" style="gap:6px"><input class="in" type="date" style="width:150px" value="${PL.from}" onchange="PL.from=this.value;${redraw}()"> to <input class="in" type="date" style="width:150px" value="${PL.to}" onchange="PL.to=this.value;${redraw}()"></span>
   <span class="sp"></span><button class="btn gold sm" onclick="plRefresh()">↻ Refresh sales</button></div>
   <p class="muted small" style="margin:8px 0 0" id="plmsg">${imp} of ${days.length} days in.${missing.length ? " Waiting: " + missing.slice(0, 5).map(OPS.label).join(", ") + (missing.length > 5 ? "…" : "") + "." : ""} Sales, breakfasts and rota staff cost come in from Guestline automatically every morning${lr ? " · last update " + new Date(lr.lastRun).toLocaleString("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }) : ""}.</p></div>`;
}
/* one button, no sign-in: asks the HosPRO cloud function to fetch any missing days now, then reloads */
async function plRefresh() {
  const m = $("#plmsg"); if (m) m.textContent = "Fetching the latest from Guestline… this can take a minute or two the first time.";
  try { const r = await fetch(GL.BASE + "clarendonRunNow", { method: "POST" }); const j = await r.json().catch(() => ({}));
    if (!j.ok) throw new Error(j.error || "Not available yet");
    toast(j.sales ? `Updated ${j.sales} day${j.sales === 1 ? "" : "s"}` : "Already up to date"); setTimeout(() => location.reload(), 600); }
  catch (e) { if (m) m.textContent = "Couldn't refresh: " + e.message + ". The daily import still runs every morning."; }
}

function vPL() {
  const days = OPS.days(PL.from || OPS.day(OPS.yesterday(), -6), PL.to || OPS.yesterday()); const bar = periodBar("vPL");
  const D = OPS.days(PL.from, PL.to).map(plDay), T = plSum(D), { net, food, sf, lab, gp, profit, qty, um } = T, gross = net * (1 + S.settings.vat), cfg = OPS.plCfg();
  const P = (v) => (net ? pct(v / net) : "—");
  const top = {}; D.forEach((x) => x.lines.forEach((l) => { const k = l.id || "?" + l.d; const t = top[k] || (top[k] = { name: l.id ? S.dishes[l.id].name : l.d, id: l.id, q: 0, n: 0, cost: 0, known: !!l.id }); t.q += l.q; t.n += l.n; t.cost += l.cost || 0; }));
  const tops = Object.values(top).sort((a, b) => b.n - a.n), unm = tops.filter((t) => !t.known), tills = {}; D.forEach((x) => Object.entries(x.tills).forEach(([k, v]) => (tills[k] = (tills[k] || 0) + v)));
  if (T.bk.net) tills["Breakfast (covers)"] = T.bk.net;
  $("#app").innerHTML = `<div class="row"><h1>P&L</h1><span class="sp"></span><button class="btn ghost sm noprint" onclick="print()">🖨 Print</button><button class="btn ghost sm noprint" onclick="plSettings()">Settings</button></div>
  <p class="sub">Food sales from Guestline against the cost of each dish, plus breakfast covers, less staff meals and staff cost. Net of VAT unless marked gross.</p>${bar}
  <div class="kpis"><div class="kpi"><div class="l">Dishes sold</div><div class="v">${Math.round(qty).toLocaleString("en-GB")}</div><div class="d">+ ${Math.round(T.bk.incl + T.bk.walk).toLocaleString("en-GB")} breakfasts</div></div>
   <div class="kpi"><div class="l">Food sales</div><div class="v">${gbp(net)}</div><div class="d">${gbp(gross)} gross inc VAT</div></div>
   <div class="kpi"><div class="l">Food cost</div><div class="v">${gbp(food)}</div><div class="d">${P(food)} of sales</div></div>
   <div class="kpi"><div class="l">Gross profit</div><div class="v ${gpClass(net ? gp / net : null)}">${gbp(gp)}</div><div class="d">GP ${P(gp)} · target ${pct(S.settings.target)}</div></div>
   <div class="kpi"><div class="l">Staff meals</div><div class="v">${gbp(sf)}</div><div class="d">${P(sf)} of sales</div></div>
   <div class="kpi"><div class="l">Staff cost</div><div class="v">${gbp(lab)}</div><div class="d">${P(lab)} of sales · ${D.filter((x) => x.labourSet).length}/${D.length} days</div></div>
   <div class="kpi"><div class="l">Profit</div><div class="v ${profit >= 0 ? "gp-ok" : "gp-bad"}">${gbp(profit)}</div><div class="d">${P(profit)} of sales</div></div></div>
  ${um > 0 ? `<div class="note" style="margin-bottom:14px">${gbp(um)} of sales (${P(um)}) are items not yet matched to a dish, so their cost is estimated at ${pct(cfg.unmatchedPct)} of their sales. Match them below to make the cost exact.</div>` : ""}
  <div class="card"><h2>By meal</h2><div class="scroll"><table><tr><th>Meal</th><th class="n">Covers / sold</th><th class="n">Sales</th><th class="n">Food cost</th><th class="n">GP</th><th class="n">GP %</th><th class="n">% of sales</th></tr>
   ${MEALS.filter((m) => T.meals[m].net || T.meals[m].q).map((m) => { const x = T.meals[m]; return `<tr><td><span class="dot" style="background:${MEAL_COL[m]}"></span>${m}${m === "Breakfast" ? ` <span class="muted small">${Math.round(T.bk.incl)} inclusive · ${Math.round(T.bk.walk)} walk-in</span>` : ""}</td><td class="n">${Math.round(x.q)}</td><td class="n">${gbp(x.net)}</td><td class="n">${gbp(x.cost)}</td><td class="n">${gbp(x.net - x.cost)}</td><td class="n ${gpClass(x.net ? (x.net - x.cost) / x.net : null)}">${x.net ? pct((x.net - x.cost) / x.net) : "—"}</td><td class="n">${P(x.net)}</td></tr>`; }).join("") || '<tr><td colspan="7" class="muted">No sales for these days yet.</td></tr>'}</table></div></div>
  <div class="two"><div><div class="card"><h2>By day</h2><div class="scroll"><table><tr><th>Day</th><th class="n">Sold</th><th class="n">Breakfasts</th><th class="n">Sales</th><th class="n">Food cost</th><th class="n">GP %</th><th class="n">Staff meals</th><th class="n">Staff cost</th><th class="n">Profit</th></tr>
   ${D.map((x) => `<tr><td>${OPS.label(x.date)}${x.have ? "" : ' <span class="chip c-grey">not imported</span>'}</td><td class="n">${x.have ? Math.round(x.qty) : "—"}</td><td class="n">${x.bk.have ? x.bk.covers : "—"}</td><td class="n">${x.have ? gbp(x.net) : "—"}</td><td class="n">${x.have ? gbp(x.food) : "—"}</td><td class="n ${gpClass(x.net ? x.gp / x.net : null)}">${x.net ? pct(x.gp / x.net) : "—"}</td><td class="n">${gbp(x.staffFood)}</td><td class="n">${x.labourSet ? gbp(x.labour) : '<span class="muted">—</span>'}</td><td class="n"><b>${x.have ? gbp(x.profit) : "—"}</b></td></tr>`).join("")}
   <tr><td><b>Total</b></td><td class="n"><b>${Math.round(qty)}</b></td><td class="n"><b>${Math.round(T.bk.incl + T.bk.walk)}</b></td><td class="n"><b>${gbp(net)}</b></td><td class="n"><b>${gbp(food)}</b></td><td class="n ${gpClass(net ? gp / net : null)}">${P(gp)}</td><td class="n"><b>${gbp(sf)}</b></td><td class="n"><b>${gbp(lab)}</b></td><td class="n"><b>${gbp(profit)}</b></td></tr></table></div></div>
  <div class="card"><h2>Top-selling dishes</h2><div class="scroll"><table><tr><th>Dish</th><th class="n">Sold</th><th class="n">Sales</th><th class="n">Cost</th><th class="n">GP %</th><th class="n">% of sales</th></tr>
   ${tops.slice(0, 25).map((t) => `<tr${t.id ? ` class="click" onclick="nav('dish','${t.id}')"` : ""}><td>${esc(t.name)}${t.known ? "" : ' <span class="chip c-warn">not matched</span>'}</td><td class="n">${Math.round(t.q)}</td><td class="n">${gbp(t.n)}</td><td class="n">${t.known ? gbp(t.cost) : "—"}</td><td class="n ${t.known ? gpClass(t.n ? (t.n - t.cost) / t.n : null) : ""}">${t.known && t.n ? pct((t.n - t.cost) / t.n) : "—"}</td><td class="n">${P(t.n)}</td></tr>`).join("") || '<tr><td colspan="6" class="muted">No sales imported for these days.</td></tr>'}</table></div></div></div>
  <div><div class="card"><h2>By till</h2><table>${Object.entries(tills).sort((a, b) => b[1] - a[1]).map(([k, v]) => `<tr><td>${esc(k)}</td><td class="n"><b>${gbp(v)}</b></td><td class="n muted">${P(v)}</td></tr>`).join("") || '<tr><td class="muted">—</td></tr>'}</table>
   <p class="muted small">Discounts, voids and comps: ${gbp(T.disc)} (already taken off sales). Drinks, not in this food P&L: ${gbp(T.drinks)}.</p></div>
  <div class="card"><h2>Match till items to dishes (${unm.length})</h2><p class="muted small">Till names that didn't match a dish automatically. Choose the dish once and it's remembered.</p>
   ${unm.slice(0, 40).map((t) => `<div style="margin:8px 0"><div class="small"><b>${esc(t.name)}</b> <span class="muted">· ${Math.round(t.q)} sold · ${gbp(t.n)}</span></div><select class="in" onchange="plMap(${JSON.stringify(t.name).replace(/"/g, "&quot;")},this.value)"><option value="">Choose a dish…</option><option value="__ignore">Not a dish (ignore)</option>${Object.values(S.dishes).sort((a, b) => a.name.localeCompare(b.name)).map((d) => `<option value="${d.id}">${esc(d.name)}</option>`).join("")}</select></div>`).join("") || '<p class="muted small">Everything is matched.</p>'}</div></div></div>`;
}
async function plMap(name, id) { if (!id) return; const m = S.docs["cfg__itemmap"] || { map: {} }; m.map[norm(name)] = id; await OPS.put("cfg__itemmap", m); toast("Matched — remembered for every day"); render(); }
function plSettings() { const c = OPS.plCfg();
  modal(`<h2>P&L settings</h2><label class="l">Outlets in the food P&L</label><div style="columns:2">${ALL_OUTLETS.map((o) => `<label class="row small" style="gap:6px;margin:4px 0"><input type="checkbox" value="${o}" ${c.outlets.includes(o) ? "checked" : ""} class="plo"> ${o}</label>`).join("")}</div>
  <label class="row small" style="gap:6px;margin:10px 0"><input type="checkbox" id="pb" ${c.breakfast !== false ? "checked" : ""}> Include breakfast (covers × price, covers × cost per cover — see Breakfast)</label>
  <div class="f3"><div><label class="l">Unmatched items costed at % of sales</label><input class="in" id="pu" value="${Math.round(c.unmatchedPct * 100)}"></div><div><label class="l">Staff on-costs %</label><input class="in" id="po" value="${Math.round(c.onCostPct * 100)}"></div></div>
  <div class="row" style="margin-top:16px"><span class="sp"></span><button class="btn ghost" onclick="closeModal()">Cancel</button><button class="btn" id="ok">Save</button></div>`);
  $("#ok").onclick = async () => { c.outlets = $$(".plo").filter((x) => x.checked).map((x) => x.value); c.breakfast = $("#pb").checked; c.unmatchedPct = (num($("#pu").value) || 0) / 100; c.onCostPct = (num($("#po").value) || 0) / 100; await OPS.put("cfg__pl", c); closeModal(); render(); }; }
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

/* ── staff cost from the rota (hosbizStaffCost: rostered shifts × pay rates; totals only) ── */
const ROTA_DEPT = { kitchen: "Kitchen", restaurant: "Restaurant", bar: "Bar" };
async function lbRota(d) {
  if (!GL.token()) return plSignIn();
  try { const j = await GL.get("hosbizStaffCost?date=" + d); if (!j.ok) throw new Error(j.error || "Rota not available");
    const rows = (j.depts || []).filter((x) => ROTA_DEPT[x.dept] && x.hours > 0).map((x) => ({ staff: "rota-" + x.dept, name: `${ROTA_DEPT[x.dept]} — rota (${x.people} ${x.people === 1 ? "person" : "people"})`, dept: ROTA_DEPT[x.dept], hours: x.hours, rate: Math.round((x.cost / x.hours) * 100) / 100 }));
    if (!rows.length) return toast("Nobody from Kitchen, Restaurant or Bar is on the rota that day.");
    const L = S.docs["labour__" + d], keep = L ? L.rows.filter((r) => !String(r.staff || "").startsWith("rota-") && L.src !== "rota") : [];
    await lbSave(d, { date: d, rows: rows.concat(keep) }, "rota"); toast("Filled from the rota"); }
  catch (e) { toast(e.message); } }
