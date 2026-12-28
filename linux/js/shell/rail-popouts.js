import { clamp, h, phoneQuery } from '../core/util.js';
import { appIcon, glyph } from '../core/icons.js';
import { apps } from '../core/registry.js';
import { PALETTES, settings } from '../core/settings.js';
import * as wm from '../core/wm.js';
import { scene, workspacePreview } from './desktop.js';

const label = (button) => button.getAttribute('aria-label');
const line = (icon, text) => h('p', { class: 'rail-popout-line' }, h('span', { html: glyph(icon, 15) }), text);

export function initRailPopouts(host, rail, describe) {
  // Caelestia bar/popouts/Wrapper.qml gives the rail one animated surface.
  // Its dimensions and center follow the active item and the frame shader joins it to the edge.
  const content = h('div', { class: 'rail-popout-content' });
  const popout = h('aside', {
    id: 'rail-popout', class: 'rail-popout', role: 'tooltip',
    'aria-hidden': 'true', dataset: { frameDrawer: 'left' },
  }, content);
  host.append(popout);
  let current;
  let closeTimer;

  function hide() {
    clearTimeout(closeTimer);
    if (!current) return;
    current.removeAttribute('aria-describedby');
    current = null;
    popout.classList.remove('is-open');
    popout.setAttribute('aria-hidden', 'true');
    popout.style.width = '0px';
  }

  function position() {
    if (!current) return;
    const button = current.getBoundingClientRect();
    const width = content.offsetWidth;
    const height = content.offsetHeight;
    const center = button.top + button.height / 2;
    popout.style.top = `${clamp(center - height / 2, 12, window.innerHeight - height - 12)}px`;
    popout.style.width = `${width}px`;
    popout.style.height = `${height}px`;
  }

  function show(button) {
    clearTimeout(closeTimer);
    if (phoneQuery.matches || document.documentElement.classList.contains('is-locked')) return;
    if (current === button) return;
    const render = describe.get(button);
    const app = apps[button.dataset.app];
    if (!render && !app) return;
    current?.removeAttribute('aria-describedby');
    current = button;
    button.removeAttribute('title');
    button.setAttribute('aria-describedby', 'rail-popout');
    content.replaceChildren(...(render ? render() : taskDetails(app)));
    popout.setAttribute('aria-hidden', 'false');
    if (!popout.classList.contains('is-open')) {
      popout.style.transitionProperty = 'width';
      position();
      popout.getBoundingClientRect();
      popout.style.removeProperty('transition-property');
    } else position();
    popout.classList.add('is-open');
  }

  const scheduleHide = () => { clearTimeout(closeTimer); closeTimer = setTimeout(hide, 125); };
  rail.addEventListener('pointerover', (event) => {
    const button = event.target.closest('button');
    if (button && event.pointerType === 'mouse') show(button);
  });
  rail.addEventListener('pointerout', (event) => {
    if (event.pointerType === 'mouse' && current && !current.contains(event.relatedTarget) &&
      !popout.contains(event.relatedTarget)) scheduleHide();
  });
  popout.addEventListener('pointerenter', () => clearTimeout(closeTimer));
  popout.addEventListener('pointerleave', (event) => {
    if (!current?.contains(event.relatedTarget)) scheduleHide();
  });
  rail.addEventListener('focusin', (event) => {
    if (event.target.matches('button:focus-visible')) show(event.target);
  });
  rail.addEventListener('focusout', scheduleHide);
  host.addEventListener('pointerdown', hide, true);
  window.addEventListener('keydown', (event) => {
    if (event.key !== 'Escape' || !current) return;
    hide();
    event.stopPropagation();
  }, true);
  window.addEventListener('resize', () => { if (phoneQuery.matches) hide(); else position(); });
  document.addEventListener('visibilitychange', () => { if (document.hidden) hide(); });
  new MutationObserver(() => {
    if (document.documentElement.classList.contains('is-locked')) hide();
  }).observe(document.documentElement, { attributes: true, attributeFilter: ['class'] });
}

export function popoutHeading(title, icon, detail) {
  return h('header', { class: 'rail-popout-heading' },
    appIcon(icon), h('div', {}, h('strong', {}, title), detail ? h('small', {}, detail) : null));
}

function taskDetails(app) {
  const windows = wm.windowsOf(app.id);
  return [popoutHeading(app.name, app.id, `${windows.length} open ${windows.length === 1 ? 'window' : 'windows'}`),
    ...windows.map((win) => line(win.mode === 'minimized' ? 'minimize' : 'desktop', win.title))];
}

export function overviewDetails() {
  const win = wm.focused();
  return [popoutHeading(win?.title || 'Desktop', win?.appId || 'desktop', scene.get()),
    win ? line('workspaces', 'Click for window overview') : workspacePreview(scene.get())];
}

export function workspaceDetails(id) {
  return [popoutHeading(id, id === 'home' ? 'desktop' : 'folder', scene.get() === id ? 'Current workspace' : 'Click to switch'),
    workspacePreview(id)];
}

export function appearanceDetails() {
  const selected = PALETTES[settings.get().palette] || PALETTES.paper;
  return [popoutHeading('Wallpapers', 'palette', selected.name), workspacePreview(scene.get())];
}

export function shortcutDetails(button, icon, detail, extras = []) {
  return [popoutHeading(label(button), icon, detail), ...extras.map(([symbol, text]) => line(symbol, text))];
}
