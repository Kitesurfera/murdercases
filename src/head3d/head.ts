// Fase 50: una cabeza 3D con su piel, ojos, pelo, barba y ropa. La geometría sale de mesh.ts; aquí van los materiales
// (piel con luz que se cuela, pelo teñido, tela) y lo que se mueve: gestos y mirada.
import * as THREE from 'three';
import { CURLS, curls } from './curls';
import { earrings, extra, frontOf, glasses, type Body } from './extras';
import { centre, fit, morph, pieceNormals, reach, relax, skinIndex, smooth, smoothNormals, smoothOf, spread } from './mesh';
import { headUrl, loadBase, loadIndex, loadPiece, type Base, type HeadIndex, type Piece } from './pack';
import { toonWarp, type Warp } from './toon';
import { UNITS, type HeadSpec, type Pose } from './spec';

const texs = new Map<string, Promise<THREE.Texture>>();
/** Texturas compartidas entre cabezas; se quedan las últimas que se han usado. */
const TEX_KEEP = 40;

function texture(url: string, srgb = true): Promise<THREE.Texture> {
  const k = url + (srgb ? '' : '#n');
  const hit = texs.get(k);
  if (hit) {
    texs.delete(k);
    texs.set(k, hit);
    return hit;
  }
  const p = new THREE.TextureLoader().loadAsync(url).then((t) => {
    t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
    t.anisotropy = 8;
    return t;
  });
  p.catch(() => texs.delete(k));
  texs.set(k, p);
  for (const [old, q] of texs) {
    if (texs.size <= TEX_KEEP) break;
    texs.delete(old);
    void q.then((t) => t.dispose()).catch(() => {});
  }
  return p;
}

const lin = (hex: string) => new THREE.Color(hex);

type Uniforms = Record<string, { value: unknown }>;
type Patch = { uniforms?: Uniforms; vertex?: [string, string][]; fragment?: [string, string][] };
function patch(m: THREE.Material, key: string, { uniforms = {}, vertex = [], fragment = [] }: Patch) {
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, uniforms);
    for (const [a, b] of vertex) s.vertexShader = s.vertexShader.replace(a, b);
    for (const [a, b] of fragment) s.fragmentShader = s.fragmentShader.replace(a, b);
  };
  m.customProgramCacheKey = () => key;
  return m;
}

// Zonas del pelo de la cara y la cabeza, medidas en la cabeza sin modelar (así valen para todas): y desde los ojos,
// x hacia los lados y z hacia delante desde el ojo.
const ZONES = /* glsl */ `
float zSide(vec3 p,float x){
  float s=smoothstep(-.52,-.72,p.z-(p.y-.1)*.3+sin(p.y*31.)*.02)*smoothstep(-.72,-.42,p.y+max(0.,-p.z-1.4)*.3);
  return s;}
float zCrown(vec3 p){return smoothstep(.36,.74,p.y+(p.z+1.6)*-.2);}
float zFront(vec3 p,float x){float e=.60+.15*smoothstep(.08,.42,x)-.10*smoothstep(.5,.8,x)+.03*sin(p.x*23.)+.02*sin(p.x*51.);return smoothstep(e,e+.24,p.y+min(0.,p.z+.5)*-.62);}
float zBeard(vec3 p,float x){
  float jaw=smoothstep(-.42,-.6,p.y)*smoothstep(-1.3,-1.06,p.y)*smoothstep(-1.4,-1.02,p.z);
  float cheek=smoothstep(.12,-.14,p.y+.92-x*.72);
  float lips=1.-smoothstep(.36,.25,x)*smoothstep(.11,.06,abs(p.y+.735));
  float burn=smoothstep(.6,.72,x)*smoothstep(.02,-.3,p.y)*smoothstep(-1.04,-.82,p.z)*step(p.z,-.3);
  return max(jaw*cheek,burn)*lips;}
float zMo(vec3 p,float x){return smoothstep(.38,.29,x)*smoothstep(.088,.045,abs(p.y+.60+x*x*.75))*step(-.5,p.z);}
float zChin(vec3 p,float x){float w=.27+(p.y+.86)*.18;return smoothstep(w+.05,w-.05,x)*smoothstep(-.80,-.86,p.y)*smoothstep(-1.34,-1.16,p.y)*step(-.6,p.z);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);vec4 q=fract(sin(vec4(dot(i,vec2(127.1,311.7)),dot(i+vec2(1,0),vec2(127.1,311.7)),dot(i+vec2(0,1),vec2(127.1,311.7)),dot(i+1.,vec2(127.1,311.7))))*43758.5453);return mix(mix(q.x,q.y,f.x),mix(q.z,q.w,f.x),f.y);}
float h21(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
`;

