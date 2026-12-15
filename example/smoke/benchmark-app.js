import React, {useEffect} from 'react';
import {AppRegistry, Text} from 'react-native';
import {name} from './app.json';
import {hashFile,hashFilesForFolder,fixturePath} from './benchmark-backend';

async function measureFolder() {
  const root=fixturePath.replace(/\/[^/]+$/, '/rnh-tiny');
  const reference='ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad';
  const samples={perFile:[],grouped:[]};
  for (let round=0;round<5;round++) {
    for (const mode of round%2 ? ['grouped','perFile'] : ['perFile','grouped']) {
      const options=mode==='grouped' ? {} : {signal:new AbortController().signal};
      const start=performance.now();
      const batch=await hashFilesForFolder(root,'SHA-256',options);
      const elapsed=performance.now()-start;
      const values=Object.values(batch.results);
      if (batch.FilesCount!==1024 || values.length!==1024 || values.some(v=>v!==reference))
        throw Error('Invalid folder benchmark results');
      if (round) samples[mode].push(elapsed);
    }
  }
  return {files:1024,bytesPerFile:3,milliseconds:samples};
}

async function measure() {
  const phase=await (await fetch('http://localhost:8765/benchmark-phase')).text();
  if (phase==='folders') return measureFolder();
  const warm=await hashFile(fixturePath,'SHA-256');
  for (let i=0;i<2;i++) await hashFile(fixturePath,'SHA-256');
  const times=[];
  let previous=performance.now(), worstGap=0;
  const tick=()=>{const now=performance.now(); worstGap=Math.max(worstGap,now-previous); previous=now;};
  const timer=setInterval(tick,16);
  try {
    for (let i=0;i<5;i++) {
      const start=performance.now();
      if (await hashFile(fixturePath,'SHA-256')!==warm) throw Error('Digest changed during measurement');
      times.push(performance.now()-start);
      tick();
    }
  } finally { clearInterval(timer); }
  return {digest:warm,bytes:64*1024*1024,milliseconds:times,worstTickGapMs:worstGap};
}
function Benchmark() {
  useEffect(()=>{
    measure().then(metrics=>({ok:true,metrics}),error=>({ok:false,error:String(error)}))
      .then(result=>fetch('http://localhost:8765/',{method:'POST',body:JSON.stringify(result)}));
  },[]);
  return <Text>File benchmark</Text>;
}
AppRegistry.registerComponent(name,()=>Benchmark);
