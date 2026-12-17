import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { BaseScene } from './BaseScene.js';
import { neonGLSL, neonUniforms, updateNeon } from '../shaders/neon.js';

// Un solo trazado para pavimento, pórticos, reflejos y edificios. La distancia
// viene del reloj del show, incluso al entrar a mitad de un recorrido en B.
const highway = /* glsl */ `
  ${neonGLSL}
  float travel(){ return t*19.; }
  float curve(float z){
    return (sin(z*.024+t*.46)-sin(t*.46))*6.8 + sin(z*.051)*1.35;
  }
  vec3 fog(){return mix(primary,accent,.43)*.48;}
  vec3 haze(vec3 color,float dist){
    return mix(color,fog(),smoothstep(24.,216.,dist));
  }
`;

const skyline = /* glsl */ `
  ${highway}
  varying vec3 world;
  void main(){
    vec3 ray=world-cameraPosition;
    vec2 p=ray.xy/-ray.z;
    float horizon=exp(-abs(p.y)*6.);
    vec3 col=ink+primary*.05+fog()*horizon;
    vec2 q=p-vec2(.05,.193);
    float r=length(q);
    float star=hash(dot(floor(p*410.),vec2(1.,1471.)));
    col+=secondary*pow(star,224.)*.67;
    vec3 hot=mix(accent,vec3(1.,.16,.035),.64);
    float radius=.148+.005*bass;
    col+=hot*exp(-abs(r-radius)*10.)*.53;
    float stripes=fract((q.y+radius)*47.);
    float disc=(1.-smoothstep(radius-.001,radius+.001,r))*smoothstep(.0,.06,stripes-max(0.,.18-q.y*3.9));
    vec3 sun=mix(accent,vec3(1.,.55,.12),smoothstep(-.12,.155,q.y));
    col=mix(col,sun*(1.27+.22*hit),disc);
    vec2 orbit=mat2(.966,-.259,.259,.966)*q;
    float ring=length(orbit*vec2(1.,6.))-radius*1.95;
    col+=mix(secondary,accent,.55)*(exp(-abs(ring)*245.)+.33*exp(-abs(ring+.02)*390.))
        *smoothstep(-.01,.01,max(r-radius,-orbit.y));
    for(int i=0;i<3;i++){
      float b=p.x*(53.+float(i)*21.);
      float h=hash(floor(b)+float(i)*222.)*.089+.02-float(i)*.019;
      col=mix(col,fog()*(.98-.25*float(i)),1.-smoothstep(h,h+.002,p.y));
    }
    col+=accent*.48*exp(-abs(p.y-.01)*43.);
    gl_FragColor=vec4(col,1.);
  }
`;

const streetVertex = /* glsl */ `
  ${highway}
  varying vec3 local;
  void main(){
    local=position;
    vec3 p=position;
    p.x+=curve(-p.z);
    gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
  }
`;

const street = /* glsl */ `
  ${highway}
  varying vec3 local;
  float paint(float d,float width){
    return 1.-smoothstep(width,width+fwidth(d),abs(d));
  }
  void main(){
    float x=abs(local.x), z=-local.z, s=z+travel();
    float grain=hash(dot(floor(vec2(x*75.,s*24.)),vec2(1.,307.)));
    float water=sin(s*12.+sin(x*14.+s*.75))*sin(s*5.-x*1.7);
    vec3 base=ink*.6+primary*.032;
    vec3 neon=mix(secondary,accent,step(0.,local.x));
    float line=paint(x-6.7,.084)+paint(x-6.41,.024);
    float dashed=paint(x-2.15,.065)*(1.-smoothstep(.29,.32,fract(s*.089)));
    float border=paint(x-7.6,.14)*step(.45,fract(s*.31));
    float beam=exp(-abs(x-6.7)*2.5);
    float wake=exp(-abs(x-4.29)*6.)*pow(.5+.5*sin(s*.43),8.);
    base+=neon*(line*1.4+border+beam*(.26+hit*.16)+wake*.36);
    base+=(secondary+accent)*dashed*.42;
    base+=accent*exp(-x*.69)*(.11+.08*water)*smoothstep(1.,26.,z);
    base*=.81+.33*grain;
    float opacity=clamp(.77+.16*grain+.074*water+line+border+dashed,.52,1.);
    gl_FragColor=vec4(haze(base,z),opacity);
  }
`;

