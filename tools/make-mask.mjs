// Makes assets/lou-mask.png: Lourenço cut out of assets/lou.webp (white = him, black = background).
// No AI service needed: the figure is darker than the bright, blurred gym behind him, so a threshold inside a
// hand-traced region finds the curls, the shirt and the camera with clean edges; the light trousers come from
// a traced outline. Then: close small gaps, fill holes, keep the one big shape, soften the edge by a pixel.
// Run: node tools/make-mask.mjs [--preview out.png]   (needs ffmpeg on the PATH)
import { execFileSync } from 'node:child_process';
import { writeFileSync, mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const SRC = 'assets/lou.webp', OUT = 'assets/lou-mask.png', W = 1159, H = 1932;
const T = 186;                    // darker than this (0..255) counts as figure inside the region
// Traced in image pixels. REGION: where dark pixels belong to him (leaves out the blurred person and the chairs).
const REGION = [
  [70, 150], [220, 120], [420, 130], [560, 190], [620, 300], [650, 400], [700, 430], [760, 452], [860, 480], [940, 526],
  [1010, 580], [1062, 680], [1086, 800], [1092, 880], [1100, 960], [1114, 1080], [1128, 1200], [1122, 1282], [1080, 1302],
  [960, 1310], [944, 1400], [900, 1440], [300, 1450], [250, 1520], [230, 1640], [205, 1760], [195, 1932], [420, 1932],
  [300, 1500], [330, 1440], [340, 1390], [320, 1282], [220, 1322], [140, 1352], [60, 1336], [14, 1272], [10, 1140], [150, 980],
  [170, 1010], [300, 960], [330, 700], [300, 660], [230, 640], [130, 620], [60, 560], [40, 420], [50, 280],
];
// The trousers and the belt: lighter than the threshold, so traced
const TROUSERS = [
  [352, 1418], [560, 1424], [760, 1418], [880, 1418], [892, 1452], [912, 1520], [930, 1600], [940, 1700], [944, 1800],
  [936, 1932], [318, 1932], [302, 1840], [296, 1740], [300, 1640], [312, 1540], [330, 1470],
];
// Lanyard and badge hanging on the left
const BADGE = [[300, 1480], [322, 1500], [292, 1620], [270, 1720], [300, 1800], [312, 1932], [205, 1932], [210, 1810], [250, 1720], [282, 1610]];

const raw = execFileSync('ffmpeg', ['-v', 'error', '-i', SRC, '-f', 'rawvideo', '-pix_fmt', 'gray', '-'], { maxBuffer: 1 << 26 });
if (raw.length !== W * H) throw new Error('unexpected size ' + raw.length);

function inPoly(P, x, y) {
  let c = false;
  for (let i = 0, j = P.length - 1; i < P.length; j = i++) {
    const [xi, yi] = P[i], [xj, yj] = P[j];
    if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) c = !c;
  }
  return c;
}
let m = new Uint8Array(W * H);
for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
  const i = y * W + x;
  m[i] = (raw[i] < T && inPoly(REGION, x, y)) || inPoly(TROUSERS, x, y) || (raw[i] < 150 && inPoly(BADGE, x, y)) ? 1 : 0;
}
const morph = (a, r, grow) => { // square dilate / erode, separable
  const b = new Uint8Array(W * H), c = new Uint8Array(W * H);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { let v = grow ? 0 : 1; for (let k = -r; k <= r; k++) { const xx = Math.min(W - 1, Math.max(0, x + k)); v = grow ? v | a[y * W + xx] : v & a[y * W + xx]; } b[y * W + x] = v; }
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { let v = grow ? 0 : 1; for (let k = -r; k <= r; k++) { const yy = Math.min(H - 1, Math.max(0, y + k)); v = grow ? v | b[yy * W + x] : v & b[yy * W + x]; } c[y * W + x] = v; }
  return c;
};
m = morph(morph(m, 1, true), 1, false);              // close hairline gaps
m = morph(morph(m, 1, false), 1, true);              // drop single-pixel specks
// fill holes: everything the background can't reach from the top, left and right borders is him
const seen = new Uint8Array(W * H), st = [];
const push = (x, y) => { const i = y * W + x; if (!seen[i] && !m[i]) { seen[i] = 1; st.push(i); } };
for (let x = 0; x < W; x++) push(x, 0);
for (let x = 0; x < W; x++) push(x, H - 1);
for (let y = 0; y < H; y++) { push(0, y); push(W - 1, y); }
while (st.length) { const i = st.pop(), x = i % W, y = (i / W) | 0; if (x > 0) push(x - 1, y); if (x < W - 1) push(x + 1, y); if (y > 0) push(x, y - 1); if (y < H - 1) push(x, y + 1); }
for (let i = 0; i < W * H; i++) m[i] = seen[i] ? 0 : 1;
// keep the largest shape
const lab = new Int32Array(W * H); let best = 0, bestN = 0, L = 0;
for (let s = 0; s < W * H; s++) {
  if (!m[s] || lab[s]) continue; L++; let n = 0; st.push(s); lab[s] = L;
  while (st.length) { const i = st.pop(), x = i % W, y = (i / W) | 0; n++;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const xx = x + dx, yy = y + dy; if (xx < 0 || yy < 0 || xx >= W || yy >= H) continue; const j = yy * W + xx; if (m[j] && !lab[j]) { lab[j] = L; st.push(j); } } }
  if (n > bestN) { bestN = n; best = L; }
}
// soft edge: 3x3 box, twice
let f = new Float32Array(W * H); for (let i = 0; i < W * H; i++) f[i] = lab[i] === best ? 255 : 0;
for (let pass = 0; pass < 2; pass++) {
  const g = new Float32Array(W * H);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { let s = 0, n = 0; for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const xx = x + dx, yy = y + dy; if (xx < 0 || yy < 0 || xx >= W || yy >= H) continue; s += f[yy * W + xx]; n++; } g[y * W + x] = s / n; }
  f = g;
}
const out = Buffer.alloc(W * H); for (let i = 0; i < W * H; i++) out[i] = Math.round(f[i]);
const tmp = join(mkdtempSync(join(tmpdir(), 'mask-')), 'm.raw'); writeFileSync(tmp, out);
execFileSync('ffmpeg', ['-v', 'error', '-y', '-f', 'rawvideo', '-pix_fmt', 'gray', '-s', `${W}x${H}`, '-i', tmp, OUT]);
const pv = process.argv.indexOf('--preview');
if (pv > 0) { // the portrait with the background tinted red and the region outline, to check by eye
  execFileSync('ffmpeg', ['-v', 'error', '-y', '-i', SRC, '-i', OUT, '-filter_complex',
    '[0]format=rgb24[a];[1]format=gray,negate,format=rgb24,colorchannelmixer=rr=1:gg=0:bb=0[r];[a][r]blend=all_mode=screen:all_opacity=.55,scale=580:-1', process.argv[pv + 1]]);
}
console.log('mask written:', OUT, 'figure pixels', bestN);
