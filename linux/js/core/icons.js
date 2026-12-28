import { h } from './util.js';

const GLYPHS = {
  arrowRight: '<path d="M4.5 12h14m-6-6 6 6-6 6"/>',
  calendar: '<rect x="4" y="5" width="16" height="15" rx="2"/><path d="M4 10h16M8 3v4M16 3v4M8 14h1m3 0h1m3 0h1m-9 3h1m3 0h1"/>',
  power: '<path d="M12 3v9m5-6.2a8 8 0 1 1-10 0"/>',
  gauge: '<path d="M4.8 18a10 10 0 1 1 14.4 0zm7.2-4 4-5"/>',
  workspaces: '<circle cx="12" cy="5.5" r="2.3"/><circle cx="6.5" cy="16.5" r="2.3"/><circle cx="17.5" cy="16.5" r="2.3"/>',
  desktop: '<rect x="3" y="4" width="18" height="13" rx="2"/><path d="M12 17v4m-4 0h8"/>',
  bell: '<path d="M18 8a6 6 0 0 0-12 0c0 6-2 6-2 8h16c0-2-2-2-2-8m-9 11a3 3 0 0 0 6 0"/>',
  palette: '<path d="M12 3a9 9 0 1 0 0 18h1a2 2 0 0 0 1.7-3c-.7-1.2.3-2.5 1.7-2.5H18a3 3 0 0 0 3-3A9.5 9.5 0 0 0 12 3Z"/><path d="M7 11h.1M9 7.5h.1M13 7h.1m4 2.5h.1"/>',
  overview: '<rect x="3.5" y="4.5" width="17" height="15" rx="2"/><path d="M3.5 9.5h17M12 9.5v10"/>',
  minimize: '<path d="M6 12h12"/>',
  maximize: '<rect x="6" y="6" width="12" height="12" rx="1.5"/>',
  restart: '<path d="M4 12a8 8 0 1 1 2 5M4 6v6h6"/>',
  briefcase: '<rect x="4" y="7" width="16" height="13" rx="2"/><path d="M9 7V4h6v3M4 12h16"/>',
  finder: '<rect x="3" y="4.5" width="18" height="15" rx="3"/><path d="M9 4.5v15M5.6 9h1.2M5.6 12h1.2"/>',
  writing: '<path d="M4.5 19.5 6 14 16.5 3.5l4 4L10 18l-5.5 1.5Z"/><path d="m14 6 4 4"/>',
  news: '<rect x="3.500" y="4.500" width="17" height="15" rx="2.500"/><path d="M7 8.500h5v4H7zM15 8.500h2M15 12.500h2M7 16h10"/>',
  photos: '<rect x="3" y="5" width="18" height="14" rx="3"/><circle cx="8.5" cy="10" r="1.6"/><path d="m4 17 5-4.5 3.5 3L16 12l4.5 4.5"/>',
  mail: '<rect x="3" y="5.5" width="18" height="13" rx="3"/><path d="m4 8 8 5.5L20 8"/>',
  terminal: '<rect x="3" y="4.5" width="18" height="15" rx="3"/><path d="m7 9.5 3 2.5-3 2.5M12.5 15H17"/>',
  settings: '<path d="M4 7h9M17 7h3M4 12h3M11 12h9M4 17h11M19 17h1"/><circle cx="15" cy="7" r="2"/><circle cx="9" cy="12" r="2"/><circle cx="17" cy="17" r="2"/>',
  preview: '<path d="M7 3.5h7l4 4V19a1.5 1.5 0 0 1-1.5 1.5h-9.5A1.5 1.5 0 0 1 5.5 19V5A1.5 1.5 0 0 1 7 3.5Z"/><path d="M14 3.5V8h4M8.5 12h7M8.5 15.5h5"/>',
  about: '<circle cx="12" cy="8.5" r="3.5"/><path d="M5 20c.6-3.6 3.4-5.5 7-5.5s6.4 1.9 7 5.5"/>',
  browser: '<circle cx="12" cy="12" r="8.5"/><path d="m15.5 8.5-2 5-5 2 2-5 5-2Z"/>',
  viewer: '<path d="M7 3.5h7l4 4V19a1.5 1.5 0 0 1-1.5 1.5h-9.5A1.5 1.5 0 0 1 5.5 19V5A1.5 1.5 0 0 1 7 3.5Z"/><path d="M14 3.5V8h4"/>',
  mirror: '<rect x="7" y="3" width="10" height="18" rx="3"/><path d="M10.500 6h3"/>',
  trash: '<path d="M5 7h14M9.5 7V5a1 1 0 0 1 1-1h3a1 1 0 0 1 1 1v2M7 7l.8 12a1.5 1.5 0 0 0 1.5 1.4h5.4a1.5 1.5 0 0 0 1.5-1.4L17 7M10 11v5.5M14 11v5.5"/>',
  search: '<circle cx="11" cy="11" r="6.5"/><path d="m16 16 4.5 4.5"/>',
  control: '<rect x="3.5" y="5" width="17" height="5.5" rx="2.75"/><circle cx="7" cy="7.75" r="1.4" fill="currentColor"/><rect x="3.5" y="13.5" width="17" height="5.5" rx="2.75"/><circle cx="17" cy="16.25" r="1.4" fill="currentColor"/>',
  ring: '<circle cx="12" cy="12" r="7.5"/><circle cx="12" cy="12" r="3"/>',
  chevronLeft: '<path d="m14.5 6-6 6 6 6"/>',
  chevronRight: '<path d="m9.5 6 6 6-6 6"/>',
  external: '<path d="M8 16 16.5 7.5M9.5 7.5h7v7"/>',
  grid: '<rect x="4" y="4" width="6.5" height="6.5" rx="1.5"/><rect x="13.5" y="4" width="6.5" height="6.5" rx="1.5"/><rect x="4" y="13.5" width="6.5" height="6.5" rx="1.5"/><rect x="13.5" y="13.5" width="6.5" height="6.5" rx="1.5"/>',
  list: '<path d="M8.5 6.5H20M8.5 12H20M8.5 17.5H20"/><circle cx="4.5" cy="6.5" r="1" fill="currentColor"/><circle cx="4.5" cy="12" r="1" fill="currentColor"/><circle cx="4.5" cy="17.5" r="1" fill="currentColor"/>',
  info: '<circle cx="12" cy="12" r="8.5"/><path d="M12 11v5.5M12 7.6v.1"/>',
  print: '<path d="M7 8V4h10v4M7 16H5.5A1.5 1.5 0 0 1 4 14.5v-5A1.5 1.5 0 0 1 5.5 8h13A1.5 1.5 0 0 1 20 9.5v5a1.5 1.5 0 0 1-1.5 1.5H17"/><rect x="7" y="13" width="10" height="7" rx="1"/>',
  lock: '<rect x="5" y="10.5" width="14" height="10" rx="2.5"/><path d="M8 10.5V8a4 4 0 0 1 8 0v2.5"/>',
  send: '<path d="M4 12 20 4.5 15 20l-3.2-6.2L4 12Z"/>',
  close: '<path d="m7 7 10 10M17 7 7 17"/>',
  play: '<path d="M8.5 5.800v12.400l10-6.200-10-6.200Z"/>',
  home: '<path d="M4 11 12 4l8 7v8.5a1 1 0 0 1-1 1h-4.5V15h-5v5.5H5a1 1 0 0 1-1-1V11Z"/>',
  folder: '<path d="M3.5 7A1.5 1.5 0 0 1 5 5.5h4l2 2h8A1.5 1.5 0 0 1 20.500 9v8.500A1.500 1.500 0 0 1 19 19H5a1.500 1.500 0 0 1-1.500-1.500V7Z"/>',
  linkedin: '<rect x="3.5" y="3.5" width="17" height="17" rx="3.5"/><path d="M8 10.5V16M8 7.8v.1M11.5 16v-5.5M11.5 13.2c0-1.700 1-2.700 2.400-2.700s2.100.900 2.100 2.600V16"/>',
  github: '<path d="M15 21v-3.500a3.400 3.400 0 0 0-1-2.600c3.200-.400 6-1.600 6-6.100a4.700 4.700 0 0 0-1.300-3.300 4.400 4.400 0 0 0-.100-3.300s-1.100-.300-3.500 1.300a12 12 0 0 0-6.200 0C6.500 1.900 5.400 2.200 5.400 2.200a4.400 4.400 0 0 0-.100 3.300A4.700 4.700 0 0 0 4 8.800c0 4.500 2.800 5.700 6 6.100a3.400 3.400 0 0 0-1 2.600V21"/><path d="M9 18.500c-3 .900-3.500-1.500-5-2"/>',
  instagram: '<rect x="3.5" y="3.5" width="17" height="17" rx="5"/><circle cx="12" cy="12" r="3.800"/><circle cx="17" cy="7" r=".6" fill="currentColor"/>',
  sparkle: '<path d="M12 3.5 13.8 10l6.7 2-6.700 2L12 20.500 10.200 14 3.500 12l6.700-2L12 3.500Z"/>',
};

