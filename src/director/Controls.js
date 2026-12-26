import { macros } from '../config/performance.js';
import { effects } from './Profiles.js';
import { generators } from '../generative/Composition.js';

export const parameters=['speed','motion','turb','psize','sat'];
const scalarKeys=['bloomBase','abAmount'];
export const locks=['scene','palette','look','crystal','wave','knot','ocean',
  ...parameters,'bloomBase','abAmount',...effects.map(k=>'fx.'+k),...Object.keys(macros()).map(k=>'macro.'+k)];

export class Controls {
  until=new Map();
  gains=new Map();
  mix(key,base,target,d,dt) {
    const blocked=d.blocked(key)||d.blocked('look')||d.routes?.some(r=>r.enabled && r.target===key);
    const prev=this.gains.get(key)??0;
    const gain=blocked?0:prev+(1-prev)*(1-Math.exp(-dt/4));
    this.gains.set(key,gain);
    return base+(target-base)*gain;
  }
  resolve(d,dt) {
    const {state:s,p,targets:t,intensity:v}=d;
    if (!this.view) {
      this.view=Object.create(s);
      Object.assign(this.view,{params:{},fx:{},macros:macros(),fixedFx:{}});
    }
    const out=this.view;
    for (const spec of generators) out[spec.id]=d.recipes.get(spec.id)??s[spec.id];
    Object.assign(out.params,s.params);
    const rate=1-Math.exp(-dt/2);
    for (const k of parameters) {
      const goal=(t?.params?.[k]??s.params[k])*(k==='sat'||k==='psize'?1:.45+v);
      this[k]=(this[k]??s.params[k])+(goal-(this[k]??s.params[k]))*rate;
      out.params[k]=this.mix(k,s.params[k],this[k],d,dt);
    }
    for (const k of scalarKeys) {
      const goal=(t?.[k]??s[k])*(.45+v);
      this[k]=(this[k]??s[k])+(goal-(this[k]??s[k]))*rate;
      out[k]=this.mix(k,s[k],this[k],d,dt);
    }
    const accents=d.ambient?s.macros:d.analyzer.structure?.blend?.(dt,s.macros,p.response)??s.macros;
    for (const k in s.macros) {
      const amount=k==='energy'?v*.46:k==='drama'?v*.64*p.drama:k==='air'?(1-v)*.21:v*.12;
      out.macros[k]=this.mix('macro.'+k,s.macros[k],Math.min(p.intensity,accents[k]+amount),d,dt);
    }
    for (const k of effects) {
      const key='fx.'+k;
      out.fixedFx[k]=d.blocked(key)||d.blocked('look')||d.routes?.some(r=>r.enabled && r.target===key);
      const goal=k===d.effect?v*.48:0;
      this[key]=(this[key]??0)+(goal-(this[key]??0))*rate;
      out.fx[k]=this.mix(key,s.fx[k],this[key],d,dt);
    }
    out.fx.strobe=s.fx.strobe;
    return out;
  }
}
