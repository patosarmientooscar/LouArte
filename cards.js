// One canvas, one draw call for all the cards (and the pieces of the portrait), one lens pass, then the paint.
import * as THREE from './vendor/three.module.min.js';
import { N, MAXP, FORMATIONS, TRANSITIONS, SIG, SEL, sigFrame, pose, clamp, smooth, VH, tiles, lineFromRing, AC } from './formations.js';
import { streamArc } from './stream.js';
import { Paint } from './paint.js';

// Rounded 4:5 card as real geometry, so edges stay clean when it turns and bends
function cardGeometry(R = .055, C = 4, Mx = 10) {
  const axis = (half) => { const a = []; for (let i = 0; i <= C; i++) a.push(-half + R * i / C); for (let i = 1; i < Mx; i++) a.push(-half + R + (2 * half - 2 * R) * i / Mx); for (let i = 0; i <= C; i++) a.push(half - R + R * i / C); return a; };
  const X = axis(.5), Y = axis(.625), pos = [], sq = [], idx = [], W = X.length;
  for (const y0 of Y) for (const x0 of X) {
    let x = x0, y = y0; const cx = .5 - R, cy = .625 - R;
    if (Math.abs(x) > cx && Math.abs(y) > cy) {
      const a = (Math.abs(x) - cx) / R, b = (Math.abs(y) - cy) / R;
      x = Math.sign(x) * (cx + R * a * Math.sqrt(1 - b * b / 2)); y = Math.sign(y) * (cy + R * b * Math.sqrt(1 - a * a / 2));
    }
    sq.push(x0, y0); pos.push(x, y, 0);
  }
  for (let j = 0; j < Y.length - 1; j++) for (let i = 0; i < W - 1; i++) { const a = j * W + i; idx.push(a, a + 1, a + W, a + 1, a + W + 1, a + W); }
  const g = new THREE.InstancedBufferGeometry();
  g.setIndex(idx); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('aSq', new THREE.Float32BufferAttribute(sq, 2)); g.instanceCount = N; return g;
}

