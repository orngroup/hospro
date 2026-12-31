/* The Clarendon — Trading (29 Dec 2026)
   Trading           = the old Overview and P&L in one page: key figure cards, then the day-by-day breakdown straight under the dates,
                       then every other P&L section (and the Overview's top sellers, menu items and data) as cards that open and close.
   Trading breakdown = one page of cards that open in place: Staff (Staff cost + Sales & staffing together), Covers, breakfast & lunch, Beverages.
   Nothing is removed: every page still exists and opens on its own; these two pages only bring them together. */

/* ── cards that open and close (state kept for the session) ── */
const FOLD = (() => { try { return JSON.parse(sessionStorage.getItem("cl_fold") || "{}"); } catch (e) { return {}; } })();
function foldSave() { try { sessionStorage.setItem("cl_fold", JSON.stringify(FOLD)); } catch (e) {} }
function foldCards(root, ns, openIds, openFirst) {
  let first = true;
  Array.from(root.querySelectorAll(".card")).forEach((card) => {
    if (card.classList.contains("period") || card.classList.contains("nofold") || card.closest(".nofold") !== null && card.closest(".nofold") !== card) return;
    const anc = card.parentElement && card.parentElement.closest(".card"); if (anc && root.contains(anc)) return;
    const head = card.firstElementChild, h2 = card.querySelector("h2"); if (!head || !h2) return;
    const key = ns + ":" + (card.id || h2.textContent.replace(/\(\d+\)/g, "").trim().slice(0, 40));
    const open = key in FOLD ? FOLD[key] : (openIds || []).includes(card.id) || (openFirst && first); first = false;
    card.classList.add("fold"); if (!open) card.classList.add("shut");
    if (!head.querySelector(".chev")) head.insertAdjacentHTML("beforeend", '<span class="chev" aria-hidden="true">⌄</span>');
    head.addEventListener("click", (e) => { if (e.target.closest("button,a,input,select,label")) return; const shut = card.classList.toggle("shut"); FOLD[key] = !shut; foldSave(); });
  });
}
function foldOpen(el) { if (el && el.classList.contains("shut")) { el.classList.remove("shut"); } }

/* ── Trading: Overview + P&L ── */
const PL_CORE = vPL;
vPL = function () {
  PL_CORE();
  const app = $("#app"), D = OPS.days(PL.from, PL.to).map(plDay), T = plSum(D);
  const h1 = app.querySelector("h1"); if (h1) { h1.textContent = "Trading"; const sub = h1.parentElement && h1.parentElement.querySelector(".sub"); const hr = new Date().getHours();
    const g = `Good ${hr < 12 ? "morning" : hr < 18 ? "afternoon" : "evening"}, ${esc(S.user)}. `; if (sub) sub.innerHTML = g + sub.innerHTML; else h1.insertAdjacentHTML("afterend", `<p class="sub" style="margin:0">${g}Sales, costs and profit for The Clarendon — tap a card for the detail behind it.</p>`); }
  /* 31 Dec: the figure boxes are replaced by three layers of cards, read top-down — the bottom line, where the money goes, then each
     area (food, drinks, events, breakfast) with its own sales, cost and GP. Every figure the old boxes showed is in them, once. */
  const kp = app.querySelector(".kpis"), yd = OPS.yesterday(), ed = OPS.days(PL.from, PL.to > yd ? yd : PL.to);
  if (kp) { kp.outerHTML = tradeTop(D, T, typeof evData === "function" && evData() ? evSum(ed) : null); }
  /* day by day straight under the dates and figures */
  const dd = $("#pl-days"), top = $("#trtop"); if (dd && top) top.after(dd);
  /* the Overview's own cards: top sellers, menu items, data (its takings-by-day chart and takings-by-meal are the P&L's "Every day" chart and "By meal") */
  const extra = ovExtras(); if (extra) app.insertAdjacentHTML("beforeend", `<div class="dgrid">${extra}</div>`);
  foldCards(app, "tr", ["pl-days"]);
};
/* ── the Trading cards: revenue → costs → profit, then each area. Functions food/drinks rung on the restaurant tills (actual mode, or
   function drinks switched on) are taken out of food and drinks so events aren't counted twice. In actual mode the Xero purchases
   cover all food (and all drinks), so they're shared across the areas by their share of food (or drinks) sales. ── */
