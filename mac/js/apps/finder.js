import { h, rectOf, isPhone } from '../core/util.js';
import { glyph } from '../core/icons.js';
import { root, resolve, onChange, HOME } from '../core/vfs.js';
import { nodeIcon, openNode } from '../shell/desktop.js';

const SIDEBAR = [
  ['Favorites', ['/create', '/create/Projects', '/create/Research', '/create/Experience', '/create/Writing']],
  ['Locations', ['/Applications', '/Trash']],
];
const SIDE_GLYPH = { create: 'home', Projects: 'sparkle', Research: 'search', Experience: 'grove', Writing: 'writing', Applications: 'grid', Trash: 'trash' };

export function mount(win, args) {
  let cwd = HOME;
  let view = 'icons';
  let selected = -1;
  const past = [];
  const future = [];

  const sidebar = h('nav', { class: 'finder-side scroll', 'aria-label': 'Sidebar' });
  const files = h('div', { class: 'finder-files scroll', tabindex: '0', role: 'listbox', 'aria-label': 'Files' });
  const pathbar = h('div', { class: 'finder-path' });
  const look = h('div', { class: 'quicklook', hidden: true });
  const back = h('button', { class: 'tool', type: 'button', 'aria-label': 'Back', onclick: () => step(past, future), html: glyph('chevronLeft', 18) });
  const forward = h('button', { class: 'tool', type: 'button', 'aria-label': 'Forward', onclick: () => step(future, past), html: glyph('chevronRight', 18) });
  const viewButton = (name, icon) => h('button', { class: 'tool', type: 'button', 'aria-label': `${name} view`, 'aria-pressed': view === name, onclick: () => { view = name; render(); }, html: glyph(icon, 16), dataset: { view: name } });
  const views = h('div', { class: 'tool-group' }, viewButton('icons', 'grid'), viewButton('list', 'list'));
  win.setSidebar(200);
  win.lead.append(h('div', { class: 'tool-group' }, back, forward));
  win.tools.append(views, h('button', { class: 'tool tool-round', type: 'button', 'aria-label': 'Search', onclick: () => [...document.querySelectorAll('.menubar-icon[aria-label="Search"], .phone-search')].find((b) => b.offsetParent)?.click(), html: glyph('search', 17) }));
  win.body.append(h('div', { class: 'finder' }, sidebar, h('div', { class: 'finder-main' }, files, look, pathbar)));

  function step(from, to) {
    if (!from.length) return;
    to.push(cwd);
    cwd = from.pop();
    selected = -1;
    render();
  }

  function navigate(node) {
    if (!node || node === cwd) return;
    past.push(cwd);
    future.length = 0;
    cwd = node;
    selected = -1;
    render();
  }

  function activate(node, el) {
    if (node.type === 'folder') navigate(node);
    else openNode(node, el ? rectOf(el.querySelector('.file-icon, .app-icon') || el) : undefined);
  }

  function select(index, { scroll = true } = {}) {
    selected = index;
    [...files.querySelectorAll('.file')].forEach((el, i) => {
      el.classList.toggle('is-selected', i === index);
      el.setAttribute('aria-selected', String(i === index));
      if (i === index && scroll) el.scrollIntoView({ block: 'nearest' });
    });
    if (!look.hidden) showLook();
  }

  function showLook() {
    const node = cwd.children[selected];
    if (!node) { look.hidden = true; return; }
    look.hidden = false;
    look.replaceChildren(
      node.thumb ? h('img', { class: 'quicklook-photo', src: node.thumb, alt: node.summary || '' }) : h('div', { class: 'quicklook-icon' }, nodeIcon(node)),
      h('div', { class: 'quicklook-text' },
        h('strong', {}, node.name), h('span', {}, [node.kind, node.when].filter(Boolean).join(' · ')),
        node.summary && h('p', {}, node.summary),
        h('div', { class: 'quicklook-actions' },
          h('button', { class: 'button', type: 'button', onclick: () => { look.hidden = true; activate(node); } }, 'Open'),
          h('button', { class: 'button button-quiet', type: 'button', onclick: () => { look.hidden = true; files.focus(); } }, 'Close'))));
  }

  function render() {
    win.setTitle(cwd === root ? 'tk' : cwd.name);
    win.setRoute(`finder${cwd.path === '/' ? '' : cwd.path}`);
    back.disabled = !past.length;
    forward.disabled = !future.length;
    [...views.children].forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.view === view)));
    look.hidden = true;

    sidebar.replaceChildren(...SIDEBAR.flatMap(([title, paths]) => [
      h('h3', {}, title),
      ...paths.map((path) => {
        const node = resolve(path);
        return h('button', { class: `finder-side-item${node === cwd ? ' is-current' : ''}`, type: 'button', onclick: () => navigate(node), html: `${glyph(SIDE_GLYPH[node.name] || 'folder', 17)}<span>${node.name}</span>` });
      }),
    ]));

    files.dataset.view = view;
    const children = cwd.children || [];
    const row = (node, index) => {
      const el = h('div', { class: 'file', role: 'option', 'aria-selected': 'false', dataset: { index } },
        nodeIcon(node),
        h('span', { class: 'file-name' }, node.name),
        view === 'list' && h('span', { class: 'file-kind' }, node.kind),
        view === 'list' && h('span', { class: 'file-when' }, node.when || '—'));
      el.addEventListener('click', () => (isPhone() ? activate(node, el) : select(index, { scroll: false })));
      el.addEventListener('dblclick', () => activate(node, el));
      return el;
    };
    files.replaceChildren(...(children.length
      ? [view === 'list' && h('div', { class: 'file-head' }, h('span', {}), h('span', {}, 'Name'), h('span', {}, 'Kind'), h('span', {}, 'Date')), ...children.map(row)].filter(Boolean)
      : [h('p', { class: 'finder-empty' }, cwd.name === 'Trash' ? 'Trash is empty' : 'Empty folder')]));

    const crumbs = [];
    for (let node = cwd; node; node = node.parent) crumbs.unshift(node);
    pathbar.replaceChildren(...crumbs.flatMap((node, i) => [
      i > 0 && h('span', { class: 'finder-path-sep', html: glyph('chevronRight', 11) }),
      h('button', { type: 'button', onclick: () => navigate(node) }, node.name),
    ]).filter(Boolean), h('span', { class: 'finder-count' }, `${children.length} item${children.length === 1 ? '' : 's'}`));
  }

  files.addEventListener('keydown', (event) => {
    const count = cwd.children?.length || 0;
    if (!count) return;
    const cols = view === 'list' ? 1 : Math.max(1, Math.floor(files.clientWidth / 112));
    const move = { ArrowRight: 1, ArrowLeft: -1, ArrowDown: cols, ArrowUp: -cols }[event.key];
    if (move) { event.preventDefault(); select(Math.min(count - 1, Math.max(0, (selected < 0 ? -move : selected) + move))); }
    if (event.key === 'Enter' && selected >= 0) { event.preventDefault(); activate(cwd.children[selected], files.querySelectorAll('.file')[selected]); }
    if (event.key === ' ' && selected >= 0) { event.preventDefault(); if (look.hidden) showLook(); else look.hidden = true; }
    if (event.key === 'Escape' && !look.hidden) { event.stopPropagation(); look.hidden = true; }
    if (event.key === 'Backspace') { event.preventDefault(); step(past, future); }
  });

  const unsubscribe = onChange(render);
  win.onClose(unsubscribe);
  const start = args?.path && resolve(args.path);
  if (start) cwd = start;
  render();
  files.focus({ preventScroll: true });

  return { update(next) { const node = next?.path && resolve(next.path); if (node) navigate(node); } };
}
