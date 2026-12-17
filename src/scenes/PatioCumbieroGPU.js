import * as THREE from 'three';
import { BaseScene } from './BaseScene.js';
import { neonGLSL, neonUniforms, updateNeon } from '../shaders/neon.js';

// Siluetas en una máscara transparente. Cada lado se ancla al borde de pantalla
// y se deforma en el shader, de modo que el río queda libre para los títulos.
function palmMask() {
  const canvas=document.createElement('canvas');
  canvas.width=1024;
  canvas.height=1536;
  const ctx=canvas.getContext('2d');
  ctx.fillStyle=ctx.strokeStyle='white';
  function frond(x,y,angle,length,drop) {
    ctx.save();
    ctx.translate(x,y);
    ctx.rotate(angle);
    ctx.lineWidth=6;
    ctx.beginPath();
    ctx.moveTo(0,0);
    ctx.quadraticCurveTo(length*.62,-length*.39,length,drop);
    ctx.stroke();
    for(let i=0;i<58;i++){
      const s=i/58;
      const u=length*s*(1.24-.24*s);
      const v=-.78*length*s*(1-s)+drop*s*s;
      const span=length*(.23+.043*Math.sin(i*9.3))*Math.sin(Math.PI*s)**.58;
      for(const sign of [-1,1]){
        const tip=u+span*(.69+sign*.25);
        const height=v+span*(sign*.42+.21+s*.41);
        ctx.beginPath();
        ctx.moveTo(u-3,v);
        ctx.quadraticCurveTo(u+span*.5,v+span*sign*.45,tip,height);
        ctx.quadraticCurveTo(u+span*.44,v+span*sign*.24,u+12,v);
        ctx.fill();
      }
    }
    ctx.restore();
  }
  function palm(x,y,scale) {
    ctx.save();
    ctx.translate(x,y);
    ctx.scale(scale,scale);
    ctx.beginPath();
    ctx.moveTo(-22,0);
    ctx.quadraticCurveTo(-40,570,-520,1320);
    ctx.lineTo(-390,1320);
    ctx.quadraticCurveTo(-8,570,22,0);
    ctx.fill();
    for(let i=0;i<15;i++){
      const a=i*.405-3.17;
      frond(0,0,a,490+149*Math.sin(i*19.84),130+92*Math.cos(i*4.2));
    }
    ctx.restore();
  }
  palm(258,460,1);
  palm(92,911,.68);
  for(let i=0;i<12;i++) frond(34,1536,-1.56+i*.144,560+185*Math.sin(5*i),90);
  const map=new THREE.CanvasTexture(canvas);
  return map;
}

