import { CONFIG, PHOTOS, HERO as HEROES, GOLD, EDIT, RIBBON, COVERS } from './config.js';
import { N, MAXP, SEL, PICK, visitAt, edLayout, clamp, smooth, ease, ABOUT, workCards, louBox } from './timing.js';

const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
window.louStarted = true; const VER = new URL(import.meta.url).search;   // the version in index.html
const root = document.documentElement, HERO = HEROES.filter(h => !(h.wide && innerWidth <= 820));
const all = Object.entries(PHOTOS).flatMap(([sport, l]) => l.map(p => ({ ...p, sport })));
const byId = Object.fromEntries(all.map(p => [p.id, p]));
const small = Math.min(innerWidth, innerHeight) < 600;
const full = p => CONFIG.hd ? `photos/full/${p.id}.jpg` : `photos/${p.id}.webp`;
const cardUrl = p => CONFIG.hd ? `photos/card/${p.id}.webp` : `photos/${p.id}.webp`;
const lerp = (a, b, k) => a + (b - a) * k;
const isStack = () => innerWidth <= 820;
// the two families, read from style.css (--display, --text) so the heading font changes in one place
const DISPLAY = () => getComputedStyle(root).getPropertyValue('--display').trim(), TEXT = () => getComputedStyle(root).getPropertyValue('--text').trim();


/* ---------- photo viewer ---------- */
const box = $('.box'), bi = $('img', box); let list = [], at = 0;
const show = i => { at = (i + list.length) % list.length; bi.src = full(list[at]); bi.alt = list[at].alt; };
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

/* ---------- Book a game: the form goes to Lourenço's email through Web3Forms (CONFIG.formKey). If it cannot be sent within 15 s,
   the note offers his email with the message already written, and Instagram ---------- */
const talk = $('.talk'), talkForm = $('.talk-form'), talkNote = $('.talk-note');
function openTalk() { if (talk.open) return; talk.classList.remove('out', 'sent'); talkNote.textContent = ''; talkNote.className = 'talk-note'; talk.showModal(); lenis?.stop(); history.replaceState(null, '', '#contact'); }
const closeTalk = () => { if (!talk.open || talk.classList.contains('out')) return; talk.classList.add('out'); setTimeout(() => talk.close(), matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 320); };
talk.addEventListener('cancel', e => { e.preventDefault(); if (!cal.hidden) return closeCal(true); closeTalk(); });
talk.addEventListener('close', () => { talk.classList.remove('out'); if (!gal.open && !box.open) lenis?.start(); if (location.hash === '#contact') history.replaceState(null, '', location.pathname + location.search); });
talk.addEventListener('click', e => { if (!e.target.isConnected || e.target.closest('.cal')) return; if (!e.target.closest('.talk-in') || e.target.closest('.talk-close')) closeTalk(); });
document.addEventListener('click', e => { const a = e.target.closest('a[href="#contact"]'); if (!a || a.closest('.foot')) return; e.preventDefault(); e.stopImmediatePropagation(); openTalk(); }, true);
if (location.hash === '#contact') requestAnimationFrame(openTalk);
talkForm.addEventListener('input', e => e.target.removeAttribute('aria-invalid'));

// the date: opens on click or focus; typed dates are understood as month/day/year too. Past days cannot be chosen
const dIn = talkForm.date, cal = $('.cal'), MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
let calM = null; const pad = n => String(n).padStart(2, '0'), us = d => `${pad(d.getMonth() + 1)}/${pad(d.getDate())}/${d.getFullYear()}`;
const today = () => { const t = new Date(); t.setHours(0, 0, 0, 0); return t; };
const parseUS = v => { const m = v.trim().match(/^(\d{1,2})[/.-](\d{1,2})[/.-](\d{2,4})$/); if (!m) return null; const y = +m[3] < 100 ? 2000 + +m[3] : +m[3], d = new Date(y, m[1] - 1, +m[2]); return d.getMonth() === m[1] - 1 ? d : null; };
function drawCal(focus) {
  const t = today(), sel = parseUS(dIn.value), y = calM.getFullYear(), mo = calM.getMonth(), first = new Date(y, mo, 1).getDay(), days = new Date(y, mo + 1, 0).getDate();
  let g = ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'].map(d => `<span aria-hidden="true">${d}</span>`).join('') + '<i></i>'.repeat(first);
  for (let d = 1; d <= days; d++) { const x = new Date(y, mo, d); g += `<button type="button" data-d="${d}" aria-label="${MONTHS[mo]} ${d}, ${y}"${x < t ? ' disabled' : ''}${+x === +t ? ' class="today"' : ''} aria-pressed="${!!sel && +sel === +x}" tabindex="-1">${d}</button>`; }
  cal.innerHTML = `<div class="cal-head"><button type="button" class="cal-prev" aria-label="Previous month"${y === t.getFullYear() && mo === t.getMonth() ? ' disabled' : ''}>&lsaquo;</button><b aria-live="polite">${MONTHS[mo]} ${y}</b><button type="button" class="cal-next" aria-label="Next month">&rsaquo;</button></div><div class="cal-grid">${g}</div>`;
  const all = [...cal.querySelectorAll('[data-d]:not(:disabled)')], f = all.find(b => b.getAttribute('aria-pressed') === 'true') || all.find(b => b.classList.contains('today')) || all[0]; if (f) f.tabIndex = 0; if (focus && f) f.focus();
}
function openCal() { if (!cal.hidden) return; const sel = parseUS(dIn.value), t = today(); calM = new Date((sel && sel >= t ? sel : t).getFullYear(), (sel && sel >= t ? sel : t).getMonth(), 1); cal.hidden = false; drawCal();
  const r = dIn.getBoundingClientRect(), box = $('.talk-in').getBoundingClientRect(); const ch = cal.offsetHeight + 12; cal.classList.toggle('up', box.bottom - r.bottom < ch && r.top - box.top > ch); dIn.setAttribute('aria-expanded', 'true'); }
const closeCal = (back) => { if (cal.hidden) return; cal.hidden = true; dIn.setAttribute('aria-expanded', 'false'); if (back) dIn.focus(); };
dIn.addEventListener('click', openCal); dIn.addEventListener('focus', openCal);
dIn.addEventListener('keydown', e => { if (e.key === 'ArrowDown') { e.preventDefault(); openCal(); drawCal(true); } if (e.key === 'Escape' && !cal.hidden) { e.preventDefault(); e.stopPropagation(); closeCal(); } if (e.key === 'Tab') closeCal(); });
dIn.addEventListener('change', () => { const d = parseUS(dIn.value); if (d) dIn.value = us(d); });
cal.addEventListener('mousedown', e => e.preventDefault());   // the field keeps its focus while the calendar is used with the mouse
cal.addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return;
  if (b.matches('.cal-prev,.cal-next')) { calM.setMonth(calM.getMonth() + (b.matches('.cal-next') ? 1 : -1)); drawCal(document.activeElement !== dIn); return; }
  dIn.value = us(new Date(calM.getFullYear(), calM.getMonth(), +b.dataset.d)); dIn.removeAttribute('aria-invalid'); closeCal(true); });
