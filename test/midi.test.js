import test from 'node:test';
import assert from 'node:assert/strict';
import { State } from '../src/core/State.js';
import { MidiController } from '../src/input/MidiController.js';
import { defaultFxRack } from '../src/config/settings.js';

function makeMidi(extra = {}) {
  const events = { scenes: [], params: [], flashes: [], actions: [], status: [] };
  const midi = new MidiController({
    onSceneChange: idx => events.scenes.push(idx),
    onParamChange: (key, val) => events.params.push([key, val]),
    onFlash: on => events.flashes.push(on),
    onStatus: msg => events.status.push(msg),
    onAction: (action, val) => events.actions.push([action, val]),
    ...extra
  });
  return { midi, events };
}

test('el reloj MIDI recibe mensajes de transporte de un byte', () => {
  let stops = 0;
  const { midi } = makeMidi({ onClockStop: () => stops++ });
  midi.handleMessage(Uint8Array.of(0xf8));
  assert.ok(midi.clockLast > 0);
  midi.handleMessage(Uint8Array.of(0xfa));
  assert.equal(midi.clockLast, 0);
  midi.handleMessage(Uint8Array.of(0xfc));
  assert.equal(stops, 1);
});

test('mapa MIDI por defecto: CC de parámetros/FX y pads de escena/flash', () => {
  State.params.sensitivity = 1.35;
  State.fx = defaultFxRack();
  const { midi, events } = makeMidi();
  midi.handleMessage([0xb0, 1, 127]);
  assert.ok(Math.abs(State.params.sensitivity - 3) < 0.01);
  assert.equal(events.params[0][0], 'sensitivity');

  midi.handleMessage([0x90, 36, 100]);
  assert.deepEqual(events.scenes, [0]);
  midi.handleMessage([0x90, 43, 100]);
  midi.handleMessage([0x80, 43, 0]);
  assert.deepEqual(events.flashes, [true, false]);

  midi.handleMessage([0x90, 50, 100]);
  assert.equal(events.actions.at(-1)[0], 'playlist:next');
  midi.handleMessage([0x90, 52, 100]);
  assert.equal(events.actions.at(-1)[0], 'snapshot:1');
  midi.handleMessage([0x90, 56, 100]);
  assert.equal(events.actions.at(-1)[0], 'snapshot:save:1');

  midi.handleMessage([0xb0, 20, 127]);
  assert.equal(State.fx.feedback, 1);
  assert.equal(events.params.at(-1)[0], 'fx.feedback');
});

test('MIDI Learn asigna un CC y luego controla el parámetro', () => {
  State.params.punch = 1.1;
  const { midi, events } = makeMidi();
  midi.armLearn('punch');
  midi.handleMessage([0xb0, 60, 50]);
  assert.equal(midi.map.cc[60], 'punch');
  assert.equal(State.params.punch, 1.1);
  midi.handleMessage([0xb0, 60, 127]);
  assert.ok(Math.abs(State.params.punch - 3) < 0.01);
  assert.equal(events.params.at(-1)[0], 'punch');
});

test('crossfader por MIDI aplica al mezclador vía callback', () => {
  const { midi, events } = makeMidi();
  midi.handleMessage([0xb0, 11, 64]);
  assert.ok(Math.abs(State.crossfade - 64 / 127) < 0.02);
  assert.equal(events.params.at(-1)[0], 'crossfade');
});

test('encoders relativos en complemento a dos y binario centrado', () => {
  State.params.speed = 1;
  const { midi } = makeMidi();
  midi.map.cc[30] = 'speed';
  midi.map.relative[30] = 'twos';
  midi.handleMessage([0xb0, 30, 10]);
  const up = State.params.speed;
  assert.ok(up > 1);
  midi.handleMessage([0xb0, 30, 118]);
  assert.ok(State.params.speed < up);
  assert.ok(Math.abs(State.params.speed - 1) < 0.03);
  midi.handleMessage([0xb0, 30, 0]);
  assert.ok(Math.abs(State.params.speed - 1) < 0.03);

  midi.map.relative[31] = 'binary';
  midi.map.cc[31] = 'motion';
  State.params.motion = 1;
  midi.handleMessage([0xb0, 31, 64]);
  assert.equal(State.params.motion, 1);
  midi.handleMessage([0xb0, 31, 68]);
  assert.ok(State.params.motion > 1);
});

