import { CONFIG, PHOTOS } from './config.js';
import { Cards } from './cards.js';
import { N, portrait, clamp, smooth, hash } from './formations.js';

const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const wordmark = await fetch('assets/louarte-wordmark.svg').then(r => r.text());
$('.bar-logo').innerHTML = wordmark; $('.hero-mark').insertAdjacentHTML('beforeend', wordmark); $('.load-mark').innerHTML = wordmark + wordmark;
$$('svg').forEach(s => { s.removeAttribute('role'); s.removeAttribute('aria-label'); s.setAttribute('aria-hidden', 'true'); });

const all = Object.entries(PHOTOS).flatMap(([sport, l]) => l.map(p => ({ ...p, sport })));
const small = Math.min(innerWidth, innerHeight) < 600;
const card = p => CONFIG.hd ? `photos/full/${p.id}.jpg` : `photos/${p.id}.webp`;

/* contact links: only what is filled in */
const links = [[CONFIG.email && 'mailto:' + CONFIG.email, CONFIG.email], [CONFIG.instagram, 'Instagram'], [CONFIG.gallery, 'See the full gallery']].filter(l => l[0]);
for (const [href, text] of links) { const a = document.createElement('a'); a.href = href; a.textContent = text; if (!href.startsWith('mailto')) { a.target = '_blank'; a.rel = 'noopener'; } $('.links').append(a); }

/* photo viewer */
const box = $('.box'), bi = $('img', box); let list = [], at = 0;
const show = i => { at = (i + list.length) % list.length; bi.src = card(list[at]); bi.alt = list[at].alt; $('figcaption', box).textContent = list[at].alt; };
function open(photo, from) {
  list = PHOTOS[photo.sport]; show(list.findIndex(p => p.id === photo.id)); box.showModal(); lenis?.stop();
  if (from) bi.decode().catch(() => {}).then(() => { const r = bi.getBoundingClientRect(); bi.animate([{ transform: `translate(${from.x + from.w / 2 - r.x - r.width / 2}px,${from.y + from.h / 2 - r.y - r.height / 2}px) scale(${from.w / r.width})` }, { transform: 'none' }], { duration: 520, easing: 'cubic-bezier(.2,.8,.2,1)' }); });
}
box.addEventListener('close', () => lenis?.start());
box.addEventListener('click', e => { if (e.target.matches('.box-prev')) show(at - 1); else if (e.target.matches('.box-next')) show(at + 1); else if (e.target !== bi) box.close(); });
box.addEventListener('keydown', e => { if (e.key === 'ArrowLeft') show(at - 1); if (e.key === 'ArrowRight') show(at + 1); });

/* still version */
let lenis = null, gl = null;
function still() {
  document.documentElement.classList.add('still');
  for (const p of $$('.panel')) { p.id = p.dataset.ch; const l = PHOTOS[p.dataset.ch]; if (!l) continue; const g = document.createElement('div'); g.className = 'grid';
    for (const ph of l) { const b = document.createElement('button'), im = new Image(); im.loading = 'lazy'; im.src = card(ph); im.alt = ph.alt; b.append(im); b.onclick = () => open({ ...ph, sport: p.dataset.ch }); g.append(b); } p.append(g); }
  $('.bar-menu').hidden = true;
}
if (!matchMedia('(prefers-reduced-motion: reduce)').matches) { try { gl = new Cards($('#gl'), { small }); } catch { gl = null; } }
if (gl) run(); else still();

