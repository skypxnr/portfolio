import { h, reducedMotion, isPhone } from '../core/util.js';
import { glyph } from '../core/icons.js';
import * as wm from '../core/wm.js';
import { awards, itemsIn, news } from '../core/content.js';
import { inkControl, glassControl, toggle } from './controls.js';

let center = null;
let closeCenter = null;

export function toggleControlCenter(anchor, actions) {
  // Re-clicking the trigger closes through close() too, so its document listeners come off.
  if (closeCenter) { closeCenter(); return; }
  const row = (label, control) => h('div', { class: 'cc-row' }, h('span', {}, label), control);
  center = h('div', { class: 'panel control-center', role: 'dialog', 'aria-label': 'Control Center' },
    h('div', { class: 'cc-tile' }, h('h3', {}, 'Wallpaper ink'), inkControl()),
    h('div', { class: 'cc-tile' }, h('h3', {}, 'Liquid Glass'), h('div', { class: 'cc-slider' }, h('small', {}, 'Clear'), glassControl(), h('small', {}, 'Tinted'))),
    h('div', { class: 'cc-tile' }, row('Dock magnification', toggle('dockMagnify', 'Dock magnification')), row('Wallpaper motion', toggle('motion', 'Wallpaper motion'))),
    h('div', { class: 'cc-actions' },
      h('button', { class: 'cc-button', type: 'button', onclick: () => { close(); actions.lock(); }, html: `${glyph('lock', 16)}<span>Lock</span>` }),
      h('button', { class: 'cc-button', type: 'button', onclick: () => { close(); wm.open('settings'); }, html: `${glyph('settings', 16)}<span>Settings</span>` })));
  function close() {
    center?.remove(); center = null; closeCenter = null;
    anchor.setAttribute('aria-expanded', 'false');
    document.removeEventListener('pointerdown', outside, true); document.removeEventListener('keydown', onKey);
  }
  function outside(event) { if (center && !center.contains(event.target) && !anchor.contains(event.target)) close(); }
  function onKey(event) { if (event.key === 'Escape') { close(); anchor.focus(); } }
  closeCenter = close;
  anchor.setAttribute('aria-expanded', 'true');
  document.getElementById('os').append(center);
  document.addEventListener('pointerdown', outside, true);
  document.addEventListener('keydown', onKey);
  center.querySelector('button')?.focus({ preventScroll: true });
}

let widgets = null;
let closeWidgets = null;
let films = null;
const loadFilms = () => (films ||= fetch('data/films.json').then((r) => (r.ok ? r.json() : null)).catch(() => null));
const stars = (rating) => (rating ? '★'.repeat(Math.floor(rating)) + (rating % 1 ? '½' : '') : '');

/** Widgets behind the clock: what Iyad is doing now and certifications. */
export function toggleNotificationCenter(anchor) {
  if (closeWidgets) { closeWidgets(); return; }
  const now = new Date();
  const jobs = itemsIn('Experience').filter((item) => item.kind === 'Experience');
  const widget = (title, ...body) => h('section', { class: 'widget' }, h('h3', {}, title), ...body);
  widgets = h('aside', { class: 'panel widgets', role: 'dialog', 'aria-label': 'Notification Center' },
    h('header', { class: 'widgets-date' }, h('strong', {}, now.toLocaleDateString('en-US', { weekday: 'long' })), h('span', {}, now.toLocaleDateString('en-US', { month: 'long', day: 'numeric' }))),
    widget('Experience', h('ul', { class: 'widget-list widget-list-icons' }, ...jobs.map((job) => h('li', {},
      h('button', { type: 'button', onclick: () => { close(); wm.open('viewer', { item: job.id }); } },
        h('span', { class: 'widget-ico', html: glyph(job.app || 'folder', 16) }),
        h('span', { class: 'widget-copy' }, h('strong', {}, job.name), h('span', {}, job.summary))))))),
    widget('Competitions & Certs', h('ul', { class: 'widget-awards widget-awards-icons' }, ...awards.map((award) => h('li', {},
      h('span', { class: 'widget-ico', html: glyph(award.place.includes('Top') ? 'sparkle' : 'netsec', 15) }),
      h('span', { class: 'widget-copy' }, h('strong', {}, award.title), h('small', {}, award.note)),
      h('b', {}, award.place))))));
  function close() {
    widgets?.remove(); widgets = null; closeWidgets = null;
    anchor.setAttribute('aria-expanded', 'false');
    document.removeEventListener('pointerdown', outside, true); document.removeEventListener('keydown', onKey);
  }
  function outside(event) { if (widgets && !widgets.contains(event.target) && !anchor.contains(event.target)) close(); }
  function onKey(event) { if (event.key === 'Escape') { close(); anchor.focus(); } }
  closeWidgets = close;
  anchor.setAttribute('aria-expanded', 'true');
  document.getElementById('os').append(widgets);
  document.addEventListener('pointerdown', outside, true);
  document.addEventListener('keydown', onKey);
  widgets.querySelector('button, a')?.focus({ preventScroll: true });
}

let tray = null;

