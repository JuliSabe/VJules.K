import { randomStream } from '../generative/Composition.js';
import { workAt } from './Works.js';
import { Flock } from './Flock.js';
import { interpret } from './Interpretation.js';
import { FusionScore } from './Fusion.js';

const unit=x=>Math.max(0,Math.min(1,x));
const smooth=x=>x*x*(3-2*x);
const follow=(a,b,dt,t)=>a+(b-a)*(1-Math.exp(-dt/t));

// Plano y transformación se eligen una vez. El render consume una vista
// compacta, incluso si la ventana de control no está dibujando.
export class Score {
  constructor(work,seed) {
    this.work=work;
    this.rand=randomStream(seed);
    this.history=[];
    this.seconds=this.accumulator=0;
    if(work.budget.agents) this.flock=new Flock(work.budget.agents,seed);
    this.speed=new Float32Array(32);
    this.view={seed,time:0,form:0,from:0,to:0,morph:0,shot:0,previous:0,pan:0,
      accent:0,addition:0,light:0,dolly:0,drive:.35,register:0,bass:0,mid:0,treble:0,
      strike:0,sync:0,anticipation:0,phrase:0,tide:0,complexity:.8,travel:1,pigment:1,
      wave:new Float32Array(32),birds:this.flock?.data};
    this.choose(null);
    const v=this.view;
    v.from=v.form=v.to;
    v.previous=v.shot;
    v.addition=v.accent;
    this.duration=0; // El primer plano ya está compuesto; no descontar tiempo de exposición.
  }
  choose(d,m,rate=1) {
    const w=this.work,v=this.view;
    const goal=d?.intensity??v.drive;
    const section=m && m.confidence.section>=.6?m.section:'';
    const rest=section==='break'||section==='silence';
    const peak=section==='climax'||section==='drop';
    const framing=d && (rest || peak) && !d.reduced;
    const distance=framing?(rest?0:1):goal;
    let cost=Infinity,choice;
    for(let f=0;f<w.forms.length;f++) for(let s=0;s<w.shots.length;s++) {
      const key=`${f}/${s}`;
      const bias=Math.abs(s/Math.max(1,w.shots.length-1)-distance)*(framing?3:1);
      const fatigue=d?.memory.fatigue('composition',w.id+'/'+key,d.now)??0;
      const score=(v.to===f?5:0)+(v.shot===s?2:0)+
        (this.history.includes(key)?3:0)+bias+fatigue+this.rand()*(.25+(d?.p.creativity??.6));
      if(score<cost) { cost=score; choice={f,s,key}; }
    }
    this.history.push(choice.key);
    if(this.history.length>6) this.history.shift();
    v.from=v.to; v.to=choice.f; v.previous=v.shot; v.shot=choice.s;
    const target=section==='break'?0:section==='climax'||section==='drop'?2:v.sync>.22?1:-1;
    v.accent=target>=0 && target<w.accents.length?target:
      (v.accent+1+(this.rand()>.6?1:0))%w.accents.length;
    this.seconds=0;
    this.pending=false;
    this.duration=4+6*(1-goal);
    this.elapsed=0;
    // Fijar el tiempo de viaje al salir. El reloj del Director sigue decidiendo
    // la exposición, pero un cambio de velocidad no estira un plano medido.
    this.measured=!!d && m?.confidence.tempo>=.65 && m.bpm>=60 && m.bpm<=210;
    if(this.measured){
      const four=240/m.bpm;
      const seconds=this.duration/Math.max(.75,rate);
      this.duration=four*Math.max(1,Math.min(6,Math.round(seconds/four)));
    }
    if(d) {
      const record={shape:w.forms[v.to],camera:`${w.id}/${v.shot}`,composition:w.id+'/'+choice.key,
        mutation:w.accents[v.accent]};
      d.memory.record(record,d.now);
      d.memory.decision(d.now,{scene:d.state.curScene,...record});
    }
  }
  physics(dt) {
    const v=this.view,a=v.wave,b=this.speed;
    this.accumulator+=dt;
    while(this.accumulator>=1/30) {
      this.accumulator-=1/30;
      for(let i=0;i<32;i++) b[i]=.955*b[i]+.27*(a[(i+31)%32]+a[(i+1)%32]-2*a[i])-.025*a[i];
      for(let i=0;i<32;i++) a[i]+=b[i];
      this.flock?.step(1/30,v);
      if(this.flock) v.birds=this.flock.data;
    }
  }
  advance(dt,m,c,state,d) {
    const v=this.view, f=m.features,b=m.bands,e=m.events,q=m.confidence;
    const study=this.work.study;
    const gain=study&&(state.dryRun||m.status==='demo')?0:c.response*f.quality*(d?.p.response??1);
    const rate=state.auto?state.directorRate:state.manualMotion?1:0;
    const section=q.section>=.6&&(!study||gain>0)?m.section:'';
    const building=section==='build',quiet=section==='break'||section==='silence';
    const pulse=q.phase>=.62 && m.next!=null?unit(1-(m.next-m.time)/.16)*gain:0;
    v.anticipation=follow(v.anticipation,pulse,dt,.07);
    v.strike=Math.max(v.strike*Math.exp(-dt/.24),e.transient?q.transient*gain:0);
    v.phrase=Math.max(v.phrase*Math.exp(-dt/3),e.phrase && q.phrase>.55?gain:0);
    const voice=this.work.voice;
    v.bass=follow(v.bass,gain*voice.bass*(.6*b.sub+.4*b.bass),dt,.34);
    v.mid=follow(v.mid,gain*voice.mid*(b.lowMid+b.mid)*.5,dt,.65);
    v.treble=follow(v.treble,gain*voice.treble*(b.highMid+b.air)*.5,dt,.13);
    v.sync=follow(v.sync,gain*m.rhythm.syncopation*q.tempo,dt,2);
    v.tide=follow(v.tide,gain*(f.trend+.45*f.long),dt,4);
    const accent=building ? .18 : section==='climax' ? .3 : 0;
    const energy=quiet ? .08 : unit((d?.intensity??.26)+gain*(.36*f.intensity+accent));
    v.drive=follow(v.drive,energy,dt,1.6);
    v.light=follow(v.light,gain*(.3*f.spread+f.medium*.5+.2*f.long)+.28*v.phrase,dt,5);
    v.complexity=c.complexity;
    v.travel=c.travel;
    v.pigment=c.pigment;
    v.harmony=c.harmony;
    v.addition=follow(v.addition,c.focus>=0?c.focus:v.accent,dt,1.7);
    if(study) interpret(this,dt,m,c,state,d,gain,section);
    if(!state.auto && rate<=0) return;
    if((e.beat && q.beat>.55) || (e.offbeat && q.offbeat>.55) || (e.transient && q.transient>.7))
      this.speed[(v.register++*7)%32]+=gain*(e.offbeat ? .24 : .48);
    const step=dt*rate;
    const motion=study&&c.mood!==1?.095+.94*v.drive+.34*v.impact:.42+.5*v.drive;
    v.time+=dt*state.visual.params.speed*(motion+.21*v.sync);
    this.physics(dt);
    if(rate<=0 || d?.hold) return;
    // La cámara sigue la envolvente larga. Un golpe aislado no cambia de plano.
    const live=!state.dryRun && m.status!=='demo' && m.status!=='interrupted' && f.quality>=.25 && gain>0;
    const push=quiet?-.45:building?.65:section==='drop'||section==='climax'?1:0;
    v.dolly=follow(v.dolly,live?Math.max(-1,Math.min(1,gain*(push+.55*v.tide))):0,dt,2.4);
    this.seconds+=step;
    this.elapsed+=this.measured?dt:step;
    const due=this.seconds>=c.period;
    const phrase=live && e.phrase && q.phrase>.55 && this.seconds>c.period*.65;
    const boundary=live && e.boundary && q.boundary>.6 && this.seconds>c.period*.75;
    const onPulse=live && q.tempo>=.65 && !quiet && this.seconds<c.period+2;
    if(this.elapsed>=this.duration && !state.mixAnimating && !d?.blocked('look') &&
       (this.pending || phrase || boundary ||
        due && (!onPulse || e.beat && q.beat>.55) && (!building || this.seconds>c.period*1.5)))
      this.choose(d,live?m:null,rate);
    const p=this.duration?unit(this.elapsed/this.duration):1;
    v.morph=smooth(p);
    v.pan=p*p*p*(10+p*(6*p-15));
    v.form=v.from+(v.to-v.from)*v.morph;
  }
}

export class VisualClock {
  scores=new Map();
  fusion=new FusionScore();
  advance(dt,state,music,director) {
    if(state.blackout || state.live.frozen) return;
    state.fusionFrame=this.fusion.advance(dt,state.fusion,music,state.auto?director:null,
      workAt(state.curScene)?.id,state.dryRun);
    if(state.mixAnimating&&state.fusionFrame)state.fusionFrame.link=false;
    this.channel(state.sceneA,dt,state,music,director);
    if(state.sceneB!==state.sceneA) this.channel(state.sceneB,dt,state,music,director);
  }
  channel(i,dt,s,m,d) {
    const work=workAt(i);
    if(!work) return;
    const c=s.studio[work.id];
    let score=this.scores.get(i);
    if(!score || score.view.seed!==c.seed || score.config!==c) {
      score=new Score(work,c.seed);
      score.config=c;
      this.scores.set(i,score);
    }
    if(s.visualCue===i) { score.pending=true; s.visualCue=null; }
    score.advance(dt,m,c,s,s.auto && s.curScene===i?d:null);
    s.artFrames[i]=score.view;
  }
}
