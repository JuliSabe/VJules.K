import { Spring } from './Physics.js';

// [nombre, Hz mínimos, Hz máximos, ganancia]
const BAND_DEFS = [
  ['sub', 20, 60, 0.95],
  ['bass', 60, 150, 1.0],
  ['lowMid', 150, 400, 1.05],
  ['mid', 400, 2000, 1.12],
  ['highMid', 2000, 6000, 1.22],
  ['air', 6000, 16000, 1.35]
];

export class SpectrumAnalyzer {
  constructor(capture) {
    this.capture = capture;
    this.bands = { sub: 0, bass: 0, lowMid: 0, mid: 0, highMid: 0, air: 0 };
    // Buffer reutilizado en cada tick para no asignar objetos por frame.
    this.raw = { sub: 0, bass: 0, lowMid: 0, mid: 0, highMid: 0, air: 0 };
    this.binRanges = null;
    this.binSampleRate = 0;
    this.binCount = 0;
    this.mixPeak = 0.35;
    this.avg = { bass: 0.2, mid: 0.2, air: 0.15 };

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

  ensureBinRanges(fd, sampleRate) {
    if (this.binRanges && this.binSampleRate === sampleRate && this.binCount === fd.length) return;
    this.binSampleRate = sampleRate;
    this.binCount = fd.length;
    this.binRanges = BAND_DEFS.map(([, minHz, maxHz]) => {
      const a = this.hzToBin(minHz, sampleRate, fd.length);
      const b = Math.max(a, this.hzToBin(maxHz, sampleRate, fd.length));
      return [a, b];
    });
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

  ease(cur, next, params) {
    return cur + (next - cur) * (next > cur ? params.attack : params.release);
  }

  update(dt, params) {
    const raw = this.raw;
    raw.sub = raw.bass = raw.lowMid = raw.mid = raw.highMid = raw.air = 0;

    if (this.capture.ready && this.capture.analyser) {
      if (this.capture.audioCtx.state === 'suspended') {
        this.capture.audioCtx.resume();
      }

      const fd = this.capture.freqData;
      const td = this.capture.timeData;
      const sr = this.capture.audioCtx.sampleRate;

      // Medir nivel RMS real de entrada en dBFS
      this.capture.analyser.getByteTimeDomainData(td);
      let sumSq = 0;
      for (let i = 0; i < td.length; i += 4) {
        const s = (td[i] - 128) / 128;
        sumSq += s * s;
      }
      const rms = Math.sqrt(sumSq / (td.length / 4));
      this.inputDb = rms > 0.00005 ? Math.round(20 * Math.log10(rms)) : -96;

      this.statusTimer += dt;
      if (rms < 0.0005) {
        // Stream conectado pero sin sonido (pausado o ventana sin audio)
        if (this.statusTimer > 0.25) {
          this.statusTimer = 0;
          this.setStatus(`${this.capture.sourceLabel} (SILENCIO)`, '#ffaa00');
        }
      } else {
        if (this.statusTimer > 0.25) {
          this.statusTimer = 0;
          this.setStatus(`${this.capture.sourceLabel} (${this.inputDb} dB)`, '#00ffcc');
        }
        this.capture.analyser.getByteFrequencyData(fd);
        this.ensureBinRanges(fd, sr);
        for (let i = 0; i < BAND_DEFS.length; i++) {
          raw[BAND_DEFS[i][0]] = this.readBand(fd, i) * BAND_DEFS[i][3];
        }

        const framePeak = Math.max(raw.sub, raw.bass, raw.lowMid, raw.mid, raw.highMid, raw.air);
        this.mixPeak = Math.max(framePeak, this.mixPeak * 0.997, 0.22);
        const headroom = this.mixPeak * 1.12;

        for (const k in raw) {
          raw[k] = Math.min(1, Math.pow(raw[k] / headroom, 1.35));
        }
      }
    } else {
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
    }

    const prevKick = this.kick;
    const bassHit = Math.max(raw.sub, raw.bass);
    this.kick = Math.min(1, Math.max(this.kick * Math.exp(-dt * params.decay), (bassHit - this.avg.bass - params.kthr) * 3.6));
    this.snare = Math.min(1, Math.max(this.snare * Math.exp(-dt * 9), (raw.mid - this.avg.mid - 0.06) * 3.8));
    this.hat = Math.min(1, Math.max(this.hat * Math.exp(-dt * 14), ((raw.highMid + raw.air) * 0.5 - this.avg.air - 0.05) * 4.5));

    this.avg.bass += (bassHit - this.avg.bass) * dt * 2.0;
    this.avg.mid += (raw.mid - this.avg.mid) * dt * 2.0;
    this.avg.air += ((raw.highMid + raw.air) * 0.5 - this.avg.air) * dt * 2.0;

    if (this.kick > 0.5 && prevKick <= 0.5) {
      this.trig = true;
      this.trigOut = true;
      this.springs.zoom.impulse(this.kick * 16 * params.zoom);
      this.springs.punch.impulse(this.kick * 22 * params.punch);
      this.springs.swayX.impulse((Math.random() - 0.5) * 8 * params.shake);
      this.springs.swayY.impulse((Math.random() - 0.5) * 6 * params.shake);
    }

    for (const k in this.bands) {
      this.bands[k] = this.ease(this.bands[k], raw[k], params);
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

    for (const s of this.springList) s.update(dt);
  }
}