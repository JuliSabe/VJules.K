import * as T from 'three';
import { randomStream } from '../generative/Composition.js';
import { backdrop,shader } from './Library.js';
import { finishMaterial } from './FusionShader.js';

// Coordenadas planetarias compartidas por las dos superficies y sus sombras.
const frame=/* glsl */`
float tilt(){return .19+.055*form;}
vec3 localSpace(vec3 p){
  p.xy=turn(-.32)*p.xy;
  p.yz=turn(-tilt())*p.yz;
  return p;
}
vec3 sunRay(){return normalize(vec3(-1.,.46,.62-.32*form));}
float dust(float r){
  float gap=smoothstep(.025,.037,abs(r-1.83));
  float edge=smoothstep(1.26,1.47,r)*(1.-smoothstep(2.03,2.19,r));
  return edge*gap*(.5+.32*grain(vec2(42.*r,seed))+.18*grain(vec2(161.*r,seed)));
}`;
const vertex=frame+/* glsl */`
varying vec3 point;
void main(){
  point=position;
  point.yz=turn(tilt())*point.yz;
  point.xy=turn(.32)*point.xy;
  gl_Position=projectionMatrix*modelViewMatrix*vec4(point*(3.+.48*fxZoom),1.);
}`;

export function orbit({group,u,work}){
  backdrop(group,u,/* glsl */`
    void main(){
      vec2 p=coord+vec2(.006*clockTime,seed);
      float mist=strata(p*3.);
      float cloud=strata(p*7.+mist);
      float belt=exp(-5.*abs(coord.y-.34*coord.x+.26*mist-.12));
      vec3 sky=ink*.33+body*(.09+.29*mist*mist);
      sky+=mix(body,paper,.32)*belt*cloud*cloud*(.37+fxMist);
      gl_FragColor=vec4(sky,1.);
    }`);

  const sphere=shader(u,vertex,frame+finishMaterial+/* glsl */`
    varying vec3 point;
    void main(){
      vec3 n=normalize(point),p=localSpace(n),sun=sunRay();
      vec3 eye=normalize(cameraPosition-point*(3.+.48*fxZoom));
      float rim=1.-clamp(dot(n,eye),0.,1.);
      float day=smoothstep(-.12,.84,dot(n,sun));
      vec2 axis=turn(clockTime*.062+seed)*p.xz;
      vec2 q=vec2(axis.x+.42*axis.y,p.y);
      float billow=strata(q*vec2(5.,13.)+axis.y*1.4);
      float lat=p.y+(.06+.024*middle)*(billow-.5);
      float gas=strata(vec2(q.x*3.+billow,lat*39.));
      float band=.5+.5*sin(19.*lat+gas*2.3);
      float ice=smoothstep(.26,.78,.51*gas+.35*band+.23*billow);
      vec3 cloud=mix(body*.54,mix(fire,paper,.64),ice);
      cloud+=paper*pow(gas,4.)*(.65+.4*peak(accent,0.));
      vec3 light=localSpace(sun);
      float t=-p.y/light.y;
      float shadow=t>0.?dust(length(p.xz+t*light.xz)):0.;
      vec3 col=cloud*(.058+day*(.94+.24*low)*(1.-.89*shadow));
      col+=body*(.08+.14*rim);
      col=coat(col,.5+.48*q,lat*.45+gas*.18,n,.36+.54*day);
      // Luz de retorno de los anillos en el hemisferio nocturno.
      col+=(1.-day)*(.032+.095*ice)*mix(body,paper,.43)*exp(-1.4*abs(p.y));
      col+=mix(fire,paper,.56)*pow(rim,3.)*(.14+day+.27*peak(accent,2.)+.2*high);
      gl_FragColor=vec4(col,1.);
    }`);
  group.add(new T.Mesh(new T.SphereGeometry(1,128,80),sphere));

  const rings=new T.RingGeometry(1.26,2.19,256);
  rings.rotateX(Math.PI/2);
  const ring=shader(u,vertex,frame+/* glsl */`
    varying vec3 point;
    void main(){
      float r=length(point);
      float t=max(0.,dot(-point,sunRay()));
      float lit=smoothstep(.97,1.04,length(point+t*sunRay()));
      float fine=sin(510.*r)*(1.-smoothstep(.002,.009,fwidth(r)));
      float a=dust(r);
      vec3 col=mix(body,paper,.53*a+.32+.09*fine);
      col*=.09+lit*(.57+.19*peak(accent,1.)+.18*strike+.24*low);
      gl_FragColor=vec4(col,a*(.93+.07*fine));
    }`,{side:T.DoubleSide,transparent:true,depthWrite:false,forceSinglePass:true});
  group.add(new T.Mesh(rings,ring));

  const count=work.budget.points,rand=randomStream(work.seed);
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.BufferAttribute(Float32Array.from({length:count*3},()=>rand()),3));
  const stars=new T.Points(geo,shader(u,/* glsl */`
    varying float strength;
    uniform float size;
    void main(){
      float z=fract(position.z-clockTime*.032);
      vec2 p=(position.xy-.5)*3.2/vec2(aspect,1.)/(.28+z);
      strength=smoothstep(0.,.18,z)*(1.-smoothstep(.72,1.,z))*(.15+.77*position.z);
      gl_PointSize=clamp((1.4+high+strike*.36)*size/(.57+z),1.,4.);
      gl_Position=vec4(p,.99999,1.);
    }`,/* glsl */`
    varying float strength;
    void main(){
      float core=1.-smoothstep(.0,.5,length(gl_PointCoord-.5));
      gl_FragColor=vec4(paper,core*strength*.68);
    }`,{transparent:true,depthWrite:false,blending:T.AdditiveBlending}));
  stars.frustumCulled=false;
  stars.renderOrder=-1;
  group.add(stars);
  u.size={value:1};
  return (v,detail,state)=>{
    u.size.value=state.params.psize;
    geo.setDrawRange(0,Math.ceil(count*detail*v.complexity));
  };
}
