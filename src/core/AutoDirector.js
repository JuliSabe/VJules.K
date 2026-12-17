import { State, PALETTES } from './State.js';

const PALETTE_KEYS = Object.keys(PALETTES);

export class AutoDirector {
  constructor(analyzer, onSceneChange, onSyncUI, variantsFor = null) {
    this.analyzer = analyzer;
    this.onSceneChange = onSceneChange;
    this.onSyncUI = onSyncUI;
    // Devuelve las variantes de paleta de una escena (o null si usa las generales).
    this.variantsFor = variantsFor;
    // Tiempo desde el último cambio, medido en beats para cambiar en compases.
    this.timer = 0;
    this.prevBarPhase = 0;
    this.syncTimer = 0;
    this.targets = null;
    this.armedDrop = false;
  }

  pickTargets(sceneCount, playlistPlaying = false) {
    const R = (a, b) => a + Math.random() * (b - a);
    this.targets = {
      sensitivity: R(0.95, 2.2),
      punch: R(0.7, 2.2),
      turb: R(0.6, 2.3),
      psize: R(0.75, 1.65),
      zoom: R(0.3, 1.5),
      shake: R(0.3, 1.4),
      hueSpd: R(0, 0.035),
      attack: R(0.65, 0.95),
      release: R(0.1, 0.32)
    };

    let nextScene = State.curScene;
    if (!playlistPlaying && State.autoScenes && sceneCount > 1) {
      do {
        nextScene = (Math.random() * sceneCount) | 0;
      } while (nextScene === State.curScene);
      this.onSceneChange(nextScene);
    }

    // Si la escena declara variantes propias (MaradonaRelief), AUTO elige una
    // de ellas: nunca le impone una paleta que rompa su material.
    const variants = this.variantsFor?.(nextScene);
    const pool = Array.isArray(variants) && variants.length ? variants : PALETTE_KEYS;
    const nextPal = pool[(Math.random() * pool.length) | 0];
    // Guardamos la elección automática aparte para no desactivar la paleta
    // por escena cuando el usuario apaga el modo AUTO.
    State.autoPalette = nextPal;
    State.setPalette(nextPal);
  }

  update(dt, sceneCount, playlistPlaying = false) {
    if (!State.auto) return;

    const bpm = State.bpm > 0 ? State.bpm : 124;
    const beatsPerSec = bpm / 60;
    this.timer += dt * beatsPerSec; // beats desde el último cambio
    if (!this.targets) this.pickTargets(sceneCount, playlistPlaying);

    const barPhase = State.barPhase || 0;
    const barWrapped = barPhase < this.prevBarPhase - 0.5;
    this.prevBarPhase = barPhase;

    // Armar disparo si detecta un buildup prolongado (tensión > 0.5)
    if (this.analyzer.tension > 0.52) {
      this.armedDrop = true;
    }

    // La duración en segundos se redondea a compases completos de 4/4.
    const targetBeats = Math.max(4, Math.round((State.params.autoEvery * beatsPerSec) / 4) * 4);
    const timeExpired = barWrapped && this.timer >= targetBeats && this.analyzer.kick > 0.58;
    const dropImpact = this.armedDrop && this.timer >= 6 * beatsPerSec && this.analyzer.kick > 0.65;
    // Si no hay kicks (intros, ambientes), igual cambiamos para no quedar trabados.
    const hardExpired = this.timer >= targetBeats * 2.5;

    if (timeExpired || dropImpact || hardExpired) {
      this.timer = 0;
      this.armedDrop = false;
      this.pickTargets(sceneCount, playlistPlaying);
    }

    // Interpolación suave hacia los objetivos + adaptación dinámica al volumen
    const rate = Math.min(1, dt * 0.9);
    const volAdapt = Math.min(1.5, Math.max(0.65, 0.45 / (this.analyzer.avg.bass + 0.1)));

    for (const k in this.targets) {
      const goal = k === 'sensitivity' ? this.targets[k] * volAdapt : this.targets[k];
      State.params[k] += (goal - State.params[k]) * rate;
    }

    this.syncTimer += dt;
    if (this.syncTimer > 0.25) {
      this.syncTimer = 0;
      this.onSyncUI?.();
    }
  }
}
