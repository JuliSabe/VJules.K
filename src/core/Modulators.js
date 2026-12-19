// Moduladores ruteables: LFOs sincronizados al BPM, secuencia de pasos,
// envolventes de audio y fase de beat. Cada ruta suma un offset al valor base
// de un parámetro o efecto sin destruir el valor elegido por el usuario.
import { State } from './State.js';
import { PARAM_DEFS, FX_DEFS, FX_RACK, ALL_BY_KEY } from '../config/settings.js';

export const MOD_SOURCES = [
  { id: 'lfo', label: 'LFO' },
  { id: 'step', label: 'Secuencia' },
  { id: 'envelope', label: 'Envolvente' },
  { id: 'beat', label: 'Beat / compás' }
];

export const MOD_SHAPES = ['sine', 'tri', 'saw', 'square', 'random'];
export const MOD_ENVELOPES = ['kick', 'snare', 'tension','attack','short','medium','long','intensity','spread'];
export const MOD_BEAT_SHAPES = ['sine', 'saw', 'square'];
export const MOD_CURVES = ['linear', 'exp', 'smooth'];

export const MOD_TARGETS = [
  ...PARAM_DEFS.filter(d => d.type !== 'select').map(d => ({
    id: d.key, label: d.label, min: d.min, max: d.max
  })),
  ...FX_DEFS.filter(d => d.type !== 'select' && d.key !== 'crossfade').map(d => ({
    id: d.key, label: d.label, min: d.min, max: d.max
  })),
  ...FX_RACK.map(d => ({
    id: 'fx.' + d.key, label: 'FX · ' + d.label, min: 0, max: 1
  }))
];

export const MOD_TARGET_MAP = new Map(MOD_TARGETS.map(t => [t.id, t]));
export const MAX_MOD_ROUTES = 24;

const clamp = (v, min, max) => Math.min(max, Math.max(min, v));

function defaultPattern(steps) {
  const pattern = [];
  for (let i = 0; i < steps; i++) {
    pattern.push(i % 2 === 0 ? 0.85 : 0.25);
  }
  return pattern;
}

function hash(n, seed = 0) {
  const x = Math.sin((n + 1) * 127.1 + seed * 311.7) * 43758.5453;
  return x - Math.floor(x);
}

function validShape(source, shape) {
  if (source === 'lfo') return MOD_SHAPES.includes(shape) ? shape : 'sine';
  if (source === 'envelope') return MOD_ENVELOPES.includes(shape) ? shape : 'kick';
  if (source === 'beat') return MOD_BEAT_SHAPES.includes(shape) ? shape : 'saw';
  return 'sine';
}

export function sanitizeRoute(raw, index = 0) {
  if (!raw || typeof raw !== 'object') return null;
  const source = MOD_SOURCES.some(s => s.id === raw.source) ? raw.source : 'lfo';
  const target = MOD_TARGET_MAP.has(raw.target) ? raw.target : 'bloomBase';
  const amount = clamp(Number.isFinite(+raw.amount) ? +raw.amount : 0.35, -3, 3);
  const curve = MOD_CURVES.includes(raw.curve) ? raw.curve : 'linear';
  const shape = validShape(source, raw.shape);
  const rate = clamp(Number.isFinite(+raw.rate) ? +raw.rate : 1, 0.05, 8);
  const steps = +raw.steps === 16 ? 16 : 8;
  const pattern = Array.isArray(raw.pattern)
    ? Array.from({ length: steps }, (_, i) => clamp(Number.isFinite(+raw.pattern[i]) ? +raw.pattern[i] : 0.5, 0, 1))
    : defaultPattern(steps);
  const phase = Number.isFinite(+raw.phase) ? +raw.phase : 0;
  const enabled = raw.enabled !== false;
  const id = typeof raw.id === 'string' && /^[\w-]{1,80}$/.test(raw.id) ? raw.id : `mod_${index + 1}`;
  return { id, source, shape, rate, steps, pattern, phase, target, amount, curve, enabled };
}

export function sanitizeRoutes(list) {
  if (!Array.isArray(list)) return [];
  const seen = new Set();
  const out = [];
  for (let i = 0; i < list.length && out.length < MAX_MOD_ROUTES; i++) {
    const route = sanitizeRoute(list[i], i);
    if (!route) continue;
    let id = route.id;
    let n = 1;
    while (seen.has(id)) id = `${route.id}_${n++}`;
    route.id = id;
    seen.add(id);
    out.push(route);
  }
  return out;
}

export function evalSource(route, beats, analyzer) {
  const b = Number.isFinite(beats) ? beats : 0;
  if (route.source === 'lfo') {
    const cyc = b * route.rate + route.phase;
    const p = ((cyc % 1) + 1) % 1;
    switch (route.shape) {
      case 'tri': return p < 0.5 ? p * 4 - 1 : 3 - p * 4;
      case 'saw': return p * 2 - 1;
      case 'square': return p < 0.5 ? 1 : -1;
      case 'random': return hash(Math.floor(cyc), route.phase) * 2 - 1;
      default: return Math.sin(p * Math.PI * 2);
    }
  }
  if (route.source === 'step') {
    const steps = route.steps;
    const raw = Math.floor(b * (steps / 4));
    const idx = ((raw % steps) + steps) % steps;
    return (route.pattern[idx] ?? 0.5) * 2 - 1;
  }
  if (route.source === 'envelope') {
    if (!analyzer) return 0;
    return clamp(analyzer[route.shape] ?? analyzer.music?.features?.[route.shape] ?? 0, 0, 1);
  }
  // beat: fase de compás de 4 tiempos
  const p = (((b % 4) + 4) % 4) / 4;
  if (route.shape === 'square') return p < 0.5 ? 1 : -1;
  if (route.shape === 'sine') return Math.sin(p * Math.PI * 2);
  return p * 2 - 1;
}

