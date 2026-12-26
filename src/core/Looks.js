import { State, PALETTES, SCENE_PALETTES, patioLevel } from './State.js';
import { baseControls } from './Modulators.js';
import { PARAM_DEFS, FX_RACK, TRANSITION_BEATS } from '../config/settings.js';
import { macros, liveState } from '../config/performance.js';
import { reliefConfig, RELIEF_SLIDERS } from '../config/relief.js';
import { configuration, byScene } from '../generative/Composition.js';
import { works,workAt,workConfig } from '../visual/Works.js';
import { fusionConfig,recallFusion } from '../visual/Fusion.js';

const variations = [
  ['Prisma', 'hielo', 'Núcleo', 'Refracción', 'acid'],
  ['Madrugada', 'oceano', 'Autopista', 'Nitro', 'fuego'],
  ['Marea', 'hielo', 'Ondas', 'Interferencia', 'cyber'],
  ['Seda', 'mono', 'Órbita', 'Vórtice', 'neon'],
  workAt(4).looks,
  ['Abisal', 'oceano', 'Horizonte', 'Tormenta', 'cyber'],
  ['Nebulosa', 'orbital', 'Travesía', 'Salto', 'hielo'],
  ['Mármol', 'mono', 'Despertar', 'Coloso', 'fuego'],
  ['Espejismo', 'hielo', 'Dunas', 'Tempestad', 'fuego'],
  ['Previa', 'oceano', 'Tribuna', 'Festejo', 'atardecer'],
  ['Luna', 'hielo', 'Barrio', 'Pirotecnia', 'campeon'],
  ['Encuentro', 'atardecer', 'Ronda', 'Carnaval', 'acid'],
  ['Marfil', 'blanco-marfil', 'Celeste', 'Leyenda', 'oro-azteca'],
  ...works.map(w=>w.looks)
];
const profiles = [
  { speed: .5, motion: .35, turb: .4, psize: .8, sat: .8, bloom: .32, ab: .1, feedback: .24 },
  { speed: 1, motion: 1, turb: 1, psize: 1, sat: 1, bloom: .45, ab: .55, feedback: 0 },
  { speed: 1.55, motion: 1.4, turb: 1.6, psize: 1.3, sat: 1.25, bloom: .72, ab: 1, feedback: .12 }
];
const visual = PARAM_DEFS.filter(d => d.group === 'motion' || ['hue', 'sat', 'hueSpd'].includes(d.key));
const rack = FX_RACK.filter(d => d.key !== 'strobe');
const bound = (v, min, max, fallback) => Number.isFinite(v) ? Math.max(min, Math.min(max, v)) : fallback;

function cleanLook(data, scene) {
  if (typeof data?.name !== 'string' || !data.name.trim() ||
      typeof data.palette !== 'string' || !Object.hasOwn(PALETTES, data.palette)) return null;
  const look = {
    name: data.name.trim().slice(0, 24), palette: data.palette,
    bloomBase: bound(data.bloomBase, 0, 3, .45), abAmount: bound(data.abAmount, 0, 3, .65),
    params: {}, fx: {}, macros: macros(data.macros)
  };
  for (const d of visual) look.params[d.key] = bound(data.params?.[d.key], d.min, d.max, d.def);
  for (const { key } of rack) look.fx[key] = bound(data.fx?.[key], 0, 1, 0);
  const spec=byScene.get(scene);
  if(workAt(scene) && data.art) look.art=workConfig(workAt(scene),data.art);
  if(data.fusion)look.fusion=fusionConfig(data.fusion);
  if (spec && data[spec.id]) look[spec.id]=configuration(data[spec.id],spec);
  if (scene === 9) look.vasoDance = data.vasoDance === true;
  if (scene === 11) look.patioLevel = patioLevel(data.patioLevel);
  if (scene === 12) {
    const config = reliefConfig(data.relief);
    look.relief = { palette: Object.hasOwn(PALETTES, config.palette) ? config.palette : 'auto' };
    for (const { key } of RELIEF_SLIDERS) look.relief[key] = config[key];
  }
  return look;
}

