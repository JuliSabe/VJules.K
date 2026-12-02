import * as THREE from 'three';

export const PALETTES = {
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
};

export const SCENE_PALETTES = ['neon', 'cyber', 'oceano', 'atardecer', 'fuego', 'synthwave', 'cyber', "Anyma"];

export const State = {
  isOutput: location.hash === '#output',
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

  params: {
    sensitivity: 1.35,
    speed: 1.0,
    attack: 0.85,
    release: 0.18,
    punch: 1.1,
    kthr: 0.07,
    decay: 7.0,
    motion: 1.0,
    shake: 1.0,
    zoom: 1.0,
    psize: 1.0,
    turb: 1.0,
    hue: 0,
    sat: 1.0,
    hueSpd: 0,
    autoEvery: 16
  },

  palCur: [0, 1, 2, 3].map(() => new THREE.Color()),
  palTgt: [0, 1, 2, 3].map(() => new THREE.Color()),
  colors: [0, 1, 2, 3].map(() => new THREE.Color()),
  hueAuto: 0,

  setPalette(key) {
    const p = PALETTES[key] || PALETTES.oceano;
    p.forEach((hex, i) => this.palTgt[i].set(hex));
  },

  updateColors(dt) {
    this.hueAuto = (this.hueAuto + dt * this.params.hueSpd) % 1;
    const hsl = {};
    for (let i = 0; i < 4; i++) {
      this.palCur[i].lerp(this.palTgt[i], Math.min(1, dt * 3.5));
      this.colors[i].copy(this.palCur[i]);
      this.colors[i].getHSL(hsl);
      this.colors[i].setHSL(
        (hsl.h + this.params.hue / 360 + this.hueAuto) % 1,
        Math.min(1, hsl.s * this.params.sat),
        hsl.l
      );
    }
  }
};