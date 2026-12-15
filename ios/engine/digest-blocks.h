static const u32 iv32[8] = {0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a,
                            0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19};
static const u64 iv64[8] = {0x6a09e667f3bcc908ULL, 0xbb67ae8584caa73bULL, 0x3c6ef372fe94f82bULL,
                            0xa54ff53a5f1d36f1ULL, 0x510e527fade682d1ULL, 0x9b05688c2b3e6c1fULL,
                            0x1f83d9abfb41bd6bULL, 0x5be0cd19137e2179ULL};
static const byte sigma[10][16] = {{0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15},
                                   {14, 10, 4, 8, 9, 15, 13, 6, 1, 12, 0, 2, 11, 7, 5, 3},
                                   {11, 8, 12, 0, 5, 2, 15, 13, 10, 14, 3, 6, 7, 1, 9, 4},
                                   {7, 9, 3, 1, 13, 12, 11, 14, 2, 6, 5, 10, 4, 0, 15, 8},
                                   {9, 0, 5, 7, 2, 4, 10, 15, 14, 1, 11, 12, 6, 8, 3, 13},
                                   {2, 12, 6, 10, 0, 11, 8, 3, 4, 13, 7, 5, 15, 14, 1, 9},
                                   {12, 5, 1, 15, 14, 13, 4, 10, 0, 7, 6, 3, 9, 2, 8, 11},
                                   {13, 11, 7, 14, 12, 1, 3, 9, 5, 0, 15, 4, 8, 6, 2, 10},
                                   {6, 15, 14, 9, 11, 3, 0, 8, 12, 2, 13, 7, 1, 4, 10, 5},
                                   {10, 2, 8, 4, 7, 6, 1, 5, 15, 11, 9, 14, 3, 12, 13, 0}};
static const byte b3order[7][16] = {
    {0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15},
    {2, 6, 3, 10, 7, 0, 4, 13, 1, 11, 12, 5, 9, 14, 15, 8},
    {3, 4, 10, 12, 13, 2, 7, 14, 6, 5, 9, 0, 11, 15, 8, 1},
    {10, 7, 12, 9, 14, 3, 13, 15, 4, 0, 11, 2, 5, 8, 1, 6},
    {12, 13, 9, 11, 15, 10, 14, 8, 7, 2, 5, 3, 0, 1, 6, 4},
    {9, 14, 11, 5, 8, 12, 15, 1, 13, 3, 0, 10, 2, 6, 4, 7},
    {11, 15, 5, 0, 1, 9, 8, 6, 14, 10, 2, 12, 3, 4, 7, 13},
};
static u32 right32(u32 x, unsigned n) { return (x >> n) | (x << (32 - n)); }
static u64 right64(u64 x, unsigned n) { return (x >> n) | (x << (64 - n)); }

#define MIX_FN(name, T, rotate, r1, r2, r3, r4)                                                              \
  static inline void name(T *v, int a, int b, int c, int d, T x, T y) {                                      \
    v[a] += v[b] + x;                                                                                        \
    v[d] = rotate(v[d] ^ v[a], r1);                                                                          \
    v[c] += v[d];                                                                                            \
    v[b] = rotate(v[b] ^ v[c], r2);                                                                          \
    v[a] += v[b] + y;                                                                                        \
    v[d] = rotate(v[d] ^ v[a], r3);                                                                          \
    v[c] += v[d];                                                                                            \
    v[b] = rotate(v[b] ^ v[c], r4);                                                                          \
  }
MIX_FN(mix32, u32, right32, 16, 12, 8, 7)
MIX_FN(mix64, u64, right64, 32, 24, 16, 63)

#define ROUND(g, v, m, s)                                                                                    \
  do {                                                                                                       \
    g(v, 0, 4, 8, 12, m[s[0]], m[s[1]]);                                                                     \
    g(v, 1, 5, 9, 13, m[s[2]], m[s[3]]);                                                                     \
    g(v, 2, 6, 10, 14, m[s[4]], m[s[5]]);                                                                    \
    g(v, 3, 7, 11, 15, m[s[6]], m[s[7]]);                                                                    \
    g(v, 0, 5, 10, 15, m[s[8]], m[s[9]]);                                                                    \
    g(v, 1, 6, 11, 12, m[s[10]], m[s[11]]);                                                                  \
    g(v, 2, 7, 8, 13, m[s[12]], m[s[13]]);                                                                   \
    g(v, 3, 4, 9, 14, m[s[14]], m[s[15]]);                                                                   \
  } while (0)