function skinMaterial(ix: HeadIndex, spec: HeadSpec, map: THREE.Texture) {
  const mean = ix.skins[spec.skin].mean;
  const m = new THREE.Color().setRGB(mean[0], mean[1], mean[2], THREE.SRGBColorSpace);
  // El tono de la ficha es el de una cara ya iluminada: se baja y se calienta un poco para que el foco no la queme.
  const t = lin(spec.tone);
  const lum = t.r * 0.3 + t.g * 0.59 + t.b * 0.11;
  const sat = 0.95 + 0.25 * Math.min(1, lum / 0.7);
  const k = 1.12 - 0.24 * Math.min(1, lum / 0.6);
  t.setRGB((lum + (t.r - lum) * sat) * k * 1.04, (lum + (t.g - lum) * sat) * k * 0.99, (lum + (t.b - lum) * sat) * k * 0.95);
  const mat = new THREE.MeshPhysicalMaterial({ map, roughness: 0.5, specularIntensity: 0.5, sheen: 0.5, sheenRoughness: 0.42, sheenColor: new THREE.Color('#ffd2b4') });
  const beard = spec.beard;
  const uniforms = {
    uTone: { value: new THREE.Vector3(t.r / m.r, t.g / m.g, t.b / m.b) },
    uBase: { value: new THREE.Vector3(m.r, m.g, m.b) },
    uHair: { value: lin(spec.hairColor) },
    uGrey: { value: spec.grey },
    uBrow: { value: spec.brows && (spec.toon ?? 1) > 0 ? new THREE.Vector4(spec.brows.tilt, spec.brows.arch, spec.brows.thick, spec.brows.lift ?? 0) : new THREE.Vector4() },
    // sombra de barba, bigote, perilla, pelo rapado de los lados y de arriba
    uFace: { value: new THREE.Vector3(spec.stubble, beard ? 0.7 : 0, beard === 'goatee' ? 0.8 : 0) },
    uHead: { value: spec.hair && spec.hair in CURLS ? new THREE.Vector2(1.2, 1.2) : new THREE.Vector2(spec.shaved?.sides ?? 0, spec.shaved?.top ?? 0) },
    uLip: { value: spec.lipstick ? lin(spec.lipstick) : new THREE.Color('#000') },
    uLipK: { value: spec.lipstick ? 0.72 : 0 },
    // cuánto se ve de la piel fotografiada: casi nada en jóvenes, unas arrugas en mayores
    uFine: { value: spec.skin.includes('-old-') ? 0.5 : spec.skin.includes('-mid-') ? 0.22 : 0.06 },
    uFlush: { value: 0 },
    uSweat: { value: 0 },
  };
  patch(mat, 'head-skin', {
    uniforms,
    vertex: [
      ['#include <common>', '#include <common>\nattribute vec3 rest;attribute vec2 mark;varying vec3 vRest;varying vec2 vMark;'],
      ['#include <begin_vertex>', '#include <begin_vertex>\nvRest=rest;vMark=mark;'],
    ],
    fragment: [
      ['#include <common>', `#include <common>\nvarying vec3 vRest;varying vec2 vMark;uniform vec3 uTone,uBase,uHair,uLip,uFace;uniform vec2 uHead;uniform vec4 uBrow;uniform float uGrey,uLipK,uFlush,uSweat,uFine;${ZONES}
float bristle(vec2 uv,float s){vec2 g=uv*vec2(s,s*.62);vec2 i=floor(g),f=fract(g)-.5;f-=(vec2(h21(i),h21(i+9.))-.5)*.5;float a=(h21(i+3.)-.5)*1.4;f=mat2(cos(a),-sin(a),sin(a),cos(a))*f;return smoothstep(.17,.05,abs(f.x))*smoothstep(.46,.25,abs(f.y))*(.5+.5*h21(i+5.));}`],
      ['#include <map_fragment>', /* glsl */ `#include <map_fragment>
{
  // piel lisa: de la foto quedan la forma suave de los colores y, con la edad, algo de detalle
  vec3 flatc=texture2D(map,vMapUv,4.5).rgb;flatc=mix(vec3(dot(flatc,vec3(.3,.59,.11))),flatc,1.1);
  vec3 fine=diffuseColor.rgb/max(texture2D(map,vMapUv,3.).rgb,vec3(.02));
  diffuseColor.rgb=mix(uBase,flatc,.34)*mix(vec3(1.),clamp(fine,.5,1.4),uFine);
  vec3 c=diffuseColor.rgb*uTone; float x=abs(vRest.x);
  // rubor de los nervios: mejillas, nariz y frente
  float ch=smoothstep(.34,.05,length(vec2(x-.46,vRest.y+.42)))+.5*smoothstep(.2,.02,length(vec2(x,vRest.y+.36)))+.35*smoothstep(.5,.1,length(vec2(x,vRest.y-.45)));
  c*=mix(vec3(1.),vec3(1.14,.72,.68),clamp(ch,0.,1.)*(uFlush*.7+.3));
  // labios: el mismo tono, más rosado
  float lp=smoothstep(.12,.36,vMark.x);c=mix(c,c*vec3(1.02,.62,.6),lp*.75);
  // carmín
  c=mix(c,uLip*1.25,lp*uLipK);
  // pelo corto: sombra bajo la piel y cañones
  float bz=max(zBeard(vRest,x)*uFace.x,max(zMo(vRest,x)*max(uFace.y,uFace.x),zChin(vRest,x)*uFace.z));
  float hz=max(zSide(vRest,x)*(1.-zCrown(vRest))*uHead.x,zFront(vRest,x)*step(vRest.z,.2)*uHead.y)*max(smoothstep(.45,.2,vMark.y),smoothstep(.08,.2,vRest.y));
  float k=clamp(max(bz,hz),0.,1.);
  if(k>.001){float n=max(bristle(vMapUv,430.),bristle(vMapUv+.37,610.));float g=step(1.-uGrey,h21(floor(vMapUv*430.)));
    vec3 hc=mix(uHair,vec3(.5,.48,.46),g);
    c=mix(c,c*vec3(.66,.66,.70),k*.85);c=mix(c,uHair*1.15,hz*.92);c=mix(c,hc,k*n*mix(.3,.8,step(.5,hz)));}
  // cejas dibujadas: gruesas junto a la nariz y afiladas hacia fuera
  if(uBrow.z>0.&&vRest.z>-.75){float t=(x-.105)/.47;float yc=.178+uBrow.w+uBrow.y*(1.-pow(abs(t*1.7-1.),2.))+uBrow.x*(t-.5);
    float th=uBrow.z*(1.-.72*smoothstep(.25,1.05,t))*(.75+.25*smoothstep(-.02,.2,t));float dd=length(vec2(max(max(-t,t-1.)*.47,0.),vRest.y-yc));
    float e=fwidth(vRest.y)*1.2+.006;float st=.88+.12*sin((x*60.+(vRest.y-yc)*90.));c=mix(c,uHair*1.1*st,(1.-smoothstep(th-e,th+e,dd))*.94);}
  // por dentro, la boca es oscura (su trozo de la textura está aparte)
  if(vMapUv.x>.6435&&vMapUv.y<.846&&vMapUv.y>.662)c*=vec3(.2,.13,.13);
  diffuseColor.rgb=c;
}`],
      ['#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
{float x=abs(vRest.x);float tz=smoothstep(.35,.0,length(vec2(x*1.1,vRest.y-.42)))+.7*smoothstep(.12,.0,length(vec2(x,vRest.y+.38)));roughnessFactor-=.08*clamp(tz,0.,1.);roughnessFactor-=smoothstep(.2,.5,vMark.x)*(.12+uLipK*.18);
 float d=h21(floor(vMapUv*260.));roughnessFactor=mix(roughnessFactor,.16,uSweat*clamp(tz+.25,0.,1.)*(.35+.65*step(.72,d)));}`],
      // Luz que se cuela bajo la piel: la penumbra se alarga y se enrojece.
      ['#include <lights_fragment_begin>', `#include <lights_fragment_begin>
#if NUM_DIR_LIGHTS > 0
{vec3 L=directionalLights[0].direction;float nl=dot(normal,L);float w=clamp((nl+.42)/1.42,0.,1.)-clamp(nl,0.,1.);reflectedLight.directDiffuse+=diffuseColor.rgb*directionalLights[0].color*vec3(.55,.3,.22)*w*.6*RECIPROCAL_PI;}
#endif`],
    ],
  });
  return { mat, uniforms };
}

const IRIS: Record<string, string> = { brown: '#5a3524', brownlight: '#84593a', green: '#5c8158', grey: '#7d93a0', blue: '#3f86bd' };

/** Ojos pintados: iris grande con su aro, pupila, brillo y la sombra del párpado. */
function eyeMaterial(spec: HeadSpec) {
  const m = new THREE.MeshPhysicalMaterial({ roughness: 0.22, clearcoat: 0.6, clearcoatRoughness: 0.05, envMapIntensity: 0.5 });
  return patch(m, 'head-eye', {
    uniforms: { uIris: { value: lin(IRIS[spec.eyes] ?? IRIS.brown) } },
    vertex: [
      ['#include <common>', '#include <common>\nvarying vec3 vBall;varying vec3 vWay;'],
      ['#include <begin_vertex>', '#include <begin_vertex>\nvBall=position;vWay=mat3(modelMatrix)*position;'],
    ],
    fragment: [
      ['#include <common>', '#include <common>\nvarying vec3 vBall;varying vec3 vWay;uniform vec3 uIris;'],
      ['#include <map_fragment>', /* glsl */ `#include <map_fragment>
{ vec3 d=normalize(vBall);vec3 g=normalize(vWay);float a=acos(clamp(d.z,-1.,1.));float an=atan(d.y,d.x);
  float R=.66,P=.30,e=fwidth(a)+.008;
  vec3 white=vec3(.86,.85,.84);
  float ray=.5+.5*sin(an*23.+sin(an*7.)*2.);
  float t=clamp((a-P)/(R-P),0.,1.);
  // más claro abajo, como si la luz entrara por arriba
  vec3 iris=uIris*(.7+1.2*smoothstep(.35,-.5,d.y)+.25*ray*(1.-t))*mix(1.15,.8,t);
  iris=mix(iris,uIris*.18,smoothstep(R-.12,R-.02,a));
  vec3 c=mix(iris,white,smoothstep(R-e,R+e,a));
  c=mix(vec3(.012,.01,.012),c,smoothstep(P-e,P+e,a));
  c*=mix(1.,.55,smoothstep(.12,.55,g.y));
  diffuseColor.rgb=c; }`],
      ['#include <emissivemap_fragment>', /* glsl */ `#include <emissivemap_fragment>
{ vec3 g=normalize(vWay);float e=.02;
  float s1=1.-smoothstep(.15-e,.15+e,length(g.xy-vec2(-.2,.16)));float s2=1.-smoothstep(.06-e,.06+e,length(g.xy-vec2(.2,-.18)));
  totalEmissiveRadiance+=vec3(1.)*(s1*.95+s2*.4)*step(0.,g.z); }`],
    ],
  });
}

/** Pestañas: en el estilo del juego solo las de arriba, que hacen de línea del ojo. */
function lashMaterial(map: THREE.Texture, y: number, toon: number, female: boolean) {
  const m = new THREE.MeshStandardMaterial({ map, color: '#0c0a09', roughness: 0.9, transparent: true, opacity: toon && !female ? 0.75 : 1, depthWrite: false, side: THREE.DoubleSide });
  return patch(m, 'head-lash', {
    uniforms: { uCut: { value: toon ? y - 0.02 : -99 } },
    vertex: [
      ['#include <common>', '#include <common>\nvarying float vUp;'],
      ['#include <begin_vertex>', '#include <begin_vertex>\nvUp=position.y;'],
    ],
    fragment: [
      ['#include <common>', '#include <common>\nvarying float vUp;uniform float uCut;'],
      ['#include <map_fragment>', '#include <map_fragment>\nif(vUp<uCut)discard;'],
    ],
  });
}

let strand: THREE.Texture | undefined;
/** Hebras para los rizos hechos a mano. */
function strands(): THREE.Texture {
  if (strand) return strand;
  const n = 128, d = new Uint8Array(n * 4 * 4);
  for (let y = 0; y < 4; y++)
    for (let x = 0; x < n; x++) {
      const v = 34 + 46 * Math.abs(Math.sin(x * 12.9898 + Math.sin(x * 0.7) * 3)) + 18 * Math.sin((x / n) * 6.283 * 3);
      d.set([v, v, v, 255], (y * n + x) * 4);
    }
  strand = new THREE.DataTexture(d, n, 4);
  strand.wrapS = strand.wrapT = THREE.RepeatWrapping;
  strand.colorSpace = THREE.SRGBColorSpace;
  strand.minFilter = strand.magFilter = THREE.LinearFilter;
  strand.needsUpdate = true;
  return strand;
}

const TRIM = `{float jag=h11(floor(vMapUv.x*60.))*.03;vec2 q=vec2(abs(vAt.x)-uEyes.x*.9,vAt.y-uEyes.y);if(vAt.z>uEyes.z-.12&&q.y>-.9&&q.y<.17+jag&&q.x<.27+.12*smoothstep(0.,-.15,q.y)-jag)discard;}`;
/** La sombra del pelo, con el mismo recorte que el pelo. */
function hairShadow(map: THREE.Texture, eyes: [number, number, number]) {
  const m = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map, alphaTest: 0.5, side: THREE.DoubleSide });
  return patch(m, 'head-hair-shadow', {
    uniforms: { uEyes: { value: new THREE.Vector3(...eyes) } },
    vertex: [
      ['#include <common>', '#include <common>\nvarying vec3 vAt;'],
      ['#include <begin_vertex>', '#include <begin_vertex>\nvAt=position;'],
    ],
    fragment: [
      ['#include <common>', '#include <common>\nvarying vec3 vAt;uniform vec3 uEyes;float h11(float n){return fract(sin(n*91.3458)*47453.5453);}'],
      ['#include <map_fragment>', `#include <map_fragment>\n${TRIM}`],
    ],
  });
}

