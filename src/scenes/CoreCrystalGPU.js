import * as THREE from 'three';
import { GenerativeScene } from './GenerativeScene.js';
import { crystalSpec } from '../generative/Composition.js';
import { neonGLSL, neonUniforms, updateNeon } from '../shaders/neon.js';

// Las filas alternadas producen facetas triangulares, con una cintura muy fina.
function brilliant() {
  const profile = [[-1,0],[-.43,.74],[-.08,1],[.04,1],[.53,.73],[.83,.38],[1,0]];
  const points = [], faces = [];
  const sides = 10;
  for (const [i,[y,r]] of profile.entries()) {
    for (let j = 0; j < sides; j++) {
      const a = (j + (i % 2) * .5) * Math.PI * 2 / sides;
      points.push(r * Math.cos(a), y, r * Math.sin(a));
      if (!i) continue;
      const k = i * sides + j, next = i * sides + (j + 1) % sides;
      const top = i % 2 ? k : next;
      const bottom = (i % 2 ? next : k) - sides;
      if (i > 1) faces.push(k - sides, top, next - sides);
      if (i < profile.length - 1) faces.push(bottom, k, next);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(points, 3));
  geo.setIndex(faces);
  return geo.toNonIndexed();
}

const facetVertex = /* glsl */ `
  varying vec3 pos, bary;
  varying float layer;
  void main(){
    vec4 p=vec4(position,1.);
    layer=0.;
    #ifdef USE_INSTANCING
      p=instanceMatrix*p;
      layer=1.+floor(float(gl_InstanceID)/16.);
    #endif
    pos=(modelViewMatrix*p).xyz;
    bary=vec3(gl_VertexID%3==0,gl_VertexID%3==1,gl_VertexID%3==2);
    gl_Position=projectionMatrix*vec4(pos,1.);
  }
`;

const facets = /* glsl */ `
  ${neonGLSL}
  varying vec3 pos, bary;
  varying float layer;
  void main(){
    vec3 n=normalize(cross(dFdx(pos),dFdy(pos)));
    vec3 v=normalize(-pos), ray=refract(-v,n,.63);
    vec3 ref=reflect(-v,n);
    float rim=pow(1.-clamp(dot(n,v),0.,1.),3.);
    vec3 edge=smoothstep(vec3(0.),fwidth(bary)*1.25,bary);
    float bevel=1.-min(edge.x,min(edge.y,edge.z));
    // Pliegues sucesivos del rayo dentro de la piedra.
    vec3 q=ray*2.6+pos*.26;
    vec3 glow=vec3(0.);
    for(int i=0;i<4;i++){
      q=abs(q.yzx)*1.38-vec3(.71,.88,1.27);
      q.xy=mat2(.8,-.6,.6,.8)*q.xy;
      float band=sin(q.x+q.z*.73+t*.57+layer*.8);
      float caustic=pow(1.-abs(band),7.);
      glow+=mix(primary,secondary,.5+.5*cos(q.y+t*.37))*(.044+.49*caustic);
    }
    float stripe=pow(.5+.5*cos(ref.y*13.+ref.x*5.+t*.49),14.);
    vec3 tint=mix(primary,secondary,.5+.5*cos(ref.x*5.+layer*2.+t*.68));
    vec3 color=ink+glow*(.27+.73*abs(ref.z))+tint*(.065+rim*.77+stripe*.39);
    color+=mix(tint,accent,.36)*(stripe*stripe*.26+bevel*(.28+hit*.18)+rim*.12);
    if(layer<.5){
      vec2 p=pos.xy+ray.xy*2.1;
      float r=length(p);
      float a=atan(p.y,p.x);
      float folds=sin(6.*a+sin(3.*r-t)*1.4);
      float phase=9.*log(.23+r)+folds*2.1-t*2.;
      vec3 prism=.5+.5*cos(phase*.54+vec3(0.,2.1,4.2));
      float ribbons=pow(.5+.5*cos(phase),4.);
      color*=.56;
      color+=mix(tint,prism,.66)*(.06+ribbons*.54)*exp(-r*.18);
      color+=primary*exp(-r*2.7)*(.86+hit*.46);
    } else {
      color*=.47+.19*cos(layer*3.+t)+mid*.17;
    }
    gl_FragColor=vec4(color,1.);
  }
`;

const mandala = /* glsl */ `
  ${neonGLSL}
  varying vec2 plane;
  void main(){
    vec2 p=plane*.037;
    float r=length(p), a=atan(p.y,p.x)+t*.041;
    float spiral=log(.1+r)*4.-t*.54;
    float petals=cos(8.*a+sin(spiral)*1.65);
    float bend=sin(16.*a-spiral+.6*sin(t*.39));
    float shells=spiral*3.+petals*(2.6+rise*2.)+bend*1.3;
    vec3 col=ink*.68;
    for(int i=0;i<3;i++){
      float id=float(i);
      float arc=shells+id*2.1+sin(24.*a+id+spiral)*(.9+mid);
      float d=abs(sin(arc*.5));
      float line=1.-smoothstep(.0,.018+fwidth(d),d);
      vec3 hue=mix(primary,secondary,smoothstep(-.4,.4,cos(spiral+petals+id*2.+t*.37)));
      float thread=pow(.5+.5*cos(arc*4.),8.);
      col+=hue*(.033/(.14+d*4.)+line*(.29+rise*.19)+thread*.054)*(.61+.39*cos(arc*.5+id));
    }
    float lace=sin(a*12.+spiral*1.6+sin(spiral)*2.)*.14+.14*petals;
    float membrane=abs(r-.93-lace-.09*sin(t*.54));
    vec3 iridescence=.5+.5*cos(vec3(0.,2.1,4.2)+r*7.+bend*2.-t*.37);
    col+=mix(secondary,iridescence,.68)*exp(-membrane*9.)*
      (.17+.19*pow(.5+.5*cos(membrane*179.),3.)+snap*.12);
    float halo=exp(-abs(r-.52-bass*.08)*6.);
    col+=mix(secondary,primary,.5+.5*petals)*halo*(.22+hit*.14);
    col*=1.-.84*smoothstep(.95,2.6,r);
    gl_FragColor=vec4(col,1.);
  }
`;

export class CoreCrystalGPU extends GenerativeScene {
  constructor() {
    // Esfera, espiral, alas y planos orbitales. El loto es la base.
    super(crystalSpec,
      [[0,0,0],[0,6,2],[6,1,-2],[-5,-2,3]]);
    this.u = neonUniforms();
    this.dummy = new THREE.Object3D();
  }

  init() {
    const uniforms = this.u;
    const stone = brilliant();
    const material = new THREE.ShaderMaterial({ uniforms, vertexShader: facetVertex, fragmentShader: facets });
    this.core = new THREE.Mesh(stone, material);
    this.lotus = new THREE.InstancedMesh(stone, material, 48);
    this.lotus.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.lotus.frustumCulled = false;
    const veil = new THREE.Mesh(new THREE.PlaneGeometry(380, 200), new THREE.ShaderMaterial({
      uniforms, fragmentShader: mandala,
      vertexShader: /* glsl */ `
        varying vec2 plane;
        void main(){
          plane=position.xy;
          gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
        }`
    }));
    veil.position.z = -32;
    const seeds = new THREE.BufferGeometry();
    seeds.setAttribute('position', new THREE.BufferAttribute(new Float32Array(18000 * 3), 3));
    const dust = new THREE.Points(seeds, new THREE.ShaderMaterial({
      uniforms, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      vertexShader: /* glsl */ `
        ${neonGLSL}
        varying float shade, light;
        void main(){
          float i=float(gl_VertexID), h=hash(i), j=hash(i+18000.);
          shade=hash(i+36000.);
          float a=i*.618034*tau+t*(.14+.09*j);
          float r=5.+h*h*25.+bass+sin(6.*a-t)*1.36;
          float z=sin(a*3.+r*.53+t*.48)*3.+(j-.5)*(2.+h*21.);
          vec4 mv=modelViewMatrix*vec4(cos(a)*r,sin(a)*r,z,1.);
          light=(.24+air*.42+snap*.36)*(.63+.37*cos(i+t*2.));
          gl_PointSize=clamp(sizePx*(26.+64.*pow(j,6.))/max(1.,-mv.z),1.,10.);
          gl_Position=projectionMatrix*mv;
        }`,
      fragmentShader: /* glsl */ `
        ${neonGLSL}
        varying float shade, light;
        void main(){
          float sparkle=1.-smoothstep(.0,.5,length(gl_PointCoord-.5));
          gl_FragColor=vec4(mix(primary,secondary,shade),light*sparkle);
        }`
    }));
    dust.frustumCulled = false;
    this.group.add(veil, this.core, this.lotus, dust);
  }

  update(ctx) {
    updateNeon(this.u, ctx);
    const { time } = ctx;
    const { bass, mid, air, hit, rise } = this.u;
    this.camBase.set(1.8 * Math.sin(time*.22), 1.4 * Math.cos(time*.31), 23 + 1.4*Math.cos(time*.25));
    this.compose(ctx.state,this.u);
    const {x:sphere,y:spiral,z:wings,w:orbits}=this.form;
    this.core.rotation.set(.24*Math.sin(time*.46), time*.44, .21*Math.cos(time*.37));
    const radius = 3.16 + bass.value*.43 + hit.value*.33;
    this.core.scale.set(radius, radius*1.42, radius);
    for (let i = 0; i < 48; i++) {
      const row = Math.floor(i / 16);
      const band = row===0 ? bass.value : row===1 ? mid.value : air.value;
      const a = i*Math.PI/8 + time*(row === 1 ? -.11 : .085) + row*.24 + spiral*(i%16)*.14;
      const wave = Math.cos(a*4 + time*.8 + row);
      const base = 6.3 + row*3.13 + wave*.68 + band*.76 + rise.value*1.5;
      const r = base+sphere*(10-base)+spiral*((i%16)-7.5)*.4+wings*3*Math.cos(2*a);
      const tilt = orbits*(row-1)*1.1+sphere*(time*.17+row*1.05);
      const x=Math.cos(a)*r, y=Math.sin(a)*r;
      const petal = this.dummy;
      const z=(-2.1-row*.88+wave*2.2)*(1-sphere)+spiral*((i%16)-7.5)*.8;
      petal.position.set(x, y*Math.cos(tilt)*(1-.36*wings), z+y*Math.sin(tilt)+wings*Math.abs(x)*.48);
      petal.rotation.set(.34*wave+tilt, time*.68+a, a-Math.PI/2+.32*Math.sin(time*.43+row)+spiral*.85, 'ZXY');
      const w = .66 + row*.12;
      petal.scale.set(w, (2.07+row*.56+band*.64)*(1-.47*sphere+.32*wings), w);
      petal.updateMatrix();
      this.lotus.setMatrixAt(i, petal.matrix);
    }
    this.lotus.instanceMatrix.needsUpdate = true;
  }
}
