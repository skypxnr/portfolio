import art from './hands-art.js';

const TAU = Math.PI * 2;
const MIN_SCALE = 0.2;
const SPARK_WIDTH = 170;
const SPARK_SECONDS = 2.8;
const SPARK_REACH = 1900;
const RIPPLE_SPEED = 560;
const RIPPLE_SECONDS = 1.5;
const BLEED = 1.14;
const WELL_RADIUS = 170;
const SPRING = 150;
const DAMPING = 24.5;

function buildDots() {
  const [gapStart, gapEnd] = art.gapColumns;
  const raw = [];
  art.rows.forEach((row, r) => {
    for (let c = 0; c < row.length; c++) {
      const ch = row[c];
      if (ch === ' ') continue;
      raw.push({ x: art.originX + c * art.pitchX, y: art.originY + r * art.pitchY, big: ch === 'o', side: c < gapStart ? -1 : 1 });
    }
  });
  const leftTip = raw.filter((d) => d.side < 0).reduce((a, b) => (b.x > a.x ? b : a));
  const rightTip = raw.filter((d) => d.side > 0).reduce((a, b) => (b.x < a.x ? b : a));
  const gapX = (art.originX + (gapStart - 1) * art.pitchX + art.originX + (gapEnd + 1) * art.pitchX) / 2;
  const gapY = (leftTip.y + rightTip.y) / 2;
  const n = raw.length;
  const dots = {
    n,
    x: new Float32Array(n), y: new Float32Array(n), big: new Uint8Array(n), side: new Int8Array(n),
    reach: new Float32Array(n), spread: new Float32Array(n), born: new Float32Array(n), seed: new Float32Array(n),
    ox: new Float32Array(n), oy: new Float32Array(n), vx: new Float32Array(n), vy: new Float32Array(n), swell: new Float32Array(n),
  };
  let maxReach = 0;
  raw.forEach((d, i) => {
    dots.x[i] = d.x - gapX;
    dots.y[i] = d.y - gapY;
    dots.big[i] = d.big ? 1 : 0;
    dots.side[i] = d.side;
    dots.seed[i] = Math.random();
    maxReach = Math.max(maxReach, Math.abs(dots.x[i]));
  });
  for (let i = 0; i < n; i++) {
    dots.reach[i] = Math.abs(dots.x[i]) / maxReach;
    dots.born[i] = Math.hypot(dots.x[i], dots.y[i]) * 0.0007 + Math.random() * 0.14;
  }
  return { dots, gapX, gapWidth: (gapEnd - gapStart + 2) * art.pitchX };
}

const easeOutBack = (t) => 1 + 2.2 * (t - 1) ** 3 + 1.2 * (t - 1) ** 2;

/**
 * Draws the hands as a live cloud of dots.
 *
 * `spread` runs from 0 (fingers almost touching) to 1 (hands parted to the
 * screen edges) and is owned by the caller, so a swipe can scrub it. Each dot
 * follows with its own lag, which makes the hands stretch instead of slide.
 *
 * On top of that a slow flow field carries every dot a fraction of its
 * spacing, dots under the pointer swell and twinkle, and a press sends a ring
 * of the same shimmer outward. Offsets and swell ease through a critically
 * damped spring, so nothing snaps.
 */