/** Pelo, cejas, pestañas y barba: la textura es gris y el color se pone aquí, con unas canas repartidas por mechones. */
function hairMaterial(map: THREE.Texture, spec: HeadSpec, opts: { gain?: number; dark?: number; second?: boolean; hat?: number; eyes?: [number, number, number] }) {
  const m = new THREE.MeshPhysicalMaterial({
    map,
    roughness: 0.46,
    side: THREE.DoubleSide,
    specularIntensity: 0.55,
    envMapIntensity: 0.55,
    ...(opts.second ? { transparent: true, depthWrite: false } : { alphaTest: 0.5 }),
  });
  patch(m, 'head-hair', {
    uniforms: { uHair: { value: lin(spec.hairColor) }, uGrey: { value: opts.dark ? spec.grey * 0.6 : spec.grey }, uGain: { value: opts.gain ?? 1 }, uHat: { value: opts.hat ?? 99 }, uEyes: { value: new THREE.Vector3(...(opts.eyes ?? [0, -99, 99])) } },
    // bajo el sombrero, el pelo se corta: si no, atraviesa la copa
    vertex: [
      ['#include <common>', '#include <common>\nvarying vec3 vAt;'],
      ['#include <begin_vertex>', '#include <begin_vertex>\nvAt=position;'],
    ],
    fragment: [
      ['#include <common>', '#include <common>\nuniform vec3 uHair,uEyes;uniform float uGrey,uGain,uHat;varying vec3 vAt;float h11(float n){return fract(sin(n*91.3458)*47453.5453);}'],
      ['#include <map_fragment>', `#include <map_fragment>
{if(vAt.y>uHat+vAt.z*.12)discard;
 // el flequillo no tapa los ojos: se recorta por encima, hebra a hebra
 ${TRIM}
 float l=mix(dot(diffuseColor.rgb,vec3(.3,.59,.11)),dot(texture2D(map,vMapUv,3.5).rgb,vec3(.3,.59,.11)),.7);float st=h11(floor(vMapUv.x*190.))*.6+h11(floor(vMapUv.x*67.)+7.)*.4;
 vec3 base=mix(uHair,vec3(.46,.45,.44),smoothstep(1.-uGrey-.18,1.-uGrey+.18,st)*step(.01,uGrey));
 diffuseColor.rgb=base*(.45+l*3.4)*uGain;}`],
    ],
  });
  return m;
}

