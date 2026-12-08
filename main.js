import { CONFIG, PHOTOS, HERO } from './config.js';
import { Cards } from './cards.js';
import { N, SIG, heroCard, heroForm, HAND, clamp, smooth } from './formations.js';
import { outline } from './signature.js';

const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const root = document.documentElement;

/* type test: ?font=gilda or ?font=italiana shows the site in the other display faces */
const font = new URLSearchParams(location.search).get('font'); if (font === 'gilda' || font === 'italiana') root.dataset.font = font;

const all = Object.entries(PHOTOS).flatMap(([sport, l]) => l.map(p => ({ ...p, sport })));
const byId = Object.fromEntries(all.map(p => [p.id, p]));
const small = Math.min(innerWidth, innerHeight) < 600;
const full = p => CONFIG.hd ? `photos/full/${p.id}.jpg` : `photos/${p.id}.webp`;
const cardUrl = p => CONFIG.hd ? `photos/card/${p.id}.webp` : `photos/${p.id}.webp`;
const ease = x => x < .5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;

/* contact links (phase 5 builds the form) */
$('.year').textContent = new Date().getFullYear();
for (const [href, text] of [[CONFIG.email && 'mailto:' + CONFIG.email, CONFIG.email], [CONFIG.instagram, 'Instagram @bylouarte'], [CONFIG.tiktok, 'TikTok @bylouarte'], [CONFIG.gallery, 'The full gallery']].filter(l => l[0])) {
  const a = document.createElement('a'); a.href = href; a.textContent = text; if (!href.startsWith('mailto')) { a.target = '_blank'; a.rel = 'noopener'; } $('.contact-links').append(a);
}

/* ---------- photo viewer ---------- */
const box = $('.box'), bi = $('img', box); let list = [], at = 0;
const show = i => { at = (i + list.length) % list.length; bi.src = full(list[at]); bi.alt = list[at].alt; $('figcaption', box).textContent = list[at].alt; };
bi.addEventListener('load', () => { if (CONFIG.hd) bi.style.clipPath = `inset(0 0 ${CONFIG.stamp / bi.naturalHeight * 100}% 0 round 6px)`; });
function open(photo, from) {
  list = PHOTOS[photo.sport]; show(list.findIndex(p => p.id === photo.id)); box.showModal(); lenis?.stop();
  if (from) bi.decode().catch(() => {}).then(() => { const r = bi.getBoundingClientRect(); bi.animate([{ transform: `translate(${from.x + from.w / 2 - r.x - r.width / 2}px,${from.y + from.h / 2 - r.y - r.height / 2}px) scale(${from.w / r.width})` }, { transform: 'none' }], { duration: 520, easing: 'cubic-bezier(.2,.8,.2,1)' }); });
}
box.addEventListener('close', () => lenis?.start());
box.addEventListener('click', e => { if (e.target.matches('.box-prev')) show(at - 1); else if (e.target.matches('.box-next')) show(at + 1); else if (e.target !== bi) box.close(); });
box.addEventListener('keydown', e => { if (e.key === 'ArrowLeft') show(at - 1); if (e.key === 'ArrowRight') show(at + 1); });

/* ---------- menu (phone) ---------- */
const mb = $('.nav-menu'), panel = $('#menu');
function menu(v) {
  mb.setAttribute('aria-expanded', v); mb.textContent = v ? 'Close' : 'Menu';
  if (v) { panel.hidden = false; requestAnimationFrame(() => panel.classList.add('open')); }
  else { panel.classList.remove('open'); setTimeout(() => { if (mb.getAttribute('aria-expanded') === 'false') panel.hidden = true; }, 420); }
}
mb.onclick = () => menu(mb.getAttribute('aria-expanded') !== 'true');
addEventListener('keydown', e => { if (e.key === 'Escape' && mb.getAttribute('aria-expanded') === 'true') { menu(false); mb.focus(); } });
document.addEventListener('pointerdown', e => { if (mb.getAttribute('aria-expanded') === 'true' && !e.target.closest('.nav')) menu(false); });

