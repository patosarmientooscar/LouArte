import { CONFIG, PHOTOS, HERO, EDIT } from './config.js';
import { Cards } from './cards.js';
import { N, MAXP, SEL, PICK, visitAt, edLayout, heroCard, heroForm, clamp, smooth, ease, photoHalf } from './formations.js';

const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const root = document.documentElement;
const all = Object.entries(PHOTOS).flatMap(([sport, l]) => l.map(p => ({ ...p, sport })));
const byId = Object.fromEntries(all.map(p => [p.id, p]));
const small = Math.min(innerWidth, innerHeight) < 600;
const full = p => CONFIG.hd ? `photos/full/${p.id}.jpg` : `photos/${p.id}.webp`;
const cardUrl = p => CONFIG.hd ? `photos/card/${p.id}.webp` : `photos/${p.id}.webp`;
const lerp = (a, b, k) => a + (b - a) * k;
const barH = () => innerWidth <= 820 ? 64 : 84;
const isStack = () => innerWidth <= 820;
// the two families, read from style.css (--display, --text) so the heading font changes in one place
const DISPLAY = () => getComputedStyle(root).getPropertyValue('--display').trim(), TEXT = () => getComputedStyle(root).getPropertyValue('--text').trim();
const soft = x => (1 - Math.cos(Math.PI * clamp(x))) / 2;   // very soft in and out, no overshoot

/* ---------- contact: other ways to reach him, and the form ---------- */
$('.year').textContent = new Date().getFullYear();
for (const [label, href, text] of [['Email', CONFIG.email && 'mailto:' + CONFIG.email, CONFIG.email], ['Instagram', CONFIG.instagram, '@bylouarte'], ['TikTok', CONFIG.tiktok, '@bylouarte'], ['Every photo', CONFIG.gallery, 'The full gallery']].filter(l => l[1])) {
  const li = document.createElement('li'), s = document.createElement('span'), a = document.createElement('a');
  s.textContent = label; a.href = href; a.textContent = text; if (!href.startsWith('mailto')) { a.target = '_blank'; a.rel = 'noopener'; }
  li.append(s, a); $('.reach-list').append(li);
}
const form = $('.form'), status = $('.status');
const CHECK = {
  name: v => v.trim() ? '' : 'Tell Lourenço your name.',
  email: v => !v.trim() ? 'Add your email so he can reply.' : /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v.trim()) ? '' : 'That email looks incomplete. Check the @ and the ending, like name@mail.com.',
  sport: v => v ? '' : 'Choose the sport.',
  date: v => { if (!v) return 'Add the date of the game.'; const d = new Date(v + 'T23:59'); return d < new Date() ? 'That date has passed. Pick the date of the next game.' : ''; },
  message: v => v.trim().length >= 4 ? '' : 'Add a few words about the game: where it is and what you need.',
};
const errId = { name: 'e-name', email: 'e-email', sport: 'e-sport', date: 'e-date', message: 'e-msg' };
let tried = false;
function check(el) {
  const msg = CHECK[el.name](el.value), err = document.getElementById(errId[el.name]);
  err.textContent = msg; el.setAttribute('aria-invalid', msg ? 'true' : 'false');
  if (msg) el.setAttribute('aria-describedby', errId[el.name]); else el.removeAttribute('aria-describedby');
  return !msg;
}
for (const el of form.elements) if (CHECK[el.name]) { el.addEventListener('blur', () => tried && check(el)); el.addEventListener('input', () => tried && el.getAttribute('aria-invalid') === 'true' && check(el)); }
form.addEventListener('submit', async e => {
  e.preventDefault(); tried = true; status.textContent = '';
  const fields = [...form.elements].filter(el => CHECK[el.name]), bad = fields.filter(el => !check(el));
  if (bad.length) { bad[0].focus(); status.textContent = bad.length === 1 ? 'One field needs a look.' : `${bad.length} fields need a look.`; return; }
  const d = Object.fromEntries(fields.map(el => [el.name, el.value.trim()]));
  const mail = () => {
    const body = `Hi Lourenço,\n\n${d.message}\n\nSport: ${d.sport}\nDate of the game: ${d.date}\n\n${d.name}\n${d.email}`;
    location.href = `mailto:${CONFIG.email}?subject=${encodeURIComponent(`${d.sport} game on ${d.date}`)}&body=${encodeURIComponent(body)}`;
  };
  if (!CONFIG.formService) { mail(); status.textContent = 'Your email app should open with everything filled in. Press send there to reach Lourenço.'; return; }
  const btn = $('.btn-send'); btn.disabled = true; status.textContent = 'Sending…';
  try {
    const r = await fetch(CONFIG.formService, { method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'application/json' }, body: JSON.stringify(d) });
    if (!r.ok) throw new Error(r.status);
    status.textContent = 'Sent. Lourenço will reply to ' + d.email + '.'; form.reset(); tried = false;
  } catch {
    status.innerHTML = ''; status.append('That did not go through, so nothing was sent. ');
    const a = document.createElement('a'); a.href = '#'; a.textContent = 'Open it in your email app instead'; a.onclick = ev => { ev.preventDefault(); mail(); }; status.append(a, '.');
  } finally { btn.disabled = false; }
});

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

/* ---------- menu (phone): a full white panel ---------- */
const mb = $('.menu-btn'), panel = $('#menu');
function menu(v) {
  mb.setAttribute('aria-expanded', v); mb.textContent = v ? 'Close' : 'Menu';
  if (v) { panel.hidden = false; requestAnimationFrame(() => panel.classList.add('open')); $('a', panel).focus({ preventScroll: true }); }
  else { panel.classList.remove('open'); setTimeout(() => { if (mb.getAttribute('aria-expanded') === 'false') panel.hidden = true; }, 320); }
}
mb.onclick = () => menu(mb.getAttribute('aria-expanded') !== 'true');
addEventListener('keydown', e => { if (e.key === 'Escape' && mb.getAttribute('aria-expanded') === 'true') { menu(false); mb.focus(); } });

