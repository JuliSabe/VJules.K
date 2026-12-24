import { State } from '../core/State.js';
import { workAt } from '../visual/Works.js';
import { MACROS, unit } from '../config/performance.js';
import { PARAM_DEFS, FX_DEFS, FX_RACK, ALL_BY_KEY } from '../config/settings.js';

const DEFAULT_CC = {
  ...Object.fromEntries(MACROS.map(d => [d.cc, `macro.${d.key}`])),
  ...Object.fromEntries(
    [...PARAM_DEFS, ...FX_DEFS].filter(def => def.cc).map(def => [def.cc, def.key])
  ),
  ...Object.fromEntries(
    FX_RACK.filter(def => def.cc).map(def => [def.cc, 'fx.' + def.key])
  )
};

const DEFAULT_MAP = {
  cc: DEFAULT_CC,
  note: {
    36: 'scene:0',
    37: 'scene:1',
    38: 'scene:2',
    39: 'scene:3',
    40: 'scene:4',
    41: 'scene:5',
    42: 'scene:6',
    43: 'flash',
    44: 'scene:7',
    45: 'scene:8',
    46: 'scene:9',
    47: 'scene:10',
    48: 'playlist:prev',
    49: 'playlist:toggle',
    50: 'playlist:next',
    51: 'transition:next',
    52: 'snapshot:1',
    53: 'snapshot:2',
    54: 'snapshot:3',
    55: 'snapshot:4',
    56: 'snapshot:save:1',
    57: 'snapshot:save:2',
    58: 'snapshot:save:3',
    59: 'snapshot:save:4',
    60: 'scene:11',
    61: 'live:impact', 62: 'live:frozen', 63: 'live:burst',
    64: 'look:0', 65: 'look:1', 66: 'look:2',
    67: 'look:3', 68: 'look:4', 69: 'look:5', 70: 'look:6',
    71:'scene:16',72:'scene:17',73:'scene:18',74:'scene:19'
  },
  relative: {},
  cc14: {},
  nrpn: {},
  banks: [],
  bank: 0
};

const MAX_BANKS = 4;
const ACTION_PREFIXES = ['scene:', 'snapshot:', 'playlist:', 'transition:', 'bank:', 'live:', 'look:'];
const macroDefs = new Map(MACROS.map(d => [`macro.${d.key}`, { ...d, min: 0, max: 1 }]));
import { routes } from '../visual/Fusion.js';
const artDefs=new Map(['cut','force','response','travel','complexity'].map(key=>['art.'+key,{key,min:0,max:1}]));
for(const key of Object.keys(routes))artDefs.set('fusion.'+key,{key,min:0,max:1,fusion:true});
function currentValue(target) {
  if(artDefs.get(target)?.fusion)return State.fusion[artDefs.get(target).key];
  if(artDefs.has(target)) return State.studio[workAt(State.curScene)?.id]?.[artDefs.get(target).key];
  if (macroDefs.has(target)) return State.macros[macroDefs.get(target).key];
  return target in State.params ? State.params[target] : State[target];
}

const clamp = (v, min, max) => Math.min(max, Math.max(min, v));

function isActionTarget(target) {
  if (target === 'flash') return true;
  return ACTION_PREFIXES.some(prefix => target.startsWith(prefix));
}

export class MidiController {
  constructor({
    onSceneChange,
    onParamChange,
    onFlash,
    onStatus,
    onClockBpm,
    onClockStop,
    onAction
  } = {}) {
    this.onSceneChange = onSceneChange;
    this.onParamChange = onParamChange;
    this.onFlash = onFlash;
    this.onStatus = onStatus;
    this.onClockBpm = onClockBpm;
    this.onClockStop = onClockStop;
    this.onAction = onAction;
    this.clockLast = 0;
    this.clockBpm = 0;
    this.learningTarget = null;
    this.access = null;
    this.outputs = [];
    this.pickupEnabled = false;
    this.pickupState = new Map();
    this.cc14Msb = new Map();
    this.cc14Lsb = new Map();
    this.nrpn = { msb: 127, lsb: 127, dataMsb: 0, dataLsb: 0 };
    this.map = this.loadMap();
    this.bankIndex = clamp(Math.trunc(this.map.bank) || 0, 0, MAX_BANKS - 1);
  }

