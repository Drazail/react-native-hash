import {rsaFunctions} from './rsa-factory.js';
import {portableMath} from 'react-hash/src/bytes/publickey-kernel';
import {encodeBytes} from 'react-hash/codecs';
import transport from './crypto-call.cjs';

const provider={
  async generate(algorithm,bits) {
    const parts=await transport.call('rsaGenerate',algorithm,[Uint8Array.of(bits>>8,bits&255)]);
    if (parts===null) return;
    try {
      const [n,d,p,q,dp,dq,qi]=parts.map(value=>encodeBytes(value,'base64url'));
      const publicKey={kty:'RSA',alg:algorithm,e:'AQAB',n};
      return {publicKey,privateKey:{...publicKey,d,p,q,dp,dq,qi}};
    } finally { for (const value of parts) value.fill(0); }
  },
  async transform(key,n,message,secret) {
    const inputs=secret ? [n,message,secret[0],secret[1],secret[2]] : [n,message];
    const parts=await transport.call(secret ? 'rsaPrivate' : 'rsaPublic','RSA',inputs);
    return parts===null ? undefined : parts[0];
  }
};
const api=rsaFunctions(portableMath,undefined,undefined,provider);
function bind(fallback,spec) {
  const [op,fixed]=spec.split('/');
  return async function(...args) {
    if (!transport.host()?.hostCrypto) return fallback(...args);
    if (!fixed) return api[op](...args);
    if (op==='generateRsaKeyPair') return api[op](fixed,args[0]);
    if (op==='rsaPssSign') return api[op](args[0],args[1],fixed);
    if (op==='rsaPssVerify') return api[op](args[0],args[1],args[2],fixed);
    return api[op](...args);
  };
}
export default {bind};
