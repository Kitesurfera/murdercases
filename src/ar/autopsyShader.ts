// Fase 53: la piel, el pelo, los huesos y el escáner, pintados en el sombreador. Todo se calcula en el cuerpo de
// referencia (aRest), así que cada señal sigue en su sitio aunque el cuerpo cambie de postura o de complexión.
import * as THREE from 'three';
import { type Decal, DECAL, type MarkPlan, axes, hitSpot } from './autopsyMarks';
import type { Pack, RestMesh } from './autopsyData';
import type { Pose, V3 } from './autopsyPose';

const NOISE = /* glsl */ `
float h3(vec3 p){p=fract(p*.3183099+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
float vn(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y),f.z);}
float fb(vec3 p){return vn(p)*.52+vn(p*2.1)*.3+vn(p*4.3)*.18;}
`;

export interface Decals {
  n: number;
  a: THREE.Vector4[];
  b: THREE.Vector4[];
  c: THREE.Vector3[];
}
/**
 * En el brazo, los ejes se toman con la postura puesta (al girar la muñeca, la piel se retuerce) y se devuelven al
 * cuerpo de referencia, para que un tatuaje no salga torcido.
 */
function armAxes(h: { p: V3; n: V3 }, pose: Pose, turn = 0): [V3, V3] {
  const E = 5e-4;
  const o = pose.at(h.p);
  const J = [0, 1, 2].map((c) => {
    const q: V3 = [...h.p];
    q[c] += E;
    const r = pose.at(q);
    return [(r[0] - o[0]) / E, (r[1] - o[1]) / E, (r[2] - o[2]) / E];
  });
  const to = (v: V3): V3 => [0, 1, 2].map((c) => J[0][c] * v[0] + J[1][c] * v[1] + J[2][c] * v[2]) as V3;
  const m = to(h.n);
  const l = Math.hypot(...m) || 1;
  const back = (v: V3): V3 => J.map((r) => r[0] * v[0] + r[1] * v[1] + r[2] * v[2]) as V3;
  const [u, v] = axes([m[0] / l, m[1] / l, m[2] / l], turn);
  return [back(u), back(v)];
}
/** Las señales, ya puestas sobre la malla: el centro y los ejes de cada una. */
export function placeDecals(list: Decal[], mesh: RestMesh, pose: Pose): Decals {
  const out: Decals = { n: Math.max(1, list.length), a: [], b: [], c: [] };
  for (const d of list) {
    const h = hitSpot(mesh, d.spot, pose);
    const [u, v] = d.spot.from === 'arm' ? armAxes(h, pose, d.turn) : axes(h.n, d.turn);
    out.a.push(new THREE.Vector4(...h.p, d.r));
    out.b.push(new THREE.Vector4(...u, DECAL[d.kind]));
    out.c.push(new THREE.Vector3(...v));
  }
  if (!list.length) {
    out.a.push(new THREE.Vector4(9, 9, 9, 0.001));
    out.b.push(new THREE.Vector4(1, 0, 0, 0));
    out.c.push(new THREE.Vector3(0, 1, 0));
  }
  return out;
}

