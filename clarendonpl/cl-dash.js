/* The Clarendon — Overview dashboard and Breakfast (22 Dec 2026, v3).
   Loaded after cl-ops.js; uses S, OPS, PL, plDay, plSum, bkDay, bkCfg … */

/* chart colours: fixed order, never cycled (validated default categorical palette, slots 1–7) */
const MEAL_COL = { Breakfast: "#257de0", Lunch: "#f47230", Dinner: "#00b894", "Afternoon tea": "#f2a600", "Room service": "#ee7fac", Drinks: "#008a17", "Other food": "#6a4ce2" };
const CH = { hidden: {} };

/* stacked daily columns with a hover tooltip. series: [{k, label, color}]; val(day, k) -> number; tip(day) -> extra html */
function stackChart(host, days, series, val, opts) {
  opts = opts || {}; const el = typeof host === "string" ? $(host) : host; if (!el) return;
  const fmt = opts.fmt || ((v) => "£" + Math.round(v).toLocaleString("en-GB"));
  const W = Math.max(320, el.clientWidth || 800), H = opts.h || 260, padL = 58, padR = 8, padT = 10, padB = 28, iw = W - padL - padR, ih = H - padT - padB;
  const vis = series.filter((s) => !CH.hidden[s.k]);
  const tot = days.map((d) => vis.reduce((t, s) => t + Math.max(0, val(d, s.k) || 0), 0));
  let max = Math.max(1, ...tot); const step = niceStep(max / 4); max = Math.ceil(max / step) * step;
  const bw = iw / Math.max(1, days.length), gap = Math.min(4, bw * 0.25), barW = Math.max(1, bw - gap);
  const y = (v) => padT + ih - (v / max) * ih;
  let g = "";
  for (let v = 0; v <= max + 1e-9; v += step) g += `<line x1="${padL}" x2="${W - padR}" y1="${y(v)}" y2="${y(v)}" stroke="var(--line)" stroke-width="1"/><text x="${padL - 8}" y="${y(v) + 4}" text-anchor="end" font-size="11" fill="var(--muted)">${fmt(v)}</text>`;
  const every = Math.ceil(days.length / Math.max(2, Math.floor(iw / 56)));
  let bars = "", hits = "";
  days.forEach((d, i) => {
    const x = padL + i * bw + gap / 2; let acc = 0;
    vis.forEach((s, j) => { const v = Math.max(0, val(d, s.k) || 0); if (!v) return; const y0 = y(acc), y1 = y(acc + v); acc += v;
      const h = Math.max(0, y0 - y1 - (acc < tot[i] - 1e-9 ? 1.5 : 0)); bars += `<rect x="${x}" y="${y1}" width="${barW}" height="${h}" fill="${s.color}" rx="${j === vis.length - 1 || acc >= tot[i] - 1e-9 ? Math.min(3, barW / 2) : 0}"/>`; });
    if (i % every === 0) bars += `<text x="${x + barW / 2}" y="${H - 9}" text-anchor="middle" font-size="11" fill="var(--muted)">${new Date(d + "T12:00:00Z").toLocaleDateString("en-GB", { day: "numeric", month: "short" })}</text>`;
    hits += `<rect class="hit" data-i="${i}" x="${padL + i * bw}" y="${padT}" width="${bw}" height="${ih}" fill="transparent"/>`;
  });
  el.innerHTML = `<div class="legend">${series.map((s) => `<button class="lg ${CH.hidden[s.k] ? "off" : ""}" onclick="CH.hidden['${s.k}']=!CH.hidden['${s.k}'];render()"><span class="dot" style="background:${s.color}"></span>${esc(s.label)}</button>`).join("")}</div>
   <div style="position:relative"><svg width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(opts.aria || "Daily chart")}">${g}<line x1="${padL}" x2="${W - padR}" y1="${y(0)}" y2="${y(0)}" stroke="#9aa6b2"/>${bars}<line class="xh" x1="0" x2="0" y1="${padT}" y2="${padT + ih}" stroke="var(--navy)" stroke-width="1" opacity="0"/>${hits}</svg><div class="tip" hidden></div></div>`;
  const tip = $(".tip", el), xh = $(".xh", el), svg = $("svg", el);
  $$(".hit", el).forEach((r) => {
    const show = () => { const i = +r.dataset.i, d = days[i];
      tip.innerHTML = `<b>${OPS.label(d)}</b><table>${series.filter((s) => !CH.hidden[s.k]).map((s) => { const v = val(d, s.k) || 0; return v ? `<tr><td><span class="dot" style="background:${s.color}"></span>${esc(s.label)}</td><td class="n">${fmt(v)}</td></tr>` : ""; }).join("")}<tr><td><b>Total</b></td><td class="n"><b>${fmt(tot[i])}</b></td></tr></table>${opts.tip ? opts.tip(d) : ""}`;
      tip.hidden = false; const cx = padL + i * bw + bw / 2; xh.setAttribute("x1", cx); xh.setAttribute("x2", cx); xh.setAttribute("opacity", 0.25);
      const tw = tip.offsetWidth; tip.style.left = Math.min(W - tw - 4, Math.max(0, cx + 12 > W - tw ? cx - tw - 12 : cx + 12)) + "px"; tip.style.top = "6px"; };
    r.addEventListener("mouseenter", show); r.addEventListener("click", show); });
  svg.addEventListener("mouseleave", () => { tip.hidden = true; xh.setAttribute("opacity", 0); });
}
function niceStep(raw) { const p = Math.pow(10, Math.floor(Math.log10(Math.max(raw, 1e-9)))), f = raw / p; return (f <= 1 ? 1 : f <= 2 ? 2 : f <= 2.5 ? 2.5 : f <= 5 ? 5 : 10) * p; }

