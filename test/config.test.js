import test from 'node:test';
import assert from 'node:assert/strict';
import {
  PARAM_DEFS,
  FX_DEFS,
  PRESETS,
  QUICK_KEYS,
  defaultParams,
  ALL_BY_KEY
} from '../src/config/settings.js';

test('las definiciones de parámetros son válidas y no se repiten', () => {
  const keys = new Set();
  for (const def of [...PARAM_DEFS, ...FX_DEFS]) {
    assert.ok(!keys.has(def.key), `clave duplicada: ${def.key}`);
    keys.add(def.key);

    if (def.type === 'select') {
      assert.ok(Array.isArray(def.options) && def.options.length >= 2, `${def.key} sin opciones`);
      assert.ok(def.options.some(o => o.value === def.def), `${def.key} con default inválido`);
    } else {
      assert.ok(def.min < def.max, `${def.key} con rango inválido`);
      assert.ok(def.step > 0, `${def.key} con step inválido`);
      assert.ok(def.def >= def.min && def.def <= def.max, `${def.key} default fuera de rango`);
    }
  }
});

test('los presets sólo tocan parámetros existentes y dentro de rango', () => {
  for (const [id, preset] of Object.entries(PRESETS)) {
    assert.ok(preset.label, `${id} sin etiqueta`);
    for (const [key, value] of Object.entries(preset.params)) {
      const def = PARAM_DEFS.find(d => d.key === key);
      assert.ok(def, `${id} usa un parámetro inexistente: ${key}`);
      assert.ok(value >= def.min && value <= def.max, `${id}.${key} fuera de rango`);
    }
    if (preset.bloom != null) assert.ok(preset.bloom >= 0 && preset.bloom <= 3);
    if (preset.ab != null) assert.ok(preset.ab >= 0 && preset.ab <= 3);
  }
});

test('los controles rápidos apuntan a definiciones reales', () => {
  assert.ok(QUICK_KEYS.length >= 6);
  for (const key of QUICK_KEYS) assert.ok(ALL_BY_KEY.has(key), `atajo inexistente: ${key}`);
});

test('defaultParams devuelve los valores de fábrica', () => {
  const params = defaultParams();
  for (const def of PARAM_DEFS) assert.equal(params[def.key], def.def);
});
