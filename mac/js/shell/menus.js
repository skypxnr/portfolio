import { h, clamp } from '../core/util.js';

let open = null;

export function closeMenu() {
  if (!open) return;
  const { el, onClose, restoreFocus } = open;
  open = null;
  el.remove();
  document.removeEventListener('pointerdown', onOutside, true);
  onClose?.();
  restoreFocus?.focus?.({ preventScroll: true });
}

function onOutside(event) {
  if (open && !open.el.contains(event.target) && !event.target.closest('[data-menu-anchor]')) closeMenu();
}

/**
 * items: { label, hint, action, disabled, checked } or { separator: true } or { heading }.
 * anchor: an element (menu drops below it) or a point { x, y }.
 */
export function showMenu(anchor, items, { onClose, align = 'left' } = {}) {
  closeMenu();
  const el = h('div', { class: 'panel menu', role: 'menu', tabindex: '-1' });
  const buttons = [];
  for (const item of items) {
    if (item.separator) { el.append(h('div', { class: 'menu-sep', role: 'separator' })); continue; }
    if (item.heading) { el.append(h('div', { class: 'menu-heading' }, item.heading)); continue; }
    // Every checked item today is one choice of several (a desktop, a window), so it reads as a radio.
    const button = h('button', {
      class: 'menu-item', type: 'button', role: 'checked' in item ? 'menuitemradio' : 'menuitem', 'aria-checked': item.checked, disabled: item.disabled,
      onclick: () => { closeMenu(); item.action?.(); },
    }, h('span', { class: 'menu-check', 'aria-hidden': 'true' }, item.checked ? '✓' : ''), h('span', { class: 'menu-label' }, item.label), item.hint && h('kbd', {}, item.hint));
    if (!item.disabled) buttons.push(button);
    el.append(button);
  }
  document.getElementById('os').append(el);
  const size = el.getBoundingClientRect();
  let x;
  let y;
  if (anchor instanceof Element) {
    const r = anchor.getBoundingClientRect();
    x = align === 'right' ? r.right - size.width : r.left;
    y = r.bottom + 6;
  } else ({ x, y } = anchor);
  el.style.left = `${clamp(x, 8, window.innerWidth - size.width - 8)}px`;
  el.style.top = `${clamp(y, 8, window.innerHeight - size.height - 8)}px`;

  el.addEventListener('keydown', (event) => {
    const index = buttons.indexOf(document.activeElement);
    if (event.key === 'ArrowDown') { event.preventDefault(); buttons[(index + 1) % buttons.length]?.focus(); }
    if (event.key === 'ArrowUp') { event.preventDefault(); buttons[index < 0 ? buttons.length - 1 : (index - 1 + buttons.length) % buttons.length]?.focus(); }
    if (event.key === 'Escape') { event.preventDefault(); closeMenu(); }
    if (event.key === 'Tab') closeMenu();
  });
  open = { el, onClose, restoreFocus: anchor instanceof Element ? anchor : document.activeElement };
  document.addEventListener('pointerdown', onOutside, true);
  el.focus({ preventScroll: true });
  return el;
}

export const menuIsOpen = () => Boolean(open);
