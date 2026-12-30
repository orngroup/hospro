/* The Clarendon — Z receipts: upload & review (30 Dec 2026)
   The F&B front end of FinWatch. Staff upload the nightly till Zs (T1 Restaurant, T2 Bar), the TrustPay card-machine Z and the
   cash count; a manager reviews them against Guestline and signs the day off.
   - Uploads go to Firestore `finwatch_z`, one document per image (create-only; same fields as fin-z-upload.html).
   - Guestline's side comes from clarendon/gl__YYYY-MM-DD, copied each morning from gltest_days + gltest_items by the
     Clarendon cloud function (those two collections are staff-only, so the page can't read them directly).
   - Review state (typed figures, Z exceptions, exception statuses, sign-off, lock) lives in clarendon/zrev__YYYY-MM-DD.
   Service charge is staff money: it is checked, but never counted as revenue. */

const Z_TILLS = [["t1", "Terminal 1 (Restaurant)"], ["t2", "Terminal 2 (Bar)"], ["trustpay", "TrustPay card machine"], ["cash", "Cash count"], ["other", "Other"]];
const Z_NEED = ["t1", "t2", "trustpay"];
const Z_FIG = [["net", "Sales (gross, before discounts)"], ["service", "Service charge"], ["discounts", "Discounts"], ["card", "Card"], ["room", "Posted to room"], ["cash", "Cash"]];
const Z_XF = [["voids", "Voids"], ["corrections", "Corrections"], ["svcRemoved", "Service charge removed"], ["zeroBills", "Bills closed at £0"], ["zeroItems", "Items rung at £0"]];
const Z_ST = ["Open", "Explained", "Corrected", "Escalated", "Signed off"];
const Z_PKG = 35, Z_DISC = 0.15, Z_TOL = 1;     // DBB dinner £35 auto-posted; 15% food discount programme; £1 tolerance
const ZS = { date: null, files: [], till: "t1", cache: {} };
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
  const date = zDate(), docs = await zLoad(date), have = new Set(docs.map((d) => d.till)), miss = Z_NEED.filter((t) => !have.has(t));
  const groups = {}; docs.forEach((d) => (groups[d.uploadId] = groups[d.uploadId] || []).push(d));
  $("#app").innerHTML = `<div class="row"><div><h1>Upload a Z</h1><p class="sub" style="margin:0">Photograph or scan the end-of-night Z for each till and the TrustPay card machine. No Z, no close.</p></div><span class="sp"></span>${isMgr() ? `<button class="btn ghost" onclick="nav('zreview')">Review & sign off ›</button>` : ""}</div>
  <div class="card"><div class="f3">
    <div><label class="l">Trading date</label><input class="in" type="date" id="zd" value="${date}" max="${OPS.today ? OPS.today() : new Date().toISOString().slice(0, 10)}"></div>
    <div><label class="l">Till / source</label><select class="in" id="zt">${Z_TILLS.map(([k, l]) => `<option value="${k}" ${ZS.till === k ? "selected" : ""}>${l}${have.has(k) ? " — uploaded ✓" : ""}</option>`).join("")}</select></div>
    <div><label class="l">Photos or PDF of the Z</label><input class="in" type="file" id="zf" accept="image/*,application/pdf" multiple capture="environment"></div></div>
   <div id="zprev" class="zthumbs"></div>
   <details style="margin-top:10px"><summary class="small"><b>Type the Z totals</b> (optional — lets the balance check run straight away)</summary>
    <div class="f3" style="margin-top:8px">${Z_FIG.map(([k, l]) => `<div><label class="l">${l}</label><input class="in zfig" data-k="${k}" inputmode="decimal" placeholder="£"></div>`).join("")}</div></details>
   <label class="l" style="margin-top:10px">Note (optional)</label><input class="in" id="zn" placeholder="e.g. T2 closed late, one bill moved to room 112">
   <div class="row" style="margin-top:12px"><button class="btn" id="zgo">Upload</button><span class="muted small" id="zmsg"></span></div></div>
  <div class="card"><div class="row"><h2 style="margin:0">Already uploaded for ${OPS.label(date)}</h2><span class="sp"></span>
    ${miss.length ? `<span class="chip c-bad">Still needed: ${miss.map(zTillLabel).join(", ")}</span>` : '<span class="chip c-ok">All Zs in — ready to close</span>'}</div>
   ${Object.keys(groups).length ? Object.values(groups).map((g) => `<div class="zup"><div><b>${esc(g[0].tillLabel || zTillLabel(g[0].till))}</b> <span class="muted small">· ${g.length} page${g.length > 1 ? "s" : ""} · ${esc(g[0].by || "")} · ${new Date(g[0].at).toLocaleString("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}</span>${g[0].notes ? `<div class="small">${esc(g[0].notes)}</div>` : ""}</div>
      <div class="zthumbs">${g.map((d) => `<img src="${d.img}" alt="Z page ${d.page}" onclick="zZoom(this.src)">`).join("")}</div></div>`).join("") : '<p class="muted">Nothing yet.</p>'}</div>`;
  $("#zd").onchange = (e) => { ZS.date = e.target.value; vZUpload(); };
  $("#zt").onchange = (e) => (ZS.till = e.target.value);
  $("#zf").onchange = async (e) => { ZS.files = []; $("#zprev").innerHTML = '<span class="muted small">Preparing…</span>'; try { for (const f of e.target.files) ZS.files.push(...(await zFileToImages(f))); } catch (er) { toast("Couldn't read that file: " + er.message); }
    $("#zprev").innerHTML = ZS.files.map((s) => `<img src="${s}">`).join("") + (ZS.files.length ? `<span class="muted small">${ZS.files.length} page${ZS.files.length > 1 ? "s" : ""} · ${Math.round(ZS.files.reduce((t, s) => t + s.length * 0.75, 0) / 1024)} KB</span>` : ""); };
  $("#zgo").onclick = async () => {
    if (!ZS.files.length) return toast("Add a photo or PDF of the Z first.");
    const till = $("#zt").value, figures = {}; $$(".zfig").forEach((i) => { const v = num(i.value); if (v != null) figures[i.dataset.k] = v; });
    if (have.has(till) && !confirm(`${zTillLabel(till)} already has a Z for ${OPS.label(date)}. Upload another as well?`)) return;
    const uploadId = "z" + Date.now().toString(36) + Math.random().toString(36).slice(2, 6), at = new Date().toISOString(), pages = ZS.files.length;
    $("#zgo").disabled = true; $("#zmsg").textContent = "Uploading…";
    try { for (let i = 0; i < pages; i++) { const d = { uploadId, date, till, tillLabel: zTillLabel(till), page: i + 1, pages, img: ZS.files[i], label: `${zTillLabel(till)} — ${date} — page ${i + 1}/${pages}`, notes: $("#zn").value.trim(), by: S.user, at, source: "web-upload", status: "uploaded" };
        if (i === 0 && Object.keys(figures).length) d.figures = figures; await zAdd(d); $("#zmsg").textContent = `Uploading… ${i + 1}/${pages}`; }
      ZS.files = []; toast(`${zTillLabel(till)} Z uploaded`); await zLoad(date, true); vZUpload();
    } catch (er) { toast("Upload failed: " + (er.code || er.message)); $("#zgo").disabled = false; $("#zmsg").textContent = ""; }
  };
}
function zZoom(src) { const d = document.createElement("div"); d.className = "zzoom"; d.innerHTML = `<img src="${src}">`; d.onclick = () => d.remove(); document.body.appendChild(d); }

/* ── the checks ── */
function zFigs(date, docs) {   // typed figures: the reviewer's own entries win, then the first upload that carried figures
  const r = zRev(date), out = {}; Z_TILLS.forEach(([t]) => { const up = docs.find((d) => d.till === t && d.figures); const f = { ...((up && up.figures) || {}), ...((r.figures || {})[t] || {}) }; if (Object.keys(f).length) out[t] = f; }); return out;
}
function zChecks(date, docs) {
  const G = S.docs["gl__" + date], F = zFigs(date, docs), r = zRev(date), have = new Set(docs.map((d) => d.till)), ex = [], add = (key, title, detail, bad = true) => ex.push({ key, title, detail, bad });
  Z_NEED.filter((t) => !have.has(t)).forEach((t) => add("missing-" + t, `No Z uploaded: ${zTillLabel(t)}`, "No Z, no close — upload it on the Upload page."));
  ["t1", "t2"].forEach((t) => { const f = F[t]; if (!f || f.net == null) return; const take = (f.card || 0) + (f.room || 0) + (f.cash || 0), sales = (f.net || 0) + (f.service || 0) - (f.discounts || 0);
    if (Math.abs(sales - take) > Z_TOL) add("balance-" + t, `${zTillLabel(t)} doesn't balance`, `Sales ${gbp(f.net)} + service ${gbp(f.service || 0)} − discounts ${gbp(f.discounts || 0)} = ${gbp(sales)}, but takings (card + room + cash) = ${gbp(take)}: ${gbp(sales - take)} out.`);
    if (f.discounts && f.net && f.discounts / f.net > Z_DISC + 0.005) add("disc15-" + t, `${zTillLabel(t)}: discounts ${pct(f.discounts / f.net)} of sales`, `${gbp(f.discounts)} on ${gbp(f.net)} — over the 15% food discount. Check open discounts are package dinners or authorised.`, true); });
  const T = ["t1", "t2"].map((t) => F[t]).filter(Boolean), sum = (k) => T.reduce((s, f) => s + (f[k] || 0), 0), hasT = T.length > 0;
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
    const tp = F.trustpay; if (tp && tp.card != null) { const glAll = zCard - (p.PDQ_VISA || 0) - (p.PDQ_MC || 0) - (p.PDQ_AMEX || 0) + (glCardTill < Z_TOL ? bacs : 0); if (Math.abs(tp.card - glAll) > Z_TOL) add("trustpay", "TrustPay Z doesn't match Guestline card", `TrustPay card machine Z ${gbp(tp.card)} vs Guestline card at the tills and reception ${gbp(glAll)}: ${gbp(tp.card - glAll)}. £50 check-in holds and spa sales on the same machine can explain a difference.`); }
    ((G.till || {}).zero || []).forEach((z, i) => add("gzero-" + i, `Rung at £0: ${z.d}`, `${z.q} × ${z.d} on ${z.c} at £0 in Guestline — reason needed.`));
    ((G.hand || [])).filter((h) => Math.abs(h.g) > 0.5 && !/BRK$/.test(h.c)).forEach((h, i) => add("hand-" + i, `Posted by hand on ${h.c}: ${gbp(h.g)}`, `Typed in at reception rather than rung on the till — reason needed (correction, package, deposit?).`, false));
  }
  const zx = r.zx || {}; Z_XF.forEach(([k, l]) => { if (+zx[k] > 0) add("zx-" + k, `${l} on the Z: ${zx[k]}`, `From the Z report — each needs a manager's reason. ${esc(zx[k + "Why"] || "")}`); });
  return ex;
}

