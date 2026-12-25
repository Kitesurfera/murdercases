// Suelos que reflejan (fase 58): el parqué encerado, las baldosas y lo mojado devuelven la imagen de lo que tienen
// encima, más cuanto más de lado se miran. La escena se pinta otra vez desde debajo del suelo (a media resolución) y el
// propio material del suelo mezcla esa imagen según lo pulido que esté; con lluvia, además, charcos y ondas.
import * as THREE from 'three';

/** Cuánto refleja un suelo según su aspereza: la moqueta y la arena, nada. */
const shine = (rough: number) => THREE.MathUtils.clamp((0.92 - rough) / 0.62, 0, 1) ** 1.3;

const GLSL = `
uniform sampler2D gTex;uniform float gShine;uniform float gWet;uniform float gTime;uniform vec4 gFloor;uniform float gRain;
varying vec4 vGloss;varying vec3 vGlossW;
float gH(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float gN(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(gH(i),gH(i+vec2(1,0)),f.x),mix(gH(i+vec2(0,1)),gH(i+vec2(1,1)),f.x),f.y);}
float gF(vec2 p){return gN(p)*.55+gN(p*2.3)*.28+gN(p*5.1)*.17;}
vec2 gRip(vec2 p){vec2 o=vec2(0);for(int k=0;k<2;k++){vec2 q=p*(3.2+float(k)*1.7)+float(k)*7.3;vec2 c=floor(q);float t0=gTime*1.4+gH(c)*9.;float ph=fract(t0);float ce=floor(t0);vec2 ct=c+.25+.5*vec2(gH(c+ce),gH(c-ce+3.));vec2 d=q-ct;float r=length(d);o+=d/max(r,.001)*sin((r-ph*.5)*52.)*smoothstep(.1,.0,abs(r-ph*.5))*(1.-ph);}return o;}
`;

export class Gloss {
  private readonly rt: THREE.WebGLRenderTarget;
  private readonly cam = new THREE.PerspectiveCamera();
  private readonly mats = new Set<THREE.MeshStandardMaterial>();
  private readonly u: { gTex: THREE.IUniform; gMat: THREE.IUniform; gWet: THREE.IUniform; gTime: THREE.IUniform; gRain: THREE.IUniform; gFloor: THREE.IUniform };
  private readonly y: number;
  /** Con lluvia, las ondas de los charcos se mueven. */
  readonly rain: boolean;

