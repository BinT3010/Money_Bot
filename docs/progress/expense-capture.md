# Expense capture handoff — 2026-11-12

Branch: feature/expense-capture. PR base: staging (51e224d when work started).
No changes were merged into staging or main by this feature worker.

## Implemented

- Java draft rendering/editing and manual transaction forms expose merchant as a
  separate optional field. Existing merchant values reopen correctly; blank form
  values explicitly clear them. Missing/null values are shown as unset.
- Vietnamese text accepts explicit `; cửa hàng: ...`, `; cua hang: ...`,
  `; merchant: ...` or `; store: ...` metadata. Merchant-only follow-ups preserve
  description/category. Merchant text is excluded from intent and amount parsing.
- Receipt extraction accepts explicit seller labels or a seller header before a
  receipt title. It does not invent a merchant from an arbitrary product line.
  Identified merchant lines are excluded from category evidence.
- Missing, invalid or ambiguous receipt dates require correction; OCR no longer
  silently substitutes today. Text expenses may still propose today visibly.
- Negative totals (leading minus, accounting parentheses or trailing minus),
  competing totals and foreign currency require correction rather than saving a
  guessed positive VND amount. Cash/change/subtotal remain excluded.
- Draft correction, stale versions, upload replay, cancellation and no write
  before confirmation are covered through API/Java integration tests.

Shared prerequisite: one allowlist entry in money_chat/engine.py permits editing
existing merchant fields. No new model/column/schema migration, endpoint, transport,
financial store or navigation changes. Reference implementations were untouched.

## Verification evidence

Full local verifier at source f59e065 passed 186 Python tests, the 81 existing
strict evaluation cases, 10 Java integration tests, debug build and lint. The
subsequent null-rendering fix has independent review approval at a0c76ef; full
verification is repeated on the final PR head. Use current PR checks/artifacts
and verification.json for final-head evidence, not historical counts alone.

Commands (Python 3.12, existing pinned dependencies, JDK 17/SDK 35/build-tools34):

```sh
python MONEY_BOT/scripts/verify.py --out /tmp/capture-verification
python MONEY_BOT/evaluation/capture/measure.py MONEY_BOT/evaluation/capture/data/dev.json --out /tmp/capture-dev.json
python MONEY_BOT/evaluation/capture/measure.py MONEY_BOT/evaluation/capture/data/heldout.json --out /tmp/capture-heldout.json --require-field-targets
```

The final command **intentionally exits 1** for the starter sample because coverage
requirements are not met; it is not a regression-test failure. Benchmark source,
data layout, limits and matching rules are in evaluation/capture/README.md.

Held-out measurement at clean source a0c76ef (unchanged labels, no tuning on outputs):

| Source | Amount | Date | Merchant | Category |
|---|---|---|---|---|
| 12 synthetic OCR receipt images | 12/12 | 12/12 | 10/12 | 12/12 |
| 12 synthetic text inputs | 12/12 | 12/12 | 12/12 | 12/12 |

Two merchant whitespace recognition errors are retained, not patched using the
held-out answers. Maximum receipt API latency in that local run was 477.38 ms;
this excludes network transport and Android rendering. Measurements report commit,
dirty state, environment, per-case errors/timing and category confusion matrices.

## Remaining acceptance work / limitations

- The starter held-out set is deliberately small and synthetic. It does not meet
  >=50 receipt / >=20 sentence requirements, required receipt category coverage,
  or establish accuracy on diverse authentic photographs/scans/language.
- Expand independent labeled evaluation data with safe provenance; do not tune on
  the current held-out set. Never inflate the sample with duplicates just to pass.
- Full report acceptance remains false. Device/network latency needs an actual
  end-to-end measurement; no physical phone test was performed.
- The field benchmark does not measure confirmation/correction objective 1.3;
  those flows have separate API/UI regression coverage.
- Legacy unrecognized seller formats may remain unset; users can edit them. OCR
  errors are still possible and confirmation is always required.
- Final acceptance reporting/human trials remain with experiment/evaluation.

## Integration

Independent reviewer approved source a0c76ef against staging51e224d after requesting
and verifying signed-total, merchant-intent and benchmark-claim fixes. This is an
agent review, not an independent real-world accuracy study. Re-review affected
changes if staging advances. The integrator must verify the exact merge candidate;
the worker opens a staging PR and does not self-merge or delete branches.

## Requested warning and amount styling — 2026-11-13

