// Proyectos, snapshots y autosave de VJules.K.
// serializeProject/applyProject son funciones puras sobre State + hooks para
// poder testearse sin DOM; el resto maneja localStorage y archivos.
import { State, PALETTES, houseFlag, patioLevel } from './State.js';
import { baseControls, sanitizeRoutes } from './Modulators.js';
import { sanitizeLooks } from './Looks.js';
import { macros, liveState } from '../config/performance.js';
import { sanitizePlaylist, SCENE_COUNT } from './Playlist.js';
import { reliefConfig } from '../config/relief.js';
import { generatorState, restoreGenerators } from '../generative/Composition.js';
import { studio } from '../visual/Works.js';
import { fusionConfig,savedFusions } from '../visual/Fusion.js';
import { profileKey } from '../config/graphics.js';
import { library } from '../director/Profiles.js';
import { QUANTIZE_BEATS } from './SceneScheduler.js';
import {
  PARAM_DEFS,
  FX_DEFS,
  FX_RACK,
  PRESETS,
  TRANSITION_BEATS,
  TRANSITION_MODES,
  SNAPSHOT_SLOTS,
  defaultFxRack
} from '../config/settings.js';
import {
  TEXT_FONTS,
  TEXT_MOTIONS,
  TEXT_POSITIONS
} from '../config/text.js';

export const PROJECT_VERSION = 1;
export const SNAPSHOTS_KEY = 'vjulesk_snapshots_v1';
export const AUTOSAVE_KEY = 'vjulesk_project_autosave_v1';
const PREVIOUS_KEY = 'vjulesk_project_previous_v1';
// Claves anteriores: se leen una vez para no perder proyectos guardados.
const LEGACY_KEYS = {
  [SNAPSHOTS_KEY]: 'pulsevj_snapshots_v1',
  [AUTOSAVE_KEY]: 'pulsevj_project_autosave_v1',
  [PREVIOUS_KEY]: 'pulsevj_project_previous_v1'
};
const stored = (ls, key) => ls.getItem(key) ?? ls.getItem(LEGACY_KEYS[key]);

const clamp = (v, min, max) => Math.min(max, Math.max(min, v));
const FONT_VALUES = new Set(TEXT_FONTS.map(f => f.value));
const MOTION_IDS = new Set(TEXT_MOTIONS.map(m => m.id));
const POSITION_IDS = new Set(TEXT_POSITIONS.map(p => p.id));

function qualityValues() {
  return (FX_DEFS.find(d => d.key === 'quality')?.options || []).map(o => +o.value);
}

function fpsValues() {
  return (FX_DEFS.find(d => d.key === 'fpsCap')?.options || []).map(o => +o.value);
}

function storage() {
  try {
    return typeof localStorage !== 'undefined' ? localStorage : null;
  } catch {
    return null;
  }
}

export function serializeProject(extra = {}) {
  const controls = baseControls();
  const fx = {};
  for (const def of FX_RACK) {
    fx[def.key] = clamp(+(extra.fx?.[def.key] ?? controls.fx[def.key]) || 0, 0, 1);
  }
  const data = {
    version: PROJECT_VERSION,
    macros: macros(State.macros),
    followMusic: State.followMusic,
    shows:library(State.shows,Object.keys(PALETTES)),manualMotion:State.manualMotion,
    musicAmount: State.musicAmount,
    looks: sanitizeLooks(State.looks),
    name: typeof extra.name === 'string' ? extra.name : (State.projectName || 'VJules.K Show'),
    createdAt: extra.createdAt || new Date().toISOString(),
    scene: State.curScene,
    // Una transición en curso se recupera en su destino; una mezcla manual
    // conserva ambos canales, incluso si el fader está en un extremo.
    mix: State.sceneB >= 0 && !State.mixAnimating
      ? { a: State.sceneA, b: State.sceneB, crossfade: State.crossfade }
      : null,
    houseFlag: { ...State.houseFlag },
    patioLevel: State.patioLevel,
    vasoDance: State.vasoDance,
    relief: { ...State.relief },
    ...generatorState(State), profile: State.profile,
    studio:studio(State.studio),
    fusion:fusionConfig(State.fusion),fusions:savedFusions(State.fusions,SCENE_COUNT),
    bpm: State.bpm,
    bpmSource: State.bpmSource,
    params: controls.params,
    paletteMode: State.paletteMode,
    preset: State.preset,
    quality: State.quality,
    fpsCap: State.fpsCap,
    bloomBase: controls.bloomBase,
    abAmount: controls.abAmount,
    autoQuality: State.autoQuality,
    quantize: State.quantize,
    transition: State.transition,
    transitionMode: State.transitionMode,
    fx,
    text: {
      content: State.textContent,
      font: State.textFont,
      colorMode: State.textColorMode,
      color: State.textColor,
      size: State.textSize,
      motion: State.textMotion,
      motionAmount: State.textMotionAmount,
      position: State.textPosition,
      x: State.textX,
      y: State.textY
    },
    modulators: sanitizeRoutes(extra.modulators ?? State.modulators),
    playlist: sanitizePlaylist(extra.playlist ?? State.playlist)
  };
  if (extra.midiMap) data.midiMap = extra.midiMap;
  return data;
}