/* ---------- hero photos ---------- */
const heroImgs = $$('.hero-img'), heroPhoto = $('.hero-photo'), pauseBtn = $('.hero-pause'), ring = $('.ring');
const heroSrc = h => CONFIG.hd ? `photos/full/${h.id}.jpg` : `photos/${h.id}.webp`;
const stampOf = im => CONFIG.hd ? CONFIG.stamp * im.naturalWidth / 1600 : 0;
// cover a W x H box with the photo (gallery stamp pushed out below), keeping focus point f (percent) in frame
function cover(im, W, H, f, zoom = 1) {
  const w = im.naturalWidth, h = im.naturalHeight - stampOf(im), k = Math.max(W / w, H / h) * zoom;
  return { x: (W - w * k) * f[0] / 100, y: (H - h * k) * f[1] / 100, k };
}
let heroAt = 0, heroClock = 0, shutter = -1, paused = false;
heroImgs[0].alt = byId[HERO[0].id].alt; heroImgs[1].alt = '';
pauseBtn.onclick = () => { paused = !paused; pauseBtn.setAttribute('aria-pressed', paused); pauseBtn.setAttribute('aria-label', paused ? 'Play the photos' : 'Pause the photos'); };
const heroReady = Promise.all(HERO.map(h => { const im = new Image(); im.src = heroSrc(h); return im.decode().catch(() => {}); }));

/* ---------- still version: reduced motion, or no WebGL2 ---------- */
let lenis = null, gl = null;
function still() {
  root.classList.add('still');
  const im = heroImgs[0]; const place = () => { const W = innerWidth, H = innerHeight, b = cover(im, W, H, H > W ? HERO[0].mob : HERO[0].desk); im.style.transform = `translate(${b.x}px,${b.y}px) scale(${b.k})`; };
  im.decode().then(place).catch(() => {}); addEventListener('resize', place); heroImgs[1].remove();
  const sz = 100, shapes = outline(SIG, sz), xs = shapes.flat().map(p => p[0]), ys = shapes.flat().map(p => p[1]);
  const x0 = Math.min(...xs) - 4, y0 = Math.min(...ys) - 4, w = Math.max(...xs) - x0 + 4, h = Math.max(...ys) - y0 + 4;
  $('.sig-stage').insertAdjacentHTML('beforeend', `<svg class="sig-still" viewBox="${x0} ${y0} ${w} ${h}" role="img" aria-label="Lourenço's signature">${shapes.map(s => `<path d="M${s.map(p => p[0].toFixed(1) + ' ' + p[1].toFixed(1)).join('L')}Z"/>`).join('')}</svg>`);
  for (const li of $$('.sports li')) {
    const s = li.dataset.sport, g = document.createElement('div'); g.className = 'grid';
    for (const ph of PHOTOS[s]) { const b = document.createElement('button'), i = new Image(); i.loading = 'lazy'; i.src = cardUrl(ph); i.alt = ph.alt; b.append(i); b.onclick = () => open({ ...ph, sport: s }); g.append(b); }
    li.append(g);
  }
  sizeLogo(); addEventListener('resize', sizeLogo); $('.load').remove();
}

/* ---------- logo: as large as the room beside the nav allows, about 9vw on desktop; 120px wide once you leave the hero ---------- */
const logo = $('.logo'), logoBig = $('.logo-big'), logoSmall = $('.logo-small'), nav = $('.nav'), pill = $('.nav-pill');
let L0 = { big: 100, small: 32, ty: 0 };
function sizeLogo() {
  const W = root.clientWidth, cs = getComputedStyle(logo), pad = parseFloat(cs.left), top = parseFloat(cs.top);
  logoBig.style.fontSize = '100px'; const per = logoBig.offsetWidth / 100; logoBig.style.fontSize = '';
  const nr = pill.getBoundingClientRect(), room = W > 820 ? nr.left - pad - 44 : nr.left - pad - 16;
  const big = Math.min(W > 820 ? W * .09 : W * .2, room / per), sm = 120 / per;
  root.style.setProperty('--logo-big', big + 'px'); root.style.setProperty('--logo-small', sm + 'px');
  L0 = { big, small: sm, ty: nr.top + nr.height / 2 - sm * .5 - top };
}
function setLogo(k) { // k: 0 large, 1 small
  const s = 1 + (L0.small / L0.big - 1) * k;
  logo.style.transform = `translateY(${(L0.ty * k).toFixed(2)}px) scale(${s.toFixed(4)})`;
  const f = smooth(.55, .92, k); logoBig.style.opacity = 1 - f; logoSmall.style.opacity = f;
  logoSmall.style.transform = `scale(${(L0.big / L0.small).toFixed(4)})`;
}

if (!matchMedia('(prefers-reduced-motion: reduce)').matches) { try { gl = new Cards($('#gl'), { small }); } catch { gl = null; } }
if (gl) run(); else still();

