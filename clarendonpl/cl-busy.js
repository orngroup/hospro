/* The Clarendon — daily timeline chart (P&L and Busy days) and the Busy days page:
   which days are busiest and quietest, how staffing matches sales, what closing a day would do, and checks that the figures tie up. */

const WD = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"], WDL = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];
const wdOf = (d) => (new Date(d + "T12:00:00Z").getUTCDay() + 6) % 7;   // 0 = Monday
const TL = { hidden: {} };

/* one day with everything the analysis needs */
function dayFacts(d) {
  const x = plDay(d), L = labourOn(d), P = (L && L.people) || [];
  const work = P.filter((p) => (p.h || 0) > 0), hours = work.reduce((t, p) => t + p.h, 0);
  const kit = L ? L.by.Kitchen || 0 : 0, fob = L ? (L.by.Restaurant || 0) + (L.by.Bar || 0) : 0;
  const bkNet = x.bk && x.bk.have ? x.bk.net : 0, bkCost = x.bk && x.bk.have ? x.bk.cost : 0;
  const hourly = P.filter((p) => p.pay === "hourly"), hourlyCost = hourly.reduce((t, p) => t + p.c, 0);
  const late = hourly.filter((p) => p.h > 0 && shiftStart(p.shift) >= 10), lateH = late.reduce((t, p) => t + p.h, 0), allH = hourly.reduce((t, p) => t + (p.h || 0), 0);
  const lateCost = late.reduce((t, p) => t + shiftCost(p), 0), topUp = hourly.reduce((t, p) => t + (p.top || 0) + ((p.h || 0) > 0 ? 0 : p.c - (p.top || 0)), 0);
  const nbFoodCost = MEALS.filter((m) => m !== "Breakfast").reduce((t, m) => t + (x.meals[m] ? x.meals[m].cost : 0), 0);
  return { ...x, d, wd: wdOf(d), L, staffN: work.length, hours, kit, fob, bkNet, bkCost, hourlyCost, lateH, allH, lateCost, topUp, nbFoodCost,
    costs: x.food + x.drinkCost + x.staffFood + x.labour + x.util };
}
function shiftStart(s) { const m = /(\d{1,2}):(\d{2})/.exec(String(s || "")); return m ? +m[1] + +m[2] / 60 : -1; }

