#import "RnHash.h"
#import <Security/SecRandom.h>
#import <math.h>
#import "RNHDigest.h"
#import <CommonCrypto/CommonCryptoError.h>
#import <CommonCrypto/CommonKeyDerivation.h>
#import <CommonCrypto/CommonHMAC.h>

extern void *rnh_crypto_call(const void *request);

static NSError *failure(NSString *text) {
    return [NSError errorWithDomain:@"RNHash" code:1 userInfo:@{NSLocalizedDescriptionKey:text}];
}
static NSURL *localURL(NSString *path) {
    if ([path hasPrefix:@"/"]) return [NSURL fileURLWithPath:path];
    NSURL *url = [NSURL URLWithString:path];
    return url.isFileURL && (!url.host.length || [url.host isEqual:@"localhost"]) ? url : nil;
}
static NSDictionary *metadata(NSURL *url, NSString *uri, NSError **error) {
    NSDictionary *values = [url resourceValuesForKeys:@[NSURLIsDirectoryKey,NSURLFileSizeKey,NSURLIsSymbolicLinkKey,NSURLNameKey] error:error];
    if (!values) return nil;
    return @{@"uri":uri, @"name":values[NSURLNameKey], @"directory":values[NSURLIsDirectoryKey],
             @"identity":url.URLByResolvingSymlinksInPath.path, @"size":values[NSURLFileSizeKey] ?: @0,
             @"link":values[NSURLIsSymbolicLinkKey]};
}
static NSArray *children(NSString *path, NSError **error) {
    NSURL *url=localURL(path);
    if (!url) { *error=failure(@"Expected a local path or file URL"); return nil; }
    NSArray *entries=[[NSFileManager defaultManager] contentsOfDirectoryAtURL:url includingPropertiesForKeys:nil options:0 error:error];
    if (!entries) return nil;
    NSMutableArray *items=[NSMutableArray arrayWithCapacity:entries.count];
    for (NSURL *entry in entries) {
        NSDictionary *item=metadata(entry,[path hasPrefix:@"/"] ? entry.path : entry.absoluteString,error);
        if (!item) return nil;
        if (![item[@"link"] boolValue]) [items addObject:item];
    }
    return items;
}
static NSString *readHash(NSInputStream *input, NSString *profile, int64_t length, NSData *key,
                          NSOperation *job, NSError **error) {
    RNHDigest *hash = [[RNHDigest alloc] initWithProfile:profile length:length key:key];
    if (!hash) { *error=failure(@"Invalid profile or output length"); return nil; }
    @try {
        [input open];
        uint8_t buf[32768];
        for (;;) {
            if (job.cancelled) { *error=failure(@"Hash cancelled"); return nil; }
            NSInteger n=[input read:buf maxLength:sizeof(buf)];
            if (n<0) { *error=input.streamError ?: failure(@"Read failed"); return nil; }
            if (!n) break;
            if (![hash update:buf count:(size_t)n]) { *error=failure(@"Digest update failed"); return nil; }
        }
        NSString *value = [hash finish];
        if (!value) *error=failure(@"Digest finalization failed");
        return value;
    } @finally { [input close]; }
}
static NSString *readFile(NSString *path, NSString *algorithm, int64_t length, NSData *key, NSOperation *job, NSError **error) {
    NSURL *url=localURL(path);
    NSNumber *directory=nil;
    if (url && ![url getResourceValue:&directory forKey:NSURLIsDirectoryKey error:error]) return nil;
    if (directory.boolValue) { *error=failure(@"RNH: illegal operation on a directory, read"); return nil; }
    NSInputStream *input=url ? [NSInputStream inputStreamWithURL:url] : nil;
    if (!input) { *error=failure(@"Expected a readable local file"); return nil; }
    return readHash(input,algorithm,length,key,job,error);
}
typedef id (^FileWork)(NSError **);

// NSURLSession creates a serial delegate queue when delegateQueue is nil.
@interface RNHURLReader : NSObject <NSURLSessionDataDelegate>
@property (nonatomic, copy) NSString *profile;
@property (nonatomic, strong) RNHDigest *digest;
@property (nonatomic, strong) NSError *error;
@property (nonatomic, copy) RCTPromiseResolveBlock resolve;
@property (nonatomic, copy) RCTPromiseRejectBlock reject;
@end

