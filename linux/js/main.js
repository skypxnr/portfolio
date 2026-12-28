import { h, phoneQuery } from './core/util.js';
import { apps } from './core/registry.js';
import { getItem, profile } from './core/content.js';
import { setPosts, resolve } from './core/vfs.js';
import * as wm from './core/wm.js';
import { initDesktop, go, scene, toggle as toggleScene } from './shell/desktop.js';
import { initMenubar } from './shell/menubar.js';
import { initDock } from './shell/dock.js';
import { openSpotlight } from './shell/spotlight.js';
import { toggleControlCenter, toggleNotifications, toggleWallpapers, toggleSession, notify, showLock } from './shell/panels.js';
import { toggleDashboard } from './shell/dashboard.js';
import { initFrame } from './shell/frame.js';
import { showMenu } from './shell/menus.js';
import { toggleMission } from './shell/mission.js';
import { playIntro } from './shell/intro.js';

const os = document.getElementById('os');
const root = document.documentElement;

const LEGACY = {
  projects: () => wm.open('finder', { path: '/create/Projects' }),
  research: () => wm.open('finder', { path: '/create/Research' }),
  experience: () => wm.open('finder', { path: '/create/Experience' }),
  recognition: () => wm.open('viewer', { item: 'competitions' }),
  about: () => wm.open('about'),
  contact: () => wm.open('mail'),
  photos: () => wm.open('photos'),
  news: () => wm.open('news'),
};

function openItem(id) {
  const item = getItem(id);
  if (!item) return null;
  if (item.app && apps[item.app]) return wm.open(item.app);
  if (item.site) return wm.open('browser', { item: id });
  return wm.open('viewer', { item: id });
}

