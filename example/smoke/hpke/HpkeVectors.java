package com.drazail.RNHash;

import java.io.BufferedReader;
import java.io.FileReader;
import java.security.GeneralSecurityException;
import java.util.Arrays;

// RFC 9180 Appendix A, base mode, first message. This runs on ART without
// a Metro server, device storage permissions or a document picker.
public final class HpkeVectors {
    private static byte[] hex(String value) {
        byte[] result = new byte[value.length()/2];
        for (int i=0; i<result.length; i++)
            result[i]=(byte)Integer.parseInt(value.substring(i*2,i*2+2),16);
        return result;
    }
    public static void main(String[] args) throws Exception {
        if (android.os.Build.VERSION.SDK_INT < 37) throw new AssertionError("Expected Android API 37 or newer");
        HostCrypto crypto = new HostCrypto();
        try (BufferedReader reader = new BufferedReader(new FileReader(args[0]))) {
            String line;
            int total = 0;
            while ((line=reader.readLine()) != null) {
                String[] v=line.split("\t",-1);
                byte[][] input={hex(v[1]),hex(v[2]+v[3]),hex(v[4]),hex(v[5])};
                byte[][] output=crypto.call("hpkeOpen",v[0],input);
                if (output == null) {
                    System.out.println(v[0]+" uses the portable provider on this system image");
                } else {
                    if (!Arrays.equals(output[0],hex(v[6]))) throw new AssertionError(v[0]+" plaintext");
                    input[1][input[1].length-1]^=1;
                    try {
                        crypto.call("hpkeOpen",v[0],input);
                        throw new AssertionError(v[0]+" accepted a modified tag");
                    } catch (GeneralSecurityException expected) {}
                    System.out.println(v[0]+" native RFC vector and authentication rejection passed");
                }
                total++;
            }
            if (total!=3) throw new AssertionError("Missing classical HPKE vectors");
        }
    }
}
