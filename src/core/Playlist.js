// Playlist secuencial de escenas con duración en compases (4/4).
// Los cambios se disparan sobre bordes de compás para entrar a tiempo.

export const MAX_PLAYLIST_ITEMS = 64;
import { works, legacyCount } from '../visual/Works.js';
export const SCENE_COUNT = legacyCount+works.length;

const clamp = (v, min, max) => Math.min(max, Math.max(min, v));

export function sanitizePlaylist(raw) {
  const items = [];
  const source = Array.isArray(raw?.items) ? raw.items : Array.isArray(raw) ? raw : [];
  for (const item of source.slice(0, MAX_PLAYLIST_ITEMS)) {
    const scene = Math.trunc(+item?.scene);
    const barsRaw = Math.trunc(+item?.bars);
    if (!Number.isInteger(scene) || scene < 0 || scene >= SCENE_COUNT) continue;
    const bars = Number.isFinite(barsRaw) ? clamp(barsRaw || 4, 1, 64) : 4;
    items.push({ scene, bars });
  }
  return { items, loop: raw?.loop !== false };
}

export class Playlist {
  constructor(onScene, raw = {}) {
    this.onScene = onScene;
    const data = sanitizePlaylist(raw);
    this.items = data.items;
    this.loop = data.loop;
    this.playing = false;
    this.index = 0;
    this.nextAt = 0;
  }

  toJSON() {
    return { items: this.items.map(item => ({ ...item })), loop: this.loop };
  }

  setData(raw) {
    const data = sanitizePlaylist(raw);
    this.items = data.items;
    this.loop = data.loop;
    this.playing = false;
    this.index = 0;
    this.nextAt = 0;
    return this;
  }

  get current() {
    return this.items[this.index] || null;
  }

  addItem(scene, bars = 4) {
    if (this.items.length >= MAX_PLAYLIST_ITEMS) return false;
    const idx = Math.trunc(+scene);
    if (!Number.isInteger(idx) || idx < 0 || idx >= SCENE_COUNT) return false;
    const dur = Number.isFinite(+bars) ? clamp(Math.trunc(+bars) || 4, 1, 64) : 4;
    this.items.push({ scene: idx, bars: dur });
    return true;
  }

  removeItem(index) {
    if (index < 0 || index >= this.items.length) return false;
    this.items.splice(index, 1);
    if (this.index >= this.items.length) this.index = Math.max(0, this.items.length - 1);
    if (!this.items.length) this.playing = false;
    return true;
  }

  updateItem(index, patch = {}) {
    const item = this.items[index];
    if (!item) return null;
    if (patch.scene !== undefined) {
      const idx = Math.trunc(+patch.scene);
      if (Number.isInteger(idx) && idx >= 0 && idx < SCENE_COUNT) item.scene = idx;
    }
    if (patch.bars !== undefined) {
      const bars = Math.trunc(+patch.bars);
      if (Number.isFinite(bars)) item.bars = clamp(bars || 4, 1, 64);
    }
    return item;
  }

  _trigger(beats, automatic = false) {
    const item = this.items[this.index];
    if (!item) return;
    this.onScene?.(item.scene, item);
    // Al iniciar o saltar manualmente, completar el compás parcial antes de
    // contar. Al avanzar, absorber el retraso del tick sin acumular compases.
    const bar = automatic ? Math.floor(beats / 4) : Math.ceil(beats / 4);
    this.nextAt = (bar + item.bars) * 4;
  }

  start(beats = 0) {
    if (!this.items.length) return false;
    this.playing = true;
    this.index = 0;
    this._trigger(beats);
    return true;
  }

  stop() {
    this.playing = false;
  }

  toggle(beats = 0) {
    if (this.playing) {
      this.stop();
      return false;
    }
    return this.start(beats);
  }

  next(beats = 0) {
    if (!this.items.length) return false;
    this.index = (this.index + 1) % this.items.length;
    this._trigger(beats);
    return this.playing;
  }

  prev(beats = 0) {
    if (!this.items.length) return false;
    this.index = (this.index - 1 + this.items.length) % this.items.length;
    this._trigger(beats);
    return this.playing;
  }

  update(beats) {
    if (!this.playing || !this.items.length) return false;
    if (beats < this.nextAt) return false;
    const nextIndex = this.index + 1;
    if (nextIndex >= this.items.length) {
      if (!this.loop) {
        this.playing = false;
        return false;
      }
      this.index = 0;
    } else {
      this.index = nextIndex;
    }
    this._trigger(beats, true);
    return true;
  }
}
