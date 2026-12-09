// Seal a dashboard data file for brandon.hospro.co.uk/clubright/
// Usage:  node seal.mjs <keys.json> <data.json> <name> [outDir]
//   e.g.  node seal.mjs keys.json live.json live out
// Writes <outDir>/<name>.txt (and <name>-2.txt, <name>-3.txt ... when large),
// then prints one line per file: "<file> <chars> <gitBlobSha>".
// Only the public key is used here: nothing secret is needed to seal.
// Verify after committing:  node seal.mjs --verify <outDir>/<name>.txt <url-of-committed-file>
import { webcrypto as C } from 'node:crypto';
import { createHash } from 'node:crypto';
import { gzipSync } from 'node:zlib';
import fs from 'node:fs';
import path from 'node:path';

const b64 = (u8) => Buffer.from(u8).toString('base64');
const blobSha = (s) => { const b = Buffer.from(s, 'utf8'); return createHash('sha1').update('blob ' + b.length + '\0').update(b).digest('hex'); };
const PART = 12000; // characters of base64 per file, so each commit stays small

if (process.argv[2] === '--verify') {
  const local = fs.readFileSync(process.argv[3], 'utf8').replace(/\s+/g, '');
  const res = await fetch(process.argv[4]);
  const remote = (await res.text()).replace(/\s+/g, '');
  console.log(res.status === 200 && local === remote ? 'MATCH' : 'MISMATCH (status ' + res.status + ')');
  process.exit(local === remote ? 0 : 1);
}

const [keysPath, dataPath, name, outDir = '.'] = process.argv.slice(2);
if (!keysPath || !dataPath || !name) { console.error('usage: node seal.mjs keys.json data.json name [outDir]'); process.exit(2); }
const keys = JSON.parse(fs.readFileSync(keysPath, 'utf8'));
const data = JSON.parse(fs.readFileSync(dataPath, 'utf8')); // throws if the JSON is bad
if (!data.updatedAt) { console.error('data.updatedAt is missing'); process.exit(2); }

const pub = await C.subtle.importKey('jwk', keys.pub, { name: 'ECDH', namedCurve: 'P-256' }, false, []);
const eph = await C.subtle.generateKey({ name: 'ECDH', namedCurve: 'P-256' }, true, ['deriveKey']);
const aes = await C.subtle.deriveKey({ name: 'ECDH', public: pub }, eph.privateKey, { name: 'AES-GCM', length: 256 }, false, ['encrypt']);
const iv = C.getRandomValues(new Uint8Array(12));
const plain = gzipSync(Buffer.from(JSON.stringify(data), 'utf8'), { level: 9 });
const ct = b64(new Uint8Array(await C.subtle.encrypt({ name: 'AES-GCM', iv }, aes, plain)));
const epk = await C.subtle.exportKey('jwk', eph.publicKey);

const chunks = [];
for (let i = 0; i < ct.length; i += PART) chunks.push(ct.slice(i, i + PART));
const wrap = (s) => s.match(/.{1,100}/g).join('\n') + '\n';
const header = JSON.stringify({ v: 1, name, at: data.updatedAt, epk: { x: epk.x, y: epk.y }, iv: b64(iv), parts: chunks.length });
fs.mkdirSync(outDir, { recursive: true });
chunks.forEach((c, i) => {
  const file = i === 0 ? name + '.txt' : name + '-' + (i + 1) + '.txt';
  const body = i === 0 ? header + '\n' + wrap(c) : wrap(c);
  fs.writeFileSync(path.join(outDir, file), body);
  console.log(file, body.length, blobSha(body));
});
