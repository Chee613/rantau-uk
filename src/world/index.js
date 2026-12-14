/*
  The world: one continuous flight from a Kelantan morning to a festival night in Britain.
  The page drives it with a single number, P (which station of the journey we are at).
*/
import * as THREE from 'three';
import { U, bakeLand, bakeNoise, clamp, lerp, heightAt, rng } from './common.js';
import { createTerrain, createGrass, createWater } from './land.js';
import { createSky, createClouds, createBirds } from './sky.js';
import { createWau, createFlock } from './wau.js';
import { createKelantan, createBritain, createMemory } from './places.js';
import { createFestival, createLondon, createFireworks, tentGeometry } from './night.js';
import { SHOTS, ORDER, ROUTE, S, PHOTOS } from './stations.js';
import { createFlight } from './fly.js';
import { createPhoto } from './photo.js';
import { createRibbon } from './ribbon.js';
import { createPeople, createPlate, createSnowfall, createLamp, createLights, createThread, WHO } from './film.js';

/* ---------------------------------------------------------------- the light through the day */
const ENV = {
  dawn: { zen: '#2c5680', mid: '#c48a80', hor: '#ffc684', sunCol: '#ffbe68', light: ['#ffdcb8', 1], sun: [0.16, 0.06, -1], fog: 0.003, mist: 0.42, night: 0, fest: 0, blow: 1, cl: [0, 0, 0, 0], sky: 'dawn' },
  morning: { zen: '#1f66a8', mid: '#79b8d4', hor: '#f3e3c4', sunCol: '#ffd793', light: ['#fff0d8', 1.12], sun: [0.22, 0.26, -1], fog: 0.0022, mist: 0.16, night: 0, fest: 0, blow: 1.2, cl: [0, 0, 0, 0], sky: 'day' },
  sea: { zen: '#1c63a6', mid: '#6fb4d3', hor: '#dcebe8', sunCol: '#ffe6b4', light: ['#ffffff', 1.1], sun: [0.25, 0.45, -1], fog: 0.0018, mist: 0.1, night: 0, fest: 0, blow: 1.2, cl: [0, 0.35, 0, 0], sky: 'day' },
  cloud: { zen: '#8fb9d4', mid: '#d3e2ea', hor: '#f5f3ec', sunCol: '#f0dcb4', light: ['#ffffff', 1.05], sun: [0, 0.5, -1], fog: 0.011, mist: 0, night: 0, fest: 0, blow: 1, cl: [0.3, 1, 0.3, 0] },
  britain: { zen: '#3f719c', mid: '#9cc0d2', hor: '#ece6d4', sunCol: '#ffe2ae', light: ['#fff6e2', 1.08], sun: [-0.5, 0.4, -1], fog: 0.0024, mist: 0.2, night: 0, fest: 0, blow: 1.1, cl: [0, 0.2, 0, 0], sky: 'day' },
  arrive: { zen: '#4d86b4', mid: '#a8cddd', hor: '#eef0e6', sunCol: '#ffe9c2', light: ['#fffaf0', 1.12], sun: [-0.5, 0.4, -1], fog: 0.0026, mist: 0.1, night: 0, fest: 0, blow: 1.2, cl: [0, 0.8, 1, 0], sky: 'day' },
  golden: { zen: '#36608a', mid: '#d8a06c', hor: '#ffd08a', sunCol: '#ffb258', light: ['#ffdca8', 1.06], sun: [-0.34, 0.15, -1], fog: 0.0032, mist: 0.3, night: 0, fest: 0, blow: 1, cl: [0, 0, 0, 0], sky: 'gold' },
  above: { zen: '#233a72', mid: '#c2607a', hor: '#ffb27a', sunCol: '#ffa05c', light: ['#ffc7a8', 1], sun: [-0.12, 0.07, -1], fog: 0.0022, mist: 0, night: 0, fest: 0, blow: 1, cl: [0, 0, 0.4, 1], sky: 'pink' },
  leave: { zen: '#17365c', mid: '#8a7f9c', hor: '#ffb07a', sunCol: '#dd8a55', light: ['#c0aab4', 0.66], sun: [0.16, 0.03, -1], fog: 0.0027, mist: 0.2, night: 0.2, fest: 0, blow: 0.8, cl: [0, 0, 0, 0], sky: 'blue', skyW: 0.22 },
  white: { zen: '#cfd8df', mid: '#e3e9ec', hor: '#f0f3f3', sunCol: '#3a3d40', light: ['#e4ecf2', 0.9], sun: [0, 0.5, -1], fog: 0.03, mist: 0, night: 0, fest: 0, blow: 1, cl: [0, 0.5, 0, 0], snow: 1, fall: 0.8 },
  winter: { zen: '#0a1120', mid: '#162036', hor: '#2a3850', sunCol: '#0a0d14', light: ['#8ba3cc', 0.44], sun: [0, -0.3, -1], fog: 0.009, mist: 0.12, night: 0.1, fest: 0, blow: 0.5, cl: [0, 0, 0, 0], snow: 1, fall: 1 },
  thaw: { zen: '#4a7fae', mid: '#c9ccd0', hor: '#ffdfae', sunCol: '#ffcf8a', light: ['#fff0dc', 1.02], sun: [-0.5, 0.22, -1], fog: 0.003, mist: 0.3, night: 0, fest: 0, blow: 0.9, cl: [0, 0, 0, 0], snow: 0.5, fall: 0.06, sky: 'dawn' },
  passage: { zen: '#050a22', mid: '#111f4c', hor: '#2c4486', sunCol: '#141a30', light: ['#8494d4', 0.8], sun: [0.16, -0.1, -1], fog: 0.0024, mist: 0.06, night: 1, fest: 0, blow: 0.8, cl: [0, 0, 0.4, 0] },
  subuh: { zen: '#0f2650', mid: '#5f6296', hor: '#f5a57c', sunCol: '#7a4038', light: ['#8a8cba', 0.56], sun: [0.16, -0.02, -1], fog: 0.0027, mist: 0.28, night: 0.55, fest: 0, blow: 0.6, cl: [0, 0, 0, 0], sky: 'blue', skyW: 0.22 },
  dusk: { zen: '#15214f', mid: '#57488a', hor: '#dd7f78', sunCol: '#d8704e', light: ['#9a86b8', 0.8], sun: [-0.05, -0.02, -1], fog: 0.0026, mist: 0.1, night: 0.4, fest: 0.4, blow: 0.8, cl: [0, 0, 0, 0.9], sky: 'pink' },
  night: { zen: '#050920', mid: '#0e1a45', hor: '#263a7d', sunCol: '#141a30', light: ['#5a6cb0', 0.55], sun: [0, -0.12, -1], fog: 0.003, mist: 0.1, night: 1, fest: 1, blow: 0.6, cl: [0, 0, 0, 0] },
  late: { zen: '#0a1238', mid: '#2c3f86', hor: '#b56a7c', sunCol: '#8f4a4c', light: ['#7683c0', 0.7], sun: [0.1, -0.04, -1], fog: 0.0026, mist: 0.1, night: 0.9, fest: 1, blow: 0.7, cl: [0, 0, 0, 0] },
};

