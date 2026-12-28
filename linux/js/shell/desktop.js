import { h, clamp, createSpring, reducedMotion, rectOf, isPhone, phoneQuery, createStore } from '../core/util.js';
import { settings } from '../core/settings.js';
import { folderIcon, fileIcon, appIcon, glyph } from '../core/icons.js';
import { HOME, onChange } from '../core/vfs.js';
import * as wm from '../core/wm.js';
import { createHands } from './hands.js';

/**
 * Two desktops share one wallpaper. On `home` the fingers almost touch and one
 * folder, `create`, sits in the gap. On `create` the hands have parted and the
 * folder's contents fill the space between them. `progress` (0 to 1) is the
 * only state: swipes scrub it, a spring settles it, and CSS reads it as `--p`.
 */
export const scene = createStore('home');

export function workspacePreview(workspace) {
  const { palette } = document.documentElement.dataset;
  return h('img', {
    class: 'workspace-preview', decoding: 'async', draggable: 'false', alt: '',
    width: 720, height: 405, src: `assets/workspaces/${palette}-${workspace}.webp`,
  });
}

let el;
let hands;
let spring;
let grid;
let space;

export function openNode(node, from) {
  if (node.type === 'folder') return wm.open('finder', { path: node.path }, { from });
  return wm.open(node.open.app, node.open.args, { from });
}

export function nodeIcon(node) {
  if (node.type === 'folder') return folderIcon(node.badge);
  if (node.type === 'app') return appIcon(node.appId);
  return fileIcon(node.ext, { thumb: node.thumb, logo: node.logo, cover: node.cover });
}

function renderGrid() {
  grid.replaceChildren(...HOME.children.map((node, i) => h('button', {
    class: 'desk-item', type: 'button', style: { '--i': i }, title: node.summary || node.name,
    onclick: (e) => openNode(node, rectOf(e.currentTarget.querySelector('.file-icon, .app-icon'))),
  }, nodeIcon(node), h('span', { class: 'desk-item-name' }, node.name))));
}

function setProgress(value, settled) {
  const p = clamp(value, 0, 1);
  el.style.setProperty('--p', p.toFixed(4));
  hands.setSpread(value);
  hands.setDim(1 - 0.45 * p);
  const next = p > 0.5 ? 'create' : 'home';
  if (settled || next !== scene.get()) {
    if (next !== scene.get()) scene.set(next);
    el.dataset.scene = next;
    space.inert = next !== 'create';
    el.querySelector('.create-folder').inert = next !== 'home';
  }
}

export function go(target) {
  spring.to(target === 'create' ? 1 : 0);
}

export const toggle = () => go(scene.get() === 'home' ? 'create' : 'home');

function bindGestures() {
  let settle = 0;
  let live = 0;
  const overLimit = 0.32;
  const rubber = (value) => (value < 0 ? -overLimit * (1 - Math.exp(value / overLimit)) : value > 1 ? 1 + overLimit * (1 - Math.exp(-(value - 1) / overLimit)) : value);
  let raw = 0;

  const release = () => {
    spring.to(spring.value > 0.5 ? 1 : 0);
    live = 0;
  };

  el.addEventListener('wheel', (event) => {
    if (event.target.closest('.window, .dock, .menubar, .panel')) return;
    if (Math.abs(event.deltaX) <= Math.abs(event.deltaY)) return;
    event.preventDefault();
    if (!live) { raw = spring.value; live = 1; }
    raw += event.deltaX / (window.innerWidth * 0.55);
    raw = clamp(raw, -1.5, 2.5);
    spring.jump(rubber(raw));
    clearTimeout(settle);
    settle = setTimeout(release, 130);
  }, { passive: false });

  let touch = null;
  el.addEventListener('pointerdown', (event) => {
    if (event.pointerType === 'mouse' || event.target.closest('.window, .dock, .menubar, .panel, button, a')) return;
    touch = { x: event.clientX, y: event.clientY, base: spring.value, active: false };
  });
  window.addEventListener('pointermove', (event) => {
    if (!touch) return;
    const dx = event.clientX - touch.x;
    const dy = event.clientY - touch.y;
    if (!touch.active) {
      if (Math.abs(dx) < 10 || Math.abs(dx) < Math.abs(dy)) return;
      touch.active = true;
    }
    spring.jump(rubber(touch.base - dx / (window.innerWidth * 0.7)));
  }, { passive: true });
  const endTouch = () => { if (touch?.active) release(); touch = null; };
  window.addEventListener('pointerup', endTouch);
  window.addEventListener('pointercancel', endTouch);
}

