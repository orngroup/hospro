/* The Clarendon — staff cost from the "Brandon Staffing & Occupancy" workbook: the rota (who worked which shift), actual Xero pay per person,
   and Xero pay by department. F&B cost for each month adds up to the Xero departments (Kitchen, Restaurant / F&B, Bar, employer costs included),
   plus F&B shifts worked by people Xero pays under another department. Each person's cost sits on the days they were on the rota. */

const SB_DEPT = { Kitchen: "Kitchen", "Restaurant / F&B": "Restaurant", Restaurant: "Restaurant", Bar: "Bar" };
const sbTok = (s) => { const t = String(s || "").toLowerCase().replace(/[.,()]/g, " ").replace(/\*/g, " ").split(/\s+/).filter(Boolean); return t.concat(t.filter((x) => x.includes("-")).flatMap((x) => x.split("-"))); };
const sbEd1 = (a, b) => { if (a === b) return true; if (Math.abs(a.length - b.length) > 1) return false; let i = 0, j = 0, e = 0; while (i < a.length && j < b.length) { if (a[i] === b[j]) { i++; j++; continue; } if (++e > 1) return false; if (a.length > b.length) i++; else if (b.length > a.length) j++; else { i++; j++; } } return e + (a.length - i) + (b.length - j) <= 1; };
const sbEq = (a, b) => a === b || (a.length >= 5 && b.length >= 5 && sbEd1(a, b));
const SB_ALIAS = { stelios: "stylianos", ash: "ashley", nevin: "niven" };
/* rota name → Xero employee. "Stelios *" = Stylianos, "Ash" = Ashley, "David - Head chef" = David Damms-Ingle, "Manjinder" = "Manjunder" in Xero */
function sbMatch(rotaName, emps) {
  let raw = String(rotaName || "").trim(); const chef = /head chef/i.test(raw); raw = raw.replace(/\s+-\s+.*$/, "").replace(/\s*\*+\s*$/, "");
  let R = sbTok(raw); if (!R.length) return null; if (R[0].includes("-")) R[0] = R[0].split("-")[0]; R[0] = SB_ALIAS[R[0]] || R[0]; if (chef) R = R.concat(["damms-ingle"]);
  const sc = emps.map((e) => { const T = e.tok; if (!T.some((t) => sbEq(t, R[0]))) return null; return { e, s: R.filter((r) => T.some((t) => sbEq(t, r))).length }; }).filter(Boolean);
  if (!sc.length) return null; const best = Math.max(...sc.map((x) => x.s)); let top = sc.filter((x) => x.s === best);
  if (top.length > 1) { const fb = top.filter((x) => SB_DEPT[x.e.dept]); if (fb.length) top = fb; }
  return top.length === 1 ? top[0].e : null;
}

