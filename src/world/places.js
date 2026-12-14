/* What stands on the land by day: Kelantan, Britain, and the line of photographs between them. */
import * as THREE from 'three';
import { shader, rng, fbm, noise2, heightAt, smooth } from './common.js';
import { PHOTOS } from './stations.js';

/* ---------------------------------------------------------------- small geometry kit */
export class Builder {
  constructor() { this.p = []; this.n = []; this.c = []; this.i = []; this.v = new THREE.Vector3(); this.m3 = new THREE.Matrix3(); }
  add(g, color, m = new THREE.Matrix4(), glow = 0) {
    const base = this.p.length / 3;
    if (!g.attributes.normal) g.computeVertexNormals();
    this.m3.getNormalMatrix(m);
    const P = g.attributes.position, N = g.attributes.normal, col = new THREE.Color(color);
    for (let k = 0; k < P.count; k++) {
      this.v.fromBufferAttribute(P, k).applyMatrix4(m); this.p.push(this.v.x, this.v.y, this.v.z);
      this.v.fromBufferAttribute(N, k).applyMatrix3(this.m3).normalize(); this.n.push(this.v.x, this.v.y, this.v.z);
      this.c.push(col.r, col.g, col.b, glow);
    }
    if (g.index) for (let k = 0; k < g.index.count; k++) this.i.push(base + g.index.getX(k));
    else for (let k = 0; k < P.count; k++) this.i.push(base + k);
    return this;
  }
  build() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(this.p), 3));
    g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(this.n), 3));
    g.setAttribute('aC', new THREE.BufferAttribute(new Float32Array(this.c), 4));
    g.setIndex(this.i);
    return g;
  }
}
export const M = (x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, sx = 1, sy = sx, sz = sx) =>
  new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), new THREE.Vector3(sx, sy, sz));
export const box = (w, h, d) => new THREE.BoxGeometry(w, h, d);

/** Painted solids: soft light, a little grain, and glowing parts (alpha of aC). */
export const solid = (over = {}) => shader({
  vertex: /* glsl */ `
    attribute vec4 aC; varying vec3 vP; varying vec3 vN; varying vec4 vC; varying vec3 vO;
    void main(){
      vec4 w = vec4(position, 1.0); vec3 n = normal;
      #ifdef USE_INSTANCING
        w = instanceMatrix * w; n = mat3(instanceMatrix) * n;
      #endif
      w = modelMatrix * w; vP = w.xyz; vN = normalize(mat3(modelMatrix) * n); vC = aC; vO = position;
      gl_Position = projectionMatrix * viewMatrix * w;
    }`,
  fragment: /* glsl */ `
    varying vec3 vP; varying vec3 vN; varying vec4 vC; varying vec3 vO; uniform sampler2D uWood, uThatch;
    void main(){
      vec3 N = normalize(vN); if (!gl_FrontFacing) N = -N;
      float sun = max(dot(N, uSun), 0.0);
      vec3 base = vC.rgb;
      #ifdef HOUSE
        float lit = max(vC.a, 0.0);
        if (vC.a < -0.5) base = texture2D(uThatch, vec2(vO.x * 0.34, vO.y * 0.42 + abs(vO.z) * 0.2)).rgb * vec3(1.25, 0.92, 0.62);
        else if (vC.a < 0.05) base = vC.rgb * (0.35 + 3.6 * triplanar(uWood, vO.yxz, abs(vN.yxz) + 0.001, 0.34));
      #else
        float lit = vC.a;
      #endif
      if (vP.z < -600.0) base = mix(base, vec3(0.82, 0.88, 0.97), uSnow * smoothstep(-0.1, 0.55, N.y) * 0.92);
      float grain = 0.82 + 0.36 * texture2D(uNoise, vO.xy * 0.35 + vO.z * 0.3).b;
      vec3 col = base * grain * uLight * (0.5 + 0.22 * N.y + 0.75 * sun);
      col += vC.rgb * vec3(1.0, 0.5, 0.18) * uFest * 0.35 * max(0.0, 0.6 - N.y);
      #ifdef HOUSE
        float near = 1.0 / (1.0 + dot(vO - vec3(0.15, 4.6, 0.3), vO - vec3(0.15, 4.6, 0.3)) * 0.16);
        col = mix(col, lit > 0.9 ? vec3(1.6, 1.25, 0.7) : base * vec3(1.9, 1.28, 0.66) * (0.35 + 2.1 * near), min(lit * 2.6, 1.0));
      #else
        col = mix(col, vec3(1.0, 0.62, 0.22) * 1.25, lit * max(uNight, 0.75));
      #endif
      gl_FragColor = vec4(atmos(col, vP), 1.0);
      /*out*/
    }`,
  ...over,
});