@implementation RNHURLReader
- (void)URLSession:(NSURLSession *)session dataTask:(NSURLSessionDataTask *)task
 didReceiveResponse:(NSURLResponse *)response completionHandler:(void (^)(NSURLSessionResponseDisposition))completion {
    NSInteger status = [(NSHTTPURLResponse *)response statusCode];
    if (status < 200 || status >= 400) self.error = failure(@"HTTP request failed");
    else {
        self.digest = [[RNHDigest alloc] initWithProfile:self.profile length:-1 key:nil];
        if (!self.digest) self.error = failure(@"Invalid profile or output length");
    }
    completion(self.error ? NSURLSessionResponseCancel : NSURLSessionResponseAllow);
}
- (void)URLSession:(NSURLSession *)session dataTask:(NSURLSessionDataTask *)task didReceiveData:(NSData *)data {
    if (!self.error && ![self.digest update:data.bytes count:data.length]) {
        self.error = failure(@"Digest update failed");
        [task cancel];
    }
}
- (void)URLSession:(NSURLSession *)session task:(NSURLSessionTask *)task didCompleteWithError:(NSError *)networkError {
    NSError *error = self.error ?: networkError;
    NSString *value = error ? nil : [self.digest finish];
    if (!value) {
        error = error ?: failure(@"Digest finalization failed");
        self.reject(@"RNH", error.localizedDescription, error);
    } else self.resolve(value);
    self.digest = nil;
    [session finishTasksAndInvalidate];
}
@end

@implementation RnHash {
    NSOperationQueue *_workers;
    NSMutableDictionary<NSData *, id> *_aesKeys;
    NSMutableDictionary<NSString *,NSOperation *> *_jobs;
}

RCT_EXPORT_MODULE(RNHash)
+ (BOOL)requiresMainQueueSetup { return NO; }
- (NSDictionary *)constantsToExport {
    return @{@"chachaAvailable":@YES, @"documentsDirectory":NSSearchPathForDirectoriesInDomains(NSDocumentDirectory,NSUserDomainMask,YES).firstObject};
}
- (instancetype)init {
    if ((self=[super initWithDisabledObservation])) {
        _workers=[NSOperationQueue new];
        _workers.maxConcurrentOperationCount=2;
        _jobs=[NSMutableDictionary new];
        _aesKeys=[NSMutableDictionary new];
    }
    return self;
}
- (NSArray *)supportedEvents { return @[@"RNHashBatch"]; }
- (void)run:(NSString *)scope work:(FileWork)work resolve:(RCTPromiseResolveBlock)resolve reject:(RCTPromiseRejectBlock)reject {
    [_workers addOperationWithBlock:^{
        NSURL *url=scope ? localURL(scope) : nil;
        BOOL grant=[url startAccessingSecurityScopedResource];
        @try {
            NSError *error=nil;
            id value=work(&error);
            if (error) reject(@"RNH",error.localizedDescription,error); else resolve(value);
        } @finally { if (grant) [url stopAccessingSecurityScopedResource]; }
    }];
}
RCT_EXPORT_METHOD(digestGroup:(NSArray<NSString *> *)messages key:(NSString *)encoded algorithm:(NSString *)algorithm
                  resolve:(RCTPromiseResolveBlock)resolve reject:(RCTPromiseRejectBlock)reject) {
    [self run:nil work:^id(NSError **error) {
        NSData *key = encoded ? [[NSData alloc] initWithBase64EncodedString:encoded options:0] : nil;
        if (encoded && !key) { *error = failure(@"Invalid key"); return nil; }
        NSMutableArray *results = [NSMutableArray arrayWithCapacity:messages.count];
        for (NSString *message in messages) {
            @autoreleasepool {
                NSData *bytes = [[NSData alloc] initWithBase64EncodedString:message options:0];
                RNHDigest *hash = [[RNHDigest alloc] initWithProfile:algorithm length:-1 key:key];
                NSString *value = bytes && [hash update:bytes.bytes count:bytes.length] ? [hash finish] : nil;
                if (!value) { *error = failure(@"Digest failed"); return nil; }
                [results addObject:value];
            }
        }
        return results;
    } resolve:resolve reject:reject];
}

