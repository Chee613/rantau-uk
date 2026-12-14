/*
  Where a camera could never be bettered, the world is a photograph: Kelantan at dawn, at dusk and before
  dawn are filmed plates that breathe (two copies of each clip cross-fade, so the loop never shows), Mak stands in them,
  and the real wau flies in front. The plate zooms and drifts like a camera; close shots soften the
  background as a long lens would.
*/
import * as THREE from 'three';
import { shader } from './common.js';

/** the photographs: a clip for big screens, a sharper still for phones and as the first frame */
export const PLATES = {
  dawn: { clip: '/world/dawn.mp4', still: '/world/dawn.webp', aspect: 2752 / 1536, lit: [0.9, 0.8, 0.7], rim: [1, 0.72, 0.42], haze: [1.0, 0.92, 0.78, 0.9], flies: 0, glow: 0, veil: [1.0, 0.9, 0.82] },
  // the same view, filmed again at blue hour and at four in the morning
  dusk: { clip: '/world/dusk.mp4', still: '/world/dusk.webp', aspect: 2720 / 1530, lit: [0.42, 0.4, 0.52], rim: [1, 0.66, 0.4], haze: [0.72, 0.7, 0.86, 0.55], flies: 0.35, glow: 0.8, veil: [0.78, 0.66, 0.82] },
  night: { clip: '/world/night.mp4', still: '/world/night.webp', aspect: 2720 / 1530, lit: [0.22, 0.22, 0.3], rim: [1, 0.62, 0.3], ground: 0.5, haze: [0.42, 0.5, 0.68, 0.4], flies: 1, glow: 1, veil: [0.24, 0.28, 0.4] },
  // Festival Rantau at night, filmed: loaded only as the story nears it. No near layer: people stand in the foreground
  fest: { clip: '/world/fest.mp4', still: '/world/fest.webp', aspect: 2048 / 1152, lit: [0.5, 0.45, 0.4], rim: [1, 0.7, 0.4], haze: [0.5, 0.5, 0.6, 0], flies: 0, glow: 0.7, near: 0, veil: [0.2, 0.22, 0.36], late: true },
};
/** a day passing and an evening falling, filmed from the same spot: twelve frames each, scrubbed by the scroll.
    fit: how the film's frame sits on the photographs (x scale and shift, at its first and its last frame) */
const LAPSES = {
  'dawn>dusk': { name: 'day', fit: [1.0076, -0.004, 0.9985, 0.0008] },
  'dusk>night': { name: 'eve', fit: [0.9995, 0.0006, 0.9983, 0.0024] },
  // and at the end of the story, the night she waited through turns into morning
  'night>dawn': { name: 'morn', fit: [0.9999, 0.0003, 1.0084, -0.0043] },
};
// while the camera moves the sky lags behind it and the near paddy runs ahead; when it stops, they line up again
const DEPTH = { lag: 0.2, lead: 0.13, line: 0.27 };
/** where the phone is in Mak's hand in the second photograph of her */
const PHONE = [0.925, 0.204];

