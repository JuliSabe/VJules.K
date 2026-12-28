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
    this.beat=status!=='demo' && !quiet && events.beat && confidence.beat>=.55;
    this.phrase=!!events.phrase;
    this.boundary=!quiet && !!events.boundary;
    this.drop=events.drop && !quiet;
    return this;
  }
}

// Una pausa, un drop o un cambio de BPM por sí solos no identifican otro tema.
export class TrackReading {
  number=1;
  age=0;
  stable=0;
  contrast=0;
  mark(reason){
    this.number++;
    this.reason=reason;
    this.age=this.stable=this.contrast=0;
    this.bpm=this.candidate=null;
    return reason;
  }
  update(dt,a){
    const m=a.music;
    if(!m || m.status==='demo' || m.status==='interrupted' || m.features.quality<.25 ||
       m.section==='silence' || m.section==='calibrating'){
      this.stable=this.contrast=0;
      return;
    }
    const file=a.capture?.player?.src;
    const changed=file && this.file && file!==this.file;
    this.file=file;
    if(changed) return this.mark('Archivo nuevo');
    this.age+=dt;
    // Para archivos conocemos el origen; una búsqueda no cambia de tema.
    if(file) return;
    this.contrast=m.events.boundary || (m.section==='transition' && m.confidence.section>=.65)
      ? 18:Math.max(0,this.contrast-dt);
    if(m.source!=='auto' || m.confidence.tempo<.68 || !m.bpm){
      this.stable=0;
      return;
    }
    if(!this.candidate || Math.abs(m.bpm-this.candidate)>2){
      this.candidate=m.bpm;
      this.stable=0;
    }
    this.stable+=dt;
    if(this.stable<6) return;
    if(!this.bpm){ this.bpm=this.candidate; return; }
    const ratio=this.candidate/this.bpm;
    if(Math.abs(ratio-1)<.08){this.bpm=this.candidate;return;}
    if(this.age>=30 && this.contrast>0 && Math.abs(ratio-2)>.08 && Math.abs(ratio-.5)>.04)
      return this.mark('Cambio probable de tema');
  }
}
