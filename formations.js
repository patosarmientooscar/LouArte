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

// ---------- work: the cards wait behind the three cards of Selected work (drawn by the ribbon), ready to pour into the program ----------
const AIR = 1 / 3;
// V.wk: the same three places as the ribbon's last frame (workCards in ribbon.js); V.rbY: how far the ribbon has scrolled away (px)
function workStack(o, i, V) {
  const c = V.wk, l = i % 3, n = Math.floor(i / 3);
  toWorld(o, V, { x: V.W / 2 + (l - 1) * c.dx, y: c.y + (l - 1) * c.dy, w: c.k * .985 }, V.rbY || 0); o.p.z = -.02 - n * .004; o.q.identity();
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

// ---------- about: the cards become Lourenço's silhouette, then his photo ----------
// Tiles cover the portrait with 4:5 cells, finer on the curls, the hands and the camera. They carry sports photos clipped to his
// silhouette; then his photo comes through them in one soft wave from the camera outwards (card shader, uWave). No tile turns.
export const LOU = { w: 1159, h: 1932, focusY: .12, cam: [250, 1150] };
// where the portrait sits (px): a framed picture on the right, or at the top on a phone
export const louBox = V => {
  const bar = V.W <= 820 ? 64 : 84, h = V.stack ? V.H * .4 : Math.min((V.H - bar) * .74, V.W * .5), w = h * .74;
  const cx = V.stack ? V.W / 2 : V.W * .72, cy = V.stack ? bar + 18 + h / 2 : bar + (V.H - bar) / 2;
  return { x0: cx - w / 2, y0: cy - h / 2, x1: cx + w / 2, y1: cy + h / 2 };
};
let TILES = null;
export function tiles(V, mask) {
  const key = V.W + 'x' + V.H + V.stack;
  if (TILES && TILES.key === key) return TILES;
  const P = louBox(V), Pw = P.x1 - P.x0, Ph = P.y1 - P.y0;
  const k = Math.max(Pw / LOU.w, Ph / LOU.h), ox = (Pw - LOU.w * k) / 2, oy = (Ph - LOU.h * k) * LOU.focusY;
  const cols0 = 4, rows0 = 4, cw0 = Pw / cols0, ch0 = cw0 * 1.25;   // the last row may pass the frame a little; the shader trims it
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
export const ABOUT = { close: [.03, .17], wave: [.14, .6] };
// i: instance (0..count-1). Cards i < N are the travelling cards; the rest are pieces.
export function about(o, i, L, t, V) {
  const Ts = V.tiles; if (!Ts) return;
  const T = Ts.list[i]; if (!T) { o.s = 0; return; }
  const close = smooth(ABOUT.close[0], ABOUT.close[1], L);
  tilePlace(o, T, V, V.abY || 0, .93 + .073 * close); o.p.y += Math.sin(t * 1.25) * .006 * (1 - close);
  o.sq = close; o.lou = 1; o.clip = 1;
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
  work(o, i, L, t, V) { workStack(o, i, V); },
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
const atLou = (V, dx = 0, dy = 0, z = 0) => { const c = mid(V, louBox(V), z); return [c.x + dx, c.y + dy, z]; };
const OPT = { air: AIR, leave: .24, land: .3, turn: .2, grow: .5, fan: .85 };   // fan: a page turned towards the viewer, never edge-on
const tA = pose(), tB = pose();
export const TRANSITIONS = {
  // the three cards of Selected work pour into the program, like importing files
  'work>editing'(i, A, B, p, t, V, out) {
    const G = V.ed; if (!G) { out.p.copy(B.p); out.q.copy(B.q); out.s = B.s; out.m = 1; out.bend = 0; return; }
    const vx = X(V, G.viewer.x + G.viewer.w / 2), vy = Y(V, G.viewer.y + G.viewer.h / 2 + (V.edY || 0)), T = timing(i, N, .42), u = clamp((p * 1.02 - T.start) / T.dur), m = smooth(0, 1, u), q = 1 - m;
    // dealt from the top of each pile, they join above the program, and every photo finds its cell
    tA.p.set(A.p.x * .9 + vx * .1, A.p.y - .25, 1); tB.p.set(vx + (B.p.x - vx) * .5, vy + 1.1, 1.1);
    out.p.set(0, 0, 0).addScaledVector(A.p, q * q * q).addScaledVector(tA.p, 3 * q * q * m).addScaledVector(tB.p, 3 * q * m * m).addScaledVector(B.p, m * m * m);
    out.q.setFromEuler(e.set(.5 * Math.sin(Math.PI * m), (.35 - .35 * (i % 3)) * Math.sin(Math.PI * m), 0)); out.s = A.s + (B.s - A.s) * smooth(0, .8, u); out.m = m; out.bend = Math.sin(Math.PI * m) * .9;
  },
  // the finished photo leaves as a card, the thumbnails follow it, and they go to build Lourenço
  'editing>about'(i, A, B, p, t, V, out) {
    const k = i === SEL ? 0 : (i < SEL ? i : i - 1) + 1;
    const path = pathOf('e>a', V, V => { const G = V.ed, vx = G ? X(V, G.viewer.x + G.viewer.w / 2) : -2, vy = G ? Y(V, G.viewer.y + G.viewer.h / 2) : 0, b = atLou(V);
      return [[vx, vy, .4], [vx + 1.5, vy + 1.2, 2.2], [b[0] - .6, b[1] + 1.2, 1.6], b]; });
    stream(out, k, N, A, B, path, p, { ...OPT, leave: .26, land: .5, grow: .2, mid: 1.7 });   // thumbnails grow to full cards in the air
  },
  // the portrait opens into cards again; they leave in line and form the distant ring
  'about>contact'(i, A, B, p, t, V, out) {
    const path = pathOf('a>c', V, V => { const a = atLou(V, 0, 0, .2), b = new Vector3(); far(tB, 0, 0, V); b.copy(tB.p);
      return [a, [a[0] - .8, a[1] + 1.2, 2], [b.x + 2.4, b.y + .8, -3], [b.x + .6, b.y, b.z + 1.5]]; });
    stream(out, i, N, A, B, path, AC.P(p), { ...OPT, air: AC.air, leave: .3, land: .45 });
  },
};
// about>contact: the portrait breaks up quickly so it is gone before the contact heading arrives
export const AC = { air: .45, P: p => clamp((p - .04) / .66), leaveAt: i => .04 + .66 * timing(i, N, .45).start };
