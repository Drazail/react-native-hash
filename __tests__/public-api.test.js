import RNHash, { CONSTANTS, JSHash, JSHmac } from '../index.js';

jest.mock('react-native', () => ({ NativeModules: {} }));

test('the public JavaScript functions work without the native module', async () => {
  expect(RNHash).toBeUndefined();
  await expect(JSHash('abc', CONSTANTS.HashAlgorithms.sha256))
    .resolves.toBe('ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad');
  await expect(JSHmac('The quick brown fox jumps over the lazy dog', 'key', CONSTANTS.HmacAlgorithms.HmacSHA256))
    .resolves.toBe('f7bc83f430538424b13298e6aa6fb143ef4d59a14946175997479dbc2d1a3cd8');
});

test('exports the existing algorithm identifiers and batch event name', () => {
  expect(CONSTANTS.HashAlgorithms).toMatchObject({
    md2: 'MD2',
    md5: 'MD5',
    sha1: 'SHA-1',
    sha224: 'SHA-224',
    sha256: 'SHA-256',
    sha384: 'SHA-384',
    sha512: 'SHA-512',
    keccak: 'keccak',
  });
  const hmacNames = [
    'HmacMD5', 'HmacSHA1', 'HmacSHA224', 'HmacSHA256', 'HmacSHA384', 'HmacSHA512', 'HmacKeccak',
    'PBEwithHmacSHA', 'PBEwithHmacSHA1', 'PBEwithHmacSHA224', 'PBEwithHmacSHA256',
    'PBEwithHmacSHA384', 'PBEwithHmacSHA512',
  ];
  expect(CONSTANTS.HmacAlgorithms).toMatchObject(
    Object.fromEntries(hmacNames.map(name => [name, name])),
  );
  expect(CONSTANTS.Events.onBatchReccieved).toBe('RNHashBatch');
});

test('hashes and authenticates UTF-8 input through the public exports', async () => {
  const message = 'caf\u00e9 \u{1f680}';
  await expect(JSHash(message, CONSTANTS.HashAlgorithms.sha256))
    .resolves.toBe('22b8c9581c75829df9ef018ebff80267c35f980ae1501f77d8a93ee193bede78');
  await expect(JSHmac(message, 'cl\u00e9', CONSTANTS.HmacAlgorithms.HmacSHA256))
    .resolves.toBe('36b1f22ed14ee457700a61bb6b3bc79bc9d898e4d71dae22a9a3cc60992ee5e5');
});
