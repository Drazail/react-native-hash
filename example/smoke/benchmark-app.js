import React, {useEffect} from 'react';
import {AppRegistry, Text} from 'react-native';
import {name} from './app.json';
import {hashFile} from './benchmark-backend';

async function measure() {
  const path='/sdcard/Android/data/com.example/files/rnh-benchmark.bin';
  const warm=await hashFile(path,'SHA-256');
  const times=[];
  let previous=performance.now(), worstGap=0;
  const tick=()=>{const now=performance.now(); worstGap=Math.max(worstGap,now-previous); previous=now;};
  const timer=setInterval(tick,16);
  try {
    for (let i=0;i<5;i++) {
      const start=performance.now();
      if (await hashFile(path,'SHA-256')!==warm) throw Error('Digest changed during measurement');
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