const DECALS = (n: number) => /* glsl */ `
uniform vec4 uA[${n}]; uniform vec4 uB[${n}]; uniform vec3 uC[${n}]; uniform sampler2D uTat;
void decals(vec3 R,inout vec3 c,inout float wet,inout float dent){
  for(int i=0;i<${n};i++){
    float r=uA[i].w,k=uB[i].w; vec3 d=R-uA[i].xyz;
    if(k>5.5&&k<6.5){ // surco del cuello: una vuelta entera, más alta por detrás
      if(R.x>.5&&R.x<.68&&abs(R.y)<.085&&R.z>-.03){ float x=R.x-(uA[i].x+(uA[i].z-R.z)*.27); float br=vn(vec3((R.y*.7+R.z)*420.+x*260.,x*300.,1.)); float in_=1.-smoothstep(r*.72,r*1.05,abs(x)); float ed=(1.-smoothstep(r,r*2.6,abs(x)))*(1.-in_); c=mix(c,vec3(.42,.17,.15),ed*.55); c=mix(c,mix(vec3(.50,.31,.21),vec3(.27,.10,.08),br),in_*.85); dent-=in_*.6; }
      continue;
    }
    float L2=dot(d,d); if(L2>r*r*6.5) continue;
    float u=dot(d,uB[i].xyz),v=dot(d,uC[i]); float q=length(d)/r;
    float nz=fb(R*(.55/r))-.5;
    if(k<1.5){ q+=nz*.95; float core=smoothstep(1.,.2,q),rim=smoothstep(1.45,.8,q)*(1.-core); c=mix(c,c*vec3(.50,.27,.44),core*.86); c=mix(c,vec3(.22,.07,.13),smoothstep(.55,.0,q)*.42); c=mix(c,c*vec3(1.02,.86,.50),rim*.5); }
    else if(k<2.5){ float w=r*.17*(1.-pow(min(1.,abs(u)/r),2.2)); float in_=step(abs(u),r)*smoothstep(w,w*.55,abs(v)); float lip=step(abs(u),r*1.05)*smoothstep(w*2.3+.0004,w,abs(v))*(1.-in_); float halo=smoothstep(1.75,.5,length(vec2(u,v*1.9))/r+nz*.6); c=mix(c,vec3(.40,.13,.12),halo*.45); c=mix(c,vec3(.52,.16,.14),lip*.6); c=mix(c,vec3(.115,.014,.018),in_*.96); wet=max(wet,in_); dent-=in_; }
    else if(k<3.5){ q=length(vec2(u*1.3,v*.8))/r+nz*.7; c=mix(c,c*vec3(.55,.30,.42),smoothstep(1.1,.25,q)*.82); c=mix(c,vec3(.30,.08,.12),smoothstep(.6,.1,q)*.35); }
    else if(k<4.5){ float ln=smoothstep(.42,.74,vn(vec3(v*900.,u*70.,2.))); float m=smoothstep(1.05,.45,length(vec2(u*.8,v*1.15))/r+nz*.7); c=mix(c,vec3(.50,.20,.17),m*.28); c=mix(c,vec3(.36,.07,.07),m*ln*.75); wet=max(wet,m*ln*.35); }
    else if(k<5.5){ float a=atan(v,u); float hole=smoothstep(r*.62,r*.5,L2>0.?length(d)+(vn(vec3(a*3.,1.,4.))-.5)*r*.14:0.); float ring=smoothstep(r*1.05,r*.85,length(d))*(1.-hole); float halo=smoothstep(2.5,1.,q+nz*.9); c=mix(c,c*vec3(.62,.36,.42),halo*.6); c=mix(c,vec3(.27,.075,.06),ring*.85); c=mix(c,vec3(.03,.005,.006),hole); wet=max(wet,ring*.4); dent-=hole; }
    else if(k<7.5){ float e=step(abs(u),r); float wob=(vn(vec3(u*200.,3.,1.))-.5)*.0016; float ln=e*smoothstep(.0021,.0008,abs(v-wob)); float st=e*step(.0,sin(u*900.)-.72)*smoothstep(.0042,.0028,abs(v)); c=mix(c,mix(c*1.12,vec3(.86,.68,.62),.45),ln); c=mix(c,c*vec3(1.05,.92,.90),st*(1.-ln)*.8); dent+=ln*.4; }
    else if(k<8.5){ vec2 t=vec2(u,v)/r*.5+.5; if(t.x>0.&&t.x<1.&&t.y>0.&&t.y<1.){ float a=texture2D(uTat,t).a; a*=.72+.28*vn(R*900.); c=mix(c,vec3(.085,.12,.15)+c*.10,a*.80); } }
    else if(k<9.5){ float wb=v+(vn(vec3(u*260.,5.,1.))-.5)*r*.30; float e=max(0.,1.-pow(min(1.,abs(u)/r),2.)); float w=r*.105*e*(.75+.6*vn(vec3(u*520.,2.,8.))); float in_=smoothstep(w,w*.35,abs(wb))*step(.02,e); float lip=smoothstep(r*.34,r*.06,abs(wb))*sqrt(e)*(1.-in_); float halo=smoothstep(2.1,.3,q+nz*.9); c=mix(c,c*vec3(.72,.46,.50),halo*.75); c=mix(c,vec3(.34,.115,.105),lip*.6); c=mix(c,vec3(.16,.028,.03),in_*.92); wet=max(wet,in_*.8); dent-=in_; }
    else if(k<10.5){ float m=smoothstep(1.,.75,q+nz*.8); float mo=vn(R*330.); c=mix(c,mix(vec3(.80,.56,.50),vec3(.58,.36,.31),mo)*(.35+c),m*.62); dent+=m*(mo-.5)*.5; }
    else if(k<11.5){ float o=smoothstep(.13,.05,abs(q-1.)); float cr=max(smoothstep(.16,.06,abs(u)/r)*step(abs(v)/r,.62),smoothstep(.16,.06,abs(v)/r)*step(abs(u)/r,.62)); c=mix(c,vec3(.23,.05,.11),max(o,cr)*.72); }
    else if(k<12.5){ float cel=vn(R*700.)*.6+vn(R*1500.)*.4; float m=smoothstep(1.,.6,length(vec2(u*.9,v*.75))/r+nz*1.1); c=mix(c,vec3(.93,.92,.88)*(.72+.35*cel),m*.92); wet=max(wet,m*.7); dent+=m*cel; }
  }
}`;

