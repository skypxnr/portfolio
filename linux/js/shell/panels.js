import { h, reducedMotion, isPhone } from '../core/util.js';
import { glyph } from '../core/icons.js';
import * as wm from '../core/wm.js';
import { getItem, portfolioCredits, profile, webringNavigation } from '../core/content.js';
import { HOME } from '../core/vfs.js';
import { go } from './desktop.js';
import { inkControl, glassControl, toggle } from './controls.js';
import { PALETTES, settings } from '../core/settings.js';
import { showDrawer } from './drawers.js';

export function toggleControlCenter(anchor) {
  showDrawer('control-center', {
    anchor, edge: isPhone() ? 'bottom' : 'left', label: 'Quick settings',
    render(drawer, close) {
      const row = (label, control) => h('div', { class: 'cc-row' }, h('span', {}, label), control);
      drawer.append(
        h('header', { class: 'drawer-heading' }, h('h2', {}, 'Quick settings')),
        h('div', { class: 'cc-tile' }, h('h3', {}, 'Wallpaper ink'), inkControl()),
        h('div', { class: 'cc-tile' }, row('Surface opacity', glassControl()),
          row('Wallpaper motion', toggle('motion', 'Wallpaper motion'))),
        h('button', { class: 'cc-button', type: 'button', autofocus: true,
          onclick: () => { close(); wm.open('settings'); }, html: `${glyph('settings', 16)}<span>Settings</span>` }));
    },
  });
}

export function wallpaperChoices(select) {
  return Object.entries(PALETTES).map(([id, palette]) => h('button', {
    type: 'button', class: 'wallpaper-choice', dataset: { wallpaper: id },
    'aria-pressed': settings.get().palette === id,
    onclick: () => { settings.setPalette(id); select?.(); },
  }, h('span', { class: 'wallpaper-thumb', 'aria-hidden': 'true', style: { '--thumb-color': palette.color, '--thumb-ink': palette.ink } },
    palette.wallpaper ? h('img', { src: palette.wallpaper, alt: '' }) : h('span', {}, profile.mark)), palette.name));
}

export function toggleWallpapers(anchor) {
  showDrawer('wallpapers', {
    anchor, edge: 'bottom', label: 'Wallpapers',
    render(drawer, close) {
      drawer.append(h('div', { class: 'wallpaper-strip' }, ...wallpaperChoices(() => close(true))),
        h('div', { class: 'spotlight-field' }, h('span', { html: glyph('search', 16) }),
          h('span', {}, '>wallpaper'),
          h('button', { type: 'button', class: 'drawer-close', autofocus: true, 'aria-label': 'Close wallpapers',
            onclick: () => close(true), html: glyph('close', 17) })));
    },
  });
}

export const bongoCat = (className) => h('picture', { class: className },
  h('source', { media: '(prefers-reduced-motion: reduce)', srcset: 'assets/caelestia/bongocat.png' }),
  h('img', { src: 'assets/caelestia/bongocat.gif', alt: '', draggable: 'false' }));

export function toggleSession(anchor, actions) {
  showDrawer('session-drawer', {
    anchor, edge: 'right', label: 'Session',
    render(drawer, close) {
      const action = (label, icon, run, autofocus) => h('button', {
        type: 'button', class: 'session-button', autofocus, title: label, 'aria-label': label,
        onclick: () => { close(); run(); }, html: glyph(icon, 28),
      });
      drawer.append(action('Home workspace', 'home', () => go('home'), true),
        action('Lock screen', 'lock', actions.lock),
        bongoCat('session-cat'),
        action(isPhone() ? 'Switch workspace' : 'Workspace overview', 'workspaces', isPhone() ? () => go('create') : actions.mission),
        action('Restart introduction', 'restart', actions.restart));
    },
  });
}

const history = [];

