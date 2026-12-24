import * as T from 'three';
import { Score } from '../visual/Score.js';
import { shader,uniforms,frameCamera,harmonize } from '../visual/Library.js';
import { randomStream } from '../generative/Composition.js';

export const surface=/* glsl */`
uniform float cut,force,releaseWave,tempoTime;
uniform sampler2D field;
varying vec2 coord;
float noiseAt(vec2 p){return texture2D(field,(p+.5)/256.).r;}
float fb(vec2 p){
  float a=.5*noiseAt(p);
  p=turn(.7)*p*2.1;
  a+=.26*noiseAt(p);
  p=turn(.7)*p*2.1;
  a+=.14*noiseAt(p);
  a+=.07*noiseAt(p*2.07);
  return a+.03*noiseAt(p*4.14);
}
float film(){return hash21(gl_FragCoord.xy+floor(tempoTime*12.))-.5;}
`;
export function sheet(u,fragment) {
  const mat=shader(u,`varying vec2 coord;
    void main(){coord=uv; gl_Position=vec4(position.xy,1.,1.);}`,
    surface+fragment,{depthTest:false,depthWrite:false});
  const mesh=new T.Mesh(new T.PlaneGeometry(2,2),mat);
  mesh.frustumCulled=false;
  mesh.renderOrder=-10;
  return mesh;
}
export function noiseMap() {
  const random=randomStream(24317);
  const data=Uint8Array.from({length:256*256},()=>Math.floor(random()*256));
  const tex=new T.DataTexture(data,256,256,T.RedFormat);
  tex.wrapS=tex.wrapT=T.RepeatWrapping;
  tex.minFilter=tex.magFilter=T.LinearFilter;
  tex.needsUpdate=true;
  return tex;
}

export class Surface {
  constructor(work,config,quality,field,renderer,build) {
    this.scene=new T.Scene();
    this.camera=new T.PerspectiveCamera(38,1,.01,100);
    this.work=work;
    this.config=config;
    this.quality=quality;
    this.score=new Score(work,config.seed);
    this.state={manualMotion:true,visual:{params:{speed:1}}};
    this.colors=work.colors.map(c=>new T.Color(c));
    const u=this.u=uniforms();
    for(const key of ['cut','force','releaseWave','tempoTime']) u[key]={value:0};
    u.seed.value=(config.seed%65521)*.017;
    u.detail.value=[.25,.65,1][quality];
    u.field={value:field};
    this.target=new T.WebGLRenderTarget(1,1,{depthBuffer:!!work.shots});
    try {
      this.layer=build(this,renderer);
      if(config.finish) this.finish(renderer,config.finish);
    } catch(error) {
      this.dispose();
      throw error;
    }
  }
  finish(renderer,code) {
    // Sólo materiales de presentación; los pases físicos quedan intactos.
    // Validar antes de reemplazar el programa que está en pantalla.
    const gl=renderer.getContext();
    const edits=this.scene.children.map(({material:mat})=>{
      const original=mat.userData.original??=mat.fragmentShader;
      if(!code) return {mat,source:original};
      const source=original.replace('void main()', 'void artwork()')+`
        uniform vec2 viewportLab;
        vec3 finishLab(vec3 c,vec2 uvLab){
          ${code}
          return c;
        }
        void main(){
          artwork();
          gl_FragColor.rgb=finishLab(gl_FragColor.rgb,gl_FragCoord.xy/viewportLab);
        }`;
      const frag=gl.createShader(gl.FRAGMENT_SHADER);
      gl.shaderSource(frag,`#version 300 es
        precision highp float;
        out vec4 pixel;
        #define varying in
        #define gl_FragColor pixel
        #define texture2D texture
        ${source}`);
      gl.compileShader(frag);
      const error=!gl.getShaderParameter(frag,gl.COMPILE_STATUS) && gl.getShaderInfoLog(frag);
      gl.deleteShader(frag);
      if(error) throw Error(error);
      return {mat,source};
    });
    this.u.viewportLab={value:new T.Vector2()};
    for(const {mat,source} of edits) {
      mat.fragmentShader=source;
      mat.needsUpdate=true;
    }
    this.config.finish=code;
  }
  draw(renderer,m,dt,width,height,output) {
    const {score,config:c,camera}=this;
    score.advance(dt,m,c,this.state);
    this.apply(renderer,score.view,dt,width/height,this.colors);
    this.compose?.(renderer,m,dt);
    this.u.viewportLab?.value.set(width,height);
    if(output) this.target.setSize(width,height);
    renderer.setRenderTarget(output?this.target:null);
    renderer.render(this.scene,camera);
  }
  apply(renderer,v,dt,aspect,colors) {
    const {u,camera,work}=this;
    for(const key of ['releaseWave','tempoTime','night','impact','counter','lens','tint','metallic','cut','force'])
      u[key].value=v[key];
    u.seed.value=(v.seed%65521)*.017;
    u.clockTime.value=v.time;
    u.form.value=v.form;
    u.low.value=v.bass;
    u.middle.value=v.mid;
    u.high.value=v.treble;
    u.tide.value=v.tide;
    u.strike.value=v.strike;
    u.drive.value=v.drive;
    u.accent.value=v.phrase;
    u.wave.value=v.wave;
    camera.aspect=u.aspect.value=aspect;
    if(work.shots) frameCamera(camera,work,v);
    harmonize(u,colors,v);
    this.layer?.update?.(renderer,dt,v);
  }
  dispose() {
    this.scene.traverse(obj=>{
      obj.geometry?.dispose();
      obj.material?.dispose();
    });
    this.target.dispose();
    this.layer?.dispose?.();
  }
}

export function graphic(fragment) {
  return ({scene,u})=>{scene.add(sheet(u,fragment));};
}
