import { macros, unit } from '../config/performance.js';

export const SECTIONS = {
  calibrating: 'Calibrando', silence: 'Silencio', intro: 'Intro', groove: 'Ritmo',
  break: 'Pausa', build: 'Subida', drop: 'Drop', climax:'Clímax', transition:'Transición'
};

const accents = {
  intro: { air: .2 },
  groove: { energy: .22 },
  break: { air: .52, drama: .12 },
  build: { energy: .42, drama: .55, chaos: .14 },
  drop: { energy: .88, drama: .7, chaos: .28 },
  climax: {energy:.6, drama:.37}, transition:{air:.25,drama:.1}
};

// Ventanas de un tiempo integradas con el BPM actual. Las correcciones de
// fase de tap/MIDI no pueden repetir ni saltar una ventana.
export class MusicStructure {
  constructor() {
    this.reset();
  }

  reset(source = '', section = 'silence') {
    this.source = source;
    this.section = section;
    this.confidence=section==='silence'?1:0;
    this.pending='';
    this.votes=this.densityRef=this.textureRef=this.baseline=0;
    this.dropNow = false;
    this.cooldown = this.hold = this.quiet = this.active = 0;
    this.rhythmic = false;
    this.level = this.bassRef = this.weak = this.rise = 0;
    this.recent = [];
    this.clearAccents();
    this.clearBeat();
  }

  clearAccents() {
    this.offset = macros();
  }

  clearBeat() {
    this.phase = this.low = this.high = this.peak = 0;
    this.hit = false;
    this.attacks=0;
  }

  update(dt, bpm, analyzer) {
    const { sourceKey, micCalibrating, raw, kick } = analyzer;
    if (this.source !== sourceKey || !!micCalibrating !== (this.section === 'calibrating')) {
      this.reset(sourceKey, micCalibrating ? 'calibrating' : 'silence');
    }
    this.dropNow = false;
    if (micCalibrating || dt <= 0) return;
    const f=analyzer.features;
    const live=f && f.status!=='demo';
    const reliable=!live || f.quality>=.25;
    if(live && f.status==='interrupted') {
      if(this.section!=='silence') this.reset(sourceKey);
      this.confidence=0;
      return;
    }
    if(!reliable) this.confidence=0;
    if(f?.onset>.45) this.attacks++;
    const beats = dt * bpm / 60;
    const low = Math.max(raw.bass, raw.sub, analyzer.micMode ? raw.lowMid * .6 : 0);
    const high = (raw.highMid + raw.air) / 2;
    const energy = .42 * low + .18 * raw.lowMid + .18 * raw.mid + .22 * high;
    this.level += (energy - this.level) * (1 - Math.exp(-dt * 7));
    this.quiet = energy < .028 ? this.quiet + dt : 0;
    if (this.quiet >= .85) {
      if (this.section !== 'silence') this.reset(sourceKey);
      return;
    }
    if (this.section === 'silence') {
      if (this.level < .045) return;
      this.section = 'intro';
      this.confidence=.55;
    }

    this.hold = Math.max(0, this.hold - beats);
    this.cooldown = Math.max(0, this.cooldown - beats);
    // El regreso del bajo se evalúa de inmediato, sin esperar al próximo
    // compás. La preparación requiere varios tiempos de contraste.
    const prepared = this.section === 'build' || (this.section === 'break' && this.weak >= 4);
    const contrast=!live || (f.attack>.5 && (f.trend>.025 || f.short>f.medium*1.12 ||
      f.density>this.densityRef*1.22 || f.flux>.12));
    if (prepared && reliable && contrast && !this.cooldown && kick > .58 && low > Math.max(.32, this.bassRef * .72)
        && energy > .22 && raw.mid + high > .12) {
      this.section = 'drop';
      this.dropNow = true;
      this.confidence=live ? .66+.28*f.attack : 1;
      this.hold = 4;
      this.cooldown = 12;
      this.rhythmic = true;
      this.rise = this.weak = 0;
      this.recent.length = 0;
    }

    this.phase += beats;
    this.low += low * beats;
    this.high += high * beats;
    this.peak = Math.max(this.peak, low);
    this.hit ||= kick > .48 && low > .18;
    if (this.phase >= 1) {
      this.finishBeat(live?f:null,analyzer.tempo?.rhythm);
      // Conservar el excedente temporal sin volver a contar un golpe.
      const extra = this.phase - 1;
      this.clearBeat();
      this.phase = extra;
      this.low = low * extra;
      this.high = high * extra;
    }
  }

