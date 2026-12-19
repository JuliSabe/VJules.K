import './style.css';
import { State } from './core/State.js';
import { Engine } from './core/Engine.js';
import { OutputSync } from './core/OutputSync.js';
import { AutoDirector } from './core/AutoDirector.js';
import { AudioCapture } from './audio/AudioCapture.js';
import { SpectrumAnalyzer } from './audio/SpectrumAnalyzer.js';
import { TempoTracker } from './audio/TempoTracker.js';
import { SceneScheduler } from './core/SceneScheduler.js';
import { MidiController } from './input/MidiController.js';
import { CoreCrystalGPU } from './scenes/CoreCrystalGPU.js';
import { NeonHighwayGPU } from './scenes/NeonHighwayGPU.js';
import { WaveMatrixGPU } from './scenes/WaveMatrixGPU.js';
import { TorusKnotGPU } from './scenes/TorusKnotGPU.js';
import { InfernoGPU } from './scenes/InfernoGPU.js';
import { SynthOceanGPU } from './scenes/SynthOceanGPU.js';
import { StarVoyageGPU } from './scenes/StarVoyageGPU.js';
import { Hud } from './ui/Hud.js';
import { AnymaTitanGPU } from './scenes/AnymaTitanGPU.js';
import { DuneWormGPU } from './scenes/DuneWormGPU.js';
import { VasoGPU } from './scenes/VasoGPU.js';
import { NightHouseGPU } from './scenes/NightHouseGPU.js';
import { PatioCumbieroGPU } from './scenes/PatioCumbieroGPU.js';
import { MaradonaRelief } from './scenes/MaradonaRelief.js';
import { loadSettings, saveSettings } from './core/Settings.js';
import { applyTextMotion } from './ui/TextOverlay.js';
import { Modulators } from './core/Modulators.js';
import { Playlist } from './core/Playlist.js';
import { preservePreviousSession, saveAutosave } from './core/Project.js';
import { soakOptions, startSoak } from './core/Soak.js';
import { graphics } from './config/graphics.js';
import { ShowControl } from './generative/ShowControl.js';

// Cargar ajustes antes de crear el Engine para que calidad/params estén listos.
const soak = !State.isOutput && soakOptions(location.search);
if (soak) {
  State.diagnosticRun=true;
  State.profile=soak.profile;
  State.fpsCap=graphics[soak.profile].fps;
} else loadSettings();
const backupReady = !soak && !State.isOutput && preservePreviousSession();

const strobe = document.getElementById('strobe-overlay');
let audioStatusText = '';
let audioStatusColor = '';

const setAudioStatus = (text, color) => {
  if (text === audioStatusText && color === audioStatusColor) return;
  audioStatusText = text;
  audioStatusColor = color;
  const el = document.getElementById('audio-status');
  if (el) {
    el.innerText = text;
    el.style.color = text === 'DEMO' ? '' : color;
  }
  document.getElementById('btn-audio-win')?.classList.toggle('active', capture.mode === 'system');
  document.getElementById('btn-audio-mic')?.classList.toggle('active', capture.mode === 'input');
  document.getElementById('btn-audio-line')?.classList.toggle('active', capture.mode === 'line');
};

const capture = new AudioCapture(setAudioStatus);
const analyzer = new SpectrumAnalyzer(capture);

const relief = new MaradonaRelief();
const scenes = [
  new CoreCrystalGPU(),
  new NeonHighwayGPU(),
  new WaveMatrixGPU(),
  new TorusKnotGPU(),
  new InfernoGPU(),
  new SynthOceanGPU(),
  new StarVoyageGPU(),
  new AnymaTitanGPU(),
  new DuneWormGPU(),
  new VasoGPU(),
  new NightHouseGPU(),
  new PatioCumbieroGPU(),
  relief
];

const engine = new Engine(document.getElementById('canvas-container'), scenes);
engine.setScene(5, { immediate: true }); // Arranca en Synth Ocean GPU

const tempo = new TempoTracker();
const modulators = new Modulators(State.modulators);
State.modulators = modulators.toJSON();
let hud;
let playlist;
const scheduler = new SceneScheduler(idx => hud?.applyScene(idx), () => State);
const outputSync = new OutputSync(engine, analyzer, idx => {
  if (State.isOutput) {
    State.curScene = idx;
    engine.applyScenePalette?.(idx);
  } else {
    hud?.selectScene(idx, { immediate: true });
  }
});

playlist = new Playlist(idx => hud?.selectScene(idx, { immediate: true }), State.playlist);

