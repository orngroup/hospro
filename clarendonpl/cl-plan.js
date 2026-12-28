/* The Clarendon — (1) cheapest staff menu, built from David's ingredient prices, with staff breakfast at cost;
   (2) "2027 Jan–Mar" trading plan: forward rooms from Guestline, a sales forecast from Nov–Dec actuals, which days to open,
   the minimum staff for each day, and the revenue needed to break even and to make the profit aimed for. */

/* ═════════ STAFF MENU — CHEAPEST TO MAKE ═════════
   Each recipe is one portion, priced from the ingredient list (so it follows David's prices). Rice isn't on the ingredient list,
   so it's a typed cost line until David adds it. Existing staff dishes with these ids are left as they are (David may have edited them). */
const STAFF_RECIPES = [
  { id: "staff-sausage-mash", name: "Sausage, mash, peas & gravy", lines: [["sausage", 150, "g"], ["potato", 250, "g"], ["butter", 10, "g"], ["milk", 30, "ml"], ["peas", 80, "g"], ["gravy", 100, "ml"]] },
  { id: "staff-penne-bolognese", name: "Penne bolognese", lines: [["beef_mince", 120, "g"], ["passata", 120, "g"], ["penne", 100, "g"], ["onion", 40, "g"], ["garlic", 3, "g"], ["parmesan", 5, "g"], ["veg_oil", 10, "ml"]] },
  { id: "staff-chicken-curry", name: "Chicken curry & rice", lines: [["chicken_thigh", 150, "g"], ["curry_sauce", 120, "g"], ["onion", 40, "g"], ["veg_oil", 10, "ml"], ["c", 0.12, "Rice, 80 g (estimate until rice is on the ingredient list)"]] },
  { id: "staff-beef-burger", name: "Beef burger & fries", lines: [["burger_patty", 1, "each"], ["brioche_bun", 1, "each"], ["fries", 180, "g"], ["cheddar", 20, "g"], ["baby_gem", 0.25, "each"], ["tomato", 30, "g"], ["mayo", 15, "g"], ["frying_oil", 1, "each"]] },
  { id: "staff-fish-chips", name: "Fish goujons, chips & peas", lines: [["fish_goujon", 150, "g"], ["fries", 200, "g"], ["peas", 80, "g"], ["mayo", 15, "g"], ["lemon", 0.25, "each"], ["frying_oil", 1, "each"]] },
  { id: "staff-chicken-burger", name: "Chicken burger & fries", lines: [["chicken_thigh", 140, "g"], ["brioche_bun", 1, "each"], ["fries", 180, "g"], ["mayo", 15, "g"], ["baby_gem", 0.25, "each"], ["flour", 15, "g"], ["frying_oil", 1, "each"]] },
  { id: "staff-roast-chicken", name: "Roast chicken, roast potatoes, carrots & gravy", lines: [["chicken_thigh", 200, "g"], ["potato", 250, "g"], ["carrot", 80, "g"], ["gravy", 100, "ml"], ["yorkshire", 1, "each"], ["veg_oil", 10, "ml"]] },
  { id: "staff-veg-chilli", name: "Vegetable & bean chilli with rice (vegetarian)", veg: true, lines: [["beans_mixed", 150, "g"], ["passata", 100, "g"], ["onion", 40, "g"], ["spices", 3, "g"], ["veg_oil", 5, "ml"], ["c", 0.12, "Rice, 80 g (estimate until rice is on the ingredient list)"]] },
  { id: "staff-breakfast", name: "Staff breakfast (2 eggs, toast, beans, hash brown, tea)", bk: true, lines: [["eggs", 2, "each"], ["bread_white", 60, "g"], ["butter_portion", 1, "each"], ["baked_beans", 80, "g"], ["hash_brown", 1, "each"], ["tea_bag", 1, "each"], ["milk", 20, "ml"]] }
];
const STAFF_WEEK = ["staff-sausage-mash", "staff-penne-bolognese", "staff-chicken-curry", "staff-beef-burger", "staff-fish-chips", "staff-chicken-burger", "staff-roast-chicken"];   // Mon → Sun
const recipeDish = (r) => ({ id: r.id, name: r.name, section: "Staff meals", desc: "", allergens: "", by: "The Clarendon (cheapest staff menu)", checked: false, staff: true,
  note: "Staff meal — one portion, priced from the ingredient list. Change quantities to match what the kitchen actually serves.",
  lines: r.lines.map((l) => (l[0] === "c" ? { t: "c", text: l[2], cost: l[1] } : { t: "i", id: l[0], q: l[1], u: l[2] })) });