cal.addEventListener('keydown', e => { const b = e.target.closest('[data-d]'); if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); return closeCal(true); } if (!b) return;
  const step = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 }[e.key]; if (!step) return; e.preventDefault();
  const d = new Date(calM.getFullYear(), calM.getMonth(), +b.dataset.d + step); if (d < today()) return; if (d.getMonth() !== calM.getMonth()) { calM = new Date(d.getFullYear(), d.getMonth(), 1); drawCal(); }
  const n = cal.querySelector(`[data-d="${d.getDate()}"]`); cal.querySelectorAll('[data-d]').forEach(x => x.tabIndex = -1); n.tabIndex = 0; n.focus(); });
document.addEventListener('pointerdown', e => { if (!e.target.closest('.talk-date')) closeCal(); });
talkForm.addEventListener('submit', async e => {
  e.preventDefault(); const f = talkForm, bad = [...f.querySelectorAll('[required]')].filter(i => !i.value.trim() || !i.checkValidity());
  if (dIn.value && !parseUS(dIn.value)) bad.push(dIn); bad.forEach(i => i.setAttribute('aria-invalid', 'true')); talkNote.className = 'talk-note';
  if (bad.length) { talkNote.classList.add('bad'); talkNote.textContent = bad[0].name === 'email' && bad[0].value ? 'That email does not look right.' : bad[0] === dIn && bad.length === 1 ? 'Write the date as month/day/year, or choose it in the calendar.' : 'Please fill in your name, email and message.'; bad[0].focus(); return; }
  if (f._honey.value) return; const send = $('.talk-send'), d = Object.fromEntries(new FormData(f)); send.disabled = true; talkNote.textContent = 'Sending...';
  const lines = [`Name: ${d.name}`, `Email: ${d.email}`, `Sport or event: ${d.sport || 'Not given'}`, `Date: ${d.date || 'Not given'}`, '', d.message], subject = `LouArte: ${d.sport ? d.sport + ', ' : ''}from ${d.name}`;
  try {
    if (!CONFIG.formKey) throw new Error('no key');
    const r = await fetch('https://api.web3forms.com/submit', { method: 'POST', signal: AbortSignal.timeout?.(15000), headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({ access_key: CONFIG.formKey, subject, from_name: 'LouArte website', replyto: d.email, Name: d.name, Email: d.email, 'Sport or event': d.sport || 'Not given', Date: d.date || 'Not given', Message: d.message }) });
    const j = await r.json().catch(() => ({})); if (!r.ok || !j.success) throw new Error(j.message || r.status);
    talk.classList.add('sent'); talkNote.textContent = 'Thanks, your message is on its way to Lourenço.'; f.reset();
  } catch { talkNote.classList.add('bad'); const mail = `mailto:${CONFIG.email}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(lines.join('\n'))}`;
    talkNote.innerHTML = `It could not be sent from here. <a href="${mail}">Send it by email</a>, your message is already written, or write on <a href="${CONFIG.instagram}" target="_blank" rel="noopener">Instagram</a>.`; }
  send.disabled = false;
});

/* ---------- type that fills its space ---------- */
const probe = (el, size) => { el.style.fontSize = size + 'px'; return [el.scrollWidth, el.offsetHeight]; };
function fitType() {
  const W = root.clientWidth, H = $('.hero-stage').clientHeight, pad = parseFloat(getComputedStyle($('.hero-foot')).left), st = isStack();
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
  HG.x = st ? W / 2 : (a.right + b.left) / 2; HG.y = H / 2;
  // every capital's box (area px), so the layout can count how much of the heading a player hides
  const capH = mt.actualBoundingBoxAscent, fa = mt.fontBoundingBoxAscent, bh = 0, cr = document.createRange(); HG.letters = [];
  for (const el of [wf, wt]) { const tn = el.firstChild; for (let i = 0; i < tn.length; i++) { if (tn.data[i] === ' ') continue; cr.setStart(tn, i); cr.setEnd(tn, i + 1);
    const r = cr.getBoundingClientRect(); HG.letters.push([r.left, r.top - y0 + fa - capH - bh, r.right, r.top - y0 + fa - bh, tn.data[i].toUpperCase(), (el === wf ? 0 : 2) + (i > tn.data.indexOf(' ') ? 1 : 0)]); } }
  HG.fs = fs; HG.key = W + 'x' + H + ':' + fs.toFixed(1); claimMask(fs);
}

