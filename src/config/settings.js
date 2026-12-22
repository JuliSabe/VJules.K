// Fuente única de verdad para parámetros, rangos, MIDI y presets.
// Todo lo que mueve las visuales se define acá; el HUD y el MIDI se generan desde estos datos.

export const STORAGE_KEY = 'vjulesk_settings_v1';
export const LEGACY_STORAGE_KEY = 'pulsevj_settings_v1';

export const PARAM_GROUPS = [
  { id: 'audio', label: 'Reactividad al audio' },
  { id: 'motion', label: 'Movimiento' }
];

export const PARAM_DEFS = [
  // Reactividad
  { key: 'sensitivity', label: 'Sensibilidad', group: 'audio', min: 0.5, max: 3, step: 0.05, def: 1.35, cc: 1, quick: true },
  { key: 'attack', label: 'Ataque del envolvente', group: 'audio', min: 0.1, max: 1, step: 0.05, def: 0.85 },
  { key: 'release', label: 'Caída del envolvente', group: 'audio', min: 0.03, max: 0.6, step: 0.01, def: 0.18 },
  { key: 'punch', label: 'Fuerza del golpe', group: 'audio', min: 0, max: 3, step: 0.1, def: 1.1, cc: 3, quick: true },
  { key: 'kthr', label: 'Umbral de golpe', group: 'audio', min: 0.02, max: 0.3, step: 0.01, def: 0.07 },
  { key: 'decay', label: 'Decaimiento del golpe', group: 'audio', min: 3, max: 16, step: 0.5, def: 7 },

  // Movimiento
  { key: 'speed', label: 'Velocidad global', group: 'motion', min: 0.1, max: 3, step: 0.1, def: 1, cc: 2, quick: true },
  { key: 'motion', label: 'Reacción al movimiento', group: 'motion', min: 0, max: 3, step: 0.05, def: 1, cc: 9, quick: true },
  { key: 'turb', label: 'Turbulencia (curl noise)', group: 'motion', min: 0, max: 3, step: 0.1, def: 1, cc: 4, quick: true },
  { key: 'psize', label: 'Tamaño de partículas', group: 'motion', min: 0.3, max: 2.5, step: 0.1, def: 1, cc: 5, quick: true },
  { key: 'zoom', label: 'Resorte de zoom', group: 'motion', min: 0, max: 2, step: 0.1, def: 1 },
  { key: 'shake', label: 'Inercia de cámara', group: 'motion', min: 0, max: 2, step: 0.1, def: 1 },

  // Color
  { key: 'hue', label: 'Rotar matiz', group: 'color', min: 0, max: 360, step: 5, def: 0, cc: 6 },
  { key: 'sat', label: 'Saturación', group: 'color', min: 0, max: 1.5, step: 0.05, def: 1, cc: 10 },
  { key: 'hueSpd', label: 'Ciclo automático de color', group: 'color', min: 0, max: 0.1, step: 0.005, def: 0 },
  { key: 'autoEvery', label: 'Revisión artística (s base)', group: 'color', min: 5, max: 60, step: 1, def: 16 }
];

// Ajustes que no viven en State.params pero afectan cómo se ve el show.
export const FX_DEFS = [
  { key: 'bloomBase', label: 'Bloom', min: 0, max: 3, step: 0.05, def: 0.45, cc: 7, quick: true },
  { key: 'abAmount', label: 'Aberración cromática', min: 0, max: 3, step: 0.05, def: 0.65, cc: 8, quick: true },
  {
    key: 'quality',
    label: 'Resolución de render',
    type: 'select',
    def: 1,
    options: [
      { value: 1, label: '100% (máxima)' },
      { value: 0.75, label: '75%' },
      { value: 0.5, label: '50%' }
    ]
  },
  {
    key: 'fpsCap',
    label: 'Límite de FPS',
    type: 'select',
    def: 60,
    options: [
      { value: 0, label: 'Sin límite' },
      { value: 60, label: '60 FPS' },
      { value: 30, label: '30 FPS' }
    ]
  },
  { key: 'crossfade', label: 'Crossfader A/B', min: 0, max: 1, step: 0.01, def: 0, cc: 11 }
];

// Rack de efectos en vivo. En State.fx cada valor es 0 (apagado) a 1 (intensidad).
// El campo def es la intensidad que se aplica al prender el efecto desde el HUD.
export const FX_RACK = [
  { key: 'feedback', label: 'Feedback', def: 0.55, cc: 20, hint: 'Estelas por retroalimentación del cuadro anterior.' },
  { key: 'kaleido', label: 'Kaleido', def: 0.65, cc: 21, hint: 'Simetría polar en espejos.' },
  { key: 'mirror', label: 'Espejo', def: 0.65, cc: 22, hint: 'Reflejo horizontal simétrico.' },
  { key: 'pixelate', label: 'Pixelar', def: 0.5, cc: 23, hint: 'Bloques de píxeles grandes.' },
  { key: 'zoomBlur', label: 'Zoom blur', def: 0.45, cc: 24, hint: 'Estela radial hacia el centro.' },
  { key: 'strobe', label: 'Strobe beat', def: 0.5, cc: 25, hint: 'Destello sincronizado al beat (usar con moderación).' }
];

