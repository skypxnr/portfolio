import { h, rectOf, isPhone, reducedMotion } from '../core/util.js';
import { apps } from '../core/registry.js';
import { appIcon, glyph } from '../core/icons.js';
import { itemNodeOf } from '../core/vfs.js';
import { allItems, socials } from '../core/content.js';
import * as wm from '../core/wm.js';
import { nodeIcon, openNode } from './desktop.js';

/**
 * The phone's App Library: the page to the right of the home screen, as on iOS.
 * A swipe left pulls it in under the finger and a swipe right pushes it back.
 * `shown` (0 to 1) is the only state. Apps sit in glass pods by category, with a
 * search field on top. A pod lists apps by registry id and documents by their
 * index.html item id, so a pod can hold a book or a research write-up beside apps.
 * A pod with more than four shows three and a cluster of the rest, as on iOS; the
 * cluster opens the pod's whole list.
 *
 * Two layers move differently. The veil, a blur and dim over the whole home
 * screen, fades in with `shown`; it never slides, so there is no panel edge
 * crossing the wallpaper. Only the apps themselves slide in from the right.
 */
const PODS = [
  ['Experience', ['netsec', 'sysadmin']],
  ['Projects', ['homelab', 'enterprise-labs', 'sky-os', 'ctf-writeups', 'wireshark-analysis']],
  ['Focus', ['noc-soc-focus', 'security-interests']],
  ['About Me', ['about', 'preview', 'mail', 'competitions']],
  ['Social', socials.map((s) => s.id)],
  ['Utilities', ['finder', 'terminal', 'settings']],
];

let page;
let field;
let pods;
let results;
let podView;
let shown = 0;

function setShown(value, animate) {
  shown = Math.min(1, Math.max(0, value));
  page.classList.toggle('is-settling', Boolean(animate) && !reducedMotion.matches);
  page.classList.toggle('is-away', shown === 0);
  page.style.setProperty('--shown', shown.toFixed(4));
  page.inert = shown < 0.5;
  page.setAttribute('aria-hidden', String(shown < 0.5));
}

export const closeLibrary = () => { if (page && shown > 0) { setShown(0, true); field.value = ''; filter(); field.blur(); } };

const row = (entry) => h('button', {
  class: 'library-row', type: 'button', dataset: { name: entry.name.toLowerCase() }, onclick: (e) => launch(entry, e.currentTarget),
}, entry.icon(), h('span', {}, entry.name));

/** A pod's whole list, for pods too full to show every icon. */
function openPod(label, entries) {
  podView.replaceChildren(
    h('button', { class: 'library-back', type: 'button', onclick: filter, html: `${glyph('chevronLeft', 20)}<span>${label}</span>` }),
    ...entries.map(row));
  pods.hidden = true;
  podView.hidden = false;
  podView.querySelector('.library-row')?.focus({ preventScroll: true });
}

/** An entry is an app or an index.html item: { name, icon(), open(from) }. */
function entryOf(id) {
  const app = apps[id];
  if (app && !app.hidden && !app.desktopOnly) return { id, name: app.name, icon: () => appIcon(id), open: (from) => wm.open(id, {}, { from }) };
  const node = itemNodeOf(id);
  return node && { id, name: node.name, icon: () => nodeIcon(node), open: (from) => openNode(node, from) };
}

function launch(entry, source) {
  entry.open(rectOf(source.querySelector('.app-icon, .file-icon') || source));
  closeLibrary();
}

/** With no query the pods show, as on iOS. Typing swaps them for an alphabetical list of matches. */
function filter() {
  const words = field.value.trim().toLowerCase();
  pods.hidden = Boolean(words);
  results.hidden = !words;
  podView.hidden = true;
  for (const row of results.children) row.hidden = !row.dataset.name.includes(words);
}

