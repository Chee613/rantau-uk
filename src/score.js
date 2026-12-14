/*
  The score. Everything is played live in the browser, nothing is downloaded: a plucked sape (the lute of
  Sarawak), a soft piano, a pad, a little drum for the festival, the wind, and the hum of the busur.
  An original piece in D. It follows the story: it thins out in winter, stops dead when the string
  snaps, and comes back one note at a time.
*/
const BEAT = 60 / 60, BAR = BEAT * 4;
const hz = (n) => 440 * 2 ** ((n - 69) / 12);

// [beat in the eight-bar tune, MIDI note, strength]
const TUNE = [
  [0, 69, 1], [1.5, 71, 0.7], [2, 74, 0.9], [4, 71, 0.9], [6, 69, 0.7], [7, 66, 0.6],
  [8, 67, 0.9], [9, 69, 0.6], [10, 71, 0.8], [12, 69, 1],
  [16, 74, 1], [17.5, 76, 0.7], [18, 78, 1], [20, 76, 0.9], [22, 74, 0.7], [23, 71, 0.6],
  [24, 69, 0.9], [25, 71, 0.6], [26, 67, 0.8], [28, 66, 0.9], [30, 64, 0.7], [31, 62, 0.5],
];
const WARM = [[50, 57, 62, 66], [47, 54, 62, 69], [43, 55, 59, 66], [45, 52, 57, 64]];   // D, Bm, G, A
const COLD = [[47, 54, 59, 62], [43, 50, 59, 62], [40, 52, 55, 59], [42, 49, 54, 57]];   // Bm, G, Em, F#m
const COLD_TUNE = [[0, 78, 0.5], [3, 74, 0.4], [8, 71, 0.5], [11, 69, 0.35], [16, 74, 0.45], [20, 71, 0.4], [24, 66, 0.45]];

/** how loud each part is in each part of the story */
const MIX = {
  home: { pad: 0.5, arp: 0.5, sape: 0.9, piano: 0.15, drum: 0, wind: 0.5, hum: 1, cricket: 0.2, waves: 0, crowd: 0 , birds: 0.55 },
  sea: { pad: 0.75, arp: 0.7, sape: 0.55, piano: 0.4, drum: 0, wind: 0.9, hum: 1, cricket: 0, waves: 0.9, crowd: 0 , birds: 0 },
  winter: { pad: 0.3, arp: 0, sape: 0, piano: 0.75, drum: 0, wind: 0.7, hum: 0.5, cold: true, cricket: 0, waves: 0, crowd: 0 , birds: 0 },
  silence: { pad: 0, arp: 0, sape: 0, piano: 0, drum: 0, wind: 0.1, hum: 0, cut: true, cricket: 0, waves: 0, crowd: 0 , birds: 0 },
  help: { pad: 0.28, arp: 0, sape: 0.75, piano: 0, drum: 0, wind: 0.3, hum: 0.2, cricket: 0, waves: 0, crowd: 0 , birds: 0 },
  spring: { pad: 0.7, arp: 0.75, sape: 0.6, piano: 0.4, drum: 0, wind: 0.5, hum: 1, cricket: 0, waves: 0, crowd: 0 , birds: 0.25 },
  feast: { pad: 0.6, arp: 0.9, sape: 0.8, piano: 0.4, drum: 0.6, wind: 0.2, hum: 0.5, cricket: 0, waves: 0, crowd: 0.8 , birds: 0 },
  passage: { pad: 0.85, arp: 0.25, sape: 0.1, piano: 0.6, drum: 0, wind: 0.8, hum: 0.4, cricket: 0, waves: 0.7, crowd: 0 , birds: 0 },
  porch: { pad: 0.42, arp: 0.15, sape: 1, piano: 0.25, drum: 0, wind: 0.3, hum: 0.2, cricket: 1, waves: 0, crowd: 0 , birds: 0 },
  turn: { pad: 0.6, arp: 0.5, sape: 0.7, piano: 0.5, drum: 0.15, wind: 0.3, hum: 0.6, cricket: 0, waves: 0, crowd: 0 , birds: 0.7 },
};

