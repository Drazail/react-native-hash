// Explicit overrides for Metro. Node and generic ESM/CJS keep their original exports.
const operations=new Map();
function add(module,entry,name,factory,parameter,aggregate=name) {
  let bindings=operations.get(entry);
  if (!bindings) operations.set(entry,bindings=[]);
  bindings.push({module,name,factory,parameter,aggregate});
}
for (const [suffix,profile] of Object.entries({md5:'MD5',sha1:'SHA-1',sha224:'SHA-224',sha256:'SHA-256',sha384:'SHA-384',sha512:'SHA-512'})) {
  add('host-bytes',suffix,suffix,'digest',profile,false);
  const title=profile.replace('-','').replace('SHA','Sha').replace('MD','Md');
  add('host-bytes','hmac-'+suffix,'hmac'+title,'hmac','Hmac'+profile.replace('-',''),false);
}
for (const bits of [256,384,512]) {
  add('host-bytes','hkdf-sha'+bits,'hkdfSha'+bits,'hkdf','SHA-'+bits);
  add('host-bytes','pbkdf2-sha'+bits,'pbkdf2','pbkdf2','SHA-'+bits,false);
}
for (const bits of [224,256,384,512])
  add('host-bytes','sha3-'+bits,'sha3_'+bits,'digest','SHA3-'+bits,false);
for (const bits of [224,256])
  add('host-bytes','sha512-'+bits,'sha512_'+bits,'digest','SHA-512/'+bits,false);
add('host-bytes','pbkdf2','pbkdf2','pbkdf2');
for (const [entry,profile] of Object.entries({'aes128-gcm':'AES-128-GCM','aes256-gcm':'AES-256-GCM','chacha20-poly1305':'ChaCha20-Poly1305',aead:undefined})) {
  for (const op of ['encrypt','decrypt']) add('host-cipher',entry,op,op,profile,false);
}
for (const [entry,profile] of [['aead',undefined],['aes128-gcm','AES-128-GCM'],['aes256-gcm','AES-256-GCM']])
  add('host-cipher',entry,'prepareAesGcmKey','prepare',profile,false);
for (const [entry,profile] of Object.entries({'aes-wrap':undefined,'aes-kw':'AES-KW','aes-kwp':'AES-KWP'})) {
  for (const [op,factory] of [['aesWrapKey','wrap'],['aesUnwrapKey','unwrap']])
    add('host-cipher',entry,op,factory,profile,entry==='aes-wrap');
}
for (const curve of ['P256','P384','P521','Ed25519','X25519']) {
  const stem=curve.toLowerCase();
  const names={generate:'generate'+curve+'KeyPair',public:stem+'PublicKey'};
  if (curve!=='Ed25519') names.agree=curve==='X25519' ? stem : stem+'Agree';
  if (curve!=='X25519') names.sign=stem+'Sign';
  // Keep the portable Ed25519 verifier's strict acceptance of encodings.
  if (curve.startsWith('P')) names.verify=stem+'Verify';
  for (const [op,name] of Object.entries(names)) add('host-public',stem,name,'curve',curve+'/'+op);
}
add('host-public','ml-kem768','mlKem768Encapsulate','pq','encapsulate');
add('host-public','ml-dsa65','mlDsa65Verify','pq','verify');
const hpkeSuites={'hpke':undefined,
  'hpke-x25519-hkdf-sha256-chacha20poly1305':'X25519-HKDF-SHA256-ChaCha20Poly1305',
  'hpke-x25519-hkdf-sha256-aes-128-gcm':'X25519-HKDF-SHA256-AES-128-GCM',
  'hpke-p-256-hkdf-sha256-aes-128-gcm':'P-256-HKDF-SHA256-AES-128-GCM'};
for (const [entry,suite] of Object.entries(hpkeSuites))
  for (const op of ['hpkeSeal','hpkeOpen']) add('host-public',entry,op,'hpke',suite ? op+'/'+suite : op,entry==='hpke');
for (const [entry,suite] of Object.entries(hpkeSuites))
  for (const op of ['generateHpkeKeyPair','setupHpkeSender','setupHpkeRecipient'])
    add('host-hpke',entry,op,'bind',suite ? op+'/'+suite : op,entry==='hpke');
const rsaProfiles={'rsa-pss':undefined,ps256:'PS256',ps384:'PS384',ps512:'PS512'};
for (const [entry,profile] of Object.entries(rsaProfiles))
  for (const op of ['generateRsaKeyPair','rsaPssSign','rsaPssVerify'])
    add('host-rsa',entry,op,'bind',profile ? op+'/'+profile : op,entry==='rsa-pss');
