import {createHash,createHmac,hkdfSync,pbkdf2Sync} from 'node:crypto';
import {NativeModules} from 'react-native';
import * as core from 'react-native-hash/core';
import {pbkdf2 as fixedPbkdf2} from 'react-native-hash/pbkdf2-sha384';
import {sha256} from 'react-native-hash/sha256';
import {hmacSha256} from 'react-native-hash/hmac-sha256';

jest.mock('react-native',()=>({NativeModules:{}}));
afterEach(()=>{delete NativeModules.RNHash;});
const b64=s=>Buffer.from(s,'base64');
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
