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
const PLAN_DEF = { from: "2027-01-01", to: "2027-03-31", season: { "01": 0.65, "02": 0.75, "03": 0.85 }, spend: null, margin: 0.3,
  hours: { bkStart: 6.5, lunStart: 12, dinStart: 17, bkH: 4, lunH: 4, dinH: 6, barH: 7, bkCovPerFoh: 35, covPerFoh: 20, covPerChef: 30, lunMin: 0, bkFoh: 10, ldChef: 9, ldFoh: 14, coversPerFoh: 30, coversPerChef: 45 }, minLD: 0 };
function planCfg() { const c = S.docs.cfg__plan || {}; return { ...PLAN_DEF, ...c, season: { ...PLAN_DEF.season, ...(c.season || {}) }, hours: { ...PLAN_DEF.hours, ...(c.hours || {}) } }; }
async function planSet(path, v) { const c = JSON.parse(JSON.stringify(S.docs.cfg__plan || {})); const ks = path.split("."); let o = c; ks.slice(0, -1).forEach((k) => (o = o[k] = o[k] || {})); o[ks[ks.length - 1]] = v; await OPS.put("cfg__plan", c); render(); }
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
    const lun = (r) => (r.x.meals.Lunch ? r.x.meals.Lunch.net : 0) + (r.x.mealDrinks.Lunch || 0);
    return { n: A.length, sales, lunch: avg(lun), lunDrinks: avg((r) => r.x.mealDrinks.Lunch || 0), bkCov: avg((r) => (r.x.bk && r.x.bk.have ? r.x.bk.covers : 0)), bk: avg((r) => (r.x.bk && r.x.bk.have ? r.x.bk.net : 0)), rooms, base: rooms != null ? sales - b * rooms : sales,
      mains: avg((r) => MEALS.filter((m) => m !== "Breakfast").reduce((t, m) => t + (r.x.meals[m] ? r.x.meals[m].mains || 0 : 0), 0)), ld: avg((r) => r.x.sales - (r.x.bk && r.x.bk.have ? r.x.bk.net : 0)) }; });
  const T = plSum(D.map((r) => r.x)); let cogs = T.sales ? (T.food + T.dcost) / T.sales : 0.32; const bkShareRoom = withRooms.length ? withRooms.reduce((t, r) => t + (r.x.bk && r.x.bk.have ? r.x.bk.net : 0), 0) / Math.max(1, withRooms.reduce((t, r) => t + r.rooms, 0)) : 0;
  const bkCovRoom = withRooms.length ? withRooms.reduce((t, r) => t + (r.x.bk && r.x.bk.have ? r.x.bk.covers : 0), 0) / Math.max(1, withRooms.reduce((t, r) => t + r.rooms, 0)) : 0;
  /* lunch, dinner and bar takings against rooms sold: a non-resident base for each weekday plus £ per room */
  let ldB = 0; if (withRooms.length >= 14) { const ldOf = (r) => r.x.sales - (r.x.bk && r.x.bk.have ? r.x.bk.net : 0), mx = withRooms.reduce((t, r) => t + r.rooms, 0) / withRooms.length, my = withRooms.reduce((t, r) => t + ldOf(r), 0) / withRooms.length;
    let sxy = 0, sxx = 0; withRooms.forEach((r) => { sxy += (r.rooms - mx) * (ldOf(r) - my); sxx += (r.rooms - mx) ** 2; }); ldB = sxx ? Math.max(0, sxy / sxx) : 0; }
  wd.forEach((w) => (w.ldBase = w.rooms != null ? Math.max(0, w.ld - ldB * w.rooms) : w.ld));
  const mainsAll = wd.reduce((t, w) => t + w.mains * w.n, 0), ldAll = wd.reduce((t, w) => t + w.ld * w.n, 0), spend = mainsAll > 20 ? ldAll / mainsAll : 30;
  /* staff: salaried F&B cost a day (paid whether open or not) and the all-in cost of an hourly hour, from the latest full month in the workbook */
  const salWeek = { Kitchen: 0, Restaurant: 0, Bar: 0 }, salPeople = [];
  const rates = {}, rateNote = [], cfg0 = OPS.plCfg(); let salDay = 0, hourRate = 13.5, staffNote = "No staffing workbook yet: £13.50 an hour assumed and no salaried cost";
  if (sb && sb.months) { const m = Object.keys(sb.months).sort()[0], M = sb.months[m], days = M.daysCovered || 30, sal = M.people.filter((p) => p.type === "salaried"), hr = M.people.filter((p) => p.type === "hourly" && p.h > 0);
    salDay = sal.reduce((t, p) => t + p.cost, 0) / days; sal.forEach((p) => { const wk = (p.wh || p.h || 0) / (days / 7); if (salWeek[p.dept] != null) salWeek[p.dept] += wk; salPeople.push({ n: p.n, dept: p.dept, wk }); }); const hc = hr.reduce((t, p) => t + p.cost, 0), hh = hr.reduce((t, p) => t + p.h, 0); if (hh) hourRate = hc / hh;
    staffNote = `${new Date(m + "-15").toLocaleDateString("en-GB", { month: "long" })} workbook: ${sal.length} salaried people ${gbp(salDay)} a day (paid open or closed); hourly staff ${gbp(hourRate)} an hour all in`;
    ["Kitchen", "Restaurant", "Bar"].forEach((k) => { const A = hr.filter((p) => p.dept === k), c2 = A.reduce((t, p) => t + p.cost, 0), h2 = A.reduce((t, p) => t + p.h, 0); if (h2 > 20 && c2 / h2 >= 12.71) rates[k] = c2 / h2; else if (h2 > 20) rateNote.push(`${k} came out at ${gbp(c2 / h2)} an hour (below the £12.71 minimum: pay and rota hours do not line up that month), so the all-in average is used`); }); }
  ["Kitchen", "Restaurant", "Bar"].forEach((k) => (rates[k] = rates[k] || hourRate));
  /* food & drink cost: the new Jan–Mar menu's costing for food where David has costed enough of it, drinks as now */
  const q = typeof alcQ1Stats === "function" ? alcQ1Stats() : null, foodShare = T.sales ? T.net / T.sales : 0.75, drinkCost = T.drinks ? T.dcost / T.drinks : (cfg0.drinkPct ?? 0.3);
  let cogsSrc = `Nov–Dec actual mix (${MODE() === "actual" ? "Xero purchases" : "menu costing"})`;
  if (q && q.costed >= 10 && q.costPct) { cogs = foodShare * q.costPct + (1 - foodShare) * drinkCost; cogsSrc = `Jan–Mar menu: food ${pct(q.costPct)} cost (${q.costed} costed dishes${q.uncosted ? ", " + q.uncosted + " not costed yet" : ""}) × ${pct(foodShare)} of sales, drinks ${pct(drinkCost)}`; }
  const ldSales = T.sales - T.bk.net, drkShare = ldSales > 0 ? Math.min(0.9, T.drinks / ldSales) : 0.35;
  const EH = typeof evData === "function" && evData() ? evSum(OPS.days(from, to)) : null, evCostShare = EH && EH.total > 100 ? EH.cost / EH.total : 0.25;
  return { D, b, ldB, wd, cogs, cogsSrc, drkShare, evCostShare, spend, bkShareRoom, bkCovRoom, salWeek, salPeople, salDay, hourRate, rates, rateNote, staffNote, from, to, n: D.length, withRooms: withRooms.length, q };
}