/* ---------------------------------------------------------------- Kelantan */
function karstGeometry() {
  const pos = [], idx = [];
  const list = [
    // x, d, radius, height
    [-64, 250, 24, 58], [-104, 222, 30, 76], [-142, 262, 34, 60], [-36, 300, 17, 34], [-178, 200, 36, 88],
    [62, 278, 21, 50], [92, 240, 27, 82], [128, 262, 32, 66], [172, 222, 36, 92], [42, 318, 14, 28], [206, 270, 40, 70], [-214, 260, 40, 72],
  ];
  const J = 20, S = 34;
  list.forEach(([x, d, R, H], k) => {
    const base = pos.length / 3;
    for (let j = 0; j <= J; j++) for (let s = 0; s <= S; s++) {
      const t = j / J, a = (s / S) * Math.PI * 2;
      const cap = Math.sqrt(Math.max(0, 1 - (Math.max(0, t - 0.58) / 0.42) ** 2.2));
      const ca = Math.cos(a), sa = Math.sin(a);
      const rough = fbm(ca * 1.6 + k * 7, sa * 1.6 + t * 2.4, 4) - 0.5;
      const ridge = noise2(ca * 4 + k * 3, sa * 4 + t * 0.6) - 0.5;
      const r = R * (1 - 0.3 * t + 0.25 * (1 - smooth(0, 0.2, t))) * cap * (1 + rough * 0.75 + ridge * 0.16);
      pos.push(x + ca * r, -3 + H * t * (1 + rough * 0.12), -d + sa * r * 0.8);
    }
    for (let j = 0; j < J; j++) for (let s = 0; s < S; s++) {
      const a = base + j * (S + 1) + s, b = a + 1, c = a + S + 1, e = c + 1;
      idx.push(a, c, b, b, c, e);
    }
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(pos), 3));
  g.setIndex(idx); g.computeVertexNormals();
  return g;
}

function palmGeometry() {
  const P = [], UV = [], K = [], idx = [];   // aK: 0 trunk, 1 frond
  const H = 9, bendX = 1.5, T = 9, S = 6;
  for (let j = 0; j <= T; j++) for (let s = 0; s <= S; s++) {
    const t = j / T, a = (s / S) * Math.PI * 2, r = 0.21 - 0.1 * t + (j === 0 ? 0.12 : 0);
    P.push(bendX * t * t + Math.cos(a) * r, H * t, Math.sin(a) * r); UV.push(s / S, t * 14); K.push(0);
  }
  for (let j = 0; j < T; j++) for (let s = 0; s < S; s++) { const a = j * (S + 1) + s, c = a + S + 1; idx.push(a, c, a + 1, a + 1, c, c + 1); }
  const r = rng(8), F = 17, seg = 9;
  for (let f = 0; f < F; f++) {
    const a = (f / F) * Math.PI * 2 + r() * 0.3, lift = 0.9 - (f % 3) * 0.55 + r() * 0.2, len = 4 + r() * 0.9;
    const ca = Math.cos(a), sa = Math.sin(a), base = P.length / 3;
    for (let j = 0; j <= seg; j++) {
      const t = j / seg, out = len * (t - 0.12 * t * t * t), y = lift * len * 0.42 * t - 2.9 * t * t * (1 + 0.2 * (f % 3));
      const hw = 0.78 * Math.pow(Math.sin(Math.PI * Math.min(1, 0.08 + t * 0.92)), 0.6);
      for (const side of [-1, 0, 1]) {
        P.push(bendX + ca * out - sa * side * hw, H + y - Math.abs(side) * hw * 0.5, sa * out + ca * side * hw);
        UV.push(side, t); K.push(1);
      }
    }
    for (let j = 0; j < seg; j++) for (const o of [0, 1]) { const b = base + j * 3 + o; idx.push(b, b + 3, b + 1, b + 1, b + 3, b + 4); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(P), 3));
  g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(UV), 2));
  g.setAttribute('aK', new THREE.BufferAttribute(new Float32Array(K), 1));
  g.setIndex(idx); g.computeVertexNormals();
  return g;
}

