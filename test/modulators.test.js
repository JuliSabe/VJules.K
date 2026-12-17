import test from 'node:test';
import assert from 'node:assert/strict';
import { State } from '../src/core/State.js';
import {
  Modulators,
  sanitizeRoutes,
  evalSource,
  applyCurve,
  MOD_TARGET_MAP
} from '../src/core/Modulators.js';

test('sanitizeRoutes descarta basura, acota importes y valida formas', () => {
  assert.deepEqual(sanitizeRoutes(null), []);
  assert.deepEqual(sanitizeRoutes('nope'), []);
  const routes = sanitizeRoutes([
    null,
    { source: 'lfo', shape: 'inventada', target: 'inexistente', amount: 99, rate: 0.001 },
    { source: 'envelope', shape: 'snare', target: 'fx.feedback', amount: -9, curve: 'rara', enabled: false }
  ]);
  assert.equal(routes.length, 2);
  assert.equal(routes[0].source, 'lfo');
  assert.equal(routes[0].shape, 'sine');
  assert.equal(routes[0].target, 'bloomBase');
  assert.equal(routes[0].amount, 3);
  assert.equal(routes[0].rate, 0.05);
  assert.equal(routes[1].shape, 'snare');
  assert.equal(routes[1].curve, 'linear');
  assert.equal(routes[1].enabled, false);
  assert.equal(routes[1].id, 'mod_3');
});

test('los targets de modulación existen en params o en el rack FX', () => {
  assert.ok(MOD_TARGET_MAP.has('bloomBase'));
  assert.ok(MOD_TARGET_MAP.has('sensitivity'));
  assert.ok(MOD_TARGET_MAP.has('fx.feedback'));
  assert.ok(MOD_TARGET_MAP.has('fx.strobe'));
  assert.ok(!MOD_TARGET_MAP.has('fx.inexistente'));
});

test('LFO senoidal sincronizado al beat suma offset y respeta el rango', () => {
  State.bloomBase = 0.5;
  const mods = new Modulators([
    { id: 'a', source: 'lfo', shape: 'sine', rate: 1, phase: 0, target: 'bloomBase', amount: 1, curve: 'linear' }
  ]);
  mods.update({ beats: 0 });
  assert.ok(Math.abs(State.bloomBase - 0.5) < 1e-6);
  mods.update({ beats: 0.25 });
  assert.ok(Math.abs(State.bloomBase - 1.5) < 1e-6);
  mods.update({ beats: 0.75 });
  assert.ok(Math.abs(State.bloomBase - 0) < 1e-6);
  mods.clear(State);
  assert.equal(State.bloomBase, 0.5);
});

test('varias rutas sobre el mismo target se suman y clampan', () => {
  State.params.sensitivity = 1.5;
  const mods = new Modulators([
    { id: 'a', source: 'envelope', shape: 'kick', target: 'sensitivity', amount: 2 },
    { id: 'b', source: 'envelope', shape: 'kick', target: 'sensitivity', amount: 2 }
  ]);
  mods.update({ beats: 0, analyzer: { kick: 1 } });
  assert.equal(State.params.sensitivity, 3);
  mods.update({ beats: 0 });
  mods.clear(State);
  assert.equal(State.params.sensitivity, 1.5);
});

test('el valor base se actualiza si el usuario mueve el control modulado', () => {
  State.params.speed = 1;
  const mods = new Modulators([
    { id: 'a', source: 'lfo', shape: 'square', rate: 1, phase: 0, target: 'speed', amount: 0.5 }
  ]);
  mods.update({ beats: 0.1 });
  assert.equal(State.params.speed, 1.5);
  State.params.speed = 2;
  mods.update({ beats: 0.2 });
  assert.equal(State.params.speed, 2.5);
  mods.clear(State);
  assert.equal(State.params.speed, 2);
});

test('secuencia de pasos, envolventes y fase de compás', () => {
  const step = { source: 'step', steps: 8, pattern: [0, 0.5, 1, 0.25, 0.75, 0.1, 0.9, 0.4], phase: 0 };
  assert.ok(Math.abs(evalSource(step, 0, null) - (-1)) < 1e-6);
  assert.ok(Math.abs(evalSource(step, 0.5, null) - 0) < 1e-6);
  assert.ok(Math.abs(evalSource(step, 1, null) - 1) < 1e-6);

  const env = { source: 'envelope', shape: 'snare' };
  assert.equal(evalSource(env, 0, { snare: 0.8 }), 0.8);
  assert.equal(evalSource(env, 0, null), 0);

  const beat = { source: 'beat', shape: 'saw' };
  assert.ok(Math.abs(evalSource(beat, 0, null) - (-1)) < 1e-6);
  assert.ok(Math.abs(evalSource(beat, 2, null) - 0) < 1e-6);

  assert.ok(Math.abs(applyCurve(0.5, 'exp') - 0.25) < 1e-6);
  assert.ok(Math.abs(applyCurve(0.5, 'smooth') - 0.6875) < 1e-6);
});

test('el estado de rutas se mantiene serializable y aplica a FX', () => {
  State.fx.feedback = 0;
  const mods = new Modulators();
  const route = mods.addRoute({ source: 'envelope', shape: 'kick', target: 'fx.feedback', amount: 0.5 }, State);
  assert.ok(route);
  assert.equal(State.modulators.length, 1);
  mods.update({ beats: 0, analyzer: { kick: 1 } });
  assert.equal(State.fx.feedback, 0.5);
  const updated = mods.updateRoute(route.id, { amount: 0.25, enabled: false }, State);
  assert.equal(updated.enabled, false);
  mods.update({ beats: 0, analyzer: { kick: 1 } });
  assert.equal(State.fx.feedback, 0);
  mods.removeRoute(route.id, State);
  assert.equal(State.modulators.length, 0);
});

test('LFO aleatorio mantiene el valor dentro de cada ciclo', () => {
  const route = { source: 'lfo', shape: 'random', rate: 1, phase: 0 };
  const a = evalSource(route, 0.1, null);
  const b = evalSource(route, 0.9, null);
  assert.equal(a, b);
  assert.notEqual(a, evalSource(route, 1.1, null));
});
