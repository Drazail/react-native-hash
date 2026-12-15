const integerView = /^(?:Uint8Clamped|(?:Uint|Int)(?:8|16|32)|BigInt64|BigUint64)Array$/;
const typedArrayName = Object.getOwnPropertyDescriptor(
  Object.getPrototypeOf(Uint8Array.prototype), Symbol.toStringTag
).get;

function exception(name, message) {
  if (typeof DOMException === 'function') return new DOMException(message, name);
  return Object.assign(new Error(message), {name});
}

function installEntropy(getFillBytes) {
  const crypto = globalThis.crypto;
  if (typeof crypto?.getRandomValues === 'function') return;
  const fillBytes = getFillBytes();
  function getRandomValues(view) {
    if (!ArrayBuffer.isView(view) || !integerView.test(typedArrayName.call(view))) {
      throw exception('TypeMismatchError', 'Expected an integer typed array');
    }
    if (view.byteLength > 65536) {
      throw exception('QuotaExceededError', 'getRandomValues accepts at most 65536 bytes');
    }
    if (view.byteLength) fillBytes(new Uint8Array(view.buffer, view.byteOffset, view.byteLength));
    return view;
  }
  const target = crypto ?? {};
  Object.defineProperty(target, 'getRandomValues', {value: getRandomValues, configurable: true, writable: true});
  if (crypto == null) Object.defineProperty(globalThis, 'crypto', {value: target, configurable: true});
}

module.exports = {installEntropy};