  normalizeMap(saved) {
    const base = structuredClone(DEFAULT_MAP);
    if (!saved || typeof saved !== 'object') return base;
    const legacy = { bloom: 'bloomBase', ab: 'abAmount' };
    for (const type of ['cc', 'note']) {
      if (saved[type] && typeof saved[type] === 'object') {
        for (const [control, target] of Object.entries(saved[type])) {
          if (typeof target === 'string') base[type][control] = legacy[target] || target;
        }
      }
    }
    if (saved.relative && typeof saved.relative === 'object') {
      for (const [cc, mode] of Object.entries(saved.relative)) {
        if (mode === 'twos' || mode === 'binary') base.relative[cc] = mode;
      }
    }
    for (const type of ['cc14', 'nrpn']) {
      if (saved[type] && typeof saved[type] === 'object') {
        for (const [key, target] of Object.entries(saved[type])) {
          if (typeof target === 'string') base[type][key] = target;
        }
      }
    }
    if (Array.isArray(saved.banks)) {
      base.banks = saved.banks.slice(0, MAX_BANKS).map(bank => ({
        cc: bank?.cc && typeof bank.cc === 'object' ? { ...bank.cc } : {},
        note: bank?.note && typeof bank.note === 'object' ? { ...bank.note } : {}
      }));
    }
    if (Number.isInteger(saved.bank)) base.bank = clamp(saved.bank, 0, MAX_BANKS - 1);
    return base;
  }

  loadMap() {
    if (typeof window === 'undefined') return this.normalizeMap(null);
    try {
      const saved = JSON.parse(window.localStorage.getItem('vjulesk_midi_map') ||
        window.localStorage.getItem('pulsevj_midi_map'));
      if (!saved || typeof saved !== 'object') return this.normalizeMap(null);
      return this.normalizeMap(saved);
    } catch {
      // Mapa corrupto o sin almacenamiento: usamos los valores por defecto.
      return this.normalizeMap(null);
    }
  }

  saveMap() {
    if (typeof window === 'undefined') return;
    try {
      this.map.bank = this.bankIndex;
      window.localStorage.setItem('vjulesk_midi_map', JSON.stringify(this.map));
    } catch {
      // Sin almacenamiento disponible: el mapa vive sólo en esta sesión.
    }
  }

  exportMap() {
    this.map.bank = this.bankIndex;
    return structuredClone(this.map);
  }

  importMap(raw) {
    this.map = this.normalizeMap(raw);
    this.bankIndex = clamp(Math.trunc(this.map.bank) || 0, 0, MAX_BANKS - 1);
    this.pickupState.clear();
    this.saveMap();
    return this.map;
  }

  currentBank() {
    if (this.bankIndex === 0) return { cc: this.map.cc, note: this.map.note };
    if (!Array.isArray(this.map.banks)) this.map.banks = [];
    if (!this.map.banks[this.bankIndex]) {
      this.map.banks[this.bankIndex] = { cc: {}, note: {} };
    }
    const bank = this.map.banks[this.bankIndex];
    if (!bank.cc) bank.cc = {};
    if (!bank.note) bank.note = {};
    return bank;
  }

  resolveTarget(type, control) {
    const key = String(control);
    const bank = this.currentBank();
    if (bank[type] && Object.prototype.hasOwnProperty.call(bank[type], key)) return bank[type][key];
    if (this.bankIndex !== 0 && this.map[type] && Object.prototype.hasOwnProperty.call(this.map[type], key)) {
      return this.map[type][key];
    }
    return undefined;
  }

  setBank(index) {
    const i = Math.trunc(index);
    if (!Number.isInteger(i) || i < 0 || i >= MAX_BANKS) return false;
    this.bankIndex = i;
    this.map.bank = i;
    this.currentBank();
    this.pickupState.clear();
    this.saveMap();
    this.onStatus?.(`MIDI banco ${i + 1}/${MAX_BANKS}`);
    this.onAction?.('bank', i);
    return true;
  }

  nextBank() {
    return this.setBank((this.bankIndex + 1) % MAX_BANKS);
  }

  setPickup(enabled) {
    this.pickupEnabled = !!enabled;
    this.pickupState.clear();
    return this.pickupEnabled;
  }

  armLearn(targetId) {
    this.learningTarget = targetId;
    this.onStatus?.(`MIDI LEARN: mové perilla o pad para [${targetId}]`);
  }

  async connect() {
    if (typeof navigator === 'undefined' || !navigator.requestMIDIAccess) {
      throw new Error('Tu navegador no soporta WebMIDI (usá Chrome o Edge).');
    }
    const access = await navigator.requestMIDIAccess();
    this.access = access;
    const refreshOutputs = () => {
      this.outputs = [];
      if (access.outputs) access.outputs.forEach(output => this.outputs.push(output));
    };
    const attachAll = () => {
      let count = 0;
      access.inputs.forEach(input => {
        input.onmidimessage = e => this.handleMessage(e.data);
        count++;
      });
      refreshOutputs();
      this.onStatus?.(count ? `MIDI ACTIVO (${count} disp.)` : 'MIDI listo (conectá controlador)');
    };
    attachAll();
    access.onstatechange = attachAll;
  }