function tradeTop(D, T, E) {
  const cfg = OPS.plCfg(), act = MODE() === "actual", fp = cfg.evFoodPct == null ? 0.3 : cfg.evFoodPct, dp = cfg.drinkPct == null ? 0.3 : cfg.drinkPct;
  const dupF = D.reduce((t, x) => t + ((x.tills || {}).Functions || 0), 0), dupD = D.reduce((t, x) => t + ((x.drinkTills || {}).Functions || 0), 0);
  const ev = E || { total: 0, food: 0, drinks: 0, hire: 0, cost: 0 }, bkRev = T.bk.net, foodRev = T.net - bkRev - dupF, drkRev = T.drinks - dupD, evRev = ev.total;
  const rev = foodRev + drkRev + bkRev + evRev;
  let foodC, bkC, evFoodC, drkC, evDrkC;
  if (act) { const fs = Math.max(1, foodRev + bkRev + Math.max(0, ev.food)); foodC = T.food * foodRev / fs; bkC = T.food * bkRev / fs; evFoodC = T.food * Math.max(0, ev.food) / fs; }
  else { foodC = T.food - T.bk.cost; bkC = T.bk.cost; evFoodC = Math.max(0, ev.food) * fp; }
  if (act) { const ds = Math.max(1, drkRev + Math.max(0, ev.drinks)); drkC = T.dcost * drkRev / ds; evDrkC = T.dcost * Math.max(0, ev.drinks) / ds; }
  else { drkC = T.dcost; evDrkC = Math.max(0, ev.drinks) * dp; }
  const foodAll = foodC + bkC + evFoodC, drkAll = drkC + evDrkC, costs = T.lab + foodAll + drkAll + T.sf + T.util, profit = rev - costs;
  /* covers = main courses sold, scaled up where only part of a meal's sales is matched to a dish (as on the Covers page) */
  let kn = 0, kt = 0; const mains = D.reduce((t, x) => t + MEALS.filter((m) => m !== "Breakfast").reduce((a, m) => { const q = x.meals[m] || {}, k = q.net ? (q.known || 0) / q.net : 1; kn += q.known || 0; kt += q.net || 0;
    return a + (k >= 0.3 && k < 1 ? (q.mains || 0) / k : q.mains || 0); }, 0), 0), bks = T.bk.incl + T.bk.walk, covOk = !kt || kn / kt >= 0.3;
  const P = (v) => (rev ? pct(v / rev) : "—"), G = (s, c) => (s > 0 ? pct((s - c) / s) : "—"), gc = (s, c, t) => (s > 0 ? ((s - c) / s >= t ? "gp-ok" : "gp-bad") : "");
  const k = (go, l, v, d, cls) => `<div class="kpi ${go ? "go" : ""}" ${go ? `onclick="${go}"` : ""}><div class="l">${l}</div><div class="v ${cls || ""}">${v}</div><div class="d">${d}</div></div>`;
  const area = (go, icon, t, rows, note) => `<div class="tarea" onclick="${go}"><div class="tah">${icon} ${t}<span class="sp"></span><span class="muted small">›</span></div>${rows.map(([l, v, c]) => `<div class="tar"><span>${l}</span><b class="${c || ""}">${v}</b></div>`).join("")}${note ? `<div class="muted small" style="margin-top:4px">${note}</div>` : ""}</div>`;
  const tgt = S.settings.target || 0.7, staffAim = cfg.staffPctMax || 0.35;
  return `<div id="trtop">
   <h3 class="trh">The bottom line</h3>
   <div class="kpis">${k("goKpi('','pl-days')", "Total revenue", gbp(rev), `food, drinks, breakfast & events${evRev ? "" : " (events waiting for Guestline)"}`)}
    ${k("goKpi('','pl-days')", "Total costs", gbp(costs), "staff, food, drinks, staff meals & utilities")}
    ${k("goKpi('','pl-days')", profit >= 0 ? "Profit" : "Loss", gbp(profit), `${P(profit)} of revenue`, profit >= 0 ? "gp-ok" : "gp-bad")}
    ${k("goKpi('covers')", "Covers", covOk ? Math.round(mains).toLocaleString("en-GB") : "—", covOk ? `lunch & dinner · + ${Math.round(bks).toLocaleString("en-GB")} breakfasts${mains ? " · " + gbp(foodRev / mains) + " food a head" : ""}` : `too few till items matched to dishes to count · ${Math.round(bks).toLocaleString("en-GB")} breakfasts`)}</div>
   <h3 class="trh">Where the money goes</h3>
   <div class="kpis">${k("goKpi('labour')", "Staff", gbp(T.lab), `${P(T.lab)} of revenue · aim ${pct(staffAim)} of F&B sales`, rev && T.lab / rev > staffAim ? "gp-bad" : "")}
    ${k(act ? "goKpi('buy')" : "goKpi('','pl-dish')", "Food cost" + (act ? " (Xero)" : ""), gbp(foodAll), `${G(foodRev + bkRev + Math.max(0, ev.food), foodAll)} GP on all food`)}
    ${k("goKpi('drinks')", "Drinks cost" + (act ? " (Xero)" : ""), gbp(drkAll), `${G(drkRev + Math.max(0, ev.drinks), drkAll)} GP on all drinks${act ? "" : ` · ${pct(dp)} of sales until the stocktake`}`)}
    ${k("goKpi('staffmenu')", "Staff meals", gbp(T.sf), act ? "inside the Xero food purchases" : "cost only")}
    ${k("plSettings()", "Utilities", gbp(T.util), cfg.utilOn === false ? "switched off" : `F&B share: ${pct(cfg.utilShare == null ? 0.3 : cfg.utilShare)} of ${gbp(cfg.utilMonth == null ? 30000 : cfg.utilMonth)} a month`)}</div>
   <h3 class="trh">By area — tap one for the detail</h3>
   <div class="tareas">
    ${area("goKpi('','pl-meal')", "🍽", "Food", [["Sales", gbp(foodRev)], ["Cost", gbp(foodC)], ["GP", G(foodRev, foodC), gc(foodRev, foodC, tgt)]], "lunch, dinner & bar food")}
    ${area("goKpi('drinks')", "🍷", "Drinks", [["Sales", gbp(drkRev)], ["Cost", gbp(drkC)], ["GP", G(drkRev, drkC), gc(drkRev, drkC, 0.65)]], `${Math.round(T.drinkQty).toLocaleString("en-GB")} sold · cost ${act ? "from Xero drinks bills" : pct(dp) + " of sales until the stocktake"}`)}
    ${area("goKpi('events')", "🎉", "Events", [["Sales", evRev ? gbp(evRev) : "—"], ["Cost", evRev ? gbp(evFoodC + evDrkC) : "—"], ["GP", G(evRev, evFoodC + evDrkC), gc(evRev, evFoodC + evDrkC, 0.6)]], evRev ? `room hire ${gbp(ev.hire)} · food ${gbp(ev.food)} · drinks ${gbp(ev.drinks)}` : "waiting for Guestline")}
    ${area("goKpi('covers')", "☕", "Breakfast", [["Sales", gbp(bkRev)], ["Cost", gbp(bkC)], ["GP", G(bkRev, bkC), gc(bkRev, bkC, 0.5)]], `${Math.round(bks)} breakfasts · ${Math.round(T.bk.incl)} in the room rate at £${bkCfg().incl.toFixed(2)}, ${Math.round(T.bk.walk)} walk-in`)}
   </div></div>`;
}
function ovExtras() {
  const real = $("#app"), tmp = document.createElement("div"); tmp.style.display = "none"; document.body.appendChild(tmp);
  real.id = "app-tr"; tmp.id = "app"; let html = "";
  try { vOverview(); html = Array.from(tmp.querySelectorAll(".dgrid > .card")).filter((c) => !/Takings by meal/.test((c.querySelector("h2") || {}).textContent || "")).map((c) => c.outerHTML).join(""); }
  catch (e) { console.warn("overview", e); } finally { tmp.remove(); real.id = "app"; }
  return html;
}

