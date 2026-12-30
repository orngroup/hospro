/* The Clarendon — Events (30 Dec 2026)
   The events business: room hire, conference and function food, function drinks, from Guestline's daily figures (gltest_days codes),
   plus the function bookings from Guestline (hosfunc_functions). Both are copied into clarendon/cfg__events by the Clarendon cloud
   function (06:20 daily and the Refresh button) — this page only reads that copy. Contact names are never copied.
   Kept apart from the restaurant & bar figures, so those don't change; Trading shows the two together as total F&B. */

const EV_GROUPS = [
  ["Room hire", ["ROOM_HIRE", "EQUIP_HIRE"]],
  ["Conference food", ["CON_LUN", "CON_DIN"]],
  ["Function food", ["FUN_LUN", "FUN_DIN"]],
  ["Function drinks", ["FUN_BEV_LUN", "FUN_BEV_DIN", "CORK"]],
  ["Cancellation charges", ["CAN_EVENT"]]];
const EV_PKG = { FULL_DAY: "Full day", HALF_DAY: "Half day", DDR_L: "Day delegate", F_CORP_MEET: "Corporate meeting", CLA: "Wedding (Hitched)" };
const EV_ROOM = { BRS: "Brandon Suite", WOD: "Woodlands", WOD01: "Woodlands 1", WOD02: "Woodlands 2", WOS: "Wolston Suite", BEC: "Beech", ALK: "Restaurant", BR1: "Boardroom 1", BR2: "Boardroom 2", HUN: "Hunter", JON: "Jonson", JOH: "Johnson", WAR: "Warwick", PAR: "Parkland" };
const EV_HELD = /CheckedOut|Resident/i, EV_GONE = /Cancel/i;

function evData() {
  const c = S.docs.cfg__events; if (!c) return null;
  if (evData._at === c.at && evData._v) return evData._v;
  let days = {}, bk = []; try { days = JSON.parse(c.daysJson || "{}"); } catch (e) {} try { bk = JSON.parse(c.bookingsJson || "[]"); } catch (e) {}
  const v = { at: c.at, from: c.from, to: c.to, days, bookings: bk.map((b) => ({ ref: b[0], d: b[1], to: b[2], st: b[3], pkg: b[4], room: b[5], nett: +b[6] || 0, desc: b[7] || "", seg: b[8] || "" })) };
  evData._at = c.at; evData._v = v; return v;
}
function evDay(d) {
  const E = evData(), x = (E && E.days[d]) || {}, o = { date: d, total: 0, other: x.OTHER || 0 };
  EV_GROUPS.forEach(([g, codes]) => { o[g] = codes.reduce((t, c) => t + (x[c] || 0), 0); o.total += o[g]; });
  o.food = o["Conference food"] + o["Function food"]; o.drinks = o["Function drinks"]; o.hire = o["Room hire"];
  const cfg = OPS.plCfg(), fp = cfg.evFoodPct == null ? 0.3 : cfg.evFoodPct, dp = cfg.drinkPct == null ? 0.3 : cfg.drinkPct;
  o.cost = Math.max(0, o.food) * fp + Math.max(0, o.drinks) * dp; o.contrib = o.total - o.cost; return o;
}
function evSum(days) { const t = { total: 0, other: 0, food: 0, drinks: 0, hire: 0, cost: 0, contrib: 0, n: 0 }; EV_GROUPS.forEach(([g]) => (t[g] = 0));
  days.forEach((d) => { const x = evDay(d); ["total", "other", "food", "drinks", "hire", "cost", "contrib"].concat(EV_GROUPS.map((g) => g[0])).forEach((k) => (t[k] += x[k])); if (Math.abs(x.total) > 0.5) t.n++; }); return t; }
const evRoom = (r) => EV_ROOM[r] || r || "—";
const evWhat = (b) => esc(b.desc || "(no description)");