// Se dibuja la mitad inferior invertida detrás de la capa de asfalto mojado.
const architecture = /* glsl */ `
  ${highway}
  varying vec3 world, cell;
  varying float variant, part;
  #ifdef GATES
    attribute float surface;
  #endif
  void main(){
    float id=floor(float(gl_InstanceID)/2.);
    float mirror=1.-2.*mod(float(gl_InstanceID),2.);
    variant=hash(id+18.);
    vec3 p=position;
    #ifdef GATES
      float dist=mod(id*13.-travel(),234.)-7.;
      part=mod(surface,3.);
      cell=p;
      // Los últimos tres módulos de cada grupo dejan el cielo abierto.
      if(mod(id,9.)>=6. && surface<3.) p=vec3(0.);
      p.z-=dist;
    #else
      float side=1.-2.*mod(id,2.);
      float row=mod(floor(id/2.),3.);
      float dist=mod(floor(id/6.)*12.+row*4.-travel(),240.)-14.;
      float height=7.+pow(hash(id+791.),1.6)*(23.+row*18.);
      vec3 dims=vec3(6.+variant*5.,height,7.+hash(id+381.)*4.);
      p*=dims;
      cell=p;
      part=height;
      p+=vec3(side*(16.+row*13.+hash(id)*6.),height*.5,-dist);
    #endif
    p.y*=mirror;
    p.x+=curve(-p.z);
    world=p;
    gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
  }
`;

const structures = /* glsl */ `
  ${highway}
  varying vec3 world, cell;
  varying float variant, part;
  void main(){
    float z=-world.z;
    vec3 neon=mix(secondary,accent,step(.48,variant));
    vec3 color=ink*.66+primary*.034;
    #ifdef GATES
      float pulse=pow(.5+.5*cos(z*.25+t*3.),6.);
      if(part>.5){
        vec3 lumen=mix(neon,primary,step(1.5,part)*.68);
        color+=lumen*(1.15+.82*pulse+hit*.74+rise*.5);
      } else {
        color+=neon*(.048+.1*abs(sin(cell.y*6.)));
      }
    #else
      vec2 uv=vec2(cell.x+cell.z,cell.y)*vec2(1.43,1.26);
      vec2 gap=abs(fract(uv)-.5);
      float id=dot(floor(uv),vec2(1.,193.))+variant*238.;
      float windowLight=hash(id);
      float pane=(1.-smoothstep(.28,.36,gap.x))*(1.-smoothstep(.13,.24,gap.y));
      pane=mix(pane,.21,smoothstep(.32,1.,length(fwidth(uv))));
      float strip=step(.94,hash(floor(uv.y)+variant*74.));
      color+=neon*(.025+pane*pow(windowLight,5.)*.72+strip*pane*.37);
      float edge=abs(cell.y-part*.5);
      color+=neon*(1.-smoothstep(.08,.19,edge))*.94;
      float sign=step(.73,variant)*step(abs(cell.x+cell.z),.72)*step(abs(cell.y),part*.32);
      color+=sign*neon*(.32+.69*step(.14,fract(cell.y*.67+t*.45)));
    #endif
    gl_FragColor=vec4(haze(color,z),1.);
  }
`;

