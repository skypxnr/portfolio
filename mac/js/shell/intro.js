import { STROKE } from './signature-art.js';

/**
 * The first thing a visitor sees: the T of the signature, written in ink on
 * paper. The letter itself, its stem and loop, is centred on the screen and
 * sized to the screen's shorter side, so it reads the same on a phone, a
 * tablet or a wide monitor. Its last move is the long line that underlines the
 * name, and that line is free to run off the edge.
 *
 * The camera is turning from the first mark. One continuous turn carries the
 * page from the angle the T was signed at to where its underline stands
 * straight up the screen: under way as the stem goes down, quickest as the
 * pen leaves along the line, settling as the line comes upright. The push-in
 * starts with the first mark too, barely at first, holding the letter in the
 * middle while it is written, then swinging onto the line and gathering pace.
 * The line never stops: it runs on ahead, out of frame, and widens until its
 * ink is the whole screen. Behind the ink is the desktop's own background, so
 * the lock screen simply arrives. From first paint to the lock screen is
 * about two seconds.
 *
 * Resolves when the screen is all ink. A click or a key skips to that point.
 */
const INK_WIDTH = 7;          // stroke width, in the art's units (the whole signature is 1000 wide)
const WRITE = 920;            // ms the pen takes over the stroke
const LEAD = 120;             // ms of blank paper before the pen lands
const RIDE = 1800;            // ms from the pen landing to the ink filling the screen
const PUSH = 3;               // how the zoom gathers pace: it only ever accelerates, and this high it stays a gentle
                              // push (about one and a third times) until the letter is whole
const LETTER_TALL = 0.3;      // the letter's height as a share of the screen's height...
const LETTER_WIDE = 0.5;      // ...unless that would make it wider than this share of the screen's width

const xs = STROKE.p.filter((_, i) => i % 2 === 0);
const ys = STROKE.p.filter((_, i) => i % 2 === 1);
const count = xs.length;
const written = WRITE;

// The underline: walk back from the end of the stroke while it still heads the way it ends.
const heading = (i) => Math.atan2(ys[Math.min(count - 1, i + 4)] - ys[Math.max(0, i - 4)], xs[Math.min(count - 1, i + 4)] - xs[Math.max(0, i - 4)]);
const away = heading(count - 5);
let lineFrom = count - 5;
while (lineFrom > 0 && Math.abs(Math.atan2(Math.sin(heading(lineFrom) - away), Math.cos(heading(lineFrom) - away))) < 0.5) lineFrom -= 1;
const aim = Math.round(lineFrom + (count - 1 - lineFrom) * 0.34);     // the point on the line the camera closes on
// the letter: everything before the underline. Its box is what gets centred and sized.
const letter = { x0: Math.min(...xs.slice(0, lineFrom)), x1: Math.max(...xs.slice(0, lineFrom)), y0: Math.min(...ys.slice(0, lineFrom)), y1: Math.max(...ys.slice(0, lineFrom)) };
const along = heading(aim);                                            // which way the line runs there
/** How far along the stroke the pen is at `elapsed` ms: a fractional point index, or past the end. */
function reached(elapsed) {
  if (elapsed <= 0) return 0;
  if (elapsed >= written) return count - 1;
  const share = elapsed / written;      // STROKE.t is the share of the writing time at which the pen reaches each point
  let lo = 0;
  let hi = count - 1;
  while (hi - lo > 1) { const mid = (lo + hi) >> 1; if (STROKE.t[mid] <= share) lo = mid; else hi = mid; }
  return lo + (share - STROKE.t[lo]) / Math.max(1e-9, STROKE.t[hi] - STROKE.t[lo]);
}
// After the stroke ends the pen keeps its direction and the speed it finished at (art units per ms).
const before = reached(written - 12);
const exit = {
  x: Math.cos(away),
  y: Math.sin(away),
  speed: Math.hypot(xs[count - 1] - (xs[Math.floor(before)] + (xs[Math.ceil(before)] - xs[Math.floor(before)]) * (before % 1)), ys[count - 1] - (ys[Math.floor(before)] + (ys[Math.ceil(before)] - ys[Math.floor(before)]) * (before % 1))) / 12,
};
const total = LEAD + RIDE;

/** The turn, 0 to 1 across the whole intro. Moving from the first frame, quickest in the middle, settling at the end. */
const spin = (v) => 0.25 * v + 0.75 * ((1 - Math.cos(Math.PI * v)) / 2);
const TURN = -Math.PI / 2 - along;                                    // in the end the line runs straight up the screen
const turnAt = (ms) => TURN * spin(Math.min(1, Math.max(0, ms / total)));
const letterDone = LEAD + written * STROKE.t[lineFrom];               // when the pen leaves the letter for the line

// The letter turns while it is written, so it is sized to fit at every angle it passes through.
const letterMid = { x: (letter.x0 + letter.x1) / 2, y: (letter.y0 + letter.y1) / 2 };
const extent = { w: 0, h: 0 };
for (let k = 0; k <= 12; k += 1) {
  const a = turnAt((letterDone * k) / 12);
  let x0 = Infinity; let x1 = -Infinity; let y0 = Infinity; let y1 = -Infinity;
  for (let i = 0; i < lineFrom; i += 1) {
    const dx = xs[i] - letterMid.x; const dy = ys[i] - letterMid.y;
    const rx = dx * Math.cos(a) - dy * Math.sin(a); const ry = dx * Math.sin(a) + dy * Math.cos(a);
    x0 = Math.min(x0, rx); x1 = Math.max(x1, rx); y0 = Math.min(y0, ry); y1 = Math.max(y1, ry);
  }
  extent.w = Math.max(extent.w, x1 - x0); extent.h = Math.max(extent.h, y1 - y0);
}

