import { moods } from './Studies.js';

// Tinte de la paleta, metal, agitación, desplazamiento y articulación.
const treatments=[
  null,[0,0,1,1,1],[.5,.24,.72,.68,.7],[.83,.64,1.23,1.2,1.1],
  [.33,.61,.94,.68,1.15],[.37,.32,.69,1.18,.75],[.22,.92,1.13,.72,1.18],
  [.71,.85,1,1,1],[.64,.09,.45,.8,.55],[.68,.48,.86,1.14,.85],
  [.18,.16,.38,.4,.64],[.55,.74,1.26,1.25,1.2]
];
const unit=x=>Math.max(0,Math.min(1,x));
const glide=(a,b,dt,t)=>a+(b-a)*(1-Math.exp(-dt/t));
function choose(score,d,section) {
  const id=score.work.id;
  const options=section==='break'||section==='silence'||d?.phase==='Resolución'?[8,10,5]:
    section==='build'?[5,9,2]:section==='climax'||section==='drop'?[11,6,3]:
    d?.p.style==='tropical'||d?.p.style==='cumbia'?[3,9,11]:
    id==='exilio'?[6,4,7]:id==='esclusa'?[5,9,8]:id==='medula'?[2,8,3]:[4,10,7];
  if(!d) return options[0];
  const cost=i=>(d.memory.fatigue('treatment',moods[i],d.now)||0)+
    Math.abs(treatments[i][2]-.4-d.intensity*.85)+score.rand()*.15;
  const i=options.map(i=>[i,cost(i)]).sort((a,b)=>a[1]-b[1])[0][0];
  d.memory.record({treatment:moods[i]},d.now);
  return i;
}

export function interpret(score,dt,m,c,state,d,gain,section) {
  const v=score.view,e=m.events,q=m.confidence,f=m.features;
  const original=c.mood===1;
  const live=gain>0 && m.status!=='demo';
  const key=live?section:'';
  const peak=live&&e.drop&&q.section>=.6;
  score.holdTime=(score.holdTime??0)-dt;
  if(c.mood) v.mood=c.mood;
  else if(!v.mood || score.manualMood || (!d?.hold&&!d?.blocked('look')&&
    (peak||score.holdTime<=0&&(score.section!==key||score.shot!==v.shot||score.auto!==!!d)))) {
    v.mood=choose(score,d,peak?'drop':key);
    score.section=key;
    score.shot=v.shot;
    score.auto=!!d;
    score.holdTime=7;
  }
  score.manualMood=c.mood;
  const [tint,metal,stir,travel,punch]=treatments[v.mood];
  const macros=state.visualMacros??{};
  const rest=key==='break'||key==='silence'||d?.phase==='Resolución';
  const amount=live?gain*punch*(rest?.48:1)*(1+.35*(macros.energy??0)):0;
  // Un bajo sostenido no dispara golpes. Detectar su frente aunque todavía
  // no haya confianza de fase, usando la potencia medida antes del AGC.
  const bass=Math.sqrt((f.power?.[0]||0)+(f.power?.[1]||0));
  score.bassFloor=glide(score.bassFloor??bass,bass,dt,.18);
  const rise=unit((bass-score.bassFloor*1.23)/(score.bassFloor+.003));
  const hit=unit(amount*Math.max(e.beat?q.beat:0,q.kick||0,e.transient?q.transient*.65:0,rise*.76)*1.55);
  const side=unit(amount*(e.offbeat?q.offbeat*1.8:e.transient?q.transient*(1.3-(q.kick||0)):0));
  score.hit=Math.max(hit,(score.hit||0)*Math.exp(-dt/.145));
  score.side=Math.max(side,(score.side||0)*Math.exp(-dt/.22));
  v.impact=glide(v.impact??0,original?0:score.hit,dt,.034);
  v.counter=glide(v.counter??0,original?0:score.side,dt,.064);
  v.releaseWave=Math.max((v.releaseWave||0)*Math.exp(-dt/1.65),peak?gain:0);
  v.night=glide(v.night??+!original,+!original,dt,.55);
  v.tint=glide(v.tint??tint,tint,dt,1.6);
  v.metallic=glide(v.metallic??metal,unit(metal+.24*v.phrase+.18*(v.addition-1)),dt,1);
  v.lens=glide(v.lens??0,original?0:c.travel*travel*(v.shot-1+.42*v.phrase),dt,1.6);
  v.tempoTime=(v.tempoTime??0)+dt;
  const energy=live?unit((.88*f.intensity+.65*f.trend+.24*v.bass)*gain+.46*(d?.intensity??0)):0;
  const tilt=key==='build'?-.16:key==='climax'?.16:0;
  v.cut=glide(v.cut??c.cut,c.cut+(original?0:.32*(v.drive-.36)+tilt+.08*(v.addition-1)),dt,.42);
  v.force=glide(v.force??c.force,original?c.force:
    c.force*stir*(.42+energy+.35*(macros.chaos??0))*(.55+.55*c.complexity),dt,.37);
  if(!original) {
    v.drive=glide(score.energy??.12,rest?.055:.07+.9*energy,dt,rest?.85:.39);
    score.energy=v.drive;
  }
}