  sendRaw(bytes) {
    if (!this.outputs.length) return false;
    let sent = false;
    for (const output of this.outputs) {
      if (typeof output?.send !== 'function') continue;
      try {
        output.send(bytes);
        sent = true;
      } catch {
        // Algunos puertos virtuales fallan al abrirse; seguimos con el resto.
      }
    }
    return sent;
  }

  // Feedback de salida para LEDs de pads y anillos de perillas.
  sendCC(cc, value, channel = 0) {
    const val = clamp(Math.round(value <= 1 ? value * 127 : value), 0, 127);
    return this.sendRaw([0xb0 | (channel & 0x0f), cc & 0x7f, val]);
  }

  sendNote(note, velocity = 127, channel = 0) {
    const vel = clamp(Math.round(velocity <= 1 ? velocity * 127 : velocity), 0, 127);
    const status = vel > 0 ? 0x90 : 0x80;
    return this.sendRaw([status | (channel & 0x0f), note & 0x7f, vel]);
  }

  handleMessage(data) {
    if (!data?.length) return;
    const status = data[0];
    const data1 = data[1];
    const data2 = data.length > 2 ? data[2] : 0;

    // MIDI clock en tiempo real (24 pulsos por negra).
    if (status === 0xf8) {
      const now = performance.now();
      if (this.clockLast) {
        const dt = (now - this.clockLast) / 1000;
        if (dt > 0.005 && dt < 0.25) {
          const bpm = 60 / (dt * 24);
          this.clockBpm = this.clockBpm ? this.clockBpm + (bpm - this.clockBpm) * 0.15 : bpm;
          if (Math.abs(bpm - this.clockBpm) < 3) this.onClockBpm?.(this.clockBpm);
        }
      }
      this.clockLast = now;
      return;
    }
    if (status === 0xfa || status === 0xfb) {
      this.clockLast = 0;
      this.clockBpm = 0;
      return;
    }
    if (status === 0xfc) {
      this.clockLast = 0;
      this.clockBpm = 0;
      this.onClockStop?.();
      return;
    }

    if (data.length < 3) return;
    const cmd = status & 0xf0;

    if (cmd === 0xb0) {
      this.handleCC(data1, data2);
      return;
    }

    if (cmd === 0x90 && data2 > 0) {
      if (this.learningTarget) {
        this.currentBank().note[data1] = this.learningTarget;
        this.learningTarget = null;
        this.saveMap();
        this.onStatus?.(`Pad ${data1} asignado`);
        return;
      }
      const action = this.resolveTarget('note', data1);
      if (!action) return;
      this.sendNote(data1, 127);
      if (isActionTarget(action)) {
        this.applyAction(action, data2 / 127);
        return;
      }
      // Un pad también puede controlar un parámetro (MIDI Learn sobre un slider).
      this.applyCC(action, data2 / 127);
      return;
    }

    if (cmd === 0x80 || (cmd === 0x90 && data2 === 0)) {
      const action = this.resolveTarget('note', data1);
      if (!action) return;
      this.sendNote(data1, 0);
      if (action === 'flash') this.onFlash?.(false);
    }
  }

  nrpnTarget() {
    const { msb, lsb } = this.nrpn;
    if (msb === 127 && lsb === 127) return undefined;
    return this.map.nrpn?.[`${msb * 128 + lsb}`] ?? this.map.nrpn?.[`${msb}:${lsb}`];
  }

  handleCC(cc, value) {
    if (this.learningTarget) {
      this.currentBank().cc[cc] = this.learningTarget;
      delete this.map.relative[cc];
      this.learningTarget = null;
      this.saveMap();
      this.onStatus?.(`CC ${cc} asignado`);
      return;
    }

    // NRPN: CC 99/98 eligen parámetro, CC 6/38 son datos de 14 bits.
    if (cc === 99) {
      this.nrpn.msb = value;
      return;
    }
    if (cc === 98) {
      this.nrpn.lsb = value;
      return;
    }
    if (cc === 6) {
      const target = this.nrpnTarget();
      if (target) {
        this.nrpn.dataMsb = value;
        const norm = ((value << 7) | this.nrpn.dataLsb) / 16383;
        this.applyCC(target, norm);
        return;
      }
    }
    if (cc === 38) {
      const target = this.nrpnTarget();
      if (target) {
        this.nrpn.dataLsb = value;
        const norm = ((this.nrpn.dataMsb << 7) | value) / 16383;
        this.applyCC(target, norm);
        return;
      }
    }

    // Pares de CC de 14 bits (MSB = cc, LSB = cc + 32).
    if (this.map.cc14?.[cc]) {
      this.cc14Msb.set(cc, value);
      const norm = ((value << 7) | (this.cc14Lsb.get(cc) || 0)) / 16383;
      this.applyCC(this.map.cc14[cc], norm);
      return;
    }
    if (cc >= 32 && this.map.cc14?.[cc - 32]) {
      this.cc14Lsb.set(cc - 32, value);
      const norm = (((this.cc14Msb.get(cc - 32) || 0) << 7) | value) / 16383;
      this.applyCC(this.map.cc14[cc - 32], norm);
      return;
    }

    // Encoders relativos: complemento a dos o binario centrado en 0x40.
    const relativeMode = this.map.relative?.[cc];
    if (relativeMode) {
      const target = this.resolveTarget('cc', cc);
      if (!target) return;
      const delta = relativeMode === 'binary'
        ? value - 64
        : (value > 63 ? value - 128 : value);
      this.applyRelative(target, delta);
      return;
    }

    const target = this.resolveTarget('cc', cc);
    if (target) this.applyCC(target, value / 127);
  }