function gantry() {
  const pieces = [];
  function beam(x,y,z,w,h,d,angle,kind) {
    const piece = new THREE.BoxGeometry(w,h,d);
    piece.rotateZ(angle);
    piece.translate(x,y,z);
    piece.setAttribute('surface', new THREE.BufferAttribute(new Float32Array(piece.attributes.position.count).fill(kind),1));
    pieces.push(piece);
  }
  for (const side of [-1,1]) {
    beam(8.8*side,3.3,0,.84,6.6,1.13,0,0);
    beam(7.14*side,8.2,0,.84,5.12,1.13,side*Math.PI/4,0);
    beam(8.48*side,3.26,.58,.12,6.52,.08,0,1);
    beam(6.85*side,8.1,.58,.12,4.68,.08,side*Math.PI/4,1);
    beam(8.06*side,.55,0,.34,1.1,13,0,3);
    beam(7.86*side,1.03,0,.09,.095,13,0,4);
    for (let j=0;j<4;j++) beam(side*8.76,1.6+j*.52,.6,.43,.15,.06,side*.44,2);
  }
  beam(0,9.9,0,11.4,.86,1.13,0,0);
  beam(0,9.72,.58,10.48,.13,.08,0,1);
  beam(0,10.08,.59,4.8,.08,.08,0,2);
  return mergeGeometries(pieces);
}

export class NeonHighwayGPU extends BaseScene {
  constructor() {
    super('Neon Highway GPU');
    this.u = neonUniforms();
  }

  init() {
    const uniforms = this.u;
    const sky = new THREE.Mesh(new THREE.PlaneGeometry(2100,900), new THREE.ShaderMaterial({
      uniforms, fragmentShader: skyline,
      vertexShader: /* glsl */ `
        varying vec3 world;
        void main(){
          world=(modelMatrix*vec4(position,1.)).xyz;
          gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);
        }`
    }));
    sky.position.z = -320;
    this.group.add(sky);
    for (const gates of [false,true]) {
      const geometry = gates ? gantry() : new THREE.BoxGeometry();
      const material = new THREE.ShaderMaterial({
        uniforms, defines: gates ? { GATES: 1 } : {}, side: THREE.DoubleSide,
        vertexShader: architecture, fragmentShader: structures
      });
      const mesh = new THREE.InstancedMesh(geometry, material, gates ? 36 : 240);
      mesh.frustumCulled = false;
      this.group.add(mesh);
    }
    const pavement = new THREE.PlaneGeometry(340,240,1,240);
    pavement.rotateX(-Math.PI/2);
    pavement.translate(0,0,-115);
    const road = new THREE.Mesh(pavement,new THREE.ShaderMaterial({
      uniforms, vertexShader: streetVertex, fragmentShader: street, transparent: true
    }));
    this.group.add(road);
    const trails = new THREE.InstancedMesh(new THREE.PlaneGeometry(), new THREE.ShaderMaterial({
      uniforms, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      vertexShader: /* glsl */ `
        ${highway}
        varying vec2 tex;
        varying float fade, seed;
        void main(){
          float i=float(gl_InstanceID);
          seed=hash(i);
          float side=1.-2.*mod(i,2.);
          float z=mod(hash(i+217.)*145.-travel()*(1.4+seed),145.)-8.;
          z+=position.x*(.5+seed*4.+hit);
          float x=curve(z)+side*(5.4+hash(i+511.)*2.5);
          float y=.28+pow(hash(i+731.),3.)*7.+position.y*.058*sizePx;
          tex=uv;
          fade=(1.-smoothstep(14.,110.,z))*(.42+air);
          gl_Position=projectionMatrix*viewMatrix*vec4(x,y,-z,1.);
        }`,
      fragmentShader: /* glsl */ `
        ${neonGLSL}
        varying vec2 tex;
        varying float fade, seed;
        void main(){
          gl_FragColor=vec4(mix(secondary,accent,seed),sin(tex.x*3.14159)*fade);
        }`
    }), 950);
    trails.frustumCulled = false;
    trails.renderOrder = 1;
    this.group.add(trails);
  }

  update(ctx) {
    updateNeon(this.u, ctx);
    const { time } = ctx;
    const drift = Math.sin(time*.46);
    this.camBase.set(1.7*Math.sin(time*.32), 2.24+.36*Math.sin(time*.53)+this.u.rise.value*.9, 0);
    this.camLook.set(4.6*Math.cos(time*.46)-1.6*drift, 4.4, -42);
  }
}
