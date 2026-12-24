import { graphic } from './Surface.js';
import { finishMaterial } from './FusionShader.js';

// Distancia suave a dos cuencas. Cada nivel recibe la sombra del corte
// anterior según la normal local, sin texturas ni pases de profundidad.
export const relief=graphic(finishMaterial+/* glsl */`
void main(){
  float t=clockTime*.26+seed;
  vec2 p=turn(.38+.17*sin(t*.6)+.12*lens)*((coord-.5)*vec2(aspect,1.));
  p*=1.-.09*drive-.25*fxZoom;
  p+=currentAt(coord);
  float sep=.29+.12*peak(form,1.)+.075*counter+.07*sin(t);
  vec2 q=p;
  q.y+=.11*sin(p.x*5.+t)+.04*cos(9.*p.x-t*.44);
  q.x+=.08*cos(q.y*7.-t*.65);
  q+=force*.092*(vec2(fb(q*4.+t*.38),fb(q.yx*5.-t*.4))-.5);
  float k=.14+.21*peak(form,2.)+.13*releaseWave;
  float d=basin(q,sep,t,k,impact,counter);
  d+=.023*sin(21.*d-2.*t+q.y*6.)+.014*sin(18.*q.y+q.x*7.+t);
  float z=(d+.13)*(9.+7.*cut);
  vec2 grad=vec2(dFdx(z),dFdy(z));
  float light=dot(grad/max(length(grad),.0001),turn(.54*accent+.3*sin(t))*vec2(-.65,.76));
  float aa=clamp(fwidth(z),.001,.32);
  float level=floor(z), edge=fract(z);
  float h=clamp(level/8.,0.,1.);
  vec3 c=mix(vec3(.006,.026,.056),vec3(.034,.39,.39),smoothstep(.0,.46,h));
  c=mix(c,vec3(.95,.78,.48),smoothstep(.42,.67,h));
  c=mix(c,vec3(.68,.112,.045),smoothstep(.65,.94,h));
  c*=.91+.09*sin(level*2.39);
  float shadow=exp(-edge*(6.+3.*light));
  c*=1.-shadow*(.61-.27*light);
  c+=vec3(.84,.54,.27)*(.35+.32*light)*(1.-smoothstep(.01,.03+aa,1.-edge));
  float copper=inkLine(z,.045)*smoothstep(.38,.87,cos(level*2.4+.35));
  c=mix(c,vec3(1.,.48,.16)*(.82+.42*light+.23*high),copper);
  c*=.72+.28*smoothstep(.0,.65,1.-length(p));
  c*=1.-.22*night;
  vec3 cutPaper=coat(mix(c,nocturne(c),.56),coord,d,normalize(vec3(-grad*26.,1.)),.45+.55*h);
  gl_FragColor=vec4(veil(cutPaper,coord)+.037*film(),1.);
}`);
