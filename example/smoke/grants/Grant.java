package org.rnh.fixture;

import android.app.Activity;
import android.content.ClipData;
import android.content.Intent;
import android.net.Uri;
import android.os.Bundle;
import android.provider.DocumentsContract;

/** Launch like a document picker, delivering the grants with the caller's intent. */
public final class Grant extends Activity {
    @Override public void onCreate(Bundle state) {
        super.onCreate(state);
        String mode = getIntent().getStringExtra("mode");
        String target = "expo-go".equals(mode) ? "host.exp.exponent" : "com.example";
        Intent launch = getPackageManager().getLaunchIntentForPackage(target);
        if ("expo-go".equals(mode) || "expo-dev-client".equals(mode)) {
            String url = "expo-go".equals(mode) ? "exp://127.0.0.1:8081"
                    : "hash-smoke://expo-development-client/?url=http%3A%2F%2F127.0.0.1%3A8081";
            launch = new Intent(Intent.ACTION_VIEW, Uri.parse(url)).setPackage(target);
        }
        if (launch == null) throw new IllegalStateException("Missing fixture app " + target);
        Uri root = DocumentsContract.buildTreeDocumentUri(Documents.AUTH,"root");
        Uri document = DocumentsContract.buildDocumentUri(Documents.AUTH,"abc");
        Uri pipe = DocumentsContract.buildDocumentUri(Documents.AUTH,"pipe");
        ClipData clips = ClipData.newRawUri("fixture document", document);
        clips.addItem(new ClipData.Item(root));
        clips.addItem(new ClipData.Item(pipe));
        launch.setClipData(clips);
        int flags = Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_GRANT_PREFIX_URI_PERMISSION;
        grantUriPermission(target,root,flags);
        grantUriPermission(target,document,Intent.FLAG_GRANT_READ_URI_PERMISSION);
        // Expo Go forwards the launch to the experience. That may end the
        // intent-scoped grants before the JS bundle has loaded.
        grantUriPermission(target,pipe,Intent.FLAG_GRANT_READ_URI_PERMISSION);
        launch.addFlags(flags);
        startActivity(launch);
        finish();
    }
}