function clothMaterial(p: Piece, map: THREE.Texture | null, nor: THREE.Texture | null, tint?: string) {
  const m = new THREE.MeshPhysicalMaterial({ map, normalMap: nor, roughness: 0.86, side: THREE.DoubleSide, sheen: 0.25, sheenRoughness: 0.8, sheenColor: new THREE.Color('#8f969e') });
  if (p.meta.mask)
    patch(m, 'head-cloth', {
      uniforms: { uTint: { value: tint ? lin(tint) : new THREE.Color(1, 1, 1) }, uK: { value: tint ? 1 : 0 }, uLum: { value: Math.pow(p.meta.lum ?? 0.5, 2.2) } },
      fragment: [
        ['#include <common>', '#include <common>\nuniform vec3 uTint;uniform float uK,uLum;'],
        ['#include <map_fragment>', `#include <map_fragment>
{float k=clamp((diffuseColor.a-.25)/.75,0.,1.)*uK;float l=dot(diffuseColor.rgb,vec3(.3,.59,.11))/max(uLum,.004);float g=dot(diffuseColor.rgb,vec3(.3,.59,.11));diffuseColor.rgb=mix(mix(vec3(g),diffuseColor.rgb,.62),uTint*clamp(l,.25,1.9),k);diffuseColor.a=1.;}`],
      ],
    });
  return m;
}

