import { State, PALETTES, SCENE_PALETTES, houseFlag, patioLevel } from './State.js';
import { reliefConfig } from '../config/relief.js';
import { generatorState, restoreGenerators } from '../generative/Composition.js';
import { studio,limits } from '../visual/Works.js';
import { fusionConfig,savedFusions } from '../visual/Fusion.js';
import { profileKey } from '../config/graphics.js';
import { library } from '../director/Profiles.js';
import { QUANTIZE_BEATS } from './SceneScheduler.js';
import { baseControls, sanitizeRoutes } from './Modulators.js';
import { sanitizePlaylist } from './Playlist.js';
import { sanitizeLooks } from './Looks.js';
import { macros, liveState } from '../config/performance.js';
import {
  STORAGE_KEY,
  LEGACY_STORAGE_KEY,
  PARAM_DEFS,
  FX_DEFS,
  FX_RACK,
  PRESETS,
  TRANSITION_BEATS,
  TRANSITION_MODES,
  defaultParams,
  defaultFxRack
} from '../config/settings.js';
import {
  DEFAULT_TEXT,
  TEXT_FONTS,
  TEXT_MOTIONS,
  TEXT_POSITIONS
} from '../config/text.js';

const clamp = (value, min, max) => Math.min(max, Math.max(min, value));
const FONT_VALUES = new Set(TEXT_FONTS.map(font => font.value));
const MOTION_IDS = new Set(TEXT_MOTIONS.map(motion => motion.id));
const POSITION_IDS = new Set(TEXT_POSITIONS.map(position => position.id));

function storageAvailable() {
  if (typeof window === 'undefined') return false;
  try {
    return !!window.localStorage;
  } catch {
    return false;
  }
}

function qualityValues() {
  return (FX_DEFS.find(d => d.key === 'quality')?.options || []).map(o => +o.value);
}

function fpsValues() {
  return (FX_DEFS.find(d => d.key === 'fpsCap')?.options || []).map(o => +o.value);
}

/** Aplica un preset básico. Devuelve false si el id no existe. */
export function applyPreset(id) {
  const preset = PRESETS[id];
  if (!preset) return false;

  for (const [key, value] of Object.entries(preset.params || {})) {
    const def = PARAM_DEFS.find(d => d.key === key);
    if (def) State.params[key] = clamp(+value, def.min, def.max);
  }
  if (preset.bloom != null) State.bloomBase = clamp(+preset.bloom, 0, 3);
  if (preset.ab != null) State.abAmount = clamp(+preset.ab, 0, 3);
  if (preset.quality != null && qualityValues().includes(+preset.quality)) {
    State.quality = +preset.quality;
  }
  if (preset.fpsCap != null && fpsValues().includes(+preset.fpsCap)) {
    State.fpsCap = +preset.fpsCap;
  }
  if (preset.fx && typeof preset.fx === 'object') {
    const fx = defaultFxRack();
    for (const def of FX_RACK) {
      if (Number.isFinite(+preset.fx[def.key])) fx[def.key] = clamp(+preset.fx[def.key], 0, 1);
    }
    State.fx = fx;
  }

  State.preset = id;
  saveSettings();
  return true;
}

/** Vuelve a los valores de fábrica (params, FX y paleta automática). */
export function resetSettings() {
  State.macros = macros();
  State.followMusic = false;
  State.shows=library(null,Object.keys(PALETTES));
  State.manualMotion=true;
  State.musicAmount = .65;
  State.musicMacros = null;
  State.live = liveState();
  Object.assign(State.params, defaultParams());
  for (const def of FX_DEFS) {
    if (def.type !== 'select') State[def.key] = def.def;
  }
  State.quality = FX_DEFS.find(d => d.key === 'quality')?.def ?? 1;
  State.fpsCap = FX_DEFS.find(d => d.key === 'fpsCap')?.def ?? 60;
  State.preset = 'custom';
  State.auto = false;
  State.autoScenes = false;
  State.autoPalette = null;
  State.paletteMode = 'auto';
  State.quantize = 'bar';
  State.autoQuality = true;
  State.renderScale = 1;
  State.blackout = false;
  State.transition = '1beat';
  State.transitionMode = 'fade';
  State.crossfade = 0;
  State.sceneB = -1;
  State.mixAnimating = false;
  State.fx = defaultFxRack();
  State.modulators = [];
  State.playlist = { items: [], loop: true };
  State.projectName = 'VJules.K Show';
  State.setPalette(SCENE_PALETTES[State.curScene] || 'oceano');

  // El contenido se conserva; el estilo vuelve a fábrica.
  State.houseFlag = houseFlag({ text: State.houseFlag.text });
  State.patioLevel = 1;
  State.vasoDance = false;
  State.relief = reliefConfig();
  restoreGenerators(State);
  State.studio=studio();
  State.fusion=fusionConfig();
  State.fusionFrame=null;
  State.profile = 'balanced';
  State.textFont = DEFAULT_TEXT.font;
  State.textColorMode = DEFAULT_TEXT.colorMode;
  State.textColor = DEFAULT_TEXT.color;
  State.textSize = DEFAULT_TEXT.size;
  State.textMotion = DEFAULT_TEXT.motion;
  State.textMotionAmount = DEFAULT_TEXT.motionAmount;
  State.textPosition = DEFAULT_TEXT.position;
  State.textX = DEFAULT_TEXT.x;
  State.textY = DEFAULT_TEXT.y;

  saveSettings();
}

