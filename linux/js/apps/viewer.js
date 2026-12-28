import { h } from '../core/util.js';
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

export function mount(win, { item: id }) {
  const item = getItem(id);
  if (!item) throw new Error(`No item ${id}`);
  win.setTitle(item.name);
  win.setRoute(item.app ? `app/${item.app}` : `item/${id}`);
  const page = h('div', { class: 'viewer scroll', dataset: { item: id } }, itemMark(item));
  win.body.append(page);
  win.onClose(borrow(id, page));
  win.onClose(embedVideos(page));
}