/* ── one day's plan. Breakfast runs every day. Lunch and dinner each open only if their gross profit pays for the staff they need;
   dinner can drop to a bar menu (one chef and the bar). Staff per shift scale with covers, never below one per role. ── */
function planDayCalc(M, c, d, wd, rooms, W, season) {
  const h = c.hours, R = M.rates, gp = 1 - M.cogs, spend = c.spend || M.spend, sm = S.docs.cfg__staffmenu;
  const bk = rooms != null && M.bkShareRoom ? rooms * M.bkShareRoom : W.bk * season, rest = rooms != null ? Math.max(0, (W.ldBase ?? W.ld) * season + (M.ldB || 0) * rooms) : W.ld * season, sales = bk + rest;
  const lunShare = W.sales - W.bk > 0 ? Math.min(1, W.lunch / (W.sales - W.bk)) : 0.25, lunDrk = W.lunch > 0 ? Math.min(1, (W.lunDrinks || 0) / W.lunch) : 0, lun0 = rest * lunShare, lun = c.lunchOn ? lun0 : lun0 * (1 - lunDrk), din = rest - lun0 + (c.lunchOn ? 0 : lun0 * lunDrk);
  const bkCov = rooms != null && M.bkCovRoom ? rooms * M.bkCovRoom : W.bkCov * season, lunCov = spend ? lun / (spend * 0.8) : 0, dinCov = spend ? din / spend : 0;
  const bkS = { chef: 1, foh: Math.max(1, Math.ceil(bkCov / h.bkCovPerFoh)), bar: 0, hrs: h.bkH };
  const lunS = { chef: 1, foh: Math.max(1, Math.ceil(lunCov / h.covPerFoh)), bar: 0, hrs: h.lunH };
  const dinS = { chef: Math.max(1, Math.ceil(dinCov / h.covPerChef)), foh: Math.max(1, Math.ceil(dinCov / h.covPerFoh)), bar: 1, hrs: h.dinH };
  const barS = { chef: 1, foh: 0, bar: 1, hrs: h.dinH };
  const cost = (s, evening) => (s.chef * R.Kitchen + s.foh * R.Restaurant) * s.hrs + s.bar * R.Bar * (evening ? h.barH : s.hrs);
  const dinMinCost = cost({ chef: 1, foh: 1, bar: 1, hrs: h.dinH }, true);
  let lunOpen = !!c.lunchOn && lun * gp >= cost(lunS) && lunCov >= (h.lunMin || 0);
  const dinBEx = spend ? Math.ceil(dinMinCost / (gp * spend)) : 0, dinFull = din * gp - cost(dinS, true), dinBar = din * 0.45 * gp - cost(barS, true), dinMode0 = dinFull >= 0 && Math.round(dinCov) >= dinBEx ? "Open" : dinBar > 0 ? "Bar menu" : "Closed";
  /* a day set by hand (click it on the calendar): "closed" closes the restaurant — lunch and dinner; breakfast and events still run — "open" opens it */
  const ov = (c.ovr || {})[d]; let dinMode = dinMode0; const lunOpen0 = lunOpen;
  if (ov === "closed") { dinMode = "Closed"; lunOpen = false; } else if (ov === "open") { dinMode = "Open"; lunOpen = !!c.lunchOn; }
  const shifts = [["Breakfast", bkS, true], ["Lunch", lunS, lunOpen], ["Dinner", dinMode === "Bar menu" ? barS : dinS, dinMode !== "Closed"]];
  const salesKept = bk + (lunOpen ? lun : 0) + (dinMode === "Open" ? din : dinMode === "Bar menu" ? din * 0.45 : 0);
  const team = { Kitchen: 0, Restaurant: 0, Bar: 0 }; shifts.forEach(([n, s, on]) => { if (!on) return; team.Kitchen += s.chef * s.hrs; team.Restaurant += s.foh * s.hrs; team.Bar += s.bar * (n === "Dinner" ? h.barH : s.hrs); });
  const fixed = M.salDay + utilDay(d) + (sm && sm.start ? staffFoodOn(d) : 0);
  /* dinner covers that make opening worth it: to cover the smallest dinner team, and to make the margin aimed for on dinner */
  const dinBE = spend ? Math.ceil(dinMinCost / (gp * spend)) : null, dinMargin = spend && gp > c.margin ? Math.ceil(dinMinCost / ((gp - c.margin) * spend)) : null;
  return { d, wd, rooms, sales, bk, lun, din, bkCov, lunCov, dinCov, bkS, lunS, dinS, barS, lunOpen, dinMode, dinMode0, lunOpen0, ov: ov || null, shifts, salesKept, team, fixed, util: utilDay(d), dinBE, dinMargin };
}
function planFinish(days, M, c) {   /* salaried staff work first each week; then cost, profit, break-even and the margin target */
  const R = M.rates, gp = 1 - M.cogs, wk = {}; days.forEach((p) => { const k = OPS.monday(p.d); (wk[k] = wk[k] || []).push(p); });
  Object.values(wk).forEach((A) => { const share = A.length / 7;
    ["Kitchen", "Restaurant", "Bar"].forEach((t) => { const need = A.reduce((s, p) => s + p.team[t], 0), cover = Math.min(need, (M.salWeek[t] || 0) * share), left = need - cover;
      A.forEach((p) => { p.hourly = p.hourly || { Kitchen: 0, Restaurant: 0, Bar: 0 }; p.hourly[t] = need ? p.team[t] * left / need : 0; }); }); });
  days.forEach((p) => { p.hourlyHours = p.hourly.Kitchen + p.hourly.Restaurant + p.hourly.Bar; p.hourlyCost = p.hourly.Kitchen * R.Kitchen + p.hourly.Restaurant * R.Restaurant + p.hourly.Bar * R.Bar;
    p.staffCost = M.salDay + p.hourlyCost; p.cogs = p.salesKept * M.cogs;
    p.bkKept = p.bk; p.ldKept = p.salesKept - p.bk; p.drinks = p.ldKept * (M.drkShare || 0); p.food = p.ldKept - p.drinks;   // drinks: the share of lunch, dinner & bar takings drinks were in Nov–Dec
    p.evRev = p.ev ? p.ev.nett : 0; p.evCost = p.evRev * (M.evCostShare || 0.25); p.revenue = p.salesKept + p.evRev;
    p.cost = p.fixed + p.hourlyCost + p.cogs + p.evCost; p.profit = p.revenue - p.cost; p.margin = p.revenue ? p.profit / p.revenue : null;
    p.beFull = (p.fixed + p.hourlyCost) / gp; p.target = gp > c.margin ? (p.fixed + p.hourlyCost) / (gp - c.margin) : null;
    p.mode = p.dinMode === "Open" ? (p.lunOpen ? "Open all day" : "Dinner open") : p.dinMode === "Bar menu" ? "Bar menu evening" : "Dinner closed"; });
  return days;
}
/* pick-up: the share of a night's final rooms usually on the books this many days before (a standard hotel booking curve until
   Brandon Hall's own pace is recorded). Rooms expected = on the books now ÷ that share, at most 115. */
