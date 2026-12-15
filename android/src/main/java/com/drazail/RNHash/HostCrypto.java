package com.drazail.RNHash;

import java.security.GeneralSecurityException;
import java.util.Arrays;
import javax.crypto.Mac;
import javax.crypto.Cipher;
import javax.crypto.spec.GCMParameterSpec;
import javax.crypto.spec.IvParameterSpec;
import javax.crypto.NoSuchPaddingException;
import java.security.NoSuchAlgorithmException;
import javax.crypto.spec.SecretKeySpec;

final class HostCrypto {
    private HostCrypto() {}

    private static Mac prf(String digest, byte[] key) throws GeneralSecurityException {
        String algorithm;
        switch (digest) {
            case "SHA-256": algorithm = "HmacSHA256"; break;
            case "SHA-384": algorithm = "HmacSHA384"; break;
            case "SHA-512": algorithm = "HmacSHA512"; break;
            default: throw new IllegalArgumentException("Unsupported KDF digest");
        }
        Mac mac = Mac.getInstance(algorithm);
        // RFC 2104 pads short keys with zeros. A single zero represents the empty key.
        mac.init(new SecretKeySpec(key.length == 0 ? new byte[1] : key, algorithm));
        return mac;
    }

    static Cipher chacha() {
        for (String name : new String[]{"ChaCha20/Poly1305/NoPadding", "ChaCha20-Poly1305"}) {
            try { return Cipher.getInstance(name); }
            catch (NoSuchAlgorithmException | NoSuchPaddingException unsupported) { /* Try the other standard name. */ }
        }
        return null;
    }

    static byte[][] call(String op, String profile, byte[][] v) throws GeneralSecurityException {
        boolean open = op.equals("decrypt");
        if (open || op.equals("encrypt")) {
            if (v.length != 4 || v[1].length != 12) throw new IllegalArgumentException("Invalid AEAD inputs");
            Cipher cipher;
            int mode = open ? Cipher.DECRYPT_MODE : Cipher.ENCRYPT_MODE;
            if (profile.equals("ChaCha20-Poly1305")) {
                cipher = chacha();
                if (cipher == null) return null;
                if (v[0].length != 32) throw new IllegalArgumentException("Invalid key length");
                cipher.init(mode, new SecretKeySpec(v[0],"ChaCha20"), new IvParameterSpec(v[1]));
            } else if (profile.equals("AES-128-GCM") || profile.equals("AES-256-GCM")) {
                if (v[0].length != (profile.equals("AES-128-GCM") ? 16 : 32))
                    throw new IllegalArgumentException("Invalid key length");
                cipher = Cipher.getInstance("AES/GCM/NoPadding");
                cipher.init(mode, new SecretKeySpec(v[0],"AES"), new GCMParameterSpec(128,v[1]));
            } else return null;
            cipher.updateAAD(v[3]);
            return new byte[][]{cipher.doFinal(v[2])};
        }
        if (op.equals("wrap") || op.equals("unwrap")) {
            if (v.length != 2) throw new IllegalArgumentException("Invalid key wrap inputs");
            String transformation;
            if (profile.equals("AES-KW")) transformation = "AES/KW/NoPadding";
            else if (profile.equals("AES-KWP")) transformation = "AES/KWP/NoPadding";
            else return null;
            Cipher cipher;
            try { cipher = Cipher.getInstance(transformation); }
            catch (NoSuchAlgorithmException | NoSuchPaddingException unavailable) { return null; }
            cipher.init(op.equals("wrap") ? Cipher.ENCRYPT_MODE : Cipher.DECRYPT_MODE, new SecretKeySpec(v[0],"AES"));
            return new byte[][]{cipher.doFinal(v[1])};
        }
        return null;
    }

    static byte[] derive(String operation, String digest, byte[] key, byte[] salt, byte[] info,
                         int rounds, int length) throws GeneralSecurityException {
        if (operation.equals("HKDF")) {
            Mac extract = prf(digest, salt);
            if (length < 0 || length > 255 * extract.getMacLength())
                throw new IllegalArgumentException("Invalid HKDF length");
            byte[] secret = extract.doFinal(key);
            try {
                Mac expand = prf(digest, secret);
                byte[] block = new byte[expand.getMacLength()];
                byte[] result = new byte[length];
                try {
                    for (int offset = 0, counter = 1; offset < length; offset += block.length, counter++) {
                        if (counter > 1) expand.update(block);
                        expand.update(info);
                        expand.update((byte)counter);
                        expand.doFinal(block, 0);
                        System.arraycopy(block, 0, result, offset, Math.min(block.length, length - offset));
                    }
                    return result;
                } finally { Arrays.fill(block, (byte)0); }
            } finally { Arrays.fill(secret, (byte)0); }
        }
        if (!operation.equals("PBKDF2") || length < 1 || rounds < 1)
            throw new IllegalArgumentException("Invalid PBKDF2 parameters");
        Mac mac = prf(digest, key);
        byte[] result = new byte[length];
        byte[] u = new byte[mac.getMacLength()], total = new byte[u.length];
        try {
            int offset = 0;
            for (int block = 1; offset < length; block++) {
                mac.update(salt);
                mac.update((byte)(block >>> 24)); mac.update((byte)(block >>> 16));
                mac.update((byte)(block >>> 8)); mac.update((byte)block);
                mac.doFinal(u, 0);
                System.arraycopy(u, 0, total, 0, u.length);
                for (int i = 1; i < rounds; i++) {
                    mac.update(u);
                    mac.doFinal(u, 0);
                    for (int j = 0; j < u.length; j++) total[j] ^= u[j];
                }
                int count = Math.min(u.length, length - offset);
                System.arraycopy(total, 0, result, offset, count);
                offset += count;
            }
            return result;
        } finally { Arrays.fill(total, (byte)0); Arrays.fill(u, (byte)0); }
    }
}
