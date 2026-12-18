import * as THREE from 'three';
import { GenerativeScene } from './GenerativeScene.js';
import { knotSpec } from '../generative/Composition.js';
import { neonGLSL, neonUniforms, updateNeon } from '../shaders/neon.js';

const flat = /* glsl */ `
  varying vec2 p;
  void main(){
    p=position.xy;
    gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
  }
`;

const engraving = /* glsl */ `
  ${neonGLSL}
  varying vec2 p;
  float line(float d,float thickness){
    return 1.-smoothstep(thickness,thickness+max(fwidth(d),.0007),abs(d));
  }
  vec3 gold(){return mix(vec3(1.,.55,.13),accent,.24);}
`;

const zodiac = /* glsl */ `
  ${engraving}
  void main(){
    vec2 v=p/16.;
    float r=length(v),a=atan(v.y,v.x)+t*.048;
    float sector=mod(a+tau/24.,tau/12.)-tau/24.;
    vec2 q=vec2(cos(sector),sin(sector))*r;
    vec3 col=ink*.57+primary*.12*exp(-r*r);
    float ray=pow(.5+.5*cos(a*72.+sin(r*7.-t)*.4),12.);
    col+=mix(primary,secondary,.46)*(.08+.22*ray)*exp(-abs(r-.81)*4.);
    float petals=length(q-vec2(.57,0.))-.37;
    float flower=line(petals,.0014)+line(petals+.026,.001);
    float halo=line(r-.962,.002)+line(r-.99,.001)+line(r-1.19,.002);
    float marks=step(.91,cos(a*120.))*step(abs(r-1.22),.017+.018*step(.95,cos(a*24.)));
    col+=gold()*(flower*.22+halo*.41+marks*.59);
    // Doce fases de la luna. La luz recorre cada disco en sentido contrario al aro.
    vec2 moon=(q-vec2(1.09,0.))/.069;
    float d=length(moon);
    float phase=a-sector-t*.25;
    float lit=moon.y*sin(phase)+sqrt(max(0.,1.-d*d))*cos(phase);
    col+=gold()*(line(d-1.,.022)*.42+(1.-smoothstep(.95,1.,d))*smoothstep(-.06,.06,lit)*.68);
    float star=pow(.5+.5*cos(12.*a+3.14159),4.);
    col+=secondary*star*exp(-abs(r-1.08)*17.)*.16;
    float ripple=fract(r*.9-t*.16);
    col+=accent*exp(-abs(ripple-.5)*46.)*(.025+.12*rise)*exp(-r*.8);
    gl_FragColor=vec4(col,1.);
  }
`;

const eye = /* glsl */ `
  ${engraving}
  void main(){
    vec2 v=p/1.96;
    float blink=smoothstep(.968,.999,cos(t*1.31));
    float lid=(1.-v.x*v.x)*(.49+.065*bass)*(1.-blink*.985);
    float border=abs(v.y)-lid;
    vec2 gaze=v-vec2(sin(t*.94)*.17,cos(t*.73)*.066);
    float r=length(gaze),a=atan(gaze.y,gaze.x);
    float iris=.325+.052*hit;
    float fibers=sin(a*57.+sin(a*21.+r*18.+t)*2.);
    vec3 color=mix(primary,secondary,.5+.5*sin(a*3.+t+fibers*.61))*(.56+.24*fibers);
    color=mix(ink,color,smoothstep(.12,.14,r));
    color=mix(color,accent*.52,smoothstep(iris-.026,iris,r));
    color+=gold()*line(r-iris,.008)+vec3(1.6)*smoothstep(.0,.022,.069-length(gaze-vec2(-.095,.12)));
    float outline=line(border,.023)+.52*line(border-.092,.009);
    float lashes=abs(v.y)-.49*(1.-v.x*v.x);
    float lash=line(sin(v.x*18.),.08)*step(.13,lashes)*step(lashes,.25+.14*cos(v.x*6.));
    float alpha=max(max(outline,lash),1.-smoothstep(-.02,0.,border));
    if(alpha<.01 || abs(v.x)>1.04) discard;
    color=mix(color,gold()*(1.+snap*.7),smoothstep(-.026,-.012,border));
    gl_FragColor=vec4(color,alpha);
  }
`;

export class TorusKnotGPU extends GenerativeScene {
  constructor() {
    // Estrella, trenza, roseta y eclipse sobre la curva cerrada del trébol.
    super(knotSpec,
      [[0,0,0],[0,5,1],[4,-3,-2],[-6,1,2]]);
    this.u=neonUniforms();
    this.u.turb={value:1};
    this.u.pulse={value:0};
    this.u.form={value:this.form};
    this.detail=420;
    this.radial=48;
  }

  geometry() {
    return new THREE.TorusKnotGeometry(5.4,1.08,this.detail,this.radial,2,3);
  }

  setProfile(profile) {
    const [detail,radial]=profile.knot;
    if (detail===this.detail && radial===this.radial) return;
    this.detail=detail;
    this.radial=radial;
    if (this._inited) {
      this.knot.geometry.dispose();
      this.knot.geometry=this.geometry();
    }
  }

