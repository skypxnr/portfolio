import { h } from '../core/util.js';
import { glyph } from '../core/icons.js';
import { photos } from '../core/content.js';

export function mount(win, args) {
  win.setTitle('Photos');
  let current = -1;
  if (!photos.length) {
    win.body.append(h('p', { class: 'media-empty' }, 'No photos yet.'));
    return;
  }
  const grid = h('div', { class: 'photos-grid' }, ...photos.map((photo, index) => h('button', {
    class: 'photos-cell', type: 'button', 'aria-label': photo.alt, onclick: () => show(index),
  }, h('img', { src: photo.thumb, width: photo.width, height: photo.height, alt: '', loading: 'lazy', decoding: 'async', draggable: 'false' }))));
  // Justified rows with no ragged end: split the photos into rows whose aspect
  // ratios sum to about the same total, then size each row to fill the width.
  const GAP = 6;
  const ratios = photos.map((photo) => photo.width / photo.height);
  function layout(width) {
    if (width < 50) return;
    const target = width < 520 ? 130 : width < 900 ? 190 : 230;
    const total = ratios.reduce((a, b) => a + b, 0);
    const rowCount = Math.max(1, Math.round((total * target) / width));
    const ideal = total / rowCount;
    // Each photo joins the row its midpoint falls in, measured along the running total of ratios.
    const rows = Array.from({ length: rowCount }, () => []);
    let before = 0;
    ratios.forEach((ratio, i) => {
      rows[Math.min(rowCount - 1, Math.floor((before + ratio / 2) / ideal))].push(i);
      before += ratio;
    });
    for (const row of rows.filter((r) => r.length)) {
      const rowSum = row.reduce((a, i) => a + ratios[i], 0);
      const height = (width - GAP * (row.length - 1)) / rowSum;
      let used = 0;
      row.forEach((i, n) => {
        const last = n === row.length - 1;
        const w = last ? width - used - GAP * (row.length - 1) : Math.floor(ratios[i] * height);
        used += w;
        grid.children[i].style.width = `${w}px`;
        grid.children[i].style.height = `${Math.round(height)}px`;
      });
    }
  }
  const resize = new ResizeObserver(([entry]) => layout(Math.floor(entry.contentRect.width)));
  resize.observe(grid);
  win.onClose(() => resize.disconnect());

  const image = h('img', { alt: '' });
  const count = h('span', { class: 'photos-count' });
  const step = (dir, label, icon) => h('button', { class: 'photos-step', type: 'button', 'aria-label': label, onclick: () => show(current + dir), html: glyph(icon, 26) });
  const stage = h('div', { class: 'photos-stage', hidden: true, tabindex: '-1' }, step(-1, 'Previous photo', 'chevronLeft'), h('figure', {}, image), step(1, 'Next photo', 'chevronRight'));
  const library = h('div', { class: 'photos-library scroll' },
    grid);
  const back = h('button', { class: 'tool tool-round', type: 'button', hidden: true, 'aria-label': 'Back to all photos', onclick: () => showLibrary(), html: glyph('chevronLeft', 18) });
  win.lead.append(back);
  win.tools.append(count);
  win.body.append(h('div', { class: 'photos' }, library, stage));

  function show(index) {
    current = (index + photos.length) % photos.length;
    const photo = photos[current];
    image.src = photo.src;
    image.alt = photo.alt;
    count.textContent = `${current + 1} of ${photos.length}`;
    stage.hidden = false;
    library.hidden = true;
    back.hidden = false;
    win.setRoute(`photos/${photo.id}`);
    stage.focus({ preventScroll: true });
  }
  function showLibrary() {
    stage.hidden = true;
    library.hidden = false;
    back.hidden = true;
    count.textContent = '';
    win.setRoute('app/photos');
    grid.children[Math.max(0, current)]?.focus({ preventScroll: true });
  }
  stage.addEventListener('keydown', (event) => {
    if (event.key === 'ArrowLeft') { event.preventDefault(); show(current - 1); }
    if (event.key === 'ArrowRight') { event.preventDefault(); show(current + 1); }
    if (event.key === 'Escape') { event.preventDefault(); event.stopPropagation(); showLibrary(); }
  });
  let touchX = null;
  stage.addEventListener('touchstart', (e) => { touchX = e.touches[0].clientX; }, { passive: true });
  stage.addEventListener('touchend', (e) => {
    if (touchX == null) return;
    const dx = e.changedTouches[0].clientX - touchX;
    touchX = null;
    if (Math.abs(dx) > 50) show(current + (dx < 0 ? 1 : -1));
  });

  const open = (id) => { const index = photos.findIndex((p) => p.id === id); if (index >= 0) show(index); };
  win.setRoute('app/photos');
  if (args?.photo) open(args.photo);
  return { update(next) { if (next?.photo) open(next.photo); } };
}
