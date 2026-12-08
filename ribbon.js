// Ring -> ribbon -> wall on the floor -> carousel -> river -> three streams -> three cards. One chain of cards drives everything.
// Cards are anonymous slots on a conveyor: slot j sits at chain position j - f. The photo it carries is (j + m).
// Time and scroll move the conveyor, so cards join and leave at hidden places and nobody sees it.
import * as THREE from './vendor/three.module.min.js';

const V3 = THREE.Vector3, Q = THREE.Quaternion, TAU = Math.PI * 2;
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const sm = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const sm5 = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * t * (t * (t * 6 - 15) + 10); };
const mix = (a, b, t) => a + (b - a) * t;
const softmin = (a, b, k) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k * .25; };

/* ------------ numbers to play with ------------ */
export const SET = {
  ring: 36,            // cards in the ring. The number of photos must divide this (18, 12, 9)
  cols: 10, rows: 8,   // the wall
  gapX: 1.1, gapZ: 1.36,
  tip: 5.5,            // how many cards are between standing in the ring and lying on the floor
  turn: .5,            // ring speed at rest, cards per second (36 / .5 = 72 s for a full turn)
  drift: .16,          // wall speed at rest, cards per second; every row moves the opposite way to the next
  carousel: 10,
  // the scroll, in screens
  feed: [.45, 3.2], camera: [1.35, 3.2], cut: [2.9, 3.4],
  steps: [3.25, 4.45],                   // how we work: in from, in to. It leaves in one piece with the white half (open)
  open: [6.05, 6.9], exit: [6.75, 8.3],
  pass: [7.95, 10.5],                    // the big heading crosses the carousel
  river: [10.3, 13.7],                   // river, three streams, three cards
  work: [13.35, 13.95], total: 14.4,
  heading: 'WE ARE BUILT FOR BIG GAMES',
  heroes: [0, 7, 2],                     // the photo that ends on top of each card (position in the photo list)
};

function cardGeometry(n, R = .05, C = 4, M = 10) {
  const axis = h => { const a = []; for (let i = 0; i <= C; i++) a.push(-h + R * i / C); for (let i = 1; i < M; i++) a.push(-h + R + (2 * h - 2 * R) * i / M); for (let i = 0; i <= C; i++) a.push(h - R + R * i / C); return a; };
  const X = axis(.5), Y = axis(.625), pos = [], idx = [], W = X.length;
  for (const y0 of Y) for (const x0 of X) { let x = x0, y = y0; const cx = .5 - R, cy = .625 - R;
    if (Math.abs(x) > cx && Math.abs(y) > cy) { const a = (Math.abs(x) - cx) / R, b = (Math.abs(y) - cy) / R; x = Math.sign(x) * (cx + R * a * Math.sqrt(1 - b * b / 2)); y = Math.sign(y) * (cy + R * b * Math.sqrt(1 - a * a / 2)); }
    pos.push(x, y, 0); }
  for (let j = 0; j < Y.length - 1; j++) for (let i = 0; i < W - 1; i++) { const a = j * W + i; idx.push(a, a + 1, a + W, a + 1, a + W + 1, a + W); }
  const g = new THREE.InstancedBufferGeometry(); g.setIndex(idx); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.instanceCount = n; return g;
}

const VERT = `in vec4 aM0,aM1,aM2,aA; in vec2 aB; out vec2 vUv; flat out float vL; out vec2 vF; out vec3 vN,vP;
void main(){ vec3 p=position; vUv=vec2(p.x+.5,p.y/1.25+.5);
  p.z+=aA.z*(p.x*p.x-.08)+aB.y*(p.y*p.y*.8+p.x*p.y*.5);               // aA.z curls sideways, aB.y curls like a page
  vec3 nn=normalize(vec3(-2.*aA.z*p.x-aB.y*p.y*.5,-aB.y*(1.6*p.y+.5*p.x),1.));
  vec4 h=vec4(p,1.); vec3 w=vec3(dot(aM0,h),dot(aM1,h),dot(aM2,h)); vN=vec3(dot(aM0.xyz,nn),dot(aM1.xyz,nn),dot(aM2.xyz,nn)); vP=w;
  vL=aA.x; vF=vec2(aA.y,aA.w); gl_Position=projectionMatrix*viewMatrix*vec4(w,1.); }`;
