import { apps } from './registry.js';
import { h, clamp, isPhone, reducedMotion, rectOf } from './util.js';
import { glyph } from './icons.js';
import { showMenu } from '../shell/menus.js';

/**
 * The window manager. All window state lives in `windows` (back to front) and
 * `focusedId`. Every change goes through the functions exported here, and the
 * DOM is written from that model.
 */
const EDGE = 8;
const windows = [];
let focusedId = null;
let layer = null;
let snapGhost = null;
let nextId = 1;
const listeners = new Set();

const emit = () => listeners.forEach((fn) => fn());
export const subscribe = (fn) => { listeners.add(fn); return () => listeners.delete(fn); };
export const list = () => windows;
export const focused = () => windows.find((w) => w.id === focusedId) || null;
export const find = (key) => windows.find((w) => w.key === key) || null;

function workArea() {
  const screen = document.querySelector('.desktop').getBoundingClientRect();
  return { x: screen.x + EDGE, y: screen.y + EDGE, w: screen.width - EDGE * 2, h: screen.height - EDGE * 2 };
}

function paint(win) {
  const { el } = win;
  const area = workArea();
  let { x, y, w, h: height } = win;
  if (win.mode === 'maximized') ({ x, y, w } = area, height = area.h);
  if (win.mode === 'left' || win.mode === 'right') {
    w = (area.w - EDGE) / 2;
    x = win.mode === 'left' ? area.x : area.x + w + EDGE;
    y = area.y;
    height = area.h;
  }
  el.style.setProperty('--x', `${Math.round(x)}px`);
  el.style.setProperty('--y', `${Math.round(y)}px`);
  el.style.setProperty('--w', `${Math.round(w)}px`);
  el.style.setProperty('--h', `${Math.round(height)}px`);
  el.dataset.mode = win.mode;
  el.hidden = win.mode === 'minimized';
}

function paintAll() {
  windows.forEach((win, index) => {
    win.el.style.zIndex = String(10 + index);
    win.el.classList.toggle('is-focused', win.id === focusedId);
    win.el.setAttribute('aria-hidden', win.mode === 'minimized' ? 'true' : 'false');
    paint(win);
  });
}

function animate(el, keyframes, options) {
  if (reducedMotion.matches || isPhone()) return Promise.resolve();
  return el.animate(keyframes, { duration: 300, easing: 'cubic-bezier(.2,.9,.25,1)', ...options }).finished.catch(() => {});
}

function insetFrames(win, k) {
  const r = rectOf(win.el);
  return fromRectFrames(win, { x: r.x + (r.w * (1 - k)) / 2, y: r.y + (r.h * (1 - k)) / 2, w: r.w * k, h: r.h * k });
}

function fromRectFrames(win, rect) {
  const r = rectOf(win.el);
  const sx = Math.max(rect.w / r.w, 0.04);
  const sy = Math.max(rect.h / r.h, 0.04);
  return `translate3d(${rect.x}px, ${rect.y}px, 0) scale(${sx}, ${sy})`;
}