// aA: layer, blur, bend, dim   aB: mark, zoom, light, -   aR: portrait region (u0, v0, du, dv)   aC: portrait on the back, clip to his silhouette, square corners, the photo being edited
const VERT = `
in vec4 aM0,aM1,aM2,aA,aB,aR,aC; in vec2 aSq;
out vec2 vUv; flat out float vLayer; out vec4 vA; out vec4 vB; out vec4 vR; out vec4 vC;
void main(){
  vec3 p=vec3(mix(position.xy,aSq,aC.z),0.); p.z+=aA.z*(p.x*p.x*1.4-.12);
  vec4 h=vec4(p,1.); vec3 w=vec3(dot(aM0,h),dot(aM1,h),dot(aM2,h));
  vUv=vec2(p.x+.5,p.y/1.25+.5); vLayer=aA.x; vA=aA; vB=aB; vR=aR; vC=aC;
  gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);
}`;
const FRAG = `
precision highp float; precision highp sampler2DArray;
uniform sampler2DArray uTex; uniform sampler2D uLou, uMask, uEdit, uBefore;
uniform vec4 uCut; uniform vec2 uRes; uniform vec4 uEditMap; uniform float uEditRot, uEditGrade, uHasBefore; uniform vec3 uLens;
in vec2 vUv; flat in float vLayer; in vec4 vA; in vec4 vB; in vec4 vR; in vec4 vC; out vec4 o;
// the simulated "before": flat, a little dark, cooler, lifted blacks (config.js can give a real one)
vec3 before(vec3 c){ float l=dot(c,vec3(.299,.587,.114)); vec3 f=mix(vec3(l),c,.55); f=(f-.5)*.7+.5; f*=vec3(.95,.99,1.04); return f*.9+.035; }
vec2 editUV(vec2 q){ return vec2(.5+(q.x-.5)*uEditMap.x, uEditMap.y+q.y*uEditMap.z); }
void main(){
  // the text half of a split section cuts the cards with a hard vertical line
  vec2 fc=vec2(gl_FragCoord.x, uRes.y-gl_FragCoord.y);
  if(fc.x>uCut.x && fc.x<uCut.z && fc.y>uCut.y && fc.y<uCut.w) discard;
  vec2 uv=vUv; bool back=!gl_FrontFacing; if(back) uv.x=1.-uv.x;
  vec2 lu=vR.xy+uv*vR.zw;
  if(vC.y>.5 && texture(uMask,lu).r<.5) discard;
  vec3 c;
  if(back && vC.x>.5) c=texture(uLou,lu,-.6).rgb;
  else if(vC.w>.5){
    // the photo being edited: full resolution, levelled and tightened inside its frame
    vec2 q=uv-.5; q.y*=1.25; float cs=cos(uEditRot), sn=sin(uEditRot); q=mat2(cs,-sn,sn,cs)*q; q.y/=1.25; q=q/vB.y+.5;
    vec3 aft=texture(uEdit,editUV(q)).rgb;
    vec3 bef=uHasBefore>.5?texture(uBefore,editUV(q)).rgb:before(aft);
    vec3 col=mix(aft,bef,uEditGrade);
    // the glass lens: finished colour inside, real refraction and a split of colour at its rim
    vec2 d=(uv-uLens.xy)*vec2(1.,1.25); float r=length(d)/max(uLens.z,1e-4);
    if(uLens.z>0. && r<1.06){
      float bend=.82+.18*r*r; vec2 base=uLens.xy+(uv-uLens.xy)*bend;
      float rim=smoothstep(.72,1.,r);
      vec2 qq=base-.5; qq.y*=1.25; qq=mat2(cs,-sn,sn,cs)*qq; qq.y/=1.25; qq=qq/vB.y+.5;
      vec2 sh=(uv-uLens.xy)*rim*.05;
      vec3 inside=vec3(texture(uEdit,editUV(qq+sh)).r, texture(uEdit,editUV(qq)).g, texture(uEdit,editUV(qq-sh)).b);
      inside*=1.+.08*(1.-r*r);
      float m=smoothstep(1.02,.98,r);
      col=mix(col,inside,m);
      col+=vec3(1.)*smoothstep(.93,.985,r)*smoothstep(1.03,.985,r)*.55;     // the bright edge of the glass
      col*=1.-smoothstep(.78,.97,r)*.12*m;
    }
    c=col;
  }
  else c=texture(uTex,vec3(uv.x,1.-uv.y,vLayer),vA.y-.35).rgb;
  // a mark from the pick: a white tab in the corner
  if(vB.x>.01){ vec2 mk=(uv-vec2(.86,.92))*vec2(1.,1.25); float dm=length(mk); c=mix(c,vec3(1.),smoothstep(.07,.06,dm)*vB.x); }
  c*=1.-vA.w*.82;
  o=vec4(c*vB.z,1.);
}`;
// The lens: sharp in the middle, prism towards the edge, stronger the faster you move
const LENS = `
precision highp float; uniform sampler2D uT; uniform vec2 uRes; uniform float uV; uniform float uBase; in vec2 vUv; out vec4 o;
float n(vec2 p){return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715))));}
void main(){
  vec2 d=vUv-.5; vec2 a=d*vec2(min(uRes.x/uRes.y,1.6),1.); float r=length(a);
  float k=smoothstep(.55,1.08,r)*(uBase+uV);
  if(k<.0015){o=texture(uT,vUv);return;}
  vec3 c=vec3(0.),w=vec3(0.); float al=0.; float j=n(gl_FragCoord.xy)-.5;
  for(int i=0;i<SAMPLES;i++){
    float t=(float(i)+.5+j)/float(SAMPLES); vec4 s=texture(uT,vUv-d*k*(t-.5));
    vec3 sp=vec3(smoothstep(.7,.15,t),1.-abs(t-.5)*2.,smoothstep(.3,.85,t))+.06;
    c+=s.rgb*sp; w+=sp; al+=s.a;
  }
  c/=w; al/=float(SAMPLES); o=vec4(c,max(al,max(c.r,max(c.g,c.b))*step(.001,al)*al));
}`;

