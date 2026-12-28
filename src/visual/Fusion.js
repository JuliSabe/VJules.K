// La composición sobrevive al cambio de sujeto. Los valores de edición se
// guardan por separado de la interpretación temporal del director.
export const materials=['Propio','Tinta mineral','Porcelana','Cobre','Papel','Obsidiana'];
export const routes={
  amount:'Presencia',flow:'Corriente',lines:'Trama',relief:'Estratos',
  erosion:'Erosión',mist:'Bruma',light:'Luz rasante',zoom:'Acercamiento'
};
const keys=Object.keys(routes);
export const recipes=[
  ['Tinta magnética','fase',1,.87,.95,.52,.06,.12,.08,.28,.14],
  ['Flor líquida','bloom',1,.97,.86,.07,.08,.03,.36,.55,.35],
  ['Escultura estratificada','exilio',4,.96,0,.19,.98,.05,.26,.57,.22],
  ['Arquitectura óptica','esclusa',2,.83,0,.95,.21,0,.19,.39,.08],
  ['Erosión','exilio',5,.95,.98,.04,.09,1,.25,.74,.19],
  ['Botánica topográfica','bloom',4,.94,0,.54,.89,.06,.25,.32,.22],
  ['Grabado submarino','medula',3,.71,.51,.78,.41,.08,.12,.48,.12],
  ['Delta de cobre','calado',3,.74,.86,.12,.38,.23,.06,.39,.1],
  ['Vigilia','bloom',2,.91,.12,.04,.13,0,.64,.25,.13],
  ['Bajorrelieve','exilio',3,.85,.06,.28,.59,.08,.17,.52,.22]
].map(([name,subject,material,...values])=>({name,subject,material,
  ...Object.fromEntries(keys.map((key,i)=>[key,values[i]]))}));
const unit=x=>Math.min(1,Math.max(0,x));
export function fusionConfig(raw){
  const c={enabled:raw?.enabled===true,evolve:raw?.evolve!==false,link:raw?.link===true,
    material:Number.isInteger(raw?.material)&&materials[raw.material]?raw.material:0,
    locks:{}};
  for(const key of keys)c[key]=Number.isFinite(raw?.[key])?unit(raw[key]):key==='amount'?.85:0;
  c.prepared=c.enabled || raw?.prepared===true;
  for(const k of ['subject','material',...keys])c.locks[k]=raw?.locks?.[k]===true;
  return c;
}
export function applyRecipe(c,r){
  c.enabled=true;
  c.prepared=true;
  c.revision=(c.revision??0)+1;
  for(const k of ['material',...keys])if(!c.locks[k])c[k]=r[k];
}
export function stabilize(c,v){
  if(v&&c.enabled&&c.evolve){
    for(const k of keys)if(!c.locks[k])c[k]=v[k];
    if(!c.locks.material)c.material=v.weights.indexOf(Math.max(...v.weights));
  }
  c.evolve=false;
}

export function fusionMode(c){
  return !c.enabled?'off':c.evolve?'auto':'manual';
}

// El selector del show manda sobre los looks y el banco. Sólo los proyectos
// y snapshots completos restauran también el modo de operación.
export function recallFusion(raw,current){
  const next=fusionConfig(raw);
  next.enabled=current.enabled;
  next.evolve=current.evolve;
  return next;
}

