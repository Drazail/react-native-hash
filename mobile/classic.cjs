// Generated from react-hash@1.0.0 for CommonJS consumers.
var __defProp = Object.defineProperty;
var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
var __getOwnPropNames = Object.getOwnPropertyNames;
var __hasOwnProp = Object.prototype.hasOwnProperty;
var __export = (target, all) => {
  for (var name in all)
    __defProp(target, name, { get: all[name], enumerable: true });
};
var __copyProps = (to, from, except, desc) => {
  if (from && typeof from === "object" || typeof from === "function") {
    for (let key of __getOwnPropNames(from))
      if (!__hasOwnProp.call(to, key) && key !== except)
        __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
  }
  return to;
};
var __toCommonJS = (mod) => __copyProps(__defProp({}, "__esModule", { value: true }), mod);

// src/Hash/lib/index.js
var index_exports = {};
__export(index_exports, {
  default: () => index_default
});
module.exports = __toCommonJS(index_exports);

// src/Hash/lib/core/Base.js
var Base = class {
  /**
       * Extends this object and runs the init method.
       * Arguments to create() will be passed to init().
       * @return {Object} The new object.
       * @static
       * @example
       *     var instance = MyType.create()
       */
  static create(...args) {
    return new this(...args);
  }
  /**
       * Copies properties into this object.
       *
       * @param {Object} properties The properties to mix in.
       *
       * @example
       *
       *     MyType.mixIn({
       *         field: 'value'
       *     })
       */
  mixIn(properties) {
    return Object.assign(this, properties);
  }
  /**
       * Creates a copy of this object.
       *
       * @return {Object} The clone.
       *
       * @example
       *
       *     var clone = instance.clone()
       */
  clone() {
    const clone = new this.constructor();
    Object.assign(clone, this);
    return clone;
  }
};

// src/bytes/platform.js
function entropyProvider() {
  return typeof globalThis !== "undefined" ? globalThis.crypto : void 0;
}

// src/bytes/random.js
function randomBytes(length) {
  if (!Number.isSafeInteger(length) || length < 0 || length > 2147483647) {
    throw new RangeError("Expected a byte length between 0 and 2147483647");
  }
  if (length === 0) return new Uint8Array(0);
  const provider = entropyProvider();
  if (!provider || typeof provider.getRandomValues !== "function") {
    throw new Error("Secure random bytes require crypto.getRandomValues");
  }
  const bytes = new Uint8Array(length);
  for (let offset = 0; offset < length; offset += 65536) {
    provider.getRandomValues(bytes.subarray(offset, offset + 65536));
  }
  return bytes;
}

// src/Hash/lib/core/WordArray.js
var WordArray = class _WordArray extends Base {
  /**
     * Initializes a newly created word array.
     *
     * @param {Array} words (Optional) An array of 32-bit words.
     * @param {number} sigBytes (Optional) The number of significant bytes in the words.
     *
     * @example
     *
     *     var wordArray = CryptoJS.lib.WordArray.create();
     *     var wordArray = CryptoJS.lib.WordArray.create([0x00010203, 0x04050607]);
     *     var wordArray = CryptoJS.lib.WordArray.create([0x00010203, 0x04050607], 6);
     */
  constructor(words = [], sigBytes = words.length * 4) {
    super();
    let typedArray = words;
    if (typedArray instanceof ArrayBuffer) {
      typedArray = new Uint8Array(typedArray);
    }
    if (typedArray instanceof Int8Array || typedArray instanceof Uint8ClampedArray || typedArray instanceof Int16Array || typedArray instanceof Uint16Array || typedArray instanceof Int32Array || typedArray instanceof Uint32Array || typedArray instanceof Float32Array || typedArray instanceof Float64Array) {
      typedArray = new Uint8Array(
        typedArray.buffer,
        typedArray.byteOffset,
        typedArray.byteLength
      );
    }
    if (typedArray instanceof Uint8Array) {
      const typedArrayByteLength = typedArray.byteLength;
      const full = Math.floor(typedArrayByteLength / 4);
      const view = new DataView(typedArray.buffer, typedArray.byteOffset, typedArrayByteLength);
      const _words = new Array(Math.ceil(typedArrayByteLength / 4));
      for (let i = 0; i < full; i++) _words[i] = view.getInt32(i * 4);
      if (typedArrayByteLength % 4) {
        let last = 0;
        for (let i = full * 4; i < typedArrayByteLength; i++) last |= typedArray[i] << 24 - 8 * (i % 4);
        _words[full] = last;
      }
      this.words = _words;
      this.sigBytes = typedArrayByteLength;
    } else {
      this.words = words;
      this.sigBytes = sigBytes;
    }
  }
  /**
     * Creates a word array filled with random bytes.
     *
     * @param {number} nBytes The number of random bytes to generate.
     *
     * @return {WordArray} The random word array.
     *
     * @static
     *
     * @example
     *
     *     var wordArray = CryptoJS.lib.WordArray.random(16);
     */
  static random(nBytes) {
    return new _WordArray(randomBytes(nBytes));
  }
  /**
     * Converts this word array to a string.
     *
     * @param {Encoder} encoder (Optional) The encoding strategy to use. Default: CryptoJS.enc.Hex
     *
     * @return {string} The stringified word array.
     *
     * @example
     *
     *     var string = wordArray + '';
     *     var string = wordArray.toString();
     *     var string = wordArray.toString(CryptoJS.enc.Utf8);
     */
  toString(encoder2 = null) {
    if (encoder2 != null) {
      return encoder2.stringify(this);
    }
    const { words, sigBytes } = this;
    const hexChars = [];
    for (let i = 0; i < sigBytes; i += 1) {
      const bite = words[i >>> 2] >>> 24 - i % 4 * 8 & 255;
      hexChars.push((bite >>> 4).toString(16));
      hexChars.push((bite & 15).toString(16));
    }
    return hexChars.join("");
  }
  /**
     * Concatenates a word array to this word array.
     *
     * @param {WordArray} wordArray The word array to append.
     *
     * @return {WordArray} This word array.
     *
     * @example
     *
     *     wordArray1.concat(wordArray2);
     */
  concat(wordArray) {
    const thisWords = this.words;
    const thatWords = wordArray.words;
    const thisSigBytes = this.sigBytes;
    const thatSigBytes = wordArray.sigBytes;
    this.clamp();
    if (thisSigBytes % 4) {
      for (let i = 0; i < thatSigBytes; i += 1) {
        const thatByte = thatWords[i >>> 2] >>> 24 - i % 4 * 8 & 255;
        thisWords[thisSigBytes + i >>> 2] |= thatByte << 24 - (thisSigBytes + i) % 4 * 8;
      }
    } else {
      for (let i = 0; i < thatSigBytes; i += 4) {
        thisWords[thisSigBytes + i >>> 2] = thatWords[i >>> 2];
      }
    }
    this.sigBytes += thatSigBytes;
    return this;
  }
  /**
     * Removes insignificant bits.
     *
     * @example
     *
     *     wordArray.clamp();
     */
  clamp() {
    const { words, sigBytes } = this;
    words[sigBytes >>> 2] &= 4294967295 << 32 - sigBytes % 4 * 8;
    words.length = Math.ceil(sigBytes / 4);
  }
  /**
     * Creates a copy of this word array.
     *
     * @return {WordArray} The clone.
     *
     * @example
     *
     *     var clone = wordArray.clone();
     */
  clone() {
    const clone = super.clone.call(this);
    clone.words = this.words.slice(0);
    return clone;
  }
};

// src/Hash/lib/core/Latin1.js
var Latin1 = {
  /**
     * Converts a word array to a Latin1 string.
     *
     * @param {WordArray} wordArray The word array.
     *
     * @return {string} The Latin1 string.
     *
     * @static
     *
     * @example
     *
     *     var latin1String = CryptoJS.enc.Latin1.stringify(wordArray);
     */
  stringify(wordArray) {
    const { words, sigBytes } = wordArray;
    const latin1Chars = [];
    for (let i = 0; i < sigBytes; i += 1) {
      const bite = words[i >>> 2] >>> 24 - i % 4 * 8 & 255;
      latin1Chars.push(String.fromCharCode(bite));
    }
    return latin1Chars.join("");
  },
  /**
     * Converts a Latin1 string to a word array.
     *
     * @param {string} latin1Str The Latin1 string.
     *
     * @return {WordArray} The word array.
     *
     * @static
     *
     * @example
     *
     *     var wordArray = CryptoJS.enc.Latin1.parse(latin1String);
     */
  parse(latin1Str) {
    const latin1StrLength = latin1Str.length;
    const words = [];
    for (let i = 0; i < latin1StrLength; i += 1) {
      words[i >>> 2] |= (latin1Str.charCodeAt(i) & 255) << 24 - i % 4 * 8;
    }
    return new WordArray(words, latin1StrLength);
  }
};
var Latin1_default = Latin1;

// src/Hash/assertWellFormed.js
var isWellFormed = String.prototype.isWellFormed;
var loneSurrogate = /[\ud800-\udfff]/u;
function assertWellFormed(message) {
  const valid = typeof isWellFormed === "function" ? isWellFormed.call(message) : !loneSurrogate.test(message);
  if (!valid) encodeURIComponent(message);
}

// src/Hash/lib/core/Utf8.js
var encoder = typeof TextEncoder === "function" ? new TextEncoder() : void 0;
function encodeLongString(text) {
  if (encoder && typeof text === "string" && text.length >= 256) {
    assertWellFormed(text);
    return encoder.encode(text);
  }
}
var Utf8 = {
  /**
     * Converts a word array to a UTF-8 string.
     *
     * @param {WordArray} wordArray The word array.
     *
     * @return {string} The UTF-8 string.
     *
     * @static
     *
     * @example
     *
     *     var utf8String = CryptoJS.enc.Utf8.stringify(wordArray);
     */
  stringify(wordArray) {
    try {
      return decodeURIComponent(escape(Latin1_default.stringify(wordArray)));
    } catch (e) {
      throw new Error("Malformed UTF-8 data");
    }
  },
  /**
     * Converts a UTF-8 string to a word array.
     *
     * @param {string} utf8Str The UTF-8 string.
     *
     * @return {WordArray} The word array.
     *
     * @static
     *
     * @example
     *
     *     var wordArray = CryptoJS.enc.Utf8.parse(utf8String);
     */
  parse(utf8Str) {
    if (typeof utf8Str === "string") {
      const bytes = encodeLongString(utf8Str);
      if (bytes) return new WordArray(bytes);
      const words = [];
      for (let i = 0; i < utf8Str.length; i += 4) {
        const a = utf8Str.charCodeAt(i) | 0;
        const b = utf8Str.charCodeAt(i + 1) | 0;
        const c = utf8Str.charCodeAt(i + 2) | 0;
        const d = utf8Str.charCodeAt(i + 3) | 0;
        if ((a | b | c | d) > 127) {
          return Latin1_default.parse(unescape(encodeURIComponent(utf8Str)));
        }
        words.push(a << 24 | b << 16 | c << 8 | d);
      }
      return new WordArray(words, utf8Str.length);
    }
    return Latin1_default.parse(unescape(encodeURIComponent(utf8Str)));
  }
};
var Utf8_default = Utf8;