export interface SkinLook {
  base: string;
  shade: string;
  lip: string;
  hair: string;
  age: number;
  female: boolean;
  beard: string;
  /** Altura de la línea del pelo (en el cuerpo de referencia); 0, si no tiene. */
  front: number;
}

const V = (p: V3) => new THREE.Vector3(...p);
const linear = (h: string) => new THREE.Color(h);

/** Las uñas: el centro, el eje del dedo y hacia dónde miran. */
function nails(tips: Pack['tips']) {
  const at: THREE.Vector4[] = [];
  const ax: THREE.Vector4[] = [];
  const up: THREE.Vector3[] = [];
  for (const [side, k] of [
    ['L', -1],
    ['R', 1],
  ] as const)
    tips[side].forEach(([tip, base], i) => {
      const a = V(tip).sub(V(base)).normalize();
      // El dorso: hacia la mesa con la palma arriba; el pulgar mira hacia fuera.
      const d = i === 0 ? new THREE.Vector3(0.1, k * 0.86, -0.5) : new THREE.Vector3(-0.35, 0, -1);
      d.addScaledVector(a, -d.dot(a)).normalize();
      const c = V(tip).lerp(V(base), 0.3);
      at.push(new THREE.Vector4(c.x, c.y, c.z, i === 0 ? 0.0074 : i === 4 ? 0.0047 : 0.0057));
      ax.push(new THREE.Vector4(a.x, a.y, a.z, k));
      up.push(d);
    });
  return { at, ax, up };
}

const VERT_HEAD = '#include <common>\nattribute vec3 aRest; attribute float aAo; varying vec3 vR; varying float vAo; varying vec3 vWp; varying float vUp;';
const VERT_BODY = '#include <project_vertex>\nvR=aRest; vAo=aAo; vUp=normal.y; vWp=(modelMatrix*vec4(transformed,1.)).xyz;';
const FRAG_HEAD = '#include <common>\nvarying vec3 vR; varying float vAo; varying vec3 vWp; varying float vUp;';

