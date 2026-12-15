const {encodeBytes,decodeBytes}=require('react-hash/codecs');
const {NativeModules,Platform}=require('react-native');
const digests=new Set(['MD5','SHA-1','SHA-224','SHA-256','SHA-384','SHA-512']);
const platformDigests=new Set(['SHA-512/224','SHA-512/256','SHA3-224','SHA3-256','SHA3-384','SHA3-512']);
const macs=new Set(['HmacMD5','HmacSHA1','HmacSHA224','HmacSHA256','HmacSHA384','HmacSHA512']);
const webHashes=new Set(['SHA-1','SHA-256','SHA-384','SHA-512']);
const bufferLength=Object.getOwnPropertyDescriptor(ArrayBuffer.prototype,'byteLength').get;

function bytes(input) {
  if (ArrayBuffer.isView(input)) return new Uint8Array(input.buffer,input.byteOffset,input.byteLength);
  bufferLength.call(input);
  return new Uint8Array(input);
}

function base64(input) {
  const value=bytes(input);
  return typeof value.toBase64==='function' ? value.toBase64() : encodeBytes(value,'base64');
}
function singleMessageBridge(profile) {
  // Paired 256 B and 64 KiB measurements include serialization. Batches
  // and streams amortize this cost and keep their own dispatch.
  if (profile==='HmacSHA256' && (Platform?.OS==='android' || Platform?.OS==='ios')) return false;
  if (profile==='SHA-256' && Platform?.OS==='android') return false;
  return Boolean(NativeModules.RNHash?.digestGroup);
}
function digestGroup(messages,key,algorithm) {
  return NativeModules.RNHash.digestGroup(messages.map(base64),key===null ? null : base64(key),algorithm);
}

