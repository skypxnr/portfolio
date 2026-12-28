import { h, formatDate } from '../core/util.js';
import { glyph } from '../core/icons.js';
import { news } from '../core/content.js';

export function mount(win) {
  win.setTitle('News');
  win.setRoute('app/news');
  if (!news.length) {
    win.body.append(h('p', { class: 'media-empty' }, 'No news yet.'));
    return;
  }
  win.body.append(h('div', { class: 'media' }, h('div', { class: 'media-list scroll' }, ...news.map((item) => h('a', { class: 'media-row', href: item.link, target: '_blank', rel: 'noopener noreferrer' },
    h('strong', {}, item.title),
    item.summary && h('span', { class: 'media-summary' }, item.summary),
    h('span', { class: 'media-meta' }, h('b', {}, item.source), h('time', { datetime: item.date }, formatDate(item.date, { year: 'numeric', month: 'short', day: 'numeric' })), h('i', {}, item.role)),
    h('span', { class: 'media-out', html: glyph('external', 16) }))))));
}
