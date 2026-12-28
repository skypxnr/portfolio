import { h, isMac, phoneQuery } from '../core/util.js';
import { apps } from '../core/registry.js';
import { glyph } from '../core/icons.js';
import { webringNav } from '../core/content.js';
import * as wm from '../core/wm.js';
import { showMenu, closeMenu, menuIsOpen } from './menus.js';
import { scene, go } from './desktop.js';

const mod = isMac ? '⌘' : 'Ctrl ';
const alt = isMac ? '⌥' : 'Alt ';

function menuModel(actions) {
  const win = wm.focused();
  const app = win ? apps[win.appId] : null;
  const appName = app && !app.hidden ? app.name : win ? win.title : 'Finder';
  const sep = { separator: true };
  return {
    appName,
    tk: [
      { label: 'About Iyad', action: () => wm.open('about') },
      sep,
      { label: 'Settings…', action: () => wm.open('settings') },
      { label: 'Résumé', action: () => wm.open('preview') },
      sep,
      { label: 'Lock Screen', action: actions.lock },
      { label: 'Restart…', action: actions.restart },
    ],
    menus: [
      [appName, [
        { label: `About ${appName}`, action: () => wm.open('about'), disabled: !win },
        sep,
        { label: 'Close Window', hint: `${alt}W`, action: () => win && wm.close(win.id), disabled: !win },
        { label: `Quit ${appName}`, action: () => win && wm.windowsOf(win.appId).forEach((w) => wm.close(w.id)), disabled: !win },
      ]],
      ['File', [
        { label: 'New Finder Window', action: () => wm.open('finder', { path: '/create' }) },
        { label: 'Open Résumé', action: () => wm.open('preview') },
        { label: 'New Message', action: () => wm.open('mail') },
        sep,
        { label: 'Search…', hint: `${mod}K`, action: actions.spotlight },
      ]],
      ['View', [
        { label: 'Mission Control', hint: '⌃↑', action: actions.mission },
        sep,
        { label: 'Desktop: home', hint: '⌃←', checked: scene.get() === 'home', action: () => go('home') },
        { label: 'Desktop: create', hint: '⌃→', checked: scene.get() === 'create', action: () => go('create') },
      ]],
      ['Window', [
        { label: 'Minimize', hint: `${alt}M`, action: () => win && wm.minimize(win.id), disabled: !win },
        { label: 'Zoom', hint: `${alt}↵`, action: () => win && wm.toggleZoom(win.id), disabled: !win },
        { label: 'Tile Left', action: () => win && wm.tile(win.id, 'left'), disabled: !win },
        { label: 'Tile Right', action: () => win && wm.tile(win.id, 'right'), disabled: !win },
        { label: 'Cycle Windows', hint: `${alt}\``, action: wm.cycle, disabled: wm.list().length < 2 },
        ...(wm.list().length ? [sep] : []),
        ...wm.list().map((w) => ({ label: w.title, checked: w === win, action: () => (w.mode === 'minimized' ? wm.restore(w.id) : wm.focus(w.id)) })),
      ]],
      ['Help', [
        { heading: 'Keyboard' },
        { label: 'Search everything', hint: `${mod}K`, action: actions.spotlight },
        { label: 'Switch desktops', hint: '⌃← ⌃→', disabled: true },
        { label: 'Mission Control', hint: '⌃↑ or F3', action: actions.mission },
        { label: 'Swipe sideways with two fingers', disabled: true },
        { label: 'Quick Look in Finder', hint: 'Space', disabled: true },
        sep,
        { label: 'Open Terminal', action: () => wm.open('terminal') },
      ]],
    ],
  };
}

export function initMenubar(host, actions) {
  const appButtons = h('div', { class: 'menubar-menus' });
  const clock = h('button', { class: 'menubar-item menubar-clock', type: 'button', 'aria-label': 'Notification Center', onclick: (e) => actions.notificationCenter(e.currentTarget) });
  const spaces = h('button', { class: 'menubar-item menubar-spaces', type: 'button', onclick: () => go(scene.get() === 'home' ? 'create' : 'home') },
    h('i', {}), h('i', {}), h('span', {}));
  const tk = h('button', { class: 'menubar-item menubar-tk', type: 'button', 'data-menu-anchor': '', 'aria-haspopup': 'menu', 'aria-label': 'sky menu' }, 'sky', h('span', {}, '.'));
  let activeAnchor = null;

  function drop(anchor, items) {
    if (activeAnchor === anchor) { closeMenu(); return; }
    activeAnchor = anchor;
    anchor.classList.add('is-open');
    showMenu(anchor, items, { onClose: () => { anchor.classList.remove('is-open'); if (activeAnchor === anchor) activeAnchor = null; } });
  }

  function render() {
    const model = menuModel(actions);
    tk.onclick = () => drop(tk, menuModel(actions).tk);
    tk.onpointerenter = () => { if (menuIsOpen() && activeAnchor !== tk) drop(tk, menuModel(actions).tk); };
    appButtons.replaceChildren(...model.menus.map(([label], index) => {
      const button = h('button', { class: `menubar-item${index === 0 ? ' menubar-app' : ''}`, type: 'button', 'data-menu-anchor': '', 'aria-haspopup': 'menu' }, label);
      const items = () => menuModel(actions).menus[index][1];
      button.addEventListener('click', () => drop(button, items()));
      button.addEventListener('pointerenter', () => { if (menuIsOpen() && activeAnchor !== button) drop(button, items()); });
      return button;
    }));
    spaces.dataset.scene = scene.get();
    spaces.lastChild.textContent = scene.get() === 'home' ? 'home' : 'create';
    spaces.setAttribute('aria-label', `Desktop: ${scene.get() === 'home' ? 'home' : 'create'}. Switch desktops`);
  }

  function tick() {
    const now = new Date();
    const date = now.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' });
    const time = now.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });
    clock.replaceChildren(h('span', { class: 'menubar-date' }, date), h('span', {}, time));
    setTimeout(tick, (60 - now.getSeconds()) * 1000 + 50);
  }

  if (webringNav) webringNav.classList.add('menubar-ring');
  const right = h('div', { class: 'menubar-right' });
  const phoneRow = h('div', { class: 'phone-row' },
    h('button', { class: 'phone-search', type: 'button', onclick: actions.spotlight, html: `${glyph('search', 15)}<span>Search</span>` }));
  const placeRing = () => { if (webringNav) (phoneQuery.matches ? phoneRow.prepend(webringNav) : right.prepend(webringNav)); };
  phoneQuery.addEventListener('change', placeRing);
  right.append(
      h('button', { class: 'menubar-item menubar-status', type: 'button', 'aria-label': 'Control Center', onclick: (e) => actions.controlCenter(e.currentTarget) }, h('i', {}), h('i', {}), h('i', {}), h('i', {}), h('b', {})),
      spaces,
      h('button', { class: 'menubar-item menubar-icon', type: 'button', 'aria-label': 'Control Center', onclick: (e) => actions.controlCenter(e.currentTarget), html: glyph('control', 17) }),
      h('button', { class: 'menubar-item menubar-icon', type: 'button', 'aria-label': 'Search', onclick: actions.spotlight, html: glyph('search', 16) }),
      clock);
  const bar = h('header', { class: 'menubar', role: 'menubar' }, h('div', { class: 'menubar-left' }, tk, appButtons), right);
  host.append(bar, phoneRow);
  placeRing();
  render();
  tick();
  wm.subscribe(render);
  scene.subscribe(render);
}
