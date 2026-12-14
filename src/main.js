import './styles.css';
import { S } from './world/stations.js';

const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const lerp = (a, b, t) => a + (b - a) * t;
// less motion: Calm mode, chosen on this page or by the system (see the script in the head)
const reduceMotion = document.documentElement.classList.contains('calm');
const finePointer = matchMedia('(hover: hover) and (pointer: fine)').matches;
const EASE = [0.22, 1, 0.36, 1];
let flat = document.documentElement.classList.contains('flat'); // stills instead of the moving world
let lenis = null;   // smooth scrolling, mouse and trackpad only
let world = null;   // the 3D world, loaded on the visitor's first move

/** Small entrance: from the first value to the second, e.g. animate(el, { y: [8, 0] }, { duration: 0.3, ease: EASE }) */
function animate(target, props, { duration, delay, ease }) {
  (Array.isArray(target) ? target : [target]).forEach((el, i) => {
    const frame = (k) => ({
      transform: `translate(${props.x?.[k] ?? 0}px, ${props.y?.[k] ?? 0}px) scale(${props.scale?.[k] ?? 1})`,
      ...(props.opacity ? { opacity: props.opacity[k] } : {}),
    });
    el.animate([frame(0), frame(1)], { duration: duration * 1000, delay: (delay?.(i) || 0) * 1000, easing: `cubic-bezier(${ease})`, fill: 'backwards' });
  });
}
/** Runs fn(0..1) over some seconds, eased in and out. */
const tween = (seconds, fn) => new Promise((done) => {
  const t0 = performance.now();
  const step = (now) => {
    const t = clamp((now - t0) / (seconds * 1000));
    fn(t < 0.5 ? 4 * t ** 3 : 1 - (2 - 2 * t) ** 3 / 2);
    if (t < 1) requestAnimationFrame(step); else done();
  };
  requestAnimationFrame(step);
});

/* =========================================================
   Header: hides while reading down, returns when scrolling up
   ========================================================= */
const nav = $('#nav');
const menuBtn = $('.menu-btn');
const menu = $('#menu');
function setMenu(open) {
  menuBtn.setAttribute('aria-expanded', String(open));
  menuBtn.querySelector('.visually-hidden').textContent = open ? 'Close menu' : 'Open menu';
  menu.hidden = !open;
  document.documentElement.classList.toggle('menu-open', open);
  if (lenis) open ? lenis.stop() : lenis.start();
}
menuBtn.addEventListener('click', () => setMenu(menuBtn.getAttribute('aria-expanded') !== 'true'));
document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !menu.hidden) { setMenu(false); menuBtn.focus(); } });

const navLinks = $$('.nav-links a');
const linkFor = Object.fromEntries(navLinks.map((a) => [a.getAttribute('href').slice(1), a]));
const navIO = new IntersectionObserver((entries) => {
  entries.forEach((en) => {
    if (!en.isIntersecting) return;
    navLinks.forEach((a) => a.removeAttribute('aria-current'));
    linkFor[en.target.id]?.setAttribute('aria-current', 'true');
  });
}, { rootMargin: '-45% 0px -50% 0px' });
['about', 'history', 'vision', 'committee', 'festival', 'join'].forEach((id) => {
  const s = document.getElementById(id);
  if (s) navIO.observe(s);
});

/* =========================================================
   Forms in a dialog (demo only: nothing is sent or stored)
   ========================================================= */
const dialog = $('#form-dialog');
const body = $('#dialog-body');
const DEMO_NOTE = '<p class="demo-form-note">Demo form for a fictional organisation. Nothing you type is sent or stored.</p>';
const field = (id, label, type = 'text', extra = '') => `
  <div class="field">
    <label for="${id}">${label}</label>
    <input id="${id}" name="${id}" type="${type}" required ${extra} aria-describedby="${id}-err">
    <span class="err" id="${id}-err"></span>
  </div>`;
const select = (id, label, options) => `
  <div class="field">
    <label for="${id}">${label}</label>
    <select id="${id}" name="${id}" required aria-describedby="${id}-err">
      <option value="">Choose one</option>${options.map((o) => `<option>${o}</option>`).join('')}
    </select>
    <span class="err" id="${id}-err"></span>
  </div>`;
const CHAPTERS = ['London & South East', 'Midlands', 'North West', 'Yorkshire & North East', 'Scotland', 'Wales', 'South West'];
const FORMS = {
  member: {
    title: 'Join Rantau UK',
    intro: 'Free. Event updates and access to the welfare helpline.',
    fields: field('f-name', 'Your name', 'text', 'autocomplete="name"') + field('f-email', 'Email', 'email', 'autocomplete="email"') + select('f-chapter', 'Nearest chapter', CHAPTERS),
    submit: 'Join for free',
    done: ['Selamat datang!', 'You are now (pretend) part of Rantau UK. In real life, this is where your welcome email would arrive.'],
  },
  volunteer: {
    title: 'Volunteer with us',
    intro: 'Help at the festival, mentor a student or join the helpline rota.',
    fields: field('f-name', 'Your name', 'text', 'autocomplete="name"') + field('f-email', 'Email', 'email', 'autocomplete="email"') + select('f-role', 'I would like to', ['Help at Festival Rantau', 'Mentor a new student (Arrival Buddy)', 'Join the welfare helpline rota']),
    submit: 'Send my interest',
    done: ['Terima kasih!', 'Gotong-royong at its best. A volunteer coordinator would be in touch, if this were real.'],
  },
  affiliate: {
    title: 'Affiliate your association',
    intro: 'Campus or regional group? Join the network.',
    fields: field('f-org', 'Association name') + field('f-email', 'Contact email', 'email', 'autocomplete="email"') + select('f-chapter', 'Region', CHAPTERS),
    submit: 'Request affiliation',
    done: ['Welcome to the network', 'Association number 43? Our Secretary-General would love to say hello, if this were real.'],
  },
  partner: {
    title: 'Partner with us',
    intro: 'Sponsor the festival or a community programme.',
    fields: field('f-org', 'Organisation') + field('f-email', 'Contact email', 'email', 'autocomplete="email"') + select('f-type', 'Interested in', ['Sponsoring Festival Rantau 2027', 'Supporting a community programme']),
    submit: 'Start the conversation',
    done: ['Terima kasih!', 'Our Partnerships & Comms Director would reply within a week, if this were real.'],
  },
  stall: {
    title: 'Apply for a stall',
    intro: 'Jalan Makan has 60 stalls planned for 2027. Tell us what you would bring.',
    fields: field('f-name', 'Stall or business name') + field('f-email', 'Contact email', 'email', 'autocomplete="email"') + select('f-type', 'Stall type', ['Food', 'Drinks & desserts', 'Craft', 'Community group']) + field('f-dish', 'Signature dish or product'),
    submit: 'Send my application',
    done: ['Application received', 'Sedap! The festival team would review applications after early bird closes, if this were real.'],
  },
};
const successMark = '<img class="success-img" src="/world/wau-s.webp" alt="" width="590" height="520">';