async function run() {
  /* chapters on the scroll track, in screens */
  const CH = [['top', .45], ['football', 1.1], ['basketball', 1.1], ['volleyball', 1.1], ['editing', 3.4], ['about', 1.3], ['book', .5]].map(([id, hold]) => ({ id, hold, el: $(`[data-ch=${id}]`), word: $(`[data-ch=${id}] .word`) }));
  const FLY = 1.35; let y = 0; for (const c of CH) { c.in = y; c.out = y + c.hold; y = c.out + FLY; }
  const total = y - FLY; $('#track').style.height = (total + 1) * 100 + 'lvh';

  /* which photo each card carries in each chapter */
  const idx = Object.fromEntries(all.map((p, i) => [p.id, i])), L = {};
  for (const s of ['football', 'basketball', 'volleyball']) { const l = PHOTOS[s].map(p => idx[p.id]); L[s] = Array.from({ length: N }, (_, i) => l[(i + Math.floor(i / l.length) * 5) % l.length]); }
  L.volleyball = L.volleyball.map((_, i) => { const l = PHOTOS.volleyball, r = i % 3, c = Math.floor(i / 3); return idx[l[(c + r * 5) % l.length].id]; });
  L.football = L.football.map((_, i) => { const l = PHOTOS.football, w = innerWidth / innerHeight < .85 ? 6 : 8, r = Math.floor(i / w), c = i % w; return idx[l[(c + r * 5) % l.length].id]; });
  const mixed = Array.from({ length: N }, (_, i) => { const s = ['football', 'basketball', 'volleyball'][i % 3], l = PHOTOS[s]; return idx[l[Math.floor(i / 3) % l.length].id]; });
  L.about = Array(N).fill(-1); L.top = mixed; L.book = mixed; L.editing = mixed.map((x, i) => i === gl.V.sel ? idx['37'] : x);

  const bar = $('.load'); await Promise.all([document.fonts.load('820 100px Anybody'), gl.load(all, card, CONFIG.hd, p => bar.style.setProperty('--p', p * 100 + '%'))]);

  /* elastic words: measure once, then solve for the width axis */
  let W, H, pad, fs; const probe = document.createElement('span'); probe.className = 'word'; probe.style.cssText = 'font-size:200px;visibility:hidden;position:fixed'; document.body.append(probe);
  for (const c of CH) if (c.word) { probe.textContent = c.word.textContent; c.em = [50, 75, 100, 125, 150].map(w => { probe.style.fontStretch = w + '%'; return probe.getBoundingClientRect().width / 200; }); }
  probe.remove();
  const axis = (em, want) => { if (want <= em[0]) return 50; for (let i = 0; i < 4; i++) if (want <= em[i + 1]) return 50 + 25 * (i + (want - em[i]) / (em[i + 1] - em[i])); return 150; };
  const widthAt = (em, w) => { const i = Math.min(3, Math.floor((w - 50) / 25)); return em[i] + (em[i + 1] - em[i]) * ((w - 50) / 25 - i); };
  function size() {
    W = document.documentElement.clientWidth; H = innerHeight; gl.size(W, H); pad = parseFloat(getComputedStyle($('.bar')).paddingLeft);
    const longest = CH.reduce((a, c) => c.em && (!a || c.em[2] > a[2]) ? c.em : a, null);
    fs = Math.min((W - 2 * pad) / widthAt(longest, W < 820 ? 58 : 96), H * .36);
    for (const c of CH) if (c.word) { c.word.style.fontSize = fs + 'px'; } document.documentElement.style.setProperty('--word', fs * .86 + 'px');
    for (const el of ink) { const r = el.getBoundingClientRect(); el._x = r.left + r.width / 2; }
    last = null;
  }
  const ink = $$('[data-ink]'); let last = null;
  function word(c, x, room, side) { // side 1: pinned left, -1: pinned to its right edge
    if (!c.word) return; if (c.id === 'about' && !gl.V.tall) room = Math.min(room, W - pad * 2.4 - (portrait(gl.V).s * 6 + gl.V.w * .028) * W / gl.V.w);
    const w = axis(c.em, room / fs), real = widthAt(c.em, w) * fs;
    c.word.style.fontStretch = w.toFixed(2) + '%'; c.word.style.transform = `translate3d(${(side < 0 && real > room ? x - (real - room) : x).toFixed(1)}px,0,0)`;
  }
  size(); addEventListener('resize', size);

  lenis = new Lenis({ lerp: .085, wheelMultiplier: .9, syncTouch: false, autoRaf: false });
  const goto = (id, now) => { const c = CH.find(c => c.id === (id || 'top')); if (!c) return; const yy = (c.in + (c.id === 'top' ? 0 : c.id === 'editing' ? .05 : Math.min(.2, c.hold / 2))) * H; lenis.scrollTo(yy, now ? { immediate: true, force: true } : { duration: clamp(Math.abs(yy - scrollY) / H * .55, 1.4, 4), easing: x => x < .5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2 }); };
  document.addEventListener('click', e => { const a = e.target.closest('a[href^="#"]'); if (!a) return; e.preventDefault(); menu(false); goto(a.hash.slice(1)); history.replaceState(null, '', a.hash); });
  const mb = $('.bar-menu'), mn = $('#menu'); const menu = v => { mn.hidden = !v; mb.setAttribute('aria-expanded', v); mb.textContent = v ? 'Close' : 'Menu'; v ? lenis.stop() : lenis.start(); last = null; };
  mb.onclick = () => menu(mn.hidden); addEventListener('keydown', e => { if (e.key === 'Escape' && !mn.hidden) { menu(false); mb.focus(); } });

  /* pointer */
  let px = -2, py = -2, moved = false, downAt = null; const fine = matchMedia('(hover:hover)').matches;
  addEventListener('pointermove', e => { if (e.pointerType === 'touch') return; px = e.clientX / W * 2 - 1; py = 1 - e.clientY / H * 2; gl.mx = px; gl.my = py; moved = true; });
  addEventListener('click', e => { if (e.target.closest('a,button,dialog,.menu') || !state || state.p > 0 || intro < 1) return; const i = gl.pick(e.clientX / W * 2 - 1, 1 - e.clientY / H * 2); if (i >= 0 && gl.P[i].layer >= 0) open(all[gl.P[i].layer], gl.rect(i)); });

  const marks = $('.crop'), steps = $$('.steps li'); let state = null, intro = 0, t0 = null, prev = 0, clock = 0;
  function tick(ms) {
    requestAnimationFrame(tick); lenis.raf(ms); const dt = Math.min(.05, (ms - prev) / 1000 || .016); prev = ms; clock += dt;
    if (t0 === null) t0 = ms; const ti = clamp((ms - t0 - 250) / 1900); intro = ti;
    const s = clamp(scrollY / H, 0, total); let k = 0; while (k < CH.length - 1 && s >= CH[k + 1].in) k++;
    const a = CH[k], b = CH[Math.min(k + 1, CH.length - 1)], p = a === b ? 0 : clamp((s - a.out) / FLY);
    const loc = c => c.id === 'editing' ? clamp((s - c.in) / c.hold) : s - c.in, La = loc(a), Lb = loc(b);
    const E = a.id === 'editing' ? La : 0, wipe = smooth(.72, .95, E);
    state = { a: a.id, b: b.id, p, La, Lb, intro, wipe }; gl.vel += (clamp(lenis.velocity / 60, -1, 1) - gl.vel) * .12;
    if (box.open && last !== null) return;

    /* the two grounds meet at x; each word fills the room it has left */
    const split = p > 0 ? smooth(.1, .9, p) : 0, key = k + '|' + split.toFixed(4) + '|' + W;
    if (key !== last) {
      const X = W * (1 - split);
      for (const c of CH) { const on = c === a || (c === b && split > 0); c.el.style.visibility = on ? 'visible' : 'hidden'; c.el.style.zIndex = c === b && c !== a ? 2 : 1; }
      a.el.style.clipPath = ''; if (a !== b) b.el.style.clipPath = `inset(0 0 0 ${X.toFixed(1)}px)`;
      word(a, pad, X - pad * 2, -1); if (a !== b && split > 0) word(b, X + pad, W - X - pad * 2, 1);
      if (!a.word) a.el.style.transform = `translate3d(${-(W - X).toFixed(1)}px,0,0)`, a.el.style.clipPath = ''; 
      const na = a.el.querySelector('.note,.steps'), nb = b.el.querySelector('.note,.steps');
      if (na) na.style.opacity = 1 - smooth(0, .3, split); if (nb && a !== b) nb.style.opacity = smooth(.75, 1, split);
      const ca = mn.hidden ? a.el.style.getPropertyValue('--ink') : '#fff', cb = mn.hidden ? b.el.style.getPropertyValue('--ink') : '#fff'; for (const el of ink) el.style.color = el._x > X ? cb : ca;
      const bl = $('.bar-logo'), hid = a.id === 'top' && split < .35 && mn.hidden; bl.style.opacity = hid ? 0 : 1; bl.style.pointerEvents = hid ? 'none' : '';
      const cur = split > .5 ? b : a; for (const l of $$('.bar-nav a')) l.hash === '#' + cur.id ? l.setAttribute('aria-current', 'true') : l.removeAttribute('aria-current');
      document.body.style.backgroundColor = a.el.style.getPropertyValue('--ground'); last = key;
    }
    gl.frame(state, clock, dt, L);

    const on = a.id === 'editing' && p === 0 ? smooth(.5, .56, E) * (1 - smooth(.7, .75, E)) : 0;
    if (a.id === 'editing') steps.forEach((l, i) => l.classList.toggle('on', i === (E < .36 ? 0 : E < .7 ? 1 : 2)));
    marks.style.opacity = on; if (on) { const r = gl.rect(gl.V.sel), g = 1.16 - .13 * smooth(.54, .68, E), w = r.w * g, h = r.h * g; marks.style.width = w + 'px'; marks.style.height = h + 'px'; marks.style.transform = `translate3d(${r.x + r.w / 2 - w / 2}px,${r.y + r.h / 2 - h / 2}px,0)`; }
    if (fine && moved) { const top = document.elementFromPoint((px + 1) / 2 * W, (1 - py) / 2 * H); gl.hover = p === 0 && intro === 1 && !top?.closest('a,button,.menu') ? gl.pick(px, py) : -1; document.body.classList.toggle('hit', gl.hover >= 0 && gl.P[gl.hover].layer >= 0); moved = false; }
    else if (gl.hover >= 0 && p > 0) { gl.hover = -1; document.body.classList.remove('hit'); }
  }
  if (location.hash) goto(location.hash.slice(1), true);
  window.__lou = { CH, FLY, total, goto: s => lenis.scrollTo(s * H, { immediate: true, force: true }) };
  requestAnimationFrame(ms => { tick(ms); bar.classList.add('done'); setTimeout(() => bar.remove(), 600); });
}