function build(win, app) {
  const title = h('div', { class: 'window-title' }, win.title);
  const tools = h('div', { class: 'window-tools' });
  const lead = h('div', { class: 'window-lead' });
  const body = h('div', { class: 'window-body' });
  const control = (icon, label, action) => h('button', {
    class: `window-control window-control-${icon}`, type: 'button', 'aria-label': label, title: label, html: glyph(icon, 16),
    onclick: (event) => { event.stopPropagation(); action(); },
  });
  const bar = h('header', { class: 'window-bar' },
    h('span', { class: 'window-app', html: glyph(app.id, 18) }), lead, title, tools,
    h('div', { class: 'window-controls' },
      control('minimize', 'Minimize window', () => minimize(win.id)),
      control('maximize', 'Maximize or restore window', () => toggleZoom(win.id)),
      control('close', 'Close window', () => close(win.id))));
  const el = h('section', { class: 'window', role: 'dialog', 'aria-label': win.title, tabindex: '-1', dataset: { app: app.id } },
    bar, body, h('div', { class: 'window-shield' }),
    ...['n', 's', 'e', 'w', 'ne', 'nw', 'se', 'sw'].map((dir) => h('div', { class: `grip grip-${dir}`, dataset: { dir } })));
  Object.assign(win, { el, body, tools, lead, titleEl: title, bar });

  el.addEventListener('pointerdown', () => focus(win.id), true);
  bar.addEventListener('dblclick', (e) => { if (!e.target.closest('button, input, select, a')) toggleZoom(win.id); });
  bar.addEventListener('pointerdown', (e) => startDrag(win, e));
  bar.addEventListener('contextmenu', (event) => {
    if (isPhone()) return;
    event.preventDefault();
    showMenu({ x: event.clientX, y: event.clientY }, [
      { label: 'Tile left', hint: 'Alt ←', action: () => tile(win.id, 'left') },
      { label: 'Tile right', hint: 'Alt →', action: () => tile(win.id, 'right') },
      { label: 'Maximize or restore', hint: 'Alt ↵', action: () => toggleZoom(win.id) },
      { label: 'Minimize', hint: 'Alt M', action: () => minimize(win.id) },
      { label: 'Close', hint: 'Alt W', action: () => close(win.id) },
    ]);
  });
  el.addEventListener('pointerdown', (e) => { if (e.target.dataset.dir) startResize(win, e); });
  layer.append(el);
}

function startDrag(win, event) {
  if (event.button !== 0 || isPhone() || event.target.closest('button, input, select, a')) return;
  event.preventDefault();
  const area = workArea();
  const listening = new AbortController();
  const start = { px: event.clientX, py: event.clientY, x: win.x, y: win.y };
  let snap = null;
  let moved = false;
  let frame = 0;
  let latest = event;
  win.bar.setPointerCapture(event.pointerId);
  document.documentElement.classList.add('is-dragging');

  const apply = () => {
    frame = 0;
    const e = latest;
    if (!moved) {
      if (Math.hypot(e.clientX - start.px, e.clientY - start.py) < 4) return;
      moved = true;
      if (win.mode !== 'normal') {
        const ratio = (e.clientX - rectOf(win.el).x) / rectOf(win.el).w;
        win.mode = 'normal';
        win.x = e.clientX - win.w * ratio;
        win.y = Math.max(area.y, e.clientY - 18);
        Object.assign(start, { x: win.x, y: win.y, px: e.clientX, py: e.clientY });
      }
    }
    win.x = clamp(start.x + e.clientX - start.px, area.x, Math.max(area.x, window.innerWidth - 110));
    win.y = clamp(start.y + e.clientY - start.py, area.y, window.innerHeight - 60);
    paint(win);
    snap = e.clientY <= area.y + 2 ? 'maximized' : e.clientX <= area.x + 3 ? 'left' : e.clientX >= area.x + area.w - 3 ? 'right' : null;
    snapGhost.dataset.snap = snap || '';
    snapGhost.style.setProperty('--ax', `${area.x}px`);
    snapGhost.style.setProperty('--aw', `${area.w}px`);
    snapGhost.style.setProperty('--ay', `${area.y}px`);
    snapGhost.style.setProperty('--ah', `${area.h}px`);
  };
  const move = (e) => { latest = e; if (!frame) frame = requestAnimationFrame(apply); };
  const end = (event) => {
    listening.abort();
    cancelAnimationFrame(frame);
    if (event.type === 'pointerup') {
      latest = event;
      apply();
    } else snap = null;
    snapGhost.dataset.snap = '';
    document.documentElement.classList.remove('is-dragging');
    if (snap) { win.mode = snap; paint(win); emit(); }
  };
  win.bar.addEventListener('pointermove', move, { signal: listening.signal });
  win.bar.addEventListener('pointerup', end, { signal: listening.signal });
  win.bar.addEventListener('pointercancel', end, { signal: listening.signal });
}

