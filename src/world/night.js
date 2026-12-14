/* Riverside Fields by night: the market lane, the stage, the crowd, London across the river, fireworks. */
import * as THREE from 'three';
import { U, shader, rng, heightAt } from './common.js';
import { Builder, M, box, solid } from './places.js';
import { LANE_X } from './stations.js';

const STAGE_D = 1474;

const glowFrag = /* glsl */ `
  varying vec3 vC; varying float vA;
  void main(){
    float r = length(gl_PointCoord - 0.5) * 2.0;
    float g = exp(-r * r * 7.0) * 0.55 + smoothstep(0.30, 0.08, r) * 0.9;
    g *= smoothstep(1.0, 0.7, r);
    gl_FragColor = vec4(vC * g * vA, g * vA); /*out*/
  }`;
const glowMat = { transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor };

/** public/world/tent.bin: counts, then positions (mm), light-map coordinates, normals and (u, t, part) */
export function tentGeometry(buf) {
  const [n, m] = new Uint32Array(buf, 0, 2); let o = 8;
  const take = (T, k) => { const a = new T(buf, o, k); o += a.byteLength; return a; };
  const P = take(Int16Array, n * 4), UV = take(Uint16Array, n * 2), N = take(Int8Array, n * 4), A = take(Int8Array, n * 4), I = take(Uint16Array, m);
  const p = new Float32Array(n * 3), v = new Float32Array(n * 3), k = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) for (let j = 0; j < 3; j++) { p[i * 3 + j] = P[i * 4 + j] / 1000; v[i * 3 + j] = N[i * 4 + j] / 127; k[i * 3 + j] = j < 2 ? A[i * 4 + j] / 127 : A[i * 4 + j]; }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(p, 3));
  g.setAttribute('normal', new THREE.BufferAttribute(v, 3));
  g.setAttribute('aK', new THREE.BufferAttribute(k, 3));
  g.setAttribute('uv', new THREE.BufferAttribute(UV, 2, true));
  g.setIndex(new THREE.BufferAttribute(I, 1));
  return g;
}

