import { h, isPhone, rectOf } from '../core/util.js';
import { apps } from '../core/registry.js';
import { appIcon } from '../core/icons.js';
import * as wm from '../core/wm.js';
import { showMenu } from './menus.js';

export function initDock() {
  const panel = h('nav', { class: 'dock', 'aria-label': 'Applications' });
  const buttons = new Map();

  function launch(id, button) {
    const mine = wm.windowsOf(id);
    const win = mine.findLast((entry) => entry.mode !== 'minimized') || mine.at(-1);
    if (!win) wm.open(id, {}, { from: rectOf(button) });
    else if (win.mode === 'minimized') wm.restore(win.id);
    else if (win === wm.focused()) wm.minimize(win.id);
    else wm.focus(win.id);
  }

  function add(id) {
    const name = apps[id].name;
    const button = h('button', {
      class: 'rail-button dock-item', type: 'button', 'aria-label': name, title: name, dataset: { app: id },
      onclick: (event) => launch(id, event.currentTarget),
    }, appIcon(id));
    button.addEventListener('contextmenu', (event) => {
      event.preventDefault();
      const windows = wm.windowsOf(id);
      const rect = button.getBoundingClientRect();
      showMenu({ x: isPhone() ? rect.left : rect.right + 12, y: rect.top }, [
        ...windows.map((win) => ({ label: win.title, checked: win === wm.focused(), action: () => (
          win.mode === 'minimized' ? wm.restore(win.id) : wm.focus(win.id)
        ) })),
        ...(windows.length ? [
          { separator: true },
          { label: 'Minimize all', disabled: windows.every((win) => win.mode === 'minimized'), action: () => windows.forEach((win) => wm.minimize(win.id)) },
          { label: 'Close all', action: () => windows.forEach((win) => wm.close(win.id)) },
        ] : [{ label: 'Open', action: () => launch(id, button) }]),
      ]);
    });
    buttons.set(id, button);
    panel.append(button);
  }

  wm.subscribe(() => {
    const running = new Set(wm.list().map((win) => win.appId));
    for (const id of running) if (!buttons.has(id)) add(id);
    for (const [id, button] of buttons) {
      if (!running.has(id)) {
        button.remove();
        buttons.delete(id);
        continue;
      }
      button.classList.toggle('is-running', running.has(id));
      button.classList.toggle('is-active', wm.focused()?.appId === id);
    }
  });
  return panel;
}
