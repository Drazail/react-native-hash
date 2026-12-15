package com.drazail.RNHash;

import java.math.BigInteger;
import java.nio.ByteBuffer;
import java.security.AlgorithmParameters;
import java.security.GeneralSecurityException;
import java.security.KeyFactory;
import java.security.KeyPair;
import java.security.KeyPairGenerator;
import java.security.PrivateKey;
import java.security.PublicKey;
import java.security.Signature;
import java.security.interfaces.ECPrivateKey;
import java.security.interfaces.ECPublicKey;
import java.security.spec.*;
import java.util.Arrays;
import javax.crypto.KeyAgreement;

final class HostCurves {
    // The public contract exports private bytes. AndroidKeyStore only provides
    // persistent, non-exportable keys and needs an alias to initialize a pair.
    static java.security.Provider software(String service,String algorithm) throws java.security.NoSuchAlgorithmException {
        for (java.security.Provider provider : java.security.Security.getProviders()) {
            if (!provider.getName().startsWith("AndroidKeyStore") && provider.getService(service,algorithm)!=null)
                return provider;
        }
        throw new java.security.NoSuchAlgorithmException(service+" "+algorithm);
    }
    private static byte[] fixed(BigInteger integer,int width) {
        byte[] input=integer.toByteArray(), out=new byte[width];
        int count=Math.min(width,input.length);
        System.arraycopy(input,input.length-count,out,width-count,count);
        return out;
    }
    static ECParameterSpec parameters(String profile) throws GeneralSecurityException {
        String name=profile.equals("P256") ? "secp256r1" : profile.equals("P384") ? "secp384r1" : "secp521r1";
        AlgorithmParameters p=AlgorithmParameters.getInstance("EC");
        p.init(new ECGenParameterSpec(name));
        return p.getParameterSpec(ECParameterSpec.class);
    }
    static PrivateKey privateEC(byte[] scalar,ECParameterSpec spec) throws GeneralSecurityException {
        BigInteger value=new BigInteger(1,scalar);
        if (value.signum()==0 || value.compareTo(spec.getOrder())>=0) throw new InvalidKeySpecException("Invalid scalar");
        return KeyFactory.getInstance("EC").generatePrivate(new ECPrivateKeySpec(value,spec));
    }
    static PublicKey publicEC(byte[] point,ECParameterSpec spec) throws GeneralSecurityException {
        int width=(spec.getOrder().bitLength()+7)/8;
        if (point.length!=1+2*width || point[0]!=4) throw new InvalidKeySpecException("Invalid point");
        BigInteger x=new BigInteger(1,Arrays.copyOfRange(point,1,width+1));
        BigInteger y=new BigInteger(1,Arrays.copyOfRange(point,width+1,point.length));
        BigInteger p=((ECFieldFp)spec.getCurve().getField()).getP();
        if (x.compareTo(p)>=0 || y.compareTo(p)>=0 || !y.multiply(y).mod(p).equals(
            x.multiply(x).add(spec.getCurve().getA()).multiply(x).add(spec.getCurve().getB()).mod(p)))
            throw new InvalidKeySpecException("Invalid point");
        return KeyFactory.getInstance("EC").generatePublic(new ECPublicKeySpec(new ECPoint(x,y),spec));
    }
    // RFC 8410 fixed-size SPKI and PKCS#8 encodings for X25519 and Ed25519.
    static java.security.Key key25519(String profile,byte[] raw,boolean secret) throws GeneralSecurityException {
        if (raw.length!=32) throw new InvalidKeySpecException("Invalid key length");
        byte oid=(byte)(profile.equals("X25519") ? 110 : 112);
        byte[] prefix=secret ? new byte[]{48,46,2,1,0,48,5,6,3,43,101,oid,4,34,4,32} :
            new byte[]{48,42,48,5,6,3,43,101,oid,3,33,0};
        byte[] der=Arrays.copyOf(prefix,prefix.length+32);
        System.arraycopy(raw,0,der,prefix.length,32);
        try {
            KeyFactory f;
            try { f=KeyFactory.getInstance(profile,software("KeyFactory",profile)); }
            catch (java.security.NoSuchAlgorithmException alias) {
                String name=profile.equals("X25519") ? "XDH" : "EdDSA";
                f=KeyFactory.getInstance(name,software("KeyFactory",name));
            }
            return secret ? f.generatePrivate(new PKCS8EncodedKeySpec(der)) : f.generatePublic(new X509EncodedKeySpec(der));
        } finally { Arrays.fill(der,(byte)0); }
    }

