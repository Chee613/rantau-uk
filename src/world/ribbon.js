/*
  A glowing ribbon trails from the wau's tail when it moves fast, and always when you fly it yourself.
  The trail is remembered relative to the camera, so it follows the kite's own movement on screen and not
  the camera's journey through the world.
*/
import * as THREE from 'three';
import { shader } from './common.js';

const N = 34;   // points along the ribbon

export function createRibbon() {
  const local = Array.from({ length: N }, () => new THREE.Vector3());
  const pos = new Float32Array(N * 2 * 3), along = new Float32Array(N * 2), side = new Float32Array(N * 2);
  for (let i = 0; i < N; i++) { along[i * 2] = along[i * 2 + 1] = i / (N - 1); side[i * 2] = -1; side[i * 2 + 1] = 1; }
  const index = [];
  for (let i = 0; i < N - 1; i++) { const a = i * 2; index.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3).setUsage(THREE.DynamicDrawUsage));
  geo.setAttribute('aAlong', new THREE.BufferAttribute(along, 1));
  geo.setAttribute('aSide', new THREE.BufferAttribute(side, 1));
  geo.setIndex(index);
  const own = { uK: { value: 0 } };
  const mesh = new THREE.Mesh(geo, shader({
    own, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    vertex: /* glsl */ `attribute float aAlong, aSide; varying float vT, vS;
      void main(){ vT = aAlong; vS = aSide; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragment: /* glsl */ `uniform float uK; varying float vT, vS;
      void main(){
        // the logo's sunrise, gold at the kite, through coral and crimson to violet at the end
        vec3 c = mix(vec3(1.0, 0.86, 0.42), vec3(1.0, 0.42, 0.18), smoothstep(0.0, 0.35, vT));
        c = mix(c, vec3(0.82, 0.12, 0.3), smoothstep(0.3, 0.7, vT)); c = mix(c, vec3(0.42, 0.16, 0.7), smoothstep(0.65, 1.0, vT));
        float a = pow(1.0 - vT, 1.4) * (1.0 - vS * vS) * uK;
        gl_FragColor = vec4(c * a * 0.85, a); /*out*/
      }`,
  }));
  mesh.frustumCulled = false; mesh.renderOrder = 6.8; mesh.visible = false;

  const at = new THREE.Vector3(), t = new THREE.Vector3(), n = new THREE.Vector3(), w = new THREE.Vector3();
  let ready = false, k = 0; const prev = new THREE.Vector2(), cur = new THREE.Vector2();
  /** head: the tail of the kite in world space; want: 0..1, how much ribbon there should be */
  function update(camera, head, want, dt) {
    at.copy(head).applyMatrix4(camera.matrixWorldInverse);
    if (!ready) { local.forEach((v) => v.copy(at)); ready = true; }
    // each point eases toward the one ahead of it: a ribbon that is pulled, not a line of dots
    local[0].copy(at);
    const follow = 1 - Math.exp(-dt * 30);
    for (let i = 1; i < N; i++) local[i].lerp(local[i - 1], follow);
    // how fast the head crosses the screen decides how much ribbon shows
    cur.set(at.x, at.y).divideScalar(Math.max(0.05, -at.z));
    const speed = cur.distanceTo(prev) / Math.max(dt, 1e-3); prev.copy(cur);
    const target = Math.max(want, Math.min(1, Math.max(0, (speed - 0.3) / 0.9)));
    k += (target - k) * (1 - Math.exp(-dt * (target > k ? 8 : 2.5)));
    own.uK.value = k; mesh.visible = k > 0.01;
    if (!mesh.visible) return;
    for (let i = 0; i < N; i++) {
      const a = local[Math.max(0, i - 1)], b = local[Math.min(N - 1, i + 1)];
      t.copy(a).sub(b); if (t.lengthSq() < 1e-8) t.set(1, 0, 0);
      n.copy(t).cross(local[i]).normalize();                       // across the ribbon, facing the camera
      const half = 0.17 * (1 - i / N) * (0.6 + 0.4 * Math.sin(i * 0.5 - performance.now() / 160));
      w.copy(local[i]).addScaledVector(n, -half).applyMatrix4(camera.matrixWorld); w.toArray(pos, i * 6);
      w.copy(local[i]).addScaledVector(n, half).applyMatrix4(camera.matrixWorld); w.toArray(pos, i * 6 + 3);
    }
    geo.attributes.position.needsUpdate = true;
  }
  return { mesh, update };
}