function houseGeometry() {
  const b = new Builder();
  const wood = '#5d3a22', wood2 = '#6f472b', dark = '#3a2415', pale = '#a98558', attap = '#6b4c2f';
  for (const x of [-4.6, -1.6, 1.6, 4.6]) for (const z of [-3, 0, 3]) b.add(new THREE.CylinderGeometry(0.16, 0.2, 2.4, 6), dark, M(x, 1.2, z));
  b.add(box(10.2, 0.28, 7.2), wood, M(0, 2.5, 0));
  for (let i = 0; i < 34; i++) {
    const x = -4.7 + i * (9.4 / 33);
    const gap = Math.abs(x + 2.4) < 0.62 || Math.abs(x - 2.4) < 0.62;
    for (const z of [3.0, -3.0]) {
      if (z > 0 && Math.abs(x) < 0.72) { b.add(box(0.26, 0.42, 0.09), wood2, M(x, 5.12, z)); continue; }
      if (gap) { b.add(box(0.26, 0.9, 0.09), i % 2 ? wood : wood2, M(x, 3.1, z)); b.add(box(0.26, 0.5, 0.09), wood, M(x, 5.05, z)); }
      else b.add(box(0.26, 2.7, 0.09), i % 3 ? wood : wood2, M(x, 4.0, z));
    }
  }
  for (let i = 0; i < 22; i++) for (const x of [-4.7, 4.7]) b.add(box(0.09, 2.7, 0.26), i % 3 ? wood : wood2, M(x, 4.0, -2.9 + i * (5.8 / 21)));
  for (const x of [-2.4, 2.4]) {
    // curtains on a rail
    for (const s of [-1, 1]) for (let k = 0; k < 4; k++) b.add(box(0.085, 1.28, 0.03), k % 2 ? '#7a3524' : '#93432c', M(x + s * (0.57 - k * 0.085), 4.15, 2.93 - (k % 2) * 0.03), 0.07);
    b.add(box(1.3, 0.05, 0.05), dark, M(x, 4.8, 2.95));
    for (const s of [-1, 1]) b.add(box(0.5, 1.3, 0.06), pale, M(x + s * 0.92, 4.15, 3.2, 0, s * 0.7, 0));
    for (let k = 0; k < 4; k++) b.add(box(0.05, 0.5, 0.05), pale, M(x - 0.45 + k * 0.3, 3.75, 3.02));
  }
  // a lit room: back wall, side walls, floor, ceiling, a cupboard, a framed picture, a low table with a kettle
  const warm = '#c98b4e';
  for (let i = 0; i < 30; i++) b.add(box(0.31, 2.8, 0.05), i % 3 ? warm : '#bd7f45', M(-4.6 + i * 0.317, 4.0, -2.86), 0.34 + 0.05 * Math.sin(i * 2.1));
  for (const x of [-4.62, 4.62]) b.add(box(0.05, 2.8, 5.7), '#b97c43', M(x, 4.0, 0), 0.26);
  b.add(box(9.2, 0.04, 5.7), '#8a5a30', M(0, 2.68, 0), 0.2); b.add(box(9.2, 0.04, 5.7), '#5a3a20', M(0, 5.4, 0), 0.08);
  b.add(box(1.5, 1.7, 0.5), '#4a2a18', M(-2.9, 3.5, -2.5), 0.05); b.add(box(1.3, 0.04, 0.52), '#7a4a28', M(-2.9, 3.6, -2.46), 0.1);
  for (const [x, y, ww, hh] of [[0.4, 4.6, 0.7, 0.55], [1.5, 4.5, 0.45, 0.6], [2.9, 4.4, 0.6, 0.5]]) { b.add(box(ww, hh, 0.05), '#3a2012', M(x, y, -2.8)); b.add(box(ww - 0.14, hh - 0.14, 0.06), '#e6c79a', M(x, y, -2.79), 0.3); }
  b.add(box(1.5, 0.08, 0.9), '#5a351d', M(1.9, 3.25, 0.2), 0.06); for (const x of [1.25, 2.55]) b.add(box(0.08, 0.5, 0.08), dark, M(x, 2.98, 0.2));
  b.add(new THREE.SphereGeometry(0.17, 10, 8), '#8f8a80', M(1.75, 3.45, 0.2), 0.12); b.add(new THREE.CylinderGeometry(0.05, 0.07, 0.16, 8), '#e8dcc0', M(2.15, 3.37, 0.3), 0.3);
  b.add(box(0.02, 0.5, 0.02), dark, M(0.15, 5.1, 0.3)); b.add(new THREE.SphereGeometry(0.11, 10, 8), '#fff0c0', M(0.15, 4.82, 0.3), 1);
  for (const x of [-0.74, 0.74]) b.add(box(0.1, 2.5, 0.14), dark, M(x, 3.85, 3.0)); b.add(box(1.6, 0.12, 0.14), dark, M(0, 4.93, 3.0));
  b.add(box(3.6, 0.2, 2.6), wood, M(0, 2.45, 4.6));
  for (const x of [-1.7, 1.7]) { b.add(box(0.14, 2.5, 0.14), dark, M(x, 3.7, 5.7)); b.add(new THREE.CylinderGeometry(0.12, 0.15, 2.3, 6), dark, M(x, 1.2, 5.6)); }
  for (let s = 0; s < 7; s++) b.add(box(1.5, 0.1, 0.42), pale, M(0, 2.3 - s * 0.33, 6.1 + s * 0.4));
  for (const x of [-0.8, 0.8]) b.add(box(0.1, 0.16, 3.7), dark, M(x, 1.3, 7.3, 0.69, 0, 0));
  // attap roofs: steep, swept, with crossed gable ends
  const roof = (w, d, eave, ridge, zc) => {
    const g = new THREE.BufferGeometry(), P = [], I = [], A = 10, L = 14;
    for (const s of [-1, 1]) {
      const base = P.length / 3;
      for (let i = 0; i <= L; i++) for (let j = 0; j <= A; j++) {
        const e = i / L * 2 - 1, t = j / A, x = e * w / 2 * (1 + 0.05 * t);
        const y = ridge - (ridge - eave) * (0.62 * t + 0.38 * Math.sqrt(t)) + Math.abs(e) ** 3 * 0.45 * (1 - t) + ((i * 7 + j * 3) % 5) * 0.012;
        P.push(x, y, zc + s * t * d / 2);
      }
      for (let i = 0; i < L; i++) for (let j = 0; j < A; j++) {
        const a = base + i * (A + 1) + j, c = a + A + 1;
        if (s > 0) I.push(a, a + 1, c, a + 1, c + 1, c); else I.push(a, c, a + 1, a + 1, c, c + 1);
      }
    }
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(P), 3)); g.setIndex(I); g.computeVertexNormals();
    b.add(g, attap, undefined, -1);
    for (const s of [-1, 1]) {
      const x = s * w / 2 * 0.97, tri = new THREE.BufferGeometry();
      tri.setAttribute('position', new THREE.BufferAttribute(new Float32Array([x, ridge - 0.1, zc, x, eave + 0.3, zc - d / 2 + 0.5, x, eave + 0.3, zc + d / 2 - 0.5]), 3));
      tri.setIndex(s > 0 ? [0, 2, 1] : [0, 1, 2]); tri.computeVertexNormals(); b.add(tri, '#7a5230');
      for (const k of [-1, 1]) b.add(box(0.09, 1.3, 0.16), pale, M(s * w / 2 * 1.02, ridge + 0.55, zc + k * 0.1, k * 0.5, 0, 0));
    }
  };
  roof(11.6, 9.2, 4.9, 8.6, 0);
  roof(4.6, 4.6, 4.6, 6.3, 4.2);
  return b.build();
}