function pieceGeometry(p: Piece, P: Float32Array, soft?: [number, number, number], flip = false): THREE.BufferGeometry {
  const N = pieceNormals(p, P);
  if (soft) {
    // El pelo va en láminas: la luz le da como a un volumen redondo, no lámina a lámina.
    for (let i = 0; i < P.length; i += 3) {
      const vx = P[i] - soft[0], vy = Math.max(P[i + 1] - soft[1], -0.7), vz = P[i + 2] - soft[2];
      const l = Math.hypot(vx, vy, vz) || 1;
      const s = N[i] * vx + N[i + 1] * vy + N[i + 2] * vz < 0 ? -1 : 1;
      for (let d = 0; d < 3; d++) N[i + d] = N[i + d] * s * 0.35 + ([vx, vy, vz][d] / l) * 0.65;
      const n = Math.hypot(N[i], N[i + 1], N[i + 2]) || 1;
      for (let d = 0; d < 3; d++) N[i + d] /= n;
    }
  }
  if (flip)
    for (let i = 0; i < P.length; i += 3) {
      P[i] = -P[i];
      N[i] = -N[i];
    }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(spread(P, p.c), 3));
  g.setAttribute('normal', new THREE.BufferAttribute(spread(N, p.c), 3));
  g.setAttribute('uv', new THREE.BufferAttribute(p.uv, 2, true));
  g.setIndex(new THREE.BufferAttribute(flip ? p.i.slice().reverse() : p.i, 1));
  return g;
}