/* ── Trading breakdown ── */
const BD_SECTIONS = [
  { k: "staff", t: "Staff", views: [["labour", "Staff cost"], ["busy", "Sales & staffing"]], tile: "lilac" },
  { k: "covers", t: "Covers, breakfast & lunch", views: [["covers", "Covers, breakfast & lunch"]], links: [["breakfast", "Breakfast prices & daily covers"]], tile: "mint" },
  { k: "drinks", t: "Beverages", views: [["drinks", "Drinks & bar"]], tile: "mint" },
  { k: "events", t: "Events", views: [["events", "Events"]], tile: "lilac" }];
const BD_OPEN = (() => { try { return JSON.parse(sessionStorage.getItem("cl_bd") || "{}"); } catch (e) { return {}; } })();
const BD_ORIG = {}; let BD_IN = false;
["vLabour", "vBusy", "vCovers", "vDrinks", "vEvents"].forEach((n) => { const f = window[n]; if (typeof f !== "function") return; BD_ORIG[n] = f;
  /* a page opened inside the breakdown redraws the breakdown, not just itself */
  window[n] = function () { if (view === "breakdown" && !BD_IN) return render(); return f.apply(this, arguments); }; });
const BD_FN = { labour: "vLabour", busy: "vBusy", covers: "vCovers", drinks: "vDrinks", events: "vEvents" };
function bdToggle(k) { BD_OPEN[k] = !BD_OPEN[k]; try { sessionStorage.setItem("cl_bd", JSON.stringify(BD_OPEN)); } catch (e) {} render(); if (BD_OPEN[k]) setTimeout(() => { const el = $("#bd-" + k); if (el) el.scrollIntoView({ behavior: "smooth", block: "start" }); }, 60); }
function vBreakdown() {
  const bar = periodBar("vBreakdown"), yd = OPS.yesterday(), days = OPS.days(PL.from, PL.to > yd ? yd : PL.to), D = days.map(plDay), T = plSum(D);
  const hrs = days.reduce((t, d) => { const L = labourOn(d); return t + (L ? L.hours || 0 : 0); }, 0);
  const head = {
    staff: [["F&B staff cost", gbp(T.lab)], ["Staff % of sales", T.sales ? pct(T.lab / T.sales) : "—", T.sales && T.lab / T.sales > 0.35 ? "gp-bad" : "gp-ok"], ["Hours", Math.round(hrs).toLocaleString("en-GB")]],
    covers: [["Breakfasts", Math.round(T.bk.incl + T.bk.walk).toLocaleString("en-GB")], ["Dinner dishes", Math.round(T.meals.Dinner.q).toLocaleString("en-GB")], ["Lunch food", gbp(T.meals.Lunch.net)]],
    drinks: [["Drinks sales", gbp(T.drinks)], ["Drinks GP", T.drinks ? pct((T.drinks - T.dcost) / T.drinks) : "—"], ["Drinks sold", Math.round(T.drinkQty).toLocaleString("en-GB")]],
    events: (() => { if (typeof evData !== "function" || !evData()) return [["Events revenue", "—"], ["", "waiting for Guestline"]]; const E = evSum(days), d = evData(), held = d.bookings.filter((b) => b.d >= PL.from && b.d <= PL.to && EV_HELD.test(b.st)).length;
      return [["Events revenue", gbp(E.total)], ["Room hire", gbp(E.hire)], ["Functions held", String(held)]]; })() };
  $("#app").innerHTML = `<div class="row"><div><h1>Trading breakdown</h1><p class="sub" style="margin:0">Staff, covers, beverages and events for the dates below. Tap a card to open it here; “Full page” opens it on its own.</p></div></div>
  ${bar}
  ${BD_SECTIONS.map((s) => `<div class="card bd ${BD_OPEN[s.k] ? "open" : ""}" id="bd-${s.k}"><div class="row bdh" onclick="if(!event.target.closest('button,a'))bdToggle('${s.k}')">
     <h2 style="margin:0;min-width:200px">${s.t}</h2>
     <div class="bdk">${head[s.k].map(([l, v, c]) => `<div><div class="muted small">${l}</div><b class="${c || ""}">${v}</b></div>`).join("")}</div><span class="sp"></span>
     ${s.views.concat(s.links || []).map(([v, l]) => `<button class="btn ghost sm" onclick="nav('${v}')">${l} ›</button>`).join("")}
     <button class="btn sm" onclick="bdToggle('${s.k}')">${BD_OPEN[s.k] ? "Close ⌃" : "Open ⌄"}</button></div>
     ${BD_OPEN[s.k] ? s.views.map(([v]) => `<div class="bdbody" data-v="${v}"></div>`).join("") : ""}</div>`).join("")}`;
  BD_SECTIONS.filter((s) => BD_OPEN[s.k]).forEach((s) => s.views.forEach(([v, label]) => { const el = $(`#bd-${s.k} .bdbody[data-v="${v}"]`); if (!el) return; bdRender(BD_FN[v], el);
    if (s.views.length > 1) el.insertAdjacentHTML("afterbegin", `<h3 class="bdsub">${label}</h3>`);
    foldCards(el, "bd-" + v, [], true); }));
}
function bdRender(fn, el) {
  const real = $("#app"); real.id = "app-bd"; el.id = "app"; BD_IN = true;
  try { BD_ORIG[fn](); } catch (e) { console.warn(fn, e); el.innerHTML = `<p class="muted small">Couldn't show this here — use “Full page”.</p>`; }
  finally { BD_IN = false; el.id = ""; real.id = "app"; }
}

