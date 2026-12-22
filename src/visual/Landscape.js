import * as T from 'three';
import { backdrop,instanced,shader } from './Library.js';
import { GLSL_NOISE_3D } from '../shaders/common.glsl.js';

export function horizon({group,u,work}) {
  const print=work.layers.includes('ridges');
  backdrop(group,u,/* glsl */`
  void main(){
    vec2 p=coord;
    float t=clockTime*.024;
    float drift=.06*sin(t+seed)+.055*(form-1.5);
    vec2 solar=p-vec2(.24+drift,.17+.044*cos(t)+.05*tide);
    float r=.097+.028*accent+.01*low;
    float disk=disc(solar,r,.0012);
    vec2 cloud=vec2(p.x*3.+t,p.y*11.+seed);
    float n=strata(cloud);
    float fiber=hash21(floor(p*vec2(1250.,900.)));
    ${print?`
    vec3 sky=mix(paper,mix(body,paper,.62),smoothstep(.0,.58,p.y));
    sky*=.9+.13*n+.06*fiber;
    float erosion=smoothstep(.25,.68,n)*smoothstep(.0,.24,-solar.y+.105);
    sky=mix(sky,fire*(.8+.24*fiber),disk*(1.-erosion*.66));
    sky=mix(sky,paper,.22*smoothstep(.55,.84,n));
    `:`
    vec3 sky=mix(fire*.67+paper*.24,mix(ink,body,.52),smoothstep(-.18,.55,p.y+.08*n));
    sky+=.13*body*(n-.4)+.26*fire*exp(-4.*length(solar));
    float rim=disc(solar,r+.005,.002)-disk;
    float eclipse=disc(solar+vec2(.075+.07*sin(t+seed),.023),r*.96,.002);
    sky=mix(sky,mix(paper*1.32,ink+.13*body,eclipse),disk);
    sky+=paper*(rim*.65+.08*exp(-52.*abs(length(solar)-r)));
    sky+=.032*fiber;
    ` }
    gl_FragColor=vec4(sky,1.);
  }`);
}

// Franjas con perfiles fractales muestreados en espacio 3D. Las distancias
// desiguales entre planos producen paralaje real durante los travellings.
export function ridges({group,u}) {
  const mat=shader(u,GLSL_NOISE_3D+/* glsl */`
    varying vec3 brush;
    void main(){
      float k=float(gl_InstanceID);
      float x=position.x*62.;
      vec3 domain=vec3(x*.115,k*3.7+seed,clockTime*.024);
      float h=.92*snoise3(domain)+.48*snoise3(domain*2.26)+.18*snoise3(domain*5.33);
      if(detail>.35) h+=.09*snoise3(domain*12.)+.05*snoise3(domain*27.);
      float center=sin(form*1.4)*4.;
      float edge=smoothstep(0.,7.,abs(x-center));
      float ridge=1.55-.82*k+(.74+form*.26+middle*.6)*h+edge*(1.+.6*form);
      float y=ridge-(1.-uv.y)*18.;
      brush=vec3(x,y,k);
      gl_Position=projectionMatrix*viewMatrix*vec4(x,y,-12.+k*2.25,1.);
    }`,/* glsl */`
    varying vec3 brush;
    void main(){
      float depth=brush.z/8.;
      vec2 p=brush.xy;
      float wash=grain(p*.76+brush.z);
      float scratch=grain(p*vec2(19.,1.8)+wash*2.);
      float textureInk=.22*wash+.085*scratch+.065*hash21(gl_FragCoord.xy);
      float fog=smoothstep(.0,4.,-p.y-brush.z*.62+wash);
      vec3 paint=mix(ink,body,.28+.5*wash);
      paint=mix(paint,paper,clamp(.66-.84*depth+textureInk+fog*.56,0.,.92));
      gl_FragColor=vec4(paint,1.);
    }`,{side:T.DoubleSide});
  instanced(group,new T.PlaneGeometry(1,1,720,1),9,mat);
}

export function flock({group,u,work}) {
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute([
    -.31,0,0,.55,0,0,.05,.69,.54, .05,.69,.54,.37,.43,.39,-.58,1.,1.,
    -.31,0,0,.05,-.69,-.54,.55,0,0, .05,-.69,-.54,-.58,-1.,-1.,.37,-.43,-.39
  ],3));
  const mat=shader(u,/* glsl */`
    void main(){
      vec3 p=position;
      float flap=sin(clockTime*(5.+fract(float(gl_InstanceID)*.37)*3.)+float(gl_InstanceID));
      p.y=p.y*.39+abs(p.z)*flap*.48;
      p.z*=.64;
      gl_Position=projectionMatrix*viewMatrix*instanceMatrix*vec4(p,1.);
    }`,`void main(){gl_FragColor=vec4(ink*.48,1.);}`,{side:T.DoubleSide});
  const mesh=instanced(group,geo,work.budget.agents,mat), obj=new T.Object3D();
  const small=work.layers.includes('arcades');
  return (v,detail)=>{
    const a=v.birds;
    const fullness=(1-Math.abs(v.addition-1))*.68+.32;
    mesh.count=Math.ceil(work.budget.agents*(.5+.5*detail));
    for(let i=0;i<mesh.count;i++) {
      const j=i*6;
      obj.position.set(a[j]*1.36,a[j+1]+(small?2:.4),a[j+2]+(small?1:2));
      obj.rotation.set(0,-Math.atan2(a[j+5],a[j+3]),Math.atan2(a[j+4],Math.hypot(a[j+3],a[j+5])),'YXZ');
      const size=Math.min(1,Math.max(0,12*(fullness*v.complexity-i/work.budget.agents)));
      obj.scale.setScalar(size*(small ? .13 : .24)*(.72+.22*Math.sin(3*i)));
      obj.updateMatrix();
      mesh.setMatrixAt(i,obj.matrix);
    }
    mesh.instanceMatrix.needsUpdate=true;
  };
}
