package com.moneyset.app;
import android.content.Context;
import android.content.SharedPreferences;
import org.json.JSONObject;
import java.io.File;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
/** Durable pending key/upload location shared with previous app versions. */
final class PendingRequestStore {
    static final String RECEIPT_FILE = "pending-receipt.bin";
    private static final int MAX_RECEIPT_BYTES = 10 * 1024 * 1024;
    private static final Object WRITE_LOCK = new Object();
    private final SharedPreferences prefs;
    private final Context context;
    PendingRequestStore(SharedPreferences prefs, Context context) { this.prefs = prefs; this.context = context; }
    boolean exists() { return prefs.contains("pending"); }
    JSONObject read() throws Exception { return new JSONObject(prefs.getString("pending", "{}")); }
    void save(JSONObject request) throws IOException {
        synchronized (WRITE_LOCK) {
            requireNoPending();
            persist(request);
        }
    }

    void saveReceipt(JSONObject request, InputStream in) throws IOException {
        if (in == null) throw new IOException("Không mở được tệp hóa đơn.");
        File receipt = new File(context.getFilesDir(), RECEIPT_FILE);
        File staging = File.createTempFile("receipt-upload-", ".tmp", context.getCacheDir());
        try {
            try (FileOutputStream out = new FileOutputStream(staging)) {
                byte[] buffer = new byte[8192];
                int total = 0;
                int count;
                while ((count = in.read(buffer)) != -1) {
                    total += count;
                    if (total > MAX_RECEIPT_BYTES) throw new IOException("Tệp tối đa 10 MB.");
                    out.write(buffer, 0, count);
                }
                if (total == 0) throw new IOException("Tệp hóa đơn trống.");
                out.getFD().sync();
            }
            synchronized (WRITE_LOCK) {
                requireNoPending();
                if (!staging.renameTo(receipt)) throw new IOException("Không lưu được tệp hóa đơn.");
                try {
                    persist(request);
                } catch (IOException e) {
                    clearLocked();
                    throw e;
                }
            }
        } finally {
            staging.delete();
        }
    }

    private void requireNoPending() throws IOException {
        if (exists()) throw new IOException("Hãy hoàn tất yêu cầu đang chờ trước.");
    }

    private void persist(JSONObject request) throws IOException {
        if (!prefs.edit().putString("pending", request.toString()).commit()) {
            throw new IOException("Không lưu được yêu cầu đang chờ.");
        }
    }

    void clear(String key) throws Exception {
        synchronized (WRITE_LOCK) {
            if (key.equals(read().optString("key"))) clearLocked();
        }
    }

    private void clearLocked() {
        if (prefs.edit().remove("pending").commit()) new File(context.getFilesDir(), RECEIPT_FILE).delete();
    }
}
