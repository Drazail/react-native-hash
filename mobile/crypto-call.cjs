const {NativeModules}=require('react-native');
const {encodeBytes,decodeBytes}=require('react-hash/codecs');
function host() { return NativeModules.RNHash; }
async function call(operation,profile,values) {
  const result=await host().hostCrypto(operation,profile,values.map(value=>encodeBytes(value,'base64')));
  return result===null ? null : result.map(value=>decodeBytes(value,'base64'));
}
module.exports={host,call};
