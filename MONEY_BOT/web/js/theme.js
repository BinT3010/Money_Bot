import { field, h } from './ui.js';

const themes = [
  ['android', 'Android'],
  ['green', 'Xanh lá'],
];

export function applyTheme(theme) {
  document.documentElement.dataset.theme = themes.some(([value]) => value === theme) ? theme : 'android';
}

export function themePicker(ctx) {
  const picker = field('Giao diện', { tag: 'select' });
  picker.field.classList.add('theme-picker');
  picker.input.replaceChildren(...themes.map(([value, label]) => h('option', { value }, label)));
  picker.input.value = document.documentElement.dataset.theme;
  picker.input.addEventListener('change', async () => {
    const token = ctx.api.session.token();
    picker.input.disabled = true;
    try {
      const saved = await ctx.api.call('PUT', '/auth/appearance', { theme: picker.input.value });
      if (token === ctx.api.session.token()) {
        applyTheme(saved.theme);
        ctx.ui.status('Đã lưu giao diện.', 'ok');
      }
    } catch (problem) {
      if (token === ctx.api.session.token()) ctx.ui.error(problem);
    } finally {
      picker.input.value = document.documentElement.dataset.theme;
      picker.input.disabled = false;
    }
  });
  return picker.field;
}
