import { apps } from './registry.js';
import { h, clamp, isPhone, reducedMotion, rectOf } from './util.js';
import { glyph } from './icons.js';

/**
 * The window manager. All window state lives in `windows` (back to front) and
 * `focusedId`. Every change goes through the functions exported here, and the
 * DOM is written from that model.
 */
const MENUBAR = 30;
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
  return { x: 0, y: MENUBAR, w: window.innerWidth, h: Math.max(240, window.innerHeight - MENUBAR) };
}

function paint(win) {
  const { el } = win;
  const area = workArea();
  let { x, y, w, h: height } = win;
  if (win.mode === 'maximized') ({ x, y, w } = area, height = area.h);
  if (win.mode === 'left') { x = area.x + EDGE; y = area.y + EDGE; w = area.w / 2 - EDGE * 1.5; height = area.h - EDGE * 2; }
  if (win.mode === 'right') { x = area.x + area.w / 2 + EDGE / 2; y = area.y + EDGE; w = area.w / 2 - EDGE * 1.5; height = area.h - EDGE * 2; }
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
  const light = (kind, label, action) => h('button', { class: `tl tl-${kind}`, type: 'button', 'aria-label': label, onclick: (e) => { e.stopPropagation(); action(); } });
  const bar = h('header', { class: 'window-bar' },
    h('div', { class: 'traffic' },
      light('close', 'Close window', () => close(win.id)),
      light('min', 'Minimize window', () => minimize(win.id)),
      light('zoom', 'Zoom window', () => toggleZoom(win.id))),
    h('button', { class: 'window-done', type: 'button', onclick: () => close(win.id), html: `${glyph('chevronLeft', 20)}<span>Home</span>` }),
    lead, title, tools);
  const el = h('section', { class: 'window', role: 'dialog', 'aria-label': win.title, tabindex: '-1', dataset: { app: app.id } },
    bar, body, h('div', { class: 'window-shield' }),
    h('button', { class: 'window-home', type: 'button', 'aria-label': 'Close and go home', onclick: () => close(win.id) }),
    ...['n', 's', 'e', 'w', 'ne', 'nw', 'se', 'sw'].map((dir) => h('div', { class: `grip grip-${dir}`, dataset: { dir } })));
  Object.assign(win, { el, body, tools, lead, titleEl: title, bar });

  el.addEventListener('pointerdown', () => focus(win.id), true);
  bar.addEventListener('dblclick', (e) => { if (!e.target.closest('button, input, select, a')) toggleZoom(win.id); });
  bar.addEventListener('pointerdown', (e) => startDrag(win, e));
  el.addEventListener('pointerdown', (e) => { if (e.target.dataset.dir) startResize(win, e); });
  layer.append(el);
}

function startDrag(win, event) {
  if (event.button !== 0 || isPhone() || event.target.closest('button, input, select, a')) return;
  event.preventDefault();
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
        win.y = Math.max(MENUBAR, e.clientY - 18);
        Object.assign(start, { x: win.x, y: win.y, px: e.clientX, py: e.clientY });
      }
    }
    win.x = clamp(start.x + e.clientX - start.px, 80 - win.w, window.innerWidth - 80);
    win.y = clamp(start.y + e.clientY - start.py, MENUBAR, window.innerHeight - 60);
    paint(win);
    const area = workArea();
    snap = e.clientY <= MENUBAR + 2 ? 'maximized' : e.clientX <= 6 ? 'left' : e.clientX >= window.innerWidth - 6 ? 'right' : null;
    snapGhost.dataset.snap = snap || '';
    snapGhost.style.setProperty('--ay', `${area.y}px`);
    snapGhost.style.setProperty('--ah', `${area.h}px`);
  };
  const move = (e) => { latest = e; if (!frame) frame = requestAnimationFrame(apply); };
  const end = () => {
    win.bar.removeEventListener('pointermove', move);
    document.documentElement.classList.remove('is-dragging');
    cancelAnimationFrame(frame);
    snapGhost.dataset.snap = '';
    if (snap) { win.mode = snap; paint(win); emit(); }
  };
  win.bar.addEventListener('pointermove', move);
  win.bar.addEventListener('pointerup', end, { once: true });
  win.bar.addEventListener('pointercancel', end, { once: true });
}

function startResize(win, event) {
  if (event.button !== 0 || isPhone()) return;
  event.preventDefault();
  event.stopPropagation();
  const dir = event.target.dataset.dir;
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
    if (dir.includes('w')) { win.w = Math.max(minW, start.w - dx); win.x = start.x + start.w - win.w; }
    if (dir.includes('n')) {
      const top = Math.max(MENUBAR, start.y + dy);
      win.h = Math.max(minH, start.h + (start.y - top));
      win.y = start.y + start.h - win.h;
    }
    paint(win);
  };
  const move = (e) => { latest = e; if (!frame) frame = requestAnimationFrame(apply); };
  const end = () => {
    event.target.removeEventListener('pointermove', move);
    document.documentElement.classList.remove('is-dragging');
  };
  event.target.addEventListener('pointermove', move);
  event.target.addEventListener('pointerup', end, { once: true });
  event.target.addEventListener('pointercancel', end, { once: true });
}

export function init(host) {
  layer = host;
  snapGhost = h('div', { class: 'snap-ghost', 'aria-hidden': 'true' });
  layer.append(snapGhost);
  window.addEventListener('resize', () => {
    for (const win of windows) {
      win.x = clamp(win.x, 80 - win.w, window.innerWidth - 80);
      win.y = clamp(win.y, MENUBAR, Math.max(MENUBAR, window.innerHeight - 60));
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
    x: Math.max(12, (area.w - width) / 2 + offset - 40),
    y: area.y + Math.max(8, (area.h - tall) / 2.4) + offset * 0.6,
    w: width, h: tall, cleanups: [], instance: null, opener: document.activeElement,
  };
  build(win, app);
  windows.push(win);
  focusedId = win.id;
  paintAll();
  emit();

  const api = {
    id: win.id, el: win.el, body: win.body, tools: win.tools, lead: win.lead,
    setSidebar(width) { win.el.dataset.chrome = 'sidebar'; win.el.style.setProperty('--side', `${width}px`); },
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
  if (!win || win.mode === 'minimized') return;
  const target = document.querySelector(`.dock [data-app="${win.appId}"]`);
  if (target) await animate(win.el, [{}, { transform: fromRectFrames(win, rectOf(target)), opacity: 0.1 }], { duration: 340, easing: 'cubic-bezier(.5,0,.8,.4)' });
  win.restoreMode = win.mode;
  win.mode = 'minimized';
  focusTop();
  paintAll();
  emit();
  // Hand focus on as close() does, unless it already sits elsewhere (the Dock). Read after emit(): the
  // hidden window and a menu bar re-render both drop focus to the body.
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
