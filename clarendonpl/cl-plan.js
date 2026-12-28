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
  hours: { bkH: 4, lunH: 4, dinH: 6, barH: 7, bkCovPerFoh: 35, covPerFoh: 20, covPerChef: 30, lunMin: 0, bkFoh: 10, ldChef: 9, ldFoh: 14, coversPerFoh: 30, coversPerChef: 45 }, minLD: 0 };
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
    return { n: A.length, sales, lunch: avg(lun), bkCov: avg((r) => (r.x.bk && r.x.bk.have ? r.x.bk.covers : 0)), bk: avg((r) => (r.x.bk && r.x.bk.have ? r.x.bk.net : 0)), rooms, base: rooms != null ? sales - b * rooms : sales,
      mains: avg((r) => MEALS.filter((m) => m !== "Breakfast").reduce((t, m) => t + (r.x.meals[m] ? r.x.meals[m].mains || 0 : 0), 0)), ld: avg((r) => r.x.sales - (r.x.bk && r.x.bk.have ? r.x.bk.net : 0)) }; });
  const T = plSum(D.map((r) => r.x)); let cogs = T.sales ? (T.food + T.dcost) / T.sales : 0.32; const bkShareRoom = withRooms.length ? withRooms.reduce((t, r) => t + (r.x.bk && r.x.bk.have ? r.x.bk.net : 0), 0) / Math.max(1, withRooms.reduce((t, r) => t + r.rooms, 0)) : 0;
  const bkCovRoom = withRooms.length ? withRooms.reduce((t, r) => t + (r.x.bk && r.x.bk.have ? r.x.bk.covers : 0), 0) / Math.max(1, withRooms.reduce((t, r) => t + r.rooms, 0)) : 0;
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
  return { D, b, wd, cogs, cogsSrc, spend, bkShareRoom, bkCovRoom, salWeek, salPeople, salDay, hourRate, rates, rateNote, staffNote, from, to, n: D.length, withRooms: withRooms.length, q };
}

/* One day: breakfast always (residents); lunch and dinner each open only if their gross profit pays for the staff they need.
   Dinner can drop to a bar menu (one chef and the bar). Staff per shift scale with covers; the minimum is one per role. */
