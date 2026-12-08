// Where every card sits in each chapter. Pure functions: (pose, card, chapter progress, flow clock, viewport) -> pose.
// Units: the visible height at z = 0 is VH (about 6.3). A card is 1 wide and 1.25 tall; scale s makes it s wide.
// t is the flow clock: it runs by time and a scroll adds at most half as much again (main.js).
import { Vector3, Quaternion, Euler } from './vendor/three.module.min.js';
import { Path, stream, timing, clamp, smoothstep as smooth } from './stream.js';
export { clamp, smooth };

export const N = 48;                 // the cards that travel the whole page
export const MAXP = 528;             // instances, counting the small pieces Lourenço is built from
export const VH = 2 * 10 * Math.tan(35 * Math.PI / 360);
const TAU = Math.PI * 2, TURN = TAU / 60;   // a ring turns once a minute (basketball, contact)
const e = new Euler(), q1 = new Quaternion(), q2 = new Quaternion(), v = new Vector3(), v2 = new Vector3();
export const hash = (i, s = 0) => { const x = Math.sin(i * 127.1 + s * 311.7) * 43758.5453; return x - Math.floor(x); };
const mod = (a, n) => ((a % n) + n) % n;
const edge = (u, w) => smooth(0, w, u) * smooth(0, w, 1 - u);
export const ease = x => x < .5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
export const pose = () => ({ p: new Vector3(), q: new Quaternion(), s: 1, dim: 0, zoom: 1, sq: 0, bend: 0, mark: 0, lou: 0, clip: 0 });

// ---------- screen <-> world ----------
// px: CSS pixels from the top-left of the viewport. z: depth (the camera is at z = 10).
export const X = (V, px, z = 0) => (px - V.W / 2) * V.u * (10 - z) / 10;
export const Y = (V, py, z = 0) => (V.H / 2 - py) * V.u * (10 - z) / 10;
// The photo half of a split section: left or right half on a desktop, the top 52% on a phone
export const photoHalf = (V, side) => V.stack ? { x0: 0, y0: 0, x1: V.W, y1: V.H * .52 }
  : side === 'left' ? { x0: 0, y0: 0, x1: V.W / 2, y1: V.H } : { x0: V.W / 2, y0: 0, x1: V.W, y1: V.H };
const mid = (V, r, z = 0) => v2.set(X(V, (r.x0 + r.x1) / 2, z), Y(V, (r.y0 + r.y1) / 2, z), z);

// ---------- hero: the photo becomes card 0; the others wait stacked behind it ----------
export const heroCard = V => ({ x: 0, y: V.stack ? .25 : -.12, z: 0, s: V.stack ? Math.min(V.w * .7, 2.25) : 2.4 });
const AIR = 1 / 3;
// The hero's hold: the photo and its cut-out shrink into card 0 (main.js), then hero>wall lays the cards on the floor
export const heroForm = L => clamp(L / .9);
function heroStack(o, i, V) {
  const H = heroCard(V); o.p.set(H.x, H.y, H.z - (i ? .05 + i * .003 : 0)); o.q.identity(); o.s = H.s;
}