// src/Hash/lib/core/BufferedBlockAlgorithm.js
var BufferedBlockAlgorithm = class extends Base {
  constructor() {
    super();
    this._minBufferSize = 0;
  }
  /**
     * Resets this block algorithm's data buffer to its initial state.
     *
     * @example
     *
     *     bufferedBlockAlgorithm.reset();
     */
  reset() {
    this._data = new WordArray();
    this._nDataBytes = 0;
  }
  /**
     * Adds new data to this block algorithm's buffer.
     *
     * @param {WordArray|string} data
     *
     *     The data to append. Strings are converted to a WordArray using UTF-8.
     *
     * @example
     *
     *     bufferedBlockAlgorithm._append('data');
     *     bufferedBlockAlgorithm._append(wordArray);
     */
  _append(data) {
    let m_data = data;
    if (typeof m_data === "string") {
      m_data = Utf8_default.parse(m_data);
      if (this._data.sigBytes === 0) {
        this._data = m_data;
        this._nDataBytes += m_data.sigBytes;
        return;
      }
    }
    this._data.concat(m_data);
    this._nDataBytes += m_data.sigBytes;
  }
  /**
     * Processes available data blocks.
     *
     * This method invokes _doProcessBlock(offset), which must be implemented by a concrete subtype.
     *
     * @param {boolean} doFlush Whether all blocks and partial blocks should be processed.
     * @param {boolean} collectProcessedWords Whether to return a copy of the processed words.
     *
     * @return {WordArray} The processed data.
     *
     * @example
     *
     *     var processedData = bufferedBlockAlgorithm._process();
     *     var processedData = bufferedBlockAlgorithm._process(!!'flush');
     */
  _process(doFlush, collectProcessedWords = true) {
    let processedWords;
    const { _data: data, blockSize } = this;
    const dataWords = data.words;
    const dataSigBytes = data.sigBytes;
    const blockSizeBytes = blockSize * 4;
    let nBlocksReady = dataSigBytes / blockSizeBytes;
    if (doFlush) {
      nBlocksReady = Math.ceil(nBlocksReady);
    } else {
      nBlocksReady = Math.max((nBlocksReady | 0) - this._minBufferSize, 0);
    }
    const nWordsReady = nBlocksReady * blockSize;
    const nBytesReady = Math.min(nWordsReady * 4, dataSigBytes);
    if (nWordsReady) {
      for (let offset = 0; offset < nWordsReady; offset += blockSize) {
        this._doProcessBlock(dataWords, offset);
      }
      if (collectProcessedWords) {
        processedWords = dataWords.splice(0, nWordsReady);
      } else {
        dataWords.copyWithin(0, nWordsReady);
        dataWords.length = Math.max(0, dataWords.length - nWordsReady);
      }
      data.sigBytes -= nBytesReady;
    }
    if (collectProcessedWords) return new WordArray(processedWords, nBytesReady);
  }
  /**
     * Creates a copy of this object.
     *
     * @return {Object} The clone.
     *
     * @example
     *
     *     var clone = bufferedBlockAlgorithm.clone();
     */
  clone() {
    const clone = super.clone.call(this);
    clone._data = this._data.clone();
    return clone;
  }
};

// src/Hash/lib/core/HMAC.js
var HMAC = class extends Base {
  /**
     * Initializes a newly created HMAC.
     *
     * @param {Hasher} SubHasher The hash algorithm to use.
     * @param {WordArray|string} key The secret key.
     *
     * @example
     *
     *     var hmacHasher = CryptoJS.algo.HMAC.create(CryptoJS.algo.SHA256, key);
     */
  constructor(SubHasher, key) {
    super();
    const hasher = new SubHasher();
    this._hasher = hasher;
    let _key = key;
    if (typeof _key === "string") {
      _key = Utf8_default.parse(_key);
    }
    const hasherBlockSize = hasher.blockSize;
    const hasherBlockSizeBytes = hasherBlockSize * 4;
    if (_key.sigBytes > hasherBlockSizeBytes) {
      _key = hasher.finalize(key);
    }
    _key.clamp();
    const oKey = _key.clone();
    this._oKey = oKey;
    const iKey = _key.clone();
    this._iKey = iKey;
    const oKeyWords = oKey.words;
    const iKeyWords = iKey.words;
    for (let i = 0; i < hasherBlockSize; i += 1) {
      oKeyWords[i] ^= 1549556828;
      iKeyWords[i] ^= 909522486;
    }
    oKey.sigBytes = hasherBlockSizeBytes;
    iKey.sigBytes = hasherBlockSizeBytes;
    this.reset();
  }
  /**
     * Resets this HMAC to its initial state.
     *
     * @example
     *
     *     hmacHasher.reset();
     */
  reset() {
    const hasher = this._hasher;
    hasher.reset();
    hasher.update(this._iKey);
  }
  /**
     * Updates this HMAC with a message.
     *
     * @param {WordArray|string} messageUpdate The message to append.
     *
     * @return {HMAC} This HMAC instance.
     *
     * @example
     *
     *     hmacHasher.update('message');
     *     hmacHasher.update(wordArray);
     */
  update(messageUpdate) {
    this._hasher.update(messageUpdate);
    return this;
  }
  /**
     * Finalizes the HMAC computation.
     * Note that the finalize operation is effectively a destructive, read-once operation.
     *
     * @param {WordArray|string} messageUpdate (Optional) A final message update.
     *
     * @return {WordArray} The HMAC.
     *
     * @example
     *
     *     var hmac = hmacHasher.finalize();
     *     var hmac = hmacHasher.finalize('message');
     *     var hmac = hmacHasher.finalize(wordArray);
     */
  finalize(messageUpdate) {
    const hasher = this._hasher;
    const innerHash = hasher.finalize(messageUpdate);
    hasher.reset();
    const hmac = hasher.finalize(this._oKey.clone().concat(innerHash));
    return hmac;
  }
};

// src/Hash/lib/core/Hasher.js
var Hasher = class extends BufferedBlockAlgorithm {
  constructor(cfg) {
    super();
    this.blockSize = 512 / 32;
    this.cfg = Object.assign(new Base(), cfg);
    this.reset();
  }
  /**
     * Creates a shortcut function to a hasher's object interface.
     *
     * @param {Hasher} SubHasher The hasher to create a helper for.
     *
     * @return {Function} The shortcut function.
     *
     * @static
     *
     * @example
     *
     *     var SHA256 = CryptoJS.lib.Hasher._createHelper(CryptoJS.algo.SHA256);
     */
  static _createHelper(SubHasher) {
    return (message, cfg) => new SubHasher(cfg).finalize(message);
  }
  /**
     * Creates a shortcut function to the HMAC's object interface.
     *
     * @param {Hasher} SubHasher The hasher to use in this HMAC helper.
     *
     * @return {Function} The shortcut function.
     *
     * @static
     *
     * @example
     *
     *     var HmacSHA256 = CryptoJS.lib.Hasher._createHmacHelper(CryptoJS.algo.SHA256);
     */
  static _createHmacHelper(SubHasher) {
    return (message, key) => new HMAC(SubHasher, key).finalize(message);
  }
  /**
     * Resets this hasher to its initial state.
     *
     * @example
     *
     *     hasher.reset();
     */
  reset() {
    super.reset.call(this);
    this._doReset();
  }
  /**
     * Updates this hasher with a message.
     *
     * @param {WordArray|string} messageUpdate The message to append.
     *
     * @return {Hasher} This hasher.
     *
     * @example
     *
     *     hasher.update('message');
     *     hasher.update(wordArray);
     */
  update(messageUpdate) {
    this._append(messageUpdate);
    this._process(false, false);
    return this;
  }
  _compressByteSchedules(bytes, full) {
    const view = new DataView(bytes.buffer, bytes.byteOffset, full);
    const words = this.blockSize;
    const block = this._getSchedule();
    for (let offset = 0; offset < full; offset += words * 4) {
      for (let i = 0; i < words; i++) block[i] = view.getInt32(offset + i * 4);
      this._compressSchedule(block);
    }
  }
  /**
     * Finalizes the hash computation.
     * Note that the finalize operation is effectively a destructive, read-once operation.
     *
     * @param {WordArray|string} messageUpdate (Optional) A final message update.
     *
     * @return {WordArray} The hash.
     *
     * @example
     *
     *     var hash = hasher.finalize();
     *     var hash = hasher.finalize('message');
     *     var hash = hasher.finalize(wordArray);
     */
  finalize(messageUpdate) {
    if ((this._getSchedule || this._doProcessByteBlocks) && !this._data.sigBytes && !this._minBufferSize) {
      const bytes = messageUpdate instanceof Uint8Array ? messageUpdate : encodeLongString(messageUpdate);
      if (bytes) {
        const words = this.blockSize;
        const size = words * 4;
        const full = bytes.length - bytes.length % size;
        this._nDataBytes += bytes.length;
        if (full) {
          if (this._doProcessByteBlocks) this._doProcessByteBlocks(bytes, full);
          else this._compressByteSchedules(bytes, full);
        }
        if (full < bytes.length) this._data = new WordArray(full ? bytes.subarray(full) : bytes);
        return this._doFinalize();
      }
    }
    if (messageUpdate instanceof Uint8Array) messageUpdate = new WordArray(messageUpdate);
    if (messageUpdate) {
      this._append(messageUpdate);
    }
    const hash = this._doFinalize();
    return hash;
  }
};

// src/Hash/lib/core/x64-core/X64Word.js
var X64Word = class extends Base {
  /**
     * Initializes a newly created 64-bit word.
     *
     * @param {number} high The high 32 bits.
     * @param {number} low The low 32 bits.
     *
     * @example
     *
     *     var x64Word = CryptoJS.x64.Word.create(0x00010203, 0x04050607);
     */
  constructor(high, low) {
    super();
    this.high = high;
    this.low = low;
  }
};

// src/Hash/lib/core/x64-core/X64WordArray.js
var X32WordArray = WordArray;
var X64WordArray = class extends Base {
  /**
     * Initializes a newly created word array.
     *
     * @param {Array} words (Optional) An array of CryptoJS.x64.Word objects.
     * @param {number} sigBytes (Optional) The number of significant bytes in the words.
     *
     * @example
     *
     *     var wordArray = CryptoJS.x64.WordArray.create();
     *
     *     var wordArray = CryptoJS.x64.WordArray.create([
     *         CryptoJS.x64.Word.create(0x00010203, 0x04050607),
     *         CryptoJS.x64.Word.create(0x18191a1b, 0x1c1d1e1f)
     *     ]);
     *
     *     var wordArray = CryptoJS.x64.WordArray.create([
     *         CryptoJS.x64.Word.create(0x00010203, 0x04050607),
     *         CryptoJS.x64.Word.create(0x18191a1b, 0x1c1d1e1f)
     *     ], 10);
     */
  constructor(words = [], sigBytes = words.length * 8) {
    super();
    this.words = words;
    this.sigBytes = sigBytes;
  }
  /**
     * Converts this 64-bit word array to a 32-bit word array.
     *
     * @return {CryptoJS.lib.WordArray} This word array's data as a 32-bit word array.
     *
     * @example
     *
     *     var x32WordArray = x64WordArray.toX32();
     */
  toX32() {
    const x64Words = this.words;
    const x64WordsLength = x64Words.length;
    const x32Words = [];
    for (let i = 0; i < x64WordsLength; i += 1) {
      const x64Word = x64Words[i];
      x32Words.push(x64Word.high);
      x32Words.push(x64Word.low);
    }
    return X32WordArray.create(x32Words, this.sigBytes);
  }
  /**
     * Creates a copy of this word array.
     *
     * @return {X64WordArray} The clone.
     *
     * @example
     *
     *     var clone = x64WordArray.clone();
     */
  clone() {
    const clone = super.clone.call(this);
    clone.words = this.words.slice(0);
    const { words } = clone;
    const wordsLength = words.length;
    for (let i = 0; i < wordsLength; i += 1) {
      words[i] = words[i].clone();
    }
    return clone;
  }
};

// src/Hash/lib/core/CipherParams.js
var CipherParams = class extends Base {
  /**
     * Initializes a newly created cipher params object.
     *
     * @param {Object} cipherParams An object with any of the possible cipher parameters.
     *
     * @example
     *
     *     var cipherParams = CryptoJS.lib.CipherParams.create({
     *         ciphertext: ciphertextWordArray,
     *         key: keyWordArray,
     *         iv: ivWordArray,
     *         salt: saltWordArray,
     *         algorithm: CryptoJS.algo.AES,
     *         mode: CryptoJS.mode.CBC,
     *         padding: CryptoJS.pad.PKCS7,
     *         blockSize: 4,
     *         formatter: CryptoJS.format.OpenSSL
     *     });
     */
  constructor(cipherParams) {
    super();
    this.mixIn(cipherParams);
  }
  /**
     * Converts this cipher params object to a string.
     *
     * @param {Format} formatter (Optional) The formatting strategy to use.
     *
     * @return {string} The stringified cipher params.
     *
     * @throws Error If neither the formatter nor the default formatter is set.
     *
     * @example
     *
     *     var string = cipherParams + '';
     *     var string = cipherParams.toString();
     *     var string = cipherParams.toString(CryptoJS.format.OpenSSL);
     */
  toString(formatter) {
    return (formatter || this.formatter).stringify(this);
  }
};

