import {JSHash, useHmac as legacyHmac} from 'react-native-hash';
import {digestBytes, type ByteInput} from 'react-native-hash/core';
import {digestBytes as acceleratedDigest} from 'react-native-hash/core/wasm';
import {sha256} from 'react-native-hash/sha256';
import {encrypt} from 'react-native-hash/aes128-gcm';
import {useHmac} from 'react-native-hash/hooks';
import {useSha256} from 'react-native-hash/hooks/sha256';
import {useVerifyHmac} from 'react-native-hash/hooks/useVerifyHmac';
import {installSecureRandom as installNative} from 'react-native-hash/native/entropy';
import {installSecureRandom as installExpo} from 'react-native-hash/expo/entropy';

export const entropyInstallers: Array<() => void> = [installNative, installExpo];
import {hashFile, hashFilesForFolder, verifyFileHmac} from 'react-native-hash/files';
import * as expoFiles from 'react-native-hash/expo/files';
export async function fileConsumer(uri:string, signal:AbortSignal) {
  await hashFile(uri,'SHAKE256',{outputLength:24,signal});
  await hashFilesForFolder(uri,'SHA-256',{batchSize:5,onBatch:batch=>{Object.keys(batch.results);}});
  return verifyFileHmac(uri,new Uint8Array(8),'HmacSHA256',await expoFiles.hmacFile(uri,new Uint8Array(8),'HmacSHA256'));
}

export async function digests(bytes: ByteInput) {
  const result: Uint8Array = await sha256(bytes);
  await digestBytes(bytes, 'SHA-256');
  await acceleratedDigest(bytes, 'SHA3-256');
  await encrypt(new Uint8Array(16), result);
  return JSHash('abc', 'SHA-256');
}

export function useConsumer(bytes: Uint8Array) {
  const [digest, setMessage] = useSha256(bytes);
  const [verify] = useVerifyHmac();
  const [tag] = useHmac();
  const [legacyTag] = legacyHmac();
  return {digest, setMessage, tag, legacyTag, verify};
}
