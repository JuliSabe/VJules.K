import './style.css';
import { State } from './core/State.js';
import { Engine } from './core/Engine.js';
import { OutputSync } from './core/OutputSync.js';
import { AutoDirector } from './core/AutoDirector.js';
import { AudioCapture } from './audio/AudioCapture.js';
import { SpectrumAnalyzer } from './audio/SpectrumAnalyzer.js';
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
import { NasaFleetGPU } from './scenes/NasaFleetGPU.js';
import { loadSettings, saveSettings } from './core/Settings.js';
import { applyTextMotion } from './ui/TextOverlay.js';

// Cargar ajustes antes de crear el Engine para que calidad/params estén listos.
loadSettings();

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
    el.style.color = color;
  }
};

const capture = new AudioCapture(setAudioStatus);
const analyzer = new SpectrumAnalyzer(capture);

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
  new NasaFleetGPU()
];

const engine = new Engine(document.getElementById('canvas-container'), scenes);
engine.setScene(5); // Arranca en Synth Ocean GPU

let hud;
const outputSync = new OutputSync(engine, analyzer, idx => hud?.selectScene(idx));

const midi = new MidiController({
  onSceneChange: idx => hud?.selectScene(idx),
  onParamChange: (key, val) => hud?.syncSingleParam(key, val),
  onFlash: on => (strobe.style.opacity = on ? 0.6 : 0),
  onStatus: msg => {
    const el = document.getElementById('midi-status');
    if (el) el.innerText = msg;
  }
});

hud = new Hud({ capture, engine, outputSync, midi });
const autoDirector = new AutoDirector(
  analyzer,
  idx => hud?.selectScene(idx),
  () => hud?.syncSliders()
);

hud.init();
outputSync.init();

if (!State.isOutput) {
  let last = performance.now();
  const audioTick = () => {
    const now = performance.now();
    const dt = Math.min(0.1, (now - last) / 1000);
    last = now;

    analyzer.update(dt, State.params);
    // Los colores se actualizan con el audio, no con el render, para que el
    // texto automático siga la escena aunque la vista previa esté oculta.
    State.updateColors(dt);
    // El tiempo del show avanza con el audio, no con el render: así la salida
    // sigue animándose aunque la ventana de control oculte la vista previa.
    State.flowTime += dt * State.params.speed *
      (1 + (analyzer.kick * 2.0 + analyzer.energy * 0.7) * State.params.motion);
    autoDirector.update(dt, scenes.length);
    hud.updateTextColor(analyzer);
    hud.updateMeters(analyzer);
    outputSync.sendState(() => {
      document.getElementById('btn-out').innerText = '📺 Abrir ventana de salida (proyector)';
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

  if (State.fpsCap) {
    const interval = 1000 / State.fpsCap;
    // 1 ms de tolerancia para no perder frames por jitter del rAF.
    if (now + 1 < nextFrame) return;
    nextFrame += interval;
    // Si veníamos de un salto grande, no intentamos recuperar frames de golpe.
    if (now - nextFrame > interval) nextFrame = now + interval;
  }

  if (!State.isOutput && outputSync.outWin && !State.showPreview) return;

  const dt = Math.min(0.1, (now - prevRender) / 1000);
  prevRender = now;

  // La salida no tiene audioTick: actualiza sus colores en cada frame.
  if (State.isOutput) State.updateColors(dt);
  engine.render(dt, State.flowTime, analyzer);
  applyTextMotion(vjText, vjImage, analyzer, State);

  fpsFrames++;
  if (now - fpsLast >= 500) {
    const el = document.getElementById('fps-meter');
    if (el) el.innerText = Math.round(fpsFrames * 1000 / (now - fpsLast)) + ' FPS';
    fpsFrames = 0;
    fpsLast = now;
  }
}

animate();

addEventListener('beforeunload', () => {
  saveSettings();
  capture.stop();
  outputSync.outWin?.close?.();
});