  applyAction(target, norm = 0) {
    if (target.startsWith('scene:')) {
      const idx = +target.slice(6);
      if (Number.isInteger(idx)) this.onSceneChange?.(idx);
      return;
    }
    if (target === 'flash') {
      this.onFlash?.(norm > 0.5);
      return;
    }
    if (target.startsWith('bank:')) {
      const arg = target.slice(5);
      if (arg === 'next') this.nextBank();
      else this.setBank(+arg);
      return;
    }
    this.onAction?.(target, norm);
  }

  normalizeTarget(target) {
    if (target === 'bloom') return 'bloomBase';
    if (target === 'ab') return 'abAmount';
    return target;
  }

  currentNorm(target, def) {
    const current = currentValue(target);
    const span = def.max - def.min;
    return span > 0 ? clamp(((+current || 0) - def.min) / span, 0, 1) : 0;
  }

  setParamValue(target, value) {
    if(artDefs.get(target)?.fusion){
      const {key}=artDefs.get(target);
      State.fusion[key]=unit(value);
      State.fusion.revision=(State.fusion.revision??0)+1;
      this.onParamChange?.(target,State.fusion[key]);
      return;
    }
    if(artDefs.has(target)) {
      const c=State.studio[workAt(State.curScene)?.id],key=artDefs.get(target).key;
      if(c && key in c) {
        c[key]=Math.max(key==='complexity'?.15:0,unit(value));
        this.onParamChange?.(target,c[key]);
      }
      return;
    }
    if (macroDefs.has(target)) {
      State.macros[macroDefs.get(target).key] = unit(value);
      this.onParamChange?.(target, unit(value));
      return;
    }
    if (target.startsWith('fx.')) {
      const key = target.slice(3);
      if (!State.fx) State.fx = {};
      State.fx[key] = clamp(+value || 0, 0, 1);
      this.onParamChange?.(target, State.fx[key]);
      return;
    }
    if (Object.prototype.hasOwnProperty.call(State.params, target)) {
      State.params[target] = value;
    } else {
      State[target] = value;
    }
    this.onParamChange?.(target, value);
    return;
  }

  applyCC(target, norm) {
    target = this.normalizeTarget(target);

    if (isActionTarget(target)) {
      if ((target.startsWith('live:') || target.startsWith('look:')) && norm <= 0) return;
      this.applyAction(target, norm);
      return;
    }
    // Amount de una ruta de modulador: se resuelve en el HUD (0..1 -> -3..3).
    if (target.startsWith('mod:')) {
      this.onParamChange?.(target, clamp(norm, 0, 1));
      return;
    }
    if (target.startsWith('fx.')) {
      this.setParamValue(target, clamp(norm, 0, 1));
      return;
    }

    const def = artDefs.get(target) ?? macroDefs.get(target) ?? ALL_BY_KEY.get(target);
    if (!def || def.type === 'select') return;

    if (this.pickupEnabled) {
      const current = this.currentNorm(target, def);
      let state = this.pickupState.get(target);
      if (!state) {
        state = { armed: false };
        this.pickupState.set(target, state);
      }
      if (!state.armed) {
        if (Math.abs(norm - current) <= 0.02) state.armed = true;
        else return;
      }
    }

    const val = +(def.min + norm * (def.max - def.min)).toFixed(2);
    this.setParamValue(target, val);
  }

  applyRelative(target, delta) {
    if (!delta) return;
    target = this.normalizeTarget(target);
    if (target.startsWith('mod:')) return;

    if (target.startsWith('fx.')) {
      const current = State.fx?.[target.slice(3)] ?? 0;
      this.setParamValue(target, +(clamp(current + delta / 64, 0, 1)).toFixed(2));
      return;
    }

    const def = artDefs.get(target) ?? macroDefs.get(target) ?? ALL_BY_KEY.get(target);
    if (!def || def.type === 'select') return;
    const current = currentValue(target);
    const span = def.max - def.min;
    const next = clamp((+current || 0) + (delta / 64) * span, def.min, def.max);
    this.setParamValue(target, +next.toFixed(2));
  }
}
