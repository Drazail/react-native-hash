import {createHash,createHmac,hkdfSync,pbkdf2Sync} from 'node:crypto';
import {NativeModules,Platform} from 'react-native';
import * as core from 'react-native-hash/core';
import {pbkdf2 as fixedPbkdf2} from 'react-native-hash/pbkdf2-sha384';
import {sha256} from 'react-native-hash/sha256';
import {hmacSha256} from 'react-native-hash/hmac-sha256';

jest.mock('react-native',()=>({NativeModules:{},Platform:{OS:'ios'}}));
const originalCrypto=Object.getOwnPropertyDescriptor(globalThis,'crypto');
afterEach(()=>{
  delete NativeModules.RNHash;
  Platform.OS='ios';
  if (originalCrypto) Object.defineProperty(globalThis,'crypto',originalCrypto);
  else delete globalThis.crypto;
});
const b64=s=>Buffer.from(s,'base64');
test('FIPS SHA-3 and truncated SHA-512 use the matching public profile',async()=>{
  const api=require('react-native-hash/sha3-256');
  const truncated=require('react-native-hash/sha512-224');
  const data=Uint8Array.of(97,98,99);
  const group=jest.fn(async(messages,key,algorithm)=>messages.map(m=>
    createHash(algorithm==='SHA3-256' ? 'sha3-256' : 'sha512-224').update(b64(m)).digest('hex')));
  NativeModules.RNHash={digestGroup:group};
  for (const [compute,name] of [[api.sha3_256,'sha3-256'],[truncated.sha512_224,'sha512-224']])
    expect(Buffer.from(await compute(data))).toEqual(createHash(name).update(data).digest());
  expect(group.mock.calls.map(args=>args[2])).toEqual(['SHA3-256','SHA-512/224']);
  expect(await core.digestBytes(data,'keccak')).not.toEqual(await api.sha3_256(data));
});
test('Android single-message SHA-256 avoids base64 bridge overhead while batches still use one call',async()=>{
  Platform.OS='android';
  Object.defineProperty(globalThis,'crypto',{configurable:true,value:undefined});
  const group=jest.fn(async()=>['tag']);
  NativeModules.RNHash={digestGroup:group};
  const data=Uint8Array.of(0,255), key=new Uint8Array(0);
  expect(Buffer.from(await sha256(data))).toEqual(createHash('sha256').update(data).digest());
  const tag=await hmacSha256(data,key);
  expect(Buffer.from(tag)).toEqual(createHmac('sha256',key).update(data).digest());
  expect(await core.verifyHmac(data,key,'HmacSHA256',tag)).toBe(true);
  expect(group).not.toHaveBeenCalled();
  expect(await core.JSHmacBatch(['abc'],'key','HmacSHA256')).toEqual(['tag']);
  expect(group).toHaveBeenCalledTimes(1);
});
test('mobile byte entries share a binary-safe provider and preserve hook-facing results',async()=>{
  const digestGroup=jest.fn(async (messages,key,profile)=>messages.map(s=>
    (key===null ? createHash('sha256') : createHmac('sha256',b64(key))).update(b64(s)).digest('hex')));
  NativeModules.RNHash={digestGroup};
  const data=Uint8Array.of(0,255,0,2).subarray(1,3),key=new Uint8Array(0);
  expect(Buffer.from(await sha256(data))).toEqual(createHash('sha256').update(data).digest());
  const tag=await hmacSha256(data,key);
  expect(Buffer.from(tag)).toEqual(createHmac('sha256',key).update(data).digest());
  expect(await core.verifyHmac(data,key,'HmacSHA256',tag)).toBe(true);
  expect(await core.verifyHmac(data,key,'HmacSHA256',tag.slice(1))).toBe(false);
  await core.JSHmacBatch(['','abc'],'key','HmacSHA256');
  expect(digestGroup.mock.calls.at(-1)[0]).toEqual(['','YWJj']);
});
test('KDF routes preserve raw passwords, fixed-profile selectors and zero-length HKDF',async()=>{
  NativeModules.RNHash={deriveKey:jest.fn(async(op,hash,key,salt,info,iterations,length)=>{
    const digest=hash.replace('-','').toLowerCase();
    return Buffer.from(op==='HKDF' ? hkdfSync(digest,b64(key),b64(salt),b64(info),length) :
      pbkdf2Sync(b64(key),b64(salt),iterations,length,digest)).toString('base64');
  })};
  const key=Uint8Array.of(1,0,255,3).subarray(1,3),salt=new Uint8Array(0);
  const result=await fixedPbkdf2(key,salt,{iterations:7,length:64});
  expect(Buffer.from(result)).toEqual(pbkdf2Sync(key,salt,7,64,'sha384'));
  expect(Buffer.from(await core.hkdfSha512(key,salt,key,56))).toEqual(Buffer.from(hkdfSync('sha512',key,salt,key,56)));
  expect(await core.hkdfSha512(key,salt,key,0)).toEqual(new Uint8Array(0));
  await expect(core.pbkdf2(key,salt,{prf:'HMAC-SHA256',iterations:0,length:1})).rejects.toThrow();
  expect(NativeModules.RNHash.deriveKey).toHaveBeenCalledTimes(2);
});
test('native authentication failures propagate without portable retry',async()=>{
  const err=new Error('authentication failed');
  NativeModules.RNHash={hostCrypto:jest.fn().mockRejectedValue(err)};
  const {aesUnwrapKey}=require('react-native-hash/aes-kw');
  await expect(aesUnwrapKey(new Uint8Array(16),new Uint8Array(24))).rejects.toBe(err);
});

