import { h, reducedMotion } from '../core/util.js';

const open = new Map();

export function showDrawer(id, { anchor, edge, label, dismissOnOutside = true, render }) {
  if (open.has(id)) { open.get(id)(); return; }
  const signal = new AbortController();
  const drawer = h('section', {
    class: `panel edge-drawer ${id}`, tabindex: '-1', role: 'dialog', 'aria-label': label,
    dataset: { frameDrawer: edge },
  });
  function close(restoreFocus = false) {
    if (!open.has(id)) return;
    open.delete(id);
    signal.abort();
    anchor?.setAttribute('aria-expanded', 'false');
    drawer.inert = true;
    if (restoreFocus) anchor?.focus({ preventScroll: true });
    if (reducedMotion.matches) drawer.remove();
    else {
      drawer.classList.add('is-closing');
      const timer = setTimeout(() => drawer.remove(), 400);
      drawer.addEventListener('animationend', (event) => {
        if (event.target !== drawer) return;
        clearTimeout(timer);
        drawer.remove();
      }, { signal: AbortSignal.timeout(450) });
    }
  }
  open.set(id, close);
  anchor?.setAttribute('aria-expanded', 'true');
  render(drawer, close, signal.signal);
  document.getElementById('os').append(drawer);
  const newest = () => [...open.keys()].at(-1) === id;
  document.addEventListener('keydown', (event) => {
    if (event.key !== 'Escape' || event.defaultPrevented || !newest()) return;
    event.preventDefault();
    close(true);
  }, { signal: signal.signal });
  if (dismissOnOutside) {
    document.addEventListener('pointerdown', (event) => {
      if (drawer.contains(event.target) || anchor?.contains(event.target) ||
        (id === 'dashboard' && event.target.closest('.edge-drawer, .spotlight-scrim, .rail-launcher'))) return;
      close();
    }, { capture: true, signal: signal.signal });
  }
  drawer.querySelector('[autofocus]')?.focus({ preventScroll: true });
  return drawer;
}