test('pickup/takeover espera a que el control cruce el valor actual', () => {
  State.params.sensitivity = 1.35;
  const { midi } = makeMidi();
  midi.setPickup(true);
  midi.handleMessage([0xb0, 1, 127]);
  assert.equal(State.params.sensitivity, 1.35);
  // Valor normalizado cercano al actual (~0.34) engancha el control.
  midi.handleMessage([0xb0, 1, 43]);
  assert.ok(Math.abs(State.params.sensitivity - 1.35) < 0.05);
  midi.handleMessage([0xb0, 1, 100]);
  assert.ok(State.params.sensitivity > 2);
  midi.setPickup(false);
  midi.handleMessage([0xb0, 1, 0]);
  assert.ok(Math.abs(State.params.sensitivity - 0.5) < 0.01);
});

test('NRPN y CC de 14 bits aplican resolución fina', () => {
  State.params.speed = 1;
  State.params.turb = 1;
  const { midi, events } = makeMidi();
  midi.map.nrpn['1:2'] = 'speed';
  midi.handleMessage([0xb0, 99, 1]);
  midi.handleMessage([0xb0, 98, 2]);
  midi.handleMessage([0xb0, 6, 64]);
  assert.equal(events.params.at(-1)[0], 'speed');
  assert.ok(State.params.speed > 1.4 && State.params.speed < 1.7);

  midi.map.cc14[40] = 'turb';
  midi.handleMessage([0xb0, 40, 64]);
  midi.handleMessage([0xb0, 72, 0]);
  assert.ok(Math.abs(State.params.turb - 1.5) < 0.05);
});

test('bancos/páginas de mapeo cambian el CC activo y avisan', () => {
  State.params.sensitivity = 1.35;
  State.params.punch = 1.1;
  const { midi, events } = makeMidi();
  midi.map.banks[1] = { cc: { 1: 'punch' }, note: {} };
  assert.equal(midi.setBank(1), true);
  assert.equal(events.actions.at(-1)[0], 'bank');
  midi.handleMessage([0xb0, 1, 127]);
  assert.ok(Math.abs(State.params.punch - 3) < 0.01);
  assert.equal(State.params.sensitivity, 1.35);
  midi.setBank(0);
  midi.handleMessage([0xb0, 1, 127]);
  assert.ok(Math.abs(State.params.sensitivity - 3) < 0.01);
});

test('feedback de salida envía CC y notas a las salidas MIDI', () => {
  const sent = [];
  const { midi } = makeMidi();
  midi.outputs = [{ send: bytes => sent.push([...bytes]) }];
  assert.equal(midi.sendCC(11, 0.5), true);
  assert.deepEqual(sent[0], [0xb0, 11, 64]);
  midi.sendNote(36, 127);
  assert.deepEqual(sent[1], [0x90, 36, 127]);
  midi.handleMessage([0x90, 36, 100]);
  assert.deepEqual(sent[2], [0x90, 36, 127]);
  midi.handleMessage([0x80, 36, 0]);
  assert.deepEqual(sent[3], [0x80, 36, 0]);
});

test('exportMap/importMap conservan el mapeo y el banco', () => {
  const { midi } = makeMidi();
  midi.map.cc[70] = 'speed';
  midi.map.relative[71] = 'binary';
  midi.setBank(2);
  const exported = midi.exportMap();
  const { midi: other } = makeMidi();
  other.importMap(exported);
  assert.equal(other.map.cc[70], 'speed');
  assert.equal(other.map.relative[71], 'binary');
  assert.equal(other.bankIndex, 2);
});
