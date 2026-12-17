package com.moneyset.app;

import android.content.Context;
import android.content.SharedPreferences;
import android.os.Looper;
import android.view.View;
import android.widget.TextView;
import java.io.ByteArrayInputStream;
import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.atomic.AtomicReference;
import okhttp3.mockwebserver.MockResponse;
import okhttp3.mockwebserver.MockWebServer;
import okhttp3.mockwebserver.RecordedRequest;
import org.json.JSONArray;
import org.json.JSONObject;
import org.junit.Test;
import org.junit.runner.RunWith;
import org.robolectric.RobolectricTestRunner;
import org.robolectric.Robolectric;
import org.robolectric.RuntimeEnvironment;
import org.robolectric.Shadows;
import org.robolectric.annotation.Config;
import org.robolectric.shadows.ShadowAlertDialog;
import static org.junit.Assert.*;

@RunWith(RobolectricTestRunner.class)
@Config(sdk = 28)
public class ReceiptItemsTest {
    @Test public void nullAmountDisplaysOnlyTheCategory() throws Exception {
        MainActivity activity = Robolectric.buildActivity(MainActivity.class).setup().get();
        JSONObject item = new JSONObject().put("name", "BÁNH MÌ").put("category_id", "food")
            .put("amount_text", JSONObject.NULL);
        ReceiptItems.show(activity, new JSONArray().put(item), 0);
        ArrayList<View> matches = new ArrayList<>();
        ShadowAlertDialog.getLatestAlertDialog().getWindow().getDecorView()
            .findViewsWithText(matches, activity.label("food"), View.FIND_VIEWS_WITH_TEXT);
        assertEquals(1, matches.size());
        assertEquals(activity.label("food"), ((TextView) matches.get(0)).getText().toString());
    }

    @Test public void legacyPendingReceiptKeepsItsServerAndKey() throws Exception {
        Context context = RuntimeEnvironment.getApplication();
        SharedPreferences prefs = context.getSharedPreferences("moneybot", Context.MODE_PRIVATE);
        JSONObject pending = new JSONObject().put("method", "POST").put("path", "/chat/android/receipt")
            .put("owner", "legacy@example.test").put("key", "legacy-receipt-key").put("upload", true);
        prefs.edit().putString("token", "legacy-token").putString("email", "legacy@example.test")
            .putString("pending", pending.toString()).commit();

        ApiClient client = new ApiClient(context);

        assertEquals("http://10.0.2.2:8080/api", client.base());
        assertEquals("legacy-token", client.token());
        assertTrue(client.pendingReceipt());
        assertEquals(pending.toString(), prefs.getString("pending", ""));
    }

    @Test public void legacySessionUsesTheServerAppropriateToTheBuild() {
        Context context = RuntimeEnvironment.getApplication();
        context.getSharedPreferences("moneybot", Context.MODE_PRIVATE).edit()
            .putString("token", "legacy-token").putString("email", "legacy@example.test").commit();

        ApiClient client = new ApiClient(context);

        assertEquals(ApiClient.hosted() ? BuildConfig.HOSTED_API_BASE : "http://10.0.2.2:8080/api", client.base());
        assertEquals(ApiClient.hosted() ? "" : "legacy-token", client.token());
    }

    @Test public void importedConfigurationRejectsDemoCredentialsOverHttp() throws Exception {
        JSONObject config = new JSONObject().put("api_base", "https://demo.example/api/")
            .put("demo_key", "abcdefghijklmnopqrstuvwxyz123456");
        DemoConfig parsed = parse(config);
        assertEquals("https://demo.example/api", parsed.base);
        assertThrows(IOException.class, () -> parse(config.put("api_base", "http://demo.example/api")));
        assertThrows(IOException.class, () -> parse(config.put("api_base", "https://user@demo.example/api")));
    }

    @Test public void remoteLoginAndReceiptBothCarryTheDemoKey() throws Exception {
        ApiClient client = new ApiClient(RuntimeEnvironment.getApplication());
        String key = "abcdefghijklmnopqrstuvwxyz123456";
        client.configure(parse(new JSONObject().put("api_base", "https://demo.example/api")
            .put("demo_key", key)));
        assertEquals(key, client.connect("/auth/login").getRequestProperty("X-MoneyBot-Demo-Key"));
        assertEquals(key, client.connect("/receipt/items").getRequestProperty("X-MoneyBot-Demo-Key"));
    }

    @Test public void itemSuggestionsSendOnlyTextAndDoNotQueueFailedResults() throws Exception {
        Context context = RuntimeEnvironment.getApplication();
        ApiClient client = new ApiClient(context);
        assertEquals(ApiClient.hosted() ? BuildConfig.HOSTED_API_BASE : "http://10.0.2.2:8080/api", client.base());
        try (MockWebServer server = new MockWebServer()) {
            server.enqueue(new MockResponse().setResponseCode(502).setBody("{\"message\":\"Try again\"}"));
            client.configure(parse(new JSONObject().put("api_base", server.url("/api").toString())));
            client.login(new JSONObject().put("token", "test-session").put("email", "demo@example.test"));
            client = new ApiClient(context);
            assertEquals(server.url("/api").toString(), client.base());
            AtomicReference<Object> outcome = new AtomicReference<>();
            String text = "BÁNH MÌ 25.000\nTỔNG CỘNG 25.000";
            client.classifyReceiptText(text, outcome::set, outcome::set);
            RecordedRequest request = server.takeRequest(3, TimeUnit.SECONDS);
            assertNotNull(request);
            assertEquals("/api/receipt/items", request.getPath());
            assertEquals("Bearer test-session", request.getHeader("Authorization"));
            JSONObject body = new JSONObject(request.getBody().readUtf8());
            assertEquals(1, body.length());
            assertEquals(text, body.getString("text"));
            long deadline = System.nanoTime() + TimeUnit.SECONDS.toNanos(5);
            while (outcome.get() == null && System.nanoTime() < deadline) {
                Shadows.shadowOf(Looper.getMainLooper()).idle();
                Thread.sleep(10);
            }
            assertEquals("Try again", outcome.get());
            assertFalse(client.pending());
        }
    }

    private DemoConfig parse(JSONObject config) throws Exception {
        return DemoConfig.parse(new ByteArrayInputStream(config.toString().getBytes(StandardCharsets.UTF_8)));
    }
}
