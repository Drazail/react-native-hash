package org.rnh.fixture;
import android.database.*;
import android.os.*;
import android.provider.DocumentsContract.Document;
import android.provider.DocumentsContract.Root;
import android.provider.DocumentsProvider;
import java.io.*;

/** A synthetic tree and an ungranted sibling. No external storage is exposed. */
public final class Documents extends DocumentsProvider {
    static final String AUTH="org.rnh.fixture.docs";
    private static final String[] DOC={Document.COLUMN_DOCUMENT_ID,Document.COLUMN_DISPLAY_NAME,
        Document.COLUMN_MIME_TYPE,Document.COLUMN_SIZE,Document.COLUMN_FLAGS};
    @Override public boolean onCreate(){return true;}
    @Override public boolean isChildDocument(String parent,String child){
        return parent.equals("root") && child.equals("abc");
    }
    private void row(MatrixCursor cursor,String id) {
        boolean dir=id.equals("root");
        MatrixCursor.RowBuilder row=cursor.newRow();
        for (String column:cursor.getColumnNames()) {
            switch(column) {
                case Document.COLUMN_DOCUMENT_ID: row.add(id); break;
                case Document.COLUMN_DISPLAY_NAME: row.add(dir?"fixture":"abc.txt"); break;
                case Document.COLUMN_SIZE: row.add(dir?0:3); break;
                case Document.COLUMN_FLAGS: row.add(0); break;
                case Document.COLUMN_MIME_TYPE: row.add(dir?Document.MIME_TYPE_DIR:"text/plain"); break;
                default: row.add(null);
            }
        }
    }
    @Override public Cursor queryRoots(String[] projection) {
        MatrixCursor rows=new MatrixCursor(projection==null?new String[]{Root.COLUMN_ROOT_ID,Root.COLUMN_DOCUMENT_ID,Root.COLUMN_TITLE}:projection);
        MatrixCursor.RowBuilder row=rows.newRow();
        for (String column:rows.getColumnNames()) {
            if (column.equals(Root.COLUMN_TITLE)) row.add("Hash fixture");
            else if (column.equals(Root.COLUMN_ROOT_ID)||column.equals(Root.COLUMN_DOCUMENT_ID)) row.add("root");
            else row.add(null);
        }
        return rows;
    }
    @Override public Cursor queryDocument(String id,String[] projection) throws FileNotFoundException {
        if (!id.equals("root") && !id.equals("abc") && !id.equals("denied") && !id.equals("pipe")) throw new FileNotFoundException(id);
        MatrixCursor rows=new MatrixCursor(projection==null?DOC:projection); row(rows,id); return rows;
    }
    @Override public Cursor queryChildDocuments(String parent,String[] projection,String sort) throws FileNotFoundException {
        if (!parent.equals("root")) throw new FileNotFoundException(parent);
        MatrixCursor rows=new MatrixCursor(projection==null?DOC:projection); row(rows,"abc"); return rows;
    }
    @Override public ParcelFileDescriptor openDocument(String id,String mode,CancellationSignal signal) throws FileNotFoundException {
        if (!"r".equals(mode) || !(id.equals("abc") || id.equals("denied") || id.equals("pipe"))) throw new FileNotFoundException(id);
        if (id.equals("pipe")) {
            try {
                ParcelFileDescriptor[] pipe=ParcelFileDescriptor.createPipe();
                try (OutputStream out=new ParcelFileDescriptor.AutoCloseOutputStream(pipe[1])) {
                    out.write(new byte[]{97,98,99});
                }
                return pipe[0];
            } catch (IOException e) { throw new FileNotFoundException(e.toString()); }
        }
        File data=new File(getContext().getCacheDir(),"abc.txt");
        synchronized(this) {
            try (FileOutputStream out=new FileOutputStream(data)) {out.write(new byte[]{97,98,99});}
            catch(IOException e){throw new FileNotFoundException(e.toString());}
        }
        return ParcelFileDescriptor.open(data,ParcelFileDescriptor.MODE_READ_ONLY);
    }
}
