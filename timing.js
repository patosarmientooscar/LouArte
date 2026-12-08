// What the page needs before the 3D part has loaded: shared numbers, easing, and where things sit. No three.js in here.
export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
export const ease = x => x < .5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
export const N = 48;                 // the cards that travel the whole page
export const MAXP = 528;             // instances, counting the small pieces Lourenço is built from
export const ABOUT = { close: [.03, .17], wave: [.14, .6] };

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

// Selected work: the three cards fill what the title leaves free. In px: width, distance between centres, centre of the middle card
export function workCards(root) {
  const stage = root.querySelector('.rb-stage'), title = root.querySelector('.rb-title'), W = stage.clientWidth, H = stage.clientHeight, tall = W < 761, top = title.offsetTop + title.offsetHeight + (tall ? 14 : 20), free = H - top - (tall ? 20 : 88);
  const k = tall ? Math.min(W * .5, (free - 28) / 3.75) : Math.min(H * .46, W * .262, free / 1.25);
  return { k, dx: tall ? 0 : k * 1.12, dy: tall ? k * 1.25 + 14 : 0, y: top + free / 2 };
}

// where the portrait sits (px): a framed picture on the right, or at the top on a phone
export const louBox = V => {
  const bar = V.W <= 820 ? 64 : 84, h = V.stack ? V.H * .4 : Math.min((V.H - bar) * .74, V.W * .5), w = h * .74;
  const cx = V.stack ? V.W / 2 : V.W * .72, cy = V.stack ? bar + 18 + h / 2 : bar + (V.H - bar) / 2;
  return { x0: cx - w / 2, y0: cy - h / 2, x1: cx + w / 2, y1: cy + h / 2 };
};
