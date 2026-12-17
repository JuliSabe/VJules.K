import { GLSL_NOISE_3D } from './common.glsl.js';

export const spiceUniforms = /* glsl */ `
  uniform float clockTime, bass, hit, air, vision, beat;
  uniform vec3 night, ochre, gold, azure;
  const float tau = 6.28318530718;
  vec3 prism(float t) {
    return .53+.47*cos(t+vec3(0.,2.1,4.2));
  }
`;

// Coordenadas angulares: la corona solar permanece circular al cambiar de pantalla.
export const desertSky = /* glsl */ `
  ${spiceUniforms}
  ${GLSL_NOISE_3D}
  varying vec3 world;
  void main(){
    vec3 ray = world-cameraPosition;
    vec2 p = ray.xy / -ray.z;
    vec2 sun = p-vec2(-.43,.295);
    float r = length(sun), a = atan(sun.y,sun.x);
    float t = clockTime*.09;
    float e = r-.157;
    vec3 q = vec3(p*2.9,t*.38);
    float cloud = snoise3(q);
    float detail = snoise3(q*2.7+cloud*.69);
    float w = cloud*.62 + detail*.23 + snoise3(q*6.+detail*.59)*.11;
    float haze = exp(-abs(p.y+.015)*5.);
    vec3 sky = mix(night*2.+vec3(.028,.008,.066),azure*.18,smoothstep(-.68,.8,w));
    sky += mix(ochre,gold,.4)*haze*(.62+w*.42);
    sky += gold*exp(-abs(p.y+.022)*18.)*.52;

    // Filamentos de interferencia que se pliegan sobre el campo de ruido.
    float fold = sin(a*9.+r*16.-t*4.+w*3.)*.18 + sin(r*17.-t*3.+cloud)*.2;
    float phase = (w+fold*vision+r*.42)*16.+p.y*9.-t*3.;
    float contour = pow(.5+.5*cos(phase),8.);
    float thread = pow(.5+.5*cos(phase*3.),16.);
    vec3 tint = mix(azure,prism(4.*w+4.*r-t*2.),.72);
    float veil = smoothstep(.01,.29,p.y)*(.52+.48*sin(p.x*5.+w*4.+t));
    sky += tint*veil*(.11+contour*.27+thread*.12)*(.45+vision);

    // Eclipse con penumbra y lenguas de plasma.
    float ripple = .5+.26*sin(33.*a+t*4.+w*4.)+.18*cos(79.*a-t*7.)+.06*sin(173.*a+t);
    vec3 fire = mix(gold,vec3(1.,.29,.04),.48);
    sky += fire*(.5+ripple)*exp(-abs(e)*13.)*(.9+hit*.22);
    sky += gold*exp(-abs(e)*74.)*(.62+1.3*ripple);
    sky = mix(night*1.5+azure*(.018+.036*cloud),sky,smoothstep(-.002,.001,e));
    sky += mix(gold,azure,.24)*exp(-abs(e)*470.)*3.;
    sky += gold*exp(-abs(sun.y+.062)*240.-abs(sun.x+.145)*6.)*.48;
    sky += fire*exp(-length(sun+vec2(.144,.062))*53.)*4.;

    // Cordilleras distantes en capas de calima.
    for (int i=0;i<3;i++){
      float k=float(i);
      float h=snoise3(vec3(p.x*(4.+k*2.),k*13.,.5))*.044;
      h+=snoise3(vec3(p.x*24.,k*7.,.41))*.012;
      h+=snoise3(vec3(p.x*126.,k*5.,.6))*.003;
      h+=.022-k*.038;
      vec3 ridge=mix(ochre*.51+gold*.27,night+ochre*.22,k*.43);
      sky=mix(sky,ridge,1.-smoothstep(h-.002,h+.002,p.y));
    }
    gl_FragColor=vec4(sky,1.);
  }
`;

export const duneVertex = /* glsl */ `
  ${spiceUniforms}
  ${GLSL_NOISE_3D}
  varying vec3 world, slope;
  float dune(vec2 p){
    float n=snoise3(vec3(p*.028,.6));
    float v=p.y*.127+p.x*.071+n*1.7+sin(p.x*.13);
    float crest=1.-sqrt(.51+.5*cos(v));
    float h=crest*4.3+n*1.95+sin(p.x*.087-p.y*.044)*1.55;
    return h-2.55+sin(v*3.-clockTime*.7)*(.07+.11*bass);
  }
  void main(){
    vec2 p=position.xz;
    float h=dune(p);
    slope=normalize(vec3(h-dune(p+vec2(.27,0.)),.27,h-dune(p+vec2(0.,.27))));
    world=vec3(p.x,h,p.y);
    gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);
  }
`;