/* the workbook's sheets are kept (management only) so clock-ins brought in later can be merged without uploading it again */
const SB_PACK = (A) => A && A.map((r) => r.map((v) => (v instanceof Date ? "D:" + ymd(v) : v)));
const SB_UNPACK = (A) => A && A.map((r) => r.map((v) => (typeof v === "string" && /^D:\d{4}-\d{2}-\d{2}$/.test(v) ? new Date(+v.slice(2, 6), +v.slice(7, 9) - 1, +v.slice(10, 12)) : v)));
/* lowest hourly rate used when the rota has no rate (National Living Wage, April 2026) */
const SB_MIN_RATE = 12.71;
/* bump when the costing rules change: the staff days are then rebuilt once from the saved workbook */
const SB_VER = 3;   // 3: November & December use the full payroll cost from Veronica's payroll reports (cfg__payroll_full)
async function staffBookUpload(rebuild) {
  let f = !rebuild && $("#sbf") && $("#sbf").files[0], rotaA, empA, monA, dayA, depA, hrsA;
  if (rebuild) { const R = S.docs.cfg__sbraw; if (!R || !R.json) return toast("Upload the staffing workbook once first"); let J; try { J = JSON.parse(R.json); } catch (e) { return toast("The saved workbook couldn't be read — upload it again"); }
    [rotaA, empA, monA, dayA, depA, hrsA] = ["rota", "emp", "mon", "day", "dep", "hrs"].map((k) => SB_UNPACK(J[k])); f = { name: R.file }; }
  else { if (!f) return toast("Choose the staffing workbook first");
    await loadXLSX(); const wb = XLSX.read(await f.arrayBuffer(), { type: "array", cellDates: true });
    const sheet = (re) => { const n = wb.SheetNames.find((x) => re.test(x)); return n ? XLSX.utils.sheet_to_json(wb.Sheets[n], { header: 1, raw: true, defval: "" }) : null; };
    rotaA = sheet(/^rota/i); empA = sheet(/employee detail/i); monA = sheet(/xero monthly/i); dayA = sheet(/^daily$/i); depA = sheet(/daily by department/i); hrsA = sheet(/daily hours/i);
    if (!rotaA || !empA || !monA) return toast("This doesn't look like the staffing workbook (needs the Rota, Employee detail and Staff cost (Xero monthly) sheets)");
    await OPS.put("cfg__sbraw", { at: Date.now(), file: f.name, json: JSON.stringify({ rota: SB_PACK(rotaA), emp: SB_PACK(empA), mon: SB_PACK(monA), day: SB_PACK(dayA), dep: SB_PACK(depA), hrs: SB_PACK(hrsA) }) }); }
  const hdr = (A, first) => A.findIndex((r) => String(r[0]).trim() === first);
  /* rota rows: date, dept, name, shift, hours, planned cost, type */
  const ri = hdr(rotaA, "Date"), rota = rotaA.slice(ri + 1).filter((r) => r[0] instanceof Date).map((r) => ({ d: ymd(r[0]), dept: String(r[2]).trim(), n: String(r[3]).trim(), shift: String(r[4]).trim().replace(/-/g, "–"), h: +r[5] || 0, plan: +r[6] || 0, type: String(r[7]).trim() }));
  const days = [...new Set(rota.map((r) => r.d))].sort(), months = [...new Set(days.map((d) => d.slice(0, 7)))];
  const yr = days[0].slice(0, 4), monIx = (label) => { const m = ["january", "february", "march", "april", "may", "june", "july", "august", "september", "october", "november", "december"].findIndex((x) => String(label).trim().toLowerCase().slice(0, 3) === x.slice(0, 3) && /^[a-z]{3}/i.test(String(label).trim())); return m < 0 ? null : m; };
  const monthKey = (label) => { const m = monIx(label); if (m == null) return null; const k = months.find((x) => +x.slice(5) === m + 1); return k || yr + "-" + String(m + 1).padStart(2, "0"); };
  /* Xero pay per person */
  const ei = hdr(empA, "Employee"), eh = empA[ei], emCols = eh.map((c, i) => [i, monthKey(c)]).filter(([, k]) => k);
  const emps = empA.slice(ei + 1).filter((r) => String(r[0]).trim() && r[1]).map((r) => { const raw = String(r[0]).trim(), disp = raw.includes(",") ? raw.split(",").map((x) => x.trim()).reverse().join(" ") : raw;
    const pay = {}; emCols.forEach(([i, k]) => (pay[k] = +r[i] || 0)); return { raw, disp: disp.replace(/\.\s*/g, " ").replace(/\s+/g, " ").trim(), dept: String(r[1]).trim(), tok: sbTok(raw), pay }; });
  /* Xero pay by department, and itemised → account totals (employer costs) */
  const mi = hdr(monA, "Department"), mh = monA[mi], mCols = mh.map((c, i) => [i, monthKey(c)]).filter(([, k]) => k), xdept = {}; let hotelTot = {};
  for (const r of monA.slice(mi + 1)) { const name = String(r[0]).trim(); if (!name) break; if (/^total/i.test(name)) { mCols.forEach(([i, k]) => (hotelTot[k] = +r[i] || 0)); break; } mCols.forEach(([i, k]) => ((xdept[k] = xdept[k] || {})[name] = +r[i] || 0)); }
  /* payroll override (31 Dec): for months in cfg__payroll_full, each person's pay is their full payroll cost — gross pay incl. holiday +
     employer NI + employer pension, from Veronica's payroll reports — and the department totals are the payroll's. People in the payroll
     but not in the workbook are added; people in the workbook but not in that month's payroll are paid nothing that month. */
  const PF = (() => { try { return S.docs.cfg__payroll_full ? JSON.parse(S.docs.cfg__payroll_full.monthsJson) : null; } catch (e) { return null; } })(), pfMonths = [];
  if (PF) Object.entries(PF).forEach(([m, M]) => {
    pfMonths.push(m); const seen = new Set(), dsum = {};
    M.people.forEach(([n, dept, cost]) => { let e = sbMatch(n, emps); if (!e || seen.has(e)) { const raw = n; e = { raw, disp: n, dept, tok: sbTok(raw), pay: {}, fromPayroll: true }; emps.push(e); }
      seen.add(e); e.pay[m] = cost; if (dept) e.dept = dept; dsum[dept] = (dsum[dept] || 0) + cost; });
    emps.forEach((e) => { if (!seen.has(e)) e.pay[m] = 0; });
    xdept[m] = dsum; hotelTot[m] = M.total; });
  /* like for like: Xero's month can run to a different day from the rota (December pay to the 28th, rota to the 27th) — scale the Xero month to the rota's days */
  const xEnd = {}, note = monA.slice(0, mi).flat().join(" ");
  months.forEach((m) => { const dim = new Date(Date.UTC(+m.slice(0, 4), +m.slice(5, 7), 0)).getUTCDate(), name = new Date(m + "-15").toLocaleDateString("en-GB", { month: "long" });
    const hit = new RegExp(name + "\\s+to\\s+(\\d{1,2})", "i").exec(note); xEnd[m] = pfMonths.includes(m) ? dim : hit ? Math.min(dim, +hit[1]) : dim; });
  const scale = {}; months.forEach((m) => { const last = +days.filter((d) => d.startsWith(m)).pop().slice(8), first = +days.filter((d) => d.startsWith(m))[0].slice(8); scale[m] = Math.min(1, (last - first + 1) / xEnd[m]); });
  months.forEach((m) => { if (scale[m] < 1) { emps.forEach((e) => { e.full = e.full || {}; e.full[m] = e.pay[m] || 0; e.pay[m] = (e.pay[m] || 0) * scale[m]; }); Object.keys(xdept[m] || {}).forEach((k) => { xdept["full_" + m] = xdept["full_" + m] || {}; xdept["full_" + m][k] = xdept[m][k]; xdept[m][k] *= scale[m]; }); } });
  /* salaried = shown as salary on the rota in any month */
  const salariedSet = new Set(); rota.filter((r) => /salar/i.test(r.type)).forEach((r) => { const e = sbMatch(r.n, emps); if (e) salariedSet.add(e); });
  const item = {}; months.forEach((m) => (item[m] = emps.reduce((t, e) => t + (e.pay[m] || 0), 0)));
  const direct = {}; months.forEach((m) => (direct[m] = Object.entries(xdept[m] || {}).filter(([k]) => /direct wages/i.test(k)).reduce((t, [, v]) => t + v, 0)));
  const hotelUp = {}; months.forEach((m) => { const deptSum = Object.entries(xdept[m] || {}).filter(([k]) => !/direct wages/i.test(k)).reduce((t, [, v]) => t + v, 0); hotelUp[m] = item[m] ? deptSum / item[m] : 1; });
  /* HosTIME clock-ins (optional): what people actually clocked. Kept as a compact copy so the workbook can be re-uploaded on its own */
  const HT_DEPT = { Kitchen: "Kitchen", "Restaurant F&B": "Restaurant", "Restaurant / F&B": "Restaurant", Restaurant: "Restaurant", Bar: "Bar" };
  let htRows = null; const hf = !rebuild && $("#sbh") && $("#sbh").files[0];
  if (hf) { const H = parseCSV(await hf.text()); if (!H.length || !("Actual hours" in H[0])) return toast("The second file doesn't look like the HosTIME export");
    htRows = H.filter((r) => HT_DEPT[String(r.Department).trim()] && /^\d{4}-\d{2}-\d{2}$/.test(r.Date)).map((r) => [String(r.Staff).trim(), HT_DEPT[String(r.Department).trim()], r.Date, r["Clock in"] || "", r["Clock out"] || "", +r["Actual hours"] || 0, String(r.Status || "").trim()]);
    await OPS.put("cfg__hostime", { at: Date.now(), file: hf.name, from: htRows.map((r) => r[2]).sort()[0], to: htRows.map((r) => r[2]).sort().pop(), rowsJson: JSON.stringify(htRows) }); }
  else if (S.docs.cfg__hostime) try { htRows = JSON.parse(S.docs.cfg__hostime.rowsJson); } catch (e) {}
  htRows = htMergeLive(htRows);
  /* match each rota name once */
  const memo = {}, who = (n) => (n in memo ? memo[n] : (memo[n] = sbMatch(n, emps)));
  const fbRows = rota.filter((r) => SB_DEPT[r.dept]);
  const clockBy = new Map(), clockLost = {}; (htRows || []).forEach(([n, dept, d, ci, co, h, st]) => { const e = who(n); if (!e) { if (h > 0 && dept) (clockLost[n] = clockLost[n] || []).push(d); return; }
    if (!clockBy.has(e)) clockBy.set(e, {}); const C = clockBy.get(e), ok = ci && co && ci !== "—" && co !== "—", x = C[d] || (C[d] = { h: 0, clk: "", st: "", dept });
    x.h += h; if (ok) x.clk = x.clk ? x.clk + " + " + ci + "–" + co : ci + "–" + co; if (st && st !== "—" && !/not rostered|on time/i.test(st)) x.st = x.st || st; });
  /* the days a person actually worked in a month: clocked hours where they clocked in, otherwise the rota.
     Someone who clocks in on most of their rota'd shifts and has no clock-in on a rota'd day is treated as not working it (no show). */
  const sbWork = (e, rows, m, defDept) => { const C = clockBy.get(e) || {}, byDay = {};
    rows.forEach((r) => { const x = byDay[r.d] || (byDay[r.d] = { d: r.d, dept: SB_DEPT[r.dept] || defDept, rh: 0, rs: "", plan: 0 }); x.rh += r.h; x.plan += r.plan || 0; x.rs = x.rs ? x.rs + " + " + r.shift : r.shift; });
    const inHT = (d) => htFrom && d >= htFrom && d <= htTo, rd = Object.keys(byDay).filter(inHT), regular = rd.length >= 3 && rd.filter((d) => C[d] && C[d].h > 0).length / rd.length >= 0.5;
    Object.keys(C).filter((d) => d.startsWith(m) && C[d].h > 0 && !byDay[d] && (C[d].dept || SB_DEPT[e.dept])).forEach((d) => (byDay[d] = { d, dept: C[d].dept || defDept, rh: 0, rs: "", plan: 0 }));
    return Object.values(byDay).sort((a, b) => a.d.localeCompare(b.d)).map((x) => { const c = C[x.d];
      if (c && c.h > 0) return { ...x, h: c.h, ch: c.h, shift: c.clk || "clocked", st: /late|early/i.test(c.st) ? c.st : "", how: `clock-in ${c.clk || ""} (${Math.round(c.h * 10) / 10}h)${x.rs ? " · rota " + x.rs : " · not on the rota"}` };
      if (regular && inHT(x.d) && !(c && /no clock-out/i.test(c.st))) return { ...x, h: 0, ch: 0, shift: "", st: "No show", how: `on the rota ${x.rs}, no clock-in — clocks in on most shifts, so not counted as worked` };
      return { ...x, h: x.rh, ch: 0, shift: x.rs, st: c && /no clock-out/i.test(c.st) ? "No clock-out" : "", how: `rota ${x.rs}${c && /no clock-out/i.test(c.st) ? " (clocked in, no clock-out)" : !inHT(x.d) ? " (before HosTIME records start)" : regular ? "" : " (doesn't use HosTIME)"}` }; }); };
  const htFrom = (htRows || []).filter((r) => r[5] > 0).map((r) => r[2]).sort()[0] || null, htTo = (htRows || []).map((r) => r[2]).sort().pop() || null;
  const out = {}; days.forEach((d) => (out[d] = { people: {}, by: {}, hours: 0 }));
  const put = (d, key, row) => { const x = out[d]; if (!x) return; const p = x.people[key]; if (p) { p.h += row.h; p.c += row.c; p.plan += row.plan || 0; if (row.shift) p.shift = p.shift ? p.shift + " + " + row.shift : row.shift; } else x.people[key] = { ...row }; };
  const summary = {};
  /* each hourly person's cost per hour, smoothed over every month in the workbook: all their Xero pay ÷ all their rota hours in months they were paid
     (one month alone swings with the pay-run date), never below the National Living Wage; then F&B employer costs on top (Xero departments ÷ named pay, all months) */
  const pRate = new Map(); emps.forEach((e) => { let pay = 0, h = 0; months.forEach((m) => { const hh = fbRows.filter((r) => r.d.startsWith(m) && who(r.n) === e).reduce((t, r) => t + r.h, 0); if (hh > 0 && (e.pay[m] || 0) > 0) { pay += e.pay[m]; h += hh; } }); pRate.set(e, h ? pay / h : 0); });
  /* employer costs on top, set so that over the whole workbook the hourly staff cost the same as Xero paid them (only the days move) */
  const dUp = (m, k) => { let x = 0, n = 0; Object.entries(xdept[m] || {}).forEach(([name, v]) => { if (SB_DEPT[name] === k) x += v; }); emps.forEach((e) => { if (SB_DEPT[e.dept] === k) n += e.pay[m] || 0; }); return n ? x / n : 1; };
  const baseRate = (e) => { const ph = fbRows.filter((r) => who(r.n) === e && r.plan > 0 && r.h > 0); return Math.max(pRate.get(e) || 0, ph.length ? ph.reduce((t, r) => t + r.plan, 0) / ph.reduce((t, r) => t + r.h, 0) : 0, SB_MIN_RATE); };
  const upAll = (() => { let paid = 0, at = 0; emps.forEach((e) => { const k = SB_DEPT[e.dept]; if (!k || salariedSet.has(e)) return; months.forEach((m) => { const rows = fbRows.filter((r) => r.d.startsWith(m) && who(r.n) === e), hh = rows.reduce((t, r) => t + r.h, 0);
    if (hh > 0 && (e.pay[m] || 0) > 0 && !rows.some((r) => /salar/i.test(r.type))) { paid += e.pay[m] * dUp(m, k); at += hh * baseRate(e); } }); }); return at ? Math.max(1, paid / at) : 1; })();
  for (const m of months) {
    const mDays = days.filter((d) => d.startsWith(m)), S_ = (summary[m] = { dept: {}, people: [], hotelUp: hotelUp[m], notFound: [], movedIn: [], spread: [], daysCovered: mDays.length, xEnd: xEnd[m], scale: scale[m], rotaTo: mDays[mDays.length - 1] });
    ["Kitchen", "Restaurant", "Bar"].forEach((k) => (S_.dept[k] = { xero: 0, named: 0, up: 1, moved: 0, est: 0, cost: 0, hours: 0, people: 0, timing: 0 }));
    Object.entries(xdept[m] || {}).forEach(([name, v]) => { const k = SB_DEPT[name]; if (k) S_.dept[k].xero += v; });
    emps.forEach((e) => { const k = SB_DEPT[e.dept]; if (k) S_.dept[k].named += e.pay[m] || 0; });
    Object.values(S_.dept).forEach((x) => (x.up = x.named ? x.xero / x.named : 1));
    const mRota = fbRows.filter((r) => r.d.startsWith(m)), allRota = rota.filter((r) => r.d.startsWith(m));
    /* people Xero pays in an F&B department */
    emps.filter((e) => SB_DEPT[e.dept] && (e.pay[m] || 0) > 0).forEach((e) => { const k = SB_DEPT[e.dept], total = e.pay[m] * S_.dept[k].up, rows = mRota.filter((r) => who(r.n) === e), hrs = rows.reduce((t, r) => t + r.h, 0);
      const type = rows.some((r) => /salar/i.test(r.type)) || salariedSet.has(e) ? "salaried" : "hourly", rec = { n: e.disp, xdept: e.dept, dept: k, pay: e.pay[m], cost: total, shifts: rows.length, h: hrs, plan: rows.reduce((t, r) => t + r.plan, 0), type, note: "" };
      const W = sbWork(e, rows, m, k), wH = W.reduce((t, w) => t + w.h, 0);
      Object.assign(rec, { wh: wH, ch: W.reduce((t, w) => t + w.ch, 0), cd: W.filter((w) => w.ch > 0).length, ns: W.filter((w) => w.st === "No show").length, extra: W.filter((w) => w.ch > 0 && !w.rs).length, clocks: W.some((w) => w.ch > 0) });
      /* hourly staff: each worked hour costs their rota rate × the employer-cost uplift — a day's cost must not depend on when Xero's pay run fell
         (e.g. Archie: December pay part-paid by 28 Dec gave £4.83 an hour). The gap to Xero is shown as pay-run timing, not put on any day. Salaried: Xero pay spread over the days worked. */
      const rRate = (() => { const ph = rows.filter((r) => r.plan > 0 && r.h > 0); return ph.length ? ph.reduce((t, r) => t + r.plan, 0) / ph.reduce((t, r) => t + r.h, 0) : 0; })();
      const hRate = type === "hourly" ? baseRate(e) * upAll : 0;
      if (wH > 0 && type === "hourly") { let used = 0; W.forEach((w) => { const c = w.h * hRate; used += c; put(w.d, e.disp, { n: e.disp, dept: w.dept, shift: w.shift, h: w.h, c, plan: w.plan, pay: type, how: w.how + ` · ${gbp(hRate)} an hour`, rs: w.rs || undefined, rh: w.rh, ch: w.ch, st: w.st || undefined }); });
        rec.timing = total - used; rec.cost = used; rec.rate = hRate; S_.dept[k].timing = (S_.dept[k].timing || 0) + rec.timing; if (Math.abs(rec.timing) > 1) rec.note = `Xero ${gbp(total)} vs ${gbp(used)} for the hours worked at ${gbp(hRate)} an hour — ${gbp(Math.abs(rec.timing))} ${rec.timing > 0 ? "more paid (earlier shifts, holiday or bonus)" : "still to be paid (pay-run timing)"}`; }
      else if (wH > 0) W.forEach((w) => put(w.d, e.disp, { n: e.disp, dept: w.dept, shift: w.shift, h: w.h, c: total * w.h / wH, plan: w.plan, pay: type, how: w.how, rs: w.rs || undefined, rh: w.rh, ch: w.ch, st: w.st || undefined }));
      else if (type === "hourly") { rec.timing = total; rec.cost = 0; S_.dept[k].timing = (S_.dept[k].timing || 0) + total; rec.note = "paid in Xero but no shifts this month (late pay for earlier shifts, holiday pay or a leaver's final pay): counted as pay-run timing, not on any day"; S_.spread.push({ n: e.disp, amt: total, sal: false, timing: true }); }
      else { mDays.forEach((d) => put(d, e.disp, { n: e.disp, dept: k, shift: "", h: 0, c: total / mDays.length, plan: 0, pay: type, how: "paid in Xero, not on the rota this month — spread evenly" })); rec.note = type === "salaried" ? "salaried, on leave / off the rota all month: salary spread evenly" : "paid but no rota shifts this month (late pay for earlier shifts, holiday pay or a leaver's final pay): spread evenly"; S_.spread.push({ n: e.disp, amt: total, sal: type === "salaried" }); }
      S_.people.push(rec); });
    /* F&B shifts worked by people Xero pays elsewhere (Admin / Events, Reception …): their pay × the share of their rota hours that were F&B */
    const elsewhere = new Map(); mRota.forEach((r) => { const e = who(r.n); if (e && !SB_DEPT[e.dept]) { if (!elsewhere.has(e)) elsewhere.set(e, []); elsewhere.get(e).push(r); } });
    elsewhere.forEach((rows, e) => { const W = sbWork(e, rows, m, SB_DEPT[rows[0].dept]), fbH = W.reduce((t, w) => t + w.h, 0) || rows.reduce((t, r) => t + r.h, 0), rotaFB = rows.reduce((t, r) => t + r.h, 0), allH = Math.max(fbH, allRota.filter((r) => who(r.n) === e).reduce((t, r) => t + r.h, 0) - rotaFB + fbH), pay = e.pay[m] || 0;
      const eRate = (() => { const ph = rows.filter((r) => r.plan > 0 && r.h > 0); return Math.max(ph.length ? ph.reduce((t, r) => t + r.plan, 0) / ph.reduce((t, r) => t + r.h, 0) : 0, SB_MIN_RATE); })();
      /* costed like hourly staff: hours worked × their rota rate × employer costs (their Xero pay is in another department and may fall in a different pay run) */
      const total = fbH * eRate * upAll, est = !(pay > 0);
      const byDept = {}; W.filter((w) => w.h > 0 || w.st === "No show").forEach((w) => { const k = w.dept, c = fbH ? total * w.h / fbH : 0; byDept[k] = (byDept[k] || 0) + c; put(w.d, e.disp, { n: e.disp, dept: k, shift: w.shift, h: w.h, c, plan: w.plan, pay: "hourly", how: (est ? "rota hours × rate (no Xero pay found this month) · " : "") + w.how + ` · paid under ${e.dept} in Xero`, rs: w.rs || undefined, rh: w.rh, ch: w.ch, st: w.st || undefined, u: "Paid under " + e.dept }); });
      Object.entries(byDept).forEach(([k, v]) => (S_.dept[k].moved += v));
      S_.movedIn.push({ n: e.disp, xdept: e.dept, amt: total, h: fbH, share: fbH / allH, est });
      S_.people.push({ n: e.disp, xdept: e.dept, dept: SB_DEPT[rows[0].dept], pay: pay * (fbH / allH), cost: total, shifts: rows.length, h: rotaFB, wh: fbH, ch: W.reduce((t, w) => t + w.ch, 0), cd: W.filter((w) => w.ch > 0).length, ns: W.filter((w) => w.st === "No show").length, extra: W.filter((w) => w.ch > 0 && !w.rs).length, clocks: W.some((w) => w.ch > 0), plan: rows.reduce((t, r) => t + r.plan, 0), type: "hourly", note: est ? "no Xero pay found: rota × rate" : `paid under ${e.dept}: ${pct(fbH / allH)} of their hours were F&B` }); });
    /* names on the F&B rota that match nobody in Xero */
    const lost = {}; mRota.forEach((r) => { if (who(r.n)) return; (lost[r.n] = lost[r.n] || []).push(r); });
    Object.entries(lost).forEach(([n, rows]) => { const nm = n.replace(/\s+-\s+.*$/, "").replace(/\s*\*+\s*$/, ""); let tot = 0; rows.forEach((r) => { const k = SB_DEPT[r.dept], c = r.plan || r.h * 12.71; tot += c; S_.dept[k].est += c; put(r.d, nm, { n: nm, dept: k, shift: r.shift, h: r.h, c, plan: r.plan, pay: "hourly", how: "rota hours × rate — not found in the Xero pay", rs: r.shift, rh: r.h, u: "Not in Xero pay" }); });
      S_.notFound.push({ n: nm, h: rows.reduce((t, r) => t + r.h, 0), amt: tot }); S_.people.push({ n: nm, xdept: "—", dept: SB_DEPT[rows[0].dept], pay: 0, cost: tot, shifts: rows.length, h: rows.reduce((t, r) => t + r.h, 0), plan: tot, type: "hourly", note: "not found in Xero pay: rota × rate" }); });
  }
  /* write each day */
  let n = 0; const yd = OPS.yesterday();
  for (const d of days) { const x = out[d], people = Object.values(x.people).map((p) => ({ ...p, h: Math.round(p.h * 10) / 10, c: Math.round(p.c * 100) / 100 })), by = {};
    people.forEach((p) => (by[p.dept] = Math.round(((by[p.dept] || 0) + p.c) * 100) / 100));
    await OPS.put("labour__" + d, { date: d, src: "payroll-xero", people: people.sort((a, b) => STAFF_DEPTS.indexOf(a.dept) - STAFF_DEPTS.indexOf(b.dept) || a.n.localeCompare(b.n)), by, total: Object.values(by).reduce((t, v) => t + v, 0), hours: Math.round(people.reduce((t, p) => t + p.h, 0) * 10) / 10, at: Date.now(), by_user: S.user }); n++; }
  /* month summaries */
  Object.entries(summary).forEach(([m, S_]) => { S_.people.forEach((p) => { p.cost = Math.round(p.cost * 100) / 100; p.pay = Math.round(p.pay * 100) / 100; p.h = Math.round(p.h * 10) / 10; p.plan = Math.round(p.plan * 100) / 100; });
    Object.entries(S_.dept).forEach(([k, v]) => { v.cost = days.filter((d) => d.startsWith(m)).reduce((t, d) => t + (out[d] ? Object.values(out[d].people).filter((p) => p.dept === k).reduce((a, p) => a + p.c, 0) : 0), 0);
      v.hours = days.filter((d) => d.startsWith(m)).reduce((t, d) => t + Object.values(out[d].people).filter((p) => p.dept === k).reduce((a, p) => a + p.h, 0), 0); v.people = S_.people.filter((p) => p.dept === k).length; }); });
  /* whole-hotel daily: occupancy, revenue, staff cost by department, rota hours */
  const hotel = [];
  if (dayA) { const di = hdr(dayA, "Date"), dh = dayA[di], ix = (re) => dh.findIndex((c) => re.test(String(c)));
    const dep = {}; if (depA) { const pi = hdr(depA, "Date"), ph = depA[pi]; depA.slice(pi + 1).forEach((r) => { if (r[0] instanceof Date) { const o = {}; ph.forEach((c, i) => { if (i > 1 && c) o[String(c).trim()] = +r[i] || 0; }); dep[ymd(r[0])] = o; } }); }
    const hrs = {}; if (hrsA) { const hi = hdr(hrsA, "Date"), hh = hrsA[hi], ti = hh.findIndex((c) => /total/i.test(String(c))); hrsA.slice(hi + 1).forEach((r) => { if (r[0] instanceof Date) hrs[ymd(r[0])] = +r[ti] || 0; }); }
    dayA.slice(di + 1).forEach((r) => { if (!(r[0] instanceof Date)) return; const d = ymd(r[0]); hotel.push([d, +r[ix(/occ/i)] || 0, +r[ix(/rooms/i)] || 0, +r[ix(/revenue/i)] || 0, +r[ix(/staff cost/i)] || 0, hrs[d] || 0, dep[d] || {}]); }); }
  const htInfo = htRows ? { file: hf ? hf.name : (S.docs.cfg__hostime || {}).file, from: htRows.map((r) => r[2]).sort()[0], to: htRows.map((r) => r[2]).sort().pop(), lost: Object.entries(clockLost).map(([n, ds]) => ({ n, days: ds.length })) } : null;
  await OPS.put("cfg__staffbook", { ver: SB_VER, payroll: pfMonths, at: Date.now(), by: S.user, file: f.name, hostime: htInfo, from: days[0], to: days[days.length - 1], months: summary, xdept, hotelTot, hotelUp, direct, item });
  if (hotel.length) await OPS.put("cfg__hotelday", { at: Date.now(), file: f.name, rowsJson: JSON.stringify(hotel) });
  weekdayAvg._k = null; if (typeof xpayFor === "function") xpayFor._c = {};
  if (rebuild === "auto") { toast(`Staff days updated with the latest HosTIME clock-ins`); if (typeof render === "function") render(); } else { toast(`Staff cost from the rota and Xero pay: ${n} days`); vLabour(); }
}
function hotelDays() { const h = S.docs.cfg__hotelday; if (!h) return {}; if (hotelDays._k === h.at) return hotelDays._v; const o = {}; try { JSON.parse(h.rowsJson).forEach(([d, occ, rooms, rev, staff, hrs, dep]) => (o[d] = { occ, rooms, rev, staff, hrs, dep })); } catch (e) {} hotelDays._k = h.at; hotelDays._v = o; return o; }

