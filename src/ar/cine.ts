// Imagen «de cine» para los visores 3D (fase 58): la escena se pinta con toda su luz (HDR) y después pasa por
//  · sombras de contacto: lo que se junta (patas, zócalos, el cuerpo y el suelo) se oscurece, sacado de la profundidad;
//  · resplandor: las bombillas, las ventanas encendidas y el fuego desbordan un poco, como en una cámara;
//  · revelado: curva de película, sombras frías y luces cálidas, viñeta y un grano muy fino.
// Un solo dibujo de la escena y unas pocas pasadas pequeñas. Conserva la transparencia del lienzo.
import * as THREE from 'three';

const VERT = `varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}`;

const AO = `
uniform sampler2D tDepth;uniform mat4 inv;uniform vec2 px;uniform float R;uniform float pr;varying vec2 vUv;
vec3 P(vec2 uv){float z=texture2D(tDepth,uv).r;vec4 c=inv*vec4(vec3(uv,z)*2.-1.,1.);return c.xyz/c.w;}
vec3 near(vec3 p,vec2 u,vec2 d){vec3 a=P(u+d)-p,b=p-P(u-d);return abs(a.z)<abs(b.z)?a:b;}
void main(){
  // El centro exacto de un píxel de la imagen grande: a medias entre dos, la profundidad salta y salen franjas
  vec2 U=(floor(vUv/px)+.5)*px;
  float z=texture2D(tDepth,U).r;
  if(z>=1.){gl_FragColor=vec4(1.);return;}
  vec3 p=P(U);
  vec3 n=normalize(cross(near(p,U,vec2(px.x,0.)),near(p,U,vec2(0.,px.y))));
  float r=R*pr/-p.z;                         // radio en pantalla (fracción del alto)
  // Un giro distinto en cada casilla de 4×4: justo lo que después iguala el desenfoque
  vec2 g=mod(floor(gl_FragCoord.xy),4.);float a0=6.2832*fract((g.x*4.+g.y)*.4375+g.y*.0625);
  float s=0.;
  for(int i=0;i<N;i++){
    float t=(float(i)+.5)/float(N);float a=a0+t*TURN;
    vec2 o=vec2(cos(a)*px.x/px.y,sin(a))*r*t;
    vec3 v=P(U+o)-p;float vv=dot(v,v);
    float f=max(R*R-vv,0.);
    s+=f*f*f*max((dot(v,n)-.012*-p.z*BIAS)/(vv+.0004*R*R+1e-9),0.);
  }
  float A=max(0.,1.-s*STR/(R*R*R*R*R*float(N)));
  gl_FragColor=vec4(A,A,A,1.);
}`;

/** Desenfoque de 4×4 que no cruza los bordes. */
const BLUR = `
uniform sampler2D tAo;uniform sampler2D tDepth;uniform vec2 px;uniform vec2 nf;varying vec2 vUv;
float L(vec2 uv){float z=texture2D(tDepth,uv).r;return nf.x*nf.y/(nf.y-z*(nf.y-nf.x));}
void main(){float c=L(vUv);float s=0.,w=0.;
  for(int x=-2;x<2;x++)for(int y=-2;y<2;y++){vec2 u=vUv+(vec2(x,y)+.5)*px;float k=max(1e-3,1.-abs(L(u)-c)/(c*.03));s+=texture2D(tAo,u).r*k;w+=k;}
  gl_FragColor=vec4(vec3(s/w),1.);}`;

const DOWN = `
uniform sampler2D t;uniform vec2 px;uniform float first;varying vec2 vUv;
vec3 S(vec2 o){vec3 c=min(texture2D(t,vUv+o*px).rgb,vec3(24.));if(first>.5){float l=max(c.r,max(c.g,c.b));float k=clamp(l-1.05,0.,.9);c*=max(k*k/1.8,l-1.5)/max(l,1e-4);}return c;}
void main(){vec3 c=S(vec2(0))*4.+S(vec2(-1,-1))*1.+S(vec2(1,-1))+S(vec2(-1,1))+S(vec2(1,1))+(S(vec2(-2,0))+S(vec2(2,0))+S(vec2(0,-2))+S(vec2(0,2)))*.5;gl_FragColor=vec4(c/10.,1.);}`;

