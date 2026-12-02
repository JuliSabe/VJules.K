import { State } from '../core/State.js';

const DEFAULT_MAP = {
  cc: {
    1: 'sensitivity',
    2: 'speed',
    3: 'punch',
    4: 'turb',
    5: 'psize',
    6: 'hue',
    7: 'bloom',
    8: 'ab'
  },
  note: {
    36: 'scene:0',
    37: 'scene:1',
    38: 'scene:2',
    39: 'scene:3',
    40: 'scene:4',
    41: 'scene:5',
    42: 'scene:6',
    43: 'flash'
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
    try {
      const saved = JSON.parse(localStorage.getItem('pulsevj_midi_map'));
      return saved || structuredClone(DEFAULT_MAP);
    } catch {
      return structuredClone(DEFAULT_MAP);
    }
  }

  saveMap() {
    localStorage.setItem('pulsevj_midi_map', JSON.stringify(this.map));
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

    // Control Change (perillas y faders)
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

    // Note On (pads / botones)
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
      if (action.startsWith('scene:')) this.onSceneChange(+action.split(':')[1]);
      if (action === 'flash') this.onFlash(true);
    }

    // Note Off
    if (cmd === 0x80 || (cmd === 0x90 && data2 === 0)) {
      const action = this.map.note[data1];
      if (action === 'flash') this.onFlash(false);
    }
  }

  applyCC(target, norm) {
    if (target === 'bloom') {
      State.bloomBase = +(norm * 3).toFixed(2);
      this.onParamChange('bloom', State.bloomBase);
      return;
    }
    if (target === 'ab') {
      State.abAmount = +(norm * 3).toFixed(2);
      this.onParamChange('ab', State.abAmount);
      return;
    }
    const ranges = {
      sensitivity: [0.5, 3],
      speed: [0.1, 3],
      punch: [0, 3],
      turb: [0, 3],
      psize: [0.3, 2.5],
      hue: [0, 360],
      sat: [0, 1.5],
      zoom: [0, 2],
      shake: [0, 2]
    };
    const r = ranges[target];
    if (!r) return;
    const val = +(r[0] + norm * (r[1] - r[0])).toFixed(2);
    State.params[target] = val;
    this.onParamChange(target, val);
  }
}