import { expenseFields } from './transaction-editor.js';

const PATH = '/chat/web';

export async function render(root, ctx) {
  const state = await ctx.api.call('GET', PATH);
  const { h, card, action, field, formDialog, confirmDialog, money, categoryLabel, error } = ctx.ui;

  async function apply(body, file) {
    try {
      const result = file
        ? await ctx.api.upload(PATH + '/receipt', file)
        : await ctx.api.call('POST', PATH, body);
      ctx.rememberReceipt(result);
      await ctx.refresh();
    } finally { ctx.pendingStatus(); }
  }

  const message = field('Nội dung khoản chi', { tag: 'textarea', rows: 2, maxlength: 2000,
    required: true, placeholder: 'Ví dụ ăn trưa 45k' });
  const send = h('button', { class: 'btn primary', type: 'submit' }, 'Gửi');
  const messages = card(h('h2', {}, 'Chat chi tiêu'),
    h('div', { class: 'chat-history', 'aria-label': 'Lịch sử hội thoại' },
      state.history.length ? state.history.map(row =>
        h('p', { class: row.role === 'user' ? 'bubble bubble-user' : 'bubble' }, row.content))
        : h('p', { class: 'empty' }, 'Nhập khoản chi hoặc tải hóa đơn để tạo bản nháp.')),
    h('form', { onsubmit: async event => {
      event.preventDefault();
      send.disabled = true;
      try { await apply({ action: 'send', text: message.input.value }); }
      catch (problem) { error(problem); }
      finally { send.disabled = false; }
    } }, message.field, send));

  const receipt = field('Ảnh hoặc PDF', { type: 'file', accept: 'image/*,application/pdf,.pdf' });
  const receiptPanel = card(h('h2', {}, 'Quét hóa đơn'), receipt.field,
    h('p', { class: 'muted field-hint' }, 'Tệp tối đa 10 MB. Kiểm tra bản nháp trước khi lưu.'),
    action('Đọc hóa đơn', async () => apply(null, receipt.input.files[0] || new Blob())));

  const draft = state.draft;
  const drafts = draft ? draftCard(draft) : null;
  const recognition = ctx.receiptText(draft);
  const aiText = field('Văn bản hóa đơn', { tag: 'textarea', rows: 6, maxlength: 12000,
    placeholder: 'Dán nội dung hóa đơn để phân loại từng món' });
  aiText.input.value = recognition;
  const aiResults = h('div', { class: 'item-results', 'aria-live': 'polite' });
  const aiPanel = card(h('h2', {}, 'Phân loại từng món'), aiText.field,
    h('p', { class: 'muted field-hint' }, 'Kiểm tra thông tin riêng tư trước khi gửi văn bản tới AI của trường.'),
    action('Phân loại văn bản', async () => {
      const text = aiText.input.value.trim();
      if (!text) throw new Error('Nhập văn bản hóa đơn trước.');
      aiResults.replaceChildren(h('p', { class: 'muted' }, 'Đang phân loại…'));
      try {
        const result = await ctx.api.call('POST', '/receipt/items', { text });
        aiResults.replaceChildren(result.items.length
          ? h('ul', { class: 'clean-list' }, result.items.map(item =>
            h('li', {}, h('div', {}, h('strong', {}, item.name),
              h('small', { class: 'cell-subtitle' }, categoryLabel(item.category_id))),
              item.amount_text == null ? null : h('span', { class: 'num' }, item.amount_text + ' đ'))))
          : h('p', { class: 'empty' }, 'Chưa tìm thấy món hàng trong văn bản.'));
      } catch (problem) {
        aiResults.replaceChildren();
        throw problem;
      }
    }), aiResults);

  root.append(h('div', { class: 'panel-grid chat-layout' }, h('div', {}, drafts, messages),
    h('div', {}, receiptPanel, aiPanel)));

  function draftCard(entry) {
    const fields = entry.fields;
    const expense = entry.intent === 'record_expense';
    const bill = entry.intent === 'create_recurring_bill';
    const target = { draft_id: entry.id, version: entry.version };
    const errors = Object.values(state.errors || {});
    const buttons = h('div', { class: 'actions' });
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
      if (await confirmDialog('Hủy bản nháp', 'Bản nháp này sẽ được bỏ.', 'Hủy bản nháp')) {
        await apply({ action: 'cancel', ...target });
      }
    }));
    if (state.pending) buttons.append(action('Kiểm tra kết quả lưu', () => apply({ action: 'retry' })));
    return h('section', { class: 'card draft-card' }, h('h2', {}, 'Bản nháp'),
      h('div', { class: 'draft-total' }, h('strong', {}, fields.description || fields.name || 'Đang bổ sung'),
        h('span', { class: 'num' }, money(fields.amount_vnd))),
      expense && h('p', { class: 'muted' }, [categoryLabel(fields.category_id), fields.date, fields.merchant].filter(Boolean).join(' · ')),
      errors.length > 0 && h('ul', { class: 'attention' }, errors.map(text => h('li', {}, text))), buttons);
  }
}
