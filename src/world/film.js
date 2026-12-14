/*
  What the story needs on top of the landscape: the people (photographs cut out, and lit by the scene they stand in),
  the photograph of a snowy London street, falling snow, the stranger's lamp, and the string that leads home.
*/
import * as THREE from 'three';
import { U, shader, rng } from './common.js';

const glow = { transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor };

/** where each figure is in /film/people.webp (x, y, w, h), how wide it is for its height, where its feet and its string hand are */
export const WHO = {
  mak: { r: [0.00829, 0.01172, 0.29144, 0.97656], asp: 0.422, feet: 0.334, hand: [0.948, 0.16] },
  phone: { r: [0.30801, 0.01172, 0.26312, 0.97656], asp: 0.381, feet: 0.356, hand: [0.864, 0.402] },
  friend: { r: [0.57942, 0.01172, 0.41022, 0.97656], asp: 0.594, feet: 0.686, hand: [0.083, 0.352] },
};

export function createPeople(tex, normals) {
  const group = new THREE.Group();
  const geo = new THREE.PlaneGeometry(1, 1).translate(0.5, 0.5, 0), spotGeo = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
  /** lamp and cool are a warm and a cold light near the figure */
  function add(who, { x, y, d, h, lamp = [0, 0, 0], lampK = 0, flame = 0, shade = 0.5 }) {
    const v = (a) => ({ value: new THREE.Vector3(...a) });
    const own = { uMap: { value: tex }, uNor: { value: normals }, uRect: { value: new THREE.Vector4(...who.r) }, uShape: { value: new THREE.Vector3(who.asp, who.feet, h) }, uA: { value: 1 }, uLamp: v(lamp), uLampK: { value: lampK }, uFlame: { value: flame }, uCool: v([0, 0, 0]), uCoolK: { value: 0 } };
    const mesh = new THREE.Mesh(geo, shader({
      own, transparent: true, side: THREE.DoubleSide,
      vertex: /* glsl */ `
        uniform vec4 uRect; uniform vec3 uShape; varying vec2 vUv; varying vec3 vP, vRt, vTo;
        void main(){
          vec3 o = modelMatrix[3].xyz;
          vTo = normalize(vec3(cameraPosition.x - o.x, 0.0, cameraPosition.z - o.z)); vRt = vec3(vTo.z, 0.0, -vTo.x);
          float sway = sin(uTime * 0.8 + o.x) * 0.010 * position.y * position.y;
          vec3 w = o + (vRt * ((position.x - uShape.y) * uShape.x + sway) + vec3(0.0, position.y, 0.0)) * uShape.z;
          vUv = vec2(uRect.x + position.x * uRect.z, 1.0 - uRect.y - (1.0 - position.y) * uRect.w); vP = w;
          gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.0);
        }`,
      fragment: /* glsl */ `
        uniform sampler2D uMap, uNor; uniform float uA, uLampK, uCoolK, uFlame; uniform vec3 uLamp, uCool; varying vec2 vUv; varying vec3 vP, vRt, vTo;
        void main(){
          vec4 t = texture2D(uMap, vUv);
          float a = smoothstep(0.30, 0.75, t.a); if (a < 0.02) discard;
          vec2 n = (texture2D(uNor, vUv).rg * 255.0 - 128.0) / 127.0;
          vec3 N = normalize(vRt * n.x + vec3(0.0, 1.0, 0.0) * n.y + vTo * sqrt(max(1.0 - dot(n, n), 0.02)));
          float rim = pow(1.0 - max(dot(N, vTo), 0.0), 2.0);
          vec3 light = uLight * (0.40 + 0.16 * N.y);
          light += uSunCol * max(dot(N, uSun), 0.0) * 0.8;
          vec3 L = uLamp - vP; float q = length(L); light += vec3(1.0, 0.60, 0.28) * uLampK * max(dot(N, L / q) * 0.7 + 0.3, 0.0) / (0.6 + q * q * 0.22);
          vec3 C = uCool - vP; float k = length(C); light += vec3(0.62, 0.80, 1.0) * uCoolK * max(dot(N, C / max(k, 0.01)) * 0.8 + 0.2, 0.0) * 0.55 / (0.30 + k * k * 2.4);
          vec3 c = t.rgb * light * 1.35 + (t.rgb * 0.8 + 0.06) * uSunCol * rim * 0.8 * max(dot(-vTo, uSun), 0.0);
          c += (t.rgb + 0.15) * vec3(1.0, 0.72, 0.34) * exp(-q * q * 34.0) * uLampK * uFlame;      // the glass of a lantern
          vec4 h = haze(vP); c = mix(c, h.rgb, h.a * 0.6);
          gl_FragColor = vec4(c, a * uA); /*out*/
        }`,
    }));
    mesh.position.set(x, y, -d); mesh.frustumCulled = false; mesh.renderOrder = 3;
    group.add(mesh);
    // where the feet meet the ground
    const spot = new THREE.Mesh(spotGeo, shader({
      own: { uA: own.uA, uShade: { value: shade } }, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -8,
      vertex: /* glsl */ `varying vec2 vQ; void main(){ vQ = position.xz * 2.0; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
      fragment: /* glsl */ `uniform float uA, uShade; varying vec2 vQ; void main(){ float a = pow(max(1.0 - length(vQ), 0.0), 1.3) * uShade * uA; gl_FragColor = vec4(vec3(0.004, 0.005, 0.008), a); /*out*/ }`,
    }));
    spot.scale.set(0.62 * h, 1, 0.42 * h); spot.position.y = 0.03; spot.renderOrder = 2.8; mesh.add(spot);
    const side = new THREE.Vector3();
    return {
      mesh, own,
      /** the hand that holds the string (or a lantern), as the camera sees it now */
      hand(camera, out) {
        side.copy(camera.position).sub(mesh.position).setY(0).normalize();
        return out.copy(mesh.position).addScaledVector(new THREE.Vector3(side.z, 0, -side.x), (who.hand[0] - who.feet) * who.asp * h).addScaledVector(new THREE.Vector3(0, 1, 0), (1 - who.hand[1]) * h);
      },
    };
  }
  return { group, add };
}

/** A photograph that fills the frame, over the world and behind the wau. */
export function createPlate() {
  const own = { uMap: { value: null }, uA: { value: 0 }, uZoom: { value: 1 }, uView: { value: 1.6 }, uMapAspect: { value: 1.563 }, uPan: { value: new THREE.Vector2() } };
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), shader({
    own, transparent: true, depthTest: false, depthWrite: false,
    vertex: /* glsl */ `varying vec2 vQ; void main(){ vQ = position.xy; gl_Position = vec4(position.xy, 0.0, 1.0); }`,
    fragment: /* glsl */ `
      uniform sampler2D uMap; uniform float uA, uZoom, uView, uMapAspect; uniform vec2 uPan; varying vec2 vQ;
      void main(){
        vec2 q = vQ / uZoom; float k = uView / uMapAspect;
        if (k > 1.0) q.y /= k; else q.x *= k;
        // the far end of the path moves less than the near end: a little depth out of a flat picture
        q += uPan * (0.35 + 0.9 * smoothstep(0.35, -1.0, vQ.y));
        vec3 c = texture2D(uMap, clamp(q * 0.5 * 0.97 + 0.5, 0.0, 1.0)).rgb;
        float lamp = exp(-dot(q - vec2(-0.03, 0.78), (q - vec2(-0.03, 0.78)) * 5.0));
        c += vec3(1.0, 0.62, 0.25) * lamp * 0.10 * (0.9 + 0.1 * sin(uTime * 9.0) * sin(uTime * 2.3));
        c *= 1.0 - 0.35 * dot(vQ, vQ) * 0.5;
        gl_FragColor = vec4(c, uA); /*out*/
      }`,
  }));
  mesh.frustumCulled = false; mesh.renderOrder = 6.5; mesh.visible = false;
  return { mesh, own };
}

/** Snow that falls around the camera forever. */
export function createSnowfall(n = 1100) {
  const r = rng(12), p = new Float32Array(n * 3), k = new Float32Array(n * 2);
  for (let i = 0; i < n; i++) { p.set([r(), r(), r()], i * 3); k.set([0.5 + r() * 0.9, r() * 6.28], i * 2); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('aK', new THREE.BufferAttribute(k, 2));
  const own = { uFall: { value: 0 }, uPx: { value: 1 } };
  const mesh = new THREE.Points(g, shader({
    own, transparent: true, depthWrite: false,
    vertex: /* glsl */ `
      attribute vec2 aK; uniform float uFall, uPx; varying float vA;
      void main(){
        vec3 S = vec3(30.0, 22.0, 30.0);
        vec3 o = position * S; o.y -= uTime * (1.3 + aK.x * 1.2);
        o.x += sin(uTime * 0.7 + aK.y) * 0.7 + uTime * 0.5; o.z += cos(uTime * 0.5 + aK.y) * 0.5;
        vec3 w = cameraPosition + (fract((o - cameraPosition) / S + 0.5) - 0.5) * S;
        vec4 mv = viewMatrix * vec4(w, 1.0); float dist = max(-mv.z, 0.2);
        vA = uFall * smoothstep(0.4, 2.5, dist) * smoothstep(16.0, 9.0, dist) * (0.5 + 0.5 * fract(aK.y * 3.0));
        gl_PointSize = clamp(uPx * 46.0 * aK.x / dist, 1.5, 17.0 * uPx);
        gl_Position = projectionMatrix * mv;
      }`,
    fragment: /* glsl */ `varying float vA; void main(){ float r = length(gl_PointCoord - 0.5) * 2.0; float a = smoothstep(1.0, 0.25, r) * vA; if (a < 0.01) discard; gl_FragColor = vec4(vec3(0.86, 0.92, 1.0), a); /*out*/ }`,
  }));
  mesh.frustumCulled = false; mesh.renderOrder = 9;
  return { mesh, own };
}

/** a soft round light */
/** over: drawn over the land whatever is in the way, but behind the figures */
export function createLamp(color, size, over = false) {
  const own = { uK: { value: 0 }, uC: { value: new THREE.Vector3(...color) } };
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), shader({
    own, ...glow,
    vertex: /* glsl */ `varying vec2 vQ; void main(){ vQ = position.xy * 2.0; vec4 c = viewMatrix * vec4(modelMatrix[3].xyz, 1.0); c.xy += position.xy * length(modelMatrix[0].xyz); gl_Position = projectionMatrix * c; }`,
    fragment: /* glsl */ `varying vec2 vQ; uniform float uK; uniform vec3 uC; void main(){ float r = length(vQ); float g = pow(max(1.0 - r, 0.0), 2.4) * 0.8 + exp(-r * r * 90.0) * 1.4; gl_FragColor = vec4(uC * g * uK * (0.93 + 0.07 * sin(uTime * 8.0)), 1.0); /*out*/ }`,
  }));
  mesh.scale.setScalar(size); mesh.frustumCulled = false; mesh.renderOrder = over ? 2.5 : 6; mesh.material.depthTest = !over;
  return { mesh, own };
}

/** The string that leads home, from London to Mak's hand. A light runs along it. */
export function createThread(points) {
  const curve = new THREE.CatmullRomCurve3(points.map(([x, y, d]) => new THREE.Vector3(x, y, -d)));
  const own = { uK: { value: 0 }, uEnd: { value: new THREE.Vector3() }, uPull: { value: 0 } };
  const mesh = new THREE.Mesh(new THREE.TubeGeometry(curve, 700, 0.075, 5), shader({
    own, ...glow,
    // a hair's breadth on screen however far away it is
    vertex: /* glsl */ `uniform vec3 uEnd; uniform float uPull; varying float vT; varying vec3 vP; void main(){ vT = uv.x; vec3 c = position - normal * 0.075; c = mix(c, uEnd, smoothstep(0.955, 1.0, vT) * uPull); float dist = distance(c, cameraPosition); vP = c + normal * (0.002 + dist * 0.0011); gl_Position = projectionMatrix * viewMatrix * vec4(vP, 1.0); }`,
    fragment: /* glsl */ `
      uniform float uK; varying float vT; varying vec3 vP;
      void main(){
        float run = fract(uTime * 0.16); float p = exp(-abs(vT - run) * 60.0) + exp(-abs(vT - fract(run + 0.5)) * 60.0);
        vec4 h = haze(vP);
        gl_FragColor = vec4(vec3(1.0, 0.60, 0.18) * (0.85 + 1.8 * p) * uK * (1.0 - h.a * 0.35) * smoothstep(330.0, 150.0, distance(vP, cameraPosition)), 1.0); /*out*/
      }`,
  }));
  mesh.frustumCulled = false; mesh.renderOrder = 6.6; mesh.visible = false;
  return { mesh, own, curve };
}

/** Lights seen from the air on the way home: windows across the hills, fishing boats on the dark sea. */
export function createLights(heightAt) {
  const r = rng(31), P = [], C = [], T = [];
  const add = (x, y, d, c, size) => { P.push(x, y, -d); C.push(...c, size); T.push(r() * 6.28); };
  for (let k = 0; k < 34; k++) {
    const x = (r() < 0.5 ? -1 : 1) * (12 + r() * 130), d = 735 + r() * 500, n = 5 + Math.floor(r() * 9);
    for (let i = 0; i < n; i++) { const px = x + (r() - 0.5) * 15, pd = d + (r() - 0.5) * 15; add(px, heightAt(px, pd) + 0.7 + r() * 1.2, pd, r() < 0.8 ? [1, 0.62, 0.24] : [0.8, 0.86, 1], 0.8 + r() * 0.5); }
  }
  for (let k = 0; k < 20; k++) {
    const x = (r() < 0.5 ? -1 : 1) * (7 + r() * 120), d = 350 + r() * 310, c = r() < 0.55 ? [0.62, 1, 0.78] : [1, 0.82, 0.5];
    add(x, 0.8, d, c, 2.6); for (let i = 1; i < 5; i++) add(x + (r() - 0.5) * 0.2, -0.35, d - i * 0.9, c, 1.5 / i);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(P), 3)); g.setAttribute('aC', new THREE.BufferAttribute(new Float32Array(C), 4)); g.setAttribute('aT', new THREE.BufferAttribute(new Float32Array(T), 1));
  const own = { uK: { value: 0 }, uPx: { value: 1 } };
  const mesh = new THREE.Points(g, shader({
    own, ...glow,
    vertex: /* glsl */ `attribute vec4 aC; attribute float aT; uniform float uK, uPx; varying vec3 vC;
      void main(){ vec4 mv = viewMatrix * vec4(position, 1.0); float dist = max(-mv.z, 0.5); vC = aC.rgb * uK * 1.5 * (0.8 + 0.2 * sin(uTime * 2.0 + aT)) * smoothstep(620.0, 200.0, dist); gl_PointSize = clamp(uPx * 900.0 * aC.a / dist, 3.4, 80.0 * uPx); gl_Position = projectionMatrix * mv; }`,
    fragment: /* glsl */ `varying vec3 vC; void main(){ float r = length(gl_PointCoord - 0.5) * 2.0; float g = exp(-r * r * 6.0) * 0.6 + smoothstep(0.4, 0.1, r); gl_FragColor = vec4(vC * g * smoothstep(1.0, 0.7, r), 1.0); /*out*/ }`,
  }));
  mesh.frustumCulled = false; mesh.renderOrder = 6; mesh.visible = false;
  return { mesh, own };
}
