import { graphic } from './Surface.js';
import { finishMaterial } from './FusionShader.js';

// Sección del dique y su contracampo reflejado. El espesor de la boca,
// los contrafuertes y el visitante están en planos de paralaje distintos.
export const atmosphere=/* glsl */`
float haze(vec2 p,float pan,float t){
  float air=0.;
  int samples=detail>.8?16:detail>.4?9:4;
  for(int i=0;i<16;i++){
    if(i>=samples) break;
    float z=(float(i)+hash21(gl_FragCoord.xy))/float(samples);
    vec2 a=vec2(p.x+pan*z,p.y+.025*z)*(1.+1.7*z);
    float cloud=noiseAt(a*vec2(5.,17.)+vec2(2.*z-t*.12,z*14.));
    float ray=exp(-abs(a.x+.56*a.y-.24)*6.);
    air+=cloud*(.58+ray)*exp(-max(0.,a.y)*10.)/float(samples);
  }
  return air;
}`;
export const dam=graphic(atmosphere+finishMaterial+/* glsl */`
float slot(float x,float w){return 1.-smoothstep(w,w+.0012,abs(x));}
float concrete(vec2 p){
  float tile=hash21(floor(p*vec2(12.,6.)));
  float joints=slot(fract(p.x*12.)-.5,.0004)+slot(fract(p.y*6.)-.5,.0005);
  return .4+.38*noiseAt(p*vec2(480.,30.))+.34*fb(p*vec2(50.,7.))+
    .26*tile-.2*joints+.24*noiseAt(p*920.);
}
vec3 gate(vec2 p,float pan,float t,float door,float heat){
  vec2 q=p-vec2(pan,.252);
  float gap=abs(q.x);
  float r=.318;
  float dist=length(q);
  float phi=atan(q.y,q.x);
  vec2 clouds=vec2(p.x*3.-t*.055,p.y*5.);
  float storm=fb(clouds+fb(clouds*2.8));
  float sun=exp(-length(q*vec2(2.9,4.1)));
  vec3 hot=vec3(1.,.39,.085);
  vec3 sky=mix(vec3(.42,.04,.009),vec3(1.,.66,.32),storm);
  sky+=hot*(.19+heat)*sun;
  sky+=vec3(.37,.42,.38)*pow(sun,2.);
  sky*=.72+.4*storm;
  for(int i=0;i<4;i++){
    float j=float(i);
    float h=.026+(.13-j*.018)*fb(vec2(p.x*8.+71.*j+pan*j,.5+j*7.))-.012*j;
    sky=mix(sky,vec3(.40,.14,.06)*(1.-.24*j),1.-smoothstep(h,h+.001,p.y));
  }
  // Contrapeso elevado sobre el agua. La sombra y los surcos del intradós
  // cambian con la apertura y la posición lateral de la cámara.
  vec2 stone=q-vec2(pan*.52,.012+.053*door);
  float strataY=floor(stone.y*73.);
  float drift=hash21(vec2(strataY,seed));
  float expand=pow(.5+.5*cos(t*.69+seed),2.)*(.64-.52*night)+.32*releaseWave+.26*middle+.83*impact+.56*counter;
  stone.x-=expand*(drift-.5)*(.026+abs(stone.y)*.72);
  float radius=.102+.02*door;
  float slab=length(stone)-radius;
  float slit=abs(fract(stone.y*73.)-.5);
  vec3 ballast=vec3(.024,.022,.032)*concrete(stone);
  ballast+=hot*(.15+drift*.28)*exp(slab*63.)*smoothstep(-.06,.09,stone.x);
  ballast+=hot*.14*exp(-slab*slab*8600.);
  float split=smoothstep(.39,.5,slit)*expand*drift;
  sky=mix(sky,ballast,(1.-split)*(1.-smoothstep(0.,.0011,slab)));
  sky+=vec3(1.,.76,.32)*.44*exp(-abs(slab)*180.);
  float lip=length(q-vec2(pan*.4,-.022))-(r-.031);
  float rib=pow(.5+.5*cos(phi*176.),5.);
  float bounce=.16+.84*pow(max(0.,cos(phi-2.18)),2.);
  vec3 lining=hot*(.12+.86*bounce)*(.63+.37*rib)*concrete(q);
  lining+=hot*.8*slot(lip,.0016);
  sky=mix(sky,lining,smoothstep(0.,.001,lip));
  float vertical=gap-.012-door*.33;
  float wall=max(vertical,dist-r);
  float grainy=concrete(q);
  vec3 rock=vec3(.075,.101,.124)*grainy*(.68+p.y*.62);
  rock*=1.-.52*slot(dist-r-.021,.002);
  rock+=vec3(.13,.078,.037)*exp(-abs(wall)*22.)*grainy;
  rock+=hot*.56*slot(wall,.0011);
  vec3 c=mix(sky,rock,smoothstep(0.,.0013,wall));
  for(int i=0;i<4;i++){
    float j=float(i);
    float edge=abs(p.x-pan*(1.48+j*.52))-(.365+.11*j)-p.y*(.05+.024*j);
    float textureValue=concrete(p*vec2(2.,.7)+j);
    float front=smoothstep(.027+j*.01,.028+j*.01,edge);
    vec3 face=mix(vec3(.34,.136,.051)*(.6+heat),vec3(.044,.06,.074),front);
    face*=textureValue*exp(-.19*j);
    face+=vec3(.026,.045,.065)*front*textureValue;
    face+=hot*slot(edge,.001)*.6;
    c=mix(c,face,smoothstep(0.,.001,edge));
  }
  // Integración de bruma en capas entre el visitante y el dique.
  vec2 wallUV=vec2(.5+.41*p.x,.5+(p.y-.22)/(.55+abs(p.x-pan)));
  vec3 sideNormal=normalize(vec3(-sign(q.x)*.54,.16,.73));
  c=coat(c,wallUV,dist+.15*abs(q.x),sideNormal,smoothstep(-.004,.012,wall));
  float air=haze(p,pan,t)*(1.+fxMist*1.6);
  c+=vec3(1.,.64,.36)*air*(.53+heat)*1.52;
  c+=hot*(.11+.16*heat)*exp(-max(0.,wall)*10.)*exp(-gap*1.7);
  return c;
}
void main(){
  float t=clockTime;
  float pan=.071*sin(t*.23+seed)+.047*lens;
  // La compuerta retiene luz durante la subida. La liberación da tiempo
  // a la energía sostenida para hacerse cargo de la apertura.
  float door=clamp(-.14+.64*cut+.15*sin(t*.45)+.53*drive+.046*form+
    .31*releaseWave+.22*smoothstep(.58,.76,drive)+.15*impact-night*(.15*sin(t*.45)+.13),.11,1.);
  float heat=force*(.23+drive+.34*accent+.3*low);
  vec2 p=(coord-.5)*vec2(aspect,1.);
  p*=max(1.,1.24/aspect)*(.995+.063*cos(t*.24+seed)-.07*tide-.23*fxZoom);
  p+=currentAt(coord)*vec2(.36,.14);
  p.y+=.19;
  float water=max(0.,-p.y);
  vec2 rip=vec2(p.x*(6.+1./(water+.03)),2./(water+.064)+.42*t);
  float w=fb(rip+noiseAt(rip*4.)+counter*1.8);
  float spray=noiseAt(rip*vec2(5.,14.)+t*.48);
  vec2 uv=vec2(p.x,abs(p.y));
  uv+=vec2(.15*(w-.45),.51*(w-.5)+.10*(spray-.5))*water;
  vec3 c=gate(uv,pan,t,door,heat);
  if(p.y<0.) {
    c*=vec3(.61,.68,.72)*(.8+.32*spray);
    c+=vec3(.08,.094,.121)*(w+.1);
    c+=vec3(1.,.64,.32)*pow(w,7.)*2.;
  }
  float foot=-.077;
  float x=p.x+pan*1.65;
  float y=p.y-foot;
  float ramp=abs(x)-.048+min(0.,y)*.76;
  if(y<0. && ramp<0.) {
    float stairs=1.2/(.158-y);
    c=vec3(.022,.027,.039)*concrete(p);
    c+=vec3(.46,.24,.115)*pow(fract(stairs*3.7),9.)*(.45+w);
    c+=vec3(.61,.30,.13)*slot(ramp,.0016);
  }
  // Figura recortada a contraluz, con sombra sobre el primer escalón.
  float h=y<0.?-y:y;
  float visitor=max(abs(x)-.006+.036*h,abs(h-.023)-.0125);
  visitor=min(visitor,length(vec2(x,h-.038))-.0038);
  visitor=min(visitor,max(abs(abs(x)-.003)-.0018,abs(h-.007)-.007));
  visitor=min(visitor,max(abs(abs(x)-.007+.07*(h-.02))-.0015,abs(h-.027)-.007));
  c=mix(c,vec3(.012,.011,.015),1.-smoothstep(-.0007,.0007,visitor));
  c*=1.-.42*dot(coord-.5,coord-.5);
  // Luz rasante sobre las caras laterales. Mantener la silueta del visitante.
  vec3 dusk=nocturne(c*(1.-night*.26));
  dusk+=night*(.18*sqrt(max(c,vec3(0.)))+.055*vec3(.5,.68,1.))*
    smoothstep(.03,.39,abs(p.x-pan));
  gl_FragColor=vec4(dusk+.036*film(),1.);
}`);