export function notify({ title, body, actions = [], icon = 'sparkle', timeout = 0 }) {
  if (!tray) {
    tray = h('div', { class: 'toasts', role: 'status', 'aria-live': 'polite' });
    document.getElementById('os').append(tray);
  }
  const toast = h('div', { class: 'panel toast' },
    h('span', { class: 'toast-icon', html: glyph(icon, 20) }),
    h('div', { class: 'toast-text' }, h('strong', {}, title), h('p', {}, body),
      actions.length ? h('div', { class: 'toast-actions' }, ...actions.map((a) => h('button', { type: 'button', onclick: () => { dismiss(); a.run(); } }, a.label))) : null),
    h('button', { class: 'toast-close', type: 'button', 'aria-label': 'Dismiss', onclick: () => dismiss(), html: glyph('close', 14) }));
  function dismiss() {
    if (!toast.isConnected) return;
    if (reducedMotion.matches) { toast.remove(); return; }
    toast.classList.add('is-leaving');
    toast.addEventListener('animationend', () => toast.remove(), { once: true });
  }
  tray.append(toast);
  if (timeout) setTimeout(dismiss, timeout);
  return dismiss;
}

const SEEN = 'is.unlocked';

/**
 * The lock screen mirrors Tarushv's phone: date, a large clock, the hands, and
 * the folder. It shows once per session and never under reduced motion.
 */
export function showLock(host, { force = false, onUnlock } = {}) {
  let seen = false;
  try { seen = sessionStorage.getItem(SEEN) === '1'; } catch { /* storage blocked */ }
  if (!force && (seen || reducedMotion.matches || location.hash.length > 1)) { onUnlock?.(false); return; }
  const time = h('p', { class: 'lock-time' });
  const date = h('p', { class: 'lock-date' });
  const tick = () => {
    const now = new Date();
    date.textContent = now.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' });
    time.textContent = now.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' }).replace(/\s?[AP]M/, '');
  };
  tick();
  const timer = setInterval(tick, 10000);
  const lock = h('div', { class: 'lock', role: 'dialog', 'aria-modal': true, 'aria-label': 'Lock screen', tabindex: '-1' },
    h('div', { class: 'lock-top' }, date, time),
    h('button', { class: 'lock-user', type: 'button' },
      h('span', { class: 'lock-avatar' }, h('span', {}, 'sky', h('i', {}, '.'))),
      h('strong', {}, 'Iyad Imtiyaz Sheikh'),
      h('span', {}, 'Cybersecurity Analyst & NOC | SOC'),
      h('small', {}, isPhone() ? 'Swipe up to unlock' : 'Click or press any key to unlock')),
    h('i', { class: 'lock-bar', 'aria-hidden': 'true' }));
  document.documentElement.classList.add('is-locked');
  // What is already on screen sits behind the lock, out of reach of Tab and screen readers. Only
  // what was not inert is touched, so a node that manages its own inert (the App Library) keeps it.
  const behind = [...host.children].filter((el) => !el.inert);
  behind.forEach((el) => { el.inert = true; });
  host.append(lock);
  lock.focus({ preventScroll: true });

  const listening = new AbortController();
  let done = false;
  function unlock() {
    if (done) return;
    done = true;
    clearInterval(timer);
    try { sessionStorage.setItem(SEEN, '1'); } catch { /* storage blocked */ }
    listening.abort();
    behind.forEach((el) => { el.inert = false; });
    document.documentElement.classList.remove('is-locked');
    lock.classList.add('is-leaving');
    const finish = () => { lock.remove(); onUnlock?.(true); };
    if (reducedMotion.matches) finish();
    else lock.addEventListener('animationend', finish, { once: true });
  }
  function onKey(event) {
    if (['Shift', 'Control', 'Alt', 'Meta', 'Tab'].includes(event.key)) return;
    event.preventDefault();
    event.stopPropagation();
    unlock();
  }
  window.addEventListener('keydown', onKey, { capture: true, signal: listening.signal });

  // On a phone the lock screen lifts with the finger, like an iPhone, and lets go past a third of the way or on a flick.
  let drag = null;
  let swiped = false;
  // On a phone a plain tap or an assistive click on the user unlocks too; the end of a swipe does not.
  // The click that ends a swipe spends the swipe, so a later assistive click (no pointerdown) still unlocks.
  lock.addEventListener('click', (event) => {
    const afterSwipe = swiped;
    swiped = false;
    if (!isPhone() || (!afterSwipe && event.target.closest('.lock-user'))) unlock();
  });
  lock.addEventListener('pointerdown', (event) => {
    if (!isPhone() || done) return;
    drag = { y: event.clientY, at: performance.now(), lift: 0 };
    swiped = false;
    lock.classList.remove('is-returning');
  });
  window.addEventListener('pointermove', (event) => {
    if (!drag || done) return;
    drag.lift = Math.max(0, drag.y - event.clientY);
    if (drag.lift > 10) swiped = true;
    lock.style.setProperty('--lift', `${drag.lift}px`);
    lock.style.setProperty('--fade', String(Math.max(0, 1 - drag.lift / 520)));
  }, { passive: true, signal: listening.signal });
  const release = () => {
    if (!drag || done) return;
    const flick = drag.lift / Math.max(1, performance.now() - drag.at) > 0.5 && drag.lift > 30;
    if (drag.lift > window.innerHeight / 3 || flick) {
      lock.classList.add('is-lifting');
      unlock();
    } else {
      lock.classList.add('is-returning');
      lock.style.setProperty('--lift', '0px');
      lock.style.setProperty('--fade', '1');
    }
    drag = null;
  };
  window.addEventListener('pointerup', release, { signal: listening.signal });
  window.addEventListener('pointercancel', release, { signal: listening.signal });
}
