import { h } from '../core/util.js';
import { settings, INKS } from '../core/settings.js';

/**
 * Settings controls, shared by the Settings app and Control Center. Each one
 * reads and writes the settings store, so both places stay in step.
 */
function bind(render) {
  const el = render();
  const unsubscribe = settings.subscribe(() => {
    unsubscribe();
    if (!el.isConnected) return;
    const focusIndex = [...el.querySelectorAll('button')].indexOf(document.activeElement);
    const next = bind(render);
    el.replaceWith(next);
    if (focusIndex >= 0) next.querySelectorAll('button')[focusIndex]?.focus({ preventScroll: true });
    else if (document.activeElement === document.body && el.matches('button')) next.focus({ preventScroll: true });
  });
  return el;
}

const segmented = (key, options) => bind(() => h('div', { class: 'seg', role: 'radiogroup' }, ...options.map(([value, label]) => h('button', {
  class: 'seg-option', type: 'button', role: 'radio', 'aria-checked': settings.get()[key] === value, onclick: () => settings.set({ [key]: value }),
}, label))));

export const iconStyleControl = () => segmented('iconStyle', [['color', 'Color'], ['clear', 'Monochrome']]);

export const inkControl = () => bind(() => h('div', { class: 'swatches', role: 'radiogroup', 'aria-label': 'Accent and wallpaper color' },
  ...Object.entries(INKS).map(([key, ink]) => h('button', {
    class: 'swatch', type: 'button', role: 'radio', 'aria-checked': settings.get().ink === key, 'aria-label': ink.label, title: ink.label,
    style: { '--swatch': ink.color }, onclick: () => settings.set({ ink: key }),
  }))));

function slider(key, min, max, step, label) {
  const input = h('input', { class: 'slider', type: 'range', min, max, step, value: settings.get()[key], 'aria-label': label });
  input.addEventListener('input', () => settings.set({ [key]: Number(input.value) }));
  const unsubscribe = settings.subscribe((s) => {
    if (!input.isConnected) { unsubscribe(); return; }
    if (document.activeElement !== input) input.value = s[key];
  });
  return input;
}

export const glassControl = () => slider('glass', 0, 1, 0.01, 'Surface opacity');
export const dockSizeControl = () => slider('dockSize', 40, 68, 1, 'Panel icon size');

export const toggle = (key, label) => bind(() => h('button', {
  class: 'switch', type: 'button', role: 'switch', 'aria-checked': Boolean(settings.get()[key]), 'aria-label': label,
  onclick: () => settings.set({ [key]: !settings.get()[key] }),
}, h('i', {})));
