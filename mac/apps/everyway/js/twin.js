import {
  boxGeometry,
  createMesh,
  createProgram,
  cylinderGeometry,
  drawMesh,
  mat4,
  pointAt,
  polylineLength,
  resample,
  sphereGeometry,
  srgbToLinear,
  tubeGeometry,
  updateMesh,
  vec3,
} from "./gl.js";
import { loadParts } from "./glb.js";
import {
  BOX_CENTER,
  BOX_SIZE,
  CONTROLLER,
  EDGE_POINTS,
  LED_GREEN,
  LED_RED,
  NODES,
  RAMP_AXIS,
  RAMP_HALF_WIDTH,
  RAMP_NORMAL,
  SAND_Y,
  SENSOR,
  TRACK_LENGTH,
  poseOnRamp,
  routePoints,
} from "./layout.js";
import { SPAN_MM, seeded } from "./session.js";
import {
  BEAM_FS,
  BEAM_VS,
  DEPTH_FS,
  DEPTH_VS,
  MESH_FS,
  MESH_VS,
  POINTS_FS,
  POINTS_VS,
  ROUTE_FS,
  ROUTE_VS,
  SHADOW_SIZE,
  SPRITE_FS,
  SPRITE_VS,
} from "./shaders.js";

const HARDWARE = /^(?:breadboard(?:-holes)?|controller|usb-port|wire-\d+|led-(?:green|red)(?:-pole)?|sensor-bracket)$/;
const GROUND = new Set(["backing-board", "sand", "ocean", "shore-band"]);
const PROGRESS_MIN = 0.12;
const PROGRESS_MAX = 0.86;
const WALK_SPEED = 1.15;
const MORPH_MS = 900;

function hexSrgb(hex) {
  const n = parseInt(hex.slice(1), 16);
  return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
}

function samplePointCloud(parts, total) {
  const random = seeded(0x5ea51de);
  const triangles = [];
  let area = 0;
  for (const part of parts) {
    const { positions: p, indices } = part;
    for (let i = 0; i < indices.length; i += 3) {
      const a = indices[i] * 3, b = indices[i + 1] * 3, c = indices[i + 2] * 3;
      const ab = [p[b] - p[a], p[b + 1] - p[a + 1], p[b + 2] - p[a + 2]];
      const ac = [p[c] - p[a], p[c + 1] - p[a + 1], p[c + 2] - p[a + 2]];
      const weight = vec3.len(vec3.cross(ab, ac)) / 2 * (GROUND.has(part.name) ? 0.08 : 1);
      if (weight <= 0) continue;
      area += weight;
      triangles.push({ part, a, b, c, cumulative: area });
    }
  }
  const positions = new Float32Array(total * 3);
  const colors = new Float32Array(total * 3);
  for (let i = 0; i < total; i += 1) {
    const target = random() * area;
    let lo = 0, hi = triangles.length - 1;
    while (lo < hi) {
      const mid = (lo + hi) >> 1;
      if (triangles[mid].cumulative < target) lo = mid + 1;
      else hi = mid;
    }
    const { part, a, b, c } = triangles[lo];
    let u = random(), v = random();
    if (u + v > 1) { u = 1 - u; v = 1 - v; }
    const p = part.positions;
    for (let k = 0; k < 3; k += 1) positions[i * 3 + k] = p[a + k] + (p[b + k] - p[a + k]) * u + (p[c + k] - p[a + k]) * v;
    const color = part.name === "ramp" ? [-1, -1, -1] : part.color;
    colors.set(color, i * 3);
  }
  return { positions, colors };
}

function wirePath(part) {
  const bins = Array.from({ length: 12 }, () => ({ sum: [0, 0, 0], n: 0 }));
  const p = part.positions;
  for (let i = 0; i < p.length; i += 3) {
    const t = (p[i] - part.min[0]) / (part.max[0] - part.min[0] || 1);
    const bin = bins[Math.min(11, Math.floor(t * 12))];
    bin.sum[0] += p[i]; bin.sum[1] += p[i + 1]; bin.sum[2] += p[i + 2];
    bin.n += 1;
  }
  return bins.filter((bin) => bin.n).map((bin) => vec3.scale(bin.sum, 1 / bin.n));
}

const easeInOut = (t) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));

