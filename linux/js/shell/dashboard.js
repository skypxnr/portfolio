import { h, isPhone } from '../core/util.js';
import { appIcon, glyph } from '../core/icons.js';
import { profile, getItem, news } from '../core/content.js';
import { HOME } from '../core/vfs.js';
import * as wm from '../core/wm.js';
import { go, nodeIcon, openNode, scene, workspacePreview } from './desktop.js';
import { bongoCat } from './panels.js';
import { showDrawer } from './drawers.js';

function calendar(now) {
  const year = now.getFullYear();
  const month = now.getMonth();
  const monday = (new Date(year, month, 1).getDay() + 6) % 7;
  return h('div', { class: 'calendar-grid', 'aria-label': now.toLocaleDateString(undefined, { month: 'long', year: 'numeric' }) },
    ...['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((day) => h('span', { class: 'calendar-weekday' }, day)),
    ...Array.from({ length: 42 }, (_, index) => {
      const day = new Date(year, month, index - monday + 1);
      return h('span', {
        class: `calendar-day${day.getMonth() === month ? '' : ' is-adjacent'}`,
        'aria-current': day.toDateString() === now.toDateString() ? 'date' : null,
      }, String(day.getDate()));
    }));
}

const card = (name, ...children) => h('section', { class: `dash-card dash-${name}` }, ...children);

export function toggleDashboard(anchor, actions, takeFocus = true) {
  showDrawer('dashboard', {
    anchor, edge: 'top', label: 'Dashboard',
    render(drawer, close, signal) {
      let active = 0;
      const run = (callback) => () => { close(); callback(); };
      const app = (id) => run(() => wm.open(id));
      const now = new Date();
      const date = now.toLocaleDateString(undefined, { weekday: 'short', day: 'numeric' });
      const [hour, minute] = now.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', hour12: false }).split(':');
      const avatar = h('span', { class: 'dash-avatar', 'aria-hidden': 'true' }, profile.mark);
      const views = [
        ['Dashboard', 'grid', () => h('div', { class: 'dash-grid' },
          card('today', h('span', { html: glyph('calendar', 48) }),
            h('div', {}, h('strong', {}, now.toLocaleDateString(undefined, { month: 'short', day: 'numeric' })),
              h('small', {}, now.toLocaleDateString(undefined, { weekday: 'long' })))),
          card('profile', avatar,
            h('div', {}, h('strong', {}, profile.name), h('p', {}, profile.summary),
              h('small', {}, getItem('about-me')?.el.dataset.location || ''))),
          card('clock', h('strong', {}, hour, h('i', { 'aria-hidden': 'true' }, '•••'), minute), h('small', {}, date)),
          card('calendar', calendar(now)),
          card('meters', ...[['finder', 'Files'], ['terminal', 'Terminal'], ['mail', 'Contact']].map(([id, label]) =>
            h('button', { type: 'button', title: label, 'aria-label': label, onclick: app(id) },
              h('span', { html: glyph(id, 19) })))),
          card('links', appIcon('about'), h('strong', {}, 'Portfolio'),
            h('nav', { 'aria-label': 'Portfolio shortcuts' },
              ...[['about', 'About'], ['preview', 'Résumé'], ['mail', 'Contact']].map(([id, label]) =>
                h('button', { type: 'button', onclick: app(id) }, label))),
            bongoCat('dash-cat')))],
        ['Portfolio', 'briefcase', () => h('div', { class: 'dash-folders' }, ...HOME.children.map((node) =>
          h('button', { type: 'button', class: 'dash-card', onclick: run(() => openNode(node)) }, nodeIcon(node), node.name)))],
        ['Activity', 'gauge', () => h('div', { class: 'dash-activity' },
          ...[[wm.list().length, 'Open windows', () => isPhone() ? wm.cycle() : actions.mission()],
            [HOME.children.find((node) => node.name === 'Projects').children.length, 'Projects', () => wm.open('finder', { path: '/create/Projects' })],
            [news.length, 'News items', () => wm.open('news')]].map(([total, label, callback]) =>
            h('button', { type: 'button', class: 'dash-gauge', onclick: run(callback) },
              h('strong', {}, String(total)), h('span', {}, label))))],
        ['Workspaces', 'workspaces', () => h('div', { class: 'dash-spaces' }, ...['home', 'create'].map((id) =>
          h('button', { type: 'button', class: 'dash-card', 'aria-pressed': scene.get() === id, onclick: run(() => go(id)) },
            workspacePreview(id), h('span', {}, id))))],
      ];
      const content = h('div', { class: 'dash-content', id: 'dashboard-content', role: 'tabpanel' });
      const selection = h('i', { class: 'dash-indicator', 'aria-hidden': 'true' });
      const tabs = views.map(([label, icon], index) => h('button', {
        type: 'button', id: `dash-tab-${index}`, role: 'tab', 'aria-controls': 'dashboard-content',
        onclick: () => select(index),
      }, h('span', { html: glyph(icon, 20) }), label));
      const bar = h('div', { class: 'dash-tabs', role: 'tablist', 'aria-label': 'Dashboard views' }, ...tabs, selection);
      function select(index, focus = false) {
        active = index;
        tabs.forEach((tab, i) => {
          tab.setAttribute('aria-selected', String(i === active));
          tab.tabIndex = i === active ? 0 : -1;
        });
        selection.style.setProperty('--tab', String(active));
        content.replaceChildren(views[active][2]());
        content.setAttribute('aria-labelledby', tabs[active].id);
        if (focus) tabs[active].focus({ preventScroll: true });
      }
      bar.addEventListener('keydown', (event) => {
        if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
        event.preventDefault();
        select((active + (event.key === 'ArrowLeft' ? 3 : 1)) % views.length, true);
      }, { signal });
      let swipeX;
      content.addEventListener('touchstart', (event) => { swipeX = event.changedTouches[0].clientX; }, { passive: true, signal });
      content.addEventListener('touchend', (event) => {
        const dx = event.changedTouches[0].clientX - swipeX;
        if (Math.abs(dx) > 70) select(Math.max(0, Math.min(views.length - 1, active + (dx < 0 ? 1 : -1))));
      }, { passive: true, signal });
      if (takeFocus || isPhone()) tabs[0].setAttribute('autofocus', '');
      drawer.append(bar, content);
      select(0);
    },
  });
}