/** La línea del pelo en la frente, las sienes y la nuca. */
const SCALP = /* glsl */ `
float scalp(vec3 R,float front){ float az=abs(R.y),H=R.z; float f=front-.35*max(0.,az-.035); float lim=H>.165?f:H>.095?f+(.730-f)*pow(clamp((.165-H)/.07,0.,1.),1.3):H>.06?.735:.735-.073*min(1.,(.06-H)/.035); return R.x-lim; }`;

export function skinMaterial(look: SkinLook, plan: MarkPlan, d: Decals, tips: Pack['tips'], tat: THREE.Texture | null, lite: boolean, shave: V3 | null): THREE.MeshStandardMaterial {
  const m = new THREE.MeshStandardMaterial({ color: linear(look.base), roughness: 0.6, metalness: 0, side: THREE.DoubleSide });
  const nl = nails(tips);
  const lip = plan.lips === 'blue' ? '#5a6384' : plan.lips === 'cherry' ? '#8a3f45' : look.lip;
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, {
      uA: { value: d.a },
      uB: { value: d.b },
      uC: { value: d.c },
      uTat: { value: tat ?? new THREE.Texture() },
      uShade: { value: linear(look.shade) },
      uLip: { value: linear(lip) },
      uHair: { value: linear(look.hair) },
      uFront: { value: look.front },
      uAge: { value: Math.min(1, Math.max(0, (look.age - 35) / 45)) },
      uFem: { value: look.female ? 1 : 0 },
      uBeard: { value: look.beard === 'stubble' ? 0.5 : look.beard === 'none' ? (look.female ? 0 : 0.14) : 0.62 },
      uPet: { value: plan.petechiae ? 1 : 0 },
      uCherry: { value: plan.cherry ? 1 : 0 },
      uNailBlue: { value: plan.nails === 'blue' ? 1 : 0 },
      uBlood: { value: new THREE.Vector2(plan.blood.L ? 1 : 0, plan.blood.R ? 1 : 0) },
      uShave: { value: new THREE.Vector4(...(shave ?? [9, 9, 9]), 0.033) },
      uNA: { value: nl.at },
      uNB: { value: nl.ax },
      uNC: { value: nl.up },
    });
    s.vertexShader = s.vertexShader.replace('#include <common>', VERT_HEAD).replace('#include <project_vertex>', VERT_BODY);
    s.fragmentShader = s.fragmentShader
      .replace(
        '#include <common>',
        `${FRAG_HEAD}\nuniform vec3 uShade,uLip,uHair; uniform float uFront,uAge,uFem,uBeard,uPet,uCherry,uNailBlue; uniform vec2 uBlood; uniform vec4 uShave; uniform vec4 uNA[10]; uniform vec4 uNB[10]; uniform vec3 uNC[10];
        float gWet,gDent;${NOISE}${SCALP}${DECALS(d.n)}`,
      )
      .replace(
        '#include <color_fragment>',
        /* glsl */ `
      vec3 R=vR; vec3 c=diffuseColor.rgb; gWet=0.; gDent=0.;
      float n=fb(R*9.),n2=fb(R*46.),n3=vn(R*420.);
      c=mix(c,c*vec3(1.05,.92,.88),smoothstep(.45,.7,n)*.5); c=mix(c,c*vec3(.93,.97,1.03),smoothstep(.5,.25,n)*.5);
      c*=(.95+.09*n2)*(.965+.06*n3);
      float veins=smoothstep(.035,0.,abs(fb(R*vec3(13.,13.,16.)+4.)-.5)); c=mix(c,c*vec3(.86,.95,1.03),veins*.16);
      // la edad: manchas y piel más irregular
      if(uAge>.3){ float sp=smoothstep(.78,.92,vn(R*150.+7.))*smoothstep(.35,.6,n2); c=mix(c,c*vec3(.76,.65,.56),sp*(uAge-.3)*.7); }
      // livideces: la sangre baja a la parte apoyada
      float liv=smoothstep(.052,-.026,vWp.y+.03*(n-.5))*smoothstep(-.043,-.016,vWp.y)*smoothstep(.55,-.25,vUp+.3*(n2-.5));
      c=mix(c,mix(c*vec3(.62,.40,.55),vec3(.56,.10,.12),uCherry*.8),liv*(.55+.3*uCherry));
      c=mix(c,c*vec3(1.08,.70,.68),uCherry*.42);
      if(R.x>.56&&R.z>-.05){
        float az=abs(R.y),H=R.z; float fr=step(.12,H);
        // labios
        vec2 lp=(R.xy-vec2(.6500,0.))/vec2(.0090,.0255); float lin=smoothstep(.0012,.0,abs(R.x-.6497+.0011*cos(R.y*150.))); float lm=smoothstep(1.12,.72,length(lp))*step(.14,H);
        c=mix(c,uLip*(.85+.3*vn(R*vec3(130.,900.,130.))),lm*.72); c=mix(c,uLip*.35,lm*lin*.7);
        // cejas
        float bx=.7405-pow(max(0.,(az-.030)/.022),2.)*.0055+(az-.02)*.10; float bh=mix(.0040,.0027,uFem)*(1.-smoothstep(.034,.052,az)*.6); float str=.55+.45*vn(vec3(R.x*500.+az*700.,az*1500.,1.));
        c=mix(c,uHair*.55,smoothstep(bh,bh*.35,abs(R.x-bx))*smoothstep(.0125,.018,az)*smoothstep(.054,.046,az)*fr*str*.95);
        // el ojo cerrado: pestañas, sombra del párpado y, si las hay, petequias
        float ez=az-.029; float lx=.7187-.0036+.0022*pow(ez/.0165,2.); float in_=smoothstep(.0172,.0145,abs(ez))*fr;
        float sock=smoothstep(.0145,.003,length(vec2(ez*.55,R.x-.7195)))*fr; c=mix(c,c*vec3(.80,.70,.74),sock*.6);
        c=mix(c,vec3(.10,.055,.04),smoothstep(mix(.0013,.0019,uFem),.0003,abs(R.x-lx))*in_*.85);
        if(uPet>.5){ float a=smoothstep(.021,.004,length(vec2(ez*.72,R.x-.7205)))*fr; c=mix(c,c*vec3(.94,.70,.72),a*.5); c=mix(c,vec3(.46,.06,.08),smoothstep(.80,.88,vn(R*1250.))*smoothstep(.0,.5,a)*.8); }
        // barba de varios días
        float side=mix(.637,.662+.55*max(0.,az-.045),smoothstep(.022,.037,az)); float bm=smoothstep(.0,.014,side-R.x)*smoothstep(.0,.020,R.x-.585); bm=max(bm,smoothstep(.030,.024,az)*smoothstep(.669,.665,R.x)*smoothstep(.654,.657,R.x)); bm*=smoothstep(.066,.085,H)*(1.-lm);
        c=mix(c,mix(c,uHair*.7,.55+.45*vn(R*1400.)),bm*uBeard);
        // nacimiento del pelo
        if(uFront>.1) c=mix(c,mix(uHair*.6,c*vec3(.80,.78,.80),smoothstep(.006,-.004,length(R-uShave.xyz)-uShave.w)*.8),smoothstep(-.0065,.0035,scalp(R,uFront)+(vn(vec3(R.x*150.,R.y*420.,H*420.))-.5)*.007)*.92);
      }
      // uñas
      if(R.x<.0&&abs(R.y)>.2) for(int i=0;i<10;i++){ vec3 e=R-uNA[i].xyz; if(dot(e,e)>.00035) continue; float up=dot(e,uNC[i]); float al=dot(e,uNB[i].xyz)/(uNA[i].w*1.25),ac=dot(e,cross(uNB[i].xyz,uNC[i]))/uNA[i].w; float q=pow(abs(al),2.6)+pow(abs(ac),2.6); float pl=smoothstep(1.05,.85,q)*step(.0015,up); float rim=smoothstep(1.5,1.,q)*step(.0,up)*(1.-pl);
        c=mix(c,mix(c*vec3(1.10,1.,.98)+.05,vec3(.26,.30,.46),uNailBlue*.85),pl*.75); c=mix(c,c*.8,rim*.6); c=mix(c,mix(vec3(.90,.86,.80),c,.35),pl*smoothstep(.62,.80,al)*.7); gWet=max(gWet,pl*.4);
        float bl=uNB[i].w<0.?uBlood.x:uBlood.y; if(bl>.5){ float b=max(pl*smoothstep(.45,.75,al+(vn(R*900.)-.5)*.5),rim*smoothstep(.45,.62,vn(R*700.)+.18)); c=mix(c,vec3(.20,.015,.02),b*.92); c=mix(c,c*vec3(.75,.35,.35),smoothstep(.0145,.004,length(e))*.35); } }
      decals(R,c,gWet,gDent);
      c*=mix(uShade/max(diffuseColor.rgb,vec3(.02))*.58,vec3(1.),pow(clamp(vAo,0.,1.),.75));
      // la sombra de contacto con la mesa
      c*=.62+.38*smoothstep(-.047,-.012,vWp.y);
      diffuseColor.rgb=c;`,
      )
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>\nroughnessFactor=mix(clamp(roughnessFactor+.12*(vn(vR*300.)-.5),.3,.8),.16,gWet);`)
      // Las normales de la malla ya miran hacia fuera, aunque un triángulo del pliegue del párpado quede del revés.
      .replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\nnormal*=faceDirection;')
      .replace(
        '#include <normal_fragment_maps>',
        lite
          ? '#include <normal_fragment_maps>'
          : /* glsl */ `#include <normal_fragment_maps>
      { float e=.0006; vec3 g=vec3(vn((vR+vec3(e,0,0))*620.),vn((vR+vec3(0,e,0))*620.),vn((vR+vec3(0,0,e))*620.))-vn(vR*620.);
        vec3 w=vec3(0.); if(uAge>.25&&vR.x>.5){ vec3 k=vec3(520.,70.,90.); float b=vn(vR*k); w=vec3(vn((vR+vec3(.0008,0,0))*k)-b,0.,0.)*1.5*(uAge-.2); }
        vec3 t=(g*.15+w); normal=normalize(normal-(viewMatrix*vec4(t.x,t.z,-t.y,0.)).xyz); }`,
      )
      .replace(
        '#include <opaque_fragment>',
        /* glsl */ `{ float f=pow(1.-saturate(dot(normal,normalize(vViewPosition))),2.); outgoingLight+=diffuseColor.rgb*vec3(.24,.10,.07)*f; }
      #include <opaque_fragment>`,
      );
  };
  // three.js reparte los programas por el texto de esta función: sin esto, dos variantes compartirían el mismo.
  m.customProgramCacheKey = () => `piel${d.n}${lite}`;
  return m;
}