// src/Hash/lib/core/Hex.js
var hexByByte = Array.from(
  { length: 256 },
  (_, byte) => (byte + 256).toString(16).slice(1)
);
var Hex = {
  /**
     * Converts a word array to a hex string.
     *
     * @param {WordArray} wordArray The word array.
     *
     * @return {string} The hex string.
     *
     * @static
     *
     * @example
     *
     *     var hexString = CryptoJS.enc.Hex.stringify(wordArray);
     */
  stringify(wordArray) {
    const { words, sigBytes } = wordArray;
    const hexChars = [];
    for (let i = 0; i < sigBytes; i += 1) {
      const bite = words[i >>> 2] >>> 24 - i % 4 * 8 & 255;
      hexChars.push(hexByByte[bite]);
    }
    return hexChars.join("");
  },
  /**
     * Converts a hex string to a word array.
     *
     * @param {string} hexStr The hex string.
     *
     * @return {WordArray} The word array.
     *
     * @static
     *
     * @example
     *
     *     var wordArray = CryptoJS.enc.Hex.parse(hexString);
     */
  parse(hexStr) {
    const hexStrLength = hexStr.length;
    const words = [];
    for (let i = 0; i < hexStrLength; i += 2) {
      words[i >>> 3] |= parseInt(hexStr.substr(i, 2), 16) << 24 - i % 8 * 4;
    }
    return new WordArray(words, hexStrLength / 2);
  }
};
var Hex_default = Hex;

// dist/rounds/md5.js
function md5Rounds(H2, M, offset) {
  let a = H2[0] | 0;
  let b = H2[1] | 0;
  let c = H2[2] | 0;
  let d = H2[3] | 0;
  let sum;
  const m0 = M[offset + 0] | 0;
  const m1 = M[offset + 1] | 0;
  const m2 = M[offset + 2] | 0;
  const m3 = M[offset + 3] | 0;
  const m4 = M[offset + 4] | 0;
  const m5 = M[offset + 5] | 0;
  const m6 = M[offset + 6] | 0;
  const m7 = M[offset + 7] | 0;
  const m8 = M[offset + 8] | 0;
  const m9 = M[offset + 9] | 0;
  const m10 = M[offset + 10] | 0;
  const m11 = M[offset + 11] | 0;
  const m12 = M[offset + 12] | 0;
  const m13 = M[offset + 13] | 0;
  const m14 = M[offset + 14] | 0;
  const m15 = M[offset + 15] | 0;
  sum = a + (d ^ b & (c ^ d)) + m0 + -680876936 | 0;
  a = (sum << 7 | sum >>> 25) + b | 0;
  sum = d + (c ^ a & (b ^ c)) + m1 + -389564586 | 0;
  d = (sum << 12 | sum >>> 20) + a | 0;
  sum = c + (b ^ d & (a ^ b)) + m2 + 606105819 | 0;
  c = (sum << 17 | sum >>> 15) + d | 0;
  sum = b + (a ^ c & (d ^ a)) + m3 + -1044525330 | 0;
  b = (sum << 22 | sum >>> 10) + c | 0;
  sum = a + (d ^ b & (c ^ d)) + m4 + -176418897 | 0;
  a = (sum << 7 | sum >>> 25) + b | 0;
  sum = d + (c ^ a & (b ^ c)) + m5 + 1200080426 | 0;
  d = (sum << 12 | sum >>> 20) + a | 0;
  sum = c + (b ^ d & (a ^ b)) + m6 + -1473231341 | 0;
  c = (sum << 17 | sum >>> 15) + d | 0;
  sum = b + (a ^ c & (d ^ a)) + m7 + -45705983 | 0;
  b = (sum << 22 | sum >>> 10) + c | 0;
  sum = a + (d ^ b & (c ^ d)) + m8 + 1770035416 | 0;
  a = (sum << 7 | sum >>> 25) + b | 0;
  sum = d + (c ^ a & (b ^ c)) + m9 + -1958414417 | 0;
  d = (sum << 12 | sum >>> 20) + a | 0;
  sum = c + (b ^ d & (a ^ b)) + m10 + -42063 | 0;
  c = (sum << 17 | sum >>> 15) + d | 0;
  sum = b + (a ^ c & (d ^ a)) + m11 + -1990404162 | 0;
  b = (sum << 22 | sum >>> 10) + c | 0;
  sum = a + (d ^ b & (c ^ d)) + m12 + 1804603682 | 0;
  a = (sum << 7 | sum >>> 25) + b | 0;
  sum = d + (c ^ a & (b ^ c)) + m13 + -40341101 | 0;
  d = (sum << 12 | sum >>> 20) + a | 0;
  sum = c + (b ^ d & (a ^ b)) + m14 + -1502002290 | 0;
  c = (sum << 17 | sum >>> 15) + d | 0;
  sum = b + (a ^ c & (d ^ a)) + m15 + 1236535329 | 0;
  b = (sum << 22 | sum >>> 10) + c | 0;
  sum = a + (c ^ d & (b ^ c)) + m1 + -165796510 | 0;
  a = (sum << 5 | sum >>> 27) + b | 0;
  sum = d + (b ^ c & (a ^ b)) + m6 + -1069501632 | 0;
  d = (sum << 9 | sum >>> 23) + a | 0;
  sum = c + (a ^ b & (d ^ a)) + m11 + 643717713 | 0;
  c = (sum << 14 | sum >>> 18) + d | 0;
  sum = b + (d ^ a & (c ^ d)) + m0 + -373897302 | 0;
  b = (sum << 20 | sum >>> 12) + c | 0;
  sum = a + (c ^ d & (b ^ c)) + m5 + -701558691 | 0;
  a = (sum << 5 | sum >>> 27) + b | 0;
  sum = d + (b ^ c & (a ^ b)) + m10 + 38016083 | 0;
  d = (sum << 9 | sum >>> 23) + a | 0;
  sum = c + (a ^ b & (d ^ a)) + m15 + -660478335 | 0;
  c = (sum << 14 | sum >>> 18) + d | 0;
  sum = b + (d ^ a & (c ^ d)) + m4 + -405537848 | 0;
  b = (sum << 20 | sum >>> 12) + c | 0;
  sum = a + (c ^ d & (b ^ c)) + m9 + 568446438 | 0;
  a = (sum << 5 | sum >>> 27) + b | 0;
  sum = d + (b ^ c & (a ^ b)) + m14 + -1019803690 | 0;
  d = (sum << 9 | sum >>> 23) + a | 0;
  sum = c + (a ^ b & (d ^ a)) + m3 + -187363961 | 0;
  c = (sum << 14 | sum >>> 18) + d | 0;
  sum = b + (d ^ a & (c ^ d)) + m8 + 1163531501 | 0;
  b = (sum << 20 | sum >>> 12) + c | 0;
  sum = a + (c ^ d & (b ^ c)) + m13 + -1444681467 | 0;
  a = (sum << 5 | sum >>> 27) + b | 0;
  sum = d + (b ^ c & (a ^ b)) + m2 + -51403784 | 0;
  d = (sum << 9 | sum >>> 23) + a | 0;
  sum = c + (a ^ b & (d ^ a)) + m7 + 1735328473 | 0;
  c = (sum << 14 | sum >>> 18) + d | 0;
  sum = b + (d ^ a & (c ^ d)) + m12 + -1926607734 | 0;
  b = (sum << 20 | sum >>> 12) + c | 0;
  sum = a + (b ^ c ^ d) + m5 + -378558 | 0;
  a = (sum << 4 | sum >>> 28) + b | 0;
  sum = d + (a ^ b ^ c) + m8 + -2022574463 | 0;
  d = (sum << 11 | sum >>> 21) + a | 0;
  sum = c + (d ^ a ^ b) + m11 + 1839030562 | 0;
  c = (sum << 16 | sum >>> 16) + d | 0;
  sum = b + (c ^ d ^ a) + m14 + -35309556 | 0;
  b = (sum << 23 | sum >>> 9) + c | 0;
  sum = a + (b ^ c ^ d) + m1 + -1530992060 | 0;
  a = (sum << 4 | sum >>> 28) + b | 0;
  sum = d + (a ^ b ^ c) + m4 + 1272893353 | 0;
  d = (sum << 11 | sum >>> 21) + a | 0;
  sum = c + (d ^ a ^ b) + m7 + -155497632 | 0;
  c = (sum << 16 | sum >>> 16) + d | 0;
  sum = b + (c ^ d ^ a) + m10 + -1094730640 | 0;
  b = (sum << 23 | sum >>> 9) + c | 0;
  sum = a + (b ^ c ^ d) + m13 + 681279174 | 0;
  a = (sum << 4 | sum >>> 28) + b | 0;
  sum = d + (a ^ b ^ c) + m0 + -358537222 | 0;
  d = (sum << 11 | sum >>> 21) + a | 0;
  sum = c + (d ^ a ^ b) + m3 + -722521979 | 0;
  c = (sum << 16 | sum >>> 16) + d | 0;
  sum = b + (c ^ d ^ a) + m6 + 76029189 | 0;
  b = (sum << 23 | sum >>> 9) + c | 0;
  sum = a + (b ^ c ^ d) + m9 + -640364487 | 0;
  a = (sum << 4 | sum >>> 28) + b | 0;
  sum = d + (a ^ b ^ c) + m12 + -421815835 | 0;
  d = (sum << 11 | sum >>> 21) + a | 0;
  sum = c + (d ^ a ^ b) + m15 + 530742520 | 0;
  c = (sum << 16 | sum >>> 16) + d | 0;
  sum = b + (c ^ d ^ a) + m2 + -995338651 | 0;
  b = (sum << 23 | sum >>> 9) + c | 0;
  sum = a + (c ^ (b | ~d)) + m0 + -198630844 | 0;
  a = (sum << 6 | sum >>> 26) + b | 0;
  sum = d + (b ^ (a | ~c)) + m7 + 1126891415 | 0;
  d = (sum << 10 | sum >>> 22) + a | 0;
  sum = c + (a ^ (d | ~b)) + m14 + -1416354905 | 0;
  c = (sum << 15 | sum >>> 17) + d | 0;
  sum = b + (d ^ (c | ~a)) + m5 + -57434055 | 0;
  b = (sum << 21 | sum >>> 11) + c | 0;
  sum = a + (c ^ (b | ~d)) + m12 + 1700485571 | 0;
  a = (sum << 6 | sum >>> 26) + b | 0;
  sum = d + (b ^ (a | ~c)) + m3 + -1894986606 | 0;
  d = (sum << 10 | sum >>> 22) + a | 0;
  sum = c + (a ^ (d | ~b)) + m10 + -1051523 | 0;
  c = (sum << 15 | sum >>> 17) + d | 0;
  sum = b + (d ^ (c | ~a)) + m1 + -2054922799 | 0;
  b = (sum << 21 | sum >>> 11) + c | 0;
  sum = a + (c ^ (b | ~d)) + m8 + 1873313359 | 0;
  a = (sum << 6 | sum >>> 26) + b | 0;
  sum = d + (b ^ (a | ~c)) + m15 + -30611744 | 0;
  d = (sum << 10 | sum >>> 22) + a | 0;
  sum = c + (a ^ (d | ~b)) + m6 + -1560198380 | 0;
  c = (sum << 15 | sum >>> 17) + d | 0;
  sum = b + (d ^ (c | ~a)) + m13 + 1309151649 | 0;
  b = (sum << 21 | sum >>> 11) + c | 0;
  sum = a + (c ^ (b | ~d)) + m4 + -145523070 | 0;
  a = (sum << 6 | sum >>> 26) + b | 0;
  sum = d + (b ^ (a | ~c)) + m11 + -1120210379 | 0;
  d = (sum << 10 | sum >>> 22) + a | 0;
  sum = c + (a ^ (d | ~b)) + m2 + 718787259 | 0;
  c = (sum << 15 | sum >>> 17) + d | 0;
  sum = b + (d ^ (c | ~a)) + m9 + -343485551 | 0;
  b = (sum << 21 | sum >>> 11) + c | 0;
  H2[0] = H2[0] + a | 0;
  H2[1] = H2[1] + b | 0;
  H2[2] = H2[2] + c | 0;
  H2[3] = H2[3] + d | 0;
}
function md5ByteRounds(H2, M, offset) {
  let a = H2[0] | 0;
  let b = H2[1] | 0;
  let c = H2[2] | 0;
  let d = H2[3] | 0;
  let sum;
  const m0 = M.getInt32(offset + 0, true);
  const m1 = M.getInt32(offset + 4, true);
  const m2 = M.getInt32(offset + 8, true);
  const m3 = M.getInt32(offset + 12, true);
  const m4 = M.getInt32(offset + 16, true);
  const m5 = M.getInt32(offset + 20, true);
  const m6 = M.getInt32(offset + 24, true);
  const m7 = M.getInt32(offset + 28, true);
  const m8 = M.getInt32(offset + 32, true);
  const m9 = M.getInt32(offset + 36, true);
  const m10 = M.getInt32(offset + 40, true);
  const m11 = M.getInt32(offset + 44, true);
  const m12 = M.getInt32(offset + 48, true);
  const m13 = M.getInt32(offset + 52, true);
  const m14 = M.getInt32(offset + 56, true);
  const m15 = M.getInt32(offset + 60, true);
  sum = a + (d ^ b & (c ^ d)) + m0 + -680876936 | 0;
  a = (sum << 7 | sum >>> 25) + b | 0;
  sum = d + (c ^ a & (b ^ c)) + m1 + -389564586 | 0;
  d = (sum << 12 | sum >>> 20) + a | 0;
  sum = c + (b ^ d & (a ^ b)) + m2 + 606105819 | 0;
  c = (sum << 17 | sum >>> 15) + d | 0;
  sum = b + (a ^ c & (d ^ a)) + m3 + -1044525330 | 0;
  b = (sum << 22 | sum >>> 10) + c | 0;
  sum = a + (d ^ b & (c ^ d)) + m4 + -176418897 | 0;
  a = (sum << 7 | sum >>> 25) + b | 0;
  sum = d + (c ^ a & (b ^ c)) + m5 + 1200080426 | 0;
  d = (sum << 12 | sum >>> 20) + a | 0;
  sum = c + (b ^ d & (a ^ b)) + m6 + -1473231341 | 0;
  c = (sum << 17 | sum >>> 15) + d | 0;
  sum = b + (a ^ c & (d ^ a)) + m7 + -45705983 | 0;
  b = (sum << 22 | sum >>> 10) + c | 0;
  sum = a + (d ^ b & (c ^ d)) + m8 + 1770035416 | 0;
  a = (sum << 7 | sum >>> 25) + b | 0;
  sum = d + (c ^ a & (b ^ c)) + m9 + -1958414417 | 0;
  d = (sum << 12 | sum >>> 20) + a | 0;
  sum = c + (b ^ d & (a ^ b)) + m10 + -42063 | 0;
  c = (sum << 17 | sum >>> 15) + d | 0;
  sum = b + (a ^ c & (d ^ a)) + m11 + -1990404162 | 0;
  b = (sum << 22 | sum >>> 10) + c | 0;
  sum = a + (d ^ b & (c ^ d)) + m12 + 1804603682 | 0;
  a = (sum << 7 | sum >>> 25) + b | 0;
  sum = d + (c ^ a & (b ^ c)) + m13 + -40341101 | 0;
  d = (sum << 12 | sum >>> 20) + a | 0;
  sum = c + (b ^ d & (a ^ b)) + m14 + -1502002290 | 0;
  c = (sum << 17 | sum >>> 15) + d | 0;
  sum = b + (a ^ c & (d ^ a)) + m15 + 1236535329 | 0;
  b = (sum << 22 | sum >>> 10) + c | 0;
  sum = a + (c ^ d & (b ^ c)) + m1 + -165796510 | 0;
  a = (sum << 5 | sum >>> 27) + b | 0;
  sum = d + (b ^ c & (a ^ b)) + m6 + -1069501632 | 0;
  d = (sum << 9 | sum >>> 23) + a | 0;
  sum = c + (a ^ b & (d ^ a)) + m11 + 643717713 | 0;
  c = (sum << 14 | sum >>> 18) + d | 0;
  sum = b + (d ^ a & (c ^ d)) + m0 + -373897302 | 0;
  b = (sum << 20 | sum >>> 12) + c | 0;
  sum = a + (c ^ d & (b ^ c)) + m5 + -701558691 | 0;
  a = (sum << 5 | sum >>> 27) + b | 0;
  sum = d + (b ^ c & (a ^ b)) + m10 + 38016083 | 0;
  d = (sum << 9 | sum >>> 23) + a | 0;
  sum = c + (a ^ b & (d ^ a)) + m15 + -660478335 | 0;
  c = (sum << 14 | sum >>> 18) + d | 0;
  sum = b + (d ^ a & (c ^ d)) + m4 + -405537848 | 0;
  b = (sum << 20 | sum >>> 12) + c | 0;
  sum = a + (c ^ d & (b ^ c)) + m9 + 568446438 | 0;
  a = (sum << 5 | sum >>> 27) + b | 0;
  sum = d + (b ^ c & (a ^ b)) + m14 + -1019803690 | 0;
  d = (sum << 9 | sum >>> 23) + a | 0;
  sum = c + (a ^ b & (d ^ a)) + m3 + -187363961 | 0;
  c = (sum << 14 | sum >>> 18) + d | 0;
  sum = b + (d ^ a & (c ^ d)) + m8 + 1163531501 | 0;
  b = (sum << 20 | sum >>> 12) + c | 0;
  sum = a + (c ^ d & (b ^ c)) + m13 + -1444681467 | 0;
  a = (sum << 5 | sum >>> 27) + b | 0;
  sum = d + (b ^ c & (a ^ b)) + m2 + -51403784 | 0;
  d = (sum << 9 | sum >>> 23) + a | 0;
  sum = c + (a ^ b & (d ^ a)) + m7 + 1735328473 | 0;
  c = (sum << 14 | sum >>> 18) + d | 0;
  sum = b + (d ^ a & (c ^ d)) + m12 + -1926607734 | 0;
  b = (sum << 20 | sum >>> 12) + c | 0;
  sum = a + (b ^ c ^ d) + m5 + -378558 | 0;
  a = (sum << 4 | sum >>> 28) + b | 0;
  sum = d + (a ^ b ^ c) + m8 + -2022574463 | 0;
  d = (sum << 11 | sum >>> 21) + a | 0;
  sum = c + (d ^ a ^ b) + m11 + 1839030562 | 0;
  c = (sum << 16 | sum >>> 16) + d | 0;
  sum = b + (c ^ d ^ a) + m14 + -35309556 | 0;
  b = (sum << 23 | sum >>> 9) + c | 0;
  sum = a + (b ^ c ^ d) + m1 + -1530992060 | 0;
  a = (sum << 4 | sum >>> 28) + b | 0;
  sum = d + (a ^ b ^ c) + m4 + 1272893353 | 0;
  d = (sum << 11 | sum >>> 21) + a | 0;
  sum = c + (d ^ a ^ b) + m7 + -155497632 | 0;
  c = (sum << 16 | sum >>> 16) + d | 0;
  sum = b + (c ^ d ^ a) + m10 + -1094730640 | 0;
  b = (sum << 23 | sum >>> 9) + c | 0;
  sum = a + (b ^ c ^ d) + m13 + 681279174 | 0;
  a = (sum << 4 | sum >>> 28) + b | 0;
  sum = d + (a ^ b ^ c) + m0 + -358537222 | 0;
  d = (sum << 11 | sum >>> 21) + a | 0;
  sum = c + (d ^ a ^ b) + m3 + -722521979 | 0;
  c = (sum << 16 | sum >>> 16) + d | 0;
  sum = b + (c ^ d ^ a) + m6 + 76029189 | 0;
  b = (sum << 23 | sum >>> 9) + c | 0;
  sum = a + (b ^ c ^ d) + m9 + -640364487 | 0;
  a = (sum << 4 | sum >>> 28) + b | 0;
  sum = d + (a ^ b ^ c) + m12 + -421815835 | 0;
  d = (sum << 11 | sum >>> 21) + a | 0;
  sum = c + (d ^ a ^ b) + m15 + 530742520 | 0;
  c = (sum << 16 | sum >>> 16) + d | 0;
  sum = b + (c ^ d ^ a) + m2 + -995338651 | 0;
  b = (sum << 23 | sum >>> 9) + c | 0;
  sum = a + (c ^ (b | ~d)) + m0 + -198630844 | 0;
  a = (sum << 6 | sum >>> 26) + b | 0;
  sum = d + (b ^ (a | ~c)) + m7 + 1126891415 | 0;
  d = (sum << 10 | sum >>> 22) + a | 0;
  sum = c + (a ^ (d | ~b)) + m14 + -1416354905 | 0;
  c = (sum << 15 | sum >>> 17) + d | 0;
  sum = b + (d ^ (c | ~a)) + m5 + -57434055 | 0;
  b = (sum << 21 | sum >>> 11) + c | 0;
  sum = a + (c ^ (b | ~d)) + m12 + 1700485571 | 0;
  a = (sum << 6 | sum >>> 26) + b | 0;
  sum = d + (b ^ (a | ~c)) + m3 + -1894986606 | 0;
  d = (sum << 10 | sum >>> 22) + a | 0;
  sum = c + (a ^ (d | ~b)) + m10 + -1051523 | 0;
  c = (sum << 15 | sum >>> 17) + d | 0;
  sum = b + (d ^ (c | ~a)) + m1 + -2054922799 | 0;
  b = (sum << 21 | sum >>> 11) + c | 0;
  sum = a + (c ^ (b | ~d)) + m8 + 1873313359 | 0;
  a = (sum << 6 | sum >>> 26) + b | 0;
  sum = d + (b ^ (a | ~c)) + m15 + -30611744 | 0;
  d = (sum << 10 | sum >>> 22) + a | 0;
  sum = c + (a ^ (d | ~b)) + m6 + -1560198380 | 0;
  c = (sum << 15 | sum >>> 17) + d | 0;
  sum = b + (d ^ (c | ~a)) + m13 + 1309151649 | 0;
  b = (sum << 21 | sum >>> 11) + c | 0;
  sum = a + (c ^ (b | ~d)) + m4 + -145523070 | 0;
  a = (sum << 6 | sum >>> 26) + b | 0;
  sum = d + (b ^ (a | ~c)) + m11 + -1120210379 | 0;
  d = (sum << 10 | sum >>> 22) + a | 0;
  sum = c + (a ^ (d | ~b)) + m2 + 718787259 | 0;
  c = (sum << 15 | sum >>> 17) + d | 0;
  sum = b + (d ^ (c | ~a)) + m9 + -343485551 | 0;
  b = (sum << 21 | sum >>> 11) + c | 0;
  H2[0] = H2[0] + a | 0;
  H2[1] = H2[1] + b | 0;
  H2[2] = H2[2] + c | 0;
  H2[3] = H2[3] + d | 0;
}

