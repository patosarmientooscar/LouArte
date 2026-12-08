// One canvas, one draw call for all the cards, one lens pass on top.
import * as THREE from './vendor/three.module.min.js';
import { N, FORMATIONS, TRANSITIONS, SIG, sigFrame, pose, hash, clamp, smooth } from './formations.js';

const TAU = Math.PI * 2;

// Rounded 4:5 card as real geometry, so edges stay clean when it turns and bends
function cardGeometry(R = .055, C = 4, M = 10) {
  const axis = (half) => { const a = []; for (let i = 0; i <= C; i++) a.push(-half + R * i / C); for (let i = 1; i < M; i++) a.push(-half + R + (2 * half - 2 * R) * i / M); for (let i = 0; i <= C; i++) a.push(half - R + R * i / C); return a; };
  const X = axis(.5), Y = axis(.625), pos = [], uv = [], sq = [], idx = [], W = X.length;
  for (const y0 of Y) for (const x0 of X) {
    let x = x0, y = y0; const cx = .5 - R, cy = .625 - R;
    if (Math.abs(x) > cx && Math.abs(y) > cy) {
      const a = (Math.abs(x) - cx) / R, b = (Math.abs(y) - cy) / R;
      x = Math.sign(x) * (cx + R * a * Math.sqrt(1 - b * b / 2)); y = Math.sign(y) * (cy + R * b * Math.sqrt(1 - a * a / 2));
    }
    sq.push(x0, y0); pos.push(x, y, 0); uv.push(x + .5, y / 1.25 + .5);
  }
  for (let j = 0; j < Y.length - 1; j++) for (let i = 0; i < W - 1; i++) { const a = j * W + i; idx.push(a, a + 1, a + W, a + 1, a + W + 1, a + W); }
  const g = new THREE.InstancedBufferGeometry();
  g.setIndex(idx); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setAttribute('aSq', new THREE.Float32BufferAttribute(sq, 2)); g.instanceCount = N; return g;
}

const VERT = `
in vec4 aM0,aM1,aM2; in vec4 aA; in vec4 aB; in vec2 aSq; in vec3 aT; out vec2 vT;   // aT: portrait column, row, square corners  | aA: layer, blur, bend, dim   aB: flat, zoom, wipe, light
out vec2 vUv; flat out float vLayer; out vec4 vFx; out vec3 vGrade; out float vLit;
void main(){
  vec3 p=vec3(mix(position.xy,aSq,aT.z),0.); p.z+=aA.z*(p.x*p.x*1.1+p.y*p.x*.8-.1);
  vec4 h=vec4(p,1.); vec3 w=vec3(dot(aM0,h),dot(aM1,h),dot(aM2,h));
  vUv=vec2(p.x+.5,p.y/1.25+.5); vT=aT.xy; vLayer=aA.x; vFx=vec4(aA.y,aA.w,aB.y,aB.w); vGrade=vec3(aB.x,aB.z,0.); vLit=aB.w;
  gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);
}`;
const FRAG = `
precision highp float; precision highp sampler2DArray;
uniform sampler2DArray uTex; uniform sampler2D uLou; in vec2 vT; in vec2 vUv; flat in float vLayer; in vec4 vFx; in vec3 vGrade; in float vLit; out vec4 o;
void main(){
  vec2 uv=vUv; if(!gl_FrontFacing) uv.x=1.-uv.x;
  vec2 s=(uv-vec2(.5,.56))/vFx.z+vec2(.5,.56);
  vec3 c; if(vLayer<-.5) c=texture(uLou,vec2((vT.x+uv.x)/6.,1.-(vT.y+1.-uv.y)/8.),vFx.x-.35).rgb; else c=texture(uTex,vec3(s.x,1.-s.y,vLayer),vFx.x-.35).rgb;
  // flat, ungraded look for the edit chapter; the wipe turns it into the final photo
  float l=dot(c,vec3(.299,.587,.114));
  vec3 f=mix(vec3(l),c,.42)*.56+.235;
  float k=vGrade.x*step(vGrade.y,uv.x);
  c=mix(c,f,k);
  float line=vGrade.x*step(abs(uv.x-vGrade.y),.0022)*step(.001,vGrade.y)*step(vGrade.y,.999); c=mix(c,vec3(1.),line);
  c=mix(c,vec3(.54),vFx.y);
  o=vec4(c*vLit,1.);
}`;
// The lens: sharp in the middle, prism towards the edge, stronger the faster you move
const LENS = `
precision highp float; uniform sampler2D uT; uniform vec2 uRes; uniform float uV; uniform float uBase; in vec2 vUv; out vec4 o;
float n(vec2 p){return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715))));}
void main(){
  vec2 d=vUv-.5; vec2 a=d*vec2(min(uRes.x/uRes.y,1.6),1.); float r=length(a);
  float k=smoothstep(.36,1.0,r)*uBase+smoothstep(.1,.9,r)*uV;
  if(k<.0015){o=texture(uT,vUv);return;}
  vec3 c=vec3(0.),w=vec3(0.); float al=0.; float j=n(gl_FragCoord.xy)-.5;
  for(int i=0;i<SAMPLES;i++){
    float t=(float(i)+.5+j)/float(SAMPLES); vec4 s=texture(uT,vUv-d*k*(t-.5));
    vec3 sp=vec3(smoothstep(.7,.15,t),1.-abs(t-.5)*2.,smoothstep(.3,.85,t))+.06;
    c+=s.rgb*sp; w+=sp; al+=s.a;
  }
  c/=w; al/=float(SAMPLES); o=vec4(c,max(al,max(c.r,max(c.g,c.b))*step(.001,al)*al));
}`;

