import { h, isPhone } from '../core/util.js';
import { borrow, getItem } from '../core/content.js';
import { glyph } from '../core/icons.js';

const address = getItem('contact-card')?.links.find(({ href }) => href.startsWith('mailto:'))?.href.replace(/^mailto:/, '');

export function mount(win) {
  win.setTitle('New Message');
  win.setRoute('app/mail');
  if (!address) {
    win.body.append(h('p', { class: 'media-empty' }, 'No contact address yet.'));
    return;
  }
  const subject = h('input', { type: 'text', id: `mail-subject-${win.id}`, autocomplete: 'off' });
  const body = h('textarea', { id: `mail-body-${win.id}`, 'aria-label': 'Message', rows: '7' });
  const send = () => {
    const query = new URLSearchParams({ subject: subject.value, body: body.value }).toString().replace(/\+/g, '%20');
    location.href = `mailto:${address}?${query}`;
  };
  const others = h('div', { class: 'mail-others' });
  win.onClose(borrow('contact-card', others));
  win.tools.append(h('button', { class: 'tool tool-primary', type: 'button', onclick: send, html: `${glyph('send', 16)}<span>Send</span>` }));
  win.body.append(h('div', { class: 'mail scroll' },
    h('form', { class: 'mail-form', onsubmit: (e) => { e.preventDefault(); send(); } },
      h('div', { class: 'mail-field' }, h('span', {}, 'To:'), h('a', { class: 'mail-chip', href: `mailto:${address}` }, address)),
      h('label', { class: 'mail-field', for: subject.id }, h('span', {}, 'Subject:'), subject),
      body),
    others));
  if (!isPhone()) subject.focus({ preventScroll: true });   // on a phone focus raises the keyboard over the message
}