// src/Hash/lib/md5.js
var MD5Algo = class extends Hasher {
  _doReset() {
    this._hash = new WordArray([
      1732584193,
      4023233417,
      2562383102,
      271733878
    ]);
  }
  _doProcessByteBlocks(bytes, full) {
    const view = new DataView(bytes.buffer, bytes.byteOffset, full);
    for (let offset = 0; offset < full; offset += 64) md5ByteRounds(this._hash.words, view, offset);
  }
  _doProcessBlock(M, offset) {
    const _M = M;
    for (let i = 0; i < 16; i += 1) {
      const offset_i = offset + i;
      const M_offset_i = M[offset_i];
      _M[offset_i] = (M_offset_i << 8 | M_offset_i >>> 24) & 16711935 | (M_offset_i << 24 | M_offset_i >>> 8) & 4278255360;
    }
    md5Rounds(this._hash.words, M, offset);
  }
  /* eslint-ensable no-param-reassign */
  _doFinalize() {
    const data = this._data;
    const dataWords = data.words;
    const nBitsTotal = this._nDataBytes * 8;
    const nBitsLeft = data.sigBytes * 8;
    dataWords[nBitsLeft >>> 5] |= 128 << 24 - nBitsLeft % 32;
    const nBitsTotalH = Math.floor(nBitsTotal / 4294967296);
    const nBitsTotalL = nBitsTotal;
    dataWords[(nBitsLeft + 64 >>> 9 << 4) + 15] = (nBitsTotalH << 8 | nBitsTotalH >>> 24) & 16711935 | (nBitsTotalH << 24 | nBitsTotalH >>> 8) & 4278255360;
    dataWords[(nBitsLeft + 64 >>> 9 << 4) + 14] = (nBitsTotalL << 8 | nBitsTotalL >>> 24) & 16711935 | (nBitsTotalL << 24 | nBitsTotalL >>> 8) & 4278255360;
    data.sigBytes = (dataWords.length + 1) * 4;
    this._process(false, false);
    const hash = this._hash;
    const H2 = hash.words;
    for (let i = 0; i < 4; i += 1) {
      const H_i = H2[i];
      H2[i] = (H_i << 8 | H_i >>> 24) & 16711935 | (H_i << 24 | H_i >>> 8) & 4278255360;
    }
    return hash;
  }
  clone() {
    const clone = super.clone.call(this);
    clone._hash = this._hash.clone();
    return clone;
  }
};
var MD5 = Hasher._createHelper(MD5Algo);
var HmacMD5 = Hasher._createHmacHelper(MD5Algo);

