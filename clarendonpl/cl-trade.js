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
  /* the two Overview figures the P&L didn't have */
  const kp = app.querySelector(".kpis");
  if (kp && typeof evData === "function") { const yd = OPS.yesterday(), ed = OPS.days(PL.from, PL.to > yd ? yd : PL.to), E = evData() ? evSum(ed) : null;
    /* function food (actual mode) and function drinks (if switched on) may already be in the restaurant figures: take them out so nothing is counted twice */
    const dup = D.reduce((t, x) => t + ((x.tills || {}).Functions || 0) + ((x.drinkTills || {}).Functions || 0), 0), all = T.sales + (E ? E.total : 0) - dup;
    kp.insertAdjacentHTML("beforeend", `<div class="kpi go" onclick="goKpi('breakdown','bd-events')"><div class="l">Events</div><div class="v">${E ? gbp(E.total) : "—"}</div><div class="d">${E ? `room hire ${gbp(E.hire)} · food ${gbp(E.food)} · drinks ${gbp(E.drinks)}` : "waiting for the first Guestline copy"}</div></div>
     <div class="kpi"><div class="l">All F&B with events</div><div class="v">${gbp(all)}</div><div class="d">restaurant & bar ${gbp(T.sales - dup)} + events ${E ? gbp(E.total) : "—"}</div></div>`); }
  if (kp) kp.insertAdjacentHTML("beforeend", `<div class="kpi go" onclick="goKpi('breakdown','bd-covers')"><div class="l">Breakfasts</div><div class="v">${Math.round(T.bk.incl + T.bk.walk).toLocaleString("en-GB")}</div><div class="d">${Math.round(T.bk.incl)} inclusive · ${Math.round(T.bk.walk)} walk-in · ${gbp(T.bk.net)}</div></div>
   <div class="kpi go" onclick="goKpi('','pl-meal')"><div class="l">Dinner & lunch</div><div class="v">${gbp(T.meals.Dinner.net)}</div><div class="d">dinner, ${Math.round(T.meals.Dinner.q)} dishes · lunch ${gbp(T.meals.Lunch.net)}</div></div>`);
  /* day by day straight under the dates and figures */
  const dd = $("#pl-days"); if (dd && kp) { const after = kp.nextElementSibling && kp.nextElementSibling.classList.contains("note") ? kp.nextElementSibling : kp; after.after(dd); }
  /* the Overview's own cards: top sellers, menu items, data (its takings-by-day chart and takings-by-meal are the P&L's "Every day" chart and "By meal") */
  const extra = ovExtras(); if (extra) app.insertAdjacentHTML("beforeend", `<div class="dgrid">${extra}</div>`);
  foldCards(app, "tr", ["pl-days"]);
};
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
