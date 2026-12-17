const fs = require('node:fs');
const {execFileSync} = require('node:child_process');
const [, , rn, archive] = process.argv;
const {react, metro, config = rn, preset = rn} = require('./matrix.json')[rn];
const babel = rn === '0.72.17' ? 'metro-react-native-babel-preset' : '@react-native/babel-preset';

fs.writeFileSync('package.json', JSON.stringify({
  name: 'hash-compat', private: true, version: '1.0.0',
  dependencies: {
    react, 'react-native': rn, 'react-native-hash': 'file:' + archive,
    metro, 'metro-config': metro, '@react-native/metro-config': config,
    [babel]: preset, '@babel/core': '7', '@babel/runtime': '7',
  },
}));
fs.writeFileSync('babel.config.js', "module.exports = {presets: ['module:" + babel + "']};\n");
execFileSync('npm', ['install', '--strict-peer-deps', '--ignore-scripts', '--no-audit', '--no-fund'],
  {stdio: 'inherit', shell: process.platform === 'win32'});
