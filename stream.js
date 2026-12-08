// stream(): the one way cards travel from one shape to another.
// - A card's delay depends only on its place in the line (k of n). About a third of the line is in the air at once;
//   the others are still in the old shape or already in the new one.
// - Every card follows the same path, so the line stays one clear ribbon.
// - A card faces along the path like a page, bends like thick paper while it moves fast, and lands flat.
// No random delays, directions or spins.
import { Vector3, Quaternion, Matrix4 } from './vendor/three.module.min.js';

export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const smoothstep = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
// smooth start and landing, no overshoot
export const glide = s => { const q = s * s * s * (s * (s * 6 - 15) + 10); return s * .3 + q * .7; };
// leaves at speed v0 and lands at speed v1 (to hand over to something that is already moving)
export const launch = (v1, v0 = 0) => s => (3 - 2 * s) * s * s + v0 * s * (1 - s) * (1 - s) + v1 * (s - 1) * s * s;

// timing for k of n with a fraction `air` of the line moving at once
export function timing(k, n, air = 1 / 3) {
  const dur = air * n / ((n - 1) + air * n), step = (1 - dur) / Math.max(1, n - 1);
  return { start: k * step, dur, step };
}
export const localProgress = (P, k, n, air = 1 / 3) => { const T = timing(k, n, air); return clamp((P - T.start) / T.dur); };

// A path sampled into points; at(u) gives the point and the direction at fraction u of its length
export class Path {
  constructor(points) {
    const L = [0]; for (let i = 1; i < points.length; i++) L.push(L[i - 1] + points[i].distanceTo(points[i - 1]));
    this.pts = points; this.L = L; this.length = L[L.length - 1]; this.start = points[0]; this.end = points[points.length - 1];
  }
  at(u, p, t) {
    const d = clamp(u) * this.length, L = this.L; let lo = 0, hi = L.length - 1;
    while (hi - lo > 1) { const m = (lo + hi) >> 1; if (L[m] < d) lo = m; else hi = m; }
    const a = this.pts[lo], b = this.pts[hi], k = (d - L[lo]) / Math.max(1e-6, L[hi] - L[lo]);
    p.lerpVectors(a, b, k); t.subVectors(b, a).normalize(); return p;
  }
}

// A card standing like a page: its face across the direction of travel (turned by `fan`), its top towards `up`
const _x = new Vector3(), _y = new Vector3(), _z = new Vector3(), _m = new Matrix4(), _f = new Quaternion();
export function pageQuat(q, dir, up, fan = 0) {
  _z.copy(dir); if (fan) _z.applyQuaternion(_f.setFromAxisAngle(up, fan)); _z.normalize();
  _y.copy(up).addScaledVector(_z, -up.dot(_z)); if (_y.lengthSq() < 1e-6) _y.set(0, 1, 0); _y.normalize();
  _x.crossVectors(_y, _z); _m.makeBasis(_x, _y, _z); return q.setFromRotationMatrix(_m);
}

const _p = new Vector3(), _t = new Vector3(), _d = new Vector3(), _q = new Quaternion(), UP = new Vector3(0, 1, 0);
const speed = (f, s) => { const a = Math.max(0, s - .002), b = Math.min(1, s + .002); return (f(b) - f(a)) / (b - a); };

// stream(out, k, n, from, to, path, P, opts)
//   from, to: the card's pose in the two shapes {p, q, s}
//   path:     a Path every card shares
//   P:        progress of the whole line, 0..1
//   out gets p, q, s, bend (0..1) and m (0..1, this card's own progress)
export function stream(out, k, n, from, to, path, P, opts = {}) {
  const s = localProgress(P, k, n, opts.air), up = opts.up ?? UP;
  out.m = s; out.bend = 0;
  if (s <= 0) { out.p.copy(from.p); out.q.copy(from.q); out.s = from.s; return out; }
  if (s >= 1) { out.p.copy(to.p); out.q.copy(to.q); out.s = to.s; return out; }
  const ease = opts.ease ?? glide, g = ease(s);
  path.at(g, _p, _t);
  // the path's ends meet each card's own place in the two shapes
  const w0 = 1 - smoothstep(0, opts.leave ?? .2, s), w1 = smoothstep(1 - (opts.land ?? .18), 1, s);
  out.p.copy(_p).addScaledVector(_d.subVectors(from.p, path.start), w0).addScaledVector(_d.subVectors(to.p, path.end), w1);
  pageQuat(_q, _t, up, opts.fan);
  out.q.copy(from.q).slerp(_q, smoothstep(0, opts.turn ?? .16, s)); out.q.slerp(to.q, w1);
  out.s = (from.s + (to.s - from.s) * smoothstep(0, opts.grow ?? .45, s)) * (1 - (1 - (opts.mid ?? 1)) * Math.sin(Math.PI * s) ** .8);
  // thick paper: bends with speed, flat again when it lands
  out.bend = clamp(speed(ease, s) / 1.6) * (1 - w1) * smoothstep(0, .12, s);
  return out;
}

// The default path between any two shapes: the same soft arc for every card (lifted towards the viewer), no randomness
export function streamArc(out, k, n, from, to, P, opts = {}) {
  const s = localProgress(P, k, n, opts.air);
  out.m = s; out.bend = 0;
  if (s <= 0) { out.p.copy(from.p); out.q.copy(from.q); out.s = from.s; return out; }
  if (s >= 1) { out.p.copy(to.p); out.q.copy(to.q); out.s = to.s; return out; }
  const g = glide(s), lift = Math.sin(Math.PI * g), L = opts.lift ?? 1.1, Y = opts.rise ?? .3;
  out.p.lerpVectors(from.p, to.p, g); out.p.z += lift * L; out.p.y += lift * Y;
  _t.subVectors(to.p, from.p); const c = Math.cos(Math.PI * g) * Math.PI; _t.z += c * L; _t.y += c * Y; if (_t.lengthSq() < 1e-6) _t.set(1, 0, 0);
  pageQuat(_q, _t, UP, opts.fan ?? .6);
  out.q.copy(from.q).slerp(_q, smoothstep(0, .3, s)); out.q.slerp(to.q, smoothstep(.7, 1, s));
  out.s = from.s + (to.s - from.s) * g;
  out.bend = clamp(speed(glide, s) / 1.6) * (1 - smoothstep(.82, 1, s)) * smoothstep(0, .12, s);
  return out;
}