let lastTrigger = null;
function openDialog(html, trigger) {
  lastTrigger = trigger || document.activeElement;
  body.innerHTML = html;
  dialog.showModal();
  lenis?.stop();
  body.querySelector('input, select, button')?.focus();
}
dialog.addEventListener('close', () => {
  lenis?.start();
  // back to the button that opened it; if that button is now disabled (an order was just placed), to its section's heading
  const t = lastTrigger;
  if (t?.isConnected && !t.disabled) t.focus?.();
  else { const h = t?.closest?.('section')?.querySelector('h2'); if (h) { h.tabIndex = -1; h.focus({ preventScroll: true }); } }
});
dialog.addEventListener('click', (e) => { if (e.target === dialog) dialog.close(); });

function showSuccess(title, text, extra = '') {
  body.innerHTML = `<div class="success" role="status">${successMark}<h2 id="dialog-title">${title}</h2><p>${text}</p>${extra}<p class="demo-form-note">Demo only: nothing was sent or stored.</p><button type="button" class="btn btn-primary" data-close>Done</button></div>`;
  const done = body.querySelector('[data-close]');
  done.addEventListener('click', () => dialog.close());
  done.focus();
}

function openForm(type, trigger) {
  const f = FORMS[type];
  if (!f) return;
  openDialog(`
    <h2 id="dialog-title">${f.title}</h2>
    <p>${f.intro}</p>
    ${DEMO_NOTE}
    <form novalidate><p class="form-alert" role="alert"></p>${f.fields}<button class="btn btn-primary" type="submit">${f.submit}</button></form>`, trigger);
  const form = body.querySelector('form');
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    let ok = true; const bad = [];
    $$('input, select', form).forEach((el) => {
      const err = document.getElementById(`${el.id}-err`);
      let msg = '';
      if (el.validity.valueMissing) msg = 'Please fill this in.';
      else if (el.validity.typeMismatch) msg = 'Please enter a valid email address.';
      err.textContent = msg;
      el.setAttribute('aria-invalid', String(!!msg));
      if (msg) bad.push(form.querySelector(`label[for="${el.id}"]`)?.textContent || el.name);
      if (msg && ok) { el.focus(); ok = false; }
    });
    form.querySelector('.form-alert').textContent = bad.length ? `${bad.length === 1 ? 'One field needs' : bad.length + ' fields need'} fixing: ${bad.join(', ')}.` : '';
    if (!ok) return;
    form.reset();
    showSuccess(...f.done);
  });
}

// One click handler: forms first, then smooth in-page links.
const FORM_LINKS = { '#volunteer': 'volunteer', '#stalls': 'stall' };
document.addEventListener('click', (e) => {
  const formEl = e.target.closest('[data-form]');
  if (formEl) { e.preventDefault(); openForm(formEl.dataset.form, formEl); return; }
  const a = e.target.closest('a[href^="#"]');
  if (!a) return;
  const href = a.getAttribute('href');
  if (FORM_LINKS[href]) { e.preventDefault(); openForm(FORM_LINKS[href], a); return; }
  const target = href.length > 1 ? document.getElementById(href.slice(1)) : null;
  if (!target) return;
  e.preventDefault();
  if (!menu.hidden) setMenu(false);
  travel(href === '#top' ? 0 : target, e.detail ? [e.clientX, e.clientY] : null);
  if (href === '#main') target.focus?.({ preventScroll: true });
  else window.history.replaceState(null, '', href);
});

/* =========================================================
   Festival: countdown, calendar file, tabs, tickets
   ========================================================= */
const FESTIVAL_START = Date.UTC(2027, 5, 12, 10, 0, 0); // 11:00 UK time
const cd = { d: $('[data-cd="d"]'), h: $('[data-cd="h"]'), m: $('[data-cd="m"]'), s: $('[data-cd="s"]') };
const daysEls = $$('[data-days]');
let lastDays = -1;
function tick() {
  const diff = Math.max(0, FESTIVAL_START - Date.now());
  const d = Math.floor(diff / 86400000);
  if (d !== lastDays) { lastDays = d; cd.d.textContent = d; daysEls.forEach((el) => (el.textContent = d)); }
  cd.h.textContent = String(Math.floor((diff % 86400000) / 3600000)).padStart(2, '0');
  cd.m.textContent = String(Math.floor((diff % 3600000) / 60000)).padStart(2, '0');
  cd.s.textContent = String(Math.floor((diff % 60000) / 1000)).padStart(2, '0');
}
tick();
// The seconds only tick while the countdown is on screen.
let cdTimer = 0;
new IntersectionObserver(([en]) => {
  clearInterval(cdTimer);
  if (en.isIntersecting) { tick(); cdTimer = setInterval(tick, 1000); }
}).observe($('.countdown'));

$('#ics-btn').addEventListener('click', () => {
  const stamp = new Date().toISOString().replace(/[-:]/g, '').split('.')[0] + 'Z';
  const ev = (day, start, end, title) => [
    'BEGIN:VEVENT', `UID:festival-rantau-2027-${day}@rantau-uk.example`, `DTSTAMP:${stamp}`,
    `DTSTART:${start}`, `DTEND:${end}`, `SUMMARY:${title}`,
    'LOCATION:Riverside Fields\\, London (fictional venue)',
    'DESCRIPTION:Demo event for a fictional organisation (WEB \'26 hackathon).', 'END:VEVENT',
  ];
  const ics = [
    'BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Rantau UK (demo)//Festival Rantau//EN',
    ...ev('sat', '20270612T100000Z', '20270612T200000Z', 'Festival Rantau 2027 — Saturday'),
    ...ev('sun', '20270613T100000Z', '20270613T200000Z', 'Festival Rantau 2027 — Sunday'),
    'END:VCALENDAR',
  ].join('\r\n');
  const url = URL.createObjectURL(new Blob([ics], { type: 'text/calendar' }));
  const a = Object.assign(document.createElement('a'), { href: url, download: 'festival-rantau-2027.ics' });
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
});

