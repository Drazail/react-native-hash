package com.drazail.RNHash;

import java.io.IOException;
import java.io.InputStream;
import java.security.MessageDigest;
import java.security.InvalidKeyException;
import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;
import java.security.NoSuchAlgorithmException;
import java.util.concurrent.atomic.AtomicBoolean;
import com.drazail.RNHash.Utils.Methods;

final class FileDigest {
    static { System.loadLibrary("rnh_stream"); }
    private static native long open(String profile, long length, byte[] key);
    private static native boolean update(long handle, byte[] bytes, int count);
    private static native byte[] finish(long handle);
    private static native void close(long handle);

    // Use the device provider for identical fixed-output digests when available.
    private static MessageDigest hostDigest(String algorithm, long length, byte[] key) {
        if (key != null || length != -1) return null;
        switch (algorithm) {
            case "MD5": case "SHA-1": case "SHA-224": case "SHA-256":
            case "SHA-384": case "SHA-512": case "SHA-512/224": case "SHA-512/256":
            case "SHA3-224": case "SHA3-256": case "SHA3-384": case "SHA3-512":
                try { return MessageDigest.getInstance(algorithm); }
                catch (NoSuchAlgorithmException unavailable) { return null; }
            default: return null;
        }
    }

    static Mac hostMac(String algorithm, byte[] key) {
        if (key == null || key.length == 0) return null;
        switch (algorithm) {
            case "HmacMD5": case "HmacSHA1": case "HmacSHA224": case "HmacSHA256":
            case "HmacSHA384": case "HmacSHA512":
                try {
                    Mac mac = Mac.getInstance(algorithm);
                    mac.init(new SecretKeySpec(key, algorithm));
                    return mac;
                } catch (NoSuchAlgorithmException | InvalidKeyException unavailable) {
                    return null;
                }
            default: return null;
        }
    }

    static String read(InputStream stream, String algorithm, long length, byte[] key, AtomicBoolean cancelled) throws IOException {
        MessageDigest host = hostDigest(algorithm, length, key);
        Mac mac = length == -1 ? hostMac(algorithm, key) : null;
        long handle = host == null && mac == null ? open(algorithm, length, key) : 0;
        if (host == null && mac == null && handle == 0) throw new IllegalArgumentException("Invalid digest profile or output length");
        try {
            byte[] buffer = new byte[65536];
            for (;;) {
                if (cancelled.get()) throw new IOException("Hash cancelled");
                int count = stream.read(buffer);
                if (count == -1) break;
                if (host != null) host.update(buffer, 0, count);
                else if (mac != null) mac.update(buffer, 0, count);
                else if (!update(handle, buffer, count)) throw new IOException("Digest update failed");
            }
            byte[] result;
            if (host != null) result = host.digest();
            else if (mac != null) result = mac.doFinal();
            else result = finish(handle);
            if (result == null) throw new IOException("Digest finalization failed");
            return Methods.bytesToHex(result);
        } finally { if (handle != 0) close(handle); }
    }
}