export function defaultFxRack() {
  const fx = {};
  for (const def of FX_RACK) fx[def.key] = 0;
  return fx;
}

export const TRANSITION_OPTIONS = [
  { id: 'cut', label: 'Corte inmediato', beats: 0 },
  { id: '1beat', label: '1 tiempo', beats: 1 },
  { id: '2beats', label: '2 tiempos', beats: 2 },
  { id: 'bar', label: '1 compás', beats: 4 }
];

export const TRANSITION_BEATS = Object.fromEntries(TRANSITION_OPTIONS.map(t => [t.id, t.beats]));

export const TRANSITION_MODES = [
  { id: 'fade', label: 'Crossfade' },
  { id: 'add', label: 'Aditivo' },
  { id: 'screen', label: 'Screen' },
  { id: 'wipe', label: 'Luma wipe' },
  { id: 'tide', label: 'Marea · refracción' },
  { id: 'shatter', label: 'Teselas · dispersión' },
  { id: 'strata', label: 'Estratos · profundidad' }
];

export const SNAPSHOT_SLOTS = 4;

export const QUICK_KEYS = [
  ...PARAM_DEFS.filter(d => d.quick).map(d => d.key),
  ...FX_DEFS.filter(d => d.quick).map(d => d.key)
];

// Presets "básicos": sólo tocan el feel del movimiento y los efectos, nunca escena ni paleta.
export const PRESETS = {
  suave: {
    label: 'Suave',
    hint: 'Movimiento lento y limpio para intros o ambientes.',
    params: { sensitivity: 1.0, speed: 0.7, motion: 0.5, punch: 0.7, turb: 0.6, psize: 0.9 },
    bloom: 0.25,
    ab: 0.35,
    fpsCap: 60,
    fx: { feedback: 0, kaleido: 0, mirror: 0, pixelate: 0, zoomBlur: 0, strobe: 0 }
  },
  club: {
    label: 'Club',
    hint: 'Equilibrio entre lectura y energía para sala.',
    params: { sensitivity: 1.5, speed: 1.0, motion: 1.2, punch: 1.4, turb: 1.1, psize: 1.0 },
    bloom: 0.5,
    ab: 0.7,
    fpsCap: 60,
    fx: { feedback: 0.35, kaleido: 0, mirror: 0, pixelate: 0, zoomBlur: 0, strobe: 0 }
  },
  festival: {
    label: 'Festival',
    hint: 'Más brillo, golpe y movimiento para pantallas grandes.',
    params: { sensitivity: 2.0, speed: 1.3, motion: 1.9, punch: 2.0, turb: 1.7, psize: 1.15 },
    bloom: 0.75,
    ab: 1.0,
    fpsCap: 60,
    fx: { feedback: 0.4, kaleido: 0.3, mirror: 0, pixelate: 0, zoomBlur: 0.2, strobe: 0 }
  },
  ambiente: {
    label: 'Ambiente',
    hint: 'Texturas suaves y bajo consumo (30 FPS).',
    params: { sensitivity: 0.9, speed: 0.5, motion: 0.4, punch: 0.5, turb: 1.3, psize: 1.2 },
    bloom: 0.35,
    ab: 0.5,
    fpsCap: 30,
    fx: { feedback: 0.25, kaleido: 0, mirror: 0.35, pixelate: 0, zoomBlur: 0, strobe: 0 }
  },
  caos: {
    label: 'Caos',
    hint: 'Turbulencia y reactividad al máximo.',
    params: { sensitivity: 2.4, speed: 1.8, motion: 2.6, punch: 2.6, turb: 2.4, psize: 1.4 },
    bloom: 0.9,
    ab: 1.4,
    fpsCap: 60,
    fx: { feedback: 0.5, kaleido: 0.55, mirror: 0.4, pixelate: 0.35, zoomBlur: 0.4, strobe: 0 }
  }
};

export function defaultParams() {
  const params = {};
  for (const def of PARAM_DEFS) params[def.key] = def.def;
  return params;
}

export const PARAM_BY_KEY = new Map(PARAM_DEFS.map(d => [d.key, d]));
export const FX_BY_KEY = new Map(FX_DEFS.map(d => [d.key, d]));
export const ALL_BY_KEY = new Map([...PARAM_DEFS, ...FX_DEFS].map(d => [d.key, d]));
