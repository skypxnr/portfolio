import { allItems, itemsIn } from './content.js';
import { apps } from './registry.js';

/**
 * One tree for Files, the launcher, Terminal, and the create workspace.
 * node: { name, type: 'folder' | 'file' | 'app', ext, kind, when, summary, text,
 *         badge, thumb, children, open: { app, args } }
 */
const listeners = new Set();

function itemNode(item) {
  if (item.app && apps[item.app]) {
    return { itemId: item.id, name: item.name, type: 'app', appId: item.app, kind: 'Application', when: item.when, summary: item.summary, text: `${item.text} ${item.keywords}`, open: { app: item.app, args: {} } };
  }
  if (item.site) {
    return { itemId: item.id, name: item.name, type: 'file', ext: 'webloc', logo: item.logo, kind: 'Web site', when: item.when, summary: item.summary, text: `${item.text} ${item.keywords}`, open: { app: 'browser', args: { item: item.id } } };
  }
  return { itemId: item.id, name: item.name, type: 'file', ext: 'doc', logo: item.logo, cover: item.cover, thumb: item.cover, kind: item.kind, when: item.when, summary: item.summary, text: `${item.text} ${item.keywords}`, open: { app: 'viewer', args: { item: item.id } } };
}

const folder = (name, badge, children, summary = '') => ({ name, type: 'folder', kind: 'Folder', badge, summary, children });

const published = itemsIn('Writing').map(itemNode);
const writing = folder('Writing', 'writing', [...published]);

const create = folder('create', null, [
  folder('Projects', 'sparkle', itemsIn('Projects').map(itemNode)),
  folder('Research', 'search', itemsIn('Research').map(itemNode)),
  folder('Experience', 'briefcase', itemsIn('Experience').map(itemNode)),
  writing,
  { name: 'Résumé.html', type: 'file', ext: 'html', kind: 'Document', text: 'resume cv', open: { app: 'preview', args: {} } },
  { name: 'About', type: 'app', appId: 'about', kind: 'Application', text: allItems().find((i) => i.id === 'about-me')?.text || '', open: { app: 'about', args: {} } },
]);

const applications = folder('Applications', null, Object.values(apps)
  .filter((app) => !app.hidden)
  .map((app) => ({ name: app.name, type: 'app', appId: app.id, kind: 'Application', summary: app.tagline || '', text: app.tagline || '', open: { app: app.id, args: {} } })));

const trash = folder('Trash', null, []);

export const root = folder('Portfolio', null, [create, applications, trash]);

function link(node, parent) {
  node.parent = parent;
  node.path = parent ? `${parent.path === '/' ? '' : parent.path}/${node.name}` : '/';
  node.children?.forEach((child) => link(child, node));
}
link(root, null);

export function setPosts(posts) {
  writing.children = [...published, ...posts.map((post) => ({
    name: `${post.title}.md`, type: 'file', ext: 'md', kind: 'Markdown document', when: post.date, summary: post.summary, text: `${post.title} ${post.summary} ${(post.tags || []).join(' ')}`,
    open: { app: 'writing', args: { slug: post.slug } },
  }))];
  link(writing, writing.parent);
  listeners.forEach((fn) => fn());
}

export const onChange = (fn) => { listeners.add(fn); return () => listeners.delete(fn); };

const normalize = (name) => name.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');

export function resolve(path, cwd = root) {
  let node = path.startsWith('/') ? root : cwd;
  for (const part of path.split('/').filter(Boolean)) {
    if (part === '.') continue;
    if (part === '..') { node = node.parent || root; continue; }
    if (part === '~') { node = create; continue; }
    const want = normalize(part);
    const next = node.children?.find((child) => normalize(child.name) === want)
      || node.children?.find((child) => normalize(child.name).replace(/\.[a-z]+$/, '') === want);
    if (!next) return null;
    node = next;
  }
  return node;
}

export function walk(fn, node = root) {
  fn(node);
  node.children?.forEach((child) => walk(fn, child));
}

export const HOME = create;

/** The node an index.html item became, wherever it sits in the tree. */
export function itemNodeOf(id) {
  let found = null;
  walk((node) => { if (!found && node.itemId === id) found = node; }, create);
  return found;
}
