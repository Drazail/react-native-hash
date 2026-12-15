const {digestStream} = require('react-hash/core');
const profiles = new Map([
  ['HmacMD5',['MD5',64]], ['HmacSHA1',['SHA-1',64]], ['HmacSHA224',['SHA-224',64]],
  ['HmacSHA256',['SHA-256',64]], ['HmacSHA384',['SHA-384',128]], ['HmacSHA512',['SHA-512',128]],
  ['HmacSHA3',['keccak',72]], ['HmacRIPEMD160',['RIPEMD-160',64]],
  ['HMAC-SHA3-256',['SHA3-256',136]], ['HMAC-SHA3-512',['SHA3-512',72]],
]);
async function hmacStream(chunks, key, algorithm, options = {}) {
  const profile = profiles.get(algorithm);
  if (!profile) throw new RangeError('Unsupported HMAC profile');
  const [hash, width] = profile;
  const pad = new Uint8Array(width);
  let shortened, inner;
  try {
    if (key.length > width) shortened = await digestStream([key],hash,options);
    pad.set(shortened || key);
    for (let i=0;i<width;i++) pad[i]^=0x36;
    async function* padded() { yield pad; yield* chunks; }
    inner = await digestStream(padded(),hash,options);
    for (let i=0;i<width;i++) pad[i]^=0x36^0x5c;
    return await digestStream([pad,inner],hash,options);
  } finally {
    pad.fill(0);
    shortened?.fill(0);
    inner?.fill(0);
  }
}
exports.hmacStream=hmacStream;
