export async function render(root, ctx) {
  const { h, field, card, action, monthPicker, parseAmount, money, alertLabel, status, error } = ctx.ui;
  const path = '/budgets/' + encodeURIComponent(ctx.month);
  const [budget, summary] = await Promise.all([
    ctx.api.call('GET', path),
    ctx.api.call('GET', '/summary?month=' + encodeURIComponent(ctx.month)),
  ]);
  const total = field('Ngân sách tổng (VND)', { required: true, inputmode: 'numeric', value: budget.total ?? '' });
  const threshold = field('Ngưỡng cảnh báo (%)', { type: 'number', required: true, min: 1, max: 99, value: budget.threshold });
  const fields = new Map(summary.categories.map(row => [row.category_id, field(row.label,
    { value: budget.limits[row.category_id] ?? '', inputmode: 'numeric', placeholder: 'Chưa đặt' })]));
  const recommendation = h('div', { 'aria-live': 'polite' });
  const save = h('button', { class: 'btn primary', type: 'submit' }, 'Lưu ngân sách');

  async function submit(event) {
    event.preventDefault();
    save.disabled = true;
    try {
      const amount = parseAmount(total.input.value);
      if (!amount) throw new Error('Ngân sách tổng phải là số nguyên dương.');
      const limits = {};
      for (const [id, item] of fields) {
        if (!item.input.value.trim()) continue;
        const limit = parseAmount(item.input.value);
        if (limit === null) throw new Error('Hạn mức phải là số nguyên không âm.');
        limits[id] = limit;
      }
      await ctx.api.call('PUT', path, { total: amount, threshold: Number(threshold.input.value), limits });
      status('Đã lưu ngân sách.', 'ok');
      await ctx.refresh();
    } catch (problem) { error(problem); }
    finally { save.disabled = false; ctx.pendingStatus(); }
  }

  const form = h('form', { onsubmit: submit },
    h('div', { class: 'form-grid' }, total.field, threshold.field),
    h('h3', {}, 'Hạn mức danh mục'),
    h('div', { class: 'form-grid' }, Array.from(fields.values(), value => value.field)),
    h('div', { class: 'actions' }, save,
      action('Xem gợi ý', async () => {
        const result = await ctx.api.call('GET', path + '/suggestions');
        if (!result.available) {
          const missing = result.missing ?? [];
          const reasons = [
            missing.includes('budget') && 'Chưa có ngân sách tổng.',
            missing.includes('history') && 'Chưa đủ ba tháng lịch sử chi tiêu.',
          ].filter(Boolean);
          recommendation.replaceChildren(h('p', { class: 'muted' },
            reasons.join(' ') || 'Ba tháng gần nhất không có chi tiêu.'));
          return;
        }
        recommendation.replaceChildren(h('p', { class: 'muted' }, result.reason), action('Điền gợi ý vào biểu mẫu', () => {
          for (const [id, item] of fields) item.input.value = result.limits[id] ?? '';
          status('Đã điền gợi ý.');
        }));
      })), recommendation);

  root.append(h('div', { class: 'screen-toolbar' }, monthPicker(ctx)),
    h('div', { class: 'panel-grid' }, card(h('h2', {}, 'Thiết lập ngân sách'), form),
      card(h('h2', {}, 'Theo dõi hạn mức'),
        h('ul', { class: 'clean-list' }, summary.categories.map(row =>
          h('li', {}, h('div', {}, h('strong', {}, row.label),
            h('small', { class: 'cell-subtitle' }, alertLabel(row.level))),
          h('span', { class: 'num' }, money(row.spent) + (row.limit === null ? '' : ' / ' + money(row.limit)))))))));
}
