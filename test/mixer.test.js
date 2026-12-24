import test from 'node:test';
import assert from 'node:assert/strict';
import { State } from '../src/core/State.js';
import { Engine } from '../src/core/Engine.js';
import { OutputSync } from '../src/core/OutputSync.js';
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

test('calidad adaptativa: recupera bloom y resolución manteniendo el límite de FPS', () => {
  const engine = fakeEngine();
  engine.applyQuality = () => {};
  State.autoQuality = true;
  for (const cap of [30, 60]) {
    State.fpsCap = cap;
    const a = engine.adaptive = { scale: .6, bloomOff: true, fastStreak: 0 };
    const sample = frames => {
      Object.assign(a, { frames, ms: 2000 });
      engine.updateAdaptive();
    };
    for (let i=0; i<15; i++) sample(cap*2);
    assert.equal(a.bloomOff, false);
    assert.equal(a.scale, 1);
    sample(cap);
    assert.equal(a.scale, .9);
  }
});

test('la salida aplica la calidad y el límite sólo cuando cambian', () => {
  let resets = 0;
  const output = Object.create(OutputSync.prototype);
  output.stage = { classList: { toggle() {} } };
  output.engine = { resetAdaptive: () => resets++ };
  output.analyzer = { bands: {} };
  State.autoQuality = true;
  const msg = { b: {}, autoQuality: false, q: .75, fps: 30 };
  output.receiveState(msg);
  output.receiveState(msg);
  assert.equal(resets, 1);
  assert.deepEqual([State.autoQuality, State.quality, State.fpsCap], [false, .75, 30]);
});

test('el control recibe las mediciones de su ventana de salida y descarta otras ventanas', () => {
  const control = Object.create(OutputSync.prototype);
  const output = Object.create(OutputSync.prototype);
  const origin = 'http://localhost:5173';
  const bus = new EventTarget();
  const source = {};
  const deliver = (data, from) => {
    const message = Object.assign(new Event('message'), { data, origin, source: from });
    bus.dispatchEvent(message);
  };
  const opener = { postMessage(data, target) {
    assert.equal(target, origin);
    deliver(data, source);
  } };
  const oldScale = State.renderScale;
  const oldOutput = State.isOutput;
  try {
    globalThis.addEventListener = bus.addEventListener.bind(bus);
    globalThis.location = { origin, protocol: 'http:' };
    globalThis.window = { opener };
    State.isOutput = false;
    control.outWin = source;
    control.init();
    State.renderScale = .7;
    output.engine = { adaptive: { bloomOff: true }, contextLost: false };
    output.reportPerformance(57);
    deliver({ performanceReport: { fps: 12, scale: 1 } }, {});
    const report = control.performanceReport;
    assert.deepEqual([report.fps, report.scale, report.bloomOff, report.lost], [57, .7, true, false]);
    assert.ok(Number.isFinite(report.at));
  } finally {
    State.renderScale = oldScale;
    State.isOutput = oldOutput;
    delete globalThis.addEventListener;
    delete globalThis.location;
    delete globalThis.window;
  }
});

test('el render omite canales invisibles y conserva A en aditivo y Screen', () => {
  resetMixState();
  const engine = fakeEngine();
  engine.selectB(1);
  const draws = [];
  const pass = (...keys) => ({ uniforms: Object.fromEntries(keys.map(k => [k, { value: 0 }])) });
  Object.assign(engine, {
    renderer: { getPixelRatio: () => 1 }, camera: { aspect: 1 }, adaptive: {}, rtA: {}, rtB: {},
    renderScene: index => draws.push(index), mixPass: pass('tA','tB','uMix','uMode','legacyA','legacyB'), bloomPass: {},
    fusion:{prepare(){},bind(){}},
    updateRack() {}, strobePass: pass('uAmt'), rgbSplitPass: pass('uAb','uAmt'),
    finalPass: pass('uT'), composer: { render() {} }
  });
  for (const s of engine.scenes) s.update = () => {};
  for (const [mode, fade, expected] of [
    ['fade', 0, [0]], ['wipe', 1, [1]], ['fade', .5, [0,1]], ['add', 1, [0,1]], ['screen', 1, [0,1]]
  ]) {
    State.transitionMode = mode;
    engine.setManualCrossfade(fade);
    draws.length = 0;
    engine.render(1/60, 0, { kick: 0, tension: 0, hat: 0 });
    assert.deepEqual(draws, expected);
  }
});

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
