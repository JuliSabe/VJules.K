import { graphic } from './Surface.js';
import { finishMaterial } from './FusionShader.js';

// Dos planchas de impresión con líneas de fase continua. Se elimina la
// frecuencia portadora cuando su período se acerca al límite de la pantalla.
export { interference } from './FusionShader.js';
export const print=graphic(finishMaterial+/* glsl */`
vec2 plate(vec2 p,float t,float a,float side){
  p=turn(a)*p;
  p.x+=.17*side*sin(t*.5);
  p.y+=.037*sin(6.*p.x+t+side);
  float theta=atan(p.y,p.x);
  float radius=length(p*vec2(.66,1.));
  float width=.142+.082*sin(2.*theta+t*.67+side*.95);
  float fold=.065*sin(3.*theta+t+side*.8)+.025*sin(theta*5.-t);
  float d=radius-.295-fold;
  float feather=max(.001,fwidth(abs(d)-width)*.65);
  float edge=1.-smoothstep(width-feather,width+feather,abs(d));
  float phase=(d+.16*sin(theta+t*.45))*(30.+56.*cut)*(1.-.46*night)+side*t*.48;
  return vec2(edge,inkLine(phase,.24+.06*sin(theta*2.-t)));
}
void main(){
  vec2 p=(coord-.5+currentAt(coord))*vec2(aspect,1.)*(1.-fxZoom*.32);
  p*=max(1.,1.23/aspect);
  float t=clockTime*.37+seed*.12;
  float angle=.43+.22*sin(t*.54)+.09*form+.23*lens+.62*fxBalance;
  float shift=.13+.29*force+.095*middle+.13*releaseWave+.036*accent+.062*counter;
  float split=.14*sin(t*.36)+.018*low+.18*fxSwing-.12*fxBalance;
  vec2 a=plate(p+vec2(.13+split,.013),t,angle,1.);
  vec2 b=plate(p-vec2(.13+split,.013),t+.47,angle-shift,-1.);
  vec3 stock=vec3(.902,.879,.795);
  vec3 blue=vec3(.015,.12,.78);
  vec3 soot=vec3(.039,.038,.048);
  vec3 red=vec3(.998,.212,.042);
  vec2 center=vec2(.31*cos(t*.46)+.093*counter,.17*sin(t*.46));
  float radius=.148+.09*drive+.071*impact;
  float eclipse=disc(p-center,radius,.003);
  // El recorte invierte el registro: las líneas pasan detrás del disco
  // por un lado y vuelven al frente por el otro.
  vec2 local=turn(angle+.64*accent)*(p-center);
  float crossing=smoothstep(-.025,.025,local.y+.06*sin(local.x*14.+t));
  float rim=abs(length(local)-radius-.019-.042*releaseWave);
  float keyline=(1.-smoothstep(.002,.002+max(.001,fwidth(rim)),rim))*crossing;
  float overlap=a.x*b.x;
  float weave=mix(crossing,1.-crossing,peak(form,2.));
  vec3 c=mix(stock,red,eclipse);
  c*=mix(vec3(1.),blue,b.x*b.y);
  c*=mix(vec3(1.),soot,a.x*a.y);
  float seam=smoothstep(-.22,.22,p.x+.42*p.y-.19*sin(t));
  c=mix(c,mix(stock,blue,b.y),seam*b.x*(1.-eclipse));
  c=mix(c,red,eclipse*crossing*.92);
  c=mix(c,soot,keyline);
  c+=.058*film()+.032*(noiseAt(p*750.)-.5);
  vec3 plates=mix(ink,fire*.61,eclipse);
  plates=mix(plates,body*.9,b.x*b.y);
  plates=mix(plates,mix(vec3(.45,.49,.56),paper*.63,tint),a.x*a.y*.83);
  plates=mix(plates,mix(ink,body,b.y),overlap*weave*.77);
  plates=mix(plates,fire*(.62+.12*middle),eclipse*crossing*.88);
  plates=mix(plates,paper*.59,keyline);
  vec3 stockInk=mix(c,plates,night);
  float mask=max(max(a.x*a.y,b.x*b.y),eclipse*.62);
  vec3 pigment=coat(stockInk,coord,length(p-center),normalize(vec3(p,.5)),mask);
  gl_FragColor=vec4(veil(pigment,coord),1.);
}`);
