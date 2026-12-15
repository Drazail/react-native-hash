#import "RNHDigest.h"
#include <string.h>
#import <CommonCrypto/CommonDigest.h>
#import <CommonCrypto/CommonHMAC.h>
#import "engine/react_hash.h"

// Legacy selectors remain supported by the public API.
#pragma clang diagnostic push
#pragma clang diagnostic ignored "-Wdeprecated-declarations"
typedef union {
    CC_MD5_CTX md5;
    CC_SHA1_CTX sha1;
    CC_SHA256_CTX sha256;
    CC_SHA512_CTX sha512;
    CCHmacContext mac;
} DigestContext;

#define HOST_DIGEST(NAME, FIELD) \
    static void init##NAME(DigestContext *ctx) { CC_##NAME##_Init(&ctx->FIELD); } \
    static void update##NAME(DigestContext *ctx, const void *bytes, CC_LONG n) { CC_##NAME##_Update(&ctx->FIELD, bytes, n); } \
    static void final##NAME(DigestContext *ctx, void *out) { CC_##NAME##_Final(out, &ctx->FIELD); }

HOST_DIGEST(MD5, md5)
HOST_DIGEST(SHA1, sha1)
HOST_DIGEST(SHA224, sha256)
HOST_DIGEST(SHA256, sha256)
HOST_DIGEST(SHA384, sha512)
HOST_DIGEST(SHA512, sha512)

typedef struct {
    const char *digest, *mac;
    CCHmacAlgorithm algorithm;
    size_t length;
    void (*init)(DigestContext *);
    void (*update)(DigestContext *, const void *, CC_LONG);
    void (*finish)(DigestContext *, void *);
} HostProfile;

#define PROFILE(LABEL, NAME) {LABEL, "Hmac" #NAME, kCCHmacAlg##NAME, CC_##NAME##_DIGEST_LENGTH, init##NAME, update##NAME, final##NAME}
static const HostProfile profiles[] = {
    PROFILE("MD5", MD5), PROFILE("SHA-1", SHA1), PROFILE("SHA-224", SHA224),
    PROFILE("SHA-256", SHA256), PROFILE("SHA-384", SHA384), PROFILE("SHA-512", SHA512)
};

extern void *rnh_sha3_create(const char *name);
@protocol RNHSHA3Updates
- (void)absorb:(NSData *)bytes;
- (NSData *)result;
@end

@implementation RNHDigest {
    id<RNHSHA3Updates> _sha3;
    DigestContext _ctx;
    const HostProfile *_host;
    BOOL _keyed;
    rh_stream *_portable;
    size_t _length;
}
- (instancetype)initWithProfile:(NSString *)profile length:(int64_t)length key:(NSData *)key {
    if (!(self = [super init])) return nil;
    uint8_t empty = 0;
    const void *keyBytes = key.length ? key.bytes : &empty;
    const char *name = profile.UTF8String;
    if (!name || strlen(name) != [profile lengthOfBytesUsingEncoding:NSUTF8StringEncoding]) return nil;
    if (length == -1) {
        for (size_t i = 0; i < sizeof(profiles)/sizeof(profiles[0]); ++i) {
            const HostProfile *candidate = &profiles[i];
            if (strcmp(name, key ? candidate->mac : candidate->digest)) continue;
            _host = candidate;
            _length = candidate->length;
            _keyed = key != nil;
            if (_keyed) CCHmacInit(&_ctx.mac, candidate->algorithm, keyBytes, key.length);
            else candidate->init(&_ctx);
            return self;
        }
    }
    if (length == -1 && !key && !strncmp(name, "SHA3-", 5)) {
        _sha3 = CFBridgingRelease(rnh_sha3_create(name));
        if (_sha3) {
            _length = (size_t)atoi(name+5)/8;
            return self;
        }
    }
    _portable = rh_open(name, length, key ? keyBytes : NULL, key.length);
    if (!_portable || rh_length(_portable) > INT32_MAX/2) return nil;
    _length = rh_length(_portable);
    return self;
}
- (BOOL)update:(const void *)bytes count:(size_t)count {
    if (_sha3) {
        [_sha3 absorb:[NSData dataWithBytesNoCopy:(void *)bytes length:count freeWhenDone:NO]];
        return YES;
    }
    if (_portable) return rh_update(_portable, bytes, count);
    if (_keyed) CCHmacUpdate(&_ctx.mac, bytes, count);
    else {
        const uint8_t *cursor = bytes;
        while (count) {
            CC_LONG n = (CC_LONG)MIN(count, UINT32_MAX);
            _host->update(&_ctx, cursor, n);
            cursor += n;
            count -= n;
        }
    }
    return YES;
}
- (NSString *)finish {
    NSMutableData *digest = [NSMutableData dataWithLength:_length];
    if (_sha3) [digest setData:[_sha3 result]];
    else if (_portable) {
        if (!rh_finish(_portable, digest.mutableBytes, _length)) return nil;
    } else if (_keyed) CCHmacFinal(&_ctx.mac, digest.mutableBytes);
    else _host->finish(&_ctx, digest.mutableBytes);
    static const char hex[] = "0123456789abcdef";
    NSMutableData *text = [NSMutableData dataWithLength:_length * 2];
    char *dst = text.mutableBytes;
    const uint8_t *bytes = digest.bytes;
    for (size_t i = 0; i < _length; ++i) {
        dst[2*i] = hex[bytes[i] >> 4];
        dst[2*i+1] = hex[bytes[i] & 15];
    }
    return [[NSString alloc] initWithData:text encoding:NSASCIIStringEncoding];
}
- (void)dealloc {
    rh_close(_portable);
    memset_s(&_ctx, sizeof(_ctx), 0, sizeof(_ctx));
}
@end
#pragma clang diagnostic pop
