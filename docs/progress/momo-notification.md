# MoMo notification capture (feature/momo-notification)

Branch cut from main 810247c on 2026-11-26, at the user's request (one branch per
new feature). This feature is not yet listed in docs/BRANCH_TASKS.md, so the
integrator and team need to review it before it goes into staging.

## Flow

1. Android `MomoNotificationListener` (a NotificationListenerService) reads
   notifications from package `com.mservice.momotransfer` only.
2. `MomoNotificationParser` keeps only clear debits: one amount (a balance amount
   is ignored), plus recipient/merchant, note ("Lời nhắn"/"Nội dung"/"ND") and the
   date in Asia/Ho_Chi_Minh. It skips incoming money, refunds, promotions, OTPs and
   messages with several amounts.
3. `MomoInbox` (SharedPreferences `moneybot_momo`, max 50) stores the parsed
   fields only, never the raw notification text. Entries are deduplicated by a
   hash of the notification key, time and content. It holds suggestions only and
   is not a financial store.
4. The "Thêm khoản chi" tab shows a "Thông báo MoMo" card. "Tạo bản nháp" calls
   `POST /api/chat/{sid}/notification`, which creates an existing Chat draft
   (`record_expense`); nothing is written yet. The user edits it and taps
   "Xác nhận lưu" through the existing confirm/idempotency path. The saved
   expense then appears in Stats/Budget like any other expense.

## API addition (additive, needs team review)

`POST /api/chat/{sid}/notification`, with Bearer auth and an Idempotency-Key.
Body: `{source: "momo", amount_vnd: int, date: "yyyy-MM-dd", note?: str<=300, merchant?: str<=120}`.
Extra fields are rejected (422). The response is the same snapshot as
`/api/chat/{sid}/receipt`. The request is rejected (400) while another draft or
pending write exists. The category comes from the note through the existing
TeamClassifier. If the note is empty, the description is "Chi tiêu MoMo" and the
user must pick a category: no classification from the merchant name alone.

## Tests (own files)

- backend/tests/test_momo_notification.py: draft only, then confirm, then one
  row; empty note requires a category choice; same-key replay; open-draft
  rejection; invalid inputs; auth.
- android/.../MomoNotificationTest.java: parser debit/credit/promo/OTP/multiple
  amount cases, Vietnam-timezone date, listener dedupe, no raw text stored,
  inbox limit.

## Limitations and remaining work

- I wrote the notification patterns by hand. **No real MoMo notification samples
  were used.** The real format must be collected (anonymised) and the parser
  adjusted, with a held-out set kept for measuring accuracy. No accuracy claim
  is made.
- The package name `com.mservice.momotransfer` still needs confirming on a real
  device.
- Not verified on an emulator or real device with MoMo installed. Robolectric
  only covers parsing and storage.
- Google Play restricts notification-listener use, so a policy declaration is
  needed before publishing.
- ChatScreen.java (owned by expense-capture) got one line to render the card.
  AndroidManifest got the service entry, a shared-file change for the
  integrator to review.