export function initLibrary(host) {
  const pod = PODS.map(([label, ids]) => [label, ids.map(entryOf).filter(Boolean)]);
  const byId = new Map(pod.flatMap(([, entries]) => entries).map((entry) => [entry.id, entry]));
  for (const id of Object.keys(apps)) if (!byId.has(id)) { const entry = entryOf(id); if (entry) byId.set(id, entry); }
  // every document is searchable, pod or not; items that open an app are already listed as that app
  for (const item of allItems()) if (!byId.has(item.id) && !(item.app && byId.has(item.app))) { const entry = entryOf(item.id); if (entry) byId.set(item.id, entry); }
  const all = [...byId.values()];
  const tile = (entry) => h('button', { type: 'button', 'aria-label': entry.name, onclick: (e) => launch(entry, e.currentTarget) }, entry.icon());
  // the placeholder is a single space so CSS can tell an empty field from a typed one; the words
  // "App Library" are drawn by .library-hint, which can centre the icon and the words together
  field = h('input', { class: 'library-search', type: 'search', placeholder: ' ', 'aria-label': 'Search apps', autocomplete: 'off', spellcheck: 'false' });
  pods = h('div', { class: 'library-pods' }, ...pod.map(([label, entries]) => h('section', { class: 'library-pod', 'aria-label': label },
    h('div', { class: 'library-pod-icons' }, ...(entries.length <= 4 ? entries.map(tile) : [
      ...entries.slice(0, 3).map(tile),
      h('button', { class: 'library-cluster', type: 'button', 'aria-label': `All of ${label}`, onclick: () => openPod(label, entries) }, ...entries.slice(3, 7).map((entry) => entry.icon())),
    ])),
    h('h3', {}, label))));
  results = h('div', { class: 'library-results', hidden: true }, ...[...all].sort((a, b) => a.name.localeCompare(b.name, undefined, { sensitivity: 'base' })).map(row));
  podView = h('div', { class: 'library-results library-podview', hidden: true });
  page = h('section', { class: 'app-library', 'aria-label': 'App Library' },
    h('div', { class: 'library-veil', 'aria-hidden': 'true' }),
    h('div', { class: 'library-page' },
      h('label', { class: 'library-field' }, h('span', { class: 'library-hint', 'aria-hidden': 'true', html: `${glyph('search', 20)}<span>App Library</span>` }), field),
      pods, podView, results));
  host.append(page);
  setShown(0, false);

  field.addEventListener('input', filter);
  field.addEventListener('keydown', (event) => {
    if (event.key === 'Enter') { event.preventDefault(); [...results.children].find((row) => !row.hidden)?.click(); }
    if (event.key === 'Escape') closeLibrary();
  });

  let drag = null;
  host.addEventListener('pointerdown', (event) => {
    if (!isPhone() || event.pointerType === 'mouse' || event.target.closest('.window, .panel, .lock, input')) return;
    if (wm.list().some((w) => w.mode !== 'minimized')) return;
    if (drag) return;   // a second finger mid-swipe would orphan the first one's drag
    drag = { id: event.pointerId, x: event.clientX, y: event.clientY, base: shown, active: false, at: performance.now() };
  });
  window.addEventListener('pointermove', (event) => {
    if (!drag || event.pointerId !== drag.id) return;
    const dx = event.clientX - drag.x;
    const dy = event.clientY - drag.y;
    if (!drag.active) {
      // a scroll of the pods that started vertical stays a scroll, and the page cannot be pulled past either end
      if (Math.abs(dy) > 10 && Math.abs(dy) > Math.abs(dx)) { drag = null; return; }
      if (Math.abs(dx) < 12 || Math.abs(dx) < Math.abs(dy) * 1.2) return;
      if ((drag.base === 0 && dx > 0) || (drag.base === 1 && dx < 0)) { drag = null; return; }
      drag.active = true;
    }
    setShown(drag.base - dx / window.innerWidth, false);
  }, { passive: true });
  const release = (event) => {
    if (!drag || event.pointerId !== drag.id) return;
    if (event.type === 'pointercancel') {
      if (drag.active) setShown(drag.base, true);
      drag = null;
      return;
    }
    if (drag.active) {
      const dx = event.clientX - drag.x;
      const fast = Math.abs(dx) / Math.max(1, performance.now() - drag.at) > 0.45;
      const open = fast ? dx < 0 : shown > 0.5;
      setShown(open ? 1 : 0, true);
      if (!open) { field.value = ''; filter(); }
    }
    drag = null;
  };
  window.addEventListener('pointerup', release);
  window.addEventListener('pointercancel', release);
  wm.subscribe(() => { if (!isPhone()) closeLibrary(); });
}