/** Soft shadows on the ground. list: [x, d, radius, height] */
export function createShadows(list) {
  const geo = new THREE.InstancedBufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, 0, 0, 1, 0, 0, -1, 1, 0, 1, 1, 0]), 3)); geo.setIndex([0, 1, 2, 1, 3, 2]);
  const A = new Float32Array(list.length * 4);
  list.forEach(([x, d, r, h], i) => A.set([x, -d, r, h], i * 4));
  geo.setAttribute('aA', new THREE.InstancedBufferAttribute(A, 4)); geo.instanceCount = list.length;
  const mesh = new THREE.Mesh(geo, shader({
    transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -8, side: THREE.DoubleSide,
    vertex: /* glsl */ `attribute vec4 aA; varying vec2 vQ; varying vec3 vP;
      void main(){ vec2 dir = -normalize(uSun.xz + vec2(0.0001, 0.0)), rt = vec2(-dir.y, dir.x);
        float len = aA.w * clamp(1.0 / max(uSun.y, 0.16), 0.6, 4.5);
        vec2 p = aA.xy + rt * position.x * aA.z + dir * (position.y * (len + aA.z * 2.0) - aA.z);
        vQ = vec2(position.x, position.y); vP = vec3(p.x, land(p).r + 0.10, p.y); gl_Position = projectionMatrix * viewMatrix * vec4(vP, 1.0); }`,
    fragment: /* glsl */ `varying vec2 vQ; varying vec3 vP;
      void main(){ float a = smoothstep(1.0, 0.15, abs(vQ.x)) * smoothstep(0.0, 0.10, vQ.y) * smoothstep(1.0, 0.25, vQ.y) * 0.5 * smoothstep(-0.02, 0.22, uSun.y) * (1.0 - 0.6 * uNight); a *= 1.0 - haze(vP).a; if (a < 0.01) discard; gl_FragColor = vec4(vec3(0.004, 0.008, 0.012), a); /*out*/ }`,
  }));
  mesh.frustumCulled = false; mesh.renderOrder = 1;
  return mesh;
}

