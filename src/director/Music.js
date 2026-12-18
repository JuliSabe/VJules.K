import { rhythms } from './Profiles.js';
import { unit } from '../config/performance.js';

export class MusicReading {
  weight=.5; level=0; energy=0; confidence=0; silence=0; signal=0;
  section='intro'; candidate=''; dwell=0; bars=0; phase=0; cooldown=0;
  update(dt,a,s,p,tempo) {
    const b=a.bands ?? {}, structure=a.structure;
    const unavailable=a.capture?.interrupted ||
      (a.capture?.ready && ['suspended','interrupted','closed'].includes(a.capture.audioCtx?.state));
    const section=unavailable ? 'silence' : structure?.section ?? 'groove';
    const quiet=section==='silence'||section==='calibrating';
    this.silence=quiet?this.silence+dt:0;
    this.signal=quiet?0:this.signal+dt;
    if (this.candidate!==section) { this.candidate=section; this.dwell=0; }
    this.dwell+=dt;
    if (this.dwell>.65 || structure?.dropNow) this.section=section;
    const low=.48*unit(b.sub)+.32*unit(b.bass)+.2*unit(a.kick);
    const percussion=.25*unit(a.snare)+.18*unit(a.hat)+.25*unit(b.mid)+
      .12*unit(b.highMid)+.1*unit(b.lowMid)+.1*unit(b.air);
    const weight=p.music==='multi' ? .2+.6*low/(low+percussion+.001) : rhythms[p.music][1];
    this.weight+=(weight-this.weight)*(1-Math.exp(-dt/10));
    const pulse=low*this.weight+percussion*(1-this.weight);
    const raw=quiet?0:unit(.46*unit(a.energy)+.74*pulse+.18*unit(a.tension)+.16*unit(a.flux));
    this.energy+=(raw-this.energy)*(1-Math.exp(-dt/.45));
    this.level+=(this.energy-this.level)*(1-Math.exp(-dt/12));
    const trusted=s.bpmSource!=='auto' || (a.capture && !a.capture.ready && !a.capture.interrupted);
    this.confidence+=( (quiet?0:trusted?1:unit(tempo?.confidence))-this.confidence)*(1-Math.exp(-dt/2));
    this.bar=s.barPhase<this.phase-.5;
    this.phase=s.barPhase;
    if (this.bar) this.bars++;
    this.phrase=this.bar && this.bars%4===0 && this.confidence>.45;
    this.cooldown=Math.max(0,this.cooldown-dt);
    this.drop=!!structure?.dropNow && !this.cooldown && !quiet;
    if (this.drop) this.cooldown=18;
    return this;
  }
}
