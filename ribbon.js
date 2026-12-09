// Photos lie down as a wall beside the text -> carousel -> river -> four streams -> four cards.
// Every card is a slot that travels through all of it; the photo it carries is its number in the photo list.
import * as THREE from './vendor/three.module.min.js';
import { workCards } from './timing.js';
import { GOLD, RIBBON, COVERS } from './config.js';
import { photoArray, watcher, pixelRatio, onQuality } from './gpu.js';

const V3 = THREE.Vector3, Q = THREE.Quaternion, TAU = Math.PI * 2;
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const sm = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const sm5 = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * t * (t * (t * 6 - 15) + 10); };
const mix = (a, b, t) => a + (b - a) * t;

/* ------------ numbers to play with ------------ */
export const SET = {
  cols: 7, rows: 6,    // the wall: just enough photos to fill the half of the screen they are seen in
  gapX: 1.1, gapZ: 1.36,
  drift: .16,          // wall speed at rest, cards per second; every row moves the opposite way to the next
  carousel: 10,
  // the scroll, in screens. 0: the section fills the screen. Before it (negative): it is still coming up over the hero
  lay: [-.72, .34],                      // the photos are laid down one after another
  open: [1.2, 1.95], exit: [1.8, 3.25],  // text and edge leave together; a few photos stand up as the carousel
  pass: [2.9, 5.0],                      // the big heading crosses the carousel
  river: [4.8, 6.5],                     // river, four streams, four cards
  work: [6.2, 6.75], total: 7.15,
  heading: 'WE ARE BUILT FOR BIG GAMES',
  heroes: COVERS.map(id => RIBBON.indexOf(id)),   // the photo that ends on top of each card (position in the photo list)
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
float cover(vec2 uv,float R){ vec2 q=abs((uv-.5)*vec2(1.,1.25))-vec2(.5,.625)+R; float d=length(max(q,0.))+min(max(q.x,q.y),0.)-R; return clamp(-d/max(length(vec2(dFdx(d),dFdy(d))),1e-6),0.,1.); }
void main(){ float al=cover(vUv,.05); if(al<.004) discard; vec2 uv=vUv; if(!gl_FrontFacing) uv.x=1.-uv.x; uv.y=1.-uv.y; vec3 c;
  float edge=1.-abs(dot(normalize(vN),normalize(cameraPosition-vP)));
  float b=vF.x*smoothstep(.45,.97,edge);
  if(b<.004) c=texture(uT,vec3(uv,vL),-.4).rgb;
  else { vec3 s=vec3(0.),w=vec3(0.); for(int i=0;i<9;i++){ float t=float(i)/8.; vec3 k=vec3(smoothstep(.75,.1,t),1.-abs(t-.5)*1.8,smoothstep(.25,.9,t))+.05; s+=texture(uT,vec3(clamp(uv+vec2((t-.5)*b,0.),.002,.998),vL),1.2*min(1.,b*6.)).rgb*k; w+=k; } c=s/w; }
  float l=.94+.06*abs(normalize(vN).y); o=vec4(mix(c*l,uG,vF.y)*al,al); }`;
const LENS = `precision highp float; uniform sampler2D uT; uniform vec2 uR,uC,uCut; uniform vec3 uG; uniform float uK,uDim,uTop; uniform sampler2D uW; uniform vec4 uTx; uniform vec3 uRw; in vec2 vUv; out vec4 o;
float n(vec2 p){return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715))));}
vec4 raw(vec2 uv);
vec4 shot(vec2 uv){ vec4 c=raw(uv); return vec4(c.rgb+uG*(1.-c.a),c.a); }
vec4 raw(vec2 uv){ vec2 d=uv-uC; float r=length(d*vec2(min(uR.x/uR.y,1.5),1.)); float k=smoothstep(.42,.95,r)*uK; if(k<.0015) return texture(uT,uv);
  vec3 c=vec3(0.),w=vec3(0.); float a=0.,j=n(gl_FragCoord.xy)-.5;
  for(int i=0;i<TAPS;i++){ float t=(float(i)+.5+j)/float(TAPS); vec4 s=texture(uT,uv-d*k*(t-.5)); vec3 p=vec3(smoothstep(.7,.15,t),1.-abs(t-.5)*2.,smoothstep(.3,.85,t))+.06; c+=s.rgb*p; w+=p; a+=s.a; }
  a/=float(TAPS); return vec4(c/w,a); }
