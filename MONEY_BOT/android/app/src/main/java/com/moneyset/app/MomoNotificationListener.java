package com.moneyset.app;

import android.app.Notification;
import android.os.Bundle;
import android.service.notification.NotificationListenerService;
import android.service.notification.StatusBarNotification;

/** Chỉ đọc thông báo của app MoMo; thông báo của app khác bị bỏ qua ngay, không lưu gì. */
public class MomoNotificationListener extends NotificationListenerService {
    @Override public void onNotificationPosted(StatusBarNotification sbn) {
        if (sbn == null || !MomoNotificationParser.PACKAGE.equals(sbn.getPackageName())) return;
        handle(new MomoInbox(this), sbn.getKey(), sbn.getPostTime(), sbn.getNotification());
    }

    static boolean handle(MomoInbox inbox, String key, long postedAt, Notification notification) {
        if (notification == null || notification.extras == null) return false;
        Bundle extras = notification.extras;
        String title = text(extras, Notification.EXTRA_TITLE);
        String body = text(extras, Notification.EXTRA_BIG_TEXT);
        if (body.isEmpty()) body = text(extras, Notification.EXTRA_TEXT);
        MomoNotificationParser.Capture capture = MomoNotificationParser.parse(title, body, postedAt);
        return capture != null && inbox.add(MomoInbox.id(key, postedAt, title, body), capture);
    }

    private static String text(Bundle extras, String name) {
        CharSequence value = extras.getCharSequence(name);
        return value == null ? "" : value.toString();
    }
}
