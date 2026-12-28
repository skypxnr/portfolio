// Seaside Market domain, ported from the EveryWay sources:
// graph metrics from conduit/contracts/fixtures/valid/venue-seaside-market-v1.json,
// routing rules from enigma/src/compute-route.ts, beacon filter from
// everyway/firmware/EverywayFastBeacon/EverywayFastBeacon.ino.

export const ORIGIN = "node-start";
export const DESTINATION = "node-market";
export const MONITORED_EDGE = "edge-north-ramp";

export const EDGES = [
  { edgeId: "edge-start-plaza", from: "node-start", to: "node-plaza", distanceM: 10, timeSec: 10, stairs: false, widthM: 2.0, monitored: false, label: "Plaza approach" },
  { edgeId: "edge-north-ramp", from: "node-plaza", to: "node-north", distanceM: 12, timeSec: 14, stairs: false, widthM: 1.4, monitored: true, label: "North Ramp" },
  { edgeId: "edge-north-market", from: "node-north", to: "node-market", distanceM: 18, timeSec: 18, stairs: false, widthM: 1.6, monitored: false, label: "North to market" },
  { edgeId: "edge-east-path", from: "node-plaza", to: "node-east", distanceM: 25, timeSec: 25, stairs: false, widthM: 1.8, monitored: false, label: "East Path" },
  { edgeId: "edge-east-market", from: "node-east", to: "node-market", distanceM: 35, timeSec: 35, stairs: false, widthM: 1.8, monitored: false, label: "East to market" },
  { edgeId: "edge-stair-shortcut", from: "node-plaza", to: "node-market", distanceM: 16, timeSec: 16, stairs: true, widthM: 1.4, monitored: false, label: "Stair shortcut" },
];

export const EDGE_BY_ID = Object.fromEntries(EDGES.map((edge) => [edge.edgeId, edge]));

export const PROFILES = {
  standard: { id: "standard", label: "Standard", summary: "Fastest comfortable path, stairs allowed when shorter.", avoidStairs: false, minWidthM: null },
  "step-free": { id: "step-free", label: "Step-Free", summary: "Avoid stairs and take a step-free path.", avoidStairs: true, minWidthM: null },
  "carrying-equipment": { id: "carrying-equipment", label: "Carrying Equipment", summary: "Step-free with a 1.52 m passing width for bulky equipment.", avoidStairs: true, minWidthM: 1.525 },
};

export const EDGE_INSTRUCTION = {
  "edge-start-plaza": "Walk toward the central plaza",
  "edge-north-ramp": "Continue on the North Ramp",
  "edge-north-market": "Follow the path to the market",
  "edge-east-path": "Take the East Path around the ramp",
  "edge-east-market": "Continue along the east walkway to the market",
  "edge-stair-shortcut": "Use the stair shortcut to the market",
};

export const EXCLUSION_TEXT = {
  stairs: "A passage with stairs does not meet your step-free requirement.",
  width: "A passage is narrower than your confirmed minimum width.",
  "obstruction-blocked": "A monitored passage is currently blocked.",
  "monitored-unknown": "A monitored passage has no confirmed obstruction state.",
};

const EXCLUSION_PRIORITY = ["obstruction-blocked", "stairs", "width", "monitored-unknown"];
const HARD_REASONS = new Set(["obstruction-blocked", "stairs", "width"]);

function rejectionReasons(edge, obstruction, profile) {
  const reasons = [];
  if (obstruction === "blocked") reasons.push("obstruction-blocked");
  if (profile.avoidStairs && edge.stairs) reasons.push("stairs");
  if (profile.minWidthM !== null && edge.widthM < profile.minWidthM) reasons.push("width");
  if (edge.monitored && obstruction === "unknown") reasons.push("monitored-unknown");
  return reasons;
}

function compareCandidates(a, b) {
  if (a.time !== b.time) return a.time - b.time;
  if (a.distance !== b.distance) return a.distance - b.distance;
  return a.edgeIds.join("|") < b.edgeIds.join("|") ? -1 : 1;
}

function shortestPath(edges) {
  const start = { node: ORIGIN, time: 0, distance: 0, edgeIds: [], nodeIds: [ORIGIN] };
  const best = new Map([[ORIGIN, start]]);
  const queue = [start];
  while (queue.length) {
    queue.sort(compareCandidates);
    const current = queue.shift();
    if (best.get(current.node) !== current) continue;
    for (const edge of edges) {
      if (edge.from !== current.node) continue;
      const next = {
        node: edge.to,
        time: current.time + edge.timeSec,
        distance: current.distance + edge.distanceM,
        edgeIds: [...current.edgeIds, edge.edgeId],
        nodeIds: [...current.nodeIds, edge.to],
      };
      const known = best.get(edge.to);
      if (known && compareCandidates(next, known) >= 0) continue;
      best.set(edge.to, next);
      queue.push(next);
    }
  }
  return best.get(DESTINATION) ?? null;
}

