import test from 'node:test';
import assert from 'node:assert/strict';
import { State } from '../src/core/State.js';
import {
  PROJECT_VERSION,
  SNAPSHOTS_KEY,
  serializeProject,
  validateProject,
  applyProject,
  saveSnapshot,
  loadSnapshot,
  readSnapshots,
  saveAutosave,
  preservePreviousSession,
  loadAutosave
} from '../src/core/Project.js';
import { Playlist, sanitizePlaylist } from '../src/core/Playlist.js';
import { Modulators } from '../src/core/Modulators.js';
import { defaultFxRack } from '../src/config/settings.js';
import { AutoDirector } from '../src/core/AutoDirector.js';
import { Hud } from '../src/ui/Hud.js';
import { TempoTracker } from '../src/audio/TempoTracker.js';

test('la bandera de Casa Nocturna se guarda aparte del texto y se oculta en proyectos anteriores', () => {
  const previous = State.houseFlag;
  try {
    State.houseFlag = { visible:true, text:'¡Feliz cumple!', color:'#115590' };
    const data=serializeProject();
    State.houseFlag.text='Otro mensaje';
    applyProject(data);
    assert.deepEqual(State.houseFlag,{visible:true,text:'¡Feliz cumple!',color:'#115590'});
    assert.equal(State.textContent,data.text.content);
    applyProject({...data,houseFlag:{visible:1,text:'A'.repeat(100),color:'invalid'}});
    assert.equal(State.houseFlag.visible,false);
    assert.equal(State.houseFlag.text.length,48);
    assert.equal(State.houseFlag.color,'#194884');
    delete data.houseFlag;
    applyProject(data);
    assert.deepEqual(State.houseFlag,previous);
  } finally {
    State.houseFlag=previous;
  }
});

test('Patio Cumbiero conserva escena, nivel y playlist y acepta proyectos anteriores', () => {
  const previous = serializeProject();
  try {
    State.curScene = 11;
    State.patioLevel = 4;
    const data = serializeProject({ playlist: { items: [{ scene: 11, bars: 8 }] } });
    State.curScene = 0;
    State.patioLevel = 1;
    applyProject(data);
    assert.equal(State.curScene, 11);
    assert.equal(State.patioLevel, 4);
    assert.deepEqual(State.playlist.items, [{ scene: 11, bars: 8 }]);
    applyProject({ ...data, patioLevel: 8 });
    assert.equal(State.patioLevel, 1);
    State.patioLevel = 3;
    delete data.patioLevel;
    applyProject(data);
    assert.equal(State.patioLevel, 1);
  } finally {
    applyProject(previous);
  }
});

function withStorage(fn) {
  const store = new Map();
  const prev = globalThis.localStorage;
  globalThis.localStorage = {
    getItem: k => (store.has(k) ? store.get(k) : null),
    setItem: (k, v) => store.set(k, String(v)),
    removeItem: k => store.delete(k),
    clear: () => store.clear()
  };
  try {
    return fn(store);
  } finally {
    if (prev === undefined) delete globalThis.localStorage;
    else globalThis.localStorage = prev;
  }
}

test('serializeProject incluye versión, parámetros, FX, texto, moduladores y playlist', () => {
  State.params.sensitivity = 2.1;
  State.fx.feedback = 0.4;
  State.modulators = [{ id: 'm1', source: 'lfo', target: 'bloomBase', amount: 0.3 }];
  State.playlist = { items: [{ scene: 2, bars: 8 }], loop: false };
  State.projectName = 'Show Demo';
  const data = serializeProject({ midiMap: { cc: { 1: 'speed' } } });
  assert.equal(data.version, PROJECT_VERSION);
  assert.equal(data.name, 'Show Demo');
  assert.equal(data.params.sensitivity, 2.1);
  assert.equal(data.fx.feedback, 0.4);
  assert.equal(data.modulators.length, 1);
  assert.equal(data.modulators[0].id, 'm1');
  assert.equal(data.playlist.items[0].scene, 2);
  assert.equal(data.playlist.loop, false);
  assert.deepEqual(data.midiMap, { cc: { 1: 'speed' } });
  assert.equal(data.text.content, State.textContent);
  assert.equal(validateProject(data), true);
});

test('validateProject rechaza datos inválidos o versiones desconocidas', () => {
  assert.equal(validateProject(null), false);
  assert.equal(validateProject([]), false);
  assert.equal(validateProject({ version: 999 }), false);
  assert.equal(validateProject({ version: PROJECT_VERSION, params: null }), false);
  assert.equal(validateProject({ version: PROJECT_VERSION }), true);
});

