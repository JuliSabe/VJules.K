import * as THREE from 'three';
import { works, workAt, pigments, studio, limits } from '../visual/Works.js';
import { fusionConfig } from '../visual/Fusion.js';
import { library } from '../director/Profiles.js';
import { restoreGenerators } from '../generative/Composition.js';
import { macros, liveState } from '../config/performance.js';
import { defaultParams, defaultFxRack } from '../config/settings.js';
import { DEFAULT_TEXT } from '../config/text.js';
import { RELIEF_PALETTES, reliefConfig } from '../config/relief.js';

export const PALETTES = {
  ...pigments,
  ...RELIEF_PALETTES,
  neon: ['#050818', '#00ffcc', '#ff2a8a', '#d8f6ff'],
  cyber: ['#0a0020', '#7a2cff', '#00f0ff', '#ff3df0'],
  fuego: ['#1a0200', '#ff3a05', '#ffb020', '#fff2d0'],
  oceano: ['#00102a', '#0077cc', '#00e5ff', '#e8ffff'],
  atardecer: ['#14002a', '#ff3d6e', '#ffb347', '#ffe9a8'],
  hielo: ['#02101c', '#3aa0ff', '#aee8ff', '#ffffff'],
  acid: ['#050a00', '#aaff00', '#ff00c8', '#f0ffb0'],
  synthwave: ['#02041a', '#0aa6c8', '#ff2f9a', '#fff1c8'],
  mono: ['#050505', '#aaaaaa', '#ffffff', '#ffffff'],
  anyma: ['#04060d', '#6e8499', '#00e5ff', '#ffffff'],
  arrakis: ['#050914', '#c07a3c', '#ffd9a0', '#8fd4e6'],
  orbital: ['#030816', '#3b6ea8', '#7df9ff', '#ffd166'],
  campeon: ['#090306', '#b6275b', '#ff92a8', '#ffd56b'],
  fuegos: ['#040616', '#27356e', '#ffb347', '#ff5fa2'],
  patio: ['#081519', '#356064', '#d69358', '#ffe4ae'],
};

export const SCENE_PALETTES = ['neon', 'cyber', 'oceano', 'atardecer', workAt(4).palette, 'synthwave', workAt(6).palette, 'anyma', 'arrakis', 'campeon', 'fuegos', 'patio', 'noche-celeste',...works.map(w=>w.palette)];

export const PATIO_LEVELS = ['Llegada', 'Balanceo', 'Baile', 'Fiesta'];
export function patioLevel(value) {
  return Number.isInteger(value) && value >= 1 && value <= PATIO_LEVELS.length ? value : 1;
}

export function houseFlag(value) {
  return {
    visible: value?.visible === true,
    text: typeof value?.text === 'string' ? value.text.slice(0, 48) : '',
    color: typeof value?.color === 'string' && /^#[0-9a-f]{6}$/i.test(value.color) ? value.color : '#194884'
  };
}

export const State = {
  studio:studio(), limits:limits(), artFrames:{},
  fusion:fusionConfig(),fusionFrame:null,fusions:[],
  shows:library(null,Object.keys(PALETTES)),
  directed:null, directorRate:1, pressure:false, manualMotion:true,
  get visual() { return this.directed ?? this; },
  profile: 'balanced',
  shockAge: 10,
  macros: macros(),
  followMusic: false,
  musicAmount: .65,
  musicMacros: null,
  get visualMacros() {
    if (this.directed) return this.directed.macros;
    return this.followMusic && this.musicMacros ? this.musicMacros : this.macros;
  },
  live: liveState(),
  looks: {},
  relief: reliefConfig(),
  reliefAngle: 2.55,
  reliefOrbit: 0,
  reliefScan: 0,
  reliefMist: 0,
  reliefFlow: 0,
  houseFlag: houseFlag(),
  patioLevel: 1,
  isOutput: typeof location !== 'undefined' && location.hash === '#output',
  curScene: 0,
  quality: 1,
  fpsCap: 60,
  showPreview: true,
  inverted: false,
  textPulse: true,
  bloomBase: 0.45,
  abAmount: 0.65,
  auto: false,
  autoScenes: false,
  paletteMode: 'auto',
  // Última paleta pedida (por escena, manual o AUTO). Las escenas con
  // variantes propias, como MaradonaRelief, la leen para elegir su acabado.
  paletteKey: 'neon',
  // Paleta elegida por AutoDirector. No pisa la selección manual del usuario.
  autoPalette: null,
  // Preset activo ('custom' cuando se movió algo a mano).
  preset: 'custom',
  // Tiempo compartido entre control y salida para que ambas ventanas tengan la misma fase.
  flowTime: 0,

  // Tempo y fase de beat (compartidos entre control y salida).
  bpm: 124,
  bpmSource: 'auto',
  beatPhase: 0,
  barPhase: 0,
  beatCount: 0,

  // Lanzamiento de escenas: 'cut' | '1/4' | '1/2' | 'bar' | '4bar'
  quantize: 'bar',

  // Seguridad en vivo y rendimiento adaptativo (renderScale es local de cada ventana).
  blackout: false,
  autoQuality: true,
  renderScale: 1,

  // Mezclador A/B: sceneA es la escena principal, sceneB la capa entrante.
  // crossfade 0 = sólo A, 1 = sólo B. mixAnimating indica una transición en curso.
  sceneA: 0,
  sceneB: -1,
  crossfade: 0,
  mixAnimating: false,
  transition: '1beat',
  transitionMode: 'fade',

  // Rack de efectos en vivo (0 = apagado, 0..1 = intensidad).
  fx: defaultFxRack(),

  // Moduladores (rutas serializables) y playlist del show.
  modulators: [],
  playlist: { items: [], loop: true },
  projectName: 'VJules.K Show',

  vasoDance: false,

  // Overlay de texto: contenido, estilo, movimiento y posición.
  textContent: DEFAULT_TEXT.content,
  textFont: DEFAULT_TEXT.font,
  textColorMode: DEFAULT_TEXT.colorMode,
  textColor: DEFAULT_TEXT.color,
  textSize: DEFAULT_TEXT.size,
  textMotion: DEFAULT_TEXT.motion,
  textMotionAmount: DEFAULT_TEXT.motionAmount,
  textPosition: DEFAULT_TEXT.position,
  textX: DEFAULT_TEXT.x,
  textY: DEFAULT_TEXT.y,

  params: defaultParams(),

  palCur: [0, 1, 2, 3].map(() => new THREE.Color()),
  palTgt: [0, 1, 2, 3].map(() => new THREE.Color()),
  colors: [0, 1, 2, 3].map(() => new THREE.Color()),
  hueAuto: 0,

  setPalette(key) {
    this.paletteKey = PALETTES[key] ? key : 'oceano';
    const p = PALETTES[this.paletteKey];
    p.forEach((hex, i) => this.palTgt[i].set(hex));
  },

  updateColors(dt) {
    this.hueAuto = (this.hueAuto + dt * this.params.hueSpd) % 1;
    const hsl = this._hsl || (this._hsl = {});
    for (let i = 0; i < 4; i++) {
      this.palCur[i].lerp(this.palTgt[i], Math.min(1, dt * 3.5));
      this.colors[i].copy(this.palCur[i]);
      this.colors[i].getHSL(hsl);
      this.colors[i].setHSL(
        (hsl.h + this.params.hue / 360 + this.hueAuto) % 1,
        Math.min(1, hsl.s * this.visual.params.sat),
        hsl.l
      );
    }
  }
};
restoreGenerators(State);