const FRAG = `precision highp float; precision highp sampler2DArray; uniform sampler2DArray uT; uniform vec3 uG; in vec2 vUv; flat in float vL; in vec2 vF; in vec3 vN,vP; out vec4 o;
void main(){ vec2 uv=vUv; if(!gl_FrontFacing) uv.x=1.-uv.x; uv.y=1.-uv.y; vec3 c;
  float edge=1.-abs(dot(normalize(vN),normalize(cameraPosition-vP)));
  float b=vF.x*smoothstep(.45,.97,edge);
  if(b<.004) c=texture(uT,vec3(uv,vL),-.4).rgb;
  else { vec3 s=vec3(0.),w=vec3(0.); for(int i=0;i<9;i++){ float t=float(i)/8.; vec3 k=vec3(smoothstep(.75,.1,t),1.-abs(t-.5)*1.8,smoothstep(.25,.9,t))+.05; s+=texture(uT,vec3(clamp(uv+vec2((t-.5)*b,0.),.002,.998),vL),1.2*min(1.,b*6.)).rgb*k; w+=k; } c=s/w; }
  float l=.94+.06*abs(normalize(vN).y); o=vec4(mix(c*l,uG,vF.y),1.); }`;
const LENS = `precision highp float; uniform sampler2D uT; uniform vec2 uR,uC,uCut; uniform vec3 uG; uniform float uK,uDim; uniform sampler2D uW; uniform vec4 uTx; in vec2 vUv; out vec4 o;
float n(vec2 p){return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715))));}
vec4 raw(vec2 uv);
vec4 shot(vec2 uv){ vec4 c=raw(uv); return vec4(c.rgb+uG*(1.-c.a),c.a); }
vec4 raw(vec2 uv){ vec2 d=uv-uC; float r=length(d*vec2(min(uR.x/uR.y,1.5),1.)); float k=smoothstep(.42,.95,r)*uK; if(k<.0015) return texture(uT,uv);
  vec3 c=vec3(0.),w=vec3(0.); float a=0.,j=n(gl_FragCoord.xy)-.5;
  for(int i=0;i<TAPS;i++){ float t=(float(i)+.5+j)/float(TAPS); vec4 s=texture(uT,uv-d*k*(t-.5)); vec3 p=vec3(smoothstep(.7,.15,t),1.-abs(t-.5)*2.,smoothstep(.3,.85,t))+.06; c+=s.rgb*p; w+=p; a+=s.a; }
  a/=float(TAPS); return vec4(c/w,a); }
// uTx: left edge, width, height, strength. Letters swell as they reach the carousel
float word(vec2 uv){ float x=(uv.x-.5)*uR.x/uR.y; float g=1.+.2*exp(-x*x*3.2); vec2 t=vec2((uv.x-uTx.x)/uTx.y,(uv.y-.5)/(uTx.z*g)+.5); if(t.x<0.||t.x>1.||t.y<0.||t.y>1.) return 0.; return texture(uW,t).r; }
void main(){ if(vUv.x>uCut.x||vUv.y<uCut.y){o=vec4(uG,1.);return;}                       // the hard line between photos and text
  vec4 c=shot(vUv); if(uTx.w<.001){o=vec4(c.rgb,1.);return;}
  vec2 px=vec2(uR.y/uR.x,1.)*.0045; float m=word(vUv);
  vec2 gr=vec2(word(vUv+vec2(px.x*2.,0.))-word(vUv-vec2(px.x*2.,0.)),word(vUv+vec2(0.,px.y*2.))-word(vUv-vec2(0.,px.y*2.)));
  vec4 b=shot(vUv+gr*vec2(uR.y/uR.x,1.)*.035); float on=smoothstep(.3,.7,c.a);                // photos bend at the edge of each letter
  vec3 split=vec3(word(vUv+vec2(px.x*.8,0.)),m,word(vUv-vec2(px.x*.8,0.)));             // on a photo: white with a prism edge
  vec3 photo=mix(mix(c.rgb,b.rgb,on)*(1.-uDim),vec3(1.),split*.97);
  vec3 paper=mix(c.rgb,vec3(.067),m);                                                        // on the background: black
  o=vec4(mix(paper,photo,on),1.); }`;

// Selected work: the three cards fill what the title leaves free. In px: width, distance between centres, centre of the middle card
export function workCards(root) {
  const stage = root.querySelector('.rb-stage'), title = root.querySelector('.rb-title'), W = stage.clientWidth, H = stage.clientHeight, tall = W < 761, top = title.offsetTop + title.offsetHeight + (tall ? 14 : 20), free = H - top - (tall ? 20 : 64);
  const k = tall ? Math.min(W * .5, (free - 28) / 3.75) : Math.min(H * .46, W * .262, free / 1.25);
  return { k, dx: tall ? 0 : k * 1.12, dy: tall ? k * 1.25 + 14 : 0, y: top + free / 2 };
}

