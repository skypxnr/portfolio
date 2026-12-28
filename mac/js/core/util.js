export function h(tag, props = {}, ...children) {
  const el = document.createElement(tag);
  for (const [key, value] of Object.entries(props || {})) {
    if (key.startsWith('aria-') && typeof value === 'boolean') { el.setAttribute(key, String(value)); continue; }
    if (value == null || value === false) continue;
    if (key === 'class') el.className = value;
    else if (key === 'html') el.innerHTML = value;
    else if (key === 'style' && typeof value === 'object') {
      for (const [prop, v] of Object.entries(value)) (prop.startsWith('--') ? el.style.setProperty(prop, v) : (el.style[prop] = v));
    }
    else if (key === 'dataset') Object.assign(el.dataset, value);
    else if (key.startsWith('on')) el.addEventListener(key.slice(2).toLowerCase(), value);
    else el.setAttribute(key, value === true ? '' : value);
  }
  el.append(...children.flat().filter((child) => child != null && child !== false));
  return el;
}

export const clamp = (value, min, max) => Math.min(max, Math.max(min, value));

export const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
export const phoneQuery = window.matchMedia('(max-width: 767px)');
export const isPhone = () => phoneQuery.matches;
export const isMac = /Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent);

export function createStore(initial) {
  let state = initial;
  const listeners = new Set();
  return {
    get: () => state,
    set(next) {
      state = typeof next === 'function' ? next(state) : next;
      [...listeners].forEach((fn) => fn(state));
    },
    subscribe(fn) { listeners.add(fn); return () => listeners.delete(fn); },
  };
}

/** A critically damped spring on one number, for values a gesture can grab mid-flight. */
export function createSpring({ value = 0, stiffness = 170, damping = 26, onUpdate }) {
  let current = value;
  let target = value;
  let velocity = 0;
  let raf = 0;
  let last = 0;
  function step(now) {
    const dt = Math.min((now - last) / 1000, 0.032);
    last = now;
    velocity += (stiffness * (target - current) - damping * velocity) * dt;
    current += velocity * dt;
    if (Math.abs(target - current) < 0.0005 && Math.abs(velocity) < 0.0005) {
      current = target;
      velocity = 0;
      raf = 0;
      onUpdate(current, true);
      return;
    }
    onUpdate(current, false);
    raf = requestAnimationFrame(step);
  }
  return {
    get value() { return current; },
    get target() { return target; },
    to(next) {
      target = next;
      if (reducedMotion.matches) { current = next; velocity = 0; onUpdate(current, true); return; }
      if (!raf) { last = performance.now(); raf = requestAnimationFrame(step); }
    },
    jump(next) {
      cancelAnimationFrame(raf);
      raf = 0;
      current = target = next;
      velocity = 0;
      onUpdate(current, true);
    },
  };
}

/** Keeps `--k` on `el` at the scale that fits a `width` x `height` box inside `container`. */
export function fitScale(container, el, width, height) {
  const observer = new ResizeObserver(([entry]) => {
    const { width: w, height: h } = entry.contentRect;
    el.style.setProperty('--k', Math.max(0.1, Math.min(w / width, h / height)).toFixed(4));
  });
  observer.observe(container);
  return () => observer.disconnect();
}

export function rectOf(el) {
  const r = el.getBoundingClientRect();
  return { x: r.left, y: r.top, w: r.width, h: r.height };
}

export const formatDate = (iso, options = { year: 'numeric', month: 'long', day: 'numeric' }) =>
  new Date(`${iso}T12:00:00`).toLocaleDateString('en-US', options);
