/* Incremental digest ABI for little-endian Android and Apple targets. */
#include "react_hash.h"
#include <stdlib.h>
#include <string.h>
typedef uint8_t byte;
typedef uint32_t u32;
typedef uint64_t u64;
enum {RIPEMD160=1, BLAKE2S, BLAKE2B, BLAKE3, MD5, SHA1, SHA224, SHA256, WIDE, SPONGE};
enum {CHUNK_START=1, CHUNK_END=2, PARENT=4, ROOT=8, CAPACITY=65536};
#include "digest-blocks.h"
#include "wide-blocks.h"

typedef struct {
  const char *name, *mac;
  unsigned id, size, width, suffix;
} profile;
static const profile profiles[] = {
  {"MD5","HmacMD5",MD5,16,64,0}, {"SHA-1","HmacSHA1",SHA1,20,64,0},
  {"SHA-224","HmacSHA224",SHA224,28,64,0}, {"SHA-256","HmacSHA256",SHA256,32,64,0},
  {"SHA-384","HmacSHA384",WIDE,48,128,0}, {"SHA-512","HmacSHA512",WIDE,64,128,0},
  {"SHA-512/224",NULL,WIDE,28,128,0}, {"SHA-512/256",NULL,WIDE,32,128,0},
  {"keccak","HmacSHA3",SPONGE,64,72,1}, {"SHA3-224",NULL,SPONGE,28,144,6},
  {"SHA3-256","HMAC-SHA3-256",SPONGE,32,136,6}, {"SHA3-384",NULL,SPONGE,48,104,6},
  {"SHA3-512","HMAC-SHA3-512",SPONGE,64,72,6}, {"SHAKE128",NULL,SPONGE,0,168,31},
  {"SHAKE256",NULL,SPONGE,0,136,31}, {"RIPEMD-160","HmacRIPEMD160",RIPEMD160,20,64,0},
  {"BLAKE2s",NULL,BLAKE2S,32,64,0}, {"BLAKE2b",NULL,BLAKE2B,64,128,0},
  {"BLAKE3",NULL,BLAKE3,32,64,0}
};
struct rh_stream {
  const profile *p;
  size_t size, used;
  uint64_t total;
  int finished, mac;
  union { digest_state digest; u64 lanes[25]; } state;
  byte tail[168], outer[168];
};
static void wipe(void *p, size_t n) {
  volatile byte *v = p;
  while (n--) *v++ = 0;
}
static void reset_hash(rh_stream *s) {
  s->used = 0;
  s->total = 0;
  if (s->p->id < WIDE) digest_begin(&s->state.digest,s->p->id,(u32)s->size);
  else {
    memset(s->state.lanes,0,sizeof(s->state.lanes));
    if (s->p->id == WIDE) {
      const u64 *iv = s->size == 28 ? initial224 : s->size == 32 ? initial256 :
                      s->size == 48 ? initial384 : initial;
      memcpy(s->state.lanes,iv,64);
    }
  }
}
static void block(rh_stream *s, const byte *p) {
  if (s->p->id == WIDE) sha512(s->state.lanes,p);
  else keccak(s->state.lanes,p,s->p->width);
}
int rh_update(rh_stream *s, const void *input, size_t n) {
  if (!s || s->finished || (!input && n) || UINT64_MAX - s->total < n) return 0;
  s->total += n;
  const byte *p = input;
  while (n) {
    size_t take;
    if (s->p->id < WIDE) {
      take = n > CAPACITY ? CAPACITY : n;
      digest_update(&s->state.digest,p,(u32)take);
    } else if (!s->used && n >= s->p->width) {
      take = s->p->width;
      block(s,p);
    } else {
      take = s->p->width - s->used;
      if (take > n) take = n;
      memcpy(s->tail+s->used,p,take);
      s->used += take;
      if (s->used == s->p->width) { block(s,s->tail); s->used=0; }
    }
    n -= take;
    p += take;
  }
  return 1;
}
static void end_hash(rh_stream *s, byte *out) {
  size_t width = s->p->width;
  if (s->p->id < WIDE) {
    digest_finish(&s->state.digest);
    for (size_t i=0; i<s->size;) {
      size_t n = s->size-i > CAPACITY ? CAPACITY : s->size-i;
      digest_read(&s->state.digest,out+i,(u32)n);
      i += n;
    }
  } else if (s->p->id == WIDE) {
    memset(s->tail+s->used,0,width-s->used);
    s->tail[s->used]=0x80;
    if (s->used >= 112) { block(s,s->tail); memset(s->tail,0,width); }
    uint64_t hi=__builtin_bswap64(s->total>>61), lo=__builtin_bswap64(s->total<<3);
    memcpy(s->tail+112,&hi,8);
    memcpy(s->tail+120,&lo,8);
    block(s,s->tail);
    for (size_t i=0; i<s->size; ++i) out[i]=(byte)(s->state.lanes[i/8] >> (56-8*(i%8)));
  } else {
    memset(s->tail+s->used,0,width-s->used);
    s->tail[s->used]=s->p->suffix;
    s->tail[width-1]|=0x80;
    block(s,s->tail);
    for (size_t i=0;i<s->size;) {
      size_t n = s->size-i < width ? s->size-i : width;
      memcpy(out+i,s->state.lanes,n);
      i+=n;
      if (i<s->size) keccak_f(s->state.lanes);
    }
  }
}
rh_stream *rh_open(const char *name,int64_t length,const byte *key,size_t key_size) {
  if (!name || length < -1 || length > UINT32_MAX || (!key && key_size)) return NULL;
  for (size_t i=0;i<sizeof(profiles)/sizeof(*profiles);++i) {
    const profile *p=&profiles[i];
    const char *candidate=key ? p->mac : p->name;
    if (!candidate || strcmp(name,candidate)) continue;
    if (p->suffix==31 && length<0) return NULL;
    if (length>=0 && p->id!=BLAKE3 && p->suffix!=31 &&
        !((p->id==BLAKE2S || p->id==BLAKE2B) && length>0 && length<=p->size)) return NULL;
    rh_stream *s=calloc(1,sizeof(*s));
    if (!s) return NULL;
    s->p=p;
    s->size=length<0 ? p->size : (size_t)length;
    reset_hash(s);
    if (key) {
      s->mac=1;
      if (key_size>p->width) {
        rh_update(s,key,key_size);
        end_hash(s,s->outer);
        reset_hash(s);
      } else memcpy(s->outer,key,key_size);
      for (size_t j=0;j<p->width;++j) s->outer[j]^=0x36;
      rh_update(s,s->outer,p->width);
      for (size_t j=0;j<p->width;++j) s->outer[j]^=0x36^0x5c;
    }
    return s;
  }
  return NULL;
}
size_t rh_length(const rh_stream *s) { return s->size; }
int rh_finish(rh_stream *s,byte *out,size_t length) {
  if (!s || s->finished || length!=s->size || (!out && length)) return 0;
  end_hash(s,out);
  if (s->mac) {
    reset_hash(s);
    rh_update(s,s->outer,s->p->width);
    rh_update(s,out,length);
    end_hash(s,out);
  }
  s->finished=1;
  return 1;
}
void rh_close(rh_stream *s) {
  if (s) { wipe(s,sizeof(*s)); free(s); }
}