/* why a person's pay and rota don't line up — plain-English reasons, using both months so pay-run timing shows */
function sbWhy(sb, m, p) {
  if (p.type !== "hourly" || !p.pay || !p.plan || !SB_DEPT[p.xdept]) return "";
  const diff = p.pay - p.plan, big = Math.abs(diff) > Math.max(150, p.plan * 0.15); if (!big) return "";
  const nm = (k) => new Date(k + "-15").toLocaleDateString("en-GB", { month: "long" });
  const other = Object.keys(sb.months).filter((k) => k !== m).map((k) => [k, sb.months[k].people.find((q) => q.n === p.n && q.type === "hourly" && q.pay && q.plan)]).filter((x) => x[1]);
  for (const [k, q] of other) { const d2 = q.pay - q.plan; if (Math.sign(d2) === -Math.sign(diff) && Math.abs(d2) > 100) { const both = diff + d2, plan = p.plan + q.plan;
    return `Pay-run timing: ${nm(m)} ${diff > 0 ? "paid " + gbp(diff) + " over" : "paid " + gbp(-diff) + " under"} the rota, ${nm(k)} ${d2 > 0 ? gbp(d2) + " over" : gbp(-d2) + " under"}. The pay period doesn't follow the calendar month, so hours worked late in one month are paid in the next. Both months together: ${both >= 0 ? "+" : "−"}${gbp(Math.abs(both))} (${pct(Math.abs(both) / plan)})${Math.abs(both) / plan > 0.1 ? (both > 0 ? " — still more than the rota: extra shifts, overtime or holiday pay to check" : " — still under the rota: shifts cut or no-shows") : " — they even out"}.`; } }
  return diff > 0 ? `Paid ${gbp(diff)} more than the rota: shifts added or run long that the rota doesn't show, overtime, holiday pay or back pay. Check the timesheet.` : `Paid ${gbp(-diff)} less than the rota: shifts cut, sickness or no-shows, or the rota wasn't updated.`;
}

