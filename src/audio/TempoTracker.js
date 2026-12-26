// Seguimiento de tempo y fase de beat para VJules.K.
// - En modo demo (sin captura de audio) sigue el mismo reloj de 124 BPM del analizador.
// - Con audio activo compara rejillas de ataques de distintas bandas.
import { Rhythm } from './Rhythm.js';
import { Periodicity } from './Periodicity.js';
import { PhraseTracker } from './PhraseTracker.js';
// - Tap tempo y reloj MIDI (24 ppqn) fijan un BPM manual temporal.

export const DEMO_BPM = 124;
export const MIN_BPM = 50;
export const MAX_BPM = 200;
const BEATS_PER_BAR = 4;

export class TempoTracker {
  rhythm=new Rhythm();
  periodicity=new Periodicity();
  reinforced=new Periodicity();
  phrases=new PhraseTracker();
  constructor({ bpm = DEMO_BPM, now = () => performance.now() / 1000 } = {}) {
    this.now = now;
    this.baseBpm = bpm;
    this.reset(bpm);
  }

  reset(bpm = this.baseBpm) {
    this.baseBpm = bpm;
    this.bpm = bpm;
    this.detectedBpm = bpm;
    this.manualBpm = null;
    this.manualSource = null;
    this.midiAt = -Infinity;
    this.source = 'auto';
    this.confidence = 0;
    this.locked = false;
    this.beats = 0;
    this.beat = 0;
    this.phase = 0;
    this.barPhase = 0;
    this.prevKick = 0;
    this.rhythm.reset();
    this.periodicity.reset();
    this.reinforced.reset();
    this.phrases.reset();
    this.previousBass=null;
    this.pendingTempo=this.pendingTime=0;
    this.taps = [];
    this.lastTapAt = -Infinity;
  }

  _sync() {
    this.beat = Math.floor(this.beats);
    this.phase = this.beats - this.beat;
    const inBar = ((this.beats % BEATS_PER_BAR) + BEATS_PER_BAR) % BEATS_PER_BAR;
    this.barPhase = inBar / BEATS_PER_BAR;
  }

  _advance(dt) {
    this.beats += dt * (this.bpm / 60);
    this._sync();
  }

