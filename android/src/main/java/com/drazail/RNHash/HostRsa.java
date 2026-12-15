package com.drazail.RNHash;

import java.math.BigInteger;
import java.security.GeneralSecurityException;
import java.security.Key;
import java.security.KeyFactory;
import java.security.KeyPairGenerator;
import java.security.MessageDigest;
import java.security.interfaces.RSAPrivateCrtKey;
import java.security.spec.RSAPrivateCrtKeySpec;
import java.security.spec.RSAPublicKeySpec;
import java.util.Arrays;
import javax.crypto.Cipher;

final class HostRsa {
    private static final BigInteger E = BigInteger.valueOf(65537);
    private static byte[] unsigned(BigInteger n) {
        byte[] bytes = n.toByteArray();
        return bytes.length > 1 && bytes[0] == 0 ? Arrays.copyOfRange(bytes,1,bytes.length) : bytes;
    }
    static byte[][] apply(String op, byte[][] v) throws GeneralSecurityException {
        if (op.equals("rsaGenerate")) {
            if (v.length!=1 || v[0].length!=2) throw new IllegalArgumentException("Invalid RSA width");
            int bits=((v[0][0]&255)<<8) | (v[0][1]&255);
            if (bits!=2048 && bits!=3072 && bits!=4096) throw new IllegalArgumentException("Invalid RSA width");
            KeyPairGenerator gen=KeyPairGenerator.getInstance("RSA",HostCurves.software("KeyPairGenerator","RSA"));
            gen.initialize(new java.security.spec.RSAKeyGenParameterSpec(bits,E));
            RSAPrivateCrtKey k=(RSAPrivateCrtKey)gen.generateKeyPair().getPrivate();
            return new byte[][]{unsigned(k.getModulus()),unsigned(k.getPrivateExponent()),unsigned(k.getPrimeP()),
                unsigned(k.getPrimeQ()),unsigned(k.getPrimeExponentP()),unsigned(k.getPrimeExponentQ()),unsigned(k.getCrtCoefficient())};
        }
        boolean privateOp=op.equals("rsaPrivate");
        if (!privateOp && !op.equals("rsaPublic")) return null;
        if (v.length!=(privateOp?5:2)) throw new IllegalArgumentException("Invalid RSA components");
        BigInteger n=new BigInteger(1,v[0]);
        if (v[1].length!=v[0].length || new BigInteger(1,v[1]).compareTo(n)>=0)
            throw new IllegalArgumentException("Invalid RSA representative");
        KeyFactory factory=KeyFactory.getInstance("RSA");
        Key pub=factory.generatePublic(new RSAPublicKeySpec(n,E));
        Key key=pub;
        if (privateOp) {
            BigInteger d=new BigInteger(1,v[2]), p=new BigInteger(1,v[3]), q=new BigInteger(1,v[4]);
            if (!p.multiply(q).equals(n)) throw new IllegalArgumentException("Invalid RSA key");
            key=factory.generatePrivate(new RSAPrivateCrtKeySpec(n,E,d,p,q,d.mod(p.subtract(BigInteger.ONE)),
                d.mod(q.subtract(BigInteger.ONE)),q.modInverse(p)));
        }
        Cipher cipher=Cipher.getInstance("RSA/ECB/NoPadding");
        cipher.init(privateOp ? Cipher.DECRYPT_MODE : Cipher.ENCRYPT_MODE,key);
        byte[] output=cipher.doFinal(v[1]);
        if (privateOp) {
            cipher.init(Cipher.ENCRYPT_MODE,pub);
            byte[] check=cipher.doFinal(output);
            if (!MessageDigest.isEqual(check,v[1])) {
                Arrays.fill(output,(byte)0);
                throw new GeneralSecurityException("Invalid RSA private operation");
            }
        }
        return new byte[][]{output};
    }
}
