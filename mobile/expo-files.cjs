const {File,Directory,FileMode,Paths}=require('expo-file-system');
const {digestStream,hmacBytes}=require('react-hash/core');
const {encodeBytes,decodeBytes}=require('react-hash/codecs');
const {hmacStream}=require('./stream-mac.cjs');
const {fileAPI,check,validate}=require('./files.cjs');
function fileUri(path) {
  return path.startsWith('/') ? 'file://'+path.split('/').map(encodeURIComponent).join('/') : path;
}
function describe(item,uri) {
  if (!item.exists) throw Object.assign(new Error('File or directory is inaccessible: '+uri),{code:'RNH'});
  const directory=item instanceof Directory;
  return {uri,name:item.name,identity:item.uri,directory,size:directory ? 0 : item.size};
}
const fileDigests=new Set(['MD5','SHA-1','SHA-256','SHA-384','SHA-512']);
let nextCopy=0;
function privateCacheDirectory() {
  for (;;) {
    const dir=new Directory(Paths.cache,'rnh-stream-'+Date.now()+'-'+(++nextCopy));
    try { dir.create(); return dir; }
    catch (error) { if (!dir.exists) throw error; }
  }
}
async function* readFile(path,signal) {
  check(signal);
  let temporary,handle;
  try {
    let source=new File(fileUri(path));
    if (path.startsWith('content://')) {
      // SDK 58 FileHandle queries size and position. Picker providers can return
      // a pipe. Expo's native copy streams it to EOF without seeking.
      temporary=privateCacheDirectory();
      const local=new File(temporary,'document');
      await source.copy(local);
      check(signal);
      source=local;
    }
    handle=source.open(FileMode.ReadOnly);
    for (;;) {
      check(signal);
      const chunk=await handle.readBytes(65536);
      check(signal);
      if (!chunk.length) return;
      yield chunk;
    }
  } finally {
    try { handle?.close(); }
    finally { if (temporary) temporary.delete(); }
  }
}
const api=fileAPI({
  stat(path) {
    const uri=fileUri(path);
    // Android Paths.info accepts file URLs only. SAF uses the granted document.
    const directory=uri.startsWith('content://') ? new Directory(uri).exists : Paths.info(uri).isDirectory;
    const item=directory ? new Directory(uri) : new File(uri);
    return describe(item,path);
  },
  list(path) {
    return new Directory(fileUri(path)).list().map(item=>describe(item,
      path.startsWith('/') ? path.replace(/\/$/,'')+'/'+item.name : item.uri));
  },
  async hash(path,root,algorithm,options,key) {
    if (!key && !options.signal && fileDigests.has(algorithm) &&
        (path.startsWith('/') || path.startsWith('file://'))) {
      const file=new File(fileUri(path));
      if (typeof file.digest==='function') return file.digest(algorithm);
    }
    const chunks=readFile(path,options.signal);
    // Await an in-flight bounded read so the file handle closes before rejection.
    const digestOptions={outputLength:options.outputLength};
    const digest=key ? await hmacStream(chunks,key,algorithm,digestOptions) : await digestStream(chunks,algorithm,digestOptions);
    check(options.signal);
    return encodeBytes(digest,'hex');
  }
});
exports.hashFile=api.hashFile;
exports.hashFilesForFolder=api.hashFilesForFolder;
exports.hashFilesForFolders=api.hashFilesForFolders;
exports.hmacFile=api.hmacFile;
exports.verifyFileHmac=api.verifyFileHmac;
exports.hashString=async (text,algorithm)=>{
  validate(algorithm);
  const input=decodeBytes(text,'utf8');
  const digest=require('./host-bytes.cjs').expoDigest(input,algorithm);
  return encodeBytes(await (digest ?? digestStream([input],algorithm)),'hex');
};
exports.generateHmac=async (text,key,algorithm)=>
  encodeBytes(await hmacBytes(decodeBytes(text,'utf8'),decodeBytes(key,'utf8'),algorithm),'hex');
exports.hashUrl=async (url,method,headers,algorithm)=>{
  validate(algorithm);
  if (!/^https?:\/\//i.test(url)) throw new TypeError('Expected HTTP URL');
  const {fetch}=require('expo/fetch');
  const response=await fetch(url,{method,headers});
  if (!response.ok) {
    await response.body?.cancel();
    throw new Error('HTTP status '+response.status);
  }
  async function* chunks() {
    if (!response.body) return;
    const reader=response.body.getReader();
    let done=false;
    try {
      for (;;) {
        const item=await reader.read();
        if (item.done) { done=true; return; }
        yield item.value;
      }
    } finally { try { if (!done) await reader.cancel(); } finally { reader.releaseLock(); } }
  }
  return encodeBytes(await digestStream(chunks(),algorithm),'hex');
};