function planDays() {
  const c = planCfg(), M = planModel(), F = forwardRooms(), sm = S.docs.cfg__staffmenu, h = c.hours, R = M.rates, gp = 1 - M.cogs, spend = c.spend || M.spend;
  const days = OPS.days(c.from, c.to).map((d) => {
    const wd = wdOf(d), W = M.wd[wd], fw = F[d], season = c.season[d.slice(5, 7)] ?? 0.8;
    const typical = W.rooms != null ? W.rooms * season : null, onBooks = fw ? fw.rooms : null, rooms = onBooks != null ? Math.max(onBooks, typical || 0) : typical;
    const sales = rooms != null && M.b ? Math.max(0, W.base * season + M.b * rooms) : W.sales * season;
    const bk = rooms != null && M.bkShareRoom ? Math.min(sales, rooms * M.bkShareRoom) : W.bk * season, rest = Math.max(0, sales - bk);
    const lunShare = W.sales - W.bk > 0 ? Math.min(1, W.lunch / (W.sales - W.bk)) : 0.25, lun = rest * lunShare, din = rest - lun;
    const bkCov = rooms != null && M.bkCovRoom ? rooms * M.bkCovRoom : W.bkCov * season, lunCov = spend ? lun / (spend * 0.8) : 0, dinCov = spend ? din / spend : 0;
    /* shifts */
    const bkS = { chef: 1, foh: Math.max(1, Math.ceil(bkCov / h.bkCovPerFoh)), bar: 0, hrs: h.bkH };
    const lunS = { chef: 1, foh: Math.max(1, Math.ceil(lunCov / h.covPerFoh)), bar: 0, hrs: h.lunH };
    const dinS = { chef: Math.max(1, Math.ceil(dinCov / h.covPerChef)), foh: Math.max(1, Math.ceil(dinCov / h.covPerFoh)), bar: 1, hrs: h.dinH };
    const barS = { chef: 1, foh: 0, bar: 1, hrs: h.dinH };
    const cost = (s) => (s.chef * R.Kitchen + s.foh * R.Restaurant) * s.hrs + s.bar * R.Bar * (s === dinS || s === barS ? h.barH : s.hrs);
    const lunOpen = lun * gp >= cost(lunS) && lunCov >= (h.lunMin || 0);
    const dinFull = din * gp - cost(dinS), dinBar = din * 0.45 * gp - cost(barS), dinMode = dinFull >= 0 ? "Open" : dinBar > 0 ? "Bar menu" : "Closed";
    const shifts = [["Breakfast", bkS, true], ["Lunch", lunS, lunOpen], ["Dinner", dinMode === "Bar menu" ? barS : dinS, dinMode !== "Closed"]];
    const salesKept = bk + (lunOpen ? lun : 0) + (dinMode === "Open" ? din : dinMode === "Bar menu" ? din * 0.45 : 0);
    const team = { Kitchen: 0, Restaurant: 0, Bar: 0 }; shifts.forEach(([n, s, on]) => { if (!on) return; team.Kitchen += s.chef * s.hrs; team.Restaurant += s.foh * s.hrs; team.Bar += s.bar * (n === "Dinner" ? h.barH : s.hrs); });
    const fixed = M.salDay + utilDay(d) + (sm && sm.start ? staffFoodOn(d) : 0);
    return { d, wd, onBooks, typical, rooms, sales, bk, lun, din, bkCov, lunCov, dinCov, bkS, lunS, dinS, barS, lunOpen, dinMode, shifts, salesKept, team, fixed, util: utilDay(d) };
  });
  /* salaried staff work first: each week, the hours the salaried team already covers come off the hourly hours */
  const wk = {}; days.forEach((p) => { const k = OPS.monday(p.d); (wk[k] = wk[k] || []).push(p); });
  Object.values(wk).forEach((A) => { const share = A.length / 7;
    ["Kitchen", "Restaurant", "Bar"].forEach((t) => { const need = A.reduce((s, p) => s + p.team[t], 0), cover = Math.min(need, (M.salWeek[t] || 0) * share), left = need - cover;
      A.forEach((p) => { p.hourly = p.hourly || { Kitchen: 0, Restaurant: 0, Bar: 0 }; p.hourly[t] = need ? p.team[t] * left / need : 0; }); }); });
  days.forEach((p) => { p.hourlyHours = p.hourly.Kitchen + p.hourly.Restaurant + p.hourly.Bar; p.hourlyCost = p.hourly.Kitchen * R.Kitchen + p.hourly.Restaurant * R.Restaurant + p.hourly.Bar * R.Bar;
    p.staffCost = M.salDay + p.hourlyCost; p.cogs = p.salesKept * M.cogs; p.cost = p.fixed + p.hourlyCost + p.cogs; p.profit = p.salesKept - p.cost;
    p.beFull = (p.fixed + p.hourlyCost) / gp; p.target = p.beFull * (1 + c.margin); p.mode = p.dinMode === "Open" ? (p.lunOpen ? "Open all day" : "Dinner only") : p.dinMode === "Bar menu" ? (p.lunOpen ? "Lunch + bar menu" : "Bar menu only") : p.lunOpen ? "Lunch only" : "Breakfast only"; });
  return days;
}
const PLAN_CHIP = (m) => `<span class="chip ${/^Open/.test(m) ? "c-ok" : /Dinner only|Lunch/.test(m) ? "c-blue" : /Bar/.test(m) ? "c-grey" : "c-warn"}">${m}</span>`;
const shiftTxt = (s) => [s.chef ? s.chef + " chef" : "", s.foh ? s.foh + " FOH" : "", s.bar ? s.bar + " bar" : ""].filter(Boolean).join(" · ");

