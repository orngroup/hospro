/* HosBIZ — sign in with first name + 4-digit PIN.
   The PIN unlocks the person's existing HosBUSINESS (glData) sign-in, so every data feed keeps working
   exactly as before and no new token format is needed.

   hosbizPinSet  POST { name, password, pin }  — first time, or to change a PIN: checks the HosBUSINESS
                 password with glData, then stores that password encrypted with a key made from the PIN.
   hosbizLogin   POST { name, pin }            — decrypts with the PIN (a wrong PIN cannot decrypt), signs in
                 to glData server-side and returns the glData token.

   Stored in hosbiz_users/{id} (no client rule, so only these functions can read it):
     { name, salt, iv, tag, enc, failed, lockedUntil, pinSetAt }
   5 wrong PINs lock the name for 15 minutes. Only the people in USERS can use it. */

const { onRequest } = require("firebase-functions/v2/https");
const admin = require("firebase-admin");
const crypto = require("crypto");

const GL_DATA = "https://europe-west2-brandonhall-7bdef.cloudfunctions.net/glData";
const USERS = {
  ajay: { name: "Ajay Kawa", role: "Chief Commercial Officer" },
  raj:  { name: "Raj Kumar", role: "Global COO" },
  alia: { name: "Alia Taub", role: "General Manager" }
};
const MAX_FAILS = 5, LOCK_MS = 15 * 60 * 1000;

function userId(name) {
  const first = String(name || "").trim().toLowerCase().split(/\s+/)[0];
  return USERS[first] ? first : null;
}
function key(pin, salt) { return crypto.scryptSync(String(pin), salt, 32, { N: 16384, r: 8, p: 1 }); }
function seal(password, pin) {
  const salt = crypto.randomBytes(16), iv = crypto.randomBytes(12);
  const c = crypto.createCipheriv("aes-256-gcm", key(pin, salt), iv);
  const enc = Buffer.concat([c.update(String(password), "utf8"), c.final()]);
  return { salt: salt.toString("base64"), iv: iv.toString("base64"), tag: c.getAuthTag().toString("base64"), enc: enc.toString("base64") };
}
function open(doc, pin) {
  try {
    const d = crypto.createDecipheriv("aes-256-gcm", key(pin, Buffer.from(doc.salt, "base64")), Buffer.from(doc.iv, "base64"));
    d.setAuthTag(Buffer.from(doc.tag, "base64"));
    return Buffer.concat([d.update(Buffer.from(doc.enc, "base64")), d.final()]).toString("utf8");
  } catch (e) { return null; }
}
async function glSignIn(name, password) {
  const r = await fetch(GL_DATA, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ u: name, p: password }) });
  const j = await r.json().catch(() => ({}));
  return j && j.ok && j.token ? j.token : null;
}
function okPin(pin) { return /^\d{4}$/.test(String(pin || "")); }
function pre(req, res) {
  if (req.method === "OPTIONS") { res.status(204).send(""); return false; }
  if (req.method !== "POST") { res.status(405).json({ ok: false, error: "POST only" }); return false; }
  return true;
}

exports.hosbizPinSet = onRequest({ cors: true, region: "europe-west2" }, async (req, res) => {
  if (!pre(req, res)) return;
  const { name, password, pin } = req.body || {};
  const id = userId(name);
  if (!id) { res.status(403).json({ ok: false, error: "This name isn't set up for HosBIZ" }); return; }
  if (!okPin(pin)) { res.status(400).json({ ok: false, error: "PIN must be 4 digits" }); return; }
  const token = await glSignIn(USERS[id].name, password || "");
  if (!token) { res.status(401).json({ ok: false, error: "That HosBUSINESS password wasn't recognised" }); return; }
  await admin.firestore().collection("hosbiz_users").doc(id).set(Object.assign(seal(password, pin), {
    name: USERS[id].name, failed: 0, lockedUntil: 0, pinSetAt: admin.firestore.FieldValue.serverTimestamp()
  }));
  res.json({ ok: true, token, user: { id, name: USERS[id].name, role: USERS[id].role } });
});

exports.hosbizLogin = onRequest({ cors: true, region: "europe-west2" }, async (req, res) => {
  if (!pre(req, res)) return;
  const { name, pin } = req.body || {};
  const id = userId(name);
  if (!id || !okPin(pin)) { res.status(401).json({ ok: false, error: "Name or PIN not recognised" }); return; }
  const ref = admin.firestore().collection("hosbiz_users").doc(id);
  const snap = await ref.get();
  if (!snap.exists) { res.status(404).json({ ok: false, needsSetup: true, error: "Set your PIN first" }); return; }
  const doc = snap.data();
  if ((doc.lockedUntil || 0) > Date.now()) {
    res.status(429).json({ ok: false, error: "Too many wrong PINs. Try again in " + Math.ceil((doc.lockedUntil - Date.now()) / 60000) + " min" }); return;
  }
  const password = open(doc, pin);
  if (password == null) {
    const failed = (doc.failed || 0) + 1;
    await ref.update({ failed: failed >= MAX_FAILS ? 0 : failed, lockedUntil: failed >= MAX_FAILS ? Date.now() + LOCK_MS : 0 });
    res.status(401).json({ ok: false, error: failed >= MAX_FAILS ? "Too many wrong PINs. Locked for 15 minutes" : "Name or PIN not recognised" }); return;
  }
  const token = await glSignIn(USERS[id].name, password);
  if (!token) { res.status(409).json({ ok: false, needsSetup: true, error: "Your HosBUSINESS password has changed. Set your PIN again" }); return; }
  if (doc.failed) await ref.update({ failed: 0 });
  res.json({ ok: true, token, user: { id, name: USERS[id].name, role: USERS[id].role } });
});

exports._test = { seal, open, userId };
