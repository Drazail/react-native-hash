#import <Foundation/Foundation.h>

// A single incremental operation, owned by the file reader or URL delegate.
@interface RNHDigest : NSObject
- (instancetype)initWithProfile:(NSString *)profile length:(int64_t)length key:(NSData *)key;
- (BOOL)update:(const void *)bytes count:(size_t)count;
- (NSString *)finish;
@end
