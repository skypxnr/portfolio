import { createStore } from './util.js';

const KEY = 'tk.settings.v2';

/** The site is dark only. There is no appearance setting; one saved by an earlier version is dropped on load. */
export const DEFAULTS = {
  ink: 'white',
  glass: 0.5,
  iconStyle: 'color',
  dockSize: 52,
  dockMagnify: true,
  motion: true,
};

export const INKS = {
  white: { label: 'Chalk', color: '#ffffff' },
  amber: { label: 'Amber', color: '#ffb000' },
  green: { label: 'Phosphor', color: '#5dff8f' },
  gold: { label: 'Old Gold', color: '#cfb991' },
  blue: { label: 'Blueprint', color: '#6cb8ff' },
};

function load() {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) || '{}');
    delete saved.appearance;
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
  inkColor() { return (INKS[store.get().ink] || INKS.white).color; },
};

function apply() {
  const s = store.get();
  const root = document.documentElement;
  root.dataset.icons = s.iconStyle;
  root.style.setProperty('--glass', String(s.glass));
  root.style.setProperty('--dock-size', `${s.dockSize}px`);
  root.style.setProperty('--ink', settings.inkColor());
}

store.subscribe(apply);
apply();
