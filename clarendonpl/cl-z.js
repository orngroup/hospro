/* The Clarendon — Z receipts: upload & review (30 Dec 2026)
   The F&B front end of FinWatch. Staff upload the nightly till Zs (T1 Restaurant, T2 Bar), the TrustPay card-machine Z and the
   cash count; a manager reviews them against Guestline and signs the day off.
   - Uploads go to Firestore `finwatch_z`, one document per image (create-only; same fields as fin-z-upload.html).
   - Guestline's side comes from clarendon/gl__YYYY-MM-DD, copied each morning from gltest_days + gltest_items by the
     Clarendon cloud function (those two collections are staff-only, so the page can't read them directly).
   - Review state (typed figures, Z exceptions, exception statuses, sign-off, lock) lives in clarendon/zrev__YYYY-MM-DD.
   Service charge is staff money: it is checked, but never counted as revenue. */

/* 30 Dec: the nightly scan is ONE page — the Access Group consolidated Z (all terminals) with both card-machine TOTAL REPORT
   slips stuck beside it. So "Whole night" is the normal upload: one scan covers both parts, and the figures are typed split by part.
   Separate uploads (Z only, card slips only, or the old T1/T2) still work. */
const Z_TILLS = [["whole", "Whole night — Z + card machine slips (one scan)"], ["z", "Z report only (all terminals)"], ["trustpay", "Card machine slips only"], ["t1", "Terminal 1 only (old style)"], ["t2", "Terminal 2 only (old style)"], ["cash", "Cash count"], ["other", "Other"]];
const Z_PARTS = [["z", "Z report"], ["trustpay", "Card machines"]];
const Z_NEED = Z_PARTS.map((x) => x[0]);
const Z_FIG = [["net", "Sales total (before adjustments)"], ["service", "Service charge"], ["discounts", "Discounts (as a positive £)"], ["card", "Card"], ["voucher", "Voucher"], ["room", "Post to room"], ["other", "Other takings (e.g. zero screen close)"]];
const Z_MFIG = [["m1", "Card machine 1 (…2696)"], ["m2", "Card machine 2 (…2698)"]];
function zCovered(docs) { const h = new Set(docs.map((d) => d.till)); return { z: h.has("whole") || h.has("z") || (h.has("t1") && h.has("t2")), trustpay: h.has("whole") || h.has("trustpay") }; }
const zPartLabel = (t) => (Z_PARTS.find((x) => x[0] === t) || [t, zTillLabel(t)])[1];
const Z_XF = [["voids", "Voids"], ["corrections", "Corrections"], ["svcRemoved", "Service charge removed"], ["zeroBills", "Bills closed at £0"], ["zeroItems", "Items rung at £0"]];
const Z_ST = ["Open", "Explained", "Corrected", "Escalated", "Signed off"];
const Z_PKG = 35, Z_DISC = 0.15, Z_TOL = 1;     // DBB dinner £35 auto-posted; 15% food discount programme; £1 tolerance
const ZS = { date: null, files: [], till: "whole", cache: {} };
const zTillLabel = (t) => (Z_TILLS.find((x) => x[0] === t) || [t, t])[1];
const zDate = () => ZS.date || (ZS.date = OPS.yesterday());

/* ── storage: finwatch_z (create + read only) ── */
const ZLK = "cl_finwatch_z_local";
async function zLoad(date, force) {
  if (!force && ZS.cache[date]) return ZS.cache[date];
  let docs = [];
  if (fb && !DEMO && S.mode !== "local") { try { const q = await fb.db.collection("finwatch_z").where("date", "==", date).get(); q.forEach((d) => docs.push({ id: d.id, ...d.data() })); } catch (e) { toast("Couldn't read the Z uploads: " + (e.code || e.message)); } }
  else { try { docs = JSON.parse(localStorage.getItem(ZLK) || "[]").filter((d) => d.date === date); } catch (e) {} }
  docs.sort((a, b) => (a.till + a.uploadId + String(a.page).padStart(3, "0")).localeCompare(b.till + b.uploadId + String(b.page).padStart(3, "0")));
  return (ZS.cache[date] = docs);
}
async function zAdd(doc) {
  if (fb && !DEMO && S.mode !== "local") return fb.db.collection("finwatch_z").add(doc);
  const all = JSON.parse(localStorage.getItem(ZLK) || "[]"); all.push({ id: "local-" + Date.now() + Math.random().toString(36).slice(2, 6), ...doc }); localStorage.setItem(ZLK, JSON.stringify(all));
}
const zRev = (date) => S.docs["zrev__" + date] || { date, figures: {}, zx: {}, ex: {} };
async function zRevSave(date, r) { r.date = date; await OPS.put("zrev__" + date, r); }

/* ── images: photos compressed, PDFs rasterised (pdf.js, loaded only when a PDF is picked) ── */
function zLoadScript(src) { return new Promise((ok, no) => { const s = document.createElement("script"); s.src = src; s.onload = ok; s.onerror = no; document.head.appendChild(s); }); }
async function zPdfJs() { if (window.pdfjsLib) return window.pdfjsLib; await zLoadScript("https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.min.js");
  window.pdfjsLib.GlobalWorkerOptions.workerSrc = "https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js"; return window.pdfjsLib; }
function zShrink(source, w, h) { const k = Math.min(1, 1500 / Math.max(w, h)), c = document.createElement("canvas"); c.width = Math.round(w * k); c.height = Math.round(h * k);
  const g = c.getContext("2d"); g.fillStyle = "#fff"; g.fillRect(0, 0, c.width, c.height); g.drawImage(source, 0, 0, c.width, c.height); return c.toDataURL("image/jpeg", 0.62); }
async function zFileToImages(file) {
  if (/pdf$/i.test(file.type) || /\.pdf$/i.test(file.name)) {
    const pdfjs = await zPdfJs(), pdf = await pdfjs.getDocument({ data: await file.arrayBuffer() }).promise, out = [];
    for (let p = 1; p <= pdf.numPages; p++) { const page = await pdf.getPage(p), vp = page.getViewport({ scale: 2 }), c = document.createElement("canvas"); c.width = vp.width; c.height = vp.height;
      await page.render({ canvasContext: c.getContext("2d"), viewport: vp }).promise; out.push(zShrink(c, c.width, c.height)); }
    return out;
  }
  const url = URL.createObjectURL(file);
  try { const img = await new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = url; }); return [zShrink(img, img.naturalWidth, img.naturalHeight)]; }
  finally { URL.revokeObjectURL(url); }
}

