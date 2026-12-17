/* Smart Money Bot — Static GitHub Pages Interactivity & Localization
   All preview data lives strictly in memory; no network calls or backend persistence. */
(function () {
  'use strict';

  const CATEGORIES = [
    { id: 'food', vi: 'Ăn uống', en: 'Food & drinks', color: '#4F46E5', avg: 2100000 },
    { id: 'shopping', vi: 'Tiêu dùng/Mua sắm', en: 'Shopping', color: '#0EA5E9', avg: 1050000 },
    { id: 'transport', vi: 'Đi lại', en: 'Transport', color: '#10B981', avg: 680000 },
    { id: 'utilities', vi: 'Hóa đơn tiện ích', en: 'Utilities', color: '#F59E0B', avg: 1550000 },
    { id: 'entertainment', vi: 'Giải trí', en: 'Entertainment', color: '#EC4899', avg: 590000 },
    { id: 'other', vi: 'Khác', en: 'Other', color: '#64748B', avg: 350000 }
  ];
  const CAT_MAP = Object.fromEntries(CATEGORIES.map((c) => [c.id, c]));
  const SAMPLE_AVG_SUM = CATEGORIES.reduce((s, c) => s + c.avg, 0); // 6,320,000

  // Exact 25 routes from MONEY_BOT/API_CONTRACT.md
  const API_ROUTES = [
    { g: 'core', m: 'GET', p: '/api/health', en: 'Health check & server status', vi: 'Kiểm tra trạng thái máy chủ' },
    { g: 'core', m: 'POST', p: '/api/auth/register', en: 'Register account (dev & config-file demo)', vi: 'Đăng ký tài khoản (dev & bản tệp cấu hình)' },
    { g: 'core', m: 'POST', p: '/api/auth/login', en: 'Sign in with email/password; returns Bearer token', vi: 'Đăng nhập bằng email/mật khẩu; trả Bearer token' },
    { g: 'core', m: 'POST', p: '/api/auth/logout', en: 'Revoke current session token', vi: 'Đăng xuất và hủy phiên hiện tại' },
    { g: 'core', m: 'POST', p: '/api/auth/change-password', en: 'Change password and invalidate active sessions', vi: 'Đổi mật khẩu và hủy các phiên đang hoạt động' },
    { g: 'core', m: 'GET', p: '/api/categories', en: 'List the six fixed category codes & labels', vi: 'Lấy danh sách sáu mã danh mục cố định' },
    { g: 'chat', m: 'GET', p: '/api/chat/{sid}', en: 'Fetch current chat session state & open draft', vi: 'Lấy trạng thái phiên chat và bản nháp đang mở' },
    { g: 'chat', m: 'POST', p: '/api/chat/{sid}', en: 'Send, edit, confirm, cancel, or retry draft (Idempotency-Key)', vi: 'Gửi, sửa, xác nhận, hủy hoặc thử lại bản nháp (Idempotency-Key)' },
    { g: 'chat', m: 'POST', p: '/api/chat/{sid}/receipt', en: 'Upload image/PDF receipt (multipart field "file") for OCR draft', vi: 'Tải ảnh/PDF hóa đơn (trường "file") tạo bản nháp OCR' },
    { g: 'chat', m: 'POST', p: '/api/receipt/items', en: 'Optional LLM line-item classification on OCR text (suggestions only)', vi: 'Tùy chọn phân loại từng món từ văn bản OCR bằng LLM (chỉ gợi ý)' },
    { g: 'chat', m: 'POST', p: '/api/chat/{sid}/notification', en: 'Create draft from parsed MoMo debit fields (additive)', vi: 'Tạo bản nháp từ trường thông báo trừ tiền MoMo (bổ sung)' },
    { g: 'tx', m: 'GET', p: '/api/transactions', en: 'List confirmed transactions (filtered by account)', vi: 'Liệt kê giao dịch đã xác nhận của tài khoản' },
    { g: 'tx', m: 'POST', p: '/api/transactions', en: 'Create a manual expense transaction', vi: 'Tạo khoản chi thủ công' },
    { g: 'tx', m: 'PUT', p: '/api/transactions/{rid}', en: 'Update an expense (null keeps merchant; "" clears it)', vi: 'Sửa khoản chi (null giữ cửa hàng; "" xóa cửa hàng)' },
    { g: 'tx', m: 'DELETE', p: '/api/transactions/{rid}', en: 'Delete an unlinked expense (bill-linked rows are locked)', vi: 'Xóa khoản chi chưa liên kết (khoản gắn hóa đơn bị khóa)' },
    { g: 'budget', m: 'GET', p: '/api/summary', en: 'Monthly total, category breakdown & server warning levels', vi: 'Tổng chi tháng, phân bố danh mục và mức cảnh báo từ server' },
    { g: 'budget', m: 'GET', p: '/api/summary/history', en: 'Multi-month history totals & counts (used for 6-month chart)', vi: 'Lịch sử tổng chi & số giao dịch nhiều tháng (biểu đồ 6 tháng)' },
    { g: 'budget', m: 'GET', p: '/api/budgets/{month}', en: 'Fetch total budget, threshold (1–99%), and category limits', vi: 'Lấy ngân sách tổng, mốc cảnh báo (1–99%) và hạn mức danh mục' },
    { g: 'budget', m: 'PUT', p: '/api/budgets/{month}', en: 'Save budget; rejects when sum of limits exceeds total', vi: 'Lưu ngân sách; từ chối nếu tổng hạn mức vượt ngân sách tổng' },
    { g: 'budget', m: 'GET', p: '/api/budgets/{month}/suggestions', en: 'Compute 3-month limit suggestions & basis (unsaved)', vi: 'Tính gợi ý hạn mức từ 3 tháng trước kèm căn cứ (chưa lưu)' },
    { g: 'bills', m: 'GET', p: '/api/bills', en: 'Paginated periods, schedules, reminders & obligation reconciliation', vi: 'Kỳ hóa đơn phân trang, lịch, nhắc hạn và đối chiếu nghĩa vụ' },
    { g: 'bills', m: 'POST', p: '/api/bills', en: 'Create a monthly recurring bill schedule (does not record spend)', vi: 'Tạo lịch hóa đơn lặp hằng tháng (chưa ghi chi)' },
    { g: 'bills', m: 'PUT', p: '/api/bills/{bill_id}', en: 'Edit schedule or resume a stopped schedule', vi: 'Sửa lịch hoặc tiếp tục lịch đã ngừng' },
    { g: 'bills', m: 'DELETE', p: '/api/bills/{bill_id}', en: 'Delete unpaid schedule or stop while keeping paid history', vi: 'Xóa lịch chưa trả hoặc ngừng nhưng giữ lịch sử đã trả' },
    { g: 'bills', m: 'POST', p: '/api/bills/{bill_id}/pay', en: 'Record actual paid amount or link an existing utilities expense', vi: 'Xác nhận số tiền thực trả hoặc liên kết khoản chi tiện ích có sẵn' }
  ];

  // Synthetic receipt directly from MONEY_BOT/API_CONTRACT.md
  const SAMPLE_OCR_TEXT = [
    'HÓA ĐƠN',
    'BÁNH MÌ 25.000',
    'NƯỚC RỬA CHÉN 41.500',
    'TỔNG CỘNG 66.500'
  ].join('\n');

  const SAMPLE_OCR_ITEMS = [
    { name: 'BÁNH MÌ', line: 2, amount: '25.000', cat: 'food' },
    { name: 'NƯỚC RỬA CHÉN', line: 3, amount: '41.500', cat: 'shopping' }
  ];

  const I18N = {
    en: {
      _title: 'Smart Money Bot — Confirmation-First Personal Expense Assistant',
      skip: 'Skip to main content',
      'brand.sub': 'CSC10014 · Group 6',
      'nav.features': 'Features',
      'nav.formula': 'Budget Math',
      'nav.arch': 'Architecture',
      'nav.api': 'API',
      'nav.start': 'Setup',
      'nav.scope': 'Scope',
      'nav.team': 'Team',
      'nav.repo': 'View on GitHub',
      'hero.eyebrow': 'Android Java · Python FastAPI · Local ONNX OCR',
      'hero.title': 'Expense tracking that asks before it saves.',
      'hero.lead': 'Capture Vietnamese chat messages, receipt photos, PDFs, or MoMo debit alerts as editable drafts. Every VND total, budget limit, warning, and recurring bill lives in one FastAPI backend — nothing is persisted until you confirm.',
      'hero.ctaStart': 'Run Locally',
      'hero.ctaPreview': 'Try Interactive Preview',
      'hero.ctaApk': 'Debug APK ↗',
      'hero.fact1': 'Fixed category codes, integer VND only',
      'hero.fact2': 'Explicit confirm + Idempotency-Key',
      'hero.fact3': 'RapidOCR ONNX for images & PDFs',
      'hero.fact4': 'Isolated SQLite · Asia/Ho_Chi_Minh',
      'preview.badge': 'Interactive preview · Sample data only · No backend calls',
      'preview.refresh': 'Reset',
      'feat.kicker': 'Core Capabilities',
      'feat.title': 'Built for messy, everyday spending.',
      'feat.desc': 'Designed around four real bottlenecks: tedious manual entry, ungrounded budgets, overlapping recurring bills, and automatic inputs that can be wrong.',
      'feat.c1.tag': 'P1 · Capture & OCR',
      'feat.c1.title': 'Chat, scan receipts, or queue MoMo alerts',
      'feat.c1.body': 'Send short Vietnamese sentences across four explicit intents — record an expense, query monthly totals, create a recurring bill, or list due bills — or attach a photo, gallery image, or PDF. Local RapidOCR runs on-server with no AI API key required.',
      'feat.c1.p2': '≤ 10 MB · ≤ 5 PDF pages',
      'feat.c1.p3': 'Optional LLM item split',
      'feat.c1.p4': 'MoMo debit draft queue',
      'feat.c2.tag': 'P4 · Guardrails',
      'feat.c2.title': 'AI proposes. You confirm.',
      'feat.c2.body': 'Parsers and OCR never receive write permission to the database. Every draft is versioned, validated again at write time, and committed inside one atomic transaction.',
      'feat.c2.s1t': 'Unverified input',
      'feat.c2.s1d': 'Chat text, OCR scan, or parsed MoMo debit (no raw text stored).',
      'feat.c2.s2t': 'Versioned draft',
      'feat.c2.s2d': 'Carries id + version; missing dates, foreign currency, or competing totals block confirmation.',
      'feat.c2.s3t': 'Idempotent confirm',
      'feat.c2.s3d': 'Reuses Idempotency-Key across retries so double-taps or dropped networks never duplicate a row.',
      'feat.c2.s4t': 'Atomic SQLite write',
      'feat.c2.s4d': 'One store transaction updates your account’s isolated ledger.',
      'feat.c3.tag': 'Taxonomy',
      'feat.c3.title': 'Six stable category codes',
      'feat.c3.body': 'Each transaction holds one primary category. Store names stay separate from descriptions and never drive classification on their own.',
      'cat.food': 'Ăn uống · Food & drinks',
      'cat.shopping': 'Tiêu dùng/Mua sắm · Shopping',
      'cat.transport': 'Đi lại · Transport',
      'cat.utilities': 'Hóa đơn tiện ích · Utilities',
      'cat.entertainment': 'Giải trí · Entertainment',
      'cat.other': 'Khác · Other',
      'feat.c4.tag': 'P2 · Budgets & Stats',
      'feat.c4.title': 'Clear thresholds, zero divide-by-zero',
      'feat.c4.body': 'Configure an early-warning threshold from 1–99%. Leaving a category blank (unset) is distinct from setting 0 VND, where any positive spend immediately flags OVER. The server rejects limits whose sum exceeds the total budget.',
      'feat.c4.note': 'Statistics displays native Canvas donut and 6-month bar charts directly from <code class="mono">/api/summary</code> and <code class="mono">/api/summary/history</code>.',
      'feat.c5.tag': 'P3 · Recurring Bills',
      'feat.c5.title': 'Recurring schedules & obligation reconciliation',
      'feat.c5.body': 'Create, edit, stop, or resume monthly schedules (days 1–31; day 31 clamps cleanly to the end of shorter months). Mark a period paid with the actual amount paid — or link an already-recorded utilities expense so you never double-charge. Linked transactions are locked from editing/deleting to preserve consistency.',
      'feat.c5.f1': 'Paginated periods (12-month default + full history toggle)',
      'feat.c5.f2': 'Due reminders computed on open/refresh (no background push)',
      'feat.c5.f3': 'Reconciles unpaid window vs. remaining budget; older debt stays separate',
      'feat.c5.f4k': 'Link existing',
      'feat.c5.f4': 'Attach a prior utilities expense without recording a second write',
      'form.kicker': 'Computational Thinking · §3.7',
      'form.title': 'AI reads inputs. Deterministic math owns your money.',
      'form.desc': 'When you have at least three full months of prior history and a total monthly budget, Smart Money Bot suggests category limits with a transparent basis — filling form inputs only until you choose to save.',
      'form.lx': '3-month average spend for category i (empty months count as 0)',
      'form.la': 'Sum of all six category averages (&Sigma; x&#772;<sub>i</sub>)',
      'form.lb': 'Your entered total monthly budget (B > 0)',
      'form.lf': 'Floored to integer VND so &Sigma; L<sub>i</sub> never exceeds B; remainder shown separately',
      'form.labTitle': 'Try the scaling rule',
      'form.labSub': 'Illustrative 3-month sample averages (A = 6,320,000 đ). Drag B below or above A.',
      'form.budgetLabel': 'Total monthly budget (B)',
      'form.sumA': 'History sum (A)',
      'form.sumAlloc': 'Allocated (&Sigma; L<sub>i</sub>)',
      'form.sumRem': 'Unallocated',
      'arch.kicker': 'System Architecture',
      'arch.title': 'One source of financial truth.',
      'arch.desc': 'The Android client formats currency, renders native charts, and collects input. Every calculation, policy threshold, classification, and write stays on the Python FastAPI server.',
      'arch.n1t': 'Android Java Client',
      'arch.n1d': 'Pure Java (no Kotlin). minSdk 26 (Android 8+), targetSdk 34, Gradle 8.9, AGP 8.7.3. Native Canvas charts, draft editor, pending-request store, optional MoMo listener.',
      'arch.n2t': 'FastAPI Backend',
      'arch.n2d': 'Python 3.12, FastAPI, Uvicorn, Pydantic v2. Owns auth, chat parser, keyword classifier, RapidOCR (ONNX) + pypdfium2, budgets, alerts, bills, and validation.',
      'arch.n3t': 'Isolated SQLite',
      'arch.n3d': '<code>accounts.sqlite3</code> stores credentials/tokens; each account gets its own financial SQLite database.',
      'arch.n4l': 'Optional · Server-only key',
      'arch.n4t': 'External LLM Gateway',
      'arch.n4d': 'Opt-in Chat Completions endpoint for receipt line-item suggestions (<code>POST /api/receipt/items</code>). Keys stay outside the repo.',
      'arch.inv': 'Invariants:',
      'api.kicker': 'HTTP Contract · 25 Endpoints',
      'api.title': 'REST API at a glance',
      'api.gAll': 'All (25)',
      'api.gCore': 'Core & Auth (6)',
      'api.gChat': 'Chat & OCR (5)',
      'api.gTx': 'Transactions (4)',
      'api.gBudget': 'Budget & Stats (5)',
      'api.gBills': 'Bills (5)',
      'api.colMethod': 'Method',
      'api.colPath': 'Path',
      'api.colDesc': 'Purpose',
      'api.footnote': 'Authenticated calls require <code class="mono">Authorization: Bearer &lt;token&gt;</code>. Chat actions and receipt uploads require an <code class="mono">Idempotency-Key</code> (reused on retry). Local servers expose interactive Swagger docs at <code class="mono">/docs</code>.',
      'qs.kicker': 'Project Setup',
      'qs.title': 'Set up and run from scratch.',
      'qs.desc': 'Install the prerequisites below, then follow the six steps for your OS. Chat, classification, and OCR run locally with no AI API key once dependencies are installed.',
      'qs.req': 'Required',
      'qs.preGit': 'Clone the repository and switch branches.',
      'qs.preOrUv': '(or uv)',
      'qs.prePy': 'Avoid 3.13+: <code>rapidocr-onnxruntime 1.4.4</code> requires Python &lt; 3.13.',
      'qs.preJdk': 'Required by Gradle 8.9 &amp; AGP 8.7.3. Set <code>JAVA_HOME</code>.',
      'qs.preSdk': 'Platform 35 &amp; Build Tools 34.0.0. Set <code>ANDROID_HOME</code>.',
      'qs.osLabel': 'Choose your OS:',
      'qs.s1tag': 'Backend · First time',
      'qs.s1t': 'Clone & install Python dependencies',
      'qs.s1d': 'Clone the repo and create the Python 3.12 virtual environment inside <code>MONEY_BOT/.venv</code>. On Windows, <code>SETUP.ps1</code> auto-detects <code>py -3.12</code>, <code>.tools\\python</code>, or <code>uv</code>.',
      'qs.s1m': 'Internet is only needed during install. No environment or virtual env is bundled in the source archive.',
      'qs.s2tag': 'Backend · Run',
      'qs.s2t': 'Start the FastAPI server',
      'qs.s2d': 'Keep this terminal running while using the Android app. Runtime databases are created under <code>backend/data/</code> (<code>accounts.sqlite3</code> plus one SQLite file per account).',
      'qs.s2m': 'Check <code class="mono">http://127.0.0.1:8080/api/health</code> and interactive Swagger UI at <code class="mono">http://127.0.0.1:8080/docs</code>.',
      'qs.s3tag': 'Android 8.0+ · Build',
      'qs.s3t': 'Build or download the Android APK',
      'qs.s3d': 'Build locally with Gradle (or download the prebuilt <a href="https://github.com/BinT3010/Money_Bot/blob/main/MONEY_BOT/dist/MoneyBot-debug.apk" target="_blank" rel="noopener noreferrer">debug APK</a>). You can also open <code>MONEY_BOT/android</code> in Android Studio with Gradle JDK 17.',
      'qs.s3m': 'To bake in a hosted HTTPS URL, pass <code class="mono">-PmoneybotHostedApiBase=https://demo.example.com/api</code> to Gradle.',
      'qs.s4tag': 'Android · Connect',
      'qs.s4t': 'Connect the app & log a test expense',
      'qs.s4d': 'Save a plain-text JSON file <code>moneybot-setup.txt</code> and copy it to the device. On the sign-in screen (or <strong>Tài khoản</strong>), tap <strong>Mở tệp cấu hình</strong> to load it.',
      'qs.s4l1': '<strong>Real phone:</strong> replace with your operator’s HTTPS URL ending in <code>/api</code> (optional Base64 DER <code>ca_der</code> for private CA, optional <code>demo_key</code>).',
      'qs.s4l2': '<strong>Create account:</strong> tap <em>Tạo tài khoản</em> (email + password &ge;8 chars with letters &amp; digits; no pre-seeded demo account).',
      'qs.s4l3': '<strong>Smoke test:</strong> type <code>ăn trưa 45k</code> → review draft → <em>Xác nhận lưu</em> → open <em>Thống kê</em>.',
      'qs.s5tag': 'Testing · Isolated',
      'qs.s5t': 'Run tests & evaluation suite',
      'qs.s5d': 'Tests run against a temporary <code>MONEYBOT_DATA</code> folder and loopback port <code>18080</code> so real user data is never touched. Android tests use Robolectric against the real FastAPI server.',
      'qs.s5m': 'Always store verify output directories outside the repository. Core fallback: unittest on test_core.py.',
      'qs.s6tag': 'Optional · Remote & LLM',
      'qs.s6t': 'HTTPS demo & optional LLM item split',
      'qs.s6d': 'For multi-device remote demos, run <code>DEMO.py</code> over TLS and set <code>MONEYBOT_SIGN_IN_ONLY=1</code>. To enable AI line-item suggestions (<code>POST /api/receipt/items</code>), keep the API key outside the repo.',
      'qs.s6m': 'Never commit <code>llm-api</code>, <code>.env</code>, <code>moneybot-setup.txt</code>, or <code>*.sqlite3</code>. See <a href="https://github.com/BinT3010/Money_Bot/blob/main/MONEY_BOT/README.md" target="_blank" rel="noopener noreferrer">MONEY_BOT/README.md</a> for full flags.',
      'qs.copy': 'Copy',
      'qs.repoTitle': 'Repository layout',
      'qs.repoBadge': 'Supported vs. reference copies',
      'qs.rSup': 'Supported',
      'qs.rRef': 'Reference',
      'qs.r1': 'Java Android application (minSdk 26) & Gradle wrapper',
      'qs.r2': 'FastAPI backend, chat parser, OCR, classifier, per-account SQLite',
      'qs.r3': 'Strict evaluation harness against report acceptance goals',
      'qs.r4': 'Earlier Kotlin/Compose prototype (kept for reference only)',
      'qs.r5': 'Earlier Streamlit/terminal chat prototype',
      'qs.r6': 'Earlier bill-reminder prototype',
      'scope.kicker': 'Transparency & Boundaries',
      'scope.title': 'Goals & known limits, stated plainly.',
      'scope.desc': 'Smart Money Bot is an academic prototype built for CSC10014. Acceptance thresholds in <code class="mono">Money_BOT.tex</code> are engineering targets — never claimed as real-world measured accuracy.',
      'scope.goalsTitle': 'Acceptance goals (G1–G4 · 16 sub-objectives)',
      'scope.g1t': 'Capture & statistics (1.1–1.5)',
      'scope.g1d': 'Extract receipt & Vietnamese chat fields, classify into 6 categories, require confirmation on missing/invalid fields, compute exact monthly totals, and target ≤10s receipt processing.',
      'scope.g2t': 'Grounded budgets & warnings (2.1–2.4)',
      'scope.g2d': 'Suggest limits from 3+ months of history using the §3.7 scaling rule, enforce total-budget caps, warn at custom 1–99% thresholds and 100%, and handle edits/deletes cleanly.',
      'scope.g3t': 'Bills & reconciliation (3.1–3.4)',
      'scope.g3d': 'Manage monthly schedules (days 1–31), 3/1/0-day on-open reminders, payment linking without duplicates, and transparent obligation-vs-budget reconciliation.',
      'scope.g4t': 'Effort reduction & integration (4.1–4.3)',
      'scope.g4d': 'Save valid drafts in ≤3 controls, run end-to-end integration tests across all three modules, and evaluate timing with a 6-person human trial (requires real participants).',
      'scope.goalsNote': 'Starter OCR held-out fixtures are small and synthetic (12 receipts, 12 sentences) — they do not yet meet the ≥50-receipt / ≥20-sentence real-world acceptance sample.',
      'scope.limitsTitle': 'Out of scope & current limitations',
      'scope.l1': '<strong>No bank or e-wallet API linking:</strong> No live payments, shared wallets, or multi-currency conversion. Remaining budget is not a bank balance.',
      'scope.l2': '<strong>No background push notifications:</strong> Bill reminders (3 days, 1 day, due today) are calculated only when opened or refreshed.',
      'scope.l3': '<strong>Best-effort local OCR:</strong> Default RapidOCR performs better on unaccented Latin text and digits. Blurry images, competing totals, or foreign currencies require manual edits.',
      'scope.l4': '<strong>MoMo parser is experimental:</strong> Reads clear debits from <code>com.mservice.momotransfer</code> without saving raw notification text, using hand-written rules not yet validated on real anonymized samples.',
      'scope.l5': '<strong>Four focused chat intents:</strong> Designed for structured personal-finance commands, not open-ended Q&amp;A.',
      'scope.l6': '<strong>No email password reset:</strong> Supports register, login, change-password (invalidates active sessions), and logout. Use HTTPS for any non-LAN deployment.',
      'scope.l7': '<strong>Provisional Android budget band:</strong> The 0–50% necessary-category UI band on Android is a visual placeholder pending backend-owned ranges in <code>feature/budget-range-feedback</code>.',
      'team.kicker': 'CSC10014 · Computational Thinking · FIT HCMUS',
      'team.title': 'Built by Group 6',
      'team.desc': 'Smart Virtual Assistant System course project. Roles below follow the team structure in <code class="mono">Money_BOT.tex</code>.',
      'team.lead': 'Team Lead',
      'team.deputy': 'Deputy Lead',
      'team.member': 'Team Member',
      'foot.note': 'Static GitHub Pages showcase. Interactive previews use local sample data only and store no financial records.',
      'foot.repo': 'Repository',
      'foot.guide': 'Setup Guide',
      'foot.boundary': 'Boundary Doc',
      'foot.branches': 'Branch Tasks'
    },
    vi: {
      _title: 'Smart Money Bot — Trợ lý quản lý chi tiêu có xác nhận',
      skip: 'Chuyển tới nội dung chính',
      'brand.sub': 'CSC10014 · Nhóm 6',
      'nav.features': 'Tính năng',
      'nav.formula': 'Công thức',
      'nav.arch': 'Kiến trúc',
      'nav.api': 'API',
      'nav.start': 'Cài đặt',
      'nav.scope': 'Phạm vi',
      'nav.team': 'Nhóm',
      'nav.repo': 'Xem trên GitHub',
      'hero.eyebrow': 'Android Java · Python FastAPI · OCR ONNX cục bộ',
      'hero.title': 'Ghi chép chi tiêu hỏi xác nhận trước khi lưu.',
      'hero.lead': 'Nhập câu tiếng Việt, chụp ảnh hóa đơn, chọn PDF hoặc nhận thông báo trừ tiền MoMo dưới dạng bản nháp có thể sửa. Mọi tổng tiền VNĐ, hạn mức, cảnh báo và hóa đơn định kỳ đều do một backend FastAPI xử lý — không gì được lưu khi bạn chưa xác nhận.',
      'hero.ctaStart': 'Chạy cục bộ',
      'hero.ctaPreview': 'Thử bản xem trước',
      'hero.ctaApk': 'APK thử nghiệm ↗',
      'hero.fact1': 'Mã danh mục cố định, tiền nguyên VNĐ',
      'hero.fact2': 'Xác nhận rõ ràng + Idempotency-Key',
      'hero.fact3': 'RapidOCR ONNX cho ảnh & PDF',
      'hero.fact4': 'SQLite riêng mỗi tài khoản · UTC+7',
      'preview.badge': 'Xem trước tương tác · Chỉ dùng dữ liệu mẫu · Không gọi server',
      'preview.refresh': 'Đặt lại',
      'feat.kicker': 'Tính năng cốt lõi',
      'feat.title': 'Thiết kế cho chi tiêu thực tế hằng ngày.',
      'feat.desc': 'Tập trung giải quyết bốn vấn đề: ghi chép thủ công tốn công, đặt hạn mức thiếu căn cứ, nhiều hóa đơn định kỳ dễ quên và dữ liệu nhập tự động có thể sai.',
      'feat.c1.tag': 'P1 · Ghi nhận & OCR',
      'feat.c1.title': 'Chat, quét hóa đơn hoặc hàng chờ MoMo',
      'feat.c1.body': 'Hỗ trợ bốn ý định rõ ràng bằng tiếng Việt — ghi khoản chi, hỏi tổng chi tháng, tạo lịch hóa đơn, xem hóa đơn đến hạn — hoặc đính kèm ảnh chụp, ảnh thư viện, PDF. RapidOCR chạy cục bộ trên server, không cần khóa API AI.',
      'feat.c1.p2': '≤ 10 MB · ≤ 5 trang PDF',
      'feat.c1.p3': 'Tùy chọn tách món bằng LLM',
      'feat.c1.p4': 'Hàng chờ nháp MoMo',
      'feat.c2.tag': 'P4 · Cơ chế an toàn',
      'feat.c2.title': 'AI đề xuất. Bạn xác nhận.',
      'feat.c2.body': 'Bộ phân tích câu và OCR không có quyền ghi vào cơ sở dữ liệu. Mỗi bản nháp có phiên bản, được kiểm tra lại khi ghi và lưu trong một giao dịch nguyên tử duy nhất.',
      'feat.c2.s1t': 'Đầu vào chưa kiểm chứng',
      'feat.c2.s1d': 'Câu chat, ảnh/PDF OCR hoặc trường trừ tiền MoMo đã tách (không lưu nguyên văn thông báo).',
      'feat.c2.s2t': 'Bản nháp có phiên bản',
      'feat.c2.s2d': 'Mang id + version; thiếu ngày, ngoại tệ hoặc nhiều tổng tiền sẽ chặn xác nhận cho đến khi sửa.',
      'feat.c2.s3t': 'Xác nhận chống lặp',
      'feat.c2.s3d': 'Dùng lại Idempotency-Key khi thử lại để bấm đúp hoặc rớt mạng không tạo dòng trùng.',
      'feat.c2.s4t': 'Ghi SQLite nguyên tử',
      'feat.c2.s4d': 'Một giao dịch kho dữ liệu duy nhất cập nhật tệp SQLite riêng của tài khoản.',
      'feat.c3.tag': 'Phân loại',
      'feat.c3.title': 'Sáu mã danh mục ổn định',
      'feat.c3.body': 'Mỗi giao dịch có một danh mục chính. Tên cửa hàng được tách riêng khỏi nội dung mô tả và không dùng để tự suy ra danh mục.',
      'cat.food': 'Ăn uống',
      'cat.shopping': 'Tiêu dùng/Mua sắm',
      'cat.transport': 'Đi lại',
      'cat.utilities': 'Hóa đơn tiện ích',
      'cat.entertainment': 'Giải trí',
      'cat.other': 'Khác',
      'feat.c4.tag': 'P2 · Ngân sách & Thống kê',
      'feat.c4.title': 'Ngưỡng cảnh báo rõ ràng, không chia cho 0',
      'feat.c4.body': 'Đặt mốc nhắc sớm tùy chỉnh 1–99%. Để trống (chưa đặt) khác với đặt 0 đ — khi đặt 0 đ, mọi khoản chi dương đều cảnh báo OVER mà không chia cho 0. Server từ chối tổng hạn mức vượt ngân sách tổng.',
      'feat.c4.note': 'Màn hình Thống kê vẽ biểu đồ tròn và biểu đồ cột 6 tháng bằng Canvas thuần từ <code class="mono">/api/summary</code> và <code class="mono">/api/summary/history</code>.',
      'feat.c5.tag': 'P3 · Hóa đơn định kỳ',
      'feat.c5.title': 'Lịch định kỳ & đối chiếu nghĩa vụ thanh toán',
      'feat.c5.body': 'Tạo, sửa, ngừng và tiếp tục lịch hằng tháng (ngày 1–31; ngày 31 tự kẹp về cuối tháng ngắn). Xác nhận trả với số tiền thực trả hoặc liên kết khoản chi Hóa đơn tiện ích đã ghi để không bị tính hai lần. Khoản đã liên kết được khóa sửa/xóa.',
      'feat.c5.f1': 'Phân trang 50 kỳ (mặc định 12 tháng + nút xem toàn bộ)',
      'feat.c5.f2': 'Nhắc hạn 3/1/0 ngày tính khi mở hoặc làm mới (không đẩy nền)',
      'feat.c5.f3': 'Đối chiếu kỳ chưa trả với ngân sách còn lại; nợ tháng cũ tách riêng',
      'feat.c5.f4k': 'Liên kết khoản cũ',
      'feat.c5.f4': 'Gắn khoản chi tiện ích đã có mà không ghi chi lần hai',
      'form.kicker': 'Tư duy tính toán · Mục 3.7',
      'form.title': 'AI đọc đầu vào. Toán xác định quản lý tiền.',
      'form.desc': 'Khi có ít nhất ba tháng lịch sử đầy đủ gần nhất và ngân sách tổng tháng, Smart Money Bot gợi ý hạn mức từng danh mục kèm căn cứ minh bạch — chỉ điền sẵn vào ô và chờ bạn xác nhận lưu.',
      'form.lx': 'Chi tiêu trung bình 3 tháng của danh mục i (tháng không chi tính là 0)',
      'form.la': 'Tổng sáu mức trung bình danh mục (&Sigma; x&#772;<sub>i</sub>)',
      'form.lb': 'Ngân sách tổng tháng bạn nhập (B > 0)',
      'form.lf': 'Làm tròn xuống đơn vị đồng để &Sigma; L<sub>i</sub> không vượt B; phần dư hiển thị riêng',
      'form.labTitle': 'Thử quy tắc co giãn hạn mức',
      'form.labSub': 'Trung bình 3 tháng minh họa (A = 6,320,000 đ). Kéo B xuống dưới hoặc vượt trên A.',
      'form.budgetLabel': 'Ngân sách tổng tháng (B)',
      'form.sumA': 'Tổng lịch sử (A)',
      'form.sumAlloc': 'Đã phân bổ (&Sigma; L<sub>i</sub>)',
      'form.sumRem': 'Chưa phân bổ',
      'arch.kicker': 'Kiến trúc hệ thống',
      'arch.title': 'Một nguồn chân lý tài chính duy nhất.',
      'arch.desc': 'Ứng dụng Android chỉ định dạng tiền tệ, vẽ biểu đồ native và thu thập dữ liệu nhập. Mọi phép tính, ngưỡng cảnh báo, phân loại và thao tác ghi nằm tại máy chủ Python FastAPI.',
      'arch.n1t': 'Ứng dụng Android Java',
      'arch.n1d': 'Java thuần (không dùng Kotlin). minSdk 26 (Android 8+), targetSdk 34, Gradle 8.9, AGP 8.7.3. Biểu đồ Canvas, sửa nháp, hàng chờ yêu cầu đang chờ, listener MoMo tùy chọn.',
      'arch.n2t': 'Backend FastAPI',
      'arch.n2d': 'Python 3.12, FastAPI, Uvicorn, Pydantic v2. Quản lý xác thực, parser chat, bộ phân loại từ khóa, RapidOCR (ONNX) + pypdfium2, ngân sách, cảnh báo, hóa đơn và kiểm tra hợp lệ.',
      'arch.n3t': 'SQLite tách biệt',
      'arch.n3d': '<code>accounts.sqlite3</code> lưu tài khoản/token; mỗi tài khoản sở hữu một tệp SQLite tài chính riêng.',
      'arch.n4l': 'Tùy chọn · Khóa chỉ ở server',
      'arch.n4t': 'Cổng LLM bên ngoài',
      'arch.n4d': 'Tùy chọn API tương thích Chat Completions để gợi ý phân loại từng món hóa đơn (<code>POST /api/receipt/items</code>). Khóa đặt ngoài repo.',
      'arch.inv': 'Bất biến dữ liệu:',
      'api.kicker': 'Hợp đồng HTTP · 25 endpoint',
      'api.title': 'Tổng quan REST API',
      'api.gAll': 'Tất cả (25)',
      'api.gCore': 'Hệ thống & Auth (6)',
      'api.gChat': 'Chat & OCR (5)',
      'api.gTx': 'Giao dịch (4)',
      'api.gBudget': 'Ngân sách & Thống kê (5)',
      'api.gBills': 'Hóa đơn (5)',
      'api.colMethod': 'Phương thức',
      'api.colPath': 'Đường dẫn',
      'api.colDesc': 'Chức năng',
      'api.footnote': 'Các yêu cầu cần đăng nhập gửi <code class="mono">Authorization: Bearer &lt;token&gt;</code>. Thao tác chat và tải hóa đơn yêu cầu <code class="mono">Idempotency-Key</code> (giữ nguyên khi thử lại). Máy chủ cục bộ cung cấp tài liệu Swagger tại <code class="mono">/docs</code>.',
      'qs.kicker': 'Hướng dẫn cài đặt',
      'qs.title': 'Setup và chạy dự án từ đầu.',
      'qs.desc': 'Cài các công cụ tiên quyết bên dưới, rồi làm lần lượt sáu bước theo hệ điều hành của bạn. Sau khi cài thư viện, chat, phân loại và OCR chạy cục bộ, không cần khóa API AI.',
      'qs.req': 'Bắt buộc',
      'qs.preGit': 'Clone repository và chuyển nhánh làm việc.',
      'qs.preOrUv': '(hoặc uv)',
      'qs.prePy': 'Không dùng 3.13+: <code>rapidocr-onnxruntime 1.4.4</code> yêu cầu Python &lt; 3.13.',
      'qs.preJdk': 'Cần cho Gradle 8.9 &amp; AGP 8.7.3. Đặt <code>JAVA_HOME</code>.',
      'qs.preSdk': 'Platform 35 &amp; Build Tools 34.0.0. Đặt <code>ANDROID_HOME</code>.',
      'qs.osLabel': 'Chọn hệ điều hành:',
      'qs.s1tag': 'Backend · Lần đầu',
      'qs.s1t': 'Clone & cài thư viện Python',
      'qs.s1d': 'Clone mã nguồn và tạo môi trường ảo Python 3.12 tại <code>MONEY_BOT/.venv</code>. Trên Windows, <code>SETUP.ps1</code> tự tìm <code>py -3.12</code>, <code>.tools\\python</code> hoặc tải bằng <code>uv</code>.',
      'qs.s1m': 'Chỉ cần Internet lúc cài đặt. Mã nguồn không kèm sẵn thư mục môi trường ảo.',
      'qs.s2tag': 'Backend · Chạy',
      'qs.s2t': 'Khởi chạy máy chủ FastAPI',
      'qs.s2d': 'Giữ terminal này mở khi sử dụng app Android. Dữ liệu phát sinh lưu tại <code>backend/data/</code> (<code>accounts.sqlite3</code> và một tệp SQLite riêng cho mỗi tài khoản).',
      'qs.s2m': 'Kiểm tra <code class="mono">http://127.0.0.1:8080/api/health</code> và xem Swagger UI tại <code class="mono">http://127.0.0.1:8080/docs</code>.',
      'qs.s3tag': 'Android 8.0+ · Build',
      'qs.s3t': 'Build hoặc tải tệp APK Android',
      'qs.s3d': 'Build cục bộ bằng Gradle (hoặc tải <a href="https://github.com/BinT3010/Money_Bot/blob/main/MONEY_BOT/dist/MoneyBot-debug.apk" target="_blank" rel="noopener noreferrer">APK debug</a> sẵn có). Cũng có thể mở <code>MONEY_BOT/android</code> bằng Android Studio với Gradle JDK 17.',
      'qs.s3m': 'Để gắn sẵn URL HTTPS vào APK, truyền <code class="mono">-PmoneybotHostedApiBase=https://demo.example.com/api</code> cho Gradle.',
      'qs.s4tag': 'Android · Kết nối',
      'qs.s4t': 'Kết nối app & thử ghi khoản chi đầu tiên',
      'qs.s4d': 'Tạo tệp văn bản JSON <code>moneybot-setup.txt</code> và chép vào thiết bị. Tại màn hình đăng nhập (hoặc tab <strong>Tài khoản</strong>), bấm <strong>Mở tệp cấu hình</strong>.',
      'qs.s4l1': '<strong>Điện thoại thật:</strong> thay bằng URL HTTPS kết thúc bằng <code>/api</code> (tùy chọn <code>ca_der</code> Base64 DER cho CA riêng, <code>demo_key</code> cho tính năng AI).',
      'qs.s4l2': '<strong>Tạo tài khoản:</strong> bấm <em>Tạo tài khoản</em> (email + mật khẩu &ge;8 ký tự gồm chữ &amp; số; không có tài khoản demo cài sẵn).',
      'qs.s4l3': '<strong>Kiểm tra nhanh:</strong> nhập <code>ăn trưa 45k</code> → xem bản nháp → <em>Xác nhận lưu</em> → mở tab <em>Thống kê</em>.',
      'qs.s5tag': 'Kiểm thử · Cô lập',
      'qs.s5t': 'Chạy kiểm thử & bộ đo nghiệm thu',
      'qs.s5d': 'Kiểm thử dùng thư mục <code>MONEYBOT_DATA</code> tạm và cổng loopback <code>18080</code> để không đụng dữ liệu thật. Kiểm thử Android dùng Robolectric gọi trực tiếp FastAPI thật.',
      'qs.s5m': 'Luôn xuất thư mục kết quả verify ra ngoài repository. Dự phòng lõi: unittest với test_core.py.',
      'qs.s6tag': 'Tùy chọn · HTTPS & LLM',
      'qs.s6t': 'Demo HTTPS từ xa & tách món bằng LLM',
      'qs.s6d': 'Để demo nhiều máy qua mạng, chạy <code>DEMO.py</code> kèm TLS và đặt <code>MONEYBOT_SIGN_IN_ONLY=1</code>. Khi bật gợi ý từng món (<code>POST /api/receipt/items</code>), luôn giữ tệp khóa ngoài repo.',
      'qs.s6m': 'Không commit <code>llm-api</code>, <code>.env</code>, <code>moneybot-setup.txt</code> hay <code>*.sqlite3</code>. Xem đầy đủ cờ trong <a href="https://github.com/BinT3010/Money_Bot/blob/main/MONEY_BOT/README.md" target="_blank" rel="noopener noreferrer">MONEY_BOT/README.md</a>.',
      'qs.copy': 'Chép',
      'qs.repoTitle': 'Cấu trúc repository',
      'qs.repoBadge': 'Bản hỗ trợ và bản tham khảo',
      'qs.rSup': 'Đang hỗ trợ',
      'qs.rRef': 'Tham khảo',
      'qs.r1': 'Ứng dụng Android Java (minSdk 26) & Gradle wrapper',
      'qs.r2': 'Backend FastAPI, parser chat, OCR, phân loại, SQLite theo tài khoản',
      'qs.r3': 'Bộ đo nghiệm thu nghiêm ngặt theo mục tiêu báo cáo',
      'qs.r4': 'Prototype Android Kotlin/Compose trước đây (chỉ tham khảo)',
      'qs.r5': 'Prototype chat Streamlit/terminal trước đây',
      'qs.r6': 'Prototype nhắc hóa đơn trước đây',
      'scope.kicker': 'Minh bạch & Ranh giới',
      'scope.title': 'Mục tiêu và giới hạn hiện tại.',
      'scope.desc': 'Smart Money Bot là prototype học phần CSC10014. Các ngưỡng trong <code class="mono">Money_BOT.tex</code> là mục tiêu nghiệm thu — không phải kết quả độ chính xác thực tế đã đạt.',
      'scope.goalsTitle': 'Mục tiêu nghiệm thu (G1–G4 · 16 việc con)',
      'scope.g1t': 'Ghi nhận & thống kê (1.1–1.5)',
      'scope.g1d': 'Trích trường từ hóa đơn và câu tiếng Việt, phân loại vào 6 danh mục, yêu cầu xác nhận khi thiếu/sai, tính tổng tháng khớp 100%, mục tiêu xử lý hóa đơn ≤10 giây.',
      'scope.g2t': 'Hạn mức có căn cứ & cảnh báo (2.1–2.4)',
      'scope.g2d': 'Gợi ý hạn mức từ ≥3 tháng lịch sử theo công thức mục 3.7, chặn vượt ngân sách tổng, cảnh báo mốc 1–99% và 100%, cập nhật khi sửa/xóa giao dịch.',
      'scope.g3t': 'Hóa đơn & đối chiếu (3.1–3.4)',
      'scope.g3d': 'Quản lý lịch hằng tháng (ngày 1–31), nhắc 3/1/0 ngày khi mở app, liên kết thanh toán không trùng, đối chiếu nghĩa vụ với ngân sách còn lại.',
      'scope.g4t': 'Giảm thao tác & tích hợp (4.1–4.3)',
      'scope.g4d': 'Lưu nháp hợp lệ trong ≤3 thao tác, kiểm thử tích hợp đủ 3 nhóm chức năng, và đo thời gian thử nghiệm trên 6 thành viên thật (chưa thay thế bằng dữ liệu giả).',
      'scope.goalsNote': 'Tập held-out OCR khởi đầu còn nhỏ và là dữ liệu giả lập (12 hóa đơn, 12 câu) — chưa đáp ứng cỡ mẫu ≥50 hóa đơn / ≥20 câu của mục tiêu nghiệm thu.',
      'scope.limitsTitle': 'Ngoài phạm vi & hạn chế hiện có',
      'scope.l1': '<strong>Không liên kết API ngân hàng/ví điện tử:</strong> Không thanh toán thật, không chia sẻ ví, không đa tiền tệ. Ngân sách còn lại không phải số dư ngân hàng.',
      'scope.l2': '<strong>Không thông báo đẩy nền:</strong> Nhắc hạn hóa đơn (3 ngày, 1 ngày, hôm nay) chỉ tính khi mở hoặc làm mới ứng dụng.',
      'scope.l3': '<strong>OCR cục bộ ở mức hỗ trợ:</strong> RapidOCR mặc định tốt hơn với chữ Latin không dấu và số. Ảnh mờ, nhiều tổng tiền hoặc ngoại tệ cần sửa tay.',
      'scope.l4': '<strong>Bộ đọc thông báo MoMo đang thử nghiệm:</strong> Chỉ đọc khoản trừ rõ ràng từ <code>com.mservice.momotransfer</code> và không lưu nguyên văn; quy tắc viết tay chưa đo trên mẫu MoMo thật đã ẩn danh.',
      'scope.l5': '<strong>Bốn ý định chat cụ thể:</strong> Dành cho thao tác chi tiêu có cấu trúc, không phải chatbot hỏi đáp mọi chủ đề.',
      'scope.l6': '<strong>Chưa có quên mật khẩu qua email:</strong> Hỗ trợ đăng ký, đăng nhập, đổi mật khẩu (hủy các phiên cũ) và đăng xuất. Cần dùng HTTPS khi truy cập ngoài LAN.',
      'scope.l7': '<strong>Dải ngân sách Android tạm thời:</strong> Dải 0–50% cho danh mục thiết yếu trên Android là phần giữ chỗ giao diện, chờ backend tính ở nhánh <code>feature/budget-range-feedback</code>.',
      'team.kicker': 'CSC10014 · Tư duy tính toán · FIT HCMUS',
      'team.title': 'Thực hiện bởi Nhóm 6',
      'team.desc': 'Đồ án Smart Virtual Assistant System. Vai trò bên dưới theo cơ cấu nhóm trong <code class="mono">Money_BOT.tex</code>.',
      'team.lead': 'Trưởng nhóm',
      'team.deputy': 'Phó nhóm',
      'team.member': 'Thành viên',
      'foot.note': 'Trang giới thiệu tĩnh trên GitHub Pages. Bản xem trước tương tác chỉ dùng dữ liệu mẫu cục bộ và không lưu hồ sơ tài chính.',
      'foot.repo': 'Mã nguồn',
      'foot.guide': 'Hướng dẫn cài',
      'foot.boundary': 'Ranh giới FE/BE',
      'foot.branches': 'Phân công nhánh'
    }
  };

  // Helper to build safe DOM nodes (never injects user strings as HTML)
  function el(tag, attrs, ...children) {
    const node = document.createElement(tag);
    if (attrs) {
      for (const [k, v] of Object.entries(attrs)) {
        if (v === null || v === undefined || v === false) continue;
        if (k === 'class') node.className = v;
        else if (k === 'style' && typeof v === 'object') Object.assign(node.style, v);
        else if (k.startsWith('on') && typeof v === 'function') node.addEventListener(k.slice(2), v);
        else node.setAttribute(k, v === true ? '' : String(v));
      }
    }
    for (const child of children.flat()) {
      if (child === null || child === undefined || child === false) continue;
      node.appendChild(typeof child === 'string' || typeof child === 'number'
        ? document.createTextNode(String(child))
        : child);
    }
    return node;
  }

  function svgEl(tag, attrs, ...children) {
    const node = document.createElementNS('http://www.w3.org/2000/svg', tag);
    if (attrs) {
      for (const [k, v] of Object.entries(attrs)) node.setAttribute(k, String(v));
    }
    for (const child of children.flat()) if (child) node.appendChild(child);
    return node;
  }

  function fmtVnd(n) {
    return Math.round(n).toLocaleString('en-US') + ' đ';
  }

  function catLabel(id, lang) {
    const c = CAT_MAP[id];
    if (!c) return lang === 'vi' ? 'Chưa chọn' : 'Unselected';
    return lang === 'vi' ? c.vi : c.en;
  }

  function foldVi(str) {
    return str.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'D').toLowerCase();
  }

  function calcSuggestion(totalBudget) {
    const A = SAMPLE_AVG_SUM;
    const B = Math.max(0, Math.round(totalBudget));
    const limits = {};
    let allocated = 0;
    for (const c of CATEGORIES) {
      const val = B >= A ? c.avg : Math.floor((c.avg * B) / A);
      limits[c.id] = val;
      allocated += val;
    }
    return { A, B, factor: Math.min(1, B / A), limits, allocated, unallocated: B - allocated };
  }

  // Application state
  let lang = 'en';
  let apiGroup = 'all';
  let statusTimer = null;

  function makeInitialPhoneState() {
    return {
      tab: 'chat',
      budgetTotal: 5000000,
      threshold: 80,
      limits: {
        food: 1650000,
        shopping: 830000,
        transport: 540000,
        utilities: 1220000,
        entertainment: 460000,
        other: null // unset
      },
      draftLimits: null,
      draft: null,
      showOcrText: false,
      showOcrItems: false,
      expandedBillId: 'b1',
      historyPrior: [
        { m: '07', total: 5400000 },
        { m: '08', total: 6150000 },
        { m: '09', total: 5980000 },
        { m: '10', total: 6420000 },
        { m: '11', total: 6560000 }
      ],
      transactions: [
        { id: 't1', desc: 'Tiền phòng tháng 12', merchant: '', amount: 1100000, cat: 'utilities', date: '2026-12-02', linked: true },
        { id: 't2', desc: 'Cơm trưa căn tin', merchant: 'Căn tin B', amount: 420000, cat: 'food', date: '2026-12-09' },
        { id: 't3', desc: 'Đi siêu thị cuối tuần', merchant: 'Co.opmart', amount: 520000, cat: 'shopping', date: '2026-12-11' },
        { id: 't4', desc: 'Cà phê & ăn tối nhóm', merchant: '', amount: 960000, cat: 'food', date: '2026-12-14' },
        { id: 't5', desc: 'Đổ xăng + gửi xe', merchant: '', amount: 240000, cat: 'transport', date: '2026-12-15' },
        { id: 't6', desc: 'Vé xem phim cuối tuần', merchant: 'CGV', amount: 210000, cat: 'entertainment', date: '2026-12-16' }
      ],
      bills: [
        { id: 'b0', name: 'Tiền phòng', due: '2026-12-05', amount: 1100000, paid: true, paidDate: '2026-12-02' },
        { id: 'b1', name: 'Tiền mạng Internet', due: '2026-12-19', amount: 200000, paid: false, daysLeft: 1 },
        { id: 'b2', name: 'Tiền điện & nước', due: '2026-12-21', amount: 340000, paid: false, daysLeft: 3 }
      ]
    };
  }

  let phone = makeInitialPhoneState();

  function spentByCategory() {
    const map = Object.fromEntries(CATEGORIES.map((c) => [c.id, 0]));
    for (const tx of phone.transactions) map[tx.cat] = (map[tx.cat] || 0) + tx.amount;
    return map;
  }

  function totalSpent() {
    return phone.transactions.reduce((s, t) => s + t.amount, 0);
  }

  function budgetLevel(spent, limit, threshold) {
    if (limit === null || limit === undefined) return 'UNSET';
    if (limit === 0) return spent > 0 ? 'OVER' : 'NORMAL';
    const pct = (spent * 100) / limit;
    if (pct > 100) return 'OVER';
    if (pct === 100) return 'REACHED';
    if (pct >= threshold) return 'WARNING';
    return 'NORMAL';
  }

  function levelBadgeClass(level) {
    if (level === 'OVER') return 'st-over';
    if (level === 'REACHED') return 'st-reach';
    if (level === 'WARNING') return 'st-warn';
    if (level === 'NORMAL') return 'st-ok';
    return 'st-unset';
  }

  function showPhoneStatus(msg, isWarn) {
    const box = document.getElementById('phoneStatus');
    if (!box) return;
    clearTimeout(statusTimer);
    if (!msg) {
      box.hidden = true;
      box.textContent = '';
      return;
    }
    box.textContent = msg;
    box.className = 'app-status' + (isWarn ? ' is-warn' : '');
    box.hidden = false;
    statusTimer = setTimeout(() => { box.hidden = true; }, 4500);
  }

  // Lightweight client-side preview parser (not the Python RuleInterpreter)
  function parsePreviewMessage(raw) {
    const text = raw.trim();
    if (!text) return null;
    if (/(\$|usd|eur|€|¥|jpy|gbp|£)/i.test(text)) {
      return { error: lang === 'vi' ? 'Chỉ hỗ trợ VNĐ. Ngoại tệ bị từ chối.' : 'VND only. Foreign currency is rejected.' };
    }
    if (/(^|\s)-\s*\d/.test(text)) {
      return { error: lang === 'vi' ? 'Số tiền phải là số nguyên dương.' : 'Amount must be a positive integer VND.' };
    }

    let merchant = '';
    let mainPart = text;
    const mMatch = text.match(/;\s*(?:cửa\s*hàng|cua\s*hang|merchant|store)\s*:\s*([^;]+)$/i);
    if (mMatch) {
      merchant = mMatch[1].trim().slice(0, 120);
      mainPart = text.slice(0, mMatch.index).trim();
    }

    const numMatch = mainPart.match(/(\d+(?:[.,]\d+)?)\s*(tr|triệu|trieu|k|ngàn|ngan|đ|d|vnd)?\b/i);
    if (!numMatch) {
      return { error: lang === 'vi' ? 'Không thấy số tiền. Thử ví dụ: "ăn trưa 45k".' : 'No amount detected. Try e.g. "ăn trưa 45k".' };
    }

    const unit = (numMatch[2] || '').toLowerCase();
    let numStr = numMatch[1];
    let amount = 0;
    if (unit === 'tr' || unit === 'triệu' || unit === 'trieu') {
      amount = Math.round(parseFloat(numStr.replace(',', '.')) * 1000000);
    } else if (unit === 'k' || unit === 'ngàn' || unit === 'ngan') {
      amount = Math.round(parseFloat(numStr.replace(',', '.')) * 1000);
    } else {
      amount = parseInt(numStr.replace(/[.,]/g, ''), 10);
    }

    if (!Number.isFinite(amount) || amount <= 0 || amount > 1e12) {
      return { error: lang === 'vi' ? 'Số tiền phải từ 1 đến 1.000 tỷ đồng.' : 'Amount must be between 1 and 10¹² VND.' };
    }

    const desc = mainPart.replace(numMatch[0], '').replace(/\s+/g, ' ').trim();
    // Classify from description ONLY — never from merchant name (whole-word checks)
    const padded = ' ' + foldVi(desc).replace(/[^a-z0-9\s]/g, ' ').replace(/\s+/g, ' ').trim() + ' ';
    let cat = '';
    if (/ (?:an|com|pho|bun|banh|tra sua|ca phe|coffee|uong|trua|sang|toi|lau|nuong|lunch|food|drink) /.test(padded)) cat = 'food';
    else if (/ (?:xang|gui xe|grab|be|bus|xe buyt|ve xe|taxi|di lai|sua xe|fuel) /.test(padded)) cat = 'transport';
    else if (/ (?:dien|nuoc|mang|internet|wifi|tien phong|cuoc|di dong|bill) /.test(padded)) cat = 'utilities';
    else if (/ (?:phim|cgv|spotify|netflix|game|nhac|concert|giai tri|movie) /.test(padded)) cat = 'entertainment';
    else if (/ (?:mua|quan ao|ao|quan|giay dep|sieu thi|my pham|gia dung|sach|shop) /.test(padded)) cat = 'shopping';
    else if (/ (?:thuoc|kham|y te|hoc phi|khac|in an) /.test(padded)) cat = 'other';

    return {
      draft: {
        id: 'drf_' + Math.random().toString(16).slice(2, 6),
        version: 1,
        desc: desc || (lang === 'vi' ? 'Khoản chi mẫu' : 'Sample expense'),
        merchant,
        amount,
        date: '2026-12-18',
        cat,
        fromOcr: false
      }
    };
  }

  function openSampleOcr() {
    phone.draft = {
      id: 'drf_ocr1',
      version: 1,
      desc: 'Hóa đơn mẫu (2 món)',
      merchant: '',
      amount: 66500,
      date: '2026-12-18',
      cat: 'shopping', // highest line-item total: 41,500 > 25,000
      fromOcr: true
    };
    phone.showOcrText = false;
    phone.showOcrItems = true;
    showPhoneStatus(lang === 'vi'
      ? 'Bản nháp OCR mẫu — kiểm tra trước khi xác nhận.'
      : 'Sample OCR draft ready — review before confirming.', false);
    renderPhone();
  }

  function confirmDraft() {
    const d = phone.draft;
    if (!d || !d.cat || d.amount <= 0) return;
    phone.transactions.unshift({
      id: 't_' + Date.now(),
      desc: d.desc,
      merchant: d.merchant,
      amount: d.amount,
      cat: d.cat,
      date: d.date
    });
    const idem = 'idem-' + d.id.slice(4) + '-v' + d.version;
    phone.draft = null;
    showPhoneStatus(
      (lang === 'vi' ? 'Đã lưu (mẫu) · ' : 'Saved (sample) · ') + fmtVnd(d.amount) + ' · ' + idem,
      false
    );
    renderPhone();
  }

  function renderChatTab(root) {
    const vi = lang === 'vi';
    const box = el('div', { class: 'p-card' },
      el('h3', null, 'Chat chi tiêu'),
      el('p', { class: 'p-muted' }, vi
        ? 'Bộ phân tích rút gọn minh họa luồng nháp → xác nhận (không chạy backend Python thật).'
        : 'Lightweight preview of the draft → confirm flow (does not call the real Python backend).')
    );

    const presets = [
      { label: 'ăn trưa 45k', fn: () => submitPreviewText('ăn trưa 45k') },
      { label: 'đổ xăng 80k', fn: () => submitPreviewText('đổ xăng 80k') },
      { label: 'cà phê 39k; cửa hàng: Highlands', fn: () => submitPreviewText('cà phê 39k; cửa hàng: Highlands') },
      { label: vi ? 'Quét hóa đơn mẫu' : 'Scan sample receipt', fn: openSampleOcr }
    ];
    box.appendChild(el('div', { class: 'p-chips' },
      presets.map((p) => el('button', { type: 'button', class: 'p-chip', onclick: p.fn }, p.label))
    ));

    if (phone.draft) {
      const d = phone.draft;
      const select = el('select', {
        class: 'p-select',
        'aria-label': vi ? 'Chọn danh mục' : 'Select category',
        onchange: (e) => {
          d.cat = e.target.value;
          d.version += 1;
          renderPhone();
        }
      },
      el('option', { value: '' }, vi ? '— Hãy chọn —' : '— Choose category —'),
      CATEGORIES.map((c) => el('option', { value: c.id, selected: d.cat === c.id }, c.vi + (vi ? '' : ' (' + c.en + ')'))));
      select.value = d.cat || '';

      const draftBox = el('div', { class: 'p-draft' },
        el('div', { class: 'p-draft-head mono' },
          el('span', null, (vi ? 'BẢN NHÁP · ' : 'DRAFT · ') + d.id),
          el('span', null, 'v' + d.version + (d.fromOcr ? ' · OCR' : ''))
        ),
        el('div', { class: 'p-draft-row' },
          el('span', null, vi ? 'Nội dung' : 'Description'),
          el('strong', null, d.desc)
        ),
        d.merchant ? el('div', { class: 'p-draft-row' },
          el('span', null, vi ? 'Cửa hàng' : 'Merchant'),
          el('span', null, d.merchant)
        ) : null,
        el('div', { class: 'p-draft-row' },
          el('span', null, vi ? 'Số tiền' : 'Amount'),
          el('strong', { class: 'mono expense-text' }, fmtVnd(d.amount))
        ),
        el('div', { class: 'p-draft-row' },
          el('span', null, vi ? 'Ngày chi' : 'Date'),
          el('span', { class: 'mono' }, d.date)
        ),
        el('div', { style: { marginTop: '5px' } },
          el('span', { style: { fontSize: '0.67rem', color: '#52627A' } },
            vi ? 'Danh mục (đổi sẽ tăng version):' : 'Category (changing increments version):'),
          select
        )
      );

      if (d.fromOcr) {
        draftBox.appendChild(el('div', { class: 'p-btn-row' },
          el('button', {
            type: 'button',
            class: 'p-btn',
            onclick: () => { phone.showOcrText = !phone.showOcrText; renderPhone(); }
          }, 'Xem văn bản OCR'),
          el('button', {
            type: 'button',
            class: 'p-btn',
            onclick: () => { phone.showOcrItems = !phone.showOcrItems; renderPhone(); }
          }, vi ? 'Tách món AI' : 'AI Item Split')
        ));
        if (phone.showOcrText) {
          draftBox.appendChild(el('pre', { class: 'p-ocr-pre mono' }, SAMPLE_OCR_TEXT));
        }
        if (phone.showOcrItems) {
          draftBox.appendChild(el('div', { class: 'p-ocr-items' },
            SAMPLE_OCR_ITEMS.map((it) => el('div', { class: 'p-ocr-item' },
              el('span', null, it.name + ' '),
              el('span', { class: 'mono', style: { color: CAT_MAP[it.cat].color, fontWeight: '600' } },
                it.cat + ' · ' + it.amount)
            )),
            el('p', { class: 'p-muted', style: { fontSize: '0.63rem' } },
              vi ? 'Gợi ý từ ví dụ API_CONTRACT.md (mục lớn nhất: shopping).'
                : 'Synthetic example from API_CONTRACT.md (largest group: shopping).')
          ));
        }
      }

      if (!d.cat) {
        draftBox.appendChild(el('p', { class: 'p-muted expense-text', style: { marginTop: '5px' } },
          vi ? 'Hãy chọn danh mục trước khi xác nhận (không đoán từ tên cửa hàng).'
            : 'Pick a category before confirming (never inferred from store name).'));
      }

      draftBox.appendChild(el('div', { class: 'p-btn-row' },
        el('button', {
          type: 'button',
          class: 'p-btn p-btn-primary',
          disabled: !d.cat,
          style: !d.cat ? { opacity: '0.5', cursor: 'not-allowed' } : null,
          onclick: confirmDraft
        }, 'Xác nhận lưu'),
        el('button', {
          type: 'button',
          class: 'p-btn p-btn-danger',
          onclick: () => { phone.draft = null; showPhoneStatus(vi ? 'Đã hủy bản nháp.' : 'Draft cancelled.', false); renderPhone(); }
        }, 'Hủy bản nháp')
      ));
      box.appendChild(draftBox);
    }

    const input = el('input', {
      type: 'text',
      id: 'phoneChatInput',
      class: 'p-input',
      placeholder: vi ? 'VD: mua sách 120k' : 'e.g. ăn phở 55k',
      'aria-label': vi ? 'Nhập khoản chi mẫu' : 'Type a sample expense'
    });
    const form = el('form', {
      class: 'p-compose',
      onsubmit: (e) => {
        e.preventDefault();
        submitPreviewText(input.value);
        input.value = '';
      }
    },
    el('button', { type: 'button', class: 'p-scan', onclick: openSampleOcr, title: vi ? 'Quét hóa đơn mẫu' : 'Scan sample receipt' }, 'Quét'),
    input,
    el('button', { type: 'submit', class: 'p-send' }, 'Gửi'));
    box.appendChild(form);
    root.appendChild(box);

    // Recent confirmed preview
    const recent = el('div', { class: 'p-card' },
      el('h3', null, (vi ? 'Giao dịch gần đây' : 'Recent confirmed') + ' (' + phone.transactions.length + ')'),
      el('div', { class: 'p-tx-list' },
        phone.transactions.slice(0, 4).map((t) => el('div', { class: 'p-tx' },
          el('div', null,
            el('strong', null, t.desc),
            el('small', null, catLabel(t.cat, lang) + (t.merchant ? ' · ' + t.merchant : '') + ' · ' + t.date)
          ),
          el('span', { class: 'mono expense-text', style: { fontWeight: '600', whiteSpace: 'nowrap' } }, fmtVnd(t.amount))
        ))
      )
    );
    root.appendChild(recent);
  }

  function submitPreviewText(text) {
    const res = parsePreviewMessage(text);
    if (!res) return;
    if (res.error) {
      showPhoneStatus(res.error, true);
      return;
    }
    phone.draft = res.draft;
    showPhoneStatus('', false);
    renderPhone();
  }

  function renderStatsTab(root) {
    const vi = lang === 'vi';
    const spent = totalSpent();
    const remaining = phone.budgetTotal - spent;
    const byCat = spentByCategory();

    root.appendChild(el('div', { class: 'p-kpi-row' },
      el('div', { class: 'p-kpi' },
        el('span', null, (vi ? 'Đã chi · 2026-12' : 'Spent · 2026-12') + ' (' + phone.transactions.length + ')'),
        el('strong', { class: 'mono expense-text' }, fmtVnd(spent))
      ),
      el('div', { class: 'p-kpi' },
        el('span', null, vi ? 'Ngân sách còn' : 'Remaining'),
        el('strong', { class: 'mono ' + (remaining >= 0 ? 'funds-text' : 'expense-text') }, fmtVnd(remaining))
      )
    ));

    // SVG Donut chart
    const size = 96;
    const r = 34;
    const circ = 2 * Math.PI * r;
    let offset = 0;
    const svg = svgEl('svg', { width: size, height: size, viewBox: '0 0 96 96', role: 'img', 'aria-label': 'Category spending donut chart' });
    svg.appendChild(svgEl('circle', { cx: 48, cy: 48, r, fill: 'none', stroke: '#E2E8F0', 'stroke-width': 14 }));
    for (const c of CATEGORIES) {
      const val = byCat[c.id];
      if (!val || !spent) continue;
      const len = (val / spent) * circ;
      svg.appendChild(svgEl('circle', {
        cx: 48, cy: 48, r,
        fill: 'none',
        stroke: c.color,
        'stroke-width': 14,
        'stroke-dasharray': len.toFixed(2) + ' ' + circ.toFixed(2),
        'stroke-dashoffset': (-offset).toFixed(2),
        transform: 'rotate(-90 48 48)'
      }));
      offset += len;
    }

    const legend = el('div', { class: 'p-donut-legend' },
      CATEGORIES.map((c) => {
        const pct = spent ? Math.round((byCat[c.id] * 100) / spent) : 0;
        return el('div', null,
          el('span', { class: 'l-name' }, el('span', { class: 'p-dot', style: { background: c.color } }), c.vi),
          el('span', { class: 'mono', style: { color: '#52627A' } }, pct + '%')
        );
      })
    );

    const catCard = el('div', { class: 'p-card' },
      el('h3', null, vi ? 'Chi tiêu theo danh mục' : 'By category'),
      el('div', { class: 'p-donut-wrap' }, svg, legend)
    );

    const barsWrap = el('div', { style: { marginTop: '10px' } });
    for (const c of CATEGORIES) {
      const val = byCat[c.id];
      const lvl = budgetLevel(val, phone.limits[c.id], phone.threshold);
      const warn = lvl === 'WARNING' || lvl === 'REACHED' || lvl === 'OVER';
      const w = spent ? Math.min(100, (val * 100) / spent) : 0;
      barsWrap.appendChild(el('div', { class: 'p-bar-row' },
        el('div', { class: 'p-bar-meta' },
          el('span', null, c.vi + (warn ? ' · ' + lvl : '')),
          el('span', { class: 'mono expense-text' }, fmtVnd(val))
        ),
        el('div', { class: 'p-bar-track' },
          el('div', {
            class: 'p-bar-fill' + (warn ? ' is-pulse' : ''),
            style: { width: w.toFixed(1) + '%', background: warn ? '#B91C1C' : c.color }
          })
        )
      ));
    }
    catCard.appendChild(barsWrap);
    root.appendChild(catCard);

    // 6-month mini bar chart
    const months = [...phone.historyPrior, { m: '12', total: spent, now: true }];
    const maxM = Math.max(...months.map((x) => x.total), 1);
    root.appendChild(el('div', { class: 'p-card' },
      el('h3', null, vi ? '6 tháng gần nhất' : 'Last 6 months'),
      el('div', { class: 'p-mini-bars' },
        months.map((m) => el('div', { class: 'p-mini-col' },
          el('div', {
            class: 'p-mini-stick' + (m.now ? ' is-now' : ''),
            style: { height: Math.max(8, Math.round((m.total / maxM) * 52)) + 'px' },
            title: '2026-' + m.m + ': ' + fmtVnd(m.total)
          }),
          el('span', { class: 'p-mini-lbl mono' }, 'T' + m.m)
        ))
      )
    ));
  }

  function renderBudgetTab(root) {
    const vi = lang === 'vi';
    const byCat = spentByCategory();
    const activeLimits = () => phone.draftLimits || phone.limits;
    const isDraft = () => Boolean(phone.draftLimits);

    const threshOut = el('strong', { class: 'mono' }, phone.threshold + '%');
    const sumOut = el('p', { class: 'p-muted mono', style: { fontSize: '0.67rem', marginTop: '6px' } });
    const actionsRow = el('div', { class: 'p-btn-row' });
    const saveBtn = el('button', {
      type: 'button',
      class: 'p-btn p-btn-primary',
      onclick: () => {
        if (!phone.draftLimits) return;
        const totalAlloc = CATEGORIES.reduce((s, c) => s + (phone.draftLimits[c.id] || 0), 0);
        if (totalAlloc > phone.budgetTotal) {
          showPhoneStatus(vi ? 'Tổng hạn mức vượt ngân sách tổng.' : 'Sum of limits exceeds total budget.', true);
          return;
        }
        phone.limits = { ...phone.draftLimits };
        phone.draftLimits = null;
        showPhoneStatus(vi ? 'Đã lưu hạn mức (mẫu).' : 'Saved budget limits (sample).', false);
        renderPhone();
      }
    }, 'Xác nhận lưu');
    const discardBtn = el('button', {
      type: 'button',
      class: 'p-btn',
      onclick: () => { phone.draftLimits = null; showPhoneStatus('', false); renderPhone(); }
    }, 'Bỏ gợi ý');
    actionsRow.append(saveBtn, discardBtn);

    const listTitle = el('h3', null);
    const rowRefs = {};

    function syncBudgetUi() {
      const lims = activeLimits();
      const draft = isDraft();
      const totalAlloc = CATEGORIES.reduce((s, c) => s + (lims[c.id] === null ? 0 : lims[c.id]), 0);
      const overTotal = totalAlloc > phone.budgetTotal;
      threshOut.textContent = phone.threshold + '%';
      sumOut.textContent = (vi ? 'Tổng hạn mức: ' : 'Allocated: ') + fmtVnd(totalAlloc) + ' / ' + fmtVnd(phone.budgetTotal) + (overTotal ? (vi ? ' · VƯỢT' : ' · OVER') : '');
      sumOut.className = 'p-muted mono' + (overTotal ? ' expense-text' : '');
      actionsRow.style.display = draft ? 'grid' : 'none';
      saveBtn.disabled = overTotal;
      saveBtn.style.opacity = overTotal ? '0.5' : '1';
      saveBtn.style.cursor = overTotal ? 'not-allowed' : 'pointer';
      listTitle.textContent = (vi ? 'Hạn mức danh mục' : 'Category limits') + (draft ? (vi ? ' (chưa lưu)' : ' (unsaved)') : '');

      for (const c of CATEGORIES) {
        const ref = rowRefs[c.id];
        if (!ref) continue;
        const lim = lims[c.id];
        const sp = byCat[c.id];
        const lvl = budgetLevel(sp, lim, phone.threshold);
        const overHalf = lim !== null && lim > phone.budgetTotal * 0.5;
        ref.row.className = 'p-bar-row' + (overHalf ? ' p-range-over' : '');
        ref.badge.className = 'p-tag mono ' + levelBadgeClass(lvl);
        ref.badge.textContent = lvl;
        ref.val.textContent = fmtVnd(sp) + ' / ' + (lim === null ? '—' : fmtVnd(lim));
        ref.slider.style.accentColor = overHalf ? '#B91C1C' : '#4F46E5';
      }
    }

    const headCard = el('div', { class: 'p-card' },
      el('div', { style: { display: 'flex', justifyContent: 'space-between', alignItems: 'baseline' } },
        el('h3', { style: { margin: 0 } }, vi ? 'Ngân sách tổng' : 'Total budget'),
        el('strong', { class: 'mono funds-text', style: { fontSize: '0.94rem' } }, fmtVnd(phone.budgetTotal))
      ),
      el('div', { class: 'p-slider-row' },
        el('div', { class: 'p-bar-meta' },
          el('span', null, vi ? 'Cảnh báo sớm' : 'Early warning'),
          threshOut
        ),
        el('input', {
          type: 'range', min: 1, max: 99, value: phone.threshold,
          'aria-label': vi ? 'Mốc cảnh báo sớm' : 'Warning threshold percent',
          oninput: (e) => { phone.threshold = parseInt(e.target.value, 10); syncBudgetUi(); }
        })
      ),
      el('button', {
        type: 'button',
        class: 'p-btn',
        style: { marginTop: '6px' },
        onclick: () => {
          phone.draftLimits = calcSuggestion(phone.budgetTotal).limits;
          showPhoneStatus(vi ? 'Đã điền gợi ý từ 3 tháng trước (chưa lưu).' : 'Filled 3-month suggestion (unsaved).', false);
          renderPhone();
        }
      }, 'Gợi ý từ 3 tháng trước'),
      sumOut,
      actionsRow
    );
    root.appendChild(headCard);

    const listCard = el('div', { class: 'p-card' }, listTitle);
    const lims = activeLimits();
    for (const c of CATEGORIES) {
      const lim = lims[c.id];
      const badge = el('span', { class: 'p-tag mono' });
      const val = el('span', { class: 'mono' });
      const slider = el('input', {
        type: 'range',
        min: 0,
        max: phone.budgetTotal,
        step: 50000,
        value: lim === null ? 0 : lim,
        style: { width: '100%' },
        'aria-label': c.vi,
        oninput: (e) => {
          if (!phone.draftLimits) phone.draftLimits = { ...phone.limits };
          phone.draftLimits[c.id] = parseInt(e.target.value, 10);
          syncBudgetUi();
        }
      });
      const row = el('div', { class: 'p-bar-row' },
        el('div', { class: 'p-bar-meta' }, el('span', null, c.vi + ' ', badge), val),
        slider
      );
      rowRefs[c.id] = { row, badge, val, slider };
      listCard.appendChild(row);
    }
    listCard.appendChild(el('p', { class: 'p-muted', style: { fontSize: '0.62rem', marginTop: '6px' } },
      vi ? 'Đỏ khi >50% ngân sách tổng là dải UI tạm thời (chờ feature/budget-range-feedback).'
        : 'Red above 50% of total is the provisional UI band (pending feature/budget-range-feedback).'));
    root.appendChild(listCard);
    syncBudgetUi();
  }

  function renderBillsTab(root) {
    const vi = lang === 'vi';
    for (const b of phone.bills) {
      const open = phone.expandedBillId === b.id;
      const card = el('div', { class: 'p-bill' + (b.paid ? ' is-paid' : '') },
        el('button', {
          type: 'button',
          class: 'p-bill-head',
          'aria-expanded': String(open),
          onclick: () => { phone.expandedBillId = open ? null : b.id; renderPhone(); }
        },
        el('div', null,
          el('strong', null, b.name),
          el('div', { style: { fontSize: '0.65rem', color: b.paid ? '#15803D' : '#B91C1C', fontWeight: '600' } },
            b.paid ? (vi ? 'Đã trả · ' + b.paidDate : 'Paid · ' + b.paidDate)
              : (vi ? 'Còn ' + b.daysLeft + ' ngày' : 'Due in ' + b.daysLeft + 'd'))
        ),
        el('div', { style: { display: 'flex', alignItems: 'center', gap: '8px' } },
          el('strong', { class: 'mono', style: { color: b.paid ? '#15803D' : '#B91C1C' } }, fmtVnd(b.amount)),
          el('span', { class: 'mono', style: { color: '#64748B' } }, open ? '−' : '+')
        ))
      );
      if (open) {
        const body = el('div', { class: 'p-bill-body' },
          el('div', { class: 'p-draft-row' }, el('span', null, vi ? 'Ngày hạn' : 'Due date'), el('span', { class: 'mono' }, b.due)),
          el('div', { class: 'p-draft-row' }, el('span', null, vi ? 'Kỳ' : 'Period'), el('span', { class: 'mono' }, '2026-12'))
        );
        if (!b.paid) {
          body.appendChild(el('button', {
            type: 'button',
            class: 'p-btn p-btn-primary',
            style: { marginTop: '7px' },
            onclick: () => {
              b.paid = true;
              b.paidDate = '2026-12-18';
              phone.transactions.unshift({
                id: 't_bill_' + b.id,
                desc: b.name + ' (kỳ 2026-12)',
                merchant: '',
                amount: b.amount,
                cat: 'utilities',
                date: '2026-12-18',
                linked: true
              });
              showPhoneStatus(vi ? 'Đã trả & ghi 1 khoản tiện ích (không trùng).' : 'Marked paid & logged 1 utilities expense.', false);
              renderPhone();
            }
          }, vi ? 'Xác nhận trả ' + fmtVnd(b.amount) : 'Mark paid · ' + fmtVnd(b.amount)));
        } else {
          body.appendChild(el('p', { class: 'p-muted', style: { marginTop: '5px' } },
            vi ? 'Đã liên kết khoản chi Hóa đơn tiện ích (khóa sửa/xóa).'
              : 'Linked to utilities transaction (locked against edits/deletes).'));
        }
        card.appendChild(body);
      }
      root.appendChild(card);
    }

    // Reconciliation summary from GET /api/bills
    const unpaid = phone.bills.filter((b) => !b.paid).reduce((s, b) => s + b.amount, 0);
    const remaining = phone.budgetTotal - totalSpent();
    const diff = remaining - unpaid;
    const ok = diff >= 0;
    root.appendChild(el('div', { class: 'p-card' },
      el('div', { style: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '5px' } },
        el('h3', { style: { margin: 0, fontSize: '0.8rem' } }, vi ? 'Đối chiếu (GET /api/bills)' : 'Reconciliation (/api/bills)'),
        el('span', { class: 'p-tag mono ' + (ok ? 'st-ok' : 'st-over') }, ok ? 'ENOUGH' : 'SHORT')
      ),
      el('div', { class: 'p-draft-row', style: { fontSize: '0.7rem' } }, el('span', null, vi ? 'Chưa trả trong kỳ' : 'Unpaid in window'), el('span', { class: 'mono expense-text' }, fmtVnd(unpaid))),
      el('div', { class: 'p-draft-row', style: { fontSize: '0.7rem' } }, el('span', null, vi ? 'Ngân sách còn' : 'Remaining budget'), el('span', { class: 'mono funds-text' }, fmtVnd(remaining))),
      el('div', { class: 'p-draft-row', style: { fontSize: '0.7rem', fontWeight: '700' } }, el('span', null, vi ? 'Chênh lệch' : 'Difference'), el('span', { class: 'mono ' + (ok ? 'funds-text' : 'expense-text') }, fmtVnd(diff))),
      el('p', { class: 'p-muted', style: { fontSize: '0.62rem', marginTop: '5px' } },
        vi ? 'Nhắc hạn tính khi mở/làm mới · không có thông báo nền.'
          : 'Reminders compute on open/refresh · no background push.')
    ));
  }

  function renderAccountTab(root) {
    const vi = lang === 'vi';
    root.appendChild(el('div', { class: 'p-card', style: { display: 'flex', alignItems: 'center', gap: '10px' } },
      el('img', { src: './landing/mascot.svg', alt: '', width: 44, height: 44, style: { borderRadius: '11px', border: '1px solid #E2E8F0' } }),
      el('div', null,
        el('strong', { style: { fontSize: '0.84rem', display: 'block' } }, 'student@example.com'),
        el('span', { class: 'p-muted mono', style: { fontSize: '0.65rem' } }, 'acct_sample.sqlite3')
      )
    ));
    root.appendChild(el('div', { class: 'p-card' },
      el('h3', null, vi ? 'Cách ly & phiên đăng nhập' : 'Isolation & session'),
      el('p', { class: 'p-muted' }, vi
        ? 'Mỗi tài khoản có một tệp SQLite tài chính riêng. Mọi yêu cầu gửi Bearer token; đổi mật khẩu sẽ làm hết hạn toàn bộ phiên hiện có.'
        : 'Each account owns a separate SQLite database. Requests carry a Bearer token; changing your password invalidates all active sessions.'),
      el('div', { class: 'p-draft-row', style: { fontSize: '0.7rem', marginTop: '8px' } }, el('span', null, vi ? 'Múi giờ' : 'Timezone'), el('span', { class: 'mono' }, 'Asia/Ho_Chi_Minh')),
      el('div', { class: 'p-draft-row', style: { fontSize: '0.7rem' } }, el('span', null, vi ? 'Tiền tệ' : 'Currency'), el('span', { class: 'mono' }, 'VND (int)')),
      el('div', { class: 'p-draft-row', style: { fontSize: '0.7rem' } }, el('span', null, vi ? 'Chế độ' : 'Mode'), el('span', { class: 'mono' }, vi ? 'Xem trước tĩnh' : 'Static preview'))
    ));
    root.appendChild(el('button', {
      type: 'button',
      class: 'p-btn p-btn-primary',
      onclick: () => {
        phone = makeInitialPhoneState();
        showPhoneStatus(vi ? 'Đã khôi phục dữ liệu mẫu.' : 'Sample data restored.', false);
        renderPhone();
      }
    }, vi ? 'Khôi phục dữ liệu mẫu' : 'Reset sample data'));
  }

  const TAB_TITLES = {
    chat: 'Thêm khoản chi',
    stats: 'Tổng quan',
    budget: 'Ngân sách',
    bills: 'Hóa đơn định kỳ',
    account: 'Tài khoản'
  };

  function renderPhone() {
    const title = document.getElementById('phoneTitle');
    const screen = document.getElementById('phoneScreen');
    if (!screen || !title) return;
    title.textContent = TAB_TITLES[phone.tab] || 'Money Bot';

    document.querySelectorAll('.app-tab').forEach((btn) => {
      const active = btn.dataset.tab === phone.tab;
      btn.classList.toggle('is-active', active);
      btn.setAttribute('aria-selected', String(active));
    });

    screen.textContent = '';
    if (phone.tab === 'chat') renderChatTab(screen);
    else if (phone.tab === 'stats') renderStatsTab(screen);
    else if (phone.tab === 'budget') renderBudgetTab(screen);
    else if (phone.tab === 'bills') renderBillsTab(screen);
    else renderAccountTab(screen);
  }

  // Budget Formula Playground
  function renderFormulaLab() {
    const slider = document.getElementById('labBudgetSlider');
    const rows = document.getElementById('labRows');
    if (!slider || !rows) return;
    const B = parseInt(slider.value, 10);
    const res = calcSuggestion(B);

    document.getElementById('labBudgetValue').textContent = fmtVnd(res.B);
    document.getElementById('labFactorBadge').textContent =
      res.B >= res.A
        ? (lang === 'vi' ? 'Hệ số = 1.0000 (giữ nguyên)' : 'Factor = 1.0000 (capped)')
        : 'B/A = ' + res.factor.toFixed(4);
    document.getElementById('labSumA').textContent = fmtVnd(res.A);
    document.getElementById('labSumAlloc').textContent = fmtVnd(res.allocated);
    document.getElementById('labSumRem').textContent = fmtVnd(res.unallocated);

    const maxAvg = Math.max(...CATEGORIES.map((c) => c.avg));
    rows.textContent = '';
    for (const c of CATEGORIES) {
      const lim = res.limits[c.id];
      rows.appendChild(el('div', { class: 'lab-row' },
        el('div', { class: 'lab-row-head' },
          el('span', { class: 'lab-row-name' },
            el('span', { class: 'swatch', style: { '--c': c.color } }),
            lang === 'vi' ? c.vi : c.en
          ),
          el('span', { class: 'lab-row-vals mono' },
            (lang === 'vi' ? 'TB ' : 'avg ') + fmtVnd(c.avg) + ' → ',
            el('strong', null, fmtVnd(lim))
          )
        ),
        el('div', { class: 'lab-track' },
          el('div', { class: 'lab-avg-ghost', style: { width: ((c.avg / maxAvg) * 100).toFixed(1) + '%' } }),
          el('div', { class: 'lab-fill', style: { width: ((lim / maxAvg) * 100).toFixed(1) + '%', background: c.color } })
        )
      ));
    }
  }

  // API Table
  function renderApiTable() {
    const tbody = document.getElementById('apiTableBody');
    if (!tbody) return;
    tbody.textContent = '';
    const filtered = apiGroup === 'all' ? API_ROUTES : API_ROUTES.filter((r) => r.g === apiGroup);
    for (const r of filtered) {
      tbody.appendChild(el('tr', null,
        el('td', null, el('span', { class: 'method mono m-' + r.m }, r.m)),
        el('td', null, el('code', { class: 'api-path mono' }, r.p)),
        el('td', null, lang === 'vi' ? r.vi : r.en)
      ));
    }
  }

  // Apply language
  function setLang(next) {
    lang = next === 'vi' ? 'vi' : 'en';
    const dict = I18N[lang];
    document.documentElement.lang = lang;
    document.title = dict._title;

    document.querySelectorAll('[data-i18n]').forEach((node) => {
      const key = node.getAttribute('data-i18n');
      if (Object.prototype.hasOwnProperty.call(dict, key)) {
        node.textContent = dict[key];
      }
    });
    // data-i18n-html is used strictly for trusted static markup from I18N above
    document.querySelectorAll('[data-i18n-html]').forEach((node) => {
      const key = node.getAttribute('data-i18n-html');
      if (Object.prototype.hasOwnProperty.call(dict, key)) {
        node.innerHTML = dict[key];
      }
    });

    document.querySelectorAll('.lang-btn').forEach((btn) => {
      const active = btn.dataset.lang === lang;
      btn.classList.toggle('is-active', active);
      btn.setAttribute('aria-pressed', String(active));
    });

    try { localStorage.setItem('moneybot_pages_lang', lang); } catch (_) { /* ignore */ }
    renderFormulaLab();
    renderApiTable();
    renderPhone();
  }

  // Copy helper
  function copyText(text, btn) {
    const done = () => {
      btn.classList.add('is-copied');
      btn.textContent = lang === 'vi' ? 'Đã chép' : 'Copied';
      setTimeout(() => {
        btn.classList.remove('is-copied');
        btn.textContent = I18N[lang]['qs.copy'];
      }, 1800);
    };
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(done).catch(() => fallbackCopy(text, done));
    } else {
      fallbackCopy(text, done);
    }
  }

  function fallbackCopy(text, done) {
    const ta = el('textarea', { readonly: '', style: { position: 'fixed', opacity: '0' } }, text);
    document.body.appendChild(ta);
    ta.select();
    try { document.execCommand('copy'); done(); } catch (_) { /* ignore */ }
    document.body.removeChild(ta);
  }

  // Scroll reveal (never hides elements already at or above the viewport)
  function initReveal() {
    const nodes = Array.from(document.querySelectorAll('.reveal'));
    const showAll = () => nodes.forEach((n) => n.classList.add('is-visible'));
    if (!('IntersectionObserver' in window) || window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      showAll();
      return;
    }
    const revealInView = () => {
      const cutoff = window.innerHeight + 60;
      for (const n of nodes) {
        if (n.getBoundingClientRect().top <= cutoff) n.classList.add('is-visible');
      }
    };
    revealInView();
    document.documentElement.classList.add('js');
    const io = new IntersectionObserver((entries) => {
      for (const entry of entries) {
        if (entry.isIntersecting || entry.boundingClientRect.top <= window.innerHeight + 60) {
          entry.target.classList.add('is-visible');
          io.unobserve(entry.target);
        }
      }
    }, { threshold: 0, rootMargin: '80px 0px 80px 0px' });
    nodes.forEach((n) => { if (!n.classList.contains('is-visible')) io.observe(n); });
    window.addEventListener('hashchange', () => setTimeout(revealInView, 120));
    window.addEventListener('load', revealInView);
  }

  // Init
  function init() {
    let saved = 'en';
    try {
      const stored = localStorage.getItem('moneybot_pages_lang');
      if (stored === 'vi' || stored === 'en') saved = stored;
    } catch (_) { /* ignore */ }

    document.querySelectorAll('.lang-btn').forEach((btn) => {
      btn.addEventListener('click', () => setLang(btn.dataset.lang));
    });

    document.querySelectorAll('.app-tab').forEach((btn) => {
      btn.addEventListener('click', () => {
        phone.tab = btn.dataset.tab;
        renderPhone();
      });
    });

    const resetBtn = document.getElementById('phoneResetBtn');
    if (resetBtn) {
      resetBtn.addEventListener('click', () => {
        phone = makeInitialPhoneState();
        showPhoneStatus(lang === 'vi' ? 'Đã đặt lại dữ liệu mẫu.' : 'Sample preview reset.', false);
        renderPhone();
      });
    }

    const focusBtn = document.getElementById('focusPreviewBtn');
    if (focusBtn) {
      focusBtn.addEventListener('click', () => {
        phone.tab = 'chat';
        renderPhone();
        setTimeout(() => {
          const inp = document.getElementById('phoneChatInput');
          if (inp) inp.focus({ preventScroll: true });
        }, 350);
      });
    }

    const labSlider = document.getElementById('labBudgetSlider');
    if (labSlider) labSlider.addEventListener('input', renderFormulaLab);

    document.querySelectorAll('.filter-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        apiGroup = btn.dataset.apiGroup || 'all';
        document.querySelectorAll('.filter-btn').forEach((b) => {
          const active = b === btn;
          b.classList.toggle('is-active', active);
          b.setAttribute('aria-selected', String(active));
        });
        renderApiTable();
      });
    });

    document.querySelectorAll('.os-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        const target = btn.dataset.os === 'unix' ? 'unix' : 'win';
        document.querySelectorAll('.os-btn').forEach((b) => {
          const active = b.dataset.os === target;
          b.classList.toggle('is-active', active);
          b.setAttribute('aria-selected', String(active));
        });
        document.querySelectorAll('.os-panel').forEach((panel) => {
          panel.hidden = panel.dataset.osPanel !== target;
        });
      });
    });

    document.querySelectorAll('.copy-btn').forEach((btn) => {
      btn.addEventListener('click', () => copyText(btn.dataset.copy || '', btn));
    });

    const menuToggle = document.getElementById('menuToggle');
    const mobileNav = document.getElementById('mobileNav');
    if (menuToggle && mobileNav) {
      const closeMenu = () => {
        mobileNav.hidden = true;
        menuToggle.setAttribute('aria-expanded', 'false');
      };
      menuToggle.addEventListener('click', () => {
        const next = mobileNav.hidden;
        mobileNav.hidden = !next;
        menuToggle.setAttribute('aria-expanded', String(next));
      });
      mobileNav.querySelectorAll('a').forEach((a) => a.addEventListener('click', closeMenu));
      document.addEventListener('keydown', (e) => { if (e.key === 'Escape') closeMenu(); });
    }

    setLang(saved);
    initReveal();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
