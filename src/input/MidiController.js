import { State } from '../core/State.js';
import { PARAM_DEFS, FX_DEFS, ALL_BY_KEY } from '../config/settings.js';

const DEFAULT_CC = Object.fromEntries(
  [...PARAM_DEFS, ...FX_DEFS].filter(def => def.cc).map(def => [def.cc, def.key])
);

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
    45: 'scene:8'
  }
};

export class MidiController {
  constructor({ onSceneChange, onParamChange, onFlash, onStatus }) {
    this.onSceneChange = onSceneChange;
    this.onParamChange = onParamChange;
    this.onFlash = onFlash;
    this.onStatus = onStatus;
    this.learningTarget = null;
    this.map = this.loadMap();
  }

  loadMap() {
    const base = structuredClone(DEFAULT_MAP);
    try {
      const saved = JSON.parse(localStorage.getItem('pulsevj_midi_map'));
      if (!saved || typeof saved !== 'object') return base;
      const legacy = { bloom: 'bloomBase', ab: 'abAmount' };
      for (const type of ['cc', 'note']) {
        if (saved[type] && typeof saved[type] === 'object') {
          for (const [control, target] of Object.entries(saved[type])) {
            base[type][control] = legacy[target] || target;
          }
        }
      }
    } catch {
      // Mapa corrupto: usamos los valores por defecto.
    }
    return base;
  }

  saveMap() {
    try {
      localStorage.setItem('pulsevj_midi_map', JSON.stringify(this.map));
    } catch {
      // Sin almacenamiento disponible: el mapa vive sólo en esta sesión.
    }
  }

  armLearn(targetId) {
    this.learningTarget = targetId;
    this.onStatus?.(`MIDI LEARN: mové perilla o pad para [${targetId}]`);
  }

  async connect() {
    if (!navigator.requestMIDIAccess) {
      throw new Error('Tu navegador no soporta WebMIDI (usá Chrome o Edge).');
    }
    const access = await navigator.requestMIDIAccess();
    const attachAll = () => {
      let count = 0;
      access.inputs.forEach(input => {
        input.onmidimessage = e => this.handleMessage(e.data);
        count++;
      });
      this.onStatus?.(count ? `MIDI ACTIVO (${count} disp.)` : 'MIDI listo (conectá controlador)');
    };
    attachAll();
    access.onstatechange = attachAll;
  }

  handleMessage([status, data1, data2]) {
    const cmd = status & 0xf0;

    if (cmd === 0xb0) {
      if (this.learningTarget) {
        this.map.cc[data1] = this.learningTarget;
        this.learningTarget = null;
        this.saveMap();
        this.onStatus?.(`CC ${data1} asignado`);
        return;
      }
      const target = this.map.cc[data1];
      if (target) this.applyCC(target, data2 / 127);
    }

    if (cmd === 0x90 && data2 > 0) {
      if (this.learningTarget) {
        this.map.note[data1] = this.learningTarget;
        this.learningTarget = null;
        this.saveMap();
        this.onStatus?.(`Pad ${data1} asignado`);
        return;
      }
      const action = this.map.note[data1];
      if (!action) return;
      if (action.startsWith('scene:')) {
        this.onSceneChange(+action.split(':')[1]);
        return;
      }
      if (action === 'flash') {
        this.onFlash(true);
        return;
      }
      // Un pad también puede controlar un parámetro (MIDI Learn sobre un slider).
      this.applyCC(action, data2 / 127);
    }

    if (cmd === 0x80 || (cmd === 0x90 && data2 === 0)) {
      const action = this.map.note[data1];
      if (action === 'flash') this.onFlash(false);
    }
  }

  applyCC(target, norm) {
    // Compatibilidad con mapas viejos que guardaban bloom/ab.
    if (target === 'bloom') target = 'bloomBase';
    if (target === 'ab') target = 'abAmount';

    if (target.startsWith('scene:')) {
      const idx = +target.slice(6);
      if (Number.isInteger(idx)) this.onSceneChange(idx);
      return;
    }
    if (target === 'flash') {
      this.onFlash(norm > 0.5);
      return;
    }

    const def = ALL_BY_KEY.get(target);
    if (!def || def.type === 'select') return;

    const val = +(def.min + norm * (def.max - def.min)).toFixed(2);
    if (Object.prototype.hasOwnProperty.call(State.params, target)) {
      State.params[target] = val;
    } else {
      State[target] = val;
    }
    this.onParamChange(target, val);
  }
}
