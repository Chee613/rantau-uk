/*
  Fly it yourself: the world carries you along the whole journey while you steer the wau
  through thirteen lantern rings, one for each Malaysian state.
*/
import * as THREE from 'three';
import { U, shader, clamp } from './common.js';

export const STATES = ['Kelantan', 'Terengganu', 'Pahang', 'Perlis', 'Kedah', 'Pulau Pinang', 'Perak', 'Selangor', 'Negeri Sembilan', 'Melaka', 'Johor', 'Sabah', 'Sarawak'];
const START = 0.02, SPEED = 26;

export function createFlight({ scene, path, frame, kite }) {
  const group = new THREE.Group();
  group.visible = false;
  scene.add(group);
  const a = new THREE.Vector3(), b = new THREE.Vector3(), l = new THREE.Vector3();

  const torus = new THREE.TorusGeometry(3.7, 0.15, 8, 64);
  const dots = new Float32Array(26 * 3);
  for (let i = 0; i < 26; i++) { const t = (i / 26) * Math.PI * 2; dots.set([Math.cos(t) * 3.7, Math.sin(t) * 3.7, 0], i * 3); }
  const dotGeo = new THREE.BufferGeometry();
  dotGeo.setAttribute('position', new THREE.BufferAttribute(dots, 3));

  const gates = STATES.map((name, i) => {
    const own = { uHit: { value: -1 }, uCol: { value: new THREE.Color(i % 3 === 0 ? '#ff5a2c' : i % 3 === 1 ? '#ffc53a' : '#fff0c8') }, uPx: { value: 1 } };
    const ring = new THREE.Mesh(torus, shader({
      own, transparent: true, depthWrite: false,
      vertex: /* glsl */ `uniform float uHit; varying float vA; void main(){ float h = uHit < 0.0 ? 0.0 : uTime - uHit; vec3 p = position * (1.0 + h * 1.4); vA = exp(-h * 3.0); gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0); }`,
      fragment: /* glsl */ `uniform vec3 uCol; varying float vA; void main(){ gl_FragColor = vec4(uCol * 1.1, vA); /*out*/ }`,
    }));
    const pts = new THREE.Points(dotGeo, shader({
      own, transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor,
      vertex: /* glsl */ `uniform float uHit, uPx; varying float vA; void main(){ float h = uHit < 0.0 ? 0.0 : uTime - uHit; vec3 p = position * (1.0 + h * 2.6); p.z += sin(position.x * 9.0) * h * 3.0; vec4 mv = modelViewMatrix * vec4(p, 1.0); vA = exp(-h * 2.2) * (0.8 + 0.2 * sin(uTime * 5.0 + position.x * 4.0)); gl_PointSize = clamp(uPx * 900.0 / max(-mv.z, 0.1), 4.5, 80.0 * uPx); gl_Position = projectionMatrix * mv; }`,
      fragment: /* glsl */ `uniform vec3 uCol; varying float vA; void main(){ float r = length(gl_PointCoord - 0.5) * 2.0; float g = exp(-r * r * 8.0) * 0.7 + smoothstep(0.3, 0.1, r); gl_FragColor = vec4(mix(uCol, vec3(1.0, 0.9, 0.7), 0.4) * g * vA, 1.0); /*out*/ }`,
    }));
    const g = new THREE.Group();
    g.add(ring, pts); ring.frustumCulled = pts.frustumCulled = false; ring.renderOrder = pts.renderOrder = 7;
    group.add(g);
    return { name, g, own, P: 0, state: 0 };
  });

  /** set the rings out at equal distances along the flight */
  function place(end) {
    const N = 900, at = [];
    let len = 0;
    path(START, a, l);
    for (let i = 1; i <= N; i++) {
      const p = START + (end - START) * (i / N);
      path(p, b, l); len += a.distanceTo(b); a.copy(b); at.push([p, len]);
    }
    gates.forEach((gate, i) => {
      const want = 70 + (len - 110) * (i / (gates.length - 1));
      gate.P = (at.find(([, s]) => s >= want) || at[N - 1])[0];
      const f = frame(gate.P, Math.sin(i * 2.3 + 0.6) * 0.5, 0.2 + Math.cos(i * 1.9) * 0.3);
      gate.g.position.copy(f.point); gate.g.quaternion.copy(f.quat);
      gate.state = 0; gate.own.uHit.value = -1;
    });
  }

  let on = false, P = 0, hits = 0, cb = {}, END = 12;
  return {
    get on() { return on; },
    /** the next ring to catch */
    get next() { return gates.find((g) => g.state === 0); },
    start(callbacks, end) { cb = callbacks; END = end - 0.02; place(end - 0.02); on = true; P = START; hits = 0; group.visible = true; return P; },
    stop() { on = false; group.visible = false; },
    setPx(v) { gates.forEach((g) => (g.own.uPx.value = v)); },
    advance(dt) {
      path(P, a, l); path(Math.min(END, P + 0.01), b, l);
      const perP = Math.max(20, a.distanceTo(b) / 0.01);
      P += (SPEED * dt) / perP;
      for (const g of gates) {
        if (g.state === 0 && P >= g.P) {
          const hit = kite.distanceTo(g.g.position) < 4.4;
          g.state = hit ? 1 : 2;
          if (hit) { hits++; g.own.uHit.value = U.uTime.value; }
          cb.gate?.(g.name, hit, hits);
        }
        g.g.visible = g.state === 1 ? U.uTime.value - g.own.uHit.value < 2 : g.state === 0 && g.P - P < 2.2;
      }
      if (P >= END) { on = false; cb.end?.(hits); }
      return clamp(P, 0, END);
    },
  };
}