RCT_EXPORT_METHOD(hostCrypto:(NSString *)operation profile:(NSString *)profile values:(NSArray<NSString *> *)values
                  resolve:(RCTPromiseResolveBlock)resolve reject:(RCTPromiseRejectBlock)reject) {
    [self run:nil work:^id(NSError **error) {
        NSMutableArray *inputs = [NSMutableArray arrayWithCapacity:values.count];
        for (NSString *value in values) {
            NSData *data = [[NSData alloc] initWithBase64EncodedString:value options:0];
            if (!data) { *error = failure(@"Invalid byte input"); return nil; }
            [inputs addObject:data];
        }
        NSMutableDictionary *request = [@{@"operation":operation, @"profile":profile, @"values":inputs} mutableCopy];
        if ([operation isEqual:@"releaseAES"] || [operation isEqual:@"encryptPrepared"] || [operation isEqual:@"decryptPrepared"]) {
            NSData *identifier = inputs.firstObject;
            if (!identifier) { *error = failure(@"Missing prepared key"); return nil; }
            @synchronized (self->_aesKeys) {
                if ([operation isEqual:@"releaseAES"]) { [self->_aesKeys removeObjectForKey:identifier]; return @[]; }
                id handle = self->_aesKeys[identifier];
                if (!handle) { *error = failure(@"AES-GCM key is closed"); return nil; }
                request[@"handle"] = handle;
            }
            request[@"operation"] = [operation isEqual:@"encryptPrepared"] ? @"encrypt" : @"decrypt";
        }
        NSDictionary *result = CFBridgingRelease(rnh_crypto_call((__bridge const void *)request));
        if (result[@"handle"]) {
            uuid_t idBytes;
            [[NSUUID UUID] getUUIDBytes:idBytes];
            NSData *identifier = [NSData dataWithBytes:idBytes length:sizeof(idBytes)];
            @synchronized (self->_aesKeys) {
                if (self->_aesKeys.count >= 128) return [NSNull null];
                self->_aesKeys[identifier] = result[@"handle"];
            }
            return @[[identifier base64EncodedStringWithOptions:0]];
        }
        if (result[@"unsupported"]) return [NSNull null];
        if (result[@"error"]) { *error = failure(result[@"error"]); return nil; }
        NSMutableArray *output = [NSMutableArray new];
        for (NSData *value in result[@"values"]) [output addObject:[value base64EncodedStringWithOptions:0]];
        return output;
    } resolve:resolve reject:reject];
}

