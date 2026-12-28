import { h, fitScale, isPhone } from '../core/util.js';
import { getItem, borrow } from '../core/content.js';
import { glyph } from '../core/icons.js';
import { itemMark } from './viewer.js';
import { embedVideos } from '../core/video.js';

/**
 * A project that runs. `src` is a demo page in this repo (apps/<id>/) or, for
 * `browser` windows, the project's live site. By default the demo fills the
 * window and an info button swaps in the write-up. With `phone`, the write-up
 * sits on the left and the demo runs at phone size on the right.
 */
export async function mount(win, { item: id, src, phone = false }) {
  const item = getItem(id);
  if (!item) throw new Error(`No item ${id}`);
  const url = src || item.site;
  const external = !src;
  win.setTitle(item.name);
  win.setRoute(item.app ? `app/${item.app}` : `item/${id}`);

  const about = h('div', { class: 'viewer scroll frame-about', dataset: { item: id } }, itemMark(item));
  win.onClose(borrow(id, about));
  win.onClose(embedVideos(about));
  const stage = h('div', { class: 'frame-stage' });
  const root = h('div', { class: 'frame', dataset: { view: 'demo', layout: phone ? 'split' : 'full' } }, stage, about);
  win.body.append(root);

  const info = h('button', { class: 'tool tool-round', type: 'button', 'aria-pressed': false, 'aria-label': `About ${item.name}`, title: `About ${item.name}`, onclick: () => show(root.dataset.view === 'demo' ? 'about' : 'demo'), html: glyph('info', 18) });
  function show(view) {
    root.dataset.view = view;
    info.setAttribute('aria-pressed', String(view === 'about'));
  }

  if (item.video && !phone) {
    // the write-up is behind the info button here, so the video gets its own way in
    win.tools.append(h('button', { class: 'tool tool-video', type: 'button', 'aria-label': item.video.title, title: item.video.title, html: `${glyph('play', 15)}<span>Demo video</span>`, onclick: () => {
      show('about');
      about.querySelector('.item-video')?.scrollIntoView({ block: 'center' });
    } }));
  }

  const frame = h('iframe', { src: url, title: `${item.name} ${external ? 'site' : 'demo'}`, loading: 'lazy', allow: 'fullscreen', referrerpolicy: 'no-referrer' });
  const loading = h('div', { class: 'frame-loading' }, h('span', { class: 'spinner' }), external ? `Loading ${new URL(url).hostname}…` : `Starting ${item.name}…`);
  frame.addEventListener('load', () => loading.remove(), { once: true });
  if (phone && !isPhone()) {   // on a phone the demo already runs at phone size, so it fills the window
    const device = h('div', { class: 'frame-device' }, frame);
    stage.append(device, loading);
    win.onClose(fitScale(stage, device, 430, 880));
  } else {
    stage.append(frame, loading);
  }
  win.tools.append(info);
}