static void blake2s(u32 *h, const byte *block, u64 count, int last) {
  u32 m[16], v[16];
  __builtin_memcpy(m, block, 64);
  __builtin_memcpy(v, h, 32);
  __builtin_memcpy(v + 8, iv32, 32);
  v[12] ^= (u32)count;
  v[13] ^= (u32)(count >> 32);
  if (last)
    v[14] = ~v[14];
  for (int r = 0; r < 10; r++)
    ROUND(mix32, v, m, sigma[r]);
  for (int i = 0; i < 8; i++)
    h[i] ^= v[i] ^ v[i + 8];
}
static void blake2b(u64 *h, const byte *block, u64 count, int last) {
  u64 m[16], v[16];
  __builtin_memcpy(m, block, 128);
  __builtin_memcpy(v, h, 64);
  __builtin_memcpy(v + 8, iv64, 64);
  v[12] ^= count;
  if (last)
    v[14] = ~v[14];
  for (int r = 0; r < 12; r++)
    ROUND(mix64, v, m, sigma[r % 10]);
  for (int i = 0; i < 8; i++)
    h[i] ^= v[i] ^ v[i + 8];
}

typedef struct {
  u32 cv[8], words[16], length, flags;
} b3node;
static void b3compress(const b3node *node, u64 counter, u32 out[16]) {
  u32 v[16];
  __builtin_memcpy(v, node->cv, 32);
  __builtin_memcpy(v + 8, iv32, 16);
  v[12] = (u32)counter;
  v[13] = (u32)(counter >> 32);
  v[14] = node->length;
  v[15] = node->flags;
  for (int r = 0; r < 7; r++)
    ROUND(mix32, v, node->words, b3order[r]);
  for (int i = 0; i < 8; i++) {
    out[i] = v[i] ^ v[i + 8];
    out[i + 8] = v[i + 8] ^ node->cv[i];
  }
}

static const byte word_order[2][80] = {
    {0,  1, 2,  3,  4, 5,  6,  7,  8, 9, 10, 11, 12, 13, 14, 15, 7, 4,  13, 1, 10, 6, 15, 3,  12, 0, 9,
     5,  2, 14, 11, 8, 3,  10, 14, 4, 9, 15, 8,  1,  2,  7,  0,  6, 13, 11, 5, 12, 1, 9,  11, 10, 0, 8,
     12, 4, 13, 3,  7, 15, 14, 5,  6, 2, 4,  0,  5,  9,  7,  12, 2, 10, 14, 1, 3,  8, 11, 6,  15, 13},
    {5,  14, 7, 0,  9, 2,  11, 4, 13, 6,  15, 8,  1,  10, 3, 12, 6, 11, 3, 7, 0,  13, 5, 10, 14, 15, 8,
     12, 4,  9, 1,  2, 15, 5,  1, 3,  7,  14, 6,  9,  11, 8, 12, 2, 10, 0, 4, 13, 8,  6, 4,  1,  3,  11,
     15, 0,  5, 12, 2, 13, 9,  7, 10, 14, 12, 15, 10, 4,  1, 5,  8, 7,  6, 2, 13, 14, 0, 3,  9,  11}};
static const byte rotations[2][80] = {
    {11, 14, 15, 12, 5,  8,  7,  9, 11, 13, 14, 15, 6,  7,  9, 8,  7,  6,  8,  13, 11, 9,  7,  15, 7,  12, 15,
     9,  11, 7,  13, 12, 11, 13, 6, 7,  14, 9,  13, 15, 14, 8, 13, 6,  5,  12, 7,  5,  11, 12, 14, 15, 14, 15,
     9,  8,  9,  14, 5,  6,  8,  6, 5,  12, 9,  15, 5,  11, 6, 8,  13, 12, 5,  12, 13, 14, 11, 8,  5,  6},
    {8, 9,  9,  11, 13, 15, 15, 5,  7,  7, 8, 11, 14, 14, 12, 6, 9,  13, 15, 7,  12, 8,  9,  11, 7,  7,  12,
     7, 6,  15, 13, 11, 9,  7,  15, 11, 8, 6, 6,  14, 12, 13, 5, 14, 13, 13, 7,  5,  15, 5,  8,  11, 14, 14,
     6, 14, 6,  9,  12, 9,  12, 5,  15, 8, 8, 5,  12, 9,  12, 5, 14, 6,  8,  13, 6,  5,  15, 13, 11, 11}};
static const u32 round_k[2][5] = {{0, 0x5a827999, 0x6ed9eba1, 0x8f1bbcdc, 0xa953fd4e},
                                  {0x50a28be6, 0x5c4dd124, 0x6d703ef3, 0x7a6d76e9, 0}};
