import React, {useEffect, useState} from 'react';
import {DeviceEventEmitter, Platform, Text} from 'react-native';
import RNHash, {CONSTANTS, JSHash, JSHmac} from 'react-native-hash';
import {sha256} from 'react-native-hash/sha256';
import * as accelerated from 'react-native-hash/core';
import * as portable from 'react-hash/core';
import * as mobileAead from 'react-native-hash/aead';
import * as portableAead from 'react-hash/aead';
import {randomBytes} from 'react-native-hash/random';
import {generateEd25519KeyPair, ed25519Sign, ed25519Verify} from 'react-native-hash/ed25519';
import {encodeBytes} from 'react-native-hash/codecs';
import {useHmacSha256} from 'react-native-hash/hooks/hmac-sha256';

const algorithm = CONSTANTS.HashAlgorithms.sha256;
const hmacAlgorithm = CONSTANTS.HmacAlgorithms.HmacSHA256;
const eventName = CONSTANTS.Events.onBatchReccieved;
const fixtureServer = 'http://localhost:8765';
const abc = 'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad';
const hello = '2cf24dba5fb0a30e26e83b2ac5b9e29e1b161e5c1fa7425e73043362938b9824';
const root = Platform.OS === 'ios' ? RNHash?.documentsDirectory + '/rn-hash-smoke' : '/data/user/0/com.example/files/rn-hash-smoke';
const first = root + '/first';
const second = root + '/second';
const empty = root + '/empty';
const firstFile = first + '/one.txt';
const secondFile = second + '/two.txt';
const thirdFile = second + '/three.txt';

function check(condition, description) {
  if (!condition) {
    throw new Error(description);
  }
}

async function checkRejected(promise, description, code) {
  try {
    await promise;
  } catch (error) {
    if (code !== undefined) {
      check(error?.code === code, description + ' rejected with an unexpected code');
    }
    return;
  }
  throw new Error(description + ' unexpectedly resolved');
}

function checkBatch(batch, count, number, final) {
  check(batch.FilesCount === count, 'Unexpected file count');
  check(batch.batchNumber === number, 'Unexpected batch number');
  check(batch.isFinalBatch === final, 'Unexpected terminal flag');
}

async function checkEvents(operation, count, expectedSizes) {
  const batches = [];
  let finish;
  const terminal = new Promise(resolve => {
    finish = resolve;
  });
  const subscription = DeviceEventEmitter.addListener(eventName, batch => {
    batches.push(batch);
    if (batch.isFinalBatch) {
      finish();
    }
  });
  try {
    const [value] = await Promise.all([operation(), terminal]);
    check(value === null, 'Event mode must resolve to null');
    check(batches.length === expectedSizes.length, 'Wrong number of emitted batches');
    batches.forEach((batch, index) => {
      checkBatch(batch, count, index, index === batches.length - 1);
      check(Object.keys(batch.results).length === expectedSizes[index], 'Wrong batch size');
    });
    return Object.assign({}, ...batches.map(batch => batch.results));
  } finally {
    subscription.remove();
  }
}

async function checkNativeStrings() {
  const message = 'caf\u00e9 \u{1f680}';
  check(await RNHash.hashString('', algorithm)
    === 'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855',
  'Native empty string digest differs');
  check(await RNHash.hashString(message, algorithm)
    === '22b8c9581c75829df9ef018ebff80267c35f980ae1501f77d8a93ee193bede78',
  'Native UTF-8 string digest differs');
  check(await RNHash.generateHmac(message, 'cl\u00e9', hmacAlgorithm)
    === '36b1f22ed14ee457700a61bb6b3bc79bc9d898e4d71dae22a9a3cc60992ee5e5',
  'Native UTF-8 HMAC differs');

  await checkRejected(RNHash.hashString(message, 'invalid-digest'), 'Unsupported digest algorithm');
  await checkRejected(RNHash.generateHmac(message, 'key', 'invalid-hmac'), 'Unsupported HMAC algorithm');
}

