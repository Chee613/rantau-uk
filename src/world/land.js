/* The ground and the grass. The grass is one patch of blades that wraps around the camera forever. */
import * as THREE from 'three';
import { U, shader, rng } from './common.js';

export function createTerrain() {
  // A fan of quads, dense at the camera's feet and wide at the horizon; heights come from the baked texture.
  const nx = 120, nz = 150;
  const pos = new Float32Array((nx + 1) * (nz + 1) * 3);
  let k = 0;
  for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) {
    pos[k++] = (i / nx) * 2 - 1; pos[k++] = 0; pos[k++] = j / nz;
  }
  const idx = new Uint32Array(nx * nz * 6);
  k = 0;
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
    const a = j * (nx + 1) + i, b = a + 1, c = a + nx + 1, d = c + 1;
    idx.set([a, b, c, b, d, c], k); k += 6;
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setIndex(new THREE.BufferAttribute(idx, 1));

  const mat = shader({
    vertex: /* glsl */ `
      varying vec3 vP; uniform vec2 uHead;
      void main(){
        float u = position.x, v = position.z;
        float dz = -46.0 + 560.0 * pow(v, 1.75);
        float hw = 34.0 + 330.0 * pow(v, 0.85);
        vec2 w = cameraPosition.xz + vec2(-uHead.y, uHead.x) * sign(u) * pow(abs(u), 1.25) * hw + uHead * dz;
        vP = vec3(w.x, land(w).r, w.y);
        gl_Position = projectionMatrix * viewMatrix * vec4(vP, 1.0);
      }`,
    fragment: /* glsl */ `
      varying vec3 vP; uniform sampler2D uRock, uGround, uMud, uSnowTex;
      vec3 waterIn(vec3 wp, vec3 v, float chop){
        vec2 n = texture2D(uNoise, wp.xz * 0.05 + uTime * 0.012).rg + texture2D(uNoise, wp.xz * 0.17 - uTime * 0.03).gr - 1.0;
        vec3 N = normalize(vec3(n.x * chop, 1.0, n.y * chop));
        vec3 r = reflect(v, N); r.y = abs(r.y) + 0.01;
        float fr = 0.16 + 0.84 * pow(1.0 - clamp(dot(-v, N), 0.0, 1.0), 3.0);
        vec3 c = mix(uZen * 0.22 + vec3(0.01, 0.02, 0.02), skyBase(normalize(r)), fr);
        return c + uSunCol * pow(max(dot(normalize(r), uSun), 0.0), 240.0) * 1.6;
      }
      void main(){
        vec2 w = vP.xz; float d = -w.y;
        vec4 L = land(w);
        float hx = land(w + vec2(2.0, 0.0)).r - land(w - vec2(2.0, 0.0)).r;
        float hz = land(w + vec2(0.0, 2.0)).r - land(w - vec2(0.0, 2.0)).r;
        vec3 N = normalize(vec3(-hx, 4.0, -hz));
        vec3 view = normalize(vP - cameraPosition);
        float dist = distance(vP, cameraPosition);
        float g = gust(w);
        float fine = texture2D(uNoise, w * 0.09).b;
        float broad = texture2D(uNoise, w * 0.006).r;
        // photographed ground, at two sizes so that it never looks tiled
        vec3 g1 = texture2D(uGround, w * 0.115).rgb, g2 = texture2D(uGround, w.yx * 0.021).rgb;
        float soil = dot(g1, vec3(0.5)) * 0.9 + dot(g2, vec3(0.5)) * 0.9;     // about 0.35 on average
        float detail = clamp(0.30 + soil * 2.0, 0.35, 1.9);
        vec3 mudTex = texture2D(uMud, w * 0.16).rgb;
        vec3 col;
        float wet = 0.0;
        if (d < 520.0) {
          vec4 p = plot(w);
          float cn = canal(w);
          vec3 green = mix(vec3(0.035, 0.11, 0.018), vec3(0.16, 0.22, 0.03), smoothstep(0.15, 0.7, p.x));
          green = mix(green, vec3(0.07, 0.17, 0.03), broad * 0.6);
          col = green * (0.5 + 0.35 * fine + 0.85 * g * smoothstep(6.0, 60.0, dist)) * mix(0.55, 1.15, smoothstep(5.0, 45.0, dist));
          col *= detail;
          vec3 mud = mudTex * vec3(1.25, 1.0, 0.68);
          col = mix(col, mix(mud, vec3(0.07, 0.11, 0.025), 0.55), max(p.z, (1.0 - smoothstep(2.4, 2.9, cn))) * 0.8);
          wet = max(p.y * (1.0 - p.z) * step(0.8, p.w) * (0.75 + 0.25 * step(0.42, fine)), 1.0 - smoothstep(1.45, 1.75, cn)) * step(d, 284.0) * step(abs(w.x), 120.0);
          // hills at the sides are forest
          float hill = smoothstep(0.8, 3.2, vP.y);
          col = mix(col, vec3(0.018, 0.06, 0.02) * (0.5 + 1.3 * texture2D(uNoise, w * 0.035).a), hill); wet *= 1.0 - hill;
          float sand = smoothstep(276.0, 300.0, d + 10.0 * broad);
          col = mix(col, vec3(0.58, 0.47, 0.33) * (0.55 + mudTex.r * 4.0 + 0.2 * fine), sand);
        } else {
          // downs: a patchwork of fields with dark hedges, heather on the tops, chalk on the cliffs
          vec2 q = w / vec2(64.0, 52.0) + 0.16 * (texture2D(uNoise, w * 0.004).rg - 0.5) * 4.0;
          vec2 ci = floor(q), cf = abs(fract(q) - 0.5);
          float id = h21(ci + 40.0);
          float hedge = smoothstep(0.478, 0.492, max(cf.x, cf.y));
          col = mix(vec3(0.09, 0.21, 0.035), vec3(0.28, 0.29, 0.07), id);
          col = mix(col, vec3(0.06, 0.17, 0.05), step(0.7, id));
          col *= (0.62 + 0.4 * fine + 0.6 * g * smoothstep(10.0, 80.0, dist)) * detail;
          col = mix(col, vec3(0.17, 0.07, 0.15), smoothstep(0.56, 0.7, broad) * 0.5 * (1.0 - smoothstep(1180.0, 1260.0, d)));
          col = mix(col, vec3(0.022, 0.045, 0.018), hedge * 0.85 * (1.0 - smoothstep(1220.0, 1270.0, d)));
          float steep = 1.0 - smoothstep(0.50, 0.80, N.y);
          vec3 rk = texture2D(uRock, vec2(w.x * 0.045, vP.y * 0.06)).rgb;
          vec3 chalk = mix(vec3(dot(rk, vec3(0.333))), rk, 0.2) * vec3(2.6, 2.65, 2.6) + 0.26;
          col = mix(col, chalk, steep * (1.0 - smoothstep(720.0, 760.0, d)));
          // the festival field catches its own lights
          float lawn = smoothstep(1280.0, 1340.0, d);
          col = mix(col, vec3(0.050, 0.085, 0.024) * detail, lawn);
          float lane = exp(-abs(w.x - 2.0) * 0.017) * smoothstep(1296.0, 1350.0, d) * (1.0 - smoothstep(1478.0, 1492.0, d));
          col += (vec3(1.0, 0.50, 0.17) * 0.12 + vec3(0.15, 0.17, 0.025)) * lane * uFest * (0.2 + 1.5 * broad) * mix(1.0, detail * detail, 0.75) * (0.4 + 0.9 * smoothstep(1338.0, 1400.0, d));
        }
        if (d > 600.0 && uSnow > 0.001) {
          float sn = snowAt(w) * smoothstep(0.45, 0.75, N.y);
          float drift = texture2D(uSnowTex, w * 0.07).r * 0.6 + texture2D(uSnowTex, w.yx * 0.017).r * 0.4;
          col = mix(col, vec3(0.80, 0.87, 0.97) * (0.42 + 1.25 * drift), sn);
        }
        float sun = max(dot(N, uSun), 0.0);
        col *= uLight * (0.72 + 0.75 * sun) + torch(w) * (0.8 + 0.4 * fine);
        if (wet > 0.01) col = mix(col, waterIn(vP, view, 0.05), wet);
        col = atmos(col, vP);
        gl_FragColor = vec4(col, 1.0);
        /*out*/
      }`,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.frustumCulled = false;
  return mesh;
}

/** size: side of the wrapping patch, count: blades, wide: blade width factor, tall: height factor */
export function createGrass({ size, count, wide = 1, tall = 1, seed = 1 }) {
  const ts = [0, 0.36, 0.7, 1];
  const p = [], idx = [];
  ts.forEach((t, i) => { if (i < 3) p.push(-1, t, 0, 1, t, 0); else p.push(0, 1, 0); });
  idx.push(0, 1, 2, 1, 3, 2, 2, 3, 4, 3, 5, 4, 4, 5, 6);
  const geo = new THREE.InstancedBufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(p), 3));
  geo.setIndex(idx);
  const r = rng(seed), arr = new Float32Array(count * 4);
  for (let i = 0; i < arr.length; i++) arr[i] = r();
  geo.setAttribute('aR', new THREE.InstancedBufferAttribute(arr, 4));
  geo.instanceCount = count;

  const own = { uS: { value: size }, uFwd: { value: new THREE.Vector2(0, -1) }, uW: { value: wide }, uH: { value: tall } };
  const mat = shader({
    own, side: THREE.DoubleSide,
    vertex: /* glsl */ `
      attribute vec4 aR;
      uniform float uS, uW, uH; uniform vec2 uFwd;
      varying vec3 vC; varying vec4 vF;
      void main(){
        vec2 c = cameraPosition.xz + uFwd * uS * 0.40;
        vec2 w = c + (fract(aR.xy - c / uS + 0.5) - 0.5) * uS;
        vec4 L = land(w);
        float d = -w.y, dist = distance(w, cameraPosition.xz);
        float H = L.g * (0.7 + 0.55 * aR.z) * (1.0 - smoothstep(uS * 0.36, uS * 0.5, distance(w, c)));
        float g = gust(w);
        vec3 root, tip; float seed = 0.0;
        if (d < 520.0) {
          vec4 pl = plot(w);
          float side = 1.0 - smoothstep(0.9, 2.4, L.r);
          H *= 1.22 * (1.0 - pl.z) * mix(1.0, step(0.74, aR.w) * 0.5, pl.y) * smoothstep(2.2, 2.9, canal(w)) * side * (1.0 - smoothstep(268.0, 280.0, d));
          float ripe = smoothstep(0.25, 0.72, pl.x) * (1.0 - pl.y);
          root = mix(vec3(0.012, 0.040, 0.006), vec3(0.035, 0.045, 0.008), ripe);
          tip = mix(vec3(0.085, 0.205, 0.028), vec3(0.40, 0.33, 0.085), ripe * (0.5 + 0.5 * aR.z)) * (0.75 + 0.5 * fract(aR.w * 17.0));
        } else {
          float lawn = clamp(L.b - 1.0, 0.0, 1.0);
          H *= mix(0.72, 0.13, lawn) * (1.0 - smoothstep(0.1, 0.6, uFest * lawn)) * (1.0 - 0.5 * lawn * step(2.0, uW));
          root = vec3(0.016, 0.040, 0.010);
          tip = mix(vec3(0.115, 0.22, 0.045), vec3(0.40, 0.36, 0.14), step(0.60, aR.w) * (1.0 - lawn)) * (0.72 + 0.56 * fract(aR.w * 17.0));
          root = mix(root, vec3(0.03, 0.09, 0.016), 1.0 - lawn);
          // wild flowers: poppies, oxeyes, heather
          float sn = snowAt(w);
          H *= 1.0 - smoothstep(0.1, 0.8, sn); tip = mix(tip, vec3(0.85, 0.9, 1.0), sn); root = mix(root, vec3(0.5, 0.56, 0.66), sn);
          seed = (1.0 - step(0.2, sn)) * step(0.987, aR.z) * (1.0 - lawn) * step(0.5, texture2D(uNoise, w * 0.02).r + 0.12);
        }
        H *= uH * (1.0 - smoothstep(8.0, 14.0, cameraPosition.y - L.r));
        if (H < 0.03) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }
        float t = position.y, ph = aR.w * 6.283;
        vec2 face = vec2(cos(aR.z * 41.0), sin(aR.z * 41.0));
        vec2 vd = normalize(w - cameraPosition.xz);
        vec2 side2 = normalize(mix(face, vec2(-vd.y, vd.x), 0.7));
        vec2 bend = uWind * (0.14 + 0.8 * g) * uBlow;
        bend += 0.09 * vec2(sin(uTime * 2.4 + ph + w.x * 0.8), cos(uTime * 2.0 + ph + w.y * 0.6)) * (0.5 + g);
        vec2 dl = w - uPush.xy; float pr = exp(-dot(dl, dl) / (uPush.w * uPush.w));
        bend += dl / (length(dl) + 0.3) * pr * uPush.z * 1.5;
        vec2 off = (bend + face * 0.16) * t * t * H;
        float lawnK = clamp(L.b - 1.0, 0.0, 1.0) * step(520.0, d);
        float wd = (0.024 + dist * 0.0011) * uW * (1.0 - 0.72 * lawnK * step(2.0, uW)) * (1.0 - t * 0.86) * (1.0 + seed * step(0.6, t) * step(t, 0.9) * 0.6);
        vec3 p = vec3(w.x, L.r, w.y);
        p.xz += side2 * position.x * wd + off;
        p.y += t * H - dot(off, off) / H * 0.38;
        float shine = g * g * t;
        vec3 col = mix(root, tip, t * t * 0.85 + 0.15 * t);
        if (seed > 0.5 && t > 0.6) col = aR.w < 0.4 ? vec3(0.75, 0.06, 0.04) : (aR.w < 0.7 ? vec3(0.8, 0.78, 0.7) : vec3(0.36, 0.12, 0.42));
        vec3 vdir = normalize(p - cameraPosition);
        float back = pow(max(dot(vdir, uSun), 0.0), 6.0);
        col *= uLight * (0.72 + 0.6 * t) + torch(w);
        col += tip * uSunCol * (shine * 0.65 + back * t * 1.1 + pr * uPush.z * t * 0.6);
        float lane = exp(-abs(w.x - 2.0) * 0.017) * smoothstep(1296.0, 1350.0, d);
        col += mix(root, tip, 0.5 + 0.5 * t) * vec3(2.6, 1.6, 0.6) * 0.55 * lane * uFest;
        vC = col; vF = haze(p);
        gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
      }`,
    fragment: /* glsl */ `
      varying vec3 vC; varying vec4 vF;
      void main(){ gl_FragColor = vec4(mix(vC, vF.rgb, vF.a), 1.0); /*out*/ }`,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.frustumCulled = false;
  mesh.userData.fwd = own.uFwd.value;
  return mesh;
}

export function createWater() {
  const geo = new THREE.PlaneGeometry(1400, 1400, 1, 1).rotateX(-Math.PI / 2);
  const mat = shader({
    vertex: /* glsl */ `
      varying vec3 vP;
      void main(){ vec4 p = modelMatrix * vec4(position, 1.0); vP = p.xyz; gl_Position = projectionMatrix * viewMatrix * p; }`,
    fragment: /* glsl */ `
      varying vec3 vP;
      void main(){
        vec3 v = vP - cameraPosition; float dist = length(v); v /= dist;
        float river = step(1400.0, -vP.z);
        float fade = 1.0 / (1.0 + dist * 0.012);
        vec2 n = texture2D(uNoise, vP.xz * 0.011 + uTime * vec2(0.006, 0.004)).rg * 1.1
               + texture2D(uNoise, vP.xz * 0.043 - uTime * vec2(0.012, 0.016)).gr
               + texture2D(uNoise, vP.xz * 0.15 + uTime * vec2(0.03, -0.02)).rg * 0.6 - 1.35;
        n *= (0.16 + 0.3 * fade) * mix(1.0, 0.35, river);
        vec3 N = normalize(vec3(n.x, 1.0, n.y));
        vec3 r = reflect(v, N); r.y = abs(r.y) + 0.02; r = normalize(r);
        float fr = 0.04 + 0.96 * pow(1.0 - clamp(dot(-v, N), 0.0, 1.0), 4.0);
        vec3 deep = mix(uZen * 0.30, vec3(0.0, 0.10, 0.12), 0.4) * (0.6 + 0.4 * uLight);
        vec3 c = mix(deep, skyBase(r), fr);
        float s = max(dot(r, uSun), 0.0);
        c += uSunCol * (pow(s, 180.0) * 2.4 + pow(s, 24.0) * 0.12);
        // shallow water at the beach, foam where it meets the land
        float bed = land(vP.xz).r;
        float sh = smoothstep(-6.0, -0.6, bed) * (1.0 - river);
        c = mix(c, vec3(0.10, 0.36, 0.34) * uLight, sh * 0.55);
        float foam = smoothstep(-2.2, -0.4, bed + 0.5 * sin(uTime * 0.7 + vP.x * 0.08)) * step(0.46, texture2D(uNoise, vP.xz * 0.07 + uTime * 0.02).g) * (1.0 - river);
        c = mix(c, vec3(0.92) * uLight, foam * 0.6);
        // whitecaps far out
        float cap = texture2D(uNoise, vP.xz * vec2(0.05, 0.09) - uTime * 0.012).r * 0.6 + texture2D(uNoise, vP.xz * vec2(0.21, 0.33) + uTime * 0.02).g * 0.4;
        c += (1.0 - river) * vec3(0.30) * uLight * smoothstep(0.60, 0.68, cap) * fade * smoothstep(8.0, 60.0, dist);
        // London's lights lie on the river at night
        if (river > 0.5) {
          float col = texture2D(uNoise, vec2(vP.x * 0.035, 0.3)).g;
          float streak = smoothstep(0.46, 0.74, col) * 0.7 * (0.55 + 0.45 * texture2D(uNoise, vec2(vP.x * 0.03, vP.z * 0.22 + uTime * 0.08)).r);
          c += mix(vec3(1.0, 0.55, 0.2), vec3(0.5, 0.7, 1.0), step(0.6, texture2D(uNoise, vec2(vP.x * 0.012, 0.7)).r)) * streak * 0.5 * uNight;
        }
        gl_FragColor = vec4(atmos(c, vP), 1.0);
        /*out*/
      }`,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.y = -0.55;
  mesh.frustumCulled = false;
  return mesh;
}
