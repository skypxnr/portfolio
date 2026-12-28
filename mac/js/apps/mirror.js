import { h, fitScale } from '../core/util.js';

/** iPhone Mirroring: this site again, at phone width. */
export function mount(win) {
  win.setTitle('iPhone Mirroring');
  win.setRoute('app/mirror');
  const phone = h('div', { class: 'mirror-phone' },
    h('i', { class: 'mirror-island' }),
    h('iframe', { src: new URL('./', document.baseURI).href, title: 'tarushv.com on a phone' }));
  const stage = h('div', { class: 'mirror' }, phone);
  win.body.append(stage);
  win.onClose(fitScale(stage, phone, 390, 844));
}
