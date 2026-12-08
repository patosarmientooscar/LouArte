// Thick paint strokes, drawn in the one WebGL canvas.
// 1. bake(): once, the GPU paints a long strip of brush texture at high resolution:
//    R = bristle load (greyscale paint on black), G = height (ridges, grooves, lumps), B = where the second colour runs,
//    A = low-frequency roughness for the dry, broken edges.
// 2. The stroke shader lays that strip along a zigzag path (sharp corners, one segment over the other), colours it,
//    lights it from the height map, cuts it with a few knife scrapes, drips at the turns, and reveals it along its length.
//    Text on top is knocked out of the paint (uText) so it always sits on black.
import * as THREE from './vendor/three.module.min.js';
const RAW = THREE.LinearSRGBColorSpace;

const NOISE = `
float h21(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y);}
float fbm(vec2 p){float s=0.,a=.5;for(int i=0;i<5;i++){s+=a*vn(p);p=p*2.03+17.1;a*=.5;}return s;}`;

const BAKE = `precision highp float; in vec2 vUv; out vec4 o; ${NOISE}
void main(){
  float x=vUv.x*6., y=vUv.y;               // the strip is six stroke-widths long; y runs across the width
  // bristle grooves: streaks along the stroke, a few pixels apart, never finer than the texture can hold
  float g1=vn(vec2(x*1.8,y*64.)), g2=vn(vec2(x*.6,y*26.)), g3=vn(vec2(x*3.2,y*110.));
  float groove=g1*.5+g2*.32+g3*.18;
  // load: full in the body; here and there a bristle runs dry for a while and the black shows through
  float dry=smoothstep(.6,.78,vn(vec2(x*.8+3.,y*40.)))*smoothstep(.35,.75,vn(vec2(x*.22+9.,y*5.)));
  float load=clamp(.58+groove*.55-dry,0.,1.);
  // impasto: lumps where the paint piles up, and ridge lines left where the brush lifted
  float lumps=smoothstep(.52,.86,fbm(vec2(x*1.4,y*3.2)));
  float rg=fbm(vec2(x*1.1+5.,y*2.4)); float ridge=pow(1.-abs(rg*2.-1.),7.);
  float h=groove*.42+lumps*.42+ridge*.3;
  // the second colour: a few streaks dragged along with the first
  float two=smoothstep(.6,.72,vn(vec2(x*.28,y*7.))*.72+vn(vec2(x*.9,y*28.))*.28);
  float rough=fbm(vec2(x*2.4,y*5.));
  o=vec4(load,h,two,rough);
}`;

// the quad covers the panel: uRect in CSS px from the top-left; vUv runs right and down
const STROKE_V = `out vec2 vUv; uniform vec4 uRect; uniform vec2 uView;
void main(){ vUv=vec2(position.x,1.-position.y); vec2 p=uRect.xy+vUv*uRect.zw; gl_Position=vec4(p.x/uView.x*2.-1., 1.-p.y/uView.y*2., 0., 1.); }`;

