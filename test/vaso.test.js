import test from 'node:test';
import assert from 'node:assert/strict';
import { dancePose } from '../src/scenes/VasoGPU.js';
import { State } from '../src/core/State.js';
import { serializeProject, applyProject } from '../src/core/Project.js';

test('el baile alterna flexiones y alzadas y repite el ciclo cada dos tiempos', () => {
  assert.deepEqual(dancePose(0), [-1,1,0]);
  assert.deepEqual(dancePose(.5), [0,0,1]);
  assert.deepEqual(dancePose(1), [1,1,0]);
  assert.deepEqual(dancePose(1.5), [0,0,1]);
  for (let i=0;i<32;i++) assert.deepEqual(dancePose(i/16),dancePose(i/16+2));
});

test('la escena 10 guarda el baile y abre proyectos antiguos caminando', () => {
  State.curScene=9;
  State.vasoDance=true;
  const project=serializeProject();
  State.vasoDance=false;
  applyProject(project);
  assert.equal(State.vasoDance,true);
  delete project.vasoDance;
  applyProject(project);
  assert.equal(State.vasoDance,false);
  assert.equal(State.curScene,9);
});
