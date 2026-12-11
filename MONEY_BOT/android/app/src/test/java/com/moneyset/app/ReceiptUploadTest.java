package com.moneyset.app;

import android.content.Context;
import android.net.Uri;
import android.os.Looper;
import java.io.File;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.atomic.AtomicReference;
import okhttp3.mockwebserver.MockResponse;
import okhttp3.mockwebserver.MockWebServer;
import okhttp3.mockwebserver.RecordedRequest;
import org.json.JSONObject;
import org.junit.Before;
import org.junit.Test;
import org.junit.runner.RunWith;
import org.robolectric.RobolectricTestRunner;
import org.robolectric.RuntimeEnvironment;
import org.robolectric.Shadows;
import org.robolectric.annotation.Config;

import static org.junit.Assert.*;

@RunWith(RobolectricTestRunner.class)
@Config(sdk = 28)
public class ReceiptUploadTest {
    private Context context;
    private ApiClient api;
    private final AtomicReference<Object> outcome = new AtomicReference<>();

    @Before public void setup() throws Exception {
        context = RuntimeEnvironment.getApplication();
        context.getSharedPreferences("moneybot", Context.MODE_PRIVATE).edit().clear().commit();
        api = new ApiClient(context);
    }

    @Test public void cameraUriStreamsSameMultipartBodyAndKeyOnRetry() throws Exception {
        try (MockWebServer server = new MockWebServer()) {
            server.enqueue(new MockResponse().setResponseCode(500).setBody("{\"message\":\"Try again\"}"));
            server.enqueue(new MockResponse().setBody("{\"ocr_text\":\"TOTAL 45,000 VND\"}"));
            api.base(server.url("/api").toString());
            api.login(new JSONObject().put("email", "receipt@moneybot.test").put("token", "test-token"));
            Uri photo = ReceiptPhotoProvider.create(context);
            try (OutputStream out = context.getContentResolver().openOutputStream(photo)) {
                out.write(new byte[]{(byte) 0xff, (byte) 0xd8, 1, 2, (byte) 0xff, (byte) 0xd9});
            }
            api.uploadReceipt(photo, outcome::set, outcome::set);
            assertTrue(awaitOutcome().toString().contains("Try again"));
            assertTrue(api.pending());
            ReceiptPhotoProvider.cleanup(context, photo);

            outcome.set(null);
            api = new ApiClient(context);
            api.retry(outcome::set, outcome::set);
            assertEquals("TOTAL 45,000 VND", ((JSONObject) awaitOutcome()).getString("ocr_text"));
            assertFalse(api.pending());
            assertFalse(new File(context.getFilesDir(), PendingRequestStore.RECEIPT_FILE).exists());

            RecordedRequest first = server.takeRequest(2, TimeUnit.SECONDS);
            RecordedRequest second = server.takeRequest(2, TimeUnit.SECONDS);
            assertNotNull(first);
            assertNotNull(second);
            assertEquals("/api/chat/android/receipt", first.getPath());
            assertEquals(Long.toString(first.getBodySize()), first.getHeader("Content-Length"));
            assertEquals(first.getHeader("Idempotency-Key"), second.getHeader("Idempotency-Key"));
            assertEquals(first.getBody().readByteString(), second.getBody().readByteString());
        }
    }

    @Test public void rejectsOverLimitStreamWithoutPublishingPartialUpload() throws Exception {
        PendingRequestStore store = new PendingRequestStore(
            context.getSharedPreferences("moneybot", Context.MODE_PRIVATE), context);
        try (InputStream oversized = new InputStream() {
            private int remaining = 10 * 1024 * 1024 + 1;
            @Override public int read() {
                if (remaining == 0) return -1;
                remaining--;
                return 0;
            }
            @Override public int read(byte[] buffer, int offset, int length) {
                if (remaining == 0) return -1;
                int count = Math.min(remaining, length);
                remaining -= count;
                return count;
            }
        }) {
            IOException error = assertThrows(IOException.class, () -> store.saveReceipt(new JSONObject(), oversized));
            assertEquals("Tệp tối đa 10 MB.", error.getMessage());
        }
        assertFalse(store.exists());
        assertFalse(new File(context.getFilesDir(), PendingRequestStore.RECEIPT_FILE).exists());
        assertEquals(0, context.getCacheDir().list((dir, name) -> name.startsWith("receipt-upload-")).length);
    }

    private Object awaitOutcome() throws InterruptedException {
        long deadline = System.nanoTime() + TimeUnit.SECONDS.toNanos(5);
        while (outcome.get() == null && System.nanoTime() < deadline) {
            Shadows.shadowOf(Looper.getMainLooper()).idle();
            Thread.sleep(10);
        }
        assertNotNull("Upload did not complete", outcome.get());
        return outcome.get();
    }
}
