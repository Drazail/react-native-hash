import {NativeModules} from 'react-native';
import {installSecureRandom as installNative} from 'react-native-hash/native/entropy';
import {installSecureRandom as installExpo} from 'react-native-hash/expo/entropy';
import {randomBytes} from 'react-native-hash/random';
import {generateEd25519KeyPair, ed25519PublicKey} from 'react-native-hash/ed25519';

jest.mock('react-native', () => ({NativeModules: {}}));
jest.mock('expo-crypto', () => ({getRandomValues: jest.fn()}), {virtual: true});
const expoFill = require('expo-crypto').getRandomValues;
const original = Object.getOwnPropertyDescriptor(globalThis, 'crypto');

beforeEach(() => {
  Object.defineProperty(globalThis, 'crypto', {value: undefined, configurable: true});
  delete NativeModules.RNHash;
  delete NativeModules.RnHash;
  expoFill.mockReset();
});
afterEach(() => {
  if (original) Object.defineProperty(globalThis, 'crypto', original);
  else delete globalThis.crypto;
});

test('preserves an existing host and its receiver', () => {
  const host = {getRandomValues(view) { expect(this).toBe(host); return view.fill(7); }};
  Object.defineProperty(globalThis, 'crypto', {value: host, configurable: true});
  installNative();
  installExpo();
  expect(randomBytes(1)[0]).toBe(7);
  expect(globalThis.crypto).toBe(host);
  expect(expoFill).not.toHaveBeenCalled();
});

test.each(['RNHash', 'RnHash'])('%s fills independent chunks through the shared engine', name => {
  const fill = jest.fn(size => Buffer.alloc(size, fill.mock.calls.length).toString('base64'));
  NativeModules[name] = {secureRandomBase64: fill};
  installNative();
  installNative();
  const out = randomBytes(65537);
  expect(out[0]).toBe(1);
  expect(out[65535]).toBe(1);
  expect(out[65536]).toBe(2);
  expect(fill.mock.calls).toEqual([[65536], [1]]);
});

test('the Expo provider fills only the integer view and supports key generation', async () => {
  expoFill.mockImplementation(view => view.fill(0x2a));
  const subtle = {};
  Object.defineProperty(globalThis, 'crypto', {value: {subtle}, configurable: true});
  installExpo();
  const backing = new Uint8Array(8);
  const view = new Uint16Array(backing.buffer, 2, 2);
  expect(globalThis.crypto.getRandomValues(view)).toBe(view);
  expect(Array.from(backing)).toEqual([0, 0, 42, 42, 42, 42, 0, 0]);
  expect(globalThis.crypto.subtle).toBe(subtle);
  const {privateKey, publicKey} = await generateEd25519KeyPair();
  expect(privateKey).toEqual(new Uint8Array(32).fill(42));
  expect(publicKey).toEqual(await ed25519PublicKey(privateKey));
});

test('enforces the quota in bytes and rejects noninteger views before calling the OS', () => {
  installExpo();
  const {getRandomValues} = globalThis.crypto;
  expect(getRandomValues(new Uint8Array(0))).toHaveLength(0);
  expect(() => getRandomValues(new Uint32Array(16385))).toThrow(/65536/);
  for (const value of [[], new ArrayBuffer(8), new Float32Array(1), new DataView(new ArrayBuffer(8))]) {
    expect(() => getRandomValues(value)).toThrow(/integer typed array/);
  }
  expect(expoFill).not.toHaveBeenCalled();
});

test('missing, failed and short native responses fail closed', () => {
  expect(() => installNative()).toThrow(/unavailable/);
  expect(() => randomBytes(1)).toThrow(/getRandomValues/);
  const fill = jest.fn().mockReturnValueOnce(null).mockReturnValueOnce('AQ==')
    .mockImplementation(() => { throw new Error('OS entropy error'); });
  NativeModules.RNHash = {secureRandomBase64: fill};
  installNative();
  const bytes = Uint8Array.of(19, 20);
  for (const error of [/randomness failed/, /wrong length/, /OS entropy error/]) {
    expect(() => globalThis.crypto.getRandomValues(bytes)).toThrow(error);
    expect(bytes).toEqual(Uint8Array.of(19, 20));
  }
  expect(expoFill).not.toHaveBeenCalled();
});