const UP = `
uniform sampler2D t;uniform sampler2D t2;uniform vec2 px;uniform float k;varying vec2 vUv;
void main(){vec3 c=vec3(0);for(int x=-1;x<=1;x++)for(int y=-1;y<=1;y++){float w=(x==0?2.:1.)*(y==0?2.:1.);c+=texture2D(t,vUv+vec2(x,y)*px*1.1).rgb*w;}
  gl_FragColor=vec4(texture2D(t2,vUv).rgb+c/16.*k,1.);}`;

const OUT = `
#include <common>
#include <tonemapping_pars_fragment>
uniform sampler2D t;uniform sampler2D tAo;uniform sampler2D tBloom;uniform float ao;uniform float bloom;uniform float vig;uniform float grain;uniform float seed;uniform float lift;uniform float bulge;uniform float aspect;varying vec2 vUv;
// Gran angular de la cámara de pecho: las esquinas se curvan (sin dejar bordes negros)
vec2 lens(vec2 p,float s){vec2 c=(p-.5)*2.;c.x*=aspect;float m=1.+aspect*aspect;c*=(1.+s*dot(c,c))/(1.+s*m);c.x/=aspect;return c*.5+.5;}
void main(){
  vec4 c=texture2D(t,vUv);
  if(bulge>0.){c.r=texture2D(t,lens(vUv,bulge*1.06)).r;c.g=texture2D(t,lens(vUv,bulge)).g;c.b=texture2D(t,lens(vUv,bulge*.94)).b;}
  float l=dot(c.rgb,vec3(.2126,.7152,.0722));
  float a=mix(1.,texture2D(tAo,lens(vUv,bulge)).r,ao*(1.-smoothstep(.7,2.4,l)));
  // Lo tapado no se vuelve negro: conserva algo de su color
  c.rgb*=mix(vec3(a),vec3(pow(a,.8),a,pow(a,1.1)),.6);
  vec3 b=texture2D(tBloom,lens(vUv,bulge)).rgb*bloom;
  vec3 x=ACESFilmicToneMapping(c.rgb+b);
  // Revelado: sombras hacia el azul, luces hacia el ámbar, y un poco de contraste
  float y=dot(x,vec3(.2126,.7152,.0722));
  x+=vec3(-.010,.0,.016)*(1.-smoothstep(0.,.35,y))*smoothstep(0.,.05,y);
  x*=mix(vec3(1.),vec3(1.03,1.,.95),smoothstep(.35,.9,y));
  x=mix(vec3(y),x,1.1);
  x=clamp(x,0.,1.);
  vec3 s=mix(x*12.92,1.055*pow(max(x,vec3(1e-5)),vec3(1./2.4))-.055,step(.0031308,x));
  // Las sombras, abiertas lo justo para que las pruebas se lean
  s=mix(s,pow(max(s,vec3(1e-4)),vec3(.8)),lift*(1.-smoothstep(.05,.6,y)));
  vec2 q=vUv-.5;s*=1.-vig*smoothstep(.25,.95,length(q)*1.3);
  float n=fract(sin(dot(gl_FragCoord.xy+seed,vec2(12.9898,78.233)))*43758.5453)-.5;
  s+=n*grain;
  float al=clamp(max(c.a,max(b.r,max(b.g,b.b))),0.,1.);
  gl_FragColor=vec4(clamp(s,0.,1.)*al,al);
}`;

/** Lo que gasta: con `ao` y a resolución completa, o solo resplandor y revelado (teles y móviles justos). */
export type CineTier = 'full' | 'lite';

export class Cine {
  private readonly quad: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>;
  private readonly qs = new THREE.Scene();
  private readonly qc = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  private readonly main: THREE.WebGLRenderTarget;
  private readonly ao: [THREE.WebGLRenderTarget, THREE.WebGLRenderTarget] | null;
  private readonly down: THREE.WebGLRenderTarget[] = [];
  private readonly up: THREE.WebGLRenderTarget[] = [];
  private readonly m: Record<'ao' | 'blur' | 'down' | 'up' | 'out', THREE.ShaderMaterial>;
  private w = 0;
  private h = 0;
  exposure = 1.05;
  bloom = 0.6;
  aoOn = 0.9;
  vignette = 0.24;
  /** Lo que el ojo se adapta a la oscuridad: multiplica la exposición. */
  gain = 1;
  /** Cuánto se abren las sombras (0–1). */
  lift = 0.75;
  grain = 0.012;
  /** Gran angular (0: ninguno). */
  bulge = 0;

