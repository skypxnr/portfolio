import { h, rectOf, isPhone, reducedMotion } from '../core/util.js';
import { dockApps, dockSocial, dockRight } from '../core/registry.js';
import { settings } from '../core/settings.js';
import { appIcon } from '../core/icons.js';
import * as wm from '../core/wm.js';
import { showMenu, menuIsOpen } from './menus.js';

const PHONE_DOCK = ['netsec', 'sysadmin', 'terminal', 'mail'];
const RANGE = 150;
const MAX = 1.72;

export function initDock(host) {
  const items = [];

  function launch(app, button) {
    const from = rectOf(button.querySelector('.app-icon'));
    const mine = wm.windowsOf(app.id);
    if (mine.length) {
      const hidden = mine.find((w) => w.mode === 'minimized');
      if (hidden) wm.restore(hidden.id);
      else wm.focus(mine[mine.length - 1].id);
      return;
    }
    if (!reducedMotion.matches) {
      button.classList.remove('is-bouncing');
      void button.offsetWidth;
      button.classList.add('is-bouncing');
    }
    wm.open(app.id, {}, { from });
  }

  function item(app) {
    const button = h('button', {
      class: 'dock-item', type: 'button', 'aria-label': app.name, 'data-phone': PHONE_DOCK.includes(app.id), dataset: { app: app.id },
      onclick: (e) => launch(app, e.currentTarget),
    }, appIcon(app.id), h('span', { class: 'dock-tip' }, app.name), h('i', { class: 'dock-dot' }));
    button.addEventListener('contextmenu', (event) => {
      event.preventDefault();
      const mine = wm.windowsOf(app.id);
      const r = button.getBoundingClientRect();
      const menu = showMenu({ x: r.left, y: 0 }, app.href ? [{ label: 'Open', action: () => launch(app, button) }] : [
        ...mine.map((w) => ({ label: w.title, checked: w === wm.focused(), action: () => (w.mode === 'minimized' ? wm.restore(w.id) : wm.focus(w.id)) })),
        ...(mine.length ? [{ separator: true }] : []),
        mine.length ? { label: 'Show', action: () => launch(app, button) } : { label: 'Open', action: () => launch(app, button) },
        { label: 'Hide', disabled: !mine.some((w) => w.mode !== 'minimized'), action: () => mine.forEach((w) => wm.minimize(w.id)) },
        { separator: true },
        { label: 'Quit', disabled: !mine.length, action: () => mine.forEach((w) => wm.close(w.id)) },
      ], { onClose: sync });
      menu.style.top = `${r.top - menu.offsetHeight - 10}px`;
    });
    items.push(button);
    return button;
  }

  const trash = h('button', {
    class: 'dock-item', type: 'button', 'aria-label': 'Trash', dataset: { app: 'trash' },
    onclick: (e) => wm.open('finder', { path: '/Trash' }, { from: rectOf(e.currentTarget) }),
  }, appIcon('trash'), h('span', { class: 'dock-tip' }, 'Trash'));

  const dock = h('nav', { class: 'dock', 'aria-label': 'Dock' },
    ...dockApps().map(item),
    h('span', { class: 'dock-sep', 'aria-hidden': 'true' }),
    ...dockSocial().map(item),
    h('span', { class: 'dock-sep', 'aria-hidden': 'true' }),
    ...dockRight().map(item),
    trash);
  items.push(trash);
  const wrap = h('div', { class: 'dock-wrap', style: { '--dock-count': items.length } }, dock);
  const edge = h('div', { class: 'dock-edge', 'aria-hidden': 'true' });
  host.append(wrap, edge);

  // Like macOS with "Automatically hide and show the Dock": it tucks away while a
  // window is open and comes back when the pointer reaches the bottom edge.
  let revealed = false;
  let hideTimer = 0;
  const hasWindows = () => wm.list().some((w) => w.mode !== 'minimized');
  function sync() {
    const hidden = hasWindows() && !revealed && !menuIsOpen() && !dock.contains(document.activeElement) && !isPhone();
    wrap.classList.toggle('is-hidden', hidden);
    edge.hidden = !hidden;
  }
  const reveal = () => { clearTimeout(hideTimer); revealed = true; sync(); };
  const conceal = () => { clearTimeout(hideTimer); hideTimer = setTimeout(() => { revealed = false; sync(); }, 260); };
  edge.addEventListener('pointerenter', reveal);
  wrap.addEventListener('pointerenter', reveal);
  wrap.addEventListener('pointerleave', conceal);
  dock.addEventListener('focusin', reveal);
  dock.addEventListener('focusout', conceal);
  wm.subscribe(() => { if (!hasWindows()) revealed = false; sync(); });

  function running() {
    for (const button of items) {
      const mine = wm.windowsOf(button.dataset.app);
      button.classList.toggle('is-running', mine.length > 0);
    }
  }
  wm.subscribe(running);

  // `amount` eases between 0 (resting) and 1 (fully magnified), so entering and
  // leaving the Dock grows and shrinks the icons instead of snapping them.
  let frame = 0;
  let pointerX = null;
  let lastX = 0;
  let amount = 0;
  let lastTime = 0;
  const centers = new Map();
  function measure() {
    for (const button of items) {
      const r = button.getBoundingClientRect();
      centers.set(button, r.left + r.width / 2);
    }
  }
  function apply(now) {
    frame = 0;
    const dt = Math.min((now - lastTime) / 1000 || 0.016, 0.05);
    lastTime = now;
    const target = pointerX == null ? 0 : 1;
    amount += (target - amount) * (1 - Math.exp(-dt * 14));
    if (Math.abs(target - amount) < 0.004) amount = target;
    for (const button of items) {
      const d = Math.abs(lastX - centers.get(button));
      const scale = d < RANGE ? 1 + (MAX - 1) * amount * Math.cos((d / RANGE) * (Math.PI / 2)) ** 2 : 1;
      button.style.setProperty('--s', scale.toFixed(3));
    }
    if (amount !== target) frame = requestAnimationFrame(apply);
  }
  const schedule = () => { if (!frame) { lastTime = performance.now(); frame = requestAnimationFrame(apply); } };
  dock.addEventListener('pointermove', (event) => {
    if (event.pointerType !== 'mouse' || isPhone() || reducedMotion.matches || !settings.get().dockMagnify) return;
    if (pointerX == null && amount === 0) measure();
    pointerX = lastX = event.clientX;
    schedule();
  });
  dock.addEventListener('pointerleave', () => { pointerX = null; schedule(); });
  window.addEventListener('resize', () => { pointerX = null; amount = 0; for (const button of items) button.style.setProperty('--s', '1'); });
  running();
  return dock;
}
