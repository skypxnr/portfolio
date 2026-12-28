import { h } from '../core/util.js';
import { glyph } from '../core/icons.js';
import { webringNavigation } from '../core/content.js';
import * as wm from '../core/wm.js';
import { scene, go } from './desktop.js';
import { appearanceDetails, initRailPopouts, overviewDetails, shortcutDetails, workspaceDetails } from './rail-popouts.js';

export function initMenubar(host, actions, tasks) {
  const button = (label, icon, run, className = '') => h('button', {
    class: `rail-button ${className}`, type: 'button', title: label, 'aria-label': label,
    onclick: (event) => run(event.currentTarget), html: glyph(icon, 19),
  });
  const launcher = button('Launcher', 'grid', actions.spotlight, 'rail-launcher');
  launcher.replaceChildren(h('span', { class: 'rail-logo', 'aria-hidden': 'true' }));
  launcher.setAttribute('aria-haspopup', 'dialog');
  launcher.setAttribute('aria-expanded', 'false');

  const spaces = [['home', 'desktop'], ['create', 'folder']].map(([id, icon]) => button(
    `Workspace: ${id}`, icon, () => go(id), 'rail-workspace',
  ));
  const overview = button('Workspace overview', 'workspaces', actions.mission, 'rail-overview');
  const indicator = button('Window overview', 'desktop', actions.mission, 'rail-active');
  const clock = button('Dashboard', 'calendar', actions.dashboard, 'rail-clock');
  const clockTime = h('span', { 'aria-hidden': 'true' });
  clock.append(clockTime);
  const notifications = button('Notifications', 'bell', actions.notifications);
  const settings = button('Quick settings', 'settings', actions.controlCenter);
  const wallpapers = button('Wallpapers', 'palette', actions.wallpapers);
  const status = h('div', { class: 'rail-status' }, notifications, settings, wallpapers);
  const session = button('Session', 'power', actions.session, 'rail-power');
  const webring = webringNavigation();
  const hasWebring = webring && webring.nodeType === 1 && webring.children.length >= 3;
  if (hasWebring) {
    webring.classList.add('rail-webring');
    ['chevronLeft', null, 'chevronRight'].forEach((icon, index) => {
      const link = webring.children[index];
      const label = link.textContent;
      link.classList.add('rail-button');
      link.title = label;
      link.setAttribute('aria-label', label);
      if (icon) link.innerHTML = glyph(icon, 18);
    });
  }
  const bar = h('aside', { class: 'menubar', 'aria-label': 'Desktop panel' },
    launcher, h('nav', { class: 'rail-workspaces', 'aria-label': 'Workspaces' }, ...spaces, overview),
    indicator, tasks, clock, status, hasWebring ? webring : null, session);
  host.append(bar);
  initRailPopouts(host, bar, new Map([
    [launcher, () => shortcutDetails(launcher, 'grid', 'Search apps, files, and commands', [['search', 'Ctrl / ⌘ K']])],
    [spaces[0], () => workspaceDetails('home')],
    [spaces[1], () => workspaceDetails('create')],
    [overview, () => shortcutDetails(overview, 'workspaces', 'See all open windows', [['desktop', 'F3']])],
    [indicator, overviewDetails],
    [clock, () => shortcutDetails(clock, 'calendar', new Date().toLocaleString(undefined, { dateStyle: 'full', timeStyle: 'short' }))],
    [notifications, () => shortcutDetails(notifications, 'bell', 'Portfolio notifications and welcome messages')],
    [settings, () => shortcutDetails(settings, 'settings', 'Adjust the wallpaper ink, opacity, and motion')],
    [wallpapers, appearanceDetails],
    [session, () => shortcutDetails(session, 'power', 'Workspace and session controls', [['lock', 'Lock screen'], ['restart', 'Replay introduction']])],
  ]));

  const update = () => {
    spaces.forEach((tab, index) => tab.setAttribute('aria-pressed', String(scene.get() === (index === 0 ? 'home' : 'create'))));
    const win = wm.focused();
    indicator.replaceChildren(h('span', { html: glyph(win?.appId || 'desktop', 18) }), h('span', {}, win?.title || 'Desktop'));
  };
  wm.subscribe(update);
  scene.subscribe(update);
  update();

  function tick() {
    const now = new Date();
    const time = now.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', hour12: false });
    clockTime.textContent = time.replace(':', '\n');

    setTimeout(tick, (60 - now.getSeconds()) * 1000 + 50);
  }
  tick();

  let hoverTimer;
  const hotEdge = h('div', { class: 'dashboard-edge', 'aria-hidden': 'true' });
  hotEdge.addEventListener('pointerenter', (event) => {
    if (event.pointerType !== 'mouse' || host.querySelector('.dashboard') || document.documentElement.classList.contains('is-locked')) return;
    hoverTimer = setTimeout(() => actions.dashboard(clock, false), 170);
  });
  hotEdge.addEventListener('pointerleave', () => clearTimeout(hoverTimer));
  host.append(hotEdge);
}
