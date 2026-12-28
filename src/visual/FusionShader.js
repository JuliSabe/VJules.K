// Las mismas entradas se pueden leer en el solver, en los vértices y en el
// material. No se encadenan capturas de pantalla ni se lee la GPU desde JS.
export const ports=/* glsl */`
uniform sampler2D fxDye,fxVelocity,fxB;
uniform float fxAmount,fxFlow,fxLines,fxRelief,fxErosion,fxMist,fxLight,fxZoom;
uniform float fxTime,fxHit,fxSide,fxPhrase,fxLink,fxBalance,fxSwing;
uniform float fxWeight[6];
vec2 currentAt(vec2 uv){
  if(fxFlow<.001)return vec2(0.);
  vec2 trail=texture2D(fxDye,uv).zw;
  return fxFlow*(trail*.86+texture2D(fxVelocity,uv).xy*.09);
}
`;
export function portUniforms(){
  const u={fxDye:{value:null},fxVelocity:{value:null},fxB:{value:null},
    fxWeight:{value:[1,0,0,0,0,0]}};
  for(const key of ['Amount','Flow','Lines','Relief','Erosion','Mist','Light','Zoom',
    'Time','Hit','Side','Phrase','Link','Balance','Swing'])u['fx'+key]={value:0};
  return u;
}
export const interference=/* glsl */`
float inkLine(float phase,float width){
  float f=max(fwidth(phase),.0001);
  float k=abs(fract(phase)-.5);
  float v=1.-smoothstep(width-f*.5,width+f*.5,k);
  return mix(v,width*2.,smoothstep(.24,.52,f));
}
`;
export const finishMaterial=interference+/* glsl */`
float basin(vec2 q,float sep,float t,float k,float hit,float side){
  vec2 a=q+vec2(sep,.07*cos(t)),b=q-vec2(sep,.09*sin(t));
  float r=length(a*vec2(.88,1.15))-.045*sin(t*.83)-.065*hit;
  float s=length(b*vec2(.98,1.23))+.048*sin(t*.83)-.05*side;
  return min(r,s)-pow(max(k-abs(r-s),0.),2.)/(4.*k);
}
vec3 veil(vec3 c,vec2 uv){
  float beam=exp(-abs(uv.x-.34+.27*uv.y+.12*sin(fxTime*.31))*5.);
  return c+fxMist*vec3(.18,.24,.31)*(.19+beam)*(.3+uv.y);
}
// uv pertenece a la superficie; h y n son altura y normal locales.
vec3 coat(vec3 src,vec2 uv,float h,vec3 n,float mask){
  if(fxAmount<.001)return src;
  vec2 p=uv+currentAt(uv);
  vec2 pigment=vec2(.5);
  if(fxFlow>.001||fxWeight[1]>.001||fxErosion>.001) pigment=texture2D(fxDye,uv).xy;
  float pool=pigment.x+.3*(pigment.y-.5);
  float z=h+.24*fxFlow*(pool-.5)+.06*fxSide;
  vec3 key=normalize(vec3(-.68+.4*sin(fxTime*.43),.71,.51+.34*fxPhrase));
  float lit=max(0.,dot(n,key));
  float y=dot(max(src,vec3(0.)),vec3(.26,.64,.10));
  float value=sqrt(clamp(y,0.,1.));
  float glint=pow(max(dot(n,normalize(key+vec3(.0,.0,1.))),0.),22.);
  float seam=exp(-abs(pool-.61)*43.);
  vec3 dye=mix(vec3(.005,.026,.048),vec3(.013,.42,.38),smoothstep(.18,.52,pool));
  dye=mix(dye,vec3(.88,.86,.68),smoothstep(.51,.76,pool));
  dye=mix(dye,vec3(.013,.052,.11),smoothstep(.76,.92,pool));
  dye+=seam*vec3(.98,.47,.105);
  float grazing=pow(1.-clamp(abs(n.z),0.,1.),3.);
  vec3 reflected=reflect(vec3(0.,0.,-1.),n);
  float strip=1.-smoothstep(.024,.19,abs(reflected.y+.28*reflected.x-.4));
  vec3 ivory=mix(vec3(.08,.14,.23),vec3(1.,.91,.76),value);
  ivory+=vec3(.73,.84,1.)*(.16*grazing+.32*glint);
  float brush=uv.y*1290.+sin(uv.x*21.+h*4.)*2.;
  float fiber=sin(brush)*(1.-smoothstep(.7,3.,fwidth(brush)));
  vec3 copper=vec3(.87,.27,.073)*(.14+lit)*(.96+.04*fiber)
    +vec3(1.,.66,.34)*(.65*glint+.42*strip+.18*grazing);
  vec3 paperStock=mix(vec3(.023,.094,.13),vec3(.92,.71,.43),smoothstep(.05,.67,value));
  paperStock*=.95+.05*fiber;
  vec3 glass=vec3(.015,.027,.069)+vec3(.33,.58,.73)*(grazing+.25*strip)+.73*glint;
  vec3 m=fxWeight[1]*dye+fxWeight[2]*ivory+fxWeight[3]*copper+fxWeight[4]*paperStock+fxWeight[5]*glass;
  vec3 c=src*fxWeight[0]+m*(.14+.64*value+.35*lit);
  if(fxLink>.001){
    vec3 other=texture2D(fxB,clamp(p+.057*n.xy,.001,.999)).rgb;
    c=mix(c,other*(.27+.83*value+.32*lit),fxLink);
  }
  float layer=14.*z+3.*p.y+.44*fxPhrase;
  if(fxRelief>.15)layer+=3.2*smoothstep(.15,.8,fxRelief)*
    basin(p-.5,.22+.09*fxSwing,fxTime*.35,.23,fxHit,fxSide);
  float edge=fract(layer);
  float aa=1.-smoothstep(.18,.49,fwidth(layer));
  float band=inkLine(layer+.48,.047);
  c*=1.-fxRelief*aa*(.68*exp(-edge*5.)+.12*cos(floor(layer)*2.4));
  c+=vec3(.91,.55,.21)*band*fxRelief*(.28+.54*lit);
  float phase=29.*(p.y+.31*p.x+.072*sin(8.*p.x+fxTime*.45)+.21*z);
  float line=inkLine(phase,.21+.045*fxSide);
  c=mix(c,mix(vec3(.006,.014,.028),vec3(.91,.85,.67)*(.24+value),line),fxLines*.78);
  c+=fxLight*(glint*vec3(.92,.71,.46)+.23*lit*c);
  float eat=smoothstep(.29,.64,pool+.14*fxHit);
  c=mix(c,vec3(.008,.015,.033)+seam*vec3(.54,.24,.08),fxErosion*eat);
  return mix(src,c,fxAmount*clamp(mask,0.,1.));
}
`;
