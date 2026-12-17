import { field, h } from './ui.js';

const storageKey = 'moneybot.web.theme';
const themes = [
  ['android', 'Android'],
  ['green', 'Xanh lá'],
];

try {
  const saved = localStorage.getItem(storageKey);
  if (themes.some(([value]) => value === saved)) document.documentElement.dataset.theme = saved;
} catch {
  // The default remains available when browser storage is blocked.
}

export function themePicker() {
  const picker = field('Giao diện', { tag: 'select' });
  picker.field.classList.add('theme-picker');
  picker.input.replaceChildren(...themes.map(([value, label]) => h('option', { value }, label)));
  picker.input.value = document.documentElement.dataset.theme;
  picker.input.addEventListener('change', () => {
    const value = picker.input.value;
    document.documentElement.dataset.theme = value;
    try { localStorage.setItem(storageKey, value); }
    catch { /* The selected theme still applies to this page. */ }
  });
  return picker.field;
}
