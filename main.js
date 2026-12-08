import { CONFIG, PHOTOS, HERO as HEROES, EDIT, RIBBON } from './config.js';
import { N, MAXP, SEL, PICK, visitAt, edLayout, clamp, smooth, ease, ABOUT, workCards } from './timing.js';

const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const root = document.documentElement, HERO = HEROES.filter(h => !(h.wide && innerWidth <= 820));
const all = Object.entries(PHOTOS).flatMap(([sport, l]) => l.map(p => ({ ...p, sport })));
const byId = Object.fromEntries(all.map(p => [p.id, p]));
const small = Math.min(innerWidth, innerHeight) < 600;
const full = p => CONFIG.hd ? `photos/full/${p.id}.jpg` : `photos/${p.id}.webp`;
const cardUrl = p => CONFIG.hd ? `photos/card/${p.id}.webp` : `photos/${p.id}.webp`;
const lerp = (a, b, k) => a + (b - a) * k;
const barH = () => 0;   // the hero photo fills the whole screen
const isStack = () => innerWidth <= 820;
// the two families, read from style.css (--display, --text) so the heading font changes in one place
const DISPLAY = () => getComputedStyle(root).getPropertyValue('--display').trim(), TEXT = () => getComputedStyle(root).getPropertyValue('--text').trim();


/* ---------- photo viewer ---------- */
const box = $('.box'), bi = $('img', box); let list = [], at = 0;
const show = i => { at = (i + list.length) % list.length; bi.src = full(list[at]); bi.alt = list[at].alt; $('figcaption', box).textContent = list[at].alt; };
bi.addEventListener('load', () => { if (CONFIG.hd) bi.style.clipPath = `inset(0 0 ${list[at].stamp / bi.naturalHeight * 100}% 0 round 6px)`; });
function open(photo, from) {
  list = PHOTOS[photo.sport]; show(list.findIndex(p => p.id === photo.id)); box.showModal(); lenis?.stop();
  if (from) bi.decode().catch(() => {}).then(() => { const r = bi.getBoundingClientRect(); bi.animate([{ transform: `translate(${from.x + from.w / 2 - r.x - r.width / 2}px,${from.y + from.h / 2 - r.y - r.height / 2}px) scale(${from.w / r.width})` }, { transform: 'none' }], { duration: 520, easing: 'cubic-bezier(.2,.8,.2,1)' }); });
}
box.addEventListener('close', () => { if (!gal.open) lenis?.start(); });
box.addEventListener('click', e => { if (e.target.matches('.box-prev')) show(at - 1); else if (e.target.matches('.box-next')) show(at + 1); else if (e.target !== bi) box.close(); });
box.addEventListener('keydown', e => { if (e.key === 'ArrowLeft') show(at - 1); if (e.key === 'ArrowRight') show(at + 1); });

/* ---------- all the photos of a sport: three columns over the darkened page ---------- */
const gal = $('.gal'), galCols = $('.gal-cols'), galTabs = $$('.gal-tabs button'); let galSport = '';
const NAMES = { football: 'Football', basketball: 'Basketball', volleyball: 'Volleyball', track: 'Track and field' };
function gallery(sport) {
  if (sport === galSport && gal.open) return; galSport = sport; $('#gal-h').textContent = NAMES[sport]; galTabs.forEach(b => b.setAttribute('aria-pressed', b.dataset.sport === sport));
  // dealt left to right, so the best photos are in the first row; each column then runs on its own
  const n = innerWidth < 700 ? 2 : 3, cols = Array.from({ length: n }, () => { const c = document.createElement('div'); c.className = 'gal-col'; return c; });
  PHOTOS[sport].forEach((ph, i) => { const b = document.createElement('button'), im = new Image(); b.type = 'button'; b.className = 'gal-ph'; b.style.setProperty('--i', Math.min(i, 11)); im.src = cardUrl(ph); im.alt = ph.alt; im.width = 640; im.height = 800; im.decoding = 'async'; if (i > 8) im.loading = 'lazy'; b.append(im);
    b.onclick = () => { const r = im.getBoundingClientRect(); open({ ...ph, sport }, { x: r.x, y: r.y, w: r.width, h: r.height }); }; cols[i % n].append(b); });
  galCols.replaceChildren(...cols); gal.scrollTop = 0; if (!gal.open) { gal.classList.remove('out'); gal.showModal(); lenis?.stop(); }
}
const galClose = () => { if (!gal.open || gal.classList.contains('out')) return; gal.classList.add('out'); setTimeout(() => { gal.classList.remove('out'); gal.close(); }, 260); };
gal.addEventListener('cancel', e => { e.preventDefault(); galClose(); }); gal.addEventListener('close', () => { galCols.replaceChildren(); galSport = ''; lenis?.start(); });
gal.addEventListener('click', e => { const t = e.target.closest('.gal-tabs button'); if (t) gallery(t.dataset.sport); else if (!e.target.closest('.gal-ph')) galClose(); });