const STROKE_F = `precision highp float; in vec2 vUv; out vec4 o;
uniform sampler2D uBrush, uText; uniform vec4 uRect; uniform float uAspect, uMode, uTextOn, uAlpha;
uniform vec2 uPa[7]; uniform float uNa, uWa, uRa; uniform vec3 uA1, uA2;
uniform vec2 uPb[7]; uniform float uNb, uWb, uRb; uniform vec3 uB1, uB2; uniform vec3 uC3;
${NOISE}
// one stroke: returns colour (rgb), coverage (a); height in h
vec4 stroke(vec2 f, vec2 P[7], float n, float W, float rev, vec3 c1, vec3 c2, float tri, float seed, out float hOut){
  float total=0.; for(int s=0;s<6;s++){ if(float(s)>=n-1.) break; total+=length(P[s+1]-P[s]); }
  float head=rev*total; vec4 res=vec4(0.); float h=0., acc=0.;
  for(int s=0;s<6;s++){
    if(float(s)>=n-1.) break;
    vec2 a=P[s], b=P[s+1], d=b-a; float len=length(d); vec2 t=d/len, nn=vec2(-t.y,t.x);
    float u=dot(f-a,t), v=dot(f-a,nn), U=acc+u;
    float w=W*(1.-.1*float(s)/max(1.,n-2.));
    float ext=w*.55;                                  // segments run on past the corner so the turns stay sharp
    if(u<-ext*(s==0?0.:1.)-.02*w || u>len+ext || abs(v)>w) { acc+=len; continue; }
    vec2 tuv=vec2(U/(6.*2.*W)+seed, v/(2.*w)+.5);
    vec4 B=texture(uBrush,tuv);
    float e=1.-abs(v)/w;                               // 1 in the middle, 0 at the edge
    float dry=smoothstep(.55,1.,U/total)*.55;          // the brush runs out towards the end
    float T=mix(.96,.06,smoothstep(.0,.22+B.a*.3,e))+dry*(1.-e*.5)+(B.a-.5)*.2;
    float cov=smoothstep(T-.07,T+.07,B.r);
    // ragged start and end of each segment: the bristles leave one by one
    float endU=min(u+(s==0?w*.1:ext), len+ext-u);
    cov*=smoothstep(0.,w*.5,endU+(B.r-.5)*w*.9);
    // reveal: the paint arrives along the path, with a bristly front
    cov*=smoothstep(0.,w*.25,head-U+(B.r-.5)*w*.6);
    // knife cuts: a few thin scrapes along the stroke where the black shows through
    float k1=abs(v-w*(.28*sin(seed*7.+float(s)*2.1))-(u-len*.5)*.06);
    float cut=smoothstep(.008*w,.022*w,k1)+step(.5,abs(u-len*.45)/len);
    float k2=abs(v+w*.52-(u-len*.3)*.1);
    cut*=smoothstep(.006*w,.018*w,k2)+step(.18,abs(u-len*.62)/len);
    cov*=clamp(cut,0.,1.);
    if(cov<.002){ acc+=len; continue; }
    // colour: the second colour runs in streaks; the contact stroke carries three bands across its width
    vec3 col=mix(c1,c2,B.b*(.85+.15*e));
    if(tri>.5){ float q=v/(2.*w)+.5+(B.r-.5)*.08; col=q<.34?c1:(q<.67?c2:uC3); }
    float hh=B.g*.6+(1.-e)*(1.-e)*.9*cov+smoothstep(.02*w,.0,k1)*.4;   // paint piles up at the edges and beside the cuts
    // later segments are painted over earlier ones
    res=vec4(mix(res.rgb,col,cov),max(res.a,cov)); h=mix(h,hh,cov);
    acc+=len;
  }
  // drops: a few beads of paint flicked off at the sharp turns
  for(int s=1;s<6;s++){
    if(float(s)>=n-1.) break;
    vec2 c=P[s]; vec2 din=normalize(P[s]-P[s-1]), dout=normalize(P[s+1]-P[s]); vec2 out2=normalize(din-dout+1e-4);
    float reached=step(0., head-1.);
    for(int k=0;k<3;k++){
      float fk=float(k); vec2 dp=c+out2*W*(1.05+fk*.38+h21(vec2(seed,fk+float(s)))*.3)+vec2(-out2.y,out2.x)*W*(h21(vec2(fk,seed+float(s)))-.5)*.7;
      float r=W*(.09-.022*fk)*(.7+h21(vec2(fk*3.,float(s)+seed))*.6);
      float dd=length(f-dp)/r; float on=smoothstep(1.,.86,dd);
      // only once the stroke has passed this turn
      float passed=0.; { float acc2=0.; for(int j=0;j<6;j++){ if(j>=s) break; acc2+=length(P[j+1]-P[j]); } passed=smoothstep(acc2, acc2+W, head); }
      on*=passed;
      if(on>.001){ res=vec4(mix(res.rgb,c1,on),max(res.a,on)); h=mix(h,(1.-dd*dd)*.9,on); }
    }
  }
  hOut=h; return res;
}
void main(){
  vec2 f=vec2(vUv.x, vUv.y/uAspect);             // panel space: x 0..1 across, y down, same units
  float ha, hb; vec4 A=vec4(0.), B=vec4(0.);
  if(uRa>0.) A=stroke(f,uPa,uNa,uWa,uRa,uA1,uA2,0.,1.3,ha);
  if(uRb>0.) B=stroke(f,uPb,uNb,uWb,uRb,uB1,uB2,uMode,4.7,hb);
  float a=max(A.a,B.a); if(a<.003) discard;
  vec3 col=mix(A.rgb,B.rgb,B.a/max(a,1e-4)); float h=mix(ha,hb,B.a/max(a,1e-4))*a;
  // light the paint from its height: ridges catch the light, grooves stay dark
  vec3 N=normalize(vec3(-dFdx(h)*9.,dFdy(h)*9.,1.));
  vec3 L=normalize(vec3(-.45,.55,.7)); float dif=.86+.26*dot(N,L);
  float spec=pow(max(dot(reflect(-L,N),vec3(0,0,1)),0.),36.)*.38;
  col=col*dif+spec;
  // text sits on black: the letters are cut out of the paint
  if(uTextOn>.5){ float tx=texture(uText,vec2(vUv.x,1.-vUv.y)).r; a*=1.-tx; }
  a*=uAlpha; o=vec4(col*a,a);
}`;

