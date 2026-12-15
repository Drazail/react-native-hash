// Non-string WordArrays and malformed UTF-16 follow the original encoder.
// Check the bridge lazily so deep imports retain their JS-only behavior.
const classicHashes=new Set(['MD5','SHA-1','SHA-224','SHA-256','SHA-384','SHA-512']);
const classicMacs=new Set(['HmacMD5','HmacSHA1','HmacSHA224','HmacSHA256','HmacSHA384','HmacSHA512']);
function isPlainText(value) {
  return typeof value==='string' && !/[\uD800-\uDFFF]/.test(value);
}
exports.hash=(message,algorithm)=>{
  if (!isPlainText(message) || !classicHashes.has(algorithm)) return;
  const bridge=require('react-native').NativeModules?.RNHash;
  if (bridge?.digestGroup) return bridge.hashString(message,algorithm);
  if (globalThis.expo?.modules?.ExpoCrypto) {
    const {decodeBytes,encodeBytes}=require('react-hash/codecs');
    const digest=require('./host-bytes.cjs').expoDigest(decodeBytes(message,'utf8'),algorithm);
    if (digest) return digest.then(value=>encodeBytes(value,'hex'));
  }
};
exports.mac=(message,key,algorithm)=>{
  if (!isPlainText(message) || !isPlainText(key) || !key.length || !classicMacs.has(algorithm)) return;
  const bridge=require('react-native').NativeModules?.RNHash;
  if (bridge?.digestGroup) return bridge.generateHmac(message,key,algorithm);
};
