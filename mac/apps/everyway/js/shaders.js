export const SHADOW_SIZE = 2048;

const COMMON = `#version 300 es
precision highp float;
`;

export const MESH_VS = `${COMMON}
layout(location=0) in vec3 aPos;
uniform mat4 uViewProj, uModel, uLightViewProj;
out vec3 vWorld; out vec4 vLight;
void main() {
  vec4 world = uModel * vec4(aPos, 1.0);
  vWorld = world.xyz;
  vLight = uLightViewProj * world;
  gl_Position = uViewProj * world;
}`;

export const MESH_FS = `${COMMON}
precision highp sampler2DShadow;
in vec3 vWorld; in vec4 vLight;
uniform vec3 uColor, uEmissive, uCamPos, uLightDir, uFillDir, uSky, uGround;
uniform float uOpacity, uUnlit;
uniform sampler2DShadow uShadow;
out vec4 outColor;
vec3 rrt(vec3 v) { vec3 a = v * (v + 0.0245786) - 0.000090537; vec3 b = v * (0.983729 * v + 0.4329510) + 0.238081; return a / b; }
vec3 aces(vec3 c) {
  const mat3 i = mat3(0.59719, 0.07600, 0.02840, 0.35458, 0.90834, 0.13383, 0.04823, 0.01566, 0.83777);
  const mat3 o = mat3(1.60475, -0.10208, -0.00327, -0.53108, 1.10813, -0.07276, -0.07367, -0.00605, 1.07602);
  return clamp(o * rrt(i * (c / 0.6)), 0.0, 1.0);
}
vec3 srgb(vec3 c) { return mix(c * 12.92, 1.055 * pow(c, vec3(1.0 / 2.4)) - 0.055, step(0.0031308, c)); }
float shadow() {
  vec3 p = vLight.xyz / vLight.w * 0.5 + 0.5;
  if (p.x < 0.0 || p.x > 1.0 || p.y < 0.0 || p.y > 1.0 || p.z > 1.0) return 1.0;
  float s = 0.0;
  for (int x = -1; x <= 1; x++) for (int y = -1; y <= 1; y++)
    s += texture(uShadow, vec3(p.xy + vec2(x, y) * (1.25 / ${SHADOW_SIZE}.0), p.z - 0.0012));
  return s / 9.0;
}
void main() {
  vec3 n = normalize(cross(dFdx(vWorld), dFdy(vWorld)));
  if (dot(n, uCamPos - vWorld) < 0.0) n = -n;
  vec3 hemi = mix(uGround, uSky, n.y * 0.5 + 0.5) * 0.9;
  vec3 light = (hemi + vec3(0.35)) + vec3(1.45) * max(dot(n, uLightDir), 0.0) * shadow() + vec3(0.35) * max(dot(n, uFillDir), 0.0);
  vec3 lit = uColor * light / 3.14159 * 1.18 + uEmissive;
  vec3 color = mix(srgb(aces(lit)), uColor, uUnlit);
  outColor = vec4(color * uOpacity, uOpacity);
}`;

export const DEPTH_VS = `${COMMON}
layout(location=0) in vec3 aPos;
uniform mat4 uModel, uLightViewProj;
void main() { gl_Position = uLightViewProj * uModel * vec4(aPos, 1.0); }`;
export const DEPTH_FS = `${COMMON}
out vec4 outColor;
void main() { outColor = vec4(1.0); }`;

export const ROUTE_VS = `${COMMON}
layout(location=0) in vec3 aPos;
layout(location=1) in float aAlong;
uniform mat4 uViewProj;
out float vAlong; out vec3 vWorld;
void main() { vAlong = aAlong; vWorld = aPos; gl_Position = uViewProj * vec4(aPos, 1.0); }`;
export const ROUTE_FS = `${COMMON}
in float vAlong; in vec3 vWorld;
uniform vec3 uColor, uCamPos;
uniform float uOpacity, uFlow, uTime;
out vec4 outColor;
void main() {
  vec3 n = normalize(cross(dFdx(vWorld), dFdy(vWorld)));
  if (dot(n, uCamPos - vWorld) < 0.0) n = -n;
  float shade = 0.78 + 0.22 * max(n.y, 0.0);
  float dash = smoothstep(0.35, 0.5, fract(vAlong * 1.3 - uTime * 1.1)) * (1.0 - smoothstep(0.75, 0.9, fract(vAlong * 1.3 - uTime * 1.1)));
  vec3 color = uColor * shade + vec3(1.0, 0.98, 0.9) * dash * 0.55 * uFlow;
  outColor = vec4(color * uOpacity, uOpacity);
}`;

export const BEAM_VS = `${COMMON}
layout(location=0) in vec3 aPos;
uniform mat4 uViewProj, uModel;
out float vU;
void main() { vU = aPos.z; gl_Position = uViewProj * uModel * vec4(aPos, 1.0); }`;
export const BEAM_FS = `${COMMON}
in float vU;
uniform vec3 uColor;
uniform float uTime, uIntensity;
out vec4 outColor;
void main() {
  float pulse = 0.0;
  for (int k = 0; k < 3; k++) {
    float p = fract(uTime * 0.85 + float(k) / 3.0);
    pulse += exp(-pow((vU - p) * 16.0, 2.0)) * (1.0 - p * 0.6);
  }
  float a = (0.07 * (1.0 - vU * 0.55) + pulse * 0.22) * uIntensity * smoothstep(0.0, 0.06, vU);
  outColor = vec4(uColor * a, a);
}`;

export const SPRITE_VS = `${COMMON}
layout(location=0) in vec2 aCorner;
uniform mat4 uViewProj, uView;
uniform vec3 uCenter;
uniform float uSize;
out vec2 vCorner;
void main() {
  vec3 right = vec3(uView[0][0], uView[1][0], uView[2][0]);
  vec3 up = vec3(uView[0][1], uView[1][1], uView[2][1]);
  vCorner = aCorner;
  gl_Position = uViewProj * vec4(uCenter + (right * aCorner.x + up * aCorner.y) * uSize, 1.0);
}`;
export const SPRITE_FS = `${COMMON}
in vec2 vCorner;
uniform vec3 uColor;
uniform float uIntensity;
out vec4 outColor;
void main() {
  float d = dot(vCorner, vCorner);
  float a = (exp(-d * 5.0) + exp(-d * 40.0) * 0.8) * uIntensity;
  outColor = vec4(uColor * a, a);
}`;

export const POINTS_VS = `${COMMON}
layout(location=0) in vec3 aPos;
layout(location=1) in vec3 aColor;
uniform mat4 uViewProj;
uniform float uPointScale;
uniform vec3 uRampTint;
uniform float uRampOn;
out vec3 vColor;
void main() {
  vColor = aColor;
  if (aColor.r < 0.0) vColor = mix(vec3(0.91, 0.88, 0.78), uRampTint, uRampOn);
  gl_Position = uViewProj * vec4(aPos, 1.0);
  gl_PointSize = uPointScale / gl_Position.w;
}`;
export const POINTS_FS = `${COMMON}
in vec3 vColor;
out vec4 outColor;
void main() {
  vec2 c = gl_PointCoord * 2.0 - 1.0;
  if (dot(c, c) > 1.0) discard;
  outColor = vec4(pow(vColor, vec3(0.62)), 1.0);
}`;
