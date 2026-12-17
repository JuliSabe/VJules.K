import test from 'node:test';
import assert from 'node:assert/strict';
import { TempoTracker, DEMO_BPM } from '../src/audio/TempoTracker.js';

test('en modo demo sigue el reloj absoluto de 124 BPM', () => {
  const tempo = new TempoTracker();
  tempo.update(0.016, { kick: 0 }, { audioActive: false, now: 3.0 });
  const beats = 3.0 * DEMO_BPM / 60; // 6.2
  assert.equal(tempo.beat, 6);
  assert.ok(Math.abs(tempo.phase - (beats - 6)) < 1e-9);
  assert.ok(Math.abs(tempo.barPhase - ((beats % 4) / 4)) < 1e-9);
  assert.equal(tempo.source, 'auto');
});

test('tap tempo calcula el BPM promedio y mantiene la fase', () => {
  const tempo = new TempoTracker();
  let t = 10;
  tempo.tap(t);
  tempo.tap((t += 0.5));
  tempo.tap((t += 0.5));
  assert.ok(Math.abs(tempo.bpm - 120) < 1e-6);
  assert.equal(tempo.source, 'tap');
  assert.equal(tempo.manualSource, 'tap');
  assert.equal(tempo.phase, 0);
});

test('detecta el BPM a partir de kicks constantes', () => {
  const tempo = new TempoTracker();
  const analyzer = { kick: 0 };
  let now = 0;
  const dt = 0.01;
  let nextKick = 0.5;
  // Kicks cada 0.5 s (120 BPM) durante 6 segundos.
  for (let i = 0; i < 600; i++) {
    now += dt;
    if (now >= nextKick) {
      analyzer.kick = 1;
      if (now >= nextKick + 0.08) {
        analyzer.kick = 0;
        nextKick += 0.5;
      }
    } else {
      analyzer.kick = 0;
    }
    tempo.update(dt, analyzer, { audioActive: true, now });
  }
  assert.equal(tempo.locked, true);
  assert.ok(Math.abs(tempo.bpm - 120) < 2, `bpm detectado: ${tempo.bpm}`);
  assert.equal(tempo.source, 'auto');
});

test('MIDI clock fija el BPM y expira si deja de llegar', () => {
  const tempo = new TempoTracker();
  tempo.setMidiBpm(128, 10);
  tempo.update(0.5, { kick: 0 }, { audioActive: true, now: 10.5 });
  assert.equal(tempo.source, 'midi');
  assert.equal(tempo.bpm, 128);
  assert.ok(tempo.beats > 1);

  tempo.update(0.5, { kick: 0 }, { audioActive: true, now: 11.4 });
  assert.equal(tempo.source, 'midi'); // todavía dentro de la ventana de 1.5 s
  tempo.update(0.2, { kick: 0 }, { audioActive: false, now: 12.0 });
  assert.equal(tempo.source, 'auto');
  assert.equal(tempo.bpm, DEMO_BPM);
});

test('clearManual vuelve al BPM automático', () => {
  const tempo = new TempoTracker();
  tempo.setMidiBpm(140, 5);
  tempo.clearManual();
  tempo.update(0.016, { kick: 0 }, { audioActive: true, now: 5.016 });
  assert.equal(tempo.source, 'auto');
});