// The signature: a white marker line in the same scene, so cards pass in front of it and behind it
const INK_V = `
in vec2 aN; in float aSide; in float aT; in float aS; in float aDry; uniform float uWidth;
out float vSide; out float vT; out float vS; out float vDry;
void main(){ vSide=aSide; vT=aT; vS=aS; vDry=aDry;
  vec3 p=vec3(position.xy+aN*aSide*uWidth,0.); gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.); }`;
const INK_F = `
precision highp float; uniform float uReveal; uniform float uAlpha; in float vSide; in float vT; in float vS; in float vDry; out vec4 o;
float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
void main(){
  if(vT>uReveal) discard;
  float a=abs(vSide), aa=fwidth(vSide)*1.2; float edge=1.-smoothstep(1.-aa-.05,1.,a);
  // felt tip: fine streaks along the line, a little more ink at the fresh tip, a slightly ragged edge
  float streak=n(vec2(vS*52.,vSide*3.1)); float c=.9+.1*streak;
  float wet=smoothstep(.01,0.,uReveal-vT)*.06;
  float rag=n(vec2(vS*90.,a*2.))*.18; edge*=1.-smoothstep(.86-rag,1.,a)*.6;
  // dry end: the felt runs out and the black shows through in lines
  float br=n(vec2(vS*9.,vSide*4.2))*.65+n(vec2(vS*34.,vSide*11.))*.35;
  float dry=mix(1.,smoothstep(vDry*.95-.12,vDry*.95+.05,br),smoothstep(0.,.25,vDry));
  float al=edge*dry*(.95+wet)*uAlpha; if(al<.004) discard;
  o=vec4(vec3(min(1.,c+wet)),al);
}`;
function inkMesh() {
  const pos = [], nn = [], side = [], tt = [], ss = [], dry = [], idx = []; let base = 0;
  for (const st of SIG.strokes) {
    st.forEach((p, i) => {
      const a = st[Math.max(0, i - 1)], b = st[Math.min(st.length - 1, i + 1)], dx = b.x - a.x, dy = b.y - a.y, l = Math.hypot(dx, dy) || 1, nx = -dy / l * p.w, ny = dx / l * p.w;
      for (const sd of [-1, 1]) { pos.push(p.x, p.y, 0); nn.push(nx, ny); side.push(sd); tt.push(p.t); ss.push(p.s); dry.push(p.dry); }
      if (i < st.length - 1) { const k = base + i * 2; idx.push(k, k + 1, k + 2, k + 1, k + 3, k + 2); }
    });
    base += st.length * 2;
  }
  const g = new THREE.BufferGeometry(), F = (n, a, k) => g.setAttribute(n, new THREE.Float32BufferAttribute(a, k));
  F('position', pos, 3); F('aN', nn, 2); F('aSide', side, 1); F('aT', tt, 1); F('aS', ss, 1); F('aDry', dry, 1); g.setIndex(idx);
  const m = new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: INK_V, fragmentShader: INK_F, transparent: true, depthWrite: false, side: THREE.DoubleSide,
    uniforms: { uReveal: { value: 0 }, uAlpha: { value: 1 }, uWidth: { value: 1 } } });
  const mesh = new THREE.Mesh(g, m); mesh.frustumCulled = false; mesh.renderOrder = 2; return mesh;
}

