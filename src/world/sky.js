/* Sky dome, baked cumulus clouds, birds. */
import * as THREE from 'three';
import { shader, rng } from './common.js';

export function createSky() {
  const mat = shader({
    side: THREE.BackSide, depthWrite: false, depthFunc: THREE.LessEqualDepth,
    own: { uMoon: { value: new THREE.Vector3(0.3, 0.46, -1).normalize() } },
    vertex: /* glsl */ `
      varying vec3 vD;
      void main(){ vD = position; vec4 p = projectionMatrix * mat4(mat3(viewMatrix)) * vec4(position, 1.0); gl_Position = p.xyww; }`,
    fragment: /* glsl */ `
      varying vec3 vD; uniform vec3 uMoon;
      void main(){
        vec3 d = normalize(vD);
        float photo = max(uSkyK.x * (1.0 - uSkyMix), uSkyK.y * uSkyMix);
        vec3 c = skyAt(d, 0.0);
        float s = dot(d, uSun);
        float disc = smoothstep(0.9987, 0.99955, s) * (1.0 - uNight) * (1.0 - photo);
        c = mix(c, uSunCol * 1.1 + 0.28, disc * 0.92);
        // thin high cloud
        vec2 uv = d.xz / (abs(d.y) + 0.16);
        float ci = texture2D(uNoise, uv * vec2(0.045, 0.14) + uTime * 0.0012).r * 0.65 + texture2D(uNoise, uv * 0.2 + 0.3).g * 0.35;
        ci = smoothstep(0.5, 0.78, ci) * smoothstep(0.03, 0.2, d.y) * (1.0 - photo);
        c = mix(c, mix(uHor, uSunCol, 0.4) * 1.05, ci * 0.34 * (1.0 - 0.75 * uNight));
        // stars and the moon (wau bulan: the moon kite)
        if (uNight > 0.01) {
          vec2 g = d.xz / (d.y + 0.55) * 46.0; vec2 id = floor(g); vec2 f = fract(g) - 0.5;
          float h = h21(id + 7.0);
          float tw = 0.65 + 0.35 * sin(uTime * (1.0 + h * 3.0) + h * 40.0);
          float m = dot(d, uMoon);
          c += step(0.86, h) * smoothstep(0.11, 0.0, length(f - (h - 0.93) * 2.0)) * tw * uNight * smoothstep(0.04, 0.4, d.y) * 1.1 * (1.0 - smoothstep(0.99915, 0.9993, m));
          float bite = dot(d, normalize(uMoon + vec3(0.002, 0.0235, 0.0)));
          float moon = smoothstep(0.99925, 0.99934, m) * (1.0 - smoothstep(0.99918, 0.99930, bite));
          float seas = texture2D(uNoise, d.xy * 5.5).r * 0.6 + texture2D(uNoise, d.xy * 19.0).g * 0.4;
          c += (vec3(1.0, 0.93, 0.72) * moon * (0.62 + 0.62 * seas) + vec3(0.36, 0.38, 0.62) * min(pow(max(m, 0.0), 160.0), 0.55) * 0.09) * uNight;
        }
        c += (h21(gl_FragCoord.xy) - 0.5) / 190.0;
        gl_FragColor = vec4(c, 1.0);
        /*out*/
      }`,
  });
  const mesh = new THREE.Mesh(new THREE.IcosahedronGeometry(10, 4), mat);
  mesh.frustumCulled = false;
  return mesh;
}

