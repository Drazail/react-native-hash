// npm prepare runs for source checkouts. Registry consumers get the generated files.
const fs = require('node:fs');
const path = require('node:path');
const manifest = require('../package.json');
const namedHooks = require('./crypto-hook-names.json');

const directory = path.join(__dirname, '..', 'crypto-entries');

function writeEntry(name) {
  const base = path.join(directory, name);
  fs.mkdirSync(path.dirname(base), {recursive: true});
  // Preserve upstream conditional exports: Metro and Node select their own backend.
  const aggregateHooks = name === 'hooks';
  const source = JSON.stringify(aggregateHooks ? 'react-hash' : 'react-hash/' + name);
  const exports = aggregateHooks ? '{ ' + namedHooks.join(', ') + ' }' : '*';
  const esModule = 'export ' + exports + ' from ' + source + ';\n';
  const commonJS = aggregateHooks
    ? 'const hooks = require(' + source + ');\n' +
      namedHooks.map(hook => 'exports.' + hook + ' = hooks.' + hook + ';').join('\n') + '\n'
    : 'module.exports = require(' + source + ');\n';
  const target = manifest.exports['./' + name] ?? manifest.exports['./hooks/*'];
  if (target['react-native']) {
    require('./mobile-entries.cjs').writeMobile(name,base,directory,fs.writeFileSync,namedHooks);
  } else {
    // Remove stale generated variants when an entry uses the default export in Metro.
    fs.rmSync(base + '.native.js', {force: true});
  }
  fs.writeFileSync(base + '.mjs', esModule);
  fs.writeFileSync(base + '.cjs', commonJS);
  fs.writeFileSync(base + '.d.ts', esModule);
}

const aggregates = new Set(['core', 'core/wasm', 'aead', 'aead/wasm', 'crypto-react', 'hooks', 'hooks/wasm']);
for (const [key, target] of Object.entries(manifest.exports)) {
  if (!target.default?.startsWith('./crypto-entries/') || key === './hooks/*') continue;
  const name = key.slice(2);
  writeEntry(name);
  if (!aggregates.has(name)) writeEntry('hooks/' + name);
}
for (const hook of namedHooks) writeEntry('hooks/' + hook);
