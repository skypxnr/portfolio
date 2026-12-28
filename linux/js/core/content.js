/**
 * index.html is the only copy of the site's content. This module indexes the
 * `[data-item]` nodes in it and lends each node to one window at a time.
 */
const doc = document.getElementById('doc');
const profileHeader = doc.querySelector('.doc-head');

export const webringNavigation = () => {
  const el = doc.querySelector('.webring-links');
  return el ? el.cloneNode(true) : document.createDocumentFragment();
};
export const portfolioCredits = () => {
  const el = doc.querySelector('.portfolio-credits');
  return el ? el.cloneNode(true) : document.createDocumentFragment();
};

export const profile = {
  name: profileHeader.querySelector('h1').textContent,
  mark: profileHeader.querySelector('.doc-mark').textContent,
  summary: profileHeader.querySelector('.doc-lede').textContent,
};
const items = new Map();
const homes = new Map();

for (const el of doc.querySelectorAll('[data-item]')) {
  const d = el.dataset;
  items.set(d.item, {
    id: d.item,
    el,
    name: d.name,
    folder: d.folder || '',
    kind: d.kind || 'Document',
    when: d.when || '',
    app: d.app || null,
    site: d.site || null,
    logo: d.logo || null,
    cover: d.cover || null,
    video: (() => { const a = el.querySelector('a[data-video]'); return a ? { id: a.dataset.video, title: a.getAttribute('aria-label') } : null; })(),
    summary: el.querySelector('.item-sub')?.textContent.trim() || '',
    meta: el.querySelector('.item-meta')?.textContent.trim() || '',
    text: el.textContent.replace(/\s+/g, ' ').trim(),
    keywords: d.keywords || '',
    links: [...el.querySelectorAll('.item-links a, .contact-list a')].map((a) => ({ label: a.textContent.trim(), href: a.getAttribute('href') })),
  });
}

export const photos = [...doc.querySelectorAll('[data-photos] figure')].map((figure) => {
  const img = figure.querySelector('img');
  return {
    id: figure.id,
    src: figure.querySelector('a').getAttribute('href'),
    thumb: img.getAttribute('src'),
    date: figure.dataset.date || '',
    width: Number(img.getAttribute('width')),
    height: Number(img.getAttribute('height')),
    alt: img.alt,
  };
});

export const news = [...doc.querySelectorAll('[data-news] li')].map((li) => ({
  title: li.querySelector('a').textContent.trim(),
  link: li.querySelector('a').getAttribute('href'),
  summary: li.querySelector('p')?.textContent.trim() || '',
  source: li.dataset.source,
  role: li.dataset.role,
  date: li.dataset.date,
}));

export const awards = [...doc.querySelectorAll('#competitions .award')].map((el) => ({
  title: el.querySelector('dt').firstChild.textContent.trim(),
  note: el.querySelector('dt span')?.textContent.trim() || '',
  place: el.querySelector('dd').textContent.replace(/\s+/g, ' ').trim(),
}));

/** The profiles in the contact card. Each is also an app that opens the profile in a new tab. */
export const socials = [...doc.querySelectorAll('.contact-list a[data-social]')].map((a) => ({
  id: a.dataset.social,
  name: a.previousElementSibling.textContent.trim(),
  handle: a.textContent.trim(),
  href: a.href,
}));

export const getItem = (id) => items.get(id);
export const allItems = () => [...items.values()];
export const itemsIn = (folder) => allItems().filter((item) => item.folder === folder);

/** Moves an item's node into `host`. Returns a function that puts it back. */
export function borrow(id, host) {
  const item = items.get(id);
  if (!item) return () => {};
  if (!homes.has(id)) {
    const marker = document.createComment(`item:${id}`);
    item.el.before(marker);
    homes.set(id, marker);
  }
  host.append(item.el);
  return () => homes.get(id).after(item.el);
}
