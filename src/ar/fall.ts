// Lo que cae del cielo alrededor de la escena (fase 58): gotas o copos en el volumen del lugar, salvo bajo techo.
// Se mueve en la tarjeta gráfica: cada gota lleva su sitio y su velocidad, y el tiempo hace el resto.
import * as THREE from 'three';
import type { FallSpec } from './places/common';

const N = { rain: 2600, snow: 2200 };

export class Fall {
  readonly object: THREE.Object3D;
  private readonly mat: THREE.ShaderMaterial;

  constructor(f: FallSpec, bounds: [number, number, number, number, number], y1 = 3.6) {
    const [x0, x1, y0, z0, z1] = bounds;
    const rain = f.kind === 'rain';
    const n = N[f.kind];
    let s = 11;
    const r = () => ((s = (s * 16807) % 2147483647) / 2147483647);
    const per = rain ? 2 : 1;
    const pos = new Float32Array(n * per * 3);
    const sd = new Float32Array(n * per * 4);
    for (let i = 0; i < n; i++) {
      const p = [x0 + r() * (x1 - x0), r(), z0 + r() * (z1 - z0)];
      const q = [0.75 + r() * 0.5, r(), r(), 0];
      for (let j = 0; j < per; j++) {
        q[3] = j;
        pos.set(p, (i * per + j) * 3);
        sd.set(q, (i * per + j) * 4);
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('sd', new THREE.BufferAttribute(sd, 4));
    this.mat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms: {
        time: { value: 0 },
        px: { value: 8 },
        y: { value: new THREE.Vector2(y0, y1) },
        dry: { value: new THREE.Vector4(...f.dry) },
        col: { value: new THREE.Color(rain ? '#9db8dc' : '#eef4ff').multiplyScalar(rain ? 0.34 : 0.9) },
      },
      vertexShader: `
        attribute vec4 sd;uniform float time;uniform float px;uniform vec2 y;uniform vec4 dry;varying float vA;
        void main(){
          vec3 p=position;float H=y.y-y.x;
          ${
            rain
              ? `float v=6.5*sd.x;p.y=y.y-mod(p.y*H+time*v,H);p.y+=sd.w*.16*sd.x;p.x+=(y.y-p.y)*.05;`
              : `float v=.42*sd.x;p.y=y.y-mod(p.y*H+time*v,H);p.x+=sin(time*.7+sd.y*6.3+p.y*1.7)*.16;p.z+=cos(time*.55+sd.z*6.3+p.y*1.3)*.16;`
          }
          // Bajo techo no cae
          bool in_=p.x>dry.x&&p.x<dry.y&&p.z>dry.z&&p.z<dry.w;
          vA=in_?0.:${rain ? '1.-sd.w*.85' : 'smoothstep(y.y,y.y-.5,p.y)'};
          vec4 m=modelViewMatrix*vec4(p,1.);gl_Position=projectionMatrix*m;
          gl_PointSize=px*(.5+sd.y)/max(.2,-m.z/length(modelMatrix[0].xyz));
          if(in_)gl_Position=vec4(2.,2.,2.,1.);
        }`,
      fragmentShader: `uniform vec3 col;varying float vA;void main(){float a=vA;${rain ? '' : 'float d=length(gl_PointCoord-.5);a*=smoothstep(.5,.12,d);'}gl_FragColor=vec4(col*a,a*.5);}`,
    });
    this.object = rain ? new THREE.LineSegments(g, this.mat) : new THREE.Points(g, this.mat);
    this.object.name = 'precipitacion';
    this.object.frustumCulled = false;
    this.object.renderOrder = 4;
  }

  set(t: number, px: number) {
    this.mat.uniforms.time.value = t % 1000;
    this.mat.uniforms.px.value = px;
  }

  dispose() {
    (this.object as THREE.Points).geometry.dispose();
    this.mat.dispose();
  }
}