/* ---------- the heading's finish: the gold of "legendary" ---------- */
// Two still canvases with the same gold, drawn once per size. .claim-fx: the letters and their shadow, behind the athlete.
// .claim-edge: the edge of the letters and a light veil inside, in front of the athlete. Over the letters it is the same colour and cannot be seen;
// over the athlete it is all that is left of them, so the heading can always be read
const fx = $('.claim-fx'), edge = $('.claim-edge');
let maskKey = '';
function claimMask(fs) {
  if (maskKey === HG.key) return; maskKey = HG.key;
  const L = HG.letters; if (!L.length) return; const d = Math.min(devicePixelRatio || 1, 2), x0 = Math.min(...L.map(l => l[0])) - 40, x1 = Math.max(...L.map(l => l[2])) + 40, y0 = Math.min(...L.map(l => l[1])) - 40, y1 = Math.max(...L.map(l => l[3])) + 50, w = x1 - x0, h = y1 - y0;
  const tops = [...new Set(L.map(l => Math.round(l[1])))], cap = L[0][3] - L[0][1], t = clamp(fs * GOLD.edge, 1.7, 4);
  const sheet = (c, s) => { c.width = Math.round(w * s); c.height = Math.round(h * s); const x = c.getContext('2d'); x.setTransform(s, 0, 0, s, 0, 0); x.font = `400 ${fs}px ${DISPLAY()}`; x.lineJoin = 'miter'; x.miterLimit = 3; return x; };
  const text = (x, f) => { for (const l of L) x[f](l[4], l[0] - x0, l[3] - y0); }, put = (x, c, mode, a = 1) => { x.globalCompositeOperation = mode; x.globalAlpha = a; x.drawImage(c, 0, 0, w, h); x.globalAlpha = 1; };
  for (const c of [fx, edge]) { c.style.left = x0 + 'px'; c.style.top = y0 + 'px'; c.style.width = w + 'px'; c.style.height = h + 'px'; }
  // the golden letters, once; then their shadow (soft, so a small one is enough) under them
  const inked = document.createElement('canvas'), a = sheet(inked, d); tops.forEach((y, i) => gold(a, i ? y - y0 - cap * .05 : 0, i ? h : (tops[1] ?? y1) - y0 - cap * .05, y - y0, cap, w));
  const glyphs = document.createElement('canvas'); text(sheet(glyphs, d), 'fillText'); put(a, glyphs, 'destination-in');
  const soft = document.createElement('canvas'), s = sheet(soft, .25); s.shadowColor = 'rgba(0,0,0,.6)'; s.shadowBlur = 7; s.shadowOffsetY = 1.5; s.shadowOffsetX = soft.width * 2; s.translate(-soft.width * 8, 0); text(s, 'fillText');   // only the shadow: the letters themselves fall outside
  const f = sheet(fx, d); put(f, soft, 'source-over'); put(f, inked, 'source-over');
  // the edge in front of the athlete: the same golden letters, kept along their outline and, faintly, inside it
  const e = sheet(edge, d); e.lineWidth = t * 2; text(e, 'strokeText'); put(e, glyphs, 'source-over', GOLD.veil); put(e, inked, 'source-in');
}
// the gold of .rb-gold (ribbon.css) for one line of capitals: bands of light and dark that lean, lighter at the top, darker at the foot
function gold(x, a, b, top, cap, w) {
  const len = cap * GOLD.band, n = Math.ceil(w / len) + 1, g = x.createLinearGradient(0, top, len * n * .957, top + len * n * .203), s = GOLD.tones;
  for (let i = 0; i < n; i++) s.forEach(([p, c]) => g.addColorStop(Math.min(1, (i + p) / n), c)); x.fillStyle = g; x.fillRect(0, a, w, b - a);
  const v = x.createLinearGradient(0, top, 0, top + cap); v.addColorStop(0, 'rgba(255,255,255,.34)'); v.addColorStop(.46, 'rgba(255,255,255,0)'); v.addColorStop(.461, 'rgba(70,38,0,0)'); v.addColorStop(1, 'rgba(70,38,0,.26)'); x.fillStyle = v; x.fillRect(0, a, w, b - a);
}

/* ---------- hero: photo, heading, the player in front ---------- */
// Two slots; each has the photo (behind the heading) and its cut-out (in front of it), always with the same transform
const HG = { x: 0, y: 0, letters: [] };   // the gap between "for" and "the", and the heading's centre (px, area below the bar)
// Each slot has two canvases, the photo and the athlete in front of the letters. Both are drawn in the same moment, from images that
// are already decoded, with one rectangle: the athlete can never be seen twice or out of place, whatever the phone does with its images
const slots = [0, 1].map(j => ({ back: $$('.hero-back .slide')[j], front: $$('.hero-front .slide')[j], top: $$('.hero-top .slide')[j], lift: $$('.hero-lift')[j], img: $$('.hero-img')[j], cut: $$('.hero-cut')[j], h: HERO[j], key: '' }));
const heroPhoto = $('.hero-back'), heroFront = $('.hero-front'), heroTop = $('.hero-top'), pauseBtn = $('.hero-pause'), ring = $('.ring'), heroStage = $('.hero-stage');
const heroW = () => heroStage.clientWidth, heroH = () => heroStage.clientHeight;   // the stage, not the window: a phone's window grows and shrinks with its address bar
const lite = innerWidth <= 820, heroSrc = h => `photos/${lite ? 'hero-m' : 'hero'}/${h.id}.webp`, cutSrc = h => lite ? `photos/hero-m/front-${h.id}.webp` : `photos/front/front-${h.id}.webp`;   // phones get smaller files
// Where a hero photo sits on a W x H area. Computer: the values in HERO are for 1440 x 816, the athlete stands in the heading's gap.
// Phone: h.m = [zoom, x, y], the point of the photo that goes to the middle of the screen. The photo always covers the area
function heroBox(h, W, H) {
  const [nw, ch] = h.size, cover = Math.max(W / nw, H / ch), inside = (v, size, area) => clamp(v, area - size, 0);
  if (isStack()) { const k = cover * h.m[0]; return { k, x: inside(W / 2 - h.m[1] * k, nw * k, W), y: inside(H / 2 - h.m[2] * k, ch * k, H) }; }
  const kr = h.w / nw, k = Math.max(kr * W / 1440, cover), Py = (816 / 2 - h.dy) / kr, [x0, y0, x1, y1] = h.keep, m = 14, foot = 90;
  const one = (v, size, area, ka, kb) => inside(ka <= kb ? clamp(v, ka, kb) : (ka + kb) / 2, size, area);   // face and ball stay in view
  return { k, x: one(HG.x - h.cx * k, nw * k, W, m - x0 * k, W - m - x1 * k), y: one(HG.y - Py * k, ch * k, H, m - y0 * k, H - foot - y1 * k) };
}
const IMG = {}, heroLoaded = new Set();   // id -> [photo, cut-out]
// An image counts as ready when it has arrived. decode() is only a help: iPhones refuse it now and then, and that must not leave a black screen
const picture = (u, again = true) => new Promise((ok, no) => { const im = new Image(); im.onload = () => Promise.race([im.decode().catch(() => {}), new Promise(f => setTimeout(f, 1200))]).then(() => ok(im)); im.onerror = () => again ? setTimeout(() => picture(u, false).then(ok, no), 600) : no(new Error(u)); im.src = u; });
function heroLoad(h) { return (IMG[h.id] ||= Promise.all([picture(heroSrc(h)), picture(cutSrc(h)).catch(() => null)]).then(p => { IMG[h.id].pair = p; heroLoaded.add(h.id); return true; }).catch(() => { delete IMG[h.id]; return false; })); }
// draws photo and athlete of a slot, once per photo and screen size
function heroDraw(sl, h = sl.h) {
  const p = IMG[h.id]?.pair; if (!p) return false; const W = heroW(), H = heroH(), d = Math.min(devicePixelRatio || 1, 2), b = heroBox(h, W, H), key = [h.id, W, H, d, b.x.toFixed(1), b.y.toFixed(1), b.k.toFixed(4), HG.key].join();
  if (key === sl.key) return true; sl.h = h; sl.key = key;
  [sl.img, sl.cut].forEach((c, i) => { const w = Math.round(W * d), hh = Math.round(H * d); if (c.width !== w || c.height !== hh) { c.width = w; c.height = hh; } const x = c.getContext('2d'); x.setTransform(1, 0, 0, 1, 0, 0); x.clearRect(0, 0, w, hh); x.imageSmoothingQuality = 'high'; if (p[i]) x.drawImage(p[i], b.x * d, b.y * d, h.size[0] * b.k * d, h.size[1] * b.k * d);
    // words that stand in front on this photo: the athlete's layer is open there, and the same athlete is in the photo behind the letters
    if (i) { x.setTransform(d, 0, 0, d, 0, 0); x.globalCompositeOperation = 'destination-out'; x.font = `400 ${HG.fs}px ${DISPLAY()}`; x.lineWidth = .8; for (const l of HG.letters) if ((isStack() ? h.overM : h.over)?.includes(l[5])) { x.fillText(l[4], l[0], l[3]); x.strokeText(l[4], l[0], l[3]); } x.globalCompositeOperation = 'source-over'; } });
  const q = sl.lift, r = p[1] && h.lift; q.style.display = r ? 'block' : 'none';
  if (r) { const f = p[1].naturalWidth / h.size[0], w = (r[2] - r[0]) * b.k, hh = (r[3] - r[1]) * b.k; q.width = Math.round(w * d); q.height = Math.round(hh * d); q.style.cssText = `display:block;left:${b.x + r[0] * b.k}px;top:${b.y + r[1] * b.k}px;width:${w}px;height:${hh}px`;
    const x = q.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(p[1], r[0] * f, r[1] * f, (r[2] - r[0]) * f, (r[3] - r[1]) * f, 0, 0, q.width, q.height); }
  return true;
}
const heroName = (sl, t) => { for (const [k, v] of [['role', 'img'], ['aria-label', t]]) t ? sl.img.setAttribute(k, v) : sl.img.removeAttribute(k); };
let heroAt = 0, heroClock = 0, slide = -1, slideDir = 1, paused = false, front = 0;
heroName(slots[0], HERO[0].alt);
pauseBtn.onclick = () => { paused = !paused; pauseBtn.setAttribute('aria-pressed', paused); pauseBtn.setAttribute('aria-label', paused ? 'Play the photos' : 'Pause the photos'); };
const idle = window.requestIdleCallback || (f => setTimeout(f, 30));
const heroFirst = heroLoad(HERO[0]), pageUp = new Promise(f => document.readyState === 'complete' ? f() : addEventListener('load', f, { once: true }));
// the others one at a time: the next photo loads, and is drawn out of sight, while the current one is on screen
const heroNext = i => { const h = HERO[i % HERO.length]; return heroLoad(h).then(() => idle(() => { if (slide < 0 && h === HERO[(heroAt + 1) % HERO.length]) heroDraw(slots[1 - front], h); })); };
Promise.all([heroFirst, pageUp]).then(() => idle(() => heroNext(1)));