export function factoryLooks(scene) {
  const [low, cold, mid, high, hot] = variations[scene];
  return profiles.map((p, i) => cleanLook({
    name: [low, mid, high][i], palette: [cold, SCENE_PALETTES[scene], hot][i],
    art:workAt(scene)?.study?{mood:[10,0,11][i],response:[.52,1,1][i],
      force:[.34,workAt(scene).force,.92][i],travel:[.36,.76,1][i]}:undefined,
    params: p, bloomBase: p.bloom, abAmount: p.ab,
    fx: { feedback: p.feedback, zoomBlur: i === 2 ? .13 : 0,
      kaleido: i === 2 && [0, 2, 3].includes(scene) ? .36 : 0,
      mirror: scene === 1 && i === 2 ? .32 : 0 },
    vasoDance: i === 2, patioLevel: [1, 2, 4][i],
    relief: { lightSpeed: p.speed, rimIntensity: [.45, .8, 1.4][i], atmosphere: [1, .75, 1.3][i] }
  }, scene));
}

export const slots = [1, 2, 3, 4];
export function sanitizeLooks(data) {
  const result = {};
  variations.forEach((_, scene) => {
    for (const slot of slots) {
      const id = `${scene}:${slot}`;
      const look = cleanLook(data?.[id], scene);
      if (look) result[id] = look;
    }
  });
  return result;
}

export function captureLook(name) {
  const spec=byScene.get(State.curScene);
  return cleanLook({ ...baseControls(), name, palette: State.paletteKey,
    macros: State.macros, relief: State.relief, vasoDance: State.vasoDance,
    art:State.studio[workAt(State.curScene)?.id],
    fusion:State.fusion,
    ...(spec && {[spec.id]:State[spec.id]}), patioLevel: State.patioLevel }, State.curScene);
}

// Los ajustes de base se interpolan antes de aplicar las rutas de modulación.
export class Looks {
  start(to, keepDirector=false) {
    if (!to) return;
    if (!keepDirector) State.auto = false;
    State.autoPalette = null;
    State.preset = 'custom';
    const from = captureLook('Inicio');
    const startColors = State.palTgt.map(c => c.clone());
    State.paletteMode = to.palette;
    State.setPalette(to.palette);
    const endColors = State.palTgt.map(c => c.clone());
    if ('vasoDance' in to) State.vasoDance = to.vasoDance;
    if ('patioLevel' in to) State.patioLevel = to.patioLevel;
    if (to.relief) State.relief.palette = to.relief.palette;
    const w=workAt(State.curScene);
    if(w && to.art) Object.assign(State.studio[w.id],workConfig(w,to.art));
    if(to.fusion && State.fusion.enabled)State.fusion=recallFusion(to.fusion,State.fusion);
    const spec=byScene.get(State.curScene);
    if (spec && to[spec.id]) State[spec.id]=configuration(to[spec.id],spec);
    this.fade = { from, to, startColors, endColors, beats: TRANSITION_BEATS[State.transition] ?? 0, elapsed: 0 };
    this.update(0);
  }

  update(dt) {
    const live = State.live;
    live.impact = Math.max(0, live.impact - dt / .32);
    live.burst = Math.max(0, live.burst - dt / 1.15);
    if (!this.fade) return;
    const { from, to, beats, startColors, endColors } = this.fade;
    this.fade.elapsed += dt * (State.bpm || 124) / 60;
    const t = beats ? Math.min(1, this.fade.elapsed / beats) : 1;
    const f = t * t * (3 - 2 * t);
    const mix = (a, b) => t === 1 ? b : a + (b - a) * f;
    State.palTgt.forEach((c, i) => c.lerpColors(startColors[i], endColors[i], f));
    for (const key of ['bloomBase', 'abAmount']) State[key] = mix(from[key], to[key]);
    for (const group of ['params', 'fx', 'macros']) {
      for (const key in to[group]) State[group][key] = mix(from[group][key], to[group][key]);
    }
    if (to.relief) {
      for (const { key } of RELIEF_SLIDERS) State.relief[key] = mix(from.relief[key], to.relief[key]);
    }
    if (t === 1) this.fade = null;
  }

  reset() {
    this.fade = null;
    State.live = liveState();
    State.macros = macros();
  }
}
