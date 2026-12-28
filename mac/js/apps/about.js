import { h } from '../core/util.js';
import { borrow } from '../core/content.js';
import * as wm from '../core/wm.js';

export function mount(win) {
  win.setTitle('About Iyad');
  win.setRoute('app/about');
  const details = h('div', { class: 'about-details' });
  win.onClose(borrow('about-me', details));
  win.body.append(h('div', { class: 'about scroll' },
    h('div', { class: 'about-hero' },
      h('div', { class: 'about-mark', 'aria-hidden': 'true' }, h('span', {}, 'sky', h('i', {}, '.'))),
      h('div', {},
        h('h2', {}, 'Iyad Imtiyaz Sheikh'),
        h('p', { class: 'about-role' }, 'Cybersecurity Analyst & NOC | SOC'),
        h('p', { class: 'about-role about-role-2' }, 'Student @ Central University of Kashmir'),
        h('p', { class: 'about-where' }, 'Srinagar, India'),
        h('div', { class: 'about-actions' },
          h('button', { class: 'button', type: 'button', onclick: () => wm.open('preview') }, 'Résumé'),
          h('button', { class: 'button button-quiet', type: 'button', onclick: () => wm.open('mail') }, 'Get in touch')))),
    details));
}