function startResize(win, event) {
  if (event.button !== 0 || isPhone()) return;
  event.preventDefault();
  event.stopPropagation();
  const dir = event.target.dataset.dir;
  const area = workArea();
  const listening = new AbortController();
  const app = apps[win.appId];
  const [minW, minH] = app.min || [360, 280];
  const r = rectOf(win.el);
  win.mode = 'normal';
  Object.assign(win, { x: r.x, y: r.y, w: r.w, h: r.h });
  const start = { px: event.clientX, py: event.clientY, x: win.x, y: win.y, w: win.w, h: win.h };
  let frame = 0;
  let latest = event;
  event.target.setPointerCapture(event.pointerId);
  document.documentElement.classList.add('is-dragging');
  const apply = () => {
    frame = 0;
    const dx = latest.clientX - start.px;
    const dy = latest.clientY - start.py;
    if (dir.includes('e')) win.w = Math.max(minW, start.w + dx);
    if (dir.includes('s')) win.h = Math.max(minH, start.h + dy);
    if (dir.includes('w')) {
      const left = Math.max(area.x, start.x + dx);
      win.w = Math.max(minW, start.x + start.w - left);
      win.x = Math.max(area.x, start.x + start.w - win.w);
    }
    if (dir.includes('n')) {
      const top = Math.max(area.y, start.y + dy);
      win.h = Math.max(minH, start.h + (start.y - top));
      win.y = start.y + start.h - win.h;
    }
    paint(win);
  };
  const move = (e) => { latest = e; if (!frame) frame = requestAnimationFrame(apply); };
  const end = (release) => {
    listening.abort();
    cancelAnimationFrame(frame);
    if (release.type === 'pointerup') {
      latest = release;
      apply();
    }
    document.documentElement.classList.remove('is-dragging');
  };
  event.target.addEventListener('pointermove', move, { signal: listening.signal });
  event.target.addEventListener('pointerup', end, { signal: listening.signal });
  event.target.addEventListener('pointercancel', end, { signal: listening.signal });
}

export function init(host) {
  layer = host;
  snapGhost = h('div', { class: 'snap-ghost', 'aria-hidden': 'true' });
  layer.append(snapGhost);
  window.addEventListener('resize', () => {
    const area = workArea();
    for (const win of windows) {
      win.x = clamp(win.x, area.x, Math.max(area.x, window.innerWidth - 110));
      win.y = clamp(win.y, area.y, Math.max(area.y, window.innerHeight - 60));
    }
    paintAll();
  });
}

export async function open(appId, args = {}, { from } = {}) {
  const app = apps[appId];
  if (!app) return null;
  // before any await, so the click or key press that asked for it still lets the tab open
  if (app.href) { window.open(app.href, '_blank', 'noopener,noreferrer'); return null; }
  const key = app.key ? app.key(args) : app.id;
  const existing = find(key);
  if (existing) {
    if (existing.mode === 'minimized') restore(existing.id);
    focus(existing.id);
    existing.instance?.update?.(args);
    return existing;
  }
  const area = workArea();
  const [w, height] = typeof app.size === 'function' ? app.size(args) : app.size;
  const tall = Math.min(height, area.h - 16);
  const width = Math.min(app.aspect ? Math.round((tall - 12) * app.aspect + 12) : w, area.w - 24);
  const offset = (windows.filter((x) => x.mode !== 'minimized').length % 6) * 26;
  const win = {
    id: nextId++, key, appId, title: app.name, mode: 'normal',
    x: area.x + clamp((area.w - width) / 2 + offset - 24, 0, area.w - width),
    y: area.y + clamp((area.h - tall) / 2.4 + offset * 0.6, 0, area.h - tall),
    w: width, h: tall, cleanups: [], instance: null, opener: document.activeElement,
  };
  build(win, app);
  windows.push(win);
  focusedId = win.id;
  paintAll();
  emit();

  const api = {
    id: win.id, el: win.el, body: win.body, tools: win.tools, lead: win.lead,
    setSidebar(width) { win.el.style.setProperty('--side', `${width}px`); },
    setTitle(text) { win.title = text; win.titleEl.textContent = text; win.el.setAttribute('aria-label', text); emit(); },
    setRoute(route) { win.route = route; emit(); },
    close: () => close(win.id),
    onClose(fn) { win.cleanups.push(fn); },
  };
  const opening = from
    ? animate(win.el, [{ transform: fromRectFrames(win, from), opacity: 0.2 }, { opacity: 1, offset: 0.5 }, {}], { duration: 380 })
    : animate(win.el, [{ transform: insetFrames(win, 0.94), opacity: 0 }, {}], { duration: 240 });
  try {
    const module = await app.load();
    win.instance = (await module.mount(api, args)) || null;
  } catch (error) {
    win.body.append(h('p', { class: 'window-error' }, 'This app could not open.'));
    console.error(error);
  }
  await opening;
  if (windows.includes(win) && focusedId === win.id && !win.el.contains(document.activeElement)) win.el.focus({ preventScroll: true });
  return win;
}