RCT_EXPORT_METHOD(deriveKey:(NSString *)operation digest:(NSString *)digest material:(NSString *)material
                  salt:(NSString *)saltString info:(NSString *)infoString rounds:(double)rounds length:(double)length
                  resolve:(RCTPromiseResolveBlock)resolve reject:(RCTPromiseRejectBlock)reject) {
    [self run:nil work:^id(NSError **error) {
        NSMutableData *key = [[NSMutableData alloc] initWithBase64EncodedString:material options:0];
        NSData *salt = [[NSData alloc] initWithBase64EncodedString:saltString options:0];
        NSData *info = [[NSData alloc] initWithBase64EncodedString:infoString options:0];
        BOOL hkdf = [operation isEqual:@"HKDF"];
        if (!key || !salt || !info || !(length >= 0 && length <= INT_MAX && length == floor(length)) ||
            !(rounds >= 0 && rounds <= INT_MAX && rounds == floor(rounds)) ||
            (!hkdf && (![operation isEqual:@"PBKDF2"] || rounds < 1 || length < 1))) {
            *error = failure(@"Invalid KDF parameters"); return nil;
        }
        CCPseudoRandomAlgorithm prf;
        CCHmacAlgorithm mac;
        size_t size;
        if ([digest isEqual:@"SHA-256"]) { prf=kCCPRFHmacAlgSHA256; mac=kCCHmacAlgSHA256; size=32; }
        else if ([digest isEqual:@"SHA-384"]) { prf=kCCPRFHmacAlgSHA384; mac=kCCHmacAlgSHA384; size=48; }
        else if ([digest isEqual:@"SHA-512"]) { prf=kCCPRFHmacAlgSHA512; mac=kCCHmacAlgSHA512; size=64; }
        else { *error = failure(@"Unsupported KDF digest"); return nil; }
        if (hkdf && length > 255*size) { *error = failure(@"Invalid HKDF length"); return nil; }
        NSMutableData *output = [NSMutableData dataWithLength:(NSUInteger)length];
        uint8_t secret[64] = {0}, block[64] = {0};
        @try {
            if (hkdf) {
                CCHmac(mac, salt.length ? salt.bytes : "", salt.length, key.bytes, key.length, secret);
                for (size_t at=0, i=1; at<output.length; at+=size, i++) {
                    CCHmacContext ctx;
                    CCHmacInit(&ctx, mac, secret, size);
                    if (i>1) CCHmacUpdate(&ctx, block, size);
                    if (info.length) CCHmacUpdate(&ctx, info.bytes, info.length);
                    uint8_t counter=(uint8_t)i;
                    CCHmacUpdate(&ctx, &counter, 1);
                    CCHmacFinal(&ctx, block);
                    memset_s(&ctx,sizeof(ctx),0,sizeof(ctx));
                    memcpy((uint8_t *)output.mutableBytes+at, block, MIN(size, output.length-at));
                }
            } else if (CCKeyDerivationPBKDF(kCCPBKDF2, key.length ? key.bytes : "", key.length,
                       salt.length ? salt.bytes : (const uint8_t *)"", salt.length, prf, (uint32_t)rounds,
                       output.mutableBytes, output.length) != kCCSuccess) {
                *error = failure(@"PBKDF2 failed"); return nil;
            }
            return [output base64EncodedStringWithOptions:0];
        } @finally {
            memset_s(secret,sizeof(secret),0,sizeof(secret));
            memset_s(block,sizeof(block),0,sizeof(block));
            [output resetBytesInRange:NSMakeRange(0,output.length)];
            [key resetBytesInRange:NSMakeRange(0,key.length)];
        }
    } resolve:resolve reject:reject];
}
RCT_EXPORT_METHOD(fileInfo:(NSString *)path root:(NSString *)root resolve:(RCTPromiseResolveBlock)resolve reject:(RCTPromiseRejectBlock)reject) {
    [self run:root work:^id(NSError **e){
        NSURL *url=localURL(path);
        if (!url) { *e=failure(@"Expected a local path or file URL"); return nil; }
        return metadata(url,path,e);
    } resolve:resolve reject:reject];
}
RCT_EXPORT_METHOD(fileChildren:(NSString *)path root:(NSString *)root resolve:(RCTPromiseResolveBlock)resolve reject:(RCTPromiseRejectBlock)reject) {
    [self run:root work:^id(NSError **e){return children(path,e);} resolve:resolve reject:reject];
}
RCT_EXPORT_METHOD(cancelFile:(NSString *)identifier) {
    @synchronized (_jobs) { [_jobs[identifier] cancel]; }
}
RCT_EXPORT_METHOD(hashFileProfile:(NSString *)path root:(NSString *)root algorithm:(NSString *)algo length:(double)length
                  key:(NSString *)encoded identifier:(NSString *)identifier resolve:(RCTPromiseResolveBlock)resolve reject:(RCTPromiseRejectBlock)reject) {
    NSOperation *token=[NSOperation new];
    @synchronized (_jobs) {
        if (_jobs[identifier]) { reject(@"RNH",@"Duplicate file operation",nil); return; }
        _jobs[identifier]=token;
    }
    [self run:root work:^id(NSError **e){
        @try {
            NSData *key=encoded ? [[NSData alloc] initWithBase64EncodedString:encoded options:0] : nil;
            if ((encoded && !key) || !(length>=-1 && length<=UINT32_MAX && length==floor(length))) {
                *e=failure(@"Invalid file options"); return nil;
            }
            return readFile(path,algo,(int64_t)length,key,token,e);
        } @finally { @synchronized (self->_jobs) { [self->_jobs removeObjectForKey:identifier]; } }
    } resolve:resolve reject:reject];
}
RCT_EXPORT_METHOD(hashFileGroup:(NSArray<NSString *> *)paths root:(NSString *)root algorithm:(NSString *)algo
                  length:(double)length resolve:(RCTPromiseResolveBlock)resolve reject:(RCTPromiseRejectBlock)reject) {
    [self run:root work:^id(NSError **error) {
        if (paths.count > 32 || !(length >= -1 && length <= 65536 && length == floor(length))) {
            *error = failure(@"Invalid file group"); return nil;
        }
        NSMutableArray *results = [NSMutableArray arrayWithCapacity:paths.count];
        for (NSString *path in paths) {
            NSString *digest = readFile(path, algo, (int64_t)length, nil, nil, error);
            if (!digest) return nil;
            [results addObject:digest];
        }
        return results;
    } resolve:resolve reject:reject];
}
RCT_EXPORT_METHOD(hashFile:(NSString *)path algorithm:(NSString *)algo resolve:(RCTPromiseResolveBlock)resolve reject:(RCTPromiseRejectBlock)reject) {
    [self run:path work:^id(NSError **e){return readFile(path,algo,-1,nil,nil,e);} resolve:resolve reject:reject];
}
// Keep root URLs open throughout enumeration and hashing for picker grants.
- (void)scan:(NSArray<NSString *> *)roots single:(BOOL)single algorithm:(NSString *)algo
         min:(double)min max:(double)max suffix:(NSString *)suffix batch:(NSInteger)size delay:(NSInteger)ms
     resolve:(RCTPromiseResolveBlock)resolve reject:(RCTPromiseRejectBlock)reject {
    [self run:nil work:^id(NSError **error) {
        NSMutableArray *grants=[NSMutableArray new], *paths=[NSMutableArray new];
        @try {
            for (NSString *root in roots) {
                NSURL *url=localURL(root);
                if (!url) { *error=failure(@"Expected a file URL or path"); return nil; }
                if ([url startAccessingSecurityScopedResource]) [grants addObject:url];
                NSDictionary *first=metadata(url,root,error);
                if (!first) return nil;
                if (![first[@"directory"] boolValue]) {
                    if (!single) { *error=failure(@"Expected a directory"); return nil; }
                    NSString *digest=readFile(root,algo,-1,nil,nil,error);
                    return digest ? @{@"FilesCount":@1,@"isFinalBatch":@YES,@"batchNumber":@0,@"results":@{@"results":digest}} : nil;
                }
                NSMutableArray *stack=[NSMutableArray arrayWithObject:first];
                while (stack.count) {
                    NSDictionary *entry=stack.lastObject;
                    [stack removeLastObject];
                    if ([entry[@"directory"] boolValue]) {
                        NSArray *items=children(entry[@"uri"],error);
                        if (!items) return nil;
                        for (NSDictionary *child in items.reverseObjectEnumerator) [stack addObject:child];
                    } else {
                        double bytes=[entry[@"size"] doubleValue];
                        if (bytes>min && bytes<max && [[entry[@"name"] lowercaseString] hasSuffix:suffix]) [paths addObject:entry[@"uri"]];
                    }
                }
            }
            if (size!=-1 && ms<0) { *error=failure(@"Negative batch delay"); return nil; }
            NSUInteger index=0,number=0;
            do {
                NSMutableDictionary *results=[NSMutableDictionary new];
                NSUInteger count=size==-1 ? paths.count-index : MIN(paths.count-index,(NSUInteger)MAX(size,1));
                for (NSUInteger i=0;i<count;i++) {
                    NSString *path=paths[index++];
                    NSString *digest=readFile(path,algo,-1,nil,nil,error);
                    if (!digest) return nil;
                    results[path]=digest;
                }
                NSDictionary *batch=@{@"FilesCount":@(paths.count),@"isFinalBatch":(index==paths.count ? @YES : @NO),
                                      @"batchNumber":@(number++),@"results":results};
                if (size==-1) return batch;
                if (paths.count && ms) [NSThread sleepForTimeInterval:ms/1000.0];
                [self sendEventWithName:@"RNHashBatch" body:batch];
            } while (index<paths.count);
            return [NSNull null];
        } @finally { for (NSURL *url in grants) [url stopAccessingSecurityScopedResource]; }
    } resolve:resolve reject:reject];
}
RCT_EXPORT_METHOD(hashFilesForFolder:(NSString *)root algorithm:(NSString *)algo min:(double)min max:(double)max
                  suffix:(NSString *)suffix batch:(NSInteger)size delay:(NSInteger)ms resolve:(RCTPromiseResolveBlock)resolve reject:(RCTPromiseRejectBlock)reject) {
    [self scan:@[root] single:YES algorithm:algo min:min max:max suffix:suffix batch:size delay:ms resolve:resolve reject:reject];
}
RCT_EXPORT_METHOD(hashFilesForFolders:(NSArray<NSString *> *)roots algorithm:(NSString *)algo min:(double)min max:(double)max
                  suffix:(NSString *)suffix batch:(NSInteger)size delay:(NSInteger)ms resolve:(RCTPromiseResolveBlock)resolve reject:(RCTPromiseRejectBlock)reject) {
    [self scan:roots single:NO algorithm:algo min:min max:max suffix:suffix batch:size delay:ms resolve:resolve reject:reject];
}
RCT_EXPORT_METHOD(hashString:(NSString *)message algorithm:(NSString *)algo resolve:(RCTPromiseResolveBlock)resolve reject:(RCTPromiseRejectBlock)reject) {
    [self run:nil work:^id(NSError **e){return readHash([NSInputStream inputStreamWithData:[message dataUsingEncoding:NSUTF8StringEncoding]],algo,-1,nil,nil,e);} resolve:resolve reject:reject];
}
RCT_EXPORT_METHOD(generateHmac:(NSString *)message key:(NSString *)key algorithm:(NSString *)algo resolve:(RCTPromiseResolveBlock)resolve reject:(RCTPromiseRejectBlock)reject) {
    [self run:nil work:^id(NSError **e){return readHash([NSInputStream inputStreamWithData:[message dataUsingEncoding:NSUTF8StringEncoding]],algo,-1,[key dataUsingEncoding:NSUTF8StringEncoding],nil,e);} resolve:resolve reject:reject];
}
RCT_EXPORT_METHOD(hashUrl:(NSString *)path method:(NSString *)method headers:(NSDictionary *)headers algorithm:(NSString *)algo resolve:(RCTPromiseResolveBlock)resolve reject:(RCTPromiseRejectBlock)reject) {
    NSURL *url=[NSURL URLWithString:path];
    if (![@[@"http",@"https"] containsObject:url.scheme.lowercaseString ?: @""]) { reject(@"RNH",@"Expected HTTP URL",nil); return; }
    NSMutableURLRequest *request=[NSMutableURLRequest requestWithURL:url];
    request.HTTPMethod=method;
    request.allHTTPHeaderFields=headers;
    RNHURLReader *reader = [RNHURLReader new];
    reader.profile = algo;
    reader.resolve = resolve;
    reader.reject = reject;
    NSURLSession *session = [NSURLSession sessionWithConfiguration:NSURLSessionConfiguration.ephemeralSessionConfiguration
                                                        delegate:reader delegateQueue:nil];
    [[session dataTaskWithRequest:request] resume];
}