// ---------- How we work: photos lying on the floor in perspective, diagonal, rolling slowly sideways ----------
// Tuned so the floor fills the whole screen to its edges; the wrap where a row starts again is always off screen.
export const FLOOR = {
  desk: { cols: 8, rows: 6, s: 2.3, tilt: -1.02, diag: -.46, y: .9, z: -3.2, per: 11 },
  mob: { cols: 6, rows: 8, s: 1.35, tilt: -1.0, diag: -.5, y: .95, z: -2.2, per: 11 },
};
const tableQ = new Quaternion();
function wallFrame(V) {
  const P = V.stack ? FLOOR.mob : FLOOR.desk, s = P.s, gx = s * 1.08, gy = s * 1.25 + s * .08;
  tableQ.setFromEuler(e.set(P.tilt, 0, P.diag, 'XYZ'));
  return { P, s, gx, gy, c: v2.set(0, P.y, P.z) };
}
// slot k of the floor at flow time t (V.tw: the floor's own calm clock)
function floorAt(o, k, t, V) {
  const F = wallFrame(V), P = F.P, c = k % P.cols, r = Math.floor(k / P.cols), span = P.cols * F.gx;
  // sideways, one card width every P.per seconds; every other row is laid half a card along, like bricks
  const u = mod(c * F.gx + t * F.gx / P.per + (r % 2) * F.gx * .5, span);
  v.set(u - span / 2, (r - (P.rows - 1) / 2) * F.gy, 0).applyQuaternion(tableQ);
  o.p.copy(v).add(F.c); o.q.copy(tableQ); o.s = F.s * edge(u / span, .025);
  return o;
}
export function wall(o, i, t, V) { floorAt(o, V.line ? V.line[i] : i, V.tw ?? t, V); }
// The order cards lie down in: card 0 (the hero photo) takes the slot nearest the middle of the screen, the rest
// spread out from there. Set while the hero holds (every card is still stacked behind the photo), so it never shows.
const fl = pose(), cen = new Vector3();
export function lineFromFloor(V, t, cam) {
  const n = N, d = new Array(n), line = V.line || (V.line = new Array(n));
  for (let k = 0; k < n; k++) { floorAt(fl, k, V.tw ?? t, V); cen.copy(fl.p).project(cam); d[k] = [k, Math.hypot(cen.x * V.W / V.H, cen.y + .05) + (fl.s < .2 ? 9 : 0)]; }
  d.sort((a, b) => a[1] - b[1]); for (let i = 0; i < n; i++) line[i] = d[i][0];
  return line;
}

// ---------- the deck: collected one by one, opened slightly into a fan ----------
export function deck(o, i, t, V, cross = 0, cy = null, sc = 1) {
  const m = V.stack, k = V.line ? V.line[i] : i, depth = N - 1 - k, s = (m ? 1.55 : 2.5) * sc;
  const a = mid(V, photoHalf(V, 'left')).clone(), b = mid(V, photoHalf(V, 'right')).clone(), c = a.lerp(b, cross);
  if (cy !== null) c.y = Y(V, cy);
  if (!m) { c.x += .4 * sc; c.y -= 1.05 * sc; } else c.y -= .55 * sc;     // the fan leans up and left from its pivot: centre what you see, below the bar
  const open = (1 + .12 * Math.sin(t * .5)) * (m ? .05 : .055), ang = Math.min(depth, 11) * open - .1;
  const hgt = s * 1.25 * .62;  // the fan turns around a point below the middle, like cards held in a hand
  o.p.set(c.x - Math.sin(ang) * hgt - depth * .004, c.y - hgt * .55 + Math.cos(ang) * hgt, .7 - depth * .014);
  q1.setFromEuler(e.set(.08, -.16, ang)); o.q.copy(q1); o.s = s;
}

// ---------- football: big cards in two columns rolling over a huge drum towards the viewer ----------
function rollFrame(V) {
  const m = V.stack, s = m ? 1.45 : 2.2, gap = s * .05, pitch = s * 1.25 + gap, R = (N / 2) * pitch / TAU;
  const c = mid(V, photoHalf(V, 'right')), zf = m ? .6 : 1.4;
  return { s, gap, pitch, R, x: c.x + (m ? 0 : .1), zc: zf - R, yc: c.y - (m ? .2 : .4) - R * Math.sin(m ? .5 : .62) };
}
export function roll(o, i, t, V) {
  const F = rollFrame(V), j = N - 1 - (V.line ? V.line[i] : i), col = j % 2, row = Math.floor(j / 2);
  // phi: angle from the front of the drum towards its top; the surface comes over the top and down at you
  const phi = mod(row * F.pitch / F.R - t * F.pitch / F.R / 3.2 + .2, TAU) - Math.PI * .5;
  o.p.set(F.x + (col - .5) * (F.s + F.gap), F.yc + F.R * Math.sin(phi), F.zc + F.R * Math.cos(phi));
  o.q.setFromEuler(e.set(-phi, 0, 0));
  o.s = F.s * smooth(-.62, -.44, phi) * (1 - smooth(1.25, 1.45, phi));
}

