import { h } from '../core/util.js';
import { settings } from '../core/settings.js';

/*
 * Browser adaptation of Caelestia Shell's BlobInvertedRect, BlobRect and
 * circular smooth union from plugin/src/Caelestia/Blobs/shaders/blob.frag.
 * Upstream: https://github.com/caelestia-dots/shell (GPL-3.0, see assets/caelestia/COPYING).
 */
const fragment = `#version 300 es
precision highp float;
uniform vec2 viewport;
uniform vec2 pixelScale;
uniform vec4 opening;
uniform vec4 drawers[8];
uniform int count;
uniform vec4 surface;
out vec4 color;

float sdRoundedBox(vec2 p, vec2 center, vec2 halfSize, float radius) {
    vec2 d = abs(p - center) - halfSize + vec2(radius);
    return length(max(d, vec2(0.0))) + min(max(d.x, d.y), 0.0) - radius;
}

float smin(float a, float b, float k) {
    return max(k, min(a, b)) - length(max(vec2(k) - vec2(a, b), vec2(0.0)));
}

float shape(vec2 p, vec4 rect, float r) {
    vec2 halfSize = rect.zw * 0.5;
    return sdRoundedBox(p, rect.xy + halfSize, halfSize, min(r, min(halfSize.x, halfSize.y)));
}

void main() {
    vec2 p = vec2(gl_FragCoord.x * pixelScale.x, viewport.y - gl_FragCoord.y * pixelScale.y);
    float frame = -shape(p, opening, 25.0);
    float field = frame;
    for (int i = 0; i < 8; ++i) {
        if (i == count) break;
        field = smin(field, shape(p, drawers[i], 25.0), 20.0);
    }
    float aa = max(fwidth(field), 0.65);
    if (field > 8.0) discard;
    float fill = 1.0 - smoothstep(-aa, aa, field);
    float shadow = 0.38 * (1.0 - smoothstep(0.0, 8.0, field));
    float opacity = mix(surface.a, 1.0, 1.0 - smoothstep(-0.5, 1.0, frame));
    color = vec4(surface.rgb * fill * opacity, mix(shadow, opacity, fill));
}`;

const vertex = `#version 300 es
void main() {
    const vec2 points[3] = vec2[](vec2(-1.0, -1.0), vec2(3.0, -1.0), vec2(-1.0, 3.0));
    gl_Position = vec4(points[gl_VertexID], 0.0, 1.0);
}`;

function createProgram(gl) {
  const program = gl.createProgram();
  for (const [type, source] of [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, fragment]]) {
    const shader = gl.createShader(type);
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) return null;
    gl.attachShader(program, shader);
    gl.deleteShader(shader);
  }
  gl.linkProgram(program);
  return gl.getProgramParameter(program, gl.LINK_STATUS) ? program : null;
}

export function initFrame(host) {
  const canvas = h('canvas', { class: 'shell-frame', 'aria-hidden': 'true' });
  let gl;
  try { gl = canvas.getContext('webgl2', { antialias: false, powerPreference: 'low-power' }); }
  catch { return; }
  const program = gl && createProgram(gl);
  if (!program) return;
  host.prepend(canvas);
  gl.useProgram(program);
  const uniforms = Object.fromEntries(['viewport', 'pixelScale', 'opening', 'drawers', 'count', 'surface']
    .map((name) => [name, gl.getUniformLocation(program, name)]));
  const drawerRects = new Float32Array(32);
  let animationFrame = 0;
  let drawUntil = 0;
  let frameColor;

  function draw(now) {
    animationFrame = 0;
    const width = host.clientWidth;
    const height = host.clientHeight;
    if (!width || !height || gl.isContextLost()) return;
    const density = Math.min(window.devicePixelRatio, 1.5);
    const pixelWidth = Math.round(width * density);
    const pixelHeight = Math.round(height * density);
    if (canvas.width !== pixelWidth || canvas.height !== pixelHeight) {
      canvas.width = pixelWidth;
      canvas.height = pixelHeight;
      gl.viewport(0, 0, pixelWidth, pixelHeight);
    }

    const screen = host.querySelector('.desktop').getBoundingClientRect();
    const drawers = [...host.querySelectorAll('[data-frame-drawer]')].filter((drawer) => !drawer.hidden);
    let count = 0;
    for (const drawer of drawers) {
      const box = drawer.getBoundingClientRect();
      if (!box.width || !box.height || count >= 8) continue;
      const edge = drawer.dataset.frameDrawer;
      const left = edge === 'left' ? screen.x - 24 : box.left;
      const top = edge === 'top' || edge === 'top-right' ? Math.min(box.top, screen.y - 24) : box.top;
      const right = edge === 'right' || edge === 'top-right' ? screen.right + 24 : box.right;
      const bottom = edge === 'bottom' ? Math.max(box.bottom, screen.bottom + 24) : box.bottom;
      drawerRects.set([left, top, right - left, bottom - top], count++ * 4);
    }
    gl.uniform2f(uniforms.viewport, width, height);
    gl.uniform2f(uniforms.pixelScale, width / pixelWidth, height / pixelHeight);
    gl.uniform4f(uniforms.opening, screen.x, screen.y, screen.width, screen.height);
    gl.uniform4fv(uniforms.drawers, drawerRects);
    gl.uniform1i(uniforms.count, count);
    gl.uniform4f(uniforms.surface, ...frameColor, 0.9 + settings.get().glass * 0.1);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    if (now < drawUntil) animationFrame = requestAnimationFrame(draw);
  }

  function redraw(duration = 0) {
    drawUntil = Math.max(drawUntil, performance.now() + duration);
    if (!animationFrame) animationFrame = requestAnimationFrame(draw);
  }

  function updateColor() {
    frameColor = getComputedStyle(document.documentElement).getPropertyValue('--shell-rgb')
      .trim().split(/\s+/).map((part) => Number(part) / 255);
    redraw();
  }

  const resize = new ResizeObserver(() => redraw());
  resize.observe(host);
  new MutationObserver((entries) => {
    if (!entries.some(({ target }) => target === host || target.matches?.('[data-frame-drawer]'))) return;
    for (const drawer of host.querySelectorAll('[data-frame-drawer]')) resize.observe(drawer);
    redraw(420);
  }).observe(host, { childList: true, subtree: true, attributeFilter: ['hidden'] });
  for (const type of ['animationstart', 'transitionrun']) {
    host.addEventListener(type, (event) => {
      if (event.target.matches?.('[data-frame-drawer], .spotlight-scrim')) {
        redraw(event.target.classList.contains('rail-popout') ? 530 : 420);
      }
    });
  }
  canvas.addEventListener('webglcontextlost', () => host.classList.remove('has-shell-frame'));
  settings.subscribe(updateColor);
  updateColor();
  host.classList.add('has-shell-frame');
}
