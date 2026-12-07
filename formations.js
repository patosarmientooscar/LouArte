// Where every card sits in each chapter. Pure functions: (card, chapter progress, clock, viewport) -> pose.
// Units: the visible height at z = 0 is about 6.3. A card is 1 wide and 1.25 tall.
import { Vector3, Quaternion, Euler } from './vendor/three.module.min.js';

export const N = 48;
const TAU = Math.PI * 2;
const e = new Euler(), q1 = new Quaternion(), v = new Vector3();
export const hash = (i, s = 0) => { const x = Math.sin(i * 127.1 + s * 311.7) * 43758.5453; return x - Math.floor(x); };
export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const mod = (a, n) => ((a % n) + n) % n;
const edge = (u, w) => smooth(0, w, u) * smooth(0, w, 1 - u);
export const pose = () => ({ p: new Vector3(), q: new Quaternion(), s: 1, dim: 0, flat: 0, zoom: 1, sq: 0 });

const tiltHero = new Quaternion(), tiltFloor = new Quaternion();

function ring(o, i, a, vw, { r, x = 0, y, tiltX, tiltZ, s, yaw }) {
  const th = i / N * TAU + a;
  v.set(Math.cos(th) * r, 0, Math.sin(th) * r);
  tiltHero.setFromEuler(e.set(tiltX, 0, tiltZ));
  o.p.copy(v).applyQuaternion(tiltHero); o.p.y += y; o.p.x += x;
  q1.setFromEuler(e.set(0, Math.PI / 2 - th + yaw, 0));
  o.q.copy(tiltHero).multiply(q1);
  o.s = s;
}

// A tight deck, used only for the opening burst
export function deck(o, i) {
  o.p.set((hash(i) - .5) * .12, (hash(i, 1) - .5) * .12, i * .012);
  o.q.setFromEuler(e.set(0, 0, (hash(i, 2) - .5) * .5)); o.s = 1.5; o.dim = 0; o.flat = 0; o.zoom = 1;
}

export const portrait = V => V.tall
  ? { s: V.w * .108, x: 0, y: .98 }
  : { s: .545, x: V.w / 2 - 3 * .545 - V.w * .028, y: -.43 };