/* ── Upload page (F&B staff, supervisors, managers) ── */
async function vZUpload() {
  const date = zDate(), docs = await zLoad(date), have = new Set(docs.map((d) => d.till)), cov = zCovered(docs), miss = Z_NEED.filter((t) => !cov[t]);
  const groups = {}; docs.forEach((d) => (groups[d.uploadId] = groups[d.uploadId] || []).push(d));
  $("#app").innerHTML = `<div class="row"><div><h1>Upload a Z</h1><p class="sub" style="margin:0">Scan or photograph last night's Z report with the card machine slips — one scan for the whole night is fine. No Z, no close.</p></div><span class="sp"></span>${isMgr() ? `<button class="btn ghost" onclick="nav('zreview')">Review & sign off ›</button>` : ""}</div>
  <div class="card"><div class="f3">
    <div><label class="l">Trading date</label><input class="in" type="date" id="zd" value="${date}" max="${OPS.today ? OPS.today() : new Date().toISOString().slice(0, 10)}"></div>
    <div><label class="l">Till / source</label><select class="in" id="zt">${Z_TILLS.map(([k, l]) => `<option value="${k}" ${ZS.till === k ? "selected" : ""}>${l}${have.has(k) ? " — uploaded ✓" : ""}</option>`).join("")}</select></div>
    <div><label class="l">Photos or PDF of the Z</label><input class="in" type="file" id="zf" accept="image/*,application/pdf" multiple capture="environment"></div></div>
   <div id="zprev" class="zthumbs"></div>
   <details style="margin-top:10px" open><summary class="small"><b>Type the totals</b> (optional — lets the checks run straight away)</summary><div id="zfigs">${zFigForm(ZS.till)}</div></details>
   <label class="l" style="margin-top:10px">Note (optional)</label><input class="in" id="zn" placeholder="e.g. T2 closed late, one bill moved to room 112">
   <div class="row" style="margin-top:12px"><button class="btn" id="zgo">Upload</button><span class="muted small" id="zmsg"></span></div></div>
  <div class="card"><div class="row"><h2 style="margin:0">Already uploaded for ${OPS.label(date)}</h2><span class="sp"></span>
    ${miss.length ? `<span class="chip c-bad">Still needed: ${miss.map(zTillLabel).join(", ")}</span>` : '<span class="chip c-ok">All Zs in — ready to close</span>'}</div>
   ${Object.keys(groups).length ? Object.values(groups).map((g) => `<div class="zup"><div><b>${esc(g[0].tillLabel || zTillLabel(g[0].till))}</b> <span class="muted small">· ${g.length} page${g.length > 1 ? "s" : ""} · ${esc(g[0].by || "")} · ${new Date(g[0].at).toLocaleString("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}</span>${g[0].notes ? `<div class="small">${esc(g[0].notes)}</div>` : ""}</div>
      <div class="zthumbs">${g.map((d) => `<img src="${d.img}" alt="Z page ${d.page}" onclick="zZoom(this.src)">`).join("")}</div></div>`).join("") : '<p class="muted">Nothing yet.</p>'}</div>`;
  $("#zd").onchange = (e) => { ZS.date = e.target.value; vZUpload(); };
  $("#zt").onchange = (e) => { ZS.till = e.target.value; $("#zfigs").innerHTML = zFigForm(ZS.till); };
  $("#zf").onchange = async (e) => { ZS.files = []; $("#zprev").innerHTML = '<span class="muted small">Preparing…</span>'; try { for (const f of e.target.files) ZS.files.push(...(await zFileToImages(f))); } catch (er) { toast("Couldn't read that file: " + er.message); }
    $("#zprev").innerHTML = ZS.files.map((s) => `<img src="${s}">`).join("") + (ZS.files.length ? `<span class="muted small">${ZS.files.length} page${ZS.files.length > 1 ? "s" : ""} · ${Math.round(ZS.files.reduce((t, s) => t + s.length * 0.75, 0) / 1024)} KB</span>` : ""); };
  $("#zgo").onclick = async () => {
    if (!ZS.files.length) return toast("Add a photo or PDF of the Z first.");
    const till = $("#zt").value, figures = zReadFigForm(till);
    if (have.has(till) && !confirm(`${zTillLabel(till)} already has a Z for ${OPS.label(date)}. Upload another as well?`)) return;
    const uploadId = "z" + Date.now().toString(36) + Math.random().toString(36).slice(2, 6), at = new Date().toISOString(), pages = ZS.files.length;
    $("#zgo").disabled = true; $("#zmsg").textContent = "Uploading…";
    try { for (let i = 0; i < pages; i++) { const d = { uploadId, date, till, tillLabel: zTillLabel(till), page: i + 1, pages, img: ZS.files[i], label: `${zTillLabel(till)} — ${date} — page ${i + 1}/${pages}`, notes: $("#zn").value.trim(), by: S.user, at, source: "web-upload", status: "uploaded" };
        if (i === 0 && Object.keys(figures).length) d.figures = figures; await zAdd(d); $("#zmsg").textContent = `Uploading… ${i + 1}/${pages}`; }
      ZS.files = []; toast(`${zTillLabel(till)} uploaded — reading the Z…`); await zLoad(date, true); vZUpload();
      const rd = await zReadNow(date); if (rd) toast(rd);
    } catch (er) { toast("Upload failed: " + (er.code || er.message)); $("#zgo").disabled = false; $("#zmsg").textContent = ""; }
  };
}
/* figure boxes, split by part: the Z report (Access Group consolidated) and the two card machines */
function zFigForm(till) {
  const zPart = ["whole", "z", "t1", "t2"].includes(till), mPart = ["whole", "trustpay"].includes(till), cash = till === "cash";
  const box = (part, k, l) => `<div><label class="l">${l}</label><input class="in zfig" data-p="${part}" data-k="${k}" inputmode="decimal" placeholder="£"></div>`;
  return (zPart ? `<h3 style="margin:10px 0 4px">Z report${till === "whole" ? " (the long Access Group slip)" : ""}</h3><p class="muted small" style="margin:0 0 6px">Sales total from <b>Sales Groups → Total</b>; service charge and discounts from <b>Adjustments + Discounts</b>; the rest from <b>Takings</b>.</p><div class="f3">${Z_FIG.map(([k, l]) => box(till === "whole" ? "z" : till, k, l)).join("")}</div>` : "")
    + (mPart ? `<h3 style="margin:12px 0 4px">Card machine slips (TOTAL REPORT)</h3><p class="muted small" style="margin:0 0 6px">The <b>TOTAL</b> line under Shift totals on each slip (after any refund).</p><div class="f3">${Z_MFIG.map(([k, l]) => box("trustpay", k, l)).join("")}</div>` : "")
    + (cash ? `<div class="f3">${box("cash", "cash", "Cash counted")}</div>` : "")
    + (!zPart && !mPart && !cash ? '<p class="muted small">No totals needed for this one.</p>' : "");
}
function zReadFigForm(till) {   // whole-night uploads store figures by part: {z:{…}, trustpay:{m1, m2, card}}
  const by = {}; $$(".zfig").forEach((i) => { const v = num(i.value); if (v != null) (by[i.dataset.p] = by[i.dataset.p] || {})[i.dataset.k] = v; });
  if (by.trustpay && by.trustpay.card == null && (by.trustpay.m1 != null || by.trustpay.m2 != null)) by.trustpay.card = +((by.trustpay.m1 || 0) + (by.trustpay.m2 || 0)).toFixed(2);
  if (till === "whole") return Object.keys(by).length ? by : {};
  return by[till] || {};
}
/* ── reading the scan: the cloud function clarendonZRead reads the Z with Gemini and writes clarendon/zocr__<date> ── */
async function zReadNow(date) {
  if (!fb || DEMO || S.mode === "local") return null;
  try { const r = await fetch(GL.BASE + "clarendonZRead", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ date }) }), j = await r.json().catch(() => ({}));
    try { const d = await fb.db.collection("clarendon").doc("zocr__" + date).get(); if (d.exists) S.docs["zocr__" + date] = d.data(); const g = await fb.db.collection("clarendon").doc("gl__" + date).get(); if (g.exists) S.docs["gl__" + date] = g.data(); } catch (e) {}
    const x = ((j.read || [])[0]) || {};
    if (!r.ok || !j.ok || !x.ok) return "Couldn't read the Z automatically" + (x.error || j.error ? ": " + String(x.error || j.error).slice(0, 120) : "") + " — type the totals on Z receipts & close.";
    return `Z read: sales ${gbp((x.z || {}).net)}, card ${gbp((x.z || {}).card)}, machines ${gbp((x.trustpay || {}).card)}${x.balanced === false ? " — doesn't balance, check it" : ""}`;
  } catch (e) { return "Couldn't reach the Z reader (clarendonZRead isn't deployed or isn't answering) — the upload is saved; press Read the scan once it's deployed."; }
}
async function zReadAgain(date) { const b = $("#zrr"); if (b) { b.disabled = true; b.textContent = "Reading…"; } const m = await zReadNow(date); if (m) toast(m); vZDay(); }
function zOcrCard(date) {
  const O = S.docs["zocr__" + date]; if (!O) return "";
  const when = new Date(O.at).toLocaleString("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
  if (!O.ok) return `<div class="zex"><b>Couldn't read the scan automatically</b> <span class="muted small">(${when})</span><div class="small">${esc(O.error || "")}</div><div class="small">Type the totals under Z figures instead.</div></div>`;
  return `<div class="zex info ${O.balanced ? "done" : ""}"><div class="row" style="gap:8px"><b>Read from the scan</b><span class="muted small">${when} · ${O.pages} page${O.pages > 1 ? "s" : ""}</span><span class="sp"></span><span class="chip ${O.balanced ? "c-ok" : "c-warn"}">${O.balanced ? "Z balances" : "check the figures"}</span></div>
    <div class="small">Sales ${gbp((O.z || {}).net)} · service ${gbp((O.z || {}).service || 0)} · discounts ${gbp((O.z || {}).discounts || 0)} · card ${gbp((O.z || {}).card)} · voucher ${gbp((O.z || {}).voucher || 0)} · room ${gbp((O.z || {}).room || 0)}${(O.z || {}).other ? ` · other ${gbp(O.z.other)}` : ""}</div>
    <div class="small">Card machines: ${(O.machines || []).map((m) => `…${String(m.terminal).slice(-4)} ${gbp(m.total)}${m.refund ? ` (refund ${gbp(m.refund)})` : ""}`).join(" · ") || "none found"}</div>
    ${(O.warnings || []).length ? `<div class="small" style="color:#8a5a00">⚠ ${O.warnings.map(esc).join(" · ")}</div>` : ""}
    <div class="small muted">Read automatically — check against the image. Anything typed below wins.</div></div>`;
}

/* ── Summary report: every night in a date range, Z vs card machines vs Guestline ── */
const ZSUM = { from: null, to: null };
function zDayRow(d) {
  const docsMeta = (ZS.cache[d] || null), O = S.docs["zocr__" + d], R = S.docs["zrev__" + d] || {}, G = S.docs["gl__" + d];
  const tills = docsMeta ? docsMeta.map((x) => x.till) : (O && O.tills) || [], cov = zCovered(tills.map((t) => ({ till: t }))), F = zFigs(d, docsMeta || []), z = F.z || {}, m = F.trustpay || {};
  const p = (G && G.pay) || {}, bacs = -(p.BACS || 0), zCard = -Object.entries(p).filter(([k]) => /^Z_(?!CASH)/.test(k)).reduce((s, [, v]) => s + v, 0);
  const ex = docsMeta ? zChecks(d, docsMeta) : [], open = ex.filter((e) => e.bad && !/^missing-/.test(e.key) && ((R.ex || {})[e.key] || {}).status !== "Signed off").length;   // a missing Z shows as "No Z", not as checks
  return { d, up: cov.z && cov.trustpay, part: cov.z || cov.trustpay, z, m, G, bacs, zCard, sales: z.net != null ? z.net - (z.discounts || 0) : null, gSales: G ? (G.till || {}).sales || 0 : null, gSvc: G ? (G.till || {}).svc || 0 : null, open, nEx: ex.length, locked: !!R.locked, submitted: R.submitted || null };
}
async function vZSummary() {
  const y = OPS.yesterday(); ZSUM.to = ZSUM.to || y; ZSUM.from = ZSUM.from || y.slice(0, 8) + "01";
  $("#app").innerHTML = '<p class="muted">Loading the uploads…</p>';
  const days = OPS.days(ZSUM.from, ZSUM.to); await zLoadRange(ZSUM.from, ZSUM.to);
  const R = days.map(zDayRow), T = (f) => R.reduce((s, r) => s + (f(r) || 0), 0), dif = (a, b) => (a == null || b == null ? null : a - b);
  const cls = (v) => (v != null && Math.abs(v) > Z_TOL ? "gp-bad" : "");
  const nUp = R.filter((r) => r.up).length, nBacs = R.filter((r) => r.G && r.zCard < Z_TOL && r.bacs > 0).length, withZ = R.filter((r) => r.z.net != null);
  const tSalesDiff = withZ.reduce((s, r) => s + (r.sales - (r.gSales || 0)), 0), tMach = R.filter((r) => r.m.card != null && r.z.card != null).reduce((s, r) => s + (r.m.card - r.z.card), 0);
  $("#app").innerHTML = `<div class="row"><div><h1>Z summary report</h1><p class="sub" style="margin:0">Every night in the range: the Z, the card machines and Guestline side by side. Click a night to open it.</p></div><span class="sp"></span><button class="btn ghost" onclick="nav('zreview')">‹ Month overview</button></div>
  <div class="card"><div class="row" style="gap:8px;flex-wrap:wrap"><label class="l" style="margin:0">From</label><input class="in" type="date" id="zsf" value="${ZSUM.from}" style="width:auto"><label class="l" style="margin:0">to</label><input class="in" type="date" id="zst" value="${ZSUM.to}" style="width:auto">
     <button class="btn ghost sm" onclick="ZSUM.from=OPS.day(OPS.yesterday(),-6);ZSUM.to=OPS.yesterday();vZSummary()">Last 7 nights</button><button class="btn ghost sm" onclick="ZSUM.from=OPS.yesterday().slice(0,8)+'01';ZSUM.to=OPS.yesterday();vZSummary()">This month</button>
     <span class="sp"></span><button class="btn ghost sm" onclick="zSumCsv()">Download CSV</button><button class="btn ghost sm" onclick="window.print()">Print</button></div>
   ${zKpis(R)}</div>
  <div class="card">${zTable(R)}</div>`;
  $("#zsf").onchange = (e) => { ZSUM.from = e.target.value; vZSummary(); }; $("#zst").onchange = (e) => { ZSUM.to = e.target.value; vZSummary(); };
  window._zsum = R;
}
function zTable(R) {
  const T = (f) => R.reduce((s, r) => s + (f(r) || 0), 0), dif = (a, b) => (a == null || b == null ? null : a - b), cls = (v) => (v != null && Math.abs(v) > Z_TOL ? "gp-bad" : "");
  const rows = R.map((r) => { const md = dif(r.m.card, r.z.card), sd = dif(r.sales, r.gSales), vd = dif(r.z.service, r.gSvc);
    return `<tr style="cursor:pointer" onclick="ZS.date='${r.d}';nav('zday')"><td style="white-space:nowrap">${OPS.label(r.d)}</td><td>${r.up ? "✓" : r.part ? "½" : '<span class="gp-bad">✗</span>'}</td>
      <td class="n">${gbp(r.z.net)}</td><td class="n">${r.z.discounts != null ? gbp(r.z.discounts) : "—"}</td><td class="n">${r.z.service != null ? gbp(r.z.service) : "—"}</td>
      <td class="n">${gbp(r.z.card)}</td><td class="n">${r.z.voucher ? gbp(r.z.voucher) : "—"}</td><td class="n">${r.z.room != null ? gbp(r.z.room) : "—"}</td>
      <td class="n">${gbp(r.m.card)}</td><td class="n ${cls(md)}">${md != null ? gbp(md) : "—"}</td>
      <td class="n">${r.gSales != null ? gbp(r.gSales) : "—"}</td><td class="n ${cls(sd)}">${sd != null ? gbp(sd) : "—"}</td><td class="n ${cls(vd)}">${vd != null ? gbp(vd) : "—"}</td>
      <td class="n ${r.zCard < Z_TOL && r.bacs > 0 ? "gp-bad" : ""}">${r.G ? (r.zCard < Z_TOL && r.bacs > 0 ? "BACS " + gbp(r.bacs) : "card codes ✓") : "—"}</td>
      <td>${r.locked ? "🔒 closed" : r.up ? (r.open ? `<span class="gp-bad">${r.open} to clear</span>` : "ready to close") : "—"}</td></tr>`; }).join("");
  const nUp = R.filter((r) => r.up).length, withZ = R.filter((r) => r.z.net != null), tSalesDiff = withZ.reduce((s, r) => s + (r.sales - (r.gSales || 0)), 0), tMach = R.filter((r) => r.m.card != null && r.z.card != null).reduce((s, r) => s + (r.m.card - r.z.card), 0);
  return `<div class="scroll"><table><tr><th>Night</th><th>Zs</th><th class="n">Z sales</th><th class="n">Discounts</th><th class="n">Service</th><th class="n">Z card</th><th class="n">Voucher</th><th class="n">Room</th><th class="n">Machines</th><th class="n">Machines − Z card</th><th class="n">Guestline sales</th><th class="n">Z − Guestline</th><th class="n">Service vs GL</th><th>Guestline payments</th><th>Status</th></tr>${rows}
   <tr style="font-weight:700"><td>Total</td><td>${nUp}/${R.length}</td><td class="n">${gbp(T((r) => r.z.net))}</td><td class="n">${gbp(T((r) => r.z.discounts))}</td><td class="n">${gbp(T((r) => r.z.service))}</td><td class="n">${gbp(T((r) => r.z.card))}</td><td class="n">${gbp(T((r) => r.z.voucher))}</td><td class="n">${gbp(T((r) => r.z.room))}</td><td class="n">${gbp(T((r) => r.m.card))}</td><td class="n">${gbp(tMach)}</td><td class="n">${gbp(T((r) => r.gSales))}</td><td class="n">${gbp(tSalesDiff)}</td><td></td><td></td><td></td></tr></table></div>
   <p class="muted small">Z sales = Sales Groups total less discounts. Figures come from the scan (read automatically), anything typed by the uploader, and anything a manager typed — in that order, the last winning. "½" = only one of the two parts uploaded.</p>`;
}
function zSumCsv() {
  const R = window._zsum || [], q = (v) => (v == null ? "" : typeof v === "number" ? v.toFixed(2) : `"${String(v).replace(/"/g, '""')}"`);
  const head = ["Date", "Zs in", "Z sales total", "Discounts", "Service", "Z card", "Voucher", "Room", "Other", "Machines", "Machines - Z card", "Guestline till sales", "Z sales less discounts - Guestline", "Guestline service", "Guestline BACS", "Guestline Z_ card", "Checks to clear", "Locked"];
  const lines = [head.join(",")].concat(R.map((r) => [r.d, r.up ? "yes" : r.part ? "part" : "no", r.z.net, r.z.discounts, r.z.service, r.z.card, r.z.voucher, r.z.room, r.z.other, r.m.card, r.m.card != null && r.z.card != null ? r.m.card - r.z.card : null, r.gSales, r.sales != null && r.gSales != null ? r.sales - r.gSales : null, r.gSvc, r.G ? r.bacs : null, r.G ? r.zCard : null, r.open, r.locked ? "yes" : "no"].map(q).join(",")));
  const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([lines.join("\n")], { type: "text/csv" })); a.download = `z-summary-${ZSUM.from}-to-${ZSUM.to}.csv`; a.click();
}