  update(dt, analyzer, { audioActive = false, now = this.now() } = {}) {
    // Si el reloj MIDI deja de llegar, volvemos al BPM automático.
    if (this.manualSource === 'midi' && now - this.midiAt > 1.5) {
      this.manualBpm = null;
      this.manualSource = null;
      this.confidence = 0;
      this.locked = false;
    }

    const r=this.rhythm, f=analyzer?.features;
    this.phrases.boundary=0;
    r.beat=r.offbeat=r.bar=r.phrase=false;
    r.beatStrength=0;
    r.phraseConfidence=0;
    r.next=null;
    const kick = analyzer?.kick || 0;
    const kickTrig = kick > 0.5 && this.prevKick <= 0.5;
    this.prevKick = kick;

    if (this.manualBpm != null) {
      this.previousBass=null;
      if(r.n) r.reset();
      if(this.periodicity.length) this.periodicity.reset();
      if(this.reinforced.length) this.reinforced.reset();
      this.bpm = this.manualBpm;
      this.source = this.manualSource;
      this._advance(dt);
      if(!audioActive || !f?.power || f.quality<.25 || this.calibration!==analyzer.calibrationId){
        this.phrases.reset();
        this.calibration=analyzer?.calibrationId;
      } else if(this.phrases.sample(this,f)){
        r.phrase=true;
        r.phraseConfidence=this.phrases.confidence;
      }
      return this;
    }

    this.source = 'auto';

    if (!audioActive) {
      this.phrases.reset();
      this.previousBass=null;
      // Sin captura: mismo reloj absoluto que el patrón demo del analizador.
      if (this.bpm !== this.baseBpm) this.bpm = this.baseBpm;
      this.detectedBpm = this.baseBpm;
      this.confidence = 0;
      this.locked = false;
      if (r.n) r.reset();
      if(this.periodicity.length) this.periodicity.reset();
      if(this.reinforced.length) this.reinforced.reset();
      this.beats = now * (this.bpm / 60);
      this._sync();
      return this;
    }

    const invalid=f && (f.quality<.25 || f.status==='interrupted');
    if(this.calibration!==analyzer?.calibrationId
      || (invalid && (f.quiet>=.85 || f.status==='interrupted' || f.status==='calibrating'))) {
      r.reset();
      this.periodicity.reset();
      this.reinforced.reset();
      this.calibration=analyzer?.calibrationId;
      this.phrases.reset();
      this.previousBass=null;
    }
    if(r.n && now-r.times[r.n-1]>2.5) r.reset();
    const attack=f?f.onset:(kickTrig?1:0);
    let bassAttack=0;
    if(f?.pulseStrength!=null) {
      const bass=f.power?Math.log(1e-6+f.power[0]+f.power[1]):0;
      const rise=invalid?0:Math.max(0,bass-(this.previousBass??bass));
      this.previousBass=invalid?null:bass;
      this.periodicity.sample(now,f.pulseStrength);
      if(f.power) {
        this.reinforced.sample(now,f.pulseStrength+.18*Math.min(4,rise));
        // Un cambio de ganancia común a graves y agudos no es un golpe.
        const high=Math.log(1e-6+f.power[2]+f.power[3]+f.power[4]+f.power[5]);
        const contrast=rise-Math.max(0,high-(this.previousHigh??high));
        this.previousHigh=invalid?null:high;
        if(contrast>.85 && f.pulseStrength>.12)
          bassAttack=Math.min(1,.35+.22*contrast)*f.quality;
      }
    }
    if(!invalid && attack>.45) r.push(now,attack,f?f.kick:kick);
    const age=r.n?now-r.times[r.n-1]:Infinity;
    // Conservar la curva de banda ancha en mezclas sin bombo regular.
    const wide=this.periodicity,bass=this.reinforced;
    const sustained=this.locked && bass.streak>=8 && bass.strength>=.16 &&
      bass.contrast>.7 && Math.abs(bass.bpm-this.bpm)<2 &&
      wide.strength>.09 && Math.abs(wide.bpm-bass.bpm)<2;
    const p=sustained || bass.streak>=4 && bass.strength>wide.strength+.045 ? bass:wide;
    const fit=r.confidence*Math.exp(-Math.max(0,age-1.2)*2);
    // Dos curvas coincidentes pueden sostener un tempo ya adquirido.
    const periodic=Math.min(.94,p.strength*2.35+(sustained ? .25 : 0))*Math.min(1,p.streak/4);
    const agrees=Math.abs(p.bpm-r.bpm)<3;
    const conflict=!agrees && p.strength>.12 && r.regularity<.78;
    const continuity=Math.abs(p.bpm-this.bpm)<3 && p.streak>=5;
    const useCurve=periodic>.5 && (periodic>fit || conflict && continuity)
      && (!conflict || fit<.6 || continuity);
    const candidate=useCurve?p.bpm:r.bpm;
    const evidence=useCurve?periodic:conflict?fit*.55:fit;
    this.confidence=invalid?0:evidence;
    // Un salto grande necesita evidencia sostenida. Mientras se resuelve,
    // el transporte sigue corriendo y no se anuncian eventos confirmados.
    if(Math.abs(candidate-this.bpm)>5 && this.confidence>=.62) {
      if(Math.abs(candidate-this.pendingTempo)>2) this.pendingTime=0;
      this.pendingTempo=candidate;
      this.pendingTime+=dt;
      if(this.pendingTime<1.1) this.confidence=.4;
    } else this.pendingTime=0;
    const wasLocked=this.locked;
    this.locked=this.confidence>=(wasLocked ? .52 : .63);
    if(candidate) this.detectedBpm=candidate;
    if(this.locked) this.bpm+=(candidate-this.bpm)*(wasLocked && Math.abs(candidate-this.bpm)<5?1-Math.exp(-dt/.35):1);
    this._advance(dt);
    r.phaseConfidence=0;
    if(!this.locked) return this;
    const curvePhase=useCurve && (!agrees || fit<.5);
    const pos=(now-(curvePhase?p.anchor:r.anchor))*candidate/60;
    const error=pos-this.beats-Math.round(pos-this.beats);
    // El transporte de la playlist nunca retrocede por una corrección de fase.
    this.beats+=Math.max(-dt*this.bpm/60,error*Math.min(.3,dt*9));
    this._sync();
    r.phaseConfidence=this.confidence*(1-Math.min(1,Math.abs(error)*2))*(curvePhase?p.contrast:1);
    if(r.phaseConfidence>=.62) r.next=now+(1-this.phase)*60/this.bpm;
    const strength=Math.max(attack,bassAttack);
    if(strength>.45) {
      const offset=Math.abs(pos-Math.round(pos));
      const index=Math.round(this.beats);
      r.beat=offset<.14 && r.phaseConfidence>=.6 && index!==r.lastIndex;
      r.offbeat=attack>.45 && offset>.36 && r.phaseConfidence>=.6;
      if(attack>.45) r.syncopation+=.12*((offset>.2?1:0)-r.syncopation);
      if(r.beat) {
        r.beatStrength=strength;
        r.pattern(attack>.45?r.weights[r.n-1]:bassAttack,index);
      }
    }
    // El detector de acentos puede llegar antes que la ventana espectral
    // del mismo pulso. Entregar un único evento a AUTO y a las dos escenas.
    if(r.phrase) this.phrases.last=Math.round(this.beats);
    if(f?.power && this.phrases.sample(this,f) && r.phaseConfidence>.55){
      r.phrase=true;
      r.phraseConfidence=Math.max(r.phraseConfidence,this.phrases.confidence);
    }
    return this;
  }

