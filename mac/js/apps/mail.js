import { h, isPhone } from '../core/util.js';
import { borrow } from '../core/content.js';
import { glyph } from '../core/icons.js';

const TO = 'sheikhiyad60@gmail.com';

export function mount(win) {
  win.setTitle('New Message');
  win.setRoute('app/mail');
  const subject = h('input', { type: 'text', id: `mail-subject-${win.id}`, autocomplete: 'off' });
  const body = h('textarea', { id: `mail-body-${win.id}`, 'aria-label': 'Message', rows: '7' });
  const send = () => {
    const query = new URLSearchParams({ subject: subject.value, body: body.value }).toString().replace(/\+/g, '%20');
    location.href = `mailto:${TO}?${query}`;
  };
  const others = h('div', { class: 'mail-others' });
  win.onClose(borrow('contact-card', others));
  win.tools.append(h('button', { class: 'tool tool-primary', type: 'button', onclick: send, html: `${glyph('send', 16)}<span>Send</span>` }));
  win.body.append(h('div', { class: 'mail scroll' },
    h('form', { class: 'mail-form', onsubmit: (e) => { e.preventDefault(); send(); } },
      h('div', { class: 'mail-field' }, h('span', {}, 'To:'), h('a', { class: 'mail-chip', href: `mailto:${TO}` }, TO)),
      h('label', { class: 'mail-field', for: subject.id }, h('span', {}, 'Subject:'), subject),
      body),
    others));
  if (!isPhone()) subject.focus({ preventScroll: true });   // on a phone focus raises the keyboard over the message
}
