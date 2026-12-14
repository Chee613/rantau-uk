/*
  Going somewhere far from the menu is a cut, not a fly-through: the screen fills with a short scene of
  where you are going (each with its own pictures and its own way in), the page moves underneath,
  and the scene lifts away like a curtain to show you there. The words are the site's own headings.
*/
const SCENES = {
  top: { kicker: 'Kelantan', title: 'Far from home, close at heart.', imgs: ['/world/dawn.webp'], bg: '#2a1a12', way: 'glow' },
  about: { kicker: 'About', title: 'Six students and an email list. Now 42 associations.', imgs: ['/world/s6.webp'], bg: '#20301f', way: 'iris' },
  history: { kicker: 'History', title: 'From a mailing list to a nationwide network, in 28 years.', imgs: ['/img/h5.webp', '/img/h1.webp', '/img/h7.webp'], bg: '#e7c58f', way: 'print', ink: true },
  vision: { kicker: 'Vision', title: 'Every home has a little Malaysia in it.', imgs: ['/world/wau.webp'], sky: '/world/sky-pink.webp', bg: '#c9849a', way: 'kite' },
  committee: { kicker: 'Committee', title: 'Every one of us was new here once.', imgs: ['/img/p1.webp', '/img/p2.webp', '/img/p3.webp', '/img/p4.webp'], bg: '#231a55', way: 'panels' },
  festival: { kicker: 'Festival Rantau 2027', title: 'A taste of all 13 states, in one London field.', imgs: ['/world/s12.webp'], bg: '#0e1236', way: 'sweep' },
  tickets: { kicker: 'Tickets', title: 'Festival Rantau 2027. Early-bird tickets are open.', imgs: ['/world/s12.webp'], bg: '#0e1236', way: 'sweep' },
  join: { kicker: 'Join', title: 'No one has to find their way alone.', imgs: ['/film/station.webp'], bg: '#07070d', way: 'slide' },
};
const OUT = 'cubic-bezier(0.22, 1, 0.36, 1)', INOUT = 'cubic-bezier(0.65, 0, 0.35, 1)';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const fetched = new Set();

export const hasScene = (id) => id in SCENES;

/** Fetch a scene's pictures before it is needed (on hover, or when the menu opens). */
export function prefetch(id) {
  const s = SCENES[id]; if (!s) return;
  for (const src of [...s.imgs, s.sky].filter(Boolean)) {
    if (fetched.has(src)) continue;
    fetched.add(src);
    const i = new Image(); i.decoding = 'async'; i.src = src;
  }
}

let root = null;
function build() {
  root = document.createElement('div');
  root.className = 'jump';
  root.setAttribute('aria-hidden', 'true');
  root.innerHTML = '<div class="jump-bg"></div><div class="jump-art"></div><div class="jump-light"></div><div class="jump-words"><p class="jump-kicker"></p><p class="jump-title"></p></div>';
  document.body.append(root);
}