/* ═════════ OVERVIEW ═════════ */
function vOverview() {
  const bar = periodBar("vOverview"), days = OPS.days(PL.from, PL.to), D = days.map(plDay), T = plSum(D), byDay = {}; D.forEach((x) => (byDay[x.date] = x));
  const takings = T.net, P = (v) => (T.net ? pct(v / T.net) : "—");
  const ms = Object.values(S.menus).map((m) => ({ m, st: menuStats(m) })), lines = ms.flatMap((x) => x.st.lines.map((l) => ({ ...l, menu: x.m.name, id: x.m.id })));
  const avg = lines.length ? lines.reduce((t, l) => t + (l.gp || 0), 0) / lines.length : null, low = lines.filter((l) => l.gp != null && l.gp < S.settings.target).sort((a, b) => a.gp - b.gp);
  const ds = Object.values(S.dishes), checked = ds.filter((d) => d.checked).length;
  const top = {}; D.forEach((x) => x.lines.forEach((l) => { if (!l.id) return; const t = top[l.id] || (top[l.id] = { id: l.id, q: 0, n: 0, cost: 0 }); t.q += l.q; t.n += l.n; t.cost += l.cost || 0; }));
  const tops = Object.values(top).sort((a, b) => b.n - a.n).slice(0, 6);
  const imported = Object.keys(S.docs).filter((k) => k.startsWith("sales__")).sort(), last = imported.length ? imported[imported.length - 1].slice(7) : null;
  const series = ["Breakfast", "Lunch", "Dinner", "Afternoon tea", "Room service", "Other food", "Drinks"].map((k) => ({ k, label: k, color: MEAL_COL[k] }));
  const val = (d, k) => { const x = byDay[d]; if (!x) return 0; if (k === "Drinks") return x.drinks || 0; return x.meals[k] ? x.meals[k].net : 0; };
  $("#app").innerHTML = `<div class="row"><div><h1>Good ${new Date().getHours() < 12 ? "morning" : new Date().getHours() < 18 ? "afternoon" : "evening"}, ${esc(S.user)}</h1><p class="sub" style="margin:0">The Clarendon at a glance: food and drink takings, margins and the menu.</p>${freshStrip()}</div></div>${bar}
  <div class="kpis">
   <div class="kpi go" onclick="goKpi('pl','pl-meal')"><div class="l">Food takings</div><div class="v">${gbp(takings)}</div><div class="d">net of VAT · ${gbp(takings * (1 + S.settings.vat))} gross</div></div>
   <div class="kpi go" onclick="goKpi('drinks')"><div class="l">Drinks takings</div><div class="v">${gbp(T.drinks)}</div><div class="d">${Math.round(T.drinkQty).toLocaleString("en-GB")} drinks · GP ${T.drinks ? pct((T.drinks - T.dcost) / T.drinks) : "—"}</div></div>
   <div class="kpi go" onclick="goKpi('covers')"><div class="l">Breakfasts</div><div class="v">${Math.round(T.bk.incl + T.bk.walk).toLocaleString("en-GB")}</div><div class="d">${Math.round(T.bk.incl)} inclusive · ${Math.round(T.bk.walk)} walk-in · ${gbp(T.bk.net)}</div></div>
   <div class="kpi go" onclick="goKpi('pl','pl-meal')"><div class="l">Dinner</div><div class="v">${gbp(T.meals.Dinner.net)}</div><div class="d">${Math.round(T.meals.Dinner.q)} dishes · lunch ${gbp(T.meals.Lunch.net)}</div></div>
   <div class="kpi go" onclick="goKpi('pl','pl-dish')"><div class="l">Food GP</div><div class="v ${gpClass(T.net ? T.gp / T.net : null)}">${P(T.gp)}</div><div class="d">${gbp(T.gp)} · target ${pct(S.settings.target)}</div></div>
   <div class="kpi go" onclick="goKpi('pl','pl-days')"><div class="l">Profit after staff & utilities</div><div class="v ${T.profit >= 0 ? "gp-ok" : "gp-bad"}">${gbp(T.profit)}</div><div class="d">${T.sales ? pct(T.profit / T.sales) : "—"} of food & drink sales · staff ${gbp(T.lab)} · utilities ${gbp(T.util)}</div></div></div>
  <div class="card"><div class="row"><h2 style="margin:0">Food & drink takings by day</h2><span class="sp"></span><span class="muted small">Hover or tap a day for the breakdown · tap a colour to hide it</span></div><div id="ch" style="margin-top:8px"></div></div>
  <div class="dgrid">
   <div class="card"><div class="row"><h2 style="margin:0">Takings by meal</h2><span class="sp"></span><a href="#" onclick="nav('pl');return false" class="small">Full P&L →</a></div><table>
    ${series.filter((s) => s.k !== "Drinks").map((s) => { const v = T.meals[s.k].net; return v ? `<tr><td><span class="dot" style="background:${s.color}"></span>${s.k}</td><td class="n">${gbp(v)}</td><td class="n muted">${takings ? pct(v / takings) : ""}</td><td class="n ${gpClass(T.meals[s.k].net ? (T.meals[s.k].net - T.meals[s.k].cost) / T.meals[s.k].net : null)}">${pct((T.meals[s.k].net - T.meals[s.k].cost) / T.meals[s.k].net)}</td></tr>` : ""; }).join("") || '<tr><td class="muted">No sales imported for these days.</td></tr>'}
    ${T.drinks ? `<tr><td><span class="dot" style="background:${MEAL_COL.Drinks}"></span>Drinks</td><td class="n">${gbp(T.drinks)}</td><td class="n muted">${pct(T.drinks / T.sales)} of all</td><td class="n ${gpClass((T.drinks - T.dcost) / T.drinks)}">${pct((T.drinks - T.dcost) / T.drinks)}</td></tr>` : ""}
    </table><p class="muted small">Meals show their share of food takings; last column is GP %.</p></div>
   <div class="card"><div class="row"><h2 style="margin:0">Top sellers</h2><span class="sp"></span><a href="#" onclick="nav('pl');return false" class="small">All →</a></div><table>
    ${tops.map((t) => `<tr class="click" onclick="nav('dish','${t.id}')"><td>${esc(S.dishes[t.id].name)}</td><td class="n">${Math.round(t.q)}</td><td class="n">${gbp(t.n)}</td><td class="n ${gpClass(t.n ? (t.n - t.cost) / t.n : null)}">${t.n ? pct((t.n - t.cost) / t.n) : "—"}</td></tr>`).join("") || '<tr><td class="muted">Match till items to dishes in the P&L to see this.</td></tr>'}</table></div>
   <div class="card"><div class="row"><h2 style="margin:0">Menu items</h2><span class="sp"></span><a href="#" onclick="nav('menus');return false" class="small">Menus →</a></div>
    <div class="row" style="gap:18px;margin:6px 0 10px"><div><div class="big ${gpClass(avg)}">${pct(avg)}</div><div class="muted small">average menu GP</div></div><div><div class="big">${checked}<span class="muted" style="font-size:15px">/${ds.length}</span></div><div class="muted small">checked by David</div></div><div><div class="big ${low.length ? "gp-bad" : "gp-ok"}">${low.length}</div><div class="muted small">below target</div></div></div>
    <table>${low.slice(0, 5).map((l) => `<tr class="click" onclick="nav('menu','${l.id}')"><td>${esc(l.label)}<div class="muted small">${esc(l.menu)}</div></td><td class="n">${gbp(l.price)}</td><td class="n gp-bad">${pct(l.gp)}</td></tr>`).join("")}</table></div>
   <div class="card"><h2>Data</h2><table class="small">
    <tr><td>David's costings copied</td><td class="n"><b>${S.docs.cfg__sync ? new Date(S.docs.cfg__sync.at).toLocaleString("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }) : "—"}</b> <a href="#" onclick="nav('settings');return false" class="small">update</a></td></tr>
    <tr><td>Till sales imported to</td><td class="n"><b>${last ? OPS.label(last) : "not yet"}</b></td></tr>
    <tr><td>Days with breakfast covers</td><td class="n"><b>${D.filter((x) => x.bk.have).length} / ${D.length}</b></td></tr>
    <tr><td>Staff cost from payroll</td><td class="n"><b>${D.filter((x) => /payroll/.test(x.labourSrc || "")).length} / ${D.length} days</b>${D.some((x) => /estimate/.test(x.labourSrc || "")) ? " · " + D.filter((x) => /estimate/.test(x.labourSrc || "")).length + " est." : ""}</td></tr>
    <tr><td>Staff menu from</td><td class="n"><b>${S.docs.cfg__staffmenu && S.docs.cfg__staffmenu.start ? OPS.label(S.docs.cfg__staffmenu.from || S.docs.cfg__staffmenu.start) : "not set"}</b></td></tr>
    <tr><td>Till items not matched</td><td class="n"><b>${gbp(T.um)}</b></td></tr>
    <tr><td>Last automatic import</td><td class="n"><b>${S.docs.cfg__importlog ? new Date(S.docs.cfg__importlog.lastRun).toLocaleString("en-GB", { weekday: "short", hour: "2-digit", minute: "2-digit" }) : "not yet"}</b></td></tr></table></div></div>`;
  stackChart("#ch", days, series, val, { aria: "Takings by day and meal", tip: (d) => { const x = byDay[d]; return x && x.bk.have ? `<div class="muted small" style="margin-top:4px">Breakfasts: ${x.bk.incl} inclusive · ${x.bk.walk} walk-in</div>` : x && !x.have ? '<div class="muted small">Not imported yet</div>' : ""; } });
}

