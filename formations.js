// Where every card sits in each chapter. Pure functions: (card, chapter progress, clock, viewport) -> pose.
// Units: the visible height at z = 0 is about 6.3. A card is 1 wide and 1.25 tall.
import { Vector3, Quaternion, Euler } from './vendor/three.module.min.js';
import { build, penAt } from './signature.js';
import { Path, stream, pageQuat, timing, launch } from './stream.js';

export const N = 48;
export const SIG = build();
const TAU = Math.PI * 2;
const e = new Euler(), q1 = new Quaternion(), v = new Vector3();
export const hash = (i, s = 0) => { const x = Math.sin(i * 127.1 + s * 311.7) * 43758.5453; return x - Math.floor(x); };
export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const mod = (a, n) => ((a % n) + n) % n;
const edge = (u, w) => smooth(0, w, u) * smooth(0, w, 1 - u);
export const pose = () => ({ p: new Vector3(), q: new Quaternion(), s: 1, dim: 0, flat: 0, zoom: 1, sq: 0, bend: 0 });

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

// ---------- v2: hero, signature, statement ----------

// The hero photo lands here as card 0; cards 1-4 wait right behind it
export const heroCard = V => ({ x: 0, y: V.tall ? .25 : 0, z: 0, s: V.tall ? Math.min(V.w * .7, 2.25) : 2.4 });
// The signature in world units: centred, a little above the middle
export const sigFrame = V => ({ s: (V.tall ? .9 : .56) * V.w / SIG.width, y: V.tall ? .35 : .02 });

const q2 = new Quaternion(), e2 = new Euler(), v2 = new Vector3(), tmp = pose();
const REST = [[-1.1, .25, .6, -.06], [2.5, 1.3, -.8, .1], [-3.6, -1.25, -1.2, .14], [3.7, -1.5, .1, -.12], [.4, -2.05, -1.6, .05]];
// pen time when each card is pulled in: one, then five, then all 48, faster and faster
const PULL = Array.from({ length: N }, (_, i) => i === 0 ? .025 : i < 5 ? .09 + (i - 1) * .05 : .3 + .6 * Math.sqrt((i - 5) / (N - 6)));
const lerpPose = (o, a, b, k) => { o.p.lerpVectors(a.p, b.p, k); o.q.slerpQuaternions(a.q, b.q, k); o.s = a.s + (b.s - a.s) * k; };
const ease = x => x < .5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;

function sigRest(o, i, t, V) {
  if (i < 5) {
    const [x, y, z, r] = REST[i], k = V.tall ? Math.min(1, V.w / 7.5) : Math.min(1.15, V.w / 11);
    o.p.set(x * k, y * (V.tall ? 1.15 : 1) + Math.sin(t * .55 + i * 1.7) * .07, z);
    o.q.setFromEuler(e.set(Math.sin(t * .4 + i) * .05, Math.cos(t * .33 + i) * .08, r));
    o.s = (i === 0 ? 1.35 : 1.05) * (V.tall ? .72 : 1);
  } else { // waiting well outside the frame, folded to nothing until the pen pulls them in
    const a = hash(i, 20) * TAU, R = V.w * .8 + 4 + hash(i, 24) * 3;
    o.p.set(Math.cos(a) * R, Math.sin(a) * 6, -1 - hash(i, 25) * 3);
    o.q.setFromEuler(e.set(0, 0, (hash(i, 26) - .5) * 2)); o.s = 0;
  }
}
// cards chase the pen in its slipstream: most behind the ink, a few in front, away from the line so the word stays readable
function sigTrail(o, i, w, t, V) {
  const F = sigFrame(V), lag = .05 + hash(i, 21) * .22, P = penAt(SIG, Math.max(0, w - lag));
  const l = Math.hypot(P.dx, P.dy) || 1, nx = -P.dy / l, ny = P.dx / l, side = hash(i, 22) < .5 ? 1 : -1;
  // two lanes, above and below the word, that follow the pen along x
  const front = hash(i, 23) < .16, half = SIG.height * F.s / 2, lane = half + (V.tall ? .25 : .3) + hash(i, 27) * (V.tall ? .75 : .85) * (side > 0 ? .8 : 1);
  const swirl = t * 1.4 + i * 2.1, sw = .12 + lag * .8;
  o.p.set(P.x * F.s - lag * (V.tall ? 1.5 : 3) + Math.cos(swirl) * sw, F.y + side * lane + ny * .25 + Math.sin(swirl) * sw * .6,
    front ? .6 + hash(i, 33) * 1.4 : -.6 - hash(i, 33) * 3);
  o.q.setFromEuler(e.set((hash(i, 28) - .5) * .6, (hash(i, 29) - .5) * .9, Math.atan2(P.dy, P.dx) * .35 + (hash(i, 30) - .5) * .5));
  o.s = (front ? .42 + hash(i, 31) * .14 : .5 + hash(i, 31) * .3) * (V.tall ? .6 : 1);
}
// the circle around the signature: front half low and close, back half high and behind the ink
export function sigOrbit(o, i, L, t, V) {
  const m = V.tall, spin = t * .16 + L * 5.5;
  ring(o, i, spin, V.w, m
    ? { r: V.w * .5, y: sigFrame(V).y, tiltX: 1.0, tiltZ: -.04, s: .5, yaw: 0 }
    : { r: Math.min(5.1, V.w * .42), y: sigFrame(V).y - .05, tiltX: .3, tiltZ: -.05, s: .86, yaw: 0 });
}

