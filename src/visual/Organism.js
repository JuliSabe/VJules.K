import * as T from 'three';
import { backdrop,shader,instanced } from './Library.js';
import { randomStream } from '../generative/Composition.js';
import { GLSL_NOISE_3D } from '../shaders/common.glsl.js';

export function abyss({group,u}) {
  backdrop(group,u,/* glsl */`
    void main(){
      vec2 p=coord;
      float t=clockTime*.029;
      float rays=strata(vec2((p.x+.3)/(1.36-p.y)*7.+t,p.y*.48-t));
      float lum=exp(-2.8*length(p-vec2(-.27,.58)));
      float veil=disc(p-vec2(.05,-.08),.29,.34);
      vec3 water=ink*.42+body*(lum*(rays*.77+.14)+veil*.11);
      gl_FragColor=vec4(water,1.);
    }`);
}

// El lado derecho comparte índices con el izquierdo mientras la membrana
// está cerrada. Al abrirse la sutura, los vértices de la costura se duplican.
export function splitSheet(columns,rows) {
  const g=new T.PlaneGeometry(1,1,columns,rows);
  const count=g.attributes.position.count,mid=columns/2;
  const side=new Float32Array(count+rows+1);
  for(const key of ['position','normal','uv']) {
    const a=g.attributes[key],n=a.itemSize;
    const out=new Float32Array(side.length*n);
    out.set(a.array);
    for(let i=0;i<=rows;i++) {
      const seam=i*(columns+1)+mid;
      for(let j=0;j<n;j++) out[(count+i)*n+j]=out[seam*n+j];
      side[seam]=-1;
      side[count+i]=1;
    }
    g.setAttribute(key,new T.BufferAttribute(out,n));
  }
  g.setAttribute('seam',new T.BufferAttribute(side,1));
  const closed=g.index.array.slice(),open=closed.slice();
  for(let i=0;i<open.length;i++) {
    const vertex=open[i],row=Math.floor(vertex/(columns+1));
    if(Math.floor(i/6)%columns===mid && vertex%(columns+1)===mid && row>0 && row<rows)
      open[i]=count+row;
  }
  let split=false;
  g.userData.split=on=>{
    if(split===on) return;
    split=on;
    g.index.array.set(on?open:closed);
    g.index.needsUpdate=true;
  };
  return g;
}

const finVertex=GLSL_NOISE_3D+/* glsl */`
varying vec3 world,st;
attribute float seam;
void main(){
  float j=float(gl_InstanceID);
  float ring=mod(j,11.);
  float layer=floor(j/11.);
  float t=clockTime*.38;
  float v=uv.y, w=uv.x*2.-1.;
  float phi=ring*TAU/11.+layer*.75+seed;
  float pulse=wave[gl_InstanceID%32];
  float curl=sin(phi*3.+t*.8)+.6*pulse;
  float fan=peak(form,2.), bell=peak(form,3.);
  float bud=peak(form,1.);
  float gap=smoothstep(.05,.95,fan+bell*.62)*sin(v*3.14159);
  w=w*(1.-.32*gap)+.32*gap*(abs(w)<.001?seam:sign(w));
  float a=phi*(1.-.26*fan)+t*.16+v*(.7+.76*curl+.75*middle);
  float len=(4.9-layer*.75)*(.91+.15*cos(phi*2.+t)+low*.23);
  float curve=sin(3.14159*v);
  float radius=.19+len*(v*(.88-.6*bell)+curve*(.23+.35*bell));
  float y=(v*(.2+.66*bud+.59*fan)-.28)*len+curve*curl*.73;
  y+=1.4*bell*cos(v*3.14)+v*len*.28*sin(phi*2.+t*.32);
  float width=(.91+.23*bud+.23*accent)*pow(max(.0,curve),.68);
  width*=1.-.9*step(2.5,layer);
  float twist=t*.71+phi+v*(2.2+form*1.7)+pulse;
  float pleat=sin(w*24.+v*9.+t)*.043*curve;
  vec3 p=vec3(radius+w*w*curve*.44,y,w*width);
  p.x+=sign(w)*gap*curve*.27;
  p.yz=turn(twist)*vec2(w*width*.25+pleat,p.z)+vec2(y,0.);
  p.xz=turn(a)*p.xz;
  p.y+=.32*snoise3(p*.69+vec3(0.,t*.42,0.))*curve;
  p.xy=turn(.36+sin(t*.22)*.23+fan*.54)*p.xy;
  p.yz=turn(.72+.28*cos(t*.3)+.36*tide)*p.yz;
  world=p;
  st=vec3(w,v,layer);
  gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
}`;

