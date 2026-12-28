import { SpectrumAnalyzer } from './SpectrumAnalyzer.js';
import { TempoTracker } from './TempoTracker.js';
import { unit } from '../config/performance.js';
import { rhythmicBalance } from './Features.js';
import { Arrangement } from './Arrangement.js';

// Vista reutilizada: los eventos duran un tick; "next" es tiempo de performance
// en segundos. La fase del transporte sigue disponible aun sin detección.
export class AudioEngine extends SpectrumAnalyzer {
  tempo=new TempoTracker();
  arrangement=new Arrangement();
  lastStructure=-Infinity;
  music={features:this.features, rhythm:this.tempo.rhythm, bands:this.bands,
    confidence:{}, events:{}, stats:{ms:0,maxMs:0,hz:0,gaps:0,beats:0,attacks:0,active:0,locked:0,phrases:0,boundaries:0}};
  ticks=0;
  windowStart=0;
  lastTick=null;
  tick(dt,params,now=performance.now()/1000) {
    const begin=performance.now();
    const {features:f,tempo:t,music:m,structure:s}=this;
    const {stats,events,confidence}=m;
    if(this.lastTick!==null && now-this.lastTick>.1) {
      stats.gaps++;
      if(now-this.lastTick>.5) this.resetCalibration();
    }
    this.lastTick=now;
    this.update(dt,params);
    const demo=f.status==='demo';
    t.update(dt,this,{audioActive:!demo,now});
    if(this.generation!==this.calibrationId || f.status==='interrupted' && m.status!=='interrupted') {
      this.generation=this.calibrationId;
      s.reset(this.sourceKey);
      stats.beats=stats.attacks=stats.active=stats.locked=0;
      stats.phrases=stats.boundaries=0;
      stats.lastPhrase=null;
      this.arrangement.reset();
      this.lastStructure=-Infinity;
      this.lastBeat=null;
    }
    const r=t.rhythm;
    const valid=f.quality>=.25;
    const clock=demo || t.manualBpm!=null;
    m.detectedBpm=!clock && valid && t.detectedBpm && (r.bpm || t.periodicity.strength>.12)
      ? t.detectedBpm : null;
    confidence.tempo=clock?1:valid?t.confidence:0;
    confidence.phase=clock?1:valid?r.phaseConfidence:0;
    confidence.meter=demo?1:!clock && t.locked?Math.min(r.meterConfidence,confidence.phase):0;
    confidence.phrase=demo?1:valid && (clock || t.locked)?Math.min(r.phraseConfidence,confidence.phase):0;
    m.status=f.status;
    m.time=now;
    m.bpm=t.bpm;
    m.inputDb=demo?null:this.inputDb;
    m.energy=this.energy;
    m.tension=this.tension;
    m.source=demo && !t.manualBpm?'demo':t.source;
    m.phase=t.phase;
    m.meter=demo?4:confidence.meter>.52?r.meter:null;
    m.next=clock?now+(1-t.phase)*60/t.bpm:r.next;
    events.clock=t.beat!==this.lastBeat && this.lastBeat!=null && confidence.phase>=.62;
    this.lastBeat=t.beat;
    events.beat=valid && (demo?events.clock:clock?f.onset>.45 && Math.min(t.phase,1-t.phase)<.14:r.beat);
    events.offbeat=valid && (clock?f.onset>.45 && Math.abs(t.phase-.5)<.14:r.offbeat);
    events.bar=demo?events.clock && t.beat%4===0:confidence.meter>.52 && r.bar;
    events.phrase=demo?events.clock && t.beat%16===0:confidence.phrase>.55 && r.phrase;
    const aligned=!demo && valid && (clock || t.locked)
      ? Math.min(t.phrases.boundary,confidence.phase):0;
    const spectral=demo?0:this.arrangement.sample(dt,f);
    confidence.boundary=Math.max(aligned,spectral);
    // Un cambio puede aparecer primero en la rejilla y después en el espectro.
    events.boundary=!events.phrase && confidence.boundary>.6 && now-this.lastStructure>=4;
    if(events.boundary || events.phrase) this.lastStructure=now;
    if(events.boundary) stats.boundaries++;
    if(events.phrase && !demo){
      stats.phrases++;
      stats.lastPhrase={time:now,confidence:confidence.phrase,
        period:r.bar?null:t.phrases.period};
    }
    events.transient=f.onset>.45;
    events.kick=f.kick>.5;
    if(events.beat) stats.beats++;
    if(events.transient) stats.attacks++;
    if(!clock && valid) {
      stats.active+=dt;
      if(confidence.tempo>=.62) stats.locked+=dt;
    }
    confidence.transient=f.onset;
    confidence.kick=f.kick;
    confidence.beat=events.beat?Math.min(confidence.phase,demo?1:clock?f.onset:r.beatStrength):0;
    confidence.offbeat=events.offbeat?Math.min(confidence.phase,f.onset):0;
    s.update(dt,t.bpm,this);
    m.section=s.section;
    confidence.section=s.section==='silence' && f.status==='silence'?1:s.confidence;
    events.drop=s.dropNow && confidence.section>=.65;
    confidence.drop=events.drop?confidence.section:0;
    const cost=performance.now()-begin;
    stats.ms+=(cost-stats.ms)*(1-Math.exp(-dt));
    stats.maxMs=Math.max(stats.maxMs,cost);
    if(!this.ticks) this.windowStart=now;
    this.ticks++;
    if(now-this.windowStart>=1) {
      stats.hz=(this.ticks-1)/(now-this.windowStart);
      this.ticks=0;
    }
    return m;
  }
}

// Compatibilidad para integraciones que todavía inyectan sólo envolventes.
export function legacyReading(a,s,tempo) {
  const section=a.capture?.interrupted?'silence':a.structure?.section??'groove';
  const features={intensity:unit(a.energy)};
  features.balance=rhythmicBalance(features,a);
  return {section,features,
    confidence:{tempo:s.bpmSource!=='auto'?1:unit(tempo?.confidence),section:1},
    events:{drop:!!a.structure?.dropNow}};
}
