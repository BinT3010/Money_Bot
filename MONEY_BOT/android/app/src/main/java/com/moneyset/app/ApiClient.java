package com.moneyset.app;

import android.content.Context;
import android.content.SharedPreferences;
import android.net.Uri;
import org.json.JSONObject;
import java.io.*;
import java.net.URL;
import java.util.UUID;
import java.net.HttpURLConnection;
import javax.net.ssl.HttpsURLConnection;

/** HTTP client duy nhất. Không chứa logic tiền, phân loại hay kho tài chính riêng.
 * Lưu request đang chờ TRƯỚC khi gửi; retry dùng nguyên key/body kể cả mở lại app.
 */
public final class ApiClient {
    public interface Success { void accept(Object value) throws Exception; }
    public interface Failure { void accept(String message); }
    private final SharedPreferences prefs;
    private final Context context;
    private final HttpExecutor transport;
    private final SessionPreferences session;
    private final PendingRequestStore requests;

    public ApiClient(Context context) {
        this.context = context.getApplicationContext();
        prefs = context.getSharedPreferences("moneybot", Context.MODE_PRIVATE);
        transport = new HttpExecutor(this, this.context);
        session = new SessionPreferences(prefs);
        requests = new PendingRequestStore(prefs, this.context);
        boolean hasPendingRequest = requests.exists();
        if (hosted() && !hasPendingRequest) {
            session.setHostedBase(BuildConfig.HOSTED_API_BASE);
        } else {
            session.restoreLegacyBase(hasPendingRequest);
        }
    }
    static boolean hosted() { return !BuildConfig.HOSTED_API_BASE.isEmpty(); }
    public String base() { return session.base(); }
    public String token() { return session.token(); }
    public String email() { return session.email(); }
    public boolean pending() { return requests.exists(); }
    boolean pendingReceipt() {
        try { return requests.read().optBoolean("upload"); }
        catch (Exception e) { return false; }
    }
    public boolean isBusy() { return transport.busy; }
    public void base(String value) throws Exception {
        if (pending()) throw new Exception("Cần kiểm tra kết quả yêu cầu đang chờ trước khi đổi máy chủ.");
        URL url = new URL(value);
        if (!url.getProtocol().equals("http") && !url.getProtocol().equals("https")) throw new Exception("Địa chỉ phải bắt đầu bằng http:// hoặc https://");
        prefs.edit().putString("base", value.replaceAll("/+$", "")).remove("token").remove("email")
            .remove("demoKey").remove("demoCa").commit();
    }
    void configure(DemoConfig config) throws IOException {
        SharedPreferences.Editor editor = prefs.edit().putString("base", config.base)
            .putString("demoKey", config.accessKey).putString("demoCa", config.ca);
        if (!base().equals(config.base) || !session.demoCa().equals(config.ca)) editor.remove("token").remove("email");
        if (!editor.commit()) throw new IOException("Không lưu được cấu hình máy chủ.");
    }
    HttpURLConnection connect(String path) throws Exception {
        HttpURLConnection connection = (HttpURLConnection) new URL(base() + path).openConnection();
        if (connection instanceof HttpsURLConnection) {
            HttpsURLConnection https = (HttpsURLConnection) connection;
            if (!session.demoCa().isEmpty()) https.setSSLSocketFactory(DemoConfig.trust(session.demoCa()));
            if (!session.demoKey().isEmpty()) {
                https.setRequestProperty("X-MoneyBot-Demo-Key", session.demoKey());
            }
        }
        return connection;
    }
    public void login(JSONObject value) throws Exception {
        if (pending() && !requests.read().optString("owner").equals(value.getString("email")))
            throw new Exception("Cần đăng nhập lại tài khoản đã gửi yêu cầu đang chờ để kiểm tra kết quả.");
        prefs.edit().putString("token", value.getString("token")).putString("email", value.getString("email")).commit();
    }
    public void clearLogin() { session.clearLogin(); }

    public void call(String method, String path, JSONObject body, Success ok, Failure error) {
        boolean mutation = !method.equals("GET") && !path.startsWith("/auth/");
        call(method, path, body, mutation, null, ok, error);
    }

    void classifyReceiptText(String text, Success ok, Failure error) {
        try {
            call("POST", "/receipt/items", new JSONObject().put("text", text), false, null, ok, error);
        } catch (Exception e) {
            error.accept(e.getMessage());
        }
    }

    void draftMomo(MomoInbox inbox, String id, JSONObject body, Success ok, Failure error) throws Exception {
        String account = inbox.accountKey();
        if (account.isEmpty() || !account.equals(MomoInbox.accountKey(context))) {
            throw new IOException("Đăng nhập lại để xem thông báo MoMo.");
        }
        JSONObject momo = new JSONObject().put("account", account).put("id", id);
        call("POST", "/chat/android/notification", body, true, momo, ok, error);
    }

    private void call(String method, String path, JSONObject body, boolean mutation, JSONObject momo, Success ok, Failure error) {
        if (transport.busy) { error.accept("Đang xử lý yêu cầu trước, vui lòng chờ."); return; }
        if (mutation && pending()) { error.accept("Có yêu cầu chưa rõ kết quả. Bấm Kiểm tra yêu cầu đang chờ."); return; }
        try {
            JSONObject request = new JSONObject().put("method", method).put("path", path)
                .put("body", body == null ? JSONObject.NULL : body).put("owner", email()).put("key", UUID.randomUUID().toString());
            if (momo != null) request.put("momo", momo);
            if (mutation) requests.save(request);
            transport.execute(request, mutation, ok, error);
        } catch (Exception e) { error.accept(e.getMessage()); }
    }

    public void upload(byte[] data, Success ok, Failure error) {
        upload(() -> new ByteArrayInputStream(data), ok, error);
    }

    void uploadReceipt(Uri uri, Success ok, Failure error) {
        upload(() -> context.getContentResolver().openInputStream(uri), ok, error);
    }

    private interface ReceiptSource { InputStream open() throws IOException; }

    private void upload(ReceiptSource source, Success ok, Failure error) {
        if (transport.busy || pending()) { error.accept("Hãy hoàn tất yêu cầu đang chờ trước."); return; }
        String owner = email();
        transport.execute(() -> {
            JSONObject request = new JSONObject().put("method", "POST").put("path", "/chat/android/receipt")
                .put("upload", true).put("owner", owner).put("key", UUID.randomUUID().toString());
            try (InputStream in = source.open()) {
                requests.saveReceipt(request, in);
            }
            return request;
        }, true, ok, error);
    }

    public void retry(Success ok, Failure error) {
        if (transport.busy) { error.accept("Đang xử lý, vui lòng chờ."); return; }
        try {
            if (!pending()) { error.accept("Không có yêu cầu đang chờ."); return; }
            transport.execute(requests.read(), true, ok, error);
        } catch (Exception e) { error.accept(e.getMessage()); }
    }

    void clearPending(String key) throws Exception {
        requests.clear(key);
    }

    void completePending(JSONObject request) throws Exception {
        JSONObject momo = request.optJSONObject("momo");
        // Keep the same retry key if saving the inbox removal fails or the process exits.
        if (momo != null && !new MomoInbox(context, momo.getString("account")).remove(momo.getString("id"))) {
            throw new IOException("Không lưu được trạng thái thông báo MoMo.");
        }
        clearPending(request.getString("key"));
    }
}
