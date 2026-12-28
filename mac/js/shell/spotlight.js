import { h } from '../core/util.js';
import { apps } from '../core/registry.js';
import { glyph } from '../core/icons.js';
import { walk, root } from '../core/vfs.js';
import { news } from '../core/content.js';
import * as wm from '../core/wm.js';
import { go, nodeIcon, openNode } from './desktop.js';

let panel = null;
let restoreFocus = null;

function entries(actions) {
  const out = [];
  for (const app of Object.values(apps)) {
    if (app.hidden) continue;
    out.push({ title: app.name, sub: app.tagline, kind: 'Application', text: `${app.name} ${app.tagline}`, icon: () => nodeIcon({ type: 'app', appId: app.id }), run: () => wm.open(app.id) });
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
  const action = (title, sub, run, icon = 'sparkle') => out.push({ title, sub, kind: 'Action', text: `${title} ${sub}`, icon: () => h('span', { class: 'app-icon app-icon-plain', html: glyph(icon, 22) }), run });
  action('Lock Screen', '', actions.lock, 'lock');
  action('Open create', '', () => go('create'), 'folder');
  action('Close create', '', () => go('home'), 'home');
  action('Email Iyad', 'sheikhiyad60@gmail.com', () => wm.open('mail'), 'mail');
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
  panel.remove();
  panel = null;
  document.removeEventListener('keydown', onKeys, true);
  restoreFocus?.focus?.({ preventScroll: true });
}

export function openSpotlight(actions) {
  if (panel) { closeSpotlight(); return; }
  restoreFocus = document.activeElement;
  const all = entries(actions);
  const input = h('input', {
    class: 'spotlight-input', type: 'text', role: 'combobox', 'aria-expanded': true, 'aria-controls': 'spotlight-results', 'aria-autocomplete': 'list',
    placeholder: 'Search', 'aria-label': 'Search', autocomplete: 'off', spellcheck: 'false',
  });
  const results = h('div', { id: 'spotlight-results', class: 'spotlight-results', role: 'listbox', 'aria-label': 'Results' });
  let shown = [];
  let active = 0;

  function render() {
    const words = input.value.toLowerCase().split(/\s+/).filter(Boolean);
    shown = words.length
      ? all.map((e) => [score(e, words), e]).filter(([s]) => s > 0).sort((a, b) => b[0] - a[0]).slice(0, 8).map(([, e]) => e)
      : all.filter((e) => e.kind === 'Application').slice(0, 7);
    active = Math.min(active, Math.max(0, shown.length - 1));
    results.replaceChildren(...(shown.length ? shown.map((entry, index) => h('button', {
      id: `spotlight-opt-${index}`, class: `spotlight-row${index === active ? ' is-active' : ''}`, type: 'button', role: 'option', 'aria-selected': index === active, tabindex: '-1',
      onmousedown: (e) => e.preventDefault(), onclick: () => choose(index), onpointermove: () => { if (active !== index) { active = index; render(); } },
    }, entry.icon(), h('span', { class: 'spotlight-text' }, h('strong', {}, entry.title), h('small', {}, entry.sub || '')), h('span', { class: 'spotlight-kind' }, entry.kind)))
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

  input.addEventListener('input', () => { active = 0; render(); });
  input.addEventListener('keydown', (event) => {
    if (event.key === 'ArrowDown') { event.preventDefault(); active = (active + 1) % Math.max(1, shown.length); render(); }
    if (event.key === 'ArrowUp') { event.preventDefault(); active = (active - 1 + shown.length) % Math.max(1, shown.length); render(); }
    if (event.key === 'Enter') { event.preventDefault(); choose(active); }
  });
  const dialog = h('div', { class: 'panel spotlight', role: 'dialog', 'aria-modal': true, 'aria-label': 'Search' },
    h('div', { class: 'spotlight-field', html: glyph('search', 22) }, input), results);
  // On the document, so Escape and the Tab trap still work after a click inside the panel blurs the field;
  // Tab would otherwise leave for the desktop hidden behind the scrim.
  onKeys = (event) => {
    if (event.key === 'Escape') { event.preventDefault(); closeSpotlight(); }
    if (event.key === 'Tab') { event.preventDefault(); input.focus(); }
  };
  document.addEventListener('keydown', onKeys, true);
  panel = h('div', { class: 'spotlight-scrim', onpointerdown: (e) => { if (e.target === panel) closeSpotlight(); } }, dialog);
  document.getElementById('os').append(panel);
  render();
  input.focus();
}
