import { h, isPhone, reducedMotion } from '../core/util.js';
import { apps } from '../core/registry.js';
import { appIcon, glyph } from '../core/icons.js';
import { walk, root } from '../core/vfs.js';
import { news } from '../core/content.js';
import * as wm from '../core/wm.js';
import { go, nodeIcon, openNode } from './desktop.js';

let panel = null;
let restoreFocus = null;
let trigger = null;

function entries(actions) {
  const out = [];
  for (const app of Object.values(apps)) {
    if (app.hidden || (app.desktopOnly && isPhone())) continue;
    out.push({ title: app.name, sub: app.tagline, kind: 'Application', text: `${app.name} ${app.tagline || ''}`, icon: () => nodeIcon({ type: 'app', appId: app.id }), run: () => wm.open(app.id) });
  }
  walk((node) => {
    if (node === root || node.type === 'app' && node.parent?.name === 'Applications') return;
    if (node.parent === root && node.name !== 'create') return;
    out.push({
      title: node.name.replace(/\.(md|jpg|webloc)$/, ''), sub: node.summary || node.kind, kind: node.type === 'folder' ? 'Folder' : node.kind,
      text: `${node.name} ${node.text || ''} ${node.summary || ''}`, icon: () => nodeIcon(node),
      run: () => (node.name === 'create' ? go('create') : openNode(node)),
    });
  });
  for (const item of news) {
    out.push({ title: item.title, sub: `${item.source} · ${item.role}`, kind: 'News', text: `${item.title} ${item.summary} ${item.source}`, icon: () => nodeIcon({ type: 'app', appId: 'news' }), run: () => window.open(item.link, '_blank', 'noopener,noreferrer') });
  }
  const action = (title, sub, run, icon = 'sparkle') => out.push({ title, sub, kind: 'Action', text: `${title} ${sub}`, icon: () => appIcon(icon), run });
  action('Wallpapers', 'Choose a desktop wallpaper', () => actions.wallpapers(null), 'palette');
  action('Dashboard', 'Open the dashboard', () => actions.dashboard(null), 'grid');
  action('Quick settings', 'Adjust portfolio settings', () => actions.controlCenter(null), 'settings');
  action('Restart introduction', '', actions.restart, 'restart');
  action('Lock Screen', '', actions.lock, 'lock');
  action('Open create', '', () => go('create'), 'folder');
  action('Close create', '', () => go('home'), 'home');
  action('Contact', 'Open Mail', () => wm.open('mail'), 'mail');
  return out;
}

function score(entry, words) {
  const title = entry.title.toLowerCase();
  const text = entry.text.toLowerCase();
  let total = 0;
  for (const word of words) {
    if (title.startsWith(word)) total += 12;
    else if (title.includes(word)) total += 7;
    else if (text.includes(word)) total += 2;
    else return 0;
  }
  return total + (entry.kind === 'Application' ? 1.5 : 0);
}

let onKeys = null;

export function closeSpotlight() {
  if (!panel) return;
  const closing = panel;
  panel = null;
  closing.inert = true;
  closing.classList.add('is-closing');
  if (reducedMotion.matches) closing.remove();
  else setTimeout(() => closing.remove(), 340);
  document.removeEventListener('keydown', onKeys, true);
  trigger?.setAttribute('aria-expanded', 'false');
  trigger = null;
  restoreFocus?.focus?.({ preventScroll: true });
  restoreFocus = null;
}

export function openSpotlight(actions, anchor) {
  if (panel) { closeSpotlight(); return; }
  restoreFocus = document.activeElement;
  trigger = anchor;
  trigger?.setAttribute('aria-expanded', 'true');
  const all = entries(actions);
  const input = h('input', {
    class: 'spotlight-input', type: 'text', role: 'combobox', 'aria-expanded': true, 'aria-controls': 'spotlight-results', 'aria-autocomplete': 'list',
    placeholder: 'Type “>” for commands', 'aria-label': 'Search apps, files, and actions', autocomplete: 'off', spellcheck: 'false',
  });
  const results = h('div', { id: 'spotlight-results', class: 'spotlight-results', role: 'listbox', 'aria-label': 'Results' });
  let shown = [];
  let active = 0;

  function render() {
    const commands = input.value.startsWith('>');
    const words = input.value.toLowerCase().replace(/^>/, '').split(/\s+/).filter(Boolean);
    const entries = commands ? all.filter((e) => e.kind === 'Action') : all;
    shown = words.length
      ? entries.map((e) => [score(e, words), e]).filter(([s]) => s > 0).sort((a, b) => b[0] - a[0]).slice(0, 8).map(([, e]) => e)
      : commands ? entries : entries.filter((e) => e.kind === 'Application');
    active = Math.min(active, Math.max(0, shown.length - 1));
    results.replaceChildren(...(shown.length ? shown.map((entry, index) => h('button', {
      id: `spotlight-opt-${index}`, class: `spotlight-row${index === active ? ' is-active' : ''}`, type: 'button', role: 'option', 'aria-selected': index === active, tabindex: '-1',
      onmousedown: (e) => e.preventDefault(), onclick: () => choose(index), onpointermove: () => { if (active !== index) { active = index; render(); } },
    }, entry.icon(), h('span', { class: 'spotlight-text' }, h('strong', {}, entry.title), h('small', {}, entry.sub || entry.kind))))
      : [h('p', { class: 'spotlight-empty' }, 'No results')]));
    // Focus stays in the field (rows never take it); screen readers follow the highlighted row through this.
    if (shown.length) input.setAttribute('aria-activedescendant', `spotlight-opt-${active}`);
    else input.removeAttribute('aria-activedescendant');
  }
  function choose(index) {
    const entry = shown[index];
    if (!entry) return;
    restoreFocus = null;
    closeSpotlight();
    entry.run();
  }

  input.addEventListener('input', () => { active = 0; results.scrollTop = 0; render(); });
  input.addEventListener('keydown', (event) => {
    if (event.key === 'ArrowDown') { event.preventDefault(); active = (active + 1) % Math.max(1, shown.length); render(); results.children[active]?.scrollIntoView({ block: 'nearest' }); }
    if (event.key === 'ArrowUp') { event.preventDefault(); active = (active - 1 + shown.length) % Math.max(1, shown.length); render(); results.children[active]?.scrollIntoView({ block: 'nearest' }); }
    if (event.key === 'Enter') { event.preventDefault(); choose(active); }
  });
  const close = h('button', {
    type: 'button', class: 'drawer-close', 'aria-label': 'Close launcher', html: glyph('close', 17),
    onclick: closeSpotlight,
  });
  const dialog = h('div', {
    class: 'panel spotlight', role: 'dialog', 'aria-modal': true, 'aria-label': 'Launcher', dataset: { frameDrawer: 'bottom' },
  }, results, h('div', { class: 'spotlight-field', html: glyph('search', 17) }, input, close));
  // On the document, so Escape and the Tab trap still work after a click inside the panel blurs the field;
  // Tab would otherwise leave for the desktop hidden behind the scrim.
  onKeys = (event) => {
    if (event.key === 'Escape') { event.preventDefault(); closeSpotlight(); }
    if (event.key === 'Tab') { event.preventDefault(); (document.activeElement === input ? close : input).focus(); }
  };
  document.addEventListener('keydown', onKeys, true);
  panel = h('div', { class: 'spotlight-scrim', onpointerdown: (e) => { if (e.target === panel) closeSpotlight(); } }, dialog);
  document.getElementById('os').append(panel);
  render();
  input.focus();
}