// Acceso de depuración sólo en desarrollo (consola del navegador).
if (import.meta.env.DEV) {
  window.__vjules = { engine, scenes, State, analyzer, tempo, scheduler, modulators, playlist, outputSync };
}

const midi = new MidiController({
  onSceneChange: idx => hud?.selectScene(idx),
  onParamChange: (key, val) => hud?.syncSingleParam(key, val),
  onFlash: on => (strobe.style.opacity = on && !State.blackout ? State.safety?.flash??.6 : 0),
  onStatus: msg => {
    const el = document.getElementById('midi-status');
    if (el) el.innerText = msg;
  },
  onClockBpm: bpm => tempo.setMidiBpm(bpm),
  onClockStop: () => tempo.clearManual(),
  onAction: (action, val) => hud?.handleMidiAction(action, val)
});

hud = new Hud({ capture, analyzer, engine, outputSync, midi, tempo, scheduler, modulators, playlist });
const autoDirector = new AutoDirector(
  analyzer,
  // AutoDirector ya decide el momento (compás o drop): aplicamos sin esperar otra cola.
  (idx,opts) => hud.applyScene(idx,opts),
  () => { hud.syncSceneButtons(); hud.syncMixerUI(); hud.syncGenerator(); },
  idx => scenes[idx]?.paletteVariants || null,
  {engine,tempo,modulators,scheduler,playlist,output:outputSync,
    blackout:on=>hud.setBlackout(on),impact:()=>hud.lookPanel.trigger('impact'),
    resume:()=>{
      scheduler.cancel();
      playlist.stop();
      hud.lookPanel.cancel();
      if (!State.mixAnimating && State.sceneB>=0) engine.hardCut(State.crossfade>.5?State.sceneB:State.sceneA);
      hud.syncPlaylistUI();
      hud.syncPaletteSelect();
    },
    preview:()=>{ if (!State.showPreview) document.getElementById('btn-prev').click(); }
  }
);
hud.director=autoDirector;
engine.onSceneError=(index,error)=>{
  autoDirector.failed.add(index);
  autoDirector.note(`Precarga ${index+1}: ${String(error).slice(0,100)}`);
};
if (import.meta.env.DEV) window.__vjules.director=autoDirector;

hud.init();
outputSync.init();
const measure = soak && startSoak(engine,State,soak,autoDirector);
if (soak && !soak.panel) document.getElementById('hud').style.display='none';

if (!State.isOutput) {
  const show = new ShowControl();
  let last = performance.now();
  const audioTick = () => {
    const now = performance.now();
    const dt = Math.min(0.1, (now - last) / 1000);
    last = now;

    try { analyzer.update(dt, State.params); }
    catch (err) {
      capture.releaseSource();
      capture.interrupted=true;
      autoDirector.note(`Audio interrumpido: ${err}`);
    }
    hud.lookPanel.tick(dt);
    relief.advanceLight(dt, State, analyzer);
    // Tempo y fase de beat (tap/MIDI/kicks; en demo sigue el reloj de 124 BPM).
    tempo.update(dt, analyzer, {
      audioActive: capture.ready && !!capture.analyser,
      now: now / 1000
    });
    State.bpm = tempo.bpm;
    State.bpmSource = tempo.source;
    State.beatPhase = tempo.phase;
    State.barPhase = tempo.barPhase;
    State.beatCount = tempo.beat;
    analyzer.structure.update(dt, State.bpm, analyzer);
    if (!State.blackout) show.advance(dt,State,analyzer);
    State.musicMacros = !State.auto && State.followMusic
      ? analyzer.structure.blend(dt, State.macros, State.musicAmount) : null;
    // Las transiciones A/B avanzan con el audio aunque la vista previa esté oculta.
    if (!State.blackout) engine.updateTransition(dt);
    // Los colores se actualizan con el audio, no con el render, para que el
    // texto automático siga la escena aunque la vista previa esté oculta.
    State.updateColors(dt);
    // El tiempo del show avanza con el audio, no con el render: así la salida
    // sigue animándose aunque la ventana de control oculte la vista previa.
    State.flowTime += dt * State.visual.params.speed * (1 + State.visualMacros.energy * .85) *
      (1 + (analyzer.kick * 2.0 + analyzer.energy * 0.7) * State.visual.params.motion);
    if (!State.blackout) scheduler.update(dt, State.bpm);
    modulators.update({ beats: tempo.beats, analyzer, state: State });
    if (!State.blackout) playlist.update(tempo.beats);
    // La vista dirigida incorpora las rutas activas sin modificar sus bases.
    try { autoDirector.update(dt,scenes.length,playlist.playing); }
    catch (err) { autoDirector.recover(err); }
    // Con la salida abierta y la vista previa oculta no hace falta refrescar
    // los medidores del HUD a 60 Hz; el transporte queda en 4 Hz.
    const uiVisible = !outputSync.outWin || State.showPreview;
    hud.updateTextColor(analyzer);
    if (uiVisible) hud.updateMeters(analyzer);
    hud.updateTransport(uiVisible ? 50 : 250);
    outputSync.sendState(() => {
      document.getElementById('btn-out').classList.remove('active');
      document.getElementById('btn-prev').style.display = 'none';
    });
  };

  // El worker mantiene el análisis vivo cuando la pestaña de control no dibuja.
  let audioWorker = null;
  try {
    const workerUrl = URL.createObjectURL(new Blob(['setInterval(()=>postMessage(0),16)']));
    audioWorker = new Worker(workerUrl);
    URL.revokeObjectURL(workerUrl);
    audioWorker.onmessage = audioTick;
    audioWorker.onerror = () => {
      audioWorker?.terminate();
      audioWorker = null;
      setInterval(audioTick, 16);
    };
  } catch {
    setInterval(audioTick, 16);
  }

  // Autosave versionado del show (proyecto + mapa MIDI) cada 15 s.
  if (backupReady) {
    setInterval(() => {
      if (!saveAutosave({ midiMap: midi.exportMap() })) {
        hud.setProjectStatus('Falló el autosave. Exportá el show como JSON.', true);
      }
    }, 15000);
  } else if (!soak) {
    hud.setProjectStatus('Sin espacio para respaldar la sesión anterior. Autosave pausado; exportá el show.', true);
  }
}