export function createPhoto({ renderer, mobile, people, who: WHO }) {
  let who = WHO.mak;
  const own = {
    uA: { value: 0 }, uA0: { value: null }, uA1: { value: null }, uStill: { value: null }, uMix: { value: 0 }, uLive: { value: 0 },
    uView: { value: 1.6 }, uAsp: { value: 16 / 9 }, uCam: { value: new THREE.Vector3(0.5, 0.5, 1) }, uBlur: { value: 0 }, uPan: { value: new THREE.Vector2() },
    uFig: { value: people }, uFigAt: { value: new THREE.Vector4(...WHO.mak.r) }, uFigBox: { value: new THREE.Vector4(0, 0, 0, 0) }, uFigA: { value: 0 }, uFigShape: { value: WHO.mak.asp }, uDark: { value: 0 }, uThread: { value: 0 }, uPx: { value: 0.001 }, uThreadAt: { value: new THREE.Vector2() },
    uSway: { value: 0 }, uBreeze: { value: 1 }, uGround: { value: 0 }, uTug: { value: new THREE.Vector2() }, uHandAt: { value: new THREE.Vector2() },
    uLit: { value: new THREE.Vector3(1, 1, 1) }, uRim: { value: new THREE.Vector3(1, 1, 1) },
    uAuxA: { value: null }, uAuxB: { value: null }, uAB: { value: 0 }, uDepth: { value: 1 }, uNear: { value: 1 }, uFigF: { value: 0 }, uCamFar: { value: new THREE.Vector3(0.5, 0.5, 1) }, uCamNear: { value: new THREE.Vector3(0.5, 0.5, 1) },
    uLapse: { value: null }, uLapseK: { value: 0 }, uLapseF: { value: 0 }, uLapseFit: { value: new THREE.Vector2(1, 0) },
    uHaze: { value: new THREE.Vector4(1, 1, 1, 0) }, uFlies: { value: 0 }, uGlowK: { value: 0 },
    uVeil: { value: 0 }, uVeilY: { value: 0 }, uVeilCol: { value: new THREE.Vector3(1, 1, 1) },
  };
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), shader({
    own, transparent: true, depthTest: false, depthWrite: false,
    vertex: /* glsl */ `varying vec2 vQ; void main(){ vQ = position.xy; gl_Position = vec4(position.xy, 0.0, 1.0); }`,
    fragment: /* glsl */ `
      uniform sampler2D uA0, uA1, uStill, uFig, uAuxA, uAuxB, uLapse; uniform float uA, uMix, uLive, uView, uAsp, uBlur, uFigA, uFigShape, uDark, uThread, uPx, uSway, uBreeze, uGround; uniform vec2 uThreadAt, uTug, uHandAt;
      uniform vec3 uCam, uCamFar, uCamNear, uLit, uRim, uVeilCol; uniform vec2 uPan, uLapseFit; uniform vec4 uFigAt, uFigBox, uHaze;
      uniform float uAB, uDepth, uNear, uFigF, uLapseK, uLapseF, uFlies, uGlowK, uVeil, uVeilY; varying vec2 vQ;
      vec3 lin(vec3 v){ return mix(v / 12.92, pow((v + 0.055) / 1.055, vec3(2.4)), step(0.04045, v)); }
      // one frame of a time-lapse, from its sheet of twelve
      vec3 lapseFrame(vec2 p, float i){
        vec2 cell = vec2(mod(i, 4.0), 2.0 - floor(i / 4.0));
        vec2 q = clamp(vec2((p.x - 0.5) * uLapseFit.x + 0.5 + uLapseFit.y, p.y), vec2(0.002), vec2(0.998));
        return texture2D(uLapse, (cell + q) / vec2(4.0, 3.0)).rgb;
      }
      vec3 plate(vec2 p){
        vec3 c;
        // the film frames arrive as they are stored, so they are turned into light here, as the photographs are
        if (uLive > 0.5) c = lin(mix(texture2D(uA0, p).rgb, texture2D(uA1, p).rgb, uMix));
        else c = texture2D(uStill, p).rgb;
        if (uLapseK > 0.001) {
          float f = uLapseF * 11.0, i = min(floor(f), 10.0);
          vec3 l = lin(mix(lapseFrame(p, i), lapseFrame(p, i + 1.0), f - i));
          c = mix(c, l, uLapseK);
        }
        return c;
      }
      // where a layer of the picture is, for a point of the screen, seen by its own camera
      vec2 at(vec3 c, vec2 s, float k){ return c.xy + s / c.z + uPan * k; }
      // the paddy in front of the house belongs to the near layer, more so the nearer it is
      vec2 ground(vec2 s, float g){ return mix(at(uCam, s, 1.0), at(uCamNear, s, 1.35), g); }
      float farAt(vec2 p){ return mix(texture2D(uAuxA, p).a, texture2D(uAuxB, p).a, uAB); }
      // the photograph at a point of the screen, in depth: sky and hills behind, the house and palms, the paddy in front
      vec3 scene(vec2 s, out vec2 pm){
        vec2 p0 = at(uCam, s, 1.0);
        float g = clamp((${DEPTH.line.toFixed(3)} - p0.y) / ${DEPTH.line.toFixed(3)}, 0.0, 1.0) * uDepth * uNear;
        pm = ground(s, g);
        vec3 c = plate(pm);
        if (uDepth > 0.001) {
          float here = farAt(pm);
          if (here > 0.002) {
            vec2 pf = at(uCamFar, s, mix(1.0, 0.5, uDepth));
            float there = farAt(pf);
            c = mix(c, plate(pf), here * smoothstep(0.4, 0.95, there));
          }
        }
        return c;
      }
      float h12(vec2 q){ vec3 p3 = fract(vec3(q.xyx) * 0.1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }
      void main(){
        // the photograph covers the screen, centred on uCam.xy and enlarged uCam.z times
        vec2 s = vQ * 0.5; float k = uView / uAsp;
        if (k > 1.0) s.y /= k; else s.x *= k;
        vec2 p = vec2(0.5); vec3 c = vec3(0.0);
        if (uA > 0.003) {
        c = scene(s, p);
        if (uBlur > 0.01) {
          // a long lens: everything behind Mak goes soft
          vec2 r = vec2(1.0 / uAsp, 1.0) * uBlur * 0.004; vec2 pq;
          vec3 b = c;
          for (int i = 0; i < 8; i++) { float a = float(i) * 0.785 + 0.39; b += scene(s + vec2(cos(a), sin(a)) * r, pq); }
          c = b / 9.0;
        }
        c *= 1.0 - uGround * clamp((0.42 - p.y) / 0.25, 0.0, 1.0);          // at four in the morning the near field is in shadow
        // the air: mist lying over the paddy at the foot of the hills, drifting
        if (uHaze.w > 0.001) {
          float band = exp(-pow((p.y - 0.38) / 0.075, 2.0)) + 0.4 * exp(-pow((p.y - 0.3) / 0.07, 2.0));
          float n = textureLod(uNoise, vec2(p.x * 0.9 - uTime * 0.006, p.y * 3.2), 0.0).r * 0.65 + textureLod(uNoise, vec2(p.x * 2.3 + uTime * 0.004, p.y * 7.0 + 0.3), 0.0).g * 0.35;
          // it lies over the open paddy, not in front of the house
          float m = band * smoothstep(0.45, 0.85, n) * uHaze.w * 0.26 * (1.0 - 0.85 * smoothstep(0.5, 0.64, p.x));
          c = mix(c, uHaze.rgb * (0.6 + 0.5 * n), m);
        }
        // the lamps of the house glow into the night air
        if (uGlowK > 0.001) {
          vec3 gl = mix(texture2D(uAuxA, p).rgb, texture2D(uAuxB, p).rgb, uAB);
          c += (gl * gl * 0.4 + gl * 0.1) * uGlowK * (0.92 + 0.08 * sin(uTime * 7.0) * sin(uTime * 2.3));
        }
        }
        // Mak, standing in the picture: feet at uFigBox.xy, as tall as uFigBox.w of the picture's height
        if (uFigA > 0.001 && uA > 0.003) {
          p = ground(s, uFigF);
          float h = uFigBox.w, w = h * uFigShape / uAsp;
          vec2 f = (p - vec2(uFigBox.x - w * uFigBox.z, uFigBox.y)) / vec2(w, h);
          // a soft shadow where she stands
          vec2 sh = (p - uFigBox.xy) / vec2(w * 0.7, h * 0.035);
          c *= 1.0 - 0.42 * uFigA * exp(-dot(sh, sh));
          // she is alive: her weight shifts, she breathes, her string arm answers the kite, the wind lifts her scarf and hem
          float up = clamp(f.y, 0.0, 1.0), tt = uTime;
          f.x -= uSway * up * up;
          f.y -= sin(tt * 1.6) * 0.0045 * smoothstep(0.3, 0.75, up) * (1.0 - smoothstep(0.85, 1.0, up) * 0.5);
          vec2 hd = (f - uHandAt) * vec2(uFigShape, 1.0);
          f -= uTug * exp(-dot(hd, hd) / 0.012);
          float cloth = smoothstep(0.22, 0.0, up) + smoothstep(0.55, 0.66, up) * smoothstep(0.86, 0.7, up) * 0.7;
          f.x += (sin(f.y * 41.0 - tt * 3.3) * 0.6 + sin(f.y * 23.0 - tt * 2.1 + 1.3) * 0.4) * 0.0075 * cloth * uBreeze;
          // sampled everywhere and masked afterwards: a texture read inside an if gets its sharpness wrong at the edges
          vec2 fc = clamp(f, 0.0, 1.0), inside = step(0.0, f) * step(f, vec2(1.0));
          vec2 q = vec2(uFigAt.x + fc.x * uFigAt.z, 1.0 - uFigAt.y - (1.0 - fc.y) * uFigAt.w);
          vec4 t = texture2D(uFig, q);
          float a = smoothstep(0.3, 0.75, t.a) * uFigA * inside.x * inside.y;
          float edge = 1.0 - smoothstep(0.35, 0.95, textureLod(uFig, q, 3.5).a);
          vec3 m = t.rgb * uLit + (t.rgb * 0.6 + 0.08) * uRim * edge * 0.9;
          c = mix(c, m, a);
        }
        // the string home, from her hand up into the sky, with light running along it towards her
        if (uThread > 0.001) {
          vec2 H = uThreadAt, E = vec2(H.x + 0.62, 1.25), C = vec2(H.x + 0.05, H.y + 0.28);
          float best = 1e9, bt = 0.0; vec2 sc = vec2(uAsp, 1.0);
          vec2 prev = H * sc;
          for (int i = 1; i <= 28; i++) {
            float t = float(i) / 28.0; vec2 b = mix(mix(H, C, t), mix(C, E, t), t) * sc, ab = b - prev, ap = p * sc - prev;
            float u = clamp(dot(ap, ab) / dot(ab, ab), 0.0, 1.0), d = length(ap - ab * u);
            if (d < best) { best = d; bt = (float(i) - 1.0 + u) / 28.0; }
            prev = b;
          }
          float px = uPx * 1.25, run = fract(-uTime * 0.16);
          float g = exp(-pow(best / px, 2.0)) + 0.35 * exp(-best / (px * 5.0));
          float pulse = exp(-abs(bt - run) * 24.0) + exp(-abs(bt - fract(run + 0.5)) * 24.0);
          c += vec3(1.0, 0.6, 0.18) * g * (0.85 + 1.8 * pulse) * uThread * step(0.0005, bt);
        }
        // fireflies over the paddy and round the house
        if (uFlies > 0.001 && uA > 0.003) {
          vec2 pf = at(uCam, s, 1.04); vec2 g = vec2(pf.x * uAsp, pf.y) / 0.03; vec2 gi = floor(g);
          float fl = 0.0;
          for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) {
            vec2 id = gi + vec2(float(i), float(j)); float h = h12(id);
            vec2 at = id + 0.5 + 0.38 * vec2(sin(uTime * (0.3 + h) + h * 40.0), cos(uTime * (0.23 + h * 0.7) + h * 17.0));
            float zone = smoothstep(0.08, 0.16, id.y * 0.03) * smoothstep(0.5, 0.36, id.y * 0.03) * step(0.55, h) * (0.35 + 0.65 * smoothstep(0.3, 0.7, id.x * 0.03 / uAsp));
            float blink = pow(max(0.0, sin(uTime * (0.8 + h * 1.3) + h * 31.0)), 5.0);
            float d = length(g - at);
            fl += zone * blink * (exp(-d * d * 260.0) * 1.6 + exp(-d * d * 30.0) * 0.22);
          }
          c += vec3(1.0, 0.86, 0.42) * fl * uFlies;
        }
        // the corners fall off like an old lens
        c *= (1.0 - 0.22 * dot(vQ, vQ) * 0.5) * (1.0 - uDark);
        float a = uA;
        // a veil of cloud: the camera rises out of the photograph into the sky, or comes down through it
        if (uVeil > 0.001) {
          vec2 q = vQ * vec2(uView, 1.0) * 0.5;
          // three sizes of cloud rushing past at three speeds, lit from above: bright where thick, shadowed in the folds
          float n1 = textureLod(uNoise, q * 0.26 + vec2(0.11, uVeilY * 0.5), 0.0).r;
          float n2 = textureLod(uNoise, q * 0.7 + vec2(uTime * 0.01, uVeilY * 1.15), 0.0).g;
          float n3 = textureLod(uNoise, q * 1.9 + vec2(-uTime * 0.015, uVeilY * 2.3), 0.0).r;
          float cl = n1 * 0.55 + n2 * 0.3 + n3 * 0.15;
          float cover = smoothstep(0.95 - uVeil * 1.15, 1.17 - uVeil * 1.15, cl + uVeil * 0.12);
          float shade = 0.42 + 1.05 * smoothstep(0.28, 0.82, cl) + 0.3 * (n3 - 0.5) + 0.2 * (q.y + 0.5);
          vec3 vc = uVeilCol * shade;
          c = mix(uA > 0.003 ? c : vc, vc, cover); a = max(uA, cover);
        }
        gl_FragColor = vec4(c, a); /*out*/
      }`,
  }));
  mesh.frustumCulled = false; mesh.renderOrder = 6.4; mesh.visible = false;

  const tex = {}, aux = {}, clips = {}, lapses = {}; let now = null;
  // on a phone or laptop that cannot keep up, the depth layers and the fireflies are left out
  let lite = false;
  const loader = new THREE.TextureLoader();
  const flat = (t, srgb = true) => { t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace; t.generateMipmaps = false; t.minFilter = THREE.LinearFilter; return t; };
  /** load the photographs: every still at once, with its depth and glow; each clip only when its scene first comes, and only on big screens */
  const still = async (n) => {
    const [t, x] = await Promise.all([loader.loadAsync(PLATES[n].still), loader.loadAsync(`/world/aux-${n}.webp`)]);
    aux[n] = flat(x, false); tex[n] = flat(t);
    if (renderer) try { renderer.initTexture(tex[n]); } catch { /* uploaded on first use instead */ }
  };
  async function load() {
    await Promise.all(Object.keys(PLATES).filter((n) => !PLATES[n].late).map(still));
  }
  async function film(name) {
    const C = (clips[name] = { videos: [], tex: null });
    // the clip is fetched once and both copies play it from memory: two video elements would each download it, and again on every loop
    let src;
    try { const r = await fetch(PLATES[name].clip); if (!r.ok) return; src = URL.createObjectURL(await r.blob()); } catch { return; }
    const videos = [0, 1].map(() => Object.assign(document.createElement('video'), { src, muted: true, loop: true, playsInline: true, preload: 'auto' }));
    const [a, b] = videos;
    await new Promise((ok) => { a.addEventListener('canplay', ok, { once: true }); setTimeout(ok, 6000); });
    try { await a.play(); b.currentTime = a.duration / 2 || 4; await b.play(); } catch { return; }
    C.videos = videos;
    C.tex = videos.map((v) => { const t = new THREE.VideoTexture(v); t.colorSpace = THREE.NoColorSpace; t.generateMipmaps = false; return t; });
    // upload a first frame now, so the first frame of the scene does not have to
    if (renderer) C.tex.forEach((t) => { try { renderer.initTexture(t); } catch { /* uploaded on first use instead */ } });
    if (now !== name) videos.forEach((v) => v.pause());
  }
  async function lapse(name) {
    lapses[name] = null;
    const big = !mobile && (renderer?.capabilities.maxTextureSize || 0) >= 4096;
    try {
      const t = flat(await loader.loadAsync(`/world/tl-${name}${big ? '' : '-m'}.webp`), false);
      if (renderer) try { renderer.initTexture(t); } catch { /* uploaded on first use instead */ }
      lapses[name] = t;
    } catch { /* the cut stays a dip to black */ }
  }
  /** the films and time-lapses of the coming scenes start loading a little before they are needed */
  function ahead(p, S) {
    if (p > 0.3 && !('day' in lapses)) lapse('day');
    if (p > S.mak + 0.3 && !('eve' in lapses)) lapse('eve');
    if (p > S.back5 - 1 && !('morn' in lapses)) lapse('morn');
    // the festival: until its photograph arrives, the world's own festival shows
    if (p > S.values - 0.5 && !('fest' in tex)) { tex.fest = null; still('fest').catch(() => {}); }
    if (mobile) return;
    if (p > S.dusk && tex.fest && !clips.fest) film('fest');
    if (p > 0.5 && !clips.dusk) film('dusk');
    if (p > S.mak + 0.5 && !clips.night) film('night');
  }
  const show = (name) => {
    const P = PLATES[name]; now = name;
    own.uStill.value = tex[name] || null; own.uAsp.value = P.aspect; own.uLit.value.set(...P.lit); own.uRim.value.set(...P.rim); own.uGround.value = P.ground || 0;
    if (!mobile && P.clip && !clips[name]) film(name);
    const C = clips[name];
    if (C?.tex) { own.uA0.value = C.tex[0]; own.uA1.value = C.tex[1]; own.uLive.value = 1; } else own.uLive.value = 0;
  };
  const sm = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
  /** depth, air and light of the picture: between two photographs during a time-lapse, else of one */
  function air(na, nb, k) {
    const A = PLATES[na], B = PLATES[nb], l = (x, y) => x + (y - x) * k;
    own.uAuxA.value = aux[na] || null; own.uAuxB.value = aux[nb] || aux[na] || null; own.uAB.value = k;
    own.uHaze.value.set(l(A.haze[0], B.haze[0]), l(A.haze[1], B.haze[1]), l(A.haze[2], B.haze[2]), l(A.haze[3], B.haze[3]));
    own.uFlies.value = lite ? 0 : l(A.flies, B.flies); own.uGlowK.value = l(A.glow, B.glow);
    own.uDepth.value = own.uAuxA.value && !lite ? 1 : 0; own.uNear.value = l(A.near ?? 1, B.near ?? 1);
  }
  /** A, B: the two shots we are between, e: how far between them */
  function update(A, B, e, view, portrait, ptr, visible) {
    let a = A?.photo, b = B?.photo;
    const na = a?.src || 'dawn', nb = b?.src || 'dawn';
    // between two photographs the day passes in a time-lapse; between a photograph and the world the camera
    // rises into the clouds, or comes down through them. Where a time-lapse has not arrived yet, the cut dips to black.
    let alpha = 1, dark = 0, veil = 0, veilY = 0, tilt = 0, lapseOn = null, lp = 0, figK = null, tiltAt = () => 0;
    if (a && b && na !== nb) {
      const L = LAPSES[na + '>' + nb];
      if (L && lapses[L.name]) { lapseOn = L; lp = Math.min(1, Math.max(0, (e - 0.05) / 0.9)); }
      else { if (e < 0.5) { b = null; dark = e * 2; } else { a = null; dark = 2 - e * 2; } e = e < 0.5 ? 0 : 1; }
    } else if (a && !b) {
      if (a.out === 'fade') alpha = 1 - e;
      else { alpha = e < 0.5 ? 1 : 0; veil = sm(0.06, 0.44, e) * (1 - sm(0.58, 0.94, e)); tiltAt = (x) => sm(0, 0.5, x); tilt = tiltAt(e); veilY = e * 2.4; }
    } else if (!a && b) {
      if (b.in === 'fade') alpha = e;
      else { alpha = e > 0.5 ? 1 : 0; veil = sm(0.06, 0.42, e) * (1 - sm(0.56, 0.94, e)); tiltAt = (x) => 1 - sm(0.5, 1, x); tilt = tiltAt(e); veilY = 3 + e * 2.4; }
    } else if (!a && !b) alpha = 0;
    if (!visible) { alpha = 0; veil = 0; }
    const pa = a || b, pb = b || a;
    if (pa) {
      if (lapseOn) { show(e < 0.5 ? na : nb); air(na, nb, lp); }
      else { const n = pa.src || 'dawn'; show(n); air(n, n, 0); }
      own.uVeilCol.value.set(...PLATES[now].veil);
    }
    own.uLapse.value = lapseOn ? lapses[lapseOn.name] : null;
    own.uLapseK.value = lapseOn ? sm(0, 0.06, e) * (1 - sm(0.94, 1, e)) : 0; own.uLapseF.value = lp;
    if (lapseOn) { const f = lapseOn.fit; own.uLapseFit.value.set(f[0] + (f[2] - f[0]) * lp, f[1] + (f[3] - f[1]) * lp); }
    own.uA.value = alpha; own.uDark.value = dark; own.uVeil.value = veil; own.uVeilY.value = veilY;
    mesh.visible = (alpha > 0.003 || veil > 0.003) && !!own.uStill.value;
    // only the clip on screen plays
    for (const [n, C] of Object.entries(clips)) for (const v of C.videos) { const on = mesh.visible && alpha > 0.003 && n === now; if (on && v.paused) v.play().catch(() => {}); if (!on && !v.paused) v.pause(); }
    if (!mesh.visible) return 0;
    const videos = clips[now]?.videos || [];
    if (videos.length) {
      const [v0, v1] = videos, T = v0.duration || 8, t = v0.currentTime;
      // keep the second copy half a loop behind, and hand over to it whenever the first is near its seam
      const want = (t + T / 2) % T; if (Math.abs(v1.currentTime - want) > 0.25 && Math.abs(v1.currentTime - want) < T - 0.25) v1.currentTime = want;
      own.uMix.value = 1 - Math.min(1, Math.min(t, T - t) / 1.2);
    }
    const sel = (o, k, kM) => (portrait && o[kM] !== undefined ? o[kM] : o[k]);
    const lerp = (x, y) => x + (y - x) * e;
    // the camera's framing at a moment x of this move; the sky's camera is a little behind, the paddy's a little ahead
    const k = view / own.uAsp.value;
    const frame = (x, out) => {
      const L = (u, v) => u + (v - u) * x;
      let cx = L(sel(pa, 'cx', 'cxM'), sel(pb, 'cx', 'cxM')), cy = L(sel(pa, 'cy', 'cyM'), sel(pb, 'cy', 'cyM')), zoom = L(sel(pa, 'zoom', 'zoomM'), sel(pb, 'zoom', 'zoomM'));
      if (lapseOn) {
        // the time-lapse plays as a wide shot: the camera pulls back to take in the whole day, then goes in again
        const w = Math.sin(Math.PI * x) ** 0.7;
        zoom += (1 - zoom) * w * 0.9; if (!portrait) cx += (0.55 - cx) * w * 0.75;
      }
      // rising into the sky: the camera tilts up and goes in
      const tl = veil > 0 || tilt > 0 ? tiltAt(x) : 0;
      cy += tl * 0.22; zoom *= 1 + tl * 0.4;
      // never show beyond the edge of the picture
      const hw = (k > 1 ? 0.5 : 0.5 * k) / zoom, hh = (k > 1 ? 0.5 / k : 0.5) / zoom;
      return out.set(Math.min(1 - hw - 0.006, Math.max(hw + 0.006, cx)), Math.min(1 - hh - 0.006, Math.max(hh + 0.006, cy)), zoom);
    };
    const dep = own.uDepth.value, bell = Math.sin(Math.PI * e);
    frame(e, own.uCam.value);
    frame(Math.max(0, e - DEPTH.lag * bell * dep), own.uCamFar.value);
    frame(Math.min(1, e + DEPTH.lead * bell * dep), own.uCamNear.value);
    const zoom = own.uCam.value.z;
    own.uView.value = view; own.uBlur.value = lerp(pa.blur || 0, pb.blur || 0) * (lapseOn ? 1 - Math.sin(Math.PI * e) : 1);
    own.uPan.value.set(ptr.x * 0.008 / zoom, ptr.y * 0.005 / zoom);
    own.uPx.value = (k > 1 ? 1 / k : 1) / zoom / Math.max(300, innerHeight);
    let fa = a?.fig, fb = b?.fig;
    if (lapseOn) { if (e < 0.5) { fb = null; figK = 1 - sm(0.03, 0.2, e); } else { fa = null; figK = sm(0.8, 0.97, e); } }
    const t = performance.now() / 1000, calm = now === 'night' ? 0.45 : now === 'dusk' ? 0.75 : 1;
    own.uSway.value = (Math.sin(t * 0.55) * 0.011 + Math.sin(t * 0.23 + 1.7) * 0.006) * calm;
    own.uTug.value.set((Math.sin(t * 1.3) * 0.008 + Math.sin(t * 3.7) * 0.004) * calm, (Math.sin(t * 2.1) * 0.014 + Math.max(0, Math.sin(t * 0.9)) ** 6 * 0.03) * calm);
    own.uBreeze.value = calm;
    if (fa || fb) {
      const f0 = fa || fb, f1 = fb || fa, fs = (o) => sel(o, 'x', 'xM');
      who = WHO[f0.who || 'mak'];
      own.uFigAt.value.set(...who.r); own.uFigShape.value = who.asp; own.uHandAt.value.set(who.hand[0], 1 - who.hand[1]);
      const fe = figK === null ? e : 0;
      const feetY = sel(f0, 'y', 'yM') + (sel(f1, 'y', 'yM') - sel(f0, 'y', 'yM')) * fe;
      own.uFigBox.value.set(fs(f0) + (fs(f1) - fs(f0)) * fe, feetY, who.feet, sel(f0, 'h', 'hM') + (sel(f1, 'h', 'hM') - sel(f0, 'h', 'hM')) * fe);
      own.uFigA.value = figK !== null ? figK : (fa ? 1 - e : 0) + (fb ? e : 0);
      // she stands on the paddy, so she moves with it
      own.uFigF.value = Math.min(1, Math.max(0, (DEPTH.line - feetY) / DEPTH.line)) * own.uDepth.value;
    } else own.uFigA.value = 0;
    return alpha;
  }
  /** the glowing thread from her hand, for the homecoming */
  function thread(k) {
    const [x, y, , h] = own.uFigBox.value.toArray(), w = (h * who.asp) / own.uAsp.value;
    const up = 1 - who.hand[1];
    own.uThreadAt.value.set(x - w * who.feet + (who.hand[0] + own.uSway.value * up * up + own.uTug.value.x) * w, y + (up + own.uTug.value.y) * h); own.uThread.value = k;
  }
  /** a point of Mak on screen, from -1 to 1: her string hand, or her phone */
  function hand(out, what = 'hand') {
    const [x, y, , h] = own.uFigBox.value.toArray(), asp = own.uAsp.value;
    const w = (h * who.asp) / asp, at = what === 'phone' ? PHONE : who.hand;
    const up = 1 - at[1], tug = what === 'phone' ? 0 : 1;
    const px = x - w * who.feet + (at[0] + own.uSway.value * up * up + own.uTug.value.x * tug) * w, py = y + (up + own.uTug.value.y * tug) * h;
    const c = own.uCam.value, n = own.uCamNear.value, g = own.uFigF.value, pan = own.uPan.value, k = own.uView.value / asp;
    // p = (1-g)(c + s/c.z + pan) + g(n + s/n.z + 1.35 pan), solved for s
    const A = (1 - g) / c.z + g / n.z;
    let sx = (px - (1 - g) * (c.x + pan.x) - g * (n.x + 1.35 * pan.x)) / A, sy = (py - (1 - g) * (c.y + pan.y) - g * (n.y + 1.35 * pan.y)) / A;
    if (k > 1) sy *= k; else sx /= k;
    return out.set(sx * 2, sy * 2);
  }
  return { mesh, own, load, update, hand, thread, ahead, lighten() { lite = true; }, get lite() { return lite; } };
}
