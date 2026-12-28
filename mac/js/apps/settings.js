import { h } from '../core/util.js';
import { settings } from '../core/settings.js';
import { iconStyleControl, inkControl, glassControl, dockSizeControl, toggle } from '../shell/controls.js';

export function mount(win) {
  win.setTitle('Settings');
  win.setRoute('app/settings');
  const row = (label, note, control) => h('div', { class: 'set-row' }, h('div', {}, h('strong', {}, label), note && h('small', {}, note)), control);
  const group = (title, ...rows) => h('section', { class: 'set-group' }, h('h3', {}, title), h('div', { class: 'set-card' }, ...rows));
  win.body.append(h('div', { class: 'settings scroll' },
    group('Icons',
      row('App icons', null, iconStyleControl())),
    group('Wallpaper',
      row('Ink', null, inkControl()),
      row('Motion', null, toggle('motion', 'Wallpaper motion')),
      h('p', { class: 'set-note' }, 'Hands after a dot-matrix piece by @samdape.')),
    group('Liquid Glass',
      row('Glass', 'Clear to tinted', h('div', { class: 'set-slider' }, glassControl()))),
    group('Dock',
      row('Size', null, h('div', { class: 'set-slider' }, dockSizeControl())),
      row('Magnification', null, toggle('dockMagnify', 'Dock magnification'))),
    h('button', { class: 'button button-quiet set-reset', type: 'button', onclick: () => settings.reset() }, 'Restore defaults')));
}