const river = /* glsl */ `
  ${neonGLSL}
  uniform sampler2D palms;
  uniform float level, beat, sway, aspect;
  varying vec2 uvScreen;
  float noise(float x){
    float f=fract(x);
    return mix(hash(floor(x)),hash(floor(x)+1.),f*f*(3.-2.*f));
  }
  float lights(vec2 p,float bend,float height,float count,float rhythm){
    float x=p.x*count;
    float lamp=floor(x+.5);
    float y=p.y-height+bend*(1.-p.x*p.x);
    float cord=1.-smoothstep(.001,.003,abs(y));
    vec2 q=vec2((x-lamp)/count,y+.017);
    float rad=length(q*vec2(1.,.82));
    float power=.65+.3*hash(lamp+158.)+rhythm*(.5+.5*cos(lamp*1.58-beat*2.));
    return power*(1.55*exp(-rad*210.)+.23*exp(-rad*39.)
      +.65*(1.-smoothstep(.004,.007,rad)))+.055*cord;
  }
  void main(){
    vec2 p=uvScreen-.5;
    p.x*=aspect;
    float second=smoothstep(1.,2.,level);
    float third=smoothstep(2.,3.,level);
    float finale=smoothstep(3.,4.,level);
    float offbeat=pow(.5-.5*cos(beat),3.);
    vec3 honey=mix(vec3(.96,.51,.17),secondary,.24);
    vec3 cream=mix(vec3(1.,.81,.53),accent,.22);
    vec3 deep=mix(vec3(.004,.012,.016),ink,.38);
    vec3 jade=mix(vec3(.036,.109,.115),primary,.18);
    vec2 moon=vec2(.045*sin(t*.043),.134+.012*cos(t*.066));
    float r=length(p-moon);
    float horizon=-.104;
    float h=p.y-horizon;
    float haze=exp(-abs(h)*9.);
    vec3 col=deep+jade*exp(-abs(h)*3.)+honey*.19*haze;
    float cloud=noise(p.x*6.+t*.023)+noise(p.x*17.+p.y*35.+t*.04)*.32;
    col+=jade*cloud*.21;
    col+=cream*(exp(-r*12.)*.23+exp(-r*4.)*.045);
    float star=hash(dot(floor(p*330.),vec2(1.,1991.)));
    col+=cream*pow(star,330.)*.23;
    float disc=1.-smoothstep(.058,.0595,r);
    col=mix(col,cream*(.81+.065*bass),disc);
    // Haces suaves desde la costa, con balanceo en el contratiempo.
    for(int i=0;i<4;i++){
      float id=float(i);
      float source=(id-1.5)*.214;
      float dx=p.x-source-h*(sin(t*.23+id*1.7)*.54+sway*.07);
      float beam=exp(-abs(dx)/(.009+max(h,0.)*.105));
      col+=cream*beam*.19*finale*(.72+.28*offbeat)*exp(-abs(h)*4.);
    }
    float bank=.023*noise(p.x*17.)+.009*noise(p.x*117.)+.008;
    col=mix(deep*.51,col,smoothstep(bank,bank+.002,h));
    float pier=floor(p.x*58.);
    float distant=hash(pier+833.);
    float distanceToLight=length(vec2((fract(p.x*58.)-.5)/58.,h-.009-distant*.009));
    col+=honey*step(.55,distant)*exp(-distanceToLight*289.)*(.39+.16*second);
    // Dos grupos de luces alternan en el tiempo y el contratiempo.
    float lamp=floor(p.x*19.+.5);
    float pulse=pow(.5+.5*cos(beat+lamp*3.14159),2.);
    float dx=p.x-lamp/19.;
    float amp=third*(.27+.54*pulse+.16*snap);
    float lampDist=length(vec2(dx,h-.016));
    col+=honey*amp*(.47*exp(-lampDist*64.)+1.18*exp(-lampDist*263.));
    if(h<0.){
      float depth=-h;
      float row=depth*124./(.22+depth);
      float drift=noise(row*3.+t*.36)-.5;
      float chop=noise(row*8.+p.x*27.+t*.53);
      float stripe=pow(.5+.5*sin(row*8.+drift*3.+t*.37),3.);
      float x=p.x-moon.x+drift*(.036+depth*.34);
      float pool=exp(-abs(x)/(.039+depth*.18));
      col=deep+jade*(.13+.37*chop)*exp(-depth*4.);
      col+=cream*pool*(.09+stripe*.43)*(.38+.62*chop)*exp(-depth*2.8);
      col+=honey*stripe*pow(noise((p.x+drift*depth*.18)*49.),5.)*.17*exp(-depth*13.);
      col+=honey*amp*exp(-abs(dx+drift*.022)*122.-depth*10.)*(.16+.69*stripe);
      float wave=sin(row*1.64-beat+p.x*9.);
      col+=honey*third*pow(max(0.,wave),6.)*chop*.14*exp(-depth*5.)*(.5+bass*.46);
    }
    if(finale>.001){
      float slot=floor(p.x*14.);
      float seed=hash(slot+275.);
      float life=fract(seed+t*(.018+.016*seed));
      vec2 q=vec2((fract(p.x*14.)-.5)/14.+.012*sin(t*.46+slot),h-.05-life*.52);
      float scale=.004+.007*seed;
      float body=length(max(abs(q)-vec2(.54,.87)*scale,0.));
      float fade=sin(life*3.14159)*smoothstep(.07,.23,abs(p.x));
      col+=honey*fade*finale*(.84+.16*sin(t+slot))*
           (.87*exp(-body*610.)+.31*exp(-length(q)*99.));
    }
    // Palmas a ambos lados del cuadro, a distintas alturas.
    vec2 edge=vec2(min(uvScreen.x,1.-uvScreen.x)*max(1.7,aspect*1.75),uvScreen.y);
    edge.x+=.008*sin(t*.29+edge.y*7.)*edge.y+.005*sway*second;
    if(p.x>0.) edge.y=edge.y*.86+.02;
    float leaves=texture2D(palms,clamp(edge,0.,1.)).a*(1.-smoothstep(.92,1.,edge.x));
    col=mix(col,deep*.15,leaves);
    float chord=p.x/max(.6,aspect*.5);
    vec2 strings=vec2(chord,p.y);
    float light=lights(strings,.153,.491,11.,.12*second*offbeat);
    light+=second*lights(strings,.21,.48+.084*chord,14.,.17*offbeat+.15*mid);
    col+=cream*light*(.64+.13*third*hit);
    col*=1.-.43*smoothstep(.32,.72,length(uvScreen-.5));
    gl_FragColor=vec4(col,1.);
  }
`;

