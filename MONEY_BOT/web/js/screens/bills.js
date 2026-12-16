const STATE = {
  PAID: 'Đã trả', OVERDUE: 'Quá hạn', DUE_TODAY: 'Đến hạn hôm nay', DUE_SOON: 'Sắp đến hạn', UPCOMING: 'Chưa đến hạn',
};

export async function render(root, ctx) {
  const { h, field, card, action, formDialog, confirmDialog, money, parseAmount, status, today } = ctx.ui;
  const limit = 20;
  const view = h('div');
  root.append(h('div', { class: 'screen-toolbar' }, action('Tạo lịch hóa đơn', () => edit(), 'primary')), view);

  function billPath(bill) { return '/bills/' + encodeURIComponent(bill.id); }

  async function save(method, path, value, notice) {
    try {
      await ctx.api.call(method, path, value);
      status(notice, 'ok');
      await ctx.refresh();
    } finally { ctx.pendingStatus(); }
  }

  async function edit(bill) {
    const name = field('Tên hóa đơn', { required: true, maxlength: 300, value: bill?.name ?? '' });
    const amount = field('Số tiền dự kiến (VND)', { required: true, inputmode: 'numeric', value: bill?.amount_vnd ?? '' });
    const day = field('Ngày lặp theo tháng', { type: 'number', required: true, min: 1, max: 31, value: bill?.due_day ?? '' });
    const start = field('Tháng bắt đầu', { type: 'month', required: true, min: '2000-01', value: bill?.start_month ?? ctx.month });
    const end = field('Tháng kết thúc', { type: 'month', value: bill?.end_month ?? '' });
    const form = h('div', { class: 'form-grid' }, name.field, amount.field, day.field, start.field, bill && end.field);
    if (!await formDialog(bill ? 'Sửa lịch hóa đơn' : 'Tạo lịch hóa đơn', form)) return;
    const amountVnd = parseAmount(amount.input.value);
    if (!amountVnd) throw new Error('Số tiền phải là số nguyên dương.');
    const value = { name: name.input.value.trim(), amount_vnd: amountVnd, due_day: Number(day.input.value), start_month: start.input.value };
    if (bill) value.end_month = end.input.value || null;
    await save(bill ? 'PUT' : 'POST', bill ? billPath(bill) : '/bills', value, 'Đã lưu lịch hóa đơn.');
  }

  async function stop(bill) {
    if (await confirmDialog('Ngừng lịch hóa đơn', bill.name, 'Ngừng lịch')) {
      await save('DELETE', billPath(bill), null, 'Đã ngừng lịch hóa đơn.');
    }
  }

  async function pay(period) {
    const rows = await ctx.api.call('GET', '/transactions?month=' + encodeURIComponent(period.month));
    const date = field('Ngày thanh toán', { type: 'date', required: true, value: today(), max: today() });
    const amount = field('Số tiền thanh toán (VND)', { inputmode: 'numeric', value: period.amount_vnd });
    const link = field('Liên kết khoản chi đã ghi', { tag: 'select' });
    link.input.replaceChildren(h('option', { value: '' }, 'Ghi khoản chi mới'),
      ...rows.filter(row => row.category_id === 'utilities').map(row =>
        h('option', { value: row.id }, row.description + ' · ' + money(row.amount_vnd))));
    link.input.addEventListener('change', () => {
      const row = rows.find(item => item.id === link.input.value);
      amount.input.disabled = Boolean(row);
      if (row) { amount.input.value = row.amount_vnd; date.input.value = row.date; }
    });
    if (!await formDialog('Xác nhận thanh toán ' + period.name,
      h('div', {}, link.field, date.field, amount.field), 'Xác nhận thanh toán')) return;
    const value = parseAmount(amount.input.value);
    if (!value) throw new Error('Số tiền phải là số nguyên dương.');
    const data = { month: period.month, paid_on: date.input.value,
      expense_id: link.input.value || null, amount_vnd: value };
    await save('POST', billPath(period) + '/pay', data, 'Đã xác nhận thanh toán.');
  }

  async function draw(offset = 0, history = 'recent') {
    const data = await ctx.api.call('GET', '/bills?limit=' + limit + '&offset=' + offset + '&history=' + history);
    const obligations = data.obligations;
    const balance = {
      UNKNOWN: 'Chưa có ngân sách tổng tháng ' + obligations.start.slice(0, 7) + '.',
      SHORT: 'Ngân sách còn lại thiếu ' + money(obligations.shortfall) + ' để trả các hóa đơn đang xét.',
      ENOUGH: 'Ngân sách còn lại đủ cho các hóa đơn đang xét, dư ' + money(obligations.surplus) + '.',
    }[obligations.status];
    const scheduleRows = data.schedules.map(bill => h('li', {},
      h('div', {}, h('strong', {}, bill.name), h('small', { class: 'cell-subtitle' },
        money(bill.amount_vnd) + ' · ngày ' + bill.due_day + (bill.end_month ? ' · kết thúc ' + bill.end_month : ''))),
      h('div', { class: 'actions' }, action('Sửa', () => edit(bill), 'small'),
        !bill.end_month && action('Ngừng', () => stop(bill), 'danger small'))));
    const schedules = card(h('h2', {}, 'Lịch hóa đơn'), scheduleRows.length
      ? h('ul', { class: 'clean-list' }, scheduleRows)
      : h('p', { class: 'empty' }, 'Chưa tạo lịch hóa đơn.'));
    const periodRows = data.periods.map(period => h('tr', {},
      h('td', {}, period.name), h('td', {}, period.due_date),
      h('td', { class: 'num' }, money(period.paid_amount ?? period.amount_vnd)),
      h('td', {}, STATE[period.status] || period.status),
      h('td', {}, period.status !== 'PAID' && action('Thanh toán', () => pay(period), 'small'))));
    const periodHead = ['Hóa đơn', 'Đến hạn', 'Số tiền', 'Trạng thái', 'Thao tác'];
    const periods = card(h('div', { class: 'section-heading' }, h('h2', {}, 'Các kỳ hóa đơn'),
      action(history === 'all' ? 'Lịch sử gần đây' : 'Toàn bộ lịch sử', () => draw(0, history === 'all' ? 'recent' : 'all'), 'small')),
      periodRows.length ? h('div', { class: 'table-scroll' }, h('table', {},
        h('thead', {}, h('tr', {}, periodHead.map(label => h('th', {}, label)))),
        h('tbody', {}, periodRows)))
        : h('p', { class: 'empty' }, 'Chưa có kỳ hóa đơn nào.'),
      h('div', { class: 'actions' },
        offset > 0 && action('Trang trước', () => draw(Math.max(0, offset - limit), history), 'small'),
        data.has_more && action('Trang sau', () => draw(offset + limit, history), 'small')));
    view.replaceChildren(h('div', { class: 'panel-grid' },
      card(h('h2', {}, 'Nghĩa vụ đến hạn'), h('strong', { class: 'amount-large' }, money(obligations.obligations)),
        balance && h('p', { class: 'muted' }, balance),
        obligations.excluded && h('p', { class: 'muted' }, obligations.excluded),
        data.reminders.length > 0 && h('ul', { class: 'clean-list' }, data.reminders.map(item =>
          h('li', {}, h('span', {}, item.name), h('span', { class: 'num' }, item.due_date))))),
      schedules), periods);
  }

  await draw();
}
