import { h } from '../core/util.js';
import { borrow, getItem, profile } from '../core/content.js';
import * as wm from '../core/wm.js';

export function mount(win) {
  win.setTitle('About');
  win.setRoute('app/about');
  const { secondaryRole, location } = getItem('about-me')?.el.dataset ?? {};
  const hasPeriod = profile.mark.endsWith('.');
  const details = h('div', { class: 'about-details' });
  win.onClose(borrow('about-me', details));
  win.body.append(h('div', { class: 'about scroll' },
    h('div', { class: 'about-hero' },
      h('div', { class: 'about-mark', 'aria-hidden': 'true' },
        h('span', {}, hasPeriod ? profile.mark.slice(0, -1) : profile.mark, hasPeriod && h('i', {}, '.'))),
      h('div', {},
        h('h2', {}, profile.name),
        h('p', { class: 'about-role' }, profile.summary),
        secondaryRole && h('p', { class: 'about-role about-role-2' }, secondaryRole),
        location && h('p', { class: 'about-where' }, location),
        h('div', { class: 'about-actions' },
          h('button', { class: 'button', type: 'button', onclick: () => wm.open('preview') }, 'Résumé'),
          h('button', { class: 'button button-quiet', type: 'button', onclick: () => wm.open('mail') }, 'Get in touch')))),
    details));
}
