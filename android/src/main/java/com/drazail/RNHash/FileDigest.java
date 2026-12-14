package com.drazail.RNHash;

import java.io.IOException;
import java.io.InputStream;
import java.util.concurrent.atomic.AtomicBoolean;
import com.drazail.RNHash.Utils.Methods;

final class FileDigest {
    static { System.loadLibrary("rnh_stream"); }
    private static native long open(String profile, long length, byte[] key);
    private static native boolean update(long handle, byte[] bytes, int count);
    private static native byte[] finish(long handle);
    private static native void close(long handle);

    static String read(InputStream stream, String algorithm, long length, byte[] key, AtomicBoolean cancelled) throws IOException {
        long handle = open(algorithm, length, key);
        if (handle == 0) throw new IllegalArgumentException("Invalid digest profile or output length");
        try {
            byte[] buffer = new byte[65536];
            for (;;) {
                if (cancelled.get()) throw new IOException("Hash cancelled");
                int count = stream.read(buffer);
                if (count == -1) break;
                if (!update(handle, buffer, count)) throw new IOException("Digest update failed");
            }
            byte[] result = finish(handle);
            if (result == null) throw new IOException("Digest finalization failed");
            return Methods.bytesToHex(result);
        } finally { close(handle); }
    }
}
