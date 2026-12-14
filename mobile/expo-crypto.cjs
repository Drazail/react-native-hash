const expo=require('expo-crypto');
const {digestBytes}=require('react-hash/core');
const portable=require('react-hash/aead');
const supported=new Set(['MD5','SHA-1','SHA-256','SHA-384','SHA-512']);
function snapshot(value) {
  if (ArrayBuffer.isView(value)) return new Uint8Array(value.buffer,value.byteOffset,value.byteLength).slice();
  if (value instanceof ArrayBuffer) return new Uint8Array(value).slice();
  throw new TypeError('Expected a byte input');
}
exports.digestBytes=async function(message,algorithm,options) {
  if (!supported.has(algorithm) || options!==undefined || typeof expo.digest!=='function') {
    return digestBytes(message,algorithm,options);
  }
  return new Uint8Array(await expo.digest(algorithm,snapshot(message)));
};
async function aes(open,profile,key,input,aad) {
  if ((profile!=='AES-128-GCM' && profile!=='AES-256-GCM') || !expo.AESEncryptionKey?.import) {
    return (open ? portable.decrypt : portable.encrypt)(profile,key,input,aad);
  }
  const data=snapshot(input), additionalData=snapshot(aad ?? new Uint8Array()), raw=snapshot(key);
  let handle, sealed;
  try {
    if (raw.length!==(profile==='AES-128-GCM' ? 16 : 32)) throw new RangeError('Invalid AES key length');
    if (open && data.length<28) throw new RangeError('Truncated AEAD packet');
    handle=await expo.AESEncryptionKey.import(raw);
    if (open) {
      sealed=expo.AESSealedData.fromCombined(data,{ivLength:12,tagLength:16});
      return await expo.aesDecryptAsync(sealed,handle,{additionalData});
    }
    sealed=await expo.aesEncryptAsync(data,handle,{nonce:{length:12},tagLength:16,additionalData});
    return await sealed.combined('bytes');
  } finally { raw.fill(0); sealed?.release?.(); handle?.release?.(); }
}
exports.encrypt=(...args)=>aes(false,...args);
exports.decrypt=(...args)=>aes(true,...args);
