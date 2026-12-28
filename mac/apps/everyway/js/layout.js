// Presentation geometry from everyway/public/twin/physical-model.json (scene units,
// Y up, 25 mm of source CAD per unit). Coordinates are not routing truth.
import { pointAt, polylineLength, vec3 } from "./gl.js";

export const SAND_Y = -1.899;
export const SENSOR = [3, -0.6, 0.2];
export const LED_GREEN = [2.22, -0.27, 0.22];
export const LED_RED = [3.78, -0.27, 0.22];
export const CONTROLLER = [5.7, -1.62, -0.3];

export const NODES = {
  "node-start": { label: "Visitor Gate", position: [0.3, -1.859, 5.3], color: "#8ec8f5", radius: 0.11 },
  "node-plaza": { label: "Central plaza", position: [3, -1.825, 3.97], color: "#d7e4ef", radius: 0.08 },
  "node-north": { label: "North terrace", position: [3, -0.595, -0.2], color: "#d7e4ef", radius: 0.08 },
  "node-east": { label: "East boardwalk", position: [-4.4475, -0.595, 1.1633], color: "#d7e4ef", radius: 0.08 },
  "node-market": { label: "Harbor Market", position: [1, -0.595, -2.8], color: "#f0c36a", radius: 0.16 },
};

export const EDGE_POINTS = {
  "edge-start-plaza": [[0.3, -1.859, 5.3], [3, -1.825, 3.97]],
  "edge-north-ramp": [[3, -1.825, 3.97], [3, -1.8185, 3.95], [3, -1.6064, 3.3], [3, -1.378, 2.6], [3, -1.1496, 1.9], [3, -0.9213, 1.2], [3, -0.7255, 0.6], [3, -0.595, 0.22], [3, -0.595, 0.2], [3, -0.595, -0.2]],
  "edge-north-market": [[3, -0.595, -0.2], [1.4, -0.595, -1.4], [1, -0.595, -2.8]],
  "edge-east-path": [[3, -1.825, 3.97], [0, -1.859, 4.65], [-3.3807, -1.8535, 5.3], [-3.9141, -1.2075, 4.36], [-4.4475, -0.595, 3.4033], [-4.4475, -0.595, 2.2833], [-4.4475, -0.595, 1.1633]],
  "edge-east-market": [[-4.4475, -0.595, 1.1633], [-4.4475, -0.595, 0.0433], [-4.4475, -0.595, -1.0767], [-4.4475, -0.595, -1.6367], [-4.1186, -0.6458, -2.1967], [-3.6462, -0.595, -2.7567], [-3.415, -0.595, -3.3167], [-3.02, -0.595, -3.3167], [-1.1, -0.595, -3.1], [1, -0.595, -2.8]],
  "edge-stair-shortcut": [[3, -1.825, 3.97], [-0.55, -1.859, 2.2], [-0.55, -1.611, 1.37], [-0.55, -1.357, 1.11], [-0.55, -1.103, 0.86], [-0.55, -0.849, 0.61], [-0.55, -0.595, 0.35], [-0.55, -0.595, 0.2], [0.3, -0.595, -1.6], [1, -0.595, -2.8]],
};

// Beacon track from the ramp top (sensor end) down to the foot.
const TRACK = [[3, -0.6, 0.2], [3, -0.6, 0.22], [3, -0.7305, 0.6], [3, -0.9263, 1.2], [3, -1.1546, 1.9], [3, -1.383, 2.6], [3, -1.6114, 3.3], [3, -1.8235, 3.95]];
export const TRACK_LENGTH = polylineLength(TRACK);
export const RAMP_AXIS = vec3.norm(vec3.sub(TRACK[TRACK.length - 1], TRACK[0]));
export const RAMP_NORMAL = vec3.norm(vec3.cross(RAMP_AXIS, [1, 0, 0]));
export const RAMP_HALF_WIDTH = 0.625;

// Box from everyway/components/twin/scene/TrackedRampBox.tsx; the pose marks its
// sensor-facing face, and the center sits behind it.
export const BOX_SIZE = [0.78, 0.68, 0.64];
export const BOX_CENTER = [0, 0.34, -0.32];

/** progress 0 = sensor-facing face at the sensor, 1 = at the ramp foot. */
export function poseOnRamp(progress) {
  const { point, tangent } = pointAt(TRACK, Math.max(0, Math.min(1, progress)) * TRACK_LENGTH);
  return {
    position: point,
    pitch: Math.atan2(tangent[1], Math.hypot(tangent[0], tangent[2])),
    yaw: Math.atan2(-tangent[0], -tangent[2]),
  };
}

export function routePoints(edgeIds) {
  const points = [];
  for (const edgeId of edgeIds) {
    const edge = EDGE_POINTS[edgeId];
    if (!edge) continue;
    points.push(...(points.length === 0 ? edge : edge.slice(1)));
  }
  return points;
}
