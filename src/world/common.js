/*
  Shared pieces of the 3D world: noise, the land's height, the light of the day,
  and the small GLSL library every material uses so that everything sits in the same air.

  Distances: the journey runs along -z. "d" below means -z, so d grows as you fly forward.
    d    0 –  300  Kelantan: padi fields, karst hills, a kampung house
    d  300 –  680  the sea, and the cloud bank that hides the change of country
    d  690 – 1300  Britain: white cliffs, downs, hedgerows
    d 1320 – 1480  Riverside Fields: the festival
    d 1490 – 1580  the river, with London on the far bank
*/
import * as THREE from 'three';

export const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
export const lerp = (a, b, t) => a + (b - a) * t;
export const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };

export function rng(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const hash2 = (x, y) => {
  let h = Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
};
/** Value noise, 0–1. With `period` it tiles. */
export function noise2(x, y, period = 0) {
  const xi = Math.floor(x), yi = Math.floor(y);
  let fx = x - xi, fy = y - yi;
  fx = fx * fx * (3 - 2 * fx); fy = fy * fy * (3 - 2 * fy);
  const w = (v) => (period ? ((v % period) + period) % period : v);
  const a = hash2(w(xi), w(yi)), b = hash2(w(xi + 1), w(yi)), c = hash2(w(xi), w(yi + 1)), d = hash2(w(xi + 1), w(yi + 1));
  return lerp(lerp(a, b, fx), lerp(c, d, fx), fy);
}
export function fbm(x, y, oct = 4, period = 0) {
  let v = 0, a = 0.5, n = 0, p = period;
  for (let i = 0; i < oct; i++) {
    v += a * noise2(x, y, p); n += a;
    x = x * 2 + (period ? 0 : 17.3); y = y * 2 + (period ? 0 : 9.1); a *= 0.5; p *= 2;
  }
  return v / n;
}

/* ---------------------------------------------------------------- the land */
export const LAND = { x0: -256, w: 512, d0: -100, len: 1800, nx: 256, nd: 900 };
export const RIVER = [1492, 1582];

export function heightAt(x, d) {
  if (d < 520) {
    // padi plain, low hills on either side, then the beach and the sea bed
    let h = 0.12 * noise2(x * 0.06, d * 0.06);
    const side = smooth(64, 190, Math.abs(x)) * (1 - smooth(210, 290, d));
    h += side * (4 + 15 * fbm(x * 0.013, d * 0.013, 3));
    const shore = smooth(286, 344, d + 22 * (noise2(x * 0.025, 4) - 0.5));
    return lerp(h, -6, shore);
  }
  // chalk cliffs, downs, then the flat festival field, the river and the far bank
  const edge = 694 + 34 * (fbm(x * 0.016, 2.5, 3) - 0.5);
  const up = smooth(edge, edge + 9, d);
  let h = 11 + 15 * fbm(x * 0.0105 + 5, d * 0.0105, 3) + 2.4 * noise2(x * 0.04, d * 0.04);
  h *= lerp(0.72, 1, smooth(694, 860, d));
  const flat = smooth(1235, 1335, d);
  h = lerp(h, 3 + 0.25 * noise2(x * 0.05, d * 0.05), flat);
  const river = smooth(RIVER[0] - 8, RIVER[0] + 4, d) * (1 - smooth(RIVER[1] - 4, RIVER[1] + 6, d));
  h = lerp(h, -4, river);
  return lerp(-6, h, up);
}

/** height, grass amount, kind of grass (0 padi, 1 meadow, 2 lawn) baked into one half-float texture */
export function bakeLand() {
  const { nx, nd, x0, w, d0, len } = LAND;
  const data = new Uint16Array(nx * nd * 4);
  const hf = THREE.DataUtils.toHalfFloat;
  const row = new Float32Array(nx);
  let prev = new Float32Array(nx);
  for (let j = 0; j < nd; j++) {
    const d = d0 + (j + 0.5) * (len / nd);
    for (let i = 0; i < nx; i++) {
      const x = x0 + (i + 0.5) * (w / nx);
      const h = heightAt(x, d);
      row[i] = h;
      const slope = Math.max(Math.abs(h - prev[i]), i ? Math.abs(h - row[i - 1]) : 0);
      let grass = h > 0.35 || (d < 290 && h > -0.2) ? 1 : 0;
      if (j > 0 && slope > 1.5) grass = 0;
      const kind = d < 520 ? 0 : 1 + smooth(1250, 1330, d);
      const k = (j * nx + i) * 4;
      data[k] = hf(h); data[k + 1] = hf(grass); data[k + 2] = hf(kind); data[k + 3] = hf(1);
    }
    prev = row.slice();
  }
  const tex = new THREE.DataTexture(data, nx, nd, THREE.RGBAFormat, THREE.HalfFloatType);
  tex.minFilter = tex.magFilter = THREE.LinearFilter;
  tex.wrapS = tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.needsUpdate = true;
  return tex;
}

/** One tiling noise texture: r, g soft noise at two phases, b fine grain, a billowy noise */
export function bakeNoise(size = 256) {
  const data = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const u = x / size, v = y / size, k = (y * size + x) * 4;
    data[k] = 255 * fbm(u * 8, v * 8, 4, 8);
    data[k + 1] = 255 * fbm(u * 8 + 40, v * 8 + 40, 4, 8);
    data[k + 2] = 255 * fbm(u * 64, v * 64, 2, 64);
    data[k + 3] = 255 * Math.abs(fbm(u * 8 + 80, v * 8 + 80, 4, 8) * 2 - 1);
  }
  const tex = new THREE.DataTexture(data, size, size, THREE.RGBAFormat);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.minFilter = THREE.LinearMipmapLinearFilter; tex.magFilter = THREE.LinearFilter;
  tex.generateMipmaps = true; tex.needsUpdate = true;
  return tex;
}

