package com.moneyset.app;

import android.app.AlertDialog;
import android.text.InputType;
import android.view.Gravity;
import android.widget.Button;
import android.widget.EditText;
import android.widget.LinearLayout;
import android.widget.ScrollView;
import org.json.JSONArray;
import org.json.JSONObject;

/** Shows school-model suggestions without making any changes to the expense draft. */
final class ReceiptItems {
    private static final int MAX_OCR_CHARS = 12000;

    static void open(MainActivity host, String recognized, long receiptTotal) {
        LinearLayout form = host.column();
        int padding = host.dp(20);
        form.setPadding(padding, padding, padding, 0);
        host.text(form, "Văn bản sẽ được gửi đến mô hình AI của trường. Bạn có thể xóa thông tin riêng tư trước khi gửi.", 14);
        if (receiptTotal > 0) {
            UiHelpers.moneyText(host, form, "Tổng trên hóa đơn: ", receiptTotal, 16, true);
        }
        EditText input = host.input(form, "Văn bản hóa đơn", recognized, false);
        input.setInputType(InputType.TYPE_CLASS_TEXT | InputType.TYPE_TEXT_FLAG_MULTI_LINE);
        input.setSingleLine(false);
        input.setGravity(Gravity.TOP | Gravity.START);
        input.setMinLines(4);
        input.setMaxLines(8);
        AlertDialog dialog = new AlertDialog.Builder(host).setTitle("Phân loại từng món bằng AI")
            .setView(form).setNegativeButton("Đóng", null).setPositiveButton("Gửi văn bản", null).create();
        dialog.show();
        Button send = dialog.getButton(AlertDialog.BUTTON_POSITIVE);
        send.setOnClickListener(v -> {
            String text = host.value(input);
            if (text.isEmpty() || text.codePointCount(0, text.length()) > MAX_OCR_CHARS) {
                input.setError("Nhập từ 1 đến 12.000 ký tự.");
                return;
            }
            send.setEnabled(false);
            send.setText("Đang phân loại…");
            host.api.classifyReceiptText(text, response -> {
                if (!dialog.isShowing() || host.isDestroyed()) return;
                JSONArray items = ((JSONObject) response).getJSONArray("items");
                show(host, items, receiptTotal);
                dialog.dismiss();
            }, message -> {
                if (!dialog.isShowing() || host.isDestroyed()) return;
                send.setEnabled(true);
                send.setText("Gửi văn bản");
                input.setError(message);
            });
        });
    }

    static void show(MainActivity host, JSONArray items, long receiptTotal) throws Exception {
        ScrollView scroll = new ScrollView(host);
        LinearLayout results = host.column();
        int padding = host.dp(20);
        results.setPadding(padding, padding, padding, 0);
        host.text(results, "Gợi ý để kiểm tra. Chưa lưu khoản chi nào từ danh sách này.", 14);
        if (receiptTotal > 0) {
            UiHelpers.moneyText(host, results, "Tổng trên hóa đơn: ", receiptTotal, 16, true);
        }
        if (items.length() == 0) host.text(results, "Không tìm thấy món hàng trong văn bản.", 16);
        for (int i = 0; i < items.length(); i++) {
            JSONObject item = items.getJSONObject(i);
            host.text(results, item.getString("name"), 17);
            String category = host.label(item.optString("category_id", ""));
            String amount = item.isNull("amount_text") ? "" : item.optString("amount_text");
            host.text(results, amount.isEmpty() ? category : category + " · " + amount, 14);
        }
        scroll.addView(results);
        new AlertDialog.Builder(host).setTitle("Danh mục từng món")
            .setView(scroll).setPositiveButton("Đóng", null).show();
    }
}
