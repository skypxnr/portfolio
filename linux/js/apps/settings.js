import { h } from '../core/util.js';
import { wallpaperChoices } from '../shell/panels.js';
import { settings } from '../core/settings.js';
import { iconStyleControl, inkControl, glassControl, dockSizeControl, toggle } from '../shell/controls.js';

export function mount(win) {
  win.setTitle('Settings');
  win.setRoute('app/settings');
  const row = (label, note, control) => h('div', { class: 'set-row' }, h('div', {}, h('strong', {}, label), note && h('small', {}, note)), control);
  const group = (title, ...rows) => h('section', { class: 'set-group' }, h('h3', {}, title), h('div', { class: 'set-card' }, ...rows));
  const wallpapers = h('div', { class: 'wallpaper-strip set-wallpapers' });
  function refreshWallpapers() {
    const focused = document.activeElement?.dataset.wallpaper;
    wallpapers.replaceChildren(...wallpaperChoices());
    if (focused) wallpapers.querySelector(`[data-wallpaper="${focused}"]`)?.focus({ preventScroll: true });
  }
  refreshWallpapers();
  win.onClose(settings.subscribe(refreshWallpapers));
  win.body.append(h('div', { class: 'settings scroll' },
    group('Icons',
      row('App icons', null, iconStyleControl())),
    group('Wallpaper',
      wallpapers,
      row('Ink', null, inkControl()),
      row('Motion', null, toggle('motion', 'Wallpaper motion')),
      h('p', { class: 'set-note' }, 'Hands after a dot-matrix piece by @samdape.')),
    group('Shell surfaces',
      row('Opacity', null, h('div', { class: 'set-slider' }, glassControl()))),
    group('Desktop panel',
      row('Icon size', null, h('div', { class: 'set-slider' }, dockSizeControl())),
      row('Hover motion', null, toggle('dockMagnify', 'Panel hover motion'))),
    h('button', { class: 'button button-quiet set-reset', type: 'button', onclick: () => settings.reset() }, 'Restore defaults')));
}
