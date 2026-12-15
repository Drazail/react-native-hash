import {createHash,createHmac} from 'node:crypto';
import {fileAPI} from '../mobile/files.cjs';
import {hmacStream} from '../mobile/stream-mac.cjs';

const entry=(uri,directory=false,size=3)=>({uri,name:uri.split('/').pop(),identity:uri,directory,size});
const tree={
  '/a':[entry('/a/ONE.TXT'),entry('/a/b',true),entry('/a/no.bin')],
  '/a/b':[entry('/a/b/two.txt',false,5)], '/empty':[],
};
const host={
  stat:async uri=>entry(uri,Boolean(tree[uri])),
  list:async uri=>tree[uri],
  hash:async (uri,root,algorithm,opts,key)=>key ? createHmac('sha256',key).update(uri).digest('hex') : uri,
};
const api=fileAPI(host);
test('recursive scans preserve counts, suffix matching, exclusive bounds and the single-file result shape',async()=>{
  const result=await api.hashFilesForFolder('/a','SHA-256',0,5,'.txt',-1,0);
  expect(result).toEqual({FilesCount:1,batchNumber:0,isFinalBatch:true,results:{'/a/ONE.TXT':'/a/ONE.TXT'}});
  expect((await api.hashFilesForFolder('/a/no.bin','SHA-256')).results).toEqual({results:'/a/no.bin'});
  const overlap=await api.hashFilesForFolders(['/a','/a/b'],'SHA-256');
  expect(overlap.FilesCount).toBe(4);
  expect(Object.keys(overlap.results)).toHaveLength(3);
});
test('concurrent scans receive their own empty and partial batches',async()=>{
  const a=[], b=[];
  await Promise.all([api.hashFilesForFolder('/a','SHA-256',{batchSize:2,onBatch:x=>a.push(x)}),
    api.hashFilesForFolder('/empty','SHA-256',{batchSize:1,onBatch:x=>b.push(x)})]);
  expect(a.map(x=>[x.batchNumber,x.isFinalBatch,Object.keys(x.results).length])).toEqual([[0,false,2],[1,true,1]]);
  expect(b[0]).toEqual({FilesCount:0,batchNumber:0,isFinalBatch:true,results:{}});
});
test('an abort or a reader failure after the first batch never sends a final event',async()=>{
  const controller=new AbortController(), seen=[];
  await expect(api.hashFilesForFolder('/a','SHA-256',{batchSize:1,signal:controller.signal,onBatch:x=>{
    seen.push(x); controller.abort();
  }})).rejects.toBeDefined();
  expect(seen.map(x=>x.isFinalBatch)).toEqual([false]);
  const failed=[];
  const bad=fileAPI({...host,hash:async path=>{if (path.endsWith('two.txt')) throw Error('read failed');return path;}});
  await expect(bad.hashFilesForFolder('/a','SHA-256',{batchSize:1,onBatch:x=>failed.push(x)})).rejects.toThrow('read failed');
  expect(failed.map(x=>x.isFinalBatch)).toEqual([false]);
});
test('rejects invalid lengths on empty roots and verifies full file MACs',async()=>{
  for (const [profile,length] of [['SHA-256',32],['BLAKE2s',33],['SHAKE128',undefined]]) {
    await expect(api.hashFilesForFolder('/empty',profile,{outputLength:length})).rejects.toThrow();
  }
  const key=Uint8Array.of(4,5),tag=await api.hmacFile('/file',key,'HmacSHA256');
  expect(await api.verifyFileHmac('/file',key,'HmacSHA256',tag)).toBe(true);
  expect(await api.verifyFileHmac('/file',key,'HmacSHA256',tag.slice(2))).toBe(false);
  expect(await api.verifyFileHmac('/file',Uint8Array.of(4),'HmacSHA256',tag)).toBe(false);
});
test('Expo reads irregular chunks to EOF and closes its handle on success and failure',async()=>{
  const readBytes=jest.fn(), close=jest.fn();
  jest.doMock('expo-file-system',()=>({File:class { open(){return {readBytes,close};} },FileMode:{ReadOnly:'r'}}),{virtual:true});
  const expo=require('react-native-hash/expo/files');
  const a=new Uint8Array(65536).fill(51),b=Uint8Array.of(88);
  readBytes.mockResolvedValueOnce(b).mockResolvedValueOnce(a).mockResolvedValueOnce(b).mockResolvedValueOnce(new Uint8Array(0));
  expect(await expo.hashFile('/a b','SHA-256')).toBe(createHash('sha256').update(b).update(a).update(b).digest('hex'));
  readBytes.mockResolvedValueOnce(b).mockRejectedValueOnce(Error('grant lost'));
  await expect(expo.hashFile('/file','SHA-256')).rejects.toThrow('grant lost');
  expect(close).toHaveBeenCalledTimes(2);
});
test('Expo removes the private copy when a provider fails or a read is cancelled',async()=>{
  const remove=jest.fn(), copy=jest.fn(), open=jest.fn();
  jest.resetModules();
  jest.doMock('expo-file-system',()=>({
    Paths:{cache:'cache'}, FileMode:{ReadOnly:'r'},
    Directory:class { create(){} delete(){remove();} },
    File:class { copy(target){return copy(target);} open(){return open();} }
  }),{virtual:true});
  const expo=require('react-native-hash/expo/files');
  copy.mockRejectedValueOnce(Error('permission revoked'));
  await expect(expo.hashFile('content://provider/doc','SHA-256')).rejects.toThrow('permission revoked');
  const controller=new AbortController();
  copy.mockImplementationOnce(()=>controller.abort());
  await expect(expo.hashFile('content://provider/pipe','SHA-256',{signal:controller.signal})).rejects.toBeDefined();
  expect(open).not.toHaveBeenCalled();
  expect(remove).toHaveBeenCalledTimes(2);
});
test('streaming HMAC agrees with OpenSSL for long keys and uneven byte views',async()=>{
  const key=new Uint8Array(222).fill(9), bytes=new Uint8Array(16001).fill(3);
  for (const [alg,ref] of [['HmacSHA256','sha256'],['HMAC-SHA3-512','sha3-512']]) {
    const tag=await hmacStream([bytes.subarray(0,407),bytes.subarray(407)],key,alg);
    expect(Buffer.from(tag).toString('hex')).toBe(createHmac(ref,key).update(bytes).digest('hex'));
  }
});

