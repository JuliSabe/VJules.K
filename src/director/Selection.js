import { catalog } from './Profiles.js';
import { isTheme,workAt } from '../visual/Works.js';
import { byScene, Sequence } from '../generative/Composition.js';
import { styles } from '../generative/styles.js';

// Estadísticas de sesión y bitácora reciente separadas. No guardar cuadros.
export class VisualMemory {
  stats=new Map();
  active=new Map();
  history=[];
  // Registro circular de decisiones; 16.384 entradas cubren ocho horas
  // incluso con una decisión cada dos segundos.
  journal=[];
  writes=0;
  record(values,now) {
    for (const key in values) {
      const value=values[key], old=this.active.get(key);
      if (old?.value===value) continue;
      if (old) {
        old.seconds+=now-old.since;
        old.last=now;
        this.active.delete(key);
      }
      if (value==null) continue;
      const id=`${key}:${value}`;
      const item=this.stats.get(id) ?? {value,count:0,seconds:0};
      item.count++;
      item.since=item.last=now;
      this.stats.set(id,item);
      this.active.set(key,item);
    }
  }
  fatigue(key,value,now) {
    const item=this.stats.get(`${key}:${value}`);
    if (!item) return 0;
    const on=this.active.get(key)===item;
    const exposure=item.seconds+(on?now-item.since:0);
    return Math.exp(-(on?0:now-item.last)/150)*(.7+.3*Math.min(1,exposure/180))+
      .15*Math.min(1,item.count/12);
  }
  log(time,reason) {
    if (this.history.length>=80) this.history.shift();
    this.history.push({time:Math.floor(time),reason});
  }
  decision(time,values) {
    this.journal[this.writes++%16384]={time,...values};
  }
}

export function identity(index) {
  const [universe,family,movement,material]=catalog[index];
  return {scene:index,universe,family,movement,material};
}

// Mantener una transición compatible con ambas obras y reservar la ruptura
// en teselas para pasajes enérgicos. El mezclador manual conserva su modo.
export function transitionFor(d,from,to) {
  const out=workAt(from),incoming=workAt(to);
  const modes=(incoming??out)?.transitions.filter(mode=>!out || out.transitions.includes(mode));
  if(!modes?.length)return;
  const peak=d.music.drop || d.music.section==='climax';
  const drive=peak?1:d.intensity;
  const levels={tide:.26,strata:.54,shatter:.97};
  let best=Infinity,chosen;
  for(const mode of modes){
    const score=Math.abs(levels[mode]-drive)+
      .46*d.p.creativity*d.memory.fatigue('blend',mode,d.now);
    if(score<best){best=score;chosen=mode;}
  }
  return chosen;
}

export function rank(d,count) {
  const {p,now,memory,music,pressure,state:s}=d;
  const rows=[];
  for (let i=0;i<Math.min(count,catalog.length);i++) {
    const [universe,family,movement,material,energy,cost]=catalog[i];
    const required=!p.scenes.includes(s.curScene) || !p.themes && isTheme(s.curScene);
    const peak=music.drop || music.section==='climax' || music.phrase && music.level>.32;
    const reason=!p.scenes.includes(i)?'perfil':
      d.failed.has(i)?'fallo':i===s.curScene?'actual':
      isTheme(i) && !p.themes?'temáticas desactivadas':
      pressure && cost>1?'carga':
      isTheme(i) && !d.forced && !required && (music.level<.23 || now-d.lastTheme<360 ||
        d.analyzer.music && !peak && p.scenes.some(j=>!isTheme(j)))?'reserva temática':'';
    if (reason) { rows.push({i,reason}); continue; }
    const fatigue=memory.fatigue('scene',i,now)*2+
      memory.fatigue('transition',`${s.curScene}:${i}`,now)*p.creativity+
      memory.fatigue('family',family,now)*.65+memory.fatigue('material',material,now)*.4+
      memory.fatigue('movement',movement,now)*.45+memory.fatigue('universe',universe,now)*.28;
    const same=universe===catalog[s.curScene][0];
    const continuity=same?(now-d.universeSince>300?-1:p.coherence):0;
    const fit=1-Math.abs(energy-d.intensity);
    const id=workAt(i)?.id;
    const affinity=id==='esclusa'&&music.section==='build'||id==='exilio'&&peak||
      id==='medula'&&music.section==='break'||id==='fase'&&d.analyzer.music?.rhythm?.syncopation>.42||
      id==='calado'&&music.phrase||id==='bloom'&&music.section==='build';
    const score=fit*2+(affinity?.83:0)+continuity-fatigue*(.6+p.creativity)+d.rand()*p.creativity
      -cost*(s.profile==='eco'?.25:.07);
    rows.push({i,score,reason:`afinidad ${fit.toFixed(2)}, fatiga ${fatigue.toFixed(2)}, costo ${cost}`});
  }
  rows.sort((a,b)=>(b.score??-Infinity)-(a.score??-Infinity));
  d.ranking=rows;
  return rows.find(row=>Number.isFinite(row.score))?.i;
}

export function paletteFor(d,i) {
  const variants=d.variantsFor?.(i);
  const allowed=d.p.palettes.filter(k=>!variants?.length || variants.includes(k));
  const keys=allowed.length?allowed:d.p.palettes;
  const style=styles[d.p.style];
  let best=-Infinity, result;
  for (const key of keys) {
    const score=(style.palettes.includes(key)?d.p.coherence:0)+d.rand()*.35-
      d.memory.fatigue('palette',key,d.now)*1.6;
    if (score>best) { best=score; result=key; }
  }
  return result;
}

export function composition(spec,c,seed) {
  return {shape:spec.shapes[c.shape],camera:spec.cameras[c.camera],seed,
    composition:`${spec.id}/${c.shape}/${c.camera}/${c.turns}`,pattern:`${spec.id}/${c.turns}`};
}

// Sólo preparar un canal invisible. Nunca cambiar la semilla a mitad de un morph.
export function prepare(d,index) {
  const spec=byScene.get(index);
  if (!spec || d.blocked(spec.id)) return;
  const s=d.state, base=s[spec.id], seq=new Sequence(spec);
  let best=Infinity, config;
  for (let i=0;i<5;i++) {
    const value={...base,style:d.p.style,seed:Math.floor(d.rand()*4294967296)};
    const fields=composition(spec,seq.sample(value,0).from,value.seed);
    const cost=d.memory.fatigue('composition',fields.composition,d.now)*2+
      d.memory.fatigue('camera',fields.camera,d.now)+d.memory.fatigue('shape',fields.shape,d.now);
    if (cost<best) { best=cost; config=value; }
  }
  d.recipes.set(spec.id,config);
  s[spec.clock]=0;
}