/* ── Review page (managers) ── */
async function vZReview() {
  const date = zDate(), docs = await zLoad(date), r = zRev(date), F = zFigs(date, docs), G = S.docs["gl__" + date], ex = zChecks(date, docs), st = (k) => ((r.ex || {})[k] || { status: "Open" });
  const open = ex.filter((e) => e.bad && st(e.key).status !== "Signed off"), locked = !!r.locked, canLock = !locked && !open.length && Z_NEED.every((t) => docs.some((d) => d.till === t));
  const groups = {}; docs.forEach((d) => (groups[d.till] = groups[d.till] || []).push(d));
  const days = OPS.days(OPS.day(date, -6), date).reverse();
  $("#app").innerHTML = `<div class="row"><div><h1>Z receipts & close</h1><p class="sub" style="margin:0">Check each night's Zs against Guestline, explain every difference and sign the day off. Service charge is staff money and is kept out of revenue.</p></div><span class="sp"></span><button class="btn ghost" onclick="nav('zupload')">Upload a Z ›</button></div>
  <div class="card"><div class="row" style="gap:8px;flex-wrap:wrap"><input class="in" type="date" id="zrd" value="${date}" style="width:auto">
    ${days.map((d) => { const R = S.docs["zrev__" + d] || {}; return `<button class="chipbtn" style="${d === date ? "border-color:var(--bar);font-weight:700" : ""}" onclick="ZS.date='${d}';vZReview()">${OPS.label(d)} ${R.locked ? "🔒" : ""}</button>`; }).join("")}</div>
   <div class="kpis" style="margin-top:12px">
    <div class="kpi"><div class="l">Zs in</div><div class="v ${Z_NEED.every((t) => groups[t]) ? "gp-ok" : "gp-bad"}">${Z_NEED.filter((t) => groups[t]).length} of ${Z_NEED.length}</div><div class="d">${Z_NEED.map((t) => `${groups[t] ? "✓" : "✗"} ${zTillLabel(t).split(" (")[0]}`).join(" · ")}</div></div>
    <div class="kpi"><div class="l">To clear</div><div class="v ${open.length ? "gp-bad" : "gp-ok"}">${open.length}</div><div class="d">${ex.length} checks raised for this day</div></div>
    <div class="kpi"><div class="l">Guestline till sales</div><div class="v">${G ? gbp((G.till || {}).sales || 0) : "—"}</div><div class="d">${G ? `service ${gbp((G.till || {}).svc || 0)} · to rooms ${gbp((G.till || {}).room || 0)} · package dinners ${(G.pkg || {}).q || 0}` : "waiting for the morning copy"}</div></div>
    <div class="kpi"><div class="l">Day</div><div class="v">${locked ? "🔒 Closed" : "Open"}</div><div class="d">${locked ? `signed off by ${esc(r.locked.by)}, ${new Date(r.locked.at).toLocaleString("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}` : canLock ? "everything cleared — ready to close" : "clear the checks to close"}</div></div></div>
   ${locked ? "" : `<div class="row" style="margin-top:6px"><button class="btn" ${canLock ? "" : "disabled"} onclick="zLock('${date}')">Close and lock ${OPS.label(date)}</button></div>`}</div>
  <div class="card"><h2>Checks (${ex.length})</h2>${ex.length ? ex.map((e) => { const s = st(e.key), mine = s.by === S.user; return `<div class="zex ${e.bad ? "" : "info"} ${s.status === "Signed off" ? "done" : ""}">
     <div class="row" style="gap:8px"><b>${esc(e.title)}</b><span class="sp"></span><span class="chip ${s.status === "Signed off" ? "c-ok" : s.status === "Open" ? (e.bad ? "c-bad" : "c-grey") : "c-warn"}">${s.status}</span></div>
     <div class="small">${e.detail}</div>
     ${s.note ? `<div class="small" style="margin-top:4px"><b>${esc(s.by || "")}:</b> ${esc(s.note)}</div>` : ""}${s.signedBy ? `<div class="small muted">Signed off by ${esc(s.signedBy)}</div>` : ""}
     ${locked || s.status === "Signed off" ? "" : `<div class="row" style="gap:6px;margin-top:6px;flex-wrap:wrap"><input class="in" id="zn-${e.key}" placeholder="Reason / what was done" style="flex:1;min-width:200px" value="${esc(s.note || "")}">
       ${["Explained", "Corrected", "Escalated"].map((x) => `<button class="btn ghost sm" onclick="zSet('${date}','${e.key}','${x}')">${x}</button>`).join("")}
       <button class="btn sm" ${s.status === "Open" || mine ? `disabled title="${mine ? "Someone else must sign off what you explained" : "Explain, correct or escalate it first"}"` : ""} onclick="zSet('${date}','${e.key}','Signed off')">Sign off</button></div>`}</div>`; }).join("") : '<p class="muted">No differences — the Zs and Guestline agree.</p>'}</div>
  <div class="card"><h2>Z figures</h2><p class="muted small">Typed by whoever uploaded, or here. Your entries here win. Balance check: sales + service − discounts = card + room + cash.</p>
   <div class="scroll"><table><tr><th>Till</th>${Z_FIG.map(([, l]) => `<th class="n">${l}</th>`).join("")}<th class="n">Balance</th></tr>
   ${["t1", "t2", "trustpay", "cash"].map((t) => { const f = F[t] || {}, take = (f.card || 0) + (f.room || 0) + (f.cash || 0), bal = (f.net || 0) + (f.service || 0) - (f.discounts || 0) - take;
     return `<tr><td>${zTillLabel(t)}</td>${Z_FIG.map(([k]) => `<td class="n"><input class="in zrf" style="width:96px;text-align:right" data-t="${t}" data-k="${k}" value="${f[k] != null ? f[k] : ""}" ${locked ? "disabled" : ""}></td>`).join("")}<td class="n ${(t === "t1" || t === "t2") && f.net != null && Math.abs(bal) > Z_TOL ? "gp-bad" : ""}">${(t === "t1" || t === "t2") && f.net != null ? gbp(bal) : "—"}</td></tr>`; }).join("")}</table></div>
   <h3 style="margin:14px 0 6px">From the Z report (not in Guestline)</h3><div class="f3">${Z_XF.map(([k, l]) => `<div><label class="l">${l}</label><input class="in zrx" data-k="${k}" inputmode="numeric" value="${(r.zx || {})[k] || ""}" ${locked ? "disabled" : ""}></div>`).join("")}</div>
   ${locked ? "" : `<div class="row" style="margin-top:10px"><button class="btn" onclick="zSaveFigs('${date}')">Save figures</button></div>`}</div>
  <div class="card"><h2>Uploads (${docs.length} pages)</h2>${Object.keys(groups).length ? Object.entries(groups).map(([t, g]) => `<div class="zup"><div><b>${zTillLabel(t)}</b> <span class="muted small">· ${g.length} page${g.length > 1 ? "s" : ""} · by ${[...new Set(g.map((d) => d.by))].map(esc).join(", ")}</span>${g.filter((d) => d.notes).map((d) => `<div class="small">${esc(d.notes)}</div>`).slice(0, 1).join("")}</div><div class="zthumbs">${g.map((d) => `<img src="${d.img}" onclick="zZoom(this.src)">`).join("")}</div></div>`).join("") : '<p class="muted">No Zs uploaded for this date.</p>'}</div>
  ${G ? `<div class="card"><h2>Guestline for ${OPS.label(date)}</h2><div class="scroll"><table><tr><th>Payments</th><th class="n">£</th></tr>${Object.entries(G.pay || {}).sort().map(([k, v]) => `<tr><td>${esc(k)}${k === "BACS" ? ' <span class="muted small">(should not hold till card)</span>' : /^Z_/.test(k) ? ' <span class="muted small">(till)</span>' : ""}</td><td class="n">${gbp(-v)}</td></tr>`).join("")}</table></div>
     <p class="small muted">Till items: ${gbp((G.till || {}).sales || 0)} food & drink (${gbp((G.till || {}).direct || 0)} paid at the till, ${gbp((G.till || {}).room || 0)} charged to rooms), service ${gbp((G.till || {}).svc || 0)}. Package dinners posted by Guestline: ${(G.pkg || {}).q || 0} (${gbp((G.pkg || {}).g || 0)}).</p></div>` : ""}`;
  $("#zrd").onchange = (e) => { ZS.date = e.target.value; vZReview(); };
}
async function zSaveFigs(date) { const r = zRev(date); r.figures = r.figures || {}; $$(".zrf").forEach((i) => { const t = i.dataset.t, k = i.dataset.k, v = num(i.value); r.figures[t] = r.figures[t] || {}; if (v == null) delete r.figures[t][k]; else r.figures[t][k] = v; });
  r.zx = r.zx || {}; $$(".zrx").forEach((i) => { const v = num(i.value); if (v == null || !v) delete r.zx[i.dataset.k]; else r.zx[i.dataset.k] = v; }); await zRevSave(date, r); toast("Saved"); vZReview(); }
async function zSet(date, key, status) { const r = zRev(date); if (r.locked) return; r.ex = r.ex || {}; const cur = r.ex[key] || { status: "Open" }, note = ($("#zn-" + key) || {}).value || cur.note || "";
  if (status === "Signed off") { if (cur.status === "Open") return toast("Explain, correct or escalate it first."); if (cur.by === S.user) return toast("Someone else has to sign off what you explained."); r.ex[key] = { ...cur, status, signedBy: S.user, signedAt: Date.now() }; }
  else { if (!note.trim()) return toast("Add a reason first."); r.ex[key] = { status, note: note.trim(), by: S.user, at: Date.now() }; }
  await zRevSave(date, r); vZReview(); }
async function zLock(date) { const r = zRev(date); if (!confirm(`Close and lock ${OPS.label(date)}? Figures and checks can't be changed after this.`)) return; r.locked = { by: S.user, at: Date.now() }; await zRevSave(date, r); toast(`${OPS.label(date)} closed`); vZReview(); }
