package com.drazail.RNHash;

import androidx.annotation.NonNull;
import android.util.Base64;
import android.os.CancellationSignal;
import java.util.concurrent.atomic.AtomicBoolean;
import java.util.concurrent.atomic.AtomicReference;
import java.io.IOException;

import com.drazail.RNHash.Utils.EventEmitter;
import com.facebook.react.bridge.Arguments;
import com.facebook.react.bridge.Promise;
import com.facebook.react.bridge.ReactApplicationContext;
import com.facebook.react.bridge.ReactContextBaseJavaModule;
import com.facebook.react.bridge.ReactMethod;
import com.facebook.react.bridge.ReadableArray;
import com.facebook.react.bridge.ReadableMap;
import com.facebook.react.bridge.ReadableMapKeySetIterator;
import com.facebook.react.bridge.WritableMap;

import java.io.ByteArrayInputStream;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileNotFoundException;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.security.ProviderException;
import java.security.SecureRandom;
import java.util.Arrays;
import java.util.ArrayList;
import java.util.List;

import static com.drazail.RNHash.Utils.Methods.hash;
import static com.drazail.RNHash.Utils.Methods.hmac;
import static com.drazail.RNHash.Utils.RejectionExceptions.rejectFileIsDirectory;
import static com.drazail.RNHash.Utils.RejectionExceptions.rejectFileNotFound;

public class RnHashModule extends ReactContextBaseJavaModule {
    private final HostCrypto crypto = new HostCrypto();
    private final java.util.concurrent.ExecutorService fileWorkers = java.util.concurrent.Executors.newFixedThreadPool(2);
    private static final class FileJob {
        final CancellationSignal opening = new CancellationSignal();
        final AtomicBoolean cancelled = new AtomicBoolean();
        final AtomicReference<InputStream> active = new AtomicReference<>();
        void cancel() {
            cancelled.set(true);
            opening.cancel();
            InputStream stream = active.getAndSet(null);
            if (stream != null) {
                try { stream.close(); } catch (IOException ignored) { /* Worker reports cancellation. */ }
            }
        }
    }
    private final java.util.concurrent.ConcurrentHashMap<String, FileJob> jobs =
            new java.util.concurrent.ConcurrentHashMap<>();
    private final FileAccess files;
    private static final class Entropy {
        static final SecureRandom source = new SecureRandom();
    }

    @ReactMethod(isBlockingSynchronousMethod = true)
    public String secureRandomBase64(double length) {
        if (!(length >= 0 && length <= 65536 && length == Math.floor(length))) return null;
        byte[] bytes = new byte[(int) length];
        try {
            Entropy.source.nextBytes(bytes);
            return Base64.encodeToString(bytes, Base64.NO_WRAP);
        } catch (ProviderException e) {
            return null;
        } finally {
            Arrays.fill(bytes, (byte) 0);
        }
    }

    @Override public java.util.Map<String,Object> getConstants() {
        return java.util.Collections.singletonMap("chachaAvailable", HostCrypto.chacha() != null);
    }

    public RnHashModule(ReactApplicationContext reactContext) {
        super(reactContext);
        files = new FileAccess(reactContext.getContentResolver());
    }

    @NonNull
    @Override
    public String getName() {
        return "RNHash";
    }

    @Override public void invalidate() {
        for (FileJob job : jobs.values()) job.cancel();
        crypto.clear();
        fileWorkers.shutdown();
        super.invalidate();
    }

    @ReactMethod public void digestGroup(ReadableArray messages, String encodedKey, String algorithm, Promise promise) {
        fileWorkers.execute(() -> {
            byte[] key = null;
            try {
                if (encodedKey != null) key = Base64.decode(encodedKey, Base64.DEFAULT);
                com.facebook.react.bridge.WritableArray results = Arguments.createArray();
                AtomicBoolean cancelled = new AtomicBoolean(false);
                for (int i = 0; i < messages.size(); i++) {
                    byte[] bytes = Base64.decode(messages.getString(i), Base64.DEFAULT);
                    try {
                        results.pushString(FileDigest.read(new ByteArrayInputStream(bytes), algorithm, -1, key, cancelled));
                    } finally { Arrays.fill(bytes, (byte)0); }
                }
                promise.resolve(results);
            } catch (Exception error) { promise.reject("RNH", error); }
            finally { if (key != null) Arrays.fill(key, (byte)0); }
        });
    }