export function saveSettings() {
  if (State.isOutput || State.diagnosticRun || !storageAvailable()) return;
  try {
    const data = {
      v: 1,
      ...baseControls(),
      quality: State.quality,
      fpsCap: State.fpsCap,
      paletteMode: State.paletteMode,
      preset: State.preset,
      quantize: State.quantize,
      autoQuality: State.autoQuality,
      transition: State.transition,
      transitionMode: State.transitionMode,
      projectName: State.projectName,
      modulators: State.modulators,
      playlist: State.playlist,
      macros: State.macros,
      followMusic: State.followMusic,
      shows:State.shows,manualMotion:State.manualMotion,
      musicAmount: State.musicAmount,
      looks: State.looks,
      vasoDance: State.vasoDance,
      relief: State.relief,
      ...generatorState(State,false), profile: State.profile,
      studio:State.studio,limits:State.limits,
      fusion:State.fusion,fusions:State.fusions,
      houseFlag: State.houseFlag,
      patioLevel: State.patioLevel,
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
      }
    };
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
    return true;
  } catch {
    // Sin almacenamiento (modo privado, cuota llena): seguimos sin persistir.
    return false;
  }
}

let saveTimer = 0;
export function saveSettingsSoon() {
  if (typeof setTimeout !== 'function') return;
  clearTimeout(saveTimer);
  saveTimer = setTimeout(saveSettings, 400);
}

/**
 * Carga ajustes guardados. Se llama antes de crear el Engine para que la
 * calidad y los parámetros ya estén listos en el primer frame.
 */
export function loadSettings() {
  if (State.isOutput || !storageAvailable()) return false;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY) ||
      window.localStorage.getItem(LEGACY_STORAGE_KEY);
    if (!raw) return false;
    const data = JSON.parse(raw);
    if (!data || data.v !== 1) return false;
    State.macros = macros(data.macros);
    State.followMusic = data.followMusic === true;
    State.shows=library(data.shows,Object.keys(PALETTES));
    State.manualMotion=data.manualMotion!==false;
    State.musicAmount = Number.isFinite(data.musicAmount) ? clamp(data.musicAmount, 0, 1) : .65;
    State.looks = sanitizeLooks(data.looks);

    for (const def of PARAM_DEFS) {
      const value = data.params?.[def.key];
      if (typeof value === 'number' && Number.isFinite(value)) {
        State.params[def.key] = clamp(value, def.min, def.max);
      }
    }

    if (typeof data.bloomBase === 'number') State.bloomBase = clamp(data.bloomBase, 0, 3);
    if (typeof data.abAmount === 'number') State.abAmount = clamp(data.abAmount, 0, 3);

    if (qualityValues().includes(+data.quality)) State.quality = +data.quality;
    if (fpsValues().includes(+data.fpsCap)) State.fpsCap = +data.fpsCap;

    if (data.paletteMode === 'auto' || PALETTES[data.paletteMode]) {
      State.paletteMode = data.paletteMode;
      if (data.paletteMode !== 'auto') State.setPalette(data.paletteMode);
    }

    if (data.preset === 'custom' || PRESETS[data.preset]) State.preset = data.preset;
    if (Object.prototype.hasOwnProperty.call(QUANTIZE_BEATS, data.quantize)) State.quantize = data.quantize;
    if (typeof data.autoQuality === 'boolean') State.autoQuality = data.autoQuality;

    if (Object.prototype.hasOwnProperty.call(TRANSITION_BEATS, data.transition)) State.transition = data.transition;
    if (TRANSITION_MODES.some(m => m.id === data.transitionMode)) State.transitionMode = data.transitionMode;
    if (typeof data.projectName === 'string' && data.projectName.trim()) {
      State.projectName = data.projectName.trim().slice(0, 60);
    }

    if (data.fx && typeof data.fx === 'object') {
      const fx = defaultFxRack();
      for (const def of FX_RACK) {
        if (typeof data.fx[def.key] === 'number' && Number.isFinite(data.fx[def.key])) {
          fx[def.key] = clamp(data.fx[def.key], 0, 1);
        }
      }
      State.fx = fx;
    }
    if (Array.isArray(data.modulators)) State.modulators = sanitizeRoutes(data.modulators);
    if (data.playlist && typeof data.playlist === 'object') {
      State.playlist = sanitizePlaylist(data.playlist);
    }

    State.vasoDance = data.vasoDance === true;
    State.relief = reliefConfig(data.relief);
    restoreGenerators(State,data);
    State.studio=studio(data.studio);
    State.fusion=fusionConfig(data.fusion);
    State.fusions=savedFusions(data.fusions,SCENE_PALETTES.length);
    State.limits=limits(data.limits);
    State.profile = profileKey(data.profile);

    State.houseFlag = houseFlag(data.houseFlag);
    State.patioLevel = patioLevel(data.patioLevel);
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

    return true;
  } catch {
    return false;
  }
}
