const {call,host}=require('./crypto-call.cjs');
const {bytes}=require('./host-bytes.cjs');
const empty=new Uint8Array(0);

function fixed(input,width) {
  const value=bytes(input);
  if (value.length!==width) throw new RangeError('Expected '+width+' bytes');
  return value;
}
function curve(fallback,spec) {
  const [profile,op]=spec.split('/');
  const size=({P256:32,P384:48,P521:66,Ed25519:32,X25519:32})[profile];
  const pub=profile.startsWith('P') ? 1+2*size : 32;
  return async function(...args) {
    if (!host()?.hostCrypto) return fallback(...args);
    let v=[];
    if (op==='public') v=[fixed(args[0],size)];
    if (op==='agree') v=[fixed(args[0],size),fixed(args[1],pub)];
    if (op==='sign') v=[fixed(args[0],size),bytes(args[1])];
    if (op==='verify') {
      const pk=fixed(args[0],pub), signature=bytes(args[2]);
      if (signature.length!==2*size) return false;
      v=[pk,bytes(args[1]),signature];
    }
    const saved=v.map(b=>b.slice());
    try {
      const result=await call(op,profile,saved);
      if (result===null) return await fallback(...saved);
      if (op==='generate') return {publicKey:result[0],privateKey:result[1]};
      if (op==='verify') return result[0][0]===1;
      return result[0];
    } finally { for (const value of saved) value.fill(0); }
  };
}

function pq(fallback,op) {
  return async function(...args) {
    if (!host()?.hostCrypto) return fallback(...args);
    const kem=op==='encapsulate';
    const key=fixed(args[0],kem ? 1184 : 1952);
    const inputs=[key];
    if (!kem) {
      const message=bytes(args[1]),context=bytes(args[3]===undefined ? empty : args[3]);
      if (context.length>255) throw new RangeError('Signature context exceeds 255 bytes');
      const sig=bytes(args[2]);
      if (sig.length!==3309) return false;
      inputs.push(message,sig,context);
    }
    const saved=inputs.map(v=>v.slice());
    const result=await call(op,kem ? 'ML-KEM-768' : 'ML-DSA-65',saved);
    if (result===null) return fallback(...saved);
    return kem ? {ciphertext:result[0],sharedSecret:result[1]} : result[0][0]===1;
  };
}

const suites=new Set(['X25519-HKDF-SHA256-ChaCha20Poly1305','X25519-HKDF-SHA256-AES-128-GCM','P-256-HKDF-SHA256-AES-128-GCM']);
function hpke(fallback,spec) {
  const [op,suite]=spec.split('/');
  return async function(...args) {
    const [profile,key,data,info=empty,aad=empty]=suite ? [suite,...args] : args;
    if (!host()?.hostCrypto || !suites.has(profile)) return fallback(...args);
    const encSize=profile.startsWith('P-256') ? 65 : 32;
    const k=fixed(key,op==='hpkeOpen' ? 32 : encSize);
    const inputs=[k,bytes(data),bytes(info),bytes(aad)].map(v=>v.slice());
    try {
      if (op==='hpkeOpen' && inputs[1].length<encSize+16) throw new RangeError('Truncated HPKE ciphertext');
      const result=await call(op,profile,inputs);
      if (result!==null) return result[0];
      return await (suite ? fallback(...inputs) : fallback(profile,...inputs));
    } finally { for (const value of inputs) value.fill(0); }
  };
}
module.exports={curve,pq,hpke};
