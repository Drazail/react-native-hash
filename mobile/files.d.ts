import type {HashBatch} from '../index';
import type {ByteInput} from 'react-hash/core';
export type FileDigest = 'MD5'|'SHA-1'|'SHA-224'|'SHA-256'|'SHA-384'|'SHA-512'|'SHA-512/224'|'SHA-512/256'|'keccak'|'SHA3-224'|'SHA3-256'|'SHA3-384'|'SHA3-512'|'RIPEMD-160'|'BLAKE2s'|'BLAKE2b'|'BLAKE3'|'SHAKE128'|'SHAKE256';
export type FileMac = 'HmacMD5'|'HmacSHA1'|'HmacSHA224'|'HmacSHA256'|'HmacSHA384'|'HmacSHA512'|'HmacSHA3'|'HmacRIPEMD160'|'HMAC-SHA3-256'|'HMAC-SHA3-512';
export interface FileOptions { signal?: AbortSignal; outputLength?: number }
export interface FolderOptions extends FileOptions {
  minFileSize?: number; maxFileSize?: number; extensionFilter?: string;
  batchSize?: number; delay?: number; onBatch?: (batch: HashBatch)=>void|Promise<void>;
}
export function hashFile(path:string, algorithm:FileDigest, options?:FileOptions): Promise<string>;
export function hmacFile(path:string, key:ByteInput, algorithm:FileMac, options?:Pick<FileOptions,'signal'>): Promise<string>;
export function verifyFileHmac(path:string, key:ByteInput, algorithm:FileMac, tag:string|ByteInput, options?:Pick<FileOptions,'signal'>): Promise<boolean>;
export function hashFilesForFolder(path:string, algorithm:FileDigest, options?:FolderOptions): Promise<HashBatch|null>;
export function hashFilesForFolders(paths:string[], algorithm:FileDigest, options?:FolderOptions): Promise<HashBatch|null>;
export function hashFilesForFolder(path:string, algorithm:FileDigest, min:number,max:number,suffix:string,batch:number,delay:number): Promise<HashBatch|null>;
export function hashFilesForFolders(paths:string[], algorithm:FileDigest, min:number,max:number,suffix:string,batch:number,delay:number): Promise<HashBatch|null>;
export function hashString(text:string,algorithm:FileDigest):Promise<string>;
export function generateHmac(text:string,key:string,algorithm:FileMac):Promise<string>;
export function hashUrl(url:string,method:string,headers:Record<string,string>,algorithm:FileDigest):Promise<string>;
