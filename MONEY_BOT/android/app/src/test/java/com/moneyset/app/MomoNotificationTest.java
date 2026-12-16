package com.moneyset.app;

import android.app.Notification;
import android.content.Context;
import android.os.Looper;
import java.util.concurrent.TimeUnit;
import okhttp3.mockwebserver.MockResponse;
import okhttp3.mockwebserver.MockWebServer;
import okhttp3.mockwebserver.RecordedRequest;
import org.json.JSONArray;
import org.json.JSONObject;
import org.junit.Before;
import org.junit.Test;
import org.junit.runner.RunWith;
import org.robolectric.RobolectricTestRunner;
import org.robolectric.RuntimeEnvironment;
import org.robolectric.Shadows;
import org.robolectric.annotation.Config;
import static org.junit.Assert.*;

/** Mẫu tự soạn (không phải thông báo thật của người dùng); cần bổ sung mẫu MoMo thật đã ẩn danh. */
@RunWith(RobolectricTestRunner.class)
@Config(sdk = 28)
public class MomoNotificationTest {
    // 2026-11-25T17:30:00Z = 2026-11-26 00:30 giờ Việt Nam: ngày phải theo Asia/Ho_Chi_Minh.
    private static final long POSTED = 1795627800000L;
    private Context context;
    private MomoInbox inbox;

    @Before public void setup() {
        context = RuntimeEnvironment.getApplication();
        context.getSharedPreferences(MomoInbox.PREFS, Context.MODE_PRIVATE).edit().clear().commit();
        context.getSharedPreferences("moneybot", Context.MODE_PRIVATE).edit().clear()
            .putString("base", "https://example.test/api").putString("email", "first@example.test")
            .putString("token", "test-token").commit();
        inbox = new MomoInbox(context);
    }

    @Test public void paymentWithMerchantAndNote() {
        MomoNotificationParser.Capture c = MomoNotificationParser.parse("Thanh toán thành công",
            "Bạn đã thanh toán 45.000đ cho Highlands Coffee. Lời nhắn: trà sữa", POSTED);
        assertNotNull(c);
        assertEquals(45000L, c.amountVnd);
        assertEquals("Highlands Coffee", c.merchant);
        assertEquals("trà sữa", c.note);
        assertEquals("2026-11-26", c.date);
    }

    @Test public void transferWithBalanceIgnoresBalanceAmount() {
        MomoNotificationParser.Capture c = MomoNotificationParser.parse("Chuyển tiền thành công",
            "Bạn đã chuyển 1,250,000đ tới NGUYEN VAN A lúc 10:32. Nội dung: tien nha. Số dư: 3.000.000đ", POSTED);
        assertNotNull(c);
        assertEquals(1250000L, c.amountVnd);
        assertEquals("NGUYEN VAN A", c.merchant);
        assertEquals("tien nha", c.note);
    }

    @Test public void negativeSignWithoutNoteHasEmptyNote() {
        MomoNotificationParser.Capture c = MomoNotificationParser.parse("Ví MoMo", "-30.000đ Grab", POSTED);
        assertNotNull(c);
        assertEquals(30000L, c.amountVnd);
        assertEquals("", c.note);
    }

    @Test public void incomingPromoOtpAndAmbiguousAreIgnored() {
        assertNull(MomoNotificationParser.parse("Nhận tiền", "Bạn đã nhận được 200.000đ từ TRAN B", POSTED));
        assertNull(MomoNotificationParser.parse("Ví MoMo", "+50.000đ hoàn tiền đơn hàng", POSTED));
        assertNull(MomoNotificationParser.parse("Ưu đãi", "Giảm giá 20.000đ khi thanh toán hóa đơn điện", POSTED));
        assertNull(MomoNotificationParser.parse("MoMo", "Mã OTP của bạn là 123456", POSTED));
        assertNull(MomoNotificationParser.parse("MoMo", "Bạn đã thanh toán 20.000đ và 30.000đ", POSTED));
        assertNull(MomoNotificationParser.parse("MoMo", "Đăng nhập trên thiết bị mới", POSTED));
        assertNull(MomoNotificationParser.parse(null, null, POSTED));
    }