/** Dónde hay barba (los mismos límites con los que se modeló). */
const BEARD = /* glsl */ `
float beard(vec3 R,float goat){ float x=abs(R.y),H=R.z; float side=mix(.637,.662+.55*max(0.,x-.045),smoothstep(.022,.034,x)); float lo=H>.13?.603:.603+.42*(.13-H);
  float m=(R.x<.6495||x>=.028)?min((side-R.x)/.012,(R.x-lo)/.010):min((.6685-R.x)/.004,(.032-x)/.004); return goat>.5?min(m,(.030-x)/.005):m; }`;

/** `edge`: hasta dónde llega: la línea del pelo (su altura), la barba o la perilla. */
export function hairMaterial(ink: string, shine: string, shave: V3 | null, slick: boolean, curly: boolean, edge: number | 'beard' | 'goatee' | 'loose' | null): THREE.MeshStandardMaterial {
  const m = new THREE.MeshStandardMaterial({ color: linear(ink), roughness: slick ? 0.34 : edge === 'loose' ? 0.8 : 0.6, metalness: 0, side: THREE.DoubleSide });
  m.onBeforeCompile = (s) => {
    s.uniforms.uShine = { value: linear(shine) };
    s.uniforms.uShave = { value: new THREE.Vector4(...(shave ?? [9, 9, 9]), 0.033) };
    s.vertexShader = s.vertexShader.replace('#include <common>', VERT_HEAD).replace('#include <project_vertex>', VERT_BODY);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `${FRAG_HEAD}\nuniform vec3 uShine; uniform vec4 uShave;${NOISE}${SCALP}${BEARD}`).replace(
      '#include <color_fragment>',
      /* glsl */ `
      if(length(vR-uShave.xyz)<uShave.w+(vn(vR*240.)-.5)*.007) discard; // afeitado alrededor de la herida
      ${
        edge === null || edge === 'loose'
          ? ''
          : typeof edge === 'number'
            ? `{ float az=abs(vR.y); float m=scalp(vR,${edge.toFixed(4)})/.012; float e=vn(vec3(vR.x*140.,vR.y*620.,vR.z*620.))*.65+vn(vec3(vR.x*320.,vR.y*1300.,vR.z*1300.))*.35; if(m<e*.75-.2) discard; }`
            : `{ float m=beard(vR,${edge === 'goatee' ? '1.' : '0.'}); float e=vn(vec3(vR.x*160.,vR.y*640.,vR.z*640.))*.6+vn(vec3(vR.x*420.,vR.y*1500.,vR.z*1500.))*.4; if(m<e*1.9-.2) discard; }`
      }
      float a=atan(vR.y,vR.z-.08); float st=${
        curly
          ? 'vn(vR*230.)*.6+vn(vR*520.)*.4'
          : 'vn(vec3(a*70.,vR.x*30.,length(vR.yz-vec2(0.,.08))*60.))*.6+vn(vec3(a*190.,vR.x*60.,3.))*.4'
      };
      diffuseColor.rgb*=${edge === 'loose' ? '.72+.75*st' : '.42+1.05*st'}; diffuseColor.rgb=mix(diffuseColor.rgb,uShine,smoothstep(.55,.95,st)*.34); diffuseColor.rgb*=mix(${edge === 'loose' ? '.5' : '.34'},1.,vAo); if(!gl_FrontFacing) diffuseColor.rgb*=.5;`,
    );
  };
  m.customProgramCacheKey = () => `pelo${curly}${edge}`;
  return m;
}