// ---------- basketball: two wheels, one inside the other, turning opposite ways ----------
const wheelQ = new Quaternion();
export function wheels(o, i, t, V) {
  const m = V.stack, outer = i < 28, n = outer ? 28 : 20, k = outer ? i : i - 28;
  // on a phone both wheels fit the photo area, the outer one just leaving it at the sides
  const Ro = m ? V.w * .56 : 3.75, R = outer ? Ro : Ro * (m ? .56 : .587), s = outer ? (m ? Ro * .3 : 1.08) : (m ? Ro * .22 : .8);
  const th = k / n * TAU + (outer ? 1 : -1) * t * TURN + (outer ? 0 : .25);
  const c = mid(V, photoHalf(V, 'right'));
  wheelQ.setFromEuler(e.set(.1, m ? 0 : -.3, 0));
  v.set(Math.cos(th) * R, Math.sin(th) * R, outer ? 0 : .2).applyQuaternion(wheelQ);
  o.p.set(c.x + (m ? 0 : .55) + v.x, c.y + (m ? -.1 : -.15) + v.y, -1.1 + v.z);
  q1.setFromEuler(e.set(0, 0, th - Math.PI / 2)); o.q.copy(wheelQ).multiply(q1); o.s = s;
}

// ---------- volleyball: a curved net of cards as tall as the screen, sliding sideways ----------
export function net(o, i, t, V) {
  const m = V.stack, rows = 4, cols = 12, r = i % rows, c = Math.floor(i / rows);
  const s = m ? .84 : 1.3, gx = s * 1.06, gy = s * 1.25 + s * .06, span = cols * gx;
  const u = mod(c * gx + t * gx / 5, span), x = u - span / 2, y = (1.5 - r) * gy;
  // now and then the ball touches the net: a soft wave runs out from one point
  const ev = Math.floor(t / 7), te = t - ev * 7, hx = (hash(ev, 3) - .3) * 4, hy = (hash(ev, 4) - .5) * 2;
  const d = Math.hypot(x - hx, y - hy), amp = .42 * Math.exp(-te * .55) * smooth(0, .4, te) * smooth(-1, .5, te * 3.2 - d);
  const w = Math.sin(d * 1.9 - te * 4.2) * amp * Math.exp(-d * .22), dw = Math.cos(d * 1.9 - te * 4.2) * 1.9 * amp * Math.exp(-d * .22);
  const curve = m ? .06 : .045, c0 = mid(V, photoHalf(V, 'right'));
  o.p.set(c0.x + (m ? 0 : .6) + x, c0.y + y + (m ? 0 : -.1), -1.4 + x * x * curve + w);
  const gxw = dw * (x - hx) / (d + .3), gyw = dw * (y - hy) / (d + .3);
  o.q.setFromEuler(e.set(gyw * .9, -(2 * x * curve + gxw * .9), 0)); o.s = s * edge(u / span, .02);
}