const PLAN_PACE = [[0, 1], [3, 0.92], [7, 0.85], [14, 0.75], [30, 0.6], [60, 0.45], [90, 0.35], [400, 0.3]];
function paceShare(lead) { for (let i = 1; i < PLAN_PACE.length; i++) { const [l0, s0] = PLAN_PACE[i - 1], [l1, s1] = PLAN_PACE[i]; if (lead <= l1) return s0 + (s1 - s0) * (Math.max(0, lead) - l0) / (l1 - l0); } return 0.3; }
function planEvents(d) { const E = typeof evData === "function" ? evData() : null; if (!E) return null; const A = E.bookings.filter((b) => b.d === d && !EV_GONE.test(b.st || ""));
  const prov = (b) => /prov|enq|tent|hold|option|quote/i.test(b.st || "");
  return A.length ? { n: A.length, nett: A.reduce((t, b) => t + (b.nett || 0), 0), conf: A.filter((b) => !prov(b)).reduce((t, b) => t + (b.nett || 0), 0), prov: A.some(prov), what: A.map((b) => (b.desc || "Function").slice(0, 40)) } : null; }
function planDays() {
  const c = planCfg(), M = planModel(), F = forwardRooms(), today = OPS.yesterday() > "" ? OPS.day(OPS.yesterday(), 1) : null;
  return planFinish(OPS.days(c.from, c.to).map((d) => { const wd = wdOf(d), W = M.wd[wd], fw = F[d], season = c.season[d.slice(5, 7)] ?? 0.8;
    const typical = W.rooms != null ? W.rooms * season : null, onBooks = fw ? fw.rooms : null, lead = today ? Math.round((Date.parse(d) - Date.parse(today)) / 864e5) : 30;
    const expected = onBooks != null ? Math.min(115, Math.max(onBooks, onBooks / paceShare(lead))) : null, rooms = expected != null ? expected : typical;
    return { ...planDayCalc(M, c, d, wd, rooms, W, season), onBooks, typical, expected, lead, ev: planEvents(d) }; }), M, c);
}
async function planToggle(d) {   // click a day: set it the other way from what the plan suggests; click again to go back to the suggestion
  const c = JSON.parse(JSON.stringify(S.docs.cfg__plan || {})); c.ovr = c.ovr || {}; const p = (window._planP || []).find((x) => x.d === d); if (!p) return;
  if (c.ovr[d]) delete c.ovr[d]; else c.ovr[d] = p.dinMode0 === "Closed" ? "open" : "closed";
  await OPS.put("cfg__plan", c); render(); }
