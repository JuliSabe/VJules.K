// Variantes de la escultura. También viven en PALETTES, así el selector global
// y el modo AUTO pueden alternarlas sin salir de la estética del relieve.
export const RELIEF_PALETTES = {
  'noche-celeste': ['#080B12', '#3A404A', '#B8C0CC', '#9CD3E8'],
  'oro-azteca': ['#12100E', '#473A31', '#BBA993', '#D4A857'],
  'blanco-marfil': ['#0A0A0C', '#3D3E42', '#E4E0D6', '#F5F1E7']
};

export const RELIEF_VARIANTS = Object.keys(RELIEF_PALETTES);

export const RELIEF_VARIANT_LABELS = {
  'noche-celeste': 'Noche celeste',
  'oro-azteca': 'Oro azteca',
  'blanco-marfil': 'Blanco marfil'
};

// Paletas generales que comparten clima con cada variante. Así AUTO nunca
// convierte la escultura en un neón ajeno a su material.
const WARM_PALETTES = new Set(['fuego', 'atardecer', 'arrakis', 'campeon', 'fuegos']);
const NEUTRAL_PALETTES = new Set(['mono', 'acid']);

export function reliefVariantFor(palette) {
  if (RELIEF_PALETTES[palette]) return palette;
  if (WARM_PALETTES.has(palette)) return 'oro-azteca';
  if (NEUTRAL_PALETTES.has(palette)) return 'blanco-marfil';
  return 'noche-celeste';
}

export const RELIEF_SLIDERS = [
  { key: 'displacement', label: 'Profundidad', min: 0, max: 1.6, def: .42 },
  { key: 'detailBump', label: 'Microrelieve', min: 0, max: 2, def: .85 },
  { key: 'haloOffsetY', label: 'Altura del eclipse', min: .5, max: .95, def: .80 },
  { key: 'lightSpeed', label: 'Giro de luz', min: 0, max: 3, def: 1 },
  { key: 'rimIntensity', label: 'Luz de borde', min: 0, max: 2, def: .8 },
  { key: 'kintsugiIntensity', label: 'Vetas doradas', min: 0, max: 2, def: .9 },
  { key: 'atmosphere', label: 'Atmósfera', min: 0, max: 2, def: .75 },
  { key: 'haloIntensity', label: 'Anillos del eclipse', min: 0, max: 2, def: .8 },
  { key: 'particleIntensity', label: 'Polvo en suspensión', min: 0, max: 1.5, def: .8 },
  { key: 'scanWaveIntensity', label: 'Onda topográfica', min: 0, max: 2, def: .55 },
  { key: 'energyBoost', label: 'Energía global', min: .25, max: 2, def: 1 }
];

export const RELIEF_SOURCES = { imageUrl: 'Retrato', depthUrl: 'Profundidad', modelUrl: 'Modelo GLB' };

export function reliefConfig(data = {}) {
  const config = {
    // 'auto' sigue la paleta global: original por escena, elección manual o AUTO.
    palette: data?.palette === 'auto' || RELIEF_PALETTES[data?.palette] ? data.palette : 'auto',
    imageUrl: 'builtin:portrait', depthUrl: 'builtin:depth', modelUrl: ''
  };
  for (const { key, min, max, def } of RELIEF_SLIDERS) {
    config[key] = Number.isFinite(data?.[key]) ? Math.min(max, Math.max(min, data[key])) : def;
  }
  for (const key in RELIEF_SOURCES) {
    if (typeof data?.[key] === 'string') config[key] = data[key].trim().slice(0, 2048);
  }
  return config;
}
