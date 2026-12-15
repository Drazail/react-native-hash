// Use the upstream project's build tool when refreshing the CommonJS adapter.
const path = require('node:path');
const fs = require('node:fs');
const upstream = path.resolve(process.argv[2]);
const manifest = require(path.join(upstream, 'package.json'));
const expected = require('../package.json').dependencies['react-hash'];
if (manifest.name !== 'react-hash' || manifest.version !== expected) {
  throw Error('Expected upstream react-hash@' + expected);
}
const esbuild = require(require.resolve('esbuild', {paths:[upstream]}));
const entry = manifest.exports['./src/Hash/lib'];
const result = esbuild.buildSync({
  absWorkingDir:upstream, entryPoints:[entry], write:false,
  bundle:true, format:'cjs', platform:'neutral', target:'es2019',
  banner:{js:'// Generated from react-hash@' + expected + ' for CommonJS consumers.'}
});
fs.writeFileSync(path.join(__dirname,'../mobile/classic.cjs'),result.outputFiles[0].contents);