const tabs = $$('[role="tab"]');
function selectTab(tab) {
  tabs.forEach((t) => {
    const on = t === tab;
    t.setAttribute('aria-selected', String(on));
    t.tabIndex = on ? 0 : -1;
    const panel = document.getElementById(t.getAttribute('aria-controls'));
    panel.hidden = !on;
    if (on && !reduceMotion) animate($$('li', panel), { opacity: [0, 1], x: [16, 0] }, { duration: 0.45, delay: (i) => i * 0.04, ease: EASE });
  });
}
tabs.forEach((t, i) => {
  t.addEventListener('click', () => selectTab(t));
  t.addEventListener('keydown', (e) => {
    if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
    const next = tabs[(i + (e.key === 'ArrowRight' ? 1 : tabs.length - 1)) % tabs.length];
    selectTab(next);
    next.focus();
  });
});

const EARLY_BIRD_END = Date.UTC(2027, 2, 31, 22, 59, 59); // 31 Mar 2027 23:59 BST
const ticketRows = $$('#ticket-list li');
const qty = Object.fromEntries(ticketRows.map((li) => [li.dataset.ticket, 0]));
const sumEl = $('#ticket-sum');
const checkoutBtn = $('#checkout-btn');
const early = ticketRows.find((li) => li.dataset.ticket === 'early');
if (early && Date.now() > EARLY_BIRD_END) {
  early.classList.add('is-unavailable');
  $$('button', early).forEach((b) => (b.disabled = true));
  early.querySelector('.t-name').textContent += ' — sold out';
}
function renderTickets() {
  let total = 0, count = 0;
  ticketRows.forEach((li) => {
    const n = qty[li.dataset.ticket];
    li.querySelector('output').textContent = n;
    li.classList.toggle('has-qty', n > 0);
    li.querySelector('[data-step="-1"]').disabled = n === 0;
    total += n * +li.dataset.price;
    count += n;
  });
  sumEl.textContent = `£${total}`;
  checkoutBtn.disabled = count === 0;
  checkoutBtn.textContent = count ? `Get ${count} ticket${count > 1 ? 's' : ''}` : 'Get tickets';
}
const sayEl = $('#ticket-say');
const sayTickets = (li) => {
  const n = qty[li.dataset.ticket], count = Object.values(qty).reduce((a, x) => a + x, 0);
  sayEl.textContent = `${li.querySelector('.t-name').textContent}: ${n}. ${count} ticket${count === 1 ? '' : 's'}, total ${sumEl.textContent}.`;
};
ticketRows.forEach((li) => {
  li.addEventListener('click', (e) => {
    const b = e.target.closest('[data-step]');
    if (!b || b.disabled) return;
    const k = li.dataset.ticket;
    const before = qty[k];
    qty[k] = clamp(qty[k] + +b.dataset.step, 0, 10);
    renderTickets();
    sayTickets(li);
    if (!reduceMotion && before !== qty[k]) {
      animate(li.querySelector('output'), { y: [+b.dataset.step > 0 ? 8 : -8, 0], opacity: [0, 1] }, { duration: 0.3, ease: EASE });
      animate(sumEl, { scale: [1.18, 1] }, { duration: 0.35, ease: EASE });
    }
  });
});
renderTickets();

checkoutBtn.addEventListener('click', () => {
  const lines = ticketRows.filter((li) => qty[li.dataset.ticket] > 0).map((li) => {
    const n = qty[li.dataset.ticket];
    const price = +li.dataset.price;
    return `<li><span>${n} × ${li.querySelector('.t-name').textContent}</span><span>${price ? '£' + n * price : 'Free'}</span></li>`;
  }).join('');
  const total = ticketRows.reduce((s, li) => s + qty[li.dataset.ticket] * +li.dataset.price, 0);
  openDialog(`
    <h2 id="dialog-title">Your Festival Rantau tickets</h2>
    <p>Sat 12 – Sun 13 June 2027 · Riverside Fields, London (fictional venue)</p>
    <ul class="order-lines">${lines}</ul>
    <p class="order-total"><span>Total</span><span>£${total}</span></p>
    ${DEMO_NOTE.replace('Nothing you type is sent or stored.', 'No payment is taken and no real tickets are issued.')}
    <button class="btn btn-primary" type="button" id="confirm-order">Confirm demo order</button>`, checkoutBtn);
  $('#confirm-order').addEventListener('click', () => {
    const ref = 'RNT27-' + Math.random().toString(36).slice(2, 7).toUpperCase();
    Object.keys(qty).forEach((k) => (qty[k] = 0));
    renderTickets();
    showSuccess('Jumpa di sana!', 'See you on the field. Your (pretend) booking reference:', `<p class="ref">${ref}</p>`);
  });
});

/* =========================================================
   Committee: tap a portrait for the story (hover does it with a mouse)
   ========================================================= */
$$('.member').forEach((mb) => {
  mb.addEventListener('click', () => mb.setAttribute('aria-expanded', String(mb.getAttribute('aria-expanded') !== 'true')));
});

/* =========================================================
   The journey: where on the page you are decides where in the world you are.
   P runs over the shots listed in src/world/stations.js.
   ========================================================= */
const story = $('.story'), winter = $('.winter'), home = $('.home'), feast = $('.feast'), dishes = $$('.dish'), dishName = $('.dish-name'), network = $('.network'), history = $('.history'), vision = $('.vision'), parts = $('.parts'), values = $('.values');
const says = $$('[data-say]'), tags = $$('.tags li'), years = $$('.yr'), partEls = $$('.part-list li'), wordsEl = $('[data-words]');
const inks = $$('[data-ink]'), sheets = $$('.sheet');
const gap = $('.gap'), cutPhoto = $('.cut-photo'), cutBlack = $('.cut-black'), cutStation = $('.cut-station'), stationImg = $('.cut-station img'), cutMoon = $('.cut-moon'), moonSvg = $('.cut-moon svg'), bars = $$('.bar');
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };

// Split the vision into words once (the full sentence stays readable to screen readers).
const visionText = wordsEl.textContent.trim();
wordsEl.innerHTML = `<span class="visually-hidden">${visionText}</span>` + visionText.split(/\s+/).map((w) => `<span class="w" aria-hidden="true">${w}</span>`).join(' ');
const words = $$('.w', wordsEl);