/** obstructions: { [edgeId]: "clear" | "blocked" | "unknown" } for monitored edges. */
export function computeRoute(obstructions, profile) {
  const classified = EDGES.map((edge) => {
    const reasons = rejectionReasons(edge, obstructions[edge.edgeId], profile);
    const primary = EXCLUSION_PRIORITY.find((reason) => reasons.includes(reason)) ?? null;
    const kind = primary === null ? "pass" : reasons.some((reason) => HARD_REASONS.has(reason)) ? "hard" : "unknown";
    return { edge, primary, kind };
  });
  const exclusions = classified
    .filter((item) => item.kind !== "pass")
    .map((item) => ({ edgeId: item.edge.edgeId, reason: item.primary }))
    .sort((a, b) => (a.edgeId < b.edgeId ? -1 : 1));
  const found = shortestPath(classified.filter((item) => item.kind === "pass").map((item) => item.edge));
  if (!found) {
    const unknownReachable = shortestPath(classified.filter((item) => item.kind !== "hard").map((item) => item.edge));
    return { status: unknownReachable ? "needs_verification" : "no_route", edgeIds: [], nodeIds: [], distanceM: null, estimatedTimeSec: null, exclusions };
  }
  return { status: "ok", edgeIds: found.edgeIds, nodeIds: found.nodeIds, distanceM: found.distance, estimatedTimeSec: found.time, exclusions };
}

export function routeLabel(edgeIds) {
  if (!edgeIds || edgeIds.length === 0) return "No route";
  if (edgeIds.includes("edge-east-path")) return "East Path";
  if (edgeIds.includes("edge-north-ramp")) return "North Ramp";
  if (edgeIds.includes("edge-stair-shortcut")) return "Stair shortcut";
  return edgeIds.join(" ");
}

export function sameRoute(a, b) {
  return Boolean(a && b) && a.status === b.status && a.edgeIds.join("|") === b.edgeIds.join("|");
}

// Firmware filter: strict below 90 mm blocks, strict above 110 mm opens,
// three consistent readings commit, and exact thresholds keep the prior state.
export const BLOCKED_BELOW_MM = 90;
export const OPEN_ABOVE_MM = 110;
const FILTER_READINGS = 3;

export function createBeacon() {
  return { sensorState: "open", candidateState: "open", candidateRun: 0, manualOverride: false };
}

function classifyDistance(beacon, distanceMm) {
  if (distanceMm < 0) return "open";
  if (beacon.sensorState === "blocked" && distanceMm > OPEN_ABOVE_MM) return "open";
  if (beacon.sensorState === "open" && distanceMm < BLOCKED_BELOW_MM) return "blocked";
  return beacon.sensorState;
}

export function filterDistance(beacon, distanceMm) {
  const next = classifyDistance(beacon, distanceMm);
  if (next === beacon.sensorState) return { ...beacon, candidateState: beacon.sensorState, candidateRun: 0 };
  const run = next !== beacon.candidateState ? 1 : Math.min(beacon.candidateRun + 1, FILTER_READINGS);
  if (run >= FILTER_READINGS) return { ...beacon, sensorState: next, candidateState: next, candidateRun: 0 };
  return { ...beacon, candidateState: next, candidateRun: run };
}

export function beaconBlocked(beacon) {
  return beacon.manualOverride || beacon.sensorState === "blocked";
}

/** Conduit's single-action counterfactual: what clearing North Ramp alone would change. */
export function clearRampCounterfactual(obstructions, profile, route) {
  if (obstructions[MONITORED_EDGE] === "clear") {
    return { headline: "North Ramp is already clear. No clearing action is needed.", savedTimeSec: null };
  }
  const hypothetical = computeRoute({ ...obstructions, [MONITORED_EDGE]: "clear" }, profile);
  if (hypothetical.status === "no_route") {
    return { headline: "Clearing North Ramp alone would not provide a route that meets the selected travel needs.", savedTimeSec: null };
  }
  const saved = route?.estimatedTimeSec != null && hypothetical.estimatedTimeSec != null ? route.estimatedTimeSec - hypothetical.estimatedTimeSec : null;
  const benefit = saved !== null && saved > 0 ? `save ${saved} seconds` : "provide no estimated time saving";
  return { headline: `Clearing North Ramp could ${benefit}. This is a single-action prediction.`, savedTimeSec: saved };
}