export async function createTwin({ canvas, session, reducedMotion, onUserAction }) {
  const gl = canvas.getContext("webgl2", { antialias: true, alpha: true, premultipliedAlpha: true });
  if (!gl) throw new Error("WebGL2 is not available in this browser.");
  const parts = await loadParts(new URL("../seaside-market.glb", import.meta.url));

  const programs = {
    mesh: createProgram(gl, MESH_VS, MESH_FS),
    depth: createProgram(gl, DEPTH_VS, DEPTH_FS),
    route: createProgram(gl, ROUTE_VS, ROUTE_FS),
    beam: createProgram(gl, BEAM_VS, BEAM_FS),
    sprite: createProgram(gl, SPRITE_VS, SPRITE_FS),
    points: createProgram(gl, POINTS_VS, POINTS_FS),
  };

  const partMeshes = parts.map((part) => ({
    part,
    mesh: createMesh(gl, { 0: { data: part.positions, size: 3 } }, part.indices),
    color: part.color,
    ground: GROUND.has(part.name),
  }));
  const partByName = Object.fromEntries(partMeshes.map((item) => [item.part.name, item]));
  const cube = createMesh(gl, { 0: { data: boxGeometry().positions, size: 3 } }, boxGeometry().indices);
  const cylinder = (() => { const g = cylinderGeometry(24); return createMesh(gl, { 0: { data: g.positions, size: 3 } }, g.indices); })();
  const sphere = (() => { const g = sphereGeometry(); return createMesh(gl, { 0: { data: g.positions, size: 3 } }, g.indices); })();
  const quad = createMesh(gl, { 0: { data: new Float32Array([-1, -1, 1, -1, 1, 1, -1, -1, 1, 1, -1, 1]), size: 2 } });
  const cone = (() => {
    const segments = 28;
    const p = [0, 0, 0];
    const idx = [];
    for (let i = 0; i <= segments; i += 1) {
      const a = (i / segments) * Math.PI * 2;
      p.push(Math.cos(a), Math.sin(a), 1);
    }
    for (let i = 0; i < segments; i += 1) idx.push(0, i + 1, i + 2);
    return createMesh(gl, { 0: { data: new Float32Array(p), size: 3 } }, new Uint16Array(idx));
  })();
  const cloudData = samplePointCloud(parts.filter((part) => !HARDWARE.test(part.name)), 9000);
  const cloud = createMesh(gl, { 0: { data: cloudData.positions, size: 3 }, 1: { data: cloudData.colors, size: 3 } });

  const guides = Object.entries(EDGE_POINTS).map(([edgeId, points]) => {
    const g = tubeGeometry(points.map((p) => [p[0], p[1] + 0.07, p[2]]), 0.045, 6);
    return { edgeId, mesh: createMesh(gl, { 0: { data: g.positions, size: 3 }, 1: { data: g.along, size: 1 } }, g.indices) };
  });
  const ribbon = { mesh: null, glow: null, points: [], from: [], to: [], morphStart: -Infinity, built: null };
  const wire = wirePath(partByName["wire-1"].part);

  const shadowTexture = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, shadowTexture);
  gl.texStorage2D(gl.TEXTURE_2D, 1, gl.DEPTH_COMPONENT24, SHADOW_SIZE, SHADOW_SIZE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_FUNC, gl.LEQUAL);
  const shadowFbo = gl.createFramebuffer();
  gl.bindFramebuffer(gl.FRAMEBUFFER, shadowFbo);
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, shadowTexture, 0);
  gl.drawBuffers([gl.NONE]);
  gl.readBuffer(gl.NONE);
  gl.bindFramebuffer(gl.FRAMEBUFFER, null);

  const lightDir = vec3.norm([7, 11, 5]);
  const fillDir = vec3.norm([-6, 4, -4]);
  const sceneCenter = [0.1, -1.4, -0.6];
  const lightViewProj = mat4.multiply(
    mat4.ortho(-10.5, 10.5, -10.5, 10.5, 1, 60),
    mat4.lookAt(vec3.add(sceneCenter, vec3.scale(lightDir, 28)), sceneCenter, [0, 1, 0]),
  );
  const sky = srgbToLinear("#d5ecff");
  const ground = srgbToLinear("#3d342c");

  const HOME = { target: [0.6, -1.35, -0.1], theta: 0.52, phi: 0.98, radius: 16 };
  const camera = { target: [...HOME.target], theta: HOME.theta, phi: HOME.phi, radius: HOME.radius, vTheta: 0, vPhi: 0 };
  let intro = reducedMotion ? null : { start: performance.now(), from: { theta: -0.35, phi: 0.62, radius: 26, target: [0.2, -1.2, -1.2] } };
  let view = mat4.identity();
  let proj = mat4.identity();
  let viewProj = mat4.identity();
  let eye = [0, 0, 0];
  let width = 1;
  let height = 1;
  let insets = { top: 0, bottom: 0 };

  const resize = () => {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    width = Math.max(1, canvas.clientWidth);
    height = Math.max(1, canvas.clientHeight);
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
  };
  new ResizeObserver(resize).observe(canvas);

  // Fit the scene into the band between the overlays: widen the fov for a narrow
  // canvas or a short band, then shift the image to the band's center.
  const updateCamera = () => {
    const aspect = width / height;
    const band = Math.max(0.3, (height - insets.top - insets.bottom) / height);
    const fov = 2 * Math.atan(Math.max(Math.tan((25 * Math.PI) / 180), 0.48 / aspect, 0.33 / band));
    const { target, theta, phi, radius } = camera;
    eye = [
      target[0] + radius * Math.sin(phi) * Math.sin(theta),
      target[1] + radius * Math.cos(phi),
      target[2] + radius * Math.sin(phi) * Math.cos(theta),
    ];
    view = mat4.lookAt(eye, target);
    proj = mat4.perspective(fov, aspect, 0.1, 200);
    proj[9] = -(insets.bottom - insets.top) / height;
    viewProj = mat4.multiply(proj, view);
  };

  const REST = [4.75, 3.15];
  const box = {
    mode: "rest",
    rest: [...REST],
    progress: 0.5,
    shown: 0.5,
    held: null,
    flight: null,
    model: mat4.identity(),
    frame: mat4.identity(),
  };
  const traveler = { edgeIds: [], pendingEdgeIds: null, points: [], length: 1, dist: 0, scale: 0, state: "in", pauseUntil: 0, pendingPoints: null, model: mat4.identity() };
  let mode = "access";
  let rampRed = 0;
  let wirePulse = -1;
  let time = 0;
  let lastFrame = performance.now();
  let lastBoxTarget;
  let viewMoved = false;

  const routeOf = () => session.state.route?.edgeIds ?? [];

  const setRibbonTarget = (edgeIds, instant) => {
    const target = resample(routePoints(edgeIds).map((p) => [p[0], p[1] + 0.08, p[2]]), 72);
    ribbon.from = ribbon.points.length ? ribbon.points : target;
    ribbon.to = target;
    ribbon.morphStart = instant || reducedMotion ? -Infinity : performance.now();
    if (instant || reducedMotion) ribbon.points = target;
  };

  const setTravelerRoute = (edgeIds, initial) => {
    const points = routePoints(edgeIds);
    if (initial) {
      traveler.edgeIds = edgeIds;
      traveler.points = points;
      traveler.length = polylineLength(points);
      traveler.dist = reducedMotion ? traveler.length * 0.18 : 0;
      return;
    }
    const firstLeg = polylineLength(EDGE_POINTS["edge-start-plaza"]);
    if (traveler.state !== "out" && traveler.dist < firstLeg - 0.05 && edgeIds[0] === "edge-start-plaza") {
      traveler.edgeIds = edgeIds;
      traveler.points = points;
      traveler.length = polylineLength(points);
    } else {
      traveler.pendingPoints = points;
      traveler.pendingEdgeIds = edgeIds;
      traveler.state = "out";
    }
  };

  session.subscribe((event) => {
    if ((event.type === "route" && event.changed) || event.type === "boot") {
      setRibbonTarget(routeOf(), event.type === "boot");
      setTravelerRoute(routeOf(), event.type === "boot");
    }
    if (event.type === "pipeline" && event.stage === 0) wirePulse = performance.now();
  });

  const rayAt = (clientX, clientY) => {
    const rect = canvas.getBoundingClientRect();
    const x = ((clientX - rect.left) / rect.width) * 2 - 1;
    const y = -(((clientY - rect.top) / rect.height) * 2 - 1);
    const inv = mat4.invert(viewProj);
    const near = mat4.transform(inv, [x, y, -1]);
    const far = mat4.transform(inv, [x, y, 1]);
    return { origin: near.slice(0, 3), dir: vec3.norm(vec3.sub(far.slice(0, 3), near.slice(0, 3))) };
  };

  const hitPlane = (ray, point, normal) => {
    const denom = vec3.dot(ray.dir, normal);
    if (Math.abs(denom) < 1e-5) return null;
    const t = vec3.dot(vec3.sub(point, ray.origin), normal) / denom;
    return t > 0 ? vec3.add(ray.origin, vec3.scale(ray.dir, t)) : null;
  };

  const hitRamp = (ray, margin = 0) => {
    const hit = hitPlane(ray, SENSOR, RAMP_NORMAL);
    if (!hit) return null;
    const progress = vec3.dot(vec3.sub(hit, SENSOR), RAMP_AXIS) / TRACK_LENGTH;
    if (Math.abs(hit[0] - SENSOR[0]) > RAMP_HALF_WIDTH + margin || progress < -0.1 - margin || progress > 1.05 + margin * 0.5) return null;
    return clamp(progress, PROGRESS_MIN, PROGRESS_MAX);
  };

  const hitBox = (ray) => {
    const inv = mat4.invert(box.frame);
    const o = mat4.transform(inv, ray.origin);
    const d = vec3.sub(mat4.transform(inv, vec3.add(ray.origin, ray.dir)), o);
    const half = BOX_SIZE.map((s) => s / 2 + 0.14);
    let tmin = -Infinity, tmax = Infinity;
    for (let k = 0; k < 3; k += 1) {
      if (Math.abs(d[k]) < 1e-8) {
        if (o[k] < -half[k] || o[k] > half[k]) return false;
        continue;
      }
      let t1 = (-half[k] - o[k]) / d[k], t2 = (half[k] - o[k]) / d[k];
      if (t1 > t2) [t1, t2] = [t2, t1];
      tmin = Math.max(tmin, t1);
      tmax = Math.min(tmax, t2);
    }
    return tmax >= Math.max(tmin, 0);
  };

  const sandPoint = (ray) => {
    const hit = hitPlane(ray, [0, SAND_Y, 0], [0, 1, 0]);
    if (!hit) return null;
    return [clamp(hit[0], -5.8, 6.1), clamp(hit[2], 1.0, 5.7)];
  };

  const fly = (toMode, toValue) => {
    box.flight = { start: performance.now(), duration: reducedMotion ? 1 : 650, fromFrame: box.frame, toMode, toValue };
    box.mode = "flying";
    box.held = null;
  };

  const api = {
    setInsets(top, bottom) {
      insets = { top, bottom };
    },
    get viewMoved() {
      return viewMoved;
    },
    travelerStep() {
      if (traveler.pendingPoints) return null;
      if (traveler.state === "arrived" || (traveler.state === "out" && traveler.dist >= traveler.length - 0.01)) return traveler.edgeIds.length;
      let total = 0;
      for (let i = 0; i < traveler.edgeIds.length; i += 1) {
        total += polylineLength(EDGE_POINTS[traveler.edgeIds[i]]);
        if (traveler.dist < total - 0.02) return i;
      }
      return traveler.edgeIds.length;
    },
    get boxOnRamp() {
      return box.mode === "ramp" || (box.mode === "held" && box.held?.progress != null) || (box.mode === "flying" && box.flight?.toMode === "ramp");
    },
    placeBox(progress = 0.5) {
      fly("ramp", clamp(progress, PROGRESS_MIN, PROGRESS_MAX));
    },
    removeBox() {
      fly("rest", [...REST]);
    },
    toggleBox() {
      onUserAction?.();
      if (api.boxOnRamp) api.removeBox();
      else api.placeBox(0.5);
    },
    setMode(next) {
      mode = next;
    },
    resetView() {
      viewMoved = false;
      camera.vTheta = 0;
      camera.vPhi = 0;
      intro = reducedMotion ? null : { start: performance.now(), duration: 700, from: { theta: camera.theta, phi: camera.phi, radius: camera.radius, target: [...camera.target] } };
      if (reducedMotion) Object.assign(camera, { target: [...HOME.target], theta: HOME.theta, phi: HOME.phi, radius: HOME.radius });
    },
    orbit(dTheta, dPhi, zoom = 1) {
      intro = null;
      viewMoved = true;
      camera.theta += dTheta;
      camera.phi = clamp(camera.phi + dPhi, 0.18, Math.PI / 2.05);
      camera.radius = clamp(camera.radius * zoom, 4.5, 34);
    },
    frame,
  };

  const pointers = new Map();
  let gesture = null;
  const userAction = () => onUserAction?.();

  canvas.addEventListener("contextmenu", (event) => event.preventDefault());
  canvas.addEventListener("pointerdown", (event) => {
    canvas.setPointerCapture(event.pointerId);
    pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
    intro = null;
    userAction();
    if (pointers.size === 2) {
      if (gesture?.kind === "box") releaseBox();
      const [a, b] = [...pointers.values()];
      gesture = { kind: "pinch", dist: Math.hypot(a.x - b.x, a.y - b.y), mid: [(a.x + b.x) / 2, (a.y + b.y) / 2] };
      return;
    }
    if (pointers.size > 2) return;
    const ray = rayAt(event.clientX, event.clientY);
    const start = { x: event.clientX, y: event.clientY, t: performance.now() };
    if (box.mode !== "flying" && hitBox(ray)) {
      gesture = { kind: "box", start, moved: false };
      canvas.style.cursor = "grabbing";
      return;
    }
    const pan = event.button === 2 || event.shiftKey || event.ctrlKey || event.metaKey;
    gesture = { kind: pan ? "pan" : "orbit", start, last: [event.clientX, event.clientY], moved: false, rampTap: hitRamp(ray) };
  });

  canvas.addEventListener("pointermove", (event) => {
    if (!pointers.has(event.pointerId)) {
      hover(event);
      return;
    }
    pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
    if (!gesture) return;
    if (gesture.kind === "pinch" && pointers.size >= 2) {
      const [a, b] = [...pointers.values()];
      const dist = Math.hypot(a.x - b.x, a.y - b.y);
      const mid = [(a.x + b.x) / 2, (a.y + b.y) / 2];
      camera.radius = clamp(camera.radius * (gesture.dist / Math.max(dist, 1)), 4.5, 34);
      panBy(mid[0] - gesture.mid[0], mid[1] - gesture.mid[1]);
      gesture.dist = dist;
      gesture.mid = mid;
      return;
    }
    const dx = event.clientX - gesture.start.x;
    const dy = event.clientY - gesture.start.y;
    if (Math.hypot(dx, dy) > 5) gesture.moved = true;
    if (gesture.kind === "box") {
      if (!gesture.moved) return;
      const ray = rayAt(event.clientX, event.clientY);
      const progress = hitRamp(ray, 0.45);
      if (progress !== null) box.held = { progress, sand: null };
      else box.held = { progress: null, sand: sandPoint(ray) ?? box.held?.sand ?? box.rest };
      box.mode = "held";
      return;
    }
    const mx = event.clientX - gesture.last[0];
    const my = event.clientY - gesture.last[1];
    gesture.last = [event.clientX, event.clientY];
    if (gesture.kind === "orbit") {
      camera.vTheta = (-mx / height) * 3.2;
      camera.vPhi = (-my / height) * 2.6;
      api.orbit(camera.vTheta, camera.vPhi);
    } else {
      panBy(mx, my);
    }
  });

  const releaseBox = () => {
    if (box.mode !== "held") return;
    if (box.held?.progress != null) {
      box.progress = box.held.progress;
      box.mode = "ramp";
    } else {
      box.rest = box.held?.sand ?? box.rest;
      box.mode = "rest";
    }
    box.held = null;
  };

  const endPointer = (event) => {
    if (!pointers.has(event.pointerId)) return;
    pointers.delete(event.pointerId);
    if (gesture?.kind === "pinch") {
      if (pointers.size === 0) gesture = null;
      return;
    }
    if (!gesture) return;
    if (gesture.kind === "box") {
      canvas.style.cursor = "grab";
      if (!gesture.moved) api.toggleBox();
      else releaseBox();
    } else if (!gesture.moved && gesture.rampTap !== null && gesture.kind === "orbit") {
      if (box.mode === "ramp") box.progress = gesture.rampTap;
      else fly("ramp", gesture.rampTap);
    }
    gesture = null;
  };
  canvas.addEventListener("pointerup", endPointer);
  canvas.addEventListener("pointercancel", endPointer);

  canvas.addEventListener("wheel", (event) => {
    event.preventDefault();
    intro = null;
    userAction();
    camera.radius = clamp(camera.radius * Math.exp(event.deltaY * (event.deltaMode ? 0.05 : 0.0012)), 4.5, 34);
    viewMoved = true;
  }, { passive: false });

  canvas.addEventListener("keydown", (event) => {
    const step = 0.08;
    const keys = {
      ArrowLeft: () => api.orbit(step, 0),
      ArrowRight: () => api.orbit(-step, 0),
      ArrowUp: () => api.orbit(0, -step),
      ArrowDown: () => api.orbit(0, step),
      "+": () => api.orbit(0, 0, 0.9),
      "=": () => api.orbit(0, 0, 0.9),
      "-": () => api.orbit(0, 0, 1.1),
      " ": () => api.toggleBox(),
      Enter: () => api.toggleBox(),
    };
    if (!keys[event.key]) return;
    event.preventDefault();
    userAction();
    keys[event.key]();
  });

  function hover(event) {
    if (event.pointerType !== "mouse") return;
    const ray = rayAt(event.clientX, event.clientY);
    canvas.style.cursor = hitBox(ray) ? "grab" : hitRamp(ray) !== null ? "pointer" : "";
  }

  function panBy(dx, dy) {
    intro = null;
    viewMoved = true;
    const scale = (camera.radius * 0.9) / height;
    const right = [Math.cos(camera.theta), 0, -Math.sin(camera.theta)];
    const forward = [Math.sin(camera.theta), 0, Math.cos(camera.theta)];
    camera.target = vec3.add(camera.target, vec3.add(vec3.scale(right, -dx * scale), vec3.scale(forward, -dy * scale)));
    camera.target[0] = clamp(camera.target[0], -6, 6);
    camera.target[2] = clamp(camera.target[2], -6, 6);
  }

  function updateBox(now, dt) {
    const measured = session.state.distanceMm;
    let frame;
    if (box.mode === "flying") {
      const f = box.flight;
      const t = clamp((now - f.start) / f.duration, 0, 1);
      const e = easeInOut(t);
      const end = f.toMode === "ramp" ? rampFrame(f.toValue) : sandFrame(f.toValue, 0);
      const from = f.fromFrame;
      frame = new Float32Array(end);
      for (let i = 0; i < 12; i += 1) frame[i] = from[i] + (end[i] - from[i]) * e;
      for (let i = 12; i < 15; i += 1) frame[i] = from[i] + (end[i] - from[i]) * e;
      frame[13] += Math.sin(Math.PI * t) * 1.3;
      if (t >= 1) {
        box.mode = f.toMode;
        if (f.toMode === "ramp") {
          box.progress = f.toValue;
          box.shown = f.toValue;
        } else box.rest = f.toValue;
        box.flight = null;
      }
    } else if (box.mode === "ramp" || (box.mode === "held" && box.held.progress !== null)) {
      const commanded = box.mode === "ramp" ? box.progress : box.held.progress;
      const fromSensor = measured <= SPAN_MM + 0.5 ? measured / SPAN_MM : commanded;
      const follow = reducedMotion ? 1 : 1 - Math.exp(-dt / 0.06);
      box.shown += (clamp(fromSensor, 0, 1) - box.shown) * follow;
      frame = rampFrame(box.shown);
    } else if (box.mode === "held") {
      frame = sandFrame(box.held.sand, 0.28);
    } else {
      frame = sandFrame(box.rest, 0);
    }
    box.frame = frame;
    const target = api.boxOnRamp && box.mode !== "flying" ? (box.mode === "ramp" ? box.progress : box.held.progress) : null;
    if (target !== lastBoxTarget) {
      session.setTarget(target);
      lastBoxTarget = target;
    }
  }

  function rampFrame(progress) {
    const pose = poseOnRamp(progress);
    const base = mat4.compose(pose.position, pose.yaw, pose.pitch);
    return mat4.multiply(base, mat4.compose(BOX_CENTER));
  }

  function sandFrame(xz, lift) {
    return mat4.compose([xz[0], SAND_Y + BOX_SIZE[1] / 2 + lift, xz[1] + 0.0], Math.PI, 0);
  }

  function updateTraveler(now, dt) {
    if (traveler.points.length < 2) return;
    if (reducedMotion) {
      traveler.scale = 1;
      if (traveler.pendingPoints) {
        traveler.points = traveler.pendingPoints;
        traveler.edgeIds = traveler.pendingEdgeIds;
        traveler.length = polylineLength(traveler.points);
        traveler.pendingPoints = null;
        traveler.dist = traveler.length * 0.18;
        traveler.state = "walk";
      }
    } else if (traveler.state === "out") {
      traveler.scale = Math.max(0, traveler.scale - dt / 0.3);
      if (traveler.scale === 0) {
        if (traveler.pendingPoints) {
          traveler.points = traveler.pendingPoints;
          traveler.edgeIds = traveler.pendingEdgeIds;
          traveler.length = polylineLength(traveler.points);
          traveler.pendingPoints = null;
        }
        traveler.dist = 0;
        traveler.state = "in";
      }
    } else if (traveler.state === "in") {
      traveler.scale = Math.min(1, traveler.scale + dt / 0.35);
      if (traveler.scale === 1) traveler.state = "walk";
    } else if (traveler.state === "walk") {
      traveler.dist += WALK_SPEED * dt;
      if (traveler.dist >= traveler.length) {
        traveler.dist = traveler.length;
        traveler.state = "arrived";
        traveler.pauseUntil = now + 1100;
      }
    } else if (traveler.state === "arrived" && now > traveler.pauseUntil) {
      traveler.state = "out";
    }
    if (traveler.state === "in" || traveler.state === "out" || traveler.state === "arrived") traveler.dist = Math.min(traveler.dist, traveler.length);
  }

  function travelerParts() {
    const { point, tangent } = pointAt(traveler.points, traveler.dist);
    const heading = Math.atan2(tangent[0], tangent[2]);
    const walking = traveler.state === "walk" && !reducedMotion;
    const phase = traveler.dist * 5.2;
    const swing = walking ? Math.sin(phase) * 0.55 : 0;
    const bob = walking ? Math.abs(Math.sin(phase)) * 0.025 : 0;
    const s = 1.05 * traveler.scale;
    const root = mat4.compose([point[0], point[1] + bob, point[2]], heading, 0, [s, s, s]);
    const part = (offset, size, color, pivot = null, angle = 0, mesh = cube) => {
      let local;
      if (pivot) local = mat4.multiply(mat4.compose(pivot, 0, angle), mat4.compose(vec3.sub(offset, pivot), 0, 0, size));
      else local = mat4.compose(offset, 0, 0, size);
      return { mesh, model: mat4.multiply(root, local), color };
    };
    const legs = "#39424e";
    const torso = "#2f7d5b";
    return [
      part([-0.105, 0.21, 0], [0.19, 0.42, 0.22], legs, [-0.105, 0.42, 0], swing),
      part([0.105, 0.21, 0], [0.19, 0.42, 0.22], legs, [0.105, 0.42, 0], -swing),
      part([0, 0.455, 0], [0.42, 0.07, 0.23], "#2b313a"),
      part([0, 0.68, 0], [0.44, 0.38, 0.24], torso),
      part([-0.29, 0.69, 0], [0.12, 0.34, 0.14], torso, [-0.29, 0.84, 0], -swing * 0.8),
      part([0.29, 0.69, 0], [0.12, 0.34, 0.14], torso, [0.29, 0.84, 0], swing * 0.8),
      part([0, 1.0, 0], [0.28, 0.25, 0.28], "#f2cd37", null, 0, cylinder),
      part([0, 1.15, 0], [0.31, 0.09, 0.31], "#2a2522", null, 0, cylinder),
    ];
  }

  function updateRibbon(now) {
    if (!ribbon.to.length) return;
    const t = clamp((now - ribbon.morphStart) / MORPH_MS, 0, 1);
    if (t < 1 || ribbon.built !== ribbon.to) {
      const e = easeInOut(t);
      ribbon.points = t >= 1 ? ribbon.to : ribbon.to.map((p, i) => vec3.lerp(ribbon.from[i] ?? p, p, e));
      ribbon.built = t >= 1 ? ribbon.to : null;
      const core = tubeGeometry(ribbon.points, 0.085, 10);
      const glow = tubeGeometry(ribbon.points, 0.2, 10);
      if (!ribbon.mesh) {
        ribbon.mesh = createMesh(gl, { 0: { data: core.positions, size: 3 }, 1: { data: core.along, size: 1 } }, core.indices, true);
        ribbon.glow = createMesh(gl, { 0: { data: glow.positions, size: 3 }, 1: { data: glow.along, size: 1 } }, glow.indices, true);
      } else {
        updateMesh(gl, ribbon.mesh, { 0: { data: core.positions }, 1: { data: core.along } }, core.indices);
        updateMesh(gl, ribbon.glow, { 0: { data: glow.positions }, 1: { data: glow.along } }, glow.indices);
      }
    }
  }

  const setMeshUniforms = (u, color, { opacity = 1, emissive = [0, 0, 0], unlit = 0 } = {}) => {
    gl.uniform3fv(u.uColor, color);
    gl.uniform1f(u.uOpacity, opacity);
    gl.uniform3fv(u.uEmissive, emissive);
    gl.uniform1f(u.uUnlit, unlit);
  };

  function frame(now) {
    const dt = Math.min(0.05, (now - lastFrame) / 1000);
    lastFrame = now;
    if (!reducedMotion) time += dt;

    if (intro) {
      const duration = intro.duration ?? 1700;
      const t = clamp((now - intro.start) / duration, 0, 1);
      const e = easeInOut(t);
      const f = intro.from;
      camera.theta = f.theta + (HOME.theta - f.theta) * e;
      camera.phi = f.phi + (HOME.phi - f.phi) * e;
      camera.radius = f.radius + (HOME.radius - f.radius) * e;
      camera.target = vec3.lerp(f.target, HOME.target, e);
      if (t >= 1) intro = null;
    } else if (!gesture || gesture.kind !== "orbit") {
      if (Math.abs(camera.vTheta) + Math.abs(camera.vPhi) > 1e-4 && !reducedMotion) {
        api.orbit(camera.vTheta, camera.vPhi);
        camera.vTheta *= 0.9;
        camera.vPhi *= 0.9;
      }
    }
    updateCamera();
    updateBox(now, dt);
    updateTraveler(now, dt);
    updateRibbon(reducedMotion ? Infinity : now);

    const world = session.state.world;
    const blocked = world.northRamp === "blocked";
    rampRed += ((blocked ? 1 : 0) - rampRed) * (reducedMotion ? 1 : 1 - Math.exp(-dt / 0.12));
    const sensorBlocked = session.state.beacon.manualOverride || session.state.beacon.sensorState === "blocked";

    const travelerVisible = traveler.scale > 0.01 && mode !== "perception";
    const people = travelerVisible ? travelerParts() : [];
    const boxModel = mat4.multiply(box.frame, mat4.compose([0, 0, 0], 0, 0, BOX_SIZE));

    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, null);
    gl.bindFramebuffer(gl.FRAMEBUFFER, shadowFbo);
    gl.viewport(0, 0, SHADOW_SIZE, SHADOW_SIZE);
    gl.enable(gl.DEPTH_TEST);
    gl.disable(gl.BLEND);
    gl.clear(gl.DEPTH_BUFFER_BIT);
    gl.enable(gl.POLYGON_OFFSET_FILL);
    gl.polygonOffset(2, 4);
    gl.useProgram(programs.depth.program);
    gl.uniformMatrix4fv(programs.depth.uniforms.uLightViewProj, false, lightViewProj);
    const identity = mat4.identity();
    if (mode !== "perception") {
      for (const item of partMeshes) {
        if (item.ground) continue;
        gl.uniformMatrix4fv(programs.depth.uniforms.uModel, false, identity);
        drawMesh(gl, item.mesh);
      }
      gl.uniformMatrix4fv(programs.depth.uniforms.uModel, false, boxModel);
      drawMesh(gl, cube);
      for (const p of people) {
        gl.uniformMatrix4fv(programs.depth.uniforms.uModel, false, p.model);
        drawMesh(gl, p.mesh);
      }
    }
    gl.disable(gl.POLYGON_OFFSET_FILL);

    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.disable(gl.CULL_FACE);

    const m = programs.mesh;
    gl.useProgram(m.program);
    gl.uniformMatrix4fv(m.uniforms.uViewProj, false, viewProj);
    gl.uniformMatrix4fv(m.uniforms.uLightViewProj, false, lightViewProj);
    gl.uniform3fv(m.uniforms.uCamPos, eye);
    gl.uniform3fv(m.uniforms.uLightDir, lightDir);
    gl.uniform3fv(m.uniforms.uFillDir, fillDir);
    gl.uniform3fv(m.uniforms.uSky, sky);
    gl.uniform3fv(m.uniforms.uGround, ground);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, shadowTexture);
    gl.uniform1i(m.uniforms.uShadow, 0);

    if (mode !== "perception") {
      for (const item of partMeshes) {
        gl.uniformMatrix4fv(m.uniforms.uModel, false, identity);
        let emissive = [0, 0, 0];
        let color = item.color;
        if (item.part.name === "led-green") {
          color = sensorBlocked ? [0.05, 0.16, 0.07] : item.color;
          emissive = sensorBlocked ? [0, 0, 0] : [0.15, 0.9, 0.3];
        }
        if (item.part.name === "led-red") {
          color = sensorBlocked ? item.color : [0.16, 0.04, 0.03];
          emissive = sensorBlocked ? [1.0, 0.18, 0.1] : [0, 0, 0];
        }
        setMeshUniforms(m.uniforms, color, { emissive });
        drawMesh(gl, item.mesh);
      }
    }

    gl.uniformMatrix4fv(m.uniforms.uModel, false, boxModel);
    setMeshUniforms(m.uniforms, srgbToLinear("#d29758"));
    drawMesh(gl, cube);
    for (const tape of [[[0, BOX_SIZE[1] / 2 + 0.006, 0], [0.12, 0.012, BOX_SIZE[2] + 0.004]], [[0, 0, BOX_SIZE[2] / 2 + 0.006], [0.13, BOX_SIZE[1] + 0.004, 0.012]], [[0, 0, -BOX_SIZE[2] / 2 - 0.006], [0.13, BOX_SIZE[1] + 0.004, 0.012]]]) {
      gl.uniformMatrix4fv(m.uniforms.uModel, false, mat4.multiply(box.frame, mat4.compose(tape[0], 0, 0, tape[1])));
      setMeshUniforms(m.uniforms, srgbToLinear("#9c703f"));
      drawMesh(gl, cube);
    }
    for (const p of people) {
      gl.uniformMatrix4fv(m.uniforms.uModel, false, p.model);
      setMeshUniforms(m.uniforms, srgbToLinear(p.color));
      drawMesh(gl, p.mesh);
    }
    if (mode === "access") {
      for (const [nodeId, node] of Object.entries(NODES)) {
        if (nodeId !== "node-start" && nodeId !== "node-market") continue;
        gl.uniformMatrix4fv(m.uniforms.uModel, false, mat4.compose([node.position[0], node.position[1] + 0.1, node.position[2]], 0, 0, [node.radius * 2, node.radius * 2, node.radius * 2]));
        setMeshUniforms(m.uniforms, srgbToLinear(node.color), { emissive: vec3.scale(srgbToLinear(node.color), 0.25) });
        drawMesh(gl, sphere);
      }
    }

    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);

    if (rampRed > 0.01 && mode !== "perception") {
      gl.depthFunc(gl.LEQUAL);
      gl.enable(gl.POLYGON_OFFSET_FILL);
      gl.polygonOffset(-1, -2);
      gl.uniformMatrix4fv(m.uniforms.uModel, false, identity);
      setMeshUniforms(m.uniforms, hexSrgb("#ff3b30"), { opacity: 0.62 * rampRed, unlit: 1 });
      drawMesh(gl, partByName.ramp.mesh);
      gl.disable(gl.POLYGON_OFFSET_FILL);
      gl.depthFunc(gl.LESS);
    }

    if (mode === "perception") {
      gl.disable(gl.BLEND);
      const pp = programs.points;
      gl.useProgram(pp.program);
      gl.uniformMatrix4fv(pp.uniforms.uViewProj, false, viewProj);
      gl.uniform1f(pp.uniforms.uPointScale, (canvas.height / height) * 30);
      gl.uniform3fv(pp.uniforms.uRampTint, [1, 0.22, 0.16]);
      gl.uniform1f(pp.uniforms.uRampOn, rampRed);
      drawMesh(gl, cloud, gl.POINTS);
      gl.enable(gl.BLEND);
    }

    if (mode === "access") {
      const r = programs.route;
      gl.useProgram(r.program);
      gl.uniformMatrix4fv(r.uniforms.uViewProj, false, viewProj);
      gl.uniform3fv(r.uniforms.uCamPos, eye);
      gl.uniform1f(r.uniforms.uTime, time);
      gl.depthMask(false);
      for (const guide of guides) {
        const red = guide.edgeId === "edge-north-ramp" ? rampRed : 0;
        gl.uniform3fv(r.uniforms.uColor, vec3.lerp(hexSrgb("#efe6d6"), hexSrgb("#e85d4c"), red));
        gl.uniform1f(r.uniforms.uOpacity, 0.4 + red * 0.55);
        gl.uniform1f(r.uniforms.uFlow, 0);
        drawMesh(gl, guide.mesh);
      }
      if (ribbon.mesh) {
        gl.uniform3fv(r.uniforms.uColor, hexSrgb("#ffe28a"));
        gl.uniform1f(r.uniforms.uOpacity, 0.22);
        gl.uniform1f(r.uniforms.uFlow, 0);
        drawMesh(gl, ribbon.glow);
        gl.depthMask(true);
        gl.uniform1f(r.uniforms.uOpacity, 1);
        gl.uniform1f(r.uniforms.uFlow, reducedMotion ? 0 : 1);
        drawMesh(gl, ribbon.mesh);
      }
      gl.depthMask(true);
    }

    gl.blendFunc(gl.ONE, gl.ONE);
    gl.depthMask(false);
    const beamColor = sensorBlocked ? hexSrgb("#ff5a4a") : hexSrgb("#62e3c8");
    const measured = session.state.distanceMm;
    const beamLength = Math.min((measured / SPAN_MM) * TRACK_LENGTH, TRACK_LENGTH * 1.08);
    const beamOrigin = [SENSOR[0], SENSOR[1] + 0.2, SENSOR[2] + 0.04];
    const yaw = Math.atan2(RAMP_AXIS[0], RAMP_AXIS[2]);
    const pitch = -Math.atan2(RAMP_AXIS[1], Math.hypot(RAMP_AXIS[0], RAMP_AXIS[2]));
    const spread = Math.tan((13.5 * Math.PI) / 180) * beamLength * 0.55;
    const b = programs.beam;
    gl.useProgram(b.program);
    gl.uniformMatrix4fv(b.uniforms.uViewProj, false, viewProj);
    gl.uniformMatrix4fv(b.uniforms.uModel, false, mat4.compose(beamOrigin, yaw, pitch, [spread, spread * 0.45, beamLength]));
    gl.uniform3fv(b.uniforms.uColor, beamColor);
    gl.uniform1f(b.uniforms.uTime, time);
    gl.uniform1f(b.uniforms.uIntensity, mode === "perception" ? 0.6 : 1);
    drawMesh(gl, cone);

    const s = programs.sprite;
    gl.useProgram(s.program);
    gl.uniformMatrix4fv(s.uniforms.uViewProj, false, viewProj);
    gl.uniformMatrix4fv(s.uniforms.uView, false, view);
    const sprite = (center, size, color, intensity) => {
      gl.uniform3fv(s.uniforms.uCenter, center);
      gl.uniform1f(s.uniforms.uSize, size);
      gl.uniform3fv(s.uniforms.uColor, color);
      gl.uniform1f(s.uniforms.uIntensity, intensity);
      drawMesh(gl, quad);
    };
    const flicker = reducedMotion ? 1 : 0.85 + 0.15 * Math.sin(time * 9);
    const hit = vec3.add(beamOrigin, vec3.scale(RAMP_AXIS, beamLength));
    sprite(hit, 0.42, beamColor, 0.55 * flicker);
    sprite(beamOrigin, 0.3, beamColor, 0.5);
    sprite(sensorBlocked ? LED_RED : LED_GREEN, 0.75, sensorBlocked ? [1, 0.25, 0.15] : [0.25, 1, 0.45], 0.75 * flicker);
    if (wirePulse > 0 && !reducedMotion) {
      const t = (now - wirePulse) / 380;
      if (t <= 1) {
        const along = pointAt(wire, polylineLength(wire) * t).point;
        sprite(along, 0.55, beamColor, 1.1);
      } else if (t <= 1.8) {
        sprite(CONTROLLER, 0.9, beamColor, 1.2 * (1 - (t - 1) / 0.8));
      }
    }
    gl.depthMask(true);
    gl.disable(gl.BLEND);
  }

  resize();
  updateCamera();
  if (session.state.route) {
    setRibbonTarget(routeOf(), true);
    setTravelerRoute(routeOf(), true);
  }
  return api;
}
