import * as THREE from 'three';
import { BaseScene } from './BaseScene.js';
import { backdrop, glass, glove, oval, shoe, star, trophy } from '../models/VasoArt.js';

const TAU=Math.PI*2;
const mix=THREE.MathUtils.lerp;
// Ocho poses del clip: flexión lateral, impulso y brazos arriba, en espejo.
const poses=[
  [-1,1,0],[-.86,.67,.12],[0,0,1],[.14,.27,.79],
  [1,1,0],[.86,.67,.12],[0,0,1],[-.14,.27,.79]
];

export function dancePose(beat) {
  const frame=THREE.MathUtils.euclideanModulo(beat*4,8);
  const index=Math.floor(frame);
  const f=THREE.MathUtils.smoothstep(frame-index,0,1);
  return poses[index].map((v,i)=>mix(v,poses[(index+1)%8][i],f));
}

function layer(size) {
  const canvas=document.createElement('canvas');
  canvas.width=canvas.height=size;
  const c=canvas.getContext('2d');
  c.lineCap=c.lineJoin='round';
  return c;
}

function limb(c,x,y,cx,cy,endX,endY,width) {
  c.beginPath();
  c.moveTo(x,y);
  c.quadraticCurveTo(cx,cy,endX,endY);
  c.lineWidth=width;
  c.strokeStyle='#0a080a';
  c.stroke();
  c.lineWidth=width*.14;
  c.strokeStyle='#ffffff23';
  c.stroke();
}

function piece(c,x,y,angle,scale,draw) {
  c.save();
  c.translate(x,y);
  c.rotate(angle);
  c.scale(scale,scale);
  draw(c);
  c.restore();
}

export class VasoGPU extends BaseScene {
  constructor() {
    super('Vaso Campeón GPU');
    this.dance=null;
    this.jumpAge=10;
    this.cooldown=0;
  }

  init() {
    const size=1152;
    this.ctx=layer(size);
    this.bg=layer(size);
    this.bg.scale(size/1000,size/1000);
    this.bg.translate(40,-106);
    backdrop(this.bg);
    this.texture=new THREE.CanvasTexture(this.ctx.canvas);
    this.texture.generateMipmaps=false;
    this.texture.minFilter=THREE.LinearFilter;
    this.material=new THREE.ShaderMaterial({
      uniforms:{ art:{value:this.texture},aspect:{value:1} },
      vertexShader: /* glsl */ `
        varying vec2 p;
        uniform float aspect;
        void main(){
          p=position.xy*.5*vec2(max(1.,aspect),max(1.,1./aspect))+.5;
          gl_Position=vec4(position.xy,0.,1.);
        }`,
      fragmentShader: /* glsl */ `
        uniform sampler2D art;
        varying vec2 p;
        void main(){
          vec3 rgb=texture2D(art,clamp(p,0.,1.)).rgb;
          // Evitar que el fondo crema supere el umbral del bloom global.
          vec3 color=pow(rgb,vec3(1.84))*.84;
          float luminance=dot(color,vec3(.2126,.7152,.0722));
          gl_FragColor=vec4(color*(.635/max(.635,luminance)),1.);
        }`
    });
    const plane=new THREE.Mesh(new THREE.PlaneGeometry(2,2),this.material);
    plane.frustumCulled=false;
    this.group.add(plane);
  }