export function createKelantan() {
  const group = new THREE.Group();
  const karst = new THREE.Mesh(karstGeometry(), shader({
    side: THREE.DoubleSide,
    vertex: /* glsl */ `varying vec3 vP; varying vec3 vN; void main(){ vP = position; vN = normal; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0); }`,
    fragment: /* glsl */ `varying vec3 vP; varying vec3 vN; uniform sampler2D uRock;
      void main(){
        vec3 N = normalize(vN); if (!gl_FrontFacing) N = -N;
        vec3 photo = triplanar(uRock, vP * vec3(1.0, 0.7, 1.0), N, 0.033), photo2 = triplanar(uRock, vP, N, 0.009);
        float streak = texture2D(uNoise, vec2((vP.x + vP.z) * 0.035, vP.y * 0.006)).r;
        // jungle: crowns of trees clinging to the slopes
        float leaf = triplanar(uNoise, vP, N, 0.055).r, crown = triplanar(uNoise, vP, N, 0.021).b;
        float rock = smoothstep(0.54, 0.66, streak + 0.16 * (1.0 - abs(N.y)) - 0.35 * max(N.y, 0.0)) * smoothstep(4.0, 12.0, vP.y);
        vec3 c = mix(vec3(0.008, 0.026, 0.012), vec3(0.085, 0.12, 0.04), smoothstep(0.3, 0.75, leaf)) * (0.35 + 1.3 * smoothstep(0.25, 0.75, crown));
        vec3 stone = (mix(vec3(dot(photo, vec3(0.333))), photo, 0.35) * 1.5 + 0.05) * (0.55 + 2.6 * dot(photo2, vec3(0.333))) * vec3(1.04, 1.02, 0.98);
        // rain stains, and moss in the cracks
        stone *= mix(0.42, 1.08, smoothstep(0.32, 0.62, streak));
        c *= 0.45 + 3.2 * dot(photo, vec3(0.333));
        c = mix(c, stone, rock * 0.9);
        c *= uLight * (0.55 + 0.4 * N.y + 0.5 * max(dot(N, uSun), 0.0));
        gl_FragColor = vec4(atmos(c, vP), 1.0); /*out*/
      }`,
  }));
  karst.frustumCulled = false;
  group.add(karst);

  const houseGeo = houseGeometry();
  const house = new THREE.Mesh(houseGeo, solid({ side: THREE.DoubleSide, defines: { HOUSE: 1 } }));
  // its shape first, without colour, so that each pixel of it is only painted once
  const shape = new THREE.Mesh(houseGeo, solid({ side: THREE.DoubleSide, colorWrite: false, defines: { HOUSE: 1 } }));
  shape.renderOrder = -5; house.renderOrder = -2; house.add(shape);
  house.position.set(-24, -0.1, -66); house.rotation.y = 1.5; house.scale.setScalar(1.05);
  group.add(house);

  const spots = [], r = rng(21);
  [[-33, 58], [-36, 66], [-30, 76], [-44, 84], [-40, 72], [-27, 84], [-38, 50], [-45, 62], [-22, 90]].forEach(([x, d]) => spots.push([x, d, 0.85 + r() * 0.5]));
  for (let i = 0; i < 26; i++) { const s = r() < 0.5 ? -1 : 1; spots.push([s * (48 + r() * 46), 90 + r() * 170, 0.8 + r() * 0.5]); }
  for (let i = 0; i < 20; i++) spots.push([(r() - 0.5) * 150, 268 + r() * 22, 0.85 + r() * 0.5]);
  const palms = new THREE.InstancedMesh(palmGeometry(), shader({
    side: THREE.DoubleSide,
    vertex: /* glsl */ `
      attribute float aK; varying float vK; varying vec2 vUv2; varying vec3 vP; varying vec3 vN;
      void main(){
        vec4 w = instanceMatrix * vec4(position, 1.0);
        float hgt = clamp(position.y / 9.0, 0.0, 1.4); float ph = instanceMatrix[3].x;
        float g = gust(instanceMatrix[3].xz);
        w.xz += uWind * (0.35 + 0.9 * g) * hgt * hgt * 0.7 * uBlow;
        w.y += aK * sin(uTime * 2.2 + ph + position.x * 2.0 + position.z) * 0.10 * (0.4 + g);
        vK = aK; vUv2 = uv; vP = w.xyz; vN = mat3(instanceMatrix) * normal;
        gl_Position = projectionMatrix * viewMatrix * w;
      }`,
    fragment: /* glsl */ `
      varying float vK; varying vec2 vUv2; varying vec3 vP; varying vec3 vN;
      void main(){
        vec3 c;
        vec3 V = normalize(vP - cameraPosition);
        if (vK > 0.5) {
          float l = abs(vUv2.x);
          float tooth = abs(fract(vUv2.y * 22.0 - l * 1.3) - 0.5) * 2.0;
          if (l > 0.05 && tooth > 0.86 - l * 0.42) discard;
          c = mix(vec3(0.022, 0.062, 0.016), vec3(0.11, 0.155, 0.035), l * 0.5 + 0.5 * vUv2.y);
          c *= uLight * (0.55 + 0.45 * abs(normalize(vN).y));
          c += vec3(0.30, 0.34, 0.05) * uSunCol * pow(max(dot(V, uSun), 0.0), 4.0) * 0.7;
        } else {
          c = vec3(0.17, 0.13, 0.09) * (0.65 + 0.5 * step(0.28, fract(vUv2.y))) * uLight * 0.8;
        }
        gl_FragColor = vec4(atmos(c, vP), 1.0); /*out*/
      }`,
  }), spots.length);
  spots.forEach(([x, d, s], i) => palms.setMatrixAt(i, M(x, heightAt(x, d) - 0.2, -d, (r() - 0.5) * 0.14, r() * 6.28, (r() - 0.5) * 0.14, s)));
  palms.frustumCulled = false;
  group.add(palms);
  group.add(createShadows([...spots.map(([x, d, sc]) => [x, d, 2.6 * sc, 8.5 * sc]), [-24, 66, 6.5, 5.5], [3.3, 41, 0.5, 1.7]]));
  return group;
}

