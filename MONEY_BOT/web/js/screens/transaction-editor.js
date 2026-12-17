export function expenseFields(ui, row = {}) {
  const { h, field, CATEGORIES, today, parseAmount } = ui;
  const description = field('Nội dung', { value: row.description ?? '', required: true, maxlength: 300 });
  const amount = field('Số tiền (VND)', { value: row.amount_vnd ?? '', inputmode: 'numeric', required: true });
  const date = field('Ngày', { type: 'date', min: '2000-01-01', max: today(), value: row.date ?? today(), required: true });
  const merchant = field('Cửa hàng', { value: row.merchant ?? '', maxlength: 120 });
  const category = field('Danh mục', { tag: 'select', required: true });
  category.input.replaceChildren(h('option', { value: '' }, 'Chọn danh mục'),
    ...CATEGORIES.map(([code, label]) => h('option', { value: code, selected: row.category_id === code }, label)));
  return {
    form: h('div', { class: 'form-grid' }, description.field, amount.field, date.field, category.field, merchant.field),
    data() {
      const value = parseAmount(amount.input.value);
      if (!value) throw new Error('Số tiền phải là số nguyên dương.');
      return { description: description.input.value.trim(), amount_vnd: value, date: date.input.value,
        category_id: category.input.value, merchant: merchant.input.value.trim() };
    },
  };
}

export async function openTransactionEditor(ctx, row, onDone) {
  const fields = expenseFields(ctx.ui, row || {});
  if (!await ctx.ui.formDialog(row ? 'Sửa khoản chi' : 'Ghi khoản chi', fields.form,
    row ? 'Lưu thay đổi' : 'Xác nhận lưu')) return;
  try {
    const path = row ? '/transactions/' + encodeURIComponent(row.id) : '/transactions';
    await ctx.api.call(row ? 'PUT' : 'POST', path, fields.data());
    ctx.ui.status('Đã lưu khoản chi.', 'ok');
    await onDone();
  } finally { ctx.pendingStatus(); }
}