export class PatioCumbieroGPU extends BaseScene {
  constructor() {
    super('Patio Cumbiero GPU');
    this.u={...neonUniforms(),aspect:{value:1},level:{value:1},beat:{value:0},sway:{value:0},palms:{value:null}};
    this.first=true;
  }

  init() {
    const uniforms=this.u;
    uniforms.palms.value=palmMask();
    const backdrop=new THREE.Mesh(new THREE.PlaneGeometry(2,2),new THREE.ShaderMaterial({
      uniforms,depthWrite:false,fragmentShader:river,
      vertexShader: /* glsl */ `
        varying vec2 uvScreen;
        void main(){
          uvScreen=uv;
          gl_Position=vec4(position.xy,.999,1.);
        }`
    }));
    backdrop.frustumCulled=false;
    const geo=new THREE.BufferGeometry();
    geo.setAttribute('position',new THREE.BufferAttribute(new Float32Array(540*3),3));
    const sparks=new THREE.Points(geo,new THREE.ShaderMaterial({
      uniforms,transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,
      vertexShader: /* glsl */ `
        ${neonGLSL}
        uniform float level,beat,sway;
        varying float alpha;
        void main(){
          float id=float(gl_VertexID), seed=hash(id+704.);
          float layer=smoothstep(0.,1.,level-1.-2.*hash(id+15.));
          float y=fract(hash(id)+t*(.012+.018*seed));
          float x=hash(id+132.)*2.-1.+.056*sin(5.*y+t*.23+id);
          float groove=smoothstep(2.,3.,level);
          x+=sway*.017*groove;
          alpha=layer*sin(y*3.14159)*(.18+.14*sin(id+t*.93)+groove*air*.16);
          gl_PointSize=clamp((2.+seed*seed*8.+groove*snap*2.)*sizePx,1.,18.);
          gl_Position=vec4(x,y*2.-1.,0.,1.);
        }`,
      fragmentShader: /* glsl */ `
        varying float alpha;
        void main(){
          float d=length(gl_PointCoord-.5);
          gl_FragColor=vec4(1.,.61,.24,alpha*(1.-smoothstep(.015,.5,d)));
        }`
    }));
    sparks.frustumCulled=false;
    this.group.add(backdrop,sparks);
  }

  update(ctx) {
    updateNeon(this.u,ctx);
    const {state,dt}=ctx;
    this.u.aspect.value=ctx.aspect ?? 1.78;
    const level=this.u.level;
    level.value=this.first ? state.patioLevel : THREE.MathUtils.damp(level.value,state.patioLevel,2.2,dt);
    this.first=false;
    this.u.beat.value=state.beatPhase*Math.PI*2;
    this.u.sway.value=Math.sin(((state.beatCount%4)+state.beatPhase)*Math.PI*.5);
  }

  dispose() {
    this.u.palms.value?.dispose();
    super.dispose();
  }
}