// dist/rounds/sha1.js
function sha1Rounds(H2, W) {
  let a = H2[0] | 0;
  let b = H2[1] | 0;
  let c = H2[2] | 0;
  let d = H2[3] | 0;
  let e = H2[4] | 0;
  for (let j = 0; j < 20; j += 5) {
    e = e + (a << 5 | a >>> 27) + (d ^ b & (c ^ d)) + W[j + 0] + 1518500249 | 0;
    b = b << 30 | b >>> 2;
    d = d + (e << 5 | e >>> 27) + (c ^ a & (b ^ c)) + W[j + 1] + 1518500249 | 0;
    a = a << 30 | a >>> 2;
    c = c + (d << 5 | d >>> 27) + (b ^ e & (a ^ b)) + W[j + 2] + 1518500249 | 0;
    e = e << 30 | e >>> 2;
    b = b + (c << 5 | c >>> 27) + (a ^ d & (e ^ a)) + W[j + 3] + 1518500249 | 0;
    d = d << 30 | d >>> 2;
    a = a + (b << 5 | b >>> 27) + (e ^ c & (d ^ e)) + W[j + 4] + 1518500249 | 0;
    c = c << 30 | c >>> 2;
  }
  for (let j = 20; j < 40; j += 5) {
    e = e + (a << 5 | a >>> 27) + (b ^ c ^ d) + W[j + 0] + 1859775393 | 0;
    b = b << 30 | b >>> 2;
    d = d + (e << 5 | e >>> 27) + (a ^ b ^ c) + W[j + 1] + 1859775393 | 0;
    a = a << 30 | a >>> 2;
    c = c + (d << 5 | d >>> 27) + (e ^ a ^ b) + W[j + 2] + 1859775393 | 0;
    e = e << 30 | e >>> 2;
    b = b + (c << 5 | c >>> 27) + (d ^ e ^ a) + W[j + 3] + 1859775393 | 0;
    d = d << 30 | d >>> 2;
    a = a + (b << 5 | b >>> 27) + (c ^ d ^ e) + W[j + 4] + 1859775393 | 0;
    c = c << 30 | c >>> 2;
  }
  for (let j = 40; j < 60; j += 5) {
    e = e + (a << 5 | a >>> 27) + (b & c | d & (b | c)) + W[j + 0] + -1894007588 | 0;
    b = b << 30 | b >>> 2;
    d = d + (e << 5 | e >>> 27) + (a & b | c & (a | b)) + W[j + 1] + -1894007588 | 0;
    a = a << 30 | a >>> 2;
    c = c + (d << 5 | d >>> 27) + (e & a | b & (e | a)) + W[j + 2] + -1894007588 | 0;
    e = e << 30 | e >>> 2;
    b = b + (c << 5 | c >>> 27) + (d & e | a & (d | e)) + W[j + 3] + -1894007588 | 0;
    d = d << 30 | d >>> 2;
    a = a + (b << 5 | b >>> 27) + (c & d | e & (c | d)) + W[j + 4] + -1894007588 | 0;
    c = c << 30 | c >>> 2;
  }
  for (let j = 60; j < 80; j += 5) {
    e = e + (a << 5 | a >>> 27) + (b ^ c ^ d) + W[j + 0] + -899497514 | 0;
    b = b << 30 | b >>> 2;
    d = d + (e << 5 | e >>> 27) + (a ^ b ^ c) + W[j + 1] + -899497514 | 0;
    a = a << 30 | a >>> 2;
    c = c + (d << 5 | d >>> 27) + (e ^ a ^ b) + W[j + 2] + -899497514 | 0;
    e = e << 30 | e >>> 2;
    b = b + (c << 5 | c >>> 27) + (d ^ e ^ a) + W[j + 3] + -899497514 | 0;
    d = d << 30 | d >>> 2;
    a = a + (b << 5 | b >>> 27) + (c ^ d ^ e) + W[j + 4] + -899497514 | 0;
    c = c << 30 | c >>> 2;
  }
  H2[0] = H2[0] + a | 0;
  H2[1] = H2[1] + b | 0;
  H2[2] = H2[2] + c | 0;
  H2[3] = H2[3] + d | 0;
  H2[4] = H2[4] + e | 0;
}

// src/Hash/lib/sha1.js
var SHA1Algo = class extends Hasher {
  _doReset() {
    this._hash = new WordArray([
      1732584193,
      4023233417,
      2562383102,
      271733878,
      3285377520
    ]);
  }
  _getSchedule() {
    return this._schedule || (this._schedule = new Int32Array(80));
  }
  _doProcessBlock(M, offset) {
    const W = this._getSchedule();
    for (let i = 0; i < 16; i++) W[i] = M[offset + i];
    this._compressSchedule(W);
  }
  _compressSchedule(W) {
    const H2 = this._hash.words;
    for (let i = 16; i < 80; i++) {
      const n2 = W[i - 3] ^ W[i - 8] ^ W[i - 14] ^ W[i - 16];
      W[i] = n2 << 1 | n2 >>> 31;
    }
    sha1Rounds(H2, W);
  }
  _doFinalize() {
    const data = this._data;
    const dataWords = data.words;
    const nBitsTotal = this._nDataBytes * 8;
    const nBitsLeft = data.sigBytes * 8;
    dataWords[nBitsLeft >>> 5] |= 128 << 24 - nBitsLeft % 32;
    dataWords[(nBitsLeft + 64 >>> 9 << 4) + 14] = Math.floor(nBitsTotal / 4294967296);
    dataWords[(nBitsLeft + 64 >>> 9 << 4) + 15] = nBitsTotal;
    data.sigBytes = dataWords.length * 4;
    this._process(false, false);
    return this._hash;
  }
  clone() {
    const clone = super.clone.call(this);
    clone._hash = this._hash.clone();
    return clone;
  }
};
var SHA1 = Hasher._createHelper(SHA1Algo);
var HmacSHA1 = Hasher._createHmacHelper(SHA1Algo);

// dist/rounds/sha256.js
function sha256Rounds(H2, W, K3) {
  let a = H2[0] | 0;
  let b = H2[1] | 0;
  let c = H2[2] | 0;
  let d = H2[3] | 0;
  let e = H2[4] | 0;
  let f = H2[5] | 0;
  let g = H2[6] | 0;
  let h = H2[7] | 0;
  let t;
  for (let j = 0; j < 64; j += 8) {
    t = h + ((e << 26 | e >>> 6) ^ (e << 21 | e >>> 11) ^ (e << 7 | e >>> 25)) + (g ^ e & (f ^ g)) + K3[j + 0] + W[j + 0] | 0;
    d = d + t | 0;
    h = t + ((a << 30 | a >>> 2) ^ (a << 19 | a >>> 13) ^ (a << 10 | a >>> 22)) + (a & b | c & (a | b)) | 0;
    t = g + ((d << 26 | d >>> 6) ^ (d << 21 | d >>> 11) ^ (d << 7 | d >>> 25)) + (f ^ d & (e ^ f)) + K3[j + 1] + W[j + 1] | 0;
    c = c + t | 0;
    g = t + ((h << 30 | h >>> 2) ^ (h << 19 | h >>> 13) ^ (h << 10 | h >>> 22)) + (h & a | b & (h | a)) | 0;
    t = f + ((c << 26 | c >>> 6) ^ (c << 21 | c >>> 11) ^ (c << 7 | c >>> 25)) + (e ^ c & (d ^ e)) + K3[j + 2] + W[j + 2] | 0;
    b = b + t | 0;
    f = t + ((g << 30 | g >>> 2) ^ (g << 19 | g >>> 13) ^ (g << 10 | g >>> 22)) + (g & h | a & (g | h)) | 0;
    t = e + ((b << 26 | b >>> 6) ^ (b << 21 | b >>> 11) ^ (b << 7 | b >>> 25)) + (d ^ b & (c ^ d)) + K3[j + 3] + W[j + 3] | 0;
    a = a + t | 0;
    e = t + ((f << 30 | f >>> 2) ^ (f << 19 | f >>> 13) ^ (f << 10 | f >>> 22)) + (f & g | h & (f | g)) | 0;
    t = d + ((a << 26 | a >>> 6) ^ (a << 21 | a >>> 11) ^ (a << 7 | a >>> 25)) + (c ^ a & (b ^ c)) + K3[j + 4] + W[j + 4] | 0;
    h = h + t | 0;
    d = t + ((e << 30 | e >>> 2) ^ (e << 19 | e >>> 13) ^ (e << 10 | e >>> 22)) + (e & f | g & (e | f)) | 0;
    t = c + ((h << 26 | h >>> 6) ^ (h << 21 | h >>> 11) ^ (h << 7 | h >>> 25)) + (b ^ h & (a ^ b)) + K3[j + 5] + W[j + 5] | 0;
    g = g + t | 0;
    c = t + ((d << 30 | d >>> 2) ^ (d << 19 | d >>> 13) ^ (d << 10 | d >>> 22)) + (d & e | f & (d | e)) | 0;
    t = b + ((g << 26 | g >>> 6) ^ (g << 21 | g >>> 11) ^ (g << 7 | g >>> 25)) + (a ^ g & (h ^ a)) + K3[j + 6] + W[j + 6] | 0;
    f = f + t | 0;
    b = t + ((c << 30 | c >>> 2) ^ (c << 19 | c >>> 13) ^ (c << 10 | c >>> 22)) + (c & d | e & (c | d)) | 0;
    t = a + ((f << 26 | f >>> 6) ^ (f << 21 | f >>> 11) ^ (f << 7 | f >>> 25)) + (h ^ f & (g ^ h)) + K3[j + 7] + W[j + 7] | 0;
    e = e + t | 0;
    a = t + ((b << 30 | b >>> 2) ^ (b << 19 | b >>> 13) ^ (b << 10 | b >>> 22)) + (b & c | d & (b | c)) | 0;
  }
  H2[0] = H2[0] + a | 0;
  H2[1] = H2[1] + b | 0;
  H2[2] = H2[2] + c | 0;
  H2[3] = H2[3] + d | 0;
  H2[4] = H2[4] + e | 0;
  H2[5] = H2[5] + f | 0;
  H2[6] = H2[6] + g | 0;
  H2[7] = H2[7] + h | 0;
}

// src/Hash/lib/sha256.js
var H = [];
var K = new Int32Array(64);
var isPrime = (n2) => {
  const sqrtN = Math.sqrt(n2);
  for (let factor = 2; factor <= sqrtN; factor += 1) {
    if (!(n2 % factor)) {
      return false;
    }
  }
  return true;
};
var getFractionalBits = (n2) => (n2 - (n2 | 0)) * 4294967296 | 0;
var n = 2;
var nPrime = 0;
while (nPrime < 64) {
  if (isPrime(n)) {
    if (nPrime < 8) {
      H[nPrime] = getFractionalBits(n ** (1 / 2));
    }
    K[nPrime] = getFractionalBits(n ** (1 / 3));
    nPrime += 1;
  }
  n += 1;
}
var SHA256Algo = class extends Hasher {
  _doReset() {
    this._hash = new WordArray(H.slice(0));
  }
  _getSchedule() {
    return this._schedule || (this._schedule = new Int32Array(64));
  }
  _doProcessBlock(M, offset) {
    const W = this._getSchedule();
    for (let i = 0; i < 16; i++) W[i] = M[offset + i];
    this._compressSchedule(W);
  }
  _compressSchedule(W) {
    const _H = this._hash.words;
    for (let i = 16; i < 64; i++) {
      const gamma0x = W[i - 15];
      const gamma0 = (gamma0x << 25 | gamma0x >>> 7) ^ (gamma0x << 14 | gamma0x >>> 18) ^ gamma0x >>> 3;
      const gamma1x = W[i - 2];
      const gamma1 = (gamma1x << 15 | gamma1x >>> 17) ^ (gamma1x << 13 | gamma1x >>> 19) ^ gamma1x >>> 10;
      W[i] = gamma0 + W[i - 7] + gamma1 + W[i - 16];
    }
    sha256Rounds(_H, W, K);
  }
  _doFinalize() {
    const data = this._data;
    const dataWords = data.words;
    const nBitsTotal = this._nDataBytes * 8;
    const nBitsLeft = data.sigBytes * 8;
    dataWords[nBitsLeft >>> 5] |= 128 << 24 - nBitsLeft % 32;
    dataWords[(nBitsLeft + 64 >>> 9 << 4) + 14] = Math.floor(nBitsTotal / 4294967296);
    dataWords[(nBitsLeft + 64 >>> 9 << 4) + 15] = nBitsTotal;
    data.sigBytes = dataWords.length * 4;
    this._process(false, false);
    return this._hash;
  }
  clone() {
    const clone = super.clone.call(this);
    clone._hash = this._hash.clone();
    return clone;
  }
};
var SHA256 = Hasher._createHelper(SHA256Algo);
var HmacSHA256 = Hasher._createHmacHelper(SHA256Algo);