function staffRecipeCost(r) { const d = S.dishes[r.id] || recipeDish(r); return dishCost(d); }
async function smBuildCheapest() {
  const c = smCfg(), had = c.days.slice(0, c.length).some((d) => d && d.items && d.items.length);
  const mains = Math.max(1, Math.round(num(c.heads) || 20)), veg = Math.max(1, Math.round(mains * 0.15)), bk = Math.round(num(c.bkHeads) || 10);
  if (had && !confirm(`Replace the current ${c.length}-day staff menu with the cheapest 7-day menu (${mains} mains a day of which ${veg} vegetarian, ${bk} staff breakfasts)?`)) return;
  const missing = [];
  for (const r of STAFF_RECIPES) { if (!S.dishes[r.id]) await Data.put("dishes", recipeDish(r)); r.lines.forEach((l) => { if (l[0] !== "c" && !S.ingredients[l[0]]) missing.push(l[0]); }); }
  c.length = 7; c.days = STAFF_WEEK.map((id) => ({ items: [{ dish: id, portions: mains - veg }, { dish: "staff-veg-chilli", portions: veg }, ...(bk ? [{ dish: "staff-breakfast", portions: bk }] : [])] }));
  while (c.days.length < 14) c.days.push({ items: [] });
  await OPS.put("cfg__staffmenu", c);
  toast(missing.length ? `Staff menu built — ${[...new Set(missing)].length} ingredient(s) not on David's list, costed at £0: ${[...new Set(missing)].join(", ")}` : "Cheapest 7-day staff menu built from David's prices");
  vStaffMenu();
}
async function smSetBk(v) { const c = smCfg(); c.bkHeads = num(v) || 0; await OPS.put("cfg__staffmenu", c); vStaffMenu(); }
function smCheapestCard() {
  const c = smCfg(), rows = STAFF_RECIPES.map((r) => ({ r, cost: staffRecipeCost(r), have: !!S.dishes[r.id] })).sort((a, b) => a.cost - b.cost);
  const mains = rows.filter((x) => !x.r.bk && !x.r.veg), bk = rows.find((x) => x.r.bk), veg = rows.find((x) => x.r.veg);
  const avgMain = mains.reduce((t, x) => t + x.cost, 0) / Math.max(1, mains.length), heads = num(c.heads) || 20, bkH = num(c.bkHeads) || 10, vegN = Math.max(1, Math.round(heads * 0.15));
  const day = avgMain * (heads - vegN) + (veg ? veg.cost * vegN : 0) + (bk ? bk.cost * bkH : 0);
  return `<div class="card noprint"><div class="row"><h2 style="margin:0">Cheapest staff menu</h2><span class="sp"></span><div><label class="l" style="margin:0">Staff breakfasts a day</label><input class="in" style="width:90px" inputmode="numeric" value="${c.bkHeads ?? 10}" onchange="smSetBk(this.value)"></div><button class="btn gold" style="margin-left:10px" onclick="smBuildCheapest()">Build the 7-day menu</button></div>
   <p class="muted small" style="margin:6px 0 10px">Burgers, chips, fish, a curry, pasta and a Sunday roast — each one portion, priced from David's ingredient list, so the cost follows his prices. A vegetarian chilli every day (about 15% of portions) and staff breakfast at cost. Staff meals are a cost only; the day's cost goes into the P&L.</p>
   <div class="scroll"><table><tr><th>Dish</th><th>Day</th><th class="n">Cost a portion</th><th></th></tr>${rows.map((x) => `<tr${x.have ? ` class="click" onclick="nav('dish','${x.r.id}')"` : ""}><td>${esc(x.r.name)}</td><td class="muted small">${x.r.bk ? "every day, breakfast" : x.r.veg ? "every day, vegetarian" : OPS.DOW[STAFF_WEEK.indexOf(x.r.id)]}</td><td class="n"><b>${gbp(x.cost)}</b></td><td class="small muted">${x.have ? "in Dishes — tap to change" : "added when you build the menu"}</td></tr>`).join("")}</table></div>
   <p class="small" style="margin-top:8px">For ${heads} staff a day (${vegN} vegetarian) and ${bkH} staff breakfasts: about <b>${gbp(day)} a day</b>, <b>${gbp(day * 7)} a week</b>, ${gbp(day / Math.max(1, heads))} a head for the main meal. Change "Staff fed a day" above to match the rota.</p></div>`;
}

/* ═════════ 2027 JAN–MAR TRADING PLAN ═════════ */
const PLAN_DEF = { from: "2027-01-01", to: "2027-03-31", season: { "01": 0.65, "02": 0.75, "03": 0.85 }, spend: null, margin: 0.1,
  hours: { bkFoh: 10, ldChef: 9, ldFoh: 14, barH: 7, coversPerFoh: 30, coversPerChef: 45 }, minLD: 0 };
function planCfg() { const c = S.docs.cfg__plan || {}; return { ...PLAN_DEF, ...c, season: { ...PLAN_DEF.season, ...(c.season || {}) }, hours: { ...PLAN_DEF.hours, ...(c.hours || {}) } }; }
async function planSet(path, v) { const c = JSON.parse(JSON.stringify(S.docs.cfg__plan || {})); const ks = path.split("."); let o = c; ks.slice(0, -1).forEach((k) => (o = o[k] = o[k] || {})); o[ks[ks.length - 1]] = v; await OPS.put("cfg__plan", c); vPlan(); }
function forwardRooms() { const f = S.docs.cfg__forward; const o = {}; if (f && f.rowsJson) try { JSON.parse(f.rowsJson).forEach(([d, r, a]) => (o[d] = { rooms: r, adults: a })); } catch (e) {} return o; }
async function planPullForward() {
  if (!GL.token()) return plSignIn();
  try { toast("Getting rooms on the books from Guestline…"); const j = await GL.get("hosrevBooks"); const days = j && j.snapshot && j.snapshot.days;
    if (!days || !days.length) return toast("Guestline didn't send any forward nights — try again in a few minutes");
    const rows = days.map((d) => [d.date, (d.totals && +d.totals.rooms) || 0, (d.totals && +d.totals.adults) || 0]).filter((r) => r[0]).sort((a, b) => a[0].localeCompare(b[0]));
    await OPS.put("cfg__forward", { at: Date.now(), serverTs: j.snapshot.ts || null, from: rows[0][0], to: rows[rows.length - 1][0], rowsJson: JSON.stringify(rows) });
    toast(`Rooms on the books: ${rows.length} nights, ${OPS.label(rows[0][0])} to ${OPS.label(rows[rows.length - 1][0])}`); vPlan();
  } catch (e) { toast("Couldn't reach Guestline: " + e.message); }
}

