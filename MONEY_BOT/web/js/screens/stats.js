import { openTransactionEditor } from './transaction-editor.js';

export async function render(root, ctx) {
  const { h, card, action, money, categoryLabel, alertLabel, monthLabel, monthPicker, status } = ctx.ui;
  const month = encodeURIComponent(ctx.month);
  const [summary, history, rows] = await Promise.all([
    ctx.api.call('GET', '/summary?month=' + month),
    ctx.api.call('GET', '/summary/history?month=' + month + '&months=6'),
    ctx.api.call('GET', '/transactions?month=' + month),
  ]);
  const largest = Math.max(1, ...history.map(row => row.total));
  const biggestCategory = Math.max(1, ...summary.categories.map(row => row.spent));

  function metric(label, value, note, variant = '') {
    const amountClass = value < 0 ? 'metric-outflow' : value > 0 ? 'metric-funds' : '';
    return h('section', { class: 'card metric ' + variant },
      h('span', {}, label), h('strong', { class: amountClass }, money(value)), note && h('small', {}, note));
  }

  async function remove(row) {
    if (!await ctx.ui.confirmDialog('Xóa khoản chi', row.description, 'Xóa khoản chi')) return;
    try {
      await ctx.api.call('DELETE', '/transactions/' + encodeURIComponent(row.id));
      status('Đã xóa khoản chi.', 'ok');
      await ctx.refresh();
    } finally { ctx.pendingStatus(); }
  }

  const historyPanel = card(h('h2', {}, 'Chi tiêu theo tháng'),
    h('div', { class: 'trend' }, history.map(row =>
      h('div', { class: 'trend-row' }, h('span', {}, monthLabel(row.month)),
        h('meter', { min: 0, max: largest, value: row.total, 'aria-label': monthLabel(row.month) + ' ' + money(row.total) }),
        h('strong', { class: 'num' }, money(row.total))))));
  const categories = card(h('h2', {}, 'Theo danh mục'),
    summary.categories.map(row => h('div', { class: 'category-row', dataset: { category: row.category_id } },
      h('div', { class: 'category-label' }, h('span', {}, row.label),
        h('strong', { class: 'num' }, money(row.spent))),
      h('meter', { min: 0, max: biggestCategory, value: row.spent, 'aria-label': row.label + ' ' + money(row.spent) }),
      row.limit !== null && h('small', { class: row.level === 'OVER' ? 'attention' : 'muted' },
        alertLabel(row.level) + ' · ' + money(row.limit)))));
  const transactions = card(h('div', { class: 'section-heading' },
    h('h2', {}, 'Giao dịch'), action('Ghi thủ công', () => openTransactionEditor(ctx, null, ctx.refresh))),
    rows.length ? h('div', { class: 'table-scroll' }, h('table', {},
      h('thead', {}, h('tr', {}, ['Nội dung', 'Danh mục', 'Ngày', 'Số tiền', 'Thao tác'].map(label => h('th', {}, label)))),
      h('tbody', {}, rows.map(row => h('tr', {},
        h('td', {}, h('strong', {}, row.description), row.merchant && h('small', { class: 'cell-subtitle' }, row.merchant)),
        h('td', {}, categoryLabel(row.category_id)), h('td', {}, row.date),
        h('td', { class: 'num' }, money(row.amount_vnd)),
        h('td', {}, h('div', { class: 'actions' },
          action('Sửa', () => openTransactionEditor(ctx, row, ctx.refresh), 'small'),
          action('Xóa', () => remove(row), 'small danger'))))))))
      : h('p', { class: 'empty' }, 'Tháng này chưa có khoản chi nào.'));

  root.append(h('div', { class: 'screen-toolbar' }, monthPicker(ctx),
    action('Thêm khoản chi', () => ctx.navigate('chat'), 'primary')),
    h('div', { class: 'metrics' },
      metric('Tổng chi', summary.total, summary.count + ' giao dịch', 'metric-primary'),
      metric('Ngân sách', summary.budget.total, summary.budget.total === null ? 'Chưa đặt ngân sách' : monthLabel(ctx.month)),
      metric('Còn lại', summary.remaining)),
    h('div', { class: 'panel-grid' }, historyPanel, categories), transactions);
}