/** Pelo muy corto por capas (rapado, patillas, bigote, barba): cada capa, un poco más fuera, con menos pelos. */
function fur(geo: THREE.BufferGeometry, spec: HeadSpec, layers: number): THREE.Mesh[] {
  const s = spec.shaved;
  const b = spec.beard;
  const len = new THREE.Vector4(s ? 0.02 + 0.05 * s.sides : 0, s && s.top > 0 ? 0.02 + 0.07 * s.top : 0, 0, b ? 0.06 : 0);
  if (!len.x && !len.z && !len.w) return [];
  return Array.from({ length: layers }, (_, i) => {
    const h = (i + 1) / layers;
    const m = new THREE.MeshStandardMaterial({ roughness: 0.7 });
    patch(m, 'head-fur', {
      uniforms: { uL: { value: h }, uLen: { value: len }, uChin: { value: b === 'goatee' ? 0.075 : 0 }, uHair: { value: lin(spec.hairColor) }, uGrey: { value: spec.grey } },
      vertex: [
        ['#include <common>', `#include <common>\nattribute vec3 rest;attribute vec2 mark;varying vec3 vRest;varying float vLen;uniform float uL,uChin;uniform vec4 uLen;${ZONES}
float furLen(vec3 p){float x=abs(p.x);float a=zSide(p,x)*(1.-zCrown(p))*uLen.x;a=max(a,zFront(p,x)*step(p.z,.2)*uLen.y);a=max(a,zBeard(p,x)*uLen.z);a=max(a,zMo(p,x)*uLen.w);return max(a,zChin(p,x)*uChin);}`],
        ['#include <begin_vertex>', '#include <begin_vertex>\nvRest=rest;vLen=furLen(rest)*max(smoothstep(.4,.15,mark.y),smoothstep(.08,.2,rest.y));transformed+=objectNormal*(vLen*uL+.001);transformed.y-=vLen*uL*uL*.75;'],
      ],
      fragment: [
        ['#include <common>', `#include <common>\nvarying vec3 vRest;varying float vLen;uniform float uL,uGrey;uniform vec3 uHair;${ZONES}`],
        ['#include <map_fragment>', `
{ if(vLen<.004)discard;
  vec2 uv=vec2(atan(vRest.x,vRest.z+1.1)*88.,vRest.y*70.);uv.x+=sin(vRest.y*31.)*.3;vec2 c=floor(uv),f=fract(uv)-.5;f-=(vec2(h21(c+3.),h21(c+9.))-.5)*.5;
  float H=(.4+.6*h21(c+5.))*smoothstep(0.,.03,vLen);if(h21(c+17.)>smoothstep(.0,.035,vLen)*1.1)discard;
  if(uL>H||length(f*vec2(1.,.8))>.5*(1.-uL/H*.8))discard;
  diffuseColor.rgb=mix(uHair,vec3(.5,.48,.46),step(1.-uGrey,h21(c+11.)))*(.55+.75*uL); }`],
      ],
    });
    const x = new THREE.Mesh(geo, m);
    x.renderOrder = 1;
    return x;
  });
}

export interface HeadOptions {
  /** Preparada para moverse (gestos en la tarjeta gráfica). Sin esto, la cara se construye ya con el gesto. */
  live?: boolean;
  /** Gesto fijo. */
  pose?: Pose;
  /** Capas del pelo corto. */
  layers?: number;
}

export class Head3D {
  readonly group = new THREE.Group();
  /** Altura de los ojos y delantera de la cara (para encuadrar). */
  eyes: [number, number, number] = [0, 0, 0];
  private morphed: THREE.Mesh[] = [];
  private balls: THREE.Group[] = [];
  private skin?: ReturnType<typeof skinMaterial>['uniforms'];
  private own: { dispose(): void }[] = [];

  static async build(spec: HeadSpec, opts: HeadOptions = {}): Promise<Head3D> {
    const drawn = !!spec.brows && (spec.toon ?? 1) > 0;
    const names = [drawn ? undefined : spec.brow, 'eyes', 'lash1', 'teeth', 'tongue', spec.cloth.piece, spec.hair && !(spec.hair in CURLS) ? spec.hair : undefined, spec.beardPiece, spec.hat?.piece].filter((x): x is string => !!x);
    const [ix, base, ...ps] = await Promise.all([loadIndex(), loadBase(), ...names.map(loadPiece)]);
    const tex = (f: unknown, srgb = true) => (typeof f === 'string' ? texture(headUrl(ix, f), srgb) : Promise.resolve(null));
    const [skinTex, ...maps] = await Promise.all([tex(ix.skins[spec.skin].tex), ...ps.map((p) => tex(p.meta.tex))]);
    const nors = await Promise.all(ps.map((p) => tex(p.meta.nor, false)));
    const h = new Head3D();
    h.assemble(ix, base, spec, opts, new Map(ps.map((p, i) => [p.name, { p, map: maps[i], nor: nors[i] }])), skinTex!);
    return h;
  }

