import './style.css';
import './ui/fusion.css';
import { State } from './core/State.js';
import { Engine } from './core/Engine.js';
import { OutputSync } from './core/OutputSync.js';
import { AutoDirector } from './core/AutoDirector.js';
import { AudioCapture } from './audio/AudioCapture.js';
import { AudioEngine } from './audio/AudioEngine.js';
import { SceneScheduler } from './core/SceneScheduler.js';
import { MidiController } from './input/MidiController.js';
import { CoreCrystalGPU } from './scenes/CoreCrystalGPU.js';
import { NeonHighwayGPU } from './scenes/NeonHighwayGPU.js';
import { WaveMatrixGPU } from './scenes/WaveMatrixGPU.js';
import { TorusKnotGPU } from './scenes/TorusKnotGPU.js';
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
import { works,workAt,flashLimit,indexOfWork } from './visual/Works.js';
import { recipes,applyRecipe } from './visual/Fusion.js';
import { Artwork } from './visual/Artwork.js';
import { StudyArtwork } from './visual/Stage.js';
import { loadModel } from './visual/Exilio.js';
import { VisualClock } from './visual/Score.js';

// Cargar ajustes antes de crear el Engine para que calidad/params estén listos.
const soak = !State.isOutput && soakOptions(location.search);
const query=new URLSearchParams(location.search);
const recipe=!State.isOutput&&!soak?recipes[Number(query.get('fusion'))-1]:null;
const gallery=!State.isOutput && !soak?indexOfWork(recipe?.subject??query.get('gallery')):null;
if(recipe)applyRecipe(State.fusion,recipe);
if (soak) {
  State.diagnosticRun=true;
  State.profile=soak.profile;
  State.fpsCap=graphics[soak.profile].fps;
} else if(gallery!=null) State.diagnosticRun=true;
else loadSettings();
const backupReady = !State.diagnosticRun && !State.isOutput && preservePreviousSession();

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
const analyzer = new AudioEngine(capture);

const relief = new MaradonaRelief();
const scenes = [
  new CoreCrystalGPU(),
  new NeonHighwayGPU(),
  new WaveMatrixGPU(),
  new TorusKnotGPU(),
  new StudyArtwork(workAt(4)),
  new SynthOceanGPU(),
  new StarVoyageGPU(),
  new AnymaTitanGPU(),
  new DuneWormGPU(),
  new VasoGPU(),
  new NightHouseGPU(),
  new PatioCumbieroGPU(),
  relief,
  ...works.map((w,i)=>w.study?new StudyArtwork(w,i):new Artwork(w,i))
];

await loadModel().catch(error=>console.warn('Exilio sin malla',error));
const engine = new Engine(document.getElementById('canvas-container'), scenes);
// La ventana de salida recibe su primera escena del control. Evitar mostrar
// el océano por defecto antes de recibir la mezcla, especialmente en blackout.
const waitForControl=State.isOutput && !!window.opener;
if(!waitForControl){
  engine.setScene(gallery??5, { immediate: true });
  State.palCur.forEach((color,i)=>color.copy(State.palTgt[i]));
}

const tempo = analyzer.tempo;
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
  onFlash: on => (strobe.style.opacity = on ? flashLimit(State) : 0),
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
if(gallery!=null) {
  const study=scenes[gallery].work.study;
  analyzer.sectionDemo=!study;
  document.getElementById('btn-hide-txt').click();
  if(recipe){
    hud.showTab('tab-compose');
    document.getElementById('fusion').open=true;
    document.getElementById('rehearsal').open=true;
  }else if(study) {
    hud.showTab('tab-direction');
    document.getElementById('rehearsal').open=true;
    document.getElementById('art-studio').open=true;
  } else document.getElementById('btn-show-panel').click();
}
outputSync.init();
const measure = soak && startSoak(engine,State,soak,autoDirector);
if (soak && !soak.panel) document.getElementById('hud').style.display='none';

if (!State.isOutput) {
  const show = new ShowControl();
  const visualClock=new VisualClock();
  let last = performance.now();
  const audioTick = () => {
    const now = performance.now();
    const dt = Math.min(0.1, (now - last) / 1000);
    if (dt<.004) return;
    last = now;

    try { analyzer.tick(dt, State.params, now/1000); }
    catch (err) {
      capture.releaseSource();
      capture.interrupted=true;
      autoDirector.note(`Audio interrumpido: ${err}`);
    }
    hud.lookPanel.tick(dt);
    relief.advanceLight(dt, State, analyzer);
    State.bpm = tempo.bpm;
    State.bpmSource = tempo.source;
    State.beatPhase = tempo.phase;
    State.barPhase = tempo.barPhase;
    State.beatCount = tempo.beat;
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
    try {
      autoDirector.update(dt,scenes.length,playlist.playing);
      visualClock.advance(dt,State,analyzer.music,autoDirector);
    }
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
    // Un solo pulso pendiente aunque el hilo de interfaz se bloquee.
    const workerUrl = URL.createObjectURL(new Blob([`
      let ready=true;
      onmessage=()=>{ready=true};
      setInterval(()=>{if(ready){ready=false;postMessage(0)}},16);
    `],{type:'text/javascript'}));
    audioWorker = new Worker(workerUrl);
    URL.revokeObjectURL(workerUrl);
    audioWorker.onmessage = () => {
      audioWorker?.postMessage(0);
      audioTick();
    };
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
  } else if (!State.diagnosticRun) {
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
  if (waitForControl && outputSync.lastPacket==null) return;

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
  if (+strobe.style.opacity>flashLimit(State)) strobe.style.opacity=flashLimit(State);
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
