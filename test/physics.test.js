import test from 'node:test';
import assert from 'node:assert/strict';
import { Spring } from '../src/audio/Physics.js';

test('el resorte vuelve al reposo después de un impulso', () => {
  const spring = new Spring(140, 11);
  spring.impulse(10);

  let pos = 0;
  for (let i = 0; i < 600; i++) pos = spring.update(1 / 60);

  assert.ok(Math.abs(pos) < 0.01, `pos=${pos}`);
  assert.ok(Math.abs(spring.vel) < 0.01, `vel=${spring.vel}`);
});

test('setTarget lleva el resorte al objetivo', () => {
  const spring = new Spring(120, 12);
  spring.setTarget(5);

  for (let i = 0; i < 600; i++) spring.update(1 / 60);

  assert.ok(Math.abs(spring.pos - 5) < 0.05, `pos=${spring.pos}`);
});