export class Paint {
  constructor(renderer, small) {
    this.r = renderer;
    // bake the brush strip
    const W = small ? 1536 : 3072, H = small ? 256 : 512;
    this.brush = new THREE.WebGLRenderTarget(W, H, { wrapS: THREE.RepeatWrapping, wrapT: THREE.ClampToEdgeWrapping, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: true });
    this.brush.texture.wrapS = THREE.RepeatWrapping;
    const bake = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: 'out vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}', fragmentShader: BAKE, depthTest: false }));
    const sc = new THREE.Scene(); sc.add(bake); bake.frustumCulled = false;
    renderer.setRenderTarget(this.brush); renderer.render(sc, new THREE.Camera()); renderer.setRenderTarget(null);
    bake.geometry.dispose(); bake.material.dispose();
    // the text knock-out, drawn by main.js
    this.textCanvas = document.createElement('canvas'); this.textCanvas.width = this.textCanvas.height = 4;
    this.text = new THREE.CanvasTexture(this.textCanvas); this.text.minFilter = THREE.LinearFilter; this.text.generateMipmaps = false;
    const P = () => Array.from({ length: 7 }, () => new THREE.Vector2());
    this.u = {
      uBrush: { value: this.brush.texture }, uText: { value: this.text }, uRect: { value: new THREE.Vector4() }, uView: { value: new THREE.Vector2(1, 1) },
      uAspect: { value: 1 }, uMode: { value: 0 }, uTextOn: { value: 0 }, uAlpha: { value: 1 },
      uPa: { value: P() }, uNa: { value: 0 }, uWa: { value: .1 }, uRa: { value: 0 }, uA1: { value: new THREE.Color() }, uA2: { value: new THREE.Color() },
      uPb: { value: P() }, uNb: { value: 0 }, uWb: { value: .1 }, uRb: { value: 0 }, uB1: { value: new THREE.Color() }, uB2: { value: new THREE.Color() }, uC3: { value: new THREE.Color() },
    };
    const m = new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: STROKE_V, fragmentShader: STROKE_F, uniforms: this.u, transparent: true, depthTest: false, depthWrite: false,
      blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor });
    this.mesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).translate(.5, .5, 0), m); this.mesh.frustumCulled = false;
    this.scene = new THREE.Scene(); this.scene.add(this.mesh); this.cam = new THREE.Camera(); this.on = false;
  }
  // rect in CSS px; strokes: [{pts:[[x,y]..] (x across 0..1, y down in the same units), w, reveal, c1, c2}] (old first, new second)
  set(rect, view, A, B, opts = {}) {
    const u = this.u; this.on = !!rect && ((A && A.reveal > 0) || (B && B.reveal > 0));
    if (!this.on) return;
    u.uRect.value.set(rect.x, rect.y, rect.w, rect.h); u.uView.value.set(view.w, view.h); u.uAspect.value = rect.w / rect.h;
    u.uMode.value = opts.tri ? 1 : 0; u.uTextOn.value = opts.text ? 1 : 0; u.uAlpha.value = opts.alpha ?? 1;
    const put = (S, P, n, w, r, c1, c2) => {
      if (!S) { u[r].value = 0; return; }
      S.pts.forEach((p, j) => u[P].value[j].set(p[0], p[1])); u[n].value = S.pts.length; u[w].value = S.w; u[r].value = S.reveal;
      u[c1].value.setStyle(S.c1, RAW); u[c2].value.setStyle(S.c2, RAW);   // the shader writes straight to the screen: keep the hex values as they are
    };
    put(A, 'uPa', 'uNa', 'uWa', 'uRa', 'uA1', 'uA2'); put(B, 'uPb', 'uNb', 'uWb', 'uRb', 'uB1', 'uB2');
    if (opts.c3) u.uC3.value.setStyle(opts.c3, RAW);
  }
  render() { if (!this.on) return; const ac = this.r.autoClear; this.r.autoClear = false; this.r.render(this.scene, this.cam); this.r.autoClear = ac; }   // on top of the cards: never clear them
}