static u32 boolean_f(unsigned k, u32 b, u32 c, u32 d) {
  switch (k) {
  case 0:
    return b ^ c ^ d;
  case 1:
    return (b & c) | (~b & d);
  case 2:
    return (b | ~c) ^ d;
  case 3:
    return (b & d) | (c & ~d);
  default:
    return b ^ (c | ~d);
  }
}
static void ripemd(u32 *h, const byte *block) {
  u32 words[16], line[2][5];
  __builtin_memcpy(words, block, 64);
  for (int side = 0; side < 2; side++) {
    u32 a = h[0], b = h[1], c = h[2], d = h[3], e = h[4];
    for (unsigned j = 0; j < 80; j++) {
      unsigned k = j / 16;
      u32 sum = a + boolean_f(side ? 4 - k : k, b, c, d) + words[word_order[side][j]] + round_k[side][k];
      u32 next = right32(sum, 32 - rotations[side][j]) + e;
      a = e;
      e = d;
      d = right32(c, 22);
      c = b;
      b = next;
    }
    line[side][0] = a;
    line[side][1] = b;
    line[side][2] = c;
    line[side][3] = d;
    line[side][4] = e;
  }
  u32 next[5];
  for (int i = 0; i < 5; i++)
    next[i] = h[(i + 1) % 5] + line[0][(i + 2) % 5] + line[1][(i + 3) % 5];
  __builtin_memcpy(h, next, sizeof(next));
}

typedef struct {
  u32 profile, width, used, depth, out_length, finalized;
  u64 processed, out_block;
  u32 h[8], stack[54][8];
  u64 large[8];
  byte tail[128];
  b3node root;
} digest_state;
#include "classic32.h"

#ifdef DIGEST_PROFILE
#define ACTIVE_PROFILE DIGEST_PROFILE
#else
#define ACTIVE_PROFILE ctx->profile
#endif

static void classic_block(digest_state *ctx, const byte *p) {
  if (ACTIVE_PROFILE == RIPEMD160)
    ripemd(ctx->h, p);
  else
    classic_compress(ACTIVE_PROFILE, ctx->h, p);
}

