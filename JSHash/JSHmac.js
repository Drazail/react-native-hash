import classicHost from '../mobile/classic-host.cjs';
import Hash from 'react-native-hash/mobile/classic';

const algorithms = new Map([
  ['HmacMD5', Hash.HmacMD5],
  ['HmacSHA1', Hash.HmacSHA1],
  ['HmacSHA224', Hash.HmacSHA224],
  ['HmacSHA256', Hash.HmacSHA256],
  ['HmacSHA384', Hash.HmacSHA384],
  ['HmacSHA512', Hash.HmacSHA512],
]);

export default async function JSHmac(message, key, algorithm) {
  const mac = algorithms.get(algorithm);
  if (!mac) throw new Error(`${algorithm} algorithm is not suported`);
  const native = classicHost.mac(message, key, algorithm);
  if (native !== undefined) return native;
  return Hash.format.Hex.stringify(mac(message, key));
}
