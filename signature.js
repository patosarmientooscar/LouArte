// "Lourenço" written with a marker: centre lines drawn by hand, then timed and weighted like a real pen.
// Units: x-height = 1, baseline y = 0, y up. build() returns dense samples along the gesture.

// One continuous gesture for the word, then the pen lifts for the cedilla flick.
const MAIN = [
  // L: entry, loop over the top, down the stem, curl at the foot, out along the baseline
  [0.1, 1.55], [0.5, 2.2], [0.86, 2.62], [0.74, 2.8], [0.5, 2.62], [0.42, 2.05], [0.33, 1.15], [0.2, 0.38], [0.04, 0.0],
  [-0.2, 0.02], [-0.16, 0.2], [0.08, 0.06], [0.48, -0.12], [0.98, -0.04],
  // o
  [1.32, 0.42], [1.5, 0.92], [1.3, 0.94], [1.12, 0.55], [1.2, 0.08], [1.45, 0.02], [1.62, 0.42], [1.54, 0.88],
  [1.72, 0.8], [1.98, 0.86],
  // u
  [2.0, 0.42], [2.1, 0.02], [2.34, 0.1], [2.5, 0.55], [2.56, 0.94], [2.52, 0.36], [2.62, 0.02], [2.84, 0.14],
  // r
  [3.0, 0.68], [3.04, 0.97], [3.12, 0.84], [3.28, 0.98], [3.42, 0.9], [3.4, 0.42], [3.44, 0.04], [3.58, 0.04],
  // e
  [3.82, 0.3], [3.98, 0.64], [3.88, 0.9], [3.7, 0.72], [3.72, 0.26], [3.9, 0.02], [4.12, 0.1],
  // n
  [4.26, 0.6], [4.3, 0.94], [4.3, 0.42], [4.28, 0.02], [4.36, 0.52], [4.56, 0.92], [4.74, 0.74], [4.72, 0.28], [4.84, 0.02], [5.02, 0.12],
  // c
  [5.24, 0.56], [5.44, 0.86], [5.38, 0.98], [5.18, 0.9], [5.04, 0.54], [5.08, 0.14], [5.28, 0.0], [5.52, 0.12],
  // o, then the long dry exit
  [5.76, 0.52], [5.96, 0.92], [5.76, 0.95], [5.6, 0.6], [5.66, 0.12], [5.9, 0.04], [6.08, 0.44], [5.98, 0.88],
  [6.2, 0.78], [6.7, 0.52], [7.4, 0.24], [8.1, 0.08],
];
const CEDILLA = [[5.2, -0.04], [5.3, -0.26], [5.2, -0.44], [5.04, -0.42]];
const SLANT = .26, SPREAD = 1.24;
// the lowercase run is spread out from the foot of the L
const spread = P => P.map(([x, y]) => [x > 1 ? 1 + (x - 1) * SPREAD : x, y]);

// centripetal Catmull-Rom through the control points
function spline(P, per = 14) {
  const out = [], n = P.length, g = i => P[Math.max(0, Math.min(n - 1, i))];
  for (let i = 0; i < n - 1; i++) {
    const p0 = g(i - 1), p1 = g(i), p2 = g(i + 1), p3 = g(i + 2);
    const d = (a, b) => Math.max(1e-4, Math.pow(Math.hypot(b[0] - a[0], b[1] - a[1]), .5));
    const t0 = 0, t1 = d(p0, p1), t2 = t1 + d(p1, p2), t3 = t2 + d(p2, p3);
    for (let k = 0; k < per; k++) {
      const t = t1 + (t2 - t1) * k / per, L = (a, b, ta, tb) => [(tb - t) / (tb - ta) * a[0] + (t - ta) / (tb - ta) * b[0], (tb - t) / (tb - ta) * a[1] + (t - ta) / (tb - ta) * b[1]];
      const A1 = L(p0, p1, t0, t1), A2 = L(p1, p2, t1, t2), A3 = L(p2, p3, t2, t3), B1 = L(A1, A2, t0, t2), B2 = L(A2, A3, t1, t3);
      out.push(L(B1, B2, t1, t2));
    }
  }
  out.push(P[n - 1]); return out;
}