  private assemble(ix: HeadIndex, b: Base, spec: HeadSpec, opts: HeadOptions, parts: Map<string, { p: Piece; map: THREE.Texture | null; nor: THREE.Texture | null }>, skinTex: THREE.Texture) {
    const raw = morph(b, spec.shape);
    const toon = spec.toon ?? 1;
    const bend = toonWarp(centre(raw, b.eyeL), centre(raw, b.eyeR), spec.skin.startsWith('f'), toon);
    const warp: Warp = (X) => (toon ? relax(b, bend(X), 16, Math.min(1, toon)) : X);
    const V = warp(raw);
    const eyeL = centre(V, b.eyeL);
    const eyeR = centre(V, b.eyeR);
    this.eyes = [Math.abs(eyeL[0] - eyeR[0]) / 2, (eyeL[1] + eyeR[1]) / 2, (eyeL[2] + eyeR[2]) / 2];
    const pose = Object.fromEntries(Object.entries(opts.pose ?? {}).map(([k, x]) => [`u-${k}`, x]));
    const D = morph(b, pose, true);
    const face = warp(Float32Array.from(raw, (x, i) => x + D[i]));
    const s = smoothOf(b);

    // piel
    const P = smooth(b, face);
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(spread(P, s.corner), 3));
    const N = smoothNormals(b, P);
    g.setAttribute('normal', new THREE.BufferAttribute(spread(N, s.corner), 3));
    g.setAttribute('uv', new THREE.BufferAttribute(s.uv, 2));
    const rest = smooth(b, b.v);
    const zero = centre(b.v, b.eyeL);
    for (let i = 0; i < rest.length; i += 3) {
      rest[i + 1] -= zero[1];
      rest[i + 2] -= zero[2] + 0.13;
    }
    g.setAttribute('rest', new THREE.BufferAttribute(spread(rest, s.corner), 3));
    // labios y orejas, sacados de los rasgos que solo los mueven a ellos
    const lips = smooth(b, reach(b, ['mouth-lowerlip-volume-incr', 'mouth-upperlip-volume-incr']), 1);
    const ears = smooth(b, reach(b, ['ear-scale-incr', 'ear-wing-incr']), 1);
    g.setAttribute('mark', new THREE.BufferAttribute(spread(Float32Array.from({ length: lips.length * 2 }, (_, i) => (i % 2 ? ears : lips)[i >> 1]), s.corner, 2), 2));
    const cloth = parts.get(spec.cloth.piece);
    g.setIndex(new THREE.BufferAttribute(skinIndex(b, [cloth?.p.hide ?? null]), 1));
    const sm = skinMaterial(ix, spec, skinTex);
    this.skin = sm.uniforms;
    const skin = this.add(new THREE.Mesh(g, sm.mat), true);
    const moving: { mesh: THREE.Mesh; p?: Piece }[] = [{ mesh: skin }];
    for (const f of fur(g, spec, opts.layers ?? 14)) moving.push({ mesh: this.add(f, false) });

    // ojos: cada uno gira sobre su centro
    const ey = parts.get('eyes')!;
    const EP = fit(ey.p, V);
    const eg = pieceGeometry(ey.p, EP);
    const em = eyeMaterial(spec);
    this.own.push(em);
    const pos = eg.getAttribute('position');
    for (const [side, c] of [[1, eyeL], [-1, eyeR]] as const) {
      const idx: number[] = [];
      const I = ey.p.i;
      for (let t = 0; t < I.length; t += 3) if (pos.getX(I[t]) * Math.sign(c[0] || side) > 0) idx.push(I[t], I[t + 1], I[t + 2]);
      const e = eg.clone();
      e.setIndex(idx);
      e.translate(-c[0], -c[1], -c[2]);
      const ball = new THREE.Group();
      ball.position.set(...c);
      const mesh = new THREE.Mesh(e, em);
      mesh.receiveShadow = true;
      mesh.renderOrder = -1;
      ball.add(mesh);
      this.group.add(ball);
      this.balls.push(ball);
      this.own.push(e);
    }
    this.own.push(eg);

