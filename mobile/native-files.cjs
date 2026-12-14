const {fileAPI,check}=require('./files.cjs');
const {encodeBytes}=require('react-hash/codecs');
const {NativeModules}=require('react-native');
const bridge=NativeModules.RNHash;
let sequence=0;
const api=fileAPI({
  stat:(path,root)=>bridge.fileInfo(path,root),
  list:(path,root)=>bridge.fileChildren(path,root),
  async hash(path,root,algorithm,{outputLength,signal},key) {
    check(signal);
    const id=String(++sequence);
    const cancel=()=>bridge.cancelFile(id);
    const pending=bridge.hashFileProfile(path,root,algorithm,outputLength ?? -1,
      key ? encodeBytes(key,'base64') : null,id);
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
  const {hmacBytes,decodeBytes}=require('react-hash/core');
  return encodeBytes(await hmacBytes(decodeBytes(text,'utf8'),decodeBytes(key,'utf8'),algorithm),'hex');
};
exports.hashUrl=(...args)=>bridge.hashUrl(...args);
