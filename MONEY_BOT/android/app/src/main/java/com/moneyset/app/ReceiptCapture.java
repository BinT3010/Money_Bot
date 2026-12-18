package com.moneyset.app;

import android.app.Activity;
import android.app.AlertDialog;
import android.content.ActivityNotFoundException;
import android.content.ClipData;
import android.content.ClipboardManager;
import android.content.Context;
import android.content.Intent;
import android.net.Uri;
import android.os.Bundle;
import android.os.PersistableBundle;
import android.provider.MediaStore;
import android.widget.ScrollView;
import android.widget.TextView;
import org.json.JSONObject;

/** Keeps the camera destination and in-flight receipt across activity recreation. */
final class ReceiptCapture {
    private static final int PICK = 101, CAMERA = 103;
    private static final int PHOTO_GRANTS = Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_GRANT_WRITE_URI_PERMISSION;
    private MainActivity host;
    private int waitingFor;
    private Uri cameraPhoto;
    private ApiClient uploading;
    private JSONObject result;
    private String failure;
    private String draftId = "", text = "";

    ReceiptCapture(Bundle saved) {
        if (saved == null) return;
        waitingFor = saved.getInt("receiptSource");
        cameraPhoto = saved.getParcelable("receiptPhoto");
        draftId = saved.getString("ocrDraftId", "");
        text = saved.getString("ocrText", "");
    }

    void save(Bundle out) {
        out.putInt("receiptSource", waitingFor);
        out.putParcelable("receiptPhoto", cameraPhoto);
        out.putString("ocrDraftId", draftId);
        out.putString("ocrText", text);
    }

    ApiClient attach(MainActivity activity) {
        host = activity;
        return uploading == null ? new ApiClient(activity) : uploading;
    }

    void detach(MainActivity activity) {
        if (host == activity) host = null;
    }

    void chooseSource() {
        if (host.api.isBusy() || host.api.pending()) {
            host.error("Hãy hoàn tất yêu cầu đang chờ trước.");
            return;
        }
        MainActivity activity = host;
        new AlertDialog.Builder(activity).setTitle("Quét hóa đơn")
            .setItems(new String[]{"Chụp ảnh", "Chọn ảnh từ thư viện", "Chọn tệp PDF", "Dán văn bản hóa đơn"},
                (dialog, choice) -> activity.run(() -> {
                    if (choice == 0) openCamera();
                    else if (choice == 3) ReceiptItems.open(activity, "", 0);
                    else openPicker(choice == 2);
                }))
            .show();
    }

    private void openCamera() throws Exception {
        cameraPhoto = ReceiptPhotoProvider.create(host);
        Intent intent = new Intent(MediaStore.ACTION_IMAGE_CAPTURE)
            .putExtra(MediaStore.EXTRA_OUTPUT, cameraPhoto)
            .addFlags(PHOTO_GRANTS);
        intent.setClipData(ClipData.newRawUri("receipt", cameraPhoto));
        waitingFor = CAMERA;
        try {
            host.startActivityForResult(intent, CAMERA);
        } catch (RuntimeException e) {
            waitingFor = 0;
            ReceiptPhotoProvider.cleanup(host, cameraPhoto);
            cameraPhoto = null;
            if (e instanceof ActivityNotFoundException) throw new Exception("Không tìm thấy ứng dụng máy ảnh.", e);
            throw e;
        }
    }

    private void openPicker(boolean pdf) throws Exception {
        Intent intent = new Intent(Intent.ACTION_OPEN_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE)
            .setType(pdf ? "application/pdf" : "image/*");
        if (!pdf) intent.putExtra(Intent.EXTRA_MIME_TYPES, new String[]{"image/jpeg", "image/png", "image/webp"});
        waitingFor = PICK;
        try {
            host.startActivityForResult(intent, PICK);
        } catch (ActivityNotFoundException e) {
            waitingFor = 0;
            throw new Exception("Không tìm thấy ứng dụng chọn tệp.", e);
        }
    }

    boolean receive(int request, int code, Intent data) {
        if (request != PICK && request != CAMERA) return false;
        waitingFor = 0;
        Uri captured = request == CAMERA ? cameraPhoto : null;
        cameraPhoto = null;
        if (captured != null) host.revokeUriPermission(captured, PHOTO_GRANTS);
        Uri source = captured;
        if (request == PICK && data != null) source = data.getData();
        if (code != Activity.RESULT_OK || source == null) {
            ReceiptPhotoProvider.cleanup(host, captured);
            if (host.chat == null) host.load();
            if (code == Activity.RESULT_OK) host.error("Không nhận được tệp hóa đơn.");
            return true;
        }

        MainActivity activity = host;
        Context context = activity.getApplicationContext();
        startUpload();
        uploading.uploadReceipt(source, response -> {
            ReceiptPhotoProvider.cleanup(context, captured);
            uploaded(response);
        }, message -> {
            ReceiptPhotoProvider.cleanup(context, captured);
            uploadFailed(message);
        });
        return true;
    }

    void retry() {
        if (host.api.isBusy()) {
            host.error("Đang xử lý, vui lòng chờ.");
            return;
        }
        startUpload();
        uploading.retry(this::uploaded, this::uploadFailed);
    }

    private void startUpload() {
        uploading = host.api;
        UiHelpers.status(host, "Đang đọc hóa đơn…");
    }

    private void uploaded(Object response) {
        uploading = null;
        result = (JSONObject) response;
        if (host != null) resume();
    }

    private void uploadFailed(String message) {
        uploading = null;
        failure = message;
        if (host != null) resume();
    }

    boolean resume() {
        if (waitingFor != 0) return true;
        if (uploading != null) {
            UiHelpers.status(host, "Đang đọc hóa đơn…");
            return true;
        }
        if (result != null) {
            JSONObject state = result;
            result = null;
            host.run(() -> host.renderReceipt(state));
            return true;
        }
        if (failure != null) {
            String message = failure;
            failure = null;
            if (host.chat == null) host.load();
            host.error(message);
            return true;
        }
        return false;
    }

    String textFor(JSONObject state, JSONObject draft) {
        String id = draft == null ? "" : draft.optString("id");
        if (state.has("ocr_text") || !draftId.equals(id)) {
            draftId = id;
            text = id.isEmpty() ? "" : state.optString("ocr_text");
        }
        return text;
    }

    static void showText(MainActivity host, String recognized) {
        ScrollView scroll = new ScrollView(host);
        TextView text = new TextView(host);
        text.setText(recognized);
        text.setTextIsSelectable(true);
        text.setTextSize(16);
        int padding = host.dp(20);
        text.setPadding(padding, padding, padding, padding);
        scroll.addView(text);
        new AlertDialog.Builder(host).setTitle("Văn bản hóa đơn")
            .setView(scroll).setPositiveButton("Đóng", null)
            .setNeutralButton("Sao chép", (dialog, which) -> {
                ClipData clip = ClipData.newPlainText("Văn bản hóa đơn", recognized);
                PersistableBundle extras = new PersistableBundle();
                extras.putBoolean("android.content.extra.IS_SENSITIVE", true);
                clip.getDescription().setExtras(extras);
                host.getSystemService(ClipboardManager.class).setPrimaryClip(clip);
            }).show();
    }
}