async function planResetMonth(m) { const c = JSON.parse(JSON.stringify(S.docs.cfg__plan || {})); Object.keys(c.ovr || {}).forEach((d) => { if (d.startsWith(m)) delete c.ovr[d]; }); await OPS.put("cfg__plan", c); render(); }
/* where each salaried person usually works: their usual start time on the rota (breakfast before 10:00, dinner from 15:00) */
function salariedShifts(M) {
  const sb = S.docs.cfg__staffbook, starts = {}, depts = {}; if (sb) OPS.days(sb.from, sb.to).forEach((d) => { const L = S.docs["labour__" + d]; (L && L.people || []).forEach((p) => { const st = shiftStart(p.shift || p.rs); if (st >= 0 && (p.h || 0) > 0) { (starts[p.n] = starts[p.n] || []).push(st); const k = (depts[p.n] = depts[p.n] || {}); k[p.dept] = (k[p.dept] || 0) + p.h; } }); });
  return M.salPeople.map((p) => { const s = (starts[p.n] || []).sort((a, b) => a - b), med = s.length ? s[Math.floor(s.length / 2)] : 12, dep = Object.entries(depts[p.n] || {}).sort((a, b) => b[1] - a[1])[0]?.[0] || p.dept;
    const role = dep === "Kitchen" ? "chef" : dep === "Bar" ? "bar" : "foh"; return { ...p, dept: dep, role, shift: role === "bar" ? "Dinner" : med < 10 ? "Breakfast" : med >= 15 ? "Dinner" : "Lunch" }; });
}
const PLAN_CHIP = (m) => `<span class="chip ${/^Open|Dinner open/.test(m) ? "c-ok" : /Bar/.test(m) ? "c-blue" : "c-warn"}">${m}</span>`;
const shiftTxt = (s) => [s.chef ? s.chef + " chef" : "", s.foh ? s.foh + " FOH" : "", s.bar ? s.bar + " bar" : ""].filter(Boolean).join(" · ");
const hhmm = (x) => { x = ((x % 24) + 24) % 24; return String(Math.floor(x)).padStart(2, "0") + ":" + String(Math.round((x % 1) * 60)).padStart(2, "0"); };

