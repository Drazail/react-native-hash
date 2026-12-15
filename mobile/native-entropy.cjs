const {installEntropy} = require('./entropy.cjs');

exports.installSecureRandom = function installSecureRandom() {
  installEntropy(() => {
    const {NativeModules} = require('react-native');
    // The existing bridge is registered as RNHash on Android and RnHash on iOS.
    const bridge = NativeModules.RNHash ?? NativeModules.RnHash;
    if (typeof bridge?.secureRandomBase64 !== 'function') {
      throw new Error('Native secure randomness is unavailable. Rebuild the app or use react-native-hash/expo/entropy in Expo Go.');
    }
    const {decodeBytes} = require('react-hash/codecs');
    return bytes => {
      const encoded = bridge.secureRandomBase64(bytes.length);
      if (typeof encoded !== 'string' || encoded.length !== 4 * Math.ceil(bytes.length / 3)) {
        throw new Error('Native secure randomness failed');
      }
      const decoded = decodeBytes(encoded, 'base64');
      try {
        if (decoded.length !== bytes.length) throw new Error('Native secure randomness returned the wrong length');
        bytes.set(decoded);
      } finally {
        decoded.fill(0);
      }
    };
  });
};
