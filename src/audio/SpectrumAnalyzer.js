import { Spring } from './Physics.js';
import { MusicStructure } from './MusicStructure.js';
import { Features } from './Features.js';

// [nombre, Hz mínimos, Hz máximos, ganancia]
const BAND_DEFS = [
  ['sub', 20, 60, 0.95],
  ['bass', 60, 150, 1.0],
  ['lowMid', 150, 400, 1.05],
  ['mid', 400, 2000, 1.12],
  ['highMid', 2000, 6000, 1.22],
  ['air', 6000, 16000, 1.35]
];

// Micrófono de laptop: no capta sub-graves (corte bajo ~100-150 Hz) y los
// agudos llegan apagados. Las bandas se corren a lo que el mic sí capta.
const MIC_BAND_DEFS = [
  ['sub', 50, 110, 1.0],
  ['bass', 110, 220, 1.0],
  ['lowMid', 220, 450, 1.05],
  ['mid', 450, 2000, 1.08],
  ['highMid', 2000, 5500, 1.18],
  ['air', 5500, 12000, 1.28]
];

const MIC_GAIN = Object.fromEntries(MIC_BAND_DEFS.map(d => [d[0], d[3]]));

// Calibración inicial de ambiente (segundos) y dinámica mínima por banda.
const MIC_CAL_SECONDS = 1.2;
const MIC_MIN_SPAN = 0.25; // ~20 dB: una variación chica no llena toda la banda
const MIC_FLOOR_TAU = 14; // subida lenta del piso (s)
const MIC_CEIL_TAU = 3.5; // caída del techo hacia el piso (s)

export class SpectrumAnalyzer {
  constructor(capture) {
    this.capture = capture;
    this.features = new Features();
    this.structure = new MusicStructure();
    this.sectionDemo = false;
    this.bands = { sub: 0, bass: 0, lowMid: 0, mid: 0, highMid: 0, air: 0 };
    // Buffer reutilizado en cada tick para no asignar objetos por frame.
    this.raw = { sub: 0, bass: 0, lowMid: 0, mid: 0, highMid: 0, air: 0 };
    this.binRanges = null;
    this.binSampleRate = 0;
    this.binCount = 0;
    this.mixPeak = 0.35;
    this.avg = { bass: 0.2, mid: 0.2, air: 0.15 };

    // Estado del modo micrófono: piso/techo móviles por banda.
    this.micMode = false;
    this.micCalibrating = false;
    this.micCalTime = 0;
    this.sourceKey = '';
    this.binDefs = null;
    this.micState = {};
    for (const [name] of BAND_DEFS) this.micState[name] = this.newMicBand();

    this.kick = 0;
    this.snare = 0;
    this.hat = 0;
    this.energy = 0;
    this.tension = 0;
    this.inputDb = -96;
    this.trig = false;
    this.trigOut = false;

    this.springs = {
      zoom: new Spring(140, 11),
      punch: new Spring(190, 13),
      swayX: new Spring(45, 7),
      swayY: new Spring(55, 8)
    };
    this.springList = Object.values(this.springs);

    // Evita escribir el estado de audio en el DOM 60 veces por segundo.
    this.statusTimer = 0;
    this.statusText = '';
    this.statusColor = '';
  }

  setStatus(text, color) {
    if (text === this.statusText && color === this.statusColor) return;
    this.statusText = text;
    this.statusColor = color;
    this.capture.onStatus?.(text, color);
  }

  hzToBin(hz, sampleRate, binCount) {
    const nyquist = sampleRate / 2;
    return Math.max(1, Math.min(binCount - 1, Math.round((hz / nyquist) * binCount)));
  }

  newMicBand() {
    return { floor: 0, ceil: 0, ready: false, calSum: 0, calCount: 0, calMax: 0 };
  }

  ensureBinRanges(fd, sampleRate, defs = BAND_DEFS) {
    if (
      this.binRanges &&
      this.binDefs === defs &&
      this.binSampleRate === sampleRate &&
      this.binCount === fd.length
    ) return;
    this.binDefs = defs;
    this.binSampleRate = sampleRate;
    this.binCount = fd.length;
    this.binRanges = defs.map(([, minHz, maxHz]) => {
      const a = this.hzToBin(minHz, sampleRate, fd.length);
      const b = Math.max(a, this.hzToBin(maxHz, sampleRate, fd.length));
      return [a, b];
    });
  }