let m = null;
function measure() {
  const y0 = scrollY, vh = innerHeight;
  const top = (el) => el.getBoundingClientRect().top + y0;
  const pin = (el) => ({ top: top(el), len: Math.max(1, el.offsetHeight - vh) });
  const s = pin(story), n = pin(network), h = pin(history), v = top(vision), p = pin(parts), val = top(values);
  const com = $('#committee'), fest = top($('#festival')), st = top($('.stalls')), join = pin($('#join')), end = document.documentElement.scrollHeight - vh;
  const g = top(gap), gl = gap.offsetHeight, hLine = h.top + h.len * 0.86;
  const w = pin(winter), hm = pin(home), ft = pin(feast);
  const A = [
    [0, S.hero], [vh * 0.4, S.hero + 0.22], [s.top + vh * 0.1, S.mak], [s.top + s.len * 0.12, S.mak + 0.3],
    [s.top + s.len * 0.17, S.leave0], [s.top + s.len * 0.24, S.leave0 + 0.16], [s.top + s.len * 0.36, S.leave1], [s.top + s.len * 0.49, S.leave2], [s.top + s.len * 0.54, S.turn],
    [s.top + s.len * 0.6, S.shore], [s.top + s.len * 0.77, S.skim], [s.top + s.len * 0.92, S.cloud], [s.top + s.len, S.cloud + 0.4],
    [w.top - vh * 0.2, S.white], [w.top + w.len * 0.06, S.white + 0.5], [w.top + w.len * 0.15, S.street], [w.top + w.len * 0.42, S.street + 0.62], [w.top + w.len * 0.5, S.snap], [w.top + w.len * 0.55, S.snap + 0.3], [w.top + w.len * 0.6, S.fall],
    [w.top + w.len * 0.72, S.fall + 0.72], [w.top + w.len * 0.78, S.ground], [w.top + w.len * 0.9, S.help], [w.top + w.len, S.help + 0.36],
    [n.top, S.lift], [n.top + n.len * 0.55, S.network], [n.top + n.len, S.network + 0.06],
    [h.top, S.line0], [hLine, S.line7], [h.top + h.len * 0.95, S.inPhoto], [h.top + h.len, S.inPhoto + 0.12], [v - vh * 0.35, S.inPhoto + 0.7], [v, S.above], [v + vh * 0.5, S.above + 0.08],
    [p.top, S.spine], [p.top + p.len, S.moon], [val - vh * 0.1, S.values], [val + vh * 0.5, S.values + 0.1],
    [g - vh * 1.1, S.dusk], [g - vh * 0.25, S.tail], [g + gl * 0.14, S.tail + 0.12], [g + gl * 0.4, S.luna], [g + gl * 0.52, S.luna + 0.1], [g + gl * 0.8, S.crane], [fest, S.field],
    [fest + vh * 0.5, S.field + 0.06], [ft.top, S.field + 0.5], [ft.top + ft.len, S.market], [st + vh, S.market + 0.1],
    [hm.top - vh * 0.5, S.works], [hm.top + hm.len * 0.1, S.works + 0.42], [hm.top + hm.len * 0.18, S.turnB], [hm.top + hm.len * 0.27, S.back1], [hm.top + hm.len * 0.35, S.back2], [hm.top + hm.len * 0.43, S.back3], [hm.top + hm.len * 0.5, S.back4], [hm.top + hm.len * 0.58, S.back5],
    [hm.top + hm.len * 0.66, S.porch], [hm.top + hm.len * 0.82, S.door], [hm.top + hm.len * 0.93, S.wide], [hm.top + hm.len, S.wide + 0.4],
    [join.top - vh * 0.2, S.wide + 0.9], [join.top, S.rest + 0.06], [join.top + join.len + vh * 0.3, S.end - 0.4], [end, S.end]];
  for (let i = 1; i < A.length; i++) if (A[i][0] <= A[i - 1][0]) A[i][0] = A[i - 1][0] + 1;
  m = { vh, A, s, n, h, v, p, hLine, ft, join, hm,
    inks: inks.map((el) => ({ top: top(el), bottom: top(el) + el.offsetHeight, dark: el.dataset.ink === 'dark' })),
    sheets: sheets.map((el) => ({ top: top(el), bottom: top(el) + el.offsetHeight })) };
}
/** scroll position -> station */
function stationAt(y) {
  const { A, h, p, hLine } = m;
  // linger at each photograph, and at each close-up of the wau
  const steps = (from, to, n, P0) => {
    const f = clamp((y - from) / (to - from)) * n, i = Math.min(n - 1, Math.floor(f)), t = f - i;
    return P0 + (i + lerp(t, smooth(0, 1, smooth(0, 1, t)), 0.8));
  };
  if (y > h.top && y < hLine) return S.line0 + (steps(h.top, hLine, 7, 0) / 7);
  if (y > p.top && y < p.top + p.len) return steps(p.top, p.top + p.len, 3, S.spine);
  let i = 0;
  while (i < A.length - 2 && y > A[i + 1][0]) i++;
  return lerp(A[i][1], A[i + 1][1], clamp((y - A[i][0]) / (A[i + 1][0] - A[i][0])));
}