export function setFusionMode(state,mode,subject){
  const c=state.fusion;
  if(!['off','manual','auto'].includes(mode) || fusionMode(c)===mode)return;
  if(mode==='off'){
    c.prepared=true;
    c.enabled=false;
    state.fusionFrame=null;
  }else{
    if(!c.prepared && !c.material && !c.link && !keys.some(k=>k!=='amount' && c[k]))
      applyRecipe(c,recipes.find(r=>r.subject===subject)??recipes[0]);
    if(mode==='manual')stabilize(c,state.auto && state.fusionFrame?.directed?state.fusionFrame:null);
    else c.evolve=true;
    c.enabled=true;
    c.prepared=true;
  }
  c.revision=(c.revision??0)+1;
}
export function savedFusions(data,count){
  return Array.isArray(data)?data.filter(p=>typeof p?.name==='string'&&Number.isInteger(p.scene)&&
    p.scene>=0&&p.scene<count).slice(0,48).map(p=>({name:p.name.slice(0,36),scene:p.scene,
      config:fusionConfig(p.config),b:Number.isInteger(p.b)&&p.b>=0&&p.b<count?p.b:-1,
      fade:Number.isFinite(p.fade)?unit(p.fade):0})):[];
}
export class FusionScore {
  frame={weights:[1,0,0,0,0,0],time:0,hit:0,side:0,energy:0,phrase:0,balance:0,swing:0};
  history=[];
  age=0;
  choose(d,section,subject){
    const rest=section==='break'||section==='silence'||d?.phase==='Resolución';
    const peak=section==='drop'||section==='climax';
    const energy=rest?.08:peak?.95:d?.intensity??this.frame.energy;
    let best=Infinity;
    const diversity=d?.p?.creativity??.6;
    // Recuperar la materia del pasaje rítmico al salir del contraste.
    // La luz y el movimiento se recalculan con la lectura actual.
    const reprise=this.departed && section==='groove' && this.motif && (d?.p?.coherence??0)>=.5;
    for(const r of recipes){
      if(reprise && r!==this.motif)continue;
      const cost=Math.abs(energy-(.37*r.flow+.3*r.lines+.22*r.relief+.3*r.erosion))+
        (this.history.includes(r.name) ? .3+diversity : 0)+(this.target?.material===r.material?.32:0)+
        (r.subject===subject?-.32:0)+(rest?r.lines*.7-r.mist*.35:0)+
        (d?.pressure?r.flow:0)+(d?.memory?.fatigue('fusion',r.name,d.now)??0)*.35;
      if(cost<best){best=cost;this.next=r;}
    }
    if(section==='groove'){
      this.motif=this.next;
      this.departed=false;
    }
    // El perfil aporta el punto de partida; combinar de forma independiente
    // el movimiento, la textura y la luz según el pasaje y la exposición.
    const move=unit(.32+energy*.88+this.frame.side*.25+.22*this.frame.balance);
    const grain=unit(1-.43*this.next.relief-.26*this.next.flow);
    this.target={...this.next,
      flow:d?.pressure?0:unit(this.next.flow*move+.17*this.frame.energy),
      lines:unit(this.next.lines*grain*(rest?.28:1)+.19*this.frame.swing),
      mist:unit(this.next.mist+.49*(1-energy)),
      light:unit(this.next.light+.23*this.frame.phrase),
      erosion:unit(this.next.erosion*move*(rest?.2:1)),
      zoom:unit(this.next.zoom+.16*energy-.1*this.next.flow)};
    this.history.unshift(this.target.name);
    this.history.length=Math.min(4,this.history.length);
    this.base={...this.config};
    this.age=0;
    d?.memory?.record({fusion:this.target.name},d.now);
    d?.memory?.decision(d.now,{fusion:this.target.name,subject,section,reprise:!!reprise});
  }
  advance(dt,c,m,d,subject,dry=false){
    const requested=d?.fusionVariation===c && !!c;
    if(d?.fusionVariation)d.fusionVariation=null;
    if(!c?.enabled){
      if(this.active){
        this.target=null;
        this.age=0;
        this.active=false;
        this.section=this.previousEnergy=undefined;
        this.motif=null;
        this.departed=false;
        Object.assign(this.frame,{hit:0,side:0,energy:0,phrase:0,balance:0,swing:0});
        d?.memory?.record({fusion:null},d.now);
      }
      return null;
    }
    const v=this.frame, e=m.events,q=m.confidence,f=m.features;
    const auto=d&&c.evolve;
    const gain=dry||['demo','interrupted','calibrating'].includes(m.status)||m.section==='silence'?0:
      unit((f.quality??0)*(auto?d.p?.response??1:1));
    const section=gain>0&&q.section>=.6?m.section:'';
    const phrase=gain&&e.phrase&&q.phrase>.55;
    const drop=gain&&e.drop&&q.section>=.65;
    const reset=this.config!==c||this.version!==c.revision;
    const scene=d?.state?.curScene;
    if(reset || !auto || this.subject!==subject || this.scene!==scene || this.track!==d?.track?.number){
      this.motif=null;
      this.departed=false;
      this.subject=subject;
      this.scene=scene;
      this.track=d?.track?.number;
    }
    if(reset){
      this.age=0;
      this.target=null;
      this.section=this.candidate=section;
      this.dwell=0;
      this.previousEnergy=undefined;
      this.config=c;
      this.version=c.revision;
    }
    if(!auto)this.target=null;
    if(!auto || !d.hold){
      if(auto && gain>=.25)this.age+=dt*(d.p?.speed??1);
      else if(!auto)this.age=0;
      v.time+=dt*(.23+.82*v.energy);
      if(this.candidate!==section){this.candidate=section;this.dwell=0;}
      this.dwell+=dt;
      const changed=section && section!==this.section && (drop || this.dwell>=.75);
      if(changed){
        this.section=section;
        if(this.motif && ['break','build','climax','drop'].includes(section))this.departed=true;
      }
      const musical=gain>=.25 && ((drop&&this.age>5) ||
        (this.age>11&&(phrase||e.boundary||changed)) ||
        this.age>30&&Math.abs(v.energy-(this.previousEnergy??0))>.13);
      if(auto && (requested || musical) && !d.blocked?.('look') && !d.state?.mixAnimating){
        this.choose(d,drop?'drop':this.section,subject);
        this.blend=q.tempo>=.65 && m.bpm>0?
          Math.max(.8,Math.min(4,(drop?3:6)*60/m.bpm)):2.7;
        this.previousEnergy=v.energy;
      }
    }
    v.hit=Math.max(v.hit*Math.exp(-dt/.18),gain*Math.max(q.kick||0,e.beat?q.beat||0:0,e.transient?(q.transient||0)*.65:0));
    v.side=Math.max(v.side*Math.exp(-dt/.33),gain*(e.offbeat?q.offbeat||0:0));
    v.phrase=Math.max(v.phrase*Math.exp(-dt/2.6),drop?1:phrase?.7:0);
    v.energy+=(gain*(f.intensity||0)-v.energy)*(1-Math.exp(-dt/.82));
    const bass=f.low??0,drums=f.percussion??0;
    const balance=(bass-drums)/(.12+bass+drums);
    v.balance+=(gain*balance-v.balance)*(1-Math.exp(-dt/1.35));
    v.swing+=(gain*(m.rhythm?.syncopation??0)*(q.tempo??0)-v.swing)*(1-Math.exp(-dt/2));
    const target=this.target??c;
    v.directed=!!this.target;
    const manual=this.active?1-Math.exp(-dt/.18):1;
    const speed=!this.target?manual:d.hold?0:1-Math.exp(-dt/this.blend);
    for(const k of keys){
      // Una edición de fader o MIDI sólo toma esa ruta hasta la próxima decisión.
      if(this.target && c[k]!==this.base[k])this.base[k]=null;
      const direct=!this.target || c.locks[k] || k==='amount' || this.base[k]===null;
      const value=direct?c[k]:target[k];
      v[k]=(v[k]??value)+(value-(v[k]??value))*(direct?manual:speed);
    }
    if(this.target && c.material!==this.base.material)this.base.material=null;
    const own=!this.target || c.locks.material || this.base.material===null;
    const material=own?c.material:target.material;
    v.weights.forEach((x,i)=>v.weights[i]+=((i===material?1:0)-x)*(own?manual:speed));
    v.name=this.target?.name??materials[material];
    v.link=c.link;
    this.active=true;
    return v;
  }
}