/** groups: 0 Malaysia, 1 the bank you fly through, 2 Britain, 3 the sea of clouds */
export function createClouds(q, atlas) {
  const r = rng(42), list = [];
  const add = (group, n, x, y, d, s) => {
    for (let i = 0; i < n; i++) list.push({
      x: x[0] + r() * (x[1] - x[0]), y: y[0] + r() * (y[1] - y[0]), d: d[0] + r() * (d[1] - d[0]),
      s: s[0] + r() * (s[1] - s[0]), group, v: Math.floor(r() * 4), flip: r() < 0.5 ? -1 : 1,
    });
  };
  add(0, 16, [-330, 330], [64, 150], [330, 560], [90, 190]);
  add(1, Math.round(64 * q), [-74, 74], [4, 84], [545, 735], [30, 66]);
  add(2, 18, [-380, 380], [78, 170], [1050, 1330], [90, 200]);
  add(3, Math.round(120 * q), [-250, 250], [40, 56], [1140, 1480], [44, 92]);
  add(3, 10, [-260, 260], [60, 82], [1400, 1500], [60, 110]);
  list.sort((a, b) => b.d - a.d);

  const geo = new THREE.InstancedBufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, -1, 1, 0, 1, 1, 0]), 3));
  geo.setIndex([0, 1, 2, 1, 3, 2]);
  const A = new Float32Array(list.length * 4), B = new Float32Array(list.length * 3);
  list.forEach((c, i) => { A.set([c.x, c.y, -c.d, c.s * 0.5], i * 4); B.set([c.group, c.v, c.flip], i * 3); });
  geo.setAttribute('aA', new THREE.InstancedBufferAttribute(A, 4));
  geo.setAttribute('aB', new THREE.InstancedBufferAttribute(B, 3));
  geo.instanceCount = list.length;

  const own = { uMap: { value: atlas }, uShow: { value: new THREE.Vector4(1, 1, 1, 0) } };
  const mat = shader({
    own, transparent: true, depthWrite: false, side: THREE.DoubleSide,
    vertex: /* glsl */ `
      attribute vec4 aA; attribute vec3 aB;
      uniform vec4 uShow;
      varying vec2 vUv; varying float vA; varying vec3 vP;
      void main(){
        vec3 c = aA.xyz; c.x += sin(uTime * 0.05 + aA.x) * 3.0;
        vec3 to = c - cameraPosition; float dist = length(to);
        float show = aB.x < 0.5 ? uShow.x : aB.x < 1.5 ? uShow.y : aB.x < 2.5 ? uShow.z : uShow.w;
        vA = show * smoothstep(3.0, 34.0, dist) * (1.0 - smoothstep(420.0, 640.0, dist));
        if (vA < 0.004 || dot(to, vec3(viewMatrix[0][2], viewMatrix[1][2], viewMatrix[2][2])) > 0.0) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }
        vec3 rt = normalize(cross(to, vec3(0.0, 1.0, 0.0)));
        vec3 up = normalize(cross(rt, to));
        vec3 p = c + (rt * position.x * aB.z + up * position.y * 0.62) * aA.w;
        vec2 uv = position.xy * 0.5 + 0.5;
        vUv = (uv * 0.985 + 0.0075 + vec2(mod(aB.y, 2.0), 1.0 - floor(aB.y * 0.5))) * 0.5;
        vP = p;
        gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
      }`,
    fragment: /* glsl */ `
      varying vec2 vUv; varying float vA; varying vec3 vP;
      uniform sampler2D uMap;
      void main(){
        vec4 t = texture2D(uMap, vUv);
        float a = t.a * vA;
        if (a < 0.01) discard;
        vec3 dir = normalize(vP - cameraPosition);
        float s = max(dot(dir, uSun), 0.0);
        vec3 lit = mix(uLight, uSunCol, 0.45) * 1.02;
        vec3 shade = mix(uZen, uMid, 0.62) * 0.92;
        vec3 c = mix(shade, lit, smoothstep(0.12, 0.9, mix(0.72, t.r, smoothstep(0.25, 0.95, t.a))));
        c += uSunCol * pow(s, 8.0) * (1.0 - t.a * 0.6) * 0.8;   // silver lining
        vec4 h = haze(vP);
        c = mix(c, h.rgb, h.a * 0.75);
        gl_FragColor = vec4(c, a * 0.94);
        /*out*/
      }`,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.frustumCulled = false; mesh.renderOrder = 5;
  mesh.userData.show = own.uShow.value;
  return mesh;
}

/** A loose flock of egrets crossing the fields */
export function createBirds() {
  const n = 11, r = rng(5);
  const base = [[0, 0, 0.32], [-1, 0, -0.08], [0, 0, -0.14], [0, 0, 0.32], [0, 0, -0.14], [1, 0, -0.08]];
  const pos = [], off = [];
  for (let i = 0; i < n; i++) {
    const o = [(r() - 0.5) * 26 + i * 1.6, 9 + r() * 7, -(58 + r() * 26), r() * 6.28];
    base.forEach((b) => { pos.push(...b); off.push(...o); });
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(pos), 3));
  geo.setAttribute('aO', new THREE.BufferAttribute(new Float32Array(off), 4));
  const mat = shader({
    side: THREE.DoubleSide,
    vertex: /* glsl */ `
      attribute vec4 aO; varying vec3 vP; varying float vL;
      void main(){
        float flap = sin(uTime * 7.0 + aO.w) * step(-0.3, sin(uTime * 0.6 + aO.w));
        vec3 b = position * vec3(0.62, 1.0, 0.62);
        b.y += abs(position.x) * (0.12 + 0.42 * flap);
        b.x *= 1.0 - 0.18 * abs(flap);
        b.xz = vec2(b.z, -b.x);
        vec3 p = aO.xyz + b;
        p.x = mod(p.x + uTime * 3.4 + 70.0, 140.0) - 70.0;
        p.y += sin(uTime * 0.7 + aO.w) * 0.6;
        vP = p; vL = 0.75 + 0.25 * flap;
        gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
      }`,
    fragment: /* glsl */ `
      varying vec3 vP; varying float vL;
      void main(){ gl_FragColor = vec4(atmos(vec3(0.95, 0.93, 0.88) * uLight * vL, vP), 1.0); /*out*/ }`,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.frustumCulled = false;
  return mesh;
}