/* Daily timeline: food sales and total costs as lines, profit as a bar — up when the day made money, down when it lost money */
function plChart(host, F, opts) {
  opts = opts || {}; const el = typeof host === "string" ? $(host) : host; if (!el) return;
  const fmt = (v) => (v < 0 ? "-£" : "£") + Math.abs(Math.round(v)).toLocaleString("en-GB");
  const W = Math.max(320, el.clientWidth || 800), H = opts.h || 300, padL = 62, padR = 10, padT = 12, padB = 30, iw = W - padL - padR, ih = H - padT - padB;
  const S1 = [{ k: "sales", label: "Food & drink sales", color: "#1f6f8b", kind: "line" }, { k: "costs", label: "All costs", color: "#c77c0e", kind: "line" }, { k: "staff", label: "Staff cost", color: "#7b5ea7", kind: "line" }, { k: "profit", label: "Profit / loss", color: "#2f7f76", kind: "bar" }];
  const val = (f, k) => (k === "staff" ? f.labour : f[k]);
  const vis = S1.filter((s) => !TL.hidden[s.k]), all = F.flatMap((f) => vis.map((s) => val(f, s.k) || 0));
  let max = Math.max(1, ...all), min = Math.min(0, ...all); const step = niceStep((max - min) / 5); max = Math.ceil(max / step) * step; min = Math.floor(min / step) * step;
  const y = (v) => padT + ih - ((v - min) / (max - min)) * ih, bw = iw / Math.max(1, F.length), barW = Math.max(2, Math.min(18, bw * 0.6));
  let g = "", shade = "", bars = "", lines = "", hits = "", xl = "";
  for (let v = min; v <= max + 1e-9; v += step) g += `<line x1="${padL}" x2="${W - padR}" y1="${y(v)}" y2="${y(v)}" stroke="var(--line)" stroke-width="1"/><text x="${padL - 8}" y="${y(v) + 4}" text-anchor="end" font-size="11" fill="var(--muted)">${fmt(v)}</text>`;
  const every = Math.ceil(F.length / Math.max(2, Math.floor(iw / 50)));
  F.forEach((f, i) => { const cx = padL + i * bw + bw / 2;
    if (f.wd >= 4) shade += `<rect x="${padL + i * bw}" y="${padT}" width="${bw}" height="${ih}" fill="#f2f5f8"/>`;
    if (!TL.hidden.profit && f.have) { const p = f.profit, y0 = y(0), y1 = y(p); bars += `<rect x="${cx - barW / 2}" y="${Math.min(y0, y1)}" width="${barW}" height="${Math.max(1, Math.abs(y1 - y0))}" rx="2" fill="${p >= 0 ? "#2f7f76" : "#b3261e"}"/>`; }
    if (i % every === 0) xl += `<text x="${cx}" y="${H - 10}" text-anchor="middle" font-size="11" fill="var(--muted)">${WD[f.wd]} ${new Date(f.d + "T12:00:00Z").getUTCDate()}</text>`;
    hits += `<rect class="hit" data-i="${i}" x="${padL + i * bw}" y="${padT}" width="${bw}" height="${ih}" fill="transparent"/>`; });
  vis.filter((s) => s.kind === "line").forEach((s) => { const pts = F.map((f, i) => (f.have || s.k !== "sales" ? [padL + i * bw + bw / 2, y(val(f, s.k) || 0)] : null));
    let dpath = "", pen = false; pts.forEach((p) => { if (!p) { pen = false; return; } dpath += (pen ? "L" : "M") + p[0].toFixed(1) + "," + p[1].toFixed(1); pen = true; });
    lines += `<path d="${dpath}" fill="none" stroke="${s.color}" stroke-width="2" stroke-linejoin="round"/>`; });
  el.innerHTML = `<div class="legend">${S1.map((s) => `<button class="lg ${TL.hidden[s.k] ? "off" : ""}" onclick="TL.hidden['${s.k}']=!TL.hidden['${s.k}'];render()"><span class="dot" style="background:${s.k === "profit" ? "linear-gradient(90deg,#2f7f76 50%,#b3261e 50%)" : s.color}"></span>${esc(s.label)}</button>`).join("")}<span class="muted small" style="margin-left:8px">Shaded = Fri to Sun · hover or tap a day</span></div>
   <div style="position:relative"><svg width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" role="img" aria-label="Daily food sales, costs and profit">${shade}${g}<line x1="${padL}" x2="${W - padR}" y1="${y(0)}" y2="${y(0)}" stroke="#9aa6b2" stroke-width="1.5"/>${bars}${lines}${xl}<line class="xh" x1="0" x2="0" y1="${padT}" y2="${padT + ih}" stroke="var(--navy)" stroke-width="1" opacity="0"/>${hits}</svg><div class="tip" hidden></div></div>`;
  const tip = $(".tip", el), xh = $(".xh", el), svg = $("svg", el);
  $$(".hit", el).forEach((r) => { const show = () => { const i = +r.dataset.i, f = F[i], row = (l, v, b) => `<tr><td>${l}</td><td class="n">${b ? "<b>" + v + "</b>" : v}</td></tr>`;
      tip.innerHTML = `<b>${WDL[f.wd]} ${OPS.label(f.d).replace(/^\w+ /, "")}</b>${f.have ? "" : ' <span class="muted">— sales not in yet</span>'}<table>
       ${row("Food & drink sales", gbp(f.sales), 1)}${row("Food · drinks", gbp(f.net) + " · " + gbp(f.drinks))}${row("Dishes · breakfasts · drinks", Math.round(f.qty) + " · " + (f.bk && f.bk.have ? f.bk.covers : 0) + " · " + Math.round(f.drinkQty))}
       ${row("Food cost", gbp(f.food))}${row("Drinks cost", gbp(f.drinkCost))}${row("Kitchen staff", gbp(f.kit))}${row("Restaurant & bar staff", gbp(f.fob))}${row("Staff meals", gbp(f.staffFood))}${row("Utilities", gbp(f.util))}
       ${row("All costs", gbp(f.costs), 1)}${row(f.profit >= 0 ? "Profit" : "Loss", `<span style="color:${f.profit >= 0 ? "#2f7f76" : "#b3261e"}">${gbp(f.profit)}</span>`, 1)}
       ${row("Staff working · hours", f.staffN + " · " + Math.round(f.hours * 10) / 10 + "h")}${f.hours && f.sales ? row("Sales per hour worked", gbp(f.sales / f.hours)) : ""}</table>`;
      tip.hidden = false; const cx = padL + i * bw + bw / 2; xh.setAttribute("x1", cx); xh.setAttribute("x2", cx); xh.setAttribute("opacity", 0.25);
      const tw = tip.offsetWidth; tip.style.left = Math.min(W - tw - 4, Math.max(0, cx + 12 > W - tw ? cx - tw - 12 : cx + 12)) + "px"; tip.style.top = "6px"; };
    r.addEventListener("mouseenter", show); r.addEventListener("click", show); });
  svg.addEventListener("mouseleave", () => { tip.hidden = true; xh.setAttribute("opacity", 0); });
}

/* checks that every total on the P&L, Staff cost and Busy days pages ties up — run on the live data each time the page opens */
function figureChecks(F) {
  const T = plSum(F), sum = (f) => F.reduce((t, x) => t + (f(x) || 0), 0), ok = (a, b) => Math.abs(a - b) < 1, out = [];
  const add = (what, a, la, b, lb) => out.push({ what, a, la, b, lb, ok: ok(a, b) });
  add("Food sales", sum((x) => x.net), "added up day by day", MEALS.reduce((t, m) => t + T.meals[m].net, 0) + (T.disc || 0), "added up by meal, less discounts");
  add("Food sales by till", sum((x) => Object.values(x.tills).reduce((t, v) => t + v, 0) + (x.disc || 0) + (x.bk && x.bk.have && OPS.plCfg().breakfast !== false ? x.bk.net : 0)), "tills − discounts + breakfast covers", T.net, "P&L total");
  add("Staff cost", sum((x) => x.labour), "P&L, day by day", sum((x) => x.kit + x.fob), "Kitchen + Restaurant + Bar");
  const pd = F.filter((x) => x.L && x.L.people && /payroll/.test(x.L.src));
  add("Staff cost (days from the staff files)", pd.reduce((t, x) => t + x.labour, 0), "P&L", pd.reduce((t, x) => t + x.L.people.reduce((a, p) => a + p.c, 0), 0), "each person added up");
  const c = OPS.plCfg(), ms = {}; F.forEach((x) => (ms[x.d.slice(0, 7)] = (ms[x.d.slice(0, 7)] || 0) + 1));
  add("Utilities", sum((x) => x.util), "P&L", c.utilOn === false ? 0 : Object.entries(ms).reduce((t, [m, n]) => t + ((c.utilMonth == null ? 30000 : c.utilMonth) * (c.utilShare == null ? 0.3 : c.utilShare) * n) / new Date(Date.UTC(+m.slice(0, 4), +m.slice(5, 7), 0)).getUTCDate(), 0), `${pct(c.utilShare == null ? 0.3 : c.utilShare)} of ${gbp(c.utilMonth == null ? 30000 : c.utilMonth)} a month for these days`);
  add("Profit", T.profit, "P&L", T.net - T.food + T.drinks - T.dcost - T.sf - T.lab - T.util, "food & drink sales − their cost − staff meals − staff − utilities");
  add("Drinks sales", sum((x) => x.drinks), "added up day by day", Object.values(T.drinkLines).reduce((t, v) => t + v.n, 0), "added up by drink");
  if (MODE() === "actual") { const from = F[0] && F[0].d, to = F.length && F[F.length - 1].d; let xl = 0; Object.keys(S.docs).filter((k) => k.startsWith("buy__")).forEach((k) => (S.docs[k].lines || []).forEach((l) => { if (l.cat === "Food" && l.d >= from && l.d <= to) xl += l.net; }));
    add("Food purchases", F.filter((x) => !x.costEst).reduce((t, x) => t + x.food, 0), "P&L food cost (actual), days with Xero bills", xl, "Xero food lines for these dates"); }
  const sbk = S.docs.cfg__staffbook; if (sbk && sbk.months) Object.entries(sbk.months).forEach(([m, M]) => { const ds = F.filter((x) => x.d.startsWith(m) && x.d >= sbk.from && x.d <= sbk.to); if (ds.length !== M.daysCovered) return;
    add("Staff cost " + new Date(m + "-15").toLocaleDateString("en-GB", { month: "long" }), ds.reduce((t, x) => t + x.labour, 0), "P&L, day by day", ["Kitchen", "Restaurant", "Bar"].reduce((t, k) => t + M.dept[k].xero + M.dept[k].moved + M.dept[k].est - (M.dept[k].timing || 0), 0), "Xero departments + F&B shifts paid elsewhere − pay-run timing"); });
  const up = S.docs.cfg__payroll; if (!sbk && up && up.checks) { const days = OPS.days(up.from, up.to); let sal = 0; days.forEach((d) => { const L = S.docs["labour__" + d]; if (L && L.people) L.people.forEach((p) => { if (p.pay === "salaried") sal += p.c; }); });
    add("Salaried pay (staff files)", sal, "each person, each day", up.checks.salaried, "salary ÷ 364 × days employed"); }
  return out;
}

let BUSY_DEPT = "All";
function vBusy() {
  const bar = periodBar("vBusy"), yd = OPS.yesterday(), all = OPS.days(PL.from, PL.to > yd ? yd : PL.to).map(dayFacts), F = all.filter((f) => f.have);
  const cfg = OPS.plCfg(), target = cfg.splh || 30, n = F.length;
  if (!n) { $("#app").innerHTML = `<h1>Sales & staffing</h1>${bar}<div class="card"><p class="muted">No sales are in for these dates yet.</p></div>`; return; }
  /* by weekday */
  const W = WD.map((_, i) => ({ i, days: F.filter((f) => f.wd === i) })).map((w) => { const k = w.days.length || 1, s = (f) => w.days.reduce((t, x) => t + (f(x) || 0), 0) / k;
    return { ...w, n: w.days.length, sales: s((x) => x.sales), fsales: s((x) => x.net), dsales: s((x) => x.drinks), dcost: s((x) => x.drinkCost), food: s((x) => x.food), staff: s((x) => x.labour), meals: s((x) => x.staffFood), util: s((x) => x.util), profit: s((x) => x.profit), qty: s((x) => x.qty), bk: s((x) => (x.bk && x.bk.have ? x.bk.covers : 0)),
      people: s((x) => x.staffN), hours: s((x) => x.hours), loss: w.days.filter((x) => x.profit < 0).length,
      lost: s((x) => x.sales - x.bkNet), savedFood: s((x) => x.nbFoodCost + x.drinkCost), lateCost: s((x) => x.lateCost), topUp: s((x) => x.topUp) }; }).filter((w) => w.n);
  const lateShare = F.reduce((t, x) => t + x.allH, 0) ? F.reduce((t, x) => t + x.lateH, 0) / F.reduce((t, x) => t + x.allH, 0) : 0.5;
  const tot = plSum(F), avgSales = tot.sales / n, avgStaff = tot.lab / n, avgPct = tot.sales ? tot.lab / tot.sales : 0;
  const bySales = W.slice().sort((a, b) => b.sales - a.sales), byStaff = W.slice().sort((a, b) => b.staff - a.staff);
  W.forEach((w) => { w.salesRank = bySales.indexOf(w) + 1; w.staffRank = byStaff.indexOf(w) + 1; w.sph = w.hours ? w.sales / w.hours : null; w.staffPct = w.sales ? w.staff / w.sales : null;
    w.over = w.staffPct != null && (w.staffPct > avgPct + 0.05 || w.staffRank + 2 <= w.salesRank);
    w.savedTop = w.topUp * lateShare; w.savedStaff = w.lateCost + w.savedTop; w.close = -w.lost + w.savedFood + w.savedStaff; });
  const best = bySales[0], worst = bySales[bySales.length - 1], lossDays = F.filter((f) => f.profit < 0).length;
  const topDays = F.slice().sort((a, b) => b.sales - a.sales), sphLow = F.filter((f) => f.hours && f.sales / f.hours < target);
  /* staff over the period */
  const P = {}; all.forEach((f) => ((f.L && f.L.people) || []).forEach((p) => { if (BUSY_DEPT !== "All" && p.dept !== BUSY_DEPT) return; const r = P[p.n] || (P[p.n] = { n: p.n, dept: p.dept, pay: p.pay, shifts: 0, hours: 0, c: 0, sc: 0, wd: [0, 0, 0, 0, 0, 0, 0], ns: 0, early: 0, late: 0 });
    r.c += p.c; if (p.st === "No show") r.ns++; if ((p.h || 0) > 0) { r.shifts++; r.hours += p.h; r.sc += shiftCost(p); r.wd[f.wd]++; const st = shiftStart(p.shift); if (st >= 0 && st < 10) r.early++; else if (st >= 10) r.late++; } }));
  const staff = Object.values(P).filter((r) => r.shifts > 0).sort((a, b) => STAFF_DEPTS.indexOf(a.dept) - STAFF_DEPTS.indexOf(b.dept) || b.shifts - a.shifts), noShift = Object.values(P).filter((r) => !r.shifts && r.c > 0.5);
  const checks = figureChecks(all.filter((f) => f.d <= yd)), bad = checks.filter((c) => !c.ok).length;
  const h1 = (v) => (Math.round(v * 10) / 10).toString(), cls = (v) => (v >= 0 ? "gp-ok" : "gp-bad");
  const est = all.filter((f) => f.L && /estimate/.test(f.L.src)).length;
  $("#app").innerHTML = `<h1>Sales & staffing</h1><p class="sub">Which days are busiest and quietest, whether staffing follows the sales, and what each day of the week makes or loses after food and drink costs, staff and F&B's share of utilities. Food and drinks, net of VAT.</p>${freshStrip()}${bar}
  <div class="kpis"><div class="kpi"><div class="l">Busiest day</div><div class="v">${WDL[best.i]}</div><div class="d">${gbp(best.sales)} average food & drink sales</div></div>
   <div class="kpi"><div class="l">Quietest day</div><div class="v">${WDL[worst.i]}</div><div class="d">${gbp(worst.sales)} average food & drink sales</div></div>
   <div class="kpi"><div class="l">Average day</div><div class="v">${gbp(avgSales)}</div><div class="d">staff ${gbp(avgStaff)} (${pct(avgPct)}) · ${n} days</div></div>
   <div class="kpi"><div class="l">Days that lost money</div><div class="v ${lossDays ? "gp-bad" : "gp-ok"}">${lossDays} of ${n}</div><div class="d">after food, drinks, staff, staff meals and utilities</div></div>
   <div class="kpi"><div class="l">Figures check</div><div class="v ${bad ? "gp-bad" : "gp-ok"}">${bad ? bad + " don't match" : "All match"}</div><div class="d">${checks.length} totals checked against each other</div></div></div>
  ${est ? `<div class="note" style="margin-bottom:14px">Staff cost for ${est} of these days is partly estimated: December's hourly pay is estimated from November's Xero pay until December's pay run is in Xero, and days after the last staff upload use the same-weekday average.</div>` : ""}
  ${ssSection(all.map((f) => f.d))}
  <div class="card"><h2>By day of the week</h2><p class="muted small" style="margin-top:-4px">Averages for each weekday in the dates chosen. "Overstaffed" = staff cost is more than 5 points above the average share of sales, or the day ranks two or more places higher for staff cost than for sales.</p>
   <div class="scroll"><table><tr><th>Day</th><th class="n">Days</th><th class="n">Sales</th><th class="n">Food</th><th class="n">Drinks</th><th class="n">Sales rank</th><th class="n">Dishes</th><th class="n">Breakfasts</th><th class="n">Staff working</th><th class="n">Hours</th><th class="n">Staff cost</th><th class="n">Staff rank</th><th class="n">Staff %</th><th class="n">Sales / hour</th><th class="n">Food & drink cost</th><th class="n">Utilities</th><th class="n">Profit a day</th><th class="n">Loss days</th></tr>
   ${W.map((w) => `<tr><td><b>${WDL[w.i]}</b>${w.over ? ' <span class="chip c-warn">overstaffed</span>' : ""}</td><td class="n">${w.n}</td><td class="n"><b>${gbp(w.sales)}</b></td><td class="n">${gbp(w.fsales)}</td><td class="n">${gbp(w.dsales)}</td><td class="n">${w.salesRank}</td><td class="n">${Math.round(w.qty)}</td><td class="n">${Math.round(w.bk)}</td><td class="n">${h1(w.people)}</td><td class="n">${h1(w.hours)}</td><td class="n">${gbp(w.staff)}</td><td class="n">${w.staffRank}</td><td class="n ${w.staffPct > 0.35 ? "gp-bad" : ""}">${w.staffPct != null ? pct(w.staffPct) : "—"}</td><td class="n ${w.sph != null && w.sph < target ? "gp-bad" : ""}">${w.sph != null ? gbp(w.sph) : "—"}</td><td class="n">${gbp(w.food + w.dcost)}</td><td class="n">${gbp(w.util)}</td><td class="n ${cls(w.profit)}"><b>${gbp(w.profit)}</b></td><td class="n">${w.loss} of ${w.n}</td></tr>`).join("")}
   <tr class="foot"><td><b>Every day</b></td><td class="n">${n}</td><td class="n"><b>${gbp(avgSales)}</b></td><td class="n">${gbp(tot.net / n)}</td><td class="n">${gbp(tot.drinks / n)}</td><td></td><td class="n">${Math.round(tot.qty / n)}</td><td class="n">${Math.round(F.reduce((t, f) => t + (f.bk && f.bk.have ? f.bk.covers : 0), 0) / n)}</td><td class="n">${h1(F.reduce((t, f) => t + f.staffN, 0) / n)}</td><td class="n">${h1(F.reduce((t, f) => t + f.hours, 0) / n)}</td><td class="n">${gbp(avgStaff)}</td><td></td><td class="n">${pct(avgPct)}</td><td class="n">${F.reduce((t, f) => t + f.hours, 0) ? gbp(tot.sales / F.reduce((t, f) => t + f.hours, 0)) : "—"}</td><td class="n">${gbp((tot.food + tot.dcost) / n)}</td><td class="n">${gbp(tot.util / n)}</td><td class="n ${cls(tot.profit)}"><b>${gbp(tot.profit / n)}</b></td><td class="n">${lossDays} of ${n}</td></tr></table></div>
   <p class="muted small" style="margin-top:8px">Hours and staff working are rota shifts (clocked hours where the rota is missing); staff cost is tied to Xero pay.</p></div>
  <div class="card"><h2>What closing the restaurant one day a week would do</h2>
   <p class="muted small" style="margin-top:-4px">Breakfast stays open for residents. Closing loses that day's lunch, dinner and bar sales and saves their food and drink cost and the hourly staff who work from 10:00 onwards: their clocked shifts, plus the same share (${pct(lateShare)}, from clocked hours) of the hourly pay Xero shows but HosTIME doesn't, which is spread evenly over the days. Salaried staff and utilities are paid anyway, so they aren't saved.</p>
   <div class="scroll"><table><tr><th>Close on</th><th class="n">Sales lost</th><th class="n">Food & drink cost saved</th><th class="n">Hourly shifts saved</th><th class="n">+ unrecorded hourly pay</th><th class="n">Better / worse off a week</th><th class="n">Over a year</th></tr>
   ${W.slice().sort((a, b) => b.close - a.close).map((w) => `<tr><td><b>${WDL[w.i]}</b></td><td class="n">${gbp(w.lost)}</td><td class="n">${gbp(w.savedFood)}</td><td class="n">${gbp(w.lateCost)}</td><td class="n">${gbp(w.savedTop)}</td><td class="n ${cls(w.close)}"><b>${w.close >= 0 ? "+" : ""}${gbp(w.close)}</b></td><td class="n ${cls(w.close)}">${w.close >= 0 ? "+" : ""}${gbp(w.close * 52)}</td></tr>`).join("")}</table></div>
   <p class="small" style="margin-top:8px">${(() => { const g = W.filter((w) => w.close > 0).sort((a, b) => b.close - a.close); return g.length ? `On these figures, the day that would gain most from closing the restaurant is <b>${WDL[g[0].i]}</b> (${gbp(g[0].close)} a week${g[1] ? `; next ${WDL[g[1].i]}, ${gbp(g[1].close)}` : ""}). ${g.length > 2 ? `${g.length} of the ${W.length} days come out better closed, which says the fixed staffing is too high for the sales rather than that one day is the problem. ` : ""} Check it against events, functions and residents' dinner before deciding — and against a few more weeks of data, since this is only ${n} days.` : `On these figures every day brings in more than it costs to open, so closing a day would leave you worse off. The bigger lever is matching staff hours to the quiet days.`; })()}</p></div>
  <div class="card"><div class="row"><h2 style="margin:0">Who worked</h2><span class="sp"></span><button class="btn ghost sm" onclick="nav('labour')">Staff cost by department and person ›</button></div><p class="muted small" style="margin:6px 0 0">Each person's shifts, rota hours, Xero pay and cost are on the Staff cost page, so they're only in one place.</p></div>
  <div class="card"><h2>Figures check</h2><p class="muted small" style="margin-top:-4px">Each total worked out two different ways from the live data. ✓ means they agree to within £1.</p>
   <table>${checks.map((c) => `<tr><td>${c.ok ? '<b style="color:#2f7f76">✓</b>' : '<b style="color:#b3261e">✗</b>'} <b>${esc(c.what)}</b></td><td class="n">${gbp(c.a)}</td><td class="muted small">${esc(c.la)}</td><td class="n">${gbp(c.b)}</td><td class="muted small">${esc(c.lb)}</td></tr>`).join("")}</table></div>`;
  ssChart("#ssc", window._ss || [], SS_BASIS === "hotel" ? (cfg.hotelStaffMax || 0.45) : (cfg.staffPctMax || 0.35));
}

/* ═════════ DRINKS & BAR ═════════ */
function vDrinks() {
  const bar = periodBar("vDrinks"), yd = OPS.yesterday(), days = OPS.days(PL.from, PL.to > yd ? yd : PL.to), D = days.map(plDay), T = plSum(D), cfg = OPS.plCfg(), dp = cfg.drinkPct == null ? 0.3 : cfg.drinkPct;
  const dl = Object.entries(T.drinkLines).map(([k, v]) => ({ k, ...v })).sort((a, b) => b.n - a.n), tills = Object.entries(T.drinkTills).sort((a, b) => b[1] - a[1]);
  const buys = []; Object.keys(S.docs).filter((k) => k.startsWith("buy__")).forEach((k) => (S.docs[k].lines || []).forEach((l) => { if (l.cat === "Drinks" && l.d >= days[0] && l.d <= days[days.length - 1]) buys.push(l); }));
  const bought = buys.reduce((t, l) => t + l.net, 0), sup = {}; buys.forEach((l) => (sup[l.sup] = (sup[l.sup] || 0) + l.net));
  const weeks = {}; D.forEach((x) => { const w = OPS.monday(x.date), r = weeks[w] || (weeks[w] = { s: 0, q: 0, c: 0, n: 0 }); r.s += x.drinks; r.q += x.drinkQty; r.c += x.drinkCost; r.n++; });
  const estC = T.drinks * dp;
  $("#app").innerHTML = `<h1>Drinks & bar</h1><p class="sub">Drinks sold on the tills (bar, restaurant and room service${cfg.drinkEvents ? ", events and functions" : ""}), what they cost, and what was bought from the bar suppliers in Xero. Net of VAT.</p>${freshStrip()}${bar}
  ${cfg.drinksOn === false ? '<div class="note" style="margin-bottom:14px">Drinks are switched off in P&L settings, so they are not in the P&L.</div>' : ""}
  <div class="kpis"><div class="kpi"><div class="l">Drinks sales</div><div class="v">${gbp(T.drinks)}</div><div class="d">${gbp(T.drinks * (1 + S.settings.vat))} gross inc VAT</div></div>
   <div class="kpi"><div class="l">Drinks sold</div><div class="v">${Math.round(T.drinkQty).toLocaleString("en-GB")}</div><div class="d">${T.drinkQty ? gbp(T.drinks / T.drinkQty) + " average" : ""} · ${dl.length} different drinks</div></div>
   <div class="kpi"><div class="l">Bought from suppliers (Xero)</div><div class="v">${gbp(bought)}</div><div class="d">${T.drinks ? pct(bought / T.drinks) + " of drinks sales" : ""}</div></div>
   <div class="kpi"><div class="l">Cost in the P&L</div><div class="v">${gbp(T.dcost)}</div><div class="d">${MODE() === "actual" ? "what was bought (Xero)" : pct(dp) + " of sales until the stocktake"}</div></div>
   <div class="kpi"><div class="l">Drinks GP</div><div class="v ${gpClass(T.drinks ? T.dgp / T.drinks : null)}">${T.drinks ? pct(T.dgp / T.drinks) : "—"}</div><div class="d">${gbp(T.dgp)}</div></div></div>
  <div class="note" style="margin-bottom:14px"><b>Cost per pour comes next.</b> Once the stocktake list is in — each product with its bottle or keg size, cost and the stock counted — each drink gets a cost per pour (25 ml / 50 ml spirits, 125 / 175 / 250 ml wine, pints and halves), its own GP, and the real usage between two stocktakes (opening stock + bought − closing stock), which is compared with what the tills say was sold. Until then the P&L uses ${MODE() === "actual" ? "the drinks bought in Xero" : pct(dp) + " of drinks sales"} (change it in P&L settings or switch to "Actual purchases (Xero)").</div>
  <div class="two"><div><div class="card"><h2>By drink (${dl.length})</h2><div class="scroll"><table><tr><th>Drink</th><th class="n">Sold</th><th class="n">Avg price (net)</th><th class="n">Sales</th><th class="n">% of drinks</th></tr>
   ${dl.map((r) => `<tr><td>${esc(r.k)}</td><td class="n">${Math.round(r.q)}</td><td class="n">${r.q ? gbp(r.n / r.q) : "—"}</td><td class="n"><b>${gbp(r.n)}</b></td><td class="n">${T.drinks ? pct(r.n / T.drinks) : ""}</td></tr>`).join("") || '<tr><td colspan="5" class="muted">No drinks sales for these dates.</td></tr>'}</table></div></div></div>
   <div><div class="card"><h2>By till</h2><table>${tills.map(([k, v]) => `<tr><td>${esc(k)}</td><td class="n"><b>${gbp(v)}</b></td><td class="n muted">${pct(v / T.drinks)}</td></tr>`).join("") || '<tr><td class="muted">—</td></tr>'}</table></div>
   <div class="card"><h2>By week</h2><table><tr><th>Week of</th><th class="n">Sold</th><th class="n">Sales</th><th class="n">Cost</th><th class="n">GP</th></tr>${Object.entries(weeks).map(([w, r]) => `<tr><td>${OPS.label(w)}${r.n < 7 ? ` <span class="muted small">(${r.n}d)</span>` : ""}</td><td class="n">${Math.round(r.q)}</td><td class="n"><b>${gbp(r.s)}</b></td><td class="n">${gbp(r.c)}</td><td class="n ${gpClass(r.s ? (r.s - r.c) / r.s : null)}">${r.s ? pct((r.s - r.c) / r.s) : "—"}</td></tr>`).join("")}</table></div>
   <div class="card"><h2>Bought from (Xero)</h2><table>${Object.entries(sup).sort((a, b) => b[1] - a[1]).map(([k, v]) => `<tr><td>${esc(k)}</td><td class="n"><b>${gbp(v)}</b></td></tr>`).join("") || '<tr><td class="muted">No drinks purchases for these dates.</td></tr>'}</table>
    <p class="muted small">Bills coded to Bar Costs (Drinks) and drinks lines in Restaurant Costs. Bought and sold won't match week by week: deliveries come in batches and stock sits on the shelves — the stocktake evens that out.</p></div></div></div>`;
}

/* ═════════ COVERS ═════════ */
/* Breakfast covers come straight from Guestline (inclusive and walk-in). Lunch and dinner covers are counted as main courses sold
   (Mains, From the grill, Sunday roast) until bookings from ResDiary are connected — a cover is someone who had a main. */
let COV_VIEW = "day";
function vCovers() {
  const bar = periodBar("vCovers"), yd = OPS.yesterday(), days = OPS.days(PL.from, PL.to > yd ? yd : PL.to), D = days.map(plDay), byDay = {}; D.forEach((x) => (byDay[x.date] = x));
  const row = (x) => { const b = x.bk || {}, dn = x.meals.Dinner, ln = x.meals.Lunch, dd = (x.mealDrinks || {}).Dinner || 0, ld = (x.mealDrinks || {}).Lunch || 0;
    return { d: x.date, have: x.have, bkIncl: b.have ? b.incl : 0, bkWalk: b.have ? b.walk : 0, bk: b.have ? b.covers : 0, bkVal: b.have ? b.net : 0,
      dn: scaleUp(dn), dnDishes: dn.q, dnFood: dn.net, dnDrinks: dd, dnKnown: dn.net ? (dn.known || 0) / dn.net : 1, ln: scaleUp(ln), lnDishes: ln.q, lnFood: ln.net, lnDrinks: ld, lnKnown: ln.net ? (ln.known || 0) / ln.net : 1 }; };
  /* mains are only known for till items matched to a dish; where some sales aren't matched, scale up by the share that is (if at least 30% is) */
  function scaleUp(m) { const k = m.net ? (m.known || 0) / m.net : 1; return Math.round(k >= 0.3 && k < 1 ? m.mains / k : m.mains); }
  const R = D.map(row), have = R.filter((r) => r.have), n = have.length || 1, sum = (k) => R.reduce((t, r) => t + (r[k] || 0), 0);
  const T = { bk: sum("bk"), bkIncl: sum("bkIncl"), bkWalk: sum("bkWalk"), bkVal: sum("bkVal"), dn: sum("dn"), dnDishes: sum("dnDishes"), dnFood: sum("dnFood"), dnDrinks: sum("dnDrinks"), ln: sum("ln"), lnDishes: sum("lnDishes"), lnFood: sum("lnFood"), lnDrinks: sum("lnDrinks") };
  const known = T.dnFood ? R.reduce((t, r) => t + r.dnKnown * r.dnFood, 0) / T.dnFood : 1, per = (v, c) => (c ? gbp(v / c) : "—"), num = (v) => Math.round(v).toLocaleString("en-GB");
  const groups = {}; R.forEach((r) => { const k = COV_VIEW === "week" ? OPS.monday(r.d) : COV_VIEW === "weekday" ? String(wdOf(r.d)) : r.d, g = groups[k] || (groups[k] = { k, n: 0, rows: [] }); g.rows.push(r); if (r.have) g.n++; });
  const G = Object.values(groups).sort((a, b) => (COV_VIEW === "weekday" ? +a.k - +b.k : a.k < b.k ? -1 : 1)).map((g) => { const s = (k) => g.rows.reduce((t, r) => t + (r[k] || 0), 0), dv = COV_VIEW === "weekday" ? Math.max(1, g.n) : 1;
    return { label: COV_VIEW === "weekday" ? WDL[+g.k] + ` <span class="muted small">(avg of ${g.n})</span>` : COV_VIEW === "week" ? "Week of " + OPS.label(g.k) + (g.rows.length < 7 ? ` <span class="muted small">(${g.rows.length}d)</span>` : "") : OPS.label(g.k) + (g.rows[0].have ? "" : ' <span class="muted small">not in</span>'),
      bkIncl: s("bkIncl") / dv, bkWalk: s("bkWalk") / dv, bk: s("bk") / dv, bkVal: s("bkVal") / dv, ln: s("ln") / dv, lnVal: (s("lnFood") + s("lnDrinks")) / dv, dn: s("dn") / dv, dnDishes: s("dnDishes") / dv, dnFood: s("dnFood") / dv, dnDrinks: s("dnDrinks") / dv }; });
  const series = [{ k: "bk", label: "Breakfast", color: MEAL_COL.Breakfast }, { k: "ln", label: "Lunch", color: MEAL_COL.Lunch }, { k: "dn", label: "Dinner", color: MEAL_COL.Dinner }];
  $("#app").innerHTML = `<div class="row"><h1>Covers, breakfast & lunch</h1><span class="sp"></span><button class="btn ghost sm noprint" onclick="nav('breakfast')">Breakfast prices & daily covers ›</button></div><p class="sub">How many people ate at breakfast, lunch and dinner, and what they spent. Breakfast covers come from Guestline (inclusive and walk-in). Lunch and dinner covers are counted as main courses sold, until bookings from ResDiary are connected. Values are net of VAT.</p>${freshStrip()}${bar}
  <div class="kpis">
   <div class="kpi"><div class="l">Breakfast covers</div><div class="v">${num(T.bk)}</div><div class="d">${num(T.bkIncl)} inclusive · ${num(T.bkWalk)} walk-in · ${num(T.bk / n)} a day</div></div>
   <div class="kpi"><div class="l">Breakfast value</div><div class="v">${gbp(T.bkVal)}</div><div class="d">${per(T.bkVal, T.bk)} a cover</div></div>
   <div class="kpi"><div class="l">Dinner covers</div><div class="v">${num(T.dn)}</div><div class="d">${num(T.dn / n)} a night · ${num(T.dnDishes)} dishes sold</div></div>
   <div class="kpi"><div class="l">Dinner value</div><div class="v">${gbp(T.dnFood + T.dnDrinks)}</div><div class="d">food ${gbp(T.dnFood)} · drinks ${gbp(T.dnDrinks)}</div></div>
   <div class="kpi"><div class="l">Dinner spend a head</div><div class="v">${per(T.dnFood + T.dnDrinks, T.dn)}</div><div class="d">food ${per(T.dnFood, T.dn)} · drinks ${per(T.dnDrinks, T.dn)}</div></div>
   <div class="kpi"><div class="l">Lunch covers</div><div class="v">${num(T.ln)}</div><div class="d">${gbp(T.lnFood + T.lnDrinks)} · ${per(T.lnFood + T.lnDrinks, T.ln)} a head</div></div></div>
  ${known < 0.97 ? `<div class="note" style="margin-bottom:14px">${known >= 0.3 ? `${pct(known)} of dinner food sales are matched to a dish. Covers are counted from the mains in those sales and scaled up for the rest, so they're an estimate.` : `Only ${pct(known)} of dinner food sales are matched to a dish, too little to count covers from mains.`} Match the remaining till items on the P&L page to make it exact.</div>` : ""}
  ${lunchCard()}
  <div class="card"><div class="row"><h2 style="margin:0">Covers by day</h2><span class="sp"></span><span class="muted small">Hover or tap a day · tap a colour to hide it</span></div><div id="covch" style="margin-top:8px"></div></div>
  <div class="card"><div class="row"><h2 style="margin:0">Covers and value</h2><span class="sp"></span>${[["day", "By day"], ["week", "By week"], ["weekday", "By day of the week"]].map(([k, l]) => `<button class="btn ${COV_VIEW === k ? "" : "ghost"} sm" onclick="COV_VIEW='${k}';vCovers()">${l}</button>`).join("")}<button class="btn ghost sm noprint" onclick="covCsv()">Download CSV</button></div>
   <div class="scroll" style="margin-top:10px"><table><tr><th></th><th class="n" colspan="3" style="text-align:center">Breakfast covers</th><th class="n">Breakfast value</th><th class="n">Lunch covers</th><th class="n">Lunch value</th><th class="n">Dinner covers</th><th class="n">Dinner dishes</th><th class="n">Dinner food</th><th class="n">Dinner drinks</th><th class="n">Dinner a head</th></tr>
   <tr><th>${COV_VIEW === "weekday" ? "Day (average)" : COV_VIEW === "week" ? "Week" : "Day"}</th><th class="n">Incl.</th><th class="n">Walk-in</th><th class="n">Total</th><th></th><th></th><th></th><th></th><th></th><th></th><th></th><th></th></tr>
   ${G.map((g) => `<tr><td>${g.label}</td><td class="n">${num(g.bkIncl)}</td><td class="n">${num(g.bkWalk)}</td><td class="n"><b>${num(g.bk)}</b></td><td class="n">${gbp(g.bkVal)}</td><td class="n">${num(g.ln)}</td><td class="n">${gbp(g.lnVal)}</td><td class="n"><b>${num(g.dn)}</b></td><td class="n muted">${num(g.dnDishes)}</td><td class="n">${gbp(g.dnFood)}</td><td class="n">${gbp(g.dnDrinks)}</td><td class="n">${per(g.dnFood + g.dnDrinks, g.dn)}</td></tr>`).join("")}
   <tr class="foot"><td><b>${COV_VIEW === "weekday" ? "Average day" : "Total"}</b></td>${(() => { const dv = COV_VIEW === "weekday" ? n : 1; return `<td class="n">${num(T.bkIncl / dv)}</td><td class="n">${num(T.bkWalk / dv)}</td><td class="n"><b>${num(T.bk / dv)}</b></td><td class="n"><b>${gbp(T.bkVal / dv)}</b></td><td class="n">${num(T.ln / dv)}</td><td class="n">${gbp((T.lnFood + T.lnDrinks) / dv)}</td><td class="n"><b>${num(T.dn / dv)}</b></td><td class="n muted">${num(T.dnDishes / dv)}</td><td class="n"><b>${gbp(T.dnFood / dv)}</b></td><td class="n"><b>${gbp(T.dnDrinks / dv)}</b></td><td class="n"><b>${per(T.dnFood + T.dnDrinks, T.dn)}</b></td>`; })()}</tr></table></div>
   <p class="muted small" style="margin-top:8px">Breakfast value is covers × price, net of VAT (inclusive at the room-rate allowance, walk-in at the menu price — set in Breakfast). Dinner drinks are drinks rung through the dinner tills; bar drinks outside dinner aren't included here.</p></div>`;
  stackChart("#covch", days, series, (d, k) => { const r = R.find((x) => x.d === d); return r ? r[k] : 0; }, { aria: "Covers by day", fmt: (v) => Math.round(v).toLocaleString("en-GB"),
    tip: (d) => { const r = R.find((x) => x.d === d); return r && r.have ? `<div class="muted small" style="margin-top:4px">Breakfast ${gbp(r.bkVal)} (${r.bkIncl} incl · ${r.bkWalk} walk-in)<br>Dinner ${gbp(r.dnFood + r.dnDrinks)} · ${per(r.dnFood + r.dnDrinks, r.dn)} a head</div>` : '<div class="muted small">Not in yet</div>'; } });
  window._cov = { R };
}
function covCsv() {
  const R = (window._cov || {}).R || [], h = ["Date", "Breakfast inclusive", "Breakfast walk-in", "Breakfast covers", "Breakfast value", "Lunch covers", "Lunch food", "Lunch drinks", "Dinner covers", "Dinner dishes", "Dinner food", "Dinner drinks"];
  const csv = [h.join(",")].concat(R.map((r) => [r.d, r.bkIncl, r.bkWalk, r.bk, r.bkVal.toFixed(2), r.ln, r.lnFood.toFixed(2), r.lnDrinks.toFixed(2), r.dn, r.dnDishes, r.dnFood.toFixed(2), r.dnDrinks.toFixed(2)].join(","))).join("\n");
  const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([csv], { type: "text/csv" })); a.download = "clarendon-covers.csv"; a.click();
}

/* Lunch, November and December: what lunch actually took (food on the lunch tills, function lunches left out), by month and by day of the week */
function lunchCard() {
  const sd = Object.keys(S.docs).filter((k) => k.startsWith("sales__")).sort(), last = sd.length ? sd[sd.length - 1].slice(7) : null; if (!last) return "";
  const D = OPS.days("2026-11-01", last < "2026-12-31" ? last : "2026-12-31").map(plDay).filter((x) => x.have);
  const food = (x) => x.lines.filter((l) => MEAL(l.c) === "Lunch" && !/^FUN/.test(l.c || "")).reduce((t, l) => t + l.n, 0), dishes = (x) => x.lines.filter((l) => MEAL(l.c) === "Lunch" && !/^FUN/.test(l.c || "")).reduce((t, l) => t + l.q, 0), drk = (x) => x.mealDrinks.Lunch || 0;
  const mon = {}; D.forEach((x) => { const m = x.date.slice(0, 7), o = mon[m] || (mon[m] = { days: 0, open: 0, f: 0, q: 0, d: 0 }); o.days++; const f = food(x); if (f > 0) o.open++; o.f += f; o.q += dishes(x); o.d += drk(x); });
  const WDN = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"], wd = WDN.map(() => ({ n: 0, none: 0, f: 0, q: 0, d: 0 }));
  D.forEach((x) => { const i = (new Date(x.date + "T12:00:00Z").getUTCDay() + 6) % 7, o = wd[i], f = food(x); o.n++; if (f <= 0) o.none++; o.f += f; o.q += dishes(x); o.d += drk(x); });
  const top = {}; D.forEach((x) => x.lines.filter((l) => MEAL(l.c) === "Lunch" && !/^FUN/.test(l.c || "")).forEach((l) => { const k = l.id && S.dishes[l.id] ? S.dishes[l.id].name : l.d, t = top[k] || (top[k] = { q: 0, n: 0 }); t.q += l.q; t.n += l.n; }));
  const tops = Object.entries(top).sort((a, b) => b[1].n - a[1].n).slice(0, 8), best = D.map((x) => [x.date, food(x)]).sort((a, b) => b[1] - a[1])[0];
  const tf = Object.values(mon).reduce((t, o) => t + o.f, 0), mx = Math.max(1, ...wd.map((o) => (o.n ? o.f / o.n : 0)));
  const ML = { "2026-11": "November", "2026-12": "December" }, P = planCfg ? planCfg() : {};
  return `<div class="card" id="lunch"><div class="row"><h2 style="margin:0">Lunch — November and December</h2><span class="sp"></span><span class="chip ${P.lunchOn ? "c-green" : "c-grey"}">Jan–Mar plan: lunch ${P.lunchOn ? "opens when it pays" : "closed"}</span></div>
   <p class="muted small" style="margin-top:4px">Food sold on the restaurant and bar lunch tills (function lunches left out). Drinks rung on the lunch tills are shown separately — mostly afternoon beer at the bar.</p>
   <div class="scroll"><table><tr><th>Month</th><th class="n">Days in</th><th class="n">Days with lunch</th><th class="n">Lunch food</th><th class="n">Dishes</th><th class="n">Food a day</th><th class="n">Lunch-till drinks</th></tr>
   ${Object.entries(mon).map(([m, o]) => `<tr><td>${ML[m] || m}${m === last.slice(0, 7) && last < m + "-31" ? ` <span class="muted small">to ${OPS.label(last)}</span>` : ""}</td><td class="n">${o.days}</td><td class="n">${o.open}</td><td class="n">${gbp(o.f)}</td><td class="n">${Math.round(o.q)}</td><td class="n">${gbp(o.f / o.days)}</td><td class="n">${gbp(o.d)}</td></tr>`).join("")}
   <tr><td><b>Total</b></td><td class="n"><b>${D.length}</b></td><td class="n"><b>${Object.values(mon).reduce((t, o) => t + o.open, 0)}</b></td><td class="n"><b>${gbp(tf)}</b></td><td class="n"><b>${Math.round(Object.values(mon).reduce((t, o) => t + o.q, 0))}</b></td><td class="n"><b>${gbp(tf / Math.max(1, D.length))}</b></td><td class="n"><b>${gbp(Object.values(mon).reduce((t, o) => t + o.d, 0))}</b></td></tr></table></div>
   <h3 style="margin:16px 0 6px">By day of the week (average)</h3><div class="scroll"><table><tr><th>Day</th><th class="n">Weeks</th><th class="n">No lunch at all</th><th class="n">Lunch food</th><th class="n">Dishes</th><th style="width:40%"></th></tr>
   ${wd.map((o, i) => { const a = o.n ? o.f / o.n : 0; return `<tr><td>${WDN[i]}</td><td class="n">${o.n}</td><td class="n">${o.none}</td><td class="n">${gbp(a)}</td><td class="n">${o.n ? (o.q / o.n).toFixed(1) : "—"}</td><td><div style="background:#eef1f5;border-radius:4px;height:10px"><div style="width:${Math.round((a / mx) * 100)}%;height:100%;border-radius:4px;background:#2E6B5E"></div></div></td></tr>`; }).join("")}</table></div>
   <p class="small" style="margin-top:10px">${best && best[1] > 0 ? `Best lunch: <b>${OPS.label(best[0])}</b>, ${gbp(best[1])}. ` : ""}Top lunch dishes: ${tops.map(([k, t]) => `${esc(k)} (${Math.round(t.q)}, ${gbp(t.n)})`).join(" · ") || "none"}.</p></div>`;
}
