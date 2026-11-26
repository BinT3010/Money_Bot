package com.moneyset.app;

import android.content.ComponentName;
import android.content.Intent;
import android.graphics.Color;
import android.graphics.Typeface;
import android.provider.Settings;
import android.widget.LinearLayout;
import android.widget.TextView;
import org.json.JSONArray;
import org.json.JSONObject;

/** Thẻ "Thông báo MoMo" trong tab Thêm khoản chi: khoản bắt được -> bản nháp Chat -> người dùng xác nhận. */
final class MomoScreen {
    static void render(MainActivity host) throws Exception {
        MomoInbox inbox = new MomoInbox(host);
        JSONArray items = inbox.items();
        LinearLayout box = host.column();
        box.setPadding(host.dp(14), host.dp(12), host.dp(14), host.dp(12));
        box.setBackground(UiHelpers.shape(host, Color.WHITE, Color.rgb(226, 232, 240), 16));
        LinearLayout.LayoutParams params = new LinearLayout.LayoutParams(-1, -2); params.topMargin = host.dp(10);
        host.content.addView(box, params);
        TextView title = host.text(box, "Thông báo MoMo" + (items.length() > 0 ? " (" + items.length() + " chờ duyệt)" : ""), 18);
        title.setTypeface(null, Typeface.BOLD);
        if (!enabled(host)) {
            host.text(box, "Cho phép Money Bot đọc thông báo để gợi ý khoản chi từ MoMo. App chỉ đọc thông báo của MoMo và không lưu gì khi bạn chưa xác nhận.", 13);
            host.button(box, "Bật đọc thông báo MoMo", () -> host.startActivity(new Intent(Settings.ACTION_NOTIFICATION_LISTENER_SETTINGS)));
        }
        if (items.length() == 0) { host.text(box, "Chưa có khoản trừ tiền MoMo nào chờ duyệt.", 13); return; }
        for (int i = 0; i < items.length(); i++) {
            JSONObject item = items.getJSONObject(i);
            LinearLayout row = host.column(); row.setPadding(0, host.dp(8), 0, host.dp(4)); box.addView(row);
            UiHelpers.moneyText(host, row, "Chi: ", item.getLong("amount_vnd"), 16, true);
            String merchant = item.optString("merchant"), note = item.optString("note");
            if (!merchant.isEmpty()) host.text(row, "Tới: " + merchant, 14);
            host.text(row, "Lời nhắn: " + (note.isEmpty() ? "(trống, bạn sẽ chọn danh mục)" : note), 14);
            host.text(row, "Ngày: " + item.getString("date"), 13);
            host.button(row, "Tạo bản nháp để xác nhận", () -> draft(host, inbox, item));
            host.button(row, "Bỏ qua", () -> { inbox.remove(item.getString("id")); host.load(); });
        }
    }

    static JSONObject body(JSONObject item) throws Exception {
        return new JSONObject().put("source", "momo").put("amount_vnd", item.getLong("amount_vnd")).put("date", item.getString("date"))
            .put("note", item.optString("note")).put("merchant", item.optString("merchant"));
    }

    static void draft(MainActivity host, MomoInbox inbox, JSONObject item) throws Exception {
        String id = item.getString("id");
        UiHelpers.status(host, "Đang tạo bản nháp…");
        host.api.call("POST", "/chat/android/notification", body(item), r -> {
            inbox.remove(id);
            UiHelpers.status(host, "");
            host.renderChat((JSONObject) r);
            UiHelpers.warningStatus(host, "Kiểm tra số tiền, ngày và danh mục rồi bấm Xác nhận lưu.");
        }, host::error);
    }

    static boolean enabled(MainActivity host) {
        String flat = Settings.Secure.getString(host.getContentResolver(), "enabled_notification_listeners");
        String me = new ComponentName(host, MomoNotificationListener.class).flattenToString();
        return flat != null && flat.contains(me);
    }
}
