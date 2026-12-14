package org.rnh.fixture;
import android.content.*;
import android.net.Uri;
import android.provider.DocumentsContract;

public final class Grant extends BroadcastReceiver {
    @Override public void onReceive(Context c, Intent request) {
        String target=request.getStringExtra("target");
        if (!"host.exp.exponent".equals(target) && !"com.example".equals(target)) return;
        Uri root=DocumentsContract.buildTreeDocumentUri(Documents.AUTH,"root");
        int read=Intent.FLAG_GRANT_READ_URI_PERMISSION;
        c.grantUriPermission(target,root,read|Intent.FLAG_GRANT_PREFIX_URI_PERMISSION);
        c.grantUriPermission(target,DocumentsContract.buildDocumentUri(Documents.AUTH,"abc"),read);
        setResultCode(1);
    }
}
