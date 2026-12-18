import { expenseFields, openTransactionEditor } from './transaction-editor.js';

const PATH = '/chat/web';

export async function render(root, ctx) {
  const state = await ctx.api.call('GET', PATH);
  const { h, card, action, field, formDialog, confirmDialog, money, categoryLabel, error } = ctx.ui;

  const draft = state.draft;
  const recognition = state.ocr_text || '';

  async function apply(body) {
    try {
      await ctx.api.call('POST', PATH, body);
      await ctx.refresh();
    } finally { ctx.pendingStatus(); }
  }

  const message = field('Nội dung khoản chi', { tag: 'textarea', rows: 2, maxlength: 2000,
    required: true });
  const send = h('button', { class: 'btn primary', type: 'submit' }, 'Gửi');
  const messages = card(h('h2', {}, 'Chat chi tiêu'),
    state.history.length > 0 && h('div', { class: 'chat-history', 'aria-label': 'Lịch sử hội thoại' },
      state.history.map(row =>
        h('p', { class: row.role === 'user' ? 'bubble bubble-user' : 'bubble' }, row.content))),
    h('form', { class: 'chat-compose', onsubmit: async event => {
      event.preventDefault();
      send.disabled = true;
      try { await apply({ action: 'send', text: message.input.value }); }
      catch (problem) { error(problem); }
      finally { send.disabled = false; }
    } }, message.field, send));

  const receipt = field('Ảnh hoặc PDF', { type: 'file', accept: 'image/*,application/pdf,.pdf' });
  const receiptPanel = card(h('h2', {}, 'Quét hóa đơn'), receipt.field,
    action('Đọc hóa đơn', async () => {
      const file = receipt.input.files[0];
      if (!file) throw new Error('Hãy chọn ảnh hoặc PDF.');
      if (state.pending) throw new Error('Hãy kiểm tra kết quả lưu đang chờ trước khi đọc hóa đơn mới.');
      const replacement = draft && {
        replace_draft_id: draft.id, replace_draft_version: draft.version,
      };
      if (replacement && !await confirmDialog('Thay bản nháp bằng hóa đơn mới?', null, 'Thay bản nháp')) return;
      try {
        await ctx.api.upload(PATH + '/receipt', file, replacement);
        await ctx.refresh();
        document.getElementById('receipt-review')?.scrollIntoView({ block: 'nearest' });
      } finally { ctx.pendingStatus(); }
    }));

  const aiText = field('Văn bản hóa đơn', { tag: 'textarea', rows: 6, maxlength: 12000 });
  aiText.input.value = recognition;
  const aiResults = h('div', { class: 'item-results', 'aria-live': 'polite' });
  const verifiedTotal = draft?.fields.receipt_total_vnd;
  const classify = action('Phân loại bằng AI', async () => {
    const text = aiText.input.value.trim();
    if (!text) {
      aiResults.replaceChildren(h('p', { class: 'attention' }, 'Nhập văn bản hóa đơn.'));
      aiText.input.focus();
      return;
    }
    aiResults.replaceChildren(h('p', { class: 'muted' }, 'Đang phân loại…'));
    try {
      const result = await ctx.api.call('POST', '/receipt/items', { text });
      aiResults.replaceChildren(result.items.length
        ? h('ul', { class: 'clean-list' }, result.items.map(item =>
          h('li', {}, h('div', {}, h('strong', {}, item.name),
            h('small', { class: 'cell-subtitle' }, categoryLabel(item.category_id))),
            item.amount_text == null ? null : h('span', { class: 'num' }, item.amount_text + ' đ'))))
        : h('p', { class: 'empty' }, 'Không tìm thấy hàng hóa hoặc dịch vụ riêng trong văn bản.'));
    } catch (problem) {
      aiResults.replaceChildren(h('p', { class: 'attention' }, problem.message));
    }
  }, 'primary');
  const aiPanel = h('section', { id: 'receipt-review', class: 'card' },
    h('h2', {}, 'Phân loại từng món'),
    verifiedTotal != null && h('p', { class: 'muted' }, 'Tổng trên hóa đơn: ', money(verifiedTotal)),
    aiText.field, classify, aiResults);

  root.append(
    h('div', { class: 'screen-toolbar capture-toolbar' },
      action('＋ Thêm khoản chi', () => openTransactionEditor(ctx, null, ctx.refresh), 'primary')),
    h('div', { class: 'panel-grid chat-layout' }, h('div', {}, draft && draftCard(draft), messages),
      h('div', {}, receiptPanel, aiPanel)));

  function draftCard(entry) {
    const fields = entry.fields;
    const expense = entry.intent === 'record_expense';
    const bill = entry.intent === 'create_recurring_bill';
    const target = { draft_id: entry.id, version: entry.version };
    const errors = Object.values(state.errors || {});
    const payment = fields.receipt_payment;
    const buttons = h('div', { class: 'actions' });
    if (recognition.trim()) {
      buttons.append(action('Xem văn bản OCR', () => aiText.input.focus()));
    }
    if (expense || bill) buttons.append(action('Sửa bản nháp', async () => {
      let editor;
      if (expense) editor = expenseFields(ctx.ui, fields);
      else {
        const name = field('Tên hóa đơn', { value: fields.name ?? '', required: true });
        const amount = field('Số tiền (VND)', { type: 'number', value: fields.amount_vnd ?? '', min: 1, required: true });
        const day = field('Ngày lặp', { type: 'number', value: fields.due_day ?? '', min: 1, max: 31, required: true });
        const start = field('Tháng bắt đầu', { type: 'month', value: fields.start_month ?? ctx.month, required: true });
        editor = { form: h('div', { class: 'form-grid' }, name.field, amount.field, day.field, start.field),
          data: () => ({ name: name.input.value.trim(), amount_vnd: Number(amount.input.value),
            due_day: Number(day.input.value), start_month: start.input.value }) };
      }
      if (await formDialog('Sửa bản nháp', editor.form)) await apply({ action: 'edit', ...target, fields: editor.data() });
    }));
    if (state.can_confirm) buttons.append(action('Xác nhận lưu', () => apply({ action: 'confirm', ...target }), 'primary'));
    if (!state.pending) buttons.append(action('Hủy bản nháp', async () => {
      if (await confirmDialog('Hủy bản nháp', null, 'Hủy bản nháp')) {
        await apply({ action: 'cancel', ...target });
      }
    }));
    if (state.pending) buttons.append(action('Kiểm tra kết quả lưu', () => apply({ action: 'retry' })));
    return h('section', { class: 'card draft-card' }, h('h2', {}, 'Bản nháp'),
      h('div', { class: 'draft-total' }, h('strong', {}, fields.description || fields.name || 'Đang bổ sung'),
        h('span', { class: 'num' }, money(fields.amount_vnd))),
      expense && h('p', { class: 'muted' }, [categoryLabel(fields.category_id), fields.date, fields.merchant].filter(Boolean).join(' · ')),
      payment && h('p', { class: 'muted' },
        'Đã tạm ứng: ', money(payment.advance_vnd), ' · Số dư trên phiếu: ', money(payment.balance_vnd)),
      errors.length > 0 && h('ul', { class: 'attention' }, errors.map(text => h('li', {}, text))), buttons);
  }
}