// The signature: a marker line in the same scene, so cards really pass in front of it and behind it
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
  float a=abs(vSide), aa=fwidth(vSide)*1.2; float edge=1.-smoothstep(1.-aa-.08,1.,a);
  // felt tip: faint streaks along the stroke, a little more ink at the fresh tip
  float streak=n(vec2(vS*46.,vSide*2.6)); float c=.88+.12*streak;
  float wet=smoothstep(.012,0.,uReveal-vT)*.08;
  // dry end: the felt runs out and the black shows through in lines
  float br=n(vec2(vS*9.,vSide*4.2))*.7+n(vec2(vS*31.,vSide*9.))*.3;
  float dry=mix(1.,smoothstep(vDry*.95-.12,vDry*.95+.05,br),smoothstep(0.,.25,vDry));
  float al=edge*dry*(.93+wet)*uAlpha; if(al<.004) discard;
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
    const A = (n) => { const a = new THREE.InstancedBufferAttribute(new Float32Array(N * 4), 4); a.setUsage(THREE.DynamicDrawUsage); g.setAttribute(n, a); return a; };
    this.m0 = A('aM0'); this.m1 = A('aM1'); this.m2 = A('aM2'); this.a = A('aA'); this.b = A('aB'); this.t = new THREE.InstancedBufferAttribute(new Float32Array(N * 3), 3); this.t.setUsage(THREE.DynamicDrawUsage); g.setAttribute('aT', this.t);
    this.mat = new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: VERT, fragmentShader: FRAG, side: THREE.DoubleSide, uniforms: { uTex: { value: null }, uLou: { value: null } } });
    const mesh = new THREE.Mesh(g, this.mat); mesh.frustumCulled = false; this.scene.add(mesh);
    this.ink = inkMesh(); this.ink.visible = false; this.scene.add(this.ink);
    this.rt = new THREE.WebGLRenderTarget(4, 4, { samples: 4, type: THREE.UnsignedByteType });
    this.lens = new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, defines: { SAMPLES: small ? 10 : 20 }, depthTest: false, depthWrite: false,
      vertexShader: 'out vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}', fragmentShader: LENS,
      uniforms: { uT: { value: this.rt.texture }, uRes: { value: new THREE.Vector2() }, uV: { value: 0 }, uBase: { value: small ? .045 : .06 } } });
    this.lens.blending = THREE.NoBlending;
    this.post = new THREE.Scene(); const q = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.lens); q.frustumCulled = false; this.post.add(q); this.ortho = new THREE.Camera();
    this.P = Array.from({ length: N }, () => ({ a: pose(), b: pose(), m: new THREE.Matrix4(), hov: 0, layer: 0, photo: null }));
    this.mx = 0; this.my = 0; this.vel = 0; this.hover = -1; this.V = { w: 11, tall: false, sel: 17 };
    this._e = new THREE.Vector3(); this._s = new THREE.Vector3(); this._q = new THREE.Quaternion(); this._ax = new THREE.Vector3(); this._m = new THREE.Matrix4();
    this.ray = new THREE.Raycaster(); this._o = new THREE.Vector3(); this._d = new THREE.Vector3();
  }

  // sets: { chapter: [layer index...] }
  async load(photos, url, onProgress) {
    const W = this.small ? 320 : 512, H = W * 1.25, n = photos.length, data = new Uint8Array(W * H * 4 * n);
    const c = document.createElement('canvas'); c.width = W; c.height = H; const x = c.getContext('2d', { willReadFrequently: true }); let done = 0;
    await Promise.all(photos.map(async (ph, i) => {
      const im = new Image(); im.src = url(ph); await im.decode();
      let sw = im.naturalWidth, sh = im.naturalHeight, sx = 0, sy = 0;
      { const k = Math.min(sw / W, sh / H), cw = W * k, ch = H * k; sx = (sw - cw) * ph.x / 100; sy = (sh - ch) * ph.y / 100; sw = cw; sh = ch; }
      x.drawImage(im, sx, sy, sw, sh, 0, 0, W, H); data.set(x.getImageData(0, 0, W, H).data, i * W * H * 4);
      onProgress(++done / n);
    }));
    const lou = this.mat.uniforms.uLou.value = await new THREE.TextureLoader().loadAsync('assets/lou.webp'); lou.anisotropy = 4; this.r.initTexture(lou);
    const t = new THREE.DataArrayTexture(data, W, H, n);
    t.format = THREE.RGBAFormat; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true;
    t.anisotropy = Math.min(8, this.r.capabilities.getMaxAnisotropy()); t.needsUpdate = true; this.mat.uniforms.uTex.value = t;
    this.r.initTexture(t);
  }

  size(w, h) {
    const dpr = Math.min(devicePixelRatio || 1, this.small ? 1.75 : 2, Math.sqrt(5.2e6 / (w * h)));
    this.r.setPixelRatio(dpr); this.r.setSize(w, h, false); this.rt.setSize(Math.round(w * dpr), Math.round(h * dpr)); this.lens.uniforms.uRes.value.set(w, h);
    this.cam.aspect = w / h; this.cam.updateProjectionMatrix();
    this.V.w = 2 * 10 * Math.tan(35 * Math.PI / 360) * w / h; this.V.tall = w / h < .85; this.w = w; this.h = h;
    this.ink.material.uniforms.uWidth.value = this.V.tall ? 1.75 : Math.max(1, 1100 / w);
  }

  // st: { a, b, p, La, Lb, wipe, ink }  — between formation a and b, p in 0..1
  frame(st, t, dt, layers) {
    const { V } = this, { a, b, p, La, Lb, wipe } = st, intro = 1, e = this._e, s = this._s, q = this._q, ax = this._ax;
    const custom = p > 0 && TRANSITIONS[a + '>' + b], out = this._out ??= { p: new THREE.Vector3(), q: new THREE.Quaternion(), s: 1, fly: 0, m: 0 };
    const S = .55, k = 1 - Math.exp(-dt * 10);
    for (let i = 0; i < N; i++) {
      const c = this.P[i]; let A = c.a, B = c.b, from, to, pp;
      A.dim = A.flat = A.sq = 0; A.zoom = 1; B.dim = B.flat = B.sq = 0; B.zoom = 1;
      FORMATIONS[a](A, i, La, t, V); if (p > 0) FORMATIONS[b](B, i, Lb, t, V); from = a; to = b; pp = p;
      // leave in a wave, not all at once
      const d = hash(i, 3) * .65 + (intro < 1 ? i / N : clamp(.5 - A.p.x / V.w)) * .35;
      let x = clamp(pp * (1 + S) - d * S), m = x < .5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2, fly = Math.sin(Math.PI * m);
      let sc = A.s, dim = A.dim, flat = A.flat, zoom = A.zoom;
      e.copy(A.p); q.copy(A.q);
      if (custom) {
        custom(i, A, B, p, t, V, out); e.copy(out.p); q.copy(out.q); sc = out.s; fly = out.fly; m = out.m;
        dim += (B.dim - dim) * m; flat = m > .25 ? B.flat : A.flat; zoom += (B.zoom - zoom) * m;
      } else if (m > 0) {
        e.lerp(B.p, m); const an = hash(i, 4) * TAU;
        e.x += fly * (Math.cos(an) * V.w * .2 - (intro < 1 ? 0 : .6)); e.y += fly * Math.sin(an) * 1.7; e.z += fly * (hash(i, 9) * 5.2 - 1.2);
        q.slerp(B.q, m);
        ax.set(.35 * (hash(i, 10) - .5), 1, .5 * (hash(i, 11) - .5)).normalize();
        this._qq ??= new THREE.Quaternion(); q.multiply(this._qq.setFromAxisAngle(ax, TAU * m * (intro < 1 ? 1 : (hash(i, 12) > .5 ? 1 : -1))));
        sc += (B.s - sc) * m; dim += (B.dim - dim) * m; flat = m > .25 ? B.flat : A.flat; zoom += (B.zoom - zoom) * m;
      }
      const shown = m > .25 ? to : from; c.layer = layers[shown][i]; c.s = sc;
      c.hov += ((this.hover === i ? 1 : 0) - c.hov) * k;
      if (c.hov > .001) { e.z += c.hov * .35; sc *= 1 + c.hov * .07; }
      c.m.compose(e, q, s.set(sc, sc, sc)); const E = c.m.elements, j = i * 4;
      for (const [at, r] of [[this.m0, 0], [this.m1, 1], [this.m2, 2]]) { const ar = at.array; ar[j] = E[r]; ar[j + 1] = E[r + 4]; ar[j + 2] = E[r + 8]; ar[j + 3] = E[r + 12]; }
      const depth = clamp((-e.z - 3) / 6), near = clamp((e.z - 3.4) / 3.5), far = 1 - clamp((-e.z - 1) / 14) * .25;
      this.a.array.set([c.layer, fly * 1.1 + depth * 1.6 + near * 3, (fly * .55 + clamp(this.vel * .25, -.22, .22)) * (hash(i, 13) > .5 ? 1 : -1), dim], j);
      const sq = A.sq * (1 - clamp(m * 4)) + B.sq * clamp(m * 4 - 3); if (sq > 0) this.a.array[j + 2] *= 1 - sq; this.t.array.set([i % 6, Math.floor(i / 6), sq], i * 3);
      this.b.array.set([flat, zoom, i === V.sel && shown === 'editing' ? wipe : 0, far], j);
    }
    for (const x of [this.m0, this.m1, this.m2, this.a, this.b, this.t]) x.needsUpdate = true;
    const still = a === 'hero' ? 0 : a === 'sig' && p === 0 ? .5 : (a === 'editing' || a === 'about') && p === 0 ? .25 : 1;
    // signature ink: revealed by the pen, and carried up with the page as the section leaves
    const ink = this.ink, F = sigFrame(V); ink.visible = st.ink > 0;
    if (ink.visible) { ink.material.uniforms.uReveal.value = st.ink; ink.scale.setScalar(F.s); ink.position.set(0, F.y + (st.inkY || 0) * 2 * 10 * Math.tan(35 * Math.PI / 360), 0); }
    this.cx = (this.cx ?? 0) + (this.mx * .55 * still - (this.cx ?? 0)) * k * .4; this.cy = (this.cy ?? 0) + (this.my * .35 * still - (this.cy ?? 0)) * k * .4;
    this.cam.position.set(this.cx, this.cy, 10); this.cam.lookAt(0, 0, 0); this.cam.updateMatrixWorld();
    const busy = a === 'hero' && p === 0 ? 0 : Math.sin(Math.PI * clamp(p)) * .16;
    const calm = Math.max(a === 'editing' || a === 'about' ? 1 - smooth(0, .4, p) : 0, b === 'editing' || b === 'about' ? smooth(.6, 1, p) : 0); this.lens.uniforms.uBase.value = (this.small ? .045 : .06) * (1 - calm);
    this.lens.uniforms.uV.value = a === 'hero' && p === 0 ? 0 : Math.min(.42, busy + Math.abs(this.vel) * .12);
    this.r.setRenderTarget(this.rt); this.r.clear(); this.r.render(this.scene, this.cam); this.r.setRenderTarget(null); this.r.render(this.post, this.ortho);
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