/* ---------------------------------------------------------------- Britain */
/** An oak: a trunk and about a hundred little cards of leaves. aQ = card x, y (-1..1), leaf or wood, seed */
function treeGeometry() {
  const r = rng(3), P = [], N = [], Q = [], I = [], v = new THREE.Vector3(), n = new THREE.Vector3(), t = new THREE.Vector3(), u = new THREE.Vector3(), c = new THREE.Vector3();
  const limb = (x0, y0, z0, x1, y1, z1, w0, w1) => {
    const base = P.length / 3;
    for (let i = 0; i < 6; i++) { const k = (i / 5) * Math.PI * 2, cx = Math.cos(k), cz = Math.sin(k); P.push(x0 + cx * w0, y0, z0 + cz * w0, x1 + cx * w1, y1, z1 + cz * w1); N.push(cx, 0, cz, cx, 0, cz); Q.push(0, 0, 0, 0, 0, 1, 0, 0); }
    for (let i = 0; i < 5; i++) I.push(base + i * 2, base + i * 2 + 1, base + i * 2 + 2, base + i * 2 + 1, base + i * 2 + 3, base + i * 2 + 2);
  };
  limb(0, -0.4, 0, 0.1, 2.4, 0, 0.3, 0.17); limb(0.1, 2.2, 0, 1.1, 3.4, 0.3, 0.14, 0.05); limb(0.1, 2.0, 0, -1.0, 3.3, 0.4, 0.14, 0.05); limb(0.1, 2.3, 0, 0.2, 4.2, -0.4, 0.15, 0.05);
  const puffs = [[0, 4.0, 0, 1.5], [1.25, 3.3, 0.3, 1.15], [-1.15, 3.35, 0.45, 1.2], [0.2, 3.2, -1.2, 1.1], [-0.2, 3.05, 1.2, 1.1], [0.15, 4.75, 0.1, 1.0]];
  puffs.forEach(([x, y, z, R]) => {
    for (let i = 0; i < 18; i++) {
      const cy = r() * 2 - 1, an = r() * 6.283, sy = Math.sqrt(1 - cy * cy);
      u.set(Math.cos(an) * sy, cy, Math.sin(an) * sy);
      c.set(x, y, z).addScaledVector(u, R * (0.5 + 0.5 * r()));
      n.copy(u).add(v.set(r() - 0.5, r() - 0.5, r() - 0.5).multiplyScalar(1.3)).normalize();
      t.set(r() - 0.5, r() - 0.5, r() - 0.5).cross(n).normalize(); v.crossVectors(n, t);
      const sz = 0.5 + r() * 0.36, base = P.length / 3, seed = r() * 10;
      for (const [qx, qy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
        P.push(c.x + (t.x * qx + v.x * qy) * sz, c.y + (t.y * qx + v.y * qy) * sz, c.z + (t.z * qx + v.z * qy) * sz);
        N.push(u.x, u.y + 0.3, u.z); Q.push(qx, qy, 1, seed);
      }
      I.push(base, base + 1, base + 2, base + 1, base + 3, base + 2);
    }
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(P), 3)); g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(N), 3));
  g.setAttribute('aQ', new THREE.BufferAttribute(new Float32Array(Q), 4)); g.setIndex(I);
  return g;
}
const treeMaterial = (leaf) => shader({
  own: { uLeaf: { value: leaf } }, side: THREE.DoubleSide,
  vertex: /* glsl */ `
    attribute vec4 aQ; varying vec4 vQ; varying vec3 vP; varying vec3 vN; varying float vT; varying float vDist;
    void main(){
      vec4 w = instanceMatrix * vec4(position, 1.0);
      float g = gust(instanceMatrix[3].xz), top = clamp(position.y / 5.0, 0.0, 1.0);
      w.xz += uWind * (0.04 + 0.16 * g) * top * top + aQ.z * 0.03 * vec2(sin(uTime * 2.6 + aQ.w * 9.0), cos(uTime * 2.2 + aQ.w * 7.0));
      vQ = aQ; vP = w.xyz; vN = normalize(mat3(instanceMatrix) * normal); vT = fract(instanceMatrix[3].x * 0.37 + instanceMatrix[3].z * 0.61); vDist = distance(w.xyz, cameraPosition);
      gl_Position = projectionMatrix * viewMatrix * w;
    }`,
  fragment: /* glsl */ `
    varying vec4 vQ; varying vec3 vP; varying vec3 vN; varying float vT; varying float vDist; uniform sampler2D uLeaf;
    void main(){
      vec3 N = normalize(vN), V = normalize(vP - cameraPosition), c; float sun = 0.5 + 0.5 * dot(N, uSun);
      if (vQ.z > 0.5) {
        vec4 lf = texture2D(uLeaf, vQ.xy * 0.5 + 0.5); float m = lf.a, tone = lf.r;
        if (vDist > 130.0) m = step(length(vQ.xy) + 0.6 * (texture2D(uNoise, vQ.xy * 0.35 + vQ.w).b - 0.5), 0.8);
        if (m < 0.42) discard;
        c = mix(vec3(0.055, 0.125, 0.022), vec3(0.20, 0.27, 0.05), clamp(0.55 * tone + 0.5 * vT, 0.0, 1.0));
        c *= uLight * (0.22 + 0.72 * sun + 0.16 * N.y);
        c += vec3(0.22, 0.26, 0.03) * uSunCol * pow(max(dot(V, uSun), 0.0), 5.0) * 0.8;
        c = mix(c, vec3(0.84, 0.90, 1.0) * uLight * (0.7 + 0.4 * sun), uSnow * smoothstep(0.1, 0.7, N.y) * 0.9);
      } else c = vec3(0.10, 0.075, 0.05) * uLight * (0.4 + 0.6 * sun);
      gl_FragColor = vec4(atmos(c, vP), 1.0); /*out*/
    }`,
});
function sheepGeometry() {
  const b = new Builder();
  b.add(new THREE.IcosahedronGeometry(0.5, 2), '#e9e4d6', M(0, 0.62, 0, 0, 0, 0, 1.3, 0.85, 0.9));
  b.add(new THREE.IcosahedronGeometry(0.18, 1), '#22201f', M(0.72, 0.72, 0, 0, 0, -0.5, 1.3, 0.9, 0.8));
  for (const [x, z] of [[-0.3, 0.22], [-0.3, -0.22], [0.3, 0.22], [0.3, -0.22]]) b.add(new THREE.CylinderGeometry(0.05, 0.05, 0.4, 4), '#22201f', M(x, 0.18, z));
  return b.build();
}