// ---------- hero: the photo becomes a card, the others unroll from behind it and close into a ring ----------
// The hero's hold is 2.1 screens: the ring takes the first 1.5, then it just turns.
export const HERO_FORM = 1.5 / 2.1, HAND = .2;
export const heroForm = L => clamp(L / HERO_FORM);            // 0..1: photo -> card (0..HAND), then the ribbon
export const ribbonAt = L => clamp((heroForm(L) - HAND) / (1 - HAND));
const AIR = 1 / 3, SLOT = TAU / N, TM = timing(0, N, AIR), FAN = .52;
// Ring: about 55% of the screen wide, cards about a third of the screen tall; camera a little above
// (z: how far back the ring sits; sizes are measured on screen, so they are scaled up for it)
const ringSize = V => {
  const z = V.tall ? -.6 : -1.4, k = (10 - z) / 10;
  return V.tall ? { s: Math.min(1.3, V.w * .34) * k, R: V.w * .27 * k, tilt: .72, z, y: -.2 }
    : { s: 1.4 * k, R: Math.max(1.3, (.275 * V.w - .7) * k), tilt: .4, z, y: .05 };
};
const herm = (o, p0, t0, p1, t1, u) => { const u2 = u * u, u3 = u2 * u; return o.set(0, 0, 0).addScaledVector(p0, 2 * u3 - 3 * u2 + 1).addScaledVector(t0, u3 - 2 * u2 + u).addScaledVector(p1, 3 * u2 - 2 * u3).addScaledVector(t1, u3 - u2); };
let RG = null;
function ringGeo(V) {
  if (RG && RG.w === V.w && RG.tall === V.tall) return RG;
  const H = heroCard(V), r = ringSize(V), T = new Quaternion().setFromEuler(new Euler(r.tilt, 0, 0)), C = new Vector3(H.x, (V.tall ? 0 : H.y) + r.y, H.z + r.z);
  const up = new Vector3(0, 1, 0).applyQuaternion(T), aE = Math.PI * .18, R = r.R, sz = r.s, pts = [];
  // the ribbon: up out of the top of the photo, an arch over the back, and down into the ring where it is still open
  const W = [
    [new Vector3(0, .1, -.15), new Vector3(0, 1, -.3).multiplyScalar(sz * 1.8)],
    [new Vector3(R * .5, sz * 1.15, -R * 1.05), new Vector3(1, 0, .3).multiplyScalar(R * 1.7)],
    [new Vector3(R * 1.38, sz * .5, -R * .12), new Vector3(-.1, -.45, 1).multiplyScalar(R * 1.3)],
    [new Vector3(Math.cos(aE) * R, 0, Math.sin(aE) * R), new Vector3(-Math.sin(aE), 0, Math.cos(aE)).multiplyScalar(R * 1.4)],
  ];
  const tmpv = new Vector3();
  for (let k = 0; k < W.length - 1; k++) for (let j = 0; j < 120; j++) pts.push(herm(tmpv, W[k][0], W[k][1], W[k + 1][0], W[k + 1][1], j / 120).clone());
  pts.push(W[W.length - 1][0].clone());
  for (const p of pts) p.applyQuaternion(T).add(C);
  const path = new Path(pts), v1 = clamp(R * SLOT * (TM.dur / TM.step) / path.length, 0, 2.2);
  RG = { w: V.w, tall: V.tall, T, C, up, aE, path, ease: launch(v1, 1), ...r };
  return RG;
}
const dA = pose(), dB = pose(), tv = new Vector3();
// a place in the ring: pages of an open book around the centre
function slot(o, l, phi, R) {
  const th = R.aE + phi - l * SLOT;
  o.p.set(Math.cos(th) * R.R, 0, Math.sin(th) * R.R).applyQuaternion(R.T).add(R.C);
  tv.set(-Math.sin(th), 0, Math.cos(th)).applyQuaternion(R.T); pageQuat(o.q, tv, R.up, FAN); o.s = R.s;
}
// how far the ring has turned: one slot for every card that has landed, so each one lands at the same place
const turned = P => clamp((P - TM.dur) / TM.step, 0, N - 1) * SLOT;
export function heroRingPose(o, i, L, V) {
  const R = ringGeo(V), P = ribbonAt(L), l = i === 0 ? N - 1 : i - 1, H = heroCard(V), k = smooth(0, .22, P), ds = H.s + (R.s - H.s) * k;
  dA.p.set(H.x, H.y + (R.C.y - H.y) * k, H.z + (R.C.z - H.z) * k); if (i) dA.p.z -= .05 + l * .003; dA.q.identity(); dA.s = ds;
  slot(dB, l, turned(P) + (V.spin || 0), R);
  stream(o, l, N, dA, dB, R.path, P, { air: AIR, ease: R.ease, up: R.up, fan: FAN, leave: .14, land: .12, turn: .2, grow: .5, mid: .56 });
}