// src/Hash/lib/sha224.js
var SHA224Algo = class extends SHA256Algo {
  _doReset() {
    this._hash = new WordArray([
      3238371032,
      914150663,
      812702999,
      4144912697,
      4290775857,
      1750603025,
      1694076839,
      3204075428
    ]);
  }
  _doFinalize() {
    const hash = super._doFinalize.call(this);
    hash.sigBytes -= 4;
    return hash;
  }
};
var SHA224 = SHA256Algo._createHelper(SHA224Algo);
var HmacSHA224 = SHA256Algo._createHmacHelper(SHA224Algo);

// dist/rounds/sha512.js
function sha512Rounds(H2, W, K3) {
  let ah = H2[0].high | 0, al = H2[0].low | 0;
  let bh = H2[1].high | 0, bl = H2[1].low | 0;
  let ch = H2[2].high | 0, cl = H2[2].low | 0;
  let dh = H2[3].high | 0, dl = H2[3].low | 0;
  let eh = H2[4].high | 0, el = H2[4].low | 0;
  let fh = H2[5].high | 0, fl = H2[5].low | 0;
  let gh = H2[6].high | 0, gl = H2[6].low | 0;
  let hh = H2[7].high | 0, hl = H2[7].low | 0;
  let low, high, nextA, nextE;
  for (let j = 0; j < 160; j += 16) {
    low = (hl >>> 0) + (((el >>> 14 | eh << 18) ^ (el >>> 18 | eh << 14) ^ (eh >>> 9 | el << 23)) >>> 0) + ((gl ^ el & (fl ^ gl)) >>> 0) + (K3[j + 1] >>> 0) + (W[j + 1] >>> 0);
    high = hh + ((eh >>> 14 | el << 18) ^ (eh >>> 18 | el << 14) ^ (el >>> 9 | eh << 23)) + (gh ^ eh & (fh ^ gh)) + K3[j + 0] + W[j + 0] + (low / 4294967296 | 0);
    nextE = (dl >>> 0) + (low >>> 0);
    nextA = (low >>> 0) + (((al >>> 28 | ah << 4) ^ (ah >>> 2 | al << 30) ^ (ah >>> 7 | al << 25)) >>> 0) + ((al & bl | cl & (al | bl)) >>> 0);
    dh = dh + high + (nextE / 4294967296 | 0) | 0;
    dl = nextE | 0;
    hh = high + ((ah >>> 28 | al << 4) ^ (al >>> 2 | ah << 30) ^ (al >>> 7 | ah << 25)) + (ah & bh | ch & (ah | bh)) + (nextA / 4294967296 | 0) | 0;
    hl = nextA | 0;
    low = (gl >>> 0) + (((dl >>> 14 | dh << 18) ^ (dl >>> 18 | dh << 14) ^ (dh >>> 9 | dl << 23)) >>> 0) + ((fl ^ dl & (el ^ fl)) >>> 0) + (K3[j + 3] >>> 0) + (W[j + 3] >>> 0);
    high = gh + ((dh >>> 14 | dl << 18) ^ (dh >>> 18 | dl << 14) ^ (dl >>> 9 | dh << 23)) + (fh ^ dh & (eh ^ fh)) + K3[j + 2] + W[j + 2] + (low / 4294967296 | 0);
    nextE = (cl >>> 0) + (low >>> 0);
    nextA = (low >>> 0) + (((hl >>> 28 | hh << 4) ^ (hh >>> 2 | hl << 30) ^ (hh >>> 7 | hl << 25)) >>> 0) + ((hl & al | bl & (hl | al)) >>> 0);
    ch = ch + high + (nextE / 4294967296 | 0) | 0;
    cl = nextE | 0;
    gh = high + ((hh >>> 28 | hl << 4) ^ (hl >>> 2 | hh << 30) ^ (hl >>> 7 | hh << 25)) + (hh & ah | bh & (hh | ah)) + (nextA / 4294967296 | 0) | 0;
    gl = nextA | 0;
    low = (fl >>> 0) + (((cl >>> 14 | ch << 18) ^ (cl >>> 18 | ch << 14) ^ (ch >>> 9 | cl << 23)) >>> 0) + ((el ^ cl & (dl ^ el)) >>> 0) + (K3[j + 5] >>> 0) + (W[j + 5] >>> 0);
    high = fh + ((ch >>> 14 | cl << 18) ^ (ch >>> 18 | cl << 14) ^ (cl >>> 9 | ch << 23)) + (eh ^ ch & (dh ^ eh)) + K3[j + 4] + W[j + 4] + (low / 4294967296 | 0);
    nextE = (bl >>> 0) + (low >>> 0);
    nextA = (low >>> 0) + (((gl >>> 28 | gh << 4) ^ (gh >>> 2 | gl << 30) ^ (gh >>> 7 | gl << 25)) >>> 0) + ((gl & hl | al & (gl | hl)) >>> 0);
    bh = bh + high + (nextE / 4294967296 | 0) | 0;
    bl = nextE | 0;
    fh = high + ((gh >>> 28 | gl << 4) ^ (gl >>> 2 | gh << 30) ^ (gl >>> 7 | gh << 25)) + (gh & hh | ah & (gh | hh)) + (nextA / 4294967296 | 0) | 0;
    fl = nextA | 0;
    low = (el >>> 0) + (((bl >>> 14 | bh << 18) ^ (bl >>> 18 | bh << 14) ^ (bh >>> 9 | bl << 23)) >>> 0) + ((dl ^ bl & (cl ^ dl)) >>> 0) + (K3[j + 7] >>> 0) + (W[j + 7] >>> 0);
    high = eh + ((bh >>> 14 | bl << 18) ^ (bh >>> 18 | bl << 14) ^ (bl >>> 9 | bh << 23)) + (dh ^ bh & (ch ^ dh)) + K3[j + 6] + W[j + 6] + (low / 4294967296 | 0);
    nextE = (al >>> 0) + (low >>> 0);
    nextA = (low >>> 0) + (((fl >>> 28 | fh << 4) ^ (fh >>> 2 | fl << 30) ^ (fh >>> 7 | fl << 25)) >>> 0) + ((fl & gl | hl & (fl | gl)) >>> 0);
    ah = ah + high + (nextE / 4294967296 | 0) | 0;
    al = nextE | 0;
    eh = high + ((fh >>> 28 | fl << 4) ^ (fl >>> 2 | fh << 30) ^ (fl >>> 7 | fh << 25)) + (fh & gh | hh & (fh | gh)) + (nextA / 4294967296 | 0) | 0;
    el = nextA | 0;
    low = (dl >>> 0) + (((al >>> 14 | ah << 18) ^ (al >>> 18 | ah << 14) ^ (ah >>> 9 | al << 23)) >>> 0) + ((cl ^ al & (bl ^ cl)) >>> 0) + (K3[j + 9] >>> 0) + (W[j + 9] >>> 0);
    high = dh + ((ah >>> 14 | al << 18) ^ (ah >>> 18 | al << 14) ^ (al >>> 9 | ah << 23)) + (ch ^ ah & (bh ^ ch)) + K3[j + 8] + W[j + 8] + (low / 4294967296 | 0);
    nextE = (hl >>> 0) + (low >>> 0);
    nextA = (low >>> 0) + (((el >>> 28 | eh << 4) ^ (eh >>> 2 | el << 30) ^ (eh >>> 7 | el << 25)) >>> 0) + ((el & fl | gl & (el | fl)) >>> 0);
    hh = hh + high + (nextE / 4294967296 | 0) | 0;
    hl = nextE | 0;
    dh = high + ((eh >>> 28 | el << 4) ^ (el >>> 2 | eh << 30) ^ (el >>> 7 | eh << 25)) + (eh & fh | gh & (eh | fh)) + (nextA / 4294967296 | 0) | 0;
    dl = nextA | 0;
    low = (cl >>> 0) + (((hl >>> 14 | hh << 18) ^ (hl >>> 18 | hh << 14) ^ (hh >>> 9 | hl << 23)) >>> 0) + ((bl ^ hl & (al ^ bl)) >>> 0) + (K3[j + 11] >>> 0) + (W[j + 11] >>> 0);
    high = ch + ((hh >>> 14 | hl << 18) ^ (hh >>> 18 | hl << 14) ^ (hl >>> 9 | hh << 23)) + (bh ^ hh & (ah ^ bh)) + K3[j + 10] + W[j + 10] + (low / 4294967296 | 0);
    nextE = (gl >>> 0) + (low >>> 0);
    nextA = (low >>> 0) + (((dl >>> 28 | dh << 4) ^ (dh >>> 2 | dl << 30) ^ (dh >>> 7 | dl << 25)) >>> 0) + ((dl & el | fl & (dl | el)) >>> 0);
    gh = gh + high + (nextE / 4294967296 | 0) | 0;
    gl = nextE | 0;
    ch = high + ((dh >>> 28 | dl << 4) ^ (dl >>> 2 | dh << 30) ^ (dl >>> 7 | dh << 25)) + (dh & eh | fh & (dh | eh)) + (nextA / 4294967296 | 0) | 0;
    cl = nextA | 0;
    low = (bl >>> 0) + (((gl >>> 14 | gh << 18) ^ (gl >>> 18 | gh << 14) ^ (gh >>> 9 | gl << 23)) >>> 0) + ((al ^ gl & (hl ^ al)) >>> 0) + (K3[j + 13] >>> 0) + (W[j + 13] >>> 0);
    high = bh + ((gh >>> 14 | gl << 18) ^ (gh >>> 18 | gl << 14) ^ (gl >>> 9 | gh << 23)) + (ah ^ gh & (hh ^ ah)) + K3[j + 12] + W[j + 12] + (low / 4294967296 | 0);
    nextE = (fl >>> 0) + (low >>> 0);
    nextA = (low >>> 0) + (((cl >>> 28 | ch << 4) ^ (ch >>> 2 | cl << 30) ^ (ch >>> 7 | cl << 25)) >>> 0) + ((cl & dl | el & (cl | dl)) >>> 0);
    fh = fh + high + (nextE / 4294967296 | 0) | 0;
    fl = nextE | 0;
    bh = high + ((ch >>> 28 | cl << 4) ^ (cl >>> 2 | ch << 30) ^ (cl >>> 7 | ch << 25)) + (ch & dh | eh & (ch | dh)) + (nextA / 4294967296 | 0) | 0;
    bl = nextA | 0;
    low = (al >>> 0) + (((fl >>> 14 | fh << 18) ^ (fl >>> 18 | fh << 14) ^ (fh >>> 9 | fl << 23)) >>> 0) + ((hl ^ fl & (gl ^ hl)) >>> 0) + (K3[j + 15] >>> 0) + (W[j + 15] >>> 0);
    high = ah + ((fh >>> 14 | fl << 18) ^ (fh >>> 18 | fl << 14) ^ (fl >>> 9 | fh << 23)) + (hh ^ fh & (gh ^ hh)) + K3[j + 14] + W[j + 14] + (low / 4294967296 | 0);
    nextE = (el >>> 0) + (low >>> 0);
    nextA = (low >>> 0) + (((bl >>> 28 | bh << 4) ^ (bh >>> 2 | bl << 30) ^ (bh >>> 7 | bl << 25)) >>> 0) + ((bl & cl | dl & (bl | cl)) >>> 0);
    eh = eh + high + (nextE / 4294967296 | 0) | 0;
    el = nextE | 0;
    ah = high + ((bh >>> 28 | bl << 4) ^ (bl >>> 2 | bh << 30) ^ (bl >>> 7 | bh << 25)) + (bh & ch | dh & (bh | ch)) + (nextA / 4294967296 | 0) | 0;
    al = nextA | 0;
  }
  low = (H2[0].low >>> 0) + (al >>> 0);
  H2[0].high = H2[0].high + ah + (low / 4294967296 | 0) | 0;
  H2[0].low = low | 0;
  low = (H2[1].low >>> 0) + (bl >>> 0);
  H2[1].high = H2[1].high + bh + (low / 4294967296 | 0) | 0;
  H2[1].low = low | 0;
  low = (H2[2].low >>> 0) + (cl >>> 0);
  H2[2].high = H2[2].high + ch + (low / 4294967296 | 0) | 0;
  H2[2].low = low | 0;
  low = (H2[3].low >>> 0) + (dl >>> 0);
  H2[3].high = H2[3].high + dh + (low / 4294967296 | 0) | 0;
  H2[3].low = low | 0;
  low = (H2[4].low >>> 0) + (el >>> 0);
  H2[4].high = H2[4].high + eh + (low / 4294967296 | 0) | 0;
  H2[4].low = low | 0;
  low = (H2[5].low >>> 0) + (fl >>> 0);
  H2[5].high = H2[5].high + fh + (low / 4294967296 | 0) | 0;
  H2[5].low = low | 0;
  low = (H2[6].low >>> 0) + (gl >>> 0);
  H2[6].high = H2[6].high + gh + (low / 4294967296 | 0) | 0;
  H2[6].low = low | 0;
  low = (H2[7].low >>> 0) + (hl >>> 0);
  H2[7].high = H2[7].high + hh + (low / 4294967296 | 0) | 0;
  H2[7].low = low | 0;
}