/* ---------- type that fills its space ---------- */
const probe = (el, size) => { el.style.fontSize = size + 'px'; return [el.scrollWidth, el.offsetHeight]; };
function fitType() {
  const W = root.clientWidth, H = innerHeight, pad = parseFloat(getComputedStyle($('.hero-foot')).left), st = isStack();
  // "Built for the moment": one line between the margins; on a phone two lines, the longer one as wide as the screen allows
  const cl = $('.hero-claim'), wf = $('.w-for'), wt = $('.w-the'); cl.style.transform = 'none'; cl.style.fontSize = '100px';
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
    const r = cr.getBoundingClientRect(); HG.letters.push([r.left, r.top + fa - capH - bh, r.right, r.top + fa - bh]); } }
  HG.key = W + 'x' + H + ':' + fs.toFixed(1); heroFit.clear();
  // his name on three lines, filling the white half without pushing the text out
  const ah = $('.about-h'), ain = ah.parentElement; let lo = 24, hi = 240;
  for (let k = 0; k < 14; k++) { const m = (lo + hi) / 2; ah.style.fontSize = m + 'px'; const ok = ah.scrollWidth <= ain.clientWidth + 1 && (st || ain.scrollHeight <= ain.clientHeight + 1); /* a phone scrolls the text instead */ if (ok) lo = m; else hi = m; }
  ah.style.fontSize = lo + 'px';
  // the contact heading: very big, two lines
  const ch = $('.contact-h'); lo = 30; hi = 300;
  for (let k = 0; k < 14; k++) { const m = (lo + hi) / 2; ch.style.fontSize = m + 'px'; if (Math.max(...[...ch.children].map(c => c.offsetWidth)) <= W - 2 * pad + 1) lo = m; else hi = m; }
  ch.style.fontSize = lo + 'px';
  // the editing cards: each word fills its card from edge to edge
  for (const h of $$('.steps h3')) {
    const li = h.parentElement, cs = getComputedStyle(li), inner = li.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight), r = document.createRange();
    h.style.fontSize = '100px'; r.selectNodeContents(h); h.style.fontSize = Math.min(100 * inner / r.getBoundingClientRect().width, li.clientHeight * .42) + 'px';
  }
}