/* ---------- type that fills its space ---------- */
const probe = (el, size) => { el.style.fontSize = size + 'px'; return [el.scrollWidth, el.offsetHeight]; };
function fitType() {
  const W = root.clientWidth, H = innerHeight, pad = parseFloat(getComputedStyle($('.hero-foot')).left), st = isStack();
  // "Built for the moment": one line between the margins; on a phone two lines, the longer one as wide as the screen allows
  const cl = $('.hero-claim'), wf = $('.w-for'), wt = $('.w-the'); cl.style.transform = 'none'; cl.style.fontSize = '100px';
  const y0 = cl.parentElement.getBoundingClientRect().top;   // the hero may be scrolled away when the window changes size
  const rg = document.createRange(); rg.selectNodeContents($('.claim-line'));
  const cw = st ? Math.max(wf.getBoundingClientRect().width, wt.getBoundingClientRect().width) : rg.getBoundingClientRect().width;
  const fs = Math.min(100 * (W - 2 * pad) / cw, st ? 220 : 320); cl.style.fontSize = fs + 'px';
  // centre the capitals (not the line box) on the middle of the area below the bar
  const cx = (fitType.cv ??= document.createElement('canvas')).getContext('2d'); cx.font = `400 ${fs}px ${DISPLAY()}`;
  const mt = cx.measureText('BUILT FOR THE MOMENT'), lh = parseFloat(getComputedStyle(cl).lineHeight), n = st ? 2 : 1;
  const base = (lh - (mt.fontBoundingBoxAscent + mt.fontBoundingBoxDescent)) / 2 + mt.fontBoundingBoxAscent, capTop = base - mt.actualBoundingBoxAscent;
  cl.style.transform = `translate3d(0,${(-(capTop + base + (n - 1) * lh) / 2).toFixed(1)}px,0)`;
  // where the player stands: in the gap between "for" and "the" (a phone breaks the line there, so the middle)
  const a = wf.getBoundingClientRect(), b = wt.getBoundingClientRect();
  HG.x = st ? W / 2 : (a.right + b.left) / 2; HG.y = (innerHeight - barH()) / 2;
  // every capital's box (area px), so the layout can count how much of the heading a player hides
  const capH = mt.actualBoundingBoxAscent, fa = mt.fontBoundingBoxAscent, bh = barH(), cr = document.createRange(); HG.letters = [];
  for (const el of [wf, wt]) { const tn = el.firstChild; for (let i = 0; i < tn.length; i++) { if (tn.data[i] === ' ') continue; cr.setStart(tn, i); cr.setEnd(tn, i + 1);
    const r = cr.getBoundingClientRect(); HG.letters.push([r.left, r.top - y0 + fa - capH - bh, r.right, r.top - y0 + fa - bh, tn.data[i].toUpperCase()]); } }
  HG.key = W + 'x' + H + ':' + fs.toFixed(1); heroFit.clear(); claimMask(fs);
}

/* ---------- the heading's finish: colours of the photo, a light that crosses it, print grain ---------- */
// The letters are a vector stencil (set once per size). Behind it everything moves by transform and opacity only, so it costs nothing
const fx = $('.claim-fx'), fxShadow = $('.claim-shadow'), cg = $$('.cg'); let cgOn = 0, rows = [], inkNow = null;   // rows: top and height of each line of capitals, inside the stencil
let maskKey = '';
function claimMask(fs) {
  if (maskKey === HG.key) return; maskKey = HG.key;
  const L = HG.letters; if (!L.length) return; const d = Math.min(devicePixelRatio || 1, 2), x0 = Math.min(...L.map(l => l[0])) - 40, x1 = Math.max(...L.map(l => l[2])) + 40, y0 = Math.min(...L.map(l => l[1])) - 40, y1 = Math.max(...L.map(l => l[3])) + 40, w = x1 - x0, h = y1 - y0;
  const c = document.createElement('canvas'); c.width = Math.round(w * d); c.height = Math.round(h * d); const x = c.getContext('2d'); x.scale(d, d); x.font = `400 ${fs}px ${DISPLAY()}`; x.textBaseline = 'alphabetic'; x.fillStyle = '#000';
  const letters = () => { for (const l of L) x.fillText(l[4], l[0] - x0, l[3] - y0); };
  rows = [...new Set(L.map(l => Math.round(l[1])))].map(t => { const l = L.find(q => Math.round(q[1]) === t); return [l[1] - y0, l[3] - l[1]]; }); if (inkNow) for (const el of cg) inkRows(el, inkNow);
  $('#claim-cut').innerHTML = L.map(l => `<text x="${(l[0] - x0).toFixed(2)}" y="${(l[3] - y0).toFixed(2)}">${l[4]}</text>`).join(''); $('#claim-cut').style.fontSize = fs + 'px';
  x.shadowColor = 'rgba(0,0,0,.55)'; x.shadowBlur = 30 * d; x.shadowOffsetY = 6 * d; letters(); fxShadow.replaceChildren(c);
  for (const el of [fx, fxShadow]) { el.style.left = x0 + 'px'; el.style.top = y0 + 'px'; el.style.width = w + 'px'; el.style.height = h + 'px'; }
}
// colour at the top and the foot of every line of letters, white through the middle. Nothing in it moves
const inkOf = ([deep, hot]) => `linear-gradient(to bottom,${deep} 0%,${hot} 20%,color-mix(in srgb,${hot} 42%,#fff) 33%,#fff 45%,#fff 55%,color-mix(in srgb,${hot} 42%,#fff) 67%,${hot} 80%,${deep} 100%)`;
const inkRows = (el, h) => { el.style.backgroundImage = rows.map(() => inkOf(h.ink)).join(','); el.style.backgroundSize = rows.map(r => `100% ${r[1].toFixed(1)}px`).join(','); el.style.backgroundPosition = rows.map(r => `0 ${r[0].toFixed(1)}px`).join(','); };
function claimInk(h, now) { cgOn = 1 - cgOn; inkNow = h; inkRows(cg[cgOn], h); cg[cgOn].style.zIndex = 1; cg[1 - cgOn].style.zIndex = 0; if (now) { cg[cgOn].style.clipPath = ''; return; }
  // the new colours cross the letters with the photo that brings them
  const from = slideDir > 0 ? 'inset(0 100% 0 0)' : 'inset(0 0 0 100%)'; cg[cgOn].animate([{ clipPath: from }, { clipPath: 'inset(0 0 0 0)' }], { duration: CONFIG.heroSlide, easing: 'cubic-bezier(.65,0,.35,1)', fill: 'backwards' }); }

