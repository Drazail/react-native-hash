package com.drazail.RNHash.Utils;

import java.io.File;
import java.io.IOException;
import java.util.List;

public class FS {
    public static void listFilesForFolder(File folder, int minFileSize, int maxFileSize,
                                          String extensionFilter, List<String> list) throws IOException {
        File[] files = folder.listFiles();
        if (files == null) {
            throw new IOException("Unable to list directory: " + folder);
        }

        for (File file : files) {
            if (file.isDirectory()) {
                listFilesForFolder(file, minFileSize, maxFileSize, extensionFilter, list);
            } else {
                long fileSize = file.length();
                if (fileSize < maxFileSize && fileSize > minFileSize
                        && file.toString().toLowerCase().endsWith(extensionFilter)) {
                    list.add(file.getAbsolutePath());
                }
            }
        }
    }
}
