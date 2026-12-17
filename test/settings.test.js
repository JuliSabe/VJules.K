import test from 'node:test';
import assert from 'node:assert/strict';
import { State } from '../src/core/State.js';
import { applyPreset, resetSettings } from '../src/core/Settings.js';
import { PRESETS, defaultParams } from '../src/config/settings.js';

test('applyPreset aplica el preset y sus efectos', () => {
  assert.equal(applyPreset('festival'), true);
  assert.equal(State.preset, 'festival');
  assert.equal(State.params.sensitivity, PRESETS.festival.params.sensitivity);
  assert.equal(State.params.speed, PRESETS.festival.params.speed);
  assert.equal(State.bloomBase, PRESETS.festival.bloom);
  assert.equal(State.abAmount, PRESETS.festival.ab);
  assert.equal(State.fpsCap, PRESETS.festival.fpsCap);
});

test('applyPreset ignora ids desconocidos', () => {
  assert.equal(applyPreset('no-existe'), false);
});

test('resetSettings vuelve a los valores de fábrica', () => {
  State.params.sensitivity = 2.8;
  State.bloomBase = 2;
  State.abAmount = 2;
  State.fpsCap = 30;
  State.quantize = '4bar';
  State.autoQuality = false;

  resetSettings();

  const defaults = defaultParams();
  for (const [key, value] of Object.entries(defaults)) {
    assert.equal(State.params[key], value, key);
  }
  assert.equal(State.bloomBase, 0.45);
  assert.equal(State.abAmount, 0.65);
  assert.equal(State.fpsCap, 60);
  assert.equal(State.quality, 1);
  assert.equal(State.preset, 'custom');
  assert.equal(State.quantize, 'bar');
  assert.equal(State.autoQuality, true);
  assert.equal(State.blackout, false);
});