/* ---------- still version: reduced motion, or no WebGL2 ---------- */
let lenis = null, gl = null;
function still() {
  root.classList.add('still');
  { const el = $('.ribbon'), g = document.createElement('div'); el.classList.add('rb-still'); g.className = 'rb-grid'; for (const id of RIBBON.slice(0, 9)) { const i = new Image(); i.src = `photos/card/${id}.webp`; i.alt = ''; i.loading = 'lazy'; g.append(i); } $('.rb-stage').prepend(g); }
  // one still photo with its player in front of the heading
  const sl = slots[0]; slots[1].back.remove(); slots[1].front.remove(); slots[1].top.remove();
  const place = () => { fitType(); heroDraw(sl); };
  Promise.all([document.fonts.ready, heroFirst]).then(() => { place(); $('.hero').classList.add(slots[0].key ? 'up' : 'plain'); clearTimeout(window.heroWait); }); addEventListener('resize', place);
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
// Selected work as a normal screen, for when the long way there has already been seen: same title, same three cards, same places
const workEl = $('.rb-work'), workTags = $$('.rb-stage .rb-tag').map((t, i) => { const w = document.createElement('div'), b = t.cloneNode(true), im = new Image(); w.className = 'rb-in'; w.style.setProperty('--i', i); im.alt = ''; im.decoding = 'async'; im.dataset.src = `photos/card/${COVERS[i]}.webp`; b.prepend(im); w.append(b); workEl.append(w); return b; });
{ const t = $('.rb-stage .rb-title').cloneNode(true); t.querySelector('mask').remove(); t.querySelector('path').removeAttribute('mask'); workEl.prepend(t); }
function placeWork() {
  const c = workCards(ribbonEl);   // like words() in ribbon.js
  workTags.forEach((t, l) => { t.style.setProperty('--cw', c.k.toFixed(1) + 'px'); t.style.setProperty('--tg', c.gap + 'px'); t.style.transform = `translate3d(${(c.at[l].x - c.k / 2).toFixed(1)}px,${(c.at[l].y + c.k * .625 + c.gap).toFixed(1)}px,0)`; });
}
const signs = ['pointermove', 'pointerdown', 'touchstart', 'wheel', 'keydown', 'scroll'];
const awake = new Promise(go => { const f = () => { signs.forEach(s => removeEventListener(s, f)); go(); }; signs.forEach(s => addEventListener(s, f, { passive: true })); if (location.hash || scrollY > 0) f(); else pageUp.then(() => setTimeout(f, 15000)); });
async function fetchAhead() {
  await Promise.all([pageUp, heroFirst]); if (navigator.connection?.saveData) return;
  const get = u => fetch(u, { priority: 'low' }).then(r => r.arrayBuffer()).catch(() => {});
  await Promise.all(['vendor/three.module.min.js', ...['ribbon.js', 'gpu.js', 'cards.js', 'formations.js', 'stream.js'].map(f => f + VER)].map(get)); const q = RIBBON.map(id => `photos/card/${id}.webp`); await Promise.all([0, 1, 2].map(async () => { while (q.length) await get(q.shift()); }));
}
const pause = () => new Promise(f => setTimeout(f, 0));   // lets the page answer between two heavy steps

const GLIDE = .068;   // how the page glides after the wheel: lower is longer and softer

/* ---------- the pointer ----------
   A dot on the mouse and a ring that follows a little behind, both inverting what is under them, so they show on black, white and photos.
   Over a link or a button the ring opens; over something that opens photos it becomes a gold disc that says View.
   Only with a mouse; the ring's lag is drawn by tick (no loop of its own), and with reduced motion it does not lag */
const pt = { x: -99, y: -99, rx: -99, ry: -99, on: false, lag: !matchMedia('(prefers-reduced-motion: reduce)').matches };
const ptEl = $('.pointer'), ptDot = $('.pt-dot'), ptRing = $('.pt-ring'), ptView = $('.pt-view');
function pointerFrame(dt) {
  if (!pt.on) return; const k = pt.lag && dt ? 1 - Math.exp(-dt * 16) : 1, rx = pt.rx + (pt.x - pt.rx) * k, ry = pt.ry + (pt.y - pt.ry) * k;
  if (Math.abs(rx - pt.rx) + Math.abs(ry - pt.ry) < .05 && k < 1) return; pt.rx = rx; pt.ry = ry;
  ptRing.style.transform = ptView.style.transform = `translate3d(${rx.toFixed(1)}px,${ry.toFixed(1)}px,0)`;
}
if (matchMedia('(hover: hover) and (pointer: fine)').matches) {
  document.documentElement.classList.add('has-pointer');
  const VIEW = '.gal-ph, .rb-tag, .grid button', TEXT = '.talk-form input, .talk-form textarea', LINK = 'a, button, [role="button"], .steps li, label, [style*="cursor: pointer"]';
  addEventListener('pointermove', e => { if (e.pointerType !== 'mouse') return; pt.x = e.clientX; pt.y = e.clientY;
    if (!pt.on) { pt.on = true; pt.rx = pt.x; pt.ry = pt.y; ptEl.classList.add('in'); }
    ptDot.style.transform = `translate3d(${pt.x}px,${pt.y}px,0)`; if (!pt.loop) pointerFrame(0);
    const t = e.target instanceof Element ? e.target : null, v = !!t?.closest(VIEW); ptEl.classList.toggle('view', v); ptEl.classList.toggle('text', !!t?.closest(TEXT)); ptEl.classList.toggle('link', !v && !!t?.closest(LINK)); }, { passive: true });
  addEventListener('pointerdown', () => ptEl.classList.add('down')); addEventListener('pointerup', () => ptEl.classList.remove('down'));
  document.addEventListener('mouseleave', () => { pt.on = false; ptEl.classList.remove('in'); });
  // an open dialog sits above everything else on the page, so the pointer moves into it while it is open
  new MutationObserver(() => { const d = [...document.querySelectorAll('dialog[open]')].pop() || document.body; if (ptEl.parentNode !== d) d.append(ptEl); }).observe(document.body, { subtree: true, attributeFilter: ['open'] });
}

if (matchMedia('(prefers-reduced-motion: reduce)').matches || !window.WebGL2RenderingContext || (() => { try { const t = +sessionStorage.getItem('louarte-still'); return Date.now() - t < 15000; } catch { return false; } })()) still(); else { run(); fetchAhead(); }

async function run() {
  /* which photo each card carries in each shape */
  const idx = Object.fromEntries(all.map((p, i) => [p.id, i])), L = {};
  const fill = f => Array.from({ length: MAXP }, (_, i) => f(i));
  // the hero photos first (card 0 is always the one on screen), then the other photos, the three sports in turn
  const heroIds = new Set(HERO.map(h => h.id)), pool = [];
  for (let j = 0; j < 16; j++) for (const s of ['football', 'basketball', 'volleyball']) { const p = PHOTOS[s][j]; if (p && !heroIds.has(p.id)) pool.push(p); }
  const mixed = fill(i => idx[i < HERO.length ? HERO[i].id : pool[(i - HERO.length) % pool.length].id]);
  // behind each of the three cards wait photos of its sport; the first one of each pile is the card you see
  const SP = Object.keys(NAMES); L.work = fill(i => i < 4 ? idx[COVERS[i]] : idx[PHOTOS[SP[i % 4]][Math.floor(i / 4) % PHOTOS[SP[i % 4]].length].id]);
  L.editing = mixed.map((x, i) => i === SEL ? idx[EDIT.id] : x);
  L.about = fill(i => i === SEL ? idx[EDIT.id] : i < N ? mixed[i] : (i * 7 + 3) % all.length);

  await Promise.race([Promise.all([document.fonts.load(`400 100px ${DISPLAY()}`, 'BUILT FOR LOURENÇO'), document.fonts.load(`500 23px ${TEXT()}`)]).catch(() => {}), new Promise(f => setTimeout(f, 2500))]);   // never wait for a font for ever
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
    W = root.clientWidth; H = heroH();   // the stage's height (100svh): it does not change when a phone hides its address bar, so nothing jumps
    Object.assign(V, { W, H, stack: isStack() }); gl?.size(W, H, isStack()); stops = []; secs = {};
    fitType(); measureEditor(); { const r = $('.brand').getBoundingClientRect(); brandY = r.top; brandH = r.height; }
    for (const el of sections) {
      // data-scene="a,b" or "a*3,b*1": one stop per name, each holding its share (weight) of the section's sticky length
      const top = el.getBoundingClientRect().top + scrollY, h = el.offsetHeight, hold = Math.max(0, h - H), sc = el.dataset.scene.split(',').map(x => x.split('*')), sum = sc.reduce((a, x) => a + (+x[1] || 1), 0);
      secs[el.id] = { top, h }; let at = top;
      sc.forEach(([name, wt], j) => { const seg = hold * (+wt || 1) / sum; stops.push({ name, el, a0: at + (j ? seg * .32 : 0), a1: at + seg }); at += seg; });
    }
    // the cards wait behind Selected work; they pour into the program while the ribbon scrolls away and for a moment after
    V.wk = workCards(ribbonEl); secs.rb = { top: ribbonEl.getBoundingClientRect().top + scrollY, h: ribbonEl.offsetHeight };
    placeWork(); workEl.style.width = '';
    const es = stops.find(s => s.name === 'editing');
    if (short.rb) stops.shift(); else { stops[0].a1 = es.a0 - H * .82; es.go = es.a0 + H * .35; es.a0 += H * .35; es.a1 = Math.max(es.a1, es.a0); }
    // the light ground under Editing and About (the canvas draws on top of it)
    const gr = $('.ground'); gr.style.top = secs.editing.top + 'px'; gr.style.height = secs.about.top + secs.about.h - secs.editing.top + 'px';
    { const b = louBox(V), l = $('.lou').style; l.left = b.x0 + 'px'; l.top = b.y0 + 'px'; l.width = b.x1 - b.x0 + 'px'; l.height = b.y1 - b.y0 + 'px'; l.clipPath = `inset(0 0 ${Math.max(0, b.y1 - b.y0 - (b.x1 - b.x0) * 1.25).toFixed(2)}px 0)`; }   // the four rows of pieces end there
    const ain = $('.about-in'); ain.style.transform = ''; secs.abOver = isStack() ? Math.max(0, ain.offsetHeight - ain.parentElement.clientHeight + 24) : 0; secs.abStop = stops.find(s => s.name === 'about'); if (short.ab) { const a = $('#about'), v = secs.abOver + 'px'; if (a.style.getPropertyValue('--over') !== v) { a.style.setProperty('--over', v); return measure(); } }
    maxY = document.documentElement.scrollHeight - Math.min(H, innerHeight); heroDraw(slots[front]); if (slide < 0) heroDraw(slots[1 - front], HERO[(heroAt + 1) % HERO.length]);
  }
  function stateAt(y) {
    const st = scrollState(y), now = performance.now();
    if (short.ed && st.a === 'editing') st.La = edAt(now);                                            // by its own clock, not by the scroll
    if (short.ab) return now < abHold ? { ...st, a: 'about', b: 'about', p: 0, La: abL, Lb: 0 } : { ...st, a: 'editing', b: 'editing', p: 0, La: short.ed ? edAt(now) : 1, Lb: 0 };   // the portrait is a picture now
    return st;
  }
  function scrollState(y) {
    for (let k = 0; k < stops.length; k++) {
      const s = stops[k], n = stops[k + 1];
      if (y < s.a1 || !n) return { k, a: s.name, b: s.name, p: 0, La: s.a1 > s.a0 ? clamp((y - s.a0) / (s.a1 - s.a0)) : 0, Lb: 0 };
      if (y < n.a0) return { k, a: s.name, b: n.name, p: clamp((y - s.a1) / (n.a0 - s.a1)), La: 1, Lb: 0 };
    }
  }
  // where a sticky stage is in the viewport
  const stageTop = (id, y) => { const s = secs[id]; return s.top - y > 0 ? s.top - y : Math.min(0, s.top + s.h - H - y); };
  lenis = new Lenis({ lerp: GLIDE, wheelMultiplier: .72, touchMultiplier: 1, syncTouch: false, autoRaf: false });
  /* ---------- what has been seen stays finished ----------
     The transitions are told once, on the way down. After that each section is one normal screen with its result, so the way back up is short:
     You play (photos laid, drifting), We are built for big games (the whole sentence over the turning photos), Selected work, Editing (the finished photo), About (the portrait). A reload tells everything again.
     Sections shrink only where it cannot be seen: the stage on screen keeps its exact place and the scroll is corrected by the same amount */
  const short = { rb: false, ed: false, ab: false }, seen1 = { ed: false, ab: false }; let abHold = 0, abL = 1, still0 = 0, touching = 0, travel = 0, climb = 0, edRun = { from: 1, to: 1, t: 0, d: 1 };
  const edAt = now => lerp(edRun.from, edRun.to, ease(clamp((now - edRun.t) / edRun.d))), edGo = (to, from = edAt(performance.now()), d = clamp(Math.abs(to - from) * 2600, 500, 1900)) => { edRun = { from, to, t: performance.now(), d }; };
  function shorten(what, anchor, at, glide = !at) {   // anchor: what must not move (a section that stays long, or the stage of the one that shrinks). at: or the place to go to
    const st = state, rest = lenis.isScrolling === 'smooth' ? lenis.targetScroll - lenis.animatedScroll : 0, before = anchor?.getBoundingClientRect().top, La = st?.a === 'about' ? st.La : 1;
    if (what.ed && !short.ed) { const L = st?.a === 'editing' && !st.p ? st.La : 1; edGo(1, L); }
    if (what.ab && !short.ab) { const done = La >= ABOUT.wave[1]; abL = La; abHold = performance.now() + (done ? 160 : 450); $('.lou').classList.toggle('soft', !done); }
    for (const [k, el] of [['rb', ribbonEl], ['ed', $('#editing')], ['ab', $('#about')]]) if (what[k] && !short[k]) { short[k] = true; el.classList.add('short'); }
    if (short.rb) for (const t of workTags) { const i = t.firstChild; if (!i.src) i.src = i.dataset.src; }
    history.scrollRestoration = 'manual'; measure(); lenis.resize();
    let y = at ? at() : scrollY + anchor.getBoundingClientRect().top - before;
    if (what.ab && st?.a === 'about' && anchor?.matches('.about .stage') && Math.abs(before) < 1) y = secs.abStop.a0 + La * (secs.abStop.a1 - secs.abStop.a0);   // a phone's text stays at the line it was
    lenis.scrollTo(y, { immediate: true, force: true }); lastY = y; if (Math.abs(rest) > 2 && glide) lenis.scrollTo(y + rest, { lerp: GLIDE });
  }
  // looked at on every frame. When the page is at rest, everything already passed shrinks; on the way up, also the section on screen
  function tidy(y, st, now) {
    if (st.a === 'editing' && !st.p && st.La > .6 && y >= secs.editing.top) seen1.ed = true; if (st.a === 'about' && st.La >= ABOUT.wave[1]) seen1.ed = seen1.ab = true;
    if (short.rb && short.ed && short.ab || now < travel || touching || !gl?.ready || box.open || gal.open) return;
    const rest = now - still0 > 140, touch = matchMedia('(hover:none)').matches; if (touch && !rest) return;   // never move the page under a finger or while it glides
    if (rest && short.rb) { const k = !short.ed && seen1.ed && y <= secs.editing.top - H ? 'ed' : !short.ab && seen1.ab && y <= secs.about.top - H ? 'ab' : null; if (k) return shorten({ [k]: 1 }, ribbonEl); }   // seen, and now below the screen
    if (rest && short.rb && !short.ed && seen1.ed && y < secs.editing.top) return shorten({ ed: 1 }, ribbonEl);
    const going = climb < -H * .06, ab = $('.about .stage'), edS = $('.ed-stage');
    if (st.a === 'about') { const done = st.La >= ABOUT.wave[1]; if (rest || going) { if (!short.ab && (going || done)) shorten({ rb: 1, ed: 1, ab: 1 }, ab); else if (!short.rb || !short.ed) shorten({ rb: 1, ed: 1 }, $('#about')); } return; }
    if (st.a === 'editing' && !st.p) { if (going && !short.ed && y >= secs.editing.top - 1) shorten({ rb: 1, ed: 1 }, edS); else if (rest && !short.rb && y >= secs.editing.top) shorten({ rb: 1 }, $('#editing')); return; }
    if (short.rb || st.a !== 'work' || st.p) return;
    const s = (y - secs.rb.top) / H;
    if (s >= 6.75 && going) { workEl.classList.add('in', 'now'); const gone = -V.rbY; shorten({ rb: 1 }, null, () => secs.rb.top + 2 * H + gone, true); setTimeout(() => workEl.classList.remove('now'), 100); }
    else if (s > 1.9 && climb < -H * .55) { const line = s > 2.6; shorten({ rb: 1 }, null, () => secs.rb.top + (line ? H : 0)); $(line ? '.rb-line' : '.rb-stage').animate([{ opacity: 0 }, { opacity: 1 }], { duration: 420, easing: 'ease-out' }); climb = 0; }   // turned back half way: straight to the sentence, or to the finished wall
  }
  for (const [e, n] of [['touchstart', 1], ['touchend', 0], ['touchcancel', 0]]) addEventListener(e, ev => { touching = n || ev.touches.length; still0 = performance.now(); }, { passive: true });
  new IntersectionObserver(([e]) => { if (e.intersectionRatio > .18) workEl.classList.add('in'); else if (!e.isIntersecting) workEl.classList.remove('in'); }, { threshold: [0, .2] }).observe(workEl);

  const target = id => {
    if (!id || id === 'top') return 0; if (id === 'contact') return maxY;
    if (id === 'work') return short.rb ? secs.rb.top + 2 * H : secs.rb.top + secs.rb.h - H * 1.04;   // Selected work: the end of the ribbon
    const el = document.getElementById(id); if (!el) return null; const s = stops.find(s => s.el === el), a0 = s && (s.go ?? s.a0); return s ? a0 + (s.a1 - a0) * .02 : el.offsetTop;
  };
  // press Pick, Crop or Color (in the list or in the program): the page travels to that moment of the edit
  const stepAt = [.16, .61, .975], toStep = i => { if (short.ed) { edGo(stepAt[i]); if (Math.abs(scrollY - secs.editing.top) > 4) lenis.scrollTo(secs.editing.top, { duration: .9, easing: ease, force: true }); return; } const s = stops.find(x => x.name === 'editing'), y = s.a0 + (s.a1 - s.a0) * stepAt[i]; travel = performance.now() + 2200; lenis.scrollTo(y, { duration: clamp(Math.abs(y - scrollY) / H * 1.1, .9, 2), easing: ease, force: true }); };
  const edStageEl = $('.ed-stage'), modeAt = e => modes.findIndex(m => { const r = m.getBoundingClientRect(); return e.clientX > r.left && e.clientX < r.right && e.clientY > r.top - 4 && e.clientY < r.bottom + 4; });
  edStageEl.addEventListener('click', e => { const li = e.target.closest('.steps li'), i = li ? steps.indexOf(li) : modeAt(e); if (i >= 0) toStep(i); });
  edStageEl.addEventListener('pointermove', e => { edStageEl.style.cursor = e.target.closest('.steps li') || modeAt(e) >= 0 ? 'pointer' : ''; });
  const goto = (id, now) => { const y = target(id); if (y === null) return; if (!now) travel = performance.now() + clamp(Math.abs(y - scrollY) / H * .45, 1.2, 3.4) * 1000 + 60; lenis.scrollTo(y, now ? { immediate: true, force: true } : { duration: clamp(Math.abs(y - scrollY) / H * .45, 1.2, 3.4), easing: ease, force: true }); };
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
  const placeSlot = (sl, sx = 0) => { sl.back.style.transform = sl.front.style.transform = sl.top.style.transform = sx ? `translate3d(${sx.toFixed(1)}px,0,0)` : ''; };
  const show = (sl, on, z) => { sl.back.style.visibility = sl.front.style.visibility = sl.top.style.visibility = on ? 'visible' : 'hidden'; sl.back.style.zIndex = sl.front.style.zIndex = sl.top.style.zIndex = z; };
  // test hook (screenshots): hold photo i, or a change from it at fraction q in direction dir
  let heroHold = false;
  const heroTest = async (i, q = -1, dir = 1) => {
    heroHold = true; heroAt = i; heroClock = 0; slideDir = dir; const cur = slots[front], nxt = slots[1 - front], n = HERO[(i + 1) % HERO.length];
    await heroLoad(HERO[i]); await heroLoad(n); heroDraw(cur, HERO[i]); heroDraw(nxt, n); show(cur, true, 1); cur.front.style.clipPath = cur.top.style.clipPath = '';
    if (q >= 0) { show(nxt, true, 2); slide = q * .9999; } else { show(nxt, false, 1); slide = -1; }
  };
  function hero(dt, active) {
    if (heroHold) dt = 0;
    const W = heroW();
    const running = active && !paused && !box.open && !gal.open && document.visibilityState === 'visible';
    if (running || slide >= 0) heroClock += dt * 1000;
    const cur = slots[front], nxt = slots[1 - front];
    const n = HERO[(heroAt + 1) % HERO.length];
    if (slide < 0 && heroClock >= CONFIG.heroEvery && running && heroLoaded.has(n.id) && heroDraw(nxt, n)) {   // only when both of its layers are drawn
      slide = 0; heroName(nxt, n.alt); heroName(cur, '');
      show(nxt, true, 2); show(cur, true, 1);
    }
    if (slide >= 0) {
      // the new photo slides in over the old one, which moves the same way a little slower: depth, and never a gap between them
      slide += dt * 1000 / CONFIG.heroSlide; const q = clamp(slide), s = slideEase(q), xin = -slideDir * W * (1 - s), xout = slideDir * W * s * .72;
      placeSlot(nxt, xin); placeSlot(cur, xout);
      // the old player is cut where the new photo already covers his photo
      const hide = (W * s * .28).toFixed(1); cur.front.style.clipPath = cur.top.style.clipPath = slideDir > 0 ? `inset(0 0 0 ${hide}px)` : `inset(0 ${hide}px 0 0)`;
      if (q >= 1) {
        show(cur, false, 1); cur.front.style.clipPath = cur.top.style.clipPath = ''; placeSlot(nxt); placeSlot(cur); front = 1 - front; heroAt = (heroAt + 1) % HERO.length;
        heroClock = 0; slide = -1; slideDir = -slideDir; heroNext(heroAt + 1);
      }
    }
    ring.style.strokeDashoffset = (1 - clamp(heroClock / CONFIG.heroEvery)).toFixed(4);
  }

  /* ---------- one loop ---------- */
  let state = null, prev = 0, clock = 0, flow = 0, boost = 0, over = null, glOn = null, ctaLight = false, brandCut = -1, lastY = 0, up = 0, pillOn = false; const pill = $('.pill'), bLight = $('.b-light'), bDark = $('.b-dark'); const cta = $('.cta');
  function tick(ms) {
    requestAnimationFrame(tick); lenis.raf(ms); const gap = ms - prev, dt = Math.min(.05, gap / 1000 || .016); prev = ms; clock += dt; pt.loop = true; pointerFrame(dt);
    const y = clamp(lenis.scroll ?? scrollY, 0, maxY), st = stateAt(y); state = st;
    // the flow clock: everything moves by time; scrolling adds at most half as much again, building up and fading gently
    boost += (clamp(Math.abs(lenis.velocity) / 30) - boost) * (1 - Math.exp(-dt * 2.2));
    flow += dt * (1 + .5 * boost);
    if (gl) gl.vel += (clamp(lenis.velocity / 60, -1, 1) - gl.vel) * .12;

    // hero: runs while any of it is on screen; the ribbon then comes up over it
    const heroVis = y < secs.top.h;
    if (heroVis || !heroOff) { heroPhoto.style.opacity = heroFront.style.opacity = heroTop.style.opacity = heroVis ? '' : 0; heroOff = !heroVis; hero(dt, heroVis); }
    const rbTop = secs.rb.top - y, rbBottom = rbTop + secs.rb.h, rbOn = rbTop < H && rbBottom >= H;   // the ribbon comes in or fills the screen
    // the logo: two copies, cut exactly where the white page passes under it. The bar: away on the way down, back on the way up
    const cut = clamp((rbTop - brandY) / brandH); if (cut !== brandCut) { brandCut = cut; bDark.style.clipPath = `inset(${(cut * 100).toFixed(1)}% 0 0 0)`; bLight.style.clipPath = `inset(0 0 ${((1 - cut) * 100).toFixed(1)}% 0)`; }
    const dy = y - lastY; lastY = y; climb = ms < travel || dy > 0 ? 0 : climb + dy;   // climb: how far the visitor, not the menu, has gone up
     up = dy < 0 ? Math.min(0, up) + dy : dy > 0 ? Math.max(0, up) + dy : up; const want = y < H * .9 ? false : up < -24 ? true : up > 8 ? false : pillOn; if (want !== pillOn) { pillOn = want; pill.classList.toggle('on', want); }
    const lifted = y - (secs.about.top + secs.about.h - H);   // px of footer showing
    if (lifted > H * (isStack() ? .7 : .74) !== ctaLight) { ctaLight = !ctaLight; cta.classList.toggle('light', ctaLight); }
    setNav(lifted > 40 ? 'contact' : rbOn ? ((short.rb ? rbTop < -H * 1.5 : rbBottom < H * 2.2) ? 'work' : null) : short.ab ? (y > secs.about.top - H * .5 ? 'about' : 'editing') : owner[st.p > .5 ? st.b : st.a] || null);

    // sticky stages that the canvas follows
    if (Math.abs(dy) > .3) still0 = ms; V.rbY = Math.min(0, rbBottom - H); const edTop = stageTop('editing', y);
    V.edY = edTop; V.abY = stageTop('about', y);
    if (secs.abOver) { const A = secs.abStop, k = smooth(.05, .9, clamp((y - A.a0) / (A.a1 - A.a0))); aboutIn.style.transform = `translate3d(0,${(-secs.abOver * k).toFixed(1)}px,0)`; }
    // while the photos pour out of the three cards they fly above the page; otherwise the page's own layers are on top
    const ov = st.a === 'work' && st.p > 0 || short.rb && rbBottom > 0 && rbBottom < H; if (ov !== over) { over = ov; $('#gl').style.zIndex = ov ? 3 : ''; }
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
    const on = !!gl?.ready && rbBottom < H && (!short.ab || ms < abHold || edTop > -H); if (on !== glOn) { glOn = on; $('#gl').style.visibility = on ? '' : 'hidden'; }
    pace(gap, on || rbDrawn);
    if (on) gl.frame(st, flow, dt, L);
    tidy(y, st, ms);   // last: this frame is drawn, and what shrinks now looks the same in the next one

  }
  let seen = ''; const look = () => { const k = [root.clientWidth, heroH(), document.body.offsetHeight].join(); if (k !== seen) { seen = k; measure(); } };
  look(); addEventListener('resize', look); new ResizeObserver(look).observe(document.body);
  if (location.hash) goto(location.hash.slice(1), true);
  window.__lou = { heroTest, short, stops: () => stops, goto: y => lenis.scrollTo(y, { immediate: true, force: true }), state: () => state, get gl() { return gl; }, V, secs: () => secs };
  requestAnimationFrame(ms => { prev = ms; tick(ms); });
  heroFirst.then(() => { if (heroDraw(slots[0])) requestAnimationFrame(() => { $('.hero').classList.add('up'); clearTimeout(window.heroWait); }); else $('.hero').classList.add('plain'); });   // the photo and the colours come in behind the heading

  await awake;
  const keep = (k, v) => { try { if (v) sessionStorage.setItem(k, v); return sessionStorage.getItem(k); } catch { return '1'; } };
  // Something did not load or did not start. First the files are asked for again, past any old copy (a visit while the site is being updated), and the
  // page starts again. Only if that fails too comes the still version, and only for this load: the next reload always tries the full site
  const fail = async (e, again = true) => { console.error(e);
    if (again && keep('louarte-retry') !== '1' && Date.now() - keep('louarte-retry') > 60000) { keep('louarte-retry', Date.now()); await window.freshFiles(); return location.reload(); }
    keep('louarte-still', Date.now()); if (keep('louarte-still') !== '1') location.reload(); };
  // a phone short of memory can drop the 3D part: start it again once, and if it happens again stay with the still version
  for (const c of [$('.rb-gl'), $('#gl')]) c.addEventListener('webglcontextlost', () => { c.style.visibility = 'hidden'; if (keep('louarte-lost') === '1' || Date.now() - keep('louarte-lost') < 120000) return fail('3D lost twice', false); keep('louarte-lost', Date.now()); const again = () => location.reload(); document.hidden ? document.addEventListener('visibilitychange', again, { once: true }) : again(); });
  try {
    const [{ mountRibbon }, { Cards }, gpu] = await Promise.all([import('./ribbon.js'), import('./cards.js'), import('./gpu.js')]); pace = gpu.pace; await pause();
    ribbon = await mountRibbon(ribbonEl, { photos: RIBBON.map(id => `photos/card/${id}.webp`) }); $('.rb-gl').classList.add('up'); await pause();
    const g = new Cards($('#gl'), { small, shared: V }); await pause(); g.size(W, H, isStack()); await g.load(all, cardUrl, undefined, { stamp: CONFIG.stamp, edit: EDIT });
    gl = g; measure(); gl.ready = true; readHisto(); $('.lou').loading = 'eager';
  } catch (e) { fail(e); }
}