const historyTitle = $('#history-title'), historyStick = $('.history .stick');
let barNow = -1, barDark = false, skipTo = null;
const skipBtn = $('.skip-film');
skipBtn.tabIndex = -1;
skipBtn.addEventListener('click', () => { const el = document.getElementById(skipTo); if (el) travel(skipTo === 'about' ? { id: 'about', getBoundingClientRect: () => ({ top: el.getBoundingClientRect().top + innerHeight * 0.5 }) } : { id: skipTo, getBoundingClientRect: () => ({ top: el.getBoundingClientRect().top - innerHeight * 0.3 }) }); });
const between = (txt) => txt.split(':').map((k) => { const [, n, d] = k.match(/^([a-zA-Z0-9]+?)([+-][\d.]+)?$/); return S[n] + (+d || 0); });
const filmCues = $$('[data-at]').map((el) => { const [a, b] = between(el.dataset.at); return { el, a, b, phone: el.classList.contains('phone'), on: false, step: 0 }; });
const pageCues = $$('[data-feast], [data-join]').map((el) => { const [a, b] = (el.dataset.feast || el.dataset.join).split(':').map(Number); return { el, a, b, feast: !!el.dataset.feast }; });
let lastY = 0, yearNow = -1, partNow = -1, navDark = null, dishNow = -2;
function update() {
  if (!m) return;
  const y = scrollY, { vh } = m;

  nav.classList.toggle('is-hidden', y > lastY && y > vh * 0.6 && menu.hidden);
  if (Math.abs(y - lastY) > 2) lastY = y;
  let dark = false;
  for (const k of m.inks) if (k.top <= y + 46 && k.bottom > y + 46) dark = k.dark;
  // the network has ink-coloured sky above and white words below
  // and the opening has a pale dawn sky
  if (barNow > 0.4) dark = false;
  else if (world && world.P < S.turn + 0.2) dark = world.P < S.leave0 - 0.5;
  else if (y < vh * 0.5) dark = true;
  if (dark !== navDark) { navDark = dark; nav.classList.toggle('on-dark-ink', dark); }

  if (flat) return;
  const sp = (y - m.s.top) / m.s.len;
  [[0.59, 0.64, 0.74, 0.79], [0.82, 0.88, 0.97, 1.02]].forEach(([a, b, c, d], i) => {
    const o = smooth(a, b, sp) * (1 - smooth(c, d, sp));
    says[i].style.setProperty('--o', o.toFixed(3));
    says[i].style.setProperty('--y', ((1 - smooth(a, b, sp)) * 46 - smooth(c, d, sp) * 46).toFixed(1));
    says[i].style.visibility = o < 0.01 ? 'hidden' : 'visible';
  });

  const yi = y > m.hLine + vh * 0.28 ? -2 : Math.round(clamp((y - m.h.top) / (m.hLine - m.h.top)) * 7);
  if (yi !== yearNow) { yearNow = yi; years.forEach((el, i) => el.classList.toggle('is-on', i === yi)); historyTitle.style.opacity = yi < 0 ? 0 : 1; historyStick.style.setProperty('--o', yi < 0 ? 0 : 1); }
  const pi = Math.round(clamp((y - m.p.top) / m.p.len) * 3);
  if (pi !== partNow) { partNow = pi; partEls.forEach((el, i) => el.classList.toggle('is-on', i === pi)); }

  const vp = (y - m.v + vh * 0.1) / (vh * 0.6);
  words.forEach((w, i) => { w.style.opacity = (0.14 + 0.86 * smooth(i / words.length, (i + 3) / words.length, vp)).toFixed(2); });

  // the feast: photographs land on the table one after another
  const fk = (y - m.ft.top) / m.ft.len, di = Math.min(dishes.length - 1, Math.floor((fk + 0.06) * (dishes.length + 0.6)));
  if (di !== dishNow) {
    dishNow = di;
    dishes.forEach((el, i) => el.classList.toggle('is-on', i <= di));
    dishName.textContent = di < 0 ? '' : dishes[di].firstElementChild.alt;
    if (di >= 0 && !reduceMotion) animate(dishName, { y: [40, 0], opacity: [0, 1] }, { duration: 0.4, ease: EASE });
  }
  // subtitles that follow the page rather than the film
  for (const c of pageCues) {
    const t = c.feast ? fk : (y - m.join.top) / vh + 0.0;
    c.el.classList.toggle('is-on', t >= c.a && t <= c.b && !travelling);
  }

  const to = y > vh * 0.6 && y < m.n.top - vh * 0.8 ? 'about' : y > m.hm.top - vh * 0.3 && y < m.join.top + vh * 0.9 ? 'join-title' : '';
  if (to !== skipTo) { skipTo = to; skipBtn.classList.toggle('is-on', !!to); skipBtn.tabIndex = to ? 0 : -1; }

  if (world && !world.flying) {
    const q = stationAt(y);
    const resting = q > S.rest && q < S.end - 0.46;      // only the station photograph shows
    world.cover(veiled || m.sheets.some((k) => k.top < y - 4 && k.bottom > y + vh + 4) || resting);
    world.setP(q);
    if (resting) onFrame(q);
  }
}

