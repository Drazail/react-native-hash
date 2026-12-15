import {hpkeOperations} from 'react-hash/src/bytes/hpke-operations';
import {create} from 'react-hash/src/wasm/sha256-prf.generated';
import * as x25519 from 'react-native-hash/x25519';
import * as p256 from 'react-native-hash/p256';
import transport from './crypto-call.cjs';

// Keep the engine's exporter, message sequence, close and concurrent-call rules.
// The asymmetric and AEAD operations use the same adapters as the fixed imports.
async function cipher(op,profile,key,nonce,data,aad) {
  const result=await transport.call(op,profile,[key,nonce,data,aad]);
  if (!result) throw new Error('HPKE cipher provider unavailable');
  return result[0];
}
const operations=hpkeOperations(create,x25519,p256,cipher);
const suites=new Set(['X25519-HKDF-SHA256-AES-128-GCM','P-256-HKDF-SHA256-AES-128-GCM','X25519-HKDF-SHA256-ChaCha20Poly1305']);
function bind(fallback,spec) {
  const [op,fixed]=spec.split('/');
  return function(...args) {
    const suite=fixed ?? args[0], provider=transport.host();
    if (!provider?.hostCrypto || !suites.has(suite) ||
        (suite.endsWith('ChaCha20Poly1305') && !provider.chachaAvailable)) return fallback(...args);
    return fixed ? operations[op](fixed,...args) : operations[op](...args);
  };
}
export default {bind};
