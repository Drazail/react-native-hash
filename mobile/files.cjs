const fixed = new Set(['MD5','SHA-1','SHA-224','SHA-256','SHA-384','SHA-512','SHA-512/224','SHA-512/256',
  'keccak','SHA3-224','SHA3-256','SHA3-384','SHA3-512','RIPEMD-160']);
const macs = new Set(['HmacMD5','HmacSHA1','HmacSHA224','HmacSHA256','HmacSHA384','HmacSHA512',
  'HmacRIPEMD160','HmacSHA3','HMAC-SHA3-256','HMAC-SHA3-512']);
function validate(profile, length) {
  if (fixed.has(profile) && length === undefined) return;
  if (['BLAKE2b','BLAKE2s','BLAKE3'].includes(profile) && length === undefined) return;
  if (!Number.isSafeInteger(length) || length < 0 || length > 0x3fffffff) throw new RangeError('Invalid file digest profile or output length');
  if (profile === 'SHAKE128' || profile === 'SHAKE256' || profile === 'BLAKE3') return;
  if (length > 0 && ((profile === 'BLAKE2s' && length <= 32) || (profile === 'BLAKE2b' && length <= 64))) return;
  throw new RangeError('Invalid file digest profile or output length');
}
function check(signal) {
  if (signal?.aborted) throw signal.reason ?? new Error('File operation cancelled');
}
function delay(ms,signal) {
  check(signal);
  if (!ms) return;
  return new Promise((resolve,reject) => {
    function abort() { clearTimeout(timer); reject(signal.reason ?? new Error('File operation cancelled')); }
    const timer=setTimeout(() => { signal?.removeEventListener('abort',abort); resolve(); },ms);
    signal?.addEventListener('abort',abort,{once:true});
  });
}
function byteView(value) {
  if (ArrayBuffer.isView(value)) return new Uint8Array(value.buffer,value.byteOffset,value.byteLength);
  if (value instanceof ArrayBuffer) return new Uint8Array(value);
  throw new TypeError('Expected a byte input');
}
function fileAPI(host) {
  async function hashFile(path, algorithm, options={}) {
    validate(algorithm,options.outputLength);
    check(options.signal);
    return host.hash(path,path,algorithm,options);
  }
  async function hmacFile(path,key,algorithm,options={}) {
    if (!macs.has(algorithm)) throw new RangeError('Invalid file HMAC profile');
    check(options.signal);
    const owned=byteView(key).slice();
    try { return await host.hash(path,path,algorithm,options,owned); }
    finally { owned.fill(0); }
  }
  async function verifyFileHmac(path,key,algorithm,tag,options) {
    const {decodeBytes}=require('react-hash/codecs');
    const expected=typeof tag==='string' ? decodeBytes(tag,'hex') : byteView(tag).slice();
    const actual=decodeBytes(await hmacFile(path,key,algorithm,options),'hex');
    if (actual.length!==expected.length) return false;
    let diff=0;
    for (let i=0;i<actual.length;i++) diff |= actual[i]^expected[i];
    return diff===0;
  }
  async function folders(roots,single,algorithm,opts,max,extension,size,wait) {
    const legacy=typeof opts==='number';
    const options=legacy ? {minFileSize:opts,maxFileSize:max,extensionFilter:extension,batchSize:size,delay:wait} : opts ?? {};
    const {minFileSize=-1,maxFileSize=Infinity,extensionFilter='',batchSize=-1,delay:ms=0,signal,onBatch}=options;
    validate(algorithm,options.outputLength);
    if (!Number.isSafeInteger(batchSize) || !Number.isSafeInteger(ms) || ms<0) throw new RangeError('Invalid batch size or delay');
    if (!legacy && batchSize!==-1 && typeof onBatch!=='function') throw new TypeError('Batched scans require onBatch');
    const files=[];
    check(signal);
    for (const root of roots) {
      const first=await host.stat(root,root);
      check(signal);
      if (single && !first.directory) {
        const value=await host.hash(root,root,algorithm,options);
        check(signal);
        return {FilesCount:1,isFinalBatch:true,batchNumber:0,results:{results:value}};
      }
      if (!first.directory) throw new Error('Expected directory: '+root);
      const pending=[first];
      const seen=new Set();
      while (pending.length) {
        check(signal);
        const entry=pending.pop();
        if (!entry.directory) {
          // Android providers may expose opaque IDs without a filename. Match the
          // reusable document identifier identically in Expo Go and linked apps.
          const name=legacy || entry.uri.startsWith('content://') ? entry.uri : entry.name;
          if (!name.toLowerCase().endsWith(extensionFilter)) continue;
          if (entry.size<0 && (minFileSize!==-1 || maxFileSize!==Infinity)) throw new Error('File size unavailable: '+entry.uri);
          if (entry.size<0 || (entry.size>minFileSize && entry.size<maxFileSize)) files.push([entry.uri,root]);
          continue;
        }
        if (seen.has(entry.identity)) continue;
        seen.add(entry.identity);
        const children=await host.list(entry.uri,root);
        for (let i=children.length-1;i>=0;i--) pending.push(children[i]);
      }
    }
    const limit=batchSize===-1 ? Infinity : Math.max(1,batchSize);
    let index=0, batchNumber=0;
    do {
      const results=Object.create(null);
      const end=Math.min(files.length,index+limit);
      while (index<end) {
        check(signal);
        const [uri,root]=files[index];
        if (host.hashGroup && !signal && (options.outputLength ?? 0)<=65536 && index+1<end && files[index+1][1]===root) {
          const paths=[uri];
          index++;
          while (index<end && paths.length<32 && files[index][1]===root) paths.push(files[index++][0]);
          const digests=await host.hashGroup(paths,root,algorithm,options);
          for (let i=0;i<paths.length;i++) results[paths[i]]=digests[i];
        } else {
          results[uri]=await host.hash(uri,root,algorithm,options);
          index++;
        }
      }
      check(signal);
      const batch={FilesCount:files.length,batchNumber:batchNumber++,isFinalBatch:index===files.length,results};
      if (batchSize===-1) return batch;
      if (files.length) await delay(ms,signal);
      check(signal);
      if (legacy) require('react-native').DeviceEventEmitter.emit('RNHashBatch',batch);
      else await onBatch(batch);
    } while (index<files.length);
    return null;
  }
  return {hashFile,hmacFile,verifyFileHmac,
    hashFilesForFolder:(root,...args)=>folders([root],true,...args),
    hashFilesForFolders:(roots,...args)=>folders(roots,false,...args)};
}
module.exports={fileAPI,check,validate};
