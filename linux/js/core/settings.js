import { createStore } from './util.js';

const KEY = 'portfolio.settings';

export const DEFAULTS = {
  palette: 'paper',
  ink: 'auto',
  glass: 0.5,
  iconStyle: 'color',
  dockSize: 52,
  dockMagnify: true,
  motion: true,
};

export const PALETTES = {
  paper: { name: 'Paper', ink: '#484139', color: '#eee9d6' },
  violet: { name: 'Violet', ink: '#c9b9ff', color: '#201735' },
  caelestia: { name: 'Caelestia', ink: '#c2e4f5', color: '#171b33', wallpaper: 'assets/caelestia/wallpaper.webp' },
};

export const INKS = {
  auto: { label: 'Match theme', color: 'conic-gradient(#8a463d, #c9b9ff, #96cfee, #8a463d)' },
  violet: { label: 'Violet', color: '#c9b9ff' },
  white: { label: 'Chalk', color: '#ffffff' },
  amber: { label: 'Amber', color: '#ffb000' },
  green: { label: 'Phosphor', color: '#5dff8f' },
  gold: { label: 'Old Gold', color: '#cfb991' },
  blue: { label: 'Blueprint', color: '#6cb8ff' },
};

function load() {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) || '{}');
    return { ...DEFAULTS, ...saved };
  } catch {
    return { ...DEFAULTS };
  }
}

const store = createStore(load());

export const settings = {
  get: store.get,
  subscribe: store.subscribe,
  set(patch) {
    store.set((prev) => ({ ...prev, ...patch }));
    try { localStorage.setItem(KEY, JSON.stringify(store.get())); } catch { /* private mode */ }
  },
  reset() { settings.set({ ...DEFAULTS }); },
  inkColor() {
    const { ink, palette } = store.get();
    return ink !== 'auto' && Object.hasOwn(INKS, ink) ? INKS[ink].color : (PALETTES[palette] || PALETTES.paper).ink;
  },
  setPalette(palette) { settings.set({ palette, ink: 'auto' }); },
};

function apply() {
  const s = store.get();
  const root = document.documentElement;
  root.dataset.palette = Object.hasOwn(PALETTES, s.palette) ? s.palette : 'paper';
  root.dataset.icons = s.iconStyle;
  root.dataset.panelMotion = s.dockMagnify ? 'on' : 'off';
  root.style.setProperty('--glass', String(s.glass));
  root.style.setProperty('--dock-size', `${s.dockSize}px`);
  root.style.setProperty('--ink', settings.inkColor());
}

store.subscribe(apply);
apply();