Explicit user request expands presentation changes across the shared UI helpers
and budget/bills/statistics screens on this branch. Warning/error/pending cards
use a pale-red fill, red border and red text. Structured expense amounts are red;
positive available/remaining budget is green, negative balances red, zero neutral.
The total budget input is green. Loading/informational status resets old error
styles, and empty status cards are hidden. No income model, arithmetic, storage
or backend contract was added. These are presentation changes only. Existing
Python/evaluation/Java checks and APK build/lint passed during development; use
latest PR CI for the committed head. Updated build is installed with -r to retain
the existing emulator account and app data.

## Reconciliation with bills staging — 2026-11-13

Merged staging6eaf8c3 into this feature branch after the bills work landed.
Kept the complete staged bills UI: edit/stop/resume, actual payments/linking,
paging/history, reconciliation, reminders and timezone handling. Reapplied the
requested warning cards and amount colors to the new rendering methods; success
messages use the shared status helper so they do not remain hidden after an empty
status card. No staged bills behavior was intentionally removed.

The automatic engine merge retains both merchant editing and the new queued
expense behavior. Three cross-feature API regressions cover preserving different
merchants across queued expenses, editing the current merchant to cancel a queued
switch, and retyping the same expense with an updated merchant. Focused capture
and draft-switch checks:34 passed. Full verification and independent review are
required on this reconciled head before integration. This operation updates the
feature PR only; remote staging and main are not merged by the worker.

Reconciled source13f1fb3 passed full local verification on a clean checkout:
198 Python tests,81 existing evaluation cases,14 Java integration tests (including
all four new bills-screen flows), debug build and lint. Independent reviewer
approved that exact source against staging6eaf8c3, confirming the full staged bills
workflow and queued-draft changes were retained. Current PR checks verify the
published head; no staging/main push or emulator reinstall is part of reconciliation.

## Android receipt OCR and memory measurements — 2026-12-11

`feature/mobile-receipt-ocr` starts from staging `444f1e9`. In the expense chat,
**Quét** opens the camera, image picker, or PDF picker. **Xem văn bản OCR** opens
the recognized text with selection and a copy action while the draft is active.
The Java app sends original image bytes to the existing FastAPI OCR service.
Saving an expense still requires explicit confirmation.

