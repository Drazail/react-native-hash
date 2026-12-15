import classicHost from '../mobile/classic-host.cjs';
import Hash from 'react-native-hash/mobile/classic';

const algorithms = new Map([
  ['MD5', Hash.MD5],
  ['SHA-1', Hash.SHA1],
  ['SHA-224', Hash.SHA224],
  ['SHA-256', Hash.SHA256],
  ['SHA-384', Hash.SHA384],
  ['SHA-512', Hash.SHA512],
  ['keccak', Hash.SHA3],
]);

export default async function JSHash(message, algorithm) {
  const digest = algorithms.get(algorithm);
  if (!digest) throw new Error(`${algorithm} algorithm is not suported`);
  const native = classicHost.hash(message, algorithm);
  if (native !== undefined) return native;
  return Hash.format.Hex.stringify(digest(message));
}