export function createHands(canvas, { reducedMotion = false } = {}) {
  const ctx = canvas.getContext('2d');
  const { dots, gapX, gapWidth } = buildDots();
  const state = {
    w: 0, h: 0, left: 0, top: 0, dpr: 1, scale: 1, cx: 0, cy: 0, travel: 0,
    centerY: 0.5, spread: 0, ink: '#fff', dim: 1, motion: reducedMotion ? 0 : 1,
    targetX: -1e4, targetY: -1e4, pointerX: -1e4, pointerY: -1e4, inside: false, energy: 0,
    sparkAt: -1e6, gapGlow: 0, gapGlowSent: 0, bornAt: performance.now(), revealPace: 1,
    last: performance.now(), raf: 0, paused: false,
  };
  const ripples = [];
  const pauses = new Set();
  const listeners = { layout: new Set(), glow: new Set() };

  function geometry() {
    return { x: state.cx, y: state.cy, scale: state.scale, gap: gapWidth * state.scale, travel: state.travel };
  }

  function measure() {
    const rect = canvas.getBoundingClientRect();
    state.left = rect.left;
    state.top = rect.top;
    state.w = rect.width;
    state.h = rect.height;
    // a phone's 3x screen gains nothing visible over 2x for dots this small, at 2.25 times the pixels
    state.dpr = Math.min(window.devicePixelRatio || 1, window.matchMedia('(max-width: 767px)').matches ? 2 : 2.5);
    canvas.width = Math.round(state.w * state.dpr);
    canvas.height = Math.round(state.h * state.dpr);
    // Slightly oversized so both wrists run off the screen instead of ending at its edge.
    state.scale = Math.max((state.w / (gapX * 2)) * BLEED, MIN_SCALE);
    state.cx = state.w / 2;
    state.cy = state.h * state.centerY;
    const peek = Math.min(Math.max(state.w * 0.075, 26), 130);
    state.travel = Math.max(0, state.w / 2 - (gapWidth / 2) * state.scale - peek);
    listeners.layout.forEach((fn) => fn(geometry()));
    wake();
  }

  function frame(now) {
    state.raf = 0;
    const dt = Math.min((now - state.last) / 1000, 0.034);
    state.last = now;
    const { scale, cx, cy, travel, spread, motion } = state;
    const t = now / 1000;
    const age = ((now - state.bornAt) / 1000) * state.revealPace;
    const sparkAge = (now - state.sparkAt) / 1000;
    const sparking = sparkAge >= 0 && sparkAge < SPARK_SECONDS;
    const sparkX = sparking ? ((1 - sparkAge / SPARK_SECONDS) * 2 - 1) * SPARK_REACH : 0;

    const follow = 1 - Math.exp(-dt * 10);
    state.pointerX += (state.targetX - state.pointerX) * follow;
    state.pointerY += (state.targetY - state.pointerY) * follow;
    const pointerOn = state.inside ? 1 : 0;
    state.energy += (pointerOn - state.energy) * (1 - Math.exp(-dt * (pointerOn ? 5 : 1.6)));
    const well = WELL_RADIUS * (0.75 + 0.25 * Math.min(1.6, scale / 0.4));
    const glow = state.energy * state.motion;

    for (let r = ripples.length - 1; r >= 0; r--) if ((now - ripples[r].at) / 1000 > RIPPLE_SECONDS) ripples.splice(r, 1);

    const rBig = art.radiusBig * scale;
    const rSmall = Math.max(art.radiusSmall * scale, 0.55);
    const drift = art.pitchX * scale * 0.12 * motion;
    const ease = 1 - Math.exp(-dt * 7);
    let moving = false;

    // Whatever sits in the gap swells exactly as a dot there would: same curve, same easing.
    let wantGap = sparking ? Math.exp(-((sparkX / SPARK_WIDTH) ** 2)) : 0;
    if (glow > 0.01) {
      const d = Math.hypot(cx - state.pointerX, cy - state.pointerY);
      if (d < well) {
        const k = 1 - d / well;
        wantGap = Math.max(wantGap, k * k * (3 - 2 * k) * glow);
      }
    }
    state.gapGlow += (wantGap - state.gapGlow) * ease;
    if (Math.abs(state.gapGlow - state.gapGlowSent) > 0.003 || (state.gapGlow < 0.003 && state.gapGlowSent !== 0)) {
      state.gapGlowSent = state.gapGlow < 0.003 ? 0 : state.gapGlow;
      listeners.glow.forEach((fn) => fn(state.gapGlowSent));
    }

    ctx.setTransform(state.dpr, 0, 0, state.dpr, 0, 0);
    ctx.clearRect(0, 0, state.w, state.h);
    ctx.fillStyle = state.ink;
    ctx.globalAlpha = state.dim;
    ctx.beginPath();
    for (let i = 0; i < dots.n; i++) {
      const lead = spread > dots.spread[i] ? dots.reach[i] : 1 - dots.reach[i];
      const delta = spread - dots.spread[i];
      if (Math.abs(delta) > 0.0005) {
        dots.spread[i] += delta * (1 - Math.exp(-dt * (7 + 20 * lead)));
        moving = true;
      } else {
        dots.spread[i] = spread;
      }
      const ax = dots.x[i];
      const ay = dots.y[i];
      const seed = dots.seed[i];
      let px = cx + ax * scale + dots.side[i] * dots.spread[i] * travel;
      let py = cy + ay * scale;
      if (px < -24 || px > state.w + 24) continue;

      let band = 0.5;
      let homeX = 0;
      let homeY = 0;
      if (motion) {
        const warp = Math.sin(ay * 0.004 - t * 0.3) * 1.2;
        const flowA = Math.sin(ax * 0.0031 + t * 0.55 + warp);
        const flowB = Math.cos(ay * 0.0052 - t * 0.42 + ax * 0.0017);
        homeX = (flowA * 0.62 + Math.sin(t * 0.9 * (0.8 + seed) + seed * 40) * 0.38) * drift;
        homeY = (flowB * 0.62 + Math.cos(t * 0.8 * (0.9 + seed * 0.4) + seed * 61) * 0.38) * drift;
        band = 0.5 + 0.5 * Math.sin(ax * 0.0026 - t * 0.6 + flowB * 1.3);
      }

      // Where this dot wants to be, and how much it should swell.
      let wantX = homeX;
      let wantY = homeY;
      let wantSwell = 0;
      if (glow > 0.01) {
        const d = Math.hypot(px + homeX - state.pointerX, py + homeY - state.pointerY);
        if (d < well) {
          const k = 1 - d / well;
          wantSwell = k * k * (3 - 2 * k) * glow * (0.62 + 0.38 * Math.sin(t * 5.5 + seed * 43));
        }
      }
      for (let r = 0; r < ripples.length; r++) {
        const ripple = ripples[r];
        const life = (now - ripple.at) / 1000;
        const dx = px + homeX - ripple.x;
        const dy = py + homeY - ripple.y;
        const d = Math.hypot(dx, dy);
        const ring = (d - life * RIPPLE_SPEED) / 54;
        if (ring > -3 && ring < 3 && d > 0.5) {
          const env = Math.exp(-ring * ring) * (1 - life / RIPPLE_SECONDS);
          wantSwell = Math.max(wantSwell, env);
        }
      }
      if (sparking) {
        const d = (ax - sparkX) / SPARK_WIDTH;
        wantSwell = Math.max(wantSwell, Math.exp(-d * d));
      }

      // Critically damped spring toward that target.
      const fx = (wantX - dots.ox[i]) * SPRING - dots.vx[i] * DAMPING;
      const fy = (wantY - dots.oy[i]) * SPRING - dots.vy[i] * DAMPING;
      dots.vx[i] += fx * dt;
      dots.vy[i] += fy * dt;
      dots.ox[i] += dots.vx[i] * dt;
      dots.oy[i] += dots.vy[i] * dt;
      dots.swell[i] += (wantSwell - dots.swell[i]) * ease;
      const swell = dots.swell[i];
      px += dots.ox[i];
      py += dots.oy[i];

      let r = dots.big[i]
        ? rBig * (0.84 + 0.26 * band + 0.3 * swell)
        : rSmall * (0.75 + 0.85 * band * band) + (rBig * 0.92 - rSmall) * swell;
      const life = (age - dots.born[i]) / 0.55;
      if (life < 1) {
        if (life <= 0) continue;
        r *= easeOutBack(life);
      }
      ctx.moveTo(px + r, py);
      ctx.arc(px, py, r, 0, TAU);
    }
    ctx.fill();
    ctx.globalAlpha = 1;

    if (!motion && !moving && !sparking && !ripples.length && age > 2.6) return;
    state.raf = requestAnimationFrame(frame);
  }

  function sleep() {
    cancelAnimationFrame(state.raf);
    state.raf = 0;
  }

  function wake() {
    if (document.hidden || state.paused || state.raf) return;
    state.last = performance.now();
    state.raf = requestAnimationFrame(frame);
  }

  const onPointerMove = (event) => {
    const x = event.clientX - state.left;
    const y = event.clientY - state.top;
    if (state.targetX < -9000) { state.pointerX = x; state.pointerY = y; }
    state.targetX = x;
    state.targetY = y;
    state.inside = x >= 0 && y >= 0 && x < state.w && y < state.h;
    wake();
  };
  const onPointerDown = (event) => {
    if (!state.motion || event.target !== canvas && !event.target.closest?.('.desktop')) return;
    if (event.target.closest?.('.window, .dock, .menubar, .panel')) return;
    ripples.push({ x: event.clientX - state.left, y: event.clientY - state.top, at: performance.now() });
    if (ripples.length > 4) ripples.shift();
    wake();
  };
  const onPointerLeave = () => { state.inside = false; };
  const onVisibility = () => (document.hidden ? sleep() : wake());
  const resizeObserver = new ResizeObserver(measure);
  resizeObserver.observe(canvas);
  window.addEventListener('pointermove', onPointerMove, { passive: true });
  window.addEventListener('pointerdown', onPointerDown, { passive: true });
  document.documentElement.addEventListener('pointerleave', onPointerLeave);
  window.addEventListener('blur', onPointerLeave);
  document.addEventListener('visibilitychange', onVisibility);

  if (reducedMotion) {
    state.bornAt = -1e6;
    dots.born.fill(0);
  }
  measure();

  return {
    geometry,
    setSpread(value) { state.spread = Math.min(1.15, Math.max(-0.12, value)); wake(); },
    setInk(color) { state.ink = color; wake(); },
    setDim(alpha) { state.dim = alpha; wake(); },
    setMotion(on) { state.motion = on && !reducedMotion ? 1 : 0; wake(); },
    setCenterY(fraction) { state.centerY = fraction; measure(); },
    /** Stops drawing while something opaque covers the whole wallpaper; each `reason` lifts on its own. */
    setPaused(reason, on) {
      if (on) pauses.add(reason); else pauses.delete(reason);
      state.paused = pauses.size > 0;
      if (state.paused) sleep(); else wake();
    },
    /** Start the dots' arrival again from now, for when something has been covering them. `pace` above 1 brings them in faster. */
    reveal(pace = 1) { if (!reducedMotion) { state.bornAt = performance.now(); state.revealPace = pace; wake(); } },
    spark() {
      if (!state.motion) return;
      state.sparkAt = performance.now();
      wake();
    },
    onLayout(fn) { listeners.layout.add(fn); fn(geometry()); return () => listeners.layout.delete(fn); },
    onGapGlow(fn) { listeners.glow.add(fn); return () => listeners.glow.delete(fn); },
    destroy() {
      sleep();
      resizeObserver.disconnect();
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerdown', onPointerDown);
      document.documentElement.removeEventListener('pointerleave', onPointerLeave);
      window.removeEventListener('blur', onPointerLeave);
      document.removeEventListener('visibilitychange', onVisibility);
    },
  };
}
