package com.moneyset.app;

import java.text.Normalizer;
import java.time.Instant;
import java.time.ZoneId;
import java.util.Locale;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/** Tách số tiền/người nhận/lời nhắn từ thông báo TRỪ tiền của MoMo. Chỉ là gợi ý cho bản nháp;
 * server vẫn kiểm tra và người dùng phải xác nhận. Mẫu cần đối chiếu thêm với thông báo thật. */
final class MomoNotificationParser {
    static final String PACKAGE = "com.mservice.momotransfer";
    static final ZoneId ZONE = ZoneId.of("Asia/Ho_Chi_Minh");

    static final class Capture {
        final long amountVnd; final String merchant, note, date;
        Capture(long amountVnd, String merchant, String note, String date) {
            this.amountVnd = amountVnd; this.merchant = merchant; this.note = note; this.date = date;
        }
    }

    private static final Pattern MONEY = Pattern.compile("([-+]?)\\s*(\\d{1,3}(?:[.,]\\d{3})+|\\d+)\\s*(?:đ|vnđ|vnd|₫|dong|đồng)(?![\\p{L}\\d])", Pattern.CASE_INSENSITIVE | Pattern.UNICODE_CASE);
    private static final Pattern NOTE = Pattern.compile("(?:lời nhắn|loi nhan|nội dung|noi dung|nd|tin nhắn|tin nhan)\\s*[:：]\\s*[\"“]?([^\"”\\n]+?)[\"”]?\\s*(?:[.\\n]|$)", Pattern.CASE_INSENSITIVE | Pattern.UNICODE_CASE);
    private static final Pattern TARGET = Pattern.compile("(?:\\bcho|\\btới|\\btoi|\\bđến|\\bden|\\btại|\\btai)\\s+(.+?)(?=\\s+(?:lúc|luc|vào|vao|với|voi|thành công|thanh cong|lời nhắn|loi nhan|nội dung|noi dung)\\b|[.,;\\n]|$)", Pattern.CASE_INSENSITIVE | Pattern.UNICODE_CASE);

    static String fold(String text) {
        String t = Normalizer.normalize(text.toLowerCase(Locale.ROOT), Normalizer.Form.NFD).replace("đ", "d");
        return t.replaceAll("\\p{M}+", "");
    }

    /** null khi không phải khoản chi rõ ràng (tiền vào, quảng cáo, OTP, thiếu số tiền...). */
    static Capture parse(String title, String text, long postedAtMillis) {
        String full = ((title == null ? "" : title) + "\n" + (text == null ? "" : text)).trim();
        if (full.isEmpty()) return null;
        String f = fold(full);
        boolean credit = f.contains("nhan duoc") || f.contains("nhan tien") || f.contains("da nhan") || f.contains("hoan tien")
            || f.contains("cong tien") || f.contains("nap tien vao vi") || f.contains("tien vao") || f.contains("otp");
        boolean promo = f.contains("uu dai") || f.contains("khuyen mai") || f.contains("voucher") || f.contains("giam gia");
        // Bỏ qua số dư ("Số dư: 1.200.000đ"); còn hơn một số tiền thì không đoán, để người dùng tự nhập.
        Matcher money = MONEY.matcher(full);
        int end = -1, count = 0; String sign = "", digits = "";
        while (money.find()) {
            String before = fold(full.substring(Math.max(0, money.start() - 12), money.start()));
            if (before.contains("so du") || before.matches("(?s).*\\bsd\\s*[:：]?\\s*$")) continue;
            if (count++ == 0) { end = money.end(); sign = money.group(1); digits = money.group(2); }
        }
        if (count != 1) return null;
        boolean debitWord = f.contains("thanh toan") || f.contains("chuyen tien") || f.contains("da chuyen") || f.contains("tru tien")
            || f.contains("da tra") || f.contains("rut tien") || (f.contains("giao dich") && f.contains("thanh cong"));
        if ("+".equals(sign) || credit || (promo && !"-".equals(sign))) return null;
        if (!debitWord && !"-".equals(sign)) return null;
        long amount;
        try { amount = Long.parseLong(digits.replace(".", "").replace(",", "")); }
        catch (NumberFormatException e) { return null; }
        if (amount <= 0 || amount > 1_000_000_000_000L) return null;
        String note = "";
        Matcher n = NOTE.matcher(full);
        if (n.find()) note = clip(n.group(1).trim(), 300);
        String merchant = "";
        Matcher t = TARGET.matcher(full.substring(end));
        if (t.find()) merchant = clip(t.group(1).trim().replaceAll("^[\"“]|[\"”]$", ""), 120);
        String date = Instant.ofEpochMilli(postedAtMillis).atZone(ZONE).toLocalDate().toString();
        return new Capture(amount, merchant, note, date);
    }

    private static String clip(String value, int max) { return value.length() <= max ? value : value.substring(0, max); }
}
