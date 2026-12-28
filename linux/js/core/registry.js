import { socials } from './content.js';

/**
 * Every app is one row here plus one module, except the profile apps, which are
 * a row with an `href` and open that page in a new tab instead of a window. The desktop panel, launcher, file manager, Terminal's `open`, and deep links all read this table.
 * `key(args)` names the window an open request maps to: opening the same key
 * twice focuses the existing window.
 */
export const apps = {
  finder: { id: 'finder', name: 'Files', size: [900, 560], min: [520, 340], load: () => import('../apps/finder.js') },
  news: { id: 'news', name: 'News', size: [760, 600], min: [380, 380], load: () => import('../apps/news.js') },
  photos: { id: 'photos', name: 'Photos', size: [980, 660], min: [420, 420], load: () => import('../apps/photos.js') },
  mail: { id: 'mail', name: 'Mail', size: [640, 560], min: [380, 440], load: () => import('../apps/mail.js') },
  terminal: { id: 'terminal', name: 'Terminal', size: [700, 450], min: [380, 260], load: () => import('../apps/terminal.js') },
  mirror: { id: 'mirror', name: 'Mobile Preview', desktopOnly: true, size: [392, 884], aspect: 390 / 844, min: [240, 420], load: () => import('../apps/mirror.js') },
  settings: { id: 'settings', name: 'Settings', size: [720, 540], min: [380, 420], load: () => import('../apps/settings.js') },
  preview: { id: 'preview', name: 'Résumé', size: [880, 760], min: [380, 420], load: () => import('../apps/preview.js') },
  about: { id: 'about', name: 'About', size: [680, 520], min: [360, 400], load: () => import('../apps/about.js') },
  writing: { id: 'writing', name: 'Writing', hidden: true, size: [820, 640], min: [380, 380], load: () => import('../apps/writing.js') },
  // a write-up with a live piece beside it (.item-split) opens wide enough to show both
  viewer: { id: 'viewer', name: 'Viewer', hidden: true, size: (args) => (document.querySelector(`[data-item="${args.item}"].item-split`) ? [1080, 680] : [640, 560]), min: [360, 320], key: (args) => `viewer:${args.item}`, load: () => import('../apps/viewer.js') },
  browser: { id: 'browser', name: 'Browser', hidden: true, size: [1080, 720], min: [380, 420], key: (args) => `browser:${args.item}`, load: () => import('../apps/browser.js') },
  ...Object.fromEntries(socials.map(({ id, name, handle, href }) => [id, { id, name, tagline: handle, href }])),
};