export function clothMaterial(): THREE.MeshStandardMaterial {
  const m = new THREE.MeshStandardMaterial({ color: 0x2f7274, roughness: 0.92, side: THREE.DoubleSide });
  m.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec2 aGrid; varying vec2 vG;').replace('#include <project_vertex>', '#include <project_vertex>\nvG=aGrid;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec2 vG;${NOISE}`).replace(
      '#include <color_fragment>',
      /* glsl */ `
      float we=.5+.25*sin(vG.x*5200.)+.25*sin(vG.y*5200.); diffuseColor.rgb*=.93+.1*we*smoothstep(1.4,.2,length(vViewPosition))+.06*(vn(vec3(vG*60.,1.))-.5);
      vec2 e=min(vG,vec2(vG.x,vG.y)); float hem=min(min(vG.x,vG.y),1e3);`,
    );
    s.fragmentShader = s.fragmentShader.replace('vec2 e=min(vG,vec2(vG.x,vG.y)); float hem=min(min(vG.x,vG.y),1e3);', 'float hem=min(vG.x,vG.y); diffuseColor.rgb*=1.-.28*smoothstep(.0022,.0008,abs(hem-.013))-.12*step(hem,.013);');
  };
  return m;
}

// ---------------------------------------------------------------- Escáner

