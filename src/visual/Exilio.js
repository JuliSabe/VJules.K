import * as T from 'three';
import { fragmentGeometry,fragmentMotion } from './Fragments.js';
import { shader } from '../visual/Library.js';
import { sheet } from './Surface.js';
import { ports,finishMaterial } from './FusionShader.js';
import meshUrl from '../lab/assets/marble.bin?url';
import normalUrl from '../lab/assets/normal.jpg';
import stoneUrl from '../lab/assets/stone.jpg';

// Poly Haven · marble_bust_01 (CC0). Los rangos provienen de los accessors
// del glTF 1k. Conservamos únicamente la malla, albedo y normales.
let model;
export async function loadModel() {
  if(model) return;
  const loader=new T.TextureLoader();
  const [bin,stone,normal]=await Promise.all([fetch(meshUrl).then(r=>r.arrayBuffer()),
    loader.loadAsync(stoneUrl),loader.loadAsync(normalUrl)]);
  if(bin.byteLength!==416608) throw new Error('Malla de Exilio incompleta');
  stone.flipY=normal.flipY=false;
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.BufferAttribute(new Float32Array(bin,0,29238),3));
  g.setAttribute('normal',new T.BufferAttribute(new Float32Array(bin,116952,29238),3));
  g.setAttribute('uv',new T.BufferAttribute(new Float32Array(bin,233904,19492),2));
  g.setIndex(new T.BufferAttribute(new Uint16Array(bin,311872,52368),1));
  g.computeTangents();
  g.translate(-.01,-.339,0).scale(7,7,7);
  const geo=fragmentGeometry(g);
  model={geo,stone,normal};
  g.dispose();
}

// Una partícula por cara: distancia de escape y su velocidad, con retorno
// elástico al mármol. El viento usa fases distintas para cada fragmento.
const solver=ports+/* glsl */`
uniform sampler2D origin;
uniform float cut,force,drive,releaseWave,clockTime,stepTime,seed,low,form;
uniform float impact,night,counter;
void main(){
  vec2 st=gl_FragCoord.xy/resolution.xy;
  vec4 old=texture2D(motion,st),home=texture2D(origin,st);
  float noise=fract(home.w+seed);
  float face=smoothstep(.28,.76,home.z)*(1.-smoothstep(.34,.64,abs(home.x)));
  float level=home.x-.12*home.y+.13*sin(home.y*6.+clockTime*.82)+.14*noise-.38*face;
  float blade=.88-.74*cut-.37*sin(clockTime*.59+seed)-.35*drive-.29*releaseWave-.044*form;
  blade+=night*(.37*sin(clockTime*.59+seed)+.22-.27*drive)-.42*impact;
  float f=smoothstep(blade,blade+.54,level);
  if(fxErosion>.001){
    float pool=texture2D(fxDye,.5+home.xy*.28).x;
    float protect=smoothstep(-.44,.75,home.x-.17*face);
    f=mix(f,smoothstep(.4,.83,pool+.14*impact+.09*noise)*protect,fxErosion);
  }
  f*=1.-.997*smoothstep(.18,.83,fxRelief);
  f*=1.-fxAmount*.75*(1.-smoothstep(-.61,.62,home.x));
  float kick=f*(.12+noise*noise*2.8)*(.44+force+low+.8*releaseWave);
  float speed=old.y+stepTime*(17.*(kick-old.x)-5.4*old.y+f*(38.*impact+14.*counter));
  gl_FragColor=vec4(max(0.,old.x+stepTime*speed),speed,noise,f);
}`;
const vertex=/* glsl */`
attribute vec4 tangent;
attribute vec3 anchor;
uniform sampler2D fragments;
varying vec3 N,T,B,E,P;
varying vec2 uv0;
varying float loose;
void main(){
  float id=floor(float(gl_VertexID)/3.);
  int w=textureSize(fragments,0).x;
  vec4 state=texelFetch(fragments,ivec2(int(id)%w,int(id)/w),0);
  float d=state.x,j=state.z;
  vec3 p=position-anchor;
  mat2 spin=turn(d*(2.+6.*j));
  p.xy=spin*p.xy;
  p.xz=spin*p.xz;
  p*=1.-.59*smoothstep(.02,2.,d);
  float curl=anchor.y*4.+clockTime*.84+2.*j+counter;
  p+=anchor+vec3(1.,.16+.34*sin(curl)+.13*sin(31.*j),.46*cos(curl+2.*j))*d;
  p.xy+=currentAt(.5+anchor.xy*.28)*min(3.,d*3.2);
  p.x+=fxRelief*.025*sin(position.y*14.+fxTime);
  p*=1.+fxZoom*.23-.19*fxRelief;
  vec4 v=modelViewMatrix*vec4(p,1.);
  vec3 n=normal;
  n.xy=spin*n.xy;
  n.xz=spin*n.xz;
  N=normalMatrix*n;
  T=normalMatrix*tangent.xyz;
  B=cross(N,T)*tangent.w;
  E=-v.xyz;
  P=position;
  uv0=uv;
  loose=d;
  gl_Position=projectionMatrix*v;
}`;
const fragment=finishMaterial+/* glsl */`
uniform sampler2D stone,normalMap;
varying vec3 N,T,B,E,P;
varying vec2 uv0;
varying float loose;
void main(){
  vec3 n=normalize(N);
  if(detail>.3) {
    vec3 bump=texture2D(normalMap,uv0).xyz*2.-1.;
    n=normalize(n+mat3(T,B,n)*vec3(bump.xy*.88,bump.z-1.));
  }
  if(!gl_FrontFacing) n=-n;
  vec3 eye=normalize(E),r=reflect(-eye,n);
  vec3 key=normalize(vec3(-.87,.62,.46+.25*sin(clockTime*.43)));
  float edge=pow(1.-max(0.,dot(n,eye)),3.);
  float k=dot(n,key);
  float rim=max(0.,dot(n,normalize(vec3(.55,.35,-.78))));
  vec3 mineral=texture2D(stone,uv0).rgb;
  vec3 alabaster=pow(mineral,vec3(1.65))*vec3(1.33,1.27,1.19);
  vec3 c=alabaster*(vec3(.055,.039,.052)+1.15*pow(max(0.,k),.75));
  c+=vec3(.62,.055,.014)*(.13+rim*.67+edge*.32)*(1.-smoothstep(-.4,.7,k));
  c+=vec3(1.,.56,.28)*pow(rim,3.)*1.3;
  float vein=P.y+.28*P.x+.045*sin(6.*P.z+seed)+.035*strata(P.xy*14.);
  float line=abs(vein-.15-.33*sin(clockTime*.41+seed)-.24*middle);
  float width=.07+night*(.09*metallic-.05)+.085*impact;
  float gold=1.-smoothstep(width,width+.006,line);
  gold=max(gold,1.-smoothstep(.003,.007,abs(line-.1)));
  gold=max(gold,smoothstep(.04,.3,loose));
  float softbox=smoothstep(.25,.55,r.y)+.88*smoothstep(.86,.92,abs(r.x))+
    .9*(1.-smoothstep(.013,.065,abs(r.y+.42)));
  vec3 metal=vec3(1.,.63,.24)*(.055+.35*edge+softbox*.96)+vec3(.15,.025,.015);
  c=mix(c*(1.-night*.23),mix(metal,metal*(fire+.43),night*metallic),gold);
  c+=pow(max(0.,dot(r,key)),42.)*.29;
  vec3 skin=coat(nocturne(c),.5+P.xy*.28,P.y*.57+.11*P.z,n,1.);
  float section=P.y*10.+.24*fxPhrase;
  float gap=abs(fract(section)-.5);
  float cutaway=smoothstep(.38,.94,fxRelief);
  float widthCut=cutaway*(.064+.051*fxHit);
  if(gap<widthCut)discard;
  skin+=vec3(1.,.62,.29)*cutaway*exp(-abs(gap-widthCut)*24.)*(.34+.58*max(k,0.));
  skin+=vec3(.17,.25,.31)*fxErosion*max(k,0.)/(1.+loose*4.);
  gl_FragColor=vec4(skin+(hash21(gl_FragCoord.xy)-.5)*.035,1.);
}`;