Android stages the selected content into a private file and sends the multipart
request in fixed-length streaming mode. Preparation and transport each use an
8 KiB buffer. Upload retry keeps the file and idempotency key across app restarts.
The camera writes full-size JPEG output to a temporary file with a per-URI grant.
See [Android camera intent](https://developer.android.com/reference/android/provider/MediaStore#ACTION_IMAGE_CAPTURE)
and [HTTP streaming mode](https://developer.android.com/reference/java/net/HttpURLConnection#setFixedLengthStreamingMode(long)).

### Emulator memory

Measured the `com.moneyset.app` process on Android 15 (API 35, Google APIs x86_64,
2,560 MiB guest RAM) against the same local backend and isolated test account.
Compared the staging APK with the APK built from `3290a2a`, using the same synthetic
4,000 × 4,608 JPEG (10,444,836 bytes) selected through the system picker. Each
build had a small-fixture warmup and three large-image runs, with a fresh app
process and a cleared draft for each run. The OCR result returned 45,000 VND,
2026-12-11 and CAFE AN in all six large-image runs.

Sampled `adb shell dumpsys meminfo -s <pid>` immediately before file selection
and 53–55 times in the following four seconds. Values are medians across runs.
PSS is proportional set size, which counts each process's share of shared pages.
The figures cover the Android app process.

| Measurement | Staging | Streaming build |
| --- | ---: | ---: |
| PSS before file selection | 38.11 MiB | 41.21 MiB |
| Peak sampled PSS (range) | 83.60 MiB (79.76–87.60) | 47.62 MiB (47.39–47.63) |
| PSS increase from pre-selection to peak | 45.55 MiB | 6.40 MiB |
| Java heap PSS increase from pre-selection to peak | 40.21 MiB | 1.05 MiB |
| Peak sampled RSS | 182.86 MiB | 146.92 MiB |
| File selection to draft observed through the API | 1.89 s | 2.11 s |

Peak PSS fell 43%, and the PSS increase during the sampled window fell 86%.
The timings describe these runs on this host and include the existing backend OCR.
The test covers one near-limit image and one smaller image on a single emulator.

### Verification

On the API 35 emulator, captured a synthetic receipt through the Android camera
using its image-file feed. The draft correctly showed CAFE AN, 45,000 VND and
2026-12-11. The OCR text remained available after rotating the emulator. The
account had zero expenses before confirmation and one 45,000 VND expense
afterward. Canceling a camera capture returned to chat, and canceling the gallery
and scanned-PDF drafts produced zero saved expenses. The app displayed the
10 MiB limit when a JPEG exceeded the limit by one byte. The draft and pending
upload were both absent after rejection.

`python MONEY_BOT/scripts/verify.py --out <output-directory>` passed 210 Python
tests, 81 strict evaluation cases, 27 Java tests, the debug APK build, and lint
(zero errors, 22 warnings). The Java upload tests exercise the camera content URI,
byte-identical multipart retry with the same key, and an over-limit stream that
leaves no partial pending request.

## School LLM credential setup — 2026-12-15

The opt-in backend receipt CLI reads the API key through
`MONEY_CHAT_AI_KEY_FILE`, using a local file outside the checkout. It sends the
key in a Bearer header to the configured chat-completions URL and rejects
redirects. Git ignores `llm-api`, and the source archive excludes it.

The CLI accepts receipt OCR text and returns reviewable item and category
suggestions with source lines. The Android upload and confirmation flow continue
to use the existing FastAPI service. The mock-gateway tests cover file-based
authentication, source checks and redirect rejection.

Live verification used `https://api-fit.hcmus.edu.vn/v1/chat/completions` and
`Qwen3.6-27B`. The gateway rejected Python's default user agent. The client now
identifies itself as Money Bot. The connection check and synthetic mixed receipt
passed, returning Food for bread and Shopping for dishwashing liquid. The key
file stayed outside Git and only synthetic text was submitted for verification.

## Android demo on Wi-Fi — 2026-12-15

`MONEY_BOT/scripts/DEMO.py` launches the FastAPI service with a separate data
directory. It binds to loopback by default. On the demo host it runs as a user
service bound to the Wi-Fi address, with port 8080 allowed from the local subnet.

The debug APK in `MONEY_BOT/dist` uses that LAN address as its initial API URL.
The login screen lets users change it, and Gradle's `moneybotApiBase` property
sets the initial address for other builds. The signed APK installed on the
Android 15 emulator, where a fresh profile showed the LAN URL and the emulator
received HTTP 200 from the demo API health endpoint.

## School LLM item suggestions in the Android demo — 2026-12-15

The APK can classify pasted receipt text or editable OCR text. The authenticated
API forwards only that text to the configured school model and returns reviewed
line evidence for its suggestions. Calling it leaves the expense draft and
financial history intact. The existing confirmation still owns financial writes.

The updated APK imports its server settings and optional CA from a text file.
The demo runs in a KVM guest with HTTPS, separate data and school credentials
injected using systemd. A separate demo key controls access to the classification
endpoint when its SHA-256 hash file is configured. The APK and repository ship
without either credential or a preconfigured server address.

The live guest API classified synthetic bread and dishwashing liquid as Food
and Shopping. The test rejected both missing and incorrect demo keys, verified
the private CA requirement, and compared the chat and financial state before
and after classification.

## Internet demo through an HTTPS tunnel — 2026-12-15

The existing KVM guest serves the demo through an outbound Cloudflare Quick
Tunnel. Cloudflared validates the guest's TLS certificate. Before the tunnel
starts, the guest enables its demo-key middleware for every HTTP request,
including registration and login. The middleware rejects anonymous requests
before routing and disables caching of all responses. The installed accounts
still require their own Bearer session tokens.

Android 2.2.0 sends its imported demo key on HTTPS requests. The remote setup
file uses the temporary public hostname and includes the demo key. Neither
that hostname nor the keys are compiled into the APK. The server credential
for the school model stays with the VM.

## Install and sign in — 2026-12-15

The hosted Android build starts at email and password. Its Gradle build sets
the public HTTPS endpoint. The default development build continues to import a
configuration file. A hosted upgrade switches servers after outstanding requests
have finished.

The guest uses hosted sign-in mode. The operator provisions accounts from the
server, public registration is closed, and receipt functions require the
account's session token. The public HTTPS smoke test signed in to an assigned
account without a shared demo key, verified authenticated receipt classification,
and checked that logout revoked the session. The first sign-in build uses the
existing temporary Quick Tunnel hostname.

## Upgrade compatibility — 2026-12-16

Version 2.3.1 preserves the original emulator address for a saved session or
pending receipt from an earlier build that left its address implicit. The
hosted build applies its configured address after pending requests are resolved
and the app opens again. Two hosted-build regression tests passed for legacy
sessions and receipt retries.