    @ReactMethod public void hostCrypto(String operation, String profile, ReadableArray values, Promise promise) {
        fileWorkers.execute(() -> {
            byte[][] input = new byte[values.size()][], output = null;
            try {
                for (int i=0; i<input.length; i++) input[i]=Base64.decode(values.getString(i),Base64.DEFAULT);
                output = crypto.call(operation, profile, input);
                if (output == null) { promise.resolve(null); return; }
                com.facebook.react.bridge.WritableArray result = Arguments.createArray();
                for (byte[] bytes : output) result.pushString(Base64.encodeToString(bytes,Base64.NO_WRAP));
                promise.resolve(result);
            } catch (Exception error) { promise.reject("RNH", error); }
            finally {
                for (byte[] bytes : input) if (bytes != null) Arrays.fill(bytes,(byte)0);
                if (output != null) for (byte[] bytes : output) Arrays.fill(bytes,(byte)0);
            }
        });
    }
    @ReactMethod public void deriveKey(String operation, String digest, String material, String salt, String info,
                                       double rounds, double length, Promise promise) {
        fileWorkers.execute(() -> {
            byte[] key = null, output = null;
            try {
                if (!(rounds >= 0 && rounds <= Integer.MAX_VALUE && rounds == Math.floor(rounds)) ||
                    !(length >= 0 && length <= Integer.MAX_VALUE && length == Math.floor(length)))
                    throw new IllegalArgumentException("Invalid KDF parameters");
                key = Base64.decode(material, Base64.DEFAULT);
                output = HostCrypto.derive(operation, digest, key, Base64.decode(salt, Base64.DEFAULT),
                    Base64.decode(info, Base64.DEFAULT), (int)rounds, (int)length);
                promise.resolve(Base64.encodeToString(output, Base64.NO_WRAP));
            } catch (Exception error) { promise.reject("RNH", error); }
            finally {
                if (key != null) Arrays.fill(key, (byte)0);
                if (output != null) Arrays.fill(output, (byte)0);
            }
        });
    }

    @ReactMethod public void fileInfo(String path, String root, Promise promise) {
        fileWorkers.execute(() -> {
            try { promise.resolve(files.stat(path)); } catch (Exception e) { promise.reject("RNH",e); }
        });
    }
    @ReactMethod public void fileChildren(String path, String root, Promise promise) {
        fileWorkers.execute(() -> {
            try { promise.resolve(files.list(path)); } catch (Exception e) { promise.reject("RNH",e); }
        });
    }
    @ReactMethod public void hashFileGroup(ReadableArray paths, String root, String algorithm, double length, Promise promise) {
        fileWorkers.execute(() -> {
            try {
                if (paths.size() > 32 || !(length >= -1 && length <= 65536 && length == Math.floor(length)))
                    throw new IllegalArgumentException("Invalid file group");
                com.facebook.react.bridge.WritableArray result = Arguments.createArray();
                AtomicBoolean cancelled = new AtomicBoolean(false);
                for (int i = 0; i < paths.size(); i++) {
                    try (InputStream input = files.open(paths.getString(i))) {
                        result.pushString(FileDigest.read(input, algorithm, (long)length, null, cancelled));
                    }
                }
                promise.resolve(result);
            } catch (Exception e) { promise.reject("RNH", e); }
        });
    }
    @ReactMethod public void cancelFile(String id) {
        FileJob job=jobs.get(id);
        if (job!=null) job.cancel();
    }
    @ReactMethod public void hashFileProfile(String path, String root, String algorithm, double length,
                                              String encodedKey, String id, Promise promise) {
        FileJob job=new FileJob();
        if (jobs.putIfAbsent(id,job)!=null) { promise.reject("RNH","Duplicate file operation"); return; }
        fileWorkers.execute(() -> {
            byte[] key=null;
            try (InputStream stream=files.open(path,job.opening)) {
                job.active.set(stream);
                job.opening.throwIfCanceled();
                if (!Double.isFinite(length) || length!=Math.floor(length)) throw new IllegalArgumentException("Invalid output length");
                if (encodedKey!=null) key=Base64.decode(encodedKey,Base64.DEFAULT);
                promise.resolve(FileDigest.read(stream,algorithm,(long)length,key,job.cancelled));
            } catch (Exception e) { promise.reject("RNH",e); }
            finally { job.active.set(null); if (key!=null) Arrays.fill(key,(byte)0); jobs.remove(id); }
        });
    }

    @ReactMethod
    public void hashFilesForFolder(String uri, String algorithm, int minFileSize, int maxFileSize,
                                   String extensionFilter, int batchSize, int delay, Promise promise) {
        fileWorkers.execute(() -> {
            try {
                if (!uri.startsWith("content://") && !FileAccess.local(uri).exists()) {
                    rejectFileNotFound(promise, C.errorMessages.FileNotFound.name());
                    return;
                }
                if (!files.stat(uri).getBoolean("directory")) {
                    // Preserve the existing result shape for callers passing a single file.
                    WritableMap results = Arguments.createMap();
                    results.putString("results", hashPath(uri, algorithm));
                    promise.resolve(createBatch(1, true, 0, results));
                    return;
                }

                List<String> paths = new ArrayList<>();
                files.collect(uri, minFileSize, maxFileSize, extensionFilter, paths);
                hashFolderPaths(paths, algorithm, batchSize, delay, promise);
            } catch (Exception e) {
                promise.reject(e);
            }
        });
    }