const build = (names) => names.map((n) => {
  const k = SHOTS[n], fov = k.fov || 45;
  return { ...k, fov, fovM: k.fovM || Math.min(78, fov * 1.24), camM: k.camM || k.cam, lookM: k.lookM || k.look, name: n };
});
const JOURNEY = build(ORDER), FLIGHT = build(ROUTE);
const LAST = JOURNEY.length - 1;

const ENVS = Object.fromEntries(Object.entries(ENV).map(([k, e]) => [k, {
  ...e,
  zen: new THREE.Color(e.zen), mid: new THREE.Color(e.mid), hor: new THREE.Color(e.hor), sunCol: new THREE.Color(e.sunCol),
  light: new THREE.Color(e.light[0]).multiplyScalar(e.light[1]),
  sun: new THREE.Vector3(...e.sun).normalize(), cl: new THREE.Vector4(...e.cl),
}]));

/** 42 waus for 42 associations: the first seven belong to the chapters. */
function flockItems() {
  const r = rng(42), out = [];
  const spots = [[-47, 41, 884], [-30, 55, 892], [-12, 46, 878], [6, 60, 896], [21, 47, 882], [37, 57, 892], [52, 43, 886]];
  spots.forEach(([x, y, d], i) => out.push({ x, y, d, s: 4.6, hue: i * 0.9, ph: i * 2.1 + 0.4 }));
  while (out.length < 42) {
    const d = 915 + r() * 150;
    out.push({ x: (r() - 0.5) * 210, y: 40 + r() * 52 + (d - 915) * 0.1, d, s: 2.6 + r() * 2.4, hue: r() * 6.28, ph: r() * 12 });
  }
  return out;
}

const cr = (a, b, c, d, t) => 0.5 * ((2 * b) + (-a + c) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (-a + 3 * b - 3 * c + d) * t * t * t);