async function checkNativeUrl() {
  const url = fixtureServer + '/hash-url';
  const headers = {'X-RNHash-Fixture': 'compatibility'};
  check(await RNHash.hashUrl(url, 'POST', headers, algorithm)
    === '60e8f7e6a315d0b8987e73e618f9488311aa4233d0a75e225a0b5d4bf6803286',
  'Native URL digest differs for the multi-chunk response');
  await checkRejected(RNHash.hashUrl(url, 'GET', headers, algorithm), 'HTTP error response for GET');
  await checkRejected(RNHash.hashUrl(url, 'POST', {}, algorithm), 'HTTP error response without the fixture header');
  check(await RNHash.hashUrl(fixtureServer+'/empty','GET',{},algorithm)===
    'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855','Empty HTTP response');
  if (Platform.OS==='ios')
    await checkRejected(RNHash.hashUrl(fixtureServer+'/interrupted','GET',{},'BLAKE3'),'Interrupted iOS HTTP response');
}

async function checkNativePaths() {
  const folder = (path, batchSize = -1, extension = '.txt') =>
    RNHash.hashFilesForFolder(path, algorithm, 0, 100, extension, batchSize, 0);
  const folders = (paths, batchSize = -1) =>
    RNHash.hashFilesForFolders(paths, algorithm, 0, 100, '.txt', batchSize, 0);

  check(await RNHash.hashFile(firstFile, algorithm) === abc, 'Native file digest differs');
  const missing = root + '/missing';
  await checkRejected(RNHash.hashFile(missing, algorithm), 'Missing file', 'RNH');
  await checkRejected(RNHash.hashFile(first, algorithm), 'Directory passed to hashFile', 'RNH');

  const fallback = await folder(firstFile);
  checkBatch(fallback, 1, 0, true);
  check(fallback.results.results === abc, 'Legacy single-file fallback differs');

  const [single, multi] = await Promise.all([folder(first), folders([first, second])]);
  checkBatch(single, 1, 0, true);
  check(Object.keys(single.results).length === 1 && single.results[firstFile] === abc,
    'Concurrent single-folder aggregate differs');
  checkBatch(multi, 3, 0, true);
  check(multi.results[firstFile] === abc && multi.results[secondFile] === hello
    && multi.results[thirdFile] === abc, 'Concurrent multi-folder aggregate is incomplete');

  const noMatches = await folder(first, -1, '.missing');
  checkBatch(noMatches, 0, 0, true);
  check(Object.keys(noMatches.results).length === 0, 'Filtered aggregate is not empty');
  const sizeFiltered = await RNHash.hashFilesForFolder(second, algorithm, 3, 5, '.txt', -1, 0);
  checkBatch(sizeFiltered, 0, 0, true);
  check(Object.keys(sizeFiltered.results).length === 0, 'Size filter included boundary files');
  const noRoots = await folders([empty]);
  checkBatch(noRoots, 0, 0, true);
  check(Object.keys(noRoots.results).length === 0, 'Empty multi-folder aggregate differs');

  await checkEvents(() => folder(empty, 2), 0, [0]);
  await checkEvents(() => folders([empty], 2), 0, [0]);
  const exact = await checkEvents(() => folder(second, 2), 2, [2]);
  check(exact[secondFile] === hello && exact[thirdFile] === abc, 'Exact batch digest differs');
  const partial = await checkEvents(() => folders([first, second], 2), 3, [2, 1]);
  check(partial[firstFile] === abc && partial[secondFile] === hello && partial[thirdFile] === abc,
    'Final partial batch is incomplete');
  const nonpositive = await checkEvents(() => folder(second, 0), 2, [1, 1]);
  check(nonpositive[secondFile] === hello && nonpositive[thirdFile] === abc,
    'Nonpositive batch size lost a digest');

  await checkRejected(folder(missing), 'Missing folder', 'RNH');
  await checkRejected(folders([first, missing]), 'Missing root in multi-folder hashing');
}