/* ═════════ BREAKFAST ═════════ */
function vBreakfast() {
  const bar = periodBar("vBreakfast"), c = bkCfg(), days = OPS.days(PL.from, PL.to), B = days.map(bkDay), cc = bkCoverCost(), cover = S.dishes[c.dish];
  const n = (p) => bkNet(p), gpI = n(c.incl) ? (n(c.incl) - cc) / n(c.incl) : null, gpW = n(c.walk) ? (n(c.walk) - cc) / n(c.walk) : null;
  const t = B.reduce((a, x) => ({ incl: a.incl + x.incl, walk: a.walk + x.walk, net: a.net + x.net, cost: a.cost + x.cost }), { incl: 0, walk: 0, net: 0, cost: 0 });
  const by = {}; B.forEach((x) => (by[x.date] = x));
  $("#app").innerHTML = `<div class="row"><h1>Breakfast</h1><span class="sp"></span><button class="btn ghost sm" onclick="nav('covers')">‹ Covers</button><button class="btn ghost sm" onclick="nav('menu','m-breakfast')">Breakfast menu →</button></div>
  <p class="sub">Inclusive breakfasts (in the room rate) and walk-in breakfasts, from Guestline's breakfast counts. Takings are covers × price; cost is covers × the cost of an average cover, which David builds from the buffet.</p>
  <div class="two"><div><div class="card"><h2>Prices and cost per cover</h2><div class="scroll"><table><tr><th></th><th class="n">Price</th><th class="n">Net of VAT</th><th class="n">Cost a cover</th><th class="n">GP</th><th class="n">GP %</th></tr>
    <tr><td><b>Inclusive</b><div class="muted small">in the room rate</div></td><td class="n">£<input class="num price" value="${c.incl}" onchange="bkSet('incl',num(this.value))"></td><td class="n">${gbp(n(c.incl))}</td><td class="n">${gbp(cc)}</td><td class="n">${gbp(n(c.incl) - cc)}</td><td class="n ${gpClass(gpI)}">${pct(gpI)}</td></tr>
    <tr><td><b>Walk-in</b><div class="muted small">non-residents, on the day</div></td><td class="n">£<input class="num price" value="${c.walk}" onchange="bkSet('walk',num(this.value))"></td><td class="n">${gbp(n(c.walk))}</td><td class="n">${gbp(cc)}</td><td class="n">${gbp(n(c.walk) - cc)}</td><td class="n ${gpClass(gpW)}">${pct(gpW)}</td></tr></table></div>
    <div class="f3"><div><label class="l">Prices include VAT?</label><select class="in" onchange="bkSet('incVat',this.value==='1')"><option value="1" ${c.incVat ? "selected" : ""}>Yes — take off ${pct(S.settings.vat)}</option><option value="0" ${c.incVat ? "" : "selected"}>No — already net</option></select></div>
     <div><label class="l">Takings from</label><select class="in" onchange="bkSet('src',this.value)"><option value="prices" ${c.src !== "guestline" ? "selected" : ""}>Covers × these prices</option><option value="guestline" ${c.src === "guestline" ? "selected" : ""}>Guestline's posted values</option></select></div>
     <div><label class="l">Cost per cover from</label><select class="in" onchange="bkSet('dish',this.value)">${Object.values(S.dishes).filter((d) => /breakfast/i.test(d.section || "") || d.id === c.dish).map((d) => `<option value="${d.id}" ${d.id === c.dish ? "selected" : ""}>${esc(d.name)} (${gbp(dishCost(d))})</option>`).join("")}</select></div></div>
    <p class="small" style="margin:12px 0 0">${cover ? `<a href="#" onclick="nav('dish','${cover.id}');return false"><b>Open “${esc(cover.name)}”</b></a> to change what goes into an average breakfast. ${cover.checked ? '<span class="chip c-ok">✓ David</span>' : '<span class="chip c-blue">Estimate — David to check</span>'}` : '<span class="chip c-warn">Choose the dish that costs a cover</span>'}</p></div></div>
   <div><div class="tot"><div class="l">Breakfasts in this period</div><div class="big">${Math.round(t.incl + t.walk).toLocaleString("en-GB")}</div><table style="margin-top:6px"><tr><td>Inclusive</td><td class="n">${Math.round(t.incl)}</td></tr><tr><td>Walk-in</td><td class="n">${Math.round(t.walk)}</td></tr><tr><td>Takings (net)</td><td class="n">${gbp(t.net)}</td></tr><tr><td>Food cost</td><td class="n">${gbp(t.cost)}</td></tr><tr><td><b>GP</b></td><td class="n"><b>${gbp(t.net - t.cost)} · ${t.net ? pct((t.net - t.cost) / t.net) : "—"}</b></td></tr></table></div></div></div>
  ${bar}
  <div class="card"><h2>Covers by day</h2><div id="bch"></div></div>
  <div class="card"><h2>By day</h2><p class="muted small" style="margin-top:-4px">Counts come from Guestline (breakfasts eaten that morning). Type over a count to correct it; clear the box to go back to Guestline.</p><div class="scroll"><table><tr><th>Morning</th><th class="n">Inclusive</th><th class="n">Walk-in</th><th class="n">Takings</th><th class="n">Cost</th><th class="n">GP %</th><th>From</th></tr>
   ${B.map((x) => { const e = (S.docs["sales__" + x.date] || {}).bkEdit || {}; return `<tr><td>${OPS.label(x.date)}</td><td class="n"><input class="num" style="width:64px" value="${x.have ? x.incl : ""}" placeholder="—" onchange="bkEditDay('${x.date}','incl',this.value)"></td><td class="n"><input class="num" style="width:64px" value="${x.have ? x.walk : ""}" placeholder="—" onchange="bkEditDay('${x.date}','walk',this.value)"></td><td class="n">${x.have ? gbp(x.net) : "—"}</td><td class="n">${x.have ? gbp(x.cost) : "—"}</td><td class="n ${gpClass(x.net ? (x.net - x.cost) / x.net : null)}">${x.net ? pct((x.net - x.cost) / x.net) : "—"}</td><td>${x.from ? `<span class="chip ${x.from === "typed" ? "c-warn" : "c-grey"}">${x.from}</span>` : ""}</td></tr>`; }).join("")}</table></div></div>`;
  stackChart("#bch", days, [{ k: "incl", label: "Inclusive", color: MEAL_COL.Breakfast }, { k: "walk", label: "Walk-in", color: MEAL_COL.Lunch }], (d, k) => by[d][k], { fmt: (v) => Math.round(v).toLocaleString("en-GB"), aria: "Breakfast covers by day", tip: (d) => (by[d].have ? `<div class="muted small" style="margin-top:4px">Takings ${gbp(by[d].net)} · cost ${gbp(by[d].cost)}</div>` : '<div class="muted small">No count yet</div>') });
}
async function bkSet(k, v) { S.settings.bk = Object.assign(bkCfg(), { [k]: v }); await Data.putSettings(); toast("Saved"); vBreakfast(); }
async function bkEditDay(d, k, v) { const doc = S.docs["sales__" + d] || { date: d, items: [], bk: null }, e = Object.assign({}, doc.bkEdit || {}), n = num(v);
  if (n == null) delete e[k]; else e[k] = n; if (Object.keys(e).length) doc.bkEdit = e; else delete doc.bkEdit; await OPS.put("sales__" + d, doc); vBreakfast(); }