    @ReactMethod
    public void hashFilesForFolders(ReadableArray uris, String algorithm, int minFileSize, int maxFileSize,
                                    String extensionFilter, int batchSize, int delay, Promise promise) {
        fileWorkers.execute(() -> {
            try {
                List<String> paths = new ArrayList<>();
                for (int i = 0; i < uris.size(); i++) {
                    files.collect(uris.getString(i), minFileSize, maxFileSize, extensionFilter, paths);
                }
                hashFolderPaths(paths, algorithm, batchSize, delay, promise);
            } catch (Exception e) {
                promise.reject(e);
            }
        });
    }

    private void hashFolderPaths(List<String> paths, String algorithm, int batchSize, int delay,
                                 Promise promise) throws Exception {
        int total = paths.size();
        if (batchSize == -1) {
            WritableMap results = hashPaths(paths, 0, total, algorithm);
            promise.resolve(createBatch(total, true, 0, results));
            return;
        }

        if (total == 0) {
            EventEmitter.emit(getReactApplicationContext(), C.eventName,
                    createBatch(0, true, 0, Arguments.createMap()));
        }

        int limit = Math.max(1, batchSize);
        int batchNumber = 0;
        for (int start = 0; start < total; ) {
            int end = start + Math.min(limit, total - start);
            WritableMap results = hashPaths(paths, start, end, algorithm);
            Thread.sleep(delay);
            EventEmitter.emit(getReactApplicationContext(), C.eventName,
                    createBatch(total, end == total, batchNumber, results));
            batchNumber++;
            start = end;
        }
        promise.resolve(null);
    }

    private WritableMap hashPaths(List<String> paths, int start, int end,
                                         String algorithm) throws Exception {
        WritableMap results = Arguments.createMap();
        for (int i = start; i < end; i++) {
            String path = paths.get(i);
            results.putString(path, hashPath(path, algorithm));
        }
        return results;
    }

    private static WritableMap createBatch(int total, boolean isFinal, int batchNumber, WritableMap results) {
        WritableMap batch = Arguments.createMap();
        batch.putInt("FilesCount", total);
        batch.putBoolean("isFinalBatch", isFinal);
        batch.putInt("batchNumber", batchNumber);
        batch.putMap("results", results);
        return batch;
    }

    private static String digest(InputStream stream, String algorithm) throws Exception {
        try { return hash(stream, algorithm); }
        catch (java.security.NoSuchAlgorithmException missing) {
            return FileDigest.read(stream, algorithm, -1, null, new java.util.concurrent.atomic.AtomicBoolean());
        }
    }

    private String hashPath(String path, String algorithm) throws Exception {
        try (InputStream stream = files.open(path)) {
            return digest(stream, algorithm);
        }
    }

    @ReactMethod
    public void hashFile(String uri, String algorithm, Promise promise) {
        fileWorkers.execute(() -> {
        try {
            if (!uri.startsWith("content://") && FileAccess.local(uri).isDirectory()) {
                rejectFileIsDirectory(promise);
                return;
            }
            try (InputStream input=files.open(uri)) { promise.resolve(digest(input,algorithm)); }
        } catch (FileNotFoundException e) {
            rejectFileNotFound(promise, uri);
        } catch (Exception e) {
            promise.reject(e);
        }
        });
    }

    @ReactMethod
    public void hashUrl(String url, String method, ReadableMap headers, String algorithm, Promise promise) {
        fileWorkers.execute(() -> {
            try {
                promise.resolve(hashResponse(url, method, headers, algorithm));
            } catch (Exception e) {
                promise.reject(e);
            }
        });
    }

    private static String hashResponse(String url, String method, ReadableMap headers,
                                       String algorithm) throws Exception {
        HttpURLConnection connection = (HttpURLConnection) new URL(url).openConnection();
        try {
            connection.setRequestMethod(method);
            ReadableMapKeySetIterator keys = headers.keySetIterator();
            while (keys.hasNextKey()) {
                String key = keys.nextKey();
                connection.setRequestProperty(key, headers.getString(key));
            }
            try (InputStream stream = connection.getInputStream()) {
                return digest(stream, algorithm);
            }
        } finally {
            connection.disconnect();
        }
    }

    @ReactMethod
    public void hashString(String string, String algorithm, Promise promise) {
        try {
            InputStream stream = new ByteArrayInputStream(string.getBytes());
            promise.resolve(digest(stream, algorithm));
        } catch (Exception e) {
            promise.reject(e);
        }
    }

    @ReactMethod
    public void generateHmac(String message, String key, String algorithm, Promise promise) {
        try {
            promise.resolve(hmac(message, key, algorithm));
        } catch (Exception e) {
            promise.reject(e);
        }
    }
}
