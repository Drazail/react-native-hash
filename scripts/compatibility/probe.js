import React from 'react';
import {JSHash, JSHmac, useHash, useHmac} from 'react-native-hash';
import {sha256} from 'react-native-hash/sha256';
import {hashFile} from 'react-native-hash/files';

global.verify = Promise.all([
  React.version, typeof useHash, typeof useHmac,
  JSHash('abc', 'SHA-256'), JSHmac('abc', 'key', 'HmacSHA256'),
  typeof hashFile,
  sha256(new Uint8Array([97, 98, 99])).then(bytes =>
    Array.from(bytes, byte => byte.toString(16).padStart(2, '0')).join('')),
]);