  /** Tap tempo: el último tap marca el inicio del beat. */
  tap(now = this.now()) {
    if (now - this.lastTapAt > 2) this.taps.length = 0;
    this.lastTapAt = now;
    this.taps.push(now);
    if (this.taps.length > 5) this.taps.shift();
    if (this.taps.length >= 2) {
      const avg = (this.taps[this.taps.length - 1] - this.taps[0]) / (this.taps.length - 1);
      if (avg > 60 / MAX_BPM && avg < 60 / MIN_BPM) {
        this.manualBpm = 60 / avg;
        this.manualSource = 'tap';
        this.bpm = this.manualBpm;
        this.source = 'tap';
        this.locked = false;
        this.beats = Math.floor(this.beats);
        this._sync();
      }
    }
    return this.bpm;
  }

  /** BPM proveniente de MIDI clock (24 pulsos por negra). */
  setMidiBpm(bpm, now = this.now()) {
    if (!Number.isFinite(bpm) || bpm <= 0) return;
    const clamped = Math.min(MAX_BPM, Math.max(MIN_BPM, bpm));
    if (this.manualSource !== 'midi') this.beats = Math.round(this.beats);
    this.midiAt = now;
    this.manualBpm = clamped;
    this.manualSource = 'midi';
    this.bpm = clamped;
    this.source = 'midi';
    this.locked = false;
    this._sync();
  }

  /** Fija un BPM concreto (proyectos/snapshots) manteniendo la fase actual. */
  setBpm(bpm, source = 'tap', now = this.now()) {
    if (!Number.isFinite(+bpm) || +bpm <= 0) return this.bpm;
    const clamped = Math.min(MAX_BPM, Math.max(MIN_BPM, +bpm));
    this.manualBpm = clamped;
    this.manualSource = source;
    this.midiAt = source === 'midi' ? now : -Infinity;
    this.bpm = clamped;
    this.source = source;
    this._sync();
    return this.bpm;
  }

  clearManual() {
    this.manualBpm = null;
    this.manualSource = null;
    this.taps.length = 0;
    this.confidence = 0;
    this.locked = false;
    this.detectedBpm = this.bpm;
    this.rhythm.reset();
    this.periodicity.reset();
    this.reinforced.reset();
    this.phrases.reset();
    this.previousBass=null;
    this.source = 'auto';
  }
}
