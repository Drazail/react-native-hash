const {installEntropy} = require('./entropy.cjs');

exports.installSecureRandom = function installSecureRandom() {
  installEntropy(() => {
    const {getRandomValues} = require('expo-crypto');
    if (typeof getRandomValues !== 'function') throw new Error('Expo secure randomness is unavailable');
    return getRandomValues;
  });
};