// uTx: left edge, width, height, strength. Letters swell as they reach the carousel
vec2 at(vec2 uv){ float x=(uv.x-.5)*uR.x/uR.y; float g=1.+.2*exp(-x*x*3.2); return vec2((uv.x-uTx.x)/uTx.y,(uv.y-.5)/(uTx.z*g)+.5); }
float word(vec2 uv){ vec2 t=at(uv); if(t.x<0.||t.x>1.||t.y<0.||t.y>1.) return 0.; return texture(uW,t).r; }
// the gold of the hero heading (GOLD in config.js). uRw: shape of the sheet, its lines, height of a capital in a line
vec3 gold(vec2 t){ float c=(1.-fract(t.y*uRw.y)-(1.-uRw.z)*.5)/uRw.z, f=fract((t.x*uRw.x*uRw.y/uRw.z*.978+c*.208)/BAND); vec3 g=TONE0; TONES
  g=mix(g,vec3(1.),.34*clamp(1.-c/.46,0.,1.)); return mix(g,vec3(.275,.149,0.),.26*clamp((c-.46)/.54,0.,1.)); }
void main(){
  // the photos never meet a line: towards the text (and under the logo) they go out of focus and melt into the white page
  float t=max(smoothstep(uCut.x-.3,uCut.x,vUv.x),1.-smoothstep(uCut.y,uCut.y+.17,vUv.y)), tp=uTop*smoothstep(.74,1.04,vUv.y), m0=max(t,tp);
  if(t>.995){o=vec4(uG,1.);return;}
  if(m0>.004){ vec3 s=vec3(0.); float j=n(gl_FragCoord.xy)*6.283; for(int i=0;i<12;i++){ float a=j+float(i)*2.39996, r=sqrt((float(i)+.5)/12.)*.034*m0; vec4 q=texture(uT,vUv+vec2(cos(a)*uR.y/uR.x,sin(a))*r); s+=q.rgb+uG*(1.-q.a); }
    o=vec4(mix(s/12.,uG,max(smoothstep(.12,.97,t),smoothstep(.1,1.,tp)*.96)),1.); return; }
  vec4 c=shot(vUv); if(uTx.w<.001){o=vec4(c.rgb,1.);return;}
  float sz=min(1.,uTx.z/uRw.y/.29); vec2 px=vec2(uR.y/uR.x,1.)*.0045*sz; float m=word(vUv);   // the fringe goes with the size of the letters
  vec2 gr=vec2(word(vUv+vec2(px.x*2.,0.))-word(vUv-vec2(px.x*2.,0.)),word(vUv+vec2(0.,px.y*2.))-word(vUv-vec2(0.,px.y*2.)));
  vec4 b=shot(vUv+gr*vec2(uR.y/uR.x,1.)*.035*sz); float on=smoothstep(.3,.7,c.a);                // photos bend at the edge of each letter
  vec3 split=vec3(word(vUv+vec2(px.x*.8,0.)),m,word(vUv-vec2(px.x*.8,0.)));             // on a photo: gold with a prism edge
  vec3 photo=mix(mix(c.rgb,b.rgb,on)*(1.-uDim),gold(at(vUv)),split);
  vec3 paper=mix(c.rgb,vec3(.067),m);                                                        // on the background: black
  o=vec4(mix(paper,photo,on),1.); }`;

const rgb = c => `vec3(${[1, 3, 5].map(i => (parseInt(c.slice(i, i + 2), 16) / 255).toFixed(4))})`;
const LENS_GOLD = LENS.replace('BAND', GOLD.band.toFixed(3)).replace('TONE0', rgb(GOLD.tones[0][1])).replace('TONES', GOLD.tones.slice(1).map(([p, c], i) => `g=mix(g,${rgb(c)},clamp((f-${GOLD.tones[i][0].toFixed(3)})/${(p - GOLD.tones[i][0]).toFixed(3)},0.,1.));`).join(' '));

export async function mountRibbon(root, { photos, settings = {} }) {
  const S = { ...SET, ...settings }, N = S.cols * S.rows, P = photos.length;
  const $ = s => root.querySelector(s), stage = $('.rb-stage'), tags = [...root.querySelectorAll('.rb-stage .rb-tag')], stroke = $('.rb-stroke mask path');
  const still = () => { root.classList.add('rb-still'); root.style.height = ''; const g = document.createElement('div'); g.className = 'rb-grid'; for (const p of photos.slice(0, 9)) { const i = new Image(); i.src = p; i.alt = ''; i.loading = 'lazy'; g.append(i); } stage.prepend(g); };
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return still();
  const small = Math.min(innerWidth, innerHeight) < 600; let r;
  try { r = new THREE.WebGLRenderer({ canvas: $('.rb-gl'), alpha: false, antialias: false, powerPreference: 'high-performance' }); } catch { return still(); }
  r.outputColorSpace = THREE.LinearSRGBColorSpace; 

  /* text blocks: headings split into letters, words never break */
  const textEl = $('.rb-steps'), blocks = [['.rb-title', [...S.work, 99, 100]]].map(([sel, t]) => { const el = $(sel), h = el.querySelector('h2'), label = h.textContent.trim();
    h.innerHTML = `<span class="rb-vh">${label}</span><span aria-hidden="true">${label.split(' ').map(w => `<u>${[...w].map(c => `<i>${c}</i>`).join('')}</u>`).join(' ')}</span>`;
    return { el, t, letters: [...h.querySelectorAll('i')], lines: [...el.querySelectorAll('[data-line]')] }; });

  /* photos into one texture array */
  const W = small ? 384 : 640, tex = await photoArray(r, photos, W, W * 1.25);

  const cam = new THREE.PerspectiveCamera(35, 1, .1, 80), scene = new THREE.Scene(), g = cardGeometry(N);
  const attr = (n, k) => { const a = new THREE.InstancedBufferAttribute(new Float32Array(N * k), k); a.setUsage(THREE.DynamicDrawUsage); g.setAttribute(n, a); return a; };
  const M = [attr('aM0', 4), attr('aM1', 4), attr('aM2', 4)], A = attr('aA', 4), B = attr('aB', 2);
  const ground = new THREE.Color(getComputedStyle(root).getPropertyValue('--ground').trim() || '#fff').convertLinearToSRGB();
  r.setClearColor(ground, 0);
  const mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: VERT, fragmentShader: FRAG, side: THREE.DoubleSide, transparent: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, depthWrite: true, uniforms: { uT: { value: tex }, uG: { value: new V3(ground.r, ground.g, ground.b) } } })); mesh.frustumCulled = false; scene.add(mesh);
  const rt = new THREE.WebGLRenderTarget(4, 4);
  const lens = new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, defines: { TAPS: small ? 8 : 10 }, depthTest: false, depthWrite: false, blending: THREE.NoBlending, vertexShader: 'out vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}', fragmentShader: LENS_GOLD, uniforms: { uRw: { value: new V3(1, 1, .8) }, uT: { value: rt.texture }, uR: { value: new THREE.Vector2() }, uC: { value: new THREE.Vector2(.5, .5) }, uK: { value: .05 }, uCut: { value: new THREE.Vector2(2, -1) }, uG: { value: new V3(ground.r, ground.g, ground.b) }, uDim: { value: 0 }, uTop: { value: 1 }, uW: { value: null }, uTx: { value: new THREE.Vector4(2, 1, .4, 0) } } });
  const post = new THREE.Scene(), quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), lens); quad.frustumCulled = false; post.add(quad); const flat = new THREE.Camera();

  /* the big heading, drawn once */
  await Promise.all([document.fonts.load('400 100px Anton'), document.fonts.load('600 100px "Sofia Sans Extra Condensed"')]);
  function sheet(lines, width) {
    const c = document.createElement('canvas'), x = c.getContext('2d'); let fs = small ? 300 : 420; const set = () => { x.font = `400 ${fs}px Anton`; x.textBaseline = 'alphabetic'; return Math.max(...lines.map(l => x.measureText(l).width)); };
    let tw = set(); const lim = Math.min(r.capabilities.maxTextureSize, width) - 80; if (tw > lim) { fs *= lim / tw; tw = set(); }
    const row = Math.ceil(fs * 1.02); c.width = Math.ceil(tw + 60); c.height = row * lines.length; x.fillStyle = '#000'; x.fillRect(0, 0, c.width, c.height); set(); x.fillStyle = '#fff'; const m = x.measureText('BUILT'), cap = m.actualBoundingBoxAscent;
    lines.forEach((l, i) => x.fillText(l, (c.width - x.measureText(l).width) / 2, row * i + (row + cap) / 2));
    const t = new THREE.CanvasTexture(c); t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.anisotropy = 4; return { t, aspect: c.width / c.height, n: lines.length, cap: cap / row };
  }
  const long = sheet([S.heading], small ? 4096 : 8192); let whole = null;   // whole: the sentence that fits the screen, for when the section is short
  const lineEl = $('.rb-line canvas'), lineX = lineEl.getContext('2d', { alpha: false });

  let w = 1, hgt = 1, tall = false, sp_ = null, wordsAt = -1; const moved = watcher(), depth = new Float32Array(N), order2 = Array.from({ length: N }, (_, i) => i), tmp = new Float32Array(N * 4);
  function size() { sp_ = null; whole = null; w = stage.clientWidth; hgt = stage.clientHeight; tall = w < 761; const d = pixelRatio(w, hgt, small); moved.reset(); wordsAt = -1; r.setPixelRatio(d); r.setSize(w, hgt, false); rt.setSize(Math.round(w * d), Math.round(hgt * d)); lineEl.width = r.domElement.width; lineEl.height = r.domElement.height; lens.uniforms.uR.value.set(w, hgt); cam.aspect = w / hgt; cam.updateProjectionMatrix(); }
  new ResizeObserver(size).observe(stage); size(); onQuality(size);

  /* ---- the world: the wall lies on the floor, to the left of the view ---- */
  const xR = 2.2, zFar = -S.rows * S.gapZ + 1.2;
  const p = new V3(), p0 = new V3(), p1 = new V3(), p2 = new V3(), p3 = new V3(), t1 = new V3(), q = new Q(), q0 = new Q(), q1 = new Q(), qa = new Q(), e = new THREE.Euler(), m4 = new THREE.Matrix4(), sc = new V3();
  const lying = new Q().setFromEuler(new THREE.Euler(-Math.PI / 2, 0, 0)), UP = new V3(0, 1, 0);
  const bez = (t, o) => { const s = 1 - t; return o.set(0, 0, 0).addScaledVector(p0, s * s * s).addScaledVector(p1, 3 * s * s * t).addScaledVector(p2, 3 * s * t * t).addScaledVector(p3, t * t * t); };

  /* camera: where it looks, how far, how high, turned how much, and how far the view is pushed sideways. It settles while the photos land */
  const CAM = () => tall ? { x: xR - 3.9, y: 0, z: -3.1, d: 7.4, up: .92, yaw: -.42, side: 0, lift: -.24 } : { x: xR - 3.7, y: 0, z: -2.75, d: 5.5, up: .95, yaw: -.42, side: .25, lift: 0 };
  const right = new V3(), upv = new V3(), fwd = new V3();
  function camera(s) {
    const c = CAM(), k = 1 - sm5(S.lay[0], S.lay[1] + .25, s), d = c.d + 1.5 * k, up = c.up - .16 * k;
    const cu = Math.cos(up); cam.position.set(c.x + Math.sin(c.yaw) * cu * d, c.y + Math.sin(up) * d, c.z + Math.cos(c.yaw) * cu * d); cam.up.set(0, 1, 0); cam.lookAt(c.x, c.y, c.z); cam.updateMatrixWorld();
    const vh = 2 * d * Math.tan(17.5 * Math.PI / 180); cam.matrixWorld.extractBasis(right, upv, fwd); cam.position.addScaledVector(right, c.side * vh * cam.aspect).addScaledVector(upv, c.lift * vh); cam.updateMatrixWorld();
  }

  // cards that become the carousel: a diagonal from the far right to the middle, in leaving order
  const picks = []; for (let i = 0; i < S.carousel; i++) picks.push(i);
  // the two cards nearest the right edge of each row, wherever the rows have stopped
  function choose(d) { const at = []; for (let j = 0; j < N; j++) { const qn = j, row = Math.floor(qn / S.cols), col = qn - row * S.cols, c2 = (((col + (row & 1 ? 1 : -1) * d) % S.cols) + S.cols) % S.cols; if (c2 < S.cols - .2) at.push([row, c2, j]); }
    const out = []; for (let r = S.rows - 2; out.length < S.carousel; r--) out.push(...at.filter(x => x[0] === r).sort((a, b) => b[1] - a[1]).slice(0, 2).map(x => x[2])); picks.splice(0, picks.length, ...out.slice(0, S.carousel)); }
  const order = j => picks.indexOf(j);

  /* ---- after the wall everything is placed as seen from the camera, which no longer moves ---- */
  const VH = 2 * 8.1 * Math.tan(17.5 * Math.PI / 180), t2 = new V3(), rp = new V3(), rq = new Q(), qb = new Q(), qc = new Q();
  function carousel(i, P_, Q_) { const n = S.carousel, th = (i + spin) / n * TAU, R = tall ? 1.06 : 2.45; P_.set(Math.sin(th) * R, .12 - Math.cos(th) * .2, -8.4 + Math.cos(th) * R).applyMatrix4(cam.matrixWorld); Q_.copy(cam.quaternion).multiply(qa.setFromEuler(e.set(.1, th, 0, 'XYZ'))); }

  // Photo list order is football, basketball, volleyball, track, football... so photo % 4 is the stream
  const PER = 10, GAP = 1.62, RUN = 18, RISE = 5, HEAD = 11, lane = new Int8Array(N).fill(-1), rank = new Int8Array(N), topOf = new Uint8Array(N); let sortedFor = null;
  function sortStreams(key) {
    sortedFor = key; lane.fill(-1); topOf.fill(0); const ph = j => j % P, all = [...picks, ...Array.from({ length: N }, (_, j) => j).filter(j => !picks.includes(j))];
    for (let l = 0; l < 4; l++) { const mine = all.filter(j => ph(j) % 4 === l), hero = [...mine].reverse().find(j => ph(j) === S.heroes[l]), list = [...mine.filter(j => j !== hero).slice(0, PER - 1), hero]; list.forEach((j, i) => { lane[j] = l; rank[j] = i; }); topOf[hero] = 1; }
  }
  const TILT = .62, sT = Math.sin(TILT), cT = Math.cos(TILT), hash = i => { const x = Math.sin(i * 127.1) * 43758.5453; return x - Math.floor(x); };
  const spread = () => sp_ ||= (c => ({ c, k: c.k / hgt * VH, D: c.two ? Math.min(.95, VH * cam.aspect * .2) : c.dx / hgt * VH, at: c.at.map(a => ({ x: (a.x - w / 2) / hgt * VH, y: (.5 - a.y / hgt) * VH })) }))(workCards(root));
  const bedX = (v, l, D) => { const amp = tall ? .5 : Math.min(2.5, VH * cam.aspect * .24); return amp * Math.sin(v * 6.6 + .5) * (1 - sm(.5, .86, v)) + (l - 1.5) * mix(tall ? .5 : 1.02, D, sm(.48, .96, v)); };
  function flow(j, s) {
    const l = lane[j], i = rank[j], sp = spread(), F = clamp((s - S.river[0]) / (S.river[1] - S.river[0])), fed = (PER * GAP + RUN + RISE - HEAD + 1) * mix(F, sm(0, 1, F), .6);
    const at = HEAD + fed - i * GAP - [.35, 0, .7, .2][l], run = Math.min(at, RUN), v = run / RUN, D = sp.D, size = tall ? .47 : .95;
    const Z = -10.8 + 12.3 * v, X = bedX(v, l, D), yaw = Math.atan2(bedX(v + .012, l, D) - X, 12.3 * .012);
    const ripple = .07 * Math.sin(at * .9 + l * 2 + spin * 3);                    // the surface of the water
    rp.set(X, -.5 - sT * Z + cT * ripple, -9 + cT * Z + sT * ripple); rq.setFromEuler(e.set(-(Math.PI / 2 - TILT) + .12 * Math.cos(at * .9 + l * 2 + spin * 3), 0, 0)).multiply(qb.setFromAxisAngle(t1.set(0, 0, 1), yaw * .75));
    let k = size * sm(-.5, 1, at), page = .22 * Math.sin(at * .9 + l);
    if (at > RUN) { const u = sm(0, 1, (at - RUN) / RISE), grow = mix(size * 1.05, sp.k, sm(S.river[0] + .7, S.river[1] + .05, s)), tidy = sm(S.river[1] - .2, S.river[1] + .12, s);
      const tx = sp.c.two ? mix((l - 1.5) * D, sp.at[l].x, sm(S.river[0] + .6, S.river[1], s)) : sp.at[l].x, ty = sp.at[l].y;
      const lift = Math.sin(Math.PI * u); rp.set(mix(rp.x, tx, u), mix(rp.y, ty, u) + lift * .25, mix(rp.z, -8.1 + i * .006, u) + lift * .7);
      qc.setFromEuler(e.set(0, 0, (hash(j) - .5) * .13 * (1 - tidy) * (topOf[j] ? .3 : 1))); rq.slerp(qc, u); k = mix(size, grow, u); page = mix(page, 0, u) + lift * .35; if (tidy > .98 && !topOf[j]) k = 0; }
    rp.applyMatrix4(cam.matrixWorld); rq.premultiply(cam.quaternion); return { k, page };
  }

  const leave = s => sm5(S.open[0], S.open[1], s);
  let wall = 0, laid = 0, spin = 0, last = 0, vel = 0, lastS = 0;
  // Selected work: the card under the mouse (or keyboard) comes forward, the other three step back and fade into the page. heat[l] eases by time
  let hotAt = -1; const heat = [0, 0, 0, 0];
  tags.forEach((t, l) => { const on = () => { hotAt = l; }, off = () => { if (hotAt === l) hotAt = -1; };
    t.addEventListener('pointerenter', on); t.addEventListener('pointerleave', off); t.addEventListener('focus', () => t.matches(':focus-visible') && on()); t.addEventListener('blur', off); });
  // called by the page's one loop. top: where the section's top edge is on screen (px). Returns true while it is on screen
  // Once the section has been seen it is short (class on the section): the wall lies there and drifts; on the next screen the sentence stands over the
  // turning photos. That second picture is drawn first and copied to its own canvas, so both scroll with the page like any other picture
  let turn = 0;
  function frame(top, dt) { if (root.classList.contains('short')) { const t2 = top + hgt, a = top < innerHeight && t2 > 0, b = t2 < innerHeight && t2 + hgt > 0;
      if (b && (!a || ++turn % 2)) { moved.reset(); draw(4, a ? 0 : dt, true); lineX.drawImage(r.domElement, 0, 0); moved.reset(); } if (a) draw(.9, dt); return a || b; }
    if (top >= innerHeight || top + root.offsetHeight <= 0) return false; draw(clamp(-top / hgt, -1, S.total), dt); return true; }
  function draw(s, dt, line = false) {
    if (line || lastS === 4) lastS = s; vel += ((s - lastS) / Math.max(dt, .008) - vel) * Math.min(1, dt * 6); lastS = s; const speed = Math.abs(vel) / 7;
    const hold = 1 - sm(S.open[0], S.exit[0], s), push = 1 + clamp(speed * 3, 0, .5); laid = sm(S.lay[1] - .3, S.lay[1] + .1, s);
    spin += dt * .32 * (1 - sm(S.river[0] - .25, S.river[0] + .1, s));
    if (laid <= 0) wall = 0; else wall += S.drift * push * laid * hold * dt;                        // by time
    const row2 = (wall + 1.1 * sm(S.lay[1], S.open[0] + .4, s)) * laid;                              // and a little with the scroll
    const key = row2.toFixed(3); if (s > S.exit[0] && (line ? !sortedFor : key !== sortedFor)) { choose(row2); sortStreams(key); }
    const lay = clamp((s - S.lay[0]) / (S.lay[1] - S.lay[0])), open = sm(S.exit[0], S.exit[0] + .85, s), gone = sm(S.exit[0] + .5, S.exit[1] - .3, s);
    camera(s);
    const ek = 1 - Math.exp(-Math.min(dt, .05) * 9); let warm = 0; for (let l = 0; l < 4; l++) { heat[l] += ((hotAt === l ? 1 : 0) - heat[l]) * ek; if (heat[l] < 1e-3) heat[l] = 0; warm += heat[l]; }
    const show = line ? 0 : sm(S.work[0] + .2, S.work[1], s) * clamp(warm);   // only once the cards have landed
    const vh = 2 * 8.1 * Math.tan(17.5 * Math.PI / 180);

    for (let j = 0; j < N; j++) {
      let k = 1, curl = 0, page = 0, blur = 0, fade = 0; const row = Math.floor(j / S.cols), col = j - row * S.cols, lane2 = (((col + (row & 1 ? 1 : -1) * row2) % S.cols) + S.cols) % S.cols;
      // its place on the floor, and how it gets there: it comes in low from the left, standing, and is laid down like a print on a table
      const z = zFar + row * S.gapZ, wait = (row / (S.rows - 1) * .55 + (1 - col / (S.cols - 1)) * .45) * .62, u = sm5(0, 1, (lay - wait) / .38), v = 1 - u;
      p.set(xR - (S.cols - lane2) * S.gapX, .02, z); k = sm(.02, .16, lane2) * (1 - sm(S.cols - .14, S.cols - .02, lane2));
      if (v > 0) { p.x -= v * v * 4.6; p.y += Math.sin(Math.PI * Math.min(1, v * .72)) * 1.15 + v * .5; p.z += v * 1.5; q.setFromEuler(e.set(-Math.PI / 2 + v * 1.05, v * -.5, v * .38)); page = .55 * Math.sin(Math.PI * u); k *= sm(0, .12, u); } else q.copy(lying);

      if (s > S.exit[0]) {                                      // leaving: a few stand up and become the carousel, the rest shrink away
        const pick = order(j), n = S.carousel, ax = xR - 7.2, az = -3.6, o = 1 - (1 - .36 * open) * (1 - .5 * gone);
        p.x = mix(p.x, ax, o); p.z = mix(p.z, az, o); k *= (1 - o) * (1 - .06 * open);
        if (pick >= 0) {
          const u0 = S.exit[0] + .08 + pick / n * .7, u = sm5(u0, u0 + .68, s); carousel(pick, p3, q1);
          p0.copy(p); q0.copy(q); p1.copy(p0).addScaledVector(upv, .4).addScaledVector(fwd, 1.5); p2.copy(p3).addScaledVector(upv, .9).addScaledVector(right, -1.2);
          if (u > 0) { bez(u, p); q.copy(q0).slerp(q1, u).multiply(qa.setFromAxisAngle(UP, Math.sin(Math.PI * u) * 1.15)); k = mix(Math.max(k, .01), tall ? .67 : 1.42, u); curl = mix(curl, -.34, u); page = .25 * Math.sin(Math.PI * u); blur = .12 * u; }
        } else { fade = sm(.35, .95, gone); if (fade > .995) k = 0; }
        if (s > S.river[0] - .3 && lane[j] >= 0) {                // the river takes them, sorts them by sport and fills three cards
          const R = flow(j, s), b = pick >= 0 ? sm5(S.river[0] - .25 + pick * .05, S.river[0] + .45 + pick * .05, s) : 1;
          if (pick >= 0) { p.lerp(t2.copy(rp), b).addScaledVector(upv, Math.sin(Math.PI * b) * .7); q.slerp(rq, b); k = mix(k, R.k, b); curl *= 1 - b; blur *= 1 - b; page = mix(page, R.page, b); fade = 0; }
          else { p.copy(rp); q.copy(rq); k = R.k * sm(S.river[0] - .2, S.river[0] + .1, s); curl = 0; blur = 0; page = R.page; fade = 0; }
        } else if (s > S.river[0] + .2 && pick < 0) k = 0;
      }
      if (show > 0 && lane[j] >= 0) { const h = heat[lane[j]], o = clamp(warm - h); k *= 1 + show * (.05 * h - .03 * o); fade = Math.max(fade, show * .4 * o); }
      depth[j] = -t2.subVectors(p, cam.position).dot(fwd); m4.compose(p, q, sc.setScalar(Math.max(k, .0001))); const E = m4.elements, i = j * 4;
      for (let y = 0; y < 3; y++) { const ar = M[y].array; ar[i] = E[y]; ar[i + 1] = E[y + 4]; ar[i + 2] = E[y + 8]; ar[i + 3] = E[y + 12]; }
      A.array[i] = j % P; A.array[i + 1] = blur; A.array[i + 2] = curl; A.array[i + 3] = fade; B.array[j * 2] = 0; B.array[j * 2 + 1] = page;
    }
    // back to front, so the smooth edge of a card blends with what is behind it
    order2.sort((x, y) => depth[y] - depth[x] || x - y);
    for (const x of [...M, A, B]) { const z = x.itemSize, ar = x.array; tmp.set(ar); for (let i = 0; i < N; i++) for (let y = 0; y < z; y++) ar[i * z + y] = tmp[order2[i] * z + y]; }
    const beside = 1 - open; lens.uniforms.uC.value.set(tall ? .5 : mix(.5, .27, beside), tall ? mix(.5, .72, beside) : .5);
    lens.uniforms.uK.value = (.05 + Math.min(.04, speed * .25)) * (1 - sm(S.river[1] - .6, S.river[1] + .1, s));   // the three cards end sharp
    const pa = clamp((s - S.pass[0]) / (S.pass[1] - S.pass[0])), wh = tall ? .125 : .29, ww = wh * long.aspect * hgt / w, on = pa > 0 && pa < 1 ? 1 : 0;
    lens.uniforms.uTx.value.set(mix(1.02, -ww - .02, pa), ww, wh, on); lens.uniforms.uDim.value = .46 * sm(0, .1, pa) * (1 - sm(.9, 1, pa));
    const W_ = line ? whole ||= sheet(tall ? ['WE ARE BUILT', 'FOR BIG GAMES'] : [S.heading], 4096) : long; lens.uniforms.uW.value = W_.t; lens.uniforms.uRw.value.set(W_.aspect, W_.n, W_.cap);
    if (line) { lens.uniforms.uTx.value.set(.05, .9, .9 * w / hgt / W_.aspect, 1); lens.uniforms.uDim.value = .5; }   // all of it, from side to side
    const c2 = leave(s); lens.uniforms.uCut.value.set(tall ? 3 : .56 + c2 * .8, tall ? .46 - c2 * .7 : -1); lens.uniforms.uTop.value = beside;
    const u = lens.uniforms;
    if (moved([...M.map(x => x.array), A.array, B.array, cam.matrixWorld.elements, u.uC.value.toArray(), u.uCut.value.toArray(), u.uTx.value.toArray(), [u.uK.value, u.uDim.value, u.uTop.value]], [])) {   // a still picture is not drawn again
      for (const x of [...M, A, B]) x.needsUpdate = true;
      r.setRenderTarget(rt); r.clear(); r.render(scene, cam); r.setRenderTarget(null); r.render(post, flat);
    }
    if (!line && s !== wordsAt) { wordsAt = s; words(s); }
  }
  function words(s) {
    const out = leave(s); textEl.style.visibility = out < 1 ? 'visible' : 'hidden'; textEl.style.translate = tall ? `0 ${(out * .62 * hgt).toFixed(1)}px` : `${(out * .55 * w).toFixed(1)}px 0`;   // the text is there from the start and leaves with the white
    for (const B_ of blocks) { const [i0, i1, o0, o1] = B_.t, on = s > i0 - .03 && s < o1 + .03; B_.el.style.visibility = on ? 'visible' : 'hidden'; if (!on) continue;
      const I = clamp((s - i0) / (i1 - i0)), O = clamp((s - o0) / (o1 - o0)), n = B_.letters.length, m = B_.lines.length;
      B_.letters.forEach((l, i) => { const a = sm(0, 1, (I * 1.65 - i / n * .75) / .4), b = sm(0, 1, (O * 1.5 - (1 - (i + 1) / n) * .7 - .3) / .45), v = a * (1 - b), d = 1 - v; l.style.opacity = v.toFixed(3); l.style.transform = `translate3d(0,${(d * .42).toFixed(3)}em,0) scaleY(${(1 + d * .22).toFixed(3)}) skewY(${(d * 5).toFixed(2)}deg)`; });
      B_.lines.forEach((l, i) => { const a = sm(0, 1, (I - .42 - i * .36 / m) / .22), b = sm(0, 1, (O - (m - 1 - i) * .08) / .24), v = a * (1 - b); l.style.opacity = v.toFixed(3); l.style.clipPath = `inset(-4% -4% ${((1 - v) * 104 - 4).toFixed(1)}% -4%)`; l.style.transform = `translate3d(0,${((1 - v) * 14).toFixed(1)}px,0)`; }); }
    stroke.style.strokeDashoffset = (1 - sm(S.work[0] + .22, S.work[1] + .1, s)).toFixed(4);
    const v = sm(S.work[0] + .2, S.work[1], s), c = spread().c;
    tags.forEach((t, l) => { t.style.setProperty('--cw', c.k.toFixed(1) + 'px'); t.style.setProperty('--tg', c.gap + 'px'); const a = sm(0, 1, (v * 1.6 - l * .2)); t.style.visibility = a > 0 ? 'visible' : 'hidden'; t.style.opacity = a.toFixed(3);
      t.style.transform = `translate3d(${(c.at[l].x - c.k / 2).toFixed(1)}px,${(c.at[l].y + c.k * .625 + c.gap + (1 - a) * 12).toFixed(1)}px,0)`; });
  }
  await r.compileAsync(scene, cam); await r.compileAsync(post, flat); draw(-1, 0);   // compiled and drawn once before anyone sees it
  return { frame, draw, SET: S };
}