export const FORMATIONS = {
  // The photo becomes card 0; the others unroll from behind it and close into the first ring
  hero(o, i, L, t, V) { heroRingPose(o, i, L, V); },
  // L: 0..1 over the sticky signature. The pen writes from .03 to .7, then the cards settle into orbit.
  sig(o, i, L, t, V) {
    const w = clamp((L - .03) / .67), pull = smooth(PULL[i], PULL[i] + .07, w);
    sigRest(o, i, t, V);
    if (pull > 0) { sigTrail(tmp, i, w, t, V); const lift = Math.sin(Math.PI * pull); lerpPose(o, o, tmp, ease(pull)); o.p.z += lift * 1.4; o.p.y += lift * .3; }
    const ob = smooth(.7 + hash(i, 32) * .06, .88 + hash(i, 32) * .06, L);
    if (ob > 0) { sigOrbit(tmp, i, L, t, V); lerpPose(o, o, tmp, ease(ob)); }
  },
  // Placeholder vortex on the right (phase 2 refines it)
  statement(o, i, L, t, V) {
    const m = V.tall, u = i / N, ph = u * TAU * 2.6 + t * .22 + L * 1.6, d = u, r = (m ? 1.5 : 2.4) * (1 - .55 * d);
    v.set(Math.cos(ph) * r, Math.sin(ph) * r, 1.2 - d * 9);
    tiltHero.setFromEuler(e.set(.22, -.5, 0));
    o.p.copy(v).applyQuaternion(tiltHero); o.p.x += m ? 0 : V.w * .24; o.p.y += m ? 1.15 : 0;
    q1.setFromEuler(e.set(0, 0, ph + Math.PI / 2)); o.q.copy(tiltHero).multiply(q1); o.s = m ? .62 : .92;
  },
  contact(o, i, L, t, V) { FORMATIONS.book(o, i, L, t, V); },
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

// ---------- Transitions with their own path. (i, A, B, p, t, V, out) -> out.p, out.q, out.s, out.fly, out.m ----------
const hv = new Vector3(), ax2 = new Vector3(), qs = new Quaternion();
const hermite = (o, p0, v0, p1, v1, s) => {
  const s2 = s * s, s3 = s2 * s, h00 = 2 * s3 - 3 * s2 + 1, h10 = s3 - 2 * s2 + s, h01 = -2 * s3 + 3 * s2, h11 = s3 - s2;
  o.set(p0.x * h00 + v0.x * h10 + p1.x * h01 + v1.x * h11, p0.y * h00 + v0.y * h10 + p1.y * h01 + v1.y * h11, p0.z * h00 + v0.z * h10 + p1.z * h01 + v1.z * h11);
};
const ZERO = new Vector3();
export const TRANSITIONS = {
  // The circle opens like a sling: one by one the cards let go along the ring and are thrown to the right
  'sig>statement'(i, A, B, p, t, V, out) {
    const r = .04 + ((i * 7) % N) / N * .42, s = clamp((p - r) / (1 - r)), k = 1 - Math.pow(1 - s, 2.2);
    if (s <= 0) { out.p.copy(A.p); out.q.copy(A.q); out.s = A.s; out.fly = 0; out.m = 0; return; }
    // tangent of the ring at the card, plus a strong push to the right
    const th = i / N * TAU + t * .16 + 5.5; hv.set(-Math.sin(th), 0, Math.cos(th)).multiplyScalar(2.2); hv.x += V.w * .55 + 3; hv.y += .8;
    hermite(out.p, A.p, hv, B.p, ZERO, k);
    out.q.slerpQuaternions(A.q, B.q, k);
    ax2.set(hash(i, 40) - .5, 1, hash(i, 41) - .5).normalize(); out.q.multiply(qs.setFromAxisAngle(ax2, TAU * k * (hash(i, 42) > .5 ? 1 : -1)));
    out.s = A.s + (B.s - A.s) * k; out.fly = Math.sin(Math.PI * k) * 1.1; out.m = k;
  },
};
