#include <jni.h>
#include <stdint.h>
#include "react_hash.h"
#define METHOD(name) Java_com_drazail_RNHash_FileDigest_##name
JNIEXPORT jlong JNICALL METHOD(open)(JNIEnv *env,jclass c,jstring name,jlong length,jbyteArray key) {
  (void)c;
  const char *profile=(*env)->GetStringUTFChars(env,name,NULL);
  if (!profile) return 0;
  jsize n=key ? (*env)->GetArrayLength(env,key) : 0;
  jbyte *k=n ? (*env)->GetByteArrayElements(env,key,NULL) : NULL;
  const uint8_t empty=0;
  rh_stream *s=NULL;
  if (!n || k) s=rh_open(profile,length,key ? (n ? (uint8_t *)k : &empty) : NULL,n);
  if (k) (*env)->ReleaseByteArrayElements(env,key,k,JNI_ABORT);
  (*env)->ReleaseStringUTFChars(env,name,profile);
  return (jlong)(intptr_t)s;
}
JNIEXPORT jboolean JNICALL METHOD(update)(JNIEnv *env,jclass c,jlong h,jbyteArray bytes,jint n) {
  (void)c;
  if (n<0 || n>(*env)->GetArrayLength(env,bytes)) return JNI_FALSE;
  void *p=(*env)->GetPrimitiveArrayCritical(env,bytes,NULL);
  if (!p) return JNI_FALSE;
  int ok=rh_update((rh_stream *)(intptr_t)h,p,n);
  (*env)->ReleasePrimitiveArrayCritical(env,bytes,p,JNI_ABORT);
  return ok;
}
JNIEXPORT jbyteArray JNICALL METHOD(finish)(JNIEnv *env,jclass c,jlong h) {
  (void)c;
  rh_stream *s=(rh_stream *)(intptr_t)h;
  size_t n=rh_length(s);
  if (n>INT32_MAX/2) return NULL;
  jbyteArray bytes=(*env)->NewByteArray(env,(jsize)n);
  if (!bytes || !n) return bytes;
  jbyte *p=(*env)->GetByteArrayElements(env,bytes,NULL);
  if (!p) return NULL;
  int ok=rh_finish(s,(uint8_t *)p,n);
  (*env)->ReleaseByteArrayElements(env,bytes,p,0);
  return ok ? bytes : NULL;
}
JNIEXPORT void JNICALL METHOD(close)(JNIEnv *env,jclass c,jlong h) {
  (void)env; (void)c;
  rh_close((rh_stream *)(intptr_t)h);
}