/* the model, from days that have Clarendon sales, actual staff cost and rooms sold (Nov–Dec) */
function planModel() {
  const H = hotelDays(), sb = S.docs.cfg__staffbook, yd = OPS.yesterday();
  const from = sb ? sb.from : "2026-11-01", to = sb ? (sb.to < yd ? sb.to : yd) : yd;
  const D = OPS.days(from, to).map((d) => { const x = plDay(d); return { d, wd: wdOf(d), x, rooms: H[d] ? H[d].rooms : null }; }).filter((r) => r.x.have && r.x.sales > 0);
  const withRooms = D.filter((r) => r.rooms != null);
  /* sales = weekday base + £ per room sold (least squares on rooms, weekday as a level shift) */
  let b = 0; if (withRooms.length >= 14) { const wdMean = WD.map((_, i) => { const A = withRooms.filter((r) => r.wd === i); return A.length ? [A.reduce((t, r) => t + r.x.sales, 0) / A.length, A.reduce((t, r) => t + r.rooms, 0) / A.length] : null; });
    let sxy = 0, sxx = 0; withRooms.forEach((r) => { const m = wdMean[r.wd]; const dx = r.rooms - m[1], dy = r.x.sales - m[0]; sxy += dx * dy; sxx += dx * dx; }); b = sxx ? Math.max(0, sxy / sxx) : 0; }
  const wd = WD.map((_, i) => { const A = D.filter((r) => r.wd === i), R = withRooms.filter((r) => r.wd === i), n = A.length || 1, avg = (f) => A.reduce((t, r) => t + (f(r) || 0), 0) / n;
    const rooms = R.length ? R.reduce((t, r) => t + r.rooms, 0) / R.length : null, sales = avg((r) => r.x.sales);
    return { n: A.length, sales, bk: avg((r) => (r.x.bk && r.x.bk.have ? r.x.bk.net : 0)), rooms, base: rooms != null ? sales - b * rooms : sales,
      mains: avg((r) => MEALS.filter((m) => m !== "Breakfast").reduce((t, m) => t + (r.x.meals[m] ? r.x.meals[m].mains || 0 : 0), 0)), ld: avg((r) => r.x.sales - (r.x.bk && r.x.bk.have ? r.x.bk.net : 0)) }; });
  const T = plSum(D.map((r) => r.x)); let cogs = T.sales ? (T.food + T.dcost) / T.sales : 0.32; const bkShareRoom = withRooms.length ? withRooms.reduce((t, r) => t + (r.x.bk && r.x.bk.have ? r.x.bk.net : 0), 0) / Math.max(1, withRooms.reduce((t, r) => t + r.rooms, 0)) : 0;
  const mainsAll = wd.reduce((t, w) => t + w.mains * w.n, 0), ldAll = wd.reduce((t, w) => t + w.ld * w.n, 0), spend = mainsAll > 20 ? ldAll / mainsAll : 30;
  /* staff: salaried F&B cost a day (paid whether open or not) and the all-in cost of an hourly hour, from the latest full month in the workbook */
  const rates = {}, rateNote = [], cfg0 = OPS.plCfg(); let salDay = 0, hourRate = 13.5, staffNote = "No staffing workbook yet: £13.50 an hour assumed and no salaried cost";
  if (sb && sb.months) { const m = Object.keys(sb.months).sort()[0], M = sb.months[m], days = M.daysCovered || 30, sal = M.people.filter((p) => p.type === "salaried"), hr = M.people.filter((p) => p.type === "hourly" && p.h > 0);
    salDay = sal.reduce((t, p) => t + p.cost, 0) / days; const hc = hr.reduce((t, p) => t + p.cost, 0), hh = hr.reduce((t, p) => t + p.h, 0); if (hh) hourRate = hc / hh;
    staffNote = `${new Date(m + "-15").toLocaleDateString("en-GB", { month: "long" })} workbook: ${sal.length} salaried people ${gbp(salDay)} a day (paid open or closed); hourly staff ${gbp(hourRate)} an hour all in`;
    ["Kitchen", "Restaurant", "Bar"].forEach((k) => { const A = hr.filter((p) => p.dept === k), c2 = A.reduce((t, p) => t + p.cost, 0), h2 = A.reduce((t, p) => t + p.h, 0); if (h2 > 20 && c2 / h2 >= 12.71) rates[k] = c2 / h2; else if (h2 > 20) rateNote.push(`${k} came out at ${gbp(c2 / h2)} an hour (below the £12.71 minimum: pay and rota hours do not line up that month), so the all-in average is used`); }); }
  ["Kitchen", "Restaurant", "Bar"].forEach((k) => (rates[k] = rates[k] || hourRate));
  /* food & drink cost: the new Jan–Mar menu's costing for food where David has costed enough of it, drinks as now */
  const q = typeof alcQ1Stats === "function" ? alcQ1Stats() : null, foodShare = T.sales ? T.net / T.sales : 0.75, drinkCost = T.drinks ? T.dcost / T.drinks : (cfg0.drinkPct ?? 0.3);
  let cogsSrc = `Nov–Dec actual mix (${MODE() === "actual" ? "Xero purchases" : "menu costing"})`;
  if (q && q.costed >= 10 && q.costPct) { cogs = foodShare * q.costPct + (1 - foodShare) * drinkCost; cogsSrc = `Jan–Mar menu: food ${pct(q.costPct)} cost (${q.costed} costed dishes${q.uncosted ? ", " + q.uncosted + " not costed yet" : ""}) × ${pct(foodShare)} of sales, drinks ${pct(drinkCost)}`; }
  return { D, b, wd, cogs, cogsSrc, spend, bkShareRoom, salDay, hourRate, rates, rateNote, staffNote, from, to, n: D.length, withRooms: withRooms.length, q };
}

