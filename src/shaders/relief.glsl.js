const reliefMaps = /* glsl */ `
  uniform sampler2D depthMap, alphaMaskTex;
  uniform float displacement, photo;
  uniform vec2 texel, figureSize;
  float alphaAt(vec2 uv) {
    float a=texture2D(alphaMaskTex,uv).r;
    return photo>.5 ? a : smoothstep(.15,.26,a);
  }
  // Promedio ponderado: las muestras exteriores no aportan ni gris ni peso.
  vec2 tapDepth(vec2 uv) {
    float a=alphaAt(uv);
    return vec2(texture2D(depthMap,uv).r*a,a);
  }
  float reliefDepth(vec2 uv, float alphaMask) {
    if(photo<.5) return texture2D(depthMap,uv).r-.46;
    vec2 x=vec2(texel.x,0.), y=vec2(0.,texel.y);
    vec2 sum=4.*tapDepth(uv)+tapDepth(uv+x)+tapDepth(uv-x)+tapDepth(uv+y)+tapDepth(uv-y);
    float h=sum.x/max(sum.y,.0001);
    float top=max(0.,h-.6);
    return (min(h,.6)+top/(1.+3.5*top)-.52)*alphaMask;
  }
`;

export const reliefVertex = /* glsl */ `
  ${reliefMaps}
  varying vec2 tex;
  varying vec3 viewPos, surface, smoothNormal;
  void main() {
    tex=uv;
    vec3 p=position;
    #ifdef SOLID
      p.z*=.6+.5*displacement;
      smoothNormal=normalMatrix*vec3(normal.xy,normal.z/(.6+.5*displacement));
    #else
      p.xy=(uv-.5)*figureSize;
      p.z=reliefDepth(uv,alphaAt(uv))*displacement;
      smoothNormal=vec3(0.,0.,1.);
    #endif
    surface=p;
    viewPos=(modelViewMatrix*vec4(p,1.)).xyz;
    gl_Position=projectionMatrix*vec4(viewPos,1.);
  }
`;

const reliefNoise = /* glsl */ `
  vec2 hash(vec2 p) {
    vec3 q=fract(p.xyx*vec3(.1031,.103,.0973));
    q+=dot(q,q.yzx+33.33);
    return fract((q.xx+q.yz)*q.zy);
  }
  float noise(vec2 p) {
    vec2 i=floor(p), f=fract(p);
    f=f*f*(3.-2.*f);
    return mix(mix(hash(i).x,hash(i+vec2(1,0)).x,f.x),
               mix(hash(i+vec2(0,1)).x,hash(i+1.).x,f.x),f.y);
  }
  float fbm(vec2 p) {
    mat2 m=mat2(1.65,1.21,-1.21,1.65);
    return .56*noise(p)+.29*noise(m*p)+.15*noise(m*m*p);
  }
`;

