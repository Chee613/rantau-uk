/*
  A sunrise comet follows the pointer: a glowing tail in the colours of the logo's seven blades,
  sparks shed when you move fast, a ring of sparks when you reach something you can press, a burst
  when you click. Mouse only, and only for people who have not asked for less motion. The normal cursor stays.
*/
const SUNRISE = [[255, 238, 170], [255, 194, 51], [255, 130, 18], [255, 63, 32], [207, 22, 65], [124, 39, 176], [79, 33, 153]];
// the comet takes the colour of the scene it is in
const TONES = {
  sun: SUNRISE,
  sky: [[255, 250, 225], [255, 214, 120], [170, 215, 255], [110, 170, 245], [80, 125, 220], [70, 90, 190], [60, 60, 150]],
  ice: [[245, 252, 255], [205, 232, 255], [160, 205, 252], [118, 170, 240], [92, 132, 222], [82, 98, 196], [70, 66, 160]],
  lantern: [[255, 246, 205], [255, 212, 96], [255, 150, 64], [255, 88, 120], [232, 60, 172], [150, 64, 226], [84, 60, 204]],
  ember: [[255, 238, 196], [255, 202, 120], [246, 160, 72], [222, 112, 42], [176, 72, 32], [116, 46, 40], [64, 30, 42]],
};
const PAL = SUNRISE.map((c) => [...c]);
let toneGoal = SUNRISE, tag = null, poke = () => {};
/** set the comet's colours for a scene: sun, sky, ice, lantern or ember */
export function tone(name) { const t = TONES[name] || SUNRISE; if (t !== toneGoal) { toneGoal = t; poke(); } }
/** a word beside the pointer, such as "Fly" over the kite; null to hide it */
export function label(text) { if ((text || null) !== tag) { tag = text || null; poke(); } }
const PRESSABLE = 'a[href], button, [role="button"], input, select, textarea, summary, label, .member';
const TAIL = 0.34;     // seconds of path the tail remembers
const MAX = 220;       // sparks at most

const mix = (t) => {
  const f = Math.min(0.999, Math.max(0, t)) * (PAL.length - 1), i = Math.floor(f), k = f - i, a = PAL[i], b = PAL[i + 1];
  return [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];
};
const rgba = (c, a) => `rgba(${c[0] | 0}, ${c[1] | 0}, ${c[2] | 0}, ${a})`;