test('applyProject aplica y acota valores llamando a los hooks', () => {
  State.params.sensitivity = 1;
  State.fx = defaultFxRack();
  State.modulators = [];
  State.playlist = { items: [], loop: true };
  const calls = [];
  const ok = applyProject({
    version: PROJECT_VERSION,
    name: 'Show Importado',
    scene: 4,
    bpm: 132,
    params: { sensitivity: 99, speed: 1.2 },
    fx: { feedback: 2, kaleido: 0.4 },
    text: { content: 'HOLA', size: 4, position: 'center' },
    paletteMode: 'acid',
    modulators: [{ id: 'r1', source: 'beat', target: 'fx.feedback', amount: 0.5 }],
    playlist: { items: [{ scene: 1, bars: 4 }], loop: true },
    midiMap: { cc: { 1: 'speed' } }
  }, {
    onBpm: bpm => calls.push(['bpm', bpm]),
    onScene: idx => calls.push(['scene', idx]),
    onMidiMap: map => calls.push(['midi', map]),
    onModulators: routes => calls.push(['mods', routes.length]),
    onPlaylist: pl => calls.push(['playlist', pl.items.length]),
    onSync: () => calls.push(['sync'])
  });
  assert.equal(ok, true);
  assert.equal(State.params.sensitivity, 3);
  assert.equal(State.params.speed, 1.2);
  assert.equal(State.fx.feedback, 1);
  assert.equal(State.fx.kaleido, 0.4);
  assert.equal(State.textContent, 'HOLA');
  assert.equal(State.textSize, 4);
  assert.equal(State.paletteMode, 'acid');
  assert.equal(State.projectName, 'Show Importado');
  assert.equal(State.modulators[0].target, 'fx.feedback');
  assert.equal(State.playlist.items[0].scene, 1);
  assert.deepEqual(calls.find(c => c[0] === 'bpm'), ['bpm', 132]);
  assert.deepEqual(calls.find(c => c[0] === 'scene'), ['scene', 4]);
  assert.ok(calls.some(c => c[0] === 'midi'));
  assert.ok(calls.some(c => c[0] === 'sync'));
});

test('applyProject ignora un proyecto inválido', () => {
  const before = State.params.speed;
  assert.equal(applyProject({ version: 99, params: { speed: 2 } }), false);
  assert.equal(State.params.speed, before);
});

test('snapshots en 4 slots y autosave usan localStorage', () => {
  withStorage(() => {
    assert.deepEqual(readSnapshots(), [null, null, null, null]);
    assert.equal(loadSnapshot(1), null);
    State.params.speed = 1.7;
    assert.ok(saveSnapshot(2));
    const loaded = loadSnapshot(2);
    assert.equal(loaded.params.speed, 1.7);
    assert.equal(readSnapshots()[1].params.speed, 1.7);
    assert.equal(saveSnapshot(5, {}), null);

    // Storage corrupto: no rompe.
    globalThis.localStorage.setItem(SNAPSHOTS_KEY, '{bad');
    assert.deepEqual(readSnapshots(), [null, null, null, null]);

    saveAutosave();
    const auto = loadAutosave();
    assert.equal(auto.version, PROJECT_VERSION);
    assert.equal(auto.params.speed, 1.7);
  });
});

test('un snapshot guarda la base del efecto sin interrumpir ni duplicar la modulación', () => {
  const mods = new Modulators();
  State.fx.feedback = 0.25;
  mods.addRoute({ source: 'lfo', shape: 'square', target: 'fx.feedback', amount: 0.5 });
  mods.update({ beats: 0 });
  const data = serializeProject();
  assert.equal(State.fx.feedback, 0.75);
  assert.equal(data.fx.feedback, 0.25);
  State.fx.feedback = 0.1;
  mods.update({ beats: 0 });
  applyProject(data, {
    beforeApply: () => mods.restore(),
    onModulators: routes => mods.setRoutes(routes)
  });
  mods.update({ beats: 0 });
  assert.equal(State.fx.feedback, 0.75);
  mods.clear();
  assert.equal(State.fx.feedback, 0.25);
});

test('si se agota la cuota de almacenamiento no se informa un guardado exitoso', () => {
  withStorage(() => {
    globalThis.localStorage.setItem = () => { throw new Error('Cuota agotada'); };
    assert.equal(saveAutosave(), null);
    assert.equal(saveSnapshot(1), null);
  });
});