/* ---------- hero: photo, heading, the player in front ---------- */
// Two slots; each has the photo (behind the heading) and its cut-out (in front of it), always with the same transform
const HG = { x: 0, y: 0, letters: [] };   // the gap between "for" and "the", and the heading's centre (px, area below the bar)
const slots = [0, 1].map(j => ({ back: $$('.hero-back .slide')[j], front: $$('.hero-front .slide')[j], img: $$('.hero-img')[j], cut: $$('.hero-cut')[j], h: HERO[j] }));
const heroPhoto = $('.hero-back'), heroFront = $('.hero-front'), pauseBtn = $('.hero-pause'), ring = $('.ring');
const lite = innerWidth <= 820, heroSrc = h => `photos/${lite ? 'hero-m' : 'hero'}/${h.id}.webp`, cutSrc = h => lite ? `photos/hero-m/front-${h.id}.webp` : `photos/front/front-${h.id}.webp`;   // phones get smaller files
// Where a hero photo sits on a W x H area: the values in HERO are for 1440 x 816; the player keeps his size next to the
// heading and stands in its gap; the photo always covers the area, the stamp stays below it, face and ball stay in view
function heroBox(h, im, W, H) {
  const id = h.id + '|' + W + 'x' + H + '|' + HG.key, memo = heroFit.get(id); if (memo) return memo;
  const A = CUTA[h.id], [nw, ch] = h.size, kr = h.w / nw;   // sizes from the preloaded cut-out: same pixels as the photo
  const k0 = Math.max(kr * W / 1440, W / nw, H / ch), Py = (816 / 2 - h.dy) / kr;
  // the allowed range at scale k: the photo covers the area (stamp below it), face and ball inside it
  const [x0, y0, x1, y1] = h.keep, m = 14, foot = isStack() ? 120 : 90;
  // covering the area always wins; inside that, face and ball stay in view (or as close to it as the crop allows)
  const one = (v, ca, cb, ka, kb) => clamp(ka <= kb ? clamp(v, ka, kb) : (ka + kb) / 2, ca, cb);
  const axis = (ca, cb, ka, kb) => { const a = Math.max(ca, ka), b = Math.min(cb, kb); return a <= b ? [a, b] : [one(0, ca, cb, ka, kb), one(0, ca, cb, ka, kb)]; };
  const range = k => [...axis(W - nw * k, 0, m - x0 * k, W - m - x1 * k), ...axis(H - ch * k, 0, m - y0 * k, H - foot - y1 * k)];
  const place = k => [one(HG.x - h.cx * k, W - nw * k, 0, m - x0 * k, W - m - x1 * k), one(HG.y - Py * k, H - ch * k, 0, m - y0 * k, H - foot - y1 * k)];
  let k = k0, [x, y] = place(k), hd = [];
  // At most about two letters hidden: count how much of each capital the player covers; if it is too much, find the
  // nearest placement (and, if it must, a slightly closer crop) that brings it down. Desktop layouts stay as measured;
  // a phone's two short lines usually need it.
  if (A && HG.letters?.length) {
    const hidden = (px, py, k) => { let s = 0; for (const [l, t, r, b] of HG.letters) { let n = 0;
      for (let a = 0; a < 3; a++) for (let c = 0; c < 4; c++) { const u = ((l + (a + .5) / 3 * (r - l)) - px) / k * A.s | 0, v = ((t + (c + .5) / 4 * (b - t)) - py) / k * A.s | 0;
        if (u >= 0 && v >= 0 && u < A.w && v < A.h && A.d[v * A.w + u] > 128) n++; }
      s += n / 12; } return s; };
    hd = [hidden(x, y, k)];
    if (isStack() && hd[0] > HIDE) {   // on a computer the photos stay where config.js puts them
      let best = null;
      for (const z of [1, 1.12, 1.25, 1.4]) {
        const kz = k0 * z; if (z > 1 && ((x1 - x0) * kz > W - 2 * m || (y1 - y0) * kz > H - m - foot)) break;   // closer only while face and ball still fit
        const [X0, X1, Y0, Y1] = range(kz);
        for (let cx = X0; cx <= X1 + .1; cx += Math.max(5, (X1 - X0) / 24 || 1)) for (let cy = Y0; cy <= Y1 + .1; cy += Math.max(8, (Y1 - Y0) / 10 || 1)) {
          const hz = hidden(cx, cy, kz), d = Math.hypot((cx + h.cx * kz - HG.x) / W, (cy + Py * kz - HG.y) / H);
          const cost = Math.max(0, hz - HIDE + .1) * 4 + Math.max(0, .6 - hz) + d * 1.5 + (z - 1) * 3;
          if (!best || cost < best[0]) best = [cost, cx, cy, kz];
          if (Y1 - Y0 < 1) break; }
      }
      [, x, y, k] = best; hd.push(hidden(x, y, k));
    }
  }
  const box = { x, y, k, hd }; if (A) heroFit.set(id, box); return box;
}
// the cut-outs' alpha, small, for counting hidden letters
const CUTA = {}, heroFit = new Map(), HIDE = 2.9;   // HIDE: letters' worth of capitals a player may cover (counted by boxes, so partly covered letters add up; the reference layouts measure up to 2.8)
function readAlpha(h, im) {
  const s = .125, w = Math.round(h.size[0] * s), hh = Math.round(h.size[1] * s), c = document.createElement('canvas'); c.width = w; c.height = hh;
  const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(im, 0, 0, w, hh); const d = x.getImageData(0, 0, w, hh).data, a = new Uint8Array(w * hh);
  for (let i = 0; i < a.length; i++) a[i] = d[i * 4 + 3]; CUTA[h.id] = { w, h: hh, s, d: a }; heroFit.clear();
}
const setSrc = (sl, h) => { sl.h = h; for (const im of [sl.img, sl.cut]) { im.style.width = h.size[0] + 'px'; im.style.height = h.size[1] + 'px'; } if (!sl.img.src.endsWith(heroSrc(h))) sl.img.src = heroSrc(h); if (!sl.cut.src.endsWith(cutSrc(h))) sl.cut.src = cutSrc(h);
  sl.img.decode().catch(() => {}); sl.cut.decode().catch(() => {}); };   // decoded now, off the main thread, not when it first shows
setSrc(slots[0], HERO[0]);
let heroAt = 0, heroClock = 0, slide = -1, slideDir = 1, paused = false;
slots[0].img.alt = HERO[0].alt; claimInk(HERO[0], true);
pauseBtn.onclick = () => { paused = !paused; pauseBtn.setAttribute('aria-pressed', paused); pauseBtn.setAttribute('aria-label', paused ? 'Play the photos' : 'Pause the photos'); };
// every photo and cut-out decoded before the first change
// work out every photo's place ahead of time, one per idle moment, so a change of photo never waits for it
const idle = window.requestIdleCallback || (f => setTimeout(f, 30));
const heroWarm = h => idle(() => heroBox(h, null, innerWidth, innerHeight));
// the first photo opens the page; the others follow once it is up
const heroLoaded = new Set(), heroLoad = h => Promise.all([heroSrc(h), cutSrc(h)].map((u, j) => { const im = new Image(); im.src = u; return im.decode().then(() => j && readAlpha(h, im)); })).then(() => heroLoaded.add(h.id)).catch(() => {});
const heroFirst = heroLoad(HERO[0]), pageUp = new Promise(f => document.readyState === 'complete' ? f() : addEventListener('load', f, { once: true }));
// the others one at a time: the next photo loads while the current one is on screen
const heroNext = i => { const h = HERO[i % HERO.length]; return (heroLoaded.has(h.id) ? Promise.resolve() : heroLoad(h)).then(() => { heroWarm(h); if (slide < 0) setSrc(slots[1 - front], h); }); };
let front = 0; Promise.all([heroFirst, pageUp]).then(() => idle(() => heroNext(1)));