export const reliefFragment = /* glsl */ `
  ${reliefNoise}
  ${reliefMaps}
  uniform sampler2D portrait;
  uniform mat3 normalMatrix;
  uniform vec2 portraitTexel;
  uniform vec3 lightDir, stoneDark, stoneLight, rimColor, accent;
  uniform float detailBump, rim, gold, glint, clockTime, scan, scanPhase, power, atmosphere;
  varying vec2 tex;
  varying vec3 viewPos, surface, smoothNormal;
  float cracks(vec2 p) {
    vec2 q=p*4.7+vec2(fbm(p*7.),noise(p*13.))*.44;
    vec2 cell=floor(q), f=fract(q);
    float first=9., second=9.;
    for(int y=-1;y<=1;y++) for(int x=-1;x<=1;x++){
      vec2 id=vec2(float(x),float(y));
      vec2 d=id+.12+.76*hash(cell+id)-f;
      float r=dot(d,d);
      second=min(second,max(first,r));
      first=min(first,r);
    }
    float gap=sqrt(second)-sqrt(first);
    float width=max(.006,length(fwidth(p))*2.);
    return (1.-smoothstep(.002,width+.007,gap))*smoothstep(.33,.69,noise(p*3.7));
  }
  float luminanceAt(vec2 uv) {
    return dot(texture2D(portrait,uv).rgb,vec3(.299,.587,.114));
  }
  float detailAt(vec2 uv, float center) {
    return (luminanceAt(uv)-center)*alphaAt(uv);
  }
  void main(){
    vec3 n;
    float alphaMask=1., fadeBottom=1., tone=.78, silhouette=0., depth=surface.z;
    vec2 coord=surface.xy;
    #ifdef SOLID
      n=normalize(smoothNormal);
      coord+=surface.z*vec2(.33,.16);
    #else
      alphaMask=alphaAt(tex);
      if(alphaMask<.02) discard;
      fadeBottom=smoothstep(0.,photo>.5 ? .048 : .171,tex.y);
      if(fadeBottom<.002) discard;
      depth=reliefDepth(tex,alphaMask);
      // Derivar la altura ya filtrada en las dos direcciones del plano.
      vec2 sx=dFdx(coord), sy=dFdy(coord);
      vec2 slope=vec2(sy.y,-sy.x)*dFdx(depth)+vec2(-sx.y,sx.x)*dFdy(depth);
      slope/=max(1.e-10,sx.x*sy.y-sx.y*sy.x);
      vec2 detail=vec2(0.);
      tone=.79;
      if(photo>.5) {
        vec2 dx=vec2(portraitTexel.x,0.), dy=vec2(0.,portraitTexel.y);
        tone=luminanceAt(tex);
        detail=vec2(detailAt(tex+dx,tone)-detailAt(tex-dx,tone),
                    detailAt(tex+dy,tone)-detailAt(tex-dy,tone))*detailBump*alphaMask;
        vec2 edge=max(2.*portraitTexel,fwidth(tex)*1.3);
        vec2 x=vec2(edge.x,0.), y=vec2(0.,edge.y);
        silhouette=1.-min(min(alphaAt(tex+x),alphaAt(tex-x)),min(alphaAt(tex+y),alphaAt(tex-y)));
      }
      n=normalize(normalMatrix*vec3(-(slope*displacement+detail),1.));
    #endif
    float clay=fbm(coord*159.)-.5;
    float grain=noise(coord*435.)-.5;
    float diffuse=smoothstep(-.105,.91,dot(n,lightDir)+clay*.09);
    vec3 view=normalize(-viewPos);
    float fresnel=pow(1.-clamp(dot(n,view),0.,1.),2.85);
    float contour=alphaMask*(1.47*fresnel+.65*silhouette)*(.71-.26*dot(n.xy,lightDir.xy));
    vec3 stone=mix(stoneDark*.71,stoneLight,.065+.935*diffuse);
    vec3 color=stone*(.23+1.24*tone+clay*.085+grain*.055);
    color*=max(.53,1.+(power-1.)*(diffuse-.24));
    color+=rimColor*rim*contour;
    // El barrido empieza y termina fuera de la malla; las isolíneas siguen el relieve.
    float wave=fract(scanPhase)*4.6-2.3;
    float offset=surface.y+.27*depth-wave;
    float field=depth*26.+surface.y*3.;
    float width=max(.023,fwidth(field)*.53);
    float isoline=(1.-smoothstep(.0,width,abs(fract(field+.5)-.5)))
      *(1.-smoothstep(.24,.58,width));
    float band=exp(-offset*offset*15.);
    color+=accent*scan*band*alphaMask*(.027+.36*isoline+.14*fresnel);
    float vapor=exp(-pow(abs(surface.y+1.13)*5.,2.));
    color+=accent*atmosphere*vapor*(.034+.12*fbm(coord*4.-clockTime*.05));
    if(gold>.001){
      float vein=cracks(coord+vec2(.16,-.09)*depth)*alphaMask;
      color+=vec3(.7913,.4793,.1441)*vein*gold*(1.+glint*noise(coord*31.));
    }
    gl_FragColor=vec4(color*power,alphaMask*fadeBottom);
  }
`;

export const mistVertex = /* glsl */ `
  varying vec2 plane;
  uniform float aspect, haloY, photo;
  void main(){
    plane=position.xy*vec2(aspect,1.);
    vec4 head=projectionMatrix*modelViewMatrix*vec4(0.,haloY,0.,1.);
    plane-=photo*head.xy/head.w*vec2(aspect,1.);
    gl_Position=vec4(position.xy,.999,1.);
  }
`;

export const mistFragment = /* glsl */ `
  ${reliefNoise}
  varying vec2 plane;
  uniform vec3 aura, accent;
  uniform float clockTime, mistTime, atmosphere, pulse, burst, power, framing, photo;
  void main(){
    vec2 p=plane*framing*mix(1.,1.9,photo)-vec2(0.,.115*(1.-photo));
    float r=length(p);
    vec2 dir=p/max(.001,r);
    float t=mistTime;
    vec2 drift=vec2(t*.43,-t);
    float w=fbm(p*1.72+drift);
    float fog=fbm(p*3.2+vec2(w,-w)*1.8+drift);
    float shafts=fbm(dir*7.7+vec2(.28*t,w*.53));
    float beam=pow(smoothstep(.28,.87,shafts),2.)*(.38+.62*fog);
    float penumbra=exp(-abs(r-.55)*3.7);
    float falloff=exp(-r*r*1.21);
    vec3 col=aura*(.24+fog*.82)*falloff;
    col+=accent*(.13*penumbra*(.3+fog)+beam*.25*exp(-1.4*abs(r-.56)));
    float bank=exp(-abs(p.y+.85+.13*(w-.5))*6.-abs(p.x)*1.37);
    col+=mix(aura,accent,.53)*bank*fog*.42;
    gl_FragColor=vec4(col*atmosphere*power*(.85+.52*pulse+.22*burst),1.);
  }
`;