RCT_EXPORT_BLOCKING_SYNCHRONOUS_METHOD(secureRandomBase64:(double)length)
{
    if (!(length >= 0 && length <= 65536 && length == floor(length))) return nil;
    if (length == 0) return @"";
    NSMutableData *bytes = [NSMutableData dataWithLength:(NSUInteger)length];
    if (bytes == nil) return nil;
    OSStatus status = SecRandomCopyBytes(kSecRandomDefault, bytes.length, bytes.mutableBytes);
    NSString *encoded = status == errSecSuccess ? [bytes base64EncodedStringWithOptions:0] : nil;
    [bytes resetBytesInRange:NSMakeRange(0, bytes.length)];
    return encoded;
}

RCT_EXPORT_METHOD(sampleMethod:(NSString *)stringArgument numberParameter:(nonnull NSNumber *)numberArgument callback:(RCTResponseSenderBlock)callback)
{
    // TODO: Implement some actually useful functionality
    callback(@[[NSString stringWithFormat: @"numberArgument: %@ stringArgument: %@", numberArgument, stringArgument]]);
}

@end

// Earlier iOS releases registered the sample method under this spelling.
@interface RNHashLegacy : NSObject <RCTBridgeModule>
@end
@implementation RNHashLegacy
RCT_EXPORT_MODULE(RnHash)
+ (BOOL)requiresMainQueueSetup { return NO; }
RCT_EXPORT_METHOD(sampleMethod:(NSString *)stringArgument numberParameter:(nonnull NSNumber *)numberArgument callback:(RCTResponseSenderBlock)callback) {
    callback(@[[NSString stringWithFormat:@"numberArgument: %@ stringArgument: %@",numberArgument,stringArgument]]);
}
@end
