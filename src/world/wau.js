/*
  The wau bulan (moon kite). Its skin is a photograph of a real one; the cloth bows and flutters,
  the foil catches the sun, and the tassels and string hang and lag behind it.
  Local units: wing tip to wing tip is 2. The wing's axis is y = 0.
*/
import * as THREE from 'three';
import { U, shader, rng, clamp } from './common.js';

const SKIN = { w: 2.056, h: 1.811, top: 0.728 };

const SKIN_FRAG = /* glsl */ `
  uniform sampler2D uMap; uniform float uGlow, uHurt; uniform vec4 uMend;
  // one rip from a to b (kite units): x = cut-out, y = pale torn edge, z = gold stitching
  vec3 rip(vec2 p, vec2 a, vec2 b, float mend, float seed){
    vec2 ab = b - a; float L = length(ab); vec2 u = ab / L; vec2 r = p - a;
    float t = dot(r, u) / L; float jag = (texture2D(uNoise, vec2(t * 0.24 + seed, seed)).r - 0.5) * 0.22 + (texture2D(uNoise, vec2(t * 0.5 + seed, 0.3)).b - 0.5) * 0.03;
    float s = dot(r, vec2(-u.y, u.x)) - jag; float ends = smoothstep(-0.02, 0.10, t) * smoothstep(1.02, 0.86, t);
    float open = 0.034 * ends * (1.0 - mend) * uHurt; float q = abs(s);
    float seam = step(q, 0.008) * ends + step(abs(fract(t * L * 20.0) - 0.5), 0.17) * step(q, 0.026) * ends;
    return vec3(step(q, open) * step(0.001, open), step(q, open + 0.009) * step(0.004, open), min(seam, 1.0) * mend * uHurt);
  }
  varying vec2 vUv; varying vec3 vP; varying vec3 vN; varying vec4 vT;
  vec3 hue(vec3 c, float a){
    const vec3 k = vec3(0.57735);
    float ca = cos(a), sa = sin(a);
    return clamp(c * ca + cross(k, c) * sa + k * dot(k, c) * (1.0 - ca), 0.0, 4.0);
  }
  void main(){
    vec4 t = texture2D(uMap, vUv);
    float a = (t.a - 0.5) / max(fwidth(t.a), 0.0001) + 0.5;
    if (a < 0.04) discard;
    vec3 base = t.rgb;
    vec3 rp = vec3(0.0);
    if (uHurt > 0.01) {
      vec2 k = vec2((vUv.x - 0.5) * 2.056, 0.728 - (1.0 - vUv.y) * 1.811);
      vec3 r1 = rip(k, vec2(-0.66, 0.20), vec2(-0.24, -0.20), uMend.x, 0.13), r2 = rip(k, vec2(0.10, 0.02), vec2(0.50, 0.24), uMend.y, 0.47);
      vec3 r3 = rip(k, vec2(-0.04, -0.08), vec2(0.20, -0.34), uMend.z, 0.71), r4 = rip(k, vec2(-0.52, -0.58), vec2(-0.26, -0.98), uMend.w, 0.29);
      rp = max(max(r1, r2), max(r3, r4));
      if (rp.x > 0.5) discard;
    }
    float mx = max(base.r, max(base.g, base.b)), mn = min(base.r, min(base.g, base.b));
    float sat = (mx - mn) / max(mx, 0.05);
    float foil = smoothstep(0.30, 0.75, sat) * smoothstep(0.05, 0.35, mx);
    base = hue(base, vT.x);
    vec3 N = normalize(vN); vec3 V = normalize(cameraPosition - vP);
    if (dot(N, V) < 0.0) N = -N;
    vec2 gr = texture2D(uNoise, vUv * 9.0).rg - 0.5;
    vec3 Nf = normalize(N + vec3(gr * 0.55, 0.0));
    float d = 0.5 + 0.5 * dot(N, normalize(uSun + vec3(0.0, 0.7, 0.9)));
    vec3 col = base * uLight * (0.62 + 0.75 * d);
    // paper glows when the sun is behind it
    col += base * uSunCol * pow(max(dot(-V, uSun), 0.0), 3.0) * 0.55 * (1.0 - foil * 0.5);
    // foil: reflects the sky and the sun, and twinkles as it turns
    vec3 R = reflect(-V, Nf);
    vec3 env = skyBase(normalize(vec3(R.x, abs(R.y) * 0.8 + 0.05, R.z)));
    col += foil * (base * 0.75 + 0.25) * env * 0.55;
    float sp = pow(max(dot(Nf, normalize(V + normalize(vec3(0.5, 0.8, 0.45)))), 0.0), 26.0);
    float tw = smoothstep(0.62, 0.8, texture2D(uNoise, vUv * 26.0 + N.xy * 1.7).b);
    col += foil * (base + 0.3) * (sp * 0.9 + tw * 0.35) * (0.35 + uSunCol);
    col += base * uGlow;
    col = mix(col, vec3(0.86, 0.80, 0.70) * uLight, rp.y * 0.9);
    col = mix(col, vec3(1.0, 0.70, 0.20) * (0.85 + 0.5 * tw), rp.z);
    col *= 1.0 - 0.35 * uHurt * (1.0 - min(min(uMend.x, uMend.y), min(uMend.z, uMend.w))) * (1.0 - rp.z);
    vec4 h = haze(vP);
    col = mix(col, h.rgb, h.a * vT.y);
    gl_FragColor = vec4(col, clamp(a, 0.0, 1.0));
    /*out*/
  }`;

