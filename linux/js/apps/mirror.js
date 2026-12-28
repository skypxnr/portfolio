import { h, fitScale } from '../core/util.js';

/** Mobile Preview: this site again, at phone width. */
export function mount(win) {
  win.setTitle('Mobile Preview');
  win.setRoute('app/mirror');
  const phone = h('div', { class: 'mirror-phone' },
    h('iframe', { src: new URL('./', document.baseURI).href, title: 'Mobile portfolio preview' }));
  const stage = h('div', { class: 'mirror' }, phone);
  win.body.append(stage);
  win.onClose(fitScale(stage, phone, 390, 844));
}