/* ---------- hero: photo, heading, the player in front ---------- */
// Two slots; each has the photo (behind the heading) and its cut-out (in front of it), always with the same transform
const HG = { x: 0, y: 0 };   // the gap between "for" and "the", and the heading's centre (px, area below the bar)
const slots = [0, 1].map(j => ({ back: $$('.hero-back .slide')[j], front: $$('.hero-front .slide')[j], img: $$('.hero-img')[j], cut: $$('.hero-cut')[j], h: HERO[j] }));
const heroPhoto = $('.hero-back'), heroFront = $('.hero-front'), pauseBtn = $('.hero-pause'), ring = $('.ring'), claimEl = $('.hero-claim');
const heroSrc = h => CONFIG.hd ? `photos/full/${h.id}.jpg` : `photos/${h.id}.webp`, cutSrc = h => `photos/front/front-${h.id}.webp`;
const stampOf = im => CONFIG.hd ? CONFIG.stamp * im.naturalWidth / 1600 : 0;
// cover a W x H box with the photo (gallery stamp pushed out below), keeping focus point f (percent) in frame
function cover(im, W, H, f, zoom = 1) {
  const w = im.naturalWidth, h = im.naturalHeight - stampOf(im), k = Math.max(W / w, H / h) * zoom;
  return { x: (W - w * k) * f[0] / 100, y: (H - h * k) * f[1] / 100, k };
}
// Where a hero photo sits on a W x H area: the values in HERO are for 1440 x 816; the player keeps his size next to the
// heading and stands in its gap; the photo always covers the area, the stamp stays below it, face and ball stay in view
function heroBox(h, im, W, H) {
  const id = h.id + '|' + W + 'x' + H + '|' + HG.key, memo = heroFit.get(id); if (memo) return memo;
  const A = CUTA[h.id], nw = A ? A.nw : im.naturalWidth || 1600, ch = (A ? A.nh : im.naturalHeight || 900) - (CONFIG.hd ? CONFIG.stamp * nw / 1600 : 0), kr = h.w / nw;   // sizes from the preloaded cut-out: same pixels as the photo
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
      for (let a = 0; a < 4; a++) for (let c = 0; c < 5; c++) { const u = ((l + (a + .5) / 4 * (r - l)) - px) / k * A.s | 0, v = ((t + (c + .5) / 5 * (b - t)) - py) / k * A.s | 0;
        if (u >= 0 && v >= 0 && u < A.w && v < A.h && A.d[v * A.w + u] > 128) n++; }
      s += n / 20; } return s; };
    hd = [hidden(x, y, k)];
    if (hd[0] > HIDE) {
      let best = null;
      for (const z of [1, 1.12, 1.25, 1.4]) {
        const kz = k0 * z; if (z > 1 && ((x1 - x0) * kz > W - 2 * m || (y1 - y0) * kz > H - m - foot)) break;   // closer only while face and ball still fit
        const [X0, X1, Y0, Y1] = range(kz);
        for (let cx = X0; cx <= X1 + .1; cx += Math.max(3, (X1 - X0) / 40 || 1)) for (let cy = Y0; cy <= Y1 + .1; cy += Math.max(4, (Y1 - Y0) / 20 || 1)) {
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
  const s = .125, w = Math.round(im.naturalWidth * s), hh = Math.round(im.naturalHeight * s), c = document.createElement('canvas'); c.width = w; c.height = hh;
  const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(im, 0, 0, w, hh); const d = x.getImageData(0, 0, w, hh).data, a = new Uint8Array(w * hh);
  for (let i = 0; i < a.length; i++) a[i] = d[i * 4 + 3]; CUTA[h.id] = { w, h: hh, s, d: a, nw: im.naturalWidth, nh: im.naturalHeight }; heroFit.clear();
}
const setSrc = (sl, h) => { sl.h = h; if (!sl.img.src.endsWith(heroSrc(h))) sl.img.src = heroSrc(h); if (!sl.cut.src.endsWith(cutSrc(h))) sl.cut.src = cutSrc(h);
  sl.img.style.filter = sl.cut.style.filter = `brightness(${1 - h.dark})`;   // the same darkening on photo and player: no outline
  sl.img.decode().catch(() => {}); sl.cut.decode().catch(() => {}); };   // decoded now, off the main thread, not when it first shows
slots.forEach((sl, j) => setSrc(sl, HERO[j]));
let heroAt = 0, heroClock = 0, slide = -1, slideDir = 1, paused = false;
slots[0].img.alt = byId[HERO[0].id].alt;
pauseBtn.onclick = () => { paused = !paused; pauseBtn.setAttribute('aria-pressed', paused); pauseBtn.setAttribute('aria-label', paused ? 'Play the photos' : 'Pause the photos'); };
// every photo and cut-out decoded before the first change
// work out every photo's place ahead of time, one per idle moment, so a change of photo never waits for it
const idle = window.requestIdleCallback || (f => setTimeout(f, 30));
function warmHero() { const W = innerWidth, H = innerHeight - barH(); HERO.forEach((h, i) => idle(() => heroBox(h, slots[0].img, W, H))); }
const heroReady = Promise.all(HERO.flatMap(h => [heroSrc(h), cutSrc(h)].map((u, j) => { const im = new Image(); im.src = u; return im.decode().then(() => j && readAlpha(h, im)).catch(() => {}); })));

/* ---------- still version: reduced motion, or no WebGL2 ---------- */
let lenis = null, gl = null;
function still() {
  root.classList.add('still');
  // one still photo with its player in front of the heading
  const sl = slots[0]; slots[1].back.remove(); slots[1].front.remove();
  const place = () => { fitType(); const b = heroBox(sl.h, sl.img, innerWidth, innerHeight - barH()), t = `translate(${b.x}px,${b.y}px) scale(${b.k})`; sl.img.style.transform = sl.cut.style.transform = t; };
  Promise.all([sl.img.decode(), sl.cut.decode(), document.fonts.ready, heroReady]).then(place).catch(() => {}); addEventListener('resize', place);
  const grid = (photos, sport) => { const g = document.createElement('div'); g.className = 'grid';
    for (const ph of photos) { const b = document.createElement('button'), i = new Image(); b.type = 'button'; i.loading = 'lazy'; i.src = cardUrl(ph); i.alt = ph.alt; b.append(i); b.onclick = () => open({ ...ph, sport: ph.sport || sport }); g.append(b); }
    return g; };
  $('.how .stage').append(grid(all.filter((_, i) => i % 4 === 0)));
  for (const li of $$('.sports li')) { const s = li.dataset.sport; li.append(grid(PHOTOS[s], s)); $('.sport-name', li).onclick = null; }
  const ed = new Image(); ed.className = 'ed-still'; ed.src = full(byId[EDIT.id]); ed.alt = byId[EDIT.id].alt + ', the finished edit'; ed.loading = 'lazy'; $('.ed-stage').prepend(ed);
  fitType(); document.fonts.ready.then(fitType); addEventListener('resize', fitType); $('.load').remove();
}

if (!matchMedia('(prefers-reduced-motion: reduce)').matches) { try { gl = new Cards($('#gl'), { small }); } catch { gl = null; } }
if (gl) run(); else still();

async function run() {
  /* which photo each card carries in each shape */
  const idx = Object.fromEntries(all.map((p, i) => [p.id, i])), L = {};
  const fill = f => Array.from({ length: MAXP }, (_, i) => f(i));
  for (const s of ['football', 'basketball', 'volleyball']) { const l = PHOTOS[s].map(p => idx[p.id]); L[s] = fill(i => l[(i + Math.floor(i / l.length) * 5) % l.length]); }
  // the hero photos first (card 0 is always the one on screen), then the other photos, the three sports in turn
  const heroIds = new Set(HERO.map(h => h.id)), pool = [];
  for (let j = 0; j < 16; j++) for (const s of ['football', 'basketball', 'volleyball']) { const p = PHOTOS[s][j]; if (p && !heroIds.has(p.id)) pool.push(p); }
  const mixed = fill(i => idx[i < HERO.length ? HERO[i].id : pool[(i - HERO.length) % pool.length].id]);
  L.hero = mixed; L.wall = mixed; L.deck = mixed; L.contact = mixed;
  L.editing = mixed.map((x, i) => i === SEL ? idx[EDIT.id] : x);
  L.about = fill(i => i === SEL ? idx[EDIT.id] : i < N ? mixed[i] : (i * 7 + 3) % all.length);
  const heroLayers = () => { for (let k = 0; k < HERO.length; k++) L.hero[k] = idx[HERO[(heroAt + k) % HERO.length].id]; };
  heroLayers();

  const bar = $('.load'); let got = 0; const tick0 = () => bar.style.setProperty('--p', Math.min(100, got * 100) + '%');
  await Promise.all([document.fonts.load(`400 100px ${DISPLAY()}`, 'BUILT FOR LOURENÇO'), document.fonts.load(`500 23px ${TEXT()}`), document.fonts.load(`600 23px ${TEXT()}`), slots[0].img.decode().catch(() => {}),
    gl.load(all, cardUrl, p => { got = p * .9; tick0(); }, { stamp: CONFIG.stamp, edit: EDIT })]);
  got = 1; tick0();
  const V = gl.V;

  /* ---------- the giant sport names: each one sized to fill the half; the active one grows, the others shrink ---------- */
  const names = $$('.sport-name'), linesP = $$('.sport-line'), sports = ['football', 'basketball', 'volleyball'];
  let NM = null;
  function sizeNames(W, H) {
    const st = isStack(), pad = parseFloat(getComputedStyle(names[0]).left), pw = st ? W : W / 2, inner = pw - 2 * pad, font = DISPLAY();
    const F = names.map(el => { el.style.transform = 'none'; el.style.fontSize = '100px'; return 100 * inner / el.getBoundingClientRect().width; });
    names.forEach((el, i) => { el.style.fontSize = F[i].toFixed(2) + 'px'; });
    const small = st ? 30 : 46, nh = F.map(f => f * .86), lh = linesP.map(p => p.offsetHeight);
    const top = st ? H * .52 : 0, area = st ? H * .48 : H, areaTop = st ? 0 : barH();
    // the knock-out of the letters from the paint, drawn like the page draws them
    const cv = gl.paint.textCanvas, dpr = Math.min(devicePixelRatio || 1, 1.5), cx = cv.getContext('2d');
    cv.width = Math.round(pw * dpr); cv.height = Math.round(area * dpr);
    const draw = F.map((f, i) => { cx.font = `400 ${f}px ${font}`; const t = names[i].textContent.toUpperCase();
      const mt = cx.measureText(t), dom = names[i].getBoundingClientRect().width; return { t, font: cx.font, sx: dom / mt.width, base: (nh[i] - (mt.fontBoundingBoxAscent + mt.fontBoundingBoxDescent)) / 2 + mt.fontBoundingBoxAscent }; });
    const sent = linesP.map(p => { // each line of the sentence: its words, where it starts, its baseline
      const cs = getComputedStyle(p), font = `${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`, pr = p.getBoundingClientRect(), tn = p.firstChild, rows = [];
      cx.font = font; const mt = cx.measureText('Hg'), lhp = parseFloat(cs.lineHeight) || parseFloat(cs.fontSize) * 1.4, rg = document.createRange(), re = /\S+/g; let mm;
      while (tn && (mm = re.exec(tn.data))) { rg.setStart(tn, mm.index); rg.setEnd(tn, mm.index + mm[0].length); const r = rg.getBoundingClientRect(), y = Math.round(r.top - pr.top);
        let row = rows.find(q => Math.abs(q.y - y) < 4); if (!row) rows.push(row = { y, x: r.left - pr.left, w: [] }); row.w.push(mm[0]); }
      return { font, rows: rows.map(q => ({ t: q.w.join(' '), x: q.x, b: q.y + (lhp - (mt.fontBoundingBoxAscent + mt.fontBoundingBoxDescent)) / 2 + mt.fontBoundingBoxAscent })) };
    });
    NM = { F, small, nh, lh, pad, pw, area, areaTop, top, dpr, draw, sent, key: '' };
  }
  // w: how much each name is the active one (0..1); returns the giant name's centre (panel px)
  function layoutNames(w) {
    const { F, small, nh, lh, area, areaTop } = NM, gap = 16, sc = w.map((x, i) => lerp(small / F[i], 1, ease(x)));
    const hs = sc.map((s, i) => nh[i] * s + (lh[i] + 18) * ease(w[i]));
    const total = hs.reduce((a, b) => a + b, 0) + gap * 2;
    let y = areaTop + (area - areaTop - total) / 2, centre = 0, ys = [];
    for (let i = 0; i < 3; i++) {
      ys.push(y); names[i].style.transform = `translate3d(0,${y.toFixed(1)}px,0) scale(${sc[i].toFixed(4)})`;
      const o = ease(clamp(w[i] * 1.6 - .6)); linesP[i].style.transform = `translate3d(0,${(y + nh[i] * sc[i] + 18).toFixed(1)}px,0)`; linesP[i].style.opacity = o.toFixed(3); linesP[i].style.visibility = o < .01 ? 'hidden' : '';
      centre += (y + nh[i] * sc[i] * .56) * w[i]; y += hs[i] + gap;
    }
    const key = sc.map(s => s.toFixed(3)).join() + ys.map(v => v.toFixed(0)).join();
    if (key !== NM.key) { // redraw the letters cut out of the paint (6px of black around them)
      NM.key = key; const cv = gl.paint.textCanvas, cx = cv.getContext('2d'), d = NM.dpr;
      cx.setTransform(1, 0, 0, 1, 0, 0); cx.clearRect(0, 0, cv.width, cv.height); cx.fillStyle = cx.strokeStyle = '#fff'; cx.lineJoin = 'round';
      for (let i = 0; i < 3; i++) { const D = NM.draw[i]; cx.setTransform(d * sc[i] * D.sx, 0, 0, d * sc[i], d * NM.pad, d * ys[i]); cx.font = D.font; cx.lineWidth = 12 / sc[i];
        cx.strokeText(D.t, 0, D.base); cx.fillText(D.t, 0, D.base); }
      // the sentence sits on black too
      for (let i = 0; i < 3; i++) { if (w[i] < .7) continue; const S = NM.sent[i]; cx.setTransform(d, 0, 0, d, d * NM.pad, d * (ys[i] + nh[i] * sc[i] + 18)); cx.font = S.font; cx.lineWidth = 14;
        for (const r of S.rows) { cx.strokeText(r.t, r.x, r.b); cx.fillText(r.t, r.x, r.b); } }
      gl.paint.text.needsUpdate = true;
    }
    return centre;
  }
  // paint strokes: sharp zigzags across the black half, each sport its own; x across 0..1, y around the giant name
  const PAINT = {
    football: { c1: '#0a5bd3', c2: '#ffffff', pts: [[-.06, .1], [.5, -.13], [.22, .02], [.8, -.16], [.6, -.04], [1.1, -.2]] },
    basketball: { c1: '#f2601d', c2: '#a8380a', pts: [[-.06, -.17], [.44, .05], [.3, -.12], [.78, .08], [.66, -.07], [1.1, .02]] },
    volleyball: { c1: '#ffb81c', c2: '#1f3fae', pts: [[-.06, .02], [.28, -.17], [.4, .06], [.66, -.15], [.8, .04], [1.1, -.12]] },
  };
  const stroke = (s, cy, reveal) => ({ pts: PAINT[s].pts.map(([x, y]) => [x, cy - .02 + y]), w: isStack() ? .11 : .095, reveal, c1: PAINT[s].c1, c2: PAINT[s].c2 });

  /* ---------- the editor's interface ---------- */
  const ed = $('.editor'), edWin = $('.ed-win'), edView = $('.ed-view'), edStrip = $('.ed-strip'), modes = $$('.ed-mode'), tools = $$('.tool[data-t]'), info = $('.ed-info');
  const cursor = $('.cursor'), clickEl = $('.click'), crop = $('.crop'), steps = $$('.steps li'), dots = $$('.ed-wheels .dot'), curve = $('.ed-curve .line');
  const SL = [['Exposure', 0, .35, 2, 'ev'], ['Contrast', 0, 22], ['Highlights', 0, -30], ['Shadows', 0, 18], ['Temperature', 0, 6], ['Saturation', 0, 12]];
  $('.ed-sliders').innerHTML = SL.map(s => `<div class="sl"><span>${s[0]}</span><b>0</b><i></i></div>`).join('');
  const slEls = $$('.sl');
  // the histogram is measured from the photo itself, before and after
  const histo = { a: null, b: null }, hc = $('.ed-histo').getContext('2d');
  { const im = new Image(); im.src = EDIT.after; im.decode().then(() => {
    const c = document.createElement('canvas'), w = 160, h = Math.round(w * im.naturalHeight / im.naturalWidth); c.width = w; c.height = h; const x = c.getContext('2d'); x.drawImage(im, 0, 0, w, h);
    const d = x.getImageData(0, 0, w, h - Math.round(CONFIG.stamp * w / 1600)).data, B = 48, A = [new Float32Array(B), new Float32Array(B), new Float32Array(B)], Bf = [new Float32Array(B), new Float32Array(B), new Float32Array(B)];
    const bef = (r, g, b) => { const l = .299 * r + .587 * g + .114 * b; const f = [r, g, b].map(v => lerp(l, v, .55)).map(v => (v - .5) * .7 + .5); return [f[0] * .95 * .9 + .035, f[1] * .99 * .9 + .035, f[2] * 1.04 * .9 + .035]; };
    for (let i = 0; i < d.length; i += 4) { const r = d[i] / 255, g = d[i + 1] / 255, b = d[i + 2] / 255; [r, g, b].forEach((v, k) => A[k][Math.min(B - 1, v * B | 0)]++); bef(r, g, b).forEach((v, k) => Bf[k][Math.min(B - 1, clamp(v) * B | 0)]++); }
    histo.a = A; histo.b = Bf;
  }).catch(() => {}); }
  let histoKey = -1;
  function drawHisto(g) {
    if (!histo.a || Math.abs(g - histoKey) < .004) return; histoKey = g;
    const c = hc.canvas, w = c.width, h = c.height; hc.clearRect(0, 0, w, h); hc.globalCompositeOperation = 'lighter';
    const cols = ['rgba(255,70,70,.55)', 'rgba(70,255,120,.5)', 'rgba(80,140,255,.55)'], B = 48;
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
  let edStage = -1, cardW = 0;
  function editor(L, top) {
    const memo = L.toFixed(5) + "|" + top.toFixed(1) + "|" + V.edKey; if (memo === edMemo) return; edMemo = memo;   // nothing moved: leave the DOM alone
    ed.style.transform = `translate3d(0,${top.toFixed(1)}px,0)`; ed.style.visibility = top > innerHeight || top < -innerHeight ? 'hidden' : '';
    const stage = L < PICK.open[1] ? 0 : L < PICK.color[0] - .02 ? 1 : 2;
    if (stage !== edStage) { edStage = stage; modes.forEach((m, i) => m.classList.toggle('on', i === stage)); tools.forEach((t, i) => t.classList.toggle('on', i === stage)); }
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
    // the three cards on the right pass sideways, in step with the program
    const f = smooth(PICK.open[1] - .04, PICK.open[1] + .04, L) + smooth(PICK.color[0] - .05, PICK.color[0] + .03, L), gap = isStack() ? 14 : 22;
    steps.forEach((el, j) => { const d = j - f, x = d * (cardW + gap); el.style.transform = `translate3d(${x.toFixed(1)}px,0,0)`; el.style.opacity = d < -.02 ? Math.max(0, 1 + d * 2.2).toFixed(3) : 1; el.style.visibility = d < -.6 ? 'hidden' : ''; });
  }
  // the glass lens in the frame: it travels over the photo, then the colour spreads from it
  function lensAt(L) {
    const k = smooth(PICK.color[0] + .02, .86, L), r = lerp(.17, 1.9, ease(smooth(.86, .95, L)));
    const x = k < .5 ? lerp(.26, .72, ease(k * 2)) : lerp(.72, .5, ease(k * 2 - 1)), y = k < .5 ? lerp(.72, .42, ease(k * 2)) : lerp(.42, .55, ease(k * 2 - 1));
    return [x, y, L > PICK.color[0] ? r * smooth(PICK.color[0], PICK.color[0] + .03, L) : 0];
  }

  /* ---------- the timeline: every section is one or more stops; between stops the cards fly ---------- */
  let W, H, stops = [], maxY = 0, secs = {};
  const sections = $$('[data-scene]');
  function measure() {
    W = root.clientWidth; H = innerHeight; gl.size(W, H, isStack()); stops = []; secs = {};
    fitType(); sizeNames(W, H); measureEditor(); cardW = steps[0].offsetWidth;
    for (const el of sections) {
      // data-scene="a,b" or "a*3,b*1": one stop per name, each holding its share (weight) of the section's sticky length
      const top = el.getBoundingClientRect().top + scrollY, h = el.offsetHeight, hold = Math.max(0, h - H), sc = el.dataset.scene.split(',').map(x => x.split('*')), sum = sc.reduce((a, x) => a + (+x[1] || 1), 0);
      secs[el.id] = { top, h }; let at = top;
      sc.forEach(([name, wt], j) => { const seg = hold * (+wt || 1) / sum; stops.push({ name, el, a0: at + (j ? seg * .32 : 0), a1: at + seg }); at += seg; });
    }
    const ain = $('.about-in'); ain.style.transform = ''; secs.abOver = isStack() ? Math.max(0, ain.offsetHeight - ain.parentElement.clientHeight + 24) : 0; secs.abStop = stops.find(s => s.name === 'about');
    const ch = $('.contact-h'); secs.contactH = { off: ch.getBoundingClientRect().top + scrollY - secs.contact.top, h: ch.offsetHeight };
    maxY = document.documentElement.scrollHeight - H; drawContactText(); heroReady.then(warmHero);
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
  // the contact heading's letters, cut out of its paint
  const ctText = document.createElement('canvas');
  function drawContactText() {
    const ch = $('.contact-h'), r = ch.getBoundingClientRect(), d = Math.min(devicePixelRatio || 1, 1.5), fs = parseFloat(getComputedStyle(ch).fontSize), padY = fs * .5;
    ctText.width = Math.round(W * d); ctText.height = Math.round((r.height + padY * 2) * d);
    const x = ctText.getContext('2d'); x.setTransform(d, 0, 0, d, 0, 0); x.clearRect(0, 0, W, r.height + padY * 2);
    x.fillStyle = x.strokeStyle = '#fff'; x.lineJoin = 'round'; x.font = `400 ${fs}px ${DISPLAY()}`;
    const lh = parseFloat(getComputedStyle(ch).lineHeight), mt = x.measureText('GOT'), base = (lh - (mt.fontBoundingBoxAscent + mt.fontBoundingBoxDescent)) / 2 + mt.fontBoundingBoxAscent;
    for (const sp of $$('span', ch)) { // one line per span
      const q = sp.getBoundingClientRect(), t = sp.textContent.toUpperCase(), sx = q.width / x.measureText(t).width;
      x.save(); x.translate(q.left, q.top - r.top + padY); x.scale(sx, 1); x.lineWidth = 12 / sx; x.strokeText(t, 0, base); x.fillText(t, 0, base); x.restore();
    }
    secs.ctPad = padY; if (ctTex) ctTex.needsUpdate = true;
  }

  lenis = new Lenis({ lerp: .07, wheelMultiplier: .75, touchMultiplier: 1, syncTouch: false, autoRaf: false });
  const sportStop = s => stops.find(x => x.name === s);
  const target = id => {
    if (!id || id === 'top') return 0; if (id === 'contact') return maxY;
    if (sports.includes(id)) { const s = sportStop(id); return s.a0 + (s.a1 - s.a0) * .02; }
    const el = document.getElementById(id); if (!el) return null; const s = stops.find(s => s.el === el); return s ? s.a0 + (s.a1 - s.a0) * .02 : el.offsetTop;
  };
  const goto = (id, now) => { const y = target(id); if (y === null) return; lenis.scrollTo(y, now ? { immediate: true, force: true } : { duration: clamp(Math.abs(y - scrollY) / H * .45, 1.2, 3.4), easing: ease, force: true }); };
  document.addEventListener('click', e => { const a = e.target.closest('a[href^="#"]'); if (!a) return; e.preventDefault(); if (mb.getAttribute('aria-expanded') === 'true') menu(false); goto(a.hash.slice(1)); history.replaceState(null, '', a.hash); });
  names.forEach((b, i) => b.addEventListener('click', () => goto(sports[i])));

  /* pointer: hover and click on cards */
  let px = -2, py = -2, moved = false; const fine = matchMedia('(hover:hover)').matches;
  const inCut = (x, y) => cutNow && x > cutNow.x0 && x < cutNow.x1 && y > cutNow.y0 && y < cutNow.y1;
  const clickable = st => st && st.p === 0 && ['wall', 'football', 'basketball', 'volleyball'].includes(st.a);
  addEventListener('pointermove', e => { if (e.pointerType === 'touch') return; px = e.clientX; py = e.clientY; gl.mx = px / W * 2 - 1; gl.my = 1 - py / H * 2; moved = true; });
  addEventListener('click', e => {
    if (e.target.closest('a,button,dialog,.bar,.panel-light,input,select,textarea,label') || !clickable(state) || inCut(e.clientX, e.clientY)) return;
    const i = gl.pick(e.clientX / W * 2 - 1, 1 - e.clientY / H * 2); if (i >= 0) open(all[gl.P[i].layer], gl.rect(i));
  });

  /* nav: the section you are in */
  const navLinks = $$('.links a'), owner = { football: 'work', basketball: 'work', volleyball: 'work', editing: 'editing', about: 'about', contact: 'contact' };
  let navOn = null;
  const setNav = id => { if (id === navOn) return; navOn = id; for (const l of navLinks) l.hash === '#' + id ? l.setAttribute('aria-current', 'true') : l.removeAttribute('aria-current'); };

  /* hero: the photos slide sideways under a still heading, the players passing in front of it; then the hand-off to card 0 */
  const foot = $('.hero-foot'), shade = $('.hero-shade'), aboutIn = $('.about-in'), howPanel = $('.how-panel');
  let front = 0, heroOff = false, howX = '';
  const slideEase = q => q < .5 ? 4 * q * q * q : 1 - Math.pow(-2 * q + 2, 3) / 2;   // smooth start and end
  // one slot: photo and cut-out get the same transform, so the player sits exactly on himself; m blends into the card R
  function placeSlot(sl, W, H, m, R, sx = 0) {
    const A = heroBox(sl.h, sl.img, W, H); let x = A.x, y = A.y, k = A.k;
    if (m > 0) { const p = byId[sl.h.id], B = cover(sl.img, R.w, R.h, [p.x, p.y]); x += (B.x + R.x - x) * m; y += (B.y + R.y - y) * m; k += (B.k - k) * m; }
    const t = `translate3d(${x.toFixed(1)}px,${y.toFixed(1)}px,0) scale(${k.toFixed(5)})`; sl.img.style.transform = sl.cut.style.transform = t;
    sl.back.style.transform = sl.front.style.transform = sx ? `translate3d(${sx.toFixed(1)}px,0,0)` : '';
  }
  const show = (sl, on, z) => { sl.back.style.visibility = sl.front.style.visibility = on ? 'visible' : 'hidden'; sl.back.style.zIndex = sl.front.style.zIndex = z; };
  // test hook (screenshots): hold photo i, or a change from it at fraction q in direction dir
  let heroHold = false;
  const heroTest = (i, q = -1, dir = 1) => {
    heroHold = true; heroAt = i; heroClock = 0; slideDir = dir; const cur = slots[front], nxt = slots[1 - front];
    setSrc(cur, HERO[i]); show(cur, true, 1); cur.front.style.clipPath = '';
    if (q >= 0) { setSrc(nxt, HERO[(i + 1) % HERO.length]); show(nxt, true, 2); slide = q * .9999; } else { show(nxt, false, 1); slide = -1; }
    heroLayers(); return Promise.all([cur.img, cur.cut, nxt.img, nxt.cut].map(im => im.decode().catch(() => {})));
  };
  function hero(dt, e, active) {
    if (heroHold) dt = 0;
    const bh = barH(), W = innerWidth, H = innerHeight - bh, m = ease(clamp(e)), Hc = heroCard(V), R0 = gl.rectOf(Hc.x, Hc.y, Hc.z, Hc.s), R = { ...R0, y: R0.y - bh };
    const running = active && e <= 0.001 && !paused && !box.open && document.visibilityState === 'visible';
    if (running || slide >= 0) heroClock += dt * 1000;
    const cur = slots[front], nxt = slots[1 - front];
    if (slide < 0 && heroClock >= CONFIG.heroEvery && running) {
      slide = 0; setSrc(nxt, HERO[(heroAt + 1) % HERO.length]); nxt.img.alt = byId[nxt.h.id].alt; cur.img.alt = '';
      show(nxt, true, 2); show(cur, true, 1);
    }
    if (slide >= 0) {
      // the new photo slides in over the old one, which moves the same way a little slower: depth, and never a gap between them
      slide += dt * 1000 / CONFIG.heroSlide; const q = clamp(slide), s = slideEase(q), xin = -slideDir * W * (1 - s), xout = slideDir * W * s * .72;
      placeSlot(nxt, W, H, 0, R, xin); placeSlot(cur, W, H, 0, R, xout);
      // the old player is cut where the new photo already covers his photo
      const hide = (W * s * .28).toFixed(1); cur.front.style.clipPath = slideDir > 0 ? `inset(0 0 0 ${hide}px)` : `inset(0 ${hide}px 0 0)`;
      if (q >= 1) {
        show(cur, false, 1); cur.front.style.clipPath = ''; placeSlot(nxt, W, H, 0, R); front = 1 - front; heroAt = (heroAt + 1) % HERO.length;
        heroClock = 0; slide = -1; slideDir = -slideDir; heroLayers(); setSrc(cur, HERO[(heroAt + 1) % HERO.length]);
      }
    } else {
      placeSlot(cur, W, H, m, R);
      const r = R.w * .055 * m, clip = m > 0 ? `inset(${(R.y * m).toFixed(1)}px ${((W - R.x - R.w) * m).toFixed(1)}px ${((H - R.y - R.h) * m).toFixed(1)}px ${(R.x * m).toFixed(1)}px round ${r.toFixed(1)}px)` : '';
      heroPhoto.style.clipPath = heroFront.style.clipPath = clip;   // photo and player shrink together into one card
    }
    ring.style.strokeDashoffset = (1 - clamp(heroClock / CONFIG.heroEvery)).toFixed(4);
    // the heading goes quickly, the bottom row soon after
    const hf = 1 - smooth(0, .22, e); claimEl.style.opacity = hf; claimEl.style.visibility = hf < .01 ? 'hidden' : '';
    const fade = 1 - smooth(0, .35, e); foot.style.opacity = fade; foot.style.visibility = fade < .02 ? 'hidden' : ''; shade.style.opacity = 1 - smooth(0, .5, e);
  }

  /* ---------- one loop ---------- */
  let state = null, prev = 0, clock = 0, flow = 0, calm = 0, boost = 0, cutNow = null, paintKey = '';
  function tick(ms) {
    requestAnimationFrame(tick); lenis.raf(ms); const dt = Math.min(.05, (ms - prev) / 1000 || .016); prev = ms; clock += dt;
    const y = clamp(lenis.scroll ?? scrollY, 0, maxY), st = stateAt(y); state = st;
    // the flow clock: everything moves by time; scrolling adds at most half as much again, building up and fading gently
    boost += (clamp(Math.abs(lenis.velocity) / 30) - boost) * (1 - Math.exp(-dt * 2.2));
    flow += dt * (1 + .5 * boost);
    calm += dt * (1 + .15 * boost); V.tw = calm;   // the floor: slow and even, a scroll adds only a little
    gl.vel += (clamp(lenis.velocity / 60, -1, 1) - gl.vel) * .12;

    // hero: the photo and its player shrink into a card in the page; once it is card-sized, card 0 in the canvas carries it
    const inHero = st.a === 'hero' && st.p === 0, e = inHero ? heroForm(st.La) : 1, dom = inHero && e < 1;
    if (dom || !heroOff) { heroPhoto.style.opacity = heroFront.style.opacity = dom ? '' : 0; heroOff = !dom; hero(dt, e, inHero); }
    // How we work: the white half comes in from the right with the scroll, rests while it is read, and leaves to the right
    const hp = st.a === 'wall' && st.p === 0 ? soft(smooth(.04, .3, st.La)) - soft(smooth(.7, .96, st.La)) : 0;
    const hx = hp > .0005 ? `translate3d(${(101 * (1 - hp)).toFixed(2)}%,0,0)` : ''; if (hx !== howX) { howX = hx; howPanel.style.transform = hx; }
    setNav(owner[st.p > .5 ? st.b : st.a] || null);

    // sticky stages that the canvas follows
    const workTop = stageTop('work', y), edTop = stageTop('editing', y);
    V.edY = edTop; V.abY = stageTop('about', y); V.ctY = secs.contact.top - y + secs.contactH.off; V.seam = secs.work.top - y;
    if (secs.abOver) { const A = secs.abStop, k = smooth(.05, .9, clamp((y - A.a0) / (A.a1 - A.a0))); aboutIn.style.transform = `translate3d(0,${(-secs.abOver * k).toFixed(1)}px,0)`; }
    // the black half of Work cuts the cards with a hard line, and carries the paint
    const stk = isStack(), cut = workTop < H && workTop > -H ? (stk ? { x0: 0, y0: workTop + H * .52, x1: W, y1: workTop + H } : { x0: 0, y0: workTop, x1: W / 2, y1: workTop + H }) : null;
    st.cut = cutNow = cut;
    const inWork = ['football', 'basketball', 'volleyball'].includes(st.a) || ['football', 'basketball', 'volleyball'].includes(st.b);
    if (inWork || (cut && st.a === 'deck')) {
      const w = [0, 0, 0], ia = sports.indexOf(st.a), ib = sports.indexOf(st.b);
      if (ia >= 0 && ib >= 0 && st.p > 0) { w[ia] = 1 - ease(st.p); w[ib] = ease(st.p); } else if (ib >= 0 && st.p > 0) w[ib] = 1; else if (ia >= 0) w[ia] = 1; else w[0] = 1;
      const cyPx = layoutNames(w), r = stk ? { x: 0, y: workTop + H * .52, w: W, h: H * .48 } : { x: 0, y: workTop, w: W / 2, h: H }, cy = cyPx / r.w;
      let A = null, B = null;
      if (ia >= 0 && ib >= 0 && st.p > 0) { A = stroke(st.a, cy, 1); B = stroke(st.b, cy, smooth(.1, .85, st.p)); if (st.p > .92) A = null; }
      else if (st.a === 'deck') B = stroke('football', cy, smooth(.35, 1, st.p));
      else if (ia >= 0) B = stroke(st.a, cy, 1);
      gl.paint.set(r, { w: W, h: H }, A, B, { text: true });
      if (paintKey !== 'work') { paintKey = 'work'; gl.paint.u.uText.value = gl.paint.text; }
    } else if (st.a === 'about' && st.b === 'contact' || st.a === 'contact') {
      // contact: one stroke in all three colours behind the heading
      const top = secs.contact.top - y + secs.contactH.off - secs.ctPad, h = secs.contactH.h + secs.ctPad * 2, r = { x: 0, y: top, w: W, h }, a = h / W;
      const rev = st.a === 'contact' ? 1 : smooth(.45, 1, st.p);
      const pts = stk ? [[-.05, a * .3], [.55, a * .62], [.45, a * .36], [1.06, a * .72]] : [[-.04, a * .62], [.34, a * .3], [.29, a * .52], [.7, a * .22], [.64, a * .46], [1.06, a * .2]];
      if (paintKey !== 'contact') { paintKey = 'contact'; ctTex.image = ctText; ctTex.needsUpdate = true; gl.paint.u.uText.value = ctTex; }
      gl.paint.set(r, { w: W, h: H }, null, { pts, w: stk ? .085 : .07, reveal: rev, c1: '#0a5bd3', c2: '#f2601d' }, { tri: true, c3: '#ffb81c', text: true });
    } else gl.paint.set(null);

    // editing
    if (st.a === 'editing' || st.b === 'editing') {
      const L = st.a === 'editing' ? (st.p > 0 ? 1 : st.La) : 0; editor(L, edTop);
      const lens = lensAt(L);
      st.edit = { rot: -.045 * (1 - smooth(.47, .6, L)), zoom: 1 + .13 * smooth(.5, .63, L), grade: L < .5 ? 1 : 1 - smooth(.86, .95, L), lens };
    } else if (ed.style.visibility !== 'hidden') ed.style.visibility = 'hidden';
    if (box.open) return;
    gl.frame(st, flow, dt, L);

    if (fine && moved) { gl.hover = clickable(st) && !inCut(px, py) ? gl.pick(px / W * 2 - 1, 1 - py / H * 2) : -1; document.body.classList.toggle('hit', gl.hover >= 0); moved = false; }
    else if (gl.hover >= 0 && !clickable(st)) { gl.hover = -1; document.body.classList.remove('hit'); }
  }
  const ctTex = new (gl.paint.text.constructor)(ctText); ctTex.minFilter = gl.paint.text.minFilter; ctTex.generateMipmaps = false;
  measure(); addEventListener('resize', measure); new ResizeObserver(() => measure()).observe(document.body);
  if (location.hash) goto(location.hash.slice(1), true);
  window.__lou = { heroTest, heroFit, stops: () => stops, goto: y => lenis.scrollTo(y, { immediate: true, force: true }), state: () => state, gl, V, secs: () => secs };
  await heroReady;
  requestAnimationFrame(ms => { prev = ms; tick(ms); bar.classList.add('done'); setTimeout(() => bar.remove(), 700); });
}
