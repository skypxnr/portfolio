import { h, reducedMotion } from '../core/util.js';
import { getItem, borrow } from '../core/content.js';
import { apps } from '../core/registry.js';
import { appIcon, fileIcon } from '../core/icons.js';
import { embedVideos } from '../core/video.js';

/** The item's own logo when it names one, else its app's icon. */
export function itemMark(item) {
  if (item.logo) return h('div', { class: 'viewer-mark' }, fileIcon('doc', { logo: item.logo }));
  if (item.app && apps[item.app]) return h('div', { class: 'viewer-mark' }, appIcon(item.app));
  return null;
}

/** Starts TK1 walking in any [data-tk1] stage in `root`; the returned function stops it. */
function embedTk1(root) {
  const host = root.querySelector('[data-tk1]');
  if (!host) return () => {};
  let stop = null;
  let closed = false;
  import('../vendor/tk1-stage.js').then((m) => { if (!closed) stop = m.mount(host, { reducedMotion: reducedMotion.matches }); });
  return () => { closed = true; stop?.(); };
}

/**
 * The raptor panel is a React build (assets/raptor/), about 80 KB gzipped. It loads the first
 * time a window shows its host, not on every visit. The module renders every host it finds and
 * the React root stays on the node as it moves between the document and windows.
 */
function embedRaptor(root) {
  const host = root.querySelector('[data-raptor-session]');
  if (!host || document.querySelector('link[data-raptor-css]')) return;
  document.head.append(h('link', { rel: 'stylesheet', href: host.dataset.raptorCss, dataset: { raptorCss: '' } }));
  import(new URL(host.dataset.raptorSession, document.baseURI).href);
}

export function mount(win, { item: id }) {
  const item = getItem(id);
  if (!item) throw new Error(`No item ${id}`);
  win.setTitle(item.name);
  win.setRoute(item.app ? `app/${item.app}` : `item/${id}`);
  const page = h('div', { class: 'viewer scroll', dataset: { item: id } }, itemMark(item));
  win.body.append(page);
  win.onClose(borrow(id, page));
  win.onClose(embedVideos(page));
  win.onClose(embedTk1(page));
  embedRaptor(page);
}
