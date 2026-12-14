package com.drazail.RNHash;

import android.content.ContentResolver;
import android.content.res.AssetFileDescriptor;
import android.os.CancellationSignal;
import android.database.Cursor;
import android.net.Uri;
import android.provider.DocumentsContract;
import android.provider.DocumentsContract.Document;
import com.facebook.react.bridge.Arguments;
import com.facebook.react.bridge.WritableArray;
import com.facebook.react.bridge.WritableMap;
import java.io.*;

final class FileAccess {
    private final ContentResolver resolver;
    FileAccess(ContentResolver resolver) { this.resolver = resolver; }
    private static boolean content(String path) { return path.startsWith("content://"); }
    static File local(String path) throws IOException {
        if (!path.startsWith("file:")) return new File(path);
        Uri uri = Uri.parse(path);
        if (uri.getAuthority() != null && !uri.getAuthority().isEmpty()) throw new IOException("Non-local file URL");
        return new File(uri.getPath());
    }
    InputStream open(String path) throws IOException {
        return open(path,null);
    }
    InputStream open(String path, CancellationSignal cancellation) throws IOException {
        if (cancellation != null) cancellation.throwIfCanceled();
        if (!content(path)) return new FileInputStream(local(path));
        AssetFileDescriptor descriptor = resolver.openAssetFileDescriptor(Uri.parse(path),"r",cancellation);
        if (descriptor == null) throw new FileNotFoundException(path);
        try { return descriptor.createInputStream(); }
        catch (IOException | RuntimeException failure) { descriptor.close(); throw failure; }
    }
    private static WritableMap item(String uri, String name, String identity, boolean dir, double size) {
        WritableMap map = Arguments.createMap();
        map.putString("uri",uri);
        map.putString("name",name);
        map.putString("identity",identity);
        map.putBoolean("directory",dir);
        map.putDouble("size",size);
        return map;
    }
    private static WritableMap localItem(File f, String uri) throws IOException {
        if (!f.exists()) throw new FileNotFoundException(uri);
        return item(uri,f.getName(),f.getCanonicalPath(),f.isDirectory(),f.length());
    }
    private WritableArray documents(String path, boolean children) throws IOException {
        Uri original = Uri.parse(path);
        boolean tree = DocumentsContract.isTreeUri(original);
        String id = tree && original.getPathSegments().size()==2
                ? DocumentsContract.getTreeDocumentId(original) : DocumentsContract.getDocumentId(original);
        Uri query = children ? DocumentsContract.buildChildDocumentsUriUsingTree(original,id)
                : tree ? DocumentsContract.buildDocumentUriUsingTree(original,id) : original;
        String[] fields = {Document.COLUMN_DOCUMENT_ID, Document.COLUMN_DISPLAY_NAME,
                Document.COLUMN_MIME_TYPE, Document.COLUMN_SIZE};
        WritableArray rows = Arguments.createArray();
        try (Cursor cursor = resolver.query(query,fields,null,null,null)) {
            if (cursor == null) throw new IOException("Unable to query " + path);
            while (cursor.moveToNext()) {
                String child = cursor.getString(0);
                String uri = children ? DocumentsContract.buildDocumentUriUsingTree(original,child).toString() : path;
                rows.pushMap(item(uri,cursor.getString(1),original.getAuthority()+"/"+child,
                        Document.MIME_TYPE_DIR.equals(cursor.getString(2)),cursor.isNull(3) ? -1 : cursor.getLong(3)));
            }
        }
        return rows;
    }
    WritableMap stat(String path) throws IOException {
        if (!content(path)) return localItem(local(path),path);
        WritableArray rows=documents(path,false);
        if (rows.size()==0) throw new FileNotFoundException(path);
        WritableMap row=Arguments.createMap();
        row.merge(rows.getMap(0));
        return row;
    }
    WritableArray list(String path) throws IOException {
        if (content(path)) return documents(path,true);
        File root=local(path);
        File[] children=root.listFiles();
        if (children==null) throw new IOException("Unable to list "+path);
        WritableArray rows=Arguments.createArray();
        for (File child:children) {
            // Do not leave the granted tree by following a symbolic link.
            if (!child.getCanonicalFile().equals(new File(root.getCanonicalFile(),child.getName()))) continue;
            rows.pushMap(localItem(child,path.startsWith("file:") ? Uri.fromFile(child).toString() : child.getAbsolutePath()));
        }
        return rows;
    }
    void collect(String path,int min,int max,String suffix,java.util.List<String> out) throws IOException {
        java.util.ArrayDeque<com.facebook.react.bridge.ReadableMap> stack=new java.util.ArrayDeque<>();
        java.util.HashSet<String> visited=new java.util.HashSet<>();
        stack.push(stat(path));
        if (!stack.peek().getBoolean("directory")) throw new IOException("Expected directory: "+path);
        while (!stack.isEmpty()) {
            com.facebook.react.bridge.ReadableMap entry=stack.pop();
            if (entry.getBoolean("directory")) {
                if (!visited.add(entry.getString("identity"))) continue;
                WritableArray rows=list(entry.getString("uri"));
                for (int i=rows.size()-1;i>=0;--i) stack.push(rows.getMap(i));
            } else if (entry.getDouble("size")>min && entry.getDouble("size")<max &&
                    entry.getString("name").toLowerCase(java.util.Locale.ROOT).endsWith(suffix)) {
                out.add(entry.getString("uri"));
            }
        }
    }
}