const HOLO_VERT = /* glsl */ `
#include <common>
#include <clipping_planes_pars_vertex>
attribute vec3 aRest; attribute float aAo; varying vec3 vN,vV,vR,vWp; varying float vAo;
void main(){ vec4 mvPosition=modelViewMatrix*vec4(position,1.); vN=normalMatrix*normal; vV=-mvPosition.xyz; vR=aRest; vAo=aAo; vWp=(modelMatrix*vec4(position,1.)).xyz; gl_Position=projectionMatrix*mvPosition;
#include <clipping_planes_vertex>
}`;
const HOLO_FRAG = 'varying vec3 vN,vV,vR,vWp; varying float vAo;\n#include <common>\n#include <clipping_planes_pars_fragment>\n';

/** Piel, paño y órganos: solo se les ve el borde, como en una tomografía. */
export function holoMaterial(color: number, power: number, edge: number, fill: number, planes: THREE.Plane[]): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    clipping: true,
    clippingPlanes: planes,
    uniforms: { c: { value: new THREE.Color(color) }, p: { value: power }, a: { value: edge }, b: { value: fill }, k: { value: 1 } },
    vertexShader: HOLO_VERT,
    fragmentShader: `${HOLO_FRAG}uniform vec3 c; uniform float p,a,b,k;
    void main(){
    #include <clipping_planes_fragment>
    float f=pow(1.-abs(dot(normalize(vN),normalize(vV))),p); float s=.88+.12*sin(vWp.x*900.); gl_FragColor=vec4(c*(f*a+b)*s*k,1.);
    #include <colorspace_fragment>
    }`,
  });
}

