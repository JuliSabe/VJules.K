// Seguimiento de tempo y fase de beat para VJules.K.
// - En modo demo (sin captura de audio) sigue el mismo reloj de 124 BPM del analizador.
// - Con audio activo estima el BPM a partir de los intervalos entre kicks.
// - Tap tempo y reloj MIDI (24 ppqn) fijan un BPM manual temporal.

export const DEMO_BPM = 124;
export const MIN_BPM = 50;
export const MAX_BPM = 200;
const BEATS_PER_BAR = 4;

export class TempoTracker {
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
    this.kickEst = [];
    this.lastKickAt = -Infinity;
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

    const kick = analyzer?.kick || 0;
    const kickTrig = kick > 0.5 && this.prevKick <= 0.5;
    this.prevKick = kick;

    if (this.manualBpm != null) {
      this.bpm = this.manualBpm;
      this.source = this.manualSource;
      this._advance(dt);
      return this;
    }

    this.source = 'auto';

    if (!audioActive) {
      // Sin captura: mismo reloj absoluto que el patrón demo del analizador.
      if (this.bpm !== this.baseBpm) this.bpm = this.baseBpm;
      this.detectedBpm = this.baseBpm;
      this.confidence = 0;
      this.locked = false;
      this.kickEst.length = 0;
      this.lastKickAt = -Infinity;
      this.beats = now * (this.bpm / 60);
      this._sync();
      return this;
    }

    if (kickTrig) {
      const interval = now - this.lastKickAt;
      this.lastKickAt = now;
      if (interval > 0.25 && interval < 1.25) {
        let est = 60 / interval;
        while (est < 70) est *= 2;
        while (est > 180) est /= 2;
        this.kickEst.push(est);
        if (this.kickEst.length > 8) this.kickEst.shift();
        if (this.kickEst.length >= 2) {
          const sorted = this.kickEst.slice().sort((a, b) => a - b);
          const median = (sorted[(sorted.length - 1) >> 1] + sorted[sorted.length >> 1]) / 2;
          const diff = Math.abs(median - this.detectedBpm);
          if (this.kickEst.length >= 3) {
            if (diff < Math.max(4, median * 0.08)) {
              this.confidence = Math.min(1, this.confidence + 0.16);
            } else {
              this.confidence = Math.max(0, this.confidence - 0.14);
            }
          }
          this.detectedBpm += (median - this.detectedBpm) * 0.18;
        }
      }
    }

    if (this.confidence >= 0.5) {
      this.locked = true;
      this.bpm = this.detectedBpm;
      if (kickTrig) {
        // Corregir la fase sólo si el golpe cae cerca de un tiempo (no en contratiempos).
        const p = this.beats - Math.floor(this.beats);
        if (p < 0.25) this.beats = Math.floor(this.beats);
        else if (p > 0.75) this.beats = Math.ceil(this.beats);
        this._sync();
      } else {
        this._advance(dt);
      }
    } else {
      this.locked = false;
      this._advance(dt);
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
    this.kickEst.length = 0;
    this.lastKickAt = -Infinity;
    this.source = 'auto';
  }
}