function toastCard({ title, body, actions, icon }, dismiss) {
  return h('div', { class: 'toast' },
    h('span', { class: 'toast-icon', html: glyph(icon, 18) }),
    h('div', { class: 'toast-text' }, h('strong', {}, title), h('p', {}, body),
      actions.length ? h('div', { class: 'toast-actions' }, ...actions.map((action) =>
        h('button', { type: 'button', onclick: () => { dismiss(); action.run(); } }, action.label))) : null),
    h('button', { class: 'toast-close', type: 'button', 'aria-label': 'Dismiss',
      onclick: dismiss, html: glyph('close', 14) }));
}

export function toggleNotifications(anchor) {
  showDrawer('notification-drawer', {
    anchor, edge: 'top-right', label: 'Notifications',
    render(drawer) {
      const list = h('div', { class: 'notification-list' });
      function render() {
        list.replaceChildren(...(history.length ? history.map((message) =>
          toastCard(message, () => { history.splice(history.indexOf(message), 1); render(); }))
          : [h('p', { class: 'notification-empty' }, 'No notifications')]));
      }
      drawer.append(h('header', { class: 'drawer-heading' }, h('h2', {}, 'Notifications')), list);
      render();
    },
  })?.focus({ preventScroll: true });
}

let tray = null;

export function notify({ title, body, actions = [], icon = 'sparkle', timeout = 0 }) {
  if (!tray) {
    tray = h('div', { class: 'toasts', role: 'status', 'aria-live': 'polite', hidden: true, dataset: { frameDrawer: 'top-right' } });
    document.getElementById('os').append(tray);
  }
  const message = { title, body, actions, icon };
  history.unshift(message);
  if (history.length > 15) history.pop();
  const toast = toastCard(message, dismiss);
  function dismiss() {
    toast.remove();
    tray.hidden = !tray.childElementCount;
  }
  tray.append(toast);
  tray.hidden = false;
  if (timeout) setTimeout(dismiss, timeout);
  return dismiss;
}

const SEEN = 'portfolio.unlocked';

/**
 * The session screen joins the retained signature and wallpaper with the lock controls.
 */
