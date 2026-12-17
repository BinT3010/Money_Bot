package com.moneyset.app;

import android.content.Context;
import android.content.SharedPreferences;
import org.json.JSONArray;
import org.json.JSONObject;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.util.Map;

/** Hàng chờ khoản MoMo CHƯA xác nhận trên máy. Không phải sổ tài chính: chỉ giữ trường đã tách,
 * không giữ nguyên văn thông báo; khoản chỉ được ghi khi người dùng xác nhận bản nháp trên server. */
final class MomoInbox {
    static final String PREFS = "moneybot_momo";
    static final int LIMIT = 50;
    private static final Object LOCK = new Object();
    private final SharedPreferences prefs;
    private final String accountKey;

    MomoInbox(Context context) { this(context, accountKey(context)); }

    MomoInbox(Context context, String accountKey) {
        prefs = context.getApplicationContext().getSharedPreferences(PREFS, Context.MODE_PRIVATE);
        this.accountKey = accountKey;
    }

    static String accountKey(Context context) {
        Map<String, ?> session = context.getSharedPreferences("moneybot", Context.MODE_PRIVATE).getAll();
        for (String field : new String[]{"base", "email", "token"}) {
            if (!(session.get(field) instanceof String) || ((String) session.get(field)).isEmpty()) return "";
        }
        return "items:" + session.get("base") + "\n" + session.get("email");
    }

    String accountKey() { return accountKey; }

    /** id ổn định từ khóa thông báo + thời điểm + nội dung: thông báo lặp lại không tạo mục thứ hai. */
    static String id(String notificationKey, long postedAt, String title, String text) {
        try {
            byte[] hash = MessageDigest.getInstance("SHA-256").digest((notificationKey + "|" + postedAt + "|" + title + "|" + text).getBytes(StandardCharsets.UTF_8));
            StringBuilder out = new StringBuilder();
            for (int i = 0; i < 12; i++) out.append(String.format("%02x", hash[i]));
            return out.toString();
        } catch (Exception e) { throw new IllegalStateException(e); }
    }

    boolean add(String id, MomoNotificationParser.Capture c) {
        if (accountKey.isEmpty()) return false;
        synchronized (LOCK) {
            try {
                JSONArray items = items();
                for (int i = 0; i < items.length(); i++) if (items.getJSONObject(i).getString("id").equals(id)) return false;
                JSONArray next = new JSONArray();
                next.put(new JSONObject().put("id", id).put("amount_vnd", c.amountVnd).put("merchant", c.merchant).put("note", c.note).put("date", c.date));
                for (int i = 0; i < items.length() && next.length() < LIMIT; i++) next.put(items.getJSONObject(i));
                return prefs.edit().putString(accountKey, next.toString()).commit();
            } catch (Exception e) { return false; }
        }
    }

    JSONArray items() {
        if (accountKey.isEmpty()) return new JSONArray();
        try { return new JSONArray(prefs.getString(accountKey, "[]")); } catch (Exception e) { return new JSONArray(); }
    }

    boolean remove(String id) {
        if (accountKey.isEmpty()) return false;
        synchronized (LOCK) {
            try {
                JSONArray items = items(), next = new JSONArray();
                for (int i = 0; i < items.length(); i++) if (!items.getJSONObject(i).getString("id").equals(id)) next.put(items.getJSONObject(i));
                return next.length() == items.length() || prefs.edit().putString(accountKey, next.toString()).commit();
            } catch (Exception e) { return false; }
        }
    }
}