/** art: { tent (geometry), bake, stalls, crowd } */
export function createFestival(q, art) {
  const group = new THREE.Group(), r = rng(2027);

  const tents = [];
  for (let k = 0; k < 6; k++) for (const s of [-1, 1]) {
    tents.push([LANE_X + s * (15.5 + r() * 1.5), 1378 + k * 16 + r() * 2, s, 1]);
    if (k < 5) tents.push([LANE_X + s * (36 + r() * 6), 1384 + k * 18 + r() * 5, s, 1.15]);
    if (k < 3) tents.push([LANE_X + s * (62 + r() * 8), 1400 + k * 26 + r() * 6, s, 1.3]);
  }
  const tent = new THREE.InstancedMesh(art.tent, shader({
    own: { uBake: { value: art.bake }, uStall: { value: art.stalls } }, side: THREE.DoubleSide,
    vertex: /* glsl */ `
      attribute vec3 aK; varying vec3 vK; varying vec2 vUv; varying vec3 vP; varying vec3 vN; varying vec3 vO; varying float vId; varying float vShop;
      void main(){
        vShop = floor(mod(abs(instanceMatrix[3].x * 1.31 + instanceMatrix[3].z * 2.17), 4.0));
        vec4 w = instanceMatrix * vec4(position, 1.0);
        // a breath of wind in the loose cloth
        if (aK.z < 2.5 && aK.z > 0.5) w.x += sin(uTime * 1.3 + w.z * 0.9 + position.y) * 0.03 * (3.2 - position.y);
        vId = floor(mod(abs(instanceMatrix[3].x * 3.7 + instanceMatrix[3].z * 1.3), 5.0));
        vK = aK; vUv = uv; vP = w.xyz; vO = position; vN = normalize(mat3(instanceMatrix) * normal);
        gl_Position = projectionMatrix * viewMatrix * w;
      }`,
    fragment: /* glsl */ `
      uniform sampler2D uBake, uStall; varying vec3 vK; varying vec2 vUv; varying vec3 vP; varying vec3 vN; varying vec3 vO; varying float vId; varying float vShop;
      void main(){
        vec3 N = normalize(vN); if (!gl_FrontFacing) N = -N;
        vec2 bk = texture2D(uBake, vUv).rg; float glow = bk.r * bk.r * 2.2, sky = bk.g * bk.g;
        vec3 dye = vId < 0.5 ? vec3(0.33, 0.022, 0.022) : vId < 1.5 ? vec3(0.46, 0.20, 0.016) : vId < 2.5 ? vec3(0.014, 0.085, 0.062) : vId < 3.5 ? vec3(0.022, 0.048, 0.150) : vec3(0.30, 0.018, 0.020);
        vec3 cream = vec3(0.56, 0.50, 0.385), warm = vec3(1.0, 0.56, 0.22), c;
        float part = floor(vK.z + 0.5);
        float stain = texture2D(uNoise, vO.xz * 0.09 + vO.y * 0.05 + vId * 0.37).r, weave = texture2D(uNoise, vec2(vO.x + vO.z, vO.y) * 1.3).b;
        if (part < 0.5 || part == 6.0 || part < 2.5) {
          // striped canvas: faded, stained along the hems, stitched where the colours meet
          float s = part < 1.5 ? sin(vK.x * 12.566) : sin((vO.x + vO.z * 1.0) * 3.1416), fw = fwidth(s) + 0.02;
          float stripe = part == 6.0 ? 1.0 : smoothstep(-fw, fw, s);
          c = mix(cream, dye, stripe) * (0.78 + 0.34 * stain) * (0.93 + 0.14 * weave);
          c *= 1.0 - 0.16 * exp(-abs(s) / (fw * 0.6 + 0.04)) * step(fw, 0.6);
          if (part == 2.0) c = mix(c, vec3(0.10, 0.085, 0.05), 0.55 * smoothstep(0.9, 0.0, vO.y) * (0.5 + stain));
          if (part == 1.0) c *= 1.0 - 0.25 * smoothstep(0.80, 0.98, vK.y);                     // the hem of the scallops
        } else if (part == 3.0) { c = mix(dye, cream, step(3.5, vId) * 0.6) * (0.75 + 0.4 * stain); c = mix(c, vec3(0.08, 0.07, 0.045), 0.5 * smoothstep(0.5, 0.0, vO.y)); }
        else if (part == 4.0) c = vec3(0.20, 0.125, 0.070) * (0.7 + 0.6 * weave);
        else c = vK.x < 0.2 ? vec3(0.46, 0.20, 0.10) : vK.x < 0.4 ? vec3(0.16, 0.28, 0.06) : vK.x < 0.6 ? vec3(0.55, 0.50, 0.42) : vK.x < 0.8 ? vec3(0.38, 0.27, 0.13) : vec3(0.60, 0.30, 0.05);
        vec3 lit = c * uLight * (sky * 0.85 + 0.12) + c * uSunCol * max(dot(N, uSun), 0.0) * 0.5 * (1.0 - uNight);
        lit += c * mix(vec3(1.0, 0.44, 0.13), vec3(1.0, 0.66, 0.34), smoothstep(0.15, 1.2, glow)) * pow(glow, 1.15) * uFest * 1.75;
        if (part < 0.5 && !gl_FrontFacing) lit += c * warm * uFest * 1.1;                       // under the roof
        lit += c * vec3(0.55, 0.22, 0.60) * uFest * 0.10 * max(-N.z, 0.0);                      // and a little of the stage
        if (part == 5.0) {
          // looking in: a photograph of the stall
          float id = floor(vShop + 0.5);
          vec3 ph = texture2D(uStall, vec2(vK.x * 0.5 + 0.5, (3.0 - id + 1.0 - vK.y) * 0.25)).rgb;
          lit = ph * (uLight * 0.12 + uFest * 1.45) * (0.75 + 0.25 * smoothstep(0.0, 0.2, 1.0 - abs(vK.x)));
        }
        gl_FragColor = vec4(atmos(lit, vP), 1.0); /*out*/
      }`,
  }), tents.length);
  tents.forEach(([x, d, s, sc], i) => tent.setMatrixAt(i, M(x, heightAt(x, d) - 0.05, -d, 0, s < 0 ? Math.PI / 2 - 0.25 : -Math.PI / 2 + 0.25, 0, sc)));
  tent.frustumCulled = false; group.add(tent);

  /* strings of bulbs across the lane, with paper lanterns between them */
  const bulbs = [], lamps = [];
  const span = (a, b, n, sag, hue) => {
    for (let i = 0; i <= n; i++) {
      const t = i / n;
      bulbs.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t - Math.sin(Math.PI * t) * sag, a[2] + (b[2] - a[2]) * t, hue < 0 ? r() : hue]);
    }
  };
  for (let k = 0; k < 13; k++) {
    const d = 1362 + k * 8.4, y = 12.2, tilt = k % 2 ? 5 : -5;
    span([LANE_X - 14, y, -d], [LANE_X + 14, y, -d - tilt], 24, 2.6, 0.1);
    for (const x of [-8, -2.6, 2.6, 8]) if ((k + Math.round(x)) % 2 === 0) lamps.push([LANE_X + x + r() * 1.4, y - 3.4 - r() * 0.8, -d, 0.55 + r() * 0.3]);
  }
  for (const s of [-1, 1]) {
    for (let k = 0; k < 6; k++) span([LANE_X + s * 14, 12.2, -(1362 + k * 17)], [LANE_X + s * 14, 12.2, -(1379 + k * 17)], 13, 1.7, 0.1);
    for (let k = 0; k < 5; k++) span([LANE_X + s * 14, 12.2, -(1370 + k * 20)], [LANE_X + s * 46, 8.4, -(1382 + k * 18)], 22, 2.6, -1);
    for (let k = 0; k < 4; k++) span([LANE_X + s * 46, 8.4, -(1382 + k * 18)], [LANE_X + s * 74, 8, -(1402 + k * 22)], 18, 2, -1);
  }
  // a pool of light before every stall, and a row of bulbs under the eaves of the near ones
  tents.forEach(([x, d, s, sc], i) => {
    bulbs.push([x - s * 4.6, heightAt(x, d) + 2.6, -d, 2]);
    const a = s < 0 ? Math.PI / 2 - 0.25 : -Math.PI / 2 + 0.25, y = heightAt(x, d) - 0.05 + 2.95 * sc;
    if (sc < 1.1) for (let k = -3; k <= 3; k++) { const lx = k * 1.15 * sc, lz = 3.75 * sc; bulbs.push([x + lx * Math.cos(a) + lz * Math.sin(a), y, -d - lx * Math.sin(a) + lz * Math.cos(a), 0.2]); }
  });
  for (let k = 0; k < 9; k++) bulbs.push([LANE_X + (k % 2 ? 4 : -4), 6, -(1368 + k * 11), 2]);
  const bp = new Float32Array(bulbs.length * 3), bd = new Float32Array(bulbs.length * 2);
  bulbs.forEach((b, i) => { bp.set([b[0], b[1], b[2]], i * 3); bd.set([b[3], r() * 6.28], i * 2); });
  const bgeo = new THREE.BufferGeometry();
  bgeo.setAttribute('position', new THREE.BufferAttribute(bp, 3));
  bgeo.setAttribute('aD', new THREE.BufferAttribute(bd, 2));
  const px = { value: 1 };
  const bulbMesh = new THREE.Points(bgeo, shader({
    own: { uPx: px }, ...glowMat,
    vertex: /* glsl */ `
      attribute vec2 aD; uniform float uPx; varying vec3 vC; varying float vA; varying float vP;
      void main(){
        vec3 p = position; p.y += sin(uTime * 1.1 + p.z * 0.4) * 0.12; p.x += sin(uTime * 0.9 + p.z) * 0.06;
        vec4 mv = viewMatrix * vec4(p, 1.0); float dist = -mv.z;
        float pool = step(1.5, aD.x);
        vC = pool > 0.5 ? vec3(1.0, 0.42, 0.12) : aD.x < 0.45 ? vec3(1.0, 0.66, 0.28) : aD.x < 0.6 ? vec3(1.0, 0.25, 0.16) : aD.x < 0.8 ? vec3(0.3, 0.9, 0.6) : vec3(0.4, 0.6, 1.0);
        vA = uFest * (0.75 + 0.25 * sin(uTime * 3.0 + aD.y)) * smoothstep(340.0, 120.0, dist) * smoothstep(1.0, 5.0, dist);
        vP = pool; vA *= mix(1.0, 0.10, pool);
        gl_PointSize = clamp(uPx * mix(980.0, 15000.0, pool) / max(dist, 0.1), 2.5, mix(110.0, 520.0, pool) * uPx);
        gl_Position = projectionMatrix * mv;
      }`,
    fragment: /* glsl */ `varying vec3 vC; varying float vA; varying float vP;
      void main(){ float r = length(gl_PointCoord - 0.5) * 2.0;
        float b = exp(-r * r * 9.0) * 0.42 + smoothstep(0.24, 0.06, r) * 1.5; float p = pow(max(1.0 - r, 0.0), 2.0) * smoothstep(0.66, 0.46, gl_PointCoord.y);
        float g = mix(b * smoothstep(1.0, 0.6, r), p, vP); gl_FragColor = vec4(vC * g * vA, 1.0); /*out*/ }`,
  }));
  bulbMesh.frustumCulled = false; bulbMesh.renderOrder = 6; group.add(bulbMesh);

  /* poles and the stage */
  const pb = new Builder(), pole = (h) => new THREE.CylinderGeometry(0.12, 0.16, h, 6);
  for (const s of [-1, 1]) {
    for (let k = 0; k < 7; k++) pb.add(pole(10), '#3a2a1c', M(LANE_X + s * 14, 8, -(1362 + k * 17)));
    for (let k = 0; k < 5; k++) pb.add(pole(6), '#3a2a1c', M(LANE_X + s * 46, 5.6, -(1382 + k * 18)));
  }
  const sx = LANE_X, sy = heightAt(LANE_X, STAGE_D), sz = -STAGE_D;
  pb.add(box(30, 2, 10), '#191420', M(sx, sy + 1, sz));
  for (const s of [-1, 1]) {
    pb.add(box(1.1, 15, 1.1), '#22202c', M(sx + s * 14.5, sy + 7.5, sz + 3));
    pb.add(box(4, 9, 2), '#14121c', M(sx + s * 18, sy + 4.5, sz + 2));
  }
  pb.add(box(31, 1.2, 1.2), '#22202c', M(sx, sy + 15, sz + 3));
  group.add(new THREE.Mesh(pb.build(), solid()));
  const screen = new THREE.Mesh(new THREE.PlaneGeometry(26, 11.5), shader({
    vertex: /* glsl */ `varying vec2 vUv; varying vec3 vP; void main(){ vUv = uv; vec4 w = modelMatrix * vec4(position, 1.0); vP = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragment: /* glsl */ `
      varying vec2 vUv; varying vec3 vP;
      void main(){
        // a songket weave: rows of diamonds that light up in waves
        vec2 g = vUv * vec2(26.0, 11.5) * 0.62; vec2 id = floor(g), f = abs(fract(g) - 0.5);
        float di = smoothstep(0.46, 0.40, f.x + f.y);
        float wave = 0.5 + 0.5 * sin(id.x * 0.7 + id.y * 1.1 - uTime * 2.2);
        float ring = 0.5 + 0.5 * sin(length(id - vec2(8.0, 3.5)) * 1.3 - uTime * 2.6);
        vec3 a = mix(vec3(0.55, 0.02, 0.12), vec3(1.0, 0.55, 0.05), wave);
        vec3 c = mix(vec3(0.12, 0.01, 0.10), a * (0.4 + ring), di);
        gl_FragColor = vec4(atmos(c * (0.15 + 1.1 * uFest), vP), 1.0); /*out*/
      }`,
  }));
  screen.position.set(sx, sy + 8, sz - 2); group.add(screen);
  const beamGeo = new THREE.ConeGeometry(5, 60, 20, 1, true).translate(0, -30, 0).rotateX(Math.PI);
  const beams = [];
  for (let i = 0; i < 6; i++) {
    const col = [[1, 0.5, 0.15], [1, 0.2, 0.25], [0.35, 0.5, 1]][i % 3];
    const bm = new THREE.Mesh(beamGeo, shader({
      own: { uCol: { value: new THREE.Vector3(...col) } }, side: THREE.DoubleSide, ...glowMat,
      vertex: /* glsl */ `varying float vT; varying vec3 vN2; varying vec3 vV; void main(){ vT = position.y / 60.0; vec4 w = modelMatrix * vec4(position, 1.0); vN2 = normalize(mat3(modelMatrix) * normal); vV = normalize(cameraPosition - w.xyz); gl_Position = projectionMatrix * viewMatrix * w; }`,
      fragment: /* glsl */ `uniform vec3 uCol; varying float vT; varying vec3 vN2; varying vec3 vV; void main(){ float e = pow(abs(dot(normalize(vN2), normalize(vV))), 2.0); float a = e * pow(clamp(1.0 - vT, 0.0, 1.0), 1.8) * 0.22 * uFest; gl_FragColor = vec4(uCol * a, a); /*out*/ }`,
    }));
    bm.position.set(sx + (i - 2.5) * 5, sy + 2.2, sz + 1); bm.renderOrder = 5; beams.push(bm); group.add(bm);
  }

  /* paper lanterns */
  const lg = new THREE.SphereGeometry(1, 12, 10); lg.scale(1, 0.82, 1);
  const lamp = new THREE.InstancedMesh(lg, shader({
    vertex: /* glsl */ `varying vec3 vP; varying vec3 vN; varying float vY; varying float vId;
      void main(){ vec4 w = instanceMatrix * vec4(position, 1.0); w.x += sin(uTime * 1.1 + w.z) * 0.15; vId = fract(instanceMatrix[3].x * 1.37 + instanceMatrix[3].z * 0.71); vP = w.xyz; vN = normal; vY = position.y; gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragment: /* glsl */ `varying vec3 vP; varying vec3 vN; varying float vY; varying float vId;
      void main(){ vec3 V = normalize(cameraPosition - vP); float f = max(dot(normalize(vN), V), 0.0);
        vec3 dye = vId < 0.4 ? vec3(1.0, 0.12, 0.06) : vId < 0.7 ? vec3(1.0, 0.55, 0.08) : vec3(1.0, 0.82, 0.55);
        vec3 c = dye * (0.86 + 0.14 * sin(vY * 34.0)) * (0.22 * uLight + uFest * (0.55 + 0.75 * f));
        c += vec3(1.0, 0.75, 0.35) * pow(f, 3.0) * uFest * 0.45;
        gl_FragColor = vec4(atmos(c, vP), 1.0); /*out*/ }`,
  }), lamps.length);
  lamps.forEach((l, i) => lamp.setMatrixAt(i, M(l[0], l[1], l[2], 0, 0, 0, l[3])));
  lamp.frustumCulled = false; group.add(lamp);
  // each lantern glows into the night air around it, in the colour of its paper; the lantern itself hides the middle
  const hp = new Float32Array(lamps.length * 3), hc = new Float32Array(lamps.length * 4);
  lamps.forEach((l, i) => {
    const id = (((l[0] * 1.37 + l[2] * 0.71) % 1) + 1) % 1;
    const dye = id < 0.4 ? [1.0, 0.3, 0.12] : id < 0.7 ? [1.0, 0.6, 0.16] : [1.0, 0.8, 0.5];
    hp.set([l[0], l[1], l[2]], i * 3); hc.set([...dye, l[3]], i * 4);
  });
  const hgeo = new THREE.BufferGeometry();
  hgeo.setAttribute('position', new THREE.BufferAttribute(hp, 3)); hgeo.setAttribute('aC', new THREE.BufferAttribute(hc, 4));
  const halo = new THREE.Points(hgeo, shader({
    own: { uPx: px }, ...glowMat,
    vertex: /* glsl */ `attribute vec4 aC; uniform float uPx; varying vec3 vC; varying float vA;
      void main(){ vec3 p = position; p.x += sin(uTime * 1.1 + p.z) * 0.15;
        vec4 mv = viewMatrix * vec4(p, 1.0); float dist = -mv.z;
        vC = aC.rgb; vA = uFest * (0.88 + 0.12 * sin(uTime * 2.3 + p.z * 1.7)) * smoothstep(360.0, 120.0, dist) * smoothstep(1.5, 6.0, dist);
        gl_PointSize = clamp(uPx * 7400.0 * aC.a / max(dist, 0.1), 2.0, 420.0 * uPx); gl_Position = projectionMatrix * mv; }`,
    fragment: /* glsl */ `varying vec3 vC; varying float vA;
      void main(){ float r = length(gl_PointCoord - 0.5) * 2.0;
        float g = (exp(-r * r * 4.5) * 0.42 + exp(-r * r * 18.0) * 0.6) * smoothstep(1.0, 0.55, r);
        gl_FragColor = vec4(vC * g * vA, g * vA); /*out*/ }`,
  }));
  halo.frustumCulled = false; halo.renderOrder = 6; group.add(halo);

  /* the crowd: photographed from behind, in twos and threes, never inside a tent */
  const N = Math.round(380 * q), ca = new Float32Array(N * 4);
  const clear = (x, d) => tents.every(([tx, td, , sc]) => Math.hypot(tx - x, td - d) > 5.6 * sc);
  for (let i = 0, lx = 0, ld = 0; i < N; i++) {
    const front = i < N * 0.45; let x = 0, d = 0, k = 0;
    const friends = i % 5 > 2;
    do {
      d = front ? 1446 + r() * 20 : 1362 + r() * 100;
      x = front ? LANE_X + (r() - 0.5) * 34 : LANE_X + (r() < 0.6 ? (r() - 0.5) * 22 : (r() - 0.5) * 100);
      if (friends && k < 1) { x = lx + (r() < 0.5 ? -1 : 1) * (0.62 + r() * 0.3); d = ld + (r() - 0.5) * 0.6; }
    } while (!clear(x, d) && ++k < 14);
    lx = x; ld = d;
    ca.set([x, heightAt(x, d), -d, r()], i * 4);
  }
  const cg = new THREE.InstancedBufferGeometry();
  cg.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-0.5, 0, 0, 0.5, 0, 0, -0.5, 1, 0, 0.5, 1, 0]), 3));
  cg.setIndex([0, 1, 2, 1, 3, 2]);
  cg.setAttribute('aA', new THREE.InstancedBufferAttribute(ca, 4)); cg.instanceCount = N;
  // where they stand on the grass
  const feet = new THREE.Mesh(cg, shader({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4,
    vertex: /* glsl */ `attribute vec4 aA; varying vec2 vQ; varying vec3 vP;
      void main(){ vec2 q = vec2(position.x * 2.0, position.y * 2.0 - 1.0); vQ = q; vec3 w = aA.xyz + vec3(q.x * 0.42 + sin(uTime * 0.25 + aA.w * 30.0) * 0.12, 0.05, q.y * 0.55 + 0.25); vP = w; gl_Position = distance(aA.xyz, cameraPosition) < 10.0 ? vec4(2.0, 2.0, 2.0, 1.0) : projectionMatrix * viewMatrix * vec4(w, 1.0); }`,
    fragment: /* glsl */ `varying vec2 vQ; varying vec3 vP; void main(){ float a = smoothstep(1.0, 0.1, length(vQ)) * 0.62 * (1.0 - haze(vP).a); if (a < 0.01) discard; gl_FragColor = vec4(vec3(0.004, 0.005, 0.007), a); /*out*/ }`,
  }));
  feet.frustumCulled = false; feet.renderOrder = 1; group.add(feet);
  const crowd = new THREE.Mesh(cg, shader({
    own: { uWho: { value: art.crowd } }, side: THREE.DoubleSide, alphaToCoverage: true,
    vertex: /* glsl */ `attribute vec4 aA; varying vec2 vQ; varying vec2 vCell; varying float vR; varying vec3 vP;
      void main(){ vec3 p = aA.xyz; vec3 to = normalize(vec3(cameraPosition.x - p.x, 0.0, cameraPosition.z - p.z)); vec3 rt = vec3(to.z, 0.0, -to.x);
        float who = floor(fract(aA.w * 91.7) * 16.0), flip = step(0.5, fract(aA.w * 37.3)) * 2.0 - 1.0;
        // nobody dances on one leg: a slow sway, and a spring in the step of those with their arms up
        float up = position.y * position.y, jig = who == 5.0 || who == 12.0 || who == 7.0 ? abs(sin(uTime * 3.4 + aA.w * 40.0)) * 0.07 : 0.0;
        p.x += sin(uTime * 0.25 + aA.w * 30.0) * 0.12;
        vec3 w = p + rt * (position.x * 1.2 * flip + sin(uTime * (0.9 + aA.w) + aA.w * 50.0) * 0.035 * up) + vec3(0.0, position.y * 2.4 * (0.92 + 0.14 * fract(aA.w * 7.0)) + jig, 0.0);
        if (distance(p, cameraPosition) < 10.0) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }
        vQ = vec2(position.x + 0.5, position.y); vCell = vec2(mod(who, 8.0), 1.0 - floor(who / 8.0)); vR = aA.w; vP = w; gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.0); }`,
    fragment: /* glsl */ `uniform sampler2D uWho; varying vec2 vQ; varying vec2 vCell; varying float vR; varying vec3 vP;
      void main(){
        vec2 uv = (vCell + vec2(0.01 + vQ.x * 0.98, vQ.y)) * vec2(0.125, 0.5);
        vec4 t = texture2D(uWho, uv);
        float a = clamp((t.a - 0.5) / max(fwidth(t.a), 0.06) + 0.5, 0.0, 1.0); if (a < 0.1) discard;
        // the stage is in front of them, so the light comes round their edges
        float edge = 1.0 - smoothstep(0.45, 1.0, textureLod(uWho, uv, 3.6).a);
        vec3 warm = vec3(1.0, 0.58, 0.27), far = mix(vec3(1.0, 0.5, 0.3), vec3(0.85, 0.35, 0.75), 0.5 + 0.5 * sin(uTime * 0.6 + vP.x * 0.05));
        vec3 c = t.rgb * (0.75 + 0.5 * fract(vR * 17.0));
        c = c * (uLight * 0.62 + warm * uFest * (0.18 + 0.26 * vQ.y)) + (c * 1.3 + 0.03) * far * uFest * edge * (0.25 + 1.0 * vQ.y);
        gl_FragColor = vec4(atmos(c, vP), a); /*out*/ }`,
  }));
  crowd.frustumCulled = false; group.add(crowd);

  return { group, px, update(t) { beams.forEach((b, i) => { b.rotation.z = Math.sin(t * 0.5 + i * 1.3) * 0.45; b.rotation.x = 0.25 + Math.sin(t * 0.37 + i) * 0.22; }); } };
}

