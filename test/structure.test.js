import test from 'node:test';
import assert from 'node:assert/strict';
import { MusicStructure } from '../src/audio/MusicStructure.js';
import { SpectrumAnalyzer } from '../src/audio/SpectrumAnalyzer.js';
import { AutoDirector } from '../src/core/AutoDirector.js';
import { State } from '../src/core/State.js';
import { applyProject, serializeProject } from '../src/core/Project.js';
import { captureLook } from '../src/core/Looks.js';
import { defaultParams } from '../src/config/settings.js';
import { macros } from '../src/config/performance.js';

const signal = (bass, treble, kick = 0) => ({
  sourceKey: 'line:1', kick,
  raw: { sub: bass, bass, lowMid: .2, mid: .25, highMid: treble, air: treble }
});

function play(detector, beats, audio, bpm = 120) {
  let drops = 0;
  for (let i = 0; i < 32 * beats; i++) {
    detector.update(60 / bpm / 32, bpm, audio);
    if (detector.dropNow) drops++;
  }
  return drops;
}

test('intro, ritmo, pausa, subida y un solo drop con distintos BPM', () => {
  for (const bpm of [75, 120, 180]) {
    const m = new MusicStructure();
    const run = (beats, audio) => play(m, beats, audio, bpm);
    run(1, signal(.05, .1));
    assert.equal(m.section, 'intro');
    run(5, signal(.55, .3, .8));
    assert.equal(m.section, 'groove');
    run(3, signal(.04, .12));
    assert.equal(m.section, 'break');
    for (const h of [.2, .35, .5, .72]) run(1, signal(.04, h));
    assert.equal(m.section, 'build');
    assert.equal(run(1, signal(.8, .4, .9)), 1);
    assert.equal(m.section, 'drop');
    assert.equal(run(6, signal(.7, .4, .9)), 0);
    assert.equal(m.section, 'groove');
  }
});

test('silencio, calibración y cambio de dispositivo descartan una subida pendiente', () => {
  const m = new MusicStructure();
  const silence = signal(0, 0);
  silence.raw.mid = silence.raw.lowMid = 0;
  for (const audio of [silence, { ...silence, micCalibrating: true }, { ...silence, sourceKey: 'input:2' }]) {
    for (const h of [.12, .22, .35, .6, .85]) play(m, 1, signal(.03, h));
    assert.equal(m.section, 'build');
    play(m, 3, audio);
    assert.equal(m.section, audio.micCalibrating ? 'calibrating' : 'silence');
    assert.equal(play(m, 1, signal(.8, .4, 1)), 0);
  }
});

test('un hueco breve o bombos repetidos sin contraste no disparan drops', () => {
  const m = new MusicStructure();
  for (let i = 0; i < 16; i++) {
    assert.equal(play(m, 1, signal(.75, .6, .9)), 0);
    play(m, 1, signal(.04, .16));
  }
  assert.equal(m.section, 'groove');
});

test('el ensayo pasa por el analizador real y detecta un drop por ciclo', t => {
  let now = 0;
  t.mock.method(performance, 'now', () => now);
  for (const hz of [30, 60, 120]) {
    const analyzer = new SpectrumAnalyzer({});
    analyzer.sectionDemo = true;
    const params = defaultParams();
    const seen = new Set();
    let drops = 0;
    for (let i = 0; i < 64 * 60 / 124 * hz; i++) {
      now = 1000 * i / hz;
      analyzer.update(1 / hz, params);
      analyzer.structure.update(1 / hz, 124, analyzer);
      seen.add(analyzer.structure.section);
      if (analyzer.structure.dropNow) drops++;
    }
    assert.ok(seen.has('break') && seen.has('build') && seen.has('groove'));
    assert.equal(drops, 2);
  }
});

test('las macros musicales no contaminan looks, proyectos ni snapshots', () => {
  const m = new MusicStructure();
  m.section = 'drop';
  const base = macros({ energy: .32 });
  State.macros = { ...base };
  State.followMusic = true;
  State.musicAmount = .75;
  State.musicMacros = m.blend(.2, State.macros, State.musicAmount);
  assert.ok(State.visualMacros.energy > .32);
  assert.deepEqual(m.blend(.2, State.macros, 0), base);
  assert.deepEqual(captureLook('Base').macros, base);
  const saved = serializeProject();
  assert.deepEqual(saved.macros, base);
  assert.equal(saved.musicMacros, undefined);
  State.followMusic = false;
  assert.deepEqual(State.visualMacros, base);
  applyProject(saved, { snapshot: true });
  assert.equal(State.followMusic, false);
  applyProject(saved);
  assert.equal(State.followMusic, true);
  assert.equal(State.musicAmount, .75);
  applyProject({ version: 1 });
  assert.equal(State.followMusic, false);
});

test('AUTO espera durante silencio y subida y respeta la playlist en el drop', () => {
  const structure = { section: 'silence', dropNow: false };
  const auto = new AutoDirector({ structure, avg: { bass: .2 }, kick: 1 });
  const changes = [];
  auto.pickTargets = (_, playlist) => { auto.targets = {}; changes.push(playlist); };
  State.auto = true;
  State.bpm = 120;
  auto.update(.1, 13);
  assert.equal(changes.length, 0);
  structure.section = 'groove';
  auto.update(.1, 13);
  structure.section = 'build';
  auto.timer = 1000;
  auto.update(.1, 13);
  assert.equal(changes.length, 1);
  Object.assign(structure, { section: 'drop', dropNow: true });
  auto.update(.1, 13, true);
  assert.deepEqual(changes, [false, true]);
});