test('plain classic files use the 4.x reader and scoped operations keep their profile options',async()=>{
  const old=jest.fn().mockResolvedValue('legacy digest'), profile=jest.fn().mockResolvedValue('profile digest');
  jest.resetModules();
  jest.doMock('react-native',()=>({NativeModules:{RNHash:{hashFile:old,hashFileProfile:profile}}}));
  const files=require('react-native-hash/files');
  await expect(files.hashFile('/single','SHA-256')).resolves.toBe('legacy digest');
  expect(old).toHaveBeenCalledWith('/single','SHA-256');
  const controller=new AbortController();
  await expect(files.hashFile('/single','SHA-256',{signal:controller.signal})).resolves.toBe('profile digest');
  await expect(files.hashFile('/single','SHAKE128',{outputLength:13})).resolves.toBe('profile digest');
  expect(profile).toHaveBeenCalledTimes(2);
  expect(profile.mock.calls[1].slice(0,5)).toEqual(['/single','/single','SHAKE128',13,null]);
});

test('Expo native file digest preserves errors, and cancellable reads stay interruptible',async()=>{
  const digest=jest.fn().mockResolvedValueOnce('abc').mockRejectedValueOnce(Error('access denied'));
  const readBytes=jest.fn().mockResolvedValue(new Uint8Array(0));
  jest.resetModules();
  jest.doMock('expo-file-system',()=>({File:class {
    digest(algorithm){return digest(algorithm);}
    open(){return {readBytes,close(){}};}
  },FileMode:{ReadOnly:'r'}}),{virtual:true});
  const files=require('react-native-hash/expo/files');
  await expect(files.hashFile('file:///a','SHA-512')).resolves.toBe('abc');
  await expect(files.hashFile('/b','SHA-256')).rejects.toThrow('access denied');
  await expect(files.hashFile('/b','SHA-256',{signal:new AbortController().signal}))
    .resolves.toBe(createHash('sha256').digest('hex'));
  expect(digest.mock.calls).toEqual([['SHA-512'],['SHA-256']]);
  expect(readBytes).toHaveBeenCalledTimes(1);
});

test('native hashing groups preserve public batch boundaries and root grants',async()=>{
  const hashGroup=jest.fn(async paths=>paths);
  const grouped=fileAPI({...host,hashGroup});
  const batches=[];
  await grouped.hashFilesForFolders(['/a','/a/b'],'SHA-256',{
    batchSize:3,onBatch:batch=>batches.push(batch)
  });
  expect(batches.map(batch=>[batch.FilesCount,batch.batchNumber,batch.isFinalBatch]))
    .toEqual([[4,0,false],[4,1,true]]);
  expect(hashGroup.mock.calls.map(([paths,root])=>[paths,root]))
    .toEqual([[['/a/ONE.TXT','/a/b/two.txt','/a/no.bin'],'/a']]);
  hashGroup.mockClear();
  await grouped.hashFilesForFolder('/a','SHA-256',{signal:new AbortController().signal});
  expect(hashGroup).not.toHaveBeenCalled();
});
