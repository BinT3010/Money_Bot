package com.mservice.momotransfer;

import android.app.Activity;
import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;

public class PostDemo extends BroadcastReceiver {
    @Override
    public void onReceive(Context context, Intent intent) {
        String title;
        String text;
        int id;
        switch (intent.getStringExtra("sample")) {
            case "debit":
                title = "Thanh toán thành công";
                text = "Bạn đã thanh toán 45.000đ cho Quán Demo. Lời nhắn: ăn bún bò";
                id = 1;
                break;
            case "incoming":
                title = "Nhận tiền";
                text = "Bạn đã nhận được 200.000đ từ Tài khoản Demo";
                id = 2;
                break;
            case "otp":
                title = "MoMo";
                text = "Mã OTP của bạn là 000001";
                id = 3;
                break;
            case "promo":
                title = "Ưu đãi";
                text = "Giảm giá 20.000đ khi thanh toán hóa đơn điện";
                id = 4;
                break;
            default:
                throw new IllegalArgumentException("Unknown synthetic test sample");
        }
        NotificationManager manager = context.getSystemService(NotificationManager.class);
        manager.createNotificationChannel(new NotificationChannel("demo", "Giao dịch mô phỏng",
                                                                  NotificationManager.IMPORTANCE_DEFAULT));
        manager.notify(id, new Notification.Builder(context, "demo")
            .setSmallIcon(android.R.drawable.ic_dialog_info).setContentTitle(title).setContentText(text)
            .setStyle(new Notification.BigTextStyle().bigText(text)).build());
        setResultCode(Activity.RESULT_OK);
    }
}