export function validateProject(data) {
  if (!data || typeof data !== 'object' || Array.isArray(data)) return false;
  if (data.version !== PROJECT_VERSION) return false;
  if (data.params !== undefined && (typeof data.params !== 'object' || data.params === null)) return false;
  if (data.fx !== undefined && (typeof data.fx !== 'object' || data.fx === null)) return false;
  if (data.text !== undefined && (typeof data.text !== 'object' || data.text === null)) return false;
  return true;
}

export function applyProject(data, hooks = {}) {
  if (!validateProject(data)) return false;
  const snapshot = hooks.snapshot === true;
  hooks.beforeApply?.();
  State.live = liveState();
  State.macros = macros(data.macros);
  State.musicMacros = null;
  if (!snapshot) {
    State.followMusic = data.followMusic === true;
    if (data.shows) State.shows=library(data.shows,Object.keys(PALETTES));
    State.manualMotion=data.manualMotion!==false;
    State.musicAmount = Number.isFinite(data.musicAmount) ? clamp(data.musicAmount, 0, 1) : .65;
  }
  if (!snapshot && data.looks !== undefined) State.looks = sanitizeLooks(data.looks);

  if (!snapshot && typeof data.name === 'string' && data.name.trim()) {
    State.projectName = data.name.trim().slice(0, 60);
  }

  if (data.params && typeof data.params === 'object') {
    for (const def of PARAM_DEFS) {
      const value = data.params[def.key];
      if (typeof value === 'number' && Number.isFinite(value)) {
        State.params[def.key] = clamp(value, def.min, def.max);
      }
    }
  }
  if (typeof data.bloomBase === 'number' && Number.isFinite(data.bloomBase)) {
    State.bloomBase = clamp(data.bloomBase, 0, 3);
  }
  if (typeof data.abAmount === 'number' && Number.isFinite(data.abAmount)) {
    State.abAmount = clamp(data.abAmount, 0, 3);
  }
  if (!snapshot) {
    State.profile = profileKey(data.profile ?? State.profile);
    if (qualityValues().includes(+data.quality)) State.quality = +data.quality;
    if (fpsValues().includes(+data.fpsCap)) State.fpsCap = +data.fpsCap;
    if (typeof data.autoQuality === 'boolean') State.autoQuality = data.autoQuality;
    if (Object.prototype.hasOwnProperty.call(QUANTIZE_BEATS, data.quantize)) State.quantize = data.quantize;
  }
  if (Object.prototype.hasOwnProperty.call(TRANSITION_BEATS, data.transition)) State.transition = data.transition;
  if (TRANSITION_MODES.some(m => m.id === data.transitionMode)) State.transitionMode = data.transitionMode;
  if (data.preset === 'custom' || PRESETS[data.preset]) State.preset = data.preset;
  if (!snapshot && Number.isFinite(data.bpm) && data.bpm > 0) {
    hooks.onBpm?.(clamp(data.bpm, 50, 200), data.bpmSource);
  }

  if (data.fx && typeof data.fx === 'object') {
    const fx = defaultFxRack();
    for (const def of FX_RACK) {
      const value = data.fx[def.key];
      if (typeof value === 'number' && Number.isFinite(value)) fx[def.key] = clamp(value, 0, 1);
    }
    State.fx = fx;
  }

  State.houseFlag = houseFlag(data.houseFlag);
  State.patioLevel = patioLevel(data.patioLevel);
  State.vasoDance = data.vasoDance === true;
  State.relief = reliefConfig(data.relief);
  restoreGenerators(State,data,true);
  State.studio=studio(data.studio);
  State.fusion=fusionConfig(data.fusion);
  State.fusions=savedFusions(data.fusions,SCENE_COUNT);
  State.fusionFrame=null;
  const text = data.text;
  if (text && typeof text === 'object') {
    if (typeof text.content === 'string') State.textContent = text.content.slice(0, 80);
    if (FONT_VALUES.has(text.font)) State.textFont = text.font;
    if (text.colorMode === 'auto' || text.colorMode === 'manual') State.textColorMode = text.colorMode;
    if (typeof text.color === 'string' && /^#[0-9a-f]{6}$/i.test(text.color)) State.textColor = text.color;
    if (typeof text.size === 'number' && Number.isFinite(text.size)) State.textSize = clamp(text.size, 1.5, 10);
    if (MOTION_IDS.has(text.motion)) State.textMotion = text.motion;
    if (typeof text.motionAmount === 'number' && Number.isFinite(text.motionAmount)) {
      State.textMotionAmount = clamp(text.motionAmount, 0, 2.5);
    }
    if (text.position === 'custom' || POSITION_IDS.has(text.position)) State.textPosition = text.position;
    if (typeof text.x === 'number' && Number.isFinite(text.x)) State.textX = clamp(text.x, 0, 1);
    if (typeof text.y === 'number' && Number.isFinite(text.y)) State.textY = clamp(text.y, 0, 1);
  }

  if (Array.isArray(data.modulators)) {
    State.modulators = sanitizeRoutes(data.modulators);
  } else if (data.modulators === undefined) {
    State.modulators = [];
  }
  hooks.onModulators?.(State.modulators);

  if (!snapshot) {
    State.playlist = sanitizePlaylist(data.playlist);
    hooks.onPlaylist?.(State.playlist);
    if (data.midiMap && typeof data.midiMap === 'object') {
      hooks.onMidiMap?.(data.midiMap);
    }
  }

  if (data.paletteMode === 'auto' || PALETTES[data.paletteMode]) {
    State.paletteMode = data.paletteMode;
  }

  const scene = Math.trunc(data.scene);
  const validScene = i => Number.isInteger(i) && i >= 0 && i < SCENE_COUNT;
  const mix = data.mix;
  if (validScene(mix?.a) && validScene(mix?.b) && Number.isFinite(mix.crossfade)) {
    const fade = clamp(mix.crossfade, 0, 1);
    const current = scene === mix.b ? mix.b : mix.a;
    if (hooks.onMix) hooks.onMix(mix.a, mix.b, fade, current);
    else Object.assign(State, { sceneA: mix.a, sceneB: mix.b, crossfade: fade, curScene: current, mixAnimating: false });
  } else if (validScene(scene)) {
    if (hooks.onScene) hooks.onScene(scene, { cut: data.transition === 'cut' });
    else Object.assign(State, { curScene: scene, sceneA: scene, sceneB: -1, crossfade: 0, mixAnimating: false });
  }
  if (State.paletteMode !== 'auto') State.setPalette(State.paletteMode);
  else if (!hooks.onScene) State.setPalette('oceano');

  hooks.onText?.();
  hooks.onSync?.();
  hooks.onApplied?.();
  return true;
}

// --- Snapshots y autosave ----------------------------------------------------

export function readSnapshots() {
  const ls = storage();
  const slots = Array.from({ length: SNAPSHOT_SLOTS }, () => null);
  if (!ls) return slots;
  try {
    const raw = JSON.parse(stored(ls, SNAPSHOTS_KEY) || 'null');
    if (Array.isArray(raw)) {
      for (let i = 0; i < SNAPSHOT_SLOTS; i++) {
        if (validateProject(raw[i])) slots[i] = raw[i];
      }
    }
  } catch {
    // Storage corrupto: devolvemos slots vacíos.
  }
  return slots;
}

export function saveSnapshot(slot, extra = {}) {
  const i = Math.trunc(slot) - 1;
  if (!Number.isInteger(i) || i < 0 || i >= SNAPSHOT_SLOTS) return null;
  const data = serializeProject(extra);
  delete data.looks;
  const slots = readSnapshots();
  slots[i] = data;
  const ls = storage();
  if (!ls) return null;
  try {
    ls.setItem(SNAPSHOTS_KEY, JSON.stringify(slots));
  } catch {
    return null;
  }
  return data;
}

export function loadSnapshot(slot) {
  const i = Math.trunc(slot) - 1;
  if (i < 0 || i >= SNAPSHOT_SLOTS) return null;
  return readSnapshots()[i];
}

export function saveAutosave(extra = {}) {
  const data = serializeProject(extra);
  const ls = storage();
  if (!ls) return null;
  try {
    ls.setItem(AUTOSAVE_KEY, JSON.stringify(data));
  } catch {
    return null;
  }
  return data;
}

// Llamar una sola vez al iniciar el control, antes del primer guardado.
export function preservePreviousSession() {
  const current = loadAutosave();
  if (!current) return true;
  try {
    storage().setItem(PREVIOUS_KEY, JSON.stringify(current));
    return true;
  } catch {
    return false;
  }
}

export function loadAutosave(previous = false) {
  const ls = storage();
  if (!ls) return null;
  try {
    const key = previous ? PREVIOUS_KEY : AUTOSAVE_KEY;
    const data = JSON.parse(stored(ls, key) || 'null');
    return validateProject(data) ? data : null;
  } catch {
    return null;
  }
}

export function downloadProjectFile(data, name = 'vjulesk-show.json') {
  if (typeof document === 'undefined') return false;
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  return true;
}

export async function readProjectFile(file) {
  const text = typeof file?.text === 'function'
    ? await file.text()
    : await new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result || ''));
      reader.onerror = () => reject(new Error('No se pudo leer el archivo.'));
      reader.readAsText(file);
    });
  const data = JSON.parse(text);
  if (!validateProject(data)) throw new Error('Proyecto inválido o versión no soportada.');
  return data;
}