function route(hash) {
  let value;
  try { value = decodeURIComponent(hash.replace(/^#\/?/, '')); }
  catch { return false; }
  if (!value) return false;
  if (LEGACY[value]) { LEGACY[value](); return true; }
  const [head, ...rest] = value.split('/');
  const tail = rest.join('/');
  if (head === 'create') { go('create'); return true; }
  if (head === 'app' && apps[tail] && !apps[tail].hidden && !apps[tail].href) { wm.open(tail); return true; }
  if (head === 'writing') { if (tail) wm.open('writing', { slug: tail }); else wm.open('finder', { path: '/create/Writing' }); return true; }
  if (head === 'news' || head === 'media') { wm.open('news'); return true; }
  if (head === 'photos') { wm.open('photos', tail ? { photo: tail } : {}); return true; }
  if (head === 'finder' && resolve(`/${tail}`)) { wm.open('finder', { path: `/${tail}` }); return true; }
  if (head === 'item' || getItem(value)) return Boolean(openItem(tail || value));
  return false;
}

function syncAddress() {
  const win = wm.focused();
  const next = win ? `#/${win.route || `app/${win.appId}`}` : scene.get() === 'create' ? '#/create' : '';
  if (next !== location.hash) history.replaceState(null, '', next || location.pathname + location.search);
}

const actions = {
  lock: () => showLock(os, { force: true }),
  restart() { try { sessionStorage.removeItem('portfolio.unlocked'); } catch { /* storage blocked */ } location.replace(location.pathname); },
  spotlight: () => openSpotlight(actions, os.querySelector('.rail-launcher')),
  controlCenter: toggleControlCenter,
  dashboard: (anchor, focus) => toggleDashboard(anchor, actions, focus),
  notifications: toggleNotifications,
  wallpapers: toggleWallpapers,
  session: (anchor) => toggleSession(anchor, actions),
  mission: toggleMission,
};

function bindKeys() {
  window.addEventListener('keydown', (event) => {
    const key = event.key.toLowerCase();
    if ((event.metaKey || event.ctrlKey) && key === 'k') { event.preventDefault(); actions.spotlight(); return; }
    if (event.key === 'F3' || (event.ctrlKey && event.key === 'ArrowUp')) { event.preventDefault(); toggleMission(); return; }
    if (!event.altKey || event.metaKey || event.ctrlKey) return;
    const win = wm.focused();
    if (event.code === 'KeyW' && win) { event.preventDefault(); wm.close(win.id); }
    if (event.code === 'KeyM' && win) { event.preventDefault(); wm.minimize(win.id); }
    if (win && (event.key === 'ArrowLeft' || event.key === 'ArrowRight')) {
      event.preventDefault();
      wm.tile(win.id, event.key === 'ArrowLeft' ? 'left' : 'right');
    }
    if (event.code === 'Enter' && win) { event.preventDefault(); wm.toggleZoom(win.id); }
    if (event.code === 'Backquote') { event.preventDefault(); wm.cycle(); }
  });
}

function bindContextMenu(desktop) {
  desktop.addEventListener('contextmenu', (event) => {
    if (event.target.closest('a, input, textarea')) return;
    event.preventDefault();
    showMenu({ x: event.clientX, y: event.clientY }, [
      { label: scene.get() === 'home' ? 'Open create' : 'Switch to home workspace', action: toggleScene },
      { label: 'Open Files', action: () => wm.open('finder', { path: '/create' }) },
      { separator: true },
      { label: 'Wallpaper settings', action: () => wm.open('settings') },
      { separator: true },
      { label: 'About', action: () => wm.open('about') },
    ]);
  });
}

function boot() {
  const setDevice = () => { root.dataset.device = phoneQuery.matches ? 'phone' : 'desktop'; };
  setDevice();
  const desktop = initDesktop(os);
  phoneQuery.addEventListener('change', () => { setDevice(); desktop.phoneCenter(); });
  desktop.phoneCenter();

  const windowLayer = h('div', { class: 'windows' });
  os.append(windowLayer);
  wm.init(windowLayer);
  initMenubar(os, actions, initDock());
  initFrame(os);
  bindKeys();
  bindContextMenu(desktop.el);
  root.classList.add('os-ready');

  fetch('writing/index.json')
    .then((response) => (response.ok ? response.json() : { posts: [] }))
    .then((data) => setPosts(data.posts || []))
    .catch(() => setPosts([]));

  const deepLinked = route(location.hash);
  if (deepLinked) delete root.dataset.intro;
  wm.subscribe(syncAddress);
  scene.subscribe(syncAddress);
  window.addEventListener('hashchange', () => route(location.hash));

  // On a first visit the intro stroke draws itself and the screen falls into its last stroke. The head
  // script decided that before first paint (data-intro) so the paper is there from the first frame.
  const intro = root.dataset.intro;
  const arrive = () => showLock(os, {
    onUnlock(animated) {
      if (!animated || deepLinked || phoneQuery.matches) return;
      setTimeout(() => {
        const dismiss = notify({
          title: profile.name,
          body: profile.summary,
          actions: [{ label: 'About', run: () => wm.open('about') }, { label: 'Résumé', run: () => wm.open('preview') }],
          icon: 'about',
          timeout: 20000,
        });
        const stop = wm.subscribe(() => { if (wm.list().length) { stop(); dismiss(); } });
      }, 1500);
    },
  });
  if (!intro) { arrive(); return; }
  root.classList.add('is-locked');
  desktop.hands.setPaused('intro', true);   // the paper hides the wallpaper until reveal()
  // The signature fills into the wallpaper's base color.
  const ink = getComputedStyle(root).getPropertyValue('--wallpaper').trim() || '#000';
  playIntro(document.body, { paper: '#fdfdfb', ink }).then((clear) => {
    desktop.hands.setPaused('intro', false);
    desktop.hands.reveal(2);   // the dots arrive in about 0.7 s, so the lock screen is whole two seconds after first paint
    arrive();
    delete root.dataset.intro;
    // the ink stays up for two frames, until the wallpaper has redrawn from the start of its arrival
    requestAnimationFrame(() => requestAnimationFrame(clear));
  });
}

boot();