/* Staff cost page sections when the workbook is in */
let SB_M = null, SB_DEPTF = "All";
function sbSections(mon) {
  const sb = S.docs.cfg__staffbook; if (!sb || !sb.months) return "";
  const months = Object.keys(sb.months).sort(), m = SB_M && months.includes(SB_M) ? SB_M : months.includes(mon.slice(0, 7)) ? mon.slice(0, 7) : months[months.length - 1], M = sb.months[m], nm = (k) => new Date(k + "-15").toLocaleDateString("en-GB", { month: "long" });
  const mDays = OPS.days(m + "-01", m + "-" + String(new Date(Date.UTC(+m.slice(0, 4), +m.slice(5, 7), 0)).getUTCDate()).padStart(2, "0")).filter((d) => d <= sb.to && d >= sb.from);
  const sales = mDays.reduce((t, d) => { const x = plDay(d); return t + (x.have ? x.sales : 0); }, 0), salesDays = mDays.filter((d) => plDay(d).have).length;
  const sDays = mDays.filter((d) => plDay(d).have), costIn = sDays.reduce((t, d) => { const L = labourOn(d); return t + (L ? L.total || 0 : 0); }, 0);
  const D = ["Kitchen", "Restaurant", "Bar"], tot = (k) => D.reduce((t, d) => t + (M.dept[d][k] || 0), 0), totCost = tot("cost");
  const deptRow = (name, x) => `<tr><td><b>${name}</b></td><td class="n">${gbp(x.named)}</td><td class="n">${gbp(x.xero - x.named)}</td><td class="n"><b>${gbp(x.xero)}</b></td><td class="n">${x.moved ? "+" + gbp(x.moved) : "—"}</td><td class="n">${x.est ? "+" + gbp(x.est) : "—"}</td><td class="n">${Math.abs(x.timing || 0) > 0.5 ? ((x.timing > 0 ? "−" : "+") + gbp(Math.abs(x.timing))) : "—"}</td><td class="n">${Math.abs(x.cost - x.xero + (x.timing || 0) - x.moved - x.est) > 0.5 ? (x.cost - x.xero + (x.timing || 0) - x.moved - x.est > 0 ? "+" : "−") + gbp(Math.abs(x.cost - x.xero + (x.timing || 0) - x.moved - x.est)) : "—"}</td><td class="n"><b>${gbp(x.cost)}</b></td><td class="n">${Math.round(x.hours).toLocaleString("en-GB")}</td><td class="n">${x.hours ? gbp(x.cost / x.hours) : "—"}</td><td class="n">${x.people}</td></tr>`;
  const ppl = M.people.filter((p) => SB_DEPTF === "All" || p.dept === SB_DEPTF).sort((a, b) => D.indexOf(a.dept) - D.indexOf(b.dept) || b.cost - a.cost);
  const hourlyPlan = M.people.filter((p) => p.type === "hourly" && p.pay > 0).reduce((t, p) => t + p.plan, 0), hourlyPaid = M.people.filter((p) => p.type === "hourly" && p.pay > 0).reduce((t, p) => t + p.pay, 0);
  return `<div class="card"><div class="row"><h2 style="margin:0">${nm(m)}: F&B staff cost by department</h2><span class="sp"></span>${months.map((k) => `<button class="btn ${k === m ? "" : "ghost"} sm" onclick="SB_M='${k}';vLabour()">${nm(k)}</button>`).join("")}</div>${(sb.payroll || []).includes(m) ? `<div class="note small" style="margin:8px 0 0">Pay for ${nm(m)} is the <b>full payroll cost</b> from Veronica's payroll report (gross pay incl. holiday + employer NI + employer pension) — hotel total ${gbp((sb.hotelTot || {})[m] || 0)}. ${m === "2026-12" ? "December is a calendar month: the paid run, plus Veronica's estimate for 19–31 Dec, less the hourly staff's 19–30 Nov pay that the December run also paid (estimated as 12/30 of their run)." : "Zero-hours staff are paid 19th to 18th, salaried staff by calendar month"}; any difference with the days worked shows as pay-run timing.</div>` : ""}
   <p class="muted small" style="margin:6px 0 10px">Ties to Xero: each department's actual pay (account 477, employer costs included), plus F&B shifts worked by people Xero pays under another department. <b>Hourly staff are costed at their own hourly rate</b> (all their Xero pay ÷ all their rota hours, never below the National Living Wage, plus employer costs) for the hours they actually worked, so a day's cost doesn't depend on when the pay run fell; the gap to Xero shows as <b>pay-run timing</b> (hours not yet paid, holiday pay, or pay for shifts with no clock-in). ${M.daysCovered} days on the rota${M.scale < 1 ? `. <b>Like for like:</b> Xero's ${nm(m)} runs to the ${M.xEnd}th but the rota ends ${OPS.label(M.rotaTo)}, so Xero's ${nm(m)} figures are scaled × ${M.daysCovered}/${M.xEnd} to the same days` : ""}.</p>
   <div class="kpis"><div class="kpi"><div class="l">F&B staff cost</div><div class="v">${gbp(totCost)}</div><div class="d">${gbp(totCost / Math.max(1, M.daysCovered))} a day</div></div>
    <div class="kpi"><div class="l">Food & drink sales</div><div class="v">${gbp(sales)}</div><div class="d">${salesDays} days with sales in</div></div>
    <div class="kpi"><div class="l">Staff % of sales</div><div class="v ${sales && costIn / sales > 0.35 ? "gp-bad" : "gp-ok"}">${sales ? pct(costIn / sales) : "—"}</div><div class="d">${gbp(costIn)} staff on the same ${salesDays} days as the sales</div></div>
    <div class="kpi"><div class="l">Rota hours</div><div class="v">${Math.round(tot("hours")).toLocaleString("en-GB")}</div><div class="d">${tot("hours") ? gbp(totCost / tot("hours")) + " an hour, all in" : ""}</div></div></div>
   <div class="scroll"><table><tr><th>Department</th><th class="n">Xero pay (people)</th><th class="n">Employer costs</th><th class="n">Xero department</th><th class="n">+ shifts paid elsewhere</th><th class="n">+ not in Xero</th><th class="n">− pay-run timing</th><th class="n">± worked in another F&B team</th><th class="n">Staff cost in P&L</th><th class="n">Rota hours</th><th class="n">Per hour</th><th class="n">People</th></tr>
   ${D.map((d) => deptRow(d, M.dept[d])).join("")}<tr class="foot"><td><b>F&B</b></td><td class="n">${gbp(tot("named"))}</td><td class="n">${gbp(tot("xero") - tot("named"))}</td><td class="n"><b>${gbp(tot("xero"))}</b></td><td class="n">${tot("moved") ? "+" + gbp(tot("moved")) : "—"}</td><td class="n">${tot("est") ? "+" + gbp(tot("est")) : "—"}</td><td class="n">${Math.abs(tot("timing")) > 0.5 ? ((tot("timing") > 0 ? "−" : "+") + gbp(Math.abs(tot("timing")))) : "—"}</td><td class="n">—</td><td class="n"><b>${gbp(totCost)}</b></td><td class="n">${Math.round(tot("hours")).toLocaleString("en-GB")}</td><td class="n">${tot("hours") ? gbp(totCost / tot("hours")) : "—"}</td><td class="n">${M.people.length}</td></tr></table></div>
   ${M.movedIn.length ? `<p class="small" style="margin-top:10px"><b>F&B shifts by people Xero pays elsewhere</b> — worth recoding in payroll: ${M.movedIn.map((x) => `${esc(x.n)} (${esc(x.xdept)}, ${Math.round(x.h)}h${x.share < 0.999 ? ", " + pct(x.share) + " of their hours" : ""}, ${gbp(x.amt)})`).join(" · ")}.</p>` : ""}
   ${M.notFound.length ? `<p class="small"><b>On the F&B rota but not found in the Xero pay</b> (costed at rota hours × rate): ${M.notFound.map((x) => `${esc(x.n)} ${Math.round(x.h)}h ${gbp(x.amt)}`).join(" · ")}.</p>` : ""}
   <p class="small muted">“Worked in another F&B team”: someone Xero pays in Restaurant who did Bar shifts (or the other way round) — their cost goes with the shifts, so the teams move but the F&B total doesn't.</p>
   ${M.spread.filter((x) => !x.timing).length ? `<p class="small muted">Salaried in an F&B department but not on the rota this month, so spread evenly: ${M.spread.filter((x) => !x.timing).map((x) => `${esc(x.n)} ${gbp(x.amt)}`).join(" · ")}.</p>` : ""}</div>
  <div class="card"><div class="row"><h2 style="margin:0">${nm(m)}: by person</h2><span class="sp"></span>${["All", ...D].map((k) => `<button class="btn ${SB_DEPTF === k ? "" : "ghost"} sm" onclick="SB_DEPTF='${k}';vLabour()">${k}</button>`).join("")}</div>
   <div class="kpis" style="margin:12px 0"><div class="kpi"><div class="l">Hourly staff: rota</div><div class="v">${gbp(hourlyPlan)}</div><div class="d">rota hours × rate, people Xero paid</div></div><div class="kpi"><div class="l">Hourly staff: paid in Xero</div><div class="v">${gbp(hourlyPaid)}</div><div class="d">their actual pay</div></div>
    <div class="kpi"><div class="l">Rota against pay</div><div class="v ${hourlyPaid > hourlyPlan ? "gp-bad" : "gp-ok"}">${hourlyPaid - hourlyPlan >= 0 ? "+" : ""}${gbp(hourlyPaid - hourlyPlan)}</div><div class="d">${hourlyPlan ? pct((hourlyPaid - hourlyPlan) / hourlyPlan) + (hourlyPaid < hourlyPlan ? ": rota changed, shifts cut or not worked" : ": more paid than the rota shows") : ""}</div></div></div>
   <div class="scroll"><table><tr><th>Person</th><th>Works in</th><th>Xero department</th><th>Pay</th><th class="n">Shifts</th><th class="n">Rota hours</th><th class="n">Clocked (HosTIME)</th><th class="n">Rota cost</th><th class="n">Paid (Xero)</th><th class="n">Rota − paid</th><th class="n">Cost in P&L</th><th class="n">Per hour</th><th>Note</th></tr>
   ${ppl.map((p) => `<tr><td><b>${esc(p.n)}</b></td><td>${esc(p.dept)}</td><td class="muted">${esc(p.xdept)}</td><td>${p.type}</td><td class="n">${p.shifts || "—"}</td><td class="n">${p.h ? p.h + "h" : "—"}</td><td class="n">${p.clocks ? `${Math.round(p.ch * 10) / 10}h <span class="muted small">${p.cd} day${p.cd === 1 ? "" : "s"}${p.ns ? " · " + p.ns + " no-show" + (p.ns > 1 ? "s" : "") : ""}${p.extra ? " · " + p.extra + " not on rota" : ""}</span>` : '<span class="muted small">doesn\'t clock in</span>'}</td><td class="n">${p.type === "hourly" && p.plan ? gbp(p.plan) : p.type === "salaried" ? '<span class="muted">salary</span>' : "—"}</td><td class="n">${p.pay ? gbp(p.pay) : "—"}</td>
     <td class="n ${p.type === "hourly" && p.pay && Math.abs(p.plan - p.pay) > 150 ? "gp-warn" : ""}">${p.type === "hourly" && p.pay ? (p.plan - p.pay >= 0 ? "+" : "") + gbp(p.plan - p.pay) : ""}</td><td class="n"><b>${gbp(p.cost)}</b></td><td class="n">${(p.wh || p.h) ? gbp(p.cost / (p.wh || p.h)) : "—"}</td><td class="small muted" style="min-width:220px">${esc([p.note, sbWhy(sb, m, p)].filter(Boolean).join(" · "))}</td></tr>`).join("")}
   <tr class="foot"><td colspan="4"><b>${ppl.length} people</b></td><td class="n">${ppl.reduce((t, p) => t + p.shifts, 0)}</td><td class="n">${Math.round(ppl.reduce((t, p) => t + p.h, 0))}h</td><td class="n">${Math.round(ppl.reduce((t, p) => t + (p.ch || 0), 0))}h</td><td class="n">${gbp(ppl.filter((p) => p.type === "hourly").reduce((t, p) => t + p.plan, 0))}</td><td class="n">${gbp(ppl.reduce((t, p) => t + p.pay, 0))}</td><td></td><td class="n"><b>${gbp(ppl.reduce((t, p) => t + p.cost, 0))}</b></td><td></td><td></td></tr></table></div>
   <p class="muted small" style="margin-top:8px">Cost in P&L = their Xero pay plus their share of employer costs (×${(M.dept.Kitchen.up || 1).toFixed(2)} Kitchen, ×${(M.dept.Restaurant.up || 1).toFixed(2)} Restaurant, ×${(M.dept.Bar.up || 1).toFixed(2)} Bar this month), put on the days they were on the rota in proportion to their hours. Each person appears once: rota nicknames (Stelios, Niven, Ash, "David - Head chef", Manjinder) are joined to their Xero name.</p></div>
  ${(() => { const ht = sb.hostime; if (!ht) return `<div class="card"><h2>${nm(m)}: clock-ins</h2><p class="muted small">No HosTIME export loaded, so the days come from the rota. Add the HosTIME export with the workbook (Update from the staffing workbook, below) to use what people actually clocked.</p></div>`;
    const cl = M.people.filter((p) => p.clocks), no = M.people.filter((p) => !p.clocks && p.shifts > 0), ns = M.people.filter((p) => p.ns), ex = M.people.filter((p) => p.extra);
    return `<div class="card"><h2>${nm(m)}: what HosTIME shows was actually worked</h2><p class="muted small" style="margin-top:-4px">From ${esc(ht.file || "the HosTIME export")}, ${OPS.label(ht.from)} to ${OPS.label(ht.to)}. Where someone clocked in, their clocked hours and times are used for that day; where they didn't, the rota is used. Someone who clocks in on most rota'd shifts and has no clock-in on a rota'd day is counted as not working it (no show). Their Xero pay for the month is then spread over the days they actually worked.</p>
     <table class="small"><tr><td style="width:220px"><b>Clock in (${cl.length})</b></td><td>${cl.map((p) => `${esc(p.n)} ${Math.round(p.ch)}h / ${p.cd} days`).join(" · ") || "—"}</td></tr>
     <tr><td><b>On the rota, don't use HosTIME (${no.length})</b></td><td>${no.map((p) => esc(p.n)).join(" · ") || "—"} <span class="muted">— their days come from the rota.</span></td></tr>
     <tr><td><b>No shows</b></td><td>${ns.map((p) => `${esc(p.n)} ${p.ns}`).join(" · ") || "none"}</td></tr>
     <tr><td><b>Clocked, not on the rota</b></td><td>${ex.map((p) => `${esc(p.n)} ${p.extra} day${p.extra > 1 ? "s" : ""}`).join(" · ") || "none"}</td></tr>
     ${ht.lost && ht.lost.length ? `<tr><td><b>Clocked in, name not matched</b></td><td>${ht.lost.map((x) => `${esc(x.n)} (${x.days} day${x.days > 1 ? "s" : ""})`).join(" · ")} <span class="muted">— the name in HosTIME could be more than one person or isn\'t in Xero (e.g. "David"); use full names in HosTIME.</span></td></tr>` : ""}</table></div>`; })()}
  ${(() => { const L = []; M.people.forEach((p) => { const w = sbWhy(sb, m, p); if (w) L.push([p.n, p.dept, w, Math.abs(p.pay - p.plan)]); });
    M.movedIn.forEach((x) => L.push([x.n, x.xdept, `Works F&B shifts but Xero pays them under ${x.xdept} (${Math.round(x.h)}h${x.share < 0.999 ? ", " + pct(x.share) + " of their hours" : ""}). Their F&B share (${gbp(x.amt)}) is added here; recode in payroll so Xero's F&B departments are right.`, x.amt]));
    M.spread.forEach((x) => L.push([x.n, "", x.sal ? `Salaried and on leave / off the rota all month: their ${gbp(x.amt)} salary is still a cost, spread evenly over the month.` : `Paid ${gbp(x.amt)} with no rota shifts this month — late pay for earlier shifts, holiday pay or a leaver's final pay. Spread evenly.`, x.amt]));
    M.notFound.forEach((x) => L.push([x.n, "", `On the F&B rota but not in Xero's pay — costed at rota hours × rate (${gbp(x.amt)}). Check they were paid, or under what name.`, x.amt]));
    M.people.filter((p) => p.type === "hourly" && p.h > 0 && p.pay > 0 && p.cost / p.h > 20 && !sbWhy(sb, m, p)).forEach((p) => L.push([p.n, p.dept, `Costs ${gbp(p.cost / p.h)} an hour against a £12.71 rota rate: Xero pay is high for the hours rota'd — check for unrecorded shifts or a different rate.`, 0]));
    if (!L.length) return "";
    return `<div class="card"><h2>${nm(m)}: things that don't line up, explained (${L.length})</h2><table>${L.sort((a, b) => b[3] - a[3]).map(([n, d, w]) => `<tr><td style="width:180px"><b>${esc(n)}</b>${d ? `<div class="muted small">${esc(d)}</div>` : ""}</td><td class="small">${esc(w)}</td></tr>`).join("")}</table></div>`; })()}`;
}

/* Revenue against staff cost, day by day. basis "fb": The Clarendon's food & drink sales vs F&B staff (Kitchen, Restaurant, Bar).
   basis "hotel": the whole hotel's revenue (Guestline) vs all staff, from the staffing workbook. Pounds on one chart, staff % on its own chart below. */
let SS_BASIS = "fb";
function ssRows(days) {
  const H = hotelDays();
  return days.map((d) => { if (SS_BASIS === "hotel") { const h = H[d]; return { d, wd: wdOf(d), have: !!h && h.rev > 0, rev: h ? h.rev : 0, staff: h ? h.staff : 0, hours: h ? h.hrs : 0, occ: h ? h.occ : null, people: null }; }
    const f = dayFacts(d), sb = S.docs.cfg__staffbook, inBook = !sb || (d >= sb.from && d <= sb.to); return { d, wd: f.wd, have: f.have && !!f.L && inBook, rev: f.sales, staff: f.labour, hours: f.hours, occ: H[d] ? H[d].occ : null, people: f.staffN, kit: f.kit, fob: f.fob }; });
}
function ssChart(host, R, cap) {
  const el = $(host); if (!el) return; const F = R;
  const W = Math.max(320, el.clientWidth || 800), H1 = 260, H2 = 140, padL = 62, padR = 10, padT = 12, padB = 28, iw = W - padL - padR;
  const bw = iw / Math.max(1, F.length), cx = (i) => padL + i * bw + bw / 2, every = Math.ceil(F.length / Math.max(2, Math.floor(iw / 50)));
  const fmt = (v) => "£" + Math.round(v).toLocaleString("en-GB");
  let max = Math.max(1, ...F.map((f) => Math.max(f.rev, f.staff))), minv = Math.min(0, ...F.map((f) => f.rev)); const st = niceStep(max / 5); max = Math.ceil(max / st) * st;
  minv = minv < 0 ? -Math.ceil(-minv / st) * st : 0; const ih = H1 - padT - padB, y = (v) => padT + ih - ((v - minv) / (max - minv)) * ih;
  const pcts = F.map((f) => (f.have && f.rev > 0 ? f.staff / f.rev : null)); let pmax = Math.max(0.5, ...pcts.filter((v) => v != null)); const pst = niceStep(pmax / 4); pmax = Math.ceil(pmax / pst) * pst;
  const ih2 = H2 - padT - padB, y2 = (v) => padT + ih2 - (v / pmax) * ih2;
  let g = "", xl = "", g2 = "", bars = "", hits = "";
  for (let v = minv; v <= max + 1e-9; v += st) g += `<line x1="${padL}" x2="${W - padR}" y1="${y(v)}" y2="${y(v)}" stroke="var(--line)"/><text x="${padL - 8}" y="${y(v) + 4}" text-anchor="end" font-size="11" fill="var(--muted)">${fmt(v)}</text>`;
  for (let v = 0; v <= pmax + 1e-9; v += pst) g2 += `<line x1="${padL}" x2="${W - padR}" y1="${y2(v)}" y2="${y2(v)}" stroke="var(--line)"/><text x="${padL - 8}" y="${y2(v) + 4}" text-anchor="end" font-size="11" fill="var(--muted)">${Math.round(v * 100)}%</text>`;
  F.forEach((f, i) => { if (i % every === 0) xl += `<text x="${cx(i)}" y="${H1 - 8}" text-anchor="middle" font-size="11" fill="var(--muted)">${WD[f.wd]} ${new Date(f.d + "T12:00:00Z").getUTCDate()}</text>`;
    const p = pcts[i], bw2 = Math.max(2, Math.min(16, bw * 0.6)); if (p != null) bars += `<rect x="${cx(i) - bw2 / 2}" y="${y2(p)}" width="${bw2}" height="${Math.max(1, y2(0) - y2(p))}" rx="2" fill="${p > cap ? "#b3261e" : "#2f7f76"}"/>`;
    hits += `<rect class="hit" data-i="${i}" x="${padL + i * bw}" y="0" width="${bw}" height="${H1 + H2}" fill="transparent"/>`; });
  const line = (k, c) => { let d = "", pen = false; F.forEach((f, i) => { if (!f.have) { pen = false; return; } d += (pen ? "L" : "M") + cx(i).toFixed(1) + "," + y(f[k]).toFixed(1); pen = true; }); return `<path d="${d}" fill="none" stroke="${c}" stroke-width="2" stroke-linejoin="round"/>`; };
  const lab = SS_BASIS === "hotel" ? ["Hotel revenue", "All staff"] : ["Food & drink sales", "F&B staff cost"];
  el.innerHTML = `<div class="legend"><span class="lg"><span class="dot" style="background:#1f6f8b"></span>${lab[0]}</span><span class="lg"><span class="dot" style="background:#7b5ea7"></span>${lab[1]}</span><span class="lg"><span class="dot" style="background:#2f7f76"></span>Staff % of ${SS_BASIS === "hotel" ? "revenue" : "sales"}</span><span class="lg"><span class="dot" style="background:#b3261e"></span>over ${Math.round(cap * 100)}%</span></div>
   <div style="position:relative"><svg width="${W}" height="${H1 + H2}" viewBox="0 0 ${W} ${H1 + H2}" role="img" aria-label="Revenue and staff cost by day, and staff cost as a percentage of revenue">
    ${g}${line("rev", "#1f6f8b")}${line("staff", "#7b5ea7")}${xl}<g transform="translate(0,${H1})">${g2}<line x1="${padL}" x2="${W - padR}" y1="${y2(cap)}" y2="${y2(cap)}" stroke="#b3261e" stroke-dasharray="4 4"/>${bars}</g>
    <line class="xh" x1="0" x2="0" y1="0" y2="${H1 + H2}" stroke="#1b2b3d" opacity="0"/>${hits}</svg><div class="tip" hidden></div></div>`;
  const tip = $(".tip", el), xh = $(".xh", el), svg = $("svg", el);
  $$(".hit", el).forEach((r) => { const show = () => { const i = +r.dataset.i, f = F[i], p = pcts[i], row = (l, v) => `<tr><td>${l}</td><td class="n"><b>${v}</b></td></tr>`;
    tip.innerHTML = `<b>${WDL[f.wd]} ${OPS.label(f.d).replace(/^\w+ /, "")}</b><table>${row(lab[0], gbp(f.rev))}${row(lab[1], gbp(f.staff))}${row("Staff %", p == null ? "—" : `<span style="color:${p > cap ? "#b3261e" : "#2f7f76"}">${pct(p)}</span>`)}
      ${row(f.rev - f.staff >= 0 ? "Left after staff" : "Staff cost more than sales by", gbp(Math.abs(f.rev - f.staff)))}${f.hours ? row("Rota hours", Math.round(f.hours) + "h") : ""}${f.hours && f.rev ? row("Revenue per hour", gbp(f.rev / f.hours)) : ""}${f.occ != null ? row("Occupancy", Math.round(f.occ) + "%") : ""}</table>`;
    tip.hidden = false; const x = cx(i); xh.setAttribute("x1", x); xh.setAttribute("x2", x); xh.setAttribute("opacity", 0.25); const tw = tip.offsetWidth; tip.style.left = Math.min(W - tw - 4, Math.max(0, x + 12 > W - tw ? x - tw - 12 : x + 12)) + "px"; tip.style.top = "6px"; };
    r.addEventListener("mouseenter", show); r.addEventListener("click", show); });
  svg.addEventListener("mouseleave", () => { tip.hidden = true; xh.setAttribute("opacity", 0); });
}
function ssSection(days) {
  const R = ssRows(days), neg = R.filter((r) => r.have && r.rev <= 0), have = R.filter((r) => r.have && r.rev > 0), cfg = OPS.plCfg(), cap = SS_BASIS === "hotel" ? (cfg.hotelStaffMax || 0.45) : (cfg.staffPctMax || 0.35);
  if (!have.length) return `<div class="card"><h2>Revenue against staff cost</h2><p class="muted">No days with both sales and staff cost in these dates.${SS_BASIS === "hotel" ? " Upload the staffing workbook on the Staff cost page for whole-hotel figures." : ""}</p></div>`;
  const rev = have.reduce((t, r) => t + r.rev, 0), staff = have.reduce((t, r) => t + r.staff, 0), avg = rev ? staff / rev : 0, hrs = have.reduce((t, r) => t + (r.hours || 0), 0);
  const over = have.filter((r) => r.rev && r.staff / r.rev > cap).sort((a, b) => b.staff / b.rev - a.staff / a.rev);
  const sorted = have.slice().sort((a, b) => b.rev - a.rev), q = Math.max(1, Math.round(have.length / 4)), busy = sorted.slice(0, q), quiet = sorted.slice(-q);
  const sumP = (A) => { const r = A.reduce((t, x) => t + x.rev, 0), s = A.reduce((t, x) => t + x.staff, 0), h = A.reduce((t, x) => t + (x.hours || 0), 0); return { r: r / A.length, s: s / A.length, p: r ? s / r : 0, h: h / A.length }; }, B = sumP(busy), Q = sumP(quiet);
  window._ss = R;
  return `<div class="card"><div class="row"><h2 style="margin:0">Revenue against staff cost, day by day</h2><span class="sp"></span><button class="btn ${SS_BASIS === "fb" ? "" : "ghost"} sm" onclick="SS_BASIS='fb';render()">Restaurant & bar</button><button class="btn ${SS_BASIS === "hotel" ? "" : "ghost"} sm" onclick="if(!S.docs.cfg__hotelday){toast('Whole hotel figures come from the staffing workbook — upload it on Staff cost first');nav('labour');}else{SS_BASIS='hotel';render()}">Whole hotel</button></div>
   <p class="muted small" style="margin:6px 0 10px">${SS_BASIS === "hotel" ? "Whole-hotel revenue from Guestline (rooms, food, spa, events) against every department's staff cost, from the staffing workbook." : "The Clarendon's food & drink sales (net of VAT, breakfast included) against Kitchen, Restaurant and Bar staff cost tied to Xero pay."} Like for like: only days with both sales and actual staff cost are counted — ${OPS.label(have[0].d)} to ${OPS.label(have[have.length - 1].d)}${R.length > have.length ? ` (${R.length - have.length} day${R.length - have.length === 1 ? "" : "s"} in the dates chosen left out: sales or staff not in yet)` : ""}. Example: ${gbp(have[0].rev)} in and ${gbp(have[0].staff)} of staff is ${pct(have[0].rev ? have[0].staff / have[0].rev : 0)}.</p>
   <div class="kpis"><div class="kpi"><div class="l">${SS_BASIS === "hotel" ? "Revenue" : "Sales"}</div><div class="v">${gbp(rev)}</div><div class="d">${gbp(rev / have.length)} a day · ${have.length} days</div></div>
    <div class="kpi"><div class="l">Staff cost</div><div class="v">${gbp(staff)}</div><div class="d">${gbp(staff / have.length)} a day</div></div>
    <div class="kpi"><div class="l">Staff % of ${SS_BASIS === "hotel" ? "revenue" : "sales"}</div><div class="v ${avg > cap ? "gp-bad" : "gp-ok"}">${pct(avg)}</div><div class="d">aim ${pct(cap)} or less</div></div>
    <div class="kpi"><div class="l">Days over ${pct(cap)}</div><div class="v ${over.length ? "gp-bad" : "gp-ok"}">${over.length} of ${have.length}</div><div class="d">${over.length ? gbp(over.reduce((t, r) => t + r.staff - r.rev * cap, 0)) + " of staff above the aim" : "none"}</div></div></div>
   ${neg.length ? `<div class="note" style="margin:8px 0"><b>${neg.length} day${neg.length === 1 ? "" : "s"} left out because sales came to nothing or less:</b> ${neg.map((r) => OPS.label(r.d) + " " + gbp(r.rev)).join(" · ")}. That's a hand-posted correction in Guestline larger than the day's takings — see the P&L "Adjustments" note.</div>` : ""}
   <div id="ssc"></div>
   <div class="two" style="margin-top:12px"><div><h3>Busiest quarter of days (${busy.length})</h3><table><tr><td>Average ${SS_BASIS === "hotel" ? "revenue" : "sales"}</td><td class="n"><b>${gbp(B.r)}</b></td></tr><tr><td>Average staff cost</td><td class="n">${gbp(B.s)}</td></tr><tr><td>Staff %</td><td class="n ${B.p > cap ? "gp-bad" : "gp-ok"}"><b>${pct(B.p)}</b></td></tr>${B.h ? `<tr><td>Rota hours a day</td><td class="n">${Math.round(B.h)}h</td></tr>` : ""}</table></div>
    <div><h3>Quietest quarter of days (${quiet.length})</h3><table><tr><td>Average ${SS_BASIS === "hotel" ? "revenue" : "sales"}</td><td class="n"><b>${gbp(Q.r)}</b></td></tr><tr><td>Average staff cost</td><td class="n">${gbp(Q.s)}</td></tr><tr><td>Staff %</td><td class="n ${Q.p > cap ? "gp-bad" : "gp-ok"}"><b>${pct(Q.p)}</b></td></tr>${Q.h ? `<tr><td>Rota hours a day</td><td class="n">${Math.round(Q.h)}h</td></tr>` : ""}</table></div></div>
   <p class="small" style="margin-top:8px">${B.h && Q.h ? `Quiet days take ${pct(Q.r / B.r)} of a busy day's ${SS_BASIS === "hotel" ? "revenue" : "sales"} but carry ${pct(Q.s / B.s)} of its staff cost and ${pct(Q.h / B.h)} of its rota hours${Q.p > cap ? ` — that's where the overstaffing is: matching quiet-day staff to ${pct(cap)} of sales would save about ${gbp(Math.max(0, Q.s - Q.r * cap) * quiet.length)} over these ${quiet.length} days` : ""}.` : ""}</p>
   <h3 style="margin-top:14px">Every day</h3><div class="scroll"><table><tr><th>Day</th><th class="n">${SS_BASIS === "hotel" ? "Revenue" : "Sales"}</th>${SS_BASIS === "fb" ? '<th class="n">Kitchen</th><th class="n">Restaurant & bar</th>' : ""}<th class="n">Staff cost</th><th class="n">Staff %</th><th class="n">Left after staff</th><th class="n">${SS_BASIS === "fb" ? "People" : "Occupancy"}</th><th class="n">Rota hours</th><th class="n">Per hour</th><th></th></tr>
   ${R.map((r) => { const p = r.have && r.rev > 0 ? r.staff / r.rev : null; return `<tr><td>${OPS.label(r.d)}</td><td class="n"><b>${r.have ? gbp(r.rev) : "—"}</b></td>${SS_BASIS === "fb" ? `<td class="n">${r.have ? gbp(r.kit) : "—"}</td><td class="n">${r.have ? gbp(r.fob) : "—"}</td>` : ""}<td class="n">${r.have ? gbp(r.staff) : "—"}</td><td class="n ${p != null && p > cap ? "gp-bad" : ""}"><b>${p != null ? pct(p) : "—"}</b></td><td class="n ${r.rev - r.staff < 0 ? "gp-bad" : ""}">${r.have ? gbp(r.rev - r.staff) : "—"}</td>
     <td class="n">${SS_BASIS === "fb" ? (r.people || "—") : r.occ != null ? Math.round(r.occ) + "%" : "—"}</td><td class="n">${r.hours ? Math.round(r.hours) + "h" : "—"}</td><td class="n">${r.hours && r.rev ? gbp(r.rev / r.hours) : "—"}</td><td>${p != null && p > cap ? '<span class="chip c-warn">over</span>' : ""}</td></tr>`; }).join("")}
   <tr class="foot"><td><b>Total</b></td><td class="n"><b>${gbp(rev)}</b></td>${SS_BASIS === "fb" ? `<td class="n">${gbp(have.reduce((t, r) => t + r.kit, 0))}</td><td class="n">${gbp(have.reduce((t, r) => t + r.fob, 0))}</td>` : ""}<td class="n"><b>${gbp(staff)}</b></td><td class="n"><b>${pct(avg)}</b></td><td class="n"><b>${gbp(rev - staff)}</b></td><td></td><td class="n">${Math.round(hrs)}h</td><td class="n">${hrs ? gbp(rev / hrs) : "—"}</td><td></td></tr></table></div>
   <p class="muted small" style="margin-top:6px">"Over" = staff cost above ${pct(cap)} of ${SS_BASIS === "hotel" ? "revenue" : "sales"} (change the aim in Settings). Totals only count days with both figures in.</p></div>`;
}

/* Where every figure comes from: automatic (Guestline, daily 06:20), live pulls (Xero) and uploads (staffing workbook, HosTIME/payroll), with dates covered */
function dataSources() {
  const t = (ms) => (ms ? new Date(ms).toLocaleString("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }) : "—"), yd = OPS.yesterday();
  const sd = Object.keys(S.docs).filter((k) => k.startsWith("sales__")).sort(), lr = S.docs.cfg__importlog, sb = S.docs.cfg__staffbook, up = S.docs.cfg__payroll, hd = S.docs.cfg__hotelday;
  const buys = Object.keys(S.docs).filter((k) => k.startsWith("buy__")).map((k) => S.docs[k]), bDates = buys.flatMap((b) => (b.lines || []).map((l) => l.d)).sort(), bAt = Math.max(0, ...buys.map((b) => b.at || 0));
  const rota = Object.keys(S.docs).filter((k) => k.startsWith("labour__") && S.docs[k].src === "rota").map((k) => k.slice(8)).sort();
  const row = (name, how, kind, at, from, to, used, ok) => `<tr><td><b>${name}</b></td><td><span class="chip ${kind === "Automatic" || kind === "Live" ? "c-blue" : "c-grey"}">${kind}</span><div class="muted small">${how}</div></td><td class="n">${t(at)}</td><td>${from ? OPS.label(from) + " – " + OPS.label(to) : "—"}</td><td class="small">${used}</td><td>${ok === null ? "" : ok ? '<b style="color:#2f7f76">✓</b>' : '<span class="chip c-warn">out of date</span>'}</td></tr>`;
  return `<div class="card"><h2>Where the figures come from</h2><p class="muted small" style="margin-top:-4px">Automatic = pulled every morning with no one doing anything. Live = pulled from the system when someone presses the button. Upload = a file someone gives the app; it only changes when a new file is uploaded.</p>
   <div class="scroll"><table><tr><th>Source</th><th>How it gets here</th><th class="n">Last brought in</th><th>Dates covered</th><th>Used for</th><th></th></tr>
   ${row("Guestline — till sales and breakfasts", "every morning at 06:20 (and the Refresh sales button)", "Automatic", lr && lr.lastRun, sd.length && sd[0].slice(7), sd.length && sd[sd.length - 1].slice(7), "Food and drink sales by item, breakfast covers, covers, busy days", sd.length && sd[sd.length - 1].slice(7) >= OPS.day(yd, -1))}
   ${row("Staffing workbook — rota by person, Xero pay by person and department", "Staff cost → Update from the staffing workbook", "Upload", sb && sb.at, sb && sb.from, sb && sb.to, "Staff cost (actual, tied to Xero), who worked, rota hours, Sales & staffing", sb ? sb.to >= OPS.day(yd, -7) : false)}
   ${row("Staffing workbook — whole hotel day by day", "comes with the workbook above", "Upload", hd && hd.at, sb && sb.from, sb && sb.to, "Whole hotel revenue, occupancy and all-staff cost (Sales & staffing → Whole hotel)", hd ? true : false)}
   ${row("HosTIME + payroll export", "Staff cost → Update from HosTIME and payroll", "Upload", up && up.at, up && up.from, up && up.to, sb ? "Replaced by the staffing workbook for the workbook's dates; only used outside them" : "Staff cost by person and shift", sb ? null : up ? up.to >= OPS.day(yd, -7) : false)}
   ${row("Guestline rota totals", "every morning at 06:20, for days with no staff upload", "Automatic", lr && lr.lastRun, rota[0], rota[rota.length - 1], "Staff cost estimate for days after the last staff upload (rota hours × rate, no names)", null)}
   ${(() => { const h = S.docs.cfg__hostime; return row("HosTIME — clock-ins", h && h.live ? "Staff cost → Clock-ins from HosTIME (live), with your HosPRO login" : "HosTIME export uploaded with the workbook", h && h.live ? "Live" : "Upload", h && h.at, h && h.from, h && h.to, "Who actually clocked in and when; no-shows; days worked", h ? h.to >= OPS.day(OPS.yesterday(), -2) : false); })()}
   ${(() => { const f = S.docs.cfg__forward; return row("Guestline — rooms on the books (next 90 nights)", "2027 Jan–Mar → Get latest from Guestline (HosBUSINESS sign-in)", "Live", f && f.at, f && f.from, f && f.to, "Forward rooms for the 2027 Jan–Mar plan", f ? Date.now() - f.at < 7 * 864e5 : false); })()}
   ${row("Xero — food and drinks purchases", "Food purchases → pull from Xero", "Live", bAt, bDates[0], bDates[bDates.length - 1], "Actual food cost and drinks cost (Actual purchases mode), Food purchases page", bDates.length ? bDates[bDates.length - 1] >= OPS.day(yd, -10) : false)}
   ${row("David's costings — Menu Builder", "Settings → Copy David's latest", "Upload", S.docs.cfg__sync && S.docs.cfg__sync.at, null, null, "Cost of each dish (Menu costing mode), staff meals", null)}
   ${row("Utilities", "set in P&L settings: £" + Math.round(OPS.plCfg().utilMonth == null ? 30000 : OPS.plCfg().utilMonth).toLocaleString("en-GB") + " a month × " + Math.round((OPS.plCfg().utilShare == null ? 0.3 : OPS.plCfg().utilShare) * 100) + "% F&B", "Fixed", null, null, null, "F&B share of utilities, per day", null)}
   ${row("Drinks cost", MODE() === "actual" ? "what was bought, from Xero (not a stocktake)" : Math.round((OPS.plCfg().drinkPct == null ? 0.3 : OPS.plCfg().drinkPct) * 100) + "% of drinks sales", "Fixed", null, null, null, "No stocktake loaded yet — opening + bought − closing stock replaces this once counts are in", null)}
   </table></div></div>`;
}

/* clock-ins brought straight from HosTIME (cfg__hostime_live, kept up to date by the Clarendon cloud function every hour) replace the export for their dates */
function htMergeLive(rows) { const L = S.docs.cfg__hostime_live; if (!L || !L.rowsJson) return rows; let live = []; try { live = JSON.parse(L.rowsJson); } catch (e) { return rows; }
  return (rows || []).filter((r) => r[2] < L.from || r[2] > L.to).concat(live); }
/* after new clock-ins arrive, rebuild the staff days from the saved workbook — once, quietly, when a manager opens the app */
async function sbAutoRebuild() {
  const b = S.docs.cfg__staffbook, raw = S.docs.cfg__sbraw, L = S.docs.cfg__hostime_live, H = S.docs.cfg__hostime; if (!b || !raw || !isMgr()) return;
  const P = S.docs.cfg__payroll_full, latest = Math.max((L && L.at) || 0, (H && H.at) || 0, (P && P.at) || 0); if (latest <= (b.at || 0) && b.ver === SB_VER) return;
  try { await staffBookUpload("auto"); } catch (e) { console.warn("auto rebuild", e); }
}
/* the clock-in for one person on one day, straight from the HosTIME data (used to show clock-ins even before the staff days are rebuilt) */
function clockFor(name, date) {
  if (!clockFor._k || clockFor._k !== ((S.docs.cfg__hostime_live || {}).at || 0) + ":" + ((S.docs.cfg__hostime || {}).at || 0)) { let base = []; try { base = JSON.parse((S.docs.cfg__hostime || {}).rowsJson || "[]"); } catch (e) {}
    const all = htMergeLive(base), by = {}; all.forEach((r) => (by[r[2]] = by[r[2]] || []).push(r)); clockFor._by = by; clockFor._k = ((S.docs.cfg__hostime_live || {}).at || 0) + ":" + ((S.docs.cfg__hostime || {}).at || 0); }
  const T = sbTok(name), hit = (clockFor._by[date] || []).filter((r) => { const R = sbTok(r[0]); R[0] = SB_ALIAS[R[0]] || R[0]; return R.length && T.some((t) => sbEq(t, R[0])) && (R.length < 2 || R.slice(1).some((x) => T.some((t) => sbEq(t, x)))); });
  if (!hit.length) return null; const h = hit.reduce((t, r) => t + (+r[5] || 0), 0), r0 = hit[0];
  return { h, clk: r0[3] !== "—" || r0[4] !== "—" ? `${r0[3]}–${r0[4]}` : "", st: hit.map((r) => r[6]).find((x) => x && !/not rostered|on time|^—$/i.test(x)) || "" };
}

/* ═════════ HosTIME LIVE — bring in clock-ins straight from HosTIME ═════════
   Clock-ins (clock_punches) can only be read by a HosPRO manager account, so this signs in a second, separate connection with your
   HosPRO email and password (the same as the HosTIME report). Nothing is stored except the hours, times and status by person and day;
   no photos. Only the days since the last HosTIME data are pulled again, then the staff days are rebuilt from the saved workbook. */
function hostimeLive() {
  const ht = S.docs.cfg__hostime, sb = S.docs.cfg__staffbook, yd = OPS.yesterday();
  const from = ht && ht.to ? OPS.day(ht.to < yd ? ht.to : yd, -2) : (sb ? sb.from : OPS.day(yd, -30)), to = OPS.day(yd, 1);
  modal(`<h2>Clock-ins from HosTIME</h2><p class="muted small">Sign in with your HosPRO manager login (the one for the HosTIME report). It's only used for this — The Clarendon stays signed in as it is.</p>
   <label class="l">HosPRO email or username</label><input class="in" id="htE" value="${esc((S.user || "").includes(".") ? S.user : "")}" autocomplete="username">
   <label class="l">Password or HosPRO code</label><input class="in" id="htP" type="password" autocomplete="current-password">
   <div class="f3"><div><label class="l">From</label><input class="in" type="date" id="htF" value="${from}"></div><div><label class="l">To</label><input class="in" type="date" id="htT" value="${to}"></div></div>
   <p class="err" id="htX" style="color:var(--bad);font-weight:700"></p>
   <div class="row" style="margin-top:12px"><span class="sp"></span><button class="btn ghost" onclick="closeModal()">Cancel</button><button class="btn gold" id="htGo">Bring in clock-ins</button></div>`);
  $("#htGo").onclick = async () => { const x = $("#htX"); let em = $("#htE").value.trim(); const pw = $("#htP").value, f = $("#htF").value, t = $("#htT").value;
    if (!em || !pw) return (x.textContent = "Enter your email and password."); if (!em.includes("@")) em += "@brandonhall.portal";
    try { x.style.color = "var(--muted)"; x.textContent = "Signing in…";
      const app2 = firebase.apps.find((a) => a.name === "hostime") || firebase.initializeApp(firebase.app().options, "hostime");
      try { await app2.auth().setPersistence(firebase.auth.Auth.Persistence.NONE); } catch (e) {}
      /* accept the HosPRO code (e.g. BHAK) the way the HosPRO portal does: it signs in with the code's portal password */
      let ok = false, lastE = null; for (const p of [...new Set([pw, pw.toUpperCase() + "01", pw.toUpperCase().replace(/^BH/, "") + "2026"])]) { try { await app2.auth().signInWithEmailAndPassword(em, p); ok = true; break; } catch (e) { lastE = e; } }
      if (!ok) throw lastE;
      x.textContent = "Reading clock-ins…";
      const snap = await app2.firestore().collection("clock_punches").where("date", ">=", f).where("date", "<=", t).get();
      const g = {}; snap.forEach((doc) => { const p = doc.data() || {}; const k = (p.name || p.staffCode || "?") + "||" + p.date; (g[k] = g[k] || { n: p.name || p.staffCode || "?", d: p.date, ps: [] }).ps.push({ type: p.type, ts: p.ts || "", time: p.time || "", mins: p.mins != null ? +p.mins : null }); });
      const tm = (p) => (p.mins != null ? p.mins : (() => { const m = /(\d{1,2}):(\d{2})/.exec(p.time || ""); return m ? +m[1] * 60 + +m[2] : null; })());
      const rows = Object.values(g).map((r) => { const ps = r.ps.sort((a, b) => a.ts.localeCompare(b.ts)); let first = null, last = null, open = null, mins = 0;
        ps.forEach((p) => { if (p.type === "in") { if (!first) first = p; open = p; } else if (p.type === "out") { last = p; if (open) { const d = tm(p) - tm(open); if (d > 0) mins += d; open = null; } } });
        return [r.n, "", r.d, first ? first.time : "—", last ? last.time : "—", Math.round(mins / 6) / 10, open ? "No clock-out" : ""]; });
      await app2.auth().signOut();
      const L0 = S.docs.cfg__hostime_live; let old = []; try { old = JSON.parse((L0 || {}).rowsJson || "[]"); } catch (e) {}
      const merged = old.filter((r) => r[2] < f || r[2] > t).concat(rows), dates = merged.map((r) => r[2]).sort();
      await OPS.put("cfg__hostime_live", { at: Date.now(), src: "HosTIME live (button)", from: dates[0], to: dates[dates.length - 1], rowsJson: JSON.stringify(merged), punches: snap.size });
      closeModal(); toast(`${snap.size} clock-ins brought in from HosTIME — updating the staff days…`);
      if (S.docs.cfg__sbraw) await staffBookUpload(true); else vLabour();
    } catch (e) { x.style.color = "var(--bad)"; x.textContent = /wrong-password|user-not-found|invalid-credential|invalid-login/i.test(e.code || e.message || "") ? "Email or password not recognised." : /permission/i.test(e.code || e.message || "") ? "This login can't read HosTIME — use a HosPRO manager login." : "Couldn't bring them in: " + (e.code || e.message); } };
}
