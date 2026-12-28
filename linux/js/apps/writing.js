import { h, formatDate } from '../core/util.js';
import { glyph } from '../core/icons.js';

let manifest = null;
const loadPosts = () => (manifest ||= fetch('writing/index.json').then((r) => (r.ok ? r.json() : { posts: [] })).then((d) => d.posts || []).catch(() => []));
const articles = new Map();

async function loadArticle(slug) {
  if (!articles.has(slug)) {
    const url = new URL(`writing/${slug}/index.html`, document.baseURI);
    const html = await fetch(url).then((r) => { if (!r.ok) throw new Error(r.status); return r.text(); });
    const article = new DOMParser().parseFromString(html, 'text/html').querySelector('article');
    for (const el of article.querySelectorAll('[src], [href]')) {
      const attr = el.hasAttribute('src') ? 'src' : 'href';
      const value = el.getAttribute(attr);
      if (!/^([a-z]+:|#|\/)/i.test(value)) el.setAttribute(attr, new URL(value, url).href);
    }
    articles.set(slug, article.innerHTML);
  }
  return articles.get(slug);
}

export async function mount(win, args) {
  win.setTitle('Writing');
  win.setRoute('writing');
  const list = h('div', { class: 'media-list scroll' });
  const reader = h('article', { class: 'media-reader scroll prose', tabindex: '0', hidden: true });
  const back = h('button', { class: 'tool', type: 'button', hidden: true, onclick: () => showList(), html: `${glyph('chevronLeft', 17)}<span>Writing</span>` });
  const pageLink = h('a', { class: 'tool tool-round', target: '_blank', rel: 'noopener', hidden: true, title: 'Open the standalone page', 'aria-label': 'Open the standalone page', html: glyph('external', 17) });
  const copyLink = h('button', { class: 'tool', type: 'button', hidden: true, onclick: async () => {
    try { await navigator.clipboard.writeText(pageLink.href); copyLink.textContent = 'Copied'; } catch { copyLink.textContent = 'Copy failed'; }
    setTimeout(() => { copyLink.textContent = 'Copy link'; }, 1600);
  } }, 'Copy link');
  win.lead.append(back);
  win.tools.append(copyLink, pageLink);
  win.body.append(h('div', { class: 'media' }, list, reader));

  const posts = await loadPosts();
  let current = null;

  function showList() {
    current = null;
    reader.hidden = true;
    list.hidden = false;
    for (const el of [back, pageLink, copyLink]) el.hidden = true;
    win.setTitle('Writing');
    win.setRoute('writing');
  }

  async function read(slug) {
    const post = posts.find((p) => p.slug === slug);
    if (!post) return;
    current = slug;
    list.hidden = true;
    reader.hidden = false;
    for (const el of [back, pageLink, copyLink]) el.hidden = false;
    pageLink.href = `writing/${slug}/index.html`;
    win.setTitle(post.title);
    win.setRoute(`writing/${slug}`);
    try { reader.innerHTML = await loadArticle(slug); } catch { reader.replaceChildren(h('p', { class: 'media-empty' }, 'This post could not be loaded.')); }
    reader.scrollTop = 0;
    reader.focus({ preventScroll: true });
  }

  list.append(...(posts.length
    ? posts.map((post) => h('button', { class: 'media-row', type: 'button', onclick: () => read(post.slug) },
      h('strong', {}, post.title), post.summary && h('span', { class: 'media-summary' }, post.summary),
      h('span', { class: 'media-meta' }, h('time', { datetime: post.date }, formatDate(post.date, { year: 'numeric', month: 'short', day: 'numeric' })))))
    : [h('p', { class: 'media-empty' }, 'Nothing here yet.')]));

  if (args?.slug) read(args.slug);
  return { update(next) { if (next?.slug && next.slug !== current) read(next.slug); } };
}