    // lo que cuelga de la cara
    const hang = (name: string | undefined, mat: (x: { p: Piece; map: THREE.Texture | null; nor: THREE.Texture | null }) => THREE.Material[], o: { moves?: boolean; soft?: boolean; shadow?: boolean; puff?: number; flip?: boolean; trim?: boolean } = {}) => {
      const x = name ? parts.get(name) : undefined;
      if (!x) return;
      const Q = fit(x.p, o.moves ? face : V);
      if (name === 'teeth') {
        // Los dientes de MakeHuman quedan altos: al hablar se verían solo los de abajo.
        const R = fit(x.p, V);
        let lo = 99, hi = -99;
        for (let i = 1; i < R.length; i += 3) {
          lo = Math.min(lo, R[i]);
          hi = Math.max(hi, R[i]);
        }
        for (let i = 1; i < Q.length; i += 3) Q[i] -= R[i] > (lo + hi) / 2 ? 0.05 : 0.045;
      }
      const mid: [number, number, number] = [0, this.eyes[1] + 0.15, this.eyes[2] - 1.05];
      if (o.puff && o.puff !== 1) for (let i = 0; i < Q.length; i++) Q[i] = mid[i % 3] + (Q[i] - mid[i % 3]) * o.puff;
      const geo = pieceGeometry(x.p, Q, o.soft ? mid : undefined, o.flip);
      mat(x).forEach((m, i) => {
        const mesh = this.add(new THREE.Mesh(geo, m), !!o.shadow && i === 0);
        if (o.trim && i === 0) this.own.push((mesh.customDepthMaterial = hairShadow(x.map!, this.eyes)));
        if (i) mesh.renderOrder = 3;
        if (o.moves) moving.push({ mesh, p: x.p });
      });
    };
    hang(spec.brow, (x) => [Object.assign(hairMaterial(x.map!, spec, { second: true, dark: 1, gain: 0.8 }), { polygonOffset: true, polygonOffsetFactor: -2 })], { moves: true });
    hang('lash1', (x) => [lashMaterial(x.map!, this.eyes[1], toon, spec.skin.startsWith('f'))], { moves: true });
    hang('teeth', (x) => [new THREE.MeshPhysicalMaterial({ map: x.map, color: '#cfc6b8', roughness: 0.35 })], { moves: true });
    hang('tongue', (x) => [new THREE.MeshPhysicalMaterial({ map: x.map, color: '#8a4f4b', roughness: 0.5 })], { moves: true });
    hang(spec.cloth.piece, (x) => [clothMaterial(x.p, x.map, x.nor, spec.cloth.tint)], { shadow: true });
    const hatY = spec.hat || spec.extras?.includes('cap') ? this.eyes[1] + (spec.hat?.piece === 'hat-chef' ? 0.3 : spec.hat ? 0.36 : 0.44) : undefined;
    if (spec.hair && spec.hair in CURLS) {
      const c = curls(P, N, rest, [this.eyes[1], this.eyes[2]], CURLS[spec.hair], spec.seed);
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.BufferAttribute(c.pos, 3));
      geo.setAttribute('normal', new THREE.BufferAttribute(c.nor, 3));
      geo.setAttribute('uv', new THREE.BufferAttribute(c.uv, 2));
      geo.setIndex(new THREE.BufferAttribute(c.idx, 1));
      this.add(new THREE.Mesh(geo, hairMaterial(strands(), spec, { hat: hatY, eyes: this.eyes })), !hatY);
    } else hang(spec.hair, (x) => [hairMaterial(x.map!, spec, { hat: hatY, eyes: this.eyes }), hairMaterial(x.map!, spec, { second: true, hat: hatY, eyes: this.eyes })], { soft: true, shadow: !hatY, puff: spec.puff, flip: spec.flip, trim: true });
    hang(spec.beardPiece, (x) => [hairMaterial(x.map!, spec, {}), hairMaterial(x.map!, spec, { second: true })], { moves: true, soft: true });
    hang(spec.hat?.piece, (x) => [clothMaterial(x.p, x.map, x.nor, spec.hat!.tint)], { shadow: true });
    const quads: number[] = [];
    for (let i = 0; i < b.fv.length; i += 4) quads.push(b.fv[i], b.fv[i + 1], b.fv[i + 2], b.fv[i], b.fv[i + 2], b.fv[i + 3]);
    const front: { p: Float32Array; i: ArrayLike<number> }[] = [{ p: V, i: quads }];
    if (cloth) front.push({ p: fit(cloth.p, V), i: Array.from(cloth.p.i, (c) => cloth.p.c[c]) });
    const body: Body = { base: b, V, eyes: this.eyes, front: frontOf(front) };
    const made = [...(spec.glasses ? glasses(body, spec.glasses, spec.seed) : []), ...(spec.earrings ? earrings(body, spec.earrings) : []), ...(spec.extras ?? []).flatMap((k) => extra(body, k, spec))];
    for (const o of made) {
      this.group.add(o);
      o.traverse((x) => {
        const m = x as THREE.Mesh;
        if (!m.isMesh) return;
        m.castShadow = !m.userData.noShadow;
        m.receiveShadow = true;
        this.own.push(m.geometry, m.material as THREE.Material);
      });
    }

    if (opts.live) this.prepare(b, moving, raw, V, warp);
  }

  /** Los gestos, listos para mezclarse en la tarjeta gráfica. */
  private prepare(b: Base, moving: { mesh: THREE.Mesh; p?: Piece }[], raw: Float32Array, V: Float32Array, warp: Warp) {
    const s = smoothOf(b);
    const geos = new Map<THREE.BufferGeometry, Piece | undefined>(moving.map((m) => [m.mesh.geometry, m.p]));
    for (const [g] of geos) {
      g.morphAttributes.position = [];
      g.morphTargetsRelative = true;
    }
    for (const u of UNITS) {
      const D = morph(b, { [`u-${u}`]: 1 }, true);
      for (let i = 0; i < D.length; i++) D[i] += raw[i];
      const W = warp(D);
      for (let i = 0; i < D.length; i++) D[i] = W[i] - V[i];
      for (const [g, p] of geos) g.morphAttributes.position!.push(new THREE.BufferAttribute(p ? spread(fit(p, D, true), p.c) : spread(smooth(b, D), s.corner), 3));
    }
    for (const m of moving) {
      m.mesh.updateMorphTargets();
      this.morphed.push(m.mesh);
    }
  }

  private add<T extends THREE.Mesh>(m: T, shadow: boolean): T {
    m.castShadow = shadow;
    m.receiveShadow = true;
    this.group.add(m);
    this.own.push(m.geometry, m.material as THREE.Material);
    return m;
  }

  /** Los gestos de este instante (solo con `live`). */
  setPose(p: Pose) {
    for (const m of this.morphed) UNITS.forEach((u, i) => (m.morphTargetInfluences![i] = p[u] ?? 0));
  }

  /** Adónde mira (radianes: a la derecha de quien mira y abajo). */
  setGaze(x: number, y: number) {
    for (const e of this.balls) e.rotation.set(y, x, 0);
  }

  /** Rubor y sudor (0–1). */
  setNerves(flush: number, sweat: number) {
    if (!this.skin) return;
    this.skin.uFlush.value = flush;
    this.skin.uSweat.value = sweat;
  }

  dispose() {
    for (const x of new Set(this.own)) x.dispose();
    this.group.clear();
  }
}