/* ── Month overview (the landing page of Z receipts & close): a calendar of the month, then the night-by-night table ── */
const ZM = { month: null };
async function zLoadRange(from, to) {   // one query for the whole range, cached per night
  const days = OPS.days(from, to); if (days.every((d) => ZS.cache[d])) return;
  if (fb && !DEMO && S.mode !== "local") { try { const q = await fb.db.collection("finwatch_z").where("date", ">=", from).where("date", "<=", to).get(), by = {}; q.forEach((d) => (by[d.data().date] = by[d.data().date] || []).push({ id: d.id, ...d.data() }));
      days.forEach((d) => (ZS.cache[d] = (by[d] || []).sort((a, b) => (a.till + a.uploadId + String(a.page).padStart(3, "0")).localeCompare(b.till + b.uploadId + String(b.page).padStart(3, "0"))))); return; } catch (e) { toast("Couldn't read the Z uploads: " + (e.code || e.message)); } }
  for (const d of days) await zLoad(d);
}
function zKpis(R) {
  const T = (f) => R.reduce((s, r) => s + (f(r) || 0), 0), withZ = R.filter((r) => r.z.net != null), nUp = R.filter((r) => r.up).length, past = R.filter((r) => r.d <= OPS.yesterday());
  const tSalesDiff = withZ.reduce((s, r) => s + (r.sales - (r.gSales || 0)), 0), mR = R.filter((r) => r.m.card != null && r.z.card != null), tMach = mR.reduce((s, r) => s + (r.m.card - r.z.card), 0);
  const nBacs = R.filter((r) => r.G && r.zCard < Z_TOL && r.bacs > 0).length, open = T((r) => r.open);
  return `<div class="kpis" style="margin-top:12px">
    <div class="kpi"><div class="l">Nights with Zs in</div><div class="v ${nUp >= past.length ? "gp-ok" : "gp-bad"}">${nUp} of ${past.length}</div><div class="d">${R.filter((r) => r.locked).length} closed and locked · ${withZ.length} with figures</div></div>
    <div class="kpi"><div class="l">Checks to clear</div><div class="v ${open ? "gp-bad" : "gp-ok"}">${open}</div><div class="d">across ${R.filter((r) => r.open).length} night${R.filter((r) => r.open).length === 1 ? "" : "s"}</div></div>
    <div class="kpi"><div class="l">Z sales less discounts</div><div class="v">${gbp(T((r) => r.sales))}</div><div class="d">${withZ.length ? `Guestline ${gbp(withZ.reduce((s, r) => s + (r.gSales || 0), 0))} on the same nights · ${gbp(tSalesDiff)} ${tSalesDiff >= 0 ? "more on the tills" : "more in Guestline"}` : "no Z figures yet"}</div></div>
    <div class="kpi"><div class="l">Card machines vs Z card</div><div class="v ${Math.abs(tMach) > Z_TOL ? "gp-bad" : "gp-ok"}">${mR.length ? gbp(tMach) : "—"}</div><div class="d">${mR.filter((r) => Math.abs(r.m.card - r.z.card) > Z_TOL).length} night(s) out · nights keyed as BACS: ${nBacs}</div></div></div>`;
}
async function vZReview() {
  const y = OPS.yesterday(); ZM.month = ZM.month || y.slice(0, 7);
  const [Y, M] = ZM.month.split("-").map(Number), first = `${ZM.month}-01`, dim = new Date(Date.UTC(Y, M, 0)).getUTCDate(), last = `${ZM.month}-${String(dim).padStart(2, "0")}`;
  $("#app").innerHTML = '<p class="muted">Loading the month…</p>';
  await zLoadRange(first, last < y ? last : y >= first ? y : first);
  const days = OPS.days(first, last), R = days.map((d) => (d <= y ? zDayRow(d) : { d, future: true, z: {}, m: {} }));
  const firstUp = (R.find((r) => r.part) || {}).d; R.forEach((r) => { if (!r.future && !r.part && (!firstUp || r.d < firstUp)) r.before = true; });
  const prev = new Date(Date.UTC(Y, M - 2, 1)).toISOString().slice(0, 7), next = new Date(Date.UTC(Y, M, 1)).toISOString().slice(0, 7), mName = new Date(Date.UTC(Y, M - 1, 15)).toLocaleDateString("en-GB", { month: "long", year: "numeric" });
  const lead = (new Date(first + "T12:00:00Z").getUTCDay() + 6) % 7;
  const tile = (r) => { if (r.future) return `<div class="zcal f"><b>${+r.d.slice(8)}</b></div>`;
    const st = r.locked ? ["ok", "🔒 Closed"] : r.before ? ["f", "no Z"] : !r.part ? ["bad", "No Z"] : !r.up ? ["warn", "Half in"] : r.submitted && r.open ? ["ok2", "Submitted — sign off"] : r.open ? ["warn", `${r.open} to clear`] : r.z.net == null ? ["warn", "Needs figures"] : ["ok2", "Ready to close"];
    const sd = r.sales != null && r.gSales != null ? r.sales - r.gSales : null, md = r.m.card != null && r.z.card != null ? r.m.card - r.z.card : null;
    return `<div class="zcal ${st[0]}" onclick="ZS.date='${r.d}';nav('zday')" title="Open ${OPS.label(r.d)}"><div class="row" style="gap:4px"><b>${+r.d.slice(8)}</b><span class="sp"></span><span class="small">${st[1]}</span></div>
      <div class="small">${r.z.net != null ? `Z ${gbp(r.sales)}` : r.gSales != null ? `GL ${gbp(r.gSales)}` : "&nbsp;"}</div>
      <div class="small">${sd != null && Math.abs(sd) > Z_TOL ? `<span class="gp-bad">vs GL ${gbp(sd)}</span>` : sd != null ? "matches GL ✓" : "&nbsp;"}${md != null && Math.abs(md) > Z_TOL ? ` · <span class="gp-bad">card ${gbp(md)}</span>` : ""}</div></div>`; };
  const past = R.filter((r) => !r.future), live = past.filter((r) => !r.before);
  $("#app").innerHTML = `<div class="row"><div><h1>Z receipts & close</h1><p class="sub" style="margin:0">The month at a glance. Click a night to see its scan, the checks against Guestline and to sign it off.</p></div><span class="sp"></span><button class="btn ghost" onclick="nav('zsummary')">Report for any dates</button><button class="btn ghost" onclick="nav('zupload')">Upload a Z ›</button></div>
  <div class="card"><div class="row" style="gap:8px"><button class="btn ghost sm" onclick="ZM.month='${prev}';vZReview()">‹</button><h2 style="margin:0">${mName}</h2><button class="btn ghost sm" onclick="ZM.month='${next}';vZReview()" ${next > y.slice(0, 7) ? "disabled" : ""}>›</button><span class="sp"></span>
     <span class="small"><span class="zkey ok"></span>closed <span class="zkey ok2"></span>ready <span class="zkey warn"></span>to do <span class="zkey bad"></span>no Z</span></div>
   ${zKpis(live.length ? live : past)}${firstUp ? `<p class="small muted" style="margin:6px 0 0">Counting from ${OPS.label(firstUp)}, the first night with a Z uploaded this month. Earlier nights are greyed.</p>` : ""}
   <div class="zgrid">${["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((d) => `<div class="small muted" style="text-align:center">${d}</div>`).join("")}${'<div></div>'.repeat(lead)}${R.map(tile).join("")}</div></div>
  <div class="card"><div class="row"><h2 style="margin:0">Night by night</h2><span class="sp"></span><button class="btn ghost sm" onclick="zSumCsv()">Download CSV</button><button class="btn ghost sm" onclick="window.print()">Print</button></div>${zTable(past)}</div>`;
  window._zsum = past; ZSUM.from = first; ZSUM.to = past.length ? past[past.length - 1].d : first;
}