/** which part of the story shot number P belongs to */
export function sceneAt(P, S) {
  if (P < S.shore - 0.4) return 'home';
  if (P < S.cloud + 0.7) return 'sea';
  if (P < S.snap + 0.3) return 'winter';
  if (P < S.ground + 0.45) return 'silence';
  if (P < S.lift - 0.35) return 'help';
  if (P < S.crane - 0.2) return 'spring';
  if (P < S.works + 0.5) return 'feast';
  if (P < S.porch - 0.4) return 'passage';
  if (P < S.rest - 0.1) return 'porch';
  return 'turn';
}

export function createScore() {
  const ctx = new AudioContext();
  const sr = ctx.sampleRate;
  const gain = (v, to) => { const g = ctx.createGain(); g.gain.value = v; if (to) g.connect(to); return g; };
  const out = ctx.createDynamicsCompressor(); out.threshold.value = -16; out.ratio.value = 3; out.connect(ctx.destination);
  const master = gain(0, out);

  // a room: three seconds of soft decay
  const ir = ctx.createBuffer(2, sr * 3, sr);
  for (let c = 0; c < 2; c++) {
    const d = ir.getChannelData(c); let y = 0;
    for (let i = 0; i < d.length; i++) { const t = i / d.length; y += ((Math.random() * 2 - 1) - y) * (0.6 - 0.45 * t); d[i] = y * (1 - t) ** 3.2; }
  }
  const room = ctx.createConvolver(); room.buffer = ir; const wet = gain(0.55, master); room.connect(wet);
  const bus = {};
  for (const [k, send] of [['pad', 0.5], ['arp', 0.45], ['sape', 0.6], ['piano', 0.7], ['drum', 0.25], ['wind', 0], ['hum', 0], ['cricket', 0.2], ['waves', 0.1], ['crowd', 0.3], ['birds', 0.15]]) {
    bus[k] = gain(0, master);
    if (send) bus[k].connect(gain(send, room));
  }

  /* plucked string (Karplus–Strong), three strings tuned an octave apart and bent to pitch */
  const strings = [98, 196, 392].map((f) => {
    const b = ctx.createBuffer(1, sr * 3, sr), d = b.getChannelData(0), n = Math.round(sr / f), line = new Float32Array(n);
    let y = 0;
    for (let i = 0; i < n; i++) { y += ((Math.random() * 2 - 1) - y) * 0.55; line[i] = y; }
    for (let i = 0, p = 0; i < d.length; i++) { const q = (p + 1) % n; const v = line[p]; line[p] = (line[p] * 0.5 + line[q] * 0.5) * 0.9968; d[i] = v * Math.min(1, i / 60); p = q; }
    return { f: sr / n, b };
  });
  function pluck(note, t, v, to) {
    const f = hz(note), s = strings.reduce((a, b) => (Math.abs(Math.log2(f / b.f)) < Math.abs(Math.log2(f / a.f)) ? b : a));
    const src = ctx.createBufferSource(); src.buffer = s.b; src.playbackRate.value = f / s.f;
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.setValueAtTime(2600 + v * 2200, t); lp.frequency.exponentialRampToValueAtTime(900, t + 1.4);
    src.connect(lp).connect(gain(v * 0.55, to)); src.start(t); src.stop(t + 2.8);
  }
  function piano(note, t, v, to) {
    const f = hz(note), lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = Math.min(2600, f * 5); lp.connect(to);
    [[1, 1, 3.2], [2.002, 0.32, 1.7], [3.005, 0.1, 0.9], [4.01, 0.05, 0.5]].forEach(([k, a, len]) => {
      const o = ctx.createOscillator(), g = ctx.createGain(); o.frequency.value = f * k;
      g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v * a * 0.17, t + 0.012); g.gain.exponentialRampToValueAtTime(0.0001, t + len);
      o.connect(g).connect(lp); o.start(t); o.stop(t + len + 0.1);
    });
  }
  function pad(notes, t, len) {
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.setValueAtTime(420, t); lp.frequency.linearRampToValueAtTime(860, t + len * 0.5); lp.frequency.linearRampToValueAtTime(420, t + len + 1.5);
    const g = ctx.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.05, t + 1.6); g.gain.setValueAtTime(0.05, t + len - 0.4); g.gain.linearRampToValueAtTime(0, t + len + 1.8);
    lp.connect(g).connect(bus.pad);
    notes.forEach((n) => [-4, 4].forEach((cents) => { const o = ctx.createOscillator(); o.type = 'sawtooth'; o.frequency.value = hz(n); o.detune.value = cents; o.connect(lp); o.start(t); o.stop(t + len + 2); }));
  }
  const hiss = ctx.createBuffer(1, sr * 4, sr);
  { const d = hiss.getChannelData(0); let b = 0; for (let i = 0; i < d.length; i++) { b = 0.985 * b + (Math.random() * 2 - 1) * 0.06; d[i] = b * 2.4; } }
  function drum(t, v, hi) {
    const o = ctx.createOscillator(), g = ctx.createGain(); o.frequency.setValueAtTime(hi ? 240 : 130, t); o.frequency.exponentialRampToValueAtTime(hi ? 150 : 72, t + 0.12);
    g.gain.setValueAtTime(v * 0.5, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.22); o.connect(g).connect(bus.drum); o.start(t); o.stop(t + 0.25);
  }

  /* wind and busur */
  const ws = ctx.createBufferSource(); ws.buffer = hiss; ws.loop = true;
  const wf = ctx.createBiquadFilter(); wf.type = 'bandpass'; wf.frequency.value = 520; wf.Q.value = 0.5;
  const wind = gain(0.2); ws.connect(wf).connect(wind).connect(bus.wind); ws.start();
  const hum = gain(0.012), hlp = ctx.createBiquadFilter(); hlp.type = 'lowpass'; hlp.frequency.value = 560;
  [73.4, 110, 146.8].forEach((f, i) => { const o = ctx.createOscillator(); o.type = i ? 'triangle' : 'sawtooth'; o.frequency.value = f; o.connect(gain([0.5, 0.35, 0.2][i], hlp)); o.start(); });
  const trem = ctx.createOscillator(), amp = gain(0.65); trem.frequency.value = 5.2; trem.connect(gain(0.35, amp.gain)); trem.start();
  hlp.connect(amp).connect(hum).connect(bus.hum);

  /* the places: crickets round the house, the sea, the murmur of a crowd. Made here first; the real sound, recorded
     with the films, takes over as soon as it has loaded (about 45 KB each) */
  const made = { cricket: gain(1, bus.cricket), crowd: gain(1, bus.crowd) };
  const field = async (url, to, vol, made) => {
    try {
      const buf = await ctx.decodeAudioData(await (await fetch(url)).arrayBuffer());
      const src = ctx.createBufferSource(); src.buffer = buf; src.loop = true; src.connect(gain(vol, to)); src.start();
      if (made) made.gain.setTargetAtTime(0, ctx.currentTime, 0.4);
    } catch { /* the made sound stays */ }
  };
  field('/world/amb-night.m4a', bus.cricket, 0.5, made.cricket);
  field('/world/amb-fest.m4a', bus.crowd, 0.42, made.crowd);
  field('/world/amb-dawn.m4a', bus.birds, 0.42);
  const lfo = (f, depth, param) => { const o = ctx.createOscillator(); o.frequency.value = f; o.connect(gain(depth, param)); o.start(); };
  [[4180, 31, 0.43], [4520, 27, 0.31], [3880, 34, 0.57]].forEach(([f, trill, pulse], i) => {
    const o = ctx.createOscillator(), a = gain(0.0035), c2 = gain(0.5); o.frequency.value = f; lfo(trill, 0.0035, a.gain); lfo(pulse, 0.5, c2.gain); o.connect(a).connect(c2).connect(made.cricket); o.start(0, 0); if (i) c2.gain.value = 0.35;
  });
  const noise = (type, f, q, vol, to) => { const n = ctx.createBufferSource(); n.buffer = hiss; n.loop = true; n.playbackRate.value = 0.8 + Math.random() * 0.4; const b = ctx.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = q; const g = gain(vol); n.connect(b).connect(g).connect(to); n.start(); return g; };
  lfo(0.11, 0.16, noise('lowpass', 480, 0.4, 0.22, bus.waves).gain); lfo(0.17, 0.05, noise('bandpass', 1500, 0.6, 0.07, bus.waves).gain);
  lfo(0.9, 0.06, noise('bandpass', 520, 1.4, 0.2, made.crowd).gain); lfo(1.7, 0.04, noise('bandpass', 880, 2, 0.12, made.crowd).gain);

  /* ---- playing ---- */
  let on = false, scene = 'home', bar = 0, nextBar = 0, timer = 0, speed = 0;
  function mixTo(name, fast) {
    const m = MIX[name], t = ctx.currentTime;
    for (const k in bus) bus[k].gain.setTargetAtTime(m[k] || 0, t, fast ? 0.03 : 1.2);
    wet.gain.setTargetAtTime(m.cut ? 0 : 0.55, t, fast ? 0.05 : 1);
  }
  function playBar(t) {
    const m = MIX[scene], chords = m.cold ? COLD : WARM, chord = chords[bar % 4], pos = (bar % 8) * 4;
    if (m.pad) pad(chord, t, BAR);
    if (m.arp) [0, 1, 2, 3, 2, 1, 3, 2].forEach((k, i) => pluck(chord[k] + (k < 1 ? 0 : 0), t + i * BEAT * 0.5 + Math.random() * 0.012, 0.26 + (i === 0 ? 0.14 : 0), bus.arp));
    for (const [b, n, v] of TUNE) if (b >= pos && b < pos + 4) {
      if (m.sape) pluck(n, t + (b - pos) * BEAT + Math.random() * 0.015, v, bus.sape);
      if (m.piano && !m.cold && b % 2 === 0) piano(n + (b % 8 ? 0 : 12), t + (b - pos) * BEAT + 0.02, v * 0.6, bus.piano);
    }
    if (m.cold) for (const [b, n, v] of COLD_TUNE) if (b >= pos && b < pos + 4) piano(n, t + (b - pos) * BEAT, v, bus.piano);
    if (m.piano) piano(chord[0], t, 0.5, bus.piano);
    if (m.drum) { drum(t, 0.6); drum(t + BEAT * 1.5, 0.3, true); drum(t + BEAT * 2, 0.45); drum(t + BEAT * 3, 0.28, true); drum(t + BEAT * 3.5, 0.22, true); }
    bar++;
  }
  function loop() {
    const t = ctx.currentTime;
    while (nextBar < t + 0.7) { if (nextBar < t) nextBar = t + 0.06; playBar(nextBar); nextBar += BAR; }
    const v = Math.min(1, speed / 14);
    wind.gain.setTargetAtTime(0.14 + v * 0.35 + Math.random() * 0.05, t, 0.5);
    hum.gain.setTargetAtTime(0.006 + v * 0.03, t, 0.4);
  }
  const start = () => { clearInterval(timer); timer = setInterval(loop, 180); };
  document.addEventListener('visibilitychange', () => { if (!on) return; if (document.hidden) { clearInterval(timer); ctx.suspend(); } else { ctx.resume(); start(); } });

  return {
    get on() { return on; },
    toggle() {
      on = !on; ctx.resume();
      master.gain.setTargetAtTime(on ? 1.1 : 0, ctx.currentTime, on ? 0.8 : 0.25);
      if (on) { mixTo(scene); nextBar = Math.max(nextBar, ctx.currentTime + 0.1); start(); }
      else { setTimeout(() => { if (!on) { clearInterval(timer); ctx.suspend(); } }, 1600); }
      return on;
    },
    set(name, v) { speed = v; if (name === scene) return; const cut = MIX[name].cut || MIX[scene].cut && name === 'help'; scene = name; if (name === 'help') bar = 0; if (on) mixTo(name, cut && name === 'silence'); },
    /** the string breaking */
    snap() {
      if (!on) return;
      mixTo('silence', true);
      const t = ctx.currentTime, o = ctx.createOscillator(), g = ctx.createGain(); o.type = 'sawtooth'; o.frequency.setValueAtTime(900, t); o.frequency.exponentialRampToValueAtTime(90, t + 0.35);
      g.gain.setValueAtTime(0.28, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.5); o.connect(g).connect(master); o.start(t); o.stop(t + 0.6);
    },
    /** a message arriving */
    ping() {
      if (!on) return;
      [[86, 0], [90, 0.09]].forEach(([n, d]) => { const t = ctx.currentTime + d, o = ctx.createOscillator(), g = ctx.createGain(); o.frequency.value = hz(n); g.gain.setValueAtTime(0.07, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.35); o.connect(g).connect(master); o.start(t); o.stop(t + 0.4); });
    },
    chime(i) { if (on) { pluck([62, 64, 66, 69, 71, 74, 76, 78, 81, 83, 86, 88, 90][i % 13], ctx.currentTime, 0.9, master); } },
  };
}