export function glyph(name, size = 18) {
  return `<svg class="glyph" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">${GLYPHS[name] || GLYPHS.viewer}</svg>`;
}

export function glyphEl(name, size) {
  return h('span', { class: 'glyph-wrap', html: glyph(name, size) });
}

export function appIcon(id) {
  return h('span', { class: 'app-icon', dataset: { icon: id }, html: glyph(id, 24) });
}

export function folderIcon(badge) {
  return h('span', { class: 'file-icon file-icon-folder', html: badge ? glyph(badge, 24) : '' });
}

export function fileIcon(kind, { thumb, logo, cover } = {}) {
  if (cover) return h('span', { class: 'file-icon file-icon-cover' }, h('img', { loading: 'lazy', src: cover, alt: '', draggable: 'false' }));
  if (logo) return h('span', { class: 'file-icon file-icon-logo' }, h('img', { loading: 'lazy', src: logo, alt: '', draggable: 'false' }));
  if (thumb) return h('span', { class: 'file-icon file-icon-photo' }, h('img', { loading: 'lazy', src: thumb, alt: '', draggable: 'false' }));
  const label = { md: 'MD', pdf: 'PDF', webloc: 'WEB', doc: 'DOC' }[kind] || 'DOC';
  return h('span', { class: `file-icon file-icon-doc file-icon-${kind}` }, h('span', { class: 'file-icon-tag' }, label));
}
