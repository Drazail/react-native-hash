const assert = require('node:assert/strict');
const {execFileSync} = require('node:child_process');
const fs = require('node:fs');
const vm = require('node:vm');
const metro = require('metro');
const {getDefaultConfig, mergeConfig} = require('@react-native/metro-config');

const rn = require('react-native/package.json').version;
const older = rn === '0.72.17';
const platform = process.platform === 'darwin' ? 'ios' : 'android';
const compiler = {
  darwin: 'osx-bin/hermesc', linux: 'linux64-bin/hermesc', win32: 'win64-bin/hermesc.exe',
}[process.platform];

async function check() {
  const root = process.cwd();
  const config = mergeConfig(getDefaultConfig(root), {maxWorkers: 2, watchFolders: [root]},
    older ? {
      resolver: {unstable_enablePackageExports: true},
      transformer: {
        getTransformOptions: async () => ({
          transform: {experimentalImportSupport: false, inlineRequires: false},
        }),
      },
    } : {});
  const options = {entry: 'probe.js', platform, dev: false, minify: false};
  const bundle = await metro.runBuild(config, options);
  fs.writeFileSync('probe.bundle', bundle.code);
  execFileSync('./node_modules/react-native/sdks/hermesc/' + compiler,
    ['-O', '-emit-binary', '-out', 'probe.hbc', 'probe.bundle']);

  // Only the VM run skips native startup. It must use the JS fallback with RNHash absent.
  const js = await metro.runBuild(mergeConfig(config, {
    serializer: {getModulesRunBeforeMainModule: () => []},
  }), options);
  const context = {
    console, setTimeout, clearTimeout, setImmediate, clearImmediate, queueMicrotask, performance,
    nativeModuleProxy: {PlatformConstants: {getConstants: () => ({})}},
  };
  vm.runInNewContext(js.code, context);
  const sha = 'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad';
  const mac = '9c196e32dc0175f86f4b1cb89289d6619de6bee699e4c378e68309ed97a1a6ab';
  assert.deepEqual([...(await context.verify)],
    [older ? '18.2.0' : '19.0.0', 'function', 'function', sha, mac, 'function', sha]);
  console.log('Passed Metro, Hermes compilation and JS fallback', rn, platform);
}
check().catch(error => { console.error(error); process.exitCode = 1; });