const SKIN_BEND = /* glsl */ `
  // bowed wing, loose trailing edges, a moon tail that swings a little
  vec3 bendSkin(vec3 p, float ph){
    float tail = smoothstep(-0.3, -1.0, p.y);
    p.z -= 0.16 * p.x * p.x;
    p.z += sin(uTime * 8.0 + p.x * 5.0 + ph) * 0.012 * abs(p.x);
    p.z += (sin(uTime * 3.1 + ph + p.x * 1.6) * 0.06 + 0.10) * tail;
    p.x += sin(uTime * 2.2 + ph) * 0.02 * tail;
    return p;
  }`;

function skinGeometry(sx, sy) {
  const g = new THREE.PlaneGeometry(SKIN.w, SKIN.h, sx, sy);
  g.translate(0, SKIN.top - SKIN.h / 2, 0);
  return g;
}

export function createWau(tex) {
  const group = new THREE.Group();
  const vel = { value: new THREE.Vector3() };
  const uGlow = { value: 0 }, uHurt = { value: 0 }, uMend = { value: new THREE.Vector4() };

  const skin = new THREE.Mesh(skinGeometry(44, 34), shader({
    own: { uMap: { value: tex }, uGlow, uHurt, uMend }, side: THREE.DoubleSide, transparent: true,
    vertex: /* glsl */ `
      varying vec2 vUv; varying vec3 vP; varying vec3 vN; varying vec4 vT;
      ${SKIN_BEND}
      void main(){
        vUv = uv; vT = vec4(0.0, 0.18, 0.0, 0.0);
        vec3 p = bendSkin(position, 0.0);
        vec3 px = bendSkin(position + vec3(0.02, 0.0, 0.0), 0.0) - p;
        vec3 py = bendSkin(position + vec3(0.0, 0.02, 0.0), 0.0) - p;
        vN = normalize(mat3(modelMatrix) * cross(px, py));
        vec4 w = modelMatrix * vec4(p, 1.0); vP = w.xyz;
        gl_Position = projectionMatrix * viewMatrix * w;
      }`,
    fragment: SKIN_FRAG,
  }));
  skin.renderOrder = 8;
  group.add(skin);

  // bamboo: the spine and the busur, the bow across its neck that hums in the wind
  const wood = shader({
    transparent: true,
    vertex: /* glsl */ `varying vec3 vP; varying vec3 vN;
      void main(){ vec4 w = modelMatrix * vec4(position, 1.0); vP = w.xyz; vN = normalize(mat3(modelMatrix) * normal); gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragment: /* glsl */ `varying vec3 vP; varying vec3 vN;
      void main(){ float d = 0.55 + 0.45 * dot(normalize(vN), normalize(vec3(0.3, 0.8, 0.5)));
        gl_FragColor = vec4(mix(vec3(0.42, 0.25, 0.09) * uLight * d, uSunCol, 0.06), 1.0); /*out*/ }`,
  });
  const spine = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.011, 1.5, 6).translate(0, -0.22, -0.02), wood);
  const bowCurve = new THREE.QuadraticBezierCurve3(new THREE.Vector3(-0.66, 0.40, -0.02), new THREE.Vector3(0, 0.40, 0.14), new THREE.Vector3(0.66, 0.40, -0.02));
  const bow = new THREE.Mesh(new THREE.TubeGeometry(bowCurve, 20, 0.011, 6), wood);
  const reed = new THREE.Mesh(new THREE.TubeGeometry(new THREE.LineCurve3(new THREE.Vector3(-0.66, 0.40, -0.02), new THREE.Vector3(0.66, 0.40, -0.02)), 2, 0.004, 4), wood);
  for (const part of [spine, bow, reed]) part.renderOrder = 7;
  group.add(spine, bow, reed);

  // three tassels: wing tips and the head
  const r = rng(11), SEG = 9, STR = 34;
  const P = [], A = [], C = [], idx = [];
  const palette = [[0.80, 0.20, 0.13], [0.86, 0.34, 0.36], [0.78, 0.30, 0.42], [0.50, 0.50, 0.52], [0.85, 0.26, 0.17]];
  [[-1.0, 0.0, -0.16], [1.0, 0.0, -0.16], [0, 0.72, 0]].forEach((root, k) => {
    for (let s = 0; s < STR; s++) {
      const base = P.length / 3, len = 0.40 + r() * 0.16, ph = r() * 6.28, spread = (r() - 0.5);
      const col = palette[Math.floor(r() * palette.length)];
      for (let i = 0; i <= SEG; i++) for (const side of [-1, 1]) {
        P.push(...root); A.push(i / SEG, side, len, ph + spread * 40); C.push(...col);
      }
      for (let i = 0; i < SEG; i++) { const a = base + i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
    }
  });
  const tg = new THREE.BufferGeometry();
  tg.setAttribute('position', new THREE.BufferAttribute(new Float32Array(P), 3));
  tg.setAttribute('aS', new THREE.BufferAttribute(new Float32Array(A), 4));
  tg.setAttribute('aC', new THREE.BufferAttribute(new Float32Array(C), 3));
  tg.setIndex(idx);
  const tassels = new THREE.Mesh(tg, shader({
    own: { uVel: vel }, side: THREE.DoubleSide, transparent: true,
    vertex: /* glsl */ `
      attribute vec4 aS; attribute vec3 aC; uniform vec3 uVel;
      varying vec3 vC; varying vec3 vP;
      void main(){
        float t = aS.x, ph = aS.w;
        float S = length(modelMatrix[0].xyz);
        vec3 root = (modelMatrix * vec4(position, 1.0)).xyz;
        vec3 wind = vec3(uWind.x, 0.0, -uWind.y) * (0.42 + 0.22 * sin(uTime * 1.3 + position.x * 2.0));
        vec3 dir = vec3(0.0, -1.0, 0.0) + wind * 0.8 - uVel * 0.10;
        vec3 a = normalize(vec3(0.0, -1.0, 0.0) + wind * 0.35 - uVel * 0.03), b = normalize(dir);
        vec3 p = mix(a, b, t) * t * aS.z * S;
        float w = t * t * S;
        p += vec3(sin(uTime * 5.0 + ph + t * 5.0), 0.3 * cos(uTime * 4.0 + ph), cos(uTime * 4.4 + ph * 1.3 + t * 4.0)) * 0.035 * w;
        p.xz += vec2(sin(ph * 7.0), cos(ph * 5.0)) * 0.075 * smoothstep(0.0, 0.7, t) * S;
        vec3 wp = root + p;
        vec3 v = normalize(wp - cameraPosition);
        vec3 sd = normalize(cross(v, mix(a, b, t)));
        wp += sd * aS.y * 0.0085 * S * (1.0 - 0.3 * t);
        vC = aC * (0.55 + 0.6 * t + 0.25 * sin(ph * 3.0)); vP = wp;
        gl_Position = projectionMatrix * viewMatrix * vec4(wp, 1.0);
      }`,
    fragment: /* glsl */ `
      varying vec3 vC; varying vec3 vP;
      void main(){
        vec3 V = normalize(vP - cameraPosition);
        vec3 c = vC * uLight * 0.95 + vC * uSunCol * pow(max(dot(V, uSun), 0.0), 3.0) * 0.6;
        vec4 h = haze(vP); gl_FragColor = vec4(mix(c, h.rgb, h.a * 0.18), 1.0); /*out*/ }`,
  }));
  tassels.frustumCulled = false; tassels.renderOrder = 7;
  group.add(tassels);

  // the string, from the bridle to the hand that holds it
  const N = 40;
  const sg = new THREE.BufferGeometry();
  const sp = new THREE.BufferAttribute(new Float32Array(N * 3), 3);
  sg.setAttribute('position', sp);
  const line = new THREE.Line(sg, new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.75, fog: false }));
  line.frustumCulled = false; line.renderOrder = 7;
  const tieA = new THREE.Vector3(), bridle = new THREE.Vector3();
  function setString(hand, sag) {
    bridle.set(0, -0.06, 0.08); group.localToWorld(bridle);
    for (let i = 0; i < N; i++) {
      const t = i / (N - 1);
      tieA.lerpVectors(bridle, hand, t);
      tieA.y -= Math.sin(Math.PI * t) * sag;
      sp.setXYZ(i, tieA.x, tieA.y, tieA.z);
    }
    sp.needsUpdate = true;
  }

  // where the labels of the kite's parts point to, in local units
  const anchors = {
    string: new THREE.Vector3(0.0, -0.34, 0.06),
    spine: new THREE.Vector3(-0.42, 0.06, 0.0),
    bow: new THREE.Vector3(0.56, 0.40, 0.02),
    moon: new THREE.Vector3(0.62, -0.78, 0.05),
  };
  return { group, line, skin, setString, vel: vel.value, uGlow, uHurt, uMend, anchors };
}

/** Many small waus at once. items: {x, y, d, s, hue, ph}. Each one tugs on its own string down to the land. */
export function createFlock(tex, items, groundY, fog = 0.45) {
  const n = items.length;
  const base = skinGeometry(10, 6);
  const geo = new THREE.InstancedBufferGeometry();
  geo.index = base.index; geo.attributes.position = base.attributes.position; geo.attributes.uv = base.attributes.uv;
  const A = new Float32Array(n * 4), B = new Float32Array(n * 2);
  items.forEach((k, i) => { A.set([k.x, k.y, -k.d, k.s], i * 4); B.set([k.hue, k.ph], i * 2); });
  geo.setAttribute('aA', new THREE.InstancedBufferAttribute(A, 4));
  geo.setAttribute('aB', new THREE.InstancedBufferAttribute(B, 2));
  geo.instanceCount = n;
  const own = { uMap: { value: tex }, uGlow: { value: 0 }, uHurt: { value: 0 }, uMend: { value: new THREE.Vector4(1, 1, 1, 1) }, uRise: { value: 1 }, uPick: { value: -1 }, uSquash: { value: 1 } };
  const SWAY = /* glsl */ `
    uniform float uRise, uSquash;
    vec3 sway(vec4 a, float ph){
      vec3 p = a.xyz; p.x *= uSquash;
      p.x += (sin(uTime * 0.6 + ph) * 0.8 + sin(uTime * 1.37 + ph * 2.0) * 0.3) * a.w * 0.5;
      p.y += (sin(uTime * 0.8 + ph * 1.7) * 0.5 + sin(uTime * 2.1 + ph) * 0.15) * a.w * 0.5;
      p.y -= (1.0 - uRise) * (a.y * 0.9 + fract(ph * 3.7) * 8.0);
      return p;
    }`;
  const mesh = new THREE.Mesh(geo, shader({
    own, side: THREE.DoubleSide, transparent: true,
    vertex: /* glsl */ `
      attribute vec4 aA; attribute vec2 aB;
      varying vec2 vUv; varying vec3 vP; varying vec3 vN; varying vec4 vT;
      ${SKIN_BEND}
      ${SWAY}
      void main(){
        vUv = uv; vT = vec4(aB.x, ${fog.toFixed(2)}, 0.0, 0.0);
        vec3 p = bendSkin(position, aB.y) * aA.w;
        float ro = sin(uTime * 0.7 + aB.y) * 0.2 + sin(uTime * 1.9 + aB.y * 2.0) * 0.05;
        float c = cos(ro), s = sin(ro);
        p.xy = mat2(c, s, -s, c) * p.xy;
        p.yz = mat2(0.94, 0.34, -0.34, 0.94) * p.yz;
        vec3 o = sway(aA, aB.y);
        vN = vec3(s * 0.3, 0.3, 1.0);
        vP = o + p;
        gl_Position = projectionMatrix * viewMatrix * vec4(vP, 1.0);
      }`,
    fragment: SKIN_FRAG,
  }));
  mesh.frustumCulled = false; mesh.renderOrder = 4;

  const SEGS = 12, lp = [], la = [], lb = [];
  items.forEach((k) => {
    const gx = k.x * 0.86 + (k.ph % 1 - 0.5) * 16, gd = k.d - 10 - (k.ph % 3) * 4;
    for (const [x, y, d] of k.ties || [[gx, groundY(gx, gd), gd]]) for (let i = 0; i < SEGS; i++) for (const t of [i / SEGS, (i + 1) / SEGS]) {
      lp.push(x, y, -d); la.push(k.x, k.y, -k.d, k.s); lb.push(t, k.ph);
    }
  });
  const lg = new THREE.BufferGeometry();
  lg.setAttribute('position', new THREE.BufferAttribute(new Float32Array(lp), 3));
  lg.setAttribute('aA', new THREE.BufferAttribute(new Float32Array(la), 4));
  lg.setAttribute('aT', new THREE.BufferAttribute(new Float32Array(lb), 2));
  const strings = new THREE.LineSegments(lg, shader({
    own, transparent: true, depthWrite: false,
    vertex: /* glsl */ `
      attribute vec4 aA; attribute vec2 aT; varying float vA;
      ${SWAY}
      void main(){
        vec3 top = sway(aA, aT.y); vec3 g = position; g.x *= uSquash;
        vec3 p = mix(g, top, aT.x); p.y -= sin(3.1416 * aT.x) * ${items[0].ties ? '0.0' : '2.2'};
        vA = (${items[0].ties ? '0.7' : '0.10 + 0.35 * aT.x'}) * smoothstep(260.0, 60.0, distance(p, cameraPosition)) * uRise;
        gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
      }`,
    fragment: /* glsl */ `varying float vA; void main(){ gl_FragColor = vec4(vec3(1.0), vA); /*out*/ }`,
  }));
  strings.frustumCulled = false; strings.renderOrder = 3;

  /** where item i is right now, for its label (mirrors sway() above) */
  function where(i, out) {
    const k = items[i], t = U.uTime.value;
    out.set(k.x * own.uSquash.value + (Math.sin(t * 0.6 + k.ph) * 0.8 + Math.sin(t * 1.37 + k.ph * 2) * 0.3) * k.s * 0.5,
      k.y + (Math.sin(t * 0.8 + k.ph * 1.7) * 0.5 + Math.sin(t * 2.1 + k.ph) * 0.15) * k.s * 0.5, -k.d);
    return out;
  }
  return { mesh, strings, own, where, items };
}