/** every frame, once the world runs: labels that live in the world */
let tagsOn = true, lastP = 0;
const tagW = [];
const show = (el, o) => { el.style.visibility = o > 0.004 ? 'visible' : 'hidden'; el.style.opacity = o.toFixed(3); };
/* a warm flash of light, like the end of a film reel, each time the story turns a chapter */
let chapNow = -1, leakAt = 0, leakEl = null;
const chapterAt = (P) => [S.shore - 0.4, S.cloud + 0.7, S.snap + 0.3, S.ground + 0.45, S.lift - 0.35, S.crane - 0.2, S.works + 0.5, S.porch - 0.4].filter((c) => P >= c).length;
function leak(dir) {
  if (!leakEl) { leakEl = document.createElement('div'); leakEl.className = 'leak'; leakEl.setAttribute('aria-hidden', 'true'); leakEl.innerHTML = '<i></i><i></i><i></i>'; $('.sky').append(leakEl); }
  const [a, b, c] = leakEl.children, x = dir > 0 ? 1 : -1, o = { duration: 1500, easing: 'cubic-bezier(0.3, 0, 0.2, 1)' };
  leakEl.animate([{ opacity: 0 }, { opacity: 1, offset: 0.3 }, { opacity: 0 }], o);
  a.animate([{ transform: `translate(${-40 * x}vw, 6vh) scale(0.8)` }, { transform: `translate(${30 * x}vw, -4vh) scale(1.15)` }], o);
  b.animate([{ transform: `translate(${-20 * x}vw, -8vh)` }, { transform: `translate(${45 * x}vw, 6vh)` }], o);
  c.animate([{ transform: `translate(${-60 * x}vw, 0) scaleX(1.6)` }, { transform: `translate(${60 * x}vw, 0) scaleX(1.6)` }], o);
}
function onFrame(P) {
  cometFrame(P);
  const ch = chapterAt(P);
  if (chapNow >= 0 && ch !== chapNow && !travelling && !world.flying && !reduceMotion && performance.now() - leakAt > 1600) { leakAt = performance.now(); leak(ch - chapNow); }
  chapNow = ch;
  // chapter names under the seven nearest kites
  const a = world.flying || !m ? 0 : smooth(S.lift + 0.5, S.lift + 0.88, P) * (1 - smooth(m.n.top + m.n.len, m.n.top + m.n.len + m.vh * 0.25, scrollY));
  if (a > 0.01) {
    tagsOn = true;
    tags.forEach((el, i) => {
      const s = world.chapter(i), half = (tagW[i] ||= el.offsetWidth) / 2 + 8;
      el.style.opacity = a.toFixed(2);
      el.style.transform = `translate3d(${clamp(s.x, half, innerWidth - half).toFixed(1)}px, ${(s.y + (innerWidth < 761 ? 20 : 38)).toFixed(1)}px, 0) translateX(-50%)`;
    });
  } else if (tagsOn) { tagsOn = false; tags.forEach((el) => (el.style.opacity = 0)); }

  // into the last photograph, and out of it above the clouds
  const f = P - S.inPhoto, c = world.flying ? 0 : smooth(-0.16, 0.02, f) * (1 - smooth(0.62, 0.92, f));
  show(cutPhoto, c);
  if (c > 0) cutPhoto.style.transform = `scale(${(1 + clamp(f + 0.16, 0, 1.2) * 0.3).toFixed(4)})`;
  // the wau's golden tail becomes the moon
  const u = P - S.tail, k = world.flying ? 0 : smooth(0.3, 0.5, u) * (1 - smooth(0.82, 0.98, u));
  show(cutMoon, k);
  if (k > 0) {
    // from the wide, shallow curve of the tail to the round curve of the moon
    const wide = innerWidth > innerHeight, t = smooth(0.34, 0.86, u);
    moonSvg.style.transform = `scale(${lerp(wide ? 1.74 : 1.6, wide ? 1.24 : 1.38, t).toFixed(4)}, ${lerp(wide ? 0.86 : 0.8, wide ? 1.24 : 1.38, t).toFixed(4)})`;
  }
  // black, when the string has snapped
  show(cutBlack, world.flying ? 0 : smooth(S.fall - 0.3, S.fall + 0.02, P) * (1 - smooth(S.fall + 0.74, S.ground + 0.22, P)));
  // the station
  const st = world.flying || travelling ? 0 : smooth(S.wide + 0.62, S.wide + 0.9, P) * (1 - smooth(S.end - 0.44, S.end - 0.24, P));
  show(cutStation, st);
  if (st > 0) stationImg.style.transform = `scale(${(1.14 - clamp((P - S.wide - 0.6) / 0.9) * 0.12).toFixed(4)})`;
  // the moment the string goes
  if (P >= S.snap + 0.3 && lastP < S.snap + 0.3 && P < S.fall && !travelling && !world.flying) { world.shake(); score?.snap(); }
  lastP = P;
  // subtitles and messages
  for (const c of filmCues) {
    const on = !world.flying && !travelling && P >= c.a && P <= c.b;
    if (on !== c.on) { c.on = on; c.el.classList.toggle('is-on', on); }
    if (c.phone) {
      const u = (P - c.a) / (c.b - c.a), step = !on ? 0 : u > 0.6 ? 3 : u > 0.36 ? 2 : u > 0.06 ? 1 : 0;
      if (step !== c.step) { if (step > c.step && step !== 2) score?.ping(); c.step = step; for (let k = 1; k < 4; k++) c.el.classList.toggle(`s${k}`, step >= k); if (c.el.classList.contains('phone-home')) world.phone(step ? 1 : 0); }
    }
  }
  score?.set(sceneOf(P), world.speed());
  // letterbox while the camera is doing something grand
  const bar = Math.max(
    smooth(S.hero + 0.35, S.hero + 0.8, P) * (1 - smooth(S.turn + 0.2, S.shore + 0.1, P)),
    smooth(S.cloud + 0.5, S.white + 0.4, P) * (1 - smooth(S.lift + 0.15, S.lift + 0.7, P)),
    smooth(S.line7 + 0.1, S.inPhoto, P) * (1 - smooth(S.above - 0.35, S.above - 0.02, P)),
    smooth(S.dusk + 0.4, S.tail, P) * (1 - smooth(S.crane + 0.1, S.field - 0.1, P)),
    smooth(S.works - 0.1, S.works + 0.2, P) * (1 - smooth(S.rest + 0.12, S.rest + 0.2, P)),
    travelling || (world.flying && world.steer.on) ? 1 : 0);
  if (Math.abs(bar - barNow) > 0.002) {
    barNow += (bar - barNow) * (travelling || world.flying ? 0.16 : 1);
    if ((barNow > 0.4) !== barDark) { barDark = barNow > 0.4; requestUpdate(); }
    bars[0].style.transform = `translateY(${(-101 + barNow * 101).toFixed(2)}%)`;
    bars[1].style.transform = `translateY(${(101 - barNow * 101).toFixed(2)}%)`;
  }
}

/* ---------- going somewhere far: a full-screen scene of where you are going, then you are there ---------- */
let travelling = false, veiled = false, cutMod = null;
const loadCut = () => (cutMod ||= import('./cut.js'));
/** after a jump, keyboard and screen-reader users carry on from the heading of the place they went to */
function land(target) {
  const el = target === 0 ? document.getElementById('hero-title') : target?.querySelector?.('h1, h2') || (target instanceof Element ? target : null);
  if (!el) return;
  if (!el.hasAttribute('tabindex')) el.setAttribute('tabindex', '-1');
  el.focus({ preventScroll: true });
}
async function travel(target, from) {
  const destY = target === 0 ? 0 : Math.round(target.getBoundingClientRect().top + scrollY - (target.id === 'tickets' ? 70 : 0));
  const dist = Math.abs(destY - scrollY);
  if (travelling) return;
  if (reduceMotion) { window.scrollTo({ top: destY, behavior: 'instant' }); land(target); return; }
  if (dist < innerHeight * 1.8) {
    if (lenis) lenis.scrollTo(destY, { duration: 1.3, onComplete: () => land(target) }); else { window.scrollTo({ top: destY, behavior: 'smooth' }); land(target); }
    return;
  }
  travelling = true;
  document.documentElement.classList.add('is-cutting');
  lenis?.stop();
  const { cutTo } = await loadCut();
  await cutTo(target === 0 ? 'top' : target.id, {
    from,
    jump() {
      veiled = true;
      if (lenis) lenis.scrollTo(destY, { immediate: true, force: true }); else window.scrollTo({ top: destY, behavior: 'instant' });
      update();
      land(target);
    },
    reveal() { veiled = false; update(); },
  });
  document.documentElement.classList.remove('is-cutting');
  lenis?.start();
  lenis?.resize?.();
  travelling = false;
  requestUpdate();
}
// pictures for a scene are fetched as soon as a visitor reaches for that link
const wantScene = (e) => { const a = e.target.closest?.('a[href^="#"]'); if (a && a.getAttribute('href').length > 1) loadCut().then((m) => m.prefetch(a.getAttribute('href').slice(1))); };
document.addEventListener('pointerover', wantScene, { passive: true });
document.addEventListener('focusin', wantScene);
menuBtn.addEventListener('click', () => loadCut().then((m) => ['top', 'about', 'history', 'vision', 'committee', 'festival', 'join'].forEach(m.prefetch)));

let ticking = false;
const requestUpdate = () => { if (!ticking) { ticking = true; requestAnimationFrame(() => { ticking = false; update(); }); } };
let resizeT = 0;
const relayout = () => { measure(); update(); };
const relayoutSoon = () => { clearTimeout(resizeT); resizeT = setTimeout(() => { if (awake || flat) relayout(); }, 140); };
window.addEventListener('resize', relayoutSoon);
document.fonts?.ready.then(relayoutSoon);