/* ---------------------------------------------------------------- London, across the river */
export function createLondon() {
  const group = new THREE.Group();
  const layer = (list, d, seed) => {
    const b = new Builder();
    list.forEach((s) => b.add(new THREE.ShapeGeometry(s, 10), '#ffffff', M(0, 2.4, 0)));
    const m = new THREE.Mesh(b.build(), shader({
      side: THREE.DoubleSide, own: { uSeed: { value: seed } },
      vertex: /* glsl */ `varying vec3 vP; void main(){ vec4 w = modelMatrix * vec4(position, 1.0); vP = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
      fragment: /* glsl */ `varying vec3 vP; uniform float uSeed;
        void main(){
          vec3 base = mix(vec3(0.16, 0.17, 0.22) * uLight, vec3(0.012, 0.016, 0.04), uNight);
          vec2 g = vec2(vP.x * 0.92 + uSeed, vP.y * 0.78); vec2 id = floor(g), f = abs(fract(g) - 0.5);
          float bl = h21(floor(id / vec2(5.0, 40.0)) + uSeed);
          float on = step(0.60 + 0.25 * bl, h21(id + uSeed)) * step(max(f.x * 1.3, f.y), 0.30) * step(4.0, vP.y);
          vec3 w = mix(vec3(1.0, 0.62, 0.25), vec3(0.75, 0.85, 1.0), step(0.75, h21(id + 4.0)));
          vec3 c = atmos(base, vP);
          c += w * on * (0.10 + 0.75 * uNight) * (0.55 + 0.45 * h21(id * 1.7));
          gl_FragColor = vec4(c, 1.0); /*out*/ }`,
    }));
    m.position.z = -d; m.frustumCulled = false; group.add(m);
  };
  const poly = (pts) => { const s = new THREE.Shape(); pts.forEach(([x, y], i) => (i ? s.lineTo(x, y) : s.moveTo(x, y))); s.closePath(); return s; };
  const rect = (x, w, h) => poly([[x - w / 2, -4], [x + w / 2, -4], [x + w / 2, h], [x - w / 2, h]]);
  const r = rng(66), back = [], front = [];
  for (let x = -250; x < 250; x += 5 + r() * 6) back.push(rect(x, 5 + r() * 8, 7 + r() * 15 + (Math.abs(x - 60) < 45 ? r() * 20 : 0)));
  for (let x = -250; x < 250; x += 6 + r() * 7) front.push(rect(x, 6 + r() * 9, 4 + r() * 8));
  [[92, 9, 46], [104, 8, 40], [80, 7, 34]].forEach(([x, w, h]) => back.push(rect(x, w, h)));
  back.push(poly([[88, 46], [96, 46], [92, 54]]));
  back.push(poly([[38, -2], [54, -2], [47.6, 62], [46.6, 56], [45.4, 64]]));                       // the Shard
  const gk = new THREE.Shape(); gk.moveTo(13, -2); gk.bezierCurveTo(9.5, 14, 11.5, 30, 18, 39); gk.bezierCurveTo(24.5, 30, 26.5, 14, 23, -2); gk.closePath(); back.push(gk);
  back.push(poly([[27, -2], [34, -2], [36, 34], [25.5, 32]]));
  back.push(rect(-118, 3.4, 30), rect(-118, 6, 22), rect(-118, 1, 40));                             // the BT Tower
  const sp = new THREE.Shape(); sp.moveTo(-34, -2); sp.lineTo(-34, 11); sp.lineTo(-27, 11); sp.lineTo(-27, 16); sp.bezierCurveTo(-27, 25, -15, 25, -15, 16); sp.lineTo(-15, 11); sp.lineTo(-8, 11); sp.lineTo(-8, -2); sp.closePath();
  front.push(sp, rect(-21, 1.6, 28), rect(-21, 0.5, 31.5), rect(-33, 2.4, 17), rect(-9, 2.4, 17));   // St Paul's
  front.push(rect(-66, 6, 30), rect(-66, 7, 31.5), poly([[-69.2, 31.5], [-62.8, 31.5], [-65.2, 40], [-65.8, 46], [-66.2, 46], [-66.8, 40]]), rect(-84, 30, 9)); // Elizabeth Tower
  for (let k = 0; k < 8; k++) front.push(poly([[-98 + k * 4, 9], [-96 + k * 4, 9], [-97 + k * 4, 13]]));
  front.push(rect(-102, 7, 22), poly([[-105.5, 22], [-98.5, 22], [-98.5, 24], [-105.5, 24]]));
  for (const x of [66, 88]) front.push(rect(x, 5, 19), poly([[x - 2.8, 19], [x + 2.8, 19], [x, 26]])); // Tower Bridge
  front.push(rect(77, 24, 6.5), poly([[64, 15.4], [90, 15.4], [90, 16.6], [64, 16.6]]), poly([[46, 5.4], [64, 14], [64, 12], [48, 4]]), poly([[108, 5.4], [90, 14], [90, 12], [106, 4]]));
  layer(back, 1628, 3.7);
  layer(front, 1604, 9.1);

  const pts = [], cols = [], eye = [-134, 26, 22], r2 = rng(9);
  const add = (x, y, d, c) => { pts.push(x, y, -d); cols.push(...c); };
  for (let i = 0; i < 64; i++) { const a = (i / 64) * Math.PI * 2; add(eye[0] + Math.cos(a) * eye[2], eye[1] + Math.sin(a) * eye[2], 1598, [1, 0.25, 0.4, 1]); }
  for (let i = 0; i < 12; i++) for (let k = 1; k < 5; k++) { const a = (i / 12) * Math.PI * 2; add(eye[0] + Math.cos(a) * eye[2] * k / 5, eye[1] + Math.sin(a) * eye[2] * k / 5, 1598, [0.7, 0.25, 0.5, 0.35]); }
  add(-66, 30.2, 1598, [1, 0.9, 0.6, 3.2]);
  add(45.4, 66, 1620, [1, 0.2, 0.2, 1.4]);
  for (let i = 0; i < 70; i++) add(-240 + i * 7 + r2() * 4, 3.4, 1592, [1, 0.65, 0.3, 0.9]);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(pts), 3));
  g.setAttribute('aC', new THREE.BufferAttribute(new Float32Array(cols), 4));
  const px = { value: 1 };
  const glow = new THREE.Points(g, shader({
    own: { uPx: px }, ...glowMat,
    vertex: /* glsl */ `attribute vec4 aC; uniform float uPx; varying vec3 vC; varying float vA;
      void main(){ vec4 mv = viewMatrix * vec4(position, 1.0); vC = aC.rgb; vA = (0.06 + 0.94 * uNight) * min(aC.a, 1.0); gl_PointSize = clamp(uPx * 1500.0 * aC.a / max(-mv.z, 0.1), 1.5, 60.0 * uPx); gl_Position = projectionMatrix * mv; }`,
    fragment: glowFrag,
  }));
  glow.frustumCulled = false; group.add(glow);
  return { group, px };
}

/* ---------------------------------------------------------------- fireworks */
export function createFireworks() {
  const B = 7, N = 150, r = rng(4);
  const pos = new Float32Array(B * N * 3), dat = new Float32Array(B * N * 3);
  for (let b = 0; b < B; b++) for (let i = 0; i < N; i++) {
    const u = r() * 2 - 1, a = r() * 6.283, s = Math.sqrt(1 - u * u), sp = 0.75 + r() * 0.3, k = (b * N + i) * 3;
    pos.set([Math.cos(a) * s * sp, u * sp, Math.sin(a) * s * sp], k); dat.set([b, r(), r()], k);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('aD', new THREE.BufferAttribute(dat, 3));
  const own = {
    uB: { value: Array.from({ length: B }, () => new THREE.Vector4(0, 0, 0, -99)) },
    uC: { value: Array.from({ length: B }, () => new THREE.Vector3(1, 1, 1)) },
    uPx: { value: 1 },
  };
  const mesh = new THREE.Points(g, shader({
    own, ...glowMat,
    vertex: /* glsl */ `
      attribute vec3 aD; uniform vec4 uB[7]; uniform vec3 uC[7]; uniform float uPx; varying vec3 vC; varying float vA;
      void main(){
        int i = int(aD.x + 0.5); vec4 b = uB[i]; float age = uTime - b.w;
        if (age < 0.0 || age > 3.2) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); gl_PointSize = 0.0; return; }
        float e = 1.0 - exp(-age * 2.1);
        vec3 p = b.xyz + position * e * 24.0; p.y -= age * age * 1.5;
        vC = mix(vec3(1.0, 0.9, 0.7), uC[i], smoothstep(0.0, 0.5, age));
        vA = (1.0 - smoothstep(1.3, 3.1, age)) * (0.75 + 0.45 * sin(age * 30.0 + aD.y * 40.0) * smoothstep(1.0, 2.2, age));
        vec4 mv = viewMatrix * vec4(p, 1.0);
        gl_PointSize = clamp(uPx * (620.0 + 300.0 * aD.z) / max(-mv.z, 0.1), 1.5, 40.0 * uPx);
        gl_Position = projectionMatrix * mv;
      }`,
    fragment: glowFrag,
  }));
  // above the photographs too: a firework clicked over the filmed festival bursts in its sky
  mesh.frustumCulled = false; mesh.renderOrder = 6.45;
  let next = 0;
  const palette = [[1, 0.25, 0.15], [1, 0.75, 0.15], [0.3, 0.8, 1], [1, 0.35, 0.6], [0.45, 1, 0.5]];
  function burst(x, y, d) {
    own.uB.value[next].set(x, y, -d, U.uTime.value);
    own.uC.value[next].set(...palette[Math.floor(Math.random() * palette.length)]);
    next = (next + 1) % B;
  }
  return { mesh, burst, px: own.uPx };
}