/* ---------------------------------------------------------------- shared uniforms */
const c = (hex) => new THREE.Color(hex);
export const U = {
  uTime: { value: 0 },
  uSun: { value: new THREE.Vector3(0.2, 0.15, -1).normalize() },
  uSunCol: { value: c('#ffd08a') },
  uZen: { value: c('#2f5f8a') },
  uMid: { value: c('#c98f86') },
  uHor: { value: c('#ffc987') },
  uLight: { value: c('#ffe2c0') },
  uFog: { value: 0.0035 },
  uMist: { value: 0.5 },
  uNight: { value: 0 },
  uFest: { value: 0 },
  uWind: { value: new THREE.Vector2(0.94, 0.34) },
  uBlow: { value: 1 },
  uSnow: { value: 0 },                                     // how much snow lies on Britain
  uTorch: { value: new THREE.Vector4(0, 0, 0, 6) },        // a lamp near the ground: x, z, strength, reach
  uHead: { value: new THREE.Vector2(0, -1) },              // the way the camera faces, on the ground
  uPush: { value: new THREE.Vector4(0, 0, 0, 5) },
  uSkyA: { value: null }, uSkyB: { value: null },           // the two sky photographs we are between
  uSkyK: { value: new THREE.Vector4(0, 0, 0, 0) },          // how present each is, and how far it is turned
  uSkyMix: { value: 0 },
  uRock: { value: null }, uGround: { value: null }, uMud: { value: null }, uWood: { value: null }, uThatch: { value: null }, uSnowTex: { value: null },
  uNoise: { value: null },
  uLand: { value: null },
};