  // Reinicia la adaptación del modo micrófono (botón "Recalibrar micrófono").
  resetCalibration() {
    this.mixPeak=.35;
    this.features.reset();
    this.calibrationId=(this.calibrationId||0)+1;
    for (const [name] of BAND_DEFS) this.micState[name] = this.newMicBand();
    this.micCalTime = 0;
    this.micCalibrating = this.micMode;
    this.micNoiseDb = -80;
    this.micNoiseTime = 0;
    this.micGate = 0;
    this.trig = this.trigOut = false;
    for (const k in this.bands) this.bands[k] = 0;
    this.binRanges = null;
    this.avg.bass = 0.2;
    this.avg.mid = 0.2;
    this.avg.air = 0.15;
    this.kick = 0;
    this.snare = 0;
    this.hat = 0;
    this.tension = 0;
    this.statusTimer = 0;
  }

  // Detecta cambio de fuente (sistema <-> micrófono o device nuevo).
  syncSource() {
    const key = `${this.capture.mode || ''}:${this.capture.sourceId || 0}`;
    if (key === this.sourceKey) return;
    this.sourceKey = key;
    this.micMode = this.capture.mode === 'input';
    this.mixPeak = 0.35;
    this.resetCalibration();
  }

  // Modo micrófono: normaliza cada banda contra su propio piso y techo móviles.
  // La apertura gradual según el nivel general evita amplificar el ruido
  // de una banda débil como si fuera un golpe musical.
  updateMicBands(raw, dt, db) {
    const defs = MIC_BAND_DEFS;

    if (this.micCalibrating) {
      this.micCalTime += dt;
      // El navegador puede entregar ceros mientras arranca el dispositivo.
      if (db > -80 && dt > 0) {
        this.micNoiseTime += dt;
        this.micNoiseDb += (db - this.micNoiseDb) * dt / this.micNoiseTime;
      }
      for (const [name, , , gain] of defs) {
        const s = this.micState[name];
        const r = raw[name] * gain;
        s.calSum += r;
        s.calCount += 1;
        if (r > s.calMax) s.calMax = r;
      }
      for (const k in raw) raw[k] = 0;
      if (this.micCalTime >= MIC_CAL_SECONDS) {
        for (const [name] of defs) {
          const s = this.micState[name];
          const avg = s.calCount ? s.calSum / s.calCount : 0;
          s.floor = avg;
          s.ceil = Math.max(s.calMax, avg + MIC_MIN_SPAN);
          s.ready = true;
        }
        this.micCalibrating = false;
      }
      return;
    }

    // Medir la sala antes de amplificar bandas. Ignorar cortes digitales
    // para que al volver el ruido ambiente no parezca un golpe.
    if (db > -80 && db < this.micNoiseDb) {
      this.micNoiseDb += (db - this.micNoiseDb) * (1 - Math.exp(-dt / 0.6));
    }
    const aboveNoise = db - Math.max(-75, this.micNoiseDb);
    const target = Math.max(0, Math.min(1, (aboveNoise - 3) / 8));
    const tau = target > this.micGate ? 0.06 : 0.12;
    this.micGate += (target - this.micGate) * (1 - Math.exp(-dt / tau));
    const aFloor = 1 - Math.exp(-dt / MIC_FLOOR_TAU);
    const aCeil = 1 - Math.exp(-dt / MIC_CEIL_TAU);

    for (const name in raw) {
      const gain = MIC_GAIN[name];
      if (gain === undefined) {
        raw[name] = 0;
        continue;
      }
      const s = this.micState[name];
      const r = raw[name] * gain;
      if (!s.ready) {
        s.floor = r;
        s.ceil = r + MIC_MIN_SPAN;
        s.ready = true;
      }
      if (db <= -80) {
        raw[name] = 0;
        continue;
      }
      if (r < s.floor) s.floor += (r - s.floor) * (1 - Math.exp(-dt / 0.25));
      else s.floor += (r - s.floor) * aFloor;
      if (r > s.ceil) s.ceil = r;
      else s.ceil += (s.floor + MIC_MIN_SPAN - s.ceil) * aCeil;

      const span = Math.max(s.ceil - s.floor, MIC_MIN_SPAN);
      let n = (r - s.floor) / span;
      // Pequeña zona muerta: el ruido de sala que oscila alrededor del piso
      // no debe mover las visuales.
      n = Math.max(0, Math.min(1, (n - 0.15) / 0.85));
      raw[name] = this.micGate * Math.pow(n, 1.25);
    }
  }

