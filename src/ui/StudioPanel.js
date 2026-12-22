import { State } from '../core/State.js';
import { saveSettingsSoon } from '../core/Settings.js';
import { moods } from '../visual/Studies.js';
import { controls,workAt,workConfig,limits,harmonies } from '../visual/Works.js';

const settings={flash:['Flash máximo',0,.6,.01],strobe:['Estrobo máximo',0,1,.01],slew:['Suavizar luminancia',0,1,.01]};
function rows(schema,group) {
  return Object.entries(schema).map(([key,[label,min,max,step]])=>`
    <label class="control-row"><span>${label}<b id="${group}-${key}" ${key==='seed'?'hidden':''}></b></span>
      <input type="${key==='seed'?'number':'range'}" data-${group}="${key}" min="${min}" max="${max}" step="${step}"
        ${group==='studio'&&max===1?`data-learn="art.${key}"`:''}>
    </label>`).join('');
}
export const studioHTML=`<details class="adv-group" id="art-studio" hidden>
  <summary id="art-title">Visual Engine 2.0</summary>
  <div class="hint" id="art-description"></div>
  <div id="art-current" class="hint"></div>
  <div id="night-controls">
    <label class="control-row">Tratamiento<select data-studio="mood">
      ${moods.map((name,i)=>`<option value="${i}">${name}</option>`).join('')}
    </select></label>
    ${rows({cut:['Materia',0,1,.01],force:['Fuerza',0,1,.01]},'studio')}
  </div>
  <div class="btn-grid"><button id="art-next">Mutar forma</button><button id="art-reset">Reiniciar obra</button></div>
  <div class="mix-pair">
    <label class="control-row">Acento<select id="art-focus" data-studio="focus"></select></label>
    <label class="control-row">Armonía<select data-studio="harmony">
      ${harmonies.map((name,i)=>`<option value="${i}">${name}</option>`).join('')}
    </select></label>
  </div>
  ${rows(controls,'studio')}
  <div class="hint">Los looks guardan estos controles. Cambiar la semilla reinicia la composición.</div>
</details>`;
export const safetyHTML=`<details class="adv-group"><summary>Límites visuales · todas las escenas</summary>
  ${rows(settings,'limit')}
  <div class="hint">El suavizado actúa sobre el render 3D y puede dejar estelas. En cero se desactiva. Flash y estrobo en cero los deshabilitan. Estos límites son locales y se aplican también a la salida.</div>
</details>`;
const id=k=>document.getElementById(k);
export class StudioPanel {
  constructor() {
    this.fields=document.querySelectorAll('[data-studio],[data-limit]');
    for(const input of this.fields) {
      const key=input.dataset.limit??input.dataset.studio;
      input.addEventListener(key==='seed'?'change':'input',()=>{
        if(input.dataset.limit) State.limits=limits({...State.limits,[key]:+input.value});
        else {
          const work=workAt(State.curScene);
          if(!work) return;
          const values=State.studio[work.id];
          Object.assign(values,workConfig(work,{...values,[key]:+input.value}));
        }
        this.sync();
        saveSettingsSoon();
      });
    }
    id('art-next').onclick=()=>{ State.visualCue=State.curScene; };
    id('art-reset').onclick=()=>{
      const w=workAt(State.curScene);
      if(w) State.studio[w.id]={...State.studio[w.id]};
      State.visualCue=null;
    };
  }
  sync() {
    const w=workAt(State.curScene);
    id('art-studio').hidden=!w;
    id('night-controls').hidden=!w?.study;
    for(const key of ['original','night','dry']) id(key).disabled=!w?.study;
    if(w?.study) for(const [i,k] of ['cut','force'].entries())
      id('studio-'+k).previousSibling.textContent=w.labels[i];
    if(w) {
      id('art-title').textContent=`Visual Engine 2.0 · ${w.name}`;
      id('art-description').textContent=w.description;
      if(this.work!==w) {
        this.work=w;
        id('art-focus').innerHTML='<option value="-1">Automático</option>'+
          w.accents.map((name,i)=>`<option value="${i}">${name}</option>`).join('');
      }
    }
    for(const input of this.fields) {
      const group=input.dataset.limit?'limit':'studio';
      const k=input.dataset[group];
      if(group==='studio' && !w) continue;
      const value=group==='limit'?State.limits[k]:State.studio[w.id][k];
      if(value==null) continue;
      input.value=value;
      if(input.tagName==='INPUT') id(`${group}-${k}`).textContent=value;
    }
  }
  tick(now) {
    if(!id('art-studio').open || now-this.at<200) return;
    this.at=now;
    const i=State.curScene,w=workAt(i),v=State.artFrames[i];
    if(!w || !v) return;
    const changing=v.morph<1 && v.from!==v.to;
    const focus=State.studio[w.id].focus;
    id('art-current').textContent=`${changing?w.forms[v.from]+' → ':''}${w.forms[v.to]} · plano ${v.shot+1} · ${w.accents[focus]??w.accents[v.accent]}`;
    if(w.study) id('art-current').textContent+=' · '+moods[v.mood];
  }
}