function planDays() {
  const c = planCfg(), M = planModel(), F = forwardRooms(), cfg = OPS.plCfg(), sm = S.docs.cfg__staffmenu, h = c.hours;
  const util = (d) => utilDay(d), smDay = (d) => (sm && sm.start ? staffFoodOn(d) : 0);
  const spend = c.spend || M.spend, gp = 1 - M.cogs;
  return OPS.days(c.from, c.to).map((d) => {
    const wd = wdOf(d), W = M.wd[wd], fw = F[d], season = c.season[d.slice(5, 7)] ?? 0.8;
    const typical = W.rooms != null ? W.rooms * season : null, onBooks = fw ? fw.rooms : null, rooms = onBooks != null ? Math.max(onBooks, typical || 0) : typical;
    const sales = rooms != null && M.b ? Math.max(0, W.base * season + M.b * rooms) : W.sales * season;
    const bk = rooms != null && M.bkShareRoom ? rooms * M.bkShareRoom : W.bk * season, ld = Math.max(0, sales - bk), covers = spend ? ld / spend : 0;
    /* minimum crew: breakfast always (residents); lunch, dinner and bar only if open */
    const fohLD = Math.max(1, Math.ceil(covers / h.coversPerFoh)), chefLD = Math.max(1, Math.ceil(covers / h.coversPerChef));
    const ldHours = chefLD * h.ldChef + fohLD * (h.ldFoh / 2) + h.barH, barOnlyHours = h.ldChef + h.barH;
    const R = M.rates, costBk = h.bkFoh * R.Restaurant, costLD = chefLD * h.ldChef * R.Kitchen + fohLD * (h.ldFoh / 2) * R.Restaurant + h.barH * R.Bar, costBar = h.ldChef * R.Kitchen + h.barH * R.Bar, fixed = M.salDay + util(d) + smDay(d);
    const contribLD = ld * gp - costLD, contribBar = ld * 0.45 * gp - costBar;   // bar menu only: about 45% of lunch/dinner/bar takings, with one chef and the bar
    const mode = contribLD >= Math.max(contribBar, 0) || ld * gp >= costLD ? "Open" : contribBar > 0 ? "Bar menu only" : "Breakfast only";
    const opened = mode === "Open", barOnly = mode === "Bar menu only";
    const hourly = costBk + (opened ? costLD : barOnly ? costBar : 0), salesKept = bk + (opened ? ld : barOnly ? ld * 0.45 : 0);
    const cost = fixed + hourly + salesKept * M.cogs, profit = salesKept - cost, beFull = (fixed + costBk + costLD) / gp, target = beFull * (1 + c.margin);
    const hours = h.bkFoh + (opened ? ldHours : barOnly ? barOnlyHours : 0);
    return { d, wd, hours, onBooks, typical, rooms, sales, bk, ld, covers, mode, chefLD, fohLD, ldHours, costBk, costLD, costBar, fixed, hourly, salesKept, cost, profit, beFull, target, staffCost: M.salDay + hourly, contribLD };
  });
}

