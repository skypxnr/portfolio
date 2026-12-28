import { h, reducedMotion, isPhone } from '../core/util.js';
import * as wm from '../core/wm.js';
import { scene, go, workspacePreview } from './desktop.js';

/**
 * Workspace overview lays open windows out side by side below the desktop switcher.
 */
let overlay = null;

function layout(wins) {
  const top = 150;
  const left = 100;
  const width = window.innerWidth - left - 24;
  const height = Math.max(100, window.innerHeight - top - 24);
  const cols = Math.ceil(Math.sqrt(wins.length * (width / height) * 0.75)) || 1;
  const rows = Math.ceil(wins.length / cols);
  const cellW = width / cols;
  const cellH = height / rows;
  wins.forEach((win, i) => {
    const r = win.el.getBoundingClientRect();
    const scale = Math.max(.06, Math.min((cellW - 24) / r.width, (cellH - 38) / r.height, 1));
    const cx = left + (i % cols + 0.5) * cellW;
    const cy = top + (Math.floor(i / cols) + 0.5) * cellH - 8;
    win.el.style.transform = `translate3d(${cx - (r.width * scale) / 2}px, ${cy - (r.height * scale) / 2}px, 0) scale(${scale})`;
    win.el.style.setProperty('--ms', scale.toFixed(4));
    win.el.dataset.missionTitle = win.title;
  });
}

export function closeMission(focusId) {
  if (!overlay) return;
  const wins = wm.list();
  wins.forEach((win) => { win.el.style.transform = ''; win.el.style.removeProperty('--ms'); delete win.el.dataset.missionTitle; });
  document.documentElement.classList.remove('is-mission', 'is-mission-still');
  overlay.remove();
  overlay = null;
  window.removeEventListener('keydown', onKey, true);
  window.removeEventListener('resize', closeOnResize);
  if (focusId != null) wm.focus(focusId);
}

const closeOnResize = () => closeMission();

function onKey(event) {
  if (event.key === 'Escape' || event.key === 'F3') { event.preventDefault(); event.stopPropagation(); closeMission(); }
}

export function toggleMission() {
  if (overlay) { closeMission(); return; }
  if (isPhone()) return;
  const wins = wm.list().filter((w) => w.mode !== 'minimized');
  const space = (id, label) => h('button', { class: `mission-space${scene.get() === id ? ' is-current' : ''}`, type: 'button', onclick: () => { closeMission(); go(id); } }, workspacePreview(id), h('span', {}, label));
  overlay = h('div', { class: 'mission', role: 'dialog', 'aria-label': 'Workspace overview', onclick: (e) => { if (e.target === overlay) closeMission(); } },
    h('nav', { class: 'mission-spaces', 'aria-label': 'Workspaces' },
      space('home', 'home'), space('create', 'create')),
    wins.length ? null : h('p', { class: 'mission-empty' }, 'No open windows'));
  document.getElementById('os').append(overlay);
  document.documentElement.classList.add('is-mission');
  if (reducedMotion.matches) document.documentElement.classList.add('is-mission-still');
  layout(wins);
  for (const win of wins) {
    win.el.addEventListener('click', function pick(event) {
      win.el.removeEventListener('click', pick, true);
      if (!overlay) return;
      event.preventDefault();
      event.stopPropagation();
      closeMission(win.id);
    }, true);
  }
  window.addEventListener('keydown', onKey, true);
  window.addEventListener('resize', closeOnResize);
  overlay.querySelector('.mission-space.is-current')?.focus({ preventScroll: true });
}

wm.subscribe(() => { if (overlay) closeMission(); });