  constructor(
    room: THREE.Object3D,
    /** Metros del visor por metro. */
    k: number,
    wet?: { k: number; y?: number; rain?: boolean },
  ) {
    this.rain = !!wet?.rain;
    this.rt = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 0 });
    const o = room.localToWorld(new THREE.Vector3());
    const y = (wet?.y ?? 0) * k;
    this.y = o.y + y + (y ? 0 : 0.01 * k);
    this.u = { gTex: { value: this.rt.texture }, gMat: { value: new THREE.Matrix4() }, gWet: { value: wet?.k ?? 0 }, gRain: { value: wet?.rain ? 1 : 0 }, gTime: { value: 0 }, gFloor: { value: new THREE.Vector4(o.x, this.y, o.z, 1 / k) } };
    room.traverse((m) => {
      const mesh = m as THREE.Mesh;
      if (!mesh.isMesh) return;
      const own = mesh.name === 'suelo';
      for (const x of Array.isArray(mesh.material) ? (own ? [mesh.material[2]] : mesh.material) : [mesh.material]) {
        const s = x as THREE.MeshStandardMaterial;
        if (!s.isMeshStandardMaterial || !(own || s.name.endsWith(':suelo')) || this.mats.has(s)) continue;
        if (!wet && shine(s.roughness) < 0.04) continue;
        this.dress(s);
      }
    });
  }

  get any() {
    return this.mats.size > 0;
  }

  private dress(m: THREE.MeshStandardMaterial) {
    this.mats.add(m);
    const own = { gShine: { value: shine(m.roughness) } };
    m.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, this.u, own);
      s.vertexShader = s.vertexShader
        .replace('#include <common>', '#include <common>\nuniform mat4 gMat;varying vec4 vGloss;varying vec3 vGlossW;')
        .replace('#include <project_vertex>', '#include <project_vertex>\nvec4 gW=modelMatrix*vec4(transformed,1.);vGlossW=gW.xyz;vGloss=gMat*gW;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\n${GLSL}`).replace(
        '#include <opaque_fragment>',
        `{
          vec3 V=normalize(cameraPosition-vGlossW);
          vec2 g=(vGlossW.xz-gFloor.xz)*gFloor.w;
          // Solo el suelo que está a la altura del espejo
          float lv=1.-smoothstep(.02,.05,abs(vGlossW.y-gFloor.y)*gFloor.w);
          float pud=gWet>0.?smoothstep(.66-gWet*.24,.80-gWet*.24,gF(g*.9+3.7)):0.;
          float sh=gWet>0.?mix(max(gShine,gWet*.5),1.,pud):gShine;
          float blur=mix(.055,.006,gWet>0.?pud:gShine*gShine);
          vec2 d=(vec2(gF(g*22.),gF(g*22.+9.))-.5)*mix(.05,.004,sh);
          if(gRain>.5)d+=gRip(g)*.010*(.3+pud);
          vec2 uv=vGloss.xy/vGloss.w+d;vec3 c=vec3(0);
          for(int i=0;i<7;i++){float q=(float(i)-3.)/3.;c+=min(texture2D(gTex,clamp(uv+vec2(q*blur*.35,q*blur),.002,.998)).rgb,vec3(5.));}
          c/=7.;
          float F0=mix(.035,.13,pud);float fr=F0+(1.-F0)*pow(1.-clamp(V.y,0.,1.),4.2);
          // Lo mojado se oscurece y refleja; lo pulido, solo refleja
          outgoingLight*=mix(1.,mix(.78,.5,pud),gWet*lv);
          float a=clamp(fr*sh*1.35,0.,.9)*lv;
          outgoingLight=outgoingLight*(1.-a*.6)+c*a;
        }
        #include <opaque_fragment>`,
      );
    };
    m.customProgramCacheKey = () => 'brillo';
    m.needsUpdate = true;
  }

  /** Pinta lo que se ve en el suelo desde esta cámara (y deja hechas las sombras: después no hay que repetirlas). */
  render(r: THREE.WebGLRenderer, scene: THREE.Scene, cam: THREE.PerspectiveCamera, now: number) {
    this.u.gTime.value = (now / 1000) % 1000;
    const s = r.getDrawingBufferSize(new THREE.Vector2());
    const [w, h] = [Math.max(2, Math.round(s.x / 2)), Math.max(2, Math.round(s.y / 2))];
    if (this.rt.width !== w || this.rt.height !== h) this.rt.setSize(w, h);
    // La cámara, del revés: bajo el suelo y mirando hacia arriba lo que la de verdad mira hacia abajo
    const c = this.cam;
    const Y = this.y;
    const p = new THREE.Vector3().setFromMatrixPosition(cam.matrixWorld);
    const dir = cam.getWorldDirection(new THREE.Vector3());
    const up = new THREE.Vector3(0, 1, 0).applyQuaternion(cam.getWorldQuaternion(new THREE.Quaternion()));
    c.position.set(p.x, 2 * Y - p.y, p.z);
    c.up.set(up.x, -up.y, up.z);
    c.lookAt(p.x + dir.x, 2 * Y - (p.y + dir.y), p.z + dir.z);
    c.far = cam.far;
    c.updateMatrixWorld();
    c.projectionMatrix.copy(cam.projectionMatrix);
    (this.u.gMat.value as THREE.Matrix4).set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1).multiply(c.projectionMatrix).multiply(c.matrixWorldInverse);
    // Nada de lo que hay por debajo del suelo entra en el reflejo (plano de recorte oblicuo, de Lengyel)
    const pl = new THREE.Plane().setFromNormalAndCoplanarPoint(new THREE.Vector3(0, 1, 0), new THREE.Vector3(0, Y, 0)).applyMatrix4(c.matrixWorldInverse);
    const cp = new THREE.Vector4(pl.normal.x, pl.normal.y, pl.normal.z, pl.constant);
    const e = c.projectionMatrix.elements;
    const q = new THREE.Vector4((Math.sign(cp.x) + e[8]) / e[0], (Math.sign(cp.y) + e[9]) / e[5], -1, (1 + e[10]) / e[14]);
    cp.multiplyScalar(2 / cp.dot(q));
    e[2] = cp.x;
    e[6] = cp.y;
    e[10] = cp.z + 1 - 0.003;
    e[14] = cp.w;
    c.projectionMatrixInverse.copy(c.projectionMatrix).invert();
    // El suelo no se refleja a sí mismo (y no puede leer la textura que se está pintando)
    for (const m of this.mats) m.visible = false;
    r.setRenderTarget(this.rt);
    r.clear();
    r.render(scene, c);
    r.setRenderTarget(null);
    for (const m of this.mats) m.visible = true;
  }

  /** Los suelos vuelven a ser los de siempre. */
  dispose() {
    for (const m of this.mats) {
      m.onBeforeCompile = () => {};
      m.customProgramCacheKey = () => '';
      m.needsUpdate = true;
    }
    this.mats.clear();
    this.rt.dispose();
  }
}
