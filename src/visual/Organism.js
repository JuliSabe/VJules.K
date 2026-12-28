import * as T from 'three';
import { backdrop,shader,instanced } from './Library.js';
import { randomStream } from '../generative/Composition.js';
import { finishMaterial } from './FusionShader.js';

export function abyss({group,u}) {
  backdrop(group,u,/* glsl */`
    void main(){
      vec2 p=coord;
      float t=clockTime*.029;
      float rays=strata(vec2((p.x+.3)/(1.36-p.y)*7.+t,p.y*.48-t));
      float lum=exp(-2.8*length(p-vec2(-.27,.58)));
      float veil=disc(p-vec2(.05,-.08),.29,.34);
      float shaft=exp(-3.7*abs(p.x-.47*p.y+.28));
      vec3 water=ink*1.52+body*(lum*(rays*.38+.21)+veil*.15);
      water+=mix(body,paper,.48)*(.036+.23*shaft*(.35+rays)*(.62+p.y));
      water+=fire*.058*exp(-3.6*length(p-vec2(.45,-.23)));
      gl_FragColor=vec4(water+fxMist*vec3(.12,.19,.28)*lum*(.3+rays),1.);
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

const petalVertex=/* glsl */`
varying vec3 world,st;
void main(){
  float j=float(gl_InstanceID);
  float t=clockTime*.31;
  float v=uv.y,w=uv.x*2.-1.,u=(j+.5)/36.;
  float phi=j*2.399963+seed+.19*t+.13*sin(t*.6);
  float pulse=clamp(wave[gl_InstanceID%32],-.7,.7);
  float open=.64+.17*peak(form,2.)-.14*peak(form,0.)+.15*low+.08*middle;
  float roll=smoothstep(.66,1.,v);
  float scallop=sin(6.*w+phi)+.35*sin(14.*w+phi+t);
  float a=phi+w*(1.66-1.03*u)*(.63+.37*v)+.73*v;
  float span=.08+4.92*pow(u,1.16)*(.4+.72*open+.05*cos(phi*4.));
  float r=span*(.09+.91*v+.16*sin(3.14*v)-.17*w*w*v);
  r+=v*(.11+.25*u)*w+roll*u*(.22*scallop+.21*pulse);
  float z=-1.55+v*(3.18-1.54*u*u)+sin(v*3.14)*u*(1.8*open-.34);
  z+=v*(.25*w-.74*w*w*w*w+.12*cos(phi*3.+t));
  z+=roll*u*(.11*scallop-.48*open+.28*pulse+.12*strike);
  vec3 p=vec3(turn(a)*vec2(r,0.),z);
  vec2 drift=currentAt(.5+p.xy*.085);
  p.xy+=drift*v*2.9;
  p.z+=v*(drift.y*2.+fxRelief*.25*sin(21.*z));
  p*=1.+.32*fxZoom;
  p.yz=turn(.17*sin(.51*t)+.14*peak(form,3.))*p.yz;
  world=p;
  st=vec3(w,v,u);
  gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
}`;

const petalFragment=finishMaterial+/* glsl */`
varying vec3 world,st;
void main(){
  vec3 view=normalize(cameraPosition-world);
  vec3 n=normalize(cross(dFdx(world),dFdy(world)));
  float facing=abs(dot(n,view));
  float rim=pow(max(0.,1.-facing),2.);
  vec3 l=normalize(vec3(-.85,.75,.38+.55*lightness));
  float diffuse=.2+.88*max(0.,dot(n,l));
  float lip=exp(-abs(1.-st.y)*23.);
  float silk=grain(vec2(st.x*135.+sin(st.y*5.+st.x*8.),st.y*9.));
  float exposure=smoothstep(.28,1.,st.y);
  vec3 col=mix(body*.65,fire,.61*exposure+.26*lip);
  col*=(.12+diffuse)*(.34+.83*exposure)*(.88+.19*silk);
  // Luz transmitida por los bordes y venas que nacen en la base del pétalo.
  float thin=smoothstep(.56,1.,st.y)*(.54+.46*abs(st.x));
  float through=pow(max(0.,dot(-n,l)),2.)*thin;
  float vein=st.x*42.+sin(5.*st.y+st.x*6.)+2.1*st.y;
  float rib=pow(.5+.5*cos(vein),9.)*(1.-smoothstep(.8,3.,fwidth(vein)));
  col+=mix(fire,paper,.33)*(.59*through+.065*thin)*(.82+.18*silk);
  col*=1.-.17*rib*exposure;
  col+=mix(paper,body,.32)*.15*rim*thin;
  col+=paper*.09*pow(max(dot(n,normalize(l+view)),0.),18.)*exposure;
  col+=mix(fire,paper,.31)*(rim*.37+lip*(.13+.07*accent+.16*high))*exposure;
  col*=.46+.62*smoothstep(-.85,.73,world.z);
  vec2 petalUV=.5+world.xy*.082+.045*vec2(st.x,st.y);
  vec3 skin=coat(col,petalUV,.67*st.y+.14*world.z+.09*st.x,n,1.);
  skin*=mix(1.,.31+.89*exposure,fxAmount);
  skin+=fxAmount*fxWeight[1]*exposure*(.055+.17*diffuse)*vec3(.28,.82,.79);
  gl_FragColor=vec4(skin+fxAmount*lip*.13*paper,1.);
}`;

export function membranes({group,u}) {
  const mat=shader(u,petalVertex,petalFragment,{side:T.DoubleSide});
  // Dos mallas precalculadas, sin recompilar ni reasignar al cambiar de LOD.
  const fine=instanced(group,new T.PlaneGeometry(1,1,48,24),36,mat);
  const coarse=instanced(group,new T.PlaneGeometry(1,1,24,14),36,mat);
  return (v,detail)=>{
    fine.visible=detail>.42;
    coarse.visible=!fine.visible;
    coarse.count=fine.count=Math.round(31+v.complexity*5);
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
      p.xy+=7.*currentAt(.5+p.xy*.052);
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