/* ── 31 Dec: tidy page tops. On every page the intro paragraph, the "Data last brought in" strip and the "days in" line move into an
   "About these figures" pop-up beside the title, and the Refresh button goes (sales come in automatically at 06:20; the pop-up keeps a
   "fetch now" link). So the figure cards sit at the top of the page. ── */
let TIDY_BUSY = false;
function tidyTop() {
  const app = $("#app"); if (!app || TIDY_BUSY) return; TIDY_BUSY = true;
  try {
    const h1 = app.querySelector("h1"); if (!h1 || app.querySelector(".aboutbtn")) return;
    const parts = [], take = (el) => { if (el) { parts.push(el.outerHTML.replace(/id="plmsg"/, 'id="plmsg-x"')); el.remove(); } };
    const head = h1.closest(".row") || h1.parentElement;
    const firstCard = app.querySelector(".card, .kpis, #trtop, .pstrip"), before = (el) => !firstCard || (el.compareDocumentPosition(firstCard) & Node.DOCUMENT_POSITION_FOLLOWING);
    Array.from(app.querySelectorAll("p.sub")).filter((p) => (p.compareDocumentPosition(h1) & Node.DOCUMENT_POSITION_PRECEDING) && before(p) && !p.closest(".card")).forEach(take);
    take(Array.from(app.querySelectorAll(".note.small")).find((n) => /Data last brought in/.test(n.textContent)));
    const per = app.querySelector(".card.period");
    if (per) { per.classList.add("slim"); const rb = per.querySelector('button[onclick="plRefresh()"]'); if (rb) rb.remove(); const msg = per.querySelector("#plmsg"); if (msg) { parts.push(`<p class="small">${msg.innerHTML}</p>`); msg.remove(); } }
    if (!parts.length) return;
    window._about = parts.join("");
    h1.insertAdjacentHTML("afterend", `<button class="btn ghost sm aboutbtn noprint" onclick="aboutOpen()" title="How these figures are worked out and when the data last came in">ⓘ About these figures</button>`);
    if (h1.parentElement && !h1.parentElement.classList.contains("row")) { const w = document.createElement("div"); w.className = "row"; w.style.cssText = "gap:10px;align-items:center;margin-bottom:8px"; h1.before(w); w.append(h1, w.nextSibling && w.nextSibling.classList && w.nextSibling.classList.contains("aboutbtn") ? w.nextSibling : app.querySelector(".aboutbtn")); }
  } finally { TIDY_BUSY = false; }
}
function aboutOpen() {
  modal(`<h2 style="margin-top:0">About these figures</h2>${window._about || ""}
   <p class="small muted" style="margin-top:12px">Sales, breakfasts and staff cost come in from Guestline automatically every morning at 06:20. ${typeof plRefresh === "function" ? `<a href="#" onclick="event.preventDefault();closeModal();plRefresh()">Fetch the latest now</a> · ` : ""}<a href="#" onclick="event.preventDefault();closeModal();nav('settings')">Where the figures come from ›</a></p>
   <div class="row" style="margin-top:12px"><span class="sp"></span><button class="btn" onclick="closeModal()">Close</button></div>`);
}
(function () { const go = () => { const app = document.getElementById("app"); if (!app || typeof $ !== "function") return setTimeout(go, 300); new MutationObserver(() => { if (!TIDY_BUSY) requestAnimationFrame(tidyTop); }).observe(app, { childList: true }); }; go(); })();