export const GLSL = /* glsl */ `
uniform float uTime, uFog, uMist, uNight, uFest, uBlow;
uniform vec3 uSun, uSunCol, uZen, uMid, uHor, uLight;
uniform vec2 uWind;
uniform vec4 uPush, uTorch;
uniform float uSnow;
uniform sampler2D uNoise, uLand, uSkyA, uSkyB;
uniform vec4 uSkyK; uniform float uSkyMix;

vec3 skyPaint(vec3 d){
  vec3 c = mix(uHor, uMid, smoothstep(0.0, 0.2, d.y));
  c = mix(c, uZen, smoothstep(0.1, 0.62, d.y));
  float s = max(dot(d, uSun), 0.0);
  c += uSunCol * (pow(s, 5.0) * 0.16 + pow(s, 34.0) * 0.34) * (1.0 - 0.55 * smoothstep(0.0, 0.7, d.y));
  return c;
}
// the sky photographs, sixty degrees tall and all the way round; lod blurs them
vec3 skyAt(vec3 d, float lod){
  float wa = uSkyK.x * (1.0 - uSkyMix), wb = uSkyK.y * uSkyMix, rest = 1.0 - wa - wb;
  vec3 c = rest > 0.004 ? skyPaint(d) * rest : vec3(0.0);
  if (wa + wb > 0.004) {
    float u = 0.5 + atan(d.x, -d.z) * 0.159155, v = clamp(asin(clamp(d.y, 0.0, 1.0)) * 0.95493, 0.006, 0.99); lod = max(lod, 4.5 * smoothstep(0.015, -0.03, d.y));
    if (wa > 0.004) c += textureLod(uSkyA, vec2(u + uSkyK.z, v), lod).rgb * wa;
    if (wb > 0.004) c += textureLod(uSkyB, vec2(u + uSkyK.w, v), lod).rgb * wb;
    float s = max(dot(d, uSun), 0.0); s *= s; s *= s; s *= s;
    c += uSunCol * s * s * 0.14 * (wa + wb);
  }
  return c;
}
vec3 skyBase(vec3 d){ return skyAt(d, 5.0); }
// the look of film: highlights roll off, colours calm down, shadows lean cool
vec3 film(vec3 c){
  c = c / (1.0 + 0.22 * max(c - 0.55, 0.0));
  float l = dot(c, vec3(0.2126, 0.7152, 0.0722));
  c = mix(vec3(l), c, 0.92);
  return c + vec3(-0.0015, 0.0005, 0.0045) * smoothstep(0.0, 0.05, l) * smoothstep(0.35, 0.05, l);
}
vec3 triplanar(sampler2D t, vec3 p, vec3 n, float k){
  vec3 w = pow(abs(n), vec3(4.0)); w /= w.x + w.y + w.z;
  return texture2D(t, p.zy * k).rgb * w.x + texture2D(t, p.xz * k).rgb * w.y + texture2D(t, p.xy * k).rgb * w.z;
}
// distance haze that always melts into the sky behind it, plus low morning mist
vec4 haze(vec3 wp){
  vec3 v = wp - cameraPosition; float dist = length(v); vec3 dir = v / dist;
  float f = 1.0 - exp(-pow(dist * uFog, 1.45));
  float m = uMist * (1.0 - exp(-dist * 0.011)) * exp(-max(wp.y, 0.0) * 0.16);
  f = clamp(f + (1.0 - f) * m, 0.0, 1.0);
  return vec4(skyBase(normalize(vec3(dir.x, clamp(dir.y, 0.015, 0.25), dir.z))), f);
}
vec3 atmos(vec3 col, vec3 wp){ vec4 h = haze(wp); return mix(col, h.rgb, h.a); }

// wind travelling over the land: the bright waves you see run across a padi field
float gust(vec2 p){
  float a = textureLod(uNoise, p * 0.0068 - uWind * uTime * 0.055, 0.0).r;
  float b = textureLod(uNoise, p * 0.021 - uWind * uTime * 0.16, 0.0).g;
  return smoothstep(0.36, 0.7, a * 0.62 + b * 0.38);
}
vec4 land(vec2 xz){ return textureLod(uLand, vec2((xz.x + 256.0) / 512.0, (-xz.y + 100.0) / 1800.0), 0.0); }

// snow lies in patches, and melts in patches
float snowAt(vec2 w){ return smoothstep(-0.16, 0.16, uSnow * 1.34 - 0.17 - textureLod(uNoise, w * 0.031, 0.0).r); }
vec3 torch(vec2 w){ vec2 d = w - uTorch.xy; return vec3(1.0, 0.58, 0.22) * uTorch.z * exp(-dot(d, d) / (uTorch.w * uTorch.w)); }

float h21(vec2 p){ p = fract(p * vec2(0.1031, 0.1030)); p += dot(p, p.yx + 33.33); return fract((p.x + p.y) * p.x); }
// padi plots: x id, y flooded, z bund, w distance to the edge
vec4 plot(vec2 w){
  float d = -w.y;
  float row = floor(d / 24.0);
  float cx = w.x / 40.0 + 0.37 * row + 0.2;
  vec2 f = vec2(fract(cx) * 40.0, fract(d / 24.0) * 24.0);
  float e = min(min(f.x, 40.0 - f.x), min(f.y, 24.0 - f.y));
  float id = h21(vec2(row + 3.0, floor(cx) + 11.0));
  return vec4(id, step(0.8, id), 1.0 - smoothstep(0.35, 0.75, e), e);
}
float canalX(float d){ return 5.0 + 2.6 * sin(d * 0.011); }
float canal(vec2 w){ return abs(w.x - canalX(-w.y)); }
`;

/** Uniforms for a material: the shared set plus its own. */
export const uniforms = (own = {}) => ({ ...U, ...own });

export function shader(opts) {
  const { vertex, fragment, own = {}, ...rest } = opts;
  return new THREE.ShaderMaterial({
    uniforms: uniforms(own),
    vertexShader: GLSL + vertex,
    fragmentShader: GLSL + fragment.replace('/*out*/', '\ngl_FragColor.rgb = film(gl_FragColor.rgb);\n#include <colorspace_fragment>\n'),
    ...rest,
  });
}
