const {host,call}=require('./crypto-call.cjs');
const {bytes}=require('./host-bytes.cjs');
const {encryptWith,decryptWith}=require('react-hash/src/bytes/aead-packet');

async function transform(op,profile,key,nonce,data,aad) {
  if (bytes(key).length!==(profile==='AES-128-GCM' ? 16 : 32)) throw new RangeError('Invalid AEAD key length');
  const result=await call(op,profile,[key,nonce,data,aad]);
  if (!result) throw new Error('Cipher provider unavailable');
  return result[0];
}
function cipher(open,fallback,fixed) {
  return async function(...args) {
    const [profile,key,input,aad]=fixed ? [fixed,...args] : args;
    if (host()?.hostCrypto && (profile==='ChaCha20-Poly1305' ? host().chachaAvailable :
        (profile==='AES-128-GCM' || profile==='AES-256-GCM') && !globalThis.crypto?.subtle))
      return (open ? decryptWith : encryptWith)(transform,profile,key,input,aad);
    return fallback(...args);
  };
}
function wrap(open,fallback,fixed) {
  return async function(...args) {
    const [profile,key,input]=fixed ? [fixed,...args] : args;
    if (!host()?.hostCrypto || !['AES-KW','AES-KWP'].includes(profile)) return fallback(...args);
    const kek=bytes(key).slice(), data=bytes(input).slice();
    try {
      const n=data.length, padded=profile==='AES-KWP';
      if (![16,24,32].includes(kek.length)) throw new RangeError('Invalid AES wrapping key size');
      if (!n || n>0x3ffffff0 || (open && (n%8 || n<(padded?16:24))) || (!open && !padded && (n<16 || n%8)))
        throw new RangeError('Invalid key wrap input length');
      const result=await call(open?'unwrap':'wrap',profile,[kek,data]);
      if (result) return result[0];
      return await (fixed ? fallback(kek,data) : fallback(profile,kek,data));
    } finally { kek.fill(0); data.fill(0); }
  };
}
exports.encrypt=(fn,fixed)=>cipher(false,fn,fixed);
exports.decrypt=(fn,fixed)=>cipher(true,fn,fixed);
exports.wrap=(fn,fixed)=>wrap(false,fn,fixed);
exports.unwrap=(fn,fixed)=>wrap(true,fn,fixed);