// ---------- editing: the contact sheet inside the program, then one frame ----------
export const SEL = 21;   // the card that carries photo 37
const PICKS = [[6, 'no'], [14, 'mark'], [9, 'no'], [33, 'no'], [27, 'mark'], [38, 'no'], [SEL, 'mark']];
export const PICK = { t0: .05, t1: .29, open: [.31, .42], crop: [.44, .66], color: [.68, .95], visits: PICKS };
export const visitAt = j => PICK.t0 + (PICK.t1 - PICK.t0) * (j + .6) / PICKS.length;
// layout in px of the sheet, the big frame and the filmstrip, from the program's measured rectangles
export function edLayout(V) {
  const E = V.ed; if (!E) return null;
  const cols = V.stack ? 8 : 10, rows = Math.ceil(N / cols), vw = E.viewer.w, vh = E.viewer.h;
  const tw = Math.min(vw * .94 / cols, vh * .9 / rows / 1.25), gap = tw * .1, cw = tw - gap;
  const x0 = E.viewer.x + (vw - cols * tw) / 2 + tw / 2, y0 = E.viewer.y + (vh - rows * tw * 1.25) / 2 + tw * .625;
  const bh = vh * .9, bw = Math.min(bh * .8, vw * .9);
  const sh = E.strip.h * .76, sw = sh * .8, sg = sw * .14;
  return {
    cell: k => ({ x: x0 + (k % cols) * tw, y: y0 + Math.floor(k / cols) * tw * 1.25, w: cw }),
    big: { x: E.viewer.x + vw / 2, y: E.viewer.y + vh / 2, w: bw * .999 },
    strip: j => ({ x: E.strip.x + 10 + sw / 2 + j * (sw + sg), y: E.strip.y + E.strip.h / 2, w: sw }),
    stripEnd: E.strip.x + E.strip.w,
  };
}
const toWorld = (o, V, r, dy) => { o.p.set(X(V, r.x), Y(V, r.y + dy), 0); o.s = r.w * V.u; };
export function editing(o, i, L, t, V) {
  const G = edLayout(V); if (!G) return;
  const dy = V.edY || 0, sel = i === SEL, open = smooth(PICK.open[0], PICK.open[1], L);
  o.q.identity(); toWorld(o, V, G.cell(i), dy);
  // the cursor's verdicts: rejects go dark, a few get a mark; after the pick, everything not marked dims
  let dim = 0, mark = 0;
  PICKS.forEach(([k, what], j) => { if (k !== i) return; const at = smooth(visitAt(j) - .004, visitAt(j) + .012, L); if (what === 'no') dim = at * .78; else mark = at; });
  if (!mark) dim = Math.max(dim, smooth(PICK.t1, PICK.t1 + .03, L) * .55);
  o.dim = dim; o.mark = mark * (1 - open);
  if (sel) {
    if (open > 0) { const B = G.big; v.set(X(V, B.x), Y(V, B.y + dy), 0); o.p.lerp(v, ease(open)); o.p.z += Math.sin(open * Math.PI) * .6; o.s += (B.w * V.u - o.s) * ease(open); }
    o.dim = dim * (1 - open);
  } else if (open > 0) {
    const j = i < SEL ? i : i - 1, S = G.strip(j), a = clamp(open * 1.6 - j / N * .6), k = ease(a);
    const fit = 1 - smooth(G.stripEnd - S.w * 1.6, G.stripEnd - S.w * .5, S.x);
    v.set(X(V, S.x), Y(V, S.y + dy), 0); o.p.lerp(v, k); o.p.z += Math.sin(a * Math.PI) * .3;
    o.s += (S.w * V.u * fit - o.s) * k; o.dim = dim * (1 - k) + .12 * k;
  }
}