  init() {
    const uniforms=this.u;
    const dial=new THREE.Mesh(new THREE.PlaneGeometry(180,110),new THREE.ShaderMaterial({
      uniforms,vertexShader:flat,fragmentShader:zodiac
    }));
    dial.position.z=-12;
    this.charm=new THREE.Mesh(new THREE.PlaneGeometry(4.2,3.9),new THREE.ShaderMaterial({
      uniforms,vertexShader:flat,fragmentShader:eye,transparent:true
    }));
    this.charm.position.z=5;
    this.knot=new THREE.Mesh(this.geometry(),new THREE.ShaderMaterial({
      uniforms,
      vertexShader: /* glsl */ `
        ${neonGLSL}
        uniform vec4 form;
        varying vec3 pos;
        varying vec2 coords;
        void main(){
          coords=uv*tau;
          float twist=coords.y*5.+coords.x*24.-t*2.;
          float wave=sin(coords.x*9.-t*2.);
          float bulge=.14*cos(twist)+.09*wave+.19*bass+.13*hit;
          // Deformar la línea central conserva el grosor del tubo. Todos
          // los armónicos son enteros para mantener la costura cerrada.
          float a=coords.x;
          vec3 center=position-normal*1.08;
          vec2 radial=normalize(center.xy);
          center.xy+=radial*(form.x*2.4*cos(10.*a+t*.32)
            +form.z*(2.0*sin(7.*a)-1.35*cos(3.*a)));
          center.z+=form.y*3.3*sin(8.*a+t*.48)+form.z*1.4*cos(7.*a);
          center.xy=mix(center.xy,radial*(6.4+.85*cos(3.*a)),form.w);
          center.y*=1.-form.y*.42;
          vec3 v=center+normal*(1.08+bulge-.28*form.x-.22*form.z);
          v.xy*=1.+.047*sin(coords.x*6.+t)*(.55+mid);
          pos=(modelViewMatrix*vec4(v,1.)).xyz;
          gl_Position=projectionMatrix*vec4(pos,1.);
        }`,
      fragmentShader: /* glsl */ `
        ${neonGLSL}
        varying vec3 pos;
        varying vec2 coords;
        void main(){
          vec3 n=normalize(cross(dFdx(pos),dFdy(pos)));
          vec3 v=normalize(-pos), refl=reflect(-v,n);
          float twist=coords.y*5.+coords.x*24.-t*2.;
          float rim=pow(1.-clamp(dot(v,n),0.,1.),2.6);
          float thread=pow(.5+.5*cos(twist+3.14),21.);
          float facets=sin(coords.x*84.+t*2.)*sin(coords.y*10.);
          float shine=pow(max(0.,dot(refl,normalize(vec3(-.6,.85,.48)))),15.);
          float band=pow(.5+.5*cos(refl.y*14.+refl.x*4.),8.);
          vec3 silk=mix(primary,secondary,.5+.5*sin(coords.x*6.+coords.y*2.-t));
          vec3 metal=mix(vec3(1.,.48,.076),accent,.22);
          vec3 col=ink+silk*(.18+.14*cos(twist)+.12*facets+.28*band);
          col+=metal*(thread*(.55+.37*hit)+rim*.54)+accent*shine*.92;
          col+=accent*pow(.5+.5*cos(coords.x*6.-t*3.),32.)*(.14+.3*air);
          gl_FragColor=vec4(col,1.);
        }`
    }));
    const geo=new THREE.BufferGeometry();
    geo.setAttribute('position',new THREE.BufferAttribute(new Float32Array(8000*3),3));
    const stars=new THREE.Points(geo,new THREE.ShaderMaterial({
      uniforms,transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,
      vertexShader: /* glsl */ `
        ${neonGLSL}
        uniform float turb,pulse;
        varying float glow;
        void main(){
          float i=float(gl_VertexID),h=hash(i),k=hash(i+8000.);
          float a=i*2.4+t*(.054+.08*h);
          float r=4.+k*24.+sin(a*7.+t)*.72*turb;
          vec3 p=vec3(r*cos(a),r*sin(a),h*15.-10.);
          glow=.29+.21*sin(t*1.75+i)+air*.32;
          gl_PointSize=clamp((1.8+pow(h,26.)*(13.+hit*5.))*sizePx,1.,26.);
          if(i<90.){
            float tail=mod(i,30.)/30.;
            float angle=floor(i/30.)*tau/3.+t*.47-tail*.46;
            float orbit=8.45+.58*sin(3.*angle-t)+.42*pulse;
            p=vec3(orbit*cos(angle),orbit*sin(angle),1.6*sin(angle*3.));
            glow=(1.-tail)*(.72+.44*pulse);
            gl_PointSize=clamp((3.+26.*exp(-tail*12.)+pulse*6.)*sizePx,1.,46.);
          }
          gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
        }`,
      fragmentShader: /* glsl */ `
        ${neonGLSL}
        varying float glow;
        void main(){
          vec2 q=abs(gl_PointCoord-.5);
          float d=pow(sqrt(q.x)+sqrt(q.y),2.);
          gl_FragColor=vec4(accent,glow*(1.-smoothstep(.04,.54,d)));
        }`
    }));
    stars.frustumCulled=false;
    // La cola de los tres cometas ocupa los primeros 90 puntos.
    this.clouds.push({geometry:geo,count:8000});
    this.group.add(dial,this.knot,this.charm,stars);
  }

  update(ctx) {
    updateNeon(this.u,ctx);
    this.u.turb.value=ctx.state.params.turb;
    this.u.pulse.value=Math.exp(-ctx.state.beatPhase*6);
    const {time,aspect=1.78}=ctx;
    this.camBase.set(0,0,23+Math.max(0,1/aspect-1)*14);
    this.compose(ctx.state,this.u);
    this.knot.rotation.set(.29*Math.sin(time*.48),.32*Math.cos(time*.37),time*.18);
    this.knot.scale.setScalar(1+.042*this.u.bass.value+.034*this.u.snap.value);
    this.charm.rotation.z=.095*Math.sin(time*.73);
  }
}
