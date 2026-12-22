import test from 'node:test';
import assert from 'node:assert/strict';
import { PALETTES, SCENE_PALETTES, State } from '../src/core/State.js';
import { PARAM_DEFS } from '../src/config/settings.js';
import { SCENE_COUNT } from '../src/core/Playlist.js';

test('cada escena tiene una paleta válida', () => {
  assert.equal(SCENE_PALETTES.length, SCENE_COUNT);
  for (const key of SCENE_PALETTES) {
    assert.ok(PALETTES[key], `paleta faltante: ${key}`);
  }
});

test('State.params cubre todas las definiciones', () => {
  for (const def of PARAM_DEFS) {
    assert.equal(typeof State.params[def.key], 'number', def.key);
  }
});

test('setPalette aplica la paleta anyma de la escena 8', () => {
  State.setPalette('anyma');
  assert.equal('#' + State.palTgt[1].getHexString(), '#6e8499');
});