function vEvents() {
  const E = evData(), bar = periodBar("vEvents"), yd = OPS.yesterday(), to = PL.to > yd ? yd : PL.to, days = OPS.days(PL.from, to), T = evSum(days);
  if (!E) { $("#app").innerHTML = `<div class="row"><h1>Events</h1></div>${bar}<div class="card"><h2>No events figures yet</h2><p>Events come from Guestline through the Clarendon cloud function. After it is updated in Cloud Shell, press <b>Refresh sales</b> above (or wait for 06:20) and this page fills in: room hire, conference and function food and drinks by day, and every function booking.</p></div>`; return; }
  const cfg = OPS.plCfg(), fp = cfg.evFoodPct == null ? 0.3 : cfg.evFoodPct;
  const inP = (b) => b.d >= PL.from && b.d <= PL.to, held = E.bookings.filter((b) => inP(b) && EV_HELD.test(b.st)), lost = E.bookings.filter((b) => inP(b) && EV_GONE.test(b.st));
  const today = new Date().toISOString().slice(0, 10), ahead = E.bookings.filter((b) => b.d > today && !EV_GONE.test(b.st));
  const months = {}; days.forEach((d) => { const m = d.slice(0, 7), x = evDay(d), o = months[m] || (months[m] = { total: 0, hire: 0, food: 0, drinks: 0, contrib: 0, days: 0 }); o.total += x.total; o.hire += x.hire; o.food += x.food; o.drinks += x.drinks; o.contrib += x.contrib; if (Math.abs(x.total) > 0.5) o.days++; });
  const fwd = {}; ahead.forEach((b) => { const m = b.d.slice(0, 7), o = fwd[m] || (fwd[m] = { n: 0, v: 0 }); if (b.nett > 0) { o.n++; o.v += b.nett; } });
  const ML = (m) => new Date(m + "-15").toLocaleDateString("en-GB", { month: "long", year: "numeric" });
  const bRow = (b) => `<tr><td>${OPS.label(b.d)}${b.to && b.to > b.d ? ` <span class="muted small">to ${OPS.label(b.to)}</span>` : ""}</td><td>${evWhat(b)} <span class="muted small">${b.ref}</span></td><td>${evRoom(b.room)}</td><td>${EV_PKG[b.pkg] || esc(b.pkg)}</td><td class="n">${b.nett ? gbp(b.nett) : "—"}</td></tr>`;
  const evDays = days.map(evDay).filter((x) => Math.abs(x.total) > 0.005 || Math.abs(x.other) > 0.005);
  $("#app").innerHTML = `<div class="row"><div><h1>Events</h1><p class="sub" style="margin:0">Room hire, conference and function food and drinks from Guestline, and the function bookings behind them. Kept apart from the restaurant and bar figures; Trading adds the two together.</p></div></div>
  ${bar}
  <div class="kpis">
   <div class="kpi"><div class="l">Events revenue</div><div class="v">${gbp(T.total)}</div><div class="d">net of VAT · ${T.n} days with events income</div></div>
   <div class="kpi"><div class="l">Room hire</div><div class="v">${gbp(T.hire)}</div><div class="d">rooms and equipment</div></div>
   <div class="kpi"><div class="l">Event food</div><div class="v">${gbp(T.food)}</div><div class="d">conference ${gbp(T["Conference food"])} · function ${gbp(T["Function food"])}</div></div>
   <div class="kpi"><div class="l">Event drinks</div><div class="v">${gbp(T.drinks)}</div><div class="d">tea, coffee and bar at functions</div></div>
   <div class="kpi"><div class="l">After food & drink cost</div><div class="v ${T.contrib < 0 ? "gp-bad" : "gp-ok"}">${gbp(T.contrib)}</div><div class="d">food at ${Math.round(fp * 100)}%, drinks at ${Math.round((cfg.drinkPct == null ? 0.3 : cfg.drinkPct) * 100)}% · event staff are in F&B staff cost</div></div>
   <div class="kpi"><div class="l">Functions held</div><div class="v">${held.length}</div><div class="d">${lost.length} cancelled in these dates (${gbp(lost.reduce((t, b) => t + b.nett, 0))} booked value)</div></div></div>
  <div class="card"><h2>By month</h2><div class="scroll"><table><tr><th>Month</th><th class="n">Days with events</th><th class="n">Room hire</th><th class="n">Event food</th><th class="n">Event drinks</th><th class="n">Events revenue</th><th class="n">After food & drink cost</th></tr>
   ${Object.entries(months).map(([m, o]) => `<tr><td>${ML(m)}</td><td class="n">${o.days}</td><td class="n">${gbp(o.hire)}</td><td class="n">${gbp(o.food)}</td><td class="n">${gbp(o.drinks)}</td><td class="n"><b>${gbp(o.total)}</b></td><td class="n">${gbp(o.contrib)}</td></tr>`).join("")}</table></div></div>
  <div class="card"><h2>Day by day</h2><p class="muted small">Only days with events income. A minus is Guestline moving a charge (a correction or a reversal); it nets off the day it was first posted.</p>
   <div class="scroll"><table><tr><th>Day</th>${EV_GROUPS.map(([g]) => `<th class="n">${g}</th>`).join("")}<th class="n">Total</th><th>Functions that day</th></tr>
   ${evDays.map((x) => { const fb = E.bookings.filter((b) => b.d <= x.date && (b.to || b.d) >= x.date && EV_HELD.test(b.st)); return `<tr><td>${OPS.label(x.date)}</td>${EV_GROUPS.map(([g]) => `<td class="n ${x[g] < 0 ? "gp-bad" : ""}">${Math.abs(x[g]) > 0.005 ? gbp(x[g]) : "—"}</td>`).join("")}<td class="n"><b>${gbp(x.total)}</b></td><td class="small">${fb.map((b) => `${evWhat(b)} <span class="muted">(${evRoom(b.room)})</span>`).join("<br>") || '<span class="muted">—</span>'}</td></tr>`; }).join("") || `<tr><td colspan="${EV_GROUPS.length + 3}" class="muted">No events income in these dates.</td></tr>`}</table></div></div>
  <div class="card"><h2>Functions held (${held.length})</h2><p class="muted small">Guestline function bookings that went ahead in these dates. Value = the booking's net value in Guestline (room hire and packages; food and drinks posted on the night are in the figures above).</p>
   <div class="scroll"><table><tr><th>Date</th><th>Function</th><th>Room</th><th>Package</th><th class="n">Booking value</th></tr>${held.map(bRow).join("") || '<tr><td colspan="5" class="muted">None</td></tr>'}</table></div></div>
  <div class="card"><h2>Coming up</h2><p class="muted small">Function bookings still to happen (provisional and confirmed), by month. Booking value is Guestline's net value; it moves as the team quotes and confirms.</p>
   <div class="scroll"><table><tr><th>Month</th><th class="n">Bookings with a value</th><th class="n">Booked value</th></tr>${Object.entries(fwd).sort().slice(0, 12).map(([m, o]) => `<tr><td>${ML(m)}</td><td class="n">${o.n}</td><td class="n">${gbp(o.v)}</td></tr>`).join("")}</table></div>
   <h3 style="margin:14px 0 6px">Next 90 days</h3><div class="scroll"><table><tr><th>Date</th><th>Function</th><th>Room</th><th>Package</th><th class="n">Booking value</th></tr>${ahead.filter((b) => b.d <= OPS.day(today, 90)).map(bRow).join("") || '<tr><td colspan="5" class="muted">None</td></tr>'}</table></div></div>
  <div class="card"><h2>Cancelled in these dates (${lost.length})</h2><div class="scroll"><table><tr><th>Date</th><th>Function</th><th>Room</th><th>Package</th><th class="n">Booking value</th></tr>${lost.map(bRow).join("") || '<tr><td colspan="5" class="muted">None</td></tr>'}</table></div></div>
  <div class="card"><h2>Not counted: other charges</h2><p class="small">Guestline's “Other” code isn't counted as events income, because it isn't always an event. In these dates it holds <b>${gbp(T.other)}</b>${evDays.filter((x) => Math.abs(x.other) > 50).length ? `, mainly ${evDays.filter((x) => Math.abs(x.other) > 50).map((x) => `${gbp(x.other)} on ${OPS.label(x.date)}`).join(", ")}` : ""}. If any of it is a function, it should be posted to a function code in Guestline.</p>
   <p class="small muted">Figures from Guestline, copied ${E.at ? new Date(E.at).toLocaleString("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }) : "—"}. Event food cost is a setting (${Math.round(fp * 100)}%) until event menus are costed.</p>
   <div class="row" style="gap:8px"><label class="l" style="margin:0">Event food cost %</label><input class="in" style="width:80px" inputmode="numeric" value="${Math.round(fp * 100)}" onchange="evSetPct(this.value)"></div></div>`;
}
async function evSetPct(v) { const c = S.docs.cfg__pl || {}; c.evFoodPct = Math.max(0, Math.min(1, (num(v) || 0) / 100)); await OPS.put("cfg__pl", c); render(); }