    static byte[][] apply(String op,String profile,byte[][] v) throws GeneralSecurityException {
        if ((profile.equals("Ed25519") || profile.equals("X25519")) && op.equals("generate")) {
            KeyPair pair=KeyPairGenerator.getInstance(profile,software("KeyPairGenerator",profile)).generateKeyPair();
            byte[] pk=pair.getPublic().getEncoded(), sk=pair.getPrivate().getEncoded();
            try {
                // Canonical RFC 8410 encodings have a 32-byte BIT STRING and
                // a nested 32-byte private OCTET STRING. Other encodings use the engine.
                if (pk==null || sk==null || pk.length!=44 || sk.length!=48 ||
                    pk[9]!=3 || pk[10]!=33 || pk[11]!=0 || sk[14]!=4 || sk[15]!=32) return null;
                return new byte[][]{Arrays.copyOfRange(pk,12,44),Arrays.copyOfRange(sk,16,48)};
            } finally { if (sk!=null) Arrays.fill(sk,(byte)0); }
        }
        if (profile.equals("Ed25519") && op.equals("sign") && v.length==2) {
            Signature signer=Signature.getInstance("Ed25519",software("Signature","Ed25519"));
            signer.initSign((PrivateKey)key25519(profile,v[0],true));
            signer.update(v[1]);
            return new byte[][]{signer.sign()};
        }
        if (profile.equals("X25519") && (op.equals("agree") || op.equals("public"))) {
            byte[] base=new byte[32]; base[0]=9;
            byte[] peer=op.equals("public") ? base : v[1];
            KeyAgreement ka=KeyAgreement.getInstance("XDH",software("KeyAgreement","XDH"));
            ka.init(key25519(profile,v[0],true));
            ka.doPhase(key25519(profile,peer,false),true);
            byte[] shared=ka.generateSecret();
            if (Arrays.equals(shared,new byte[32])) throw new java.security.InvalidKeyException("Invalid X25519 public key");
            return new byte[][]{shared};
        }
        if (!profile.equals("P256") && !profile.equals("P384") && !profile.equals("P521")) return null;
        if (op.equals("public")) return null; // JCA has no public-point derivation from a raw scalar.
        ECParameterSpec params=parameters(profile);
        int width=(params.getOrder().bitLength()+7)/8;
        if (op.equals("generate")) {
            KeyPairGenerator gen=KeyPairGenerator.getInstance("EC",software("KeyPairGenerator","EC"));
            gen.initialize(new ECGenParameterSpec(width==32 ? "secp256r1" : width==48 ? "secp384r1" : "secp521r1"));
            KeyPair pair=gen.generateKeyPair();
            ECPoint point=((ECPublicKey)pair.getPublic()).getW();
            byte[] pk=ByteBuffer.allocate(1+2*width).put((byte)4).put(fixed(point.getAffineX(),width)).put(fixed(point.getAffineY(),width)).array();
            return new byte[][]{pk,fixed(((ECPrivateKey)pair.getPrivate()).getS(),width)};
        }
        if (op.equals("agree")) {
            KeyAgreement ka=KeyAgreement.getInstance("ECDH");
            ka.init(privateEC(v[0],params));
            ka.doPhase(publicEC(v[1],params),true);
            return new byte[][]{ka.generateSecret()};
        }
        if (!op.equals("sign") && !op.equals("verify")) return null;
        String hash=width==32 ? "SHA256" : width==48 ? "SHA384" : "SHA512";
        Signature sig=Signature.getInstance(hash+"withECDSA");
        if (op.equals("sign")) {
            sig.initSign(privateEC(v[0],params)); sig.update(v[1]);
            return new byte[][]{rawSignature(sig.sign(),width)};
        }
        boolean verified;
        try {
            sig.initVerify(publicEC(v[0],params)); sig.update(v[1]);
            verified=sig.verify(derSignature(v[2],width));
        } catch (InvalidKeySpecException | java.security.SignatureException invalid) { verified=false; }
        return new byte[][]{new byte[]{(byte)(verified?1:0)}};
    }
    private static byte[] derSignature(byte[] raw,int width) throws java.security.SignatureException {
        if (raw.length!=2*width) throw new java.security.SignatureException();
        byte[] r=new BigInteger(1,Arrays.copyOfRange(raw,0,width)).toByteArray();
        byte[] s=new BigInteger(1,Arrays.copyOfRange(raw,width,raw.length)).toByteArray();
        int len=4+r.length+s.length;
        ByteBuffer out=ByteBuffer.allocate(len+(len<128?2:3)).put((byte)48);
        if (len>=128) out.put((byte)0x81);
        return out.put((byte)len).put((byte)2).put((byte)r.length).put(r).put((byte)2).put((byte)s.length).put(s).array();
    }
    // The input is the JCA provider's freshly produced DER encoding.
    private static byte[] rawSignature(byte[] der,int width) throws java.security.SignatureException {
        ByteBuffer in=ByteBuffer.wrap(der);
        if (in.get()!=48) throw new java.security.SignatureException();
        int len=in.get()&255;
        if (len==129) len=in.get()&255;
        if (in.remaining()!=len) throw new java.security.SignatureException();
        ByteBuffer out=ByteBuffer.allocate(2*width);
        for (int i=0;i<2;i++) {
            if (in.get()!=2) throw new java.security.SignatureException();
            int n=in.get()&255;
            if (n==0 || n>width+1 || in.remaining()<n) throw new java.security.SignatureException();
            byte[] b=new byte[n]; in.get(b);
            out.put(fixed(new BigInteger(1,b),width));
        }
        if (in.hasRemaining()) throw new java.security.SignatureException();
        return out.array();
    }
}