async function exercisePackage(expectNativeAndroid, computeHmac, installEntropy, fileFixture, stage) {
  installEntropy();
  const random = randomBytes(65537);
  check(random.length === 65537 && random.some(Boolean), 'Secure random byte generation failed');
  const bytes = Uint8Array.of(97, 98, 99);
  const {publicKey, privateKey} = await generateEd25519KeyPair();
  const signature = await ed25519Sign(privateKey, bytes);
  check(await ed25519Verify(publicKey, bytes, signature), 'Generated Ed25519 key failed verification');
  check(encodeBytes(await sha256(bytes), 'hex') === abc, 'Opt-in SHA-256 digest differs');
  for (const name of ['SHA3-224','SHA3-256','SHA3-384','SHA3-512','SHA-512/224','SHA-512/256']) {
    check(encodeBytes(await accelerated.digestBytes(bytes,name),'hex')===
      encodeBytes(await portable.digestBytes(bytes,name),'hex'),name+' mobile binary digest');
  }
  const tag = await computeHmac(bytes, Uint8Array.of(107, 101, 121));
  check(encodeBytes(tag, 'hex') === '9c196e32dc0175f86f4b1cb89289d6619de6bee699e4c378e68309ed97a1a6ab',
    'Opt-in HMAC-SHA256 hook differs');
  check(await JSHash('abc', algorithm) === abc, 'Public JS digest differs');
  check(await JSHmac('The quick brown fox jumps over the lazy dog', 'key',
    hmacAlgorithm)
    === 'f7bc83f430538424b13298e6aa6fb143ef4d59a14946175997479dbc2d1a3cd8',
  'Public JS HMAC differs');

  const kdfKey=Uint8Array.of(0xff,0,42), salt=new Uint8Array(0), info=Uint8Array.of(0,7);
  for (const width of [256,384,512]) {
    const opts={prf:'HMAC-SHA'+width,iterations:17,length:69};
    check(encodeBytes(await accelerated.pbkdf2(kdfKey,salt,opts),'hex')===
      encodeBytes(await portable.pbkdf2(kdfKey,salt,opts),'hex'),'PBKDF2 '+width);
    const hkdf='hkdfSha'+width;
    check(encodeBytes(await accelerated[hkdf](kdfKey,salt,info,69),'hex')===
      encodeBytes(await portable[hkdf](kdfKey,salt,info,69),'hex'),'HKDF '+width);
  }
  for (const profile of ['AES-128-GCM','AES-256-GCM','ChaCha20-Poly1305']) {
    const sender=mobileAead.generateKey(profile);
    const key=profile==='ChaCha20-Poly1305' ? sender.exportKey() : sender;
    const packet=await mobileAead.encrypt(profile,sender,bytes,info);
    check(encodeBytes(await portableAead.decrypt(profile,key,packet,info),'hex')==='616263',profile+' portable open');
    check(encodeBytes(await mobileAead.decrypt(profile,key,packet,info),'hex')==='616263',profile+' host open');
    packet[packet.length-1]^=1;
    await checkRejected(mobileAead.decrypt(profile,key,packet,info),'tampered '+profile);
  }
  for (const [curve,generate] of [['p256','generateP256KeyPair'],['p384','generateP384KeyPair'],['p521','generateP521KeyPair']]) {
    stage(curve+' signature');
    const pair=await accelerated[generate]();
    const sig=await accelerated[curve+'Sign'](pair.privateKey,bytes);
    check(await portable[curve+'Verify'](pair.publicKey,bytes,sig),curve+' reference verify');
    check(await accelerated[curve+'Verify'](pair.publicKey,bytes,sig),curve+' mobile verify');
  }
  const wrapKey=new Uint8Array(32), raw=new Uint8Array(16);
  const wrapped=await accelerated.aesWrapKey('AES-KW',wrapKey,raw);
  check(encodeBytes(wrapped,'hex')===encodeBytes(await portable.aesWrapKey('AES-KW',wrapKey,raw),'hex'),'AES-KW');
  for (const suite of ['X25519-HKDF-SHA256-AES-128-GCM','P-256-HKDF-SHA256-AES-128-GCM','X25519-HKDF-SHA256-ChaCha20Poly1305']) {
    stage(suite);
    const pair=await accelerated.generateHpkeKeyPair(suite);
    const packet=await accelerated.hpkeSeal(suite,pair.publicKey,bytes,info,salt);
    check(encodeBytes(await portable.hpkeOpen(suite,pair.privateKey,packet,info,salt),'hex')==='616263',suite+' portable open');
    const reference=await portable.hpkeSeal(suite,pair.publicKey,bytes,info,salt);
    check(encodeBytes(await accelerated.hpkeOpen(suite,pair.privateKey,reference,info,salt),'hex')==='616263',suite+' mobile open');
    const sender=await accelerated.setupHpkeSender(suite,pair.publicKey,info);
    const receiver=await portable.setupHpkeRecipient(suite,pair.privateKey,sender.enc,info);
    try {
      for (let i=0;i<2;i++) {
        const sealed=await sender.seal(bytes,info);
        check(encodeBytes(await receiver.open(sealed,info),'hex')==='616263',suite+' sequence');
      }
      check(encodeBytes(await sender.exportSecret(info,32),'hex')===encodeBytes(await receiver.exportSecret(info,32),'hex'),suite+' exporter');
    } finally { sender.close(); receiver.close(); }
  }
  const prepared=await mobileAead.prepareAesGcmKey('AES-128-GCM',raw);
  const encrypted=await prepared.encrypt(bytes,info);
  const opening=prepared.decryptBuffer(encrypted,info);
  prepared.close();
  check(encodeBytes(await opening,'hex')==='616263','Prepared AES in flight');
  await checkRejected(prepared.decrypt(encrypted,info),'Closed AES key');
  if (RNHash?.hostCrypto) {
    if (Platform.OS==='ios' && parseInt(Platform.Version,10)>=26) {
      const kem=await portable.generateMlKem768KeyPair();
      const encapsulated=await accelerated.mlKem768Encapsulate(kem.publicKey);
      check(encodeBytes(encapsulated.sharedSecret,'hex')===encodeBytes(await portable.mlKem768Decapsulate(kem.privateKey,encapsulated.ciphertext),'hex'),'ML-KEM portable decapsulation');
      const dsa=await portable.generateMlDsa65KeyPair();
      const signature=await portable.mlDsa65Sign(dsa.privateKey,bytes,info);
      check(await accelerated.mlDsa65Verify(dsa.publicKey,bytes,signature,info),'ML-DSA mobile verify');
      check(!await accelerated.mlDsa65Verify(dsa.publicKey,bytes,signature,salt),'ML-DSA wrong context');
    }
    stage('RSA');
    const rsa=await accelerated.generateRsaKeyPair('PS384',2048);
    const signature=await accelerated.rsaPssSign(rsa.privateKey,bytes,'PS384');
    check(await portable.rsaPssVerify(rsa.publicKey,bytes,signature,'PS384'),'RSA-PSS portable verify');
    check(await accelerated.rsaPssVerify(rsa.publicKey,bytes,signature,'PS384'),'RSA-PSS mobile verify');
    const enc={...rsa.publicKey,alg:'RSA-OAEP-256'},dec={...rsa.privateKey,alg:'RSA-OAEP-256'};
    const packet=await portable.rsaOaepEncrypt(enc,bytes,info);
    check(encodeBytes(await accelerated.rsaOaepDecrypt(dec,packet,info),'hex')==='616263','RSA-OAEP label');
    await checkRejected(accelerated.rsaOaepDecrypt(dec,packet,salt),'Wrong OAEP label');
  }
  stage('file providers');
  await fileFixture(root);
  if (expectNativeAndroid || (Platform.OS === 'ios' && RNHash)) {
    check(typeof RNHash?.hashFile === 'function', 'Native module was not autolinked');
    await checkNativeStrings();
    await checkNativePaths();
    await checkNativeUrl();
  } else if (Platform.OS === 'android') {
    check(RNHash == null, 'Expo Go unexpectedly loaded the native module');
  }
  stage('benchmarks');
  const samples={};
  async function compare(label,repeats,baseline,candidate) {
    const times={portable:[],mobile:[]};
    for (let round=0;round<5;round++) {
      for (const engine of (round%2 ? ['mobile','portable'] : ['portable','mobile'])) {
        const operation=engine==='mobile' ? candidate : baseline;
        const start=performance.now();
        for (let i=0;i<repeats;i++) await operation();
        if (round) times[engine].push((performance.now()-start)/repeats);
      }
    }
    samples[label]=times;
  }
  for (const size of [256,65536]) {
    const input=new Uint8Array(size);
    await compare('sha256-'+size,5,()=>portable.digestBytes(input,'SHA-256'),()=>accelerated.digestBytes(input,'SHA-256'));
    await compare('hmac-sha256-'+size,3,()=>portable.hmacBytes(input,kdfKey,'HmacSHA256'),()=>accelerated.hmacBytes(input,kdfKey,'HmacSHA256'));
  }
  const options={prf:'HMAC-SHA256',iterations:1024,length:32};
  await compare('pbkdf2-1024',1,()=>portable.pbkdf2(kdfKey,salt,options),()=>accelerated.pbkdf2(kdfKey,salt,options));
  await compare('hkdf-96',3,()=>portable.hkdfSha256(kdfKey,salt,info,96),()=>accelerated.hkdfSha256(kdfKey,salt,info,96));
  const block=new Uint8Array(4096);
  const baselineKey=await portableAead.prepareAesGcmKey('AES-128-GCM',raw);
  const mobileKey=await mobileAead.prepareAesGcmKey('AES-128-GCM',raw);
  try {
    await compare('aes128-gcm-prepared-4096',3,()=>baselineKey.encrypt(block,info),()=>mobileKey.encrypt(block,info));
  } finally { baselineKey.close(); mobileKey.close(); }
  return {platform:Platform.OS,version:Platform.Version,linked:Boolean(RNHash?.digestGroup),milliseconds:samples};
}