// pen dynamics: fast on long strokes, slow in tight turns; slow means more ink
function stroke(P, startT) {
  const pts = spline(spread(P)).map(([x, y]) => [x + y * SLANT, y]), n = pts.length, S = [0];
  for (let i = 1; i < n; i++) S.push(S[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
  const curv = pts.map((p, i) => {
    if (i === 0 || i === n - 1) return 0; const a = pts[i - 1], b = pts[i + 1];
    const h1 = Math.atan2(p[1] - a[1], p[0] - a[0]), h2 = Math.atan2(b[1] - p[1], b[0] - p[0]); let d = Math.abs(h2 - h1); if (d > Math.PI) d = 2 * Math.PI - d;
    return d / Math.max(1e-3, (S[i + 1] - S[i - 1]) / 2);
  });
  // smooth the curvature so speed changes like a hand, not a machine
  const sm = curv.map((_, i) => { let s = 0, w = 0; for (let k = -6; k <= 6; k++) { const j = i + k; if (j < 0 || j >= n) continue; const q = 1 - Math.abs(k) / 7; s += curv[j] * q; w += q; } return s / w; });
  const speed = sm.map((c, i) => { const ramp = Math.min(1, S[i] / .25) * .7 + .3; return ramp / (1 + c * .55); });
  const T = [0]; for (let i = 1; i < n; i++) T.push(T[i - 1] + (S[i] - S[i - 1]) / ((speed[i] + speed[i - 1]) / 2));
  return pts.map((p, i) => ({ x: p[0], y: p[1], s: S[i], u: S[i] / S[n - 1], t: startT + T[i], v: speed[i] }));
}

export function build() {
  const a = stroke(MAIN, 0), lift = a[a.length - 1].t * .035, b = stroke(CEDILLA, a[a.length - 1].t + lift);
  const T = b[b.length - 1].t, vmax = Math.max(...a.map(p => p.v));
  const all = [a, b].map((st, k) => st.map(p => {
    const slow = 1 - p.v / vmax;
    // thicker where it slows, a small blob where the pen lands, thinner and drier as the ink runs out
    let w = .038 + Math.pow(slow, 1.6) * .056 + Math.exp(-p.s * 14) * .022;
    if (k === 0) w *= 1 - Math.max(0, p.u - .9) * 4.5;
    if (k === 1) w *= .9 - p.u * .35;
    return { ...p, t: p.t / T, w, dry: k === 0 ? Math.max(0, (p.u - .86) / .14) : p.u * .5 };
  }));
  // centre and measure
  const xs = all.flat().map(p => p.x), ys = all.flat().map(p => p.y);
  const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys), cx = (x0 + x1) / 2, cy = (y0 + y1) / 2;
  for (const p of all.flat()) { p.x -= cx; p.y -= cy; }
  return { strokes: all, width: x1 - x0, height: y1 - y0 };
}

// Where the pen is at time t (0..1): position and direction, for the cards that chase it
export function penAt(sig, t) {
  for (const st of sig.strokes) {
    if (t > st[st.length - 1].t) continue;
    let i = 1; while (i < st.length - 1 && st[i].t < t) i++;
    const a = st[i - 1], b = st[i], k = Math.min(1, Math.max(0, (t - a.t) / Math.max(1e-6, b.t - a.t)));
    return { x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k, dx: b.x - a.x, dy: b.y - a.y, i };
  }
  const st = sig.strokes[0], p = st[st.length - 1]; return { x: p.x, y: p.y, dx: 1, dy: 0, i: st.length - 1 };
}

// Outline polygons (for the still page and the preview): one closed shape per stroke
export function outline(sig, scale = 1) {
  return sig.strokes.map(st => {
    const L = [], R = [];
    st.forEach((p, i) => {
      const a = st[Math.max(0, i - 1)], b = st[Math.min(st.length - 1, i + 1)], dx = b.x - a.x, dy = b.y - a.y, l = Math.hypot(dx, dy) || 1, nx = -dy / l, ny = dx / l;
      L.push([(p.x + nx * p.w) * scale, -(p.y + ny * p.w) * scale]); R.push([(p.x - nx * p.w) * scale, -(p.y - ny * p.w) * scale]);
    });
    return L.concat(R.reverse());
  });
}