  constructor(
    private readonly r: THREE.WebGLRenderer,
    /** Metros del visor por metro real. */
    k: number,
    readonly tier: CineTier,
  ) {
    const half = { type: THREE.HalfFloatType, depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter } as const;
    this.main = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 4, depthBuffer: true });
    if (tier === 'full') {
      this.main.depthTexture = new THREE.DepthTexture(4, 4, THREE.UnsignedIntType);
      const o = { depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter } as const;
      this.ao = [new THREE.WebGLRenderTarget(4, 4, o), new THREE.WebGLRenderTarget(4, 4, o)];
    } else this.ao = null;
    for (let i = 0; i < 6; i++) this.down.push(new THREE.WebGLRenderTarget(4, 4, half));
    for (let i = 0; i < 5; i++) this.up.push(new THREE.WebGLRenderTarget(4, 4, half));
    const mk = (fragmentShader: string, uniforms: Record<string, unknown>, defines = {}) =>
      new THREE.ShaderMaterial({
        vertexShader: VERT,
        fragmentShader,
        defines,
        uniforms: Object.fromEntries(Object.entries(uniforms).map(([k, value]) => [k, { value }])),
        depthTest: false,
        depthWrite: false,
        blending: THREE.NoBlending,
        toneMapped: false,
      });
    const v = () => new THREE.Vector2();
    this.m = {
      ao: mk(AO, { tDepth: null, inv: new THREE.Matrix4(), px: v(), R: 0.34 * k, pr: 1 }, { N: 12, TURN: '23.7', BIAS: '.12', STR: '2.2' }),
      blur: mk(BLUR, { tAo: null, tDepth: null, px: v(), nf: v() }),
      down: mk(DOWN, { t: null, px: v(), first: 0 }),
      up: mk(UP, { t: null, t2: null, px: v(), k: 1 }),
      out: mk(OUT, { t: null, tAo: null, tBloom: null, ao: 0, bloom: 0.5, vig: 0.25, grain: 0.01, seed: 0, lift: 0, bulge: 0, aspect: 1.6, toneMappingExposure: 1 }),
    };
    const white = new THREE.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1);
    white.needsUpdate = true;
    this.m.out.uniforms.tAo.value = this.ao ? this.ao[1].texture : white;
    this.white = white;
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 2, 0, 0, 2], 2));
    this.quad = new THREE.Mesh(g, this.m.out);
    this.quad.frustumCulled = false;
    this.qs.add(this.quad);
  }
  private readonly white: THREE.DataTexture;

  private pass(m: THREE.ShaderMaterial, to: THREE.WebGLRenderTarget | null) {
    this.quad.material = m;
    this.r.setRenderTarget(to);
    this.r.render(this.qs, this.qc);
  }

  private size() {
    const s = this.r.getDrawingBufferSize(new THREE.Vector2());
    if (s.x === this.w && s.y === this.h) return;
    this.w = s.x;
    this.h = s.y;
    this.main.setSize(s.x, s.y);
    this.ao?.forEach((t) => t.setSize(Math.max(1, s.x >> 1), Math.max(1, s.y >> 1)));
    // El resplandor, siempre igual de ancho en la imagen: se parte de unos 540 px de alto
    let [w, h] = [s.x, s.y];
    const f = Math.max(2, h / 480);
    w /= f;
    h /= f;
    this.down.forEach((t, i) => {
      const [a, b] = [Math.max(2, Math.round(w)), Math.max(2, Math.round(h))];
      t.setSize(a, b);
      this.up[i]?.setSize(a, b);
      w /= 2;
      h /= 2;
    });
  }

  render(scene: THREE.Scene, cam: THREE.PerspectiveCamera) {
    this.size();
    const { r, m } = this;
    const auto = r.autoClear;
    r.autoClear = true;
    r.setRenderTarget(this.main);
    r.render(scene, cam);
    r.shadowMap.enabled = false;
    if (this.ao) {
      const d = this.main.depthTexture!;
      const [a, b] = this.ao;
      const u = m.ao.uniforms;
      u.tDepth.value = d;
      (u.inv.value as THREE.Matrix4).copy(cam.projectionMatrixInverse);
      (u.px.value as THREE.Vector2).set(1 / this.w, 1 / this.h);
      u.pr.value = cam.projectionMatrix.elements[5] / 2;
      this.pass(m.ao, a);
      const q = m.blur.uniforms;
      q.tAo.value = a.texture;
      q.tDepth.value = d;
      (q.px.value as THREE.Vector2).set(1 / a.width, 1 / a.height);
      (q.nf.value as THREE.Vector2).set(cam.near, cam.far);
      this.pass(m.blur, b);
    }
    let src: THREE.WebGLRenderTarget = this.main;
    this.down.forEach((t, i) => {
      const u = m.down.uniforms;
      u.t.value = src.texture;
      // La primera reducción es grande: se muestrea separado para no perder los puntos de luz
      const step = i ? 1 / src.width : 0.5 / t.width;
      (u.px.value as THREE.Vector2).set(step, i ? 1 / src.height : 0.5 / t.height);
      u.first.value = i ? 0 : 1;
      this.pass(m.down, t);
      src = t;
    });
    for (let i = this.up.length - 1; i >= 0; i--) {
      const u = m.up.uniforms;
      u.t.value = src.texture;
      u.t2.value = this.down[i].texture;
      (u.px.value as THREE.Vector2).set(1 / src.width, 1 / src.height);
      u.k.value = 0.85;
      this.pass(m.up, this.up[i]);
      src = this.up[i];
    }
    const o = m.out.uniforms;
    o.t.value = this.main.texture;
    o.tBloom.value = src.texture;
    o.ao.value = this.ao ? this.aoOn : 0;
    o.bloom.value = this.bloom;
    o.vig.value = this.vignette;
    o.bulge.value = this.bulge;
    o.aspect.value = this.w / Math.max(1, this.h);
    o.lift.value = this.lift;
    o.grain.value = this.grain;
    o.seed.value = (o.seed.value + 17.13) % 97;
    o.toneMappingExposure.value = this.exposure * this.gain;
    this.pass(m.out, null);
    r.shadowMap.enabled = true;
    r.autoClear = auto;
  }

  dispose() {
    this.main.depthTexture?.dispose();
    for (const t of [this.main, ...(this.ao ?? []), ...this.down, ...this.up]) t.dispose();
    for (const x of Object.values(this.m)) x.dispose();
    this.white.dispose();
    this.quad.geometry.dispose();
  }
}