  finishBeat(f,r) {
    this.active++;
    const bass = this.low / this.phase * .45 + this.peak * .55;
    const high = this.high / this.phase;
    this.bassRef = Math.max(bass, this.bassRef * .965);
    const weak = !this.hit && bass < Math.max(.14, this.bassRef * .48);
    this.weak = weak ? this.weak + 1 : 0;
    this.recent.push({ high, hit: this.hit, bass, attacks:this.attacks });
    if (this.recent.length > 4) this.recent.shift();
    const hits = this.recent.filter(b => b.hit).length;
    if (hits >= 2 || this.recent.filter(b => b.bass > .25).length >= 3) this.rhythmic = true;
    if (this.hold > 0) return;

    const climbing = this.recent.length === 4 && high > .22 && high - this.recent[0].high > .11;
    this.rise = climbing && this.weak >= 2 ? 3 : Math.max(0, this.rise - 1);
    if(f) {
      const texture=f.centroid/8000+.5*f.spread;
      const delta=texture-this.textureRef;
      const density=f.density-this.densityRef;
      const alpha=1/Math.min(32,this.active);
      this.textureRef+=delta*alpha;
      this.densityRef+=density*alpha;
      this.baseline+=(f.short-this.baseline)*alpha;
      const sparse=f.density<.6*this.densityRef && f.short<this.baseline*.85;
      const rising=this.active>12 && f.trend>.035 && f.short>this.baseline+.045 &&
        (density>.65 || delta>.09);
      const changing=this.active>8 && Math.abs(delta)>.16 && Math.abs(density)>.45 && (r?.stability??0)<.65;
      const recurring=r?.recurrence>.6 || r?.regularity>.54;
      const peak=recurring && this.active>12 && f.intensity>.6 &&
        f.short>this.baseline*1.08 && density>.2;
      const build=(this.weak>=2 && this.rise) || (this.active>6 && rising && !peak);
      const next=build?'build':this.active>5 && (sparse || this.weak>=2 && this.rhythmic &&
        (f.trend<-.015 || density<-.25))?'break':changing?'transition':peak?'climax':
        (recurring || hits>=2 || this.recent.reduce((n,b)=>n+b.attacks,0)>=3)?'groove':'intro';
      this.votes=next===this.pending?this.votes+1:1;
      this.pending=next;
      if(this.votes>=2 || this.section==='drop') this.section=next;
      this.confidence=f.quality*(this.section===next?
        Math.min(.95,.43+.09*this.votes+(recurring ? .12 : 0)):.4);
      return;
    }
    this.confidence=1;
    if (this.weak >= 2 && this.rise) this.section = 'build';
    else if (this.rhythmic && this.weak >= 2) this.section = 'break';
    else if (this.rhythmic || this.active >= 8) this.section = 'groove';
    else this.section = 'intro';
  }

  // Combinar sólo en la salida visual: el valor editable de cada macro
  // sigue siendo la base para los looks, snapshots y controles MIDI.
  blend(dt, base, amount) {
    const target = this.confidence>=.5?accents[this.section]:null;
    const rate = 1 - Math.exp(-dt * (this.section === 'drop' ? 16 : 3));
    const result = {};
    for (const key in this.offset) {
      this.offset[key] += ((target?.[key] || 0) - this.offset[key]) * rate;
      result[key] = unit(base[key] + (1 - base[key]) * this.offset[key] * unit(amount));
    }
    return result;
  }
}