export class Cards {
  constructor(canvas, { small }) {
    this.small = small;
    const r = this.r = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: false, powerPreference: 'high-performance', premultipliedAlpha: true });
    r.outputColorSpace = THREE.LinearSRGBColorSpace; r.setClearColor(0, 0);
    this.cam = new THREE.PerspectiveCamera(35, 1, .1, 60); this.scene = new THREE.Scene();
    const g = this.g = cardGeometry();
    const A = (n) => { const a = new THREE.InstancedBufferAttribute(new Float32Array(MAXP * 4), 4); a.setUsage(THREE.DynamicDrawUsage); g.setAttribute(n, a); return a; };
    this.m0 = A('aM0'); this.m1 = A('aM1'); this.m2 = A('aM2'); this.a = A('aA'); this.b = A('aB'); this.rr = A('aR'); this.c = A('aC');
    this.U = { uTex: { value: null }, uLou: { value: null }, uMask: { value: null }, uEdit: { value: null }, uBefore: { value: null }, uHasBefore: { value: 0 },
      uCut: { value: new THREE.Vector4(-1, -1, -1, -1) }, uRes: { value: new THREE.Vector2(1, 1) }, uEditMap: { value: new THREE.Vector4(1, 0, 1, 0) },
      uEditRot: { value: 0 }, uEditGrade: { value: 0 }, uLens: { value: new THREE.Vector3() } };
    this.mat = new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: VERT, fragmentShader: FRAG, side: THREE.DoubleSide, uniforms: this.U });
    const mesh = new THREE.Mesh(g, this.mat); mesh.frustumCulled = false; this.scene.add(mesh);
    this.ink = inkMesh(); this.ink.visible = false; this.scene.add(this.ink);
    this.rt = new THREE.WebGLRenderTarget(4, 4, { samples: small ? 2 : 4, type: THREE.UnsignedByteType });
    this.lens = new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, defines: { SAMPLES: small ? 8 : 18 }, depthTest: false, depthWrite: false,
      vertexShader: 'out vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}', fragmentShader: LENS,
      uniforms: { uT: { value: this.rt.texture }, uRes: { value: new THREE.Vector2() }, uV: { value: 0 }, uBase: { value: small ? .04 : .055 } } });
    this.lens.blending = THREE.NoBlending;
    this.post = new THREE.Scene(); const q = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.lens); q.frustumCulled = false; this.post.add(q); this.ortho = new THREE.Camera();
    this.paint = new Paint(r, small);
    this.P = Array.from({ length: MAXP }, () => ({ a: pose(), b: pose(), m: new THREE.Matrix4(), hov: 0, layer: 0, s: 0, mm: 0, pos: new THREE.Vector3(), q: new THREE.Quaternion() }));
    this.mx = 0; this.my = 0; this.vel = 0; this.hover = -1; this.V = { w: 11, W: 1, H: 1, u: .01, stack: false, line: Array.from({ length: N }, (_, i) => i) };
    this._e = new THREE.Vector3(); this._s = new THREE.Vector3(); this._q = new THREE.Quaternion(); this._ax = new THREE.Vector3(); this._m = new THREE.Matrix4();
    this.ray = new THREE.Raycaster(); this._o = new THREE.Vector3(); this._d = new THREE.Vector3(); this.count = N;
  }

  async load(photos, url, onProgress, extra) {
    const W = this.small ? 384 : 512, H = W * 1.25, n = photos.length, data = new Uint8Array(W * H * 4 * n);
    const c = document.createElement('canvas'); c.width = W; c.height = H; const x = c.getContext('2d', { willReadFrequently: true }); let done = 0;
    await Promise.all(photos.map(async (ph, i) => {
      const im = new Image(); im.src = url(ph); await im.decode();
      let sw = im.naturalWidth, sh = im.naturalHeight, sx = 0, sy = 0;   // card copies carry no gallery stamp
      { const k = Math.min(sw / W, sh / H), cw = W * k, ch = H * k; sx = (sw - cw) * ph.x / 100; sy = (sh - ch) * ph.y / 100; sw = cw; sh = ch; }
      x.drawImage(im, sx, sy, sw, sh, 0, 0, W, H); data.set(x.getImageData(0, 0, W, H).data, i * W * H * 4);
      onProgress(++done / n);
    }));
    const TL = new THREE.TextureLoader();
    const [lou, mask, edit, bef] = await Promise.all([TL.loadAsync('assets/lou.webp'), TL.loadAsync('assets/lou-mask.png'), TL.loadAsync(extra.edit.after), extra.edit.before ? TL.loadAsync(extra.edit.before) : null]);
    lou.anisotropy = 4; this.U.uLou.value = lou; this.U.uMask.value = mask; mask.generateMipmaps = false; mask.minFilter = THREE.LinearFilter;
    edit.anisotropy = 8; this.U.uEdit.value = edit;
    if (bef) { this.U.uBefore.value = bef; this.U.uHasBefore.value = 1; } else this.U.uBefore.value = edit;
    // the edited photo: drop the gallery stamp at its foot, cover the 4:5 frame
    const iw = edit.image.width, ih = edit.image.height, st = extra.stamp * iw / 1600, ah = ih - st, asp = iw / ah, fit = asp > .8 ? .8 / asp : 1;
    this.U.uEditMap.value.set(fit, st / ih, ah / ih * (asp > .8 ? 1 : asp / .8), 0);
    // the mask in memory, to tile the portrait
    const mc = document.createElement('canvas'), mw = 290, mh = Math.round(mw * mask.image.height / mask.image.width); mc.width = mw; mc.height = mh;
    const mx = mc.getContext('2d', { willReadFrequently: true }); mx.drawImage(mask.image, 0, 0, mw, mh); const md = mx.getImageData(0, 0, mw, mh).data, d = new Uint8Array(mw * mh);
    for (let i = 0; i < mw * mh; i++) d[i] = md[i * 4]; this.mask = { w: mw, h: mh, d };
    for (const t of [lou, mask, edit, bef]) if (t) this.r.initTexture(t);
    const t = new THREE.DataArrayTexture(data, W, H, n);
    t.format = THREE.RGBAFormat; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true;
    t.anisotropy = Math.min(8, this.r.capabilities.getMaxAnisotropy()); t.needsUpdate = true; this.U.uTex.value = t;
    this.r.initTexture(t);
  }

  size(w, h, stack) {
    const dpr = this.dpr = Math.min(devicePixelRatio || 1, this.small ? 1.75 : 2, Math.sqrt(5.2e6 / (w * h)));
    this.r.setPixelRatio(dpr); this.r.setSize(w, h, false); this.rt.setSize(Math.round(w * dpr), Math.round(h * dpr)); this.lens.uniforms.uRes.value.set(w, h);
    this.U.uRes.value.set(Math.round(w * dpr), Math.round(h * dpr));
    this.cam.aspect = w / h; this.cam.updateProjectionMatrix();
    Object.assign(this.V, { w: VH * w / h, W: w, H: h, u: VH / h, stack, tall: stack });
    this.ink.material.uniforms.uWidth.value = stack ? 1.7 : Math.max(1.05, 1150 / w);
    this.w = w; this.h = h;
    if (this.mask) this.V.tiles = tiles(this.V, this.mask);
  }

  // st: { a, b, p, La, Lb, ink, inkA, cut, edit:{rot, zoom, grade, lens}, paint }
  frame(st, t, dt, layers) {
    const { V } = this, { a, b, p, La, Lb } = st, e = this._e, s = this._s, q = this._q, n = this._ax;
    const custom = p > 0 && TRANSITIONS[a + '>' + b], out = this._out ??= { p: new THREE.Vector3(), q: new THREE.Quaternion(), s: 1, m: 0, bend: 0 };
    const k = 1 - Math.exp(-dt * 10), cam = this.cam.position, pv = this._pv ??= new THREE.Vector3(), speed = clamp(Math.abs(this.vel));
    if (a === 'sig' && p > 0) lineFromRing(V);
    const pieces = (a === 'about' || b === 'about') && V.tiles, count = pieces ? V.tiles.count : N;
    if (count !== this.count) { this.g.instanceCount = count; this.count = count; }
    const AA = this.a.array, BB = this.b.array, RR = this.rr.array, CC = this.c.array;
    for (let i = 0; i < count; i++) {
      const c = this.P[i], A = c.a, B = c.b, j = i * 4;
      A.dim = A.sq = A.bend = A.mark = A.lou = A.clip = 0; A.zoom = 1; B.dim = B.sq = B.bend = B.mark = B.lou = B.clip = 0; B.zoom = 1;
      let sc, dim, m = 0, bend = 0, sq, lou, clip, mark;
      if (i < N) {
        FORMATIONS[a](A, i, La, t, V); if (p > 0) FORMATIONS[b](B, i, Lb, t, V);
        sc = A.s; dim = A.dim; bend = A.bend; e.copy(A.p); q.copy(A.q);
        if (p > 0) {
          // one line: a card's delay depends only on its place in it
          if (custom) custom(i, A, B, p, t, V, out); else streamArc(out, i, N, A, B, p);
          e.copy(out.p); q.copy(out.q); sc = out.s; m = out.m; bend = out.bend;
          dim += (B.dim - dim) * m;
        }
        sq = A.sq + (B.sq - A.sq) * (p > 0 ? m : 0); lou = m > .5 ? B.lou : A.lou; clip = m > .5 ? B.clip : A.clip; mark = A.mark * (1 - m) + B.mark * m;
        c.mm = m;
      } else {
        // a piece of the portrait: it rides inside its card until the card lands, then splits off to its own place
        const T = V.tiles.list[i], par = this.P[T.parent];
        if (a === 'about' && p === 0) { FORMATIONS.about(A, i, La, t, V); e.copy(A.p); q.copy(A.q); sc = A.s; }
        else if (b === 'about') {
          FORMATIONS.about(B, i, Lb, t, V); const g = smooth(.62, 1, par.mm) * (T.fig ? 1 : 0);
          e.copy(par.pos).lerp(B.p, g); q.copy(par.q).slerp(B.q, g); sc = g > 0 ? B.s * (.5 + .5 * g) : 0; e.z += Math.sin(g * Math.PI) * .25;
          A.sq = 0; A.lou = B.lou; A.clip = B.clip; A.dim = 0;
        } else {
          FORMATIONS.about(A, i, 1, t, V); const pk = AC.leaveAt(T.parent), g = smooth(Math.max(0, pk - .12), pk, p);
          e.copy(A.p).lerp(par.pos, g); q.copy(A.q); sc = A.s * (1 - g);
        }
        dim = 0; sq = A.sq; lou = A.lou; clip = A.clip; mark = 0;
      }
      const shown = m > .25 ? b : a; c.layer = layers[shown][i]; c.s = sc;
      c.pos.copy(e); c.q.copy(q);
      c.hov += ((this.hover === i ? 1 : 0) - c.hov) * k;
      if (c.hov > .001) { e.z += c.hov * .35; sc *= 1 + c.hov * .06; }
      c.m.compose(e, q, s.set(sc, sc, sc)); const E = c.m.elements;
      const M0 = this.m0.array, M1 = this.m1.array, M2 = this.m2.array;   // the three rows of the matrix, no garbage per card
      M0[j] = E[0]; M0[j + 1] = E[4]; M0[j + 2] = E[8]; M0[j + 3] = E[12]; M1[j] = E[1]; M1[j + 1] = E[5]; M1[j + 2] = E[9]; M1[j + 3] = E[13]; M2[j] = E[2]; M2[j + 1] = E[6]; M2[j + 2] = E[10]; M2[j + 3] = E[14];
      // blur only where a lens would lose it: very close to the camera, seen edge-on, or at the edge of the frame
      let blur = 0;
      if (sc > 0) {
        n.set(0, 0, 1).applyQuaternion(q); const face = Math.abs(n.dot(pv.subVectors(cam, e).normalize()));
        pv.copy(e).project(this.cam);
        const near = clamp((e.z - 3.4) / 3), edgeOn = 1 - smooth(.08, .36, face), rim = smooth(.86, 1.12, Math.max(Math.abs(pv.x), Math.abs(pv.y)));
        blur = near * 3 + edgeOn * 1.4 + rim * 1.2;
      }
      const light = 1 - clamp((-e.z - 2) / 16) * .3;
      AA[j] = c.layer; AA[j + 1] = i >= N ? 0 : blur; AA[j + 2] = bend * (.42 + speed * .25); AA[j + 3] = dim;
      BB[j] = mark; BB[j + 1] = shown === 'editing' && i === SEL ? (st.edit?.zoom ?? 1) : 1; BB[j + 2] = light; BB[j + 3] = 0;
      const T = V.tiles && (a === 'about' || b === 'about') ? V.tiles.list[i] : null;
      if (T) { RR[j] = T.u0; RR[j + 1] = T.v0; RR[j + 2] = T.du; RR[j + 3] = T.dv; } else { RR[j] = RR[j + 1] = 0; RR[j + 2] = RR[j + 3] = 1; }
      CC[j] = lou; CC[j + 1] = clip; CC[j + 2] = sq; CC[j + 3] = shown === 'editing' && i === SEL ? 1 : 0;
    }
    for (const x of [this.m0, this.m1, this.m2, this.a, this.b, this.rr, this.c]) { x.needsUpdate = true; x.addUpdateRange?.(0, count * 4); }
    // the edit
    const E = st.edit; if (E) { this.U.uEditRot.value = E.rot; this.U.uEditGrade.value = E.grade; this.U.uLens.value.set(E.lens[0], E.lens[1], E.lens[2]); }
    // the cut: the text half of a split section, in device px
    const C = st.cut, d = this.dpr; if (C) this.U.uCut.value.set(C.x0 * d, C.y0 * d, C.x1 * d, C.y1 * d); else this.U.uCut.value.set(-1, -1, -1, -1);
    // signature ink: written by time once the ring is closed
    const ink = this.ink, F = sigFrame(V); ink.visible = st.ink > 0 && (st.inkA ?? 1) > 0;
    if (ink.visible) { ink.material.uniforms.uReveal.value = st.ink; ink.material.uniforms.uAlpha.value = st.inkA ?? 1; ink.scale.setScalar(F.s); ink.position.set(0, F.y, 0); }
    // camera: a little parallax from the pointer, none where shapes must sit exactly on the page
    const calmShape = x => x === 'editing' || x === 'about' || x === 'hero' || x === 'sig';
    const still = calmShape(a) && (p === 0 || calmShape(b)) ? 0 : .6;
    this.cx = (this.cx ?? 0) + (this.mx * .4 * still - (this.cx ?? 0)) * k * .4; this.cy = (this.cy ?? 0) + (this.my * .25 * still - (this.cy ?? 0)) * k * .4;
    this.cam.position.set(this.cx, this.cy, 10); this.cam.lookAt(this.cx * .5, this.cy * .5, 0); this.cam.updateMatrixWorld();
    const calm = Math.max(a === 'editing' || a === 'about' ? 1 - smooth(0, .4, p) : 0, b === 'editing' || b === 'about' ? smooth(.6, 1, p) : 0);
    this.lens.uniforms.uBase.value = (this.small ? .04 : .055) * (1 - calm);
    this.lens.uniforms.uV.value = Math.min(.26, Math.abs(this.vel) * .1);
    this.r.setRenderTarget(this.rt); this.r.clear(); this.r.render(this.scene, this.cam); this.r.setRenderTarget(null); this.r.render(this.post, this.ortho);
    this.paint.render();
  }

  pick(nx, ny) {
    this.ray.setFromCamera({ x: nx, y: ny }, this.cam); let best = 1e9, hit = -1;
    for (let i = 0; i < N; i++) {
      if (this.P[i].s < .2) continue; this._m.copy(this.P[i].m).invert(); const o = this._o.copy(this.ray.ray.origin).applyMatrix4(this._m), d = this._d.copy(this.ray.ray.direction).transformDirection(this._m);
      const t = -o.z / d.z; if (t < 0) continue; const x = o.x + d.x * t, y = o.y + d.y * t; if (Math.abs(x) > .5 || Math.abs(y) > .625) continue;
      const D = this._d.set(x, y, 0).applyMatrix4(this.P[i].m).distanceTo(this.cam.position); if (D < best) { best = D; hit = i; }
    }
    return hit;
  }
  rectOf(x, y, z, sc) {
    const d = 10 - z, f = this.h / (2 * d * Math.tan(35 * Math.PI / 360)), w = sc * f, h = w * 1.25;
    return { x: this.w / 2 + x * f - w / 2, y: this.h / 2 - y * f - h / 2, w, h };
  }
  // Screen rectangle of a card, ignoring its turn
  rect(i) {
    const c = this.P[i], v = new THREE.Vector3().setFromMatrixPosition(c.m), z = 10 - v.z, f = this.h / (2 * z * Math.tan(35 * Math.PI / 360)); v.project(this.cam);
    const w = c.s * f, h = w * 1.25; return { x: (v.x + 1) / 2 * this.w - w / 2, y: (1 - v.y) / 2 * this.h - h / 2, w, h };
  }
}