/* =========================================================
   Waking up. The page opens as a still picture of the world's first frame, which loads fast.
   The first move, tap or scroll brings the picture to life.
   ========================================================= */
let backTo = null;
try { backTo = sessionStorage.getItem('rantau-at'); sessionStorage.removeItem('rantau-at'); } catch { /* private mode: start at the top */ }
if (backTo) {
  // the browser would put the page back where it was, which is somewhere else now: go to the section instead, once everything has loaded
  history.scrollRestoration = 'manual';
  const go = () => document.getElementById(backTo)?.scrollIntoView({ behavior: 'instant' });
  window.addEventListener('load', () => { go(); setTimeout(() => { go(); history.scrollRestoration = 'auto'; }, 250); }, { once: true });
}
const WAKE = ['pointermove', 'pointerdown', 'wheel', 'touchstart', 'keydown', 'scroll'];
let awake = false;
async function wake() {
  if (awake) return;
  awake = true;
  WAKE.forEach((t) => window.removeEventListener(t, wake));
  document.documentElement.classList.add('is-awake');
  // sections below the fold get their real height only now: stay on the one the address asks for
  if (location.hash.length > 1 && scrollY > 0) document.getElementById(location.hash.slice(1))?.scrollIntoView({ behavior: 'instant' });
  // back from switching Calm mode: the section that was on screen
  if (backTo) document.getElementById(backTo)?.scrollIntoView({ behavior: 'instant' });
  measure(); update();
  window.addEventListener('scroll', requestUpdate, { passive: true });
  let lastH = document.body.offsetHeight;
  new ResizeObserver(() => { const h = document.body.offsetHeight; if (Math.abs(h - lastH) > 2) { lastH = h; relayoutSoon(); } }).observe(document.body);
  if (flat) return;

  const warm = document.createElement('div');
  warm.className = 'warm kunyit';
  warm.setAttribute('aria-hidden', 'true');
  warm.innerHTML = '<i></i><i></i><i></i><i></i><i>Aa</i><i><img src="/world/wau-s.webp" alt=""></i><i></i>';
  document.body.appendChild(warm);

  if (finePointer) {
    import('lenis').then(({ default: Lenis }) => {
      lenis = new Lenis({ autoRaf: true, lerp: 0.1, wheelMultiplier: 1.1 });
      lenis.on('scroll', update);
      if (!menu.hidden || dialog.open || document.documentElement.classList.contains('is-flying')) lenis.stop();
    });
  }
  try {
    const { createWorld } = await import('./world/index.js');
    const w = await createWorld({ canvas: $('#world'), mobile: !finePointer || innerWidth < 761, startP: stationAt(scrollY), onFrame: (P) => world && onFrame(P) });
    world = w;
    cutPhoto.src = cutPhoto.dataset.src; stationImg.src = innerWidth / innerHeight < 0.82 ? stationImg.dataset.tall : stationImg.dataset.src;
    w.flying = false;
    update();
    document.documentElement.classList.add('has-world');
    $$('[data-fly], .sound').forEach((b) => (b.hidden = false));
    setTimeout(() => { relayout(); warm.remove(); }, 900);
  } catch (err) {
    // no WebGL: fall back to the still pictures
    console.info('3D world not available, showing stills instead.', err?.message || err);
    flat = true;
    document.documentElement.classList.replace('deep', 'flat');
    [...says, ...words].forEach((el) => el.removeAttribute('style'));
    relayout();
  }
}
WAKE.forEach((t) => window.addEventListener(t, wake, { passive: true }));
requestAnimationFrame(() => { if (scrollY > 0 || flat || backTo) wake(); });
// Nobody has touched anything for a while: start it anyway.
if (!flat) window.addEventListener('load', () => setTimeout(wake, 9000));

/* ---------- the pointer is the wind ---------- */
const ndc = (e) => [(e.clientX / innerWidth) * 2 - 1, 1 - (e.clientY / innerHeight) * 2];
let mouse = null, overUi = false;
const UI = 'a, button, input, select, textarea, dialog, summary, label, .sheet, .stalls, .nav, .menu, .jump';
window.addEventListener('pointermove', (e) => {
  if (e.pointerType !== 'mouse') return;
  mouse = [e.clientX, e.clientY]; overUi = !!e.target.closest?.(UI);
  if (world) { world.pointer(...ndc(e)); cometFrame(world.P); }
}, { passive: true });
// a comet follows the mouse in the colours of the scene: loaded on the first mouse move, never on touch, never for reduced motion
let comet = null, cometTone = '';
if (finePointer && !reduceMotion) window.addEventListener('pointermove', (e) => { if (e.pointerType === 'mouse') import('./cursor.js').then((m) => { m.start(e); comet = m; }); }, { once: true, passive: true });
const toneAt = (P) => (P < S.shore - 0.4 ? 'sun' : P < S.cloud + 0.7 ? 'sky' : P < S.ground + 0.45 ? 'ice' : P < S.crane - 0.2 ? 'sun' : P < S.works + 0.5 ? 'lantern' : 'ember');
/** the kite is under the mouse, in plain sight, and not behind any page */
const onKite = () => {
  if (!world || !mouse || overUi || world.flying || world.covered || travelling) return false;
  const k = world.kiteAt();
  return Math.hypot(mouse[0] - k.x, mouse[1] - k.y) < Math.max(60, k.r);
};
function cometFrame(P) {
  if (!comet) return;
  const t = toneAt(P); if (t !== cometTone) { cometTone = t; comet.tone(t); }
  comet.label(onKite() ? 'Fly' : null);
  document.documentElement.classList.toggle('on-kite', !!comet && onKite());
}
document.documentElement.addEventListener('pointerleave', () => world?.pointerOut());
document.addEventListener('click', (e) => {
  if (!world || world.flying || e.target.closest('a, button, input, select, dialog, summary, .sheet, .stalls')) return;
  const k = world.kiteAt();
  if (Math.hypot(e.clientX - k.x, e.clientY - k.y) < Math.max(60, k.r)) {
    // with a mouse the kite is yours to fly; on a touch screen a tap makes it loop
    if (finePointer && e.pointerType !== 'touch' && !world.covered) { startFlying(); return; }
    world.loop(); sound.chime(0); return;
  }
  world.gust(0.9);
  if (world.P > S.crane - 0.2) world.firework(...ndc(e));
});

