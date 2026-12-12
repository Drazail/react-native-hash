package com.drazail.RNHash;

import androidx.annotation.NonNull;

import com.drazail.RNHash.Utils.EventEmitter;
import com.drazail.RNHash.Utils.FS;
import com.drazail.RNHash.Utils.ToRunnable;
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
import java.util.ArrayList;
import java.util.List;

import static com.drazail.RNHash.Utils.Methods.hash;
import static com.drazail.RNHash.Utils.Methods.hmac;
import static com.drazail.RNHash.Utils.RejectionExceptions.rejectFileIsDirectory;
import static com.drazail.RNHash.Utils.RejectionExceptions.rejectFileNotFound;

public class RnHashModule extends ReactContextBaseJavaModule {
    public RnHashModule(ReactApplicationContext reactContext) {
        super(reactContext);
    }

    @NonNull
    @Override
    public String getName() {
        return "RNHash";
    }

    @ReactMethod
    public void hashFilesForFolder(String uri, String algorithm, int minFileSize, int maxFileSize,
                                   String extensionFilter, int batchSize, int delay, Promise promise) {
        new ToRunnable(() -> {
            try {
                File file = new File(uri);
                if (!file.exists()) {
                    rejectFileNotFound(promise, C.errorMessages.FileNotFound.name());
                    return;
                }
                if (!file.isDirectory()) {
                    // Preserve the existing result shape for callers passing a single file.
                    WritableMap results = Arguments.createMap();
                    results.putString("results", hashLocalFile(file, algorithm));
                    promise.resolve(createBatch(1, true, 0, results));
                    return;
                }

                List<String> paths = new ArrayList<>();
                FS.listFilesForFolder(file, minFileSize, maxFileSize, extensionFilter, paths);
                hashFolderPaths(paths, algorithm, batchSize, delay, promise);
            } catch (Exception e) {
                promise.reject(e);
            }
        }).run();
    }

    @ReactMethod
    public void hashFilesForFolders(ReadableArray uris, String algorithm, int minFileSize, int maxFileSize,
                                    String extensionFilter, int batchSize, int delay, Promise promise) {
        new ToRunnable(() -> {
            try {
                List<String> paths = new ArrayList<>();
                for (int i = 0; i < uris.size(); i++) {
                    File folder = new File(uris.getString(i));
                    FS.listFilesForFolder(folder, minFileSize, maxFileSize, extensionFilter, paths);
                }
                hashFolderPaths(paths, algorithm, batchSize, delay, promise);
            } catch (Exception e) {
                promise.reject(e);
            }
        }).run();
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

    private static WritableMap hashPaths(List<String> paths, int start, int end,
                                         String algorithm) throws Exception {
        WritableMap results = Arguments.createMap();
        for (int i = start; i < end; i++) {
            String path = paths.get(i);
            results.putString(path, hashLocalFile(new File(path), algorithm));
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

    private static String hashLocalFile(File file, String algorithm) throws Exception {
        try (InputStream stream = new FileInputStream(file)) {
            return hash(stream, algorithm);
        }
    }

    @ReactMethod
    public void hashFile(String uri, String algorithm, Promise promise) {
        try {
            File file = new File(uri);
            if (file.isDirectory()) {
                rejectFileIsDirectory(promise);
                return;
            }
            promise.resolve(hashLocalFile(file, algorithm));
        } catch (FileNotFoundException e) {
            rejectFileNotFound(promise, uri);
        } catch (Exception e) {
            promise.reject(e);
        }
    }

    @ReactMethod
    public void hashUrl(String url, String method, ReadableMap headers, String algorithm, Promise promise) {
        new ToRunnable(() -> {
            try {
                promise.resolve(hashResponse(url, method, headers, algorithm));
            } catch (Exception e) {
                promise.reject(e);
            }
        }).run();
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
                return hash(stream, algorithm);
            }
        } finally {
            connection.disconnect();
        }
    }

    @ReactMethod
    public void hashString(String string, String algorithm, Promise promise) {
        try {
            InputStream stream = new ByteArrayInputStream(string.getBytes());
            promise.resolve(hash(stream, algorithm));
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
