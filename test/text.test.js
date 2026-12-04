import test from 'node:test';
import assert from 'node:assert/strict';
import { State } from '../src/core/State.js';
import { applyPreset, resetSettings } from '../src/core/Settings.js';
import {
  DEFAULT_TEXT,
  TEXT_FONTS,
  TEXT_MOTIONS,
  TEXT_POSITIONS
} from '../src/config/text.js';

test('las fuentes del overlay son válidas y no se repiten', () => {
  const values = TEXT_FONTS.map(font => font.value);
  assert.equal(new Set(values).size, values.length);
  assert.ok(values.includes(DEFAULT_TEXT.font));
  for (const font of TEXT_FONTS) {
    assert.ok(font.value.length > 0, font.label);
    assert.ok(font.label.length > 0, font.value);
    assert.match(font.value, /sans-serif|cursive|monospace/);
  }
});

test('los movimientos de texto tienen ids únicos y un default válido', () => {
  const ids = TEXT_MOTIONS.map(motion => motion.id);
  assert.equal(new Set(ids).size, ids.length);
  assert.ok(ids.includes(DEFAULT_TEXT.motion));
  for (const motion of TEXT_MOTIONS) {
    assert.ok(motion.label.length > 0, motion.id);
  }
});

test('las posiciones de texto son únicas y quedan dentro de pantalla', () => {
  const ids = TEXT_POSITIONS.map(position => position.id);
  assert.equal(new Set(ids).size, ids.length);
  for (const position of TEXT_POSITIONS) {
    assert.ok(position.x > 0 && position.x < 1, position.id);
    assert.ok(position.y > 0 && position.y < 1, position.id);
  }
});

test('resetSettings restaura el estilo del texto pero conserva el contenido', () => {
  State.textContent = 'MI TEXTO';
  State.textFont = "'Monoton', cursive";
  State.textColorMode = 'manual';
  State.textColor = '#ff0066';
  State.textSize = 8;
  State.textMotion = 'shake';
  State.textMotionAmount = 2;
  State.textPosition = 'top';
  State.textX = 0.9;
  State.textY = 0.9;

  resetSettings();

  assert.equal(State.textContent, 'MI TEXTO');
  assert.equal(State.textFont, DEFAULT_TEXT.font);
  assert.equal(State.textColorMode, DEFAULT_TEXT.colorMode);
  assert.equal(State.textColor, DEFAULT_TEXT.color);
  assert.equal(State.textSize, DEFAULT_TEXT.size);
  assert.equal(State.textMotion, DEFAULT_TEXT.motion);
  assert.equal(State.textMotionAmount, DEFAULT_TEXT.motionAmount);
  assert.equal(State.textPosition, DEFAULT_TEXT.position);
  assert.equal(State.textX, DEFAULT_TEXT.x);
  assert.equal(State.textY, DEFAULT_TEXT.y);
});

test('los presets de movimiento no pisan el estilo del texto', () => {
  State.textMotion = 'wave';
  State.textColorMode = 'manual';
  State.textColor = '#00aa88';

  applyPreset('club');

  assert.equal(State.textMotion, 'wave');
  assert.equal(State.textColorMode, 'manual');
  assert.equal(State.textColor, '#00aa88');
});