let prevRender = performance.now();
let nextFrame = performance.now();
let fpsFrames = 0;
let fpsLast = performance.now();
const vjText = document.getElementById('vj-text');
const vjImage = document.getElementById('vj-image');

function animate() {
  requestAnimationFrame(animate);
  const now = performance.now();

  const cap = State.profile==='eco' ? 30 : State.fpsCap;
  if (cap) {
    const interval = 1000 / cap;
    // 1 ms de tolerancia para no perder frames por jitter del rAF.
    if (now + 1 < nextFrame) return;
    nextFrame += interval;
    // Si veníamos de un salto grande, no intentamos recuperar frames de golpe.
    if (now - nextFrame > interval) nextFrame = now + interval;
  }

  if (!State.isOutput && outputSync.outWin && !State.showPreview) return;

  const dt = Math.min(0.1, (now - prevRender) / 1000);
  prevRender = now;

  // La salida no tiene audioTick: actualiza colores y fase de beat en cada frame.
  if (State.isOutput) {
    if (outputSync.lastPacket && now-outputSync.lastPacket>2500) {
      strobe.style.opacity=0;
      State.fx.strobe=0;
      State.flowTime+=dt*.25;
      analyzer.kick=analyzer.snare=analyzer.hat=0;
    }
    State.updateColors(dt);
    outputSync.tickTempo();
  }
  // Congelar sólo la imagen 3D: reloj, mezcla, seguridad y overlays siguen activos.
  const brightness=String(State.safety?.brightness??1);
  if (outputSync.stage.style.opacity!==brightness) outputSync.stage.style.opacity=brightness;
  if (State.safety && +strobe.style.opacity>State.safety.flash) strobe.style.opacity=State.safety.flash;
  try { engine.render(dt, State.flowTime, analyzer); }
  catch (err) {
    engine.metrics.fault=String(err).slice(0,120);
    if (!State.isOutput) autoDirector.recover(err);
  }
  if (measure) measure(now);
  applyTextMotion(vjText, vjImage, analyzer, State);

  if (!engine.contextLost && !State.live.frozen) fpsFrames++;
  if (now - fpsLast >= 500) {
    const fps = Math.round(fpsFrames * 1000 / (now - fpsLast));
    const el = document.getElementById('fps-meter');
    if (State.isOutput) outputSync.reportPerformance(fps);
    else if (el && !outputSync.outWin) el.innerText = State.live.frozen ? 'Congelado' : fps + ' FPS';
    fpsFrames = 0;
    fpsLast = now;
  }
}

animate();

addEventListener('beforeunload', () => {
  saveSettings();
  if (backupReady) saveAutosave({ midiMap: midi.exportMap() });
  capture.stop();
  outputSync.outWin?.close?.();
});

addEventListener('pagehide',event=>{
  if (!event.persisted) engine.dispose();
});