// Preserve JS-only imports and the calling entry's own implementation on old builds.
function expoDigest(input,profile) {
  if (profile==='SHA-224' || !digests.has(profile) || !globalThis.expo?.modules?.ExpoCrypto) return;
  let expo;
  try { expo=require('expo-crypto'); } catch { return; }
  if (typeof expo.digest==='function') return expo.digest(profile,bytes(input).slice()).then(result=>new Uint8Array(result));
}
function digest(fallback,algorithm) {
  return async function(message,...args) {
    const selected=algorithm ?? args[0];
    // Forward options to the engine so each profile retains its length policy.
    if (platformDigests.has(selected) && (algorithm || args[1]===undefined) && singleMessageBridge(selected))
      return decodeBytes((await digestGroup([message],null,selected))[0],'hex');
    if (digests.has(selected)) {
      const expo=expoDigest(message,selected);
      if (expo) return expo;
      if (singleMessageBridge(selected))
        return decodeBytes((await digestGroup([message],null,selected))[0],'hex');
      const subtle=globalThis.crypto?.subtle;
      if (webHashes.has(selected) && subtle?.digest) {
        try { return new Uint8Array(await subtle.digest(selected,bytes(message))); }
        catch (error) { if (error.name!=='NotSupportedError') throw error; }
      }
    }
    return fallback(message,...args);
  };
}
const webMacs={HmacSHA1:'SHA-1',HmacSHA256:'SHA-256',HmacSHA384:'SHA-384',HmacSHA512:'SHA-512'};
function hasWebMac(profile) {
  return Object.hasOwn(webMacs,profile) && globalThis.crypto?.subtle?.sign && globalThis.crypto?.subtle?.importKey;
}
async function webMac(profile,message,key,fallback) {
  const data=bytes(message).slice(), secret=bytes(key).slice();
  try {
    const subtle=globalThis.crypto.subtle;
    // HMAC block padding makes an empty key equivalent to one zero byte.
    const handle=await subtle.importKey('raw',secret.length ? secret : Uint8Array.of(0),
      {name:'HMAC',hash:webMacs[profile]},false,['sign']);
    return new Uint8Array(await subtle.sign('HMAC',handle,data));
  } catch (error) {
    if (error.name!=='NotSupportedError') throw error;
    return await fallback(data,secret);
  } finally { secret.fill(0); }
}
function hmac(fallback,algorithm) {
  return async function(message,key,...args) {
    const selected=algorithm ?? args[0];
    if (macs.has(selected) && singleMessageBridge(selected))
      return decodeBytes((await digestGroup([message],key,selected))[0],'hex');
    if (hasWebMac(selected))
      return webMac(selected,message,key,(m,k)=>fallback(m,k,...args));
    return fallback(message,key,...args);
  };
}
function verify(fallback) {
  return async function(message,key,algorithm,tag) {
    const linked=singleMessageBridge(algorithm);
    if (!macs.has(algorithm) || (!linked && !hasWebMac(algorithm))) return fallback(message,key,algorithm,tag);
    const input=bytes(tag);
    const expected=input.length<=64 ? input.slice() : null;
    const actual=linked ? decodeBytes((await digestGroup([message],key,algorithm))[0],'hex') :
      await webMac(algorithm,message,key,(m,k)=>fallback(m,k,algorithm,expected ?? input));
    if (typeof actual==='boolean') return actual;
    if (!expected || actual.length!==expected.length) return false;
    let mismatch=0;
    for (let i=0;i<actual.length;i++) mismatch |= actual[i]^expected[i];
    return mismatch===0;
  };
}
function batch(fallback) {
  return async function(messages,key,algorithm) {
    if (!NativeModules.RNHash?.digestGroup || !macs.has(algorithm) || !Array.isArray(messages) ||
        typeof key!=='string' || !messages.every(message=>typeof message==='string'))
      return fallback(messages,key,algorithm);
    const secret=decodeBytes(key,'utf8');
    try { return await digestGroup(messages.map(message=>decodeBytes(message,'utf8')),secret,algorithm); }
    finally { secret.fill(0); }
  };
}
const widths={'SHA-256':32,'SHA-384':48,'SHA-512':64};
async function derive(op,hash,key,salt,info,rounds,length,fallback) {
  if (NativeModules.RNHash?.deriveKey) {
    const encoded=await NativeModules.RNHash.deriveKey(op,hash,base64(key),base64(salt),base64(info),rounds,length);
    return decodeBytes(encoded,'base64');
  }
  const subtle=globalThis.crypto?.subtle;
  if (subtle?.deriveBits && length>0 && length<=0x1fffffff) {
    const material=bytes(key).slice(), stableSalt=bytes(salt).slice(), context=bytes(info).slice();
    try {
      const handle=await subtle.importKey('raw',material,op,false,['deriveBits']);
      const params=op==='HKDF' ? {name:op,hash,salt:stableSalt,info:context} : {name:op,hash,salt:stableSalt,iterations:rounds};
      return new Uint8Array(await subtle.deriveBits(params,handle,8*length));
    } catch (error) {
      if (error.name!=='NotSupportedError') throw error;
      return await fallback(material,stableSalt,context);
    } finally { material.fill(0); }
  }
  return fallback(key,salt,info);
}
function pbkdf2(fallback,hash) {
  return async function(password,salt,options) {
    const selected=hash ?? ({'HMAC-SHA256':'SHA-256','HMAC-SHA384':'SHA-384','HMAC-SHA512':'SHA-512'})[options?.prf];
    const {length,iterations}=options ?? {};
    if (!Object.hasOwn(widths,selected) || !Number.isInteger(length) || length<1 || length>0x7fffffff ||
        !Number.isInteger(iterations) || iterations<1 || iterations>0x7fffffff) return fallback(password,salt,options);
    return derive('PBKDF2',selected,password,salt,new Uint8Array(0),iterations,length,
      (key,stableSalt)=>fallback(key,stableSalt,{prf:'HMAC-'+selected.replace('-',''),iterations,length}));
  };
}
function hkdf(fallback,hash) {
  return async function(key,salt,info,length) {
    if (!Number.isInteger(length) || length<0 || length>255*widths[hash]) return fallback(key,salt,info,length);
    if (length===0) { bytes(key); bytes(salt); bytes(info); return new Uint8Array(0); }
    return derive('HKDF',hash,key,salt,info,0,length,(k,s,i)=>fallback(k,s,i,length));
  };
}
function legacyHash(fallback) {
  return async (message,algorithm)=>require('./classic-host.cjs').hash(message,algorithm) ?? fallback(message,algorithm);
}
function legacyMac(fallback) {
  return async (message,key,algorithm)=>require('./classic-host.cjs').mac(message,key,algorithm) ?? fallback(message,key,algorithm);
}
module.exports={expoDigest,legacyHash,legacyMac,digest,hmac,batch,verify,pbkdf2,hkdf,bytes};
