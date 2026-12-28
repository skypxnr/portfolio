import { h } from '../core/util.js';
import { glyph } from '../core/icons.js';

export function mount(win) {
  win.setTitle('Résumé.pdf');
  win.setRoute('app/preview');
  const frame = h('iframe', { src: 'resume.html', title: 'Résumé of Tarushv Kosgi' });
  win.body.append(h('div', { class: 'frame-stage preview-stage' }, frame));
  win.tools.append(
    h('button', { class: 'tool', type: 'button', onclick: () => frame.contentWindow?.print(), html: `${glyph('print', 17)}<span>Print</span>` }),
    h('a', { class: 'tool', href: 'resume.html', target: '_blank', rel: 'noopener', 'aria-label': 'Open in a new tab', title: 'Open in a new tab', html: glyph('external', 17) }));
}