static void digest_begin(digest_state *ctx, u32 profile, u32 out_length) {
#ifdef DIGEST_PROFILE
  if (profile != DIGEST_PROFILE) __builtin_trap();
  profile = DIGEST_PROFILE;
#endif
  if (profile < RIPEMD160 || profile > SHA256)
    __builtin_trap();
  static const byte sizes[4] = {16, 20, 28, 32};
  if (profile >= MD5 && out_length != sizes[profile - MD5])
    __builtin_trap();
  if ((profile == RIPEMD160 && out_length != 20) ||
      (profile == BLAKE2S && (!out_length || out_length > 32)) ||
      (profile == BLAKE2B && (!out_length || out_length > 64)))
    __builtin_trap();
  memset(ctx, 0, sizeof(*ctx));
  ctx->profile = profile;
  ctx->out_length = out_length;
  ctx->width = profile == BLAKE2B ? 128 : 64;
  __builtin_memcpy(ctx->h, iv32, 32);
  if (profile == RIPEMD160 || profile == MD5 || profile == SHA1) {
    const u32 iv[5] = {0x67452301, 0xefcdab89, 0x98badcfe, 0x10325476, 0xc3d2e1f0};
    __builtin_memcpy(ctx->h, iv, 20);
  } else if (profile == SHA224) {
    const u32 iv[8] = {0xc1059ed8, 0x367cd507, 0x3070dd17, 0xf70e5939,
                       0xffc00b31, 0x68581511, 0x64f98fa7, 0xbefa4fa4};
    __builtin_memcpy(ctx->h, iv, 32);
  } else if (profile == BLAKE2S)
    ctx->h[0] ^= 0x01010000 | out_length;
  else if (profile == BLAKE2B) {
    __builtin_memcpy(ctx->large, iv64, 64);
    ctx->large[0] ^= 0x01010000 | out_length;
  }
}
static void parent_node(b3node *node, const u32 *left, const u32 *right) {
  __builtin_memcpy(node->cv, iv32, 32);
  __builtin_memcpy(node->words, left, 32);
  __builtin_memcpy(node->words + 8, right, 32);
  node->length = 64;
  node->flags = PARENT;
}
static void chunk_node(digest_state *ctx, b3node *node, const byte *p, unsigned length, int end) {
  __builtin_memcpy(node->cv, ctx->h, 32);
  __builtin_memcpy(node->words, p, 64);
  node->length = length;
  node->flags = ((ctx->processed % 1024) == 0 ? CHUNK_START : 0) | (end ? CHUNK_END : 0);
}
static void compress_full(digest_state *ctx, const byte *block) {
  if (ACTIVE_PROFILE == BLAKE3) {
    u64 chunk = ctx->processed / 1024;
    int end = ctx->processed % 1024 == 960;
    b3node node;
    u32 out[16];
    chunk_node(ctx, &node, block, 64, end);
    b3compress(&node, chunk, out);
    if (end) {
      for (u64 n = chunk + 1; (n & 1) == 0; n >>= 1) {
        parent_node(&node, ctx->stack[--ctx->depth], out);
        b3compress(&node, 0, out);
      }
      __builtin_memcpy(ctx->stack[ctx->depth++], out, 32);
      __builtin_memcpy(ctx->h, iv32, 32);
    } else
      __builtin_memcpy(ctx->h, out, 32);
  } else if (ACTIVE_PROFILE == RIPEMD160 || ACTIVE_PROFILE >= MD5)
    classic_block(ctx, block);
  else if (ACTIVE_PROFILE == BLAKE2S)
    blake2s(ctx->h, block, ctx->processed + 64, 0);
  else
    blake2b(ctx->large, block, ctx->processed + 128, 0);
  ctx->processed += ctx->width;
}
static void digest_update(digest_state *ctx, const byte *p, u32 n) {
  if (n > CAPACITY || !ctx->width || ctx->finalized || UINT64_MAX - ctx->processed - ctx->used < n)
    __builtin_trap();
  if (ctx->used && n) {
    u32 take = ctx->width - ctx->used;
    if (take > n)
      take = n;
    memcpy(ctx->tail + ctx->used, p, take);
    ctx->used += take;
    p += take;
    n -= take;
    if (n) {
      compress_full(ctx, ctx->tail);
      ctx->used = 0;
    }
  }
  while (n > ctx->width) {
    compress_full(ctx, p);
    n -= ctx->width;
    p += ctx->width;
  }
  if (n) {
    memcpy(ctx->tail, p, n);
    ctx->used = n;
  }
}
static void digest_finish(digest_state *ctx) {
  if (!ctx->width || ctx->finalized)
    __builtin_trap();
  ctx->finalized = 1;
  u64 count = ctx->processed + ctx->used;
  memset(ctx->tail + ctx->used, 0, ctx->width - ctx->used);
  if (ACTIVE_PROFILE == RIPEMD160 || ACTIVE_PROFILE >= MD5) {
    if (ctx->used == 64) {
      classic_block(ctx, ctx->tail);
      ctx->used = 0;
      memset(ctx->tail, 0, 64);
    }
    ctx->tail[ctx->used] = 128;
    if (ctx->used >= 56) {
      classic_block(ctx, ctx->tail);
      memset(ctx->tail, 0, 64);
    }
    u64 length = count * 8;
    if (ACTIVE_PROFILE >= SHA1)
      length = __builtin_bswap64(length);
    __builtin_memcpy(ctx->tail + 56, &length, 8);
    classic_block(ctx, ctx->tail);
    if (ACTIVE_PROFILE >= SHA1)
      for (int i = 0; i < 8; i++)
        ctx->h[i] = __builtin_bswap32(ctx->h[i]);
  } else if (ACTIVE_PROFILE == BLAKE2S)
    blake2s(ctx->h, ctx->tail, count, 1);
  else if (ACTIVE_PROFILE == BLAKE2B)
    blake2b(ctx->large, ctx->tail, count, 1);
  else {
    u64 counter = ctx->processed / 1024;
    u32 out[16];
    chunk_node(ctx, &ctx->root, ctx->tail, ctx->used, 1);
    while (ctx->depth) {
      b3compress(&ctx->root, counter, out);
      parent_node(&ctx->root, ctx->stack[--ctx->depth], out);
      counter = 0;
    }
    ctx->root.flags |= ROOT;
  }
}
static void digest_read(digest_state *ctx, byte *transfer, u32 n) {
  if (!ctx->finalized || n > CAPACITY || n > ctx->out_length)
    __builtin_trap();
  if (ACTIVE_PROFILE == BLAKE3) {
    if (n < ctx->out_length && n % 64)
      __builtin_trap();
    for (u32 i = 0; i < n; i += 64) {
      u32 out[16];
      b3compress(&ctx->root, ctx->out_block++, out);
      memcpy(transfer + i, out, n - i < 64 ? n - i : 64);
    }
  } else {
    if (n != ctx->out_length)
      __builtin_trap();
    memcpy(transfer, ACTIVE_PROFILE == BLAKE2B ? (const void *)ctx->large : (const void *)ctx->h, n);
  }
  ctx->out_length -= n;
}