const finFragment=/* glsl */`
varying vec3 world,st;
void main(){
  vec3 view=normalize(cameraPosition-world);
  vec3 n=normalize(cross(dFdx(world),dFdy(world)));
  float facing=abs(dot(n,view));
  float rim=pow(1.-facing,2.);
  vec3 l=normalize(vec3(-.72,.8,.46+lightness));
  float diffuse=.23+.6*abs(dot(n,l));
  float spec=pow(abs(dot(n,normalize(view+l))),22.);
  float edge=abs(st.x);
  float spine=exp(-abs(st.x)*72.);
  float ribs=st.y*42.+sin(st.x*3.1)*1.2-edge*4.;
  float veins=smoothstep(.76,1.,cos(ribs*TAU))*(1.-smoothstep(.08,.65,fwidth(ribs)));
  float film=.5+.5*cos(6.*facing+world.y*1.6+.32*clockTime+2.*lightness);
  float stripe=.5+.5*sin(14.*st.x+world.y*3.+st.y*21.);
  float mask=smoothstep(.6,.99,edge);
  vec3 surface=mix(body,fire,clamp(.12+.65*film+.35*mask-.13*st.z,0.,1.));
  vec3 col=surface*diffuse*(.72+.28*stripe)*(.47+st.y*.62);
  col+=paper*(spec*.59+spine*.48+rim*.28+veins*.13+mask*.18);
  col+=fire*(.18+high*.35+strike*.18)*exp(-abs(st.y-fract(clockTime*.19)) * 24.);
  if(detail>.42) col+=body*grain(st.xy*vec2(80.,11.))*.16;
  col*=.64+.42*smoothstep(-2.,2.,world.z);
  gl_FragColor=vec4(col,1.);
}`;

export function membranes({group,u}) {
  const mat=shader(u,finVertex,finFragment,{side:T.DoubleSide});
  // Dos mallas precalculadas, sin recompilar ni reasignar al cambiar de LOD.
  const fine=instanced(group,splitSheet(20,80),44,mat);
  const coarse=instanced(group,splitSheet(10,44),44,mat);
  return (v,detail)=>{
    fine.visible=detail>.42;
    coarse.visible=!fine.visible;
    (fine.visible?fine:coarse).geometry.userData.split(v.form>1.05);
    coarse.count=fine.count=Math.round(11+v.complexity*22+(22-11*v.complexity)*Math.max(0,v.addition-1));
  };
}

export function spores({group,u,work}) {
  const geo=new T.BufferGeometry(), rand=randomStream(work.seed);
  geo.setAttribute('position',new T.Float32BufferAttribute(Float32Array.from({length:work.budget.points*3},rand),3));
  const mat=shader(u,/* glsl */`
    varying float fade;
    void main(){
      float t=clockTime*.13;
      vec3 p=(position-.5)*vec3(21.,17.,17.);
      p.y=17.*(fract(position.y+t*.04)-.5);
      p.xy+=vec2(sin(t+p.z)+cos(p.y*.5+t*.4),sin(p.x+t*.5));
      p.xz=turn(.17*t+.46*cos(p.y*.55+t))*p.xz;
      vec4 pos=modelViewMatrix*vec4(p,1.);
      gl_Position=projectionMatrix*pos;
      gl_PointSize=clamp((22.+high*8.)/max(1.,-pos.z),1.,9.);
      fade=.14+.4*position.x*position.x;
    }`,`
    varying float fade;
    void main(){gl_FragColor=vec4(mix(body,paper,.54),fade*disc(gl_PointCoord-.5,.23,.24));}`,
    {transparent:true,depthWrite:false});
  const mesh=new T.Points(geo,mat);
  mesh.frustumCulled=false;
  group.add(mesh);
  return (v,detail)=>geo.setDrawRange(0,Math.ceil(work.budget.points*detail*v.complexity*(1.-.8*Math.abs(v.addition-1))));
}