  update({dt,time,analyzer,state,aspect=1}) {
    const beat=state.beatCount%4+state.beatPhase;
    const step=beat*Math.PI;
    const target=Number(state.vasoDance);
    this.dance=THREE.MathUtils.damp(this.dance ?? target,target,10,dt);
    const d=this.dance;
    const [lean,bend,raise]=dancePose(beat);
    const kick=Math.min(1,analyzer.kick*state.params.punch);
    this.cooldown-=dt;
    this.jumpAge+=dt;
    if(analyzer.trig && kick>.46 && this.cooldown<=0 && this.dance<.45){
      this.jumpAge=0;
      this.cooldown=7.5*60/state.bpm;
    }
    const jump=Math.sin(Math.PI*Math.min(1,this.jumpAge/.39));
    const stride=Math.sin(step);
    const x=460+mix(10*stride,lean*45,d);
    const y=724+mix(10*Math.cos(step*2),bend*32-raise*24,d)-jump*57;
    const tilt=mix(.048*stride,lean*.19,d);
    const c=this.ctx;
    const size=c.canvas.width;
    c.setTransform(1,0,0,1,0,0);
    c.fillStyle='#000';
    c.fillRect(0,0,size,size);
    c.scale(size/1000,size/1000);
    c.translate(40,-106);
    piece(c,460,606,.011*Math.sin(time*.7),1+kick*.011,ctx=>ctx.drawImage(this.bg.canvas,-500,-500,1000,1000));
    oval(c,475,864,161-jump*45,30-jump*10,'#7d324674');
    // Marcas del piso: el punto de fuga se mantiene fijo durante la marcha.
    for(let i=0;i<6;i++){
      const f=(state.beatPhase+i)/6;
      const a=Math.sin(Math.PI*f)*(1-d);
      c.globalAlpha=a*.55;
      for(const side of [-1,1]) oval(c,460+side*(150+34*f),792+53*f*f,6+f*17,1.8,'#ffe3c0');
    }
    c.globalAlpha=1;
    const feet=[];
    for(const side of [-1,1]){
      const swing=side*stride;
      const front=Math.max(0,swing);
      const back=Math.max(0,-swing);
      const footX=460+side*mix(71+34*front-25*back,93,d);
      const footY=812-mix(front*9+back*30,Math.max(0,-side*lean)*12,d)-jump*68;
      limb(c,x+side*52,y-12,footX+side*(19+36*bend*d),y+45,footX,footY-10,28);
      feet.push({side,footX,footY,front,back});
    }
    c.save();
    c.translate(x,y);
    c.rotate(tilt);
    c.scale(1+.035*bend*d,1-.093*bend*d+.018*kick);
    c.translate(-460,-724);
    const handX=mix(656+14*stride,681-24*bend,d);
    const handY=mix(505+stride*28-26*jump,655-253*raise,d);
    limb(c,554,572,625,handY+95,handX,handY,29);
    const leftX=mix(455,243+12*bend,d);
    const leftY=mix(653+8*stride,666-233*raise,d);
    if(d>.01) limb(c,348,578,271,622-93*raise,leftX,leftY,28*d);
    glass(c);
    piece(c,handX,handY,.16*stride+.42*bend*d,1,ctx=>glove(ctx,true));
    // Las dos copas viajan juntas en el brazo izquierdo.
    piece(c,leftX,leftY,.045*stride+d*(.4-.35*raise),1-.29*d,ctx=>{
      trophy(ctx,-168,-107,-.39);
      trophy(ctx,-104,-84,-.38);
    });
    if(d<.99) limb(c,305,642,321,686,leftX,leftY,29*(1-d));
    piece(c,leftX,leftY,-.11+.35*d,1,ctx=>glove(ctx,false));
    for(const [sx,sy] of [[281,494],[581,469],[368,648]]){
      star(c,sx,sy,14+7*Math.sin(time*3+sx)+kick*6,'#de9e3e');
      star(c,sx,sy,9+5*Math.sin(time*3+sx)+kick*4,'#fffbe9');
    }
    c.restore();
    for(const {side,footX,footY,front,back} of feet){
      piece(c,footX,footY,side*(mix(.54*back-.68*front,0,d)-jump*.3),1+(front*.19-back*.13)*(1-d),ctx=>{
        ctx.scale(side,1);
        shoe(ctx,front*(1-d));
      });
    }
    this.material.uniforms.aspect.value=aspect;
    this.texture.needsUpdate=true;
  }

  dispose() {
    this.texture?.dispose();
    super.dispose();
  }
}
