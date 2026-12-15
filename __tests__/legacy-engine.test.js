// This suite also runs against the unpacked 4.0.0 and candidate packages.
const path = require('node:path');
const { createHash, createHmac } = require('node:crypto');
const { act, renderHook, waitFor } = require('@testing-library/react-native');

const root = process.env.RNH_CONTRACT_ROOT || path.join(__dirname, '..');
const { JSHash, JSHmac, CONSTANTS, useHash, useHmac, default: RNHash } = require(root);
const { default: legacy } = require(path.join(root, 'JSHash/lib/index.js'));

const algorithms = [
  ['MD5', 'HmacMD5', 'md5'],
  ['SHA-1', 'HmacSHA1', 'sha1'],
  ['SHA-224', 'HmacSHA224', 'sha224'],
  ['SHA-256', 'HmacSHA256', 'sha256'],
  ['SHA-384', 'HmacSHA384', 'sha384'],
  ['SHA-512', 'HmacSHA512', 'sha512'],
];

test('legacy hooks keep the initial state, setter order and implicit HMAC key', async () => {
  let initial;
  const { result } = await renderHook(() => {
    const state = { hash: useHash(), mac: useHmac() };
    if (!initial) initial = state;
    return state;
  });
  expect(initial.hash[0]).toBeUndefined();
  expect(initial.mac[0]).toBeUndefined();
  await waitFor(() => expect(result.current.mac[0]).toBe(
    createHmac('md5', 'SecretKey').update('hello World').digest('hex'),
  ));
  await act(() => {
    expect(result.current.hash[1]('SHA-256')).toBeUndefined();
    expect(result.current.hash[2]('abc')).toBeUndefined();
    expect(result.current.mac[1]('HmacSHA256')).toBeUndefined();
    expect(result.current.mac[2]('abc')).toBeUndefined();
    expect(result.current.mac[3]('key')).toBeUndefined();
  });
  await waitFor(() => {
    expect(result.current.hash[0]).toBe(createHash('sha256').update('abc').digest('hex'));
    expect(result.current.mac[0]).toBe(createHmac('sha256', 'key').update('abc').digest('hex'));
  });
});

test.each(algorithms)('%s and %s preserve UTF-8 and long-key behavior', async (hash, mac, nodeName) => {
  const key = 'κ🚀'.repeat(70);
  const message = 'résumé\0🚀'.repeat(66);
  expect(RNHash).toBeUndefined();
  await expect(JSHash(message, hash)).resolves.toBe(createHash(nodeName).update(message).digest('hex'));
  await expect(JSHmac(message, key, mac)).resolves.toBe(createHmac(nodeName, key).update(message).digest('hex'));
  await expect(JSHmac('', '', mac)).resolves.toBe(createHmac(nodeName, '').digest('hex'));
  await expect(JSHash('\ud800', hash)).rejects.toThrow(URIError);
  await expect(JSHmac('hello', '\udfff', mac)).rejects.toThrow(URIError);
});

test('existing WordArray callers can use the public string helpers', async () => {
  const words = legacy.enc.Utf8.parse('bytes ✓');
  const key = legacy.enc.Utf8.parse('key');
  await expect(JSHash(words, 'SHA-256')).resolves.toBe(createHash('sha256').update('bytes ✓').digest('hex'));
  await expect(JSHmac(words, key, 'HmacSHA256')).resolves.toBe(createHmac('sha256', 'key').update('bytes ✓').digest('hex'));
});

test('legacy Keccak-512 and rejected selectors keep their meanings', async () => {
  await expect(JSHash('', CONSTANTS.HashAlgorithms.keccak)).resolves.toBe(
    '0eab42de4c3ceb9235fc91acffe746b29c29a8c366b7c60e4e67c466f36a4304'
    + 'c00fa9caf9d87976ba469bcbe06713b435f091ef2769fb160cdab33d3670680e',
  );
  for (const name of ['MD2', 'SHA3', 'SHA3-256', 'constructor']) {
    await expect(JSHash('abc', name)).rejects.toThrow(`${name} algorithm is not suported`);
  }
  for (const name of ['HmacKeccak', 'HmacSHA3', 'PBEwithHmacSHA256', 'constructor']) {
    await expect(JSHmac('abc', 'key', name)).rejects.toThrow(`${name} algorithm is not suported`);
  }
});