export function createBritain(leaf) {
  const group = new THREE.Group(), r = rng(77), mat = solid();
  const trees = [];
  while (trees.length < 150) {
    const d = 742 + r() * 520, x = (r() - 0.5) * 300;
    if (Math.abs(x) < 15 + (d > 890 ? 8 : 0)) continue;
    if (fbm(x * 0.03 + 3, d * 0.03, 2) < 0.5) continue;
    trees.push([x, d, 0.9 + r() * 1.1]);
  }
  for (let i = 0; i < 60; i++) { const s = r() < 0.5 ? -1 : 1; trees.push([s * (84 + r() * 90), 1340 + r() * 140, 1.5 + r() * 1.3]); }
  const im = new THREE.InstancedMesh(treeGeometry(), treeMaterial(leaf), trees.length);
  trees.forEach(([x, d, s], i) => im.setMatrixAt(i, M(x, heightAt(x, d) - 0.3, -d, 0, r() * 6.28, 0, s, s * (0.9 + r() * 0.35), s)));
  im.frustumCulled = false; group.add(im);
  group.add(createShadows(trees.map(([x, d, sc]) => [x, d, 2.5 * sc, 4.2 * sc])));

  const sheep = new THREE.InstancedMesh(sheepGeometry(), mat, 70);
  for (let i = 0; i < 70; i++) {
    const c = Math.floor(i / 10), d = 775 + c * 62 + r() * 24, x = (c % 2 ? -1 : 1) * (9 + r() * 22);
    sheep.setMatrixAt(i, M(x, heightAt(x, d) + 0.02, -d, 0, r() * 6.28, 0, 0.85 + r() * 0.3));
  }
  sheep.frustumCulled = false; group.add(sheep);

  // a lighthouse on the white cliffs
  const b = new Builder();
  ['#efece2', '#a5202e', '#efece2', '#a5202e', '#efece2'].forEach((c, k) => b.add(new THREE.CylinderGeometry(1.7 - (k + 1) * 0.15, 1.7 - k * 0.15, 3, 16), c, M(0, 1.5 + k * 3, 0)));
  b.add(new THREE.CylinderGeometry(1.35, 1.35, 0.3, 16), '#20242c', M(0, 15.2, 0));
  b.add(new THREE.CylinderGeometry(0.75, 0.75, 1.5, 12), '#ffd890', M(0, 16.1, 0), 1);
  b.add(new THREE.ConeGeometry(1.1, 1.2, 12), '#a5202e', M(0, 17.4, 0));
  const lx = -46, ld = 726, light = new THREE.Mesh(b.build(), mat);
  light.position.set(lx, heightAt(lx, ld) - 0.6, -ld);
  group.add(light);
  return group;
}

