import { byteView, encodeBytes, decodeBytes } from "react-hash/src/bytes/codecs";
import { randomBytes } from "react-hash/src/bytes/random";
import { sha2Digest as digestBytes } from "react-hash/src/bytes/sha2";
import { equalTags } from "react-hash/src/bytes/platform";

const empty = new Uint8Array(0);
const portableSha256 = (m) => digestBytes(m, "SHA-256");
function join(...arrays) {
  const dst = new Uint8Array(arrays.reduce((n, v) => n + v.length, 0));
  let offset = 0;
  for (const v of arrays) {
    dst.set(v, offset);
    offset += v.length;
  }
  return dst;
}
async function mgf1(hash, seed, n, width = 32) {
  const out = new Uint8Array(n),
    input = join(seed, new Uint8Array(4));
  try {
    const counter = new DataView(input.buffer);
    for (let i = 0; i < n; i += width) {
      counter.setUint32(seed.length, i / width, false);
      const block = await hash(input);
      out.set(block.subarray(0, Math.min(width, n - i)), i);
      block.fill(0);
    }
    return out;
  } finally {
    input.fill(0);
  }
}
function xor(out, key) {
  for (let i = 0; i < out.length; i++) out[i] ^= key[i];
  key.fill(0);
}
function jwkInt(input, n) {
  if (typeof input !== "string" || input.length > Math.ceil(n * 4 / 3)) throw new RangeError("Invalid RSA integer");
  const raw = decodeBytes(input, "base64url");
  try {
    if (!raw.length || !raw[0] || raw.length > n) throw new RangeError("Invalid RSA integer");
    const padded = new Uint8Array(n);
    padded.set(raw, n - raw.length);
    return padded;
  } finally {
    raw.fill(0);
  }
}
function encodeInt(bytes) {
  let i = 0;
  while (i + 1 < bytes.length && !bytes[i]) i++;
  return encodeBytes(bytes.subarray(i), "base64url");
}
function modulus(key, alg, usage) {
  if (
    !key ||
    key.kty !== "RSA" ||
    key.e !== "AQAB" ||
    (key.alg !== undefined && key.alg !== alg) ||
    (key.use !== undefined && key.use !== (alg === "RSA-OAEP-256" ? "enc" : "sig")) ||
    (key.key_ops !== undefined && (!Array.isArray(key.key_ops) || !key.key_ops.includes(usage)))
  )
    throw new Error("Invalid RSA key or usage");
  const encoded = key.n;
  if (typeof encoded !== "string" || ![342, 512, 683].includes(encoded.length)) throw new RangeError("Invalid RSA modulus");
  const n = decodeBytes(encoded, "base64url");
  if (![256, 384, 512].includes(n.length) || !(n[0] & 128) || !(n[n.length - 1] & 1))
    throw new RangeError("Invalid RSA modulus");
  return n;
}
function stage(module, parts, length) {
  const size = parts.reduce((n, v) => n + v.length, length);
  if (!module.pq_reserve(size)) throw Error("Insufficient RSA workspace");
  const io = new Uint8Array(module.memory.buffer, module.pq_io(), size);
  let offset = 0;
  for (const v of parts) {
    io.set(v, offset);
    offset += v.length;
  }
  return io;
}
function wipe(module) {
  if (module) new Uint8Array(module.memory.buffer).fill(0);
}
export function rsaFunctions(create, hash = portableSha256, wideHash = digestBytes, host) {
  const mask = (seed, length) => mgf1(hash, seed, length);
  async function raw(key, n, message, privateOp) {
    let module;
    const parts = [n, message],
      secret = [];
    try {
      if (privateOp) {
        for (const [name, size] of [
          ["d", n.length],
          ["p", n.length / 2],
          ["q", n.length / 2],
        ])
          secret.push(jwkInt(key[name], size));
        secret.push(randomBytes(16));
        parts.push(...secret);
      }
      // Encodings, PSS/OAEP parameters and JWK policy remain here. Hosts
      // may supply only the modulus-width RSA operation and key generation.
      if (host?.transform) {
        const result = await host.transform(key, n, message, privateOp ? secret : undefined);
        if (result !== undefined) {
          if (!(result instanceof Uint8Array) || result.length !== n.length) throw Error("Invalid RSA result");
          return result;
        }
      }
      module = await create();
      const io = stage(module, parts, n.length);
      if (!module.rsa_op(n.length / 4, +privateOp)) throw Error("Invalid RSA representative or key");
      return io.slice(-n.length);
    } finally {
      for (const v of secret) v.fill(0);
      wipe(module);
    }
  }
  async function prime(module, bytes) {
    let attempts = 0;
    while (true) {
      if ((++attempts & 31) === 0) await new Promise((resolve) => setTimeout(resolve, 0));
      const candidate = randomBytes(bytes);
      candidate[0] |= 192;
      candidate[bytes - 1] |= 1;
      const io = stage(module, [candidate], bytes),
        limbs = bytes / 4;
      try {
        if (!module.rsa_sieve(limbs)) continue;
        // A cheap base-2 test discards most composites. Independent uniform witnesses follow.
        io.fill(0, bytes);
        io[2 * bytes - 1] = 2;
        if (module.rsa_witness(limbs) !== 1) continue;
        let good = true;
        for (let passed = 0; passed < 64; ) {
          const base = randomBytes(bytes);
          io.set(base, bytes);
          base.fill(0);
          const result = module.rsa_witness(limbs);
          if (!result) {
            good = false;
            break;
          }
          if (result === 1 && ++passed % 8 === 0) await new Promise((resolve) => setTimeout(resolve, 0));
        }
        if (good) return candidate.slice();
      } finally {
        candidate.fill(0);
        io.fill(0);
      }
    }
  }
  async function generateRsaKeyPair(algorithm, bits = 3072) {
    if (
      !["PS256", "PS384", "PS512", "RSA-OAEP-256"].includes(algorithm) ||
      ![2048, 3072, 4096].includes(bits)
    )
      throw new RangeError("Invalid RSA profile");
    if (host?.generate) {
      const pair = await host.generate(algorithm, bits);
      if (pair !== undefined) return pair;
    }
    const module = await create(),
      len = bits / 8;
    let p, q;
    try {
      p = await prime(module, len / 2);
      while (true) {
        q = await prime(module, len / 2);
        const io = stage(module, [p, q], len * 3.5);
        if (!module.rsa_finish_key(len / 8)) {
          q.fill(0);
          continue;
        }
        let offset = len;
        function next(count) {
          const view = io.subarray(offset, offset + count);
          offset += count;
          return encodeInt(view);
        }
        const publicKey = { kty: "RSA", alg: algorithm, e: "AQAB", n: next(len) };
        const privateKey = {
          ...publicKey,
          d: next(len),
          p: encodeInt(p),
          q: encodeInt(q),
          dp: next(len / 2),
          dq: next(len / 2),
          qi: next(len / 2),
        };
        return { publicKey, privateKey };
      }
    } finally {
      if (p) p.fill(0);
      if (q) q.fill(0);
      wipe(module);
    }
  }
  function pss(profile) {
    if (profile === "PS256") return { width: 32, digest: hash };
    if (profile === "PS384") return { width: 48, digest: (msg) => wideHash(msg, "SHA-384") };
    if (profile === "PS512") return { width: 64, digest: (msg) => wideHash(msg, "SHA-512") };
    throw new RangeError("Unsupported RSA-PSS profile");
  }
  async function rs256Verify(key, message, signature) {
    const n = modulus(key, "RS256", "verify"),
      view = byteView(signature);
    if (view.length !== n.length) return false;
    const sig = view.slice();
    const digest = await hash(message);
    // RFC 8017, EMSA-PKCS1-v1_5 with the exact DER SHA-256 DigestInfo.
    const prefix = Uint8Array.of(
      0x30,
      0x31,
      0x30,
      0x0d,
      0x06,
      0x09,
      0x60,
      0x86,
      0x48,
      0x01,
      0x65,
      0x03,
      0x04,
      0x02,
      0x01,
      0x05,
      0,
      0x04,
      0x20,
    );
    const expected = new Uint8Array(n.length),
      start = n.length - prefix.length - digest.length;
    expected[1] = 1;
    expected.fill(255, 2, start - 1);
    expected.set(prefix, start);
    expected.set(digest, start + prefix.length);
    try {
      return equalTags(expected, await raw(key, n, sig, false));
    } catch {
      return false;
    }
  }
  async function rsaPssSign(key, message, profile = "PS256") {
    const { width, digest } = pss(profile);
    const stable = { ...key },
      n = modulus(stable, profile, "sign"),
      salt = randomBytes(width),
      db = new Uint8Array(n.length - width - 1);
    const messageHash = await digest(message);
    try {
      const h = await digest(join(new Uint8Array(8), messageHash, salt));
      db[db.length - width - 1] = 1;
      db.set(salt, db.length - width);
      xor(db, await mgf1(digest, h, db.length, width));
      db[0] &= 127;
      return await raw(stable, n, join(db, h, Uint8Array.of(188)), true);
    } finally {
      db.fill(0);
      salt.fill(0);
    }
  }
  async function rsaPssVerify(key, message, signature, profile = "PS256") {
    const { width, digest } = pss(profile);
    const n = modulus(key, profile, "verify"),
      view = byteView(signature);
    if (view.length !== n.length) return false;
    const sig = view.slice();
    const m = await digest(message);
    let em;
    try {
      em = await raw(key, n, sig, false);
    } catch {
      return false;
    }
    if (em[0] & 128 || em[em.length - 1] !== 188) return false;
    const db = em.subarray(0, -width - 1),
      h = em.subarray(-width - 1, -1);
    xor(db, await mgf1(digest, h, db.length, width));
    db[0] &= 127;
    let bad = db[db.length - width - 1] ^ 1;
    for (let i = 0; i < db.length - width - 1; i++) bad |= db[i];
    return !bad && equalTags(h, await digest(join(new Uint8Array(8), m, db.subarray(-width))));
  }
  async function rsaOaepEncrypt(key, message, label = empty) {
    const n = modulus(key, "RSA-OAEP-256", "encrypt"),
      view = byteView(message);
    if (view.length > n.length - 66) throw new RangeError("Message exceeds RSA-OAEP capacity");
    const data = view.slice();
    const db = new Uint8Array(n.length - 33),
      seed = randomBytes(32);
    let em;
    try {
      db.set(await hash(label));
      db[db.length - data.length - 1] = 1;
      db.set(data, db.length - data.length);
      xor(db, await mask(seed, db.length));
      xor(seed, await mask(db, 32));
      em = join(Uint8Array.of(0), seed, db);
      return await raw(key, n, em, false);
    } finally {
      seed.fill(0);
      db.fill(0);
      data.fill(0);
      if (em) em.fill(0);
    }
  }
  async function rsaOaepDecrypt(key, ciphertext, label = empty) {
    const stable = { ...key },
      n = modulus(stable, "RSA-OAEP-256", "decrypt"),
      view = byteView(ciphertext);
    if (view.length !== n.length) throw Error("RSA-OAEP decryption failed");
    const ct = view.slice();
    const lhash = await hash(label);
    let em;
    try {
      em = await raw(stable, n, ct, true);
      const seed = em.subarray(1, 33),
        db = em.subarray(33);
      xor(seed, await mask(db, 32));
      xor(db, await mask(seed, db.length));
      let bad = em[0],
        looking = 1,
        index = 0;
      for (let i = 0; i < 32; i++) bad |= db[i] ^ lhash[i];
      for (let i = 32; i < db.length; i++) {
        const zero = (db[i] - 1) >>> 31,
          one = ((db[i] ^ 1) - 1) >>> 31;
        bad |= looking & (1 ^ (zero | one));
        index |= (i + 1) & -(looking & one);
        looking &= zero;
      }
      if (bad | looking) throw Error();
      return db.slice(index);
    } catch {
      throw Error("RSA-OAEP decryption failed");
    } finally {
      if (em) em.fill(0);
    }
  }
  return { generateRsaKeyPair, rs256Verify, rsaPssSign, rsaPssVerify, rsaOaepEncrypt, rsaOaepDecrypt };
}
