static u64 left(u64 n, unsigned b) { return (n << b) | (n >> ((64 - b) & 63)); }
static const u64 iota[24] = {
    0x0000000000000001ULL, 0x0000000000008082ULL, 0x800000000000808aULL, 0x8000000080008000ULL,
    0x000000000000808bULL, 0x0000000080000001ULL, 0x8000000080008081ULL, 0x8000000000008009ULL,
    0x000000000000008aULL, 0x0000000000000088ULL, 0x0000000080008009ULL, 0x000000008000000aULL,
    0x000000008000808bULL, 0x800000000000008bULL, 0x8000000000008089ULL, 0x8000000000008003ULL,
    0x8000000000008002ULL, 0x8000000000000080ULL, 0x000000000000800aULL, 0x800000008000000aULL,
    0x8000000080008081ULL, 0x8000000000008080ULL, 0x0000000080000001ULL, 0x8000000080008008ULL,
};
static const byte rho[25] = {0,  1,  62, 28, 27, 36, 44, 6,  55, 20, 3,  10, 43,
                             25, 39, 41, 45, 15, 21, 8,  18, 2,  61, 56, 14};
static void keccak_f(u64 state[25]) {
  for (int round = 0; round < 24; round++) {
    u64 parity[5], lanes[25];
    for (int x = 0; x < 5; x++)
      parity[x] = state[x] ^ state[x + 5] ^ state[x + 10] ^ state[x + 15] ^ state[x + 20];
#pragma clang loop unroll(full)
    for (int y = 0; y < 5; y++) {
#pragma clang loop unroll(full)
      for (int x = 0; x < 5; x++) {
        int i = x + 5 * y;
        u64 theta = state[i] ^ parity[(x + 4) % 5] ^ left(parity[(x + 1) % 5], 1);
        lanes[y + 5 * ((2 * x + 3 * y) % 5)] = left(theta, rho[i]);
      }
    }
    for (int y = 0; y < 25; y += 5)
      for (int x = 0; x < 5; x++)
        state[y + x] = lanes[y + x] ^ (~lanes[y + (x + 1) % 5] & lanes[y + (x + 2) % 5]);
    state[0] ^= iota[round];
  }
}