export function portrait({scene,u},renderer) {
  if(!model) {
    console.warn('Exilio: usando la superficie de reserva');
    scene.add(sheet(u,`void main(){
      vec2 p=(coord-.5)*vec2(aspect,1.);
      float ring=exp(-abs(length(p)-.32-impact*.05)*24.);
      gl_FragColor=vec4(ink+ring*fire*(.3+drive),1.);
    }`));
    return;
  }
  const g=model.geo.clone();
  const motion=fragmentMotion(renderer,g,u,solver);
  Object.assign(u,{stone:{value:model.stone},normalMap:{value:model.normal}});
  const bust=new T.Mesh(g,shader(u,vertex,fragment,{side:T.DoubleSide}));
  scene.add(bust,sheet(u,`
    void main(){
      vec2 p=(coord-.5)*vec2(aspect,1.);
      float halo=length(p-vec2(-.12,.065));
      vec3 sky=mix(vec3(1.,.34,.078),vec3(.56,.012,.012),smoothstep(.02,.96,halo));
      sky*=1.-.42*smoothstep(.29,.44,halo);
      sky+=.18*(coord.y-.3)+.05*film();
      vec3 aureole=fire*(.12+.31*drive)*exp(-abs(halo-.34-.065*impact)*14.);
      vec3 haze=vec3(.21,.28,.37)*fxMist*exp(-halo*3.)*(.42+fb(p*4.+fxTime*.07));
      gl_FragColor=vec4(mix(sky,ink*.5+sky*.055+aureole,night)+haze,1.);
    }`));
  return {
    update(r,dt,v) {
      motion.step(dt);
      bust.rotation.set(.06+.09*Math.cos(v.time*.21),-.49+.24*Math.sin(v.time*.33),-.105);
      bust.position.x=-.21;
    },
    dispose(){ motion.dispose(); }
  };
}