/** Los huesos: macizos y con sus fracturas encendidas. */
export function boneMaterial(d: Decals, planes: THREE.Plane[]): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    clipping: true,
    clippingPlanes: planes,
    uniforms: { uA: { value: d.a }, uB: { value: d.b }, uC: { value: d.c }, k: { value: 1 }, t: { value: 0 } },
    vertexShader: HOLO_VERT,
    fragmentShader: `${HOLO_FRAG}uniform vec4 uA[${d.n}]; uniform vec4 uB[${d.n}]; uniform vec3 uC[${d.n}]; uniform float k,t;${NOISE}
    void main(){
    #include <clipping_planes_fragment>
    vec3 N=normalize(vN),W=normalize(vV); if(dot(N,W)<0.) N=-N;
    float l=.30+.62*max(0.,dot(N,normalize(vec3(-.35,.8,.55))))+.12*max(0.,dot(N,vec3(.8,-.1,.2))); float ao=mix(.30,1.,pow(clamp(vAo*1.6,0.,1.),.6)); float fr=pow(1.-max(0.,dot(N,W)),2.2);
    vec3 c=vec3(.24,.44,.56)*l*ao*(.9+.18*vn(vR*160.))+vec3(.05,.19,.32)*fr; vec3 hot=vec3(0.);
    for(int i=0;i<${d.n};i++){ vec3 e=vR-uA[i].xyz; float r=uA[i].w; float q=length(e)/r; if(q>1.7||uB[i].w<12.5) continue; float u=dot(e,uB[i].xyz),v=dot(e,uC[i]); float a=atan(v,u);
      float w=(vn(vec3(q*4.,a*2.,1.))-.5)*1.3; float ray=smoothstep(.10,.015,abs(sin(a*2.5+w))*max(q,.12))*smoothstep(1.1,.7,q); float ring=smoothstep(.05,.012,abs(q-.42-.12*w))*step(vn(vec3(a*3.,2.,2.)),.62); float gl=smoothstep(1.6,.0,q);
      hot+=vec3(1.,.13,.16)*(gl*gl*.30+(ray+ring)*.95)*(.86+.14*sin(t*3.)); c*=1.-.6*max(ray,ring); }
    gl_FragColor=vec4((c+hot)*k,1.);
    #include <colorspace_fragment>
    }`,
  });
}
