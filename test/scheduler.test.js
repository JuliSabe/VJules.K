import test from 'node:test';
import assert from 'node:assert/strict';
import { SceneScheduler, QUANTIZE_BEATS } from '../src/core/SceneScheduler.js';

function makeScheduler(state) {
  const applied = [];
  const scheduler = new SceneScheduler(idx => {
    applied.push(idx);
    state.curScene = idx;
  }, () => state);
  return { scheduler, applied };
}

test('cuantiza el cambio al próximo compás', () => {
  const state = { curScene: 0, barPhase: 0.25, quantize: 'bar' };
  const { scheduler, applied } = makeScheduler(state);

  assert.equal(scheduler.request(3), true);
  assert.equal(scheduler.pending.idx, 3);
  assert.equal(scheduler.pending.remaining, 3); // faltan 3 tiempos para el compás
  assert.deepEqual(applied, []);

  scheduler.update(1, 120); // 2 beats
  assert.deepEqual(applied, []);
  scheduler.update(0.5, 120); // 1 beat más
  assert.deepEqual(applied, [3]);
  assert.equal(scheduler.pending, null);
});

test('inmediato y cut aplican al instante', () => {
  const state = { curScene: 0, barPhase: 0.4, quantize: 'bar' };
  const { scheduler, applied } = makeScheduler(state);
  scheduler.request(2, { immediate: true });
  assert.deepEqual(applied, [2]);

  state.quantize = 'cut';
  scheduler.request(4);
  assert.deepEqual(applied, [2, 4]);
});

test('volver a la escena actual cancela el cambio pendiente', () => {
  const state = { curScene: 0, barPhase: 0.1, quantize: 'bar' };
  const { scheduler, applied } = makeScheduler(state);
  scheduler.request(3);
  assert.ok(scheduler.pending);
  scheduler.request(0);
  assert.equal(scheduler.pending, null);
  scheduler.update(5, 120);
  assert.deepEqual(applied, []);
});

test('pedir dos veces la misma escena no reinicia la cuenta', () => {
  const state = { curScene: 0, barPhase: 0.25, quantize: '1/2' };
  const { scheduler } = makeScheduler(state);
  scheduler.request(3);
  assert.equal(scheduler.pending.remaining, QUANTIZE_BEATS['1/2'] - 1);
  const before = scheduler.pending.remaining;
  scheduler.update(0.25, 120); // medio beat
  const after = scheduler.pending.remaining;
  scheduler.request(3);
  assert.equal(scheduler.pending.remaining, after);
  assert.ok(after < before);
});

test('cuantización de 4 compases espera el bloque completo', () => {
  const state = { curScene: 1, barPhase: 0.5, quantize: '4bar' };
  const { scheduler, applied } = makeScheduler(state);
  scheduler.request(5);
  // 2 beats dentro del compás 3 de 4 => faltan 14 beats
  assert.equal(scheduler.pending.remaining, 14);
  scheduler.update(7, 120); // 14 beats a 120 BPM
  assert.deepEqual(applied, [5]);
});