export function applyCurve(value, curve) {
  if (curve === 'exp') return Math.sign(value) * value * value;
  if (curve === 'smooth') return 0.5 * value * (3 - value * value);
  return value;
}

function readTarget(state, target) {
  if (target.startsWith('fx.')) return state.fx?.[target.slice(3)] ?? 0;
  if (target in (state.params || {})) return state.params[target];
  return state[target] ?? 0;
}

function writeTarget(state, target, value) {
  if (target.startsWith('fx.')) {
    if (!state.fx) state.fx = {};
    state.fx[target.slice(3)] = value;
    return;
  }
  if (target in (state.params || {})) {
    state.params[target] = value;
    return;
  }
  state[target] = value;
}

function rangeFor(target) {
  if (target.startsWith('fx.')) return { min: 0, max: 1 };
  const def = ALL_BY_KEY.get(target);
  return def && def.type !== 'select' ? { min: def.min, max: def.max } : { min: 0, max: 1 };
}

// Guardar las bases sin interrumpir la señal en vivo.
const activeModulators = new WeakMap();

export function baseControls(state = State) {
  const controls = {
    params: { ...state.params }, fx: { ...state.fx },
    bloomBase: state.bloomBase, abAmount: state.abAmount
  };
  const mods = activeModulators.get(state);
  if (mods) {
    for (const [target, base] of mods.bases) {
      if (readTarget(state, target) === mods.applied.get(target)) writeTarget(controls, target, base);
    }
  }
  return controls;
}

export class Modulators {
  constructor(routes = []) {
    this.routes = sanitizeRoutes(routes);
    this.bases = new Map();
    this.applied = new Map();
    this.counter = this.routes.length + 1;
  }

  toJSON() {
    return this.routes.map(r => ({ ...r, pattern: [...r.pattern] }));
  }

  restore(state = State) {
    for (const [target, base] of this.bases) {
      writeTarget(state, target, base);
    }
    this.bases.clear();
    this.applied.clear();
  }

  setRoutes(routes, state = State) {
    this.restore(state);
    this.routes = sanitizeRoutes(routes);
    this.counter = Math.max(this.counter, this.routes.length + 1);
    if (state.modulators) state.modulators = this.toJSON();
    return this.routes;
  }

  addRoute(partial = {}, state = State) {
    if (this.routes.length >= MAX_MOD_ROUTES) return null;
    let id = `mod_${this.counter++}`;
    while (this.routes.some(r => r.id === id)) id = `mod_${this.counter++}`;
    const route = sanitizeRoute({ ...partial, id }, this.routes.length);
    if (!route) return null;
    this.routes.push(route);
    if (state.modulators) state.modulators = this.toJSON();
    return route;
  }

  updateRoute(id, patch, state = State) {
    const index = this.routes.findIndex(r => r.id === id);
    if (index < 0) return null;
    const old = this.routes[index];
    const next = sanitizeRoute({ ...old, ...patch, id }, index);
    if (!next) return null;
    if (next.target !== old.target) {
      if (this.bases.has(old.target)) {
        writeTarget(state, old.target, this.bases.get(old.target));
        this.bases.delete(old.target);
        this.applied.delete(old.target);
      }
    }
    this.routes[index] = next;
    if (state.modulators) state.modulators = this.toJSON();
    return next;
  }

  removeRoute(id, state = State) {
    const index = this.routes.findIndex(r => r.id === id);
    if (index < 0) return false;
    const target = this.routes[index].target;
    this.routes.splice(index, 1);
    // Recalcular desde una base limpia para que no queden offsets huérfanos.
    this.restore(state);
    if (state.modulators) state.modulators = this.toJSON();
    return true;
  }

  clear(state = State) {
    this.restore(state);
    this.routes = [];
    if (state.modulators) state.modulators = [];
  }

  update({ beats = 0, analyzer = null, state = State } = {}) {
    activeModulators.set(state, this);
    const offsets = new Map();
    for (const route of this.routes) {
      if (!route.enabled) continue;
      const raw = applyCurve(evalSource(route, beats, analyzer), route.curve);
      const offset = raw * route.amount;
      offsets.set(route.target, (offsets.get(route.target) || 0) + offset);
    }

    // Targets que estaban modulados y ya no tienen rutas activas: restaurar.
    for (const target of [...this.bases.keys()]) {
      if (!offsets.has(target)) {
        writeTarget(state, target, this.bases.get(target));
        this.bases.delete(target);
        this.applied.delete(target);
      }
    }

    for (const [target, offset] of offsets) {
      const current = readTarget(state, target);
      if (!this.bases.has(target)) {
        this.bases.set(target, current);
      } else if (Math.abs(current - this.applied.get(target)) > 0.002) {
        // El usuario movió el control mientras estaba modulado: nueva base.
        this.bases.set(target, current);
      }
      const { min, max } = rangeFor(target);
      const value = clamp(this.bases.get(target) + offset, min, max);
      writeTarget(state, target, value);
      this.applied.set(target, value);
    }
    return this;
  }
}