export function focus(id) {
  const index = windows.findIndex((w) => w.id === id);
  if (index < 0 || (focusedId === id && index === windows.length - 1)) return;
  windows.push(windows.splice(index, 1)[0]);
  focusedId = id;
  paintAll();
  emit();
}

function focusTop() {
  const top = [...windows].reverse().find((w) => w.mode !== 'minimized');
  focusedId = top ? top.id : null;
}

export async function close(id) {
  const win = windows.find((w) => w.id === id);
  if (!win || win.closing) return;
  win.closing = true;
  await animate(win.el, [{}, { transform: insetFrames(win, 0.96), opacity: 0 }], { duration: 160, easing: 'ease-in' });
  win.instance?.destroy?.();
  win.cleanups.forEach((fn) => fn());
  win.el.remove();
  windows.splice(windows.indexOf(win), 1);
  focusTop();
  paintAll();
  emit();
  const next = focused();
  if (next) next.el.focus({ preventScroll: true });
  else if (win.opener?.isConnected) win.opener.focus({ preventScroll: true });
}

export async function minimize(id) {
  const win = windows.find((w) => w.id === id);
  if (!win || win.mode === 'minimized' || win.minimizing || win.closing) return;
  win.minimizing = true;
  const target = document.querySelector(`.dock [data-app="${win.appId}"]`);
  if (target) await animate(win.el, [{}, { transform: fromRectFrames(win, rectOf(target)), opacity: 0.1 }], { duration: 340, easing: 'cubic-bezier(.5,0,.8,.4)' });
  win.minimizing = false;
  if (win.closing) return;
  win.restoreMode = win.mode;
  win.mode = 'minimized';
  focusTop();
  paintAll();
  emit();
  // Read focus after paint because hiding the window can drop focus to the body.
  const active = document.activeElement;
  if (active && active !== document.body && !win.el.contains(active)) return;
  const next = focused();
  if (next) next.el.focus({ preventScroll: true });
  else if (win.opener?.isConnected) win.opener.focus({ preventScroll: true });
}

export function restore(id) {
  const win = windows.find((w) => w.id === id);
  if (!win || win.mode !== 'minimized') return;
  win.mode = win.restoreMode || 'normal';
  paintAll();
  const target = document.querySelector(`.dock [data-app="${win.appId}"]`);
  if (target) animate(win.el, [{ transform: fromRectFrames(win, rectOf(target)), opacity: 0.1 }, {}], { duration: 320 });
  focus(id);
  emit();
}

export function toggleZoom(id) {
  const win = windows.find((w) => w.id === id);
  if (!win) return;
  win.mode = win.mode === 'normal' ? 'maximized' : 'normal';
  win.el.classList.add('is-morphing');
  paint(win);
  setTimeout(() => win.el.classList.remove('is-morphing'), 320);
  emit();
}

export function tile(id, side) {
  const win = windows.find((w) => w.id === id);
  if (!win) return;
  win.mode = win.mode === side ? 'normal' : side;
  win.el.classList.add('is-morphing');
  paint(win);
  setTimeout(() => win.el.classList.remove('is-morphing'), 320);
  emit();
}

export function cycle() {
  const visible = windows.filter((w) => w.mode !== 'minimized');
  if (visible.length < 2) return;
  focus(visible[0].id);
  // A keyboard path, so DOM focus follows; focus() itself leaves that to the click.
  visible[0].el.focus({ preventScroll: true });
}

export function closeAll() {
  [...windows].forEach((w) => close(w.id));
}

export const windowsOf = (appId) => windows.filter((w) => w.appId === appId);