export async function mountRibbon(root, { photos, settings = {} }) {
  const S = { ...SET, ...settings }, N = S.cols * S.rows, P = photos.length;
  const $ = s => root.querySelector(s), stage = $('.rb-stage'), title0 = 0, tags = [...root.querySelectorAll('.rb-tag')], stroke = $('.rb-stroke mask path');
  const still = () => { root.classList.add('rb-still'); root.style.height = ''; const g = document.createElement('div'); g.className = 'rb-grid'; for (const p of photos.slice(0, 9)) { const i = new Image(); i.src = p; i.alt = ''; i.loading = 'lazy'; g.append(i); } stage.prepend(g); };
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return still();
  const small = Math.min(innerWidth, innerHeight) < 600; let r;
  try { r = new THREE.WebGLRenderer({ canvas: $('.rb-gl'), alpha: true, antialias: false, powerPreference: 'high-performance' }); } catch { return still(); }
  r.outputColorSpace = THREE.LinearSRGBColorSpace; 

  /* text blocks: headings split into letters, words never break */
  const blocks = [['.rb-steps', [...S.steps, S.open[1], S.open[1], 1]], ['.rb-title', [...S.work, 99, 100]]].map(([sel, t]) => { const el = $(sel), h = el.querySelector('h2'), label = h.textContent.trim();
    h.innerHTML = `<span class="rb-vh">${label}</span><span aria-hidden="true">${label.split(' ').map(w => `<u>${[...w].map(c => `<i>${c}</i>`).join('')}</u>`).join(' ')}</span>`;
    return { el, t, slides: !!t[4], letters: [...h.querySelectorAll('i')], lines: [...el.querySelectorAll('[data-line]')] }; });
  root.style.height = `calc(${S.total} * 100vh + 100vh)`;

  /* photos into one texture array */
  const W = small ? 384 : 640, H = W * 1.25, data = new Uint8Array(W * H * 4 * P), cv = document.createElement('canvas'); cv.width = W; cv.height = H; const cx = cv.getContext('2d', { willReadFrequently: true });
  await Promise.all(photos.map(async (src, i) => { const im = new Image(); im.src = src; await im.decode(); const k = Math.max(W / im.naturalWidth, H / im.naturalHeight), w = im.naturalWidth * k, hh = im.naturalHeight * k; cx.drawImage(im, (W - w) / 2, (H - hh) / 2, w, hh); data.set(cx.getImageData(0, 0, W, H).data, i * W * H * 4); }));
  const tex = new THREE.DataArrayTexture(data, W, H, P); tex.format = THREE.RGBAFormat; tex.minFilter = THREE.LinearMipmapLinearFilter; tex.magFilter = THREE.LinearFilter; tex.generateMipmaps = true; tex.anisotropy = Math.min(8, r.capabilities.getMaxAnisotropy()); tex.needsUpdate = true;

  const cam = new THREE.PerspectiveCamera(35, 1, .1, 80), scene = new THREE.Scene(), g = cardGeometry(N);
  const attr = (n, k) => { const a = new THREE.InstancedBufferAttribute(new Float32Array(N * k), k); a.setUsage(THREE.DynamicDrawUsage); g.setAttribute(n, a); return a; };
  const M = [attr('aM0', 4), attr('aM1', 4), attr('aM2', 4)], A = attr('aA', 4), B = attr('aB', 2);
  const ground = new THREE.Color(getComputedStyle(root).getPropertyValue('--ground').trim() || '#fff').convertLinearToSRGB();
  r.setClearColor(ground, 0);
  const mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: VERT, fragmentShader: FRAG, side: THREE.DoubleSide, uniforms: { uT: { value: tex }, uG: { value: new V3(ground.r, ground.g, ground.b) } } })); mesh.frustumCulled = false; scene.add(mesh);
  const rt = new THREE.WebGLRenderTarget(4, 4, { samples: 4 });
  const lens = new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, defines: { TAPS: small ? 8 : 14 }, depthTest: false, depthWrite: false, blending: THREE.NoBlending, vertexShader: 'out vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}', fragmentShader: LENS, uniforms: { uT: { value: rt.texture }, uR: { value: new THREE.Vector2() }, uC: { value: new THREE.Vector2(.5, .5) }, uK: { value: .05 }, uCut: { value: new THREE.Vector2(2, -1) }, uG: { value: new V3(ground.r, ground.g, ground.b) }, uDim: { value: 0 }, uW: { value: null }, uTx: { value: new THREE.Vector4(2, 1, .4, 0) } } });
  const post = new THREE.Scene(), quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), lens); quad.frustumCulled = false; post.add(quad); const flat = new THREE.Camera();

  /* the big heading, drawn once */
  await Promise.all([document.fonts.load('400 100px Anton'), document.fonts.load('600 100px "Sofia Sans Extra Condensed"')]);
  const wc = document.createElement('canvas'), wx = wc.getContext('2d'); let fs = small ? 300 : 620; wx.font = `400 ${fs}px Anton`; let tw = wx.measureText(S.heading).width; const lim = Math.min(r.capabilities.maxTextureSize, small ? 4096 : 8192) - 80; if (tw > lim) { fs *= lim / tw; wx.font = `400 ${fs}px Anton`; tw = wx.measureText(S.heading).width; }
  wc.width = Math.ceil(tw + 60); wc.height = Math.ceil(fs * 1.02); wx.fillStyle = '#000'; wx.fillRect(0, 0, wc.width, wc.height); wx.font = `400 ${fs}px Anton`; wx.fillStyle = '#fff'; wx.textBaseline = 'alphabetic'; const mt = wx.measureText(S.heading); wx.fillText(S.heading, 30, (wc.height + mt.actualBoundingBoxAscent - mt.actualBoundingBoxDescent) / 2);
  const wt = new THREE.CanvasTexture(wc); wt.generateMipmaps = true; wt.minFilter = THREE.LinearMipmapLinearFilter; wt.anisotropy = 4; lens.uniforms.uW.value = wt; const wordAspect = wc.width / wc.height;

  let w = 1, hgt = 1, tall = false, sp_ = null;
  function size() { sp_ = null; w = stage.clientWidth; hgt = stage.clientHeight; tall = w < 761; const d = Math.min(devicePixelRatio || 1, 2, Math.sqrt(5e6 / (w * hgt))); r.setPixelRatio(d); r.setSize(w, hgt, false); rt.setSize(Math.round(w * d), Math.round(hgt * d)); lens.uniforms.uR.value.set(w, hgt); cam.aspect = w / hgt; cam.updateProjectionMatrix(); }
  new ResizeObserver(size).observe(stage); size();

  /* ---- the world: the ring stands on the floor, the wall lies behind it to the left ---- */
  const step = TAU / S.ring, exitAngle = .86, xR = 2.2, zFar = -S.rows * S.gapZ + 1.2;
  const p = new V3(), p0 = new V3(), p1 = new V3(), p2 = new V3(), p3 = new V3(), t1 = new V3(), q = new Q(), q0 = new Q(), q1 = new Q(), qa = new Q(), e = new THREE.Euler(), m4 = new THREE.Matrix4(), sc = new V3();
  const lying = new Q().setFromEuler(new THREE.Euler(-Math.PI / 2, 0, 0)), UP = new V3(0, 1, 0);
  const ringPose = (a, rad, P_, Q_) => { const th = exitAngle - a * step; P_.set(Math.cos(th) * rad, .625, -Math.sin(th) * rad); Q_.setFromAxisAngle(UP, th); };
  const bez = (t, o) => { const s = 1 - t; return o.set(0, 0, 0).addScaledVector(p0, s * s * s).addScaledVector(p1, 3 * s * s * t).addScaledVector(p2, 3 * s * t * t).addScaledVector(p3, t * t * t); };

  /* cameras: where it looks, how far, how high, turned how much, and how far the view is pushed sideways */
  const CAM = () => tall ? [
    { x: 0, y: .6, z: 0, d: 14.5, up: .27, yaw: 0, side: 0, lift: 0 }, { x: .1, y: .6, z: -1.6, d: 21, up: .5, yaw: .03, side: 0, lift: 0 },
    { x: xR - 4.9, y: 0, z: -4.4, d: 9.2, up: .86, yaw: -.42, side: 0, lift: -.22 }] : [
    { x: 0, y: .62, z: 0, d: 6.9, up: .27, yaw: 0, side: 0, lift: 0 }, { x: -.5, y: .4, z: -1.9, d: 10.2, up: .46, yaw: .02, side: 0, lift: .0 },
    { x: xR - 4.6, y: 0, z: -4.0, d: 6.9, up: .9, yaw: -.42, side: .25, lift: 0 }];
  const right = new V3(), upv = new V3(), fwd = new V3(), c = {};
  function camera(s) {
    const K = CAM(), a = sm(S.feed[0], S.camera[0] + .4, s), b = sm5(S.camera[0] + .4, S.camera[1], s);
    for (const k in K[0]) c[k] = mix(mix(K[0][k], K[1][k], a), K[2][k], b);
    const cu = Math.cos(c.up); cam.position.set(c.x + Math.sin(c.yaw) * cu * c.d, c.y + Math.sin(c.up) * c.d, c.z + Math.cos(c.yaw) * cu * c.d); cam.up.set(0, 1, 0); cam.lookAt(c.x, c.y, c.z); cam.updateMatrixWorld();
    const vh = 2 * c.d * Math.tan(17.5 * Math.PI / 180); cam.matrixWorld.extractBasis(right, upv, fwd); cam.position.addScaledVector(right, c.side * vh * cam.aspect).addScaledVector(upv, c.lift * vh); cam.updateMatrixWorld();
  }

  // cards that become the carousel: a diagonal from the far right to the middle, in leaving order
  const picks = []; for (let i = 0; i < S.carousel; i++) picks.push(i);
  // the two cards nearest the right edge of each row, wherever the rows have stopped
  function choose(f, d) { const at = []; for (let j = 0; j < N; j++) { const qn = j - f, row = Math.floor(qn / S.cols), col = qn - row * S.cols, c2 = (((col + (row & 1 ? 1 : -1) * d) % S.cols) + S.cols) % S.cols; if (c2 < S.cols - .2) at.push([row, c2, j]); }
    const out = []; for (let r = S.rows - 2; out.length < S.carousel; r--) out.push(...at.filter(x => x[0] === r).sort((a, b) => b[1] - a[1]).slice(0, 2).map(x => x[2])); picks.splice(0, picks.length, ...out.slice(0, S.carousel)); }
  const order = j => picks.indexOf(j);

  /* ---- after the wall everything is placed as seen from the camera, which no longer moves ---- */
  const VH = 2 * 8.1 * Math.tan(17.5 * Math.PI / 180), t2 = new V3(), rp = new V3(), rq = new Q(), qb = new Q(), qc = new Q();
  function carousel(i, P_, Q_) { const n = S.carousel, th = (i + spin) / n * TAU, R = tall ? 1.06 : 2.45; P_.set(Math.sin(th) * R, .12 - Math.cos(th) * .2, -8.4 + Math.cos(th) * R).applyMatrix4(cam.matrixWorld); Q_.copy(cam.quaternion).multiply(qa.setFromEuler(e.set(.1, th, 0, 'XYZ'))); }

  // Photo list order is football, basketball, volleyball, football... so photo % 3 is the stream
  const PER = 18, GAP = 1.62, RUN = 18, RISE = 5, HEAD = 11, lane = new Int8Array(N).fill(-1), rank = new Int8Array(N), topOf = new Uint8Array(N); let sortedFor = null;
  function sortStreams(shift, key) {
    sortedFor = key; lane.fill(-1); topOf.fill(0); const ph = j => (((j + shift) % P) + P) % P, all = [...picks, ...Array.from({ length: N }, (_, j) => j).filter(j => !picks.includes(j))];
    for (let l = 0; l < 3; l++) { const mine = all.filter(j => ph(j) % 3 === l), hero = mine.filter(j => !picks.includes(j)).reverse().find(j => ph(j) === S.heroes[l]), list = [...mine.filter(j => j !== hero).slice(0, PER - 1), hero]; list.forEach((j, i) => { lane[j] = l; rank[j] = i; }); topOf[hero] = 1; }
  }
  const TILT = .62, sT = Math.sin(TILT), cT = Math.cos(TILT), hash = i => { const x = Math.sin(i * 127.1) * 43758.5453; return x - Math.floor(x); };
  const spread = () => sp_ ||= (c => ({ k: c.k / hgt * VH, gap: c.dx / c.k, dy: c.dy / hgt * VH, y: (.5 - c.y / hgt) * VH }))(workCards(root));
  const bedX = (v, l, D) => { const amp = tall ? .5 : Math.min(2.5, VH * cam.aspect * .24); return amp * Math.sin(v * 6.6 + .5) * (1 - sm(.5, .86, v)) + (l - 1) * mix(tall ? .64 : 1.08, D, sm(.48, .96, v)); };
  function flow(j, s) {
    const l = lane[j], i = rank[j], sp = spread(), F = clamp((s - S.river[0]) / (S.river[1] - S.river[0])), fed = (PER * GAP + RUN + RISE - HEAD + 1) * mix(F, sm(0, 1, F), .6);
    const at = HEAD + fed - i * GAP - [.35, 0, .7][l], run = Math.min(at, RUN), v = run / RUN, D = tall ? .72 : sp.k * sp.gap, size = tall ? .58 : 1.0;
    const Z = -10.8 + 12.3 * v, X = bedX(v, l, D), yaw = Math.atan2(bedX(v + .012, l, D) - X, 12.3 * .012);
    const ripple = .07 * Math.sin(at * .9 + l * 2 + spin * 3);                    // the surface of the water
    rp.set(X, -.5 - sT * Z + cT * ripple, -9 + cT * Z + sT * ripple); rq.setFromEuler(e.set(-(Math.PI / 2 - TILT) + .12 * Math.cos(at * .9 + l * 2 + spin * 3), 0, 0)).multiply(qb.setFromAxisAngle(t1.set(0, 0, 1), yaw * .75));
    let k = size * sm(-.5, 1, at), page = .22 * Math.sin(at * .9 + l);
    if (at > RUN) { const u = sm(0, 1, (at - RUN) / RISE), grow = mix(size * 1.05, sp.k, sm(S.river[0] + 1.35, S.river[1] + .1, s)), tidy = sm(S.river[1] - .35, S.river[1] + .15, s);
      const tx = tall ? mix((l - 1) * D, 0, sm(S.river[0] + 1.2, S.river[1], s)) : (l - 1) * D, ty = tall ? sp.y + (1 - l) * sp.dy : sp.y;
      const lift = Math.sin(Math.PI * u); rp.set(mix(rp.x, tx, u), mix(rp.y, ty, u) + lift * .25, mix(rp.z, -8.1 + i * .006, u) + lift * .7);
      qc.setFromEuler(e.set(0, 0, (hash(j) - .5) * .13 * (1 - tidy) * (topOf[j] ? .3 : 1))); rq.slerp(qc, u); k = mix(size, grow, u); page = mix(page, 0, u) + lift * .35; if (tidy > .98 && !topOf[j]) k = 0; }
    rp.applyMatrix4(cam.matrixWorld); rq.premultiply(cam.quaternion); return { k, page };
  }

  const leave = s => sm5(S.open[0], S.open[1], s);
  let wall = 0, laid = 0, belt = 0, spin = 0, last = 0, vel = 0, lastS = 0;
  function frame(ms) {
    requestAnimationFrame(frame); const dt = Math.min(.05, (ms - last) / 1000 || 0); last = ms;
    const box = root.getBoundingClientRect(); if (box.bottom < -50 || box.top > innerHeight + 50) return;
    draw(clamp(-box.top / innerHeight, 0, S.total), dt);
  }
  function draw(s, dt) {
    vel += ((s - lastS) / Math.max(dt, .008) - vel) * Math.min(1, dt * 6); lastS = s; const speed = Math.abs(vel) / 7;
    const settle = sm(S.feed[0], S.feed[0] + .35, s), hold = 1 - sm(S.open[0], S.exit[0], s), push = 1 + clamp(speed * 3, 0, .5); laid = sm(S.cut[0] - .25, S.cut[1] + .1, s);
    belt += mix(S.turn, .09, settle) * push * (1 - laid) * dt; spin += dt * .32 * (1 - sm(S.river[0] - .25, S.river[0] + .1, s));
    if (laid <= 0) wall = 0; else wall += S.drift * push * laid * hold * dt;                        // by time
    const row2 = (wall + 1.8 * sm(S.steps[0] + .4, S.open[0] + .4, s)) * laid;                       // and a little with the scroll
    const shift = Math.floor(belt), f = belt - shift, key = shift + '|' + row2.toFixed(3); if (s > S.exit[0] && key !== sortedFor) { choose(f, row2); sortStreams(shift, key); }
    const F = clamp((s - S.feed[0]) / (S.feed[1] - S.feed[0])), fed = (N + S.tip + S.cols + 1) * (F < .5 ? mix(F, 2 * F * F, .45) : 1 - mix(1 - F, 2 * (1 - F) * (1 - F), .45));
    const rad = mix(1.24, 1.75, sm(.4, 1.77, s)), open = sm(S.exit[0], S.exit[0] + .85, s), gone = sm(S.exit[0] + .5, S.exit[1] - .3, s);
    camera(s);
    const vh = 2 * 8.1 * Math.tan(17.5 * Math.PI / 180);

    for (let j = 0; j < N; j++) {
      const qn = j - f, a = qn - fed; let k = 1, curl = 0, page = 0, blur = 0, fade = 0; const row = Math.floor(qn / S.cols), col = qn - row * S.cols, lane2 = laid > 0 ? (((col + (row & 1 ? 1 : -1) * row2) % S.cols) + S.cols) % S.cols : col;
      if (a >= -1) {                                            // standing in the ring
        ringPose(a, rad, p, q); k = a > S.ring - 1 ? (1 - sm(S.ring - 1, S.ring - .4, a)) * clamp(fed) : 1; curl = .32; blur = .34;
      } else {                                                  // on the ribbon, or already lying down
        const trip = S.tip + S.cols - col, go = softmin(-1 - a, trip, 2.4), z = zFar + row * S.gapZ;
        const moving = clamp((trip - go) / 3.2);
        if (go < S.tip) { const u = Math.max(0, go / S.tip), v = u * u * (3 - 2 * u); ringPose(-1, rad, p0, q0); p3.set(xR, .02, z); p1.copy(p0); p1.y += 1.0; p1.x += .55; p1.z -= .5; p2.copy(p3); p2.x += 1.5; p2.y += .95; bez(u, p); q.copy(q0).slerp(q1.setFromEuler(e.set(-Math.PI / 2, 0, 0)), sm(.05, 1, v)); page = .5 * Math.sin(Math.PI * u) + .3 * u; curl = .32 * (1 - u); blur = .34 * (1 - u); }
        else { p.set(xR - (go - S.tip) * S.gapX + (lane2 - col) * S.gapX, .02, z); q.copy(lying); page = .3 * moving; }
        const wave = moving * sm(S.tip * .5, S.tip * 1.4, go); p.y += wave * (.2 + .16 * Math.sin(go * 1.25 + row)); q.multiply(qa.setFromEuler(e.set(wave * .22 * Math.cos(go * 1.25 + row), wave * .16 * Math.sin(go * .9), 0)));
        k = sm(.02, .16, lane2) * (1 - sm(S.cols - .14, S.cols - .02, lane2));
      }

      if (s > S.exit[0]) {                                      // leaving: a few stand up and become the carousel, the rest shrink away
        const pick = order(j), n = S.carousel, ax = xR - 7.2, az = -3.6, o = 1 - (1 - .36 * open) * (1 - .5 * gone);
        p.x = mix(p.x, ax, o); p.z = mix(p.z, az, o); k *= (1 - o) * (1 - .06 * open);
        if (pick >= 0) {
          const u0 = S.exit[0] + .08 + pick / n * .78, u = sm5(u0, u0 + .68, s); carousel(pick, p3, q1);
          p0.copy(p); q0.copy(q); p1.copy(p0).addScaledVector(upv, .4).addScaledVector(fwd, 1.5); p2.copy(p3).addScaledVector(upv, .9).addScaledVector(right, -1.2);
          if (u > 0) { bez(u, p); q.copy(q0).slerp(q1, u).multiply(qa.setFromAxisAngle(UP, Math.sin(Math.PI * u) * 1.15)); k = mix(Math.max(k, .01), tall ? .67 : 1.42, u); curl = mix(curl, -.34, u); page = .25 * Math.sin(Math.PI * u); blur = .12 * u; }
        } else { fade = sm(.35, .95, gone); if (fade > .995) k = 0; }
        if (s > S.river[0] - .3 && lane[j] >= 0) {                // the river takes them, sorts them by sport and fills three cards
          const R = flow(j, s), b = pick >= 0 ? sm5(S.river[0] - .25 + pick * .05, S.river[0] + .45 + pick * .05, s) : 1;
          if (pick >= 0) { p.lerp(t2.copy(rp), b).addScaledVector(upv, Math.sin(Math.PI * b) * .7); q.slerp(rq, b); k = mix(k, R.k, b); curl *= 1 - b; blur *= 1 - b; page = mix(page, R.page, b); fade = 0; }
          else { p.copy(rp); q.copy(rq); k = R.k * sm(S.river[0] - .2, S.river[0] + .1, s); curl = 0; blur = 0; page = R.page; fade = 0; }
        } else if (s > S.river[0] + .2 && pick < 0) k = 0;
      }
      m4.compose(p, q, sc.setScalar(Math.max(k, .0001))); const E = m4.elements, i = j * 4;
      for (let y = 0; y < 3; y++) { const ar = M[y].array; ar[i] = E[y]; ar[i + 1] = E[y + 4]; ar[i + 2] = E[y + 8]; ar[i + 3] = E[y + 12]; }
      A.array[i] = (((j + shift) * 1) % P + P) % P; A.array[i + 1] = blur; A.array[i + 2] = curl; A.array[i + 3] = fade; B.array[j * 2] = 0; B.array[j * 2 + 1] = page;
    }
    for (const x of [...M, A, B]) x.needsUpdate = true;
    const beside = sm(S.camera[0] + .12, S.camera[1], s) * (1 - open); lens.uniforms.uC.value.set(tall ? .5 : mix(.5, .27, beside), tall ? mix(.5, .72, beside) : .5);
    lens.uniforms.uK.value = (.05 + Math.min(.04, speed * .25)) * (1 - sm(S.river[1] - .6, S.river[1] + .1, s));   // the three cards end sharp
    const pa = clamp((s - S.pass[0]) / (S.pass[1] - S.pass[0])), wh = tall ? .125 : .29, ww = wh * wordAspect * hgt / w, on = pa > 0 && pa < 1 ? 1 : 0;
    lens.uniforms.uTx.value.set(mix(1.02, -ww - .02, pa), ww, wh, on); lens.uniforms.uDim.value = .46 * sm(0, .1, pa) * (1 - sm(.9, 1, pa));
    const c1 = sm(S.cut[0], S.cut[1], s), c2 = leave(s); lens.uniforms.uCut.value.set(tall ? 2 : mix(1.02, .5, c1) + c2 * .55, tall ? mix(-.02, .5, c1) - c2 * .55 : -1);
    r.setRenderTarget(rt); r.clear(); r.render(scene, cam); r.setRenderTarget(null); r.render(post, flat); words(s);
  }
  function words(s) {
    for (const B_ of blocks) { const [i0, i1, o0, o1] = B_.t, on = s > i0 - .03 && s < o1 + (B_.slides ? 0 : .03); B_.el.style.visibility = on ? 'visible' : 'hidden'; if (!on) continue;
      if (B_.slides) { const out = leave(s) * .55; B_.el.style.translate = tall ? `0 ${(out * hgt).toFixed(1)}px` : `${(out * w).toFixed(1)}px 0`; }
      const I = clamp((s - i0) / (i1 - i0)), O = B_.slides ? 0 : clamp((s - o0) / (o1 - o0)), n = B_.letters.length, m = B_.lines.length;
      B_.letters.forEach((l, i) => { const a = sm(0, 1, (I * 1.65 - i / n * .75) / .4), b = sm(0, 1, (O * 1.5 - (1 - (i + 1) / n) * .7 - .3) / .45), v = a * (1 - b), d = 1 - v; l.style.opacity = v.toFixed(3); l.style.transform = `translate3d(0,${(d * .42).toFixed(3)}em,0) scaleY(${(1 + d * .22).toFixed(3)}) skewY(${(d * 5).toFixed(2)}deg)`; });
      B_.lines.forEach((l, i) => { const a = sm(0, 1, (I - .42 - i * .36 / m) / .22), b = sm(0, 1, (O - (m - 1 - i) * .08) / .24), v = a * (1 - b); l.style.opacity = v.toFixed(3); l.style.clipPath = `inset(-4% -4% ${((1 - v) * 104 - 4).toFixed(1)}% -4%)`; l.style.transform = `translate3d(0,${((1 - v) * 14).toFixed(1)}px,0)`; }); }
    stroke.style.strokeDashoffset = (1 - sm(S.work[0] + .22, S.work[1] + .1, s)).toFixed(4);
    const v = sm(S.work[0] + .2, S.work[1], s), sp = spread(), px = hgt / VH;
    tags.forEach((t, l) => { t.style.setProperty('--cw', (sp.k * px).toFixed(1) + 'px'); const a = sm(0, 1, (v * 1.5 - l * .25)); t.style.visibility = a > 0 ? 'visible' : 'hidden'; t.style.opacity = a.toFixed(3);
      const x = tall ? w / 2 + sp.k * px * .5 + 14 : w / 2 + (l - 1) * sp.k * sp.gap * px - sp.k * px / 2, y = tall ? hgt / 2 - (sp.y + (1 - l) * sp.dy) * px - 14 : hgt / 2 - (sp.y - sp.k * .625) * px + 12; t.style.transform = `translate3d(${x.toFixed(1)}px,${(y + (1 - a) * 12).toFixed(1)}px,0)`; });
  }
  requestAnimationFrame(frame);
  return { draw, SET: S };
}