/* ---------- still version: reduced motion, or no WebGL2 ---------- */
let lenis = null, gl = null;
function still() {
  root.classList.add('still');
  { const el = $('.ribbon'), g = document.createElement('div'); el.classList.add('rb-still'); g.className = 'rb-grid'; for (const id of RIBBON.slice(0, 9)) { const i = new Image(); i.src = `photos/card/${id}.webp`; i.alt = ''; i.loading = 'lazy'; g.append(i); } $('.rb-stage').prepend(g); }
  // one still photo with its player in front of the heading
  const sl = slots[0]; slots[1].back.remove(); slots[1].front.remove();
  const place = () => { fitType(); const b = heroBox(sl.h, sl.img, innerWidth, innerHeight - barH()), t = `translate(${b.x}px,${b.y}px) scale(${b.k})`; sl.img.style.transform = sl.cut.style.transform = t; };
  Promise.all([sl.img.decode(), sl.cut.decode(), document.fonts.ready, heroFirst]).then(() => { place(); $('.hero').classList.add('up'); }).catch(() => {}); addEventListener('resize', place);
  const grid = (photos, sport) => { const g = document.createElement('div'); g.className = 'grid';
    for (const ph of photos) { const b = document.createElement('button'), i = new Image(); b.type = 'button'; i.loading = 'lazy'; i.src = cardUrl(ph); i.alt = ph.alt; b.append(i); b.onclick = () => open({ ...ph, sport: ph.sport || sport }); g.append(b); }
    return g; };
  const wrap = document.createElement('section'); wrap.className = 'still-work'; wrap.id = 'work';
  for (const s in PHOTOS) { const h = document.createElement('h3'); h.textContent = NAMES[s]; wrap.append(h, grid(PHOTOS[s], s)); } $('.ribbon').after(wrap);
  const ed = new Image(); ed.className = 'ed-still'; ed.src = full(byId[EDIT.id]); ed.alt = byId[EDIT.id].alt + ', the finished edit'; ed.loading = 'lazy'; $('.ed-stage').prepend(ed);
  fitType(); document.fonts.ready.then(fitType); addEventListener('resize', fitType);
}

// The 3D part (three.js, the photos after the hero, the travelling cards) starts with the first touch, scroll, key or mouse move:
// the first screen opens without it. Its files are fetched before that, quietly, so it is there when it is needed.
let ribbon = null, pace = () => {}; const ribbonEl = $('.ribbon');
const signs = ['pointermove', 'pointerdown', 'touchstart', 'wheel', 'keydown', 'scroll'];
const awake = new Promise(go => { const f = () => { signs.forEach(s => removeEventListener(s, f)); go(); }; signs.forEach(s => addEventListener(s, f, { passive: true })); if (location.hash || scrollY > 0) f(); else pageUp.then(() => setTimeout(f, 15000)); });
async function fetchAhead() {
  await Promise.all([pageUp, heroFirst]); if (navigator.connection?.saveData) return;
  const get = u => fetch(u, { priority: 'low' }).then(r => r.arrayBuffer()).catch(() => {});
  await Promise.all(['vendor/three.module.min.js', 'ribbon.js', 'gpu.js', 'cards.js', 'formations.js', 'stream.js'].map(get)); const q = RIBBON.map(id => `photos/card/${id}.webp`); await Promise.all([0, 1, 2].map(async () => { while (q.length) await get(q.shift()); }));
}
const pause = () => new Promise(f => setTimeout(f, 0));   // lets the page answer between two heavy steps

if (matchMedia('(prefers-reduced-motion: reduce)').matches || !window.WebGL2RenderingContext || sessionStorage.getItem('louarte-still')) still(); else { run(); fetchAhead(); }