// src/Hash/lib/sha512.js
var K2 = new Int32Array([
  1116352408,
  3609767458,
  1899447441,
  602891725,
  3049323471,
  3964484399,
  3921009573,
  2173295548,
  961987163,
  4081628472,
  1508970993,
  3053834265,
  2453635748,
  2937671579,
  2870763221,
  3664609560,
  3624381080,
  2734883394,
  310598401,
  1164996542,
  607225278,
  1323610764,
  1426881987,
  3590304994,
  1925078388,
  4068182383,
  2162078206,
  991336113,
  2614888103,
  633803317,
  3248222580,
  3479774868,
  3835390401,
  2666613458,
  4022224774,
  944711139,
  264347078,
  2341262773,
  604807628,
  2007800933,
  770255983,
  1495990901,
  1249150122,
  1856431235,
  1555081692,
  3175218132,
  1996064986,
  2198950837,
  2554220882,
  3999719339,
  2821834349,
  766784016,
  2952996808,
  2566594879,
  3210313671,
  3203337956,
  3336571891,
  1034457026,
  3584528711,
  2466948901,
  113926993,
  3758326383,
  338241895,
  168717936,
  666307205,
  1188179964,
  773529912,
  1546045734,
  1294757372,
  1522805485,
  1396182291,
  2643833823,
  1695183700,
  2343527390,
  1986661051,
  1014477480,
  2177026350,
  1206759142,
  2456956037,
  344077627,
  2730485921,
  1290863460,
  2820302411,
  3158454273,
  3259730800,
  3505952657,
  3345764771,
  106217008,
  3516065817,
  3606008344,
  3600352804,
  1432725776,
  4094571909,
  1467031594,
  275423344,
  851169720,
  430227734,
  3100823752,
  506948616,
  1363258195,
  659060556,
  3750685593,
  883997877,
  3785050280,
  958139571,
  3318307427,
  1322822218,
  3812723403,
  1537002063,
  2003034995,
  1747873779,
  3602036899,
  1955562222,
  1575990012,
  2024104815,
  1125592928,
  2227730452,
  2716904306,
  2361852424,
  442776044,
  2428436474,
  593698344,
  2756734187,
  3733110249,
  3204031479,
  2999351573,
  3329325298,
  3815920427,
  3391569614,
  3928383900,
  3515267271,
  566280711,
  3940187606,
  3454069534,
  4118630271,
  4000239992,
  116418474,
  1914138554,
  174292421,
  2731055270,
  289380356,
  3203993006,
  460393269,
  320620315,
  685471733,
  587496836,
  852142971,
  1086792851,
  1017036298,
  365543100,
  1126000580,
  2618297676,
  1288033470,
  3409855158,
  1501505948,
  4234509866,
  1607167915,
  987167468,
  1816402316,
  1246189591
]);
var SHA512Algo = class extends Hasher {
  constructor() {
    super();
    this.blockSize = 1024 / 32;
  }
  _doReset() {
    this._hash = new X64WordArray([
      new X64Word(1779033703, 4089235720),
      new X64Word(3144134277, 2227873595),
      new X64Word(1013904242, 4271175723),
      new X64Word(2773480762, 1595750129),
      new X64Word(1359893119, 2917565137),
      new X64Word(2600822924, 725511199),
      new X64Word(528734635, 4215389547),
      new X64Word(1541459225, 327033209)
    ]);
  }
  _getSchedule() {
    return this._schedule || (this._schedule = new Int32Array(160));
  }
  _doProcessBlock(M, offset) {
    const W = this._getSchedule();
    for (let i = 0; i < 32; i++) W[i] = M[offset + i];
    this._compressSchedule(W);
  }
  _compressSchedule(W) {
    const H2 = this._hash.words;
    for (let j = 32; j < 160; j += 2) {
      const xh = W[j - 30], xl = W[j - 29];
      const yh = W[j - 4], yl = W[j - 3];
      const s0h = (xh >>> 1 | xl << 31) ^ (xh >>> 8 | xl << 24) ^ xh >>> 7;
      const s0l = (xl >>> 1 | xh << 31) ^ (xl >>> 8 | xh << 24) ^ (xl >>> 7 | xh << 25);
      const s1h = (yh >>> 19 | yl << 13) ^ (yh << 3 | yl >>> 29) ^ yh >>> 6;
      const s1l = (yl >>> 19 | yh << 13) ^ (yl << 3 | yh >>> 29) ^ (yl >>> 6 | yh << 26);
      const low = (s0l >>> 0) + (s1l >>> 0) + (W[j - 13] >>> 0) + (W[j - 31] >>> 0);
      W[j] = s0h + s1h + W[j - 14] + W[j - 32] + (low / 4294967296 | 0);
      W[j + 1] = low;
    }
    sha512Rounds(H2, W, K2);
  }
  _doFinalize() {
    const data = this._data;
    const dataWords = data.words;
    const nBitsTotal = this._nDataBytes * 8;
    const nBitsLeft = data.sigBytes * 8;
    dataWords[nBitsLeft >>> 5] |= 128 << 24 - nBitsLeft % 32;
    dataWords[(nBitsLeft + 128 >>> 10 << 5) + 30] = Math.floor(nBitsTotal / 4294967296);
    dataWords[(nBitsLeft + 128 >>> 10 << 5) + 31] = nBitsTotal;
    data.sigBytes = dataWords.length * 4;
    this._process(false, false);
    const hash = this._hash.toX32();
    return hash;
  }
  clone() {
    const clone = super.clone.call(this);
    clone._hash = this._hash.clone();
    return clone;
  }
};
var SHA512 = Hasher._createHelper(SHA512Algo);
var HmacSHA512 = Hasher._createHmacHelper(SHA512Algo);

// src/Hash/lib/sha384.js
var SHA384Algo = class extends SHA512Algo {
  _doReset() {
    this._hash = new X64WordArray([
      new X64Word(3418070365, 3238371032),
      new X64Word(1654270250, 914150663),
      new X64Word(2438529370, 812702999),
      new X64Word(355462360, 4144912697),
      new X64Word(1731405415, 4290775857),
      new X64Word(2394180231, 1750603025),
      new X64Word(3675008525, 1694076839),
      new X64Word(1203062813, 3204075428)
    ]);
  }
  _doFinalize() {
    const hash = super._doFinalize.call(this);
    hash.sigBytes -= 16;
    return hash;
  }
};
var SHA384 = SHA512Algo._createHelper(SHA384Algo);
var HmacSHA384 = SHA512Algo._createHmacHelper(SHA384Algo);