export const duneFragment = /* glsl */ `
  ${spiceUniforms}
  ${GLSL_NOISE_3D}
  varying vec3 world, slope;
  uniform vec3 breach;
  void main(){
    vec2 p=world.xz;
    float dist=length(world-cameraPosition);
    vec3 n=normalize(slope);
    float wind=snoise3(vec3(p*.18,clockTime*.031));
    float ripple=p.y*10.+p.x*3.4+sin(p.x*1.7+p.y*.55)+wind*4.;
    float ripples=sin(ripple)*(1.-smoothstep(.7,3.1,fwidth(ripple)));
    float light=smoothstep(-.21,.61,dot(n,normalize(vec3(-.78,.31,-.5)))+ripples*.06);
    float grain=fract(sin(dot(floor(p*64.),vec2(91.71,52.1)))*3621.);
    vec3 sand=mix(night*2.+vec3(.064,.018,.049),ochre*.8+gold*.26,light);
    sand*=.87+.2*grain+.11*ripples;
    float radius=length(p-breach.xz);
    sand*=.4+.6*smoothstep(3.,14.,radius);
    // Ríos iridiscentes de especia y resonancia de la arena.
    float stream=world.y*3.1+wind*.88+radius*.52-clockTime*.9;
    float seam=pow(.5+.5*cos(stream),18.);
    float wave=pow(.5+.5*cos(radius*.55-beat*tau),9.);
    vec3 sheen=mix(azure,prism(wind*3.+world.y+clockTime*.31),.48);
    sand+=sheen*(seam*(.18+vision*.44)+wave*hit*.23)*(.4+.6*light);
    sand+=gold*pow(grain,22.)*(.3+air)*light;
    sand=mix(sand,ochre*.28+gold*.16,smoothstep(22.,155.,dist));
    gl_FragColor=vec4(sand,1.);
  }
`;

export const wormVertex = /* glsl */ `
  varying vec3 world, local, norm;
  varying vec2 tex;
  void main(){
    local=position;
    tex=uv;
    vec4 point=vec4(position,1.);
    vec3 n=normal;
    #ifdef USE_INSTANCING
      point=instanceMatrix*point;
      mat3 m=mat3(instanceMatrix);
      n=m*(n/vec3(dot(m[0],m[0]),dot(m[1],m[1]),dot(m[2],m[2])));
    #endif
    world=(modelMatrix*point).xyz;
    norm=normalize(normalMatrix*n);
    gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);
  }
`;

export const wormSkin = /* glsl */ `
  ${spiceUniforms}
  ${GLSL_NOISE_3D}
  varying vec3 world, local, norm;
  varying vec2 tex;
  void main(){
    vec3 n=normalize(norm);
    vec3 v=normalize(-(viewMatrix*vec4(world,1.)).xyz);
    float angle=atan(local.y,local.x);
    vec3 p=local;
    float inner=smoothstep(.67,.78,tex.x);
    #ifdef USE_INSTANCING
      p*=4.5;
      inner=0.;
    #endif
    float scales=snoise3(p*vec3(1.64,1.64,.65));
    float fine=snoise3(p*5.4+scales*.73);
    float grain=snoise3(p*15.);
    float striae=sin(66.*angle+scales*2.+p.z*1.8);
    float groove=abs(scales+fine*.23+striae*.12);
    float relief=.22*fine+.36*scales+.1*grain+.15*striae;
    n=normalize(n+vec3(dFdx(relief),dFdy(relief),0.)*.65);
    float diff=max(0.,dot(n,normalize(vec3(-.85,.68,.28))));
    float rim=pow(1.-abs(clamp(dot(n,v),-1.,1.)),2.1);
    vec3 hide=mix(night+vec3(.069,.023,.021),ochre*.9+gold*.15,diff);
    hide*=.74+relief*.63+.16*grain;
    hide*=.33+.67*smoothstep(.02,.18,groove);
    hide+=gold*rim*(.19+.34*diff);
    float vein=(1.-smoothstep(.004,.052,groove))*smoothstep(.2,.88,fine);
    hide+=azure*vein*(.36+vision+hit*.66);
    float ribs=.5+.5*sin(local.z*14.+sin(angle*27.)+clockTime);
    vec3 flesh=mix(night,vec3(.17,.026,.018),ribs*.7);
    flesh+=mix(azure,gold,ribs)*.059*(.5+vision);
    hide=mix(hide,flesh,inner);
    gl_FragColor=vec4(hide,1.);
  }
`;

export const ivory = /* glsl */ `
  ${spiceUniforms}
  varying vec3 norm;
  varying vec2 tex;
  void main(){
    float d=.25+.75*abs(dot(normalize(norm),normalize(vec3(-.7,.62,.5))));
    vec3 tip=mix(gold,azure,.18+tex.y*.59);
    vec3 col=mix(ochre*.18,tip*(.93+.44*hit),smoothstep(.01,.83,tex.x));
    gl_FragColor=vec4(col*d*(1.-.4*tex.y)+azure*pow(tex.x,6.)*(.12+.39*vision),1.);
  }
`;

export const spiceEye = /* glsl */ `
  ${spiceUniforms}
  varying vec2 tex;
  void main(){
    vec2 p=tex*2.-1.;
    float r=length(p), a=atan(p.y,p.x);
    float tunnel=log(.012+r)*-8.-clockTime*2.;
    float petals=cos(a*12.+tunnel*.45+sin(a*6.-clockTime)*1.7);
    float lines=pow(.5+.5*cos(tunnel+petals*3.),4.);
    vec3 col=mix(azure,prism(tunnel*.39+petals*1.4),.36)*(.23+lines*(1.06+vision));
    float iris=.21+.04*bass;
    col*=smoothstep(iris-.02,iris+.03,r);
    col+=azure*exp(-abs(r-iris)*48.)*(1.6+hit);
    gl_FragColor=vec4(col,1.);
  }
`;
