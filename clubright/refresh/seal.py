#!/usr/bin/env python3
"""Seal a dashboard part for brandon.hospro.co.uk/clubright.

Usage: python3 -I seal.py PUBLIC_KEY_JSON IN_JSON OUT_JSON

Gzips IN_JSON, encrypts it with a fresh AES-256-GCM key and wraps that key
with the dashboard's RSA-OAEP-256 public key. Only the dashboard password
(which unlocks the private key in the browser) can read the result.
"""
import base64, gzip, json, os, sys, datetime
from cryptography.hazmat.primitives import serialization, hashes
from cryptography.hazmat.primitives.asymmetric import padding
from cryptography.hazmat.primitives.ciphers.aead import AESGCM

def main(pub_path, src, dst):
    pub = json.load(open(pub_path))
    key = serialization.load_der_public_key(base64.b64decode(pub["spki"]))
    raw = open(src, "rb").read()
    data = json.loads(raw)                       # must be valid JSON
    part = data.get("part")
    if part not in ("live", "people", "pay", "risk"):
        sys.exit("part must be live, people, pay or risk")
    if not data.get("at"):
        sys.exit("missing 'at' (UTC time of the run)")
    body = gzip.compress(json.dumps(data, ensure_ascii=False, separators=(",", ":")).encode())
    k = AESGCM.generate_key(bit_length=256)
    iv = os.urandom(12)
    ct = AESGCM(k).encrypt(iv, body, part.encode())
    ek = key.encrypt(k, padding.OAEP(mgf=padding.MGF1(hashes.SHA256()), algorithm=hashes.SHA256(), label=None))
    b = lambda x: base64.b64encode(x).decode()
    out = {"v": 1, "part": part, "at": data["at"], "alg": "RSA-OAEP-256+A256GCM+gzip",
           "ek": b(ek), "iv": b(iv), "ct": b(ct)}
    json.dump(out, open(dst, "w"), separators=(",", ":"))
    print(f"sealed {part}: {len(raw)} bytes -> {os.path.getsize(dst)} bytes")

if __name__ == "__main__":
    if len(sys.argv) != 4:
        sys.exit(__doc__)
    main(*sys.argv[1:])