function vPlan() {
  const c = planCfg(), M = planModel(), all = planDays(), F = S.docs.cfg__forward, m = /^plan0[123]$/.test(view) ? "2027-" + view.slice(4) : "2027-01", P = all.filter((p) => p.d.startsWith(m));
  const mon = new Date(m + "-15").toLocaleDateString("en-GB", { month: "long" }), mn = mon + " 2027", sum = (A, f) => A.reduce((t, x) => t + (f(x) || 0), 0), R = M.rates, gp = 1 - M.cogs, h = c.hours, n = P.length, mg = c.margin;
  window._planP = P;
  const sales = sum(P, (p) => p.salesKept), profit = sum(P, (p) => p.profit), staff = sum(P, (p) => p.staffCost), beSales = sum(P, (p) => p.beFull), tgt = sum(P, (p) => p.target);
  const rev = sum(P, (p) => p.revenue), evRev = sum(P, (p) => p.evRev), drk = sum(P, (p) => p.drinks), food = sum(P, (p) => p.food), bkR = sum(P, (p) => p.bkKept), cost = sum(P, (p) => p.cost), cogsT = sum(P, (p) => p.cogs) + sum(P, (p) => p.evCost);
  const evConf = sum(P, (p) => (p.ev ? p.ev.conf : 0)), g0 = (v) => (v < 0 ? "-£" : "£") + Math.abs(Math.round(v)).toLocaleString("en-GB");
  const nOpen = P.filter((p) => p.dinMode !== "Closed").length, nSet = P.filter((p) => p.ov).length, nEv = P.filter((p) => p.ev).length, hasF = P.some((p) => p.onBooks != null);
  const W = WD.map((_, i) => { const A = P.filter((p) => p.wd === i), k = A.length || 1, a = (f) => sum(A, f) / k, dm = {}; A.forEach((p) => (dm[p.dinMode] = (dm[p.dinMode] || 0) + 1));
    const din = Object.entries(dm).sort((x, y) => y[1] - x[1])[0]?.[0] || "—", lun = A.filter((p) => p.lunOpen).length > A.length / 2, ex = A.find((p) => p.dinMode === din && p.lunOpen === lun) || A[0];
    return { i, A, a, din, lun, ex, odd: A.filter((p) => p.dinMode !== din) }; });
  const byMode = (md) => W.filter((w) => w.A.length && w.din === md).map((w) => WDL[w.i]);
  /* calendar */
  const first = P[0].d, lead = wdOf(first), cells = Array(lead).fill(null).concat(P);
  const occ = (r) => Math.round((r / 115) * 100) + "%";
  const cal = `<div class="calg">${WD.map((d) => `<div class="calh">${d}</div>`).join("")}${cells.map((p) => !p ? "<div></div>" : `<button class="calc ${p.dinMode === "Open" ? "open" : p.dinMode === "Bar menu" ? "bar" : "shut"} ${p.ov ? "set" : ""}" onclick="planToggle('${p.d}')" title="${p.ev ? esc(p.ev.what.join(", ")) + " · " : ""}${esc(p.mode)} · ${Math.round(p.dinCov)} dinner covers forecast, ${p.dinBE} needed to pay for the dinner team. Click to ${p.ov ? "go back to the suggestion" : p.dinMode0 === "Closed" ? "open the restaurant" : "close the restaurant (breakfast and events still run)"}.">
    <div class="cd">${+p.d.slice(8)}${p.ov ? ' <span class="cset">set by you</span>' : ""}</div><div class="cm">${p.dinMode === "Open" ? (p.lunOpen ? "Open all day" : "Open") : p.dinMode === "Bar menu" ? "Bar menu" : "Closed"}</div>
    <div class="cs">${p.onBooks != null ? `Occ ${occ(p.onBooks)} → ${occ(p.expected)}` : p.rooms != null ? `Occ ~${occ(p.rooms)}` : ""}</div>
    <div class="cs">${Math.round(p.dinCov)}/${p.dinBE} covers</div>${p.ev ? `<div class="cev">${p.ev.n > 1 ? p.ev.n + " events" : esc(p.ev.what[0])} · ${gbp(p.ev.nett)}${p.ev.prov ? " (prov.)" : ""}</div>` : ""}</button>`).join("")}</div>`;
  /* rota: the usual week, salaried people placed first, the rest hourly */
  const sal = salariedShifts(M), shiftDefs = [["Breakfast", "chef", "Breakfast chef", h.bkStart, h.bkH], ["Breakfast", "foh", "Breakfast FOH", h.bkStart, h.bkH], ["Lunch", "chef", "Lunch chef", h.lunStart, h.lunH], ["Lunch", "foh", "Lunch FOH", h.lunStart, h.lunH], ["Dinner", "chef", "Dinner chef", h.dinStart, h.dinH], ["Dinner", "foh", "Dinner FOH", h.dinStart, h.dinH], ["Dinner", "bar", "Bar", h.dinStart, h.barH]];
  const need = (w, shift, role) => { const e = w.ex; if (!e) return 0; if (shift === "Breakfast") return e.bkS[role] || 0; if (shift === "Lunch") return e.lunOpen ? e.lunS[role] || 0 : 0; if (e.dinMode === "Closed") return 0; return (e.dinMode === "Bar menu" ? e.barS : e.dinS)[role] || 0; };
  const left = {}, usedDay = {}; sal.forEach((p) => (left[p.n] = { days: 5, hrs: p.wk }));
  const grid = shiftDefs.map(([shift, role, label, start, len]) => ({ label, times: hhmm(start) + "–" + hhmm(start + len), cells: W.map((w) => { const k = need(w, shift, role); if (!k) return null; const names = [], used = (usedDay[w.i] = usedDay[w.i] || {}), can = (p) => names.length < k && (used[p.n] ? used[p.n] + len <= 10.5 : left[p.n].days > 0) && left[p.n].hrs >= len * 0.6, take = (p) => { names.push(p.n.split(" ")[0]); if (!used[p.n]) left[p.n].days--; used[p.n] = (used[p.n] || 0) + len; left[p.n].hrs -= len; };
    sal.filter((p) => p.role === role && p.shift === shift).forEach((p) => { if (can(p)) take(p); });
    if (shift !== "Breakfast") sal.filter((p) => p.role === role && p.shift !== shift && used[p.n]).forEach((p) => { if (can(p)) take(p); });
    return { k, names, hourly: k - names.length }; }) }));
  const hourlyShifts = grid.reduce((t, g) => t + g.cells.reduce((a, x) => a + (x ? x.hourly : 0), 0), 0);
  /* occupancy ladder: what a typical day sells and needs at each occupancy */
  const avgW = (() => { const A = M.wd.filter((w) => w.n), k = A.length || 1, f = (g) => A.reduce((t, w) => t + (w[g] || 0), 0) / k; return { sales: f("sales"), bk: f("bk"), lunch: f("lunch"), lunDrinks: f("lunDrinks"), bkCov: f("bkCov"), base: f("base"), ld: f("ld"), ldBase: f("ldBase"), rooms: A.some((w) => w.rooms != null) ? f("rooms") : null }; })();
  const season = c.season[m.slice(5)] ?? 0.8, ROOMS = 115;
  const c0 = { ...c, ovr: {} }, ladder = [20, 30, 40, 50, 60, 70, 80, 90].map((o) => { const rooms = ROOMS * o / 100, x = planFinish([planDayCalc(M, c0, m + "-15", 2, rooms, avgW, season)], M, c0)[0]; return { o, rooms, x }; });
  $("#app").innerHTML = `<style>.calg{display:grid;grid-template-columns:repeat(7,minmax(0,1fr));gap:6px}.calh{font-size:12px;font-weight:700;color:var(--muted);text-align:center}.calc{border-radius:8px;padding:5px 6px;min-height:58px;font-size:11px;line-height:1.3;border:1px solid var(--line)}.calc .cd{font-weight:800;font-size:13px}.calc .cm{font-weight:700;margin-top:2px}.calc .cs{color:var(--muted)}.calc{text-align:left;font:inherit;cursor:pointer;width:100%}.calc:hover{box-shadow:0 1px 6px rgba(0,0,0,.1)}.calc.set{outline:2px solid #1f4d3f}.cset{font-size:10px;font-weight:700;background:#1f4d3f;color:#fff;border-radius:6px;padding:1px 5px;vertical-align:2px}.cev{margin-top:2px;font-weight:700;color:#6b3fa0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.calc .cs,.calc .cm{white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.calg{gap:4px}.pstrip{position:sticky;top:60px;z-index:15;display:grid;grid-template-columns:repeat(9,minmax(0,1fr));gap:6px;background:var(--bg);padding:8px 0;margin:0 0 8px}.pstrip .pt{background:#fff;border:1px solid var(--line);border-radius:8px;padding:6px 9px}.pstrip .pt.hi{background:#f2f8f5}.pstrip .l{font-size:11px;color:var(--muted);font-weight:600}.pstrip .v{font-size:16px;font-weight:800;line-height:1.25;white-space:nowrap}.pstrip .d{font-size:10.5px;color:var(--muted);line-height:1.25;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}@media(max-width:1100px){.pstrip{grid-template-columns:repeat(5,minmax(0,1fr))}}@media(max-width:640px){.pstrip{grid-template-columns:repeat(3,minmax(0,1fr));position:static}}.calc.open{background:#e3f3ee;border-color:#9fd3c4}.calc.bar{background:#e6eef8;border-color:#b5c9e6}.calc.shut{background:#fbeaf0;border-color:#ed93b1}.calc.shutx{background:#fdeceb;border-color:#f2b8b3}.rota td{vertical-align:top;font-size:12.5px}.rota .nm{font-weight:700}.rota .hr{color:#8a5a00}</style>
  <div class="row"><h1>${mn}</h1><span class="sp"></span>${["01", "02", "03"].map((k) => `<button class="btn ${"2027-" + k === m ? "" : "ghost"} sm" onclick="nav('plan${k}')">${new Date("2027-" + k + "-15").toLocaleDateString("en-GB", { month: "short" })}</button>`).join("")}</div>
  <p class="sub">Breakfast runs every day. The questions here: which evenings to close dinner, the leanest rota, and what each day has to sell to break even and to make a ${pct(mg)} margin.</p>
  ${freshStrip()}
  <div class="pstrip" id="pstrip">
   <div class="pt"><div class="l">Revenue</div><div class="v">${g0(rev)}</div><div class="d">${g0(rev / n)} a day</div></div>
   <div class="pt"><div class="l">Costs</div><div class="v">${g0(cost)}</div><div class="d">staff ${g0(staff)}</div></div>
   <div class="pt hi"><div class="l">${profit >= 0 ? "Profit" : "Loss"}</div><div class="v ${profit >= 0 ? "gp-ok" : "gp-bad"}">${g0(profit)}</div><div class="d">${rev ? pct(profit / rev) : "—"} · aim ${pct(mg)}</div></div>
   <div class="pt hi"><div class="l">Restaurant open</div><div class="v">${nOpen}/${n} days</div><div class="d">${nSet ? `${nSet} set by you · <a href="#" onclick="event.preventDefault();planResetMonth('${m}')">reset</a>` : "click a day to change"}</div></div>
   <div class="pt"><div class="l">Food</div><div class="v">${g0(food)}</div><div class="d">lunch, dinner, bar</div></div>
   <div class="pt"><div class="l">Drinks (est.)</div><div class="v">${g0(drk)}</div><div class="d">${pct(M.drkShare)} of L/D/bar</div></div>
   <div class="pt"><div class="l">Breakfast</div><div class="v">${g0(bkR)}</div><div class="d">every day</div></div>
   <div class="pt"><div class="l">Events</div><div class="v">${evRev ? g0(evRev) : "—"}</div><div class="d">${evRev ? `${g0(evConf)} confirmed` : "none booked yet"}</div></div>
   <div class="pt"><div class="l">F&B break-even</div><div class="v">${g0(beSales)}</div><div class="d" title="Forecast F&B ${gbp(sales)}. For a ${pct(mg)} margin: ${tgt ? gbp(tgt) : "—"}">forecast ${g0(sales)}</div></div>
  </div>
  <p class="muted small" style="margin:-4px 0 12px">Revenue, costs and profit include events booked in Guestline (provisional ones too). Break-even is for the restaurant, bar and breakfast alone (F&B), before events${tgt ? `; a ${pct(mg)} margin on F&B needs ${gbp(tgt)}${tgt > sales ? ` (${gbp((tgt - sales) / n)} a day more than forecast)` : ""}` : ""}.</p>
  <div class="card"><h2>Dinner: which evenings to open</h2>
   <p style="margin:0 0 10px"><b>Open:</b> ${byMode("Open").join(", ") || "none"} · <b>Bar menu only:</b> ${byMode("Bar menu").join(", ") || "none"} · <b>Close dinner:</b> ${byMode("Closed").join(", ") || "none"}</p>
   <p class="small" style="margin:-4px 0 6px"><b>Click any day to open or close the restaurant</b> (lunch and dinner — breakfast and events still run); the figures at the top change straight away. Click it again to go back to the suggestion. Green = open, blue = bar menu, pink = closed. "Occ 42% → 46%" = occupancy on the books now → what it's likely to reach with the usual pick-up${hasF ? "" : " (bring in rooms from Guestline, button below)"}. "7/6 covers" = dinner covers forecast / covers needed to pay for the dinner team. Hover a day for the events on it.</p>
  <p class="muted small" style="margin:0 0 10px">Each day shows forecast dinner covers / the covers needed to pay for the smallest dinner team (1 chef, 1 FOH, 1 bar: ${gbp(sum([0], () => (R.Kitchen + R.Restaurant) * h.dinH + R.Bar * h.barH))}). Open when the forecast beats it; bar menu when only a bar menu pays; otherwise close. For a ${pct(mg)} margin on dinner you need ${P[0].dinMargin || "—"} covers. If a night books up, it turns green when you bring in the latest rooms.</p>
   ${cal}</div>
  <div class="card"><h2>Suggested rota — a usual ${mon} week</h2><p class="muted small" style="margin-top:-4px">The fewest people on each shift. Salaried staff are placed first (they're paid anyway; up to 5 shifts each): ${sal.map((p) => `${esc(p.n.split(" ")[0])} (${p.shift.toLowerCase()} ${p.role === "foh" ? "FOH" : p.role}, ~${Math.round(p.wk)}h)`).join(", ") || "upload the staffing workbook to see them"}. <span class="hr">Amber</span> = hourly staff to book.</p>
   <div class="scroll"><table class="rota"><tr><th>Shift</th><th>Times</th>${W.map((w) => `<th>${WD[w.i]}</th>`).join("")}</tr>
   ${grid.map((g) => `<tr><td><b>${g.label}</b></td><td class="muted small">${g.times}</td>${g.cells.map((x) => `<td>${!x ? '<span class="muted">—</span>' : x.names.map((nm) => `<div class="nm">${esc(nm)}</div>`).join("") + (x.hourly ? `<div class="hr">${x.hourly} hourly</div>` : "")}</td>`).join("")}</tr>`).join("")}
   <tr class="foot"><td colspan="2"><b>People on</b></td>${W.map((w, i) => `<td><b>${grid.reduce((t, g) => t + (g.cells[i] ? g.cells[i].k : 0), 0)}</b></td>`).join("")}</tr></table></div>
   <p class="small" style="margin-top:8px">${hourlyShifts} hourly shifts a week. Weekly hours by team: ${["Kitchen", "Restaurant", "Bar"].map((t) => { const need = sum(P, (p) => p.team[t]) / (n / 7), hr = sum(P, (p) => p.hourly[t]) / (n / 7); return `${t.toLowerCase()} ${Math.round(need)}h (${Math.round(hr)}h hourly)`; }).join(", ")}. Hourly staff cost about ${gbp(sum(P, (p) => p.hourlyCost) / (n / 7))} a week.</p></div>
  <div class="card"><h2>What a day must sell, by occupancy</h2><p class="muted small" style="margin-top:-4px">A typical ${mon} day at each occupancy (115 rooms), with breakfast always on${c.lunchOn ? " and lunch and dinner opened only when they pay" : ", lunch closed (the bar still serves drinks) and dinner opened only when it pays"}. Break-even covers food & drink, all staff, utilities and staff meals; the margin column is what it takes to keep ${pct(mg)} of sales.</p>
   <div class="scroll"><table><tr><th class="n">Occupancy</th><th class="n">Rooms</th><th class="n">Breakfasts</th><th>Dinner</th><th class="n">Dinner covers</th><th class="n">Forecast F&B sales</th><th class="n">Staff cost</th><th class="n">Break-even sales</th><th class="n">Sales for ${pct(mg)} margin</th><th class="n">Profit (margin)</th></tr>
   ${ladder.map(({ o, rooms, x }) => `<tr><td class="n"><b>${o}%</b></td><td class="n">${Math.round(rooms)}</td><td class="n">${Math.round(x.bkCov)}</td><td>${PLAN_CHIP(x.dinMode === "Open" ? "Dinner open" : x.dinMode === "Bar menu" ? "Bar menu evening" : "Dinner closed")}</td><td class="n">${Math.round(x.dinCov)}</td><td class="n"><b>${gbp(x.salesKept)}</b></td><td class="n">${gbp(x.staffCost)}</td><td class="n">${gbp(x.beFull)}</td><td class="n"><b>${x.target ? gbp(x.target) : "—"}</b></td><td class="n ${x.profit >= 0 ? "gp-ok" : "gp-bad"}">${gbp(x.profit)} (${x.margin != null ? pct(x.margin) : "—"})</td></tr>`).join("")}</table></div>
   <p class="small" style="margin-top:8px">${(() => { const be = ladder.find((l) => l.x.profit >= 0), ok = ladder.find((l) => l.x.margin != null && l.x.margin >= mg); return `${be ? `On these figures a ${mon} day stops losing money at about <b>${be.o}% occupancy</b>` : `Even at 90% occupancy a ${mon} day doesn't cover its costs on current spend`}${ok ? ` and reaches a ${pct(mg)} margin at about <b>${ok.o}%</b>` : `, and doesn't reach a ${pct(mg)} margin`}. Below that, non-resident dinner covers${c.lunchOn ? ", Sunday lunch" : ""} and events have to fill the gap.`; })()}</p></div>
  <div class="card"><h2>${mn}: day by day</h2><div class="scroll"><table class="small"><tr><th>Day</th><th class="n">Booked</th><th class="n">Likely rooms</th><th>Evening</th><th>Breakfast</th><th>Lunch</th><th>Dinner</th><th class="n">F&B sales</th><th class="n">of which drinks</th><th class="n">Events</th><th class="n">Staff £</th><th class="n">Break-even</th><th class="n">${pct(mg)} margin</th><th class="n">Profit</th></tr>
   ${P.map((p) => `<tr><td>${OPS.label(p.d)}</td><td class="n">${p.onBooks != null ? p.onBooks : "—"}</td><td class="n">${p.rooms != null ? Math.round(p.rooms) : "—"}</td><td>${PLAN_CHIP(p.mode)}</td><td>${shiftTxt(p.bkS)}</td><td>${p.lunOpen ? shiftTxt(p.lunS) : '<span class="muted">—</span>'}</td><td>${p.dinMode === "Open" ? shiftTxt(p.dinS) : p.dinMode === "Bar menu" ? shiftTxt(p.barS) + " (bar)" : '<span class="muted">—</span>'}</td>
     <td class="n"><b>${gbp(p.salesKept)}</b></td><td class="n">${gbp(p.drinks)}</td><td class="n">${p.evRev ? gbp(p.evRev) : "—"}</td><td class="n">${gbp(p.staffCost)}</td><td class="n">${gbp(p.beFull)}</td><td class="n">${p.target ? gbp(p.target) : "—"}</td><td class="n ${p.profit >= 0 ? "gp-ok" : "gp-bad"}">${gbp(p.profit)}</td></tr>`).join("")}
   <tr class="foot"><td><b>${n} days</b></td><td colspan="6"></td><td class="n"><b>${gbp(sales)}</b></td><td class="n">${gbp(drk)}</td><td class="n">${evRev ? gbp(evRev) : "—"}</td><td class="n">${gbp(staff)}</td><td class="n">${gbp(beSales)}</td><td class="n">${tgt ? gbp(tgt) : "—"}</td><td class="n ${profit >= 0 ? "gp-ok" : "gp-bad"}"><b>${gbp(profit)}</b></td></tr></table></div></div>
  <div class="card"><div class="row"><h2 style="margin:0">Rooms on the books & the Jan–Mar menu</h2><span class="sp"></span><button class="btn gold sm" onclick="planPullForward()">↻ Rooms from Guestline</button><button class="btn ghost sm" onclick="alcLoadQ1()">${S.menus["m-alacarte-2027q1"] ? "Rebuild menu" : "Load the printed menu"}</button></div>
   <p class="muted small" style="margin:6px 0 0">${F ? `Rooms brought in ${new Date(F.at).toLocaleString("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}, ${OPS.label(F.from)} to ${OPS.label(F.to)} (Guestline holds 90 nights ahead).` : "Rooms not brought in yet."} Likely rooms = rooms on the books now plus the usual pick-up before the night (about ${pct(1 - paceShare(7))} more arrives in the last week, ${pct(1 - paceShare(30))} in the last month); nights beyond Guestline's 90 days use November–December's rooms for that weekday × ${pct(season)}. ${M.q ? `Menu: ${M.q.costed} of ${M.q.costed + M.q.uncosted} dishes costed, food cost ${M.q.costPct ? pct(M.q.costPct) : "—"}.` : "Menu not loaded."}</p></div>
  <div class="card"><h2>How the plan works — change any figure</h2>
   <table class="small" style="max-width:900px">
    <tr><td><b>History</b></td><td>${M.n} days, ${OPS.label(M.from)} to ${OPS.label(M.to)}${M.withRooms ? `, ${M.withRooms} with rooms sold` : " (upload the staffing workbook for rooms sold)"}. Each room sold brings about ${gbp(M.bkShareRoom)} of breakfast (${pct(M.bkCovRoom)} breakfasts a room) and ${gbp(M.ldB || 0)} of lunch, dinner and bar; the rest of lunch, dinner and bar is a weekday base from non-residents.</td></tr>
    <tr><td><b>Food & drink cost</b></td><td>${pct(M.cogs)} of sales — ${M.cogsSrc}. Gross profit ${pct(gp)}, so a ${pct(mg)} margin leaves ${pct(gp - mg)} of sales for staff, utilities and staff meals.</td></tr>
    <tr><td><b>Staff</b></td><td>${M.staffNote}. Per hour: kitchen ${gbp(R.Kitchen)}, restaurant ${gbp(R.Restaurant)}, bar ${gbp(R.Bar)}${M.rateNote.length ? " (" + M.rateNote.join("; ") + ")" : ""}.</td></tr>
    <tr><td><b>Shifts</b></td><td>Breakfast ${hhmm(h.bkStart)}, ${h.bkH}h: 1 chef + 1 FOH per ${h.bkCovPerFoh} breakfasts. Lunch ${hhmm(h.lunStart)}, ${h.lunH}h: 1 chef + 1 FOH per ${h.covPerFoh} covers. Dinner ${hhmm(h.dinStart)}, ${h.dinH}h: 1 chef per ${h.covPerChef} covers + 1 FOH per ${h.covPerFoh} covers + bar ${h.barH}h. Bar menu: 1 chef + 1 bar, about 45% of dinner takings.</td></tr></table>
   <div class="f3" style="margin-top:12px">
    ${["01", "02", "03"].map((k) => `<div><label class="l">${new Date("2027-" + k + "-15").toLocaleDateString("en-GB", { month: "long" })} demand vs Nov–Dec %</label><input class="in" value="${Math.round(c.season[k] * 100)}" onchange="planSet('season.${k}',(num(this.value)||80)/100)"></div>`).join("")}
    <div><label class="l">Margin aimed for %</label><input class="in" value="${Math.round(mg * 100)}" onchange="planSet('margin',(num(this.value)||0)/100)"></div>
    <div><label class="l">Average spend a dinner cover (net)</label><input class="in" value="${(c.spend || M.spend).toFixed(2)}" onchange="planSet('spend',num(this.value)||null)"><div class="muted small">from Nov–Dec: ${gbp(M.spend)}</div></div>
    <div><label class="l">Breakfasts per FOH</label><input class="in" value="${h.bkCovPerFoh}" onchange="planSet('hours.bkCovPerFoh',num(this.value)||35)"></div>
    <div><label class="l">Covers per FOH (lunch, dinner)</label><input class="in" value="${h.covPerFoh}" onchange="planSet('hours.covPerFoh',num(this.value)||20)"></div>
    <div><label class="l">Dinner covers per chef</label><input class="in" value="${h.covPerChef}" onchange="planSet('hours.covPerChef',num(this.value)||30)"></div>
    <div><label class="l">Lunch service</label><select class="in" onchange="planSet('lunchOn',this.value==='1')"><option value="0" ${c.lunchOn ? "" : "selected"}>Closed (bar serves drinks)</option><option value="1" ${c.lunchOn ? "selected" : ""}>Open on days it pays</option></select></div>
    <div><label class="l">Fewest lunch covers worth opening for</label><input class="in" value="${h.lunMin || 0}" onchange="planSet('hours.lunMin',num(this.value)||0)"></div>
    ${[["bk", "Breakfast"], ["lun", "Lunch"], ["din", "Dinner"]].map(([k, l]) => `<div><label class="l">${l}: start and hours</label><input class="in" value="${hhmm(h[k + "Start"])} / ${h[k + "H"]}" onchange="const v=this.value.split('/');const t=v[0].trim().split(':');planSet('hours.${k}Start',(+t[0]||0)+(+t[1]||0)/60).then(()=>planSet('hours.${k}H',num(v[1])||${h[k + "H"]}))"></div>`).join("")}
    <div><label class="l">Bar hours (evening)</label><input class="in" value="${h.barH}" onchange="planSet('hours.barH',num(this.value)||7)"></div></div></div>`;
}

/* ═════════ À LA CARTE JAN–MAR 2027 (from the printed menu) ═════════
   Each line is matched to David's dish by name (his January dishes are already in The Clarendon). A dish that can't be found is
   added as an empty dish so it shows in "Still to cost" for David. Prices are menu prices inc VAT. */
const ALC_Q1 = [
  ["Starters", "Soup of the Day", 7.5, ["soup", "day"], "G · GFA", "Homemade focaccia"],
  ["Starters", "Crab Panna Cotta", 14.5, ["crab", "pann"], "Cr · Mi · Mu · G · E · Su · GFA", "Lime-dressed white crab, dill aioli, grapefruit, orange, pickled fennel salad, sourdough croûte. DBB supplement £4.00."],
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