/* ═════════ FOOD PURCHASES (Xero) ═════════
   Upload Xero → Reports → Account Transactions for the Restaurant Costs account (xlsx or csv).
   Each line is sorted into Food / Drinks / Non-food by supplier and wording; any line can be changed by hand and that choice is kept on re-upload.
   Saved as buy__YYYY-MM. Only Food lines count as actual food cost. */
const BUY_NONFOOD_SUP = /johnsons hotel linen|direct tableware|hitched|prime property|danielle cooke|alliance disposables|sysco|olleco|elite energy|amazon|american express/i;
const BUY_DRINK_SUP = /heineken|belair coffee|matthew clark|bibendum|coca.?cola|britvic/i;
const BUY_NONFOOD_KW = /clean|label|lable|container|glass|cup|stamp|tablet|hose|mandoline|shel(f|ves)|bowl|warmer|fuel|bucket|opener|servett|napkin|foil|box|bag|disposable|linen|uniform/i;
const BUY_FOODWORD = /veg|fruit|meat|fish|cream|milk|chees|butter|sugar|flour|sauce|\btea\b|rice|chicken|beef|pork|lamb|egg|bread|potato|herb/i;
function buyCat(sup, full) {
  const desc = full.split(" - ").slice(1).join(" - ") || full;   // what was bought, without the supplier name
  if (BUY_NONFOOD_SUP.test(sup)) return "Non-food"; if (BUY_DRINK_SUP.test(sup)) return "Drinks";
  if (/cooking wine/i.test(desc)) return "Food";
  if (BUY_NONFOOD_KW.test(desc) && !BUY_FOODWORD.test(desc)) return "Non-food";
  if (/\bwine\b|\bbaileys?\b(?! wht)|\bbeer\b|spirit|mineral water|prosecco/i.test(desc) || /baileys|bailey wht/i.test(desc)) return "Drinks";
  return "Food";
}
function csvArrays(text) { const rows = []; let row = [], cell = "", q = false; text = text.replace(/^\uFEFF/, "");
  for (let i = 0; i < text.length; i++) { const ch = text[i]; if (q) { if (ch === '"') { if (text[i + 1] === '"') { cell += '"'; i++; } else q = false; } else cell += ch; }
    else if (ch === '"') q = true; else if (ch === ",") { row.push(cell); cell = ""; } else if (ch === "\n" || ch === "\r") { if (ch === "\r" && text[i + 1] === "\n") i++; row.push(cell); rows.push(row); row = []; cell = ""; } else cell += ch; }
  if (cell !== "" || row.length) { row.push(cell); rows.push(row); } return rows; }