let started = false;
export function start(first) {
  if (started) return; started = true;
  const cv = document.createElement('canvas');
  cv.className = 'comet-cursor'; cv.setAttribute('aria-hidden', 'true');
  document.body.append(cv);
  const g = cv.getContext('2d');
  let W = 0, H = 0;
  const size = () => {
    const dpr = Math.min(devicePixelRatio || 1, 2); W = innerWidth; H = innerHeight;
    cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); g.setTransform(dpr, 0, 0, dpr, 0, 0);
  };
  size(); addEventListener('resize', size);

  const path = [];                       // recent pointer positions {x, y, t}
  const sparks = [];                     // {x, y, vx, vy, life, age, r, c}
  let mx = first.clientX, my = first.clientY, hx = mx, hy = my, over = 0, overGoal = 0, tagK = 0, tagWas = null, tagText = '', idle = 0, inside = true, running = false, last = performance.now();

  const spark = (x, y, vx, vy, r, c, life) => { if (sparks.length < MAX) sparks.push({ x, y, vx, vy, r, c, life, age: 0 }); };
  const ring = (n, speed, big) => {
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + Math.random() * 0.3, s = speed * (0.7 + Math.random() * 0.6);
      spark(mx, my, Math.cos(a) * s, Math.sin(a) * s, (big ? 2.6 : 1.8) + Math.random() * 1.6, mix(i / n), 0.55 + Math.random() * 0.35);
    }
  };

  addEventListener('pointermove', (e) => {
    if (e.pointerType !== 'mouse') return;
    mx = e.clientX; my = e.clientY; idle = 0; inside = true;
    const now = e.target instanceof Element && e.target.closest(PRESSABLE) ? 1 : 0;
    if (now && !overGoal) ring(16, 120, false);
    overGoal = now;
    wakeUp();
  }, { passive: true });
  addEventListener('pointerdown', (e) => { if (e.pointerType === 'mouse') { ring(26, 190, true); wakeUp(); } }, { passive: true });
  document.addEventListener('pointerleave', () => { inside = false; wakeUp(); });

  poke = () => wakeUp();
  function wakeUp() { if (!running) { running = true; last = performance.now(); requestAnimationFrame(step); } }

  let box = [0, 0, W, H];
  function step(now) {
    const dt = Math.min(0.033, (now - last) / 1000), t = now / 1000; last = now; idle += dt;
    // colours drift toward the scene's own, the word beside the pointer fades in and out
    for (let i = 0; i < PAL.length; i++) for (let j = 0; j < 3; j++) PAL[i][j] += (toneGoal[i][j] - PAL[i][j]) * Math.min(1, dt * 2.5);
    if (tag !== tagWas) { if (tag) { tagText = tag; ring(16, 120, false); } tagWas = tag; }
    tagK += ((tag ? 1 : 0) - tagK) * Math.min(1, dt * 12);
    over += (Math.max(overGoal, tag ? 1 : 0) - over) * Math.min(1, dt * 10);
    // the head follows with a little lag, which is what makes the tail curl
    const px = hx, py = hy;
    hx += (mx - hx) * Math.min(1, dt * 26); hy += (my - hy) * Math.min(1, dt * 26);
    const speed = Math.hypot(hx - px, hy - py) / Math.max(dt, 1e-3);
    path.push({ x: hx, y: hy, t });
    while (path.length && t - path[0].t > TAIL) path.shift();
    // sparks shed from the head when moving fast
    const shed = Math.min(6, speed * dt * 0.09);
    for (let i = 0; i < Math.floor(shed + Math.random()); i++) {
      const dx = (hx - px) || 0.001, dy = (hy - py) || 0.001, l = Math.hypot(dx, dy), nx = -dy / l, ny = dx / l, side = (Math.random() - 0.5) * 70;
      spark(hx, hy, -dx / l * (20 + Math.random() * 50) + nx * side, -dy / l * (20 + Math.random() * 50) + ny * side - 12, 1 + Math.random() * 2.2, mix(0.15 + Math.random() * 0.7), 0.5 + Math.random() * 0.5);
    }
    for (const s of sparks) {
      s.age += dt;
      // a slow curl, like embers in warm air
      const curl = Math.sin(s.x * 0.02 + t * 2) * 40;
      s.vx += curl * dt; s.vy += (-18 - s.vy * 0.8) * dt; s.vx *= 1 - 1.6 * dt;
      s.x += s.vx * dt; s.y += s.vy * dt;
    }
    for (let i = sparks.length - 1; i >= 0; i--) if (sparks[i].age > sparks[i].life) sparks.splice(i, 1);

    const shown = inside ? (idle > 3 ? 0.45 : 1) : 0;
    g.clearRect(box[0], box[1], box[2] - box[0], box[3] - box[1]);
    let x0 = hx, y0 = hy, x1 = hx, y1 = hy;
    const grow = (x, y, r) => { if (x - r < x0) x0 = x - r; if (y - r < y0) y0 = y - r; if (x + r > x1) x1 = x + r; if (y + r > y1) y1 = y + r; };

    // the tail: soft discs along the remembered path, from violet at the end to gold at the head
    if (path.length > 1 && shown > 0) {
      const n = path.length;
      for (let i = 0; i < n - 1; i++) {
        const a = path[i], b = path[i + 1], d = Math.hypot(b.x - a.x, b.y - a.y), steps = Math.max(1, Math.ceil(d / 2.2));
        for (let k = 0; k < steps; k++) {
          const f = (i + k / steps) / (n - 1), x = a.x + (b.x - a.x) * (k / steps), y = a.y + (b.y - a.y) * (k / steps);
          const r = 1.4 + 9 * Math.pow(f, 1.5), c = mix(1 - f);
          g.fillStyle = rgba(c, 0.2 * f * shown); g.beginPath(); g.arc(x, y, r * 2.4, 0, 7); g.fill();
          g.fillStyle = rgba(c, 0.85 * Math.pow(f, 0.8) * shown); g.beginPath(); g.arc(x, y, r, 0, 7); g.fill();
          grow(x, y, r * 2.2);
        }
      }
    }
    // sparks
    for (const s of sparks) {
      const k = 1 - s.age / s.life, r = s.r * (0.4 + 0.6 * k);
      g.fillStyle = rgba(s.c, 0.18 * k * shown); g.beginPath(); g.arc(s.x, s.y, r * 2.6, 0, 7); g.fill();
      g.fillStyle = rgba(s.c, 0.95 * k * shown); g.beginPath(); g.arc(s.x, s.y, r, 0, 7); g.fill();
      grow(s.x, s.y, r * 2.6);
    }
    // the head: a small sun that breathes, and a ring when something can be pressed
    if (shown > 0) {
      const pulse = 1 + Math.sin(t * 3) * 0.12, R = (5 + over * 4) * pulse;
      const glow = g.createRadialGradient(hx, hy, 0, hx, hy, R * 3.2);
      glow.addColorStop(0, rgba(PAL[0], 0.95 * shown)); glow.addColorStop(0.3, rgba(PAL[1], 0.55 * shown)); glow.addColorStop(1, rgba(PAL[3], 0));
      g.fillStyle = glow; g.beginPath(); g.arc(hx, hy, R * 3.2, 0, 7); g.fill();
      if (tagK > 0.02) {
        g.font = '700 13px Bricolage, system-ui, sans-serif';
        const tw = g.measureText(tagText).width + 22, tx = mx + 20, ty = my - 34 + (1 - tagK) * 8;
        g.fillStyle = rgba(PAL[1], 0.95 * tagK); g.beginPath(); g.roundRect(tx, ty, tw, 24, 12); g.fill();
        g.fillStyle = `rgba(26, 18, 48, ${tagK})`; g.fillText(tagText, tx + 11, ty + 16.5);
        grow(tx + tw, ty - 4, 4); grow(tx, ty + 28, 4);
      }
      if (over > 0.02) { g.strokeStyle = rgba(PAL[1], 0.9 * over * shown); g.lineWidth = 2; g.beginPath(); g.arc(mx, my, 16 + 4 * over + Math.sin(t * 4) * 1.5, 0, 7); g.stroke(); }
      grow(hx, hy, R * 3.2 + 24); grow(mx, my, 26);
    }
    box = [x0 - 4, y0 - 4, x1 + 4, y1 + 4];
    if (!sparks.length && path.length < 2 && idle > 0.6 && Math.abs(Math.max(overGoal, tag ? 1 : 0) - over) < 0.01 && Math.abs((tag ? 1 : 0) - tagK) < 0.01 && (!inside || idle > 3.5)) { running = false; if (!inside) g.clearRect(0, 0, W, H); return; }
    requestAnimationFrame(step);
  }
  wakeUp();
}