// dist/keccak-permutation.js
var rc = new Int32Array([1, 0, 0, 137, 0, -2147483509, 0, -2147450752, 1, 139, 1, 32768, 1, -2147450744, 1, -2147483518, 0, 11, 0, 10, 1, 32898, 0, 32771, 1, 32907, 1, -2147483637, 1, -2147483510, 1, -2147483519, 0, -2147483519, 0, -2147483640, 0, 131, 0, -2147450877, 1, -2147450744, 0, -2147483512, 1, 32768, 0, -2147450750]);
function permute(state, scratch) {
  let src = state, dst = scratch;
  for (let round = 0; round < 48; round += 2) {
    const ce0 = src[0] ^ src[10] ^ src[20] ^ src[30] ^ src[40];
    const ce1 = src[2] ^ src[12] ^ src[22] ^ src[32] ^ src[42];
    const ce2 = src[4] ^ src[14] ^ src[24] ^ src[34] ^ src[44];
    const ce3 = src[6] ^ src[16] ^ src[26] ^ src[36] ^ src[46];
    const ce4 = src[8] ^ src[18] ^ src[28] ^ src[38] ^ src[48];
    const co0 = src[1] ^ src[11] ^ src[21] ^ src[31] ^ src[41];
    const co1 = src[3] ^ src[13] ^ src[23] ^ src[33] ^ src[43];
    const co2 = src[5] ^ src[15] ^ src[25] ^ src[35] ^ src[45];
    const co3 = src[7] ^ src[17] ^ src[27] ^ src[37] ^ src[47];
    const co4 = src[9] ^ src[19] ^ src[29] ^ src[39] ^ src[49];
    const de0 = ce4 ^ (co1 << 1 | co1 >>> 31);
    const de1 = ce0 ^ (co2 << 1 | co2 >>> 31);
    const de2 = ce1 ^ (co3 << 1 | co3 >>> 31);
    const de3 = ce2 ^ (co4 << 1 | co4 >>> 31);
    const de4 = ce3 ^ (co0 << 1 | co0 >>> 31);
    const do0 = co4 ^ ce1;
    const do1 = co0 ^ ce2;
    const do2 = co1 ^ ce3;
    const do3 = co2 ^ ce4;
    const do4 = co3 ^ ce0;
    {
      const ae0 = src[0] ^ de0;
      const ao0 = src[1] ^ do0;
      const be0 = ae0;
      const bo0 = ao0;
      const ae1 = src[12] ^ de1;
      const ao1 = src[13] ^ do1;
      const be1 = ae1 << 22 | ae1 >>> 10;
      const bo1 = ao1 << 22 | ao1 >>> 10;
      const ae2 = src[24] ^ de2;
      const ao2 = src[25] ^ do2;
      const be2 = ao2 << 22 | ao2 >>> 10;
      const bo2 = ae2 << 21 | ae2 >>> 11;
      const ae3 = src[36] ^ de3;
      const ao3 = src[37] ^ do3;
      const be3 = ao3 << 11 | ao3 >>> 21;
      const bo3 = ae3 << 10 | ae3 >>> 22;
      const ae4 = src[48] ^ de4;
      const ao4 = src[49] ^ do4;
      const be4 = ae4 << 7 | ae4 >>> 25;
      const bo4 = ao4 << 7 | ao4 >>> 25;
      dst[0] = be0 ^ ~be1 & be2 ^ rc[round];
      dst[2] = be1 ^ ~be2 & be3;
      dst[4] = be2 ^ ~be3 & be4;
      dst[6] = be3 ^ ~be4 & be0;
      dst[8] = be4 ^ ~be0 & be1;
      dst[1] = bo0 ^ ~bo1 & bo2 ^ rc[round + 1];
      dst[3] = bo1 ^ ~bo2 & bo3;
      dst[5] = bo2 ^ ~bo3 & bo4;
      dst[7] = bo3 ^ ~bo4 & bo0;
      dst[9] = bo4 ^ ~bo0 & bo1;
    }
    {
      const ae0 = src[6] ^ de3;
      const ao0 = src[7] ^ do3;
      const be0 = ae0 << 14 | ae0 >>> 18;
      const bo0 = ao0 << 14 | ao0 >>> 18;
      const ae1 = src[18] ^ de4;
      const ao1 = src[19] ^ do4;
      const be1 = ae1 << 10 | ae1 >>> 22;
      const bo1 = ao1 << 10 | ao1 >>> 22;
      const ae2 = src[20] ^ de0;
      const ao2 = src[21] ^ do0;
      const be2 = ao2 << 2 | ao2 >>> 30;
      const bo2 = ae2 << 1 | ae2 >>> 31;
      const ae3 = src[32] ^ de1;
      const ao3 = src[33] ^ do1;
      const be3 = ao3 << 23 | ao3 >>> 9;
      const bo3 = ae3 << 22 | ae3 >>> 10;
      const ae4 = src[44] ^ de2;
      const ao4 = src[45] ^ do2;
      const be4 = ao4 << 31 | ao4 >>> 1;
      const bo4 = ae4 << 30 | ae4 >>> 2;
      dst[10] = be0 ^ ~be1 & be2;
      dst[12] = be1 ^ ~be2 & be3;
      dst[14] = be2 ^ ~be3 & be4;
      dst[16] = be3 ^ ~be4 & be0;
      dst[18] = be4 ^ ~be0 & be1;
      dst[11] = bo0 ^ ~bo1 & bo2;
      dst[13] = bo1 ^ ~bo2 & bo3;
      dst[15] = bo2 ^ ~bo3 & bo4;
      dst[17] = bo3 ^ ~bo4 & bo0;
      dst[19] = bo4 ^ ~bo0 & bo1;
    }
    {
      const ae0 = src[2] ^ de1;
      const ao0 = src[3] ^ do1;
      const be0 = ao0 << 1 | ao0 >>> 31;
      const bo0 = ae0;
      const ae1 = src[14] ^ de2;
      const ao1 = src[15] ^ do2;
      const be1 = ae1 << 3 | ae1 >>> 29;
      const bo1 = ao1 << 3 | ao1 >>> 29;
      const ae2 = src[26] ^ de3;
      const ao2 = src[27] ^ do3;
      const be2 = ao2 << 13 | ao2 >>> 19;
      const bo2 = ae2 << 12 | ae2 >>> 20;
      const ae3 = src[38] ^ de4;
      const ao3 = src[39] ^ do4;
      const be3 = ae3 << 4 | ae3 >>> 28;
      const bo3 = ao3 << 4 | ao3 >>> 28;
      const ae4 = src[40] ^ de0;
      const ao4 = src[41] ^ do0;
      const be4 = ae4 << 9 | ae4 >>> 23;
      const bo4 = ao4 << 9 | ao4 >>> 23;
      dst[20] = be0 ^ ~be1 & be2;
      dst[22] = be1 ^ ~be2 & be3;
      dst[24] = be2 ^ ~be3 & be4;
      dst[26] = be3 ^ ~be4 & be0;
      dst[28] = be4 ^ ~be0 & be1;
      dst[21] = bo0 ^ ~bo1 & bo2;
      dst[23] = bo1 ^ ~bo2 & bo3;
      dst[25] = bo2 ^ ~bo3 & bo4;
      dst[27] = bo3 ^ ~bo4 & bo0;
      dst[29] = bo4 ^ ~bo0 & bo1;
    }
    {
      const ae0 = src[8] ^ de4;
      const ao0 = src[9] ^ do4;
      const be0 = ao0 << 14 | ao0 >>> 18;
      const bo0 = ae0 << 13 | ae0 >>> 19;
      const ae1 = src[10] ^ de0;
      const ao1 = src[11] ^ do0;
      const be1 = ae1 << 18 | ae1 >>> 14;
      const bo1 = ao1 << 18 | ao1 >>> 14;
      const ae2 = src[22] ^ de1;
      const ao2 = src[23] ^ do1;
      const be2 = ae2 << 5 | ae2 >>> 27;
      const bo2 = ao2 << 5 | ao2 >>> 27;
      const ae3 = src[34] ^ de2;
      const ao3 = src[35] ^ do2;
      const be3 = ao3 << 8 | ao3 >>> 24;
      const bo3 = ae3 << 7 | ae3 >>> 25;
      const ae4 = src[46] ^ de3;
      const ao4 = src[47] ^ do3;
      const be4 = ae4 << 28 | ae4 >>> 4;
      const bo4 = ao4 << 28 | ao4 >>> 4;
      dst[30] = be0 ^ ~be1 & be2;
      dst[32] = be1 ^ ~be2 & be3;
      dst[34] = be2 ^ ~be3 & be4;
      dst[36] = be3 ^ ~be4 & be0;
      dst[38] = be4 ^ ~be0 & be1;
      dst[31] = bo0 ^ ~bo1 & bo2;
      dst[33] = bo1 ^ ~bo2 & bo3;
      dst[35] = bo2 ^ ~bo3 & bo4;
      dst[37] = bo3 ^ ~bo4 & bo0;
      dst[39] = bo4 ^ ~bo0 & bo1;
    }
    {
      const ae0 = src[4] ^ de2;
      const ao0 = src[5] ^ do2;
      const be0 = ae0 << 31 | ae0 >>> 1;
      const bo0 = ao0 << 31 | ao0 >>> 1;
      const ae1 = src[16] ^ de3;
      const ao1 = src[17] ^ do3;
      const be1 = ao1 << 28 | ao1 >>> 4;
      const bo1 = ae1 << 27 | ae1 >>> 5;
      const ae2 = src[28] ^ de4;
      const ao2 = src[29] ^ do4;
      const be2 = ao2 << 20 | ao2 >>> 12;
      const bo2 = ae2 << 19 | ae2 >>> 13;
      const ae3 = src[30] ^ de0;
      const ao3 = src[31] ^ do0;
      const be3 = ao3 << 21 | ao3 >>> 11;
      const bo3 = ae3 << 20 | ae3 >>> 12;
      const ae4 = src[42] ^ de1;
      const ao4 = src[43] ^ do1;
      const be4 = ae4 << 1 | ae4 >>> 31;
      const bo4 = ao4 << 1 | ao4 >>> 31;
      dst[40] = be0 ^ ~be1 & be2;
      dst[42] = be1 ^ ~be2 & be3;
      dst[44] = be2 ^ ~be3 & be4;
      dst[46] = be3 ^ ~be4 & be0;
      dst[48] = be4 ^ ~be0 & be1;
      dst[41] = bo0 ^ ~bo1 & bo2;
      dst[43] = bo1 ^ ~bo2 & bo3;
      dst[45] = bo2 ^ ~bo3 & bo4;
      dst[47] = bo3 ^ ~bo4 & bo0;
      dst[49] = bo4 ^ ~bo0 & bo1;
    }
    const previous = src;
    src = dst;
    dst = previous;
  }
}

// src/Hash/keccak-lanes.js
function gather(word) {
  word &= 1431655765;
  word = (word | word >>> 1) & 858993459;
  word = (word | word >>> 2) & 252645135;
  word = (word | word >>> 4) & 16711935;
  return (word | word >>> 8) & 65535;
}
function scatter(word) {
  word &= 65535;
  word = (word | word << 8) & 16711935;
  word = (word | word << 4) & 252645135;
  word = (word | word << 2) & 858993459;
  return (word | word << 1) & 1431655765;
}

// src/Hash/lib/sha3.js
function swapEndian(word) {
  return (word << 8 | word >>> 24) & 16711935 | (word << 24 | word >>> 8) & 4278255360;
}
function absorbLanes(state, view, offset, length) {
  for (let i = 0; i < length; i += 8) {
    const low = view.getUint32(offset + i, true);
    const high = view.getUint32(offset + i + 4, true);
    state[i / 4] ^= gather(low) | gather(high) << 16;
    state[i / 4 + 1] ^= gather(low >>> 1) | gather(high >>> 1) << 16;
  }
}
var SHA3Algo = class extends Hasher {
  constructor(cfg) {
    super({
      outputLength: 512,
      ...cfg
    });
  }
  _doReset() {
    this._state = new Int32Array(50);
    this._scratch = new Int32Array(50);
    this.blockSize = (1600 - 2 * this.cfg.outputLength) / 32;
  }
  _doProcessByteBlocks(bytes, full) {
    const view = new DataView(bytes.buffer, bytes.byteOffset, full);
    const state = this._state;
    for (let offset = 0; offset < full; offset += this.blockSize * 4) {
      absorbLanes(state, view, offset, this.blockSize * 4);
      permute(state, this._scratch);
    }
  }
  _doProcessBlock(M, offset) {
    const state = this._state;
    for (let i = 0; i < this.blockSize; i += 2) {
      const low = swapEndian(M[offset + i]), high = swapEndian(M[offset + i + 1]);
      state[i] ^= gather(low) | gather(high) << 16;
      state[i + 1] ^= gather(low >>> 1) | gather(high >>> 1) << 16;
    }
    permute(state, this._scratch);
  }
  _doFinalize() {
    const data = this._data;
    const dataWords = data.words;
    const nBitsLeft = data.sigBytes * 8;
    const blockSizeBits = this.blockSize * 32;
    dataWords[nBitsLeft >>> 5] |= 1 << 24 - nBitsLeft % 32;
    dataWords[(Math.ceil((nBitsLeft + 1) / blockSizeBits) * blockSizeBits >>> 5) - 1] |= 128;
    data.sigBytes = dataWords.length * 4;
    this._process(false, false);
    const state = this._state;
    const outputLengthBytes = this.cfg.outputLength / 8;
    const outputLengthLanes = outputLengthBytes / 8;
    const hashWords = [];
    for (let i = 0; i < outputLengthLanes; i += 1) {
      const even = state[2 * i], odd = state[2 * i + 1];
      hashWords.push(swapEndian(scatter(even) | scatter(odd) << 1));
      hashWords.push(swapEndian(scatter(even >>> 16) | scatter(odd >>> 16) << 1));
    }
    return new WordArray(hashWords, outputLengthBytes);
  }
  clone() {
    const clone = super.clone.call(this);
    clone._state = this._state.slice(0);
    clone._scratch = new Int32Array(50);
    return clone;
  }
};
var SHA3 = Hasher._createHelper(SHA3Algo);
var HmacSHA3 = Hasher._createHmacHelper(SHA3Algo);

// src/Hash/lib/format-hex.js
var HexFormatter = {
  /**
   * Converts the ciphertext of a cipher params object to a hexadecimally encoded string.
   *
   * @param {CipherParams} cipherParams The cipher params object.
   *
   * @return {string} The hexadecimally encoded string.
   *
   * @static
   *
   * @example
   *
   *     var hexString = CryptoJS.format.Hex.stringify(cipherParams);
   */
  stringify(cipherParams) {
    return cipherParams.toString(Hex_default);
  },
  /**
   * Converts a hexadecimally encoded ciphertext string to a cipher params object.
   *
   * @param {string} input The hexadecimally encoded string.
   *
   * @return {CipherParams} The cipher params object.
   *
   * @static
   *
   * @example
   *
   *     var cipherParams = CryptoJS.format.Hex.parse(hexString);
   */
  parse(input) {
    const ciphertext = Hex_default.parse(input);
    return CipherParams.create({ ciphertext });
  }
};

// src/Hash/lib/index.js
var index_default = {
  lib: {
    Base,
    WordArray,
    BufferedBlockAlgorithm,
    Hasher
  },
  x64: {
    Word: X64Word,
    WordArray: X64WordArray
  },
  enc: {
    Hex: Hex_default,
    Latin1: Latin1_default,
    Utf8: Utf8_default
  },
  algo: {
    HMAC,
    MD5: MD5Algo,
    SHA1: SHA1Algo,
    SHA224: SHA224Algo,
    SHA256: SHA256Algo,
    SHA384: SHA384Algo,
    SHA512: SHA512Algo,
    SHA3: SHA3Algo
  },
  format: {
    Hex: HexFormatter
  },
  MD5,
  HmacMD5,
  SHA1,
  HmacSHA1,
  SHA224,
  HmacSHA224,
  SHA256,
  HmacSHA256,
  SHA384,
  HmacSHA384,
  SHA512,
  HmacSHA512,
  SHA3,
  HmacSHA3
};