export function showLock(host, { force = false, onUnlock } = {}) {
  let seen = false;
  try { seen = sessionStorage.getItem(SEEN) === '1'; } catch { /* storage blocked */ }
  if (!force && (seen || reducedMotion.matches || location.hash.length > 1)) { onUnlock?.(false); return; }
  const hours = h('span', { class: 'lock-hours' });
  const minutes = h('span', { class: 'lock-minutes' });
  const clock = h('time', { class: 'lock-time' }, hours, minutes);
  const date = h('p', { class: 'lock-date' });
  const tick = () => {
    const now = new Date();
    const time = now.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', hour12: false });
    [hours.textContent, minutes.textContent] = time.split(':');
    clock.dateTime = time;
    clock.setAttribute('aria-label', time);
    const weekday = now.toLocaleDateString('en', { weekday: 'long' });
    const day = now.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
    date.textContent = `${weekday} • ${day}`;
  };
  tick();
  const timer = setInterval(tick, 10000);
  const widget = (name, ...body) => h('section', { class: `lock-widget lock-${name}` }, ...body);
  const icon = (name, size) => h('span', { html: glyph(name, size) });
  const locationLabel = getItem('about-me')?.el.dataset.location;
  const totals = [['Projects', 'folder'], ['Research', 'search'], ['Writing', 'writing']].map(([name, symbol]) => {
    const total = HOME.children.find((node) => node.name === name)?.children.length || 0;
    return h('div', {}, icon(symbol, 19), h('strong', {}, String(total)), h('small', {}, name));
  });
  const enter = h('button', { class: 'lock-enter', type: 'button' },
    icon('lock', 22), h('span', {}, 'Enter workspace'), h('span', { class: 'lock-enter-arrow', html: glyph('arrowRight', 20) }));
  const community = h('div', { class: 'lock-community' }, webringNavigation(), portfolioCredits());
  const center = h('div', { class: 'lock-center' }, clock, date,
    h('div', { class: 'lock-avatar', 'aria-hidden': 'true' }, profile.mark),
    h('strong', { class: 'lock-name' }, profile.name), enter, community);

  // LockSurface.qml spins open a square lock tile before revealing the three-column content.
  const card = h('div', { class: 'lock-card' },
    h('span', { class: 'lock-seed', html: glyph('lock', 62) }),
    h('div', { class: 'lock-content' },
      h('div', { class: 'lock-side lock-left' },
        widget('location', icon('home', 32), h('strong', {}, locationLabel || 'Portfolio')),
        widget('profile', h('span', { class: 'lock-brand', 'aria-hidden': 'true' }), h('div', {},
          h('strong', {}, profile.name), h('p', {}, profile.summary))),
        widget('work', icon('grid', 28), h('strong', {}, 'Portfolio'),
          h('p', {}, HOME.children.filter((node) => node.type === 'folder').map((node) => node.name).join(' · ')))),
      center,
      h('div', { class: 'lock-side lock-right' },
        widget('resources', ...totals),
        widget('notifications', icon('bell', 27), h('strong', {}, 'Notifications'),
          ...(history.length ? history.slice(0, 2).map((message) =>
            h('p', { class: 'lock-notice' }, h('b', {}, message.title), h('span', {}, message.body)))
            : [h('p', {}, 'No notifications')])))));
  const lock = h('div', { class: 'lock', role: 'dialog', 'aria-modal': 'true', 'aria-label': 'Lock screen' }, card);
  document.documentElement.classList.add('is-locked');
  const previous = document.activeElement;
  const behind = [...host.children].filter((el) => !el.inert);
  behind.forEach((el) => { el.inert = true; });
  host.append(lock);
  enter.focus({ preventScroll: true });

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
    const finish = () => {
      lock.remove();
      if (previous instanceof HTMLElement && !lock.contains(previous)) previous.focus({ preventScroll: true });
      onUnlock?.(true);
    };
    if (reducedMotion.matches) finish();
    else {
      const settle = setTimeout(finish, 680);
      const onFinish = (event) => {
        if (event.target !== card || event.animationName !== 'lock-collapse') return;
        clearTimeout(settle);
        card.removeEventListener('animationend', onFinish);
        finish();
      };
      card.addEventListener('animationend', onFinish);
    }
  }
  function onKey(event) {
    if (event.key === 'Tab') {
      const first = enter;
      const last = community.querySelector('.portfolio-credits a:last-child');
      const boundary = event.shiftKey ? first : last;
      if (document.activeElement === boundary || !lock.contains(document.activeElement)) {
        event.preventDefault();
        (event.shiftKey ? last : first).focus();
      }
      return;
    }
    if (community.contains(event.target)) return;
    if (['Shift', 'Control', 'Alt', 'Meta'].includes(event.key)) return;
    event.preventDefault();
    event.stopPropagation();
    unlock();
  }
  window.addEventListener('keydown', onKey, { capture: true, signal: listening.signal });

  // The session screen follows an upward swipe and releases on a flick.
  let drag = null;
  let swiped = false;
  // On a phone a plain tap or an assistive click on the user unlocks too; the end of a swipe does not.
  // The click that ends a swipe spends the swipe, so a later assistive click (no pointerdown) still unlocks.
  lock.addEventListener('click', (event) => {
    if (community.contains(event.target)) return;
    const afterSwipe = swiped;
    swiped = false;
    if (!isPhone() || (!afterSwipe && event.target.closest('.lock-enter'))) unlock();
  });
  lock.addEventListener('pointerdown', (event) => {
    if (!isPhone() || done || community.contains(event.target)) return;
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
  window.addEventListener('pointercancel', () => {
    drag = null;
    lock.classList.add('is-returning');
    lock.style.setProperty('--lift', '0px');
    lock.style.setProperty('--fade', '1');
  }, { signal: listening.signal });
}
