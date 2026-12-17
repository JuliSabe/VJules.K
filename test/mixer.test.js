import test from 'node:test';
import assert from 'node:assert/strict';
import { State } from '../src/core/State.js';
import { Engine } from '../src/core/Engine.js';
import { defaultFxRack } from '../src/config/settings.js';

function fakeEngine(count = 4) {
  const engine = Object.create(Engine.prototype);
  engine.scenes = Array.from({ length: count }, (_, i) => ({ name: `S${i}`, _inited: false }));
  engine.ensureScene = i => {
    engine.scenes[i]._inited = true;
    return engine.scenes[i];
  };
  engine.applyScenePalette = () => {};
  engine.transition = { active: false, progress: 0, beats: 0 };
  return engine;
}

function resetMixState() {
  State.curScene = 0;
  State.sceneA = 0;
  State.sceneB = -1;
  State.crossfade = 0;
  State.mixAnimating = false;
  State.transition = '1beat';
  State.transitionMode = 'fade';
  State.bpm = 120;
  State.bloomBase = 0.45;
  State.fx = defaultFxRack();
}

test('setScene con transición arranca A/B y updateTransition completa el crossfade', () => {
  resetMixState();
  State.transition = '2beats';
  const engine = fakeEngine();
  engine.setScene(2);
  assert.equal(State.sceneA, 0);
  assert.equal(State.sceneB, 2);
  assert.equal(State.curScene, 2);
  assert.equal(State.crossfade, 0);
  assert.equal(State.mixAnimating, true);
  assert.equal(engine.transition.active, true);
  assert.equal(engine.transition.beats, 2);

  // A 120 BPM, 1 compás (2 beats) = 1 s de transición.
  engine.updateTransition(0.5);
  assert.ok(State.crossfade > 0.4 && State.crossfade < 0.6);
  assert.equal(engine.transition.active, true);

  engine.updateTransition(0.6);
  assert.equal(State.sceneA, 2);
  assert.equal(State.sceneB, -1);
  assert.equal(State.crossfade, 0);
  assert.equal(State.mixAnimating, false);
  assert.equal(engine.transition.active, false);
});

test('setScene inmediato o con transición cut hace hardCut', () => {
  resetMixState();
  const engine = fakeEngine();
  engine.setScene(3, { immediate: true });
  assert.equal(State.sceneA, 3);
  assert.equal(State.sceneB, -1);
  assert.equal(State.curScene, 3);
  assert.equal(State.mixAnimating, false);

  State.transition = 'cut';
  engine.setScene(1);
  assert.equal(State.sceneA, 1);
  assert.equal(State.sceneB, -1);
  assert.equal(State.curScene, 1);
});

test('mezclador manual: selectB, crossfader, swap y reset', () => {
  resetMixState();
  const engine = fakeEngine();
  engine.hardCut(1);
  assert.equal(engine.selectB(3), true);
  assert.equal(State.sceneB, 3);
  engine.setManualCrossfade(0.25);
  assert.equal(State.sceneA, 1);
  assert.equal(State.sceneB, 3);
  assert.equal(State.crossfade, 0.25);

  assert.equal(engine.swapMix(), true);
  assert.equal(State.sceneA, 3);
  assert.equal(State.sceneB, 1);
  assert.equal(State.curScene, 3);
  assert.ok(Math.abs(State.crossfade - 0.75) < 1e-6);

  engine.resetMixer();
  assert.equal(State.sceneA, 3);
  assert.equal(State.sceneB, -1);
  assert.equal(State.crossfade, 0);
  assert.equal(engine.scenes[3]._inited, true);
});

test('setManualCrossfade elige la escena siguiente si no hay B', () => {
  resetMixState();
  State.curScene = 0;
  State.sceneA = 0;
  const engine = fakeEngine(3);
  engine.setManualCrossfade(0.6);
  assert.equal(State.sceneB, 1);
  assert.equal(State.crossfade, 0.6);
});

test('applyRemoteMix sincroniza la salida y valida escenas', () => {
  resetMixState();
  const engine = fakeEngine();
  engine.applyRemoteMix(2, 1, 0.3);
  assert.equal(State.sceneA, 2);
  assert.equal(State.sceneB, 1);
  assert.ok(Math.abs(State.crossfade - 0.3) < 1e-6);
  assert.equal(State.mixAnimating, false);
  assert.equal(engine.transition.active, false);

  engine.hardCut(0);
  engine.applyRemoteMix(99, 1, 0.5);
  assert.equal(State.sceneA, 0);
});

test('updateRack activa sólo los pases con intensidad y calcula el pulso de strobe', () => {
  resetMixState();
  const engine = fakeEngine();
  let resetCount = 0;
  const pass = () => ({
    enabled: false,
    uniforms: { uAmt: { value: 0 }, uSeg: { value: 0 }, uPulse: { value: 0 } }
  });
  engine.feedbackPass = Object.assign(pass(), { resetHistory: () => resetCount++ });
  engine.kaleidoPass = pass();
  engine.mirrorPass = pass();
  engine.pixelatePass = pass();
  engine.zoomBlurPass = pass();
  engine.strobePass = pass();
  engine._feedbackWasOn = false;

  State.fx.feedback = 0.5;
  State.fx.strobe = 0.5;
  State.beatPhase = 0;
  Engine.prototype.updateRack.call(engine, 0);
  assert.equal(engine.feedbackPass.enabled, true);
  assert.equal(engine.feedbackPass.uniforms.uAmt.value, 0.5);
  assert.equal(engine.kaleidoPass.enabled, false);
  assert.equal(engine.strobePass.enabled, true);
  assert.ok(engine.strobePass.uniforms.uPulse.value > 0.9);

  State.fx.feedback = 0;
  State.fx.strobe = 0;
  Engine.prototype.updateRack.call(engine, 0);
  assert.equal(resetCount, 1);
  assert.equal(engine.strobePass.enabled, false);
});