/**
  Play the scene for `id`. `jump()` moves the page while the screen is covered;
  `reveal()` runs once the new place is ready to be seen, just before the curtain lifts.
*/
export async function cutTo(id, { jump, reveal, from } = {}) {
  const s = SCENES[id];
  if (!s) { jump?.(); reveal?.(); return; }
  if (!root) build();
  const $ = (q) => root.querySelector(q);
  const bg = $('.jump-bg'), art = $('.jump-art'), light = $('.jump-light'), words = $('.jump-words');
  const lines = [$('.jump-kicker'), $('.jump-title')];
  root.dataset.way = s.way;
  root.classList.toggle('is-ink', !!s.ink);
  bg.style.backgroundColor = s.bg;
  bg.style.backgroundImage = s.sky ? `url(${s.sky})` : '';
  art.innerHTML = s.imgs.map((src) => `<img src="${src}" alt="" decoding="async">`).join('');
  lines[0].textContent = s.kicker;
  lines[1].textContent = s.title;
  const imgs = [...art.querySelectorAll('img')];
  await Promise.race([Promise.all(imgs.map((i) => i.decode().catch(() => {}))), sleep(900)]);

  const [x, y] = from || [innerWidth / 2, innerHeight / 2];
  const px = ((x / innerWidth) * 100).toFixed(1), py = ((y / innerHeight) * 100).toFixed(1);
  const run = [], all = [];
  const go = (el, k, o) => { const a = el.animate(k, { duration: 700, easing: OUT, fill: 'both', ...o }); all.push(a); run.push(a.finished.catch(() => {})); return a; };
  // slow drifts run on under the words and the curtain; nothing waits for them
  const drift = (el, k, o) => { all.push(el.animate(k, { duration: 2400, easing: OUT, fill: 'both', ...o })); };

  root.classList.add('is-on');
  // the way in: the frame darkens, then the place arrives in its own way
  go(bg, [{ opacity: 0 }, { opacity: 1 }], { duration: 240, easing: 'linear' });
  if (s.way === 'iris') {
    go(art, [{ clipPath: `circle(0% at ${px}% ${py}%)` }, { clipPath: `circle(150% at ${px}% ${py}%)` }], { duration: 860, easing: INOUT });
    drift(imgs[0], [{ transform: 'scale(1.3)' }, { transform: 'scale(1.02)' }]);
  } else if (s.way === 'print') {
    imgs.forEach((im, i) => go(im, [{ transform: 'translateY(70vh) rotate(-14deg) scale(1.1)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 760, delay: 90 + i * 130 }));
  } else if (s.way === 'kite') {
    drift(bg, [{ transform: 'scale(1.12)' }, { transform: 'none' }]);
    go(imgs[0], [{ transform: 'translate(-70vw, 60vh) rotate(-28deg) scale(0.45)' }, { transform: 'none' }], { duration: 1100 });
    drift(imgs[0], [{ translate: '-50% -50%' }, { translate: '-50% calc(-50% - 2.4vh)' }, { translate: '-50% calc(-50% + 0.8vh)' }], { easing: 'ease-in-out' });
  } else if (s.way === 'panels') {
    imgs.forEach((im, i) => go(im, [{ clipPath: i % 2 ? 'inset(100% 0 0 0)' : 'inset(0 0 100% 0)', transform: `translateY(${i % 2 ? 14 : -14}%) scale(1.12)` }, { clipPath: 'inset(0 0 0 0)', transform: 'none' }], { duration: 720, delay: 70 * i, easing: INOUT }));
  } else if (s.way === 'sweep') {
    go(art, [{ clipPath: 'polygon(0 0, 0 0, -40% 100%, -40% 100%)' }, { clipPath: 'polygon(0 0, 140% 0, 100% 100%, -40% 100%)' }], { duration: 800, easing: INOUT });
    go(light, [{ transform: 'translateX(-70vw) skewX(-22deg)', opacity: 1 }, { transform: 'translateX(130vw) skewX(-22deg)', opacity: 0.2 }], { duration: 1100, easing: 'cubic-bezier(0.45, 0, 0.25, 1)' });
    drift(imgs[0], [{ transform: 'scale(1.2)' }, { transform: 'scale(1.02)' }]);
  } else if (s.way === 'slide') {
    go(art, [{ transform: 'translateX(100%)' }, { transform: 'none' }], { duration: 760, easing: INOUT });
    go(imgs[0], [{ transform: 'scaleX(1.3)', filter: 'blur(10px)' }, { transform: 'none', filter: 'blur(0px)' }], { duration: 820, easing: INOUT });
  } else {
    go(art, [{ opacity: 0, transform: 'scale(1.14)' }, { opacity: 1, transform: 'none' }], { duration: 1000 });
  }
  lines.forEach((el, i) => go(el, [{ transform: 'translateY(110%)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 760, delay: 300 + i * 110 }));

  // under cover: the page moves; the world settles in its new place without being seen
  await sleep(560);
  jump?.();
  await Promise.race([Promise.all(run), sleep(1400)]);
  reveal?.();
  await sleep(320);

  // the way out: the scene lifts away like a curtain, the words a beat ahead of it
  const out = [
    words.animate([{ transform: 'none', opacity: 1 }, { transform: 'translateY(-8vh)', opacity: 0 }], { duration: 460, easing: OUT, fill: 'forwards' }),
    root.animate([{ clipPath: 'inset(0 0 0 0)' }, { clipPath: 'inset(0 0 100% 0)' }], { duration: 760, delay: 90, easing: INOUT, fill: 'forwards' }),
    art.animate([{ translate: '0 0' }, { translate: '0 -18vh' }], { duration: 850, delay: 90, easing: INOUT, fill: 'forwards' }),
  ];
  await Promise.all(out.map((a) => a.finished.catch(() => {})));
  root.classList.remove('is-on');
  [...all, ...out].forEach((a) => a.cancel());
  art.innerHTML = '';
}