test('fixed RSA verification preserves the JWK usage policy, salt width and portable encoding',async()=>{
  const {generateKeyPairSync,sign,constants,publicEncrypt}=require('node:crypto');
  const {publicKey,privateKey}=generateKeyPairSync('rsa',{modulusLength:2048});
  const key=publicKey.export({format:'jwk'}), message=Uint8Array.of(0,255,12);
  NativeModules.RNHash={hostCrypto:jest.fn(async(op,profile,[n,em])=>{
    expect(op).toBe('rsaPublic');
    return [publicEncrypt({key:publicKey,padding:constants.RSA_NO_PADDING},b64(em)).toString('base64')];
  })};
  const {rsaPssVerify}=require('react-native-hash/ps384');
  const signature=saltLength=>sign('sha384',message,{key:privateKey,padding:constants.RSA_PKCS1_PSS_PADDING,saltLength});
  expect(await rsaPssVerify(key,message,signature(48))).toBe(true);
  expect(await rsaPssVerify(key,message,signature(32))).toBe(false);
  await expect(rsaPssVerify({...key,key_ops:['encrypt']},message,signature(48))).rejects.toThrow();
  expect(NativeModules.RNHash.hostCrypto).toHaveBeenCalledTimes(2);
});

test('missing curve capability reuses the original bytes after callers mutate their inputs',async()=>{
  const api=require('react-native-hash/p256'), reference=require('react-hash/p256');
  let finish;
  NativeModules.RNHash={hostCrypto:()=>new Promise(resolve=>{finish=resolve;})};
  const scalar=new Uint8Array(32);scalar[31]=1;
  const expected=await reference.p256PublicKey(scalar);
  const result=api.p256PublicKey(scalar);
  scalar.fill(0);finish(null);
  expect(await result).toEqual(expected);
});

test('prepared AES closes once and keeps an imported handle alive for outstanding decryptBuffer',async()=>{
  Object.defineProperty(globalThis,'crypto',{configurable:true,value:undefined});
  const api=require('react-native-hash/aes128-gcm');
  let finish;
  const operations=[];
  NativeModules.RNHash={hostCrypto:jest.fn(async(op,profile,data)=>{
    operations.push(op);
    if (op==='prepareAES') return ['aWQ='];
    expect(data[0]).toBe('aWQ=');
    if (op==='releaseAES') return [];
    expect(op).toBe('decryptPrepared');
    return new Promise(resolve=>{finish=()=>resolve(['AP8=']);});
  })};
  const key=await api.prepareAesGcmKey(new Uint8Array(16));
  const result=key.decryptBuffer(new Uint8Array(28));
  key.close();key.close();
  expect(operations).toEqual(['prepareAES','decryptPrepared']);
  await expect(key.decrypt(new Uint8Array(28))).rejects.toThrow('closed');
  finish();
  expect(new Uint8Array(await result)).toEqual(Uint8Array.of(0,255));
  expect(operations).toEqual(['prepareAES','decryptPrepared','releaseAES']);
});

test('Web Crypto signs binary views with an empty HMAC key and rejects a changed tag',async()=>{
  const subtle=require('node:crypto').webcrypto.subtle;
  const sign=jest.fn(subtle.sign.bind(subtle));
  Object.defineProperty(globalThis,'crypto',{configurable:true,value:{subtle:{importKey:subtle.importKey.bind(subtle),sign}}});
  const data=Uint8Array.of(9,0,255,8).subarray(1,3), key=new Uint8Array(0);
  const expected=createHmac('sha256',key).update(data).digest();
  expect(Buffer.from(await hmacSha256(data,key))).toEqual(expected);
  expect(await core.verifyHmac(data,key,'HmacSHA256',expected)).toBe(true);
  expected[0]^=1;
  expect(await core.verifyHmac(data,key,'HmacSHA256',expected)).toBe(false);
  expect(sign).toHaveBeenCalledTimes(3);
});

test('mobile HPKE contexts exchange successive packets and exporter bytes with the portable engine',async()=>{
  const suite='X25519-HKDF-SHA256-AES-128-GCM';
  const reference=require('react-hash/hpke-x25519-hkdf-sha256-aes-128-gcm');
  const peer=await reference.generateHpkeKeyPair();
  const {createCipheriv}=require('node:crypto');
  NativeModules.RNHash={hostCrypto:jest.fn(async(op,profile,values)=>{
    if (op!=='encrypt') return null;
    const [key,iv,data,aad]=values.map(b64);
    const aes=createCipheriv('aes-128-gcm',key,iv);
    aes.setAAD(aad);
    return [Buffer.concat([aes.update(data),aes.final(),aes.getAuthTag()]).toString('base64')];
  })};
  const info=Uint8Array.of(1),aad=Uint8Array.of(2),msg=Uint8Array.of(0,255);
  const sender=await core.setupHpkeSender(suite,peer.publicKey,info);
  const receiver=await reference.setupHpkeRecipient(peer.privateKey,sender.enc,info);
  try {
    const packets=await Promise.all([sender.seal(msg,aad),sender.seal(msg,aad)]);
    expect(packets[0]).not.toEqual(packets[1]);
    for (const packet of packets) expect(Array.from(await receiver.open(packet,aad))).toEqual([0,255]);
    expect(Array.from(await sender.exportSecret(aad,32))).toEqual(Array.from(await receiver.exportSecret(aad,32)));
  } finally { sender.close(); receiver.close(); }
  await expect(sender.seal(msg,aad)).rejects.toThrow('closed');
});