async function run() {
  /* which photo each card carries in each shape */
  const idx = Object.fromEntries(all.map((p, i) => [p.id, i])), L = {};
  const fill = f => Array.from({ length: MAXP }, (_, i) => f(i));
  // the hero photos first (card 0 is always the one on screen), then the other photos, the three sports in turn
  const heroIds = new Set(HERO.map(h => h.id)), pool = [];
  for (let j = 0; j < 16; j++) for (const s of ['football', 'basketball', 'volleyball']) { const p = PHOTOS[s][j]; if (p && !heroIds.has(p.id)) pool.push(p); }
  const mixed = fill(i => idx[i < HERO.length ? HERO[i].id : pool[(i - HERO.length) % pool.length].id]);
  // behind each of the three cards wait photos of its sport; the first one of each pile is the card you see
  const SP = ['football', 'basketball', 'volleyball'], TOP = ['37', '57', '09']; L.work = fill(i => i < 3 ? idx[TOP[i]] : idx[PHOTOS[SP[i % 3]][Math.floor(i / 3) % PHOTOS[SP[i % 3]].length].id]);
  L.editing = mixed.map((x, i) => i === SEL ? idx[EDIT.id] : x);
  L.about = fill(i => i === SEL ? idx[EDIT.id] : i < N ? mixed[i] : (i * 7 + 3) % all.length);

  await Promise.all([document.fonts.load(`400 100px ${DISPLAY()}`, 'BUILT FOR LOURENÇO'), document.fonts.load(`500 23px ${TEXT()}`)]);
  const V = { W: 1, H: 1, stack: false };   // the viewport, shared with the cards once they are awake

  /* ---------- the editor's interface ---------- */
  const ed = $('.editor'), edWin = $('.ed-win'), edView = $('.ed-view'), edStrip = $('.ed-strip'), modes = $$('.ed-mode'), tools = $$('.tool[data-t]'), info = $('.ed-info');
  const cursor = $('.cursor'), clickEl = $('.click'), crop = $('.crop'), steps = $$('.steps li'), dots = $$('.ed-wheels .dot'), curve = $('.ed-curve .line');
  const SL = [['Exposure', 0, .35, 2, 'ev'], ['Contrast', 0, 22], ['Highlights', 0, -30], ['Shadows', 0, 18], ['Temperature', 0, 6], ['Saturation', 0, 12]];
  $('.ed-sliders').innerHTML = SL.map(s => `<div class="sl"><span>${s[0]}</span><b>0</b><i></i></div>`).join('');
  const slEls = $$('.sl');
  // the histogram is measured from the photo itself, before and after
  const histo = { a: null, b: null }, hc = $('.ed-histo').getContext('2d');
  const readHisto = () => { const im = new Image(); im.src = EDIT.after; im.decode().then(() => {
    const c = document.createElement('canvas'), w = 160, h = Math.round(w * im.naturalHeight / im.naturalWidth); c.width = w; c.height = h; const x = c.getContext('2d'); x.drawImage(im, 0, 0, w, h);
    const d = x.getImageData(0, 0, w, h - Math.round(CONFIG.stamp * w / 1600)).data, B = 48, A = [new Float32Array(B), new Float32Array(B), new Float32Array(B)], Bf = [new Float32Array(B), new Float32Array(B), new Float32Array(B)];
    const bef = (r, g, b) => { const l = .299 * r + .587 * g + .114 * b; const f = [r, g, b].map(v => lerp(l, v, .55)).map(v => (v - .5) * .7 + .5); return [f[0] * .95 * .9 + .035, f[1] * .99 * .9 + .035, f[2] * 1.04 * .9 + .035]; };
    for (let i = 0; i < d.length; i += 4) { const r = d[i] / 255, g = d[i + 1] / 255, b = d[i + 2] / 255; [r, g, b].forEach((v, k) => A[k][Math.min(B - 1, v * B | 0)]++); bef(r, g, b).forEach((v, k) => Bf[k][Math.min(B - 1, clamp(v) * B | 0)]++); }
    histo.a = A; histo.b = Bf; edMemo = '';
  }).catch(() => {}); };
  let histoKey = -1;
  function drawHisto(g) {
    if (!histo.a || Math.abs(g - histoKey) < .004) return; histoKey = g;
    const c = hc.canvas, w = c.width, h = c.height; hc.clearRect(0, 0, w, h); hc.globalCompositeOperation = 'multiply';
    const cols = ['rgba(255,120,110,.6)', 'rgba(110,205,140,.55)', 'rgba(110,160,255,.6)'], B = 48;
    for (let k = 0; k < 3; k++) {
      const v = Array.from({ length: B }, (_, i) => lerp(histo.a[k][i], histo.b[k][i], g)), mx = Math.max(...v) || 1;
      hc.beginPath(); hc.moveTo(0, h); v.forEach((y, i) => hc.lineTo(i / (B - 1) * w, h - Math.sqrt(y / mx) * h * .92)); hc.lineTo(w, h); hc.closePath(); hc.fillStyle = cols[k]; hc.fill();
    }
    hc.globalCompositeOperation = 'source-over';
  }
  let edMemo = "";
  function measureEditor() {
    edMemo = ""; ed.style.transform = 'none'; const v = edView.getBoundingClientRect(), s = edStrip.getBoundingClientRect();
    V.ed = { viewer: { x: v.x, y: v.y, w: v.width, h: v.height }, strip: { x: s.x, y: s.y, w: s.width, h: s.height } }; V.edKey = [v.x, v.y, v.width, v.height].map(Math.round).join();
  }
  let edStage = -1;
  function editor(L, top) {
    const memo = L.toFixed(5) + "|" + top.toFixed(1) + "|" + V.edKey; if (memo === edMemo) return; edMemo = memo;   // nothing moved: leave the DOM alone
    ed.style.transform = `translate3d(0,${top.toFixed(1)}px,0)`; ed.style.visibility = top > innerHeight || top < -innerHeight ? 'hidden' : '';
    const stage = L < PICK.open[1] ? 0 : L < PICK.color[0] - .02 ? 1 : 2;
    if (stage !== edStage) { edStage = stage; modes.forEach((m, i) => m.classList.toggle('on', i === stage)); tools.forEach((t, i) => t.classList.toggle('on', i === stage)); steps.forEach((t, i) => t.classList.toggle('on', i === stage)); }
    const G = edLayout(V), cr = smooth(PICK.crop[0], PICK.crop[0] + .1, L), co = smooth(PICK.color[0], PICK.color[0] + .14, L);
    const marks = PICK.visits.filter(([k, w], j) => w === 'mark' && L > visitAt(j)).length;
    info.textContent = stage === 0 ? (marks ? `${marks} picked of 48` : '48 frames') : stage === 1 ? `${Math.round(lerp(1600, 1412, cr))} × ${Math.round(lerp(1884, 1662, cr))}  ${lerp(-2.6, 0, smooth(.47, .6, L)).toFixed(1)}°` : `Grade ${Math.round(co * 100)}%`;
    // the colour controls
    const W3 = [[-7, 5], [6, -2], [5, -6]]; dots.forEach((d, i) => { d.setAttribute('cx', (30 + W3[i][0] * co).toFixed(2)); d.setAttribute('cy', (30 + W3[i][1] * co).toFixed(2)); });
    curve.setAttribute('d', `M0 100 C ${25 + 4 * co} ${100 - 25 + 12 * co}, ${75 - 4 * co} ${25 - 12 * co}, 100 0`);
    slEls.forEach((el, i) => { const [, a, b, dp] = SL[i], v = lerp(a, b, co); el.children[1].textContent = (v > 0 ? '+' : v < 0 ? '−' : '') + Math.abs(v).toFixed(dp ? 2 : 0); el.children[2].style.setProperty('--v', (50 + v / (dp ? 1 : 100) * 50) + '%'); });
    drawHisto(1 - co);
    // the cursor: through the sheet, a double click on the one, the crop handle, then the lens
    let cx = 0, cy = 0, show = 0, clk = -1;
    if (G) {
      const cell = k => { const c = G.cell(k); return [c.x + c.w * .32, c.y + c.w * .42]; }, B = G.big, bh = B.w * 1.25;
      const pts = [[G.cell(0).x - 60, G.cell(0).y + 140, PICK.t0 - .02], ...PICK.visits.map(([k], j) => [...cell(k), visitAt(j)]), [...cell(SEL), PICK.open[0]],
        [B.x + B.w / 2 - 4, B.y - bh / 2 + 4, PICK.crop[0] + .02], [B.x + B.w / 2 - 30, B.y - bh / 2 + 26, .6], [B.x + B.w * .3, B.y + bh * .38, .66]];
      const lens = lensAt(L), lx = B.x - B.w / 2 + lens[0] * B.w, ly = B.y + bh / 2 - lens[1] * bh;
      pts.push([lx, ly, .7], [lx, ly, .86]);
      if (L < pts[0][2]) [cx, cy] = pts[0]; else if (L >= .86) { [cx, cy] = [lx, ly]; }
      else for (let j = 0; j < pts.length - 1; j++) { const a = pts[j], b = pts[j + 1]; if (L <= b[2]) { const k = ease(smooth(a[2] + (b[2] - a[2]) * .25, b[2], L)); cx = lerp(a[0], b[0], k); cy = lerp(a[1], b[1], k); break; } }
      if (L >= .7) { cx = lx; cy = ly; }
      show = smooth(PICK.t0 - .03, PICK.t0, L) * (1 - smooth(.86, .9, L));
      for (const [, , t] of pts.slice(1, PICK.visits.length + 2)) { const d = (L - t) / .02; if (d > 0 && d < 1) clk = d; }
      // the crop frame and its handles
      const cw = B.w, cht = cw * 1.25; crop.style.transform = `translate3d(${(B.x - cw / 2).toFixed(1)}px,${(B.y - cht / 2 + top).toFixed(1)}px,0)`; crop.style.width = cw + 'px'; crop.style.height = cht + 'px';
      crop.style.opacity = (smooth(PICK.crop[0] - .02, PICK.crop[0] + .02, L) * (1 - smooth(PICK.crop[1], PICK.crop[1] + .03, L))).toFixed(3);
    }
    cursor.style.opacity = show.toFixed(3); cursor.style.transform = `translate3d(${(cx - 4).toFixed(1)}px,${(cy - 2 + top).toFixed(1)}px,0)`;
    clickEl.style.opacity = clk >= 0 ? (1 - clk).toFixed(3) : 0; clickEl.style.transform = `translate3d(${cx.toFixed(1)}px,${(cy + top).toFixed(1)}px,0) scale(${(.4 + clk * .9).toFixed(3)})`;
  }
  // the glass lens in the frame: it travels over the photo, then the colour spreads from it
  function lensAt(L) {
    const k = smooth(PICK.color[0] + .02, .86, L), r = lerp(.17, 1.9, ease(smooth(.86, .95, L)));
    const x = k < .5 ? lerp(.26, .72, ease(k * 2)) : lerp(.72, .5, ease(k * 2 - 1)), y = k < .5 ? lerp(.72, .42, ease(k * 2)) : lerp(.42, .55, ease(k * 2 - 1));
    return [x, y, L > PICK.color[0] ? r * smooth(PICK.color[0], PICK.color[0] + .03, L) : 0];
  }

  /* ---------- the timeline: every section is one or more stops; between stops the cards fly ---------- */
  let brandY = 0, brandH = 1; let W, H, stops = [], maxY = 0, secs = {};
  const sections = $$('[data-scene]');
  function measure() {
    W = root.clientWidth; H = innerHeight; Object.assign(V, { W, H, stack: isStack() }); gl?.size(W, H, isStack()); stops = []; secs = {};
    fitType(); measureEditor(); { const r = $('.brand').getBoundingClientRect(); brandY = r.top; brandH = r.height; }
    for (const el of sections) {
      // data-scene="a,b" or "a*3,b*1": one stop per name, each holding its share (weight) of the section's sticky length
      const top = el.getBoundingClientRect().top + scrollY, h = el.offsetHeight, hold = Math.max(0, h - H), sc = el.dataset.scene.split(',').map(x => x.split('*')), sum = sc.reduce((a, x) => a + (+x[1] || 1), 0);
      secs[el.id] = { top, h }; let at = top;
      sc.forEach(([name, wt], j) => { const seg = hold * (+wt || 1) / sum; stops.push({ name, el, a0: at + (j ? seg * .32 : 0), a1: at + seg }); at += seg; });
    }
    // the cards wait behind Selected work; they pour into the program while the ribbon scrolls away and for a moment after
    V.wk = workCards(ribbonEl); secs.rb = { top: ribbonEl.getBoundingClientRect().top + scrollY, h: ribbonEl.offsetHeight };
    const es = stops.find(s => s.name === 'editing'); stops[0].a1 = es.a0 - H * .82; es.go = es.a0 + H * .35; es.a0 += H * .35;
    // the light ground under Editing and About (the canvas draws on top of it)
    const gr = $('.ground'); gr.style.top = secs.editing.top + 'px'; gr.style.height = secs.about.top + secs.about.h - secs.editing.top + 'px';
    const ain = $('.about-in'); ain.style.transform = ''; secs.abOver = isStack() ? Math.max(0, ain.offsetHeight - ain.parentElement.clientHeight + 24) : 0; secs.abStop = stops.find(s => s.name === 'about');
    maxY = document.documentElement.scrollHeight - H; if (heroLoaded.has(HERO[heroAt].id)) heroWarm(HERO[(heroAt + 1) % HERO.length]);
  }
  function stateAt(y) {
    for (let k = 0; k < stops.length; k++) {
      const s = stops[k], n = stops[k + 1];
      if (y < s.a1 || !n) return { k, a: s.name, b: s.name, p: 0, La: s.a1 > s.a0 ? clamp((y - s.a0) / (s.a1 - s.a0)) : 0, Lb: 0 };
      if (y < n.a0) return { k, a: s.name, b: n.name, p: clamp((y - s.a1) / (n.a0 - s.a1)), La: 1, Lb: 0 };
    }
  }
  // where a sticky stage is in the viewport
  const stageTop = (id, y) => { const s = secs[id]; return s.top - y > 0 ? s.top - y : Math.min(0, s.top + s.h - H - y); };
  lenis = new Lenis({ lerp: .11, wheelMultiplier: .9, touchMultiplier: 1, syncTouch: false, autoRaf: false });
  const target = id => {
    if (!id || id === 'top') return 0; if (id === 'contact') return maxY;
    if (id === 'work') return secs.rb.top + secs.rb.h - H * 1.04;   // Selected work: the end of the ribbon
    const el = document.getElementById(id); if (!el) return null; const s = stops.find(s => s.el === el), a0 = s && (s.go ?? s.a0); return s ? a0 + (s.a1 - a0) * .02 : el.offsetTop;
  };
  // press Pick, Crop or Color (in the list or in the program): the page travels to that moment of the edit
  const stepAt = [.16, .61, .975], toStep = i => { const s = stops.find(x => x.name === 'editing'), y = s.a0 + (s.a1 - s.a0) * stepAt[i]; lenis.scrollTo(y, { duration: clamp(Math.abs(y - scrollY) / H * 1.1, .9, 2), easing: ease, force: true }); };
  const edStageEl = $('.ed-stage'), modeAt = e => modes.findIndex(m => { const r = m.getBoundingClientRect(); return e.clientX > r.left && e.clientX < r.right && e.clientY > r.top - 4 && e.clientY < r.bottom + 4; });
  edStageEl.addEventListener('click', e => { const li = e.target.closest('.steps li'), i = li ? steps.indexOf(li) : modeAt(e); if (i >= 0) toStep(i); });
  edStageEl.addEventListener('pointermove', e => { edStageEl.style.cursor = e.target.closest('.steps li') || modeAt(e) >= 0 ? 'pointer' : ''; });
  const goto = (id, now) => { const y = target(id); if (y === null) return; lenis.scrollTo(y, now ? { immediate: true, force: true } : { duration: clamp(Math.abs(y - scrollY) / H * .45, 1.2, 3.4), easing: ease, force: true }); };
  document.addEventListener('click', e => { const a = e.target.closest('a[href^="#"]'); if (!a) return; e.preventDefault(); goto(a.hash.slice(1)); history.replaceState(null, '', a.hash); });
  // the three cards open their sport
  for (const t of $$('.rb-tag, .rb-sports button')) t.addEventListener('click', () => gallery(t.dataset.sport));

  // the footer is under the page: reaching it with the keyboard lifts the page
  $('.foot').addEventListener('focusin', e => { if (e.target.matches(':focus-visible')) goto('contact'); });

  /* nav: the section you are in */
  const navLinks = $$('.pill a'), owner = { work: null, editing: 'editing', about: 'about' };
  let navOn = null;
  const setNav = id => { if (id === navOn) return; navOn = id; for (const l of navLinks) l.hash === '#' + id ? l.setAttribute('aria-current', 'true') : l.removeAttribute('aria-current'); };

  /* hero: the photos slide sideways under a still heading, the players passing in front of it; then the ribbon comes up over it */
  const aboutIn = $('.about-in');
  let heroOff = false;
  const slideEase = q => q < .5 ? 4 * q * q * q : 1 - Math.pow(-2 * q + 2, 3) / 2;   // smooth start and end
  // one slot: photo and cut-out get the same transform, so the player sits exactly on himself
  function placeSlot(sl, W, H, sx = 0) {
    const { x, y, k } = heroBox(sl.h, sl.img, W, H);
    const t = `translate3d(${x.toFixed(1)}px,${y.toFixed(1)}px,0) scale(${k.toFixed(5)})`; sl.img.style.transform = sl.cut.style.transform = t;
    sl.back.style.transform = sl.front.style.transform = sx ? `translate3d(${sx.toFixed(1)}px,0,0)` : '';
  }
  const show = (sl, on, z) => { sl.back.style.visibility = sl.front.style.visibility = on ? 'visible' : 'hidden'; sl.back.style.zIndex = sl.front.style.zIndex = z; };
  // test hook (screenshots): hold photo i, or a change from it at fraction q in direction dir
  let heroHold = false;
  const heroTest = (i, q = -1, dir = 1) => {
    heroHold = true; heroAt = i; heroClock = 0; slideDir = dir; const cur = slots[front], nxt = slots[1 - front];
    setSrc(cur, HERO[i]); claimInk(q >= 0 ? HERO[(i + 1) % HERO.length] : HERO[i], true); show(cur, true, 1); cur.front.style.clipPath = '';
    if (q >= 0) { setSrc(nxt, HERO[(i + 1) % HERO.length]); show(nxt, true, 2); slide = q * .9999; } else { show(nxt, false, 1); slide = -1; }
    return Promise.all([cur.img, cur.cut, nxt.img, nxt.cut].map(im => im.decode().catch(() => {})));
  };
  function hero(dt, active) {
    if (heroHold) dt = 0;
    const W = innerWidth, H = innerHeight - barH();
    const running = active && !paused && !box.open && !gal.open && document.visibilityState === 'visible';
    if (running || slide >= 0) heroClock += dt * 1000;
    const cur = slots[front], nxt = slots[1 - front];
    if (slide < 0 && heroClock >= CONFIG.heroEvery && running && heroLoaded.has(HERO[(heroAt + 1) % HERO.length].id)) {
      slide = 0; setSrc(nxt, HERO[(heroAt + 1) % HERO.length]); nxt.img.alt = nxt.h.alt; cur.img.alt = ''; claimInk(nxt.h);
      show(nxt, true, 2); show(cur, true, 1);
    }
    if (slide >= 0) {
      // the new photo slides in over the old one, which moves the same way a little slower: depth, and never a gap between them
      slide += dt * 1000 / CONFIG.heroSlide; const q = clamp(slide), s = slideEase(q), xin = -slideDir * W * (1 - s), xout = slideDir * W * s * .72;
      placeSlot(nxt, W, H, xin); placeSlot(cur, W, H, xout);
      // the old player is cut where the new photo already covers his photo
      const hide = (W * s * .28).toFixed(1); cur.front.style.clipPath = slideDir > 0 ? `inset(0 0 0 ${hide}px)` : `inset(0 ${hide}px 0 0)`;
      if (q >= 1) {
        show(cur, false, 1); cur.front.style.clipPath = ''; placeSlot(nxt, W, H); front = 1 - front; heroAt = (heroAt + 1) % HERO.length;
        heroClock = 0; slide = -1; slideDir = -slideDir; heroNext(heroAt + 1);
      }
    } else placeSlot(cur, W, H);
    ring.style.strokeDashoffset = (1 - clamp(heroClock / CONFIG.heroEvery)).toFixed(4);
  }

  /* ---------- one loop ---------- */
  let state = null, prev = 0, clock = 0, flow = 0, boost = 0, over = null, glOn = null, ctaLight = false, brandCut = -1, lastY = 0, up = 0, pillOn = false; const pill = $('.pill'), bLight = $('.b-light'), bDark = $('.b-dark'); const cta = $('.cta');
  function tick(ms) {
    requestAnimationFrame(tick); lenis.raf(ms); const gap = ms - prev, dt = Math.min(.05, gap / 1000 || .016); prev = ms; clock += dt;
    const y = clamp(lenis.scroll ?? scrollY, 0, maxY), st = stateAt(y); state = st;
    // the flow clock: everything moves by time; scrolling adds at most half as much again, building up and fading gently
    boost += (clamp(Math.abs(lenis.velocity) / 30) - boost) * (1 - Math.exp(-dt * 2.2));
    flow += dt * (1 + .5 * boost);
    if (gl) gl.vel += (clamp(lenis.velocity / 60, -1, 1) - gl.vel) * .12;

    // hero: runs while any of it is on screen; the ribbon then comes up over it
    const heroVis = y < secs.top.h;
    if (heroVis || !heroOff) { heroPhoto.style.opacity = heroFront.style.opacity = heroVis ? '' : 0; heroOff = !heroVis; hero(dt, heroVis); }
    const rbTop = secs.rb.top - y, rbBottom = rbTop + secs.rb.h, rbOn = rbTop < H && rbBottom >= H;   // the ribbon comes in or fills the screen
    // the logo: two copies, cut exactly where the white page passes under it. The bar: away on the way down, back on the way up
    const cut = clamp((rbTop - brandY) / brandH); if (cut !== brandCut) { brandCut = cut; bDark.style.clipPath = `inset(${(cut * 100).toFixed(1)}% 0 0 0)`; bLight.style.clipPath = `inset(0 0 ${((1 - cut) * 100).toFixed(1)}% 0)`; }
    const dy = y - lastY; lastY = y; up = dy < 0 ? Math.min(0, up) + dy : dy > 0 ? Math.max(0, up) + dy : up; const want = y < H * .9 ? false : up < -24 ? true : up > 8 ? false : pillOn; if (want !== pillOn) { pillOn = want; pill.classList.toggle('on', want); }
    const lifted = y - (secs.about.top + secs.about.h - H);   // px of footer showing
    if (lifted > H * (isStack() ? .7 : .74) !== ctaLight) { ctaLight = !ctaLight; cta.classList.toggle('light', ctaLight); }
    setNav(lifted > 40 ? 'contact' : rbOn ? (rbBottom < H * 2.2 ? 'work' : null) : owner[st.p > .5 ? st.b : st.a] || null);

    // sticky stages that the canvas follows
    V.rbY = Math.min(0, rbBottom - H); const edTop = stageTop('editing', y);
    V.edY = edTop; V.abY = stageTop('about', y);
    if (secs.abOver) { const A = secs.abStop, k = smooth(.05, .9, clamp((y - A.a0) / (A.a1 - A.a0))); aboutIn.style.transform = `translate3d(0,${(-secs.abOver * k).toFixed(1)}px,0)`; }
    // while the photos pour out of the three cards they fly above the page; otherwise the page's own layers are on top
    const ov = st.a === 'work' && st.p > 0; if (ov !== over) { over = ov; $('#gl').style.zIndex = ov ? 3 : ''; }
    st.wave = st.a === 'about' ? 1.5 * smooth(ABOUT.wave[0], ABOUT.wave[1], st.La) : 0;

    // editing
    if (st.a === 'editing' || st.b === 'editing') {
      const L = st.a === 'editing' ? (st.p > 0 ? 1 : st.La) : 0; editor(L, edTop);
      const lens = lensAt(L);
      st.edit = { rot: -.045 * (1 - smooth(.47, .6, L)), zoom: 1 + .13 * smooth(.5, .63, L), grade: L < .5 ? 1 : 1 - smooth(.86, .95, L), lens };
    } else if (ed.style.visibility !== 'hidden') ed.style.visibility = 'hidden';
    if (box.open || gal.open) return;
    const rbDrawn = ribbon?.frame(rbTop, dt);
    // the site's cards are only on screen once the ribbon starts to leave; until then their canvas is not even there
    const on = !!gl?.ready && rbBottom < H; if (on !== glOn) { glOn = on; $('#gl').style.visibility = on ? '' : 'hidden'; }
    pace(gap, on || rbDrawn);
    if (!on) return;
    gl.frame(st, flow, dt, L);

  }
  measure(); addEventListener('resize', measure); new ResizeObserver(() => measure()).observe(document.body);
  if (location.hash) goto(location.hash.slice(1), true);
  window.__lou = { heroTest, heroFit, stops: () => stops, goto: y => lenis.scrollTo(y, { immediate: true, force: true }), state: () => state, get gl() { return gl; }, V, secs: () => secs };
  requestAnimationFrame(ms => { prev = ms; tick(ms); });
  heroFirst.then(() => { heroFit.clear(); requestAnimationFrame(() => $('.hero').classList.add('up')); });   // the photo and the colours come in behind the heading

  await awake;
  const fail = e => { console.error(e); sessionStorage.setItem('louarte-still', '1'); location.reload(); };   // no 3D on this device: the still version
  try {
    const [{ mountRibbon }, { Cards }, gpu] = await Promise.all([import('./ribbon.js'), import('./cards.js'), import('./gpu.js')]); pace = gpu.pace; await pause();
    ribbon = await mountRibbon(ribbonEl, { photos: RIBBON.map(id => `photos/card/${id}.webp`) }); $('.rb-gl').classList.add('up'); await pause();
    const g = new Cards($('#gl'), { small, shared: V }); await pause(); g.size(W, H, isStack()); await g.load(all, cardUrl, undefined, { stamp: CONFIG.stamp, edit: EDIT });
    gl = g; measure(); gl.ready = true; readHisto();
  } catch (e) { fail(e); }
}