async function run() {
  /* which photo each card carries in each formation */
  const idx = Object.fromEntries(all.map((p, i) => [p.id, i])), L = {};
  for (const s of ['football', 'basketball', 'volleyball']) { const l = PHOTOS[s].map(p => idx[p.id]); L[s] = Array.from({ length: N }, (_, i) => l[(i + Math.floor(i / l.length) * 5) % l.length]); }
  L.volleyball = L.volleyball.map((_, i) => { const l = PHOTOS.volleyball, r = i % 3, c = Math.floor(i / 3); return idx[l[(c + r * 5) % l.length].id]; });
  L.football = L.football.map((_, i) => { const l = PHOTOS.football, w = innerWidth / innerHeight < .85 ? 6 : 8, r = Math.floor(i / w), c = i % w; return idx[l[(c + r * 5) % l.length].id]; });
  const mixed = Array.from({ length: N }, (_, i) => { const s = ['football', 'basketball', 'volleyball'][i % 3], l = PHOTOS[s]; return idx[l[Math.floor(i / 3) % l.length].id]; });
  L.hero = mixed.slice(); L.sig = mixed.slice(); L.statement = mixed; L.contact = mixed; L.about = Array(N).fill(-1); L.editing = mixed.map((x, i) => i === gl.V.sel ? idx['37'] : x);
  const heroLayers = () => { for (let k = 0; k < 5; k++) L.hero[k] = L.sig[k] = idx[HERO[(heroAt + k) % HERO.length].id]; };
  heroLayers();

  const bar = $('.load'); let got = 0; const tick0 = () => bar.style.setProperty('--p', Math.min(100, got * 100) + '%');
  await Promise.all([document.fonts.load('500 100px "Bodoni Moda"'), document.fonts.load('500 16px "Instrument Sans"'), heroImgs[0].decode().catch(() => {}),
    gl.load(all, cardUrl, p => { got = p * .9; tick0(); })]);
  got = 1; tick0();

  /* ---------- the timeline: every section is one or more stops; between stops the cards fly ---------- */
  let W, H, stops = [], maxY = 0;
  const sections = $$('[data-scene]');
  function measure() {
    W = root.clientWidth; H = innerHeight; gl.size(W, H); stops = [];
    for (const el of sections) {
      const top = el.getBoundingClientRect().top + scrollY, hold = Math.max(0, el.offsetHeight - H), names = el.dataset.scene.split(','), n = names.length, seg = hold / n;
      names.forEach((name, j) => stops.push({ name, el, a0: top + j * seg + (j ? seg * .32 : 0), a1: top + (j + 1) * seg }));
    }
    maxY = document.documentElement.scrollHeight - H; sizeLogo(); last = '';
  }
  function stateAt(y) {
    for (let k = 0; k < stops.length; k++) {
      const s = stops[k], n = stops[k + 1];
      if (y < s.a1 || !n) return { k, a: s.name, b: s.name, p: 0, La: s.a1 > s.a0 ? clamp((y - s.a0) / (s.a1 - s.a0)) : 0, Lb: 0 };
      if (y < n.a0) return { k, a: s.name, b: n.name, p: clamp((y - s.a1) / (n.a0 - s.a1)), La: 1, Lb: 0 };
    }
  }

  lenis = new Lenis({ lerp: .09, wheelMultiplier: .95, syncTouch: false, autoRaf: false });
  const target = id => { if (!id || id === 'top') return 0; const el = document.getElementById(id); if (!el) return null; if (id === 'contact') return maxY; const s = stops.find(s => s.el === el); return s ? s.a0 + (s.a1 - s.a0) * .02 : el.offsetTop; };
  const goto = (id, now) => { const y = target(id); if (y === null) return; lenis.scrollTo(y, now ? { immediate: true, force: true } : { duration: clamp(Math.abs(y - scrollY) / H * .5, 1.2, 3.2), easing: ease, force: true }); };
  document.addEventListener('click', e => { const a = e.target.closest('a[href^="#"]'); if (!a) return; e.preventDefault(); menu(false); goto(a.hash.slice(1)); history.replaceState(null, '', a.hash); });

  /* pointer: hover and click on cards */
  let px = -2, py = -2, moved = false; const fine = matchMedia('(hover:hover)').matches;
  addEventListener('pointermove', e => { if (e.pointerType === 'touch') return; px = e.clientX / W * 2 - 1; py = 1 - e.clientY / H * 2; gl.mx = px; gl.my = py; moved = true; });
  addEventListener('click', e => { if (e.target.closest('a,button,dialog,.nav') || !state || state.p > 0 || state.a === 'hero') return; const i = gl.pick(e.clientX / W * 2 - 1, 1 - e.clientY / H * 2); if (i >= 0 && gl.P[i].layer >= 0) open(all[gl.P[i].layer], gl.rect(i)); });

  /* nav: highlight the section you are in */
  const navLinks = $$('.nav-pill>a'), mark = $('.nav-mark'), owner = { football: 'work', basketball: 'work', volleyball: 'work', editing: 'editing', about: 'about', contact: 'contact' };
  let navOn = null;
  function setNav(id) {
    if (id === navOn) return; navOn = id; const a = navLinks.find(l => l.hash === '#' + id);
    for (const l of navLinks) l === a ? l.setAttribute('aria-current', 'true') : l.removeAttribute('aria-current');
    if (!a) { mark.classList.remove('on'); return; }
    const pr = pill.getBoundingClientRect(), r = a.getBoundingClientRect(), L = r.left - pr.left - 5, R = pr.right - r.right - 5;
    mark.style.clipPath = `inset(0 ${R.toFixed(1)}px 0 ${L.toFixed(1)}px round 999px)`; mark.classList.add('on');
  }

  /* hero: shutter between photos, slow drift, and the hand-off to card 0 */
  const claim = $('.hero-claim'), place = $('.hero-place'), act = $('.hero-act'), shade = $('.hero-shade');
  let front = 0, shown = 0, heroOff = false;
  function placeHero(img, h, age, W, H, m, R) {
    const tall = H > W, kb = 1 + .055 * clamp(age / (CONFIG.heroEvery + 700)), A = cover(img, W, H, tall ? h.mob : h.desk, kb);
    if (m <= 0) { img.style.transform = `translate3d(${A.x.toFixed(1)}px,${A.y.toFixed(1)}px,0) scale(${A.k.toFixed(5)})`; return; }
    const p = byId[h.id], B = cover(img, R.w, R.h, [p.x, p.y]);
    const x = A.x + (B.x + R.x - A.x) * m, y = A.y + (B.y + R.y - A.y) * m, k = A.k + (B.k - A.k) * m;
    img.style.transform = `translate3d(${x.toFixed(1)}px,${y.toFixed(1)}px,0) scale(${k.toFixed(5)})`;
  }
  function hero(dt, e, active) {
    const W = innerWidth, H = innerHeight, m = ease(clamp(e)), Hc = heroCard(gl.V), R = gl.rectOf(Hc.x, Hc.y, Hc.z, Hc.s);
    // rotation runs only while the hero is fully on screen and not paused
    const running = active && e <= 0.001 && !paused && !box.open && document.visibilityState === 'visible';
    if (running || shutter >= 0) heroClock += dt * 1000;
    if (shutter < 0 && heroClock >= CONFIG.heroEvery && running) {
      shutter = 0; const next = (heroAt + 1) % HERO.length, img = heroImgs[1 - front];
      if (!img.src.endsWith(heroSrc(HERO[next]))) img.src = heroSrc(HERO[next]);
      img.alt = byId[HERO[next].id].alt; heroImgs[front].alt = '';
    }
    const cur = heroImgs[front], h = HERO[heroAt];
    if (shutter >= 0) { // focal-plane shutter: a dark band sweeps down, the new frame follows it
      shutter += dt / .8; const q = clamp(shutter), s = q * q * (3 - 2 * q), b = .16, nxt = heroImgs[1 - front], nh = HERO[(heroAt + 1) % HERO.length];
      nxt.style.visibility = 'visible'; placeHero(nxt, nh, 0, W, H, 0);
      nxt.style.clipPath = `inset(0 0 ${((1 - clamp(s * (1 + b) - b)) * 100).toFixed(2)}% 0)`;
      cur.style.clipPath = `inset(${(clamp(s * (1 + b)) * 100).toFixed(2)}% 0 0 0)`;
      placeHero(cur, h, heroClock, W, H, 0);
      if (q >= 1) { cur.style.visibility = 'hidden'; cur.style.clipPath = ''; nxt.style.clipPath = ''; front = 1 - front; heroAt = (heroAt + 1) % HERO.length; heroClock = 0; shutter = -1; heroLayers();
        cur.src = heroSrc(HERO[(heroAt + 1) % HERO.length]); } // the hidden frame loads the one after next
    } else placeHero(cur, h, heroClock, W, H, m, R);
    if (shutter < 0) {
      const r = R.w * .055 * m;
      heroPhoto.style.clipPath = m > 0 ? `inset(${(R.y * m).toFixed(1)}px ${((W - R.x - R.w) * m).toFixed(1)}px ${((H - R.y - R.h) * m).toFixed(1)}px ${(R.x * m).toFixed(1)}px round ${r.toFixed(1)}px)` : '';
    }
    ring.style.strokeDashoffset = (1 - clamp(heroClock / CONFIG.heroEvery)).toFixed(4);
    const fade = 1 - smooth(0, .38, e);
    for (const el of [claim, place, act]) { el.style.opacity = fade; }
    claim.style.transform = `translate3d(0,calc(-50% - ${(e * 60).toFixed(1)}px),0)`;
    place.style.transform = act.style.transform = `translate3d(0,${(-e * 40).toFixed(1)}px,0)`;
    act.style.visibility = fade < .02 ? 'hidden' : '';
    shade.style.opacity = 1 - smooth(.05, .5, e);
  }

  let state = null, prev = 0, clock = 0, last = '', spin = 0, spinV = 0;
  function tick(ms) {
    requestAnimationFrame(tick); lenis.raf(ms); const dt = Math.min(.05, (ms - prev) / 1000 || .016); prev = ms; clock += dt;
    const y = clamp(lenis.scroll ?? scrollY, 0, maxY), st = stateAt(y); state = st;
    gl.vel += (clamp(lenis.velocity / 60, -1, 1) - gl.vel) * .12;

    // the hero photo shrinks into a card in the page; once it is card-sized, card 0 in the canvas has it
    const inHero = st.a === 'hero' && st.p === 0, ef = inHero ? heroForm(st.La) : 1, e = clamp(ef / HAND), dom = inHero && e < 1;
    if (dom || !heroOff) { heroPhoto.style.opacity = dom ? '' : 0; heroOff = !dom; hero(dt, e, inHero); }
    setLogo(smooth(0, 1, e));

    // the ring never stops turning once it is closed; scrolling adds speed, then it eases back.
    // While it forms (or unforms) it settles to a whole turn, so every card lands where the ribbon meets it.
    if (st.a === 'hero' && (st.p > 0 || ef >= 1)) {
      spinV += (.16 + Math.min(1.1, Math.abs(lenis.velocity) * .022) - spinV) * (1 - Math.exp(-dt * 2.2));
      spin = (spin + spinV * dt) % (Math.PI * 2);
    } else {
      spinV = 0; const to = spin > Math.PI ? Math.PI * 2 : 0; spin += (to - spin) * (1 - Math.exp(-dt * 5)); if (Math.abs(to - spin) < 1e-4) spin = 0;
    }
    gl.V.spin = spin;
    setNav(owner[st.p > .5 ? st.b : st.a] || null);

    // signature: the pen follows the scroll; the ink leaves with the page
    st.ink = st.a === 'sig' ? (st.p === 0 ? clamp((st.La - .03) / .67) : 1) : st.b === 'sig' ? 0 : 0;
    st.inkY = st.a === 'sig' && st.p > 0 ? st.p : 0;
    if (st.a === 'editing') { st.wipe = smooth(.72, .95, st.La); $$('.steps li').forEach((l, i) => l.classList.toggle('on', i === (st.La < .36 ? 0 : st.La < .7 ? 1 : 2))); }
    if (st.a === 'football' || st.a === 'basketball' || st.a === 'volleyball') { const on = st.p > .5 ? st.b : st.a; $$('.sports li').forEach(l => l.classList.toggle('on', l.dataset.sport === on)); }
    if (box.open) return;
    gl.frame(st, clock, dt, L);

    if (fine && moved) { gl.hover = st.p === 0 && st.a !== 'hero' ? gl.pick(px, py) : -1; document.body.classList.toggle('hit', gl.hover >= 0 && gl.P[gl.hover].layer >= 0); moved = false; }
    else if (gl.hover >= 0 && st.p > 0) { gl.hover = -1; document.body.classList.remove('hit'); }
  }
  measure(); addEventListener('resize', measure); new ResizeObserver(measure).observe(document.body);
  if (location.hash) goto(location.hash.slice(1), true);
  window.__lou = { stops: () => stops, goto: y => lenis.scrollTo(y, { immediate: true, force: true }), state: () => state, gl, hero: () => ({ shutter, heroAt, heroClock }) };
  await heroReady;
  requestAnimationFrame(ms => { prev = ms; tick(ms); bar.classList.add('done'); setTimeout(() => bar.remove(), 700); });
}
