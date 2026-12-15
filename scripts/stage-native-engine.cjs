// Stage a reviewed react-hash source checkout or an installed native-source package.
const fs = require('node:fs');
const path = require('node:path');
const {createHash} = require('node:crypto');
const dest = path.resolve(__dirname, '../ios/engine');
const files = ['react_hash.h','react_hash.c','digest-blocks.h','wide-blocks.h','keccak-f.h','classic32.h'];
if (process.argv[2]) {
  const from = path.resolve(process.argv[2]);
  fs.mkdirSync(dest, {recursive:true});
  for (const file of files) fs.copyFileSync(path.join(from,'src/native',file),path.join(dest,file));
  fs.copyFileSync(path.join(from,'LICENSE'),path.join(dest,'LICENSE'));
  // Registry 1.0.0 supplies the imports, while the reviewed factory adds
  // optional native arithmetic callbacks. Stage exactly one copy for Metro.
  const factory = fs.readFileSync(path.join(from,'src/bytes/rsa-factory.js'),'utf8')
    .replace(/from "\.\/([^"]+)\.js"/g,'from "react-hash/src/bytes/$1"');
  fs.writeFileSync(path.join(__dirname,'../mobile/rsa-factory.js'),factory);
  fs.copyFileSync(path.join(from,'src/native/stream-mac.cjs'),path.join(__dirname,'../mobile/stream-mac.cjs'));
}
const sums = Object.fromEntries([...files,'LICENSE'].map(file => [file,
  createHash('sha256').update(fs.readFileSync(path.join(dest,file),'utf8').replace(/\r\n/g,'\n')).digest('hex')]));
const lock = path.join(dest,'checksums.json');
sums['stream-mac.cjs'] = createHash('sha256').update(fs.readFileSync(path.join(__dirname,'../mobile/stream-mac.cjs'),'utf8').replace(/\r\n/g,'\n')).digest('hex');
sums['rsa-factory.js'] = createHash('sha256').update(fs.readFileSync(path.join(__dirname,'../mobile/rsa-factory.js'),'utf8').replace(/\r\n/g,'\n')).digest('hex');
if (process.argv[2]) fs.writeFileSync(lock, JSON.stringify(sums,null,2)+'\n');
else if (JSON.stringify(sums)!==JSON.stringify(JSON.parse(fs.readFileSync(lock)))) {
  throw Error('Staged native engine differs from its reviewed checksums');
}
