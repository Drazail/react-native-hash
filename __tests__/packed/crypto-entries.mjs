// Copy into an isolated installed consumer so every lookup uses its export maps.
import assert from 'node:assert/strict';
import {readdirSync, writeFileSync} from 'node:fs';
import {createRequire} from 'node:module';
import path from 'node:path';

const require = createRequire(import.meta.url);
const upstream = require('react-hash/package.json');
const mobile = require('react-native-hash/package.json');
const {hmacStream}=require('react-native-hash/mobile/stream-mac.cjs');
const {createHmac}=require('node:crypto');
for (const [algorithm,ref] of [['HmacRIPEMD160','ripemd160'],['HMAC-SHA3-512','sha3-512']]) {
  const key=Buffer.alloc(222,9), bytes=Buffer.alloc(16001,3);
  const tag=await hmacStream([bytes.subarray(0,407),bytes.subarray(407)],key,algorithm);
  assert.equal(Buffer.from(tag).toString('hex'),createHmac(ref,key).update(bytes).digest('hex'));
}
assert.equal(mobile.dependencies['react-hash'], upstream.version);

// An existing host needs neither mobile runtime to load and call the installers.
const host = globalThis.crypto;
assert.equal(typeof host.getRandomValues, 'function');
for (const provider of ['native', 'expo']) {
  const specifier = 'react-native-hash/' + provider + '/entropy';
  const {installSecureRandom} = await import(specifier);
  assert.equal(require(specifier).installSecureRandom, installSecureRandom);
  installSecureRandom();
  assert.equal(globalThis.crypto, host);
}

// These upstream paths belong to its legacy root or internal source layout.
const excluded = new Set(['.', './index', './Constants', './src/Hash/lib', './src/bytes/aead-packet',
  './src/bytes/chacha*', './src/*.js', './src/*', './*']);
const publicKeys = Object.keys(upstream.exports).filter(key => !excluded.has(key));
const forwardedKeys = Object.keys(mobile.exports).filter(key =>
  mobile.exports[key].default?.startsWith('./crypto-entries/') && key !== './hooks');
assert.deepEqual(forwardedKeys.sort(), publicKeys.sort());

const upstreamRoot = path.dirname(require.resolve('react-hash/package.json'));
const hookTypes = path.dirname(upstream.exports['./hooks/*'].types);
const hookPaths = readdirSync(path.join(upstreamRoot, hookTypes))
  .filter(file => file.endsWith('.d.ts')).map(file => './hooks/' + file.slice(0, -5));
const paths = publicKeys.filter(key => key !== './hooks/*').concat(hookPaths);
// Compile the full declaration graph alongside the representative typed calls.
writeFileSync(new URL('./all-crypto-types.ts', import.meta.url), [...paths, './hooks']
  .map(key => 'import "react-native-hash' + key.slice(1) + '";\n').join(''));

for (const key of paths) {
  const original = 'react-hash' + key.slice(1);
  const forwarded = 'react-native-hash' + key.slice(1);
  assert.equal(require(forwarded), require(original), forwarded);
  const [expected, actual] = await Promise.all([import(original), import(forwarded)]);
  const names = Object.keys(expected).filter(name => name !== 'default');
  assert.deepEqual(Object.keys(actual), names, forwarded);
  for (const name of names) assert.equal(actual[name], expected[name], forwarded + ' ' + name);
}

const hooks = await import('react-native-hash/hooks');
const root = await import('react-hash');
const hookNames = Object.keys(root).filter(name => name.startsWith('use'));
assert.deepEqual(Object.keys(hooks), hookNames);
assert.deepEqual(Object.keys(require('react-native-hash/hooks')).sort(), hookNames);
for (const hook of hookNames) {
  assert.equal(hooks[hook], root[hook]);
  assert.equal(require('react-native-hash/hooks')[hook], require('react-hash')[hook]);
}

for (const legacy of ['index', 'index.js', 'package', 'package.json', 'Constants', 'Constants.js', 'JSHash/JSHash',
  'JSHash/JSHmac.js', 'JSHash/lib', 'JSHash/lib/core/WordArray', 'JSHash/Hooks/useHmac',
  'Package.swift', 'react-native-hash.podspec', 'android/build.gradle']) {
  assert.ok(require.resolve('react-native-hash/' + legacy));
}
const {sha256} = await import('react-native-hash/sha256');
const {encodeBytes} = await import('react-native-hash/codecs');
assert.equal(encodeBytes(await sha256(Uint8Array.of(97, 98, 99)), 'hex'),
  'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad');
console.log('Verified', paths.length, 'forwarded paths,', hookNames.length, 'aggregate hooks and legacy imports.');