function zZoom(src) { const d = document.createElement("div"); d.className = "zzoom"; d.innerHTML = `<img src="${src}">`; d.onclick = () => d.remove(); document.body.appendChild(d); }

/* ── the checks ── */
function zFigs(date, docs) {   // typed figures: the reviewer's own entries win, then the first upload that carried figures
  const r = zRev(date), out = {}, keys = ["z", "trustpay", "t1", "t2", "cash", "other"];
  const O = S.docs["zocr__" + date], ocr = O && O.ok ? { z: O.z, trustpay: O.trustpay } : {};
  keys.forEach((t) => { let up = {}; docs.forEach((d) => { if (!d.figures) return; const f = d.till === "whole" ? d.figures[t] : d.till === t ? d.figures : null; if (f && !Object.keys(up).length) up = f; });
    const f = { ...(ocr[t] || {}), ...up, ...((r.figures || {})[t] || {}) }; if (t === "trustpay" && (f.m1 != null || f.m2 != null) && ((r.figures || {}).trustpay || {}).card == null) f.card = +((f.m1 || 0) + (f.m2 || 0)).toFixed(2); if (Object.keys(f).length) out[t] = f; });
  return out;
}
function zChecks(date, docs) {
  const G = S.docs["gl__" + date], F = zFigs(date, docs), r = zRev(date), cov = zCovered(docs), ex = [], add = (key, title, detail, bad = true) => ex.push({ key, title, detail, bad });
  Z_NEED.filter((t) => !cov[t]).forEach((t) => add("missing-" + t, `Not uploaded: ${zPartLabel(t)}`, "No Z, no close — upload it on the Upload page (one scan of the whole night covers both)."));
  const zKeys = F.z ? ["z"] : ["t1", "t2"];
  zKeys.forEach((t) => { const f = F[t]; if (!f || f.net == null) return; const take = (f.card || 0) + (f.voucher || 0) + (f.room || 0) + (f.cash || 0) + (f.other || 0), sales = (f.net || 0) + (f.service || 0) - (f.discounts || 0);
    if (Math.abs(sales - take) > Z_TOL) add("balance-" + t, `${t === "z" ? "The Z report" : zTillLabel(t)} doesn't balance`, `Sales ${gbp(f.net)} + service ${gbp(f.service || 0)} − discounts ${gbp(f.discounts || 0)} = ${gbp(sales)}, but takings (card + voucher + room + other) = ${gbp(take)}: ${gbp(sales - take)} out.`);
    if (f.discounts && f.net && f.discounts / f.net > Z_DISC + 0.005) add("disc15-" + t, `${zTillLabel(t)}: discounts ${pct(f.discounts / f.net)} of sales`, `${gbp(f.discounts)} on ${gbp(f.net)} — over the 15% food discount. Check open discounts are package dinners or authorised.`, true); });
  const T = zKeys.map((t) => F[t]).filter(Boolean), sum = (k) => T.reduce((s, f) => s + (f[k] || 0), 0), hasT = T.length > 0;
  const M = F.trustpay; if (M && M.card != null && hasT && sum("card")) { const d = M.card - sum("card"); if (Math.abs(d) > Z_TOL) add("machines", "Card machines don't match the Z", `Card machine slips ${gbp(M.card)}${M.m1 != null || M.m2 != null ? ` (${gbp(M.m1 || 0)} + ${gbp(M.m2 || 0)})` : ""} vs Z card ${gbp(sum("card"))}: ${gbp(d)}. ${d < 0 ? "Less on the machines — a refund done on the machine, or a card payment rung on the till but not taken?" : "More on the machines — a payment taken on the machine but not closed to card on the till (left open, closed to room or to £0)?"}`); }
  if (!G) add("noguestline", "Guestline figures not in yet", "The morning copy of Guestline for this date isn't here yet (06:20 or Refresh sales).", false);
  if (G) {
    const p = G.pay || {}, zCard = -Object.entries(p).filter(([k]) => /^Z_(?!CASH)/.test(k)).reduce((s, [, v]) => s + v, 0), bacs = -(p.BACS || 0), zCash = -(p.Z_CASH || 0);
    const tillDirect = (G.till || {}).direct || 0, glCardTill = zCard;
    if (hasT && sum("card")) {
      const zc = sum("card");
      if (Math.abs(glCardTill - zc) > Z_TOL) {
        if (Math.abs(bacs - zc) <= Z_TOL || (glCardTill < Z_TOL && bacs > 0)) add("bacs", "Till card keyed as BACS in Guestline", `Till Z card ${gbp(zc)}; Guestline has ${gbp(glCardTill)} on the till card codes (Z_) and ${gbp(bacs)} as BACS. It should go to a card code (Z_VISA / Z_MASTER …), not BACS.`);
        else add("card", "Till card doesn't match Guestline", `Till Z card ${gbp(zc)} vs Guestline till card codes ${gbp(glCardTill)} (BACS ${gbp(bacs)}): ${gbp(zc - glCardTill)} out.`);
      }
    } else if (glCardTill < Z_TOL && bacs > 0 && Math.abs(bacs - tillDirect) <= Math.max(Z_TOL, tillDirect * 0.25)) add("bacs", "Till takings look keyed as BACS", `Guestline has nothing on the till card codes (Z_) but ${gbp(bacs)} as BACS, close to the ${gbp(tillDirect)} paid at the tills. Type the till Z card total to confirm.`);
    if (hasT && (sum("room") || (G.till || {}).room)) { const zr = sum("room"), gr = (G.till || {}).room || 0; if (Math.abs(zr - gr) > Z_TOL) add("room", "Posted to room doesn't match Guestline", `Till Z room ${gbp(zr)} vs Guestline till items charged to rooms ${gbp(gr)}: ${gbp(zr - gr)}.`); }
    if (hasT && sum("net")) { const zs = sum("net") - sum("discounts"), gs = (G.till || {}).sales || 0; if (Math.abs(zs - gs) > Z_TOL) add("sales", "Till sales don't match Guestline", `Till Z sales less discounts ${gbp(zs)} vs Guestline till food & drink ${gbp(gs)}: ${gbp(zs - gs)}${zs > gs ? " more on the tills (a bill not sent to Guestline?)" : " more in Guestline"}`); }
    if (hasT && (sum("service") || (G.till || {}).svc)) { const zv = sum("service"), gv = (G.till || {}).svc || 0; if (Math.abs(zv - gv) > Z_TOL) add("svc", "Service charge doesn't match Guestline", `Till Z service ${gbp(zv)} vs Guestline ${gbp(gv)}. Service charge is staff money, kept out of revenue.`); }
    if (hasT && sum("cash")) { const zc = sum("cash"); if (Math.abs(zc - zCash) > Z_TOL) add("cash", "Till cash doesn't match Guestline", `Till Z cash ${gbp(zc)} vs Guestline Z_CASH ${gbp(zCash)}.`); }
    const pkg = G.pkg || { q: 0, g: 0 }, allow = (pkg.q || 0) * Z_PKG;
    if (hasT && sum("discounts") > allow + Z_TOL) add("pkgdisc", "Discounts more than package dinners", `Discounts ${gbp(sum("discounts"))} vs ${pkg.q || 0} package dinners × £${Z_PKG} = ${gbp(allow)}: ${gbp(sum("discounts") - allow)} of discounts not covered by a package — check they were authorised.`);
    const tp = F.trustpay; if (tp && tp.card != null && glCardTill >= Z_TOL) {   // skipped while till card is keyed as BACS: BACS then mixes in reception payments, and "Card machines vs the Z" covers the machines
      const glAll = zCard - (p.PDQ_VISA || 0) - (p.PDQ_MC || 0) - (p.PDQ_AMEX || 0) + (glCardTill < Z_TOL ? bacs : 0); if (Math.abs(tp.card - glAll) > Z_TOL) add("trustpay", "TrustPay Z doesn't match Guestline card", `TrustPay card machine Z ${gbp(tp.card)} vs Guestline card at the tills and reception ${gbp(glAll)}: ${gbp(tp.card - glAll)}. £50 check-in holds and spa sales on the same machine can explain a difference.`); }
    ((G.till || {}).zero || []).forEach((z, i) => add("gzero-" + i, `Rung at £0: ${z.d}`, `${z.q} × ${z.d} on ${z.c} at £0 in Guestline — reason needed.`));
    ((G.hand || [])).filter((h) => Math.abs(h.g) > 0.5 && !/BRK$/.test(h.c)).forEach((h, i) => add("hand-" + i, `Posted by hand on ${h.c}: ${gbp(h.g)}`, `Typed in at reception rather than rung on the till — reason needed (correction, package, deposit?).`, false));
  }
  const zx = r.zx || {}; Z_XF.forEach(([k, l]) => { if (+zx[k] > 0) add("zx-" + k, `${l} on the Z: ${zx[k]}`, `From the Z report — each needs a manager's reason. ${esc(zx[k + "Why"] || "")}`); });
  return ex;
}

