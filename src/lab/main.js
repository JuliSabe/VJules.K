import * as T from 'three';
import './style.css';
import { MixPass } from '../core/Passes.js';
import { GpuTimer } from '../visual/GpuTimer.js';
import { Sound,bpm } from './music.js';
import { studies,settings } from './catalog.js';
import { Stage,sheet,noiseMap } from '../visual/Stage.js';
import { loadModel } from '../visual/Exilio.js';
import { record } from './record.js';
import { FusionPanel,fusionHTML } from '../ui/FusionPanel.js';
import '../ui/fusion.css';

const el=id=>document.getElementById(id);
const query=new URLSearchParams(location.search);
const canvas=el('screen'),sound=new Sound(),field=noiseMap();
const metrics={},mix=new MixPass();
mix.renderToScreen=true;
const divider=sheet(mix.uniforms,`
  uniform sampler2D tA,tB;
  uniform float uMix;
  void main(){
    vec3 c=coord.x<uMix?texture2D(tA,coord).rgb:texture2D(tB,coord).rgb;
    gl_FragColor=vec4(mix(c,vec3(1.),1.-smoothstep(0.,.001,abs(coord.x-uMix))),1.);
  }`);
const cam=new T.Camera(),storage='vjulesk_lab_01';
const workById=id=>studies.find(w=>w.id===id);
let work=workById(query.get('art'))??studies[0],config=settings(work);
el('fusion-lab').innerHTML=fusionHTML(true);
const fusionPanel=new FusionPanel({subjects:studies,
  state:()=>({curScene:studies.indexOf(work),fusion:config.fusion}),
  select:(i,fusion)=>choose(studies[i],{fusion}),
  save:()=>{if(paused&&B)draw(0);}
});
let renderer,gpu,A,B,pinned,compare=false,paused=false,lost=false,quality=1;
let revision=0,frames=0,mark=0,last=0,bad=0,notice,next=0,stopRecord;
function status(text) {
  clearTimeout(notice);
  el('status').textContent=text;
  notice=setTimeout(()=>el('status').textContent='',4700);
}
function clean(on) {
  el('panel').hidden=on;
  document.body.classList.toggle('clean',on);
}
function resize() {
  const scale=Math.min(devicePixelRatio,Math.sqrt([650000,1600000,3800000][quality]/(innerWidth*innerHeight)));
  renderer.setSize(Math.max(1,Math.round(innerWidth*scale)),Math.max(1,Math.round(innerHeight*scale)),false);
}
function dispose() {
  A?.dispose(); B?.dispose();
  A=B=null;
}
async function reset() {
  const token=++revision;
  dispose();
  try {
    const ids=compare?[work.id,pinned.id]:[work.id];
    if(ids.some(id=>id==='exilio'||id==='medula') && !renderer.extensions.has('EXT_color_buffer_float'))
      throw Error('Esta GPU no admite buffers de coma flotante');
    if(ids.includes('exilio')) await loadModel();
    if(token!==revision||lost) return;
    resize();
    if(compare) A=new Stage(workById(pinned.id),pinned.config,quality,field,renderer);
    B=new Stage(work,config,quality,field,renderer);
    frames=bad=0;
    last=mark=performance.now();
    if(paused) draw(0);
  } catch(err) { if(token===revision) fallback(err); }
}
function fallback(error) {
  dispose();
  status(String(error).slice(0,130)+' · Se usará Contrafase');
  if(work!==studies[3] || compare) {
    compare=false;
    choose(studies[3]);
  }
}
function draw(dt) {
  if(dt||!sound.current) sound.current=sound.tick(dt);
  const m=sound.current;
  const {width,height}=canvas;
  gpu.begin();
  try {
    A?.draw(renderer,m,dt,width,height,true);
    B.draw(renderer,m,dt,width,height,compare);
    if(A) {
      const u=mix.uniforms;
      u.tA.value=A.target.texture;
      u.tB.value=B.target.texture;
      u.uMix.value=+el('wipe').value/100;
      u.uMode.value=+el('mix').value;
      if(u.uMode.value<0) {
        renderer.setRenderTarget(null);
        renderer.render(divider,cam);
      } else mix.render(renderer);
    }
  } finally {gpu.end();}
  if(frames%8===0) {
    el('timeline').firstElementChild.style.width=(100*sound.progress)+'%';
    el('music').textContent=`${sound.source?'Audio Engine':'Guía muda'} · ${Math.round(m.bpm)} BPM · ${m.section}`;
  }
}
function run(now) {
  requestAnimationFrame(run);
  if(!B||lost||paused||document.hidden) return;
  const ms=now-last;
  if(now+.6<next||ms<=0) return;
  const interval=1000/(quality===0?30:60);
  next=now-next>interval?now+interval:next+interval;
  last=now;
  try {draw(Math.min(.075,ms*.001));} catch(e){fallback(e);return;}
  frames++;
  if(now-mark>1000) {
    const fps=Math.round(frames*1000/(now-mark));
    Object.assign(metrics,{fps,width:canvas.width,height:canvas.height,quality});
    el('meter').textContent=`${canvas.width}×${canvas.height} · ${fps} FPS · GPU ${metrics.gpuMs??'—'} ms`;
    frames=0;mark=now;
    if(el('quality').value==='auto') {
      bad=fps<(quality===0?21:46)?bad+1:0;
      if(bad>=4) {
        if(quality>0) {quality--;reset();status('Calidad reducida por rendimiento');}
        else if(compare||work!==studies[3]) fallback('Carga gráfica alta');
      }
    }
  }
}
function sync() {
  fusionPanel.sync();
  el('note').textContent=work.note;
  el('code').value=config.finish;
  el('log').textContent='';
  [...el('works').children].forEach((button,i)=>button.classList.toggle('active',work===studies[i]));
  el('compare').disabled=!pinned;
  el('compare').classList.toggle('active',compare);
  el('compare').textContent=compare?'Sólo B':'Comparar';
  el('split').hidden=!compare;
  el('knobs').replaceChildren();
  const fields={seed:'Semilla',cut:work.labels[0],force:work.labels[1],response:'Música'};
  for(const key in fields) {
    const row=document.createElement('label'),input=document.createElement('input');
    const seed=key==='seed';
    Object.assign(input,{type:seed?'number':'range',min:0,max:seed?999999:1,step:seed?1:.01,value:config[key]});
    row.append(fields[key],input);
    input.addEventListener(seed?'change':'input',()=>{
      config[key]=settings(work,{...config,[key]:+input.value})[key];
      input.value=config[key];
      if(seed) reset();
      else if(B&&paused) draw(0);
    });
    el('knobs').append(row);
  }
}
function finish(code) {
  if(!B) return;
  try {
    B.finish(renderer,code);
    el('log').textContent='Aplicado a B';
    el('code').value=code;
    if(paused) draw(0);
  } catch(e) {el('log').textContent=e.message;}
}
el('apply').onclick=()=>finish(el('code').value);
el('silver').onclick=()=>finish(`float l=dot(c,vec3(.21,.72,.07));
c=mix(vec3(.02,.03,.058),vec3(.92,.95,.98),smoothstep(.025,.86,l));
c+=.12*low*pow(l,3.);`);
el('clear').onclick=()=>finish('');
el('record').disabled=!window.MediaRecorder?.isTypeSupported('video/webm')||!canvas.captureStream;
el('record').onclick=()=>{
  if(stopRecord) return stopRecord();
  try {
    stopRecord=record(canvas,sound,blob=>{
      stopRecord=null;
      el('record').textContent='Grabar 15 s · WebM';
      const link=el('download');
      if(link.href) URL.revokeObjectURL(link.href);
      link.href=URL.createObjectURL(blob);
      link.download=`${work.id}-${Date.now()}.webm`;
      link.hidden=false;
    });
    el('record').textContent='Terminar grabación';
  } catch(e){status(e.message);}
};
function choose(w,c) {
  work=w;
  config=settings(w,c);
  const url=new URL(location.href);
  url.searchParams.set('art',w.id);
  history.replaceState(null,'',url);
  sync();reset();
}
function selectQuality() {
  quality=el('quality').value==='auto'?1:+el('quality').value;
  reset();
}
function pause(on) {
  paused=on;
  el('pause').textContent=on?'Seguir':'Pausa';
  if(sound.ctx) (on?sound.ctx.suspend():sound.ctx.resume()).catch(e=>status(e.message));
  last=mark=performance.now();
  frames=0;
}
async function play(file) {
  pause(false);
  try {
    await sound.enable(file);
    el('sound').textContent='Detener audio';
    if(file) status(file.name);
    reset();
  } catch(e) {status(`Audio: ${e.message}`);}
}
function stop() {
  sound.stop();
  el('sound').textContent='Activar audio';
  reset();
}
function full() {
  if(document.fullscreenElement) document.exitFullscreen();
  else document.documentElement.requestFullscreen().then(()=>clean(true)).catch(e=>status(e.message));
}
let presets=[];
try {
  const data=JSON.parse(localStorage.getItem(storage));
  if(Array.isArray(data)) presets=data.filter(p=>workById(p?.id)&&p.config&&typeof p.name==='string').slice(0,60);
} catch {status('Sin acceso a los presets locales');}
function list(save=false) {
  if(save) try {localStorage.setItem(storage,JSON.stringify(presets));} catch {status('Preset sólo en memoria');}
  el('saved').replaceChildren(new Option('Abrir preset…',''),...presets.map((p,i)=>new Option(p.name,i)));
}
el('save').onclick=()=>{
  const name=el('preset').value.trim()||`${work.title} · ${config.seed}`;
  presets=[{name,id:work.id,config:structuredClone(config)},...presets.filter(p=>p.name!==name)].slice(0,60);
  list(true);
  el('saved').value='0';
};
el('saved').onchange=e=>{
  const p=presets[e.target.value];
  if(p) {el('preset').value=p.name;choose(workById(p.id),p.config);}
};
el('remove').onclick=()=>{
  if(el('saved').value!=='') {presets.splice(+el('saved').value,1);list(true);}
};
el('copy').onclick=()=>{
  pinned={id:work.id,config:structuredClone(config)};
  status(`A · ${work.title} / ${config.seed}`);
  sync();
  if(compare) reset();
};
el('compare').onclick=()=>{compare=!compare;sync();reset();};
el('wipe').oninput=el('mix').onchange=()=>{if(B&&paused) draw(0);};
el('sound').onclick=()=>sound.source?stop():play();
el('song').onchange=e=>{if(e.target.files.length) play(e.target.files[0]);e.target.value='';};
el('restart').onclick=()=>{pause(false);sound.source?play(sound.file):stop();};
el('pattern').onchange=e=>{
  sound.id=e.target.value;
  sound.source?play():stop();
};
el('quality').onchange=selectQuality;
el('pause').onclick=()=>pause(!paused);
el('hide').onclick=()=>clean(true);
canvas.ondblclick=()=>clean(!el('panel').hidden);
el('full').onclick=full;
document.onfullscreenchange=()=>{if(!document.fullscreenElement) clean(false);};
document.onkeydown=e=>{
  if(e.repeat||e.ctrlKey||e.altKey||e.metaKey||/INPUT|SELECT|TEXTAREA/.test(e.target.tagName)) return;
  if(e.code==='KeyH') clean(!el('panel').hidden);
  if(e.code==='KeyF') full();
  if(e.code==='Space'){e.preventDefault();pause(!paused);}
  if(studies[+e.key-1]) choose(studies[+e.key-1]);
};
studies.forEach((w,i)=>{
  const b=document.createElement('button');
  b.textContent=`0${i+1}  ${w.title}`;
  b.onclick=()=>choose(w);
  el('works').append(b);
});
try {
  renderer=new T.WebGLRenderer({canvas,alpha:false,powerPreference:'high-performance'});
  const gl=renderer.getContext();
  gpu=new GpuTimer(gl,metrics);
  renderer.debug.onShaderError=(gl,p,v,f)=>{throw Error(gl.getShaderInfoLog(f)||gl.getShaderInfoLog(v)||gl.getProgramInfoLog(p));};
  canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();lost=true;status('WebGL interrumpido');});
  canvas.addEventListener('webglcontextrestored',()=>{lost=false;gpu=new GpuTimer(gl,metrics);reset();});
  addEventListener('resize',()=>{resize();if(paused&&B)draw(0);});
  addEventListener('pagehide',e=>{
    if(e.persisted) return;
    sound.stop();sound.ctx?.close();dispose();mix.dispose();gpu.dispose();field.dispose();
    divider.material.dispose();divider.geometry.dispose();renderer.dispose();
  });
  document.onvisibilitychange=()=>{last=mark=performance.now();frames=0;};
  if(Object.hasOwn(bpm,query.get('music'))) el('pattern').value=sound.id=query.get('music');
  if(['0','1','2'].includes(query.get('q'))) el('quality').value=query.get('q');
  config=settings(work);
  sync();list();selectQuality();clean(query.has('clean'));
  requestAnimationFrame(run);
  if(import.meta.env.DEV) window.lab={metrics,sound,choose,studies,renderer,get stage(){return B;}};
} catch(e){status(e.message);}
