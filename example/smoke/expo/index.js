import React from 'react';
import {registerRootComponent} from 'expo';
import SmokeApp from './smoke/checks';
import {installSecureRandom} from 'react-native-hash/expo/entropy';
import {Directory,File,Paths} from 'expo-file-system';
import * as files from 'react-native-hash/expo/files';
import {runFileJourney} from './smoke/file-journey';
import * as nativeCrypto from 'react-native-hash/expo/crypto';
import * as portable from 'react-native-hash/aead';
import {encodeBytes} from 'react-native-hash/codecs';

async function fileFixture() {
  const root=new Directory(Paths.cache,'rnh-smoke-'+Date.now());
  root.create();
  try {
    const bytes=Uint8Array.of(0,97,98,99,0).subarray(1,4);
    if (encodeBytes(await nativeCrypto.digestBytes(bytes,'SHA-256'),'hex')!=='ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad') throw Error('Expo digest view mismatch');
    for (const profile of ['AES-128-GCM','AES-256-GCM']) {
      const key=portable.generateKey(profile);
      for (const [sender,receiver] of [[nativeCrypto,portable],[portable,nativeCrypto]]) {
        const packet=await sender.encrypt(profile,key,bytes,bytes);
        if (encodeBytes(await receiver.decrypt(profile,key,packet,bytes),'hex')!=='616263') throw Error('Expo AES packet mismatch');
        packet[packet.length-1]^=1;
        let rejected=false;
        try { await receiver.decrypt(profile,key,packet,bytes); } catch { rejected=true; }
        if (!rejected) throw Error('Modified AES packet accepted');
      }
    }
    for (const child of ['first','second','empty','details']) new Directory(root,child).create();
    for (const [name,text] of [['first/one.txt','abc'],['second/two.txt','hello'],['second/three.txt','abc'],['details/zero.dat',''],['details/sample-?.txt','a'.repeat(131075)]]) {
      const file=new File(root,name);
      file.create();
      file.write(text);
    }
    await runFileJourney(files,root.uri.replace(/\/$/,''));
    const digest=await files.hashUrl('http://localhost:8765/hash-url','POST',{'X-RNHash-Fixture':'compatibility'},'SHA-256');
    if (digest!=='60e8f7e6a315d0b8987e73e618f9488311aa4233d0a75e225a0b5d4bf6803286') throw Error('Expo HTTP digest mismatch');
  } finally { root.delete(); }
}

function App() {
  return <SmokeApp installEntropy={installSecureRandom} fileFixture={fileFixture} expectNativeAndroid={process.env.EXPO_PUBLIC_SMOKE_NATIVE_ANDROID === '1'} />;
}

registerRootComponent(App);
