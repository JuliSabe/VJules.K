import { rhythms } from './Profiles.js';
import { unit } from '../config/performance.js';
import { legacyReading } from '../audio/AudioEngine.js';

export class MusicReading {
  weight=.5; level=0; energy=0; confidence=0; silence=0; signal=0;
  section='intro'; candidate=''; dwell=0;
  update(dt,a,s,p,tempo) {
    const {section,features:f,events,confidence,status}=a.music??legacyReading(a,s,tempo);
    const quiet=section==='silence'||section==='calibrating'||status==='interrupted';
    this.silence=quiet?this.silence+dt:0;
    this.signal=quiet?0:this.signal+dt;
    const candidate=confidence.section>=.5 || quiet?section:'intro';
    if (this.candidate!==candidate) { this.candidate=candidate; this.dwell=0; }
    this.dwell+=dt;
    if (this.dwell>.65 || events.drop) this.section=candidate;
    const weight=p.music==='multi' ? .2+.6*f.balance : rhythms[p.music][1];
    this.weight+=(weight-this.weight)*(1-Math.exp(-dt/10));
    const pulse=f.low*this.weight+f.percussion*(1-this.weight);
    const raw=quiet?0:unit(.55*f.intensity+.65*pulse);
    this.energy+=(raw-this.energy)*(1-Math.exp(-dt/.45));
    this.level+=((quiet?0:f.medium??this.energy)-this.level)*(1-Math.exp(-dt/6));
    this.confidence=quiet?0:confidence.tempo;
    this.bar=!!events.bar;
    this.phrase=!!events.phrase;
    this.drop=events.drop && !quiet;
    return this;
  }
}
