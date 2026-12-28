import * as T from 'three';
import { ports,portUniforms } from './FusionShader.js';

// Interfaz común de las capas. Intensidades en espacio lineal antes del pase final.
const shared=ports+/* glsl */`
uniform vec3 ink,body,fire,paper;
uniform float clockTime,aspect,detail,seed,form,accent,drive,strike,low,middle,high,tide,lightness;
uniform float wave[32];
uniform float night,impact,counter,lens,tint,metallic;
vec3 nocturne(vec3 c){
  float y=dot(max(c,vec3(0.)),vec3(.26,.63,.11));
  vec3 graded=mix(ink,body,smoothstep(.015,.48,y))*.55+
    mix(fire,paper,smoothstep(.55,1.,y))*smoothstep(.23,1.,y);
  return mix(c,mix(pow(max(c,vec3(0.)),vec3(1.48)),graded,tint),night);
}
const float TAU=6.283185307;
mat2 turn(float a){float c=cos(a),s=sin(a);return mat2(c,s,-s,c);}
float hash21(vec2 p){
  vec3 p3=fract(p.xyx*.1031);
  p3+=dot(p3,p3.yzx+33.33);
  return fract((p3.x+p3.y)*p3.z);
}
float grain(vec2 p){
  vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f);
  return mix(mix(hash21(i),hash21(i+vec2(1,0)),f.x),
             mix(hash21(i+vec2(0,1)),hash21(i+1.),f.x),f.y);
}
float strata(vec2 p){
  float a=.54*grain(p); p=turn(.43)*p*2.09;
  a+=.26*grain(p); p=turn(.43)*p*2.09;
  a+=.13*grain(p);
  if(detail>.35) a+=.07*grain(p*2.17);
  return a;
}
float disc(vec2 p,float r,float feather){return 1.-smoothstep(-feather,feather,length(p)-r);}
float peak(float x,float c){return max(0.,1.-abs(x-c));}
`;

export function uniforms() {
  const values={ink:new T.Color(),body:new T.Color(),fire:new T.Color(),paper:new T.Color(),
    clockTime:0,aspect:1,detail:1,seed:0,form:0,accent:0,drive:0,strike:0,low:0,middle:0,high:0,
    night:0,impact:0,counter:0,lens:0,tint:0,metallic:0,
    tide:0,lightness:0,wave:new Float32Array(32)};
  return {...portUniforms(),...Object.fromEntries(Object.entries(values).map(([k,value])=>[k,{value}]))};
}

const hsl={};
const roles=['ink','body','fire','paper'];
const luminance=[.015,.21,.46,.86];
export function harmonize(u,colors,v) {
  colors[1].getHSL(hsl);
  const key=hsl.h+.054*v.light+.025*v.tide;
  for(let i=0;i<4;i++) {
    const c=u[roles[i]].value;
    colors[i].getHSL(hsl);
    // Mantener legibilidad de siluetas incluso al cambiar a una paleta ajena.
    const l=.72*luminance[i]+.28*hsl.l;
    const harmony=(i===1?-1:i===2?1:0)*.035*Math.sin(v.form*1.7+v.light);
    const hue=v.harmony===1?key+(i-1)*.072+harmony:
      v.harmony===2?key+(i>=2 ? .5 : 0)+harmony:hsl.h+.054*v.light+.025*v.tide+harmony;
    c.setHSL(hue,v.harmony===3?0:Math.min(1,hsl.s*(.87+.28*v.drive)),
      Math.min(1,Math.max(.003,l**v.pigment)));
  }
}

export function shader(u,vertex,fragment,options={}) {
  return new T.ShaderMaterial({uniforms:u,vertexShader:shared+vertex,fragmentShader:shared+fragment,...options});
}

export function instanced(group,geometry,count,material) {
  const mesh=new T.InstancedMesh(geometry,material,count);
  mesh.frustumCulled=false;
  mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
  group.add(mesh);
  return mesh;
}

export function backdrop(group,u,fragment) {
  const mat=shader(u,`varying vec2 coord;
    void main(){coord=(uv-.5)*vec2(aspect,1.); gl_Position=vec4(position.xy,1.,1.);}`,
    `varying vec2 coord;`+fragment,{depthTest:false,depthWrite:false});
  const mesh=new T.Mesh(new T.PlaneGeometry(2,2),mat);
  mesh.frustumCulled=false;
  mesh.renderOrder=-100;
  group.add(mesh);
}

export function frameCamera(camera,work,v) {
  const a=work.shots[v.previous], b=work.shots[v.shot], base=work.shots[0];
  const sample=i=>base[i]+v.travel*(a[i]+(b[i]-a[i])*v.pan-base[i]);
  const travel=v.travel, push=travel*(v.dolly??0);
  const arc=a===b?0:Math.sin(v.pan*Math.PI)*travel;
  const radius=sample(2)*Math.max(1,1.23/camera.aspect);
  const yaw=sample(0)+arc*sample(6)/radius;
  const pitch=sample(1)+.025*arc-.018*push;
  const r=radius*(1-.104*push-.046*arc);
  const x=sample(4), y=sample(5)+.012*radius*push;
  camera.position.set(x+Math.sin(yaw)*r*Math.cos(pitch),y+r*Math.sin(pitch),r*Math.cos(yaw)*Math.cos(pitch));
  camera.lookAt(x,y,0);
  // Compensar parte del avance con la focal: cambia el fondo sin perder el sujeto.
  camera.fov=sample(3)+2.1*push+1.3*arc;
  camera.updateProjectionMatrix();
}
