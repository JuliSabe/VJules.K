import * as T from 'three';
import { sheet } from './Surface.js';
import { finishMaterial } from './FusionShader.js';

export const fluidFields=/* glsl */`
uniform sampler2D fluid,pressure,dye;
uniform vec2 dx;
uniform float dt,fresh;
vec2 whirl(vec2 p,vec2 center,float width){
  vec2 v=p-center;
  return vec2(-v.y,v.x)*exp(-dot(v,v)/width);
}
`;
const common=fluidFields;
const flow=common+/* glsl */`
void main(){
  vec2 p=(coord-.5)*vec2(aspect,1.);
  float t=clockTime*.42+seed;
  vec2 v=texture2D(fluid,coord).xy;
  vec2 src=coord-v*dt;
  v=texture2D(fluid,src).xy*exp(-dt*.66);
  vec2 e=vec2(.34*sin(t*.92),.21*sin(t*1.4));
  vec2 j=whirl(p,e,.055)-whirl(p,-e,.059);
  j+=.82*whirl(p,vec2(-.38,.14*cos(t)),.084);
  j-=.93*whirl(p,vec2(.42,-.19*sin(t)),.08);
  j+=.5*whirl(p,vec2(.13*cos(1.8*t),.25),.022);
  float stir=noiseAt(p*11.+t*.3);
  j+=.087*vec2(stir-.5,noiseAt(p*13.-t*.28)-.5);
  j+=.043*vec2(noiseAt(p*35.+t),noiseAt(p*32.-t*1.3))-.0215;
  j+=whirl(p,vec2(.34*cos(t),0.),.11)*(impact*6.-counter*5.);
  // Un par de vórtices transporta la veta entre los dos brazos del delta.
  vec2 arm=turn(.58*form+.33*sin(t))*vec2(.24+.1*middle,.06);
  j+=(whirl(p,arm,.08)-whirl(p,-arm,.08))*(accent*2.6+peak(form,1.)*.8);
  v+=dt*j*(.56+force*1.7+low*1.8+releaseWave*2.)*mix(1.,.19+drive*1.75,night)/vec2(aspect,1.);
  v*=smoothstep(vec2(.0),vec2(.024),min(coord,1.-coord));
  gl_FragColor=vec4(clamp(v,vec2(-.49),vec2(.49)),0.,1.);
}`;
const divergence=common+/* glsl */`
void main(){
  vec2 x=vec2(dx.x,0.),y=vec2(0.,dx.y);
  float d=texture2D(fluid,coord+x).x-texture2D(fluid,coord-x).x+
    texture2D(fluid,coord+y).y-texture2D(fluid,coord-y).y;
  gl_FragColor=vec4(texture2D(pressure,coord).x*.85,d*.5,0.,1.);
}`;
const relax=common+/* glsl */`
void main(){
  vec2 x=vec2(dx.x,0.),y=vec2(0.,dx.y);
  float sum=texture2D(pressure,coord+x).x+texture2D(pressure,coord-x).x+
    texture2D(pressure,coord+y).x+texture2D(pressure,coord-y).x;
  float d=texture2D(pressure,coord).y;
  gl_FragColor=vec4((sum-d)*.25,d,0.,1.);
}`;
const project=common+/* glsl */`
void main(){
  vec2 x=vec2(dx.x,0.),y=vec2(0.,dx.y);
  vec2 grad=vec2(texture2D(pressure,coord+x).x-texture2D(pressure,coord-x).x,
    texture2D(pressure,coord+y).x-texture2D(pressure,coord-y).x);
  gl_FragColor=vec4(texture2D(fluid,coord).xy-.5*grad,0.,1.);
}`;
const advect=common+/* glsl */`
void main(){
  float t=.31*clockTime+seed;
  vec2 p=(coord-.5)*vec2(aspect,1.);
  vec2 v=texture2D(fluid,coord).xy;
  vec2 src=coord-dt*v;
  vec4 old=texture2D(dye,src);
  p=turn(.27*sin(t*.72)-.32)*p;
  vec2 q=p*2.53+vec2(t*.19,0.);
  float layer=fb(q+vec2(fb(q-t*.31),fb(q.yx+4.)));
  float plume=fb(q*1.7+layer*4.9);
  float stratum=p.y+.32*sin(4.*p.x+t)+.48*(layer-.5)+.18*(plume-.5);
  float pigment=.48+.34*sin(stratum*6.+.8*t)+.24*(plume-.5)+.07*layer;
  float inflow=exp(-abs(stratum)*14.)*(.8+middle+releaseWave);
  inflow+=counter*7.*exp(-abs(stratum-.16)*11.);
  float tracer=fb(q*5.+plume*3.+stratum*2.);
  vec2 blend=1.-exp(-dt*(vec2(.32,1.3)+inflow));
  // Coordenadas de origen transportadas con la tinta. La relajación limita
  // el estiramiento para que las líneas recuperen su forma al bajar el grave.
  vec2 trail=(old.zw-dt*v)*exp(-dt*1.46)*(1.-fresh);
  gl_FragColor=vec4(mix(old.xy,vec2(pigment,tracer),max(vec2(fresh),blend)),trail);
}`;
const surface=common+finishMaterial+/* glsl */`
void main(){
  vec2 p=(coord-.5)*vec2(aspect,1.);
  vec2 uv=(coord-.5)*(.89+.05*lens-.29*fxZoom)+.5+currentAt(coord)*.33;
  uv+=.026*impact*normalize(p+vec2(.00001,0.))*sin(length(p)*18.-impact*3.);
  vec2 inkFlow=texture2D(dye,uv).xy;
  float lace=fb(p*23.+inkFlow*9.+clockTime*.09)-.5;
  float x=inkFlow.x+.22*(inkFlow.y-.5)+.046*lace;
  float band=(x-.5)*1.42+.56+.28*(cut-.5);
  float patina=smoothstep(.12,.52,band);
  vec3 c=mix(vec3(.009,.028,.065),body*.68,patina);
  // En la fase de repliegue una segunda veta hace legibles las corrientes
  // de baja densidad aunque la tinta clara haya salido de cuadro.
  float foam=exp(-abs(band-.214)*23.);
  c+=vec3(.21,.46,.41)*foam;
  c+=vec3(.022,.066,.09)*(1.-patina);
  c=mix(c,vec3(.14,.52,.5),smoothstep(.46,.58,band));
  c=mix(c,vec3(.87,.86,.71),smoothstep(.55,.76,band));
  c=mix(c,vec3(.027,.064,.119),smoothstep(.79,.945,band));
  float veins=sin(237.*band+2.*sin(46.*x));
  float grainy=noiseAt(p*710.);
  float slope=fwidth(band);
  float line=smoothstep(.84,1.,veins)*(1.-smoothstep(.002,.014,slope));
  float metal=max(1.-smoothstep(.004,.024,abs(band-.69)),
    .74*(1.-smoothstep(.001,.009,abs(band-.196))));
  // Relieve de la tinta: la luz rasante viaja con la frase, no con cada golpe.
  vec2 grad=vec2(dFdx(x),dFdy(x))/max(fwidth(coord.y),.0001);
  vec3 normal=normalize(vec3(-grad*.29,1.));
  vec2 sun=turn(.72*accent+.38*sin(clockTime*.23))*vec2(-.63,.58);
  float glint=pow(max(0.,dot(normal,normalize(vec3(sun,1.2)))),16.);
  float shine=clamp(.52+.5*dot(normal.xy,sun),.1,1.);
  c*=.63+.55*shine-.16*line;
  c=mix(c,vec3(1.,.64,.23)*(.53+shine*.57+grainy*.33),
    max(metal,.64*line*smoothstep(.05,.25,abs(x-.36))));
  c+=vec3(.82,.8,.64)*min(.5,slope*7.);
  c+=vec3(1.,.77,.48)*glint*(.13+.32*metallic+.21*high)*(.28+foam+metal);
  c*=1.-.5*dot(coord-.5,coord-.5);
  c*=1.-night*(.31-.28*metallic*metal);
  vec3 strataLight=body*(.23+.52*foam+.32*smoothstep(.31,.7,inkFlow.y));
  vec3 base=nocturne(c)+night*(strataLight+metal*fire*(.25+impact));
  gl_FragColor=vec4(veil(coat(base,uv,band,normal,.18+.82*patina),coord)+.038*film(),1.);
}`;