function photoWindow(side, filename, width, height, artist, postId) {
  const credit = `Original artwork by @${artist} on X (opens in a new tab)`;
  return h('div', { class: `photo-window photo-${side}` },
    h('span', { class: 'photo-title', 'aria-hidden': 'true' }, filename),
    h('img', { src: `assets/images/${filename}`, alt: '', width, height, draggable: 'false' }),
    h('a', {
      class: 'photo-credit', href: `https://x.com/${artist}/status/${postId}/`,
      target: '_blank', rel: 'noopener noreferrer', title: credit,
    }, h('img', { src: 'assets/icons/blinkiesCafe-qo.gif', alt: credit, width: 600, height: 80 })));
}

export function initDesktop(host) {
  const canvas = h('canvas', { class: 'hands', 'aria-hidden': 'true' });
  const folder = h('button', { class: 'create-folder', type: 'button', 'aria-label': 'Open create workspace', onclick: () => go('create') },
    folderIcon(), h('span', { class: 'create-folder-name' }, 'create', h('span', { html: glyph('chevronRight', 14) })));
  grid = h('div', { class: 'desk-grid' });
  space = h('section', { class: 'create-space', 'aria-label': 'create' },
    h('header', { class: 'create-head' },
      h('button', { class: 'create-back', type: 'button', 'aria-label': 'Back to the first desktop', onclick: () => go('home'), html: glyph('chevronLeft', 18) }), h('h2', {}, 'create')),
    grid);
  el = h('div', { class: 'desktop', dataset: { scene: 'home' } }, canvas,
    photoWindow('left', 'boccher.jpg', 1574, 2048, 'sutera_sea', '2134580677568037096'),
    photoWindow('right', 'sparkle.jpg', 832, 1216, 'louses15', '2117628706059604118'),
    folder, space);
  host.append(el);

  hands = createHands(canvas, { reducedMotion: reducedMotion.matches });
  const theme = (s) => {
    hands.setInk(settings.inkColor());
    hands.setMotion(s.motion);
    hands.setPaused('wallpaper', s.palette === 'caelestia');
  };
  theme(settings.get());
  settings.subscribe(theme);
  hands.onLayout((g) => {
    el.style.setProperty('--folder-x', `${g.x}px`);
    el.style.setProperty('--folder-y', `${g.y}px`);
    el.style.setProperty('--gap', `${g.gap}px`);
    el.style.setProperty('--travel', `${g.travel}px`);
  });
  hands.onGapGlow((value) => folder.style.setProperty('--glow', value.toFixed(3)));

  spring = createSpring({ value: 0, stiffness: 150, damping: 23, onUpdate: setProgress });
  setProgress(0, true);
  renderGrid();
  onChange(renderGrid);
  bindGestures();
  // on a phone every window fills the screen, so nothing of the wallpaper shows behind one; the lock screen hides the windows
  const root = document.documentElement;
  const cover = () => hands.setPaused('window', isPhone() && !root.classList.contains('is-locked') && wm.list().some((w) => w.mode !== 'minimized'));
  wm.subscribe(cover);
  phoneQuery.addEventListener('change', cover);
  new MutationObserver(cover).observe(root, { attributes: true, attributeFilter: ['class'] });

  setInterval(() => {
    if (!document.hidden && scene.get() === 'home' && !reducedMotion.matches && settings.get().motion) hands.spark();
  }, 9000);
  setTimeout(() => { if (settings.get().motion) hands.spark(); }, 2600);

  window.addEventListener('keydown', (event) => {
    if (event.target.closest('input, textarea, [contenteditable]')) return;
    if (event.ctrlKey && event.key === 'ArrowRight') { event.preventDefault(); go('create'); }
    if (event.ctrlKey && event.key === 'ArrowLeft') { event.preventDefault(); go('home'); }
    if (event.key === 'Escape' && scene.get() === 'create' && !wm.focused() && !document.querySelector('.panel')) go('home');
  });

  return { hands, el, phoneCenter: () => hands.setCenterY(isPhone() ? 0.44 : 0.5) };
}
