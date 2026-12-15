package com.drazail.RNHash;

import java.lang.reflect.InvocationTargetException;
import java.security.GeneralSecurityException;
import java.security.NoSuchAlgorithmException;
import java.security.PrivateKey;
import java.security.PublicKey;
import java.security.spec.ECParameterSpec;
import java.util.Arrays;

// API 37's public one-shot API. Reflect only public types so applications
// building with an older Android SDK can still compile the library.
final class HostHpke {
    static byte[][] apply(String op,String profile,byte[][] v) throws GeneralSecurityException {
        if (android.os.Build.VERSION.SDK_INT < 37) return null;
        boolean p256=profile.equals("P-256-HKDF-SHA256-AES-128-GCM");
        boolean chacha=profile.equals("X25519-HKDF-SHA256-ChaCha20Poly1305");
        if (!p256 && !chacha && !profile.equals("X25519-HKDF-SHA256-AES-128-GCM")) return null;
        if (v.length!=4) throw new IllegalArgumentException("Invalid HPKE inputs");
        try {
            String ns="android.crypto.hpke.";
            Class<?> hpke=Class.forName(ns+"Hpke"), message=Class.forName(ns+"Message");
            Class<?> kem=Class.forName(ns+"KemParameterSpec"), kdf=Class.forName(ns+"KdfParameterSpec"), aead=Class.forName(ns+"AeadParameterSpec");
            Object name=hpke.getMethod("getSuiteName",kem,kdf,aead).invoke(null,
                kem.getField(p256 ? "DHKEM_P256_HKDF_SHA256" : "DHKEM_X25519_HKDF_SHA256").get(null),
                kdf.getField("HKDF_SHA256").get(null),aead.getField(chacha ? "CHACHA20POLY1305" : "AES_128_GCM").get(null));
            Object provider=hpke.getMethod("getInstance",String.class).invoke(null,name);
            ECParameterSpec params=p256 ? HostCurves.parameters("P256") : null;
            if (op.equals("hpkeSeal")) {
                PublicKey key=p256 ? HostCurves.publicEC(v[0],params) : (PublicKey)HostCurves.key25519("X25519",v[0],false);
                Object packet=hpke.getMethod("seal",PublicKey.class,byte[].class,byte[].class,byte[].class)
                    .invoke(provider,key,v[2],v[1],v[3]);
                byte[] enc=(byte[])message.getMethod("getEncapsulated").invoke(packet);
                byte[] body=(byte[])message.getMethod("getCiphertext").invoke(packet);
                byte[] output=Arrays.copyOf(enc,enc.length+body.length);
                System.arraycopy(body,0,output,enc.length,body.length);
                return new byte[][]{output};
            }
            int width=p256 ? 65 : 32;
            if (v[1].length<width+16) throw new IllegalArgumentException("Truncated HPKE ciphertext");
            PrivateKey key=p256 ? HostCurves.privateEC(v[0],params) : (PrivateKey)HostCurves.key25519("X25519",v[0],true);
            Object packet=message.getConstructor(byte[].class,byte[].class).newInstance(
                Arrays.copyOf(v[1],width),Arrays.copyOfRange(v[1],width,v[1].length));
            byte[] output=(byte[])hpke.getMethod("open",PrivateKey.class,byte[].class,message,byte[].class)
                .invoke(provider,key,v[2],packet,v[3]);
            return new byte[][]{output};
        } catch (InvocationTargetException failure) {
            if (failure.getCause() instanceof NoSuchAlgorithmException) return null;
            throw new GeneralSecurityException("HPKE operation failed",failure.getCause());
        } catch (ReflectiveOperationException unavailable) { return null; }
    }
}
