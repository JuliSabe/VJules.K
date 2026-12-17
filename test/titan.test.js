import test from 'node:test';
import assert from 'node:assert/strict';
import { AnymaTitanGPU } from '../src/scenes/AnymaTitanGPU.js';
import { State } from '../src/core/State.js';

test('el titán alterna puños y proyecta cada impacto en la línea de visión de sus nudillos', () => {
  const titan = new AnymaTitanGPU();
  titan.init();
  const analyzer = {
    bands: { sub: 0.4, bass: 0.5, lowMid: 0.1, mid: 0.2, highMid: 0, air: 0 },
    springs: { swayX: { pos: 0.3 }, swayY: { pos: -0.1 } },
    kick: 1, snare: 0, energy: 0.75, tension: 0
  };
  let time = 0;
  const frame = trig => {
    analyzer.trig = trig;
    time += 1 / 60;
    titan.update({ dt: 1 / 60, time, analyzer, state: State });
  };
  for (const hit of titan.hits) {
    frame(true);
    assert.ok(hit.amp > 0);
    assert.equal(hit.age, 0);
    const eye = titan.camBase.clone();
    eye.x += analyzer.springs.swayX.pos;
    eye.y += analyzer.springs.swayY.pos;
    const arm = hit === titan.hits[0] ? titan.leftArm : titan.rightArm;
    const knuckles = arm.wrist.localToWorld(eye.clone().set(0, -1.82, 0));
    const glass = titan.group.children.find(o => o.material === titan.screenMat);
    const ray = eye.clone().set(hit.x, hit.y, glass.position.z).sub(eye).normalize();
    assert.ok(ray.dot(knuckles.sub(eye).normalize()) > 0.99999);
    for (let i = 0; i < 28; i++) frame(false);
  }
  titan.dispose();
});

test('con reloj MIDI los puños siguen el pulso sin duplicar el bombo a contratiempo', () => {
  const titan = new AnymaTitanGPU();
  titan.init();
  const state = { ...State, bpm: 150, bpmSource: 'midi' };
  const analyzer = {
    bands: { sub: 0.3, bass: 0.5, lowMid: 0.1, mid: 0.2, highMid: 0, air: 0 },
    springs: { swayX: { pos: 0 }, swayY: { pos: 0 } },
    kick: 0.9, snare: 0, tension: 0
  };
  const contacts = [];
  for (let frame = 0; frame < 120; frame++) {
    state.beatCount = Math.floor(frame / 12);
    state.beatPhase = frame % 12 / 12;
    analyzer.trig = frame % 12 === 7;
    titan.update({ dt: 1/30, time: frame/30, analyzer, state });
    if (titan.hits.some(hit => hit.age === 0)) contacts.push(frame);
  }
  assert.deepEqual(contacts, [12,24,36,48,60,72,84,96,108]);
  titan.dispose();
});
