package com.moneyset.app;

import android.content.Context;
import android.content.SharedPreferences;
import org.json.JSONArray;
import org.json.JSONObject;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;

/** Hàng chờ khoản MoMo CHƯA xác nhận trên máy. Không phải sổ tài chính: chỉ giữ trường đã tách,
 * không giữ nguyên văn thông báo; khoản chỉ được ghi khi người dùng xác nhận bản nháp trên server. */
final class MomoInbox {
    static final String PREFS = "moneybot_momo";
    static final int LIMIT = 50;
    private final SharedPreferences prefs;

    MomoInbox(Context context) { prefs = context.getApplicationContext().getSharedPreferences(PREFS, Context.MODE_PRIVATE); }

    /** id ổn định từ khóa thông báo + thời điểm + nội dung: thông báo lặp lại không tạo mục thứ hai. */
    static String id(String notificationKey, long postedAt, String title, String text) {
        try {
            byte[] hash = MessageDigest.getInstance("SHA-256").digest((notificationKey + "|" + postedAt + "|" + title + "|" + text).getBytes(StandardCharsets.UTF_8));
            StringBuilder out = new StringBuilder();
            for (int i = 0; i < 12; i++) out.append(String.format("%02x", hash[i]));
            return out.toString();
        } catch (Exception e) { throw new IllegalStateException(e); }
    }

    synchronized boolean add(String id, MomoNotificationParser.Capture c) {
        try {
            JSONArray items = items();
            for (int i = 0; i < items.length(); i++) if (items.getJSONObject(i).getString("id").equals(id)) return false;
            JSONArray next = new JSONArray();
            next.put(new JSONObject().put("id", id).put("amount_vnd", c.amountVnd).put("merchant", c.merchant).put("note", c.note).put("date", c.date));
            for (int i = 0; i < items.length() && next.length() < LIMIT; i++) next.put(items.getJSONObject(i));
            prefs.edit().putString("items", next.toString()).commit();
            return true;
        } catch (Exception e) { return false; }
    }

    synchronized JSONArray items() {
        try { return new JSONArray(prefs.getString("items", "[]")); } catch (Exception e) { return new JSONArray(); }
    }

    synchronized void remove(String id) {
        try {
            JSONArray items = items(), next = new JSONArray();
            for (int i = 0; i < items.length(); i++) if (!items.getJSONObject(i).getString("id").equals(id)) next.put(items.getJSONObject(i));
            prefs.edit().putString("items", next.toString()).commit();
        } catch (Exception ignored) { }
    }
}