add('host-rsa','rs256','rs256Verify','bind','rs256Verify');
add('host-rsa','rsa-oaep-256','generateRsaKeyPair','bind','generateRsaKeyPair/RSA-OAEP-256',false);
for (const op of ['rsaOaepEncrypt','rsaOaepDecrypt']) add('host-rsa','rsa-oaep-256',op,'bind',op);
const core=[...operations.values()].flat().filter(op=>op.aggregate);
for (const [name,factory] of Object.entries({JSHash:'legacyHash',JSHmac:'legacyMac',digestBytes:'digest',hmacBytes:'hmac',verifyHmac:'verify',JSHmacBatch:'batch'}))
  core.push({module:'host-bytes',name,factory});
operations.set('core',core);
const hookName=name=>name==='JSHash' ? 'useHash' : name==='JSHmac' ? 'useHmac' : name==='JSHmacBatch' ? 'useHmacBatch' : 'use'+name[0].toUpperCase()+name.slice(1);

exports.writeMobile=function(name,base,directory,write,namedHooks) {
  const path=require('node:path');
  const imports=[];
  const from=target=>JSON.stringify(target);
  if (name==='hooks') {
    const accelerated=new Set(['core','aead'].flatMap(key=>(operations.get(key)??[]).map(op=>hookName(op.name))));
    for (const hook of namedHooks) imports.push(accelerated.has(hook)
      ? 'export { '+hook+' } from "./hooks/'+hook+'.native.js";'
      : 'export { '+hook+' } from "react-hash/hooks/'+hook+'";');
  } else if (name.startsWith('hooks/')) {
    const stem=name.slice(6);
    let entry=stem, bindings=operations.get(entry)??[];
    if (namedHooks.includes(stem)) {
      for (const group of ['core','aead']) {
        const match=(operations.get(group)??[]).find(op=>hookName(op.name)===stem);
        if (match) { entry=group; bindings=[match]; break; }
      }
    }
    imports.push('export * from '+from('react-hash/'+name)+';');
    if (bindings.length) {
      imports.push('import {useCryptoAction} from "react-hash/hooks/useCryptoAction";');
      for (const {name:operation} of bindings) {
        imports.push('import { '+operation+' } from '+from('../'+entry+'.native.js')+';');
        if (operation==='JSHash' || operation==='JSHmac') {
          const hook=hookName(operation);
          imports.push('import {'+hook+'With} from "react-hash/src/Hash/Hooks/'+hook+'With";',
            'export function '+hook+'(...args) { return '+hook+'With('+operation+',...args); }');
        } else if (operation==='digestBytes') imports.push(
          'import {useSelectedBytes} from "react-hash/src/Hash/Hooks/useSelectedBytes";',
          'const digest=(m,a,n)=>digestBytes(m,a,n===undefined ? undefined : {outputLength:n});',
          'export function useDigestBytes(a="SHA-256",m,n) { return useSelectedBytes(digest,a,m,n); }');
        else if (/^(sha[0-9]+(_[0-9]+)?|md5)$/.test(operation)) imports.push(
          'import {useFixedDigest} from "react-hash/src/Hash/Hooks/useFixedDigest";',
          'export function '+hookName(operation)+'(m) { return useFixedDigest('+operation+',m); }');
        else imports.push('export function '+hookName(operation)+'() { return useCryptoAction('+operation+'); }');
      }
    }
  } else {
    const upstream=from('react-hash/'+name);
    imports.push('export * from '+upstream+';');
    const bindings=operations.get(name)??[];
    for (const module of new Set(bindings.map(op=>op.module))) {
      const relative=path.relative(path.dirname(base),path.resolve(directory,'../mobile',module+(['host-rsa','host-hpke'].includes(module) ? '.js' : '.cjs'))).split(path.sep).join('/');
      imports.push('import '+module.replace(/-/g,'_')+' from '+from(relative)+';');
    }
    for (const {module,name:operation,factory,parameter} of bindings) {
      imports.push('import { '+operation+' as fallback_'+operation+' } from '+upstream+';',
        'export const '+operation+' = '+module.replace(/-/g,'_')+'.'+factory+'(fallback_'+operation+
        (parameter===undefined ? '' : ', '+from(parameter))+');');
    }
  }
  write(base+'.native.js',imports.join('\n')+'\n');
};
