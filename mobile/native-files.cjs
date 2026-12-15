const {fileAPI,check}=require('./files.cjs');
const {NativeModules}=require('react-native');
const bridge=NativeModules.RNHash;
const classic=new Set(['MD5','SHA-1','SHA-224','SHA-256','SHA-384','SHA-512']);
let sequence=0;
const api=fileAPI({
  hashGroup:bridge?.hashFileGroup && ((paths,root,algorithm,options)=>
    bridge.hashFileGroup(paths,root,algorithm,options.outputLength ?? -1)),
  stat:(path,root)=>bridge.fileInfo(path,root),
  list:(path,root)=>bridge.fileChildren(path,root),
  async hash(path,root,algorithm,{outputLength,signal},key) {
    check(signal);
    // Plain one-shot reads can share the existing native reader and its host
    // digest provider. Folder grants and cancellable reads use the scoped bridge.
    if (path===root && !signal && !key && outputLength===undefined && classic.has(algorithm)) {
      return bridge.hashFile(path,algorithm);
    }
    const id=String(++sequence);
    const cancel=()=>bridge.cancelFile(id);
    const pending=bridge.hashFileProfile(path,root,algorithm,outputLength ?? -1,
      key ? require('react-hash/codecs').encodeBytes(key,'base64') : null,id);
    signal?.addEventListener('abort',cancel,{once:true});
    try { const value=await pending; check(signal); return value; }
    finally { signal?.removeEventListener('abort',cancel); }
  }
});
exports.hashFile=api.hashFile;
exports.hashFilesForFolder=api.hashFilesForFolder;
exports.hashFilesForFolders=api.hashFilesForFolders;
exports.hmacFile=api.hmacFile;
exports.verifyFileHmac=api.verifyFileHmac;
exports.hashString=(...args)=>bridge.hashString(...args);
exports.generateHmac=async (text,key,algorithm)=>{
  const host=require('./classic-host.cjs').mac(text,key,algorithm);
  if (host!==undefined) return host;
  const {hmacBytes,decodeBytes,encodeBytes}=require('react-hash/core');
  return encodeBytes(await hmacBytes(decodeBytes(text,'utf8'),decodeBytes(key,'utf8'),algorithm),'hex');
};
exports.hashUrl=(...args)=>bridge.hashUrl(...args);