export async function createWorld({ canvas, mobile = false, onFrame = () => {}, startP = 0 }) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance', alpha: false });
  renderer.info.autoReset = true;
  const maxDpr = Math.min(window.devicePixelRatio || 1, mobile ? 1.5 : 1.6);
  let dpr = Math.min(maxDpr, mobile ? 1.25 : 1.25);
  renderer.setPixelRatio(dpr);

  // let the page breathe between steps (a message, because timers are slowed down in background tabs)
  const chan = new MessageChannel();
  const yieldNow = () => new Promise((res) => { chan.port1.onmessage = res; chan.port2.postMessage(0); });
  U.uNoise.value = bakeNoise(); await yieldNow();
  U.uLand.value = bakeLand(); await yieldNow();

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(45, 1, 0.1, 1400);
  const q = mobile ? 0.55 : 1;

  const grab = async (url, repeat) => {
    const t = await new THREE.TextureLoader().loadAsync(url);
    t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
    if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
    return t;
  };
  const names = ['dawn', 'day', 'gold', 'pink', 'blue'];
  const [wauTex, cloudTex, leafTex, rock, ground, mud, wood, thatch, snowTex, ...skies] = await Promise.all([
    grab(mobile ? '/world/wau-s.webp' : '/world/wau.webp'), grab('/world/clouds.webp'), grab('/world/leaf.webp'),
    ...['rock', 'grass', 'mud', 'wood', 'thatch', 'snow'].map((n) => grab(`/world/tex-${n}.webp`, true)),
    ...names.map((n) => grab(`/world/sky-${n}.webp`)),
  ]);
  wauTex.anisotropy = 8;
  U.uRock.value = rock; U.uGround.value = ground; U.uMud.value = mud; U.uWood.value = wood; U.uThatch.value = thatch; U.uSnowTex.value = snowTex;
  const SKY = {};
  names.forEach((n, i) => { skies[i].wrapS = THREE.RepeatWrapping; SKY[n] = { tex: skies[i], sun: { dawn: 0.606, day: 0.6, gold: 0.645, pink: 0.64, blue: 0.6 }[n] }; });
  U.uSkyA.value = U.uSkyB.value = SKY.dawn.tex;

  const dome = createSky(), ground3d = createTerrain();
  dome.renderOrder = 100; ground3d.renderOrder = 10;
  scene.add(dome, ground3d);
  const grassA = createGrass({ size: mobile ? 26 : 34, count: mobile ? 9000 : 24000, seed: 1 });
  const grassB = createGrass({ size: mobile ? 90 : 120, count: mobile ? 9000 : 22000, wide: 3.1, tall: 1.06, seed: 2 });
  scene.add(grassA, grassB); await yieldNow();
  const water = createWater(); water.renderOrder = 11; scene.add(water);
  grassA.renderOrder = -4; grassB.renderOrder = -3;
  const clouds = createClouds(q, cloudTex); scene.add(clouds); await yieldNow();
  const birds = createBirds(); scene.add(birds);
  const kelantan = createKelantan(); scene.add(kelantan); await yieldNow();
  const britain = createBritain(leafTex); scene.add(britain); await yieldNow();
  const memory = createMemory(); scene.add(memory.group);
  const [tentBuf, bake, stalls, crowdTex] = await Promise.all([fetch('/world/tent.bin').then((r) => r.arrayBuffer()), new THREE.TextureLoader().loadAsync('/world/tent.webp'), grab('/world/stalls.webp'), grab('/film/crowd.webp')]);
  const fest = createFestival(q, { tent: tentGeometry(tentBuf), bake, stalls, crowd: crowdTex }); scene.add(fest.group); await yieldNow();
  const london = createLondon(); scene.add(london.group);
  const works = createFireworks(); scene.add(works.mesh);

  const wau = createWau(wauTex);
  wau.group.scale.setScalar(3);
  scene.add(wau.group, wau.line);
  const ribbon = createRibbon(); scene.add(ribbon.mesh); const tailAt = new THREE.Vector3();
  const flock = createFlock(wauTex, flockItems(), heightAt);
  scene.add(flock.mesh, flock.strings);
  // each photograph of the history hangs from a small wau of its own
  const carriers = createFlock(wauTex, PHOTOS.map((p, i) => ({
    x: p.x + 0.2, y: p.y + 5.3, d: p.d + 0.4, s: 1.25, hue: i * 0.8, ph: i * 1.7 + 1,
    ties: [[p.x - 3.3, p.y + 3.2, p.d], [p.x + 3.3, p.y + 3.2, p.d + 0.55]],
  })), heightAt, 0.3);
  scene.add(carriers.mesh, carriers.strings);
  // and all forty-two go up again over London, lit from inside
  const r42 = rng(7);
  const lit = createFlock(wauTex, Array.from({ length: 42 }, (_, i) => ({ x: (r42() - 0.5) * 230, y: 34 + r42() * 66, d: 1430 + r42() * 130, s: 3 + r42() * 3, hue: i * 1.3, ph: r42() * 12 })), () => 4, 0.1);
  lit.own.uGlow.value = 1.35;
  scene.add(lit.mesh, lit.strings);

  /* ---- the story ---- */
  const load = (url) => new THREE.TextureLoader().loadAsync(url);
  const peopleTex = await grab('/film/people.webp');
  const people = createPeople(peopleTex, await load('/film/people-n.webp'));
  const photo = createPhoto({ renderer, mobile, people: peopleTex, who: WHO }); scene.add(photo.mesh); photo.load();
  if (mobile && ((navigator.hardwareConcurrency || 8) <= 4 || (navigator.deviceMemory || 8) <= 3)) photo.lighten();
  let phA = null, phB = null, phE = 0, phAlpha = 0; const phHand = new THREE.Vector2();
  scene.add(people.group);
  const MAK = new THREE.Vector3(3.3, 1.15, -41), PORCH = new THREE.Vector3(-18.5, 3.55, -66.6);
  const makField = people.add(WHO.mak, { x: 3.0, y: 0.28, d: 41, h: 1.9 });
  const makPorch = people.add(WHO.mak, { x: -18.95, y: 2.52, d: 66.5, h: 1.72, lamp: [-20.4, 4.3, -65.6], lampK: 1.7 });
  const makPhone = people.add(WHO.phone, { x: -18.95, y: 2.52, d: 66.5, h: 1.72, lamp: [-20.4, 4.3, -65.6], lampK: 1.7 });
  const friend = people.add(WHO.friend, { x: 3.9, y: 16.85, d: 784, h: 2.15, flame: 1.5 });
  const porchHand = PORCH.clone();
  const lamp = createLamp([1, 0.62, 0.26], 3.6, true), homeLamp = createLamp([1, 0.6, 0.24], 11);
  lamp.mesh.position.set(3.0, 18.2, -783.6); homeLamp.mesh.position.set(-20.3, 4.0, -66);
  scene.add(lamp.mesh, homeLamp.mesh);
  const phoneGlow = createLamp([0.55, 0.75, 1], 0.7); phoneGlow.mesh.position.copy(PORCH); scene.add(phoneGlow.mesh);
  const lights = createLights(heightAt); scene.add(lights.mesh);
  let phoneOn = 0;
  const snowfall = createSnowfall(mobile ? 600 : 1100); scene.add(snowfall.mesh);
  const plate = createPlate(); scene.add(plate.mesh);
  const thread = createThread([[2, 26, 1400], [0, 36, 1290], [0, 37, 1160], [0, 33, 1000], [0, 30, 860], [0, 22, 720], [0, 12, 600], [0, 7, 480], [0, 6.4, 380], [1, 6.8, 300], [0, 6.6, 220], [-7, 5.4, 140], [-13, 4.6, 92], [PORCH.x, PORCH.y, -PORCH.z]]);
  scene.add(thread.mesh);
  load('/film/winter.webp').then((t) => { t.colorSpace = THREE.SRGBColorSpace; plate.own.uMap.value = t; plate.own.uMapAspect.value = t.image.width / t.image.height; renderer.initTexture(t); });
  const LIE = new THREE.Vector3(1.2, 17.0, -780.2), LIE_Q = new THREE.Quaternion().setFromEuler(new THREE.Euler(-1.40, 0.04, 0.5));
  /** weights of the winter scenes at this moment */
  const mood = { plate: 0, dead: 0, tug: 0, tumble: 0, cut: 0, lie: 0, friend: 0, snow: 0, fall: 0 };
  let shakeT = 0;

  /* ---- view ---- */
  let W = 1, H = 1, portrait = false;
  function resize() {
    W = window.innerWidth; H = window.innerHeight;
    portrait = W / H < 0.82;
    camera.aspect = W / H;
    camera.updateProjectionMatrix();
    renderer.setPixelRatio(dpr * soft);
    renderer.setSize(W, H, false);
    const px = dpr * soft * (H / 900);
    fest.px.value = london.px.value = works.px.value = snowfall.own.uPx.value = lights.own.uPx.value = px;
    plate.own.uView.value = W / H;
    flight?.setPx(px);
    flock.own.uSquash.value = lit.own.uSquash.value = portrait ? 0.46 : Math.min(1, W / H / 1.55);
  }

  /* ---- state ---- */
  let soft = 1, rushFor = 0, calmFor = 0;
  let list = JOURNEY, lens = 45, rush = 0;                 // rush: how fast we are travelling, opens the lens
  let Pv = 0, springAt = startP, P = startP, goal = startP, paused = false, covered = false, time = 0, last = performance.now();
  const ptr = { x: 0, y: 0, tx: 0, ty: 0, on: false, push: 0 };
  const steer = { on: false, x: 0, y: 0, tx: 0, ty: 0.2 };  // used while the visitor flies it
  const pos = new THREE.Vector3(), look = new THREE.Vector3(), tmp = new THREE.Vector3(), tmp2 = new THREE.Vector3(), hand = new THREE.Vector3();
  const kPos = new THREE.Vector3(), kVel = new THREE.Vector3(), kGoal = new THREE.Vector3(), camPrev = new THREE.Vector3();
  const qt = new THREE.Quaternion(), e3 = new THREE.Euler(), ray = new THREE.Vector3();
  let roll = 0, loopT = -1, kReady = false, gustBoost = 0, kiteScreen = { x: 0, y: 0, r: 0 };

  /** the camera's flight path */
  function path(p, outPos, outLook) {
    const n = list.length - 1, i = clamp(Math.floor(p), 0, n - 1), t = clamp(p - i);
    const at = (k) => list[clamp(k, 0, n)];
    const A = at(i - 1), B = at(i), C = at(i + 1), D = at(i + 2);
    const along = (key, out) => {
      for (let n = 0; n < 3; n++) {
        // past the photographs the flight is dead straight and even
        const v = B.straight ? lerp(B[key][n], C[key][n], t) : cr(A[key][n], B[key][n], C[key][n], D[key][n], t);
        // never overshoot the two stations we are between
        const lo = Math.min(B[key][n], C[key][n]), hi = Math.max(B[key][n], C[key][n]);
        out.setComponent(n, n === 2 ? -clamp(v, lo, hi) : clamp(v, lo - 2, hi + 2));
      }
    };
    along(portrait ? 'camM' : 'cam', outPos); along(portrait ? 'lookM' : 'look', outLook);
  }

  let tieA, tieB, tieE = 0;
  function station(p) {
    const i = clamp(Math.floor(p), 0, list.length - 2), t = clamp(p - i);
    const B = list[i], C = list[i + 1];
    path(p, pos, look);
    const e = t * t * (3 - 2 * t), k = portrait ? 'kiteM' : 'kite', f = portrait ? 'fovM' : 'fov';
    lens = lerp(B[f], C[f], e);
    const a = ENVS[B.env], b = ENVS[C.env];
    U.uZen.value.lerpColors(a.zen, b.zen, e); U.uMid.value.lerpColors(a.mid, b.mid, e); U.uHor.value.lerpColors(a.hor, b.hor, e);
    U.uSunCol.value.lerpColors(a.sunCol, b.sunCol, e); U.uLight.value.lerpColors(a.light, b.light, e);
    U.uSun.value.lerpVectors(a.sun, b.sun, e).normalize();
    U.uFog.value = lerp(a.fog, b.fog, e); U.uMist.value = lerp(a.mist, b.mist, e);
    U.uNight.value = lerp(a.night, b.night, e); U.uFest.value = lerp(a.fest, b.fest, e);
    U.uBlow.value = lerp(a.blow, b.blow, e) + gustBoost;
    clouds.userData.show.lerpVectors(a.cl, b.cl, e);
    for (const key in mood) mood[key] = key === 'snow' || key === 'fall' ? lerp(a[key] || 0, b[key] || 0, e) : lerp(B[key] || 0, C[key] || 0, e);
    U.uSnow.value = mood.snow;
    // each sky photograph is turned until its sun stands where ours does
    const turn = (en) => (en.sky ? SKY[en.sky].sun - 0.5 - Math.atan2(en.sun.x, -en.sun.z) / (Math.PI * 2) : 0);
    U.uSkyA.value = SKY[a.sky || b.sky || 'dawn'].tex; U.uSkyB.value = SKY[b.sky || a.sky || 'dawn'].tex;
    U.uSkyK.value.set(a.sky ? a.skyW ?? 1 : 0, b.sky ? b.skyW ?? 1 : 0, a.sky ? turn(a) : turn(b), b.sky ? turn(b) : turn(a)); U.uSkyMix.value = e;
    tieA = B.tie; tieB = C.tie; tieE = e; phA = B; phB = C; phE = e;
    return [lerp(B[k][0], C[k][0], e), lerp(B[k][1], C[k][1], e), lerp(B[k][2], C[k][2], e)];
  }

  /** a point in front of the camera, from screen coordinates (-1..1) and a distance */
  function unproject(nx, ny, dist, out) {
    const th = Math.tan((camera.fov * Math.PI) / 360);
    ray.set(nx * th * camera.aspect, ny * th, -1).normalize().applyQuaternion(camera.quaternion);
    return out.copy(camera.position).addScaledVector(ray, dist);
  }

  /* the rings of the flight are set out from the same path */
  const rig = new THREE.PerspectiveCamera();
  const flight = createFlight({
    scene, path, kite: kPos,
    frame(p, nx, ny) {
      path(p, tmp, tmp2);
      rig.position.copy(tmp); rig.lookAt(tmp2); rig.updateMatrixWorld();
      const th = Math.tan((camera.fov * Math.PI) / 360);
      ray.set(nx * th * camera.aspect, ny * th, -1).normalize().applyQuaternion(rig.quaternion);
      return { point: rig.position.clone().addScaledVector(ray, portrait ? 19 : 13), quat: rig.quaternion.clone() };
    },
  });

  let slow = 0, fast = 0, warm = 0;
  // Sharpness follows speed. If less sharpness brings no more speed (a laptop saving its battery
  // is held at 30 frames a second, say) the sharpness is put back and left alone.
  let avg = 17, trial = null, noLower = 0, noRaise = 0;
  function adapt(ms) {
    if (warm++ < 30 || ms > 120) return;
    avg += (ms - avg) * 0.08;
    const now = performance.now();
    if (trial) {
      if (--trial.n > 0) return;
      if (avg > trial.avg * 0.9) { dpr = trial.dpr; resize(); noLower = now + 60000; } else noRaise = now + 20000;
      trial = null; slow = fast = 0;
      return;
    }
    if (ms > 24) { slow++; fast = 0; } else { slow = Math.max(0, slow - 1); fast = ms < 18.5 ? fast + 1 : 0; }
    if (slow > 24 && dpr <= 0.76 && !photo.lite) { photo.lighten(); slow = 0; return; }
    if (slow > 24 && dpr > 0.76 && now > noLower) { trial = { avg, dpr, n: 45 }; dpr = Math.max(0.75, dpr * 0.85); slow = 0; resize(); }
    else if (fast > 240 && dpr < maxDpr && now > noRaise) { dpr = Math.min(maxDpr, dpr * 1.12); fast = 0; resize(); }
  }

  resize();
  let nextWork = 0;
  function step(now) {
    requestAnimationFrame(step);
    if (paused || document.hidden) { last = now; return; }
    const raw = now - last;
    last = now;
    if (covered && !steer.on) return;
    adapt(raw);
    tick(Math.min(0.05, raw / 1000));
  }

  function tick(dt) {
    time += dt; U.uTime.value = time;
    if (flight.on) { P = flight.advance(dt); if (!flight.on) { list = JOURNEY; P = goal = S.field; } }
    else {
      if (P !== springAt) Pv = 0;                       // P was set from outside: start from rest
      const w = 8;                                       // a critically damped spring: no jolt at the start, no overshoot at the end
      Pv += (w * w * (goal - P) - 2 * w * Pv) * dt; P += Pv * dt; springAt = P;
      if (Math.abs(goal - P) < 1e-4 && Math.abs(Pv) < 1e-3) { P = springAt = goal; Pv = 0; }
    }
    photo.ahead(P, S);
    steer.x += (steer.tx - steer.x) * (1 - Math.exp(-dt * 9)); steer.y += (steer.ty - steer.y) * (1 - Math.exp(-dt * 9));
    ptr.x += (ptr.tx - ptr.x) * (1 - Math.exp(-dt * 4)); ptr.y += (ptr.ty - ptr.y) * (1 - Math.exp(-dt * 4));
    gustBoost *= Math.exp(-dt * 1.1);

    const k = station(P);
    const floor = heightAt(pos.x, -pos.z) + 1.4;
    if (pos.y < floor) pos.y = floor;
    camera.position.copy(pos);
    const lean = flight.on ? 0 : 1 - mood.dead * 0.85;
    if (shakeT > 0) {
      shakeT = Math.max(0, shakeT - dt * 1.6);
      camera.position.x += Math.sin(time * 71) * 0.28 * shakeT; camera.position.y += Math.sin(time * 83) * 0.22 * shakeT;
    }
    camera.position.x += (Math.sin(time * 0.31) * 0.14 + ptr.x * 0.55) * lean;
    camera.position.y += (Math.sin(time * 0.43) * 0.10 + ptr.y * 0.22) * lean;
    look.x += ptr.x * 1.6 * lean; look.y += ptr.y * 0.8 * lean;
    if (P < 1) camera.position.z -= Math.sin(time * 0.16) * 0.9 * (1 - P);
    camera.lookAt(look);
    // the faster we go the wider the lens, so that a long jump feels like flight
    const moved = kReady ? Math.min(tmp.copy(camera.position).sub(camPrev).length() / Math.max(dt, 0.001), 400) : 0;
    rush += (clamp((moved - 30) / 190) - rush) * (1 - Math.exp(-dt * 3.2));
    camera.fov = lens + rush * (lens > 20 ? 20 : 0);
    // while we rush the picture is drawn a little softer, which nobody sees in motion; sharp again once we slow down
    if (rush > 0.3 && soft === 1) { if ((rushFor += dt) > 0.12) { soft = 0.78; resize(); } } else if (rush < 0.12 && soft < 1) { if ((calmFor += dt) > 0.45) { soft = 1; resize(); } } else { rushFor = calmFor = 0; }
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();

    // the patch of grass sits mostly in front of us
    tmp.copy(look).sub(pos).setY(0).normalize();
    grassA.userData.fwd.set(tmp.x, tmp.z); grassB.userData.fwd.set(tmp.x, tmp.z); U.uHead.value.set(tmp.x, tmp.z);
    const back = tmp.z > 0.1;                              // flying home
    const d = -pos.z;
    const overland = pos.y < 60 && !(d > 330 && d < 640);
    grassA.visible = overland && pos.y < 30; grassB.visible = overland;
    kelantan.visible = d < (back ? 720 : 420); birds.visible = d < 420 && !back; britain.visible = d > 520; memory.group.visible = carriers.mesh.visible = carriers.strings.visible = d > 780 && d < 1260 && !back;
    const moonshot = list === JOURNEY && Math.abs(P - S.luna) < 0.42;
    fest.group.visible = d > 1235 && !moonshot; london.group.visible = d > 1250 && !moonshot; water.visible = d > 150;
    flock.mesh.visible = flock.strings.visible = d > 600 && d < 1010;
    water.position.x = pos.x; water.position.z = pos.z;
    flock.own.uRise.value = list === JOURNEY ? clamp((P - S.lift + 0.35) / 1.1) : 1;
    if (list === JOURNEY && P < S.lift - 0.4) flock.mesh.visible = flock.strings.visible = false;
    lit.mesh.visible = lit.strings.visible = d > 1230 && P > S.market && list === JOURNEY;

    /* ---- the story ---- */
    const film = list === JOURNEY;
    people.group.visible = film;
    makField.mesh.visible = d < 90 && !back && !(film && P < S.leave0);
    makPorch.mesh.visible = film && P > S.mak + 0.4 && P < S.turn + 0.4;
    makPhone.mesh.visible = film && P > S.back4;
    // the string is wherever her hand is
    makField.mesh.position.x = portrait ? 3.95 : 3.8;
    // in the photographs Mak stands in the picture, and the string goes to her hand there
    phAlpha = photo.update(phA, phB, phE, W / H, portrait, ptr, film);
    const inPhoto = phAlpha > 0.001 && photo.own.uFigA.value > 0.01;
    if (inPhoto) { photo.hand(phHand); unproject(phHand.x, phHand.y, 9, MAK); porchHand.copy(MAK); }
    photo.thread(inPhoto && P > S.back5 ? clamp((P - S.works - 0.5) * 1.5) : 0);
    if (makField.mesh.visible && !(phAlpha > 0.001)) makField.hand(camera, MAK);
    if (makPorch.mesh.visible && !inPhoto) makPorch.hand(camera, porchHand);
    if (makPhone.mesh.visible) {                              // the long thread ends at PORCH: she stands so that her hand is there
      makPhone.hand(camera, tmp); makPhone.mesh.position.x += PORCH.x - tmp.x; makPhone.mesh.position.z += PORCH.z - tmp.z;
    }
    homeLamp.own.uK.value = film && d < 720 ? clamp(U.uNight.value * 2.2) * (0.10 + 0.9 * clamp((pos.distanceTo(PORCH) - 12) / 70)) : 0;
    friend.mesh.visible = film && mood.friend > 0.01 && d > 700 && d < 860;
    friend.own.uA.value = clamp(mood.friend * 1.6) * clamp((S.network - 0.35 - P) * 4);
    friend.mesh.position.z = -784 - (1 - clamp(mood.friend * 1.15)) * 7; friend.mesh.position.x = 3.9 + (1 - clamp(mood.friend * 1.15)) * 2.6;
    friend.hand(camera, lamp.mesh.position);
    lamp.own.uK.value = friend.mesh.visible ? clamp(mood.friend * 1.5) * clamp(mood.snow * 1.6 - 0.5) : 0;
    U.uTorch.value.set(lamp.mesh.position.x, lamp.mesh.position.z + 1.5, lamp.own.uK.value * 1.5, 6.5);
    snowfall.own.uFall.value = film ? mood.fall : 0; snowfall.mesh.visible = film && mood.fall > 0.01;
    const pl = film && plate.own.uMap.value ? clamp(mood.plate * 1.25) : 0;
    plate.mesh.visible = pl > 0.004; plate.own.uA.value = pl;
    plate.own.uZoom.value = 1.04 + clamp((P - S.white) / 3) * 0.26 + Math.sin(time * 0.2) * 0.006; plate.own.uPan.value.set(ptr.x * 0.018, ptr.y * 0.012);
    const still = pl > 0.995 || phAlpha > 0.995;                              // only the photograph shows: rest the landscape
    lights.mesh.visible = film && P > S.works + 0.4 && P < S.porch; lights.own.uK.value = U.uNight.value * clamp((P - S.works - 0.4) * 1.4);
    tmp.set(0.06, 0.34, 0).applyQuaternion(camera.quaternion).add(PORCH); makPhone.own.uCool.value.copy(tmp); phoneGlow.mesh.position.copy(tmp); if (phAlpha > 0.001 && photo.own.uFigA.value > 0.01) { photo.hand(phHand, 'phone'); unproject(phHand.x, phHand.y, 8.9, phoneGlow.mesh.position); } makPhone.own.uCoolK.value = phoneGlow.own.uK.value * 0.9;
    friend.own.uLamp.value.copy(lamp.mesh.position); friend.own.uLampK.value = lamp.own.uK.value * 0.8; lamp.own.uK.value *= 0.6;
    phoneGlow.own.uK.value += ((film && P > S.porch - 0.3 && P < S.wide + 0.2 ? phoneOn : 0) * 0.4 - phoneGlow.own.uK.value) * Math.min(1, dt * 4);
    thread.mesh.visible = film && P > S.works + 0.5 && P < S.rest + 0.4 && !(phAlpha > 0.995 && P > S.back5); thread.own.uK.value = clamp((P - S.works - 0.5) * 1.5);
    wau.uHurt.value = film && P > S.snap + 0.4 ? 1 : 0;
    wau.uMend.value.set(...[S.spine, S.bow, S.string, S.moon].map((n) => film ? clamp((P - n + 0.22) / 0.4) : 1));
    if (still) for (const o of [grassA, grassB, water, clouds, britain, flock.mesh, flock.strings, kelantan, fest.group, london.group, lit.mesh, lit.strings]) o.visible = false;
    else clouds.visible = true;
    lit.own.uRise.value = clamp((P - S.market - 0.2) / 1.4);
    wau.uGlow.value = U.uNight.value * 0.85;

    // the pointer is a gust of wind over the grass
    if (grassA.visible) {
      unproject(ptr.x, ptr.y, 1, tmp);
      ray.copy(tmp).sub(camera.position).normalize();
      const ground = heightAt(camera.position.x, d + 8) + 0.5;
      const t = ray.y < -0.02 ? (ground - camera.position.y) / ray.y : 40;
      tmp.copy(camera.position).addScaledVector(ray, clamp(t, 3, 40));
      U.uPush.value.x += (tmp.x - U.uPush.value.x) * 0.25; U.uPush.value.y += (tmp.z - U.uPush.value.y) * 0.25;
      ptr.push += ((ptr.on ? 1 : 0) - ptr.push) * 0.08;
      U.uPush.value.z = ptr.push * (0.75 + gustBoost); U.uPush.value.w = 2.6 + clamp(t, 3, 40) * 0.12;
    }

    /* ---- the wau: a heavy spring chasing a place in the sky ---- */
    const sway = 0.028;
    let nx = k[0] + Math.sin(time * 0.62) * sway + Math.sin(time * 1.43) * sway * 0.4 + ptr.x * 0.10;
    let ny = k[1] + Math.sin(time * 0.83) * sway * 1.1 + Math.sin(time * 1.9) * sway * 0.3 + ptr.y * 0.08;
    let dist = k[2];
    if (mood.tug > 0.01) { nx += (Math.sin(time * 19) * 0.016 + Math.sin(time * 31) * 0.01) * mood.tug; ny += Math.sin(time * 23) * 0.014 * mood.tug; }
    if (steer.on) { nx = steer.x; ny = steer.y; dist = portrait ? 19 : 13; }
    if (loopT >= 0) {
      loopT += dt / 1.15;
      const a = loopT * Math.PI * 2, rr = 0.2 * Math.sin(Math.PI * Math.min(1, loopT));
      nx += Math.sin(a) * rr / camera.aspect * 1.3; ny += (1 - Math.cos(a)) * rr * 0.9;
      if (loopT >= 1) loopT = -1;
    }
    unproject(nx, ny, dist, kGoal);
    const lie = film ? mood.lie : 0;
    if (lie > 0.001) { kGoal.lerp(LIE, lie); if (lie > 0.9 && kPos.distanceToSquared(LIE) > 900) { kPos.copy(LIE); kVel.set(0, 0, 0); } }
    if (!kReady) { kPos.copy(kGoal); camPrev.copy(camera.position); kReady = true; }
    // ride along with the camera so that fast scrolling never leaves the wau behind
    tmp.copy(camera.position).sub(camPrev); camPrev.copy(camera.position);
    kPos.addScaledVector(tmp, 0.95 * (1 - lie));
    if (kPos.distanceToSquared(camera.position) > 14400) { kPos.copy(kGoal); kVel.set(0, 0, 0); }
    const stiff = steer.on ? 34 : 13, damp = steer.on ? 8 : 4.6;
    tmp.copy(kGoal).sub(kPos).multiplyScalar(stiff).addScaledVector(kVel, -damp);
    kVel.addScaledVector(tmp, dt); kPos.addScaledVector(kVel, dt);
    wau.group.position.copy(kPos);
    // face the flyer, lean back into the wind, bank into turns
    tmp2.copy(kVel).applyQuaternion(qt.copy(camera.quaternion).invert());
    const bank = clamp(-tmp2.x * 0.075, -0.7, 0.7) + Math.sin(time * 0.9) * 0.05 + Math.sin(time * 2.3) * 0.02;
    roll += (bank - roll) * (1 - Math.exp(-dt * 6));
    const spin = loopT >= 0 ? -loopT * Math.PI * 2 : 0;
    const closeUp = list === JOURNEY ? clamp(1 - Math.max(0, S.spine - P, P - S.moon) / 0.8) : 0;
    e3.set(-0.34 + clamp(tmp2.y * 0.05, -0.35, 0.35) + closeUp * 0.22 + Math.sin(time * 0.7) * 0.04, ptr.x * 0.16 + Math.sin(time * 0.53) * 0.09 * (1 - closeUp * 0.4), roll + spin);
    if (mood.tumble > 0.01 && lie < 0.5) { e3.x += Math.sin(time * 3.1) * 0.9 * mood.tumble; e3.z += time * 2.6 * mood.tumble; }
    wau.group.quaternion.copy(camera.quaternion).multiply(qt.setFromEuler(e3));
    if (lie > 0.001) wau.group.quaternion.slerp(LIE_Q, lie);
    wau.group.updateMatrixWorld();
    wau.vel.copy(kVel);
    unproject(nx * 0.25 + (portrait ? 0.05 : -0.06), -1.25, 5, hand);
    let sag = 0.5 + dist * 0.03;
    // in Kelantan the string is in Mak's hand
    const tied = (t) => (t === 'mak' ? MAK : t === 'porch' ? (makPhone.mesh.visible && !(phAlpha > 0.001) ? PORCH : porchHand) : null);
    const ta = film ? tied(tieA) : null, tb = film ? tied(tieB) : null;
    if (ta || tb) {
      tmp.copy(ta || hand).lerp(tb || hand, tieE); sag = lerp(ta ? ta.distanceTo(kPos) * 0.07 : sag, tb ? tb.distanceTo(kPos) * 0.07 : sag, tieE);
      hand.copy(tmp);
    }
    const snapped = film && mood.cut > 0.03 && P > S.snap + 0.25;
    if (snapped) { hand.copy(kPos).addScaledVector(kVel, -0.16); hand.x += Math.sin(time * 3.4) * 0.7 + 0.8; hand.y -= lie > 0.5 ? 0.1 : 1.2 - 3.2 * mood.tumble; hand.z += 1.4; sag = -0.4 + Math.sin(time * 5) * 0.3; }
    wau.setString(hand, sag);
    ribbon.update(camera, wau.group.localToWorld(tailAt.copy(wau.anchors.moon)), steer.on ? 0.85 : 0, dt);
    wau.line.visible = !film || (!(P > S.works + 0.6 && P < S.end - 0.4));
    wau.line.material.opacity = 0.75;

    tmp.copy(kPos).project(camera);
    kiteScreen.x = (tmp.x * 0.5 + 0.5) * W; kiteScreen.y = (0.5 - tmp.y * 0.5) * H;
    kiteScreen.r = (3 / kPos.distanceTo(camera.position)) / Math.tan((camera.fov * Math.PI) / 360) * H * 0.5;

    memory.update(dt);
    if (time > 2 || d > 300) memory.load(renderer, time);
    if (fest.group.visible) fest.update(time);
    if (list === JOURNEY && (P > S.market + 0.6 && P < S.turnB + 0.2 || P > S.end - 0.6) && time > nextWork) {
      works.burst((Math.random() - 0.5) * 150, 52 + Math.random() * 40, 1545 + Math.random() * 30);
      nextWork = time + 0.55 + Math.random() * 1.3;
    }
    renderer.render(scene, camera);
    onFrame(P, dt);
  }

  const proj = new THREE.Vector3();
  const toScreen = (v) => { proj.copy(v).project(camera); return { x: (proj.x * 0.5 + 0.5) * W, y: (0.5 - proj.y * 0.5) * H, on: proj.z < 1 && Math.abs(proj.x) < 1.1 && Math.abs(proj.y) < 1.1 }; };

  // Draw every part of the world once, tiny and behind the poster, so that the graphics card has
  // compiled and uploaded it all before anyone scrolls there. One part at a time keeps the page responsive.
  try { await renderer.compileAsync(scene, camera); } catch { /* older drivers compile on first use instead */ }
  const everything = [...scene.children];
  const was = everything.map((o) => o.visible);
  everything.forEach((o) => { o.visible = false; });
  for (const o of everything) {
    const items = o.isGroup ? [...o.children] : [null];
    const shown = items.map((c) => c?.visible);
    o.visible = true;
    items.forEach((c) => { if (c) c.visible = false; });
    for (const c of items) {
      if (c) c.visible = true;
      const culled = [];
      (c || o).traverse((m) => { if (m.frustumCulled) { m.frustumCulled = false; culled.push(m); } });
      renderer.setViewport(0, 0, 8, 8);
      renderer.render(scene, camera);
      culled.forEach((m) => { m.frustumCulled = true; });
      if (c) c.visible = false;
      await yieldNow();
    }
    items.forEach((c, i) => { if (c) c.visible = shown[i]; });
    o.visible = false;
  }
  everything.forEach((o, i) => { o.visible = was[i]; });
  window.addEventListener('resize', resize);
  resize();
  tick(0.016); tick(0.016);
  requestAnimationFrame((t) => { last = t; step(t); });

  return {
    setP(p, now = false) { if (flight.on) return; goal = clamp(p, 0, LAST); if (now || covered) { P = goal; kReady = false; } },
    get P() { return P; },
    get rush() { return rush; },
    pointer(nx, ny) { ptr.tx = nx; ptr.ty = ny; ptr.on = true; },
    pointerOut() { ptr.on = false; },
    gust(v = 1) { gustBoost = Math.min(1.6, gustBoost + v); },
    loop() { if (loopT < 0) { loopT = 0; gustBoost = Math.min(1.6, gustBoost + 0.8); } },
    shake() { shakeT = 1; },
    phone(v) { phoneOn = v; },
    firework(nx, ny) { unproject(nx, ny, 150, tmp); works.burst(tmp.x, tmp.y, -tmp.z); },
    cover(v) { covered = v; },
    get covered() { return covered; },
    pause(v) { paused = v; },
    kiteAt: () => kiteScreen,
    chapter(i) { return toScreen(flock.where(i, tmp)); },
    part(name) { return toScreen(wau.group.localToWorld(tmp.copy(wau.anchors[name]))); },
    speed: () => kVel.length(),
    fly(cb) { steer.on = true; steer.x = steer.tx = 0.2; steer.y = steer.ty = 0.2; list = FLIGHT; P = flight.start(cb, FLIGHT.length - 1); goal = P; kReady = false; },
    stopFly() { steer.on = false; flight.stop(); list = JOURNEY; kReady = false; },
    steer, scene, camera, renderer,
    debug: { tick, flight, get dpr() { return dpr; }, info: () => renderer.info.render },
  };
}