export function pigment({u,scene,quality}) {
  scene.add(sheet(u,surface));
  return fluidSimulation(u,quality);
}

// Otros materiales pueden muestrear u.fluid y u.dye tras update().
export function fluidSimulation(u,quality,forces=flow,transport=advect) {
  const grid=[96,160,240][quality],size=[432,720,1080][quality];
  const pair=(format=T.RGFormat)=>[0,1].map(()=>new T.WebGLRenderTarget(1,1,{type:T.HalfFloatType,
    format,depthBuffer:false}));
  const targets={fluid:pair(),pressure:pair(),dye:pair(T.RGBAFormat)};
  const passes=[forces,divergence,relax,project,transport].map(f=>sheet(u,f));
  for(const [key,value] of Object.entries(targets)) u[key]={value:value[0].texture};
  Object.assign(u,{dx:{value:new T.Vector2()},dt:{value:0},fresh:{value:1}});
  const cam=new T.Camera();
  function step(renderer,i,key) {
    const buffers=targets[key];
    renderer.setRenderTarget(buffers[1]);
    renderer.render(passes[i],cam);
    buffers.reverse();
    u[key].value=buffers[0].texture;
  }
  let aspect;
  return {
    update(r,dt) {
      if(aspect!==u.aspect.value) {
        aspect=u.aspect.value;
        for(const [key,list] of Object.entries(targets)) for(const rt of list) {
          const h=key==='dye'?size:grid;
          rt.setSize(Math.min(2560,Math.round(h*aspect)),h);
          r.setRenderTarget(rt);
          r.clear();
        }
        u.dx.value.set(1/targets.fluid[0].width,1/grid);
        u.fresh.value=1;
      }
      u.dt.value=Math.min(.041,dt);
      if(!dt&&!u.fresh.value) return;
      step(r,0,'fluid');
      step(r,1,'pressure');
      for(let i=0;i<[4,8,14][quality];i++) step(r,2,'pressure');
      step(r,3,'fluid');
      step(r,4,'dye');
      u.fresh.value=0;
    },
    dispose(){
      for(const rt of Object.values(targets).flat()) rt.dispose();
      for(const p of passes) { p.geometry.dispose(); p.material.dispose(); }
    }
  };
}
