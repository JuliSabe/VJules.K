import { materials,routes,recipes,applyRecipe,fusionConfig,stabilize } from '../visual/Fusion.js';

const options=names=>names.map((name,i)=>`<option value="${i}">${name}</option>`).join('');
const lock=(k,label)=>`<button type="button" data-pin="${k}" title="Fijar ${label} durante AUTO y variaciones">Fijar</button>`;
export function fusionHTML(lab=false){
  return `<details class="adv-group" id="fusion" ${lab?'':'open'}>
    <summary>Composición · Visual Engine 3.0</summary>
    <div class="btn-grid row"><button id="fusion-enable"></button><button id="fusion-vary">Variar</button>
    ${lab?'':'<button id="fusion-auto">Evolución AUTO</button>'}</div>
    <label class="control-row">Combinación<select id="fusion-recipe"><option value="">Elegir…</option>${options(recipes.map(r=>r.name))}</select></label>
    <div class="mix-pair row"><label>Sujeto<select id="fusion-subject"></select></label>${lock('subject','sujeto')}</div>
    <div class="mix-pair row"><label>Materia<select id="fusion-material">${options(materials)}</select></label>${lock('material','materia')}</div>
    <div class="hint" id="fusion-status"></div>
    ${lab?'':`<div class="mix-pair"><select aria-label="Composiciones guardadas" id="fusion-bank"></select><button data-scope="studio" id="fusion-delete">Quitar</button></div>
      <details data-scope="studio"><summary>Usar otra visual como material</summary>
      <label class="control-row">Fuente B<select id="fusion-source"></select></label>
      <label class="control-row">Transferencia<input id="fusion-fade" type="range" min="0" max="1" step=".01"></label>
      <button id="fusion-link">B sobre A</button>
      <div class="hint">El fader A/B controla la transferencia. Las transiciones automáticas conservan su mezcla habitual.</div>
    </details>`}
    ${Object.entries(routes).map(([k,label])=>`<div class="fusion-row" ${lab||['amount','flow','light','zoom'].includes(k)?'':'data-scope="studio"'}>
      <label for="fusion-${k}">${label}</label><input id="fusion-${k}" data-route="${k}" data-learn="fusion.${k}" type="range" min="0" max="1" step=".01">
      <output></output>${lock(k,label)}</div>`).join('')}
    ${lab?'':`<div class="mix-pair" data-scope="studio"><input id="fusion-name" type="text" maxlength="36" placeholder="Nombre de la composición"><button id="fusion-save">Guardar</button></div>
      <div class="hint" data-scope="studio">Fijar conserva ese componente. Iniciá AUTO para dirigir los demás. Las sesiones de ensayo no guardan al cerrar.</div>`}
  </details>`;
}
const el=k=>document.getElementById('fusion-'+k);
const button=(b,on,text)=>{
  b.classList.toggle('active',on);
  b.setAttribute('aria-pressed',String(on));
  if(b.textContent!==text)b.textContent=text;
};
export class FusionPanel {
  constructor({subjects,state,select,save,mix}){
    this.root=document.getElementById('fusion');
    this.state=state;
    this.subjects=subjects;
    this.sliders=[...this.root.querySelectorAll('[data-route]')];
    this.pins=[...this.root.querySelectorAll('[data-pin]')];
    const edit=fn=>{
      const c=state().fusion;
      fn(c);
      c.revision=(c.revision??0)+1;
      this.sync();save();
    };
    const activate=(i,c)=>{
      if(i<0)return;
      select(i,c);
      this.sync();
      save();
    };
    this.recipe=i=>{
      const r=recipes[i];
      if(!r)return;
      const c=state().fusion;
      applyRecipe(c,r);
      const target=subjects.findIndex(w=>w.id===r.subject);
      if(!c.locks.subject&&target>=0&&target!==state().curScene)activate(target,c);
      else edit(()=>{});
    };
    el('recipe').onchange=e=>{
      if(e.target.value!=='')this.recipe(+e.target.value);
      e.target.value='';
    };
    el('subject').innerHTML=options(subjects.map(s=>s.name.replace(/ GPU$/,'')));
    el('subject').onchange=e=>activate(+e.target.value,state().fusion);
    el('material').onchange=e=>edit(c=>{c.enabled=true;c.material=+e.target.value;});
    el('enable').onclick=()=>edit(c=>{
      c.enabled=!c.enabled;
      if(c.enabled&&!c.material&&!c.flow&&!c.lines&&!c.relief&&!c.link&&!c.light&&!c.mist&&!c.zoom&&!c.erosion)
        applyRecipe(c,recipes.find(r=>r.subject===subjects[state().curScene].id)??recipes[0]);
    });
    el('vary').onclick=()=>{
      const c=state().fusion;
      this.variation=((this.variation??-1)+1)%recipes.length;
      edit(()=>applyRecipe(c,recipes[this.variation]));
    };
    for(const b of this.pins)b.onclick=()=>edit(c=>{
      const k=b.dataset.pin;
      c.locks[k]=!c.locks[k];
      const v=state().fusionFrame;
      if(c.locks[k]&&v&&k!=='subject')c[k]=k==='material'?v.weights.indexOf(Math.max(...v.weights)):v[k];
    });
    for(const input of this.sliders)input.oninput=()=>edit(c=>{
      c.enabled=true;c[input.dataset.route]=+input.value;
    });
    if(mix){
      el('auto').onclick=()=>edit(c=>{
        if(c.evolve)stabilize(c,state().auto?state().fusionFrame:null);
        else c.evolve=true;
      });
      el('source').innerHTML='<option value="-1">Sin fuente</option>'+el('subject').innerHTML;
      el('source').onchange=e=>{
        const i=+e.target.value;
        mix(i,state().crossfade||.75);
        edit(c=>{c.link=i>=0;if(c.link)c.enabled=true;});
      };
      el('fade').oninput=e=>mix(state().sceneB,+e.target.value);
      el('link').onclick=()=>edit(c=>{c.enabled=true;c.link=!c.link;});
      el('save').onclick=()=>{
        const s=state(),name=el('name').value.trim()||`${subjects[s.curScene].name} · ${s.fusions.length+1}`;
        const p={name,scene:s.curScene,config:fusionConfig(s.fusion),b:s.mixAnimating?-1:s.sceneB,fade:s.crossfade};
        s.fusions=[p,...s.fusions.filter(a=>a.name!==name)].slice(0,48);
        edit(()=>{});el('bank').value='0';
      };
      el('bank').onchange=e=>{
        const p=state().fusions[e.target.value];
        if(!p)return;
        el('name').value=p.name;
        activate(p.scene,fusionConfig(p.config));
        mix(p.b,p.fade);this.sync();
        e.target.value='';
      };
      el('delete').onclick=()=>{
        if(el('bank').value==='')return;
        const s=state();
        s.fusions=s.fusions.filter((_,i)=>i!==+el('bank').value);
        edit(()=>{});
      };
    }
    this.sync();
  }
  sync(){
    const s=this.state(),c=s.fusion;
    button(el('enable'),c.enabled,c.enabled?'Activa':'Activar');
    if(el('auto')){
      button(el('auto'),c.evolve,c.evolve?'Estabilizar':'Evolucionar');
      button(el('link'),c.link,'B sobre A');
      el('source').value=s.sceneB;
      for(const opt of el('source').options)opt.disabled=+opt.value===s.curScene;
      el('fade').disabled=s.sceneB<0;
      el('fade').value=s.crossfade;
      if(this.bank!==s.fusions){
        this.bank=s.fusions;
        el('bank').disabled=!s.fusions.length;
        el('bank').parentElement.hidden=!s.fusions.length;
        el('bank').replaceChildren(new Option('Abrir composición…',''),...s.fusions.map((p,i)=>new Option(p.name,i)));
      }
    }
    el('subject').value=s.curScene;
    el('material').value=c.material;
    for(const b of this.pins)button(b,c.locks[b.dataset.pin],c.locks[b.dataset.pin]?'Fijo':'Fijar');
    for(const input of this.sliders){
      input.value=c[input.dataset.route];
      input.nextElementSibling.textContent=Math.round(input.value*100)+'%';
    }
    this.tick();
  }
  tick(){
    const s=this.state(),v=s.fusionFrame,c=s.fusion;
    const text=!c.enabled?'Composición apagada · se conserva el ajuste':[
      s.auto&&c.evolve&&v?v.name:materials[c.material],
      c.link&&s.sceneB>=0?'Material B':null,
      s.auto&&c.evolve&&v?`Flujo ${Math.round(100*v.flow)}% · Trama ${Math.round(100*v.lines)}%`:null
    ].filter(Boolean).join(' · ');
    if(el('status').textContent!==text)el('status').textContent=text;
  }
}