/* ── Review page (managers) ── */
async function vZDay() {
  const date = zDate(), docs = await zLoad(date), r = zRev(date), F = zFigs(date, docs), G = S.docs["gl__" + date], ex = zChecks(date, docs), st = (k) => ((r.ex || {})[k] || { status: "Open" });
  const cov = zCovered(docs), open = ex.filter((e) => e.bad && st(e.key).status !== "Signed off"), locked = !!r.locked, canLock = !locked && !open.length && Z_NEED.every((t) => cov[t]) && !!G && F.z != null && (F.z || {}).net != null;   // needs the Z figures (read or typed) and Guestline before a day can be closed
  const groups = {}; docs.forEach((d) => (groups[d.till] = groups[d.till] || []).push(d));
  const days = OPS.days(OPS.day(date, -6), date).reverse();
  $("#app").innerHTML = `<div class="row"><div><h1>${OPS.label(date)} — Z & close</h1><p class="sub" style="margin:0">Check the night's Zs against Guestline, explain every difference and sign the day off. Service charge is staff money and is kept out of revenue.</p></div><span class="sp"></span><button class="btn ghost" onclick="ZM.month='${date.slice(0, 7)}';nav('zreview')">‹ ${new Date(date + "T12:00:00Z").toLocaleDateString("en-GB", { month: "long" })} overview</button><button class="btn ghost" onclick="nav('zupload')">Upload a Z ›</button></div>
  <div class="card"><div class="row" style="gap:8px;flex-wrap:wrap"><input class="in" type="date" id="zrd" value="${date}" style="width:auto">
    ${days.map((d) => { const R = S.docs["zrev__" + d] || {}; return `<button class="chipbtn" style="${d === date ? "border-color:var(--bar);font-weight:700" : ""}" onclick="ZS.date='${d}';vZDay()">${OPS.label(d)} ${R.locked ? "🔒" : ""}</button>`; }).join("")}</div>
   <div class="kpis" style="margin-top:12px">
    <div class="kpi"><div class="l">Zs in</div><div class="v ${Z_NEED.every((t) => cov[t]) ? "gp-ok" : "gp-bad"}">${Z_NEED.filter((t) => cov[t]).length} of ${Z_NEED.length}</div><div class="d">${Z_NEED.map((t) => `${cov[t] ? "✓" : "✗"} ${zPartLabel(t)}`).join(" · ")}</div></div>
    <div class="kpi"><div class="l">To clear</div><div class="v ${open.length ? "gp-bad" : "gp-ok"}">${open.length}</div><div class="d">${ex.length} checks raised for this day</div></div>
    <div class="kpi"><div class="l">Guestline till sales</div><div class="v">${G ? gbp((G.till || {}).sales || 0) : "—"}</div><div class="d">${G ? `service ${gbp((G.till || {}).svc || 0)} · to rooms ${gbp((G.till || {}).room || 0)} · package dinners ${(G.pkg || {}).q || 0}` : "waiting for the morning copy"}</div></div>
    <div class="kpi"><div class="l">Day</div><div class="v">${locked ? "🔒 Closed" : "Open"}</div><div class="d">${locked ? `signed off by ${esc(r.locked.by)}, ${new Date(r.locked.at).toLocaleString("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}` : canLock ? "everything cleared — ready to close" : !G ? "waiting for Guestline before it can close" : !(F.z && F.z.net != null) ? "needs the Z figures (read the scan or type them)" : "clear the checks to close"}</div></div></div>
   ${locked ? "" : `<div class="row" style="margin-top:6px"><button class="btn" ${canLock ? "" : "disabled"} onclick="zLock('${date}')">Close and lock ${OPS.label(date)}</button></div>`}</div>
  ${docs.length ? `<div class="card"><div class="row"><h2 style="margin:0">The scan</h2><span class="sp"></span>${locked ? "" : `<button class="btn ghost sm" id="zrr" onclick="zReadAgain('${date}')">${S.docs["zocr__" + date] ? "Read the scan again" : "Read the scan"}</button>`}</div>${zOcrCard(date) || '<p class="muted small">Not read yet — press "Read the scan".</p>'}</div>` : ""}
  ${r.submitted && !locked ? `<div class="card" style="border-left:4px solid #2f7a4f"><b>Submitted for sign-off by ${esc(r.submitted.by)}</b> <span class="muted small">${new Date(r.submitted.at).toLocaleString("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}</span><div class="small">Read each reason below, then sign off each check and close the night.</div></div>` : ""}
  <div class="card"><h2>Checks (${ex.length})</h2>${ex.length ? ex.map((e) => { const s = st(e.key), mine = s.by === S.user; return `<div class="zex ${e.bad ? "" : "info"} ${s.status === "Signed off" ? "done" : ""}">
     <div class="row" style="gap:8px"><b>${esc(e.title)}</b><span class="sp"></span><span class="chip ${s.status === "Signed off" ? "c-ok" : s.status === "Open" ? (e.bad ? "c-bad" : "c-grey") : "c-warn"}">${s.status}</span></div>
     <div class="small">${e.detail}</div>
     ${s.note ? `<div class="small" style="margin-top:4px"><b>${esc(s.by || "")}:</b> ${esc(s.note)}</div>` : ""}${s.signedBy ? `<div class="small muted">Signed off by ${esc(s.signedBy)}</div>` : ""}
     ${locked || s.status === "Signed off" ? "" : `<div class="row" style="gap:6px;margin-top:6px;flex-wrap:wrap"><input class="in" id="zn-${e.key}" placeholder="Reason / what was done" style="flex:1;min-width:200px" value="${esc(s.note || "")}">
       ${["Explained", "Corrected", "Escalated"].map((x) => `<button class="btn ghost sm" onclick="zSet('${date}','${e.key}','${x}')">${x}</button>`).join("")}
       <button class="btn sm" ${s.status === "Open" || mine ? `disabled title="${mine ? "Someone else must sign off what you explained" : "Explain, correct or escalate it first"}"` : ""} onclick="zSet('${date}','${e.key}','Signed off')">Sign off</button></div>`}</div>`; }).join("") : '<p class="muted">No differences — the Zs and Guestline agree.</p>'}</div>
  <div class="card"><h2>Z figures</h2><p class="muted small">Typed by whoever uploaded, or here. Your entries here win. Balance check: sales + service − discounts = card + voucher + room + other.</p>
   <div class="scroll"><table><tr><th>Z report</th>${Z_FIG.map(([, l]) => `<th class="n">${l}</th>`).join("")}<th class="n">Balance</th></tr>
   ${(F.t1 || F.t2 ? ["z", "t1", "t2"] : ["z"]).map((t) => { const f = F[t] || {}, take = (f.card || 0) + (f.voucher || 0) + (f.room || 0) + (f.cash || 0) + (f.other || 0), bal = (f.net || 0) + (f.service || 0) - (f.discounts || 0) - take;
     return `<tr><td>${t === "z" ? "All terminals" : zTillLabel(t)}</td>${Z_FIG.map(([k]) => `<td class="n"><input class="in zrf" style="width:90px;text-align:right" data-t="${t}" data-k="${k}" value="${f[k] != null ? f[k] : ""}" ${locked ? "disabled" : ""}></td>`).join("")}<td class="n ${f.net != null && Math.abs(bal) > Z_TOL ? "gp-bad" : ""}">${f.net != null ? gbp(bal) : "—"}</td></tr>`; }).join("")}</table></div>
   <div class="scroll" style="margin-top:8px"><table><tr><th>Card machines</th>${Z_MFIG.map(([, l]) => `<th class="n">${l}</th>`).join("")}<th class="n">Total</th><th class="n">Z card</th><th class="n">Difference</th></tr>
   ${(() => { const m = F.trustpay || {}, zc = (F.z || {}).card != null ? F.z.card : (F.t1 || F.t2) ? ((F.t1 || {}).card || 0) + ((F.t2 || {}).card || 0) : null, tot = m.card;
     return `<tr><td>TOTAL REPORT slips</td>${Z_MFIG.map(([k]) => `<td class="n"><input class="in zrf" style="width:90px;text-align:right" data-t="trustpay" data-k="${k}" value="${m[k] != null ? m[k] : ""}" ${locked ? "disabled" : ""}></td>`).join("")}<td class="n">${tot != null ? gbp(tot) : "—"}</td><td class="n">${zc != null ? gbp(zc) : "—"}</td><td class="n ${tot != null && zc != null && Math.abs(tot - zc) > Z_TOL ? "gp-bad" : ""}">${tot != null && zc != null ? gbp(tot - zc) : "—"}</td></tr>`; })()}</table></div>
   <h3 style="margin:14px 0 6px">From the Z report (not in Guestline)</h3><div class="f3">${Z_XF.map(([k, l]) => `<div><label class="l">${l}</label><input class="in zrx" data-k="${k}" inputmode="numeric" value="${(r.zx || {})[k] || ""}" ${locked ? "disabled" : ""}></div>`).join("")}</div>
   ${locked ? "" : `<div class="row" style="margin-top:10px"><button class="btn" onclick="zSaveFigs('${date}')">Save figures</button></div>`}</div>
  <div class="card"><h2>Uploads (${docs.length} pages)</h2>${Object.keys(groups).length ? Object.entries(groups).map(([t, g]) => `<div class="zup"><div><b>${zTillLabel(t)}</b> <span class="muted small">· ${g.length} page${g.length > 1 ? "s" : ""} · by ${[...new Set(g.map((d) => d.by))].map(esc).join(", ")}</span>${g.filter((d) => d.notes).map((d) => `<div class="small">${esc(d.notes)}</div>`).slice(0, 1).join("")}</div><div class="zthumbs">${g.map((d) => `<img src="${d.img}" onclick="zZoom(this.src)">`).join("")}</div></div>`).join("") : '<p class="muted">No Zs uploaded for this date.</p>'}</div>
  ${G ? `<div class="card"><h2>Guestline for ${OPS.label(date)}</h2><div class="scroll"><table><tr><th>Payments</th><th class="n">£</th></tr>${Object.entries(G.pay || {}).sort().map(([k, v]) => `<tr><td>${esc(k)}${k === "BACS" ? ' <span class="muted small">(should not hold till card)</span>' : /^Z_/.test(k) ? ' <span class="muted small">(till)</span>' : ""}</td><td class="n">${gbp(-v)}</td></tr>`).join("")}</table></div>
     <p class="small muted">Till items: ${gbp((G.till || {}).sales || 0)} food & drink (${gbp((G.till || {}).direct || 0)} paid at the till, ${gbp((G.till || {}).room || 0)} charged to rooms), service ${gbp((G.till || {}).svc || 0)}. Package dinners posted by Guestline: ${(G.pkg || {}).q || 0} (${gbp((G.pkg || {}).g || 0)}).</p></div>` : ""}`;
  $("#zrd").onchange = (e) => { ZS.date = e.target.value; vZDay(); };
}
async function zSaveFigs(date) { const r = zRev(date); r.figures = r.figures || {}; $$(".zrf").forEach((i) => { const t = i.dataset.t, k = i.dataset.k, v = num(i.value); r.figures[t] = r.figures[t] || {}; if (v == null) delete r.figures[t][k]; else r.figures[t][k] = v; });
  r.zx = r.zx || {}; $$(".zrx").forEach((i) => { const v = num(i.value); if (v == null || !v) delete r.zx[i.dataset.k]; else r.zx[i.dataset.k] = v; }); await zRevSave(date, r); toast("Saved"); vZDay(); }
async function zSet(date, key, status) { const r = zRev(date); if (r.locked) return; r.ex = r.ex || {}; const cur = r.ex[key] || { status: "Open" }, note = ($("#zn-" + key) || {}).value || cur.note || "";
  if (status === "Signed off") { if (cur.status === "Open") return toast("Explain, correct or escalate it first."); if (cur.by === S.user) return toast("Someone else has to sign off what you explained."); r.ex[key] = { ...cur, status, signedBy: S.user, signedAt: Date.now() }; }
  else { if (!note.trim()) return toast("Add a reason first."); r.ex[key] = { status, note: note.trim(), by: S.user, at: Date.now() }; }
  await zRevSave(date, r); vZDay(); }
async function zLock(date) { const r = zRev(date); if (!confirm(`Close and lock ${OPS.label(date)}? Figures and checks can't be changed after this.`)) return; r.locked = { by: S.user, at: Date.now() }; await zRevSave(date, r); toast(`${OPS.label(date)} closed`); vZDay(); }
