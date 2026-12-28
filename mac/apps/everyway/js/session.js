import {
  MONITORED_EDGE,
  PROFILES,
  beaconBlocked,
  computeRoute,
  createBeacon,
  filterDistance,
  sameRoute,
} from "./world.js";

// Simulated VL53L1X on the North Ramp. The firmware ranges every 25 ms.
const SAMPLE_INTERVAL_MS = 25;
export const SPAN_MM = 85.6;
const EMPTY_RAMP_MM = 114;
const HISTORY = 240;

// Pacing for the visible hand-offs (bridge → Conduit → Atlas → Enigma → clients).
const HOP_MS = 260;

function gaussian(random) {
  const u = 1 - random();
  const v = random();
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
}

export function seeded(seed) {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * One browser-local stand-in for the demo backend. Physical truth (where the box
 * sits) goes in through setTarget(). Everything downstream is derived: noisy
 * readings, the firmware filter, the world revision, and the route.
 */
export function createSession() {
  const random = seeded(0x5ea51de);
  const listeners = new Set();
  const state = {
    targetMm: null,
    distanceMm: EMPTY_RAMP_MM,
    history: new Float32Array(HISTORY).fill(EMPTY_RAMP_MM),
    historyHead: 0,
    beacon: createBeacon(),
    world: { revision: 0, northRamp: "unknown", freshness: "missing" },
    profileId: "step-free",
    route: null,
    previousRoute: null,
    routeCause: null,
    sequence: 0,
    log: [],
    pipeline: { stage: -1, startedAt: 0, kind: null },
  };
  const jobs = [];
  let lastSample = 0;
  let clock = 0;

  const emit = (event) => {
    for (const listener of listeners) listener(event, state);
  };

  const pushLog = (entry) => {
    state.log.push({ id: state.log.length + 1, at: clock, ...entry });
    if (state.log.length > 60) state.log.shift();
  };

  const obstructions = () => ({ [MONITORED_EDGE]: state.world.northRamp });

  const recompute = (cause) => {
    const next = computeRoute(obstructions(), PROFILES[state.profileId]);
    if (sameRoute(next, state.route)) return false;
    state.previousRoute = state.route;
    state.route = next;
    state.routeCause = cause;
    state.sequence += 1;
    pushLog({ kind: "route", sequence: state.sequence, type: "route.updated", revision: state.world.revision, route: next });
    return true;
  };

  const pipeline = (stage, kind) => {
    state.pipeline = { stage, startedAt: clock, kind };
    emit({ type: "pipeline", stage, kind });
  };

  const schedule = (delay, run) => jobs.push({ at: clock + delay, run });

  const publishBeacon = (blocked, reason) => {
    const label = blocked ? "BLOCKED" : "OPEN";
    pushLog({ kind: "device", type: "serial", text: `STATE: ${label}${state.beacon.manualOverride ? " - MANUAL OVERRIDE" : ""}`, reason });
    pipeline(0, blocked ? "blocked" : "clear");
    emit({ type: "beacon" });
    schedule(HOP_MS, () => {
      pushLog({ kind: "conduit", type: "obstruction.distance", text: `beacon-north-ramp · ${Math.round(state.distanceMm)} mm accepted` });
      pipeline(1, blocked ? "blocked" : "clear");
    });
    schedule(HOP_MS * 2, () => {
      const nextState = beaconBlocked(state.beacon) ? "blocked" : "clear";
      if (nextState === state.world.northRamp) return;
      state.world = { revision: state.world.revision + 1, northRamp: nextState, freshness: "fresh" };
      state.sequence += 1;
      pushLog({ kind: "world", sequence: state.sequence, type: "world.state.updated", revision: state.world.revision, northRamp: nextState });
      pipeline(2, nextState);
      emit({ type: "world" });
    });
    schedule(HOP_MS * 3, () => {
      const changed = recompute("venue");
      pipeline(3, state.world.northRamp);
      emit({ type: "route", cause: "venue", changed });
    });
    schedule(HOP_MS * 4, () => pipeline(4, state.world.northRamp));
  };

  const sample = () => {
    const truth = state.targetMm ?? EMPTY_RAMP_MM;
    const reading = Math.max(0, Math.round(truth + gaussian(random) * (state.targetMm === null ? 1.1 : 0.9)));
    state.distanceMm = reading;
    state.history[state.historyHead] = reading;
    state.historyHead = (state.historyHead + 1) % HISTORY;
    const wasBlocked = beaconBlocked(state.beacon);
    state.beacon = filterDistance(state.beacon, reading);
    if (beaconBlocked(state.beacon) !== wasBlocked) publishBeacon(!wasBlocked, "sensor");
  };

  return {
    state,
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    start(now) {
      clock = now;
      lastSample = now;
      pushLog({ kind: "boot", type: "connected", text: "Live operator view connected" });
      pushLog({ kind: "device", type: "serial", text: "EveryWay Beacon ready" });
      sample();
      const northRamp = beaconBlocked(state.beacon) ? "blocked" : "clear";
      pushLog({ kind: "device", type: "serial", text: `STATE: ${northRamp === "blocked" ? "BLOCKED" : "OPEN"}` });
      state.world = { revision: 1, northRamp, freshness: "fresh" };
      state.sequence += 1;
      pushLog({ kind: "world", sequence: state.sequence, type: "world.state.updated", revision: 1, northRamp });
      recompute("boot");
      emit({ type: "boot" });
    },
    tick(now) {
      clock = now;
      if (now - lastSample > 1000) lastSample = now - SAMPLE_INTERVAL_MS;
      while (now - lastSample >= SAMPLE_INTERVAL_MS) {
        lastSample += SAMPLE_INTERVAL_MS;
        sample();
      }
      jobs.sort((a, b) => a.at - b.at);
      while (jobs.length && jobs[0].at <= now) jobs.shift().run();
    },
    /** progress 0 = face at the sensor (ramp top), 1 = ramp foot; null = nothing on the ramp. */
    setTarget(progress) {
      state.targetMm = progress === null ? null : progress * SPAN_MM;
    },
    setProfile(profileId) {
      if (!PROFILES[profileId] || profileId === state.profileId) return;
      state.profileId = profileId;
      state.sequence += 1;
      pushLog({ kind: "profile", sequence: state.sequence, type: "profile.applied", text: `Profile → ${PROFILES[profileId].label}` });
      const changed = recompute("profile");
      pipeline(3, state.world.northRamp);
      schedule(HOP_MS, () => pipeline(4, state.world.northRamp));
      emit({ type: "route", cause: "profile", changed });
    },
    toggleOverride() {
      const wasBlocked = beaconBlocked(state.beacon);
      state.beacon = { ...state.beacon, manualOverride: !state.beacon.manualOverride };
      emit({ type: "beacon" });
      if (beaconBlocked(state.beacon) !== wasBlocked) publishBeacon(!wasBlocked, "override");
      else pushLog({ kind: "device", type: "serial", text: `STATE: ${wasBlocked ? "BLOCKED" : "OPEN"}${state.beacon.manualOverride ? " - MANUAL OVERRIDE" : ""}` });
    },
    historyInOrder() {
      const out = new Float32Array(HISTORY);
      for (let i = 0; i < HISTORY; i += 1) out[i] = state.history[(state.historyHead + i) % HISTORY];
      return out;
    },
  };
}