    @Test public void listenerStoresOnlyParsedFieldsAndDeduplicates() throws Exception {
        Notification n = new Notification();
        n.extras.putCharSequence(Notification.EXTRA_TITLE, "Thanh toán thành công");
        n.extras.putCharSequence(Notification.EXTRA_TEXT, "Bạn đã thanh toán 45.000đ cho Highlands Coffee. Lời nhắn: trà sữa");
        assertTrue(MomoNotificationListener.handle(inbox, "k1", POSTED, n));
        assertFalse(MomoNotificationListener.handle(inbox, "k1", POSTED, n));
        JSONArray items = inbox.items();
        assertEquals(1, items.length());
        JSONObject item = items.getJSONObject(0);
        assertEquals(45000L, item.getLong("amount_vnd"));
        assertFalse(item.toString().contains("Bạn đã thanh toán"));
        JSONObject body = MomoScreen.body(item);
        assertEquals("momo", body.getString("source"));
        assertEquals("2026-11-26", body.getString("date"));
        assertEquals(5, body.length());
        inbox.remove(item.getString("id"));
        assertEquals(0, inbox.items().length());
    }

    @Test public void inboxKeepsNewestWithinLimit() {
        for (int i = 0; i < MomoInbox.LIMIT + 5; i++)
            inbox.add("id" + i, new MomoNotificationParser.Capture(1000 + i, "", "", "2026-11-26"));
        assertEquals(MomoInbox.LIMIT, inbox.items().length());
        assertEquals("id" + (MomoInbox.LIMIT + 4), inbox.items().optJSONObject(0).optString("id"));
    }

    @Test public void inboxUsesTheCurrentAccountAndServer() {
        context.getSharedPreferences(MomoInbox.PREFS, Context.MODE_PRIVATE).edit()
            .putString("items", "[{\"id\":\"old-unknown-owner\"}]").commit();
        assertTrue(inbox.add("first", new MomoNotificationParser.Capture(1000, "demo", "", "2026-11-26")));
        var prefs = context.getSharedPreferences("moneybot", Context.MODE_PRIVATE);
        prefs.edit().putString("email", "second@example.test").commit();
        assertEquals(0, new MomoInbox(context).items().length());
        prefs.edit().putString("email", "first@example.test").putString("base", "https://other.test/api").commit();
        assertEquals(0, new MomoInbox(context).items().length());
        prefs.edit().putString("base", "https://example.test/api").commit();
        assertEquals("first", new MomoInbox(context).items().optJSONObject(0).optString("id"));
        prefs.edit().remove("token").commit();
        MomoInbox signedOut = new MomoInbox(context);
        assertEquals(0, signedOut.items().length());
        assertFalse(signedOut.add("signed-out", new MomoNotificationParser.Capture(1000, "demo", "", "2026-11-26")));
        assertTrue(context.getSharedPreferences(MomoInbox.PREFS, Context.MODE_PRIVATE).contains("items"));
    }

    @Test public void retryRemovesOnlyTheSuccessfullySubmittedInboxItem() throws Exception {
        try (MockWebServer server = new MockWebServer()) {
            server.enqueue(new MockResponse().setResponseCode(500).setBody("{}"));
            server.enqueue(new MockResponse().setBody("{}"));
            ApiClient api = new ApiClient(context);
            api.base(server.url("/api").toString());
            api.login(new JSONObject().put("email", "first@example.test").put("token", "test-token"));
            MomoInbox accountInbox = new MomoInbox(context);
            MomoNotificationParser.Capture capture = new MomoNotificationParser.Capture(1000, "demo", "", "2026-11-26");
            assertTrue(accountInbox.add("other", capture));
            assertTrue(accountInbox.add("retry-this", capture));
            api.draftMomo(accountInbox, "retry-this", MomoScreen.body(accountInbox.items().getJSONObject(0)),
                response -> fail("Expected an HTTP error"), error -> {});
            waitForRequest(api);
            assertTrue(api.pending());
            assertEquals(2, accountInbox.items().length());

            ApiClient reopened = new ApiClient(context);
            reopened.retry(response -> {}, error -> fail(error));
            waitForRequest(reopened);
            assertFalse(reopened.pending());
            assertEquals(1, accountInbox.items().length());
            assertEquals("other", accountInbox.items().getJSONObject(0).getString("id"));
            RecordedRequest first = server.takeRequest(3, TimeUnit.SECONDS);
            RecordedRequest retry = server.takeRequest(3, TimeUnit.SECONDS);
            assertNotNull(first);
            assertNotNull(retry);
            assertEquals(first.getHeader("Idempotency-Key"), retry.getHeader("Idempotency-Key"));
            assertEquals(first.getBody().readUtf8(), retry.getBody().readUtf8());
        }
    }

    private void waitForRequest(ApiClient api) throws InterruptedException {
        long deadline = System.nanoTime() + TimeUnit.SECONDS.toNanos(5);
        while (api.isBusy() && System.nanoTime() < deadline) {
            Shadows.shadowOf(Looper.getMainLooper()).idle();
            Thread.sleep(10);
        }
        assertFalse("Request did not finish", api.isBusy());
    }
}