// ---------- about: the cards become Lourenço, then his portrait ----------
// Tiles cover the photo half with 4:5 cells, finer on the curls, the hands and the camera. Figure tiles carry sports photos
// clipped to his silhouette; background tiles wait inside a nearby figure tile until the portrait spreads.
export const LOU = { w: 1159, h: 1932, focusY: .16, cam: [250, 1150] };
let TILES = null;
export function tiles(V, mask) {
  const key = V.W + 'x' + V.H + V.stack;
  if (TILES && TILES.key === key) return TILES;
  const P = photoHalf(V, 'right'), Pw = P.x1 - P.x0, Ph = P.y1 - P.y0;
  const k = Math.max(Pw / LOU.w, Ph / LOU.h), ox = (Pw - LOU.w * k) / 2, oy = (Ph - LOU.h * k) * LOU.focusY;
  const cols0 = 4, cw0 = Pw / cols0, ch0 = cw0 * 1.25, rows0 = Math.ceil(Ph / ch0 - .02);
  const cover = (x, y, w, h) => { // share of the cell covered by him, from the mask
    if (!mask) return 1; let s = 0, n = 0;
    for (let a = 0; a < 6; a++) for (let b = 0; b < 6; b++) {
      const ix = Math.floor(((x + (a + .5) / 6 * w) - ox) / k / LOU.w * mask.w), iy = Math.floor(((y + (b + .5) / 6 * h) - oy) / k / LOU.h * mask.h);
      s += ix < 0 || iy < 0 || ix >= mask.w || iy >= mask.h ? 0 : mask.d[iy * mask.w + ix] / 255; n++;
    }
    return s / n;
  };
  const fine = (x, y, w, h) => { // the curls, the hands and the camera get the smallest pieces
    const ux = ((x + w / 2) - ox) / k / LOU.w, uy = ((y + h / 2) - oy) / k / LOU.h;
    return (uy > .05 && uy < .35 && ux > .03 && ux < .58) || (uy > .5 && uy < .72 && ux < .5);
  };
  let cells = [];
  for (let r = 0; r < rows0; r++) for (let c = 0; c < cols0; c++) cells.push({ x: c * cw0, y: r * ch0, w: cw0, h: ch0, l: 0 });
  const pr = c => { if (c.l >= 3) return -1; const f = cover(c.x, c.y, c.w, c.h); c.f = f; const edg = f > .03 && f < .97;
    return c.w * c.h * (edg ? 4.2 : f > .5 ? 1 : .22) * (fine(c.x, c.y, c.w, c.h) && f > .03 ? 2.6 : 1); };
  for (const c of cells) c.p = pr(c);
  while (cells.length + 3 <= MAXP) {
    let bi = -1, bp = 0; cells.forEach((c, j) => { if (c.p > bp) { bp = c.p; bi = j; } }); if (bi < 0) break;
    const c = cells.splice(bi, 1)[0], w = c.w / 2, h = c.h / 2;
    for (const [a, b] of [[0, 0], [1, 0], [0, 1], [1, 1]]) { const d = { x: c.x + a * w, y: c.y + b * h, w, h, l: c.l + 1 }; d.p = pr(d); cells.push(d); }
  }
  const camX = ox + LOU.cam[0] * k, camY = oy + LOU.cam[1] * k, far = Math.hypot(Math.max(camX, Pw - camX), Math.max(camY, Ph - camY));
  for (const c of cells) {
    c.f = cover(c.x, c.y, c.w, c.h); c.fig = c.f > .1;
    c.cx = P.x0 + c.x + c.w / 2; c.cy = P.y0 + c.y + c.h / 2;
    c.d = Math.hypot(c.x + c.w / 2 - camX, c.y + c.h / 2 - camY) / far;     // distance from the camera, 0..1
    // the part of the portrait under this cell (texture coordinates, v from the bottom)
    c.u0 = (c.x - ox) / k / LOU.w; c.du = c.w / k / LOU.w; c.dv = c.h / k / LOU.h; c.v0 = 1 - (c.y - oy) / k / LOU.h - c.dv;
  }
  // 48 groups of figure tiles along a snake through the figure; each card lands on the biggest tile of its group
  const fig = cells.filter(c => c.fig), band = ch0 / 2;
  fig.sort((a, b) => { const ra = Math.floor(a.cy / band), rb = Math.floor(b.cy / band); return ra !== rb ? ra - rb : (ra % 2 ? b.cx - a.cx : a.cx - b.cx); });
  const owner = [], head = [];
  for (let g = 0; g < N; g++) {
    const a = Math.floor(g * fig.length / N), b = Math.floor((g + 1) * fig.length / N), grp = fig.slice(a, b);
    let best = grp[0]; for (const c of grp) if (c.w > best.w) best = c;
    head.push(best); for (const c of grp) owner.push([c, g]);
  }
  for (const c of cells) if (!c.fig) { let bd = 1e9, bg = 0; for (const [f, g] of owner) { const d = (f.cx - c.cx) ** 2 + (f.cy - c.cy) ** 2; if (d < bd) { bd = d; bg = g; } } owner.push([c, bg]); }
  const list = head.map((c, g) => ({ ...c, g, parent: g }));
  for (const [c, g] of owner) if (!head.includes(c)) list.push({ ...c, g, parent: g });
  TILES = { key, list, count: list.length, P, figure: fig.length };
  return TILES;
}
// a tile's own place, flat and facing the viewer
function tilePlace(o, T, V, dy, scale = 1) { o.p.set(X(V, T.cx), Y(V, T.cy + dy), 0); o.q.identity(); o.s = T.w * V.u * scale; }
const flipQ = new Quaternion().setFromEuler(new Euler(0, Math.PI, 0));
export const ABOUT = { hold: .2, wave: [.22, .7], close: [.72, .88] };
// i: instance (0..count-1). Cards i < N are the travelling cards; the rest are pieces.
export function about(o, i, L, t, V) {
  const Ts = V.tiles; if (!Ts) return;
  const T = Ts.list[i]; if (!T) { o.s = 0; return; }
  const dy = V.abY || 0, front = (L - ABOUT.wave[0]) / (ABOUT.wave[1] - ABOUT.wave[0]) * 1.3, w = clamp((front - T.d) / .3), flip = smooth(0, .75, w);
  const close = smooth(ABOUT.close[0], ABOUT.close[1], L), breathe = 1 + .012 * Math.sin(t * 1.25) * (1 - flip);
  tilePlace(o, T, V, dy, (.9 + .1 * close) * breathe);
  o.p.y += Math.sin(t * 1.25) * .006 * (1 - flip); o.sq = close; o.lou = 1; o.clip = flip > .5 ? 0 : 1;
  if (!T.fig) { // waits inside a figure tile, then slides out to its place as the wave passes
    const A = Ts.list[T.parent]; const g = smooth(.1, 1, w);
    o.p.set(X(V, A.cx + (T.cx - A.cx) * g), Y(V, A.cy + (T.cy - A.cy) * g + dy), -.02 * (1 - g)); o.s *= g; o.clip = 0;
  }
  q1.setFromEuler(e.set(0, Math.PI * flip, 0)); o.q.copy(q1);
  if (flip >= 1) o.q.copy(flipQ);
}