/* ---------------------------------------------------------------- the memory line: eight photographs on the kite's string */
export function createMemory() {
  const group = new THREE.Group(), prints = [];
  const geo = new THREE.PlaneGeometry(8.2, 6.5, 14, 10);
  PHOTOS.forEach((ph, i) => {
    const own = { uMap: { value: null }, uOn: { value: 0 }, uK: { value: i * 1.9 } };
    const mesh = new THREE.Mesh(geo, shader({
      own, side: THREE.DoubleSide,
      vertex: /* glsl */ `
        uniform float uK; varying vec2 vUv; varying vec3 vP; varying float vS;
        void main(){
          vUv = uv; vec3 p = position;
          float t = 1.0 - uv.y;
          float sw = sin(uTime * 1.25 + uK) * 0.5 + sin(uTime * 2.7 + uK * 2.0) * 0.18 + 0.25;
          float curl = sin(uTime * 2.1 + uv.x * 3.4 + uK) * 0.16;
          p.z += (sw * 0.9 + curl) * t * t + 0.12 * sin(uv.x * 3.14);
          p.x += sin(uTime * 1.1 + uK) * 0.12 * t;
          vS = (sw * 0.9 + curl * 2.2) * t;
          vec4 w = modelMatrix * vec4(p, 1.0); vP = w.xyz;
          gl_Position = projectionMatrix * viewMatrix * w;
        }`,
      fragment: /* glsl */ `
        uniform sampler2D uMap; uniform float uOn; varying vec2 vUv; varying vec3 vP; varying float vS;
        void main(){
          vec2 sz = vec2(8.2, 6.5); vec2 px = vUv * sz;
          vec4 m = vec4(0.26, 0.26, 0.62, 0.26);
          vec2 q = vec2((px.x - m.x) / (sz.x - m.x - m.y), (px.y - m.z) / (sz.y - m.z - m.w));
          vec3 paper = vec3(0.90, 0.87, 0.80) * (0.94 + 0.1 * texture2D(uNoise, vUv * 3.0).b);
          vec3 c = paper;
          if (q.x > 0.0 && q.x < 1.0 && q.y > 0.0 && q.y < 1.0) {
            vec3 im = texture2D(uMap, vec2(gl_FrontFacing ? q.x : 1.0 - q.x, q.y)).rgb;
            c = gl_FrontFacing ? mix(paper * 0.75, im, uOn) : mix(paper, im, 0.06);
          }
          c *= mix(vec3(1.0), uLight, 0.8) * (1.0 - clamp(vS, -0.5, 0.8) * 0.2);
          c = mix(c, c * uSunCol * 1.6, 0.18);
          vec4 h = haze(vP); gl_FragColor = vec4(mix(c, h.rgb, h.a * 0.85), 1.0); /*out*/
        }`,
    }));
    mesh.position.set(ph.x, ph.y, -ph.d);
    mesh.rotation.y = -0.16;
    group.add(mesh);
    prints.push({ mesh, own, loaded: false, on: false });
  });

  const b = new Builder();
  PHOTOS.forEach((p, i) => { for (const s of [-1, 1]) b.add(box(0.2, 0.7, 0.22), ['#c9342c', '#e8a91e', '#2d6a4f', '#1f4e79'][(i * 2 + (s > 0 ? 1 : 0)) % 4], M(p.x + s * 3.3, p.y + 3.15, -p.d - (s > 0 ? 0.55 : 0) + 0.05, 0, 0, s * 0.08)); });
  group.add(new THREE.Mesh(b.build(), solid()));

  // the photographs are decoded off the main thread and handed to the graphics card one at a time
  const loader = new THREE.ImageBitmapLoader();
  loader.setOptions({ imageOrientation: 'flipY' });
  let nextLoad = 0, after = 0;
  return {
    group,
    load(renderer, time) {
      if (nextLoad > 7 || time < after) return;
      const i = nextLoad++, p = prints[i];
      after = time + 0.35;
      loader.load(`/img/h${i + 1}.webp`, (bitmap) => {
        const tex = new THREE.Texture(bitmap);
        tex.flipY = false; tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4; tex.needsUpdate = true;
        renderer.initTexture(tex);
        p.own.uMap.value = tex; p.on = true;
      });
    },
    update(dt) { prints.forEach((p) => { if (p.on) p.own.uOn.value += (1 - p.own.uOn.value) * Math.min(1, dt * 3); }); },
  };
}