export const orbitVertex = /* glsl */ `
  varying vec2 circle;
  uniform float haloY, photo;
  void main(){
    circle=position.xy;
    vec4 point=modelViewMatrix*vec4(position,1.);
    if(photo>.5) {
      vec4 head=viewMatrix*vec4(0.,haloY,0.,1.);
      vec4 center=modelViewMatrix*vec4(0.,0.,0.,1.);
      point.xy+=head.xy*(center.z/head.z)-center.xy;
    }
    gl_Position=projectionMatrix*point;
  }
`;

export const orbitFragment = /* glsl */ `
  varying vec2 circle;
  uniform vec3 accent;
  uniform float indexRing, halo, pulse, burst, power;
  void main(){
    float r=length(circle), a=atan(circle.y,circle.x);
    float d=abs(r-1.);
    float px=max(.0004,fwidth(r));
    float mainRing=1.-step(.5,indexRing);
    float core=1.-smoothstep(.0,px+.0009*mainRing,d);
    float arc=smoothstep(-.56,-.21,cos(a*(indexRing+2.)+indexRing));
    float eclipse=pow(.5+.5*cos(a*2.+.84),5.);
    float strength=mix(arc*.32,.46+eclipse*.88,mainRing);
    float light=strength*(core+.15*exp(-62.*d)+.24*exp(-280.*d));
    if(indexRing<.5){
      float theta=a*15.278875;
      float tick=abs(fract(theta+.5)-.5);
      float major=step(.96,cos(a*12.));
      light+=.47*(1.-smoothstep(.0,.016+px*15.,tick))
        *smoothstep(1.011,1.016,r)*(1.-smoothstep(1.022+major*.021,1.027+major*.021,r));
      float node=length(vec2(r-1.,sin(a*6.)/6.));
      light+=1.62*exp(-node*184.)+.18*exp(-node*35.);
      light*=.84+.46*pulse+.14*burst;
    }
    gl_FragColor=vec4(accent*halo*power*light,1.);
  }
`;

export const dustVertex = /* glsl */ `
  uniform float clockTime, flow, particles, sizePx, glint, pulse, swirl, burst, breath;
  ${reliefMaps}
  varying float opacity, softness;
  void main(){
    vec3 seed=position;
    float life=fract(seed.y+flow*(.022+.036*seed.x));
    float z=mix(-2.65,1.55,seed.z);
    vec3 p=vec3((seed.x-.5)*9.,life*5.6-2.8,z);
    if(gl_VertexID<288){
      // Buscar el contorno del retrato, incluso donde el fondo de profundidad es claro.
      float side=step(.5,seed.x)*2.-1.;
      float v=gl_VertexID<144 ? .035+.14*seed.z : .64+.26*seed.z;
      float lo=0., hi=.5;
      for(int i=0;i<6;i++){
        float m=(lo+hi)*.5;
        if(alphaAt(vec2(.5+side*m,v))>.5) lo=m; else hi=m;
      }
      vec2 uvEdge=vec2(.5+side*lo,v);
      p=vec3((uvEdge-.5)*figureSize,reliefDepth(uvEdge,alphaAt(uvEdge))*displacement)*breath;
      p+=vec3(side*(.017+life*(.28+seed.y+.26*burst)),life*(1.62+1.45*burst),.035+life*(seed.x-.4));
    }
    // El avance, la turbulencia y el giro crecen con graves, medios y agudos.
    float lift=life*(1.+.24*pulse+.2*burst);
    p.x+=sin(lift*5.6+seed.z*32.+flow*.17)*(.045+.124*lift)
      +swirl*.11*sin(seed.y*41.+seed.z*29.+flow*.33)*(.3+.7*lift);
    p.z+=.085*cos(seed.x*60.+flow*.14)+swirl*.12*sin(seed.x*37.+seed.y*17.+flow*.27);
    float angle=swirl*.38*sin(3.14159*life)+burst*.22*lift;
    float cs=cos(angle), sn=sin(angle);
    p.xz=mat2(cs,-sn,sn,cs)*p.xz;
    vec4 mv=modelViewMatrix*vec4(p,1.);
    softness=smoothstep(.85,1.6,p.z);
    float flicker=.5+.5*sin(clockTime*(1.4+seed.y*2.)+seed.x*241.+flow*.6*(.5+seed.x));
    float density=smoothstep(seed.y*.72,seed.y*.72+.11,particles);
    opacity=density*sin(3.14159*life)*(.21+.47*flicker+glint*(.4+flicker)*flicker+pulse*.25)
      *(.62+.43*particles)*(1.-.69*softness);
    gl_PointSize=clamp(sizePx*(7.+15.*seed.y*seed.y+softness*7.)*(1.+.25*pulse+.2*burst+.12*swirl)
      /max(.8,-mv.z),1.,28.);
    gl_Position=projectionMatrix*mv;
  }
`;

export const dustFragment = /* glsl */ `
  uniform vec3 accent;
  uniform float power;
  varying float opacity,softness;
  void main(){
    vec2 d=gl_PointCoord-.5;
    float glow=exp(-dot(d,d)*mix(31.,17.,softness));
    gl_FragColor=vec4(accent*power*1.32,glow*opacity);
  }
`;