test('playlist sanea items y avanza por compases', () => {
  const clean = sanitizePlaylist({
    items: [
      { scene: 99, bars: 4 },
      { scene: 2, bars: 0 },
      { scene: 1, bars: 99 }
    ],
    loop: false
  });
  assert.equal(clean.items.length, 2);
  assert.deepEqual(clean.items[0], { scene: 2, bars: 4 });
  assert.deepEqual(clean.items[1], { scene: 1, bars: 64 });

  const seen = [];
  const pl = new Playlist((scene, item) => seen.push([scene, item.bars]), {
    items: [{ scene: 0, bars: 2 }, { scene: 1, bars: 1 }],
    loop: false
  });
  assert.equal(pl.start(0), true);
  assert.deepEqual(seen, [[0, 2]]);
  assert.equal(pl.update(7.9), false);
  assert.equal(pl.update(8), true);
  assert.deepEqual(seen[1], [1, 1]);
  assert.equal(pl.update(12), false);
  assert.equal(pl.playing, false);
  assert.equal(pl.addItem(3, 4), true);
  assert.equal(pl.updateItem(0, { bars: 8 }).bars, 8);
  assert.equal(pl.removeItem(2), true);
  assert.equal(pl.items.length, 2);
});

test('la mezcla manual se conserva en JSON y una transición guarda su destino', () => {
  Object.assign(State, { curScene: 2, sceneA: 2, sceneB: 7, crossfade: .63, mixAnimating: false, transitionMode: 'screen' });
  const data = JSON.parse(JSON.stringify(serializeProject()));
  Object.assign(State, { sceneA: 5, sceneB: -1, crossfade: 0, transitionMode: 'fade' });
  applyProject(data);
  assert.deepEqual([State.sceneA, State.sceneB, State.crossfade, State.transitionMode], [2, 7, .63, 'screen']);
  State.mixAnimating = true;
  State.curScene = 7;
  const moving = serializeProject();
  assert.equal(moving.mix, null);
  applyProject(moving);
  assert.deepEqual([State.sceneA, State.sceneB, State.crossfade], [7, -1, 0]);
  applyProject({ ...data, mix: { a: 99, b: 7, crossfade: 1 } });
  assert.deepEqual([State.sceneA, State.sceneB], [2, -1]);
});

test('cargar un snapshot desde el panel conserva reloj, playlist, MIDI y rendimiento', () => {
  const playlist = new Playlist(null, { items: [{ scene: 3, bars: 2 }] });
  playlist.start(4);
  State.playlist = playlist.toJSON();
  State.fpsCap = 30;
  const tempo = new TempoTracker();
  const hud = {
    tempo, playlist, midi: { importMap: () => assert.fail('cambió el mapa MIDI') },
    engine: {}, applyScene() {}, syncAll() {}, syncSceneButtons() {}, syncMixerUI() {}, updatePendingUI() {}
  };
  const data = { version: 1, bpm: 156, scene: 4, fpsCap: 60, playlist: {}, midiMap: {}, params: { speed: 1.76 } };
  for (const source of [null, 'tap', 'midi']) {
    if (source) tempo.setBpm(128, source);
    assert.ok(Hud.prototype.applyProjectData.call(hud, data, { snapshot: true }));
    assert.equal(tempo.manualSource, source);
    assert.equal(playlist.playing, true);
    assert.equal(playlist.nextAt, 12);
    assert.deepEqual(State.playlist.items, [{ scene: 3, bars: 2 }]);
    assert.equal(State.fpsCap, 30);
    assert.equal(State.params.speed, 1.76);
  }
});

test('el respaldo de arranque sobrevive a varios autosaves de la nueva sesión', () => {
  withStorage(() => {
    saveAutosave({ name: 'Show anterior' });
    assert.ok(preservePreviousSession());
    saveAutosave({ name: 'Segundo' });
    saveAutosave({ name: 'Tercero' });
    assert.equal(loadAutosave(true).name, 'Show anterior');
    assert.equal(loadAutosave().name, 'Tercero');
  });
});

test('la playlist respeta el primer compás y no acumula retrasos entre entradas', () => {
  const pl = new Playlist(null, [{ scene: 2, bars: 1 }, { scene: 5, bars: 1 }]);
  pl.start(3.9);
  assert.equal(pl.nextAt, 8);
  assert.equal(pl.update(4), false);
  assert.equal(pl.update(8.02), true);
  assert.equal(pl.nextAt, 12);
  pl.prev(11.95);
  assert.equal(pl.nextAt, 16);
});

test('AUTO mantiene efectos y deja las escenas a la playlist mientras está activa', () => {
  State.autoScenes = true;
  let changes = 0;
  const director = new AutoDirector({}, () => changes++);
  director.pickTargets(13, true);
  assert.ok(director.targets);
  assert.equal(changes, 0);
  director.pickTargets(13, false);
  assert.equal(changes, 1);
});