function vPlan() {
  const c = planCfg(), M = planModel(), P = planDays(), F = S.docs.cfg__forward, fw = forwardRooms(), cfg = OPS.plCfg();
  const months = [...new Set(P.map((p) => p.d.slice(0, 7)))], mn = (m) => new Date(m + "-15").toLocaleDateString("en-GB", { month: "long", year: "numeric" });
  const sum = (A, f) => A.reduce((t, x) => t + (f(x) || 0), 0), chip = (m) => `<span class="chip ${m === "Open" ? "c-ok" : m === "Bar menu only" ? "c-blue" : "c-warn"}">${m}</span>`;
  const byWd = WD.map((_, i) => { const A = P.filter((p) => p.wd === i && p.d.startsWith("2027-01")); const k = {}; A.forEach((p) => (k[p.mode] = (k[p.mode] || 0) + 1)); return { i, A, mode: Object.entries(k).sort((a, b) => b[1] - a[1])[0]?.[0] || "—" }; });
  $("#app").innerHTML = `<h1>2027 · January to March</h1><p class="sub">Which days to open The Clarendon, the fewest staff each day needs, and the sales needed to break even and to make a profit. Built from November–December's actual sales, staff cost and rooms sold, and the rooms already booked in Guestline.</p>
  ${freshStrip()}
  <div class="card"><div class="row"><h2 style="margin:0">Rooms on the books</h2><span class="sp"></span><button class="btn gold sm" onclick="planPullForward()">↻ Get latest from Guestline</button></div>
   <p class="muted small" style="margin:6px 0 0">${F ? `From Guestline's forward bookings, brought in ${new Date(F.at).toLocaleString("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}: ${OPS.label(F.from)} to ${OPS.label(F.to)}. Guestline holds the next 90 nights, so later dates fill in as they come into range.` : "Not brought in yet — press the button (it uses your HosBUSINESS sign-in). Until then the plan uses November–December's rooms for the same weekday × the season figure below."}
   Where few rooms are booked yet, the plan uses the larger of rooms on the books and the typical rooms for that weekday × the season figure (January ${pct(c.season["01"])}, February ${pct(c.season["02"])}, March ${pct(c.season["03"])} of November–December).</p></div>
  <div class="card"><div class="row"><h2 style="margin:0">Jan–Mar 2027 à la carte</h2><span class="sp"></span>${S.menus["m-alacarte-2027q1"] ? `<button class="btn ghost sm" onclick="nav('menu','m-alacarte-2027q1')">Open the menu ›</button>` : ""}<button class="btn ${S.menus["m-alacarte-2027q1"] ? "ghost" : "gold"} sm" onclick="alcLoadQ1()">${S.menus["m-alacarte-2027q1"] ? "Rebuild from the printed menu" : "Load the printed menu"}</button></div>
   <p class="muted small" style="margin:6px 0 0">${M.q ? `${M.q.costed} of ${M.q.costed + M.q.uncosted} dishes costed. Food cost ${M.q.costPct ? pct(M.q.costPct) : "—"} of menu prices (net of VAT), average main ${M.q.main ? gbp(M.q.main.net) : "—"} net. ${M.q.costed >= 10 ? "The plan uses this menu's food cost." : "The plan uses Nov–Dec's food cost until at least 10 dishes are costed."}` : "29 dishes from the printed menu, matched to David's January dishes; any not found are added for him to cost. Once loaded, the plan uses this menu's food cost."}</p></div>
  <div class="kpis">${months.map((m) => { const A = P.filter((p) => p.d.startsWith(m)); const o = A.filter((p) => p.mode === "Open").length, b = A.filter((p) => p.mode === "Bar menu only").length; return `<div class="kpi"><div class="l">${mn(m)}</div><div class="v ${sum(A, (p) => p.profit) >= 0 ? "gp-ok" : "gp-bad"}">${gbp(sum(A, (p) => p.profit))}</div><div class="d">forecast ${gbp(sum(A, (p) => p.salesKept))} sales · open ${o} · bar only ${b} · breakfast only ${A.length - o - b} days · target ${gbp(sum(A, (p) => p.target))}</div></div>`; }).join("")}</div>
  <div class="card"><h2>January at a glance: each day of the week</h2><p class="muted small" style="margin-top:-4px">The usual answer for each weekday in January. The day-by-day table below shows where a particular date differs (a busier booked night, say).</p>
   <div class="scroll"><table><tr><th>Day</th><th class="n">Rooms (likely)</th><th class="n">Forecast sales</th><th class="n">Lunch, dinner & bar</th><th class="n">Covers</th><th>Recommendation</th><th>Staff needed</th><th class="n">Staff cost</th><th class="n">Break-even sales</th><th class="n">Target (${pct(c.margin)} profit)</th><th class="n">Profit a day</th></tr>
   ${byWd.map((w) => { const A = w.A, n = A.length || 1, a = (f) => sum(A, f) / n, mode = w.mode, p0 = A[0] || {}; return `<tr><td><b>${WDL[w.i]}</b></td><td class="n">${Math.round(a((p) => p.rooms))}</td><td class="n"><b>${gbp(a((p) => p.sales))}</b></td><td class="n">${gbp(a((p) => p.ld))}</td><td class="n">${Math.round(a((p) => p.covers))}</td><td>${chip(mode)}</td>
     <td class="small" style="min-width:200px">${mode === "Open" ? `${Math.round(a((p) => p.chefLD))} hourly chef · ${Math.round(a((p) => p.fohLD))} FOH · 1 bar` : mode === "Bar menu only" ? "1 hourly chef · 1 bar" : "no lunch/dinner staff"}<div class="muted">+ salaried team + 2 breakfast FOH</div></td><td class="n">${gbp(a((p) => p.staffCost))}</td><td class="n">${gbp(a((p) => p.beFull))}</td><td class="n"><b>${gbp(a((p) => p.target))}</b></td><td class="n ${a((p) => p.profit) >= 0 ? "gp-ok" : "gp-bad"}">${gbp(a((p) => p.profit))}</td></tr>`; }).join("")}</table></div></div>
  ${months.map((m) => { const A = P.filter((p) => p.d.startsWith(m)); return `<div class="card"><h2>${mn(m)}: day by day</h2><div class="scroll"><table class="small"><tr><th>Day</th><th class="n">Booked</th><th class="n">Likely rooms</th><th class="n">Forecast sales</th><th class="n">Covers</th><th>Do</th><th class="n">Chefs</th><th class="n">FOH</th><th class="n">Bar</th><th class="n">Hourly hours</th><th class="n">Staff cost</th><th class="n">Break-even</th><th class="n">Target</th><th class="n">Profit</th></tr>
    ${A.map((p) => `<tr><td>${OPS.label(p.d)}</td><td class="n">${p.onBooks != null ? p.onBooks : "—"}</td><td class="n">${p.rooms != null ? Math.round(p.rooms) : "—"}</td><td class="n"><b>${gbp(p.salesKept)}</b>${p.mode !== "Open" ? `<div class="muted">${gbp(p.sales)} if open</div>` : ""}</td><td class="n">${p.mode === "Open" ? Math.round(p.covers) : "—"}</td><td>${chip(p.mode)}</td>
      <td class="n">${p.mode === "Open" ? p.chefLD : p.mode === "Bar menu only" ? 1 : 0}</td><td class="n">${p.mode === "Open" ? p.fohLD : 0} <span class="muted">+2 bkft</span></td><td class="n">${p.mode === "Breakfast only" ? 0 : 1}</td><td class="n">${Math.round(p.hours)}h</td><td class="n">${gbp(p.staffCost)}</td><td class="n">${gbp(p.beFull)}</td><td class="n"><b>${gbp(p.target)}</b></td><td class="n ${p.profit >= 0 ? "gp-ok" : "gp-bad"}">${gbp(p.profit)}</td></tr>`).join("")}
    <tr class="foot"><td><b>${A.length} days</b></td><td></td><td></td><td class="n"><b>${gbp(sum(A, (p) => p.salesKept))}</b></td><td></td><td></td><td colspan="3"></td><td class="n">${Math.round(sum(A, (p) => p.hours))}h</td><td class="n">${gbp(sum(A, (p) => p.staffCost))}</td><td class="n">${gbp(sum(A, (p) => p.beFull))}</td><td class="n"><b>${gbp(sum(A, (p) => p.target))}</b></td><td class="n ${sum(A, (p) => p.profit) >= 0 ? "gp-ok" : "gp-bad"}"><b>${gbp(sum(A, (p) => p.profit))}</b></td></tr></table></div></div>`; }).join("")}
  <div class="card"><h2>How the plan works — change any figure</h2>
   <table class="small" style="max-width:900px">
    <tr><td><b>History used</b></td><td>${M.n} days with sales, ${OPS.label(M.from)} to ${OPS.label(M.to)}${M.withRooms ? `, ${M.withRooms} with rooms sold from the staffing workbook` : " (no rooms sold yet — upload the staffing workbook)"}. Each extra room sold brings about <b>${gbp(M.b)}</b> of Clarendon sales; the rest is the weekday's base.</td></tr>
    <tr><td><b>Food & drink cost</b></td><td>${pct(M.cogs)} of sales — ${M.cogsSrc} — so ${pct(1 - M.cogs)} gross profit.${M.q ? ` Menu: average main ${M.q.main ? gbp(M.q.main.net) : "—"} net, starter + main + dessert ${gbp(M.q.spend)} net.` : ""}</td></tr>
    <tr><td><b>Staff</b></td><td>${M.staffNote}. Per hour by team: kitchen ${gbp(M.rates.Kitchen)}, restaurant ${gbp(M.rates.Restaurant)}, bar ${gbp(M.rates.Bar)} (from the staffing workbook)${M.rateNote.length ? ". " + M.rateNote.join("; ") : ""}. Salaried staff are a cost every day, open or closed — closing only saves hourly shifts.</td></tr>
    <tr><td><b>Fixed each day</b></td><td>Salaried F&B ${gbp(M.salDay)} + utilities ${gbp(utilDay(c.from))} (F&B share) + staff meals ${gbp(S.docs.cfg__staffmenu && S.docs.cfg__staffmenu.start ? staffFoodOn(c.from) : 0)} (staff menu).</td></tr>
    <tr><td><b>Open / bar menu / breakfast only</b></td><td>Open when lunch, dinner and bar gross profit covers the extra hourly staff for them; otherwise a bar menu (one chef, the bar) if that pays; otherwise breakfast only for residents. Breakfast always runs.</td></tr>
    <tr><td><b>Break-even sales</b></td><td>All the day's costs with the restaurant open ÷ gross profit %. <b>Target</b> = break-even + ${pct(c.margin)}.</td></tr></table>
   <div class="f3" style="margin-top:12px">
    ${["01", "02", "03"].map((k) => `<div><label class="l">${new Date("2027-" + k + "-15").toLocaleDateString("en-GB", { month: "long" })} demand vs Nov–Dec %</label><input class="in" value="${Math.round(c.season[k] * 100)}" onchange="planSet('season.${k}',(num(this.value)||80)/100)"></div>`).join("")}
    <div><label class="l">Average spend a cover (lunch/dinner, net)</label><input class="in" value="${(c.spend || M.spend).toFixed(2)}" onchange="planSet('spend',num(this.value)||null)"><div class="muted small">from Nov–Dec: ${gbp(M.spend)}</div></div>
    <div><label class="l">Profit aimed for %</label><input class="in" value="${Math.round(c.margin * 100)}" onchange="planSet('margin',(num(this.value)||0)/100)"></div>
    <div><label class="l">Covers per front-of-house person</label><input class="in" value="${c.hours.coversPerFoh}" onchange="planSet('hours.coversPerFoh',num(this.value)||30)"></div>
    <div><label class="l">Covers per hourly chef</label><input class="in" value="${c.hours.coversPerChef}" onchange="planSet('hours.coversPerChef',num(this.value)||45)"></div>
    <div><label class="l">Breakfast FOH hours (hourly)</label><input class="in" value="${c.hours.bkFoh}" onchange="planSet('hours.bkFoh',num(this.value)||0)"></div>
    <div><label class="l">Chef shift, lunch & dinner (hours)</label><input class="in" value="${c.hours.ldChef}" onchange="planSet('hours.ldChef',num(this.value)||9)"></div>
    <div><label class="l">FOH hours for 2 people, lunch & dinner</label><input class="in" value="${c.hours.ldFoh}" onchange="planSet('hours.ldFoh',num(this.value)||14)"></div>
    <div><label class="l">Bar shift (hours)</label><input class="in" value="${c.hours.barH}" onchange="planSet('hours.barH',num(this.value)||7)"></div></div></div>`;
}

/* ═════════ À LA CARTE JAN–MAR 2027 (from the printed menu) ═════════
   Each line is matched to David's dish by name (his January dishes are already in The Clarendon). A dish that can't be found is
   added as an empty dish so it shows in "Still to cost" for David. Prices are menu prices inc VAT. */
const ALC_Q1 = [
  ["Starters", "Soup of the Day", 7.5, ["soup", "day"], "G · GFA", "Homemade focaccia"],
  ["Starters", "Crab Panna Cotta", null, ["crab", "pann"], "Cr · Mi · Mu · G · E · Su · GFA", "Lime-dressed white crab, dill aioli, grapefruit, orange, pickled fennel salad, sourdough croûte. DBB supplement £4.00. Price not on the menu yet."],
  ["Starters", "Pulled Braised Beef Cheek", 11.95, ["beef", "ch"], "Ce · Mi · G · E · Su · GFA", "Potato terrine, shallot purée, grated Parmesan"],
  ["Starters", "Padrón Peppers", 9.95, ["padr", "pepper"], "", "Chilli flakes, confit garlic oil"],
  ["Starters", "Potted Mackerel Pâté", 11.95, ["potted", "mackerel"], "F · Mi · G · Su · GFA", "Pickled cucumber & fennel salad, sourdough croûtes"],
  ["Mains", "Sweet Potato & Five Bean Vegan Burger", 18, ["vegan", "burger"], "G · Su · GFA", "Brioche bun, chef's tomato & chilli jam, baby gem, tomato, skin-on fries"],
  ["Mains", "Classic Caesar Salad", 16.5, ["caesar"], "F · Mi · Mu · G · E · GFA", "Torn sourdough croûtes, anchovy, shaved Parmesan. Add chicken £6 · add salmon £6"],
  ["Mains", "Beer-Battered Fish", 21.95, ["beer", "battered", "fish"], "F · Mu · G · E · Su", "Triple-cooked chips, minted crushed peas, homemade tartare sauce"],
  ["Mains", "Garlic & Thyme Brined Breast of Chicken", 23.95, [["chicken", "supreme"], ["brined", "chicken"], ["garlic", "thyme", "chicken"]], "Mi · Mu · Su", "Fondant potato, braised hispi cabbage, burnt onion purée, red wine jus"],
  ["Mains", "Pan-Fried Sea Bass", 25.95, ["sea ?bass|seabass"], "F · Mi", "Paprika crushed potatoes, leeks, red pepper & feta coulis, charred spring onions"],
  ["Mains", "Vegan Winter Squash & Pearl Barley Risotto", 16.95, ["squash|barley", "risotto"], "Ce · Se", "Beetroot, watercress"],
  ["From the Grill", "Premium Steak Burger", 20.95, ["premium", "steak", "burger"], "Mi · Mu · G · E · GFA", "Two 4oz patties, streaky bacon, caramelised onions, smoked applewood cheese, relish, brioche bun"],
  ["From the Grill", "10oz Ribeye Steak", 29, ["ribeye"], "Mu · G · Su", "Garlic & thyme roast tomato, triple-cooked chips, beer-battered onion ring, rocket & watercress salad"],
  ["From the Grill", "8oz Rump Steak", 25, ["rump"], "Mu · G · Su", "Garlic & thyme roast tomato, triple-cooked chips, beer-battered onion ring, rocket & watercress salad"],
  ["Sauces", "Peppercorn sauce", 3.5, ["peppercorn"], "Ce · Mi · Su", "p_peppercorn|One free with a steak · £3.50 with any other dish"],
  ["Sauces", "Red Wine Jus", 3.5, ["red wine jus|^jus"], "Ce · Mi · Su", "p_jus|One free with a steak · £3.50 with any other dish"],
  ["Sauces", "Garlic Butter", 3.5, ["garlic butter"], "Mi", "p_garlic_butter|One free with a steak · £3.50 with any other dish"],
  ["Sides", "Creamy Mash", 4.5, ["creamy mash"], "Mi", ""], ["Sides", "Skin-On Fries", 4.5, ["skin on fries"], "G · GFA", ""],
  ["Sides", "Triple-Cooked Chips", 4.5, ["triple cooked chips"], "G", ""], ["Sides", "Onion Ring", 4.5, ["onion ring"], "G · GFA", ""],
  ["Sides", "House Salad", 4.5, ["house salad"], "", ""], ["Sides", "Grilled Tenderstem", 4.5, ["tenderstem"], "Mu · Su", ""], ["Sides", "Seasonal Greens", 4.5, ["seasonal greens"], "", ""],
  ["Desserts", "Warm Treacle Tart", 8, ["treacle"], "Mi · G · E · TN · Su", "Toffee sauce, rum & raisin ice cream, almond tuile"],
  ["Desserts", "Chocolate & Orange Marquise", 8, ["marquise"], "Mi · G · E", "Honeycomb, orange compote, candied orange"],
  ["Desserts", "Pavlova", 8, ["pavlova"], "Mi · E · Su", "Winter berry compote, red wine poached pears, vanilla Chantilly"],
  ["Desserts", "Vegan Chocolate & Orange Mousse", 8, ["vegan", "chocolate", "mousse"], "", ""],
  ["Desserts", "Selection of Cheeses", 14.5, ["selection", "chees"], "Ce · Mi · G · Su · GFA", "Grapes, celery, crackers, apricot chutney"]
];
function alcFind(keys) {
  if (Array.isArray(keys[0])) { for (const k of keys) { const d = alcFind(k); if (d) return d; } return null; }
  const C = Object.values(S.dishes).filter((d) => !d.staff).map((d) => ({ d, n: norm(d.name) })).filter((x) => keys.every((k) => new RegExp(k.replace(/ /g, "\\s?"), "i").test(x.n)));
  return C.sort((a, b) => (dishCost(b.d) > 0) - (dishCost(a.d) > 0) || (b.d.checked ? 1 : 0) - (a.d.checked ? 1 : 0) || (b.d.lines || []).length - (a.d.lines || []).length)[0]?.d || null;
}
async function alcLoadQ1() {
  const id = "m-alacarte-2027q1", had = S.menus[id]; if (had && !confirm("Rebuild the Jan–Mar 2027 à la carte menu from the printed menu? Prices you've changed on it will be put back to the printed prices.")) return;
  const items = [], made = [], found = [];
  for (const [section, name, price, keys, allergens, desc] of ALC_Q1) {
    let d = alcFind(keys);
    let prep = null, dsc = desc; if (/^p_\w+\|/.test(desc)) { prep = desc.split("|")[0]; dsc = desc.split("|")[1]; }
    if (!d) { d = { id: "d-q1-" + norm(name).replace(/ /g, "-"), name, section, desc: dsc, allergens, lines: prep && S.preps[prep] ? [{ t: "p", id: prep, q: 1 }] : [], by: S.user, checked: false, note: "Added from the Jan–Mar 2027 menu — David to cost it." }; if (!S.dishes[d.id]) await Data.put("dishes", d); else d = S.dishes[d.id]; made.push(name); } else found.push(name);
    items.push({ dish: d.id, section, price });
  }
  await Data.put("menus", { id, name: "À la carte · Jan–Mar 2027", type: "alacarte", items, note: "From the printed menu (Brandon-Hall-A-la-Carte-Menu-Jan-Mar-2027.pdf). Crab panna cotta has no price on the menu yet. Caesar: add chicken or salmon £6." });
  toast(`Jan–Mar menu loaded: ${found.length} dishes matched to David's, ${made.length} added for him to cost${made.length ? " (" + made.join(", ") + ")" : ""}`); nav("menu", id);
}
/* the new menu's food cost %: each costed dish's cost against its price net of VAT, weighted as a starter + main + dessert */
function alcQ1Stats() {
  const m = S.menus["m-alacarte-2027q1"]; if (!m) return null; const vat = 1 + (S.settings.vat ?? 0.2);
  const rows = m.items.map((it) => { const d = S.dishes[it.dish], c = d ? dishCost(d) : 0, p = num(it.price); return { s: it.section, c, net: p ? p / vat : 0, ok: c > 0 && p > 0 }; });
  const sec = (re) => { const A = rows.filter((r) => re.test(r.s) && r.ok); return A.length ? { c: A.reduce((t, r) => t + r.c, 0) / A.length, net: A.reduce((t, r) => t + r.net, 0) / A.length, n: A.length } : null; };
  const st = sec(/starter/i), mn = sec(/main|grill/i), de = sec(/dessert/i), costed = rows.filter((r) => r.ok).length, uncosted = rows.filter((r) => !r.ok).length;
  const parts = [mn, st, de].filter(Boolean), c = parts.reduce((t, x) => t + x.c, 0), net = parts.reduce((t, x) => t + x.net, 0);
  return { costPct: net ? c / net : null, spend: net, costed, uncosted, main: mn, starter: st, dessert: de };
}