  readBand(fd, index) {
    const [a, b] = this.binRanges[index];
    let sum = 0;
    let peak = 0;
    for (let i = a; i <= b; i++) {
      const v = fd[i];
      sum += v;
      if (v > peak) peak = v;
    }
    const mean = sum / (b - a + 1) / 255;
    const maxVal = peak / 255;
    // 55% pico + 45% promedio evita que bandas anchas (agudos/medios) se diluyan
    return maxVal * 0.55 + mean * 0.45;
  }

  ease(cur, next, params, dt) {
    return cur + (next - cur) * (1-(1-(next > cur ? params.attack : params.release))**(60*dt));
  }

  update(dt, params) {
    this.syncSource();
    const f=this.features,c=this.capture;
    const unavailable=c.interrupted || (c.ready && ['suspended','interrupted','closed'].includes(c.audioCtx?.state));
    if (c.ready && c.audioCtx?.state==='suspended' && this.resuming!==c.audioCtx &&
        performance.now()>=(this.retryAt||0)) {
      this.retryAt=performance.now()+2000;
      const ctx=this.resuming=c.audioCtx;
      Promise.resolve(ctx.resume()).catch(()=>{}).finally(()=>{
        if (this.resuming===ctx) this.resuming=null;
      });
    }
    const raw = this.raw;
    raw.sub = raw.bass = raw.lowMid = raw.mid = raw.highMid = raw.air = 0;
    const micMode = this.micMode;

    if (unavailable) {
      f.idle(dt,'interrupted');
      this.inputDb=-96;
      this.setStatus('AUDIO INTERRUMPIDO','#ffaa00');
    } else if (this.capture.ready && this.capture.analyser) {
      this.sectionDemo = false;

      const fd = this.capture.freqData;
      const td = this.capture.timeData;
      const sr = this.capture.audioCtx.sampleRate;

      // Medir nivel RMS real de entrada en dBFS
      const float=td instanceof Float32Array;
      if (float) this.capture.analyser.getFloatTimeDomainData(td);
      else this.capture.analyser.getByteTimeDomainData(td);
      let sumSq = 0, clipped=0;
      for (let i = 0; i < td.length; i++) {
        const s = float ? td[i] : (td[i] - 128) / 128;
        if (Math.abs(s)>=.999) clipped++;
        sumSq += s * s;
      }
      const rms = Math.sqrt(sumSq / td.length);
      const db = rms > 0.00005 ? 20 * Math.log10(rms) : -96;
      this.inputDb = Math.round(db);

      // El micrófono puede recibir música muy baja; el umbral de silencio es menor.
      const silent = rms < (micMode ? 0.00015 : 0.0005);

      this.statusTimer += dt;
      if (this.statusTimer > 0.25) {
        this.statusTimer = 0;
        if (micMode && this.micCalibrating) {
          this.setStatus('CALIBRANDO MIC · SILENCIO 1s', '#ffaa00');
        } else if (silent) {
          // Stream conectado pero sin sonido (pausado, ventana sin audio o sala callada)
          this.setStatus(`${this.capture.sourceLabel} (SILENCIO)`, '#ffaa00');
        } else {
          const suffix = micMode ? ' · MIC AUTO' : '';
          this.setStatus(`${this.capture.sourceLabel} (${this.inputDb} dB${suffix})`, '#00ffcc');
        }
      }

      if (silent) {
        fd.fill(0);
        f.idle(dt,'silence');
      } else f.spectrum(fd,sr,c.analyser,dt,db,clipped/td.length,params.sensitivity);
      if (micMode) {
        this.ensureBinRanges(fd, sr, MIC_BAND_DEFS);
        for (let i = 0; i < MIC_BAND_DEFS.length; i++) {
          raw[MIC_BAND_DEFS[i][0]] = this.readBand(fd, i);
        }
        this.updateMicBands(raw, dt, db);
        if (this.micCalibrating || this.micGate<.1) {
          f.onset=f.kick=f.quality=0;
          f.status=this.micCalibrating?'calibrating':'silence';
        }
      } else if (!silent) {
        this.ensureBinRanges(fd, sr, BAND_DEFS);
        for (let i = 0; i < BAND_DEFS.length; i++) {
          raw[BAND_DEFS[i][0]] = this.readBand(fd, i) * BAND_DEFS[i][3];
        }

        const framePeak = Math.max(raw.sub, raw.bass, raw.lowMid, raw.mid, raw.highMid, raw.air);
        this.mixPeak = Math.max(framePeak, this.mixPeak * Math.exp(-dt*.18), 0.22);
        const headroom = this.mixPeak * 1.12;

        for (const k in raw) {
          raw[k] = Math.min(1, Math.pow(raw[k] / headroom, 1.35));
        }
      }
    } else if (!this.capture.interrupted) {
      f.status='demo';
      f.quality=1;
      const s = performance.now() / 1000;
      const phase = (s * (124 / 60)) % 1;
      const k = Math.pow(Math.max(0, 1 - phase * 3.2), 3);
      const offbeat = Math.pow(Math.max(0, 1 - Math.abs(phase - 0.5) * 5), 2);
      const riser = 0.5 + 0.5 * Math.sin(s * 0.35);
      raw.sub = 0.1 + 0.85 * k;
      raw.bass = 0.12 + 0.8 * k;
      raw.lowMid = 0.2 + 0.35 * Math.sin(s * 2.1) ** 2;
      raw.mid = 0.15 + 0.4 * riser;
      raw.highMid = 0.1 + 0.65 * offbeat;
      raw.air = 0.08 + 0.7 * offbeat * riser;
      if (this.sectionDemo) {
        // Ciclo de ensayo: cuatro compases de ritmo, uno de pausa,
        // dos de subida y uno de regreso con el bombo.
        const beat = (s * 124 / 60) % 32;
        if (beat >= 16 && beat < 28) {
          const rise = Math.max(0, (beat - 20) / 8);
          raw.sub = raw.bass = .025;
          raw.lowMid = .13;
          raw.highMid = raw.air = .1 + .7 * rise;
        }
      }
    }

    this.flux=f.flux;
    const prevKick = this.kick;
    const kThrScale = micMode ? 1.35 : 1;
    // Con micrófono, el bombo/grave llega sobre todo en 110-450 Hz: sumamos
    // lowMid como respaldo para que el kick dispare aunque falten sub-graves.
    const bassHit = micMode
      ? Math.max(raw.sub, raw.bass, raw.lowMid * 0.6)
      : Math.max(raw.sub, raw.bass);
    this.kick = Math.min(
      1,
      Math.max(
        this.kick * Math.exp(-dt * params.decay),
        (bassHit - this.avg.bass - params.kthr * kThrScale) * (micMode ? 2.6 : 3.6)
      )
    );
    this.snare = Math.min(1, Math.max(this.snare * Math.exp(-dt * 9), (raw.mid - this.avg.mid - 0.06 * kThrScale) * 3.8));
    this.hat = Math.min(1, Math.max(this.hat * Math.exp(-dt * 14), ((raw.highMid + raw.air) * 0.5 - this.avg.air - 0.05 * kThrScale) * 4.5));

    const avgRate = dt * (micMode ? 2.6 : 2.0);
    this.avg.bass += (bassHit - this.avg.bass) * avgRate;
    this.avg.mid += (raw.mid - this.avg.mid) * avgRate;
    this.avg.air += ((raw.highMid + raw.air) * 0.5 - this.avg.air) * avgRate;

    if (this.kick > 0.5 && prevKick <= 0.5) {
      if (f.status==='demo') f.onset=f.kick=1;
      this.trig = true;
      this.trigOut = true;
      this.springs.zoom.impulse(this.kick * 16 * params.zoom);
      this.springs.punch.impulse(this.kick * 22 * params.punch);
      this.springs.swayX.impulse((Math.random() - 0.5) * 8 * params.shake);
      this.springs.swayY.impulse((Math.random() - 0.5) * 6 * params.shake);
    }

    else if (f.status==='demo') f.onset=f.kick=0;
    for (const k in this.bands) {
      this.bands[k] = this.ease(this.bands[k], raw[k], params,dt);
    }

    this.energy =
      this.bands.sub * 0.25 +
      this.bands.bass * 0.25 +
      this.bands.lowMid * 0.15 +
      this.bands.mid * 0.15 +
      this.bands.highMid * 0.1 +
      this.bands.air * 0.1;

    const highPresence = (this.bands.highMid + this.bands.air) * 0.5;
    if (this.bands.sub < 0.28 && highPresence > 0.25) {
      this.tension = Math.min(1, this.tension + dt * 0.32 * highPresence);
    } else {
      this.tension = Math.max(0, this.tension - dt * (0.45 + this.kick * 1.8));
    }

    f.integrate(dt,this);
    for (const s of this.springList) s.update(dt);
  }
}
