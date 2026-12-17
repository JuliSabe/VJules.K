import test from 'node:test';
import assert from 'node:assert/strict';
import { SpectrumAnalyzer } from '../src/audio/SpectrumAnalyzer.js';
import { AudioCapture } from '../src/audio/AudioCapture.js';

const SR = 48000;
const FFT = 4096;
const BINS = FFT / 2;
const HZ_PER_BIN = SR / FFT;
const PARAMS = { decay: 7, kthr: 0.07, zoom: 1, punch: 1.1, shake: 1, attack: 0.85, release: 0.18 };

test('Línea / USB solicita estéreo y evita la calibración de micrófono', async () => {
  const original = Object.getOwnPropertyDescriptor(globalThis, 'navigator');
  let requested;
  const mediaDevices = { getUserMedia: async opts => { requested = opts.audio; return {}; } };
  Object.defineProperty(globalThis, 'navigator', { configurable: true, value: { mediaDevices } });
  try {
    const capture = new AudioCapture();
    capture.initStream = async (_, label, mode) => Object.assign(capture, { mode, sourceLabel: label });
    const analyzer = new SpectrumAnalyzer(capture);
    await capture.captureInput('laptop');
    analyzer.syncSource();
    assert.equal(analyzer.micCalibrating, true);
    assert.equal(requested.channelCount.ideal, 1);
    await capture.captureInput('usb', 'line');
    analyzer.syncSource();
    assert.equal(requested.deviceId.exact, 'usb');
    assert.equal(requested.channelCount.ideal, 2);
    assert.equal(requested.autoGainControl, false);
    assert.equal(capture.mode, 'line');
    assert.equal(analyzer.micMode, false);
    assert.equal(analyzer.micCalibrating, false);
  } finally {
    if (original) Object.defineProperty(globalThis, 'navigator', original);
    else delete globalThis.navigator;
  }
});

// Simula el stream de un micrófono de laptop: ruido de sala con graves y
// agudos apagados, y eventos de música (bombo en graves/medios, hi-hat agudo).
function makeMicCapture() {
  const freqData = new Uint8Array(BINS);
  const timeData = new Float32Array(FFT);
  const state = {
    amplitude: 0.012,
    levels: { low: 52, lowMid: 50, mid: 58, highMid: 30, air: 22 },
    statuses: []
  };
  const fill = (hzA, hzB, v) => {
    const a = Math.max(1, Math.round(hzA / HZ_PER_BIN));
    const b = Math.min(BINS - 1, Math.round(hzB / HZ_PER_BIN));
    for (let i = a; i <= b; i++) freqData[i] = v;
  };
  const analyser = {
    getFloatTimeDomainData(td) {
      for (let i = 0; i < td.length; i++) {
        td[i] = state.amplitude * Math.sin(i * 0.35);
      }
    },
    getByteFrequencyData() {
      freqData.fill(0);
      fill(40, 230, state.levels.low);
      fill(230, 450, state.levels.lowMid);
      fill(450, 2000, state.levels.mid);
      fill(2000, 5500, state.levels.highMid);
      fill(5500, 12000, state.levels.air);
    }
  };
  return {
    mode: 'input',
    sourceId: 1,
    ready: true,
    audioCtx: { state: 'running', sampleRate: SR, resume() {} },
    analyser,
    freqData,
    timeData,
    sourceLabel: 'ENTRADA ACTIVA',
    onStatus(text) {
      if (state.statuses[state.statuses.length - 1] !== text) state.statuses.push(text);
    },
    state
  };
}

test('modo micrófono: calibra el ambiente y no dispara golpes con solo ruido', () => {
  const capture = makeMicCapture();
  const analyzer = new SpectrumAnalyzer(capture);
  const dt = 1 / 60;
  for (let i = 0; i < 20; i++) analyzer.update(dt, PARAMS);
  assert.ok(
    capture.state.statuses.some(s => s.includes('CALIBRANDO')),
    `debe avisar calibración: ${capture.state.statuses.join(' | ')}`
  );
  for (let i = 0; i < 150; i++) analyzer.update(dt, PARAMS);
  assert.equal(analyzer.micCalibrating, false);
  assert.equal(analyzer.trig, false);
  assert.ok(analyzer.bands.bass < 0.12, `bass en reposo: ${analyzer.bands.bass}`);
  assert.ok(analyzer.bands.air < 0.12, `air en reposo: ${analyzer.bands.air}`);
});

test('los ruidos leves y un pico breve no disparan saltos tras una pausa', () => {
  const capture = makeMicCapture();
  const analyzer = new SpectrumAnalyzer(capture);
  capture.state.amplitude = 0.001;
  for (let i = 0; i < 90; i++) analyzer.update(1 / 60, PARAMS);
  for (let i = 0; i < 180; i++) {
    const spike = i === 100;
    capture.state.amplitude = i < 60 ? 0 : spike ? 0.006 : 0.0014;
    capture.state.levels.low = i < 60 ? 0 : spike ? 140 : 85;
    capture.state.levels.lowMid = i < 60 ? 0 : 95;
    analyzer.update(1 / 60, PARAMS);
    assert.equal(analyzer.trig, false);
    assert.ok(analyzer.energy < 0.15);
  }
});

test('modo micrófono: normaliza bandas débiles y detecta kicks con música', () => {
  const capture = makeMicCapture();
  const analyzer = new SpectrumAnalyzer(capture);
  const dt = 1 / 60;
  for (let i = 0; i < 90; i++) analyzer.update(dt, PARAMS); // 1,5 s de calibración

  let kicks = 0;
  let maxBass = 0;
  let maxAir = 0;
  for (let i = 0; i < 180; i++) { // 3 s de música: bombo cada 0,5 s y hi-hat a contratiempo
    const t = i * dt;
    const beat = t % 0.5;
    const kick = beat < 0.09;
    const hat = beat > 0.25 && beat < 0.33;
    capture.state.levels.low = kick ? 135 : 56;
    capture.state.levels.lowMid = kick ? 120 : 54;
    capture.state.levels.mid = kick ? 85 : 62;
    capture.state.levels.highMid = hat ? 95 : 34;
    capture.state.levels.air = hat ? 85 : 24;
    capture.state.amplitude = kick ? 0.06 : hat ? 0.035 : 0.015;
    analyzer.update(dt, PARAMS);
    if (analyzer.trig) {
      kicks += 1;
      analyzer.trig = false;
    }
    maxBass = Math.max(maxBass, analyzer.bands.bass);
    maxAir = Math.max(maxAir, analyzer.bands.air);
  }

  assert.equal(kicks, 6);
  assert.ok(maxBass > 0.3, `bass máximo: ${maxBass}`);
  assert.ok(maxAir > 0.2, `air máximo: ${maxAir}`);
  assert.ok(capture.state.statuses.some(s => s.includes('MIC AUTO')));
});

test('recalibrar micrófono reinicia la adaptación', () => {
  const capture = makeMicCapture();
  const analyzer = new SpectrumAnalyzer(capture);
  const dt = 1 / 60;
  for (let i = 0; i < 90; i++) analyzer.update(dt, PARAMS);
  assert.equal(analyzer.micCalibrating, false);

  analyzer.resetCalibration();
  assert.equal(analyzer.micCalibrating, true);
  for (let i = 0; i < 20; i++) analyzer.update(dt, PARAMS);
  assert.ok(capture.state.statuses[capture.state.statuses.length - 1].includes('CALIBRANDO'));
});
