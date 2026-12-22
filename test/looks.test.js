import test from 'node:test';
import assert from 'node:assert/strict';
import { State, PALETTES, SCENE_PALETTES } from '../src/core/State.js';
import { Looks, factoryLooks, captureLook, sanitizeLooks } from '../src/core/Looks.js';
import { serializeProject, applyProject } from '../src/core/Project.js';
import { MidiController } from '../src/input/MidiController.js';
import { OutputSync } from '../src/core/OutputSync.js';
import { Engine } from '../src/core/Engine.js';
import { macros, liveState } from '../src/config/performance.js';
import { defaultParams, defaultFxRack } from '../src/config/settings.js';

test.beforeEach(() => {
  Object.assign(State, { curScene: 0, bpm: 120, transition: '1beat', macros: macros(),
    live: liveState(), looks: {}, params: defaultParams(), fx: defaultFxRack() });
  State.setPalette('neon');
});

test('cada escena tiene tres variantes válidas y conserva la selección A/B', () => {
  const looks = new Looks();
  Object.assign(State, { sceneA: 1, sceneB: 4, crossfade: .42, transition: 'cut' });
  State.params.sensitivity = 2.4;
  State.fx.strobe = .3;
  for (let i = 0; i < SCENE_PALETTES.length; i++) {
    State.curScene = i;
    const items = factoryLooks(i);
    assert.equal(new Set(items.map(l => l.palette)).size, 3);
    for (const item of items) {
      assert.ok(PALETTES[item.palette]);
      looks.start(item);
      assert.equal(State.params.speed, item.params.speed);
      assert.equal(State.params.sensitivity, 2.4);
      assert.equal(State.fx.strobe, .3);
      assert.deepEqual([State.sceneA, State.sceneB, State.crossfade], [1, 4, .42]);
      assert.equal(looks.fade, null);
    }
  }
  assert.equal(State.vasoDance, true);
  assert.equal(State.patioLevel, 4);
  assert.equal(State.relief.rimIntensity, 1.4);
});

test('se puede interrumpir un fundido y cambiar de BPM sin saltos', () => {
  const looks = new Looks();
  State.macros.energy = 1;
  State.auto = true;
  const [low,, high] = factoryLooks(0);
  looks.start(low);
  looks.update(.25);
  assert.equal(State.auto, false);
  assert.equal(State.params.speed, .75);
  assert.equal(State.macros.energy, .5);
  const color = State.palTgt[1].clone();
  looks.start(high);
  assert.equal(State.params.speed, .75);
  assert.ok(State.palTgt[1].equals(color));
  State.bpm = 60;
  looks.update(.5);
  assert.ok(looks.fade);
  looks.update(.5);
  assert.equal(State.params.speed, high.params.speed);
  assert.equal(looks.fade, null);
});

test('el proyecto conserva la biblioteca; un snapshot conserva la biblioteca actual', () => {
  State.macros.air = .6;
  State.live.frozen = true;
  State.looks['0:1'] = captureLook('Nube');
  const data = JSON.parse(JSON.stringify(serializeProject()));
  assert.equal(data.live, undefined);
  State.looks = {};
  State.macros.air = 0;
  applyProject(data, { snapshot: true });
  assert.deepEqual(State.looks, {});
  assert.equal(State.macros.air, .6);
  assert.equal(State.live.frozen, false);
  applyProject(data);
  assert.equal(State.looks['0:1'].name, 'Nube');
  assert.equal(State.looks['0:1'].macros.air, .6);
  applyProject({ version: 1, scene: 0 });
  assert.deepEqual(State.macros, macros());
  assert.equal(State.looks['0:1'].name, 'Nube');
});

test('se limitan ranuras, nombres, paletas, parámetros y macros importados', () => {
  const entry = { name: 'a'.repeat(40), palette: 'neon', params: { speed: 200 }, macros: { air: -1, chaos: 9 } };
  const data = sanitizeLooks({ '0:1': entry, [`${SCENE_PALETTES.length}:1`]: entry, '0:5': entry, '1:1': { ...entry, palette: 'constructor' } });
  assert.deepEqual(Object.keys(data), ['0:1']);
  assert.equal(data['0:1'].name.length, 24);
  assert.equal(data['0:1'].params.speed, 3);
  assert.deepEqual(data['0:1'].macros, { energy: 0, drama: 0, air: 0, chaos: 1 });
});

test('MIDI dispara pads al pulsar, admite CC, pickup y controles relativos', () => {
  const events = [];
  const midi = new MidiController({ onAction: action => events.push(action) });
  for (let n = 61; n <= 70; n++) {
    midi.handleMessage([0x90, n, 100]);
    midi.handleMessage([0x90, n, 0]);
  }
  assert.deepEqual(events, ['live:impact', 'live:frozen', 'live:burst', ...Array.from({ length: 7 }, (_, i) => `look:${i}`)]);
  midi.setPickup(true);
  midi.handleCC(26, 127);
  assert.equal(State.macros.energy, 0);
  midi.handleCC(26, 0);
  midi.handleCC(26, 127);
  assert.equal(State.macros.energy, 1);
  midi.applyRelative('macro.energy', -32);
  assert.equal(State.macros.energy, .5);
});

test('la salida recibe macros y acciones; congelar omite el render y los impulsos expiran', () => {
  const output = Object.create(OutputSync.prototype);
  output.stage = { classList: { toggle() {} } };
  output.analyzer = { bands: {} };
  output.receiveState({ b: {}, live: { frozen: true, impact: 1, burst: 1 }, macros: { air: .75 } });
  assert.equal(State.macros.air, .75);
  assert.equal(State.live.frozen, true);
  Engine.prototype.render.call({ hasFrame: true });
  const looks = new Looks();
  looks.update(.4);
  assert.equal(State.live.impact, 0);
  assert.ok(State.live.burst > 0);
  looks.update(.8);
  assert.equal(State.live.burst, 0);
  looks.reset();
  assert.deepEqual(State.live, liveState());
  assert.deepEqual(State.macros, macros());
});