/** Where the middle of the turned letter sits, relative to the point it turns about (art units, turned frame). */
function letterOffset(a) {
  let x0 = Infinity; let x1 = -Infinity; let y0 = Infinity; let y1 = -Infinity;
  for (let i = 0; i < lineFrom; i += 1) {
    const dx = xs[i] - letterMid.x; const dy = ys[i] - letterMid.y;
    const rx = dx * Math.cos(a) - dy * Math.sin(a); const ry = dx * Math.sin(a) + dy * Math.cos(a);
    x0 = Math.min(x0, rx); x1 = Math.max(x1, rx); y0 = Math.min(y0, ry); y1 = Math.max(y1, ry);
  }
  return { x: (x0 + x1) / 2, y: (y0 + y1) / 2 };
}

/** Exposed for the browser checks: when the letter is whole, and when the intro ends. */
export const INTRO_TIMING = { letterDone, total };

export function playIntro(host, { paper, ink }) {
  const canvas = document.createElement('canvas');
  canvas.className = 'intro';
  canvas.setAttribute('aria-hidden', 'true');
  host.append(canvas);
  const ctx = canvas.getContext('2d');
  let width = 0;
  let height = 0;
  const fit = () => {
    const ratio = Math.min(2, window.devicePixelRatio || 1);
    width = window.innerWidth; height = window.innerHeight;
    canvas.width = Math.round(width * ratio); canvas.height = Math.round(height * ratio);
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
  };
  fit();
  window.addEventListener('resize', fit);

  return new Promise((resolve) => {
    let began = 0;
    let raf = 0;
    let skipped = false;
    const finish = () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('resize', fit);
      window.removeEventListener('keydown', skip, true);
      canvas.removeEventListener('pointerdown', skip);
      resolve(() => canvas.remove());
    };
    function skip(event) {
      if (skipped) return;
      skipped = true;
      event?.preventDefault?.();
      event?.stopPropagation?.();
      const now = performance.now();
      began = now - Math.max(now - began, LEAD + RIDE * 0.6);    // straight to the last of the ride
    }
    window.addEventListener('keydown', skip, true);
    canvas.addEventListener('pointerdown', skip);

    function frame(now) {
      if (!began) began = now;
      const ms = now - began;
      // at rest the letter sits in the middle of the screen, sized to whichever side is shorter
      const unit = Math.min((height * LETTER_TALL) / extent.h, (width * LETTER_WIDE) / extent.w, 0.66);
      const midX = width / 2;
      const midY = height * 0.47;
      const left = midX - ((letter.x0 + letter.x1) / 2) * unit;
      const top = midY - ((letter.y0 + letter.y1) / 2) * unit;
      const ink_ = Math.max(INK_WIDTH * unit, 1.6);
      const aimX = left + xs[aim] * unit;
      const aimY = top + ys[aim] * unit;

      // camera: 0 as the pen lands, 1 when the ink is the whole screen
      const u = Math.min(1, Math.max(0, (ms - LEAD) / RIDE));
      const reach = Math.hypot(width, height) / 2;
      const scale = Math.exp(Math.log((reach / (ink_ / 2)) * 1.03) * u ** PUSH);
      const turn = turnAt(ms);
      // what the camera holds in the middle of the screen: the letter at first, then, as the pen leaves
      // along the line, the point on the line it is closing on
      const ease = (v) => v * v * (3 - 2 * v);
      const onto = ease(Math.min(1, Math.max(0, (ms - (letterDone - 35)) / 520)));
      const holdX = midX + (aimX - midX) * onto;
      const holdY = midY + (aimY - midY) * onto;
      const restY = midY + (height / 2 - midY) * onto;
      // while the letter is the focus, keep the middle of the turned letter, not the point it turns about, centred
      const off = letterOffset(turn);
      const keep = unit * scale * (1 - onto);

      ctx.fillStyle = paper;
      ctx.fillRect(0, 0, width, height);
      ctx.save();
      ctx.translate(midX - off.x * keep, restY - off.y * keep);
      ctx.rotate(turn);
      ctx.scale(scale, scale);
      ctx.translate(-holdX, -holdY);
      ctx.strokeStyle = ink;
      ctx.lineWidth = ink_;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      const elapsed = ms - LEAD;
      const at = reached(elapsed);
      if (at > 0) {
        const whole = Math.floor(at);
        ctx.beginPath();
        ctx.moveTo(left + xs[0] * unit, top + ys[0] * unit);
        for (let i = 1; i <= whole; i += 1) ctx.lineTo(left + xs[i] * unit, top + ys[i] * unit);
        if (whole < count - 1) {
          const f = at - whole;
          ctx.lineTo(left + (xs[whole] + (xs[whole + 1] - xs[whole]) * f) * unit, top + (ys[whole] + (ys[whole + 1] - ys[whole]) * f) * unit);
        } else {
          // past the end of the stroke: the line runs on, straight, at the speed it left with
          const run = exit.speed * (elapsed - written);
          ctx.lineTo(left + (xs[count - 1] + exit.x * run) * unit, top + (ys[count - 1] + exit.y * run) * unit);
        }
        ctx.stroke();
      }
      ctx.restore();

      // done when the ink reaches every corner
      if (ms >= total || (scale * ink_) / 2 >= reach * 1.005) {
        ctx.fillStyle = ink;
        ctx.fillRect(0, 0, width, height);
        finish();
        return;
      }
      raf = requestAnimationFrame(frame);
    }
    raf = requestAnimationFrame(frame);
  });
}