/** Reflejos de una habitación en penumbra (en vez de un estudio blanco): una lámpara cálida, una ventana fría y poco más. */
export function nightEnv(r: THREE.WebGLRenderer, day: boolean): THREE.Texture {
  const s = new THREE.Scene();
  s.background = new THREE.Color(day ? '#5b6573' : '#262b36');
  const card = (x: number, y: number, z: number, w: number, h: number, c: string, k: number) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(k), side: THREE.DoubleSide }));
    m.position.set(x, y, z);
    m.lookAt(0, 0, 0);
    s.add(m);
  };
  card(0, 9, 0, 9, 9, '#ffe3bd', 2.6);
  card(-9, 4, -3, 3, 5, day ? '#e8f0ff' : '#86a8ff', day ? 5 : 2.6);
  card(8, 3, 5, 2, 4, '#ffcf96', 2.4);
  card(2, 5, -9, 6, 0.7, '#ffe9cf', 4);
  card(0, -8, 0, 20, 20, '#2b221b', 1);
  const pm = new THREE.PMREMGenerator(r);
  const t = pm.fromScene(s, 0.05).texture;
  pm.dispose();
  s.traverse((o) => {
    const m = o as THREE.Mesh;
    if (m.isMesh) {
      m.geometry.dispose();
      (m.material as THREE.Material).dispose();
    }
  });
  return t;
}

let soft: boolean | null = null;
/** WebGL por software (sin tarjeta gráfica): ahí no se intenta. */
export function softwareGL(r: THREE.WebGLRenderer): boolean {
  if (soft !== null) return soft;
  const gl = r.getContext();
  const x = gl.getExtension('WEBGL_debug_renderer_info');
  const name = String(x ? gl.getParameter(x.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER));
  return (soft = /swiftshader|llvmpipe|software|basic render/i.test(name));
}