// ---------- contact: a slow, distant ring behind the heading ----------
export function far(o, i, t, V) {
  const m = V.stack, th = i / N * TAU + t * TURN * .9;
  const r = m ? 2.6 : 4.2, T = q2.setFromEuler(e.set(.42, 0, -.08));
  v.set(Math.cos(th) * r, 0, Math.sin(th) * r).applyQuaternion(T);
  // centred on the top edge of the heading (V.ctY, px): the upper arc turns in the black above it, the rest hides behind the words, never the form
  o.p.set(v.x, v.y + Y(V, (V.ctY ?? V.H * .5) - 10, -7.5), v.z - 7.5);
  q1.setFromEuler(e.set(0, Math.PI / 2 - th, 0)); o.q.copy(T).multiply(q1); o.s = m ? .6 : .82; o.dim = .45;
}

export const FORMATIONS = {
  hero(o, i, L, t, V) { heroStack(o, i, V); },
  wall(o, i, L, t, V) { wall(o, i, t, V); },
  deck(o, i, L, t, V) { deck(o, i, t, V, 0); },
  football(o, i, L, t, V) { roll(o, i, t, V); },
  basketball(o, i, L, t, V) { wheels(o, i, t, V); },
  volleyball(o, i, L, t, V) { net(o, i, t, V); },
  editing(o, i, L, t, V) { editing(o, i, L, t, V); },
  about(o, i, L, t, V) { about(o, i, L, t, V); },
  contact(o, i, L, t, V) { far(o, i, t, V); },
};

