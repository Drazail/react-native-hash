// FIPS 180-4 and RFC 1321 compression on 64-byte blocks.
static u32 rol32(u32 x, unsigned n) { return (x << n) | (x >> (32 - n)); }
static const u32 sha256_k[64] = {
    0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
    0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
    0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
    0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
    0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
    0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
    0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
    0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2,
};
static const u32 md5_k[64] = {
    0xd76aa478, 0xe8c7b756, 0x242070db, 0xc1bdceee, 0xf57c0faf, 0x4787c62a, 0xa8304613, 0xfd469501,
    0x698098d8, 0x8b44f7af, 0xffff5bb1, 0x895cd7be, 0x6b901122, 0xfd987193, 0xa679438e, 0x49b40821,
    0xf61e2562, 0xc040b340, 0x265e5a51, 0xe9b6c7aa, 0xd62f105d, 0x02441453, 0xd8a1e681, 0xe7d3fbc8,
    0x21e1cde6, 0xc33707d6, 0xf4d50d87, 0x455a14ed, 0xa9e3e905, 0xfcefa3f8, 0x676f02d9, 0x8d2a4c8a,
    0xfffa3942, 0x8771f681, 0x6d9d6122, 0xfde5380c, 0xa4beea44, 0x4bdecfa9, 0xf6bb4b60, 0xbebfbc70,
    0x289b7ec6, 0xeaa127fa, 0xd4ef3085, 0x04881d05, 0xd9d4d039, 0xe6db99e5, 0x1fa27cf8, 0xc4ac5665,
    0xf4292244, 0x432aff97, 0xab9423a7, 0xfc93a039, 0x655b59c3, 0x8f0ccc92, 0xffeff47d, 0x85845dd1,
    0x6fa87e4f, 0xfe2ce6e0, 0xa3014314, 0x4e0811a1, 0xf7537e82, 0xbd3af235, 0x2ad7d2bb, 0xeb86d391,
};
static const byte md5_rot[16] = {7, 12, 17, 22, 5, 9, 14, 20, 4, 11, 16, 23, 6, 10, 15, 21};
static void classic_compress(u32 profile, u32 *h, const byte *block) {
  u32 w[80];
  __builtin_memcpy(w, block, 64);
  u32 a = h[0], b = h[1], c = h[2], d = h[3], e = h[4];
  if (profile == MD5) {
    for (unsigned i = 0; i < 64; i++) {
      u32 f, j;
      switch (i / 16) {
      case 0:
        f = (b & c) | (~b & d);
        j = i;
        break;
      case 1:
        f = (d & b) | (~d & c);
        j = (5 * i + 1) % 16;
        break;
      case 2:
        f = b ^ c ^ d;
        j = (3 * i + 5) % 16;
        break;
      default:
        f = c ^ (b | ~d);
        j = (7 * i) % 16;
        break;
      }
      u32 t = b + rol32(a + f + md5_k[i] + w[j], md5_rot[(i / 16) * 4 + i % 4]);
      a = d;
      d = c;
      c = b;
      b = t;
    }
  } else {
    for (int i = 0; i < 16; i++)
      w[i] = __builtin_bswap32(w[i]);
    if (profile == SHA1) {
      static const u32 k[4] = {0x5a827999, 0x6ed9eba1, 0x8f1bbcdc, 0xca62c1d6};
      for (int i = 0; i < 80; i++) {
        if (i >= 16)
          w[i] = rol32(w[i - 3] ^ w[i - 8] ^ w[i - 14] ^ w[i - 16], 1);
        u32 f = i < 20 ? (b & c) | (~b & d) : i >= 40 && i < 60 ? (b & c) | (b & d) | (c & d) : b ^ c ^ d;
        u32 t = rol32(a, 5) + f + e + k[i / 20] + w[i];
        e = d;
        d = c;
        c = rol32(b, 30);
        b = a;
        a = t;
      }
    } else {
      u32 f = h[5], g = h[6], z = h[7];
      for (int i = 0; i < 64; i++) {
        if (i >= 16) {
          u32 x = w[i - 15], y = w[i - 2];
          w[i] = w[i - 16] + (right32(x, 7) ^ right32(x, 18) ^ (x >> 3)) + w[i - 7] +
                 (right32(y, 17) ^ right32(y, 19) ^ (y >> 10));
        }
        u32 t =
            z + (right32(e, 6) ^ right32(e, 11) ^ right32(e, 25)) + ((e & f) ^ (~e & g)) + sha256_k[i] + w[i];
        u32 u = (right32(a, 2) ^ right32(a, 13) ^ right32(a, 22)) + ((a & b) ^ (a & c) ^ (b & c));
        z = g;
        g = f;
        f = e;
        e = d + t;
        d = c;
        c = b;
        b = a;
        a = t + u;
      }
      h[5] += f;
      h[6] += g;
      h[7] += z;
    }
    h[4] += e;
  }
  h[0] += a;
  h[1] += b;
  h[2] += c;
  h[3] += d;
}