function vPlan() {
  const c = planCfg(), M = planModel(), all = planDays(), F = S.docs.cfg__forward, m = /^plan0[123]$/.test(view) ? "2027-" + view.slice(4) : arg && /^\d{4}-\d{2}$/.test(arg) ? arg : "2027-01", P = all.filter((p) => p.d.startsWith(m));
  const mn = new Date(m + "-15").toLocaleDateString("en-GB", { month: "long", year: "numeric" }), sum = (A, f) => A.reduce((t, x) => t + (f(x) || 0), 0), R = M.rates, gp = 1 - M.cogs;
  const sales = sum(P, (p) => p.salesKept), profit = sum(P, (p) => p.profit), staff = sum(P, (p) => p.staffCost), target = sum(P, (p) => p.target), n = P.length;
  /* the usual week this month: the most common answer for each weekday */
  const W = WD.map((_, i) => { const A = P.filter((p) => p.wd === i), k = A.length || 1, a = (f) => sum(A, f) / k, modes = {}; A.forEach((p) => (modes[p.mode] = (modes[p.mode] || 0) + 1));
    const mode = Object.entries(modes).sort((x, y) => y[1] - x[1])[0]?.[0] || "—", ex = A.find((p) => p.mode === mode) || A[0];
    return { i, A, a, mode, ex, odd: A.filter((p) => p.mode !== mode) }; });
  /* staff structure: weekly hours by team, what the salaried team covers, hourly hours to rota and how many hourly people that is */
  const weeks = n / 7, teamNeed = (t) => sum(P, (p) => p.team[t]) / weeks, teamHourly = (t) => sum(P, (p) => p.hourly[t]) / weeks;
  const struct = ["Kitchen", "Restaurant", "Bar"].map((t) => ({ t, need: teamNeed(t), sal: Math.min(teamNeed(t), M.salWeek[t] || 0), hourly: teamHourly(t), rate: R[t] }));
  const fixedM = sum(P, (p) => p.fixed), salM = M.salDay * n, utilM = sum(P, (p) => p.util), smM = fixedM - salM - utilM, hourlyM = sum(P, (p) => p.hourlyCost), cogsM = sum(P, (p) => p.cogs);
  const beSales = (fixedM + hourlyM) / gp, gapDay = (beSales - sales) / n;
  $("#app").innerHTML = `<div class="row"><h1>${mn}</h1><span class="sp"></span>${["2027-01", "2027-02", "2027-03"].map((k) => `<button class="btn ${k === m ? "" : "ghost"} sm" onclick="nav('plan${k.slice(5)}')">${new Date(k + "-15").toLocaleDateString("en-GB", { month: "short" })}</button>`).join("")}</div>
  <p class="sub">When to open, the fewest staff for each shift, and what it takes not to lose money. Built from November–December's actual sales, staff and rooms, the rooms already booked in Guestline, and ${M.q && M.q.costed >= 10 ? "the Jan–Mar menu's food cost" : "November–December's food cost"}.</p>
  ${freshStrip()}
  <div class="kpis"><div class="kpi"><div class="l">Forecast sales</div><div class="v">${gbp(sales)}</div><div class="d">${gbp(sales / n)} a day on this plan</div></div>
   <div class="kpi"><div class="l">${profit >= 0 ? "Profit" : "Loss"} on this plan</div><div class="v ${profit >= 0 ? "gp-ok" : "gp-bad"}">${gbp(profit)}</div><div class="d">after food & drink, all staff, utilities, staff meals</div></div>
   <div class="kpi"><div class="l">Staff cost</div><div class="v">${gbp(staff)}</div><div class="d">${sales ? pct(staff / sales) + " of sales" : ""} · salaried ${gbp(salM)} + hourly ${gbp(hourlyM)}</div></div>
   <div class="kpi"><div class="l">Sales to break even</div><div class="v">${gbp(beSales)}</div><div class="d">${gapDay > 0 ? gbp(gapDay) + " a day more than forecast" : "forecast covers it"} · target ${gbp(target)}</div></div></div>
  <div class="card"><h2>Suggested opening for ${new Date(m + "-15").toLocaleDateString("en-GB", { month: "long" })}</h2><p class="muted small" style="margin-top:-4px">The usual answer for each day of the week, with the fewest staff on each shift. Breakfast always runs for residents. Lunch and dinner open only where their gross profit pays for the staff they need. Dates that differ (a busier booked night) are listed under the day.</p>
   <div class="scroll"><table><tr><th>Day</th><th class="n">Likely rooms</th><th>Do</th><th>Breakfast ${c.hours.bkH}h</th><th>Lunch ${c.hours.lunH}h</th><th>Dinner ${c.hours.dinH}h + bar</th><th class="n">Forecast sales</th><th class="n">Hourly hours</th><th class="n">Staff cost</th><th class="n">Break-even</th><th class="n">Profit a day</th></tr>
   ${W.map((w) => { const e = w.ex || {}; if (!w.A.length) return ""; return `<tr><td><b>${WDL[w.i]}</b>${w.odd.length ? `<div class="muted small">${w.odd.map((p) => OPS.label(p.d).replace(/^\w+ /, "") + ": " + p.mode).join(" · ")}</div>` : ""}</td><td class="n">${Math.round(w.a((p) => p.rooms))}</td><td>${PLAN_CHIP(w.mode)}</td>
     <td class="small">${shiftTxt(e.bkS)}<div class="muted">${Math.round(w.a((p) => p.bkCov))} breakfasts</div></td>
     <td class="small">${e.lunOpen ? shiftTxt(e.lunS) + `<div class="muted">${Math.round(w.a((p) => p.lunCov))} covers</div>` : '<span class="muted">closed</span>'}</td>
     <td class="small">${e.dinMode === "Open" ? shiftTxt(e.dinS) + `<div class="muted">${Math.round(w.a((p) => p.dinCov))} covers</div>` : e.dinMode === "Bar menu" ? shiftTxt(e.barS) + '<div class="muted">bar menu</div>' : '<span class="muted">closed</span>'}</td>
     <td class="n"><b>${gbp(w.a((p) => p.salesKept))}</b></td><td class="n">${Math.round(w.a((p) => p.hourlyHours))}h</td><td class="n">${gbp(w.a((p) => p.staffCost))}</td><td class="n">${gbp(w.a((p) => p.beFull))}</td><td class="n ${w.a((p) => p.profit) >= 0 ? "gp-ok" : "gp-bad"}"><b>${gbp(w.a((p) => p.profit))}</b></td></tr>`; }).join("")}</table></div></div>
  <div class="card"><h2>Staff structure — the fewest hours each week</h2><p class="muted small" style="margin-top:-4px">Hours the shifts above need each week, by team. The salaried team is rota'd first (their pay is fixed), so only the rest is hourly. ${M.salPeople.length ? "Salaried: " + M.salPeople.map((p) => `${esc(p.n)} (${p.dept}, about ${Math.round(p.wk)}h a week)`).join(", ") + "." : "Upload the staffing workbook to know the salaried team's hours."}</p>
   <table><tr><th>Team</th><th class="n">Hours needed a week</th><th class="n">Covered by salaried</th><th class="n">Hourly hours to rota</th><th class="n">Hourly people (about 25h each)</th><th class="n">Hourly cost a week</th></tr>
   ${struct.map((x) => `<tr><td><b>${x.t}</b></td><td class="n">${Math.round(x.need)}h</td><td class="n">${Math.round(x.sal)}h</td><td class="n"><b>${Math.round(x.hourly)}h</b></td><td class="n">${Math.ceil(x.hourly / 25)}</td><td class="n">${gbp(x.hourly * x.rate)}</td></tr>`).join("")}
   <tr class="foot"><td><b>F&B</b></td><td class="n">${Math.round(sum(struct, (x) => x.need))}h</td><td class="n">${Math.round(sum(struct, (x) => x.sal))}h</td><td class="n"><b>${Math.round(sum(struct, (x) => x.hourly))}h</b></td><td class="n">${sum(struct, (x) => Math.ceil(x.hourly / 25))}</td><td class="n"><b>${gbp(sum(struct, (x) => x.hourly * x.rate))}</b></td></tr></table>
   <p class="small" style="margin-top:8px">${sum(struct, (x) => Math.max(0, (M.salWeek[x.t] || 0) - x.need)) > 1 ? `<b>Salaried hours to spare:</b> ${struct.filter((x) => (M.salWeek[x.t] || 0) - x.need > 1).map((x) => `${x.t} about ${Math.round((M.salWeek[x.t] || 0) - x.need)}h a week`).join(", ")} more than the shifts need — use them on breakfast or prep before rota'ing hourly staff.` : "Every salaried hour is used on the shifts above."} Rota hourly staff only for the hours in bold, on the days and shifts above.</p></div>
  <div class="card"><h2>Not losing money</h2>
   <table style="max-width:720px"><tr><td>Forecast sales on this plan</td><td class="n"><b>${gbp(sales)}</b></td></tr><tr><td>− Food & drink cost (${pct(M.cogs)})</td><td class="n">${gbp(cogsM)}</td></tr><tr><td>− Hourly staff on the shifts above</td><td class="n">${gbp(hourlyM)}</td></tr>
    <tr><td>− Salaried F&B (paid open or closed)</td><td class="n">${gbp(salM)}</td></tr><tr><td>− Utilities (F&B share)</td><td class="n">${gbp(utilM)}</td></tr><tr><td>− Staff meals</td><td class="n">${gbp(smM)}</td></tr>
    <tr class="foot"><td><b>${profit >= 0 ? "Profit" : "Loss"}</b></td><td class="n ${profit >= 0 ? "gp-ok" : "gp-bad"}"><b>${gbp(profit)}</b></td></tr></table>
   ${profit < 0 ? `<p class="small" style="margin-top:10px"><b>Even on the leanest staffing the month loses ${gbp(-profit)}.</b> The shifts are already at the minimum, so the loss comes from costs that don't change with opening: salaried F&B ${gbp(salM)} and utilities ${gbp(utilM)}. To break even the month needs one of:</p>
   <ul class="small"><li><b>${gbp(-profit / gp)} more sales</b> — about ${gbp(-profit / gp / n)} a day, or ${Math.ceil(-profit / gp / n / (c.spend || M.spend))} more dinner covers a day at ${gbp(c.spend || M.spend)}.</li>
    <li><b>${gbp(-profit)} less fixed cost</b> — e.g. salaried hours moved to other departments, or a salaried role becoming hourly in quiet weeks (salaried F&B is ${gbp(M.salDay * 7)} a week).</li>
    <li>A mix: events, Sunday lunch or set-price offers on the days that are closed or bar-menu only.</li></ul>` : `<p class="small" style="margin-top:10px">On this plan the month makes money. Keep hourly hours to the figures above; every extra hourly hour costs about ${gbp(R.Restaurant)}.</p>`}</div>
  <div class="card"><h2>${mn}: day by day</h2><div class="scroll"><table class="small"><tr><th>Day</th><th class="n">Booked</th><th class="n">Likely</th><th>Do</th><th>Breakfast</th><th>Lunch</th><th>Dinner</th><th class="n">Sales</th><th class="n">Hourly h</th><th class="n">Staff £</th><th class="n">Break-even</th><th class="n">Target</th><th class="n">Profit</th></tr>
   ${P.map((p) => `<tr><td>${OPS.label(p.d)}</td><td class="n">${p.onBooks != null ? p.onBooks : "—"}</td><td class="n">${p.rooms != null ? Math.round(p.rooms) : "—"}</td><td>${PLAN_CHIP(p.mode)}</td><td>${shiftTxt(p.bkS)}</td><td>${p.lunOpen ? shiftTxt(p.lunS) : '<span class="muted">—</span>'}</td><td>${p.dinMode === "Open" ? shiftTxt(p.dinS) : p.dinMode === "Bar menu" ? shiftTxt(p.barS) + " (bar)" : '<span class="muted">—</span>'}</td>
     <td class="n"><b>${gbp(p.salesKept)}</b></td><td class="n">${Math.round(p.hourlyHours)}</td><td class="n">${gbp(p.staffCost)}</td><td class="n">${gbp(p.beFull)}</td><td class="n">${gbp(p.target)}</td><td class="n ${p.profit >= 0 ? "gp-ok" : "gp-bad"}">${gbp(p.profit)}</td></tr>`).join("")}
   <tr class="foot"><td><b>${n} days</b></td><td colspan="6"></td><td class="n"><b>${gbp(sales)}</b></td><td class="n">${Math.round(sum(P, (p) => p.hourlyHours))}</td><td class="n">${gbp(staff)}</td><td class="n">${gbp(sum(P, (p) => p.beFull))}</td><td class="n">${gbp(target)}</td><td class="n ${profit >= 0 ? "gp-ok" : "gp-bad"}"><b>${gbp(profit)}</b></td></tr></table></div></div>
  <div class="card"><div class="row"><h2 style="margin:0">Rooms on the books & the Jan–Mar menu</h2><span class="sp"></span><button class="btn gold sm" onclick="planPullForward()">↻ Rooms from Guestline</button><button class="btn ghost sm" onclick="alcLoadQ1()">${S.menus["m-alacarte-2027q1"] ? "Rebuild menu" : "Load the printed menu"}</button></div>
   <p class="muted small" style="margin:6px 0 0">${F ? `Rooms brought in ${new Date(F.at).toLocaleString("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}, ${OPS.label(F.from)} to ${OPS.label(F.to)} (Guestline holds 90 nights ahead).` : "Rooms not brought in yet."} Likely rooms = the larger of rooms booked and November–December's rooms for that weekday × ${pct(c.season[m.slice(5)] ?? 0.8)} for ${new Date(m + "-15").toLocaleDateString("en-GB", { month: "long" })}. ${M.q ? `Menu: ${M.q.costed} of ${M.q.costed + M.q.uncosted} dishes costed, food cost ${M.q.costPct ? pct(M.q.costPct) : "—"}.` : "Menu not loaded."}</p></div>
  <div class="card"><h2>How the plan works — change any figure</h2>
   <table class="small" style="max-width:900px">
    <tr><td><b>History</b></td><td>${M.n} days, ${OPS.label(M.from)} to ${OPS.label(M.to)}${M.withRooms ? `, ${M.withRooms} with rooms sold` : " (upload the staffing workbook for rooms sold)"}. Each extra room brings about ${gbp(M.b)} of sales; ${pct(M.bkCovRoom)} breakfasts a room.</td></tr>
    <tr><td><b>Food & drink cost</b></td><td>${pct(M.cogs)} of sales — ${M.cogsSrc}.</td></tr>
    <tr><td><b>Staff</b></td><td>${M.staffNote}. Per hour: kitchen ${gbp(R.Kitchen)}, restaurant ${gbp(R.Restaurant)}, bar ${gbp(R.Bar)}${M.rateNote.length ? " (" + M.rateNote.join("; ") + ")" : ""}.</td></tr>
    <tr><td><b>Shifts</b></td><td>Breakfast: 1 chef + 1 FOH per ${c.hours.bkCovPerFoh} breakfasts. Lunch: 1 chef + 1 FOH per ${c.hours.covPerFoh} covers. Dinner: 1 chef per ${c.hours.covPerChef} covers + 1 FOH per ${c.hours.covPerFoh} covers + 1 bar (${c.hours.barH}h). Bar menu: 1 chef + 1 bar, about 45% of dinner takings.</td></tr></table>
   <div class="f3" style="margin-top:12px">
    ${["01", "02", "03"].map((k) => `<div><label class="l">${new Date("2027-" + k + "-15").toLocaleDateString("en-GB", { month: "long" })} demand vs Nov–Dec %</label><input class="in" value="${Math.round(c.season[k] * 100)}" onchange="planSet('season.${k}',(num(this.value)||80)/100)"></div>`).join("")}
    <div><label class="l">Average spend a dinner cover (net)</label><input class="in" value="${(c.spend || M.spend).toFixed(2)}" onchange="planSet('spend',num(this.value)||null)"><div class="muted small">from Nov–Dec: ${gbp(M.spend)}</div></div>
    <div><label class="l">Profit aimed for %</label><input class="in" value="${Math.round(c.margin * 100)}" onchange="planSet('margin',(num(this.value)||0)/100)"></div>
    <div><label class="l">Breakfasts per FOH</label><input class="in" value="${c.hours.bkCovPerFoh}" onchange="planSet('hours.bkCovPerFoh',num(this.value)||35)"></div>
    <div><label class="l">Covers per FOH (lunch, dinner)</label><input class="in" value="${c.hours.covPerFoh}" onchange="planSet('hours.covPerFoh',num(this.value)||20)"></div>
    <div><label class="l">Dinner covers per chef</label><input class="in" value="${c.hours.covPerChef}" onchange="planSet('hours.covPerChef',num(this.value)||30)"></div>
    <div><label class="l">Shift lengths: breakfast / lunch / dinner / bar (h)</label><input class="in" value="${c.hours.bkH} / ${c.hours.lunH} / ${c.hours.dinH} / ${c.hours.barH}" onchange="const v=this.value.split('/').map(x=>num(x));planSet('hours.bkH',v[0]||4).then(()=>planSet('hours.lunH',v[1]||4)).then(()=>planSet('hours.dinH',v[2]||6)).then(()=>planSet('hours.barH',v[3]||7))"></div>
    <div><label class="l">Fewest lunch covers worth opening for</label><input class="in" value="${c.hours.lunMin || 0}" onchange="planSet('hours.lunMin',num(this.value)||0)"></div></div></div>`;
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