function loadXLSX() { return window.XLSX ? Promise.resolve() : new Promise((ok, no) => { const s = document.createElement("script"); s.src = "https://cdnjs.cloudflare.com/ajax/libs/xlsx/0.18.5/xlsx.full.min.js"; s.onload = ok; s.onerror = () => no(new Error("Couldn't load the spreadsheet reader")); document.head.appendChild(s); }); }
const ymd = (v) => { if (v instanceof Date) return `${v.getFullYear()}-${String(v.getMonth() + 1).padStart(2, "0")}-${String(v.getDate()).padStart(2, "0")}`; const s = String(v || "").trim(); let m = /^(\d{4})-(\d{2})-(\d{2})/.exec(s); if (m) return m[0]; m = /^(\d{1,2})[\/ ]([A-Za-z]{3}|\d{1,2})[\/ ](\d{2,4})/.exec(s); if (m) { const mon = isNaN(m[2]) ? "janfebmaraprmayjunjulaugsepoctnovdec".indexOf(m[2].toLowerCase().slice(0, 3)) / 3 + 1 : +m[2]; const y = m[3].length === 2 ? "20" + m[3] : m[3]; return `${y}-${String(mon).padStart(2, "0")}-${m[1].padStart(2, "0")}`; } return null; };
async function buyUpload() {
  const f = $("#bf").files[0]; if (!f) return toast("Choose the Xero file first");
  let rows;
  try { if (/\.csv$/i.test(f.name)) rows = csvArrays(await f.text());
    else { await loadXLSX(); const wb = XLSX.read(await f.arrayBuffer(), { type: "array", cellDates: true }); rows = XLSX.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]], { header: 1, raw: true, defval: "" }); } }
  catch (e) { return toast(e.message); }
  const hi = rows.findIndex((r) => r.some((c) => String(c).trim() === "Date") && r.some((c) => String(c).trim() === "Description")); if (hi < 0) return toast("That doesn't look like a Xero Account Transactions report");
  const H = rows[hi].map((c) => String(c).trim()), col = (n) => H.indexOf(n), cD = col("Date"), cDesc = col("Description"), cRef = col("Reference"), cDr = col("Debit"), cCr = col("Credit"), cSrc = col("Source");
  const old = {}; Object.keys(S.docs).filter((k) => k.startsWith("buy__")).forEach((k) => (S.docs[k].lines || []).forEach((l) => l.catSet && (old[l.id] = l.cat)));
  const months = {};
  rows.slice(hi + 1).forEach((r) => { const d = ymd(r[cD]); if (!d) return; const desc = String(r[cDesc] || "").replace(/\s+/g, " ").trim(), sup = desc.split(" - ")[0].trim(), net = (+r[cDr] || 0) - (+r[cCr] || 0); if (!net) return;
    const ref = String(r[cRef] || "").trim(), id = (d + "|" + desc + "|" + ref + "|" + net.toFixed(2)).replace(/[^\w|.-]/g, "").slice(0, 120);
    (months[d.slice(0, 7)] = months[d.slice(0, 7)] || []).push({ id, d, sup, desc: desc.split(" - ").slice(1).join(" - ") || desc, ref, src: cSrc >= 0 ? String(r[cSrc] || "") : "", net: Math.round(net * 100) / 100, cat: old[id] || buyCat(sup, desc), catSet: !!old[id] }); });
  const ms = Object.keys(months).sort(); if (!ms.length) return toast("No lines found in that file");
  if (!confirm(`Replace the purchases for ${ms.map((m) => new Date(m + "-15").toLocaleDateString("en-GB", { month: "long", year: "numeric" })).join(" and ")} with this file (${Object.values(months).flat().length} lines)? Lines you've re-categorised are kept.`)) return;
  for (const m of ms) await OPS.put("buy__" + m, { month: m, lines: months[m].sort((a, b) => a.d.localeCompare(b.d)), at: Date.now(), by: S.user, file: f.name });
  toast("Purchases saved"); vBuy();
}
async function buySet(m, id, cat) { const doc = S.docs["buy__" + m]; const l = doc && doc.lines.find((x) => x.id === id); if (!l) return; l.cat = cat; l.catSet = true; doc.at = Date.now(); await OPS.put("buy__" + m, doc); vBuy(); }
let BUYF = "all";
function vBuy() {
  const docs = Object.keys(S.docs).filter((k) => k.startsWith("buy__")).sort().map((k) => ({ ...S.docs[k], key: k.slice(5) })), lines = docs.flatMap((d) => (d.lines || []).map((l) => ({ ...l, m: d.month, k: d.key })));
  const tot = (arr) => arr.reduce((t, l) => t + (+l.net || 0), 0), cats = ["Food", "Drinks", "Non-food"];
  const bySup = {}; lines.filter((l) => l.cat === "Food").forEach((l) => (bySup[l.sup] = (bySup[l.sup] || 0) + l.net));
  const wk = {}; lines.filter((l) => l.cat === "Food").forEach((l) => { const w = OPS.monday(l.d); wk[w] = (wk[w] || 0) + l.net; });
  const shown = lines.filter((l) => BUYF === "all" || l.cat === BUYF);
  $("#app").innerHTML = `<h1>Food purchases</h1><p class="sub">From Xero (Restaurant Costs account). Only lines marked <b>Food</b> count as actual food cost in the P&L — drinks and non-food (linen, tableware, cleaning, equipment, entertainment) are left out. Change any line's category and it's remembered.</p>${freshStrip()}
  <div class="card"><h2>From Xero</h2><p class="muted small">Bills coded to Restaurant Costs (account 310) are pulled straight from Xero, so paid and awaiting-payment bills are both included and each bill is counted once. To load a file yourself instead: Xero → Accounting → Reports → Account Transactions → account "Restaurant Costs" → choose the dates → Export → Excel. Uploading a month replaces that month.</p>
   <div class="row"><input type="file" id="bf" accept=".xlsx,.xls,.csv"><button class="btn gold" onclick="buyUpload()">Upload</button></div>
   ${docs.length ? `<p class="muted small" style="margin-top:8px">${docs.map((d) => `${new Date(d.month + "-15").toLocaleDateString("en-GB", { month: "long" })}${/-bar$/.test(d.key) ? " bar costs" : ""}: ${d.lines.length} lines, ${d.src === "xero" ? "pulled from Xero" : "uploaded"} ${new Date(d.at).toLocaleString("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}`).join(" · ")}</p>` : ""}</div>
  ${lines.length ? `<div class="kpis">${cats.map((c) => `<div class="kpi"><div class="l">${c}</div><div class="v">${gbp(tot(lines.filter((l) => l.cat === c)))}</div><div class="d">${lines.filter((l) => l.cat === c).length} lines</div></div>`).join("")}</div>
  <div class="dgrid"><div class="card"><h2>Food by month</h2><table>${docs.filter((d) => !/-bar$/.test(d.key)).map((d) => `<tr><td>${new Date(d.month + "-15").toLocaleDateString("en-GB", { month: "long", year: "numeric" })}</td><td class="n"><b>${gbp(tot(d.lines.filter((l) => l.cat === "Food")))}</b></td></tr>`).join("")}</table></div>
   <div class="card"><h2>Food by week</h2><table>${Object.entries(wk).sort().map(([w, v]) => `<tr><td>w/c ${OPS.label(w)}</td><td class="n">${gbp(v)}</td></tr>`).join("")}</table></div>
   <div class="card"><h2>Food by supplier</h2><table>${Object.entries(bySup).sort((a, b) => b[1] - a[1]).map(([k, v]) => `<tr><td>${esc(k)}</td><td class="n">${gbp(v)}</td></tr>`).join("")}</table></div></div>
  <div class="card"><div class="row"><h2 style="margin:0">Lines</h2><span class="sp"></span>${["all", ...cats].map((c) => `<button class="btn ${BUYF === c ? "" : "ghost"} sm" onclick="BUYF='${c}';vBuy()">${c === "all" ? "All" : c}</button>`).join("")}</div>
   <div class="scroll" style="margin-top:10px"><table><tr><th>Date</th><th>Supplier</th><th>What</th><th class="n">Net £</th><th>Counts as</th></tr>
   ${shown.map((l) => `<tr><td>${OPS.label(l.d)}</td><td>${esc(l.sup)}</td><td class="small">${esc(l.desc)}</td><td class="n">${gbp(l.net)}</td><td><select class="in" style="min-width:120px" onchange="buySet('${l.k}','${l.id}',this.value)">${cats.map((c) => `<option ${c === l.cat ? "selected" : ""}>${c}</option>`).join("")}</select></td></tr>`).join("")}</table></div></div>` : ""}`;
}
