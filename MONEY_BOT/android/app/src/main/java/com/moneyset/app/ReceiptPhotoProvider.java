package com.moneyset.app;

import android.content.ContentProvider;
import android.content.ContentResolver;
import android.content.ContentValues;
import android.content.Context;
import android.database.Cursor;
import android.database.MatrixCursor;
import android.net.Uri;
import android.os.ParcelFileDescriptor;
import android.provider.OpenableColumns;
import java.io.File;
import java.io.FileNotFoundException;
import java.io.IOException;

/** Grants the camera access to a single temporary file in the app's private cache. */
public final class ReceiptPhotoProvider extends ContentProvider {
    private static final String SUFFIX = ".receipt-photo";
    private static final String DIRECTORY = "receipt-camera";

    static Uri create(Context context) throws IOException {
        File directory = new File(context.getCacheDir(), DIRECTORY);
        if (!directory.isDirectory() && !directory.mkdir()) {
            throw new IOException("Không tạo được tệp chụp hóa đơn.");
        }
        File[] oldPhotos = directory.listFiles();
        if (oldPhotos != null) {
            long cutoff = System.currentTimeMillis() - 24 * 60 * 60 * 1000L;
            for (File photo : oldPhotos) {
                if (photo.lastModified() < cutoff) photo.delete();
            }
        }
        File photo = File.createTempFile("receipt-", ".jpg", directory);
        return new Uri.Builder().scheme(ContentResolver.SCHEME_CONTENT)
            .authority(context.getPackageName() + SUFFIX).appendPath(photo.getName()).build();
    }

    static void cleanup(Context context, Uri uri) {
        if (uri == null) return;
        try {
            resolve(context, uri).delete();
        } catch (FileNotFoundException ignored) {
            // The cache may already have been cleared.
        }
    }

    private static File resolve(Context context, Uri uri) throws FileNotFoundException {
        String name = uri.getLastPathSegment();
        if (!ContentResolver.SCHEME_CONTENT.equals(uri.getScheme())
                || !(context.getPackageName() + SUFFIX).equals(uri.getAuthority())
                || uri.getPathSegments().size() != 1 || name == null
                || !name.matches("receipt-[0-9]+\\.jpg")) {
            throw new FileNotFoundException("Invalid receipt photo URI");
        }
        File file = new File(new File(context.getCacheDir(), DIRECTORY), name);
        if (!file.isFile()) throw new FileNotFoundException("Receipt photo is missing");
        return file;
    }

    @Override public boolean onCreate() { return true; }

    @Override public String getType(Uri uri) { return "image/jpeg"; }

    @Override public ParcelFileDescriptor openFile(Uri uri, String mode) throws FileNotFoundException {
        return ParcelFileDescriptor.open(resolve(getContext(), uri), ParcelFileDescriptor.parseMode(mode));
    }

    @Override public Cursor query(Uri uri, String[] projection, String selection, String[] args, String order) {
        String[] columns = projection == null
            ? new String[]{OpenableColumns.DISPLAY_NAME, OpenableColumns.SIZE} : projection;
        MatrixCursor cursor = new MatrixCursor(columns, 1);
        try {
            File photo = resolve(getContext(), uri);
            Object[] row = new Object[columns.length];
            for (int i = 0; i < columns.length; i++) {
                if (OpenableColumns.DISPLAY_NAME.equals(columns[i])) row[i] = photo.getName();
                if (OpenableColumns.SIZE.equals(columns[i])) row[i] = photo.length();
            }
            cursor.addRow(row);
        } catch (FileNotFoundException ignored) {
            // A canceled capture has no row.
        }
        return cursor;
    }

    @Override public Uri insert(Uri uri, ContentValues values) { throw new UnsupportedOperationException(); }
    @Override public int update(Uri uri, ContentValues values, String selection, String[] args) { throw new UnsupportedOperationException(); }
    @Override public int delete(Uri uri, String selection, String[] args) { throw new UnsupportedOperationException(); }
}
