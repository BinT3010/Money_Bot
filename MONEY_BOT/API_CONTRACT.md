# Current HTTP interface

The [OpenAPI export](openapi.json) lists the development server routes and
request schemas. A local server also serves interactive API documentation at
`/docs`. For hosted demos, set `MONEYBOT_ALLOW_REGISTRATION=1` alongside
`MONEYBOT_SIGN_IN_ONLY=1` to allow self-registration. Data routes still require
a session token.

| Method | Path |
|---|---|
| GET | `/api/health` |
| POST | `/api/auth/register` (when registration is enabled) |
| POST | `/api/auth/login` |
| POST | `/api/auth/logout` |
| POST | `/api/auth/change-password` |
| GET, PUT | `/api/auth/appearance` |
| GET | `/api/categories` |
| GET | `/api/bills` |
| POST | `/api/bills` |
| PUT | `/api/bills/{bill_id}` |
| DELETE | `/api/bills/{bill_id}` |
| POST | `/api/bills/{bill_id}/pay` |
| GET | `/api/summary` |
| GET | `/api/summary/history` |
| GET | `/api/budgets/{month}` |
| PUT | `/api/budgets/{month}` |
| GET | `/api/budgets/{month}/suggestions` |
| GET | `/api/chat/{sid}` |
| POST | `/api/chat/{sid}` |
| POST | `/api/chat/{sid}/receipt` |
| POST | `/api/receipt/items` |
| POST | `/api/chat/{sid}/notification` (bổ sung, feature/momo-notification) |
| GET | `/api/transactions` |
| POST | `/api/transactions` |
| PUT | `/api/transactions/{rid}` |
| DELETE | `/api/transactions/{rid}` |

Registration and login accept an `email` and `password` as JSON and return a `token`. Send
`Authorization: Bearer <token>` on authenticated requests. Uploads to
`/api/chat/android/receipt` use a multipart field named `file`. Receipt
uploads and chat actions require an `Idempotency-Key`. Reuse the same key
when retrying the same request.

API errors use a `{"message": ...}` response. Keep existing fields, status
codes, and error envelopes compatible.

For receipt drafts, `receipt_total_vnd` is the verified printed total and
`amount_vnd` is the editable amount to record. If a printed total can be
reconciled with an advance and signed balance, `receipt_payment` contains
`total_vnd`, `advance_vnd`, and `balance_vnd` as shown on the bill.

The active receipt draft's OCR text is available as `ocr_text` on
`GET /api/chat/{sid}`. To replace an active draft, include the multipart
fields `replace_draft_id` and `replace_draft_version` with the new upload.
An unreadable upload keeps the previous draft. A stale replacement returns
HTTP `409`.

## Receipt item classification

`POST /api/receipt/items` accepts the account's Bearer token and a JSON body.

```json
{"text":"HÓA ĐƠN\nBÁNH MÌ 25.000\nNƯỚC RỬA CHÉN 41.500\nTỔNG CỘNG 66.500"}
```

Example response for this synthetic receipt.

```json
{
  "items": [
    {"name":"BÁNH MÌ","source_lines":[2],"amount_text":"25.000","category_id":"food"},
    {"name":"NƯỚC RỬA CHÉN","source_lines":[3],"amount_text":"41.500","category_id":"shopping"}
  ]
}
```

`source_lines` are one-based line numbers in the submitted text. The category
or printed amount may be `null` when unclear. A price on the next line is
included only when that line contains the price by itself. The response
can retain verified items when other suggestions have invalid evidence.
Expenses are saved through the explicit chat confirmation action.

The classification endpoint returns `503` when the service configuration is
missing or invalid and `502` for provider failures, invalid response formats,
or a response where every proposed item fails verification. A valid empty list
means the provider found no identifiable line items.

See the [demo instructions](README.md#build-apk-cho-máy-chủ-https) for Android
installation and hosted account provisioning.