/* =========================================================
   Music and sound (src/score.js), fetched the first time somebody asks for it
   ========================================================= */
/* ---------- Calm mode: no moving world, no cut scenes, no comet. Remembered on this device; the page reloads where it was ---------- */
const calmBtn = $('.calm-btn'), calmOn = document.documentElement.classList.contains('calm');
{
  calmBtn.setAttribute('aria-pressed', String(calmOn));
  calmBtn.title = calmOn ? 'Calm mode is on: turn the 3D and motion back on' : 'Calm mode: turn off the 3D and motion';
}
calmBtn.addEventListener('click', () => {
  try { localStorage.setItem('rantau-motion', calmOn ? 'full' : 'calm'); } catch { /* not remembered, but still switched for this visit */ }
  const line = innerHeight * 0.35;
  const here = $$('section[id], footer[id]').filter((el) => el.getBoundingClientRect().top <= line).pop();
  try { sessionStorage.setItem('rantau-at', here?.id || 'top'); } catch { /* starts at the top */ }
  history.scrollRestoration = 'manual';
  document.documentElement.classList.add('is-leaving');
  setTimeout(() => location.reload(), reduceMotion ? 0 : 260);
});

const soundBtn = $('.sound'), musicBtns = $$('[data-music]');
let score = null, sceneOf = () => 'home';
const sound = { chime: (i) => score?.chime(i) };
async function toggleMusic() {
  if (!score) {
    const mod = await import('./score.js');
    score ||= mod.createScore();
    sceneOf = (P) => mod.sceneAt(P, S);
    score.set(sceneOf(world?.P || 0), 0);
  }
  const on = score.toggle();
  soundBtn.setAttribute('aria-pressed', String(on));
  soundBtn.title = on ? 'Turn music off' : 'Turn music on';
  musicBtns.forEach((b) => { b.textContent = on ? 'Music is on. Scroll to begin.' : 'Play it with music'; });
}
[soundBtn, ...musicBtns].forEach((b) => b.addEventListener('click', toggleMusic));

/* =========================================================
   Fly it yourself
   ========================================================= */
const fly = $('#fly'), flyCount = $('.fly-count b'), flyState = $('.fly-state'), flyHelp = $('.fly-help'), flyEnd = $('.fly-end');
let flyFrom = null, stateT = 0;
const keys = new Set();
function startFlying(from) {
  if (!world) return;
  flyFrom = from || flyFrom;
  document.documentElement.classList.add('is-flying');
  lenis?.stop();
  $('#main').inert = $('.foot').inert = nav.inert = true;
  fly.hidden = false; fly.classList.remove('is-done'); flyEnd.hidden = true;
  flyHelp.classList.remove('is-gone'); flyHelp.hidden = false;
  flyCount.textContent = '0'; flyState.classList.remove('is-on');
  $('.fly-exit').hidden = false; $('.fly-exit').focus({ preventScroll: true });
  setTimeout(() => flyHelp.classList.add('is-gone'), 6500);
  world.flying = true; world.cover(false);
  world.fly({
    gate(name, hit, n) {
      if (!hit) return;
      flyCount.textContent = n;
      flyState.textContent = name; flyState.classList.add('is-on');
      clearTimeout(stateT); stateT = setTimeout(() => flyState.classList.remove('is-on'), 1300);
      sound.chime(n - 1); world.gust(0.7);
    },
    end(n) {
      fly.classList.add('is-done'); flyHelp.hidden = true; $('.fly-exit').hidden = true;
      world.steer.on = false; setTimeout(() => world.setP(S.works), 60);
      const h = $('h2', flyEnd);
      h.textContent = n === 13 ? 'All 13 states made it to the festival.' : n === 0 ? 'You made it to the festival.' : `You brought ${n} of 13 states to the festival.`;
      $('p', flyEnd).textContent = 'Festival Rantau 2027, Sat 12 – Sun 13 June, Riverside Fields, London (fictional venue).';
      flyEnd.hidden = false; h.focus({ preventScroll: true });
      for (let i = 0; i < 4 + n / 2; i++) setTimeout(() => world.firework((Math.random() - 0.5) * 1.5, 0.2 + Math.random() * 0.6), i * 260);
    },
  });
}
function stopFlying() {
  if (fly.hidden) return;
  fly.hidden = true; world.flying = false; world.stopFly();
  document.documentElement.classList.remove('is-flying');
  $('#main').inert = $('.foot').inert = nav.inert = false;
  lenis?.start();
  update();
  flyFrom?.focus?.({ preventScroll: true });
}
document.addEventListener('click', (e) => {
  const b = e.target.closest('[data-fly]');
  if (b) { startFlying(b.closest('#fly') ? null : b); return; }
  if (e.target.closest('.fly-exit, button[data-fly-close]')) stopFlying();
});
$('a[data-fly-close]').addEventListener('click', () => stopFlying());
fly.addEventListener('pointermove', (e) => { if (world?.steer.on) { const [x, y] = ndc(e); world.steer.tx = clamp(x, -0.85, 0.85); world.steer.ty = clamp(y, -0.5, 0.8); } });
fly.addEventListener('pointerdown', (e) => { if (world?.steer.on) { const [x, y] = ndc(e); world.steer.tx = clamp(x, -0.85, 0.85); world.steer.ty = clamp(y + (e.pointerType === 'touch' ? 0.25 : 0), -0.5, 0.8); } });
document.addEventListener('keydown', (e) => {
  if (fly.hidden) return;
  if (e.key === 'Escape') { stopFlying(); return; }
  if (e.key.startsWith('Arrow') && world.steer.on) { e.preventDefault(); keys.add(e.key); }
  if (e.key === 'Tab') {
    const f = $$('button:not([hidden]), a[href]', fly).filter((el) => el.offsetParent);
    if (!f.length) return;
    const i = f.indexOf(document.activeElement), n = f[(i + (e.shiftKey ? f.length - 1 : 1)) % f.length];
    e.preventDefault(); n.focus();
  }
});
document.addEventListener('keyup', (e) => keys.delete(e.key));
setInterval(() => {
  if (!keys.size || !world?.steer.on) return;
  const s = world.steer, k = 0.055;
  if (keys.has('ArrowLeft')) s.tx = clamp(s.tx - k, -0.85, 0.85);
  if (keys.has('ArrowRight')) s.tx = clamp(s.tx + k, -0.85, 0.85);
  if (keys.has('ArrowUp')) s.ty = clamp(s.ty + k, -0.5, 0.8);
  if (keys.has('ArrowDown')) s.ty = clamp(s.ty - k, -0.5, 0.8);
}, 33);
