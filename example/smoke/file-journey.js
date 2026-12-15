import {digestStream,hmacBytes,encodeBytes} from 'react-native-hash/core';
import {Platform} from 'react-native';
const profiles=['MD5','SHA-1','SHA-224','SHA-256','SHA-384','SHA-512','SHA-512/224','SHA-512/256',
  'keccak','SHA3-224','SHA3-256','SHA3-384','SHA3-512','RIPEMD-160','BLAKE2s','BLAKE2b','BLAKE3','SHAKE128','SHAKE256'];
export async function runFileJourney(api,root) {
  const path=root+'/first/one.txt', bytes=Uint8Array.of(97,98,99);
  for (const algorithm of profiles) {
    const options=algorithm.startsWith('SHAKE') ? {outputLength:35} :
      algorithm.startsWith('BLAKE') ? {outputLength:17} : {};
    const expected=encodeBytes(await digestStream([bytes],algorithm,options),'hex');
    const one=await api.hashFile(path,algorithm,options);
    const folder=await api.hashFilesForFolder(root+'/first',algorithm,options);
    const multi=await api.hashFilesForFolders([root+'/first',root+'/second'],algorithm,options);
    if (one!==expected || folder.results[path]!==expected || multi.results[path]!==expected ||
        folder.FilesCount!==1 || multi.FilesCount!==3) throw Error('File profile mismatch: '+algorithm);
  }
  for (const alg of ['HmacMD5','HmacSHA1','HmacSHA224','HmacSHA256','HmacSHA384','HmacSHA512',
    'HmacSHA3','HmacRIPEMD160','HMAC-SHA3-256','HMAC-SHA3-512']) {
    const key=new Uint8Array(145).fill(11);
    const tag=encodeBytes(await hmacBytes(bytes,key,alg),'hex');
    if (await api.hmacFile(path,key,alg)!==tag || !await api.verifyFileHmac(path,key,alg,tag) ||
        await api.verifyFileHmac(path,key,alg,tag.slice(2))) throw Error('File MAC mismatch: '+alg);
  }
  for (const [name,bytes] of [['sample-π.txt',new Uint8Array(131075).fill(97)],['zero.dat',new Uint8Array()]]) {
    const digest=encodeBytes(await digestStream([bytes],'SHA-256'),'hex');
    if (await api.hashFile(root+'/details/'+(root.startsWith('file:') ? encodeURIComponent(name) : name),'SHA-256')!==digest) throw Error('Boundary file mismatch: '+name);
  }
  const batches=[];
  await api.hashFilesForFolder(root+'/empty','SHA-256',{batchSize:1,onBatch:b=>batches.push(b)});
  if (batches.length!==1 || batches[0].FilesCount!==0 || !batches[0].isFinalBatch) throw Error('Empty terminal batch missing');
  if (Platform.OS==='android') {
    const authority='content://org.rnh.fixture.docs';
    async function providerCall(label,operation) {
      try { return await operation(); }
      catch (error) { throw Error(label+': '+String(error)); }
    }
    const digest=await providerCall('granted document',()=>api.hashFile(authority+'/document/abc','SHA-256'));
    if (await providerCall('pipe document',()=>api.hashFile(authority+'/document/pipe','SHA-256'))!==digest) throw Error('Non-seekable document mismatch');
    const folder=await providerCall('granted tree',()=>api.hashFilesForFolder(authority+'/tree/root','SHA-256'));
    if (digest!=='ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad' ||
        folder.FilesCount!==1 || Object.values(folder.results)[0]!==digest) throw Error('Android URI grant mismatch');
    let denied=false;
    try { await api.hashFile(authority+'/document/denied','SHA-256'); } catch { denied=true; }
    if (!denied) throw Error('Ungranted document was readable');
  }
}
