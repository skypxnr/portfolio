import { socials } from './content.js';

/**
 * Every app is one row here plus one module, except the profile apps, which are
 * a row with an `href` and open that page in a new tab instead of a window. The Dock, Spotlight, Finder's
 * Applications folder, Terminal's `open`, and deep links all read this table.
 * `key(args)` names the window an open request maps to: opening the same key
 * twice focuses the existing window.
 */
const viewerOf = (item) => () => import('../apps/viewer.js').then((m) => ({ mount: (win) => m.mount(win, { item }) }));
const demoOf = (item, options = {}) => () => import('../apps/demo.js').then((m) => ({ mount: (win, args) => m.mount(win, { ...args, ...options, item, src: `apps/${item}/` }) }));

export const apps = {
  finder: { id: 'finder', name: 'Finder', dock: true, size: [900, 560], min: [520, 340], load: () => import('../apps/finder.js') },
  netsec: { id: 'netsec', name: 'Mentoring', tagline: 'Linux & Scripting Mentor', dock: true, size: [660, 500], min: [360, 320], load: viewerOf('linux-mentoring') },
  sysadmin: { id: 'sysadmin', name: 'CUK Intern', tagline: 'System Engineer Intern', dock: true, size: [660, 500], min: [360, 320], load: viewerOf('cuk-intern') },
  mail: { id: 'mail', name: 'Mail', dock: true, size: [640, 560], min: [380, 440], load: () => import('../apps/mail.js') },
  terminal: { id: 'terminal', name: 'Terminal', dock: true, size: [700, 450], min: [380, 260], load: () => import('../apps/terminal.js') },
  mirror: { id: 'mirror', name: 'iPhone Mirroring', dock: true, desktopOnly: true, size: [392, 884], aspect: 390 / 844, min: [240, 420], load: () => import('../apps/mirror.js') },
  settings: { id: 'settings', name: 'Settings', size: [720, 540], min: [380, 420], load: () => import('../apps/settings.js') },
  preview: { id: 'preview', name: 'Résumé', dock: 'right', size: [880, 760], min: [380, 420], load: () => import('../apps/preview.js') },
  about: { id: 'about', name: 'About', size: [680, 520], min: [360, 400], load: () => import('../apps/about.js') },
  writing: { id: 'writing', name: 'Writing', hidden: true, size: [820, 640], min: [380, 380], load: () => import('../apps/writing.js') },
  viewer: { id: 'viewer', name: 'Viewer', hidden: true, size: (args) => (document.querySelector(`[data-item="${args.item}"].item-split`) ? [1080, 680] : [640, 560]), min: [360, 320], key: (args) => `viewer:${args.item}`, load: () => import('../apps/viewer.js') },
  browser: { id: 'browser', name: 'Browser', hidden: true, size: [1080, 720], min: [380, 420], key: (args) => `browser:${args.item}`, load: () => import('../apps/browser.js') },
  ...Object.fromEntries(socials.map(({ id, name, handle, href }) => [id, { id, name, tagline: handle, href, dock: 'social' }])),
};

export const dockApps = () => Object.values(apps).filter((app) => app.dock === true);
export const dockSocial = () => Object.values(apps).filter((app) => app.dock === 'social');
export const dockRight = () => Object.values(apps).filter((app) => app.dock === 'right');
