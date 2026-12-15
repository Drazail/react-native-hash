#ifndef REACT_HASH_STREAM_H
#define REACT_HASH_STREAM_H
#include <stdint.h>
#include <stddef.h>
#ifdef __cplusplus
extern "C" {
#endif
typedef struct rh_stream rh_stream;
/* -1 selects the default length. HMAC names require an explicit key (possibly empty). */
rh_stream *rh_open(const char *algorithm, int64_t length, const uint8_t *key, size_t key_size);
size_t rh_length(const rh_stream *s);
int rh_update(rh_stream *s, const void *data, size_t length);
int rh_finish(rh_stream *s, uint8_t *out, size_t length);
void rh_close(rh_stream *s);
#ifdef __cplusplus
}
#endif
#endif