export const FORMATIONS = {
  // The ring circles the name
  top(o, i, L, t, V) {
    const m = V.tall;
    ring(o, i, t * .1 + L * .9, V.w, m
      ? { r: 2.5, y: .1, tiltX: .95, tiltZ: -.35, s: .62, yaw: .85 }
      : { r: Math.min(5.2, V.w * .43), y: .32, tiltX: .36, tiltZ: -.13, s: .98, yaw: .85 });
  },
  // A field of photos, driven downfield by the scroll
  football(o, i, L, t, V) {
    const cols = V.tall ? 6 : 8, rows = N / cols, c = i % cols, r = Math.floor(i / cols);
    const u = mod(r / rows + (c % 2) * .5 / rows - L * .16 - t * .006, 1);
    const gx = 1.16, gy = 1.42;
    v.set((c - (cols - 1) / 2) * gx, (u - .5) * rows * gy, 0);
    tiltFloor.setFromEuler(e.set(V.tall ? -.72 : -.86, 0, V.tall ? .3 : -.2));
    o.p.copy(v).applyQuaternion(tiltFloor);
    o.p.x += V.tall ? 0 : V.w * .1; o.p.y += V.tall ? 1.15 : 1.12; o.p.z += V.tall ? -2.2 : -1.9;
    // keep the menu and the giant word clear: cards shrink away before they reach them
    const sy = o.p.y * 10 / (10 - o.p.z), sx = o.p.x * 10 / (10 - o.p.z);
    const clear = V.tall ? smooth(-2.05, -1.55, sy) * smooth(2.0, 2.45, 4.65 - sy) : smooth(-1.5, -1.0, sy) * smooth(2.0, 2.5, 4.6 - sy) * smooth(-V.w * .35, -V.w * .29, sx + Math.max(0, sy) * 1.2);
    o.q.copy(tiltFloor); o.s = 1.04 * edge(u, .07) * (clear < .35 ? 0 : smooth(.35, 1, clear));
  },
  // One long jump shot: every card is a point on the arc of the ball
  basketball(o, i, L, t, V) {
    // two balls in the air: the shot, and the rebound under it
    const m = V.tall, two = i % 2, n = N / 2, u = mod(Math.floor(i / 2) / n + (two ? -1 : 1) * (L * .13 + t * .009) + two * .02, 1);
    const w = m ? (two ? 3.6 : 4.8) : V.w * (two ? .56 : .98), h = m ? (two ? 2.3 : 3.7) : (two ? 2.15 : 3.5);
    const x = (u - .5) * w;
    o.p.set(x + (m ? 0 : two ? V.w * .06 : V.w * .02), (m ? -1.45 : -1.35) + h * 4 * u * (1 - u), (m ? -2.2 : -1.6) + (two ? .5 : 0) + (u - .5) * 1.6);
    const slope = Math.atan2(h * 4 * (1 - 2 * u), w);
    q1.setFromEuler(e.set(0, .5, 0));
    o.q.setFromEuler(e.set(0, 0, slope * .7)).multiply(q1);
    o.s = (m ? .7 : two ? .92 : 1.16) * edge(u, .08);
  },
  // A net of photos that takes the hit and ripples
  volleyball(o, i, L, t, V) {
    const rows = 3, cols = 16, r = i % rows, c = Math.floor(i / rows), m = V.tall;
    const gx = m ? 1.22 : 1.02, u = mod(c / cols - L * .05 - t * .005, 1);
    const x = (u - .5) * cols * gx, y = (1 - r) * gx * 1.25;
    const hx = Math.sin(L * 2.6) * V.w * .3, d = Math.hypot(x - hx, y * .8);
    const ph = d * 1.5 - L * 6 - t * 1.5, amp = .62 * Math.exp(-d * .26);
    const z = Math.sin(ph) * amp, dz = Math.cos(ph) * 1.5 * amp / (d + .4);
    const curve = m ? .05 : .035;
    o.p.set(x, y + (m ? .5 : .86), z + x * x * curve - (m ? 1.6 : 1.1));
    o.q.setFromEuler(e.set(dz * y * .8, -(dz * (x - hx)) - 2 * x * curve, 0));
    o.s = (m ? 1.14 : .9) * edge(u, .04);
  },
  // Contact sheet, then one frame survives. L runs 0..1 over the whole edit.
  editing(o, i, L, t, V) {
    const m = V.tall, cols = m ? 6 : 12, rows = N / cols, c = i % cols, r = Math.floor(i / cols);
    const sel = i === V.sel, g = m ? V.w * .142 : Math.min(.74, V.w * .7 / 12);
    const sx = (c - (cols - 1) / 2) * g + (m ? 0 : V.w * .125), sy = ((rows - 1) / 2 - r) * g * 1.25 + (m ? .5 : .8);
    const out = smooth(.04 + hash(i, 5) * .22, .12 + hash(i, 5) * .22, L);
    o.flat = 1;
    if (!sel) {
      const fall = smooth(.34 + hash(i, 6) * .08, .5 + hash(i, 6) * .08, L);
      o.p.set(sx, sy - fall * fall * 9, -fall * 3);
      o.q.setFromEuler(e.set(fall * 2 * (hash(i, 7) - .3), 0, fall * 2.4 * (hash(i, 8) - .5)));
      o.s = g * .9 * (1 - out * .1); o.dim = out * .72; o.zoom = 1;
    } else {
      const up = smooth(.34, .54, L), crop = smooth(.54, .68, L);
      const tx = m ? 0 : V.w * .17, ty = m ? .85 : .72, S = m ? Math.min(2.2, V.w * .74) : 2.62;
      o.p.set(sx + (tx - sx) * up, sy + (ty - sy) * up, up * .3 + Math.sin(up * Math.PI) * 1.2);
      o.q.setFromEuler(e.set(0, 0, -.11 * up * (1 - crop)));
      o.s = g * .9 + (S - g * .9) * up; o.dim = 0; o.zoom = 1 + .2 * crop;
    }
  },
  // The cards build the photographer: 6 x 8 tiles of one portrait, then the seams close
  about(o, i, L, t, V) {
    const m = V.tall, c = i % 6, r = Math.floor(i / 6), P = portrait(V), shut = smooth(.12, .6, L);
    o.p.set(P.x + (c - 2.5) * P.s, P.y + (3.5 - r) * P.s * 1.25, (1 - shut) * (hash(i, 14) - .5) * .5);
    o.q.identity(); o.s = P.s * (.93 + .0705 * shut); o.sq = shut;
  },
  book(o, i, L, t, V) {
    const m = V.tall;
    ring(o, i, -t * .1 - L * .6, V.w, m
      ? { r: 2.1, y: .75, tiltX: .62, tiltZ: .2, s: .86, yaw: -.75 }
      : { r: Math.min(3.5, V.w * .31), x: V.w * .12, y: .95, tiltX: .26, tiltZ: .1, s: .98, yaw: -.75 });
  },
};