export default function SmokeApp({expectNativeAndroid = Platform.OS === 'android', installEntropy, fileFixture}) {
  const [computeHmac] = useHmacSha256();
  const [status, setStatus] = useState('Running package smoke checks');
  useEffect(() => {
    let timer, currentStage="hashes and KDFs";
    const stage=label=>{currentStage=label;};
    const deadline = new Promise((resolve, reject) => {
      timer = setTimeout(() => reject(new Error('Package call did not complete during '+currentStage)), 240000);
    });
    Promise.race([exercisePackage(expectNativeAndroid, computeHmac, installEntropy, fileFixture, stage), deadline]).then(
      metrics => ({ok: true, metrics}),
      error => ({ok: false, error: [String(error),error?.stack,JSON.stringify(error?.nativeStackAndroid)].filter(Boolean).join("\n")}),
    ).then(async result => {
      clearTimeout(timer);
      setStatus(result.ok ? 'Package smoke passed' : result.error);
      try {
        await fetch(fixtureServer + '/', {
          method: 'POST',
          headers: {'Content-Type': 'application/json'},
          body: JSON.stringify(result),
        });
      } catch (error) {
        setStatus(String(error));
      }
    });
    return () => clearTimeout(timer);
  }, [expectNativeAndroid, computeHmac, installEntropy, fileFixture]);
  return <Text>{status}</Text>;
}