// ---------- transitions: every one is stream(), one line of cards on one shared path ----------
const PATHS = new Map();
function catmull(P, per = 48) {
  const out = [], n = P.length, g = j => P[Math.max(0, Math.min(n - 1, j))];
  for (let j = 0; j < n - 1; j++) {
    const p0 = g(j - 1), p1 = g(j), p2 = g(j + 1), p3 = g(j + 2);
    for (let k = 0; k < per; k++) { const s = k / per, s2 = s * s, s3 = s2 * s;
      out.push(new Vector3().addScaledVector(p0, -.5 * s3 + s2 - .5 * s).addScaledVector(p1, 1.5 * s3 - 2.5 * s2 + 1).addScaledVector(p2, -1.5 * s3 + 2 * s2 + .5 * s).addScaledVector(p3, .5 * s3 - .5 * s2)); }
  }
  out.push(P[n - 1].clone()); return out;
}
function pathOf(key, V, make) {
  const id = key + '|' + V.W + 'x' + V.H + '|' + (V.edKey || '');
  let p = PATHS.get(id); if (!p) { if (PATHS.size > 40) PATHS.clear(); p = new Path(catmull(make(V).map(a => new Vector3(...a)))); PATHS.set(id, p); }
  return p;
}
const at = (V, side, dx = 0, dy = 0, z = 0) => { const c = mid(V, photoHalf(V, side), z); return [c.x + dx, c.y + dy, z]; };
const OPT = { air: AIR, leave: .24, land: .3, turn: .2, grow: .5, fan: .85 };   // fan: a page turned towards the viewer, never edge-on
const tA = pose(), tB = pose();
export const TRANSITIONS = {
  // The hero photo, now card 0, leaves first and lies down in the middle of the floor; the others follow it in one line
  // out from behind it and spread over the floor from the middle outwards (V.line, set by lineFromFloor)
  'hero>wall'(i, A, B, p, t, V, out) {
    const path = pathOf('h>w', V, V => { const H = heroCard(V), P = V.stack ? FLOOR.mob : FLOOR.desk;
      return [[H.x, H.y, H.z], [H.x + .3, H.y + .9, 1.6], [H.x - .2, P.y + .2, P.z + 2.6], [0, P.y - .3, P.z + .6]]; });
    stream(out, i, N, A, B, path, p, { ...OPT, leave: .14, land: .4, turn: .25, grow: .55 });
  },
  // the photos on the table are collected one by one into a deck
  'wall>deck'(i, A, B, p, t, V, out) {
    const path = pathOf('wall>deck', V, V => { const w = at(V, 'left', 0, .3, -1.6), d = at(V, 'left', 0, .2, .7); return [w, [w[0] + .9, w[1] + .9, .8], [d[0] + .6, d[1] + .8, 2.2], d]; });
    stream(out, V.line ? V.line[i] : i, N, A, B, path, p, { ...OPT, leave: .3, land: .22 });
  },
  // the deck crosses to the right half, then deals the first sport from the top
  'deck>football'(i, A, B, p, t, V, out) {
    // The two panels meet at a seam that rises up the screen: open black above it on the left, below it on the right.
    // The deck rides the seam up the left half, slips across under the corner, then deals once the right half is open.
    const sm = V.seam ?? V.H * (1 - p), c = ease(smooth(.3, .58, p)), H = V.H;
    let cy;
    if (V.stack) { const f = H * .26 - (H - sm), g = sm + H * .26; cy = f + (g - f) * c; }
    else { const hp = 220, yl = Math.min(H * .5, sm - hp), yr = Math.max(H * .5, sm + hp); cy = yl + (yr - yl) * c; }
    deck(tA, i, t, V, V.stack ? 0 : c, cy, 1 - .28 * Math.sin(Math.PI * c));
    const k = N - 1 - (V.line ? V.line[i] : i), P = clamp((p - .56) / .44);
    const path = pathOf('deck>football', V, V => { const d = at(V, 'right', 0, .2, .8), r = at(V, 'right', 0, -.4, 1.2); return [d, [d[0] - .2, d[1] + 1.1, 2.4], [r[0] + .2, r[1] + 1.6, 2.2], r]; });
    stream(out, k, N, tA, B, path, P, { ...OPT, leave: .2, land: .4 });
  },
  // the roll unrolls into the wheels
  'football>basketball'(i, A, B, p, t, V, out) {
    const path = pathOf('f>b', V, V => { const a = at(V, 'right', 0, -.6, 1.2), b = at(V, 'right', .55, 0, -1); return [a, [a[0] - .6, a[1] + 1, 2.4], [b[0] - 1.6, b[1] + .8, 1], b]; });
    stream(out, N - 1 - (V.line ? V.line[i] : i), N, A, B, path, p, { ...OPT, leave: .3, land: .4 });
  },
  // the wheels open into the net
  'basketball>volleyball'(i, A, B, p, t, V, out) {
    const path = pathOf('b>v', V, V => { const a = at(V, 'right', .55, 0, -1), b = at(V, 'right', .6, 0, -1.2); return [a, [a[0] - 1.4, a[1] + 1.4, 1.6], [b[0] + .8, b[1] - .6, 1.2], b]; });
    stream(out, i, N, A, B, path, p, { ...OPT, leave: .32, land: .42 });
  },
  // the net feeds its cards in one line into the program, like importing files
  'volleyball>editing'(i, A, B, p, t, V, out) {
    const G = V.ed; if (!G) { out.p.copy(B.p); out.q.copy(B.q); out.s = B.s; out.m = 1; out.bend = 0; return; }
    const path = pathOf('v>e', V, V => { const a = at(V, 'right', .2, .2, -1), vx = X(V, G.viewer.x + G.viewer.w / 2), vy = Y(V, G.viewer.y + G.viewer.h / 2);
      return [a, [a[0] - 1.2, a[1] + 1.2, 1.8], [vx + 2, vy + 1.2, 1.6], [vx, vy + .3, .4]]; });
    stream(out, i, N, A, B, path, p, { ...OPT, leave: .3, land: .45 });
  },
  // the finished photo leaves as a card, the thumbnails follow it, and they go to build Lourenço
  'editing>about'(i, A, B, p, t, V, out) {
    const k = i === SEL ? 0 : (i < SEL ? i : i - 1) + 1;
    const path = pathOf('e>a', V, V => { const G = V.ed, vx = G ? X(V, G.viewer.x + G.viewer.w / 2) : -2, vy = G ? Y(V, G.viewer.y + G.viewer.h / 2) : 0, b = at(V, 'right', 0, 0, 0);
      return [[vx, vy, .4], [vx + 1.5, vy + 1.2, 2.2], [b[0] - .6, b[1] + 1.2, 1.6], b]; });
    stream(out, k, N, A, B, path, p, { ...OPT, leave: .26, land: .5, grow: .2, mid: 1.7 });   // thumbnails grow to full cards in the air
  },
  // the portrait opens into cards again; they leave in line and form the distant ring
  'about>contact'(i, A, B, p, t, V, out) {
    const path = pathOf('a>c', V, V => { const a = at(V, 'right', 0, 0, .2), b = new Vector3(); far(tB, 0, 0, V); b.copy(tB.p);
      return [a, [a[0] - .8, a[1] + 1.2, 2], [b.x + 2.4, b.y + .8, -3], [b.x + .6, b.y, b.z + 1.5]]; });
    stream(out, i, N, A, B, path, AC.P(p), { ...OPT, air: AC.air, leave: .3, land: .45 });
  },
};
// about>contact: the portrait breaks up quickly so it is gone before the contact heading arrives
export const AC = { air: .45, P: p => clamp((p - .04) / .66), leaveAt: i => .04 + .66 * timing(i, N, .45).start };
