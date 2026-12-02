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

const capture = new AudioCapture((text, color) => {
  const st = document.getElementById('audio-status');
  if (st) { st.innerText = text; st.style.color = color; }
});

const analyzer = new SpectrumAnalyzer(capture);

const scenes = [
  new CoreCrystalGPU(),
  new NeonHighwayGPU(),
  new WaveMatrixGPU(),
  new TorusKnotGPU(),
  new InfernoGPU(),
  new SynthOceanGPU(),
  new StarVoyageGPU(),
  new AnymaTitanGPU()
];

const engine = new Engine(document.getElementById('canvas-container'), scenes);
engine.setScene(5); // Arranca en Synth Ocean GPU

const outputSync = new OutputSync(engine, analyzer, idx => hud.selectScene(idx));

const midi = new MidiController({
  onSceneChange: idx => hud.selectScene(idx),
  onParamChange: (key, val) => hud.syncSingleParam(key, val),
  onFlash: on => (document.getElementById('strobe-overlay').style.opacity = on ? 0.95 : 0),
  onStatus: msg => {
    const el = document.getElementById('midi-status');
    if (el) el.innerText = msg;
  }
});

const hud = new Hud({ capture, engine, outputSync, midi });
const autoDirector = new AutoDirector(
  analyzer,
  idx => hud.selectScene(idx),
  () => hud.syncSliders()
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
    autoDirector.update(dt, scenes.length);
    hud.updateMeters(analyzer);
    outputSync.sendState(() => {
      document.getElementById('btn-out').innerText = '📺 Abrir ventana de salida (proyector)';
      document.getElementById('btn-prev').style.display = 'none';
    });
  };
  try {
    const worker = new Worker(URL.createObjectURL(new Blob(['setInterval(()=>postMessage(0),16)'])));
    worker.onmessage = audioTick;
  } catch {
    setInterval(audioTick, 16);
  }
}

let lastFrame = 0, prevRender = performance.now(), flowTime = 0;
const vjText = document.getElementById('vj-text');
const vjImage = document.getElementById('vj-image');

function animate() {
  requestAnimationFrame(animate);
  const now = performance.now();
  if (State.fpsCap && now - lastFrame < 1000 / State.fpsCap - 1.5) return;
  lastFrame = now;

  if (!State.isOutput && outputSync.outWin && !State.showPreview) return;

  const dt = Math.min(0.1, (now - prevRender) / 1000);
  prevRender = now;

  flowTime += dt * State.params.speed * (1 + (analyzer.kick * 2.0 + analyzer.energy * 0.7) * State.params.motion);
  engine.render(dt, flowTime, analyzer);

  if (State.textPulse) {
    const scale = `scale(${1 + analyzer.springs.punch.pos * 0.015})`;
    vjText.style.transform = scale;
    if (vjImage.style.display !== 'none') vjImage.style.transform = scale;
  }
}

animate();