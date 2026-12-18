import { Looks, captureLook, factoryLooks, slots } from '../core/Looks.js';
import { State, PALETTES } from '../core/State.js';
import { saveSettings, saveSettingsSoon } from '../core/Settings.js';
import { MACROS, macros } from '../config/performance.js';

const actions = [['impact', 'Impacto', 'I'], ['frozen', 'Congelar', 'G'], ['burst', 'Explosión', 'R']];
const byId = id => document.getElementById(id);
const button = i => `<button data-look="${i}" data-learn="look:${i}"></button>`;

export function looksHTML(options) {
  return `<div id="tab-looks" class="tab-content">
    <div class="section-label">En vivo <span>3.3</span></div>
    <div class="live-pads">${actions.map(([key, label, shortcut]) =>
      `<button data-live="${key}" data-learn="live:${key}">${label} <kbd>${shortcut}</kbd></button>`).join('')}</div>
    <div class="section-label">Looks <span id="look-scene"></span></div>
    <div class="live-pads">${[0, 1, 2].map(button).join('')}</div>
    <label class="look-duration">Duración A/B y looks<select id="look-duration">${options}</select></label>
    <div class="section-label">Macros <button id="macro-reset">A cero</button></div>
    <div class="btn-grid">${MACROS.map(d =>
      `<label class="control-row" title="${d.hint} · CC ${d.cc}">
        <span>${d.label}<b id="macro-${d.key}"></b></span>
        <input type="range" min="0" max="100" data-macro="${d.key}" data-learn="macro.${d.key}" aria-label="${d.label}">
      </label>`).join('')}</div>
    <details class="adv-group"><summary>Respuesta musical y ensayo</summary>
      <div id="manual-music">
      <button id="btn-follow">Seguir música</button>
      <label class="control-row"><span>Respuesta de las macros<b id="music-value"></b></span>
        <input id="music-amount" type="range" min="0" max="100" aria-label="Respuesta de las macros"></label>
      </div>
      <div class="hint">En Manual podés sumar acentos de sección. En Asistido y Autónomo usá Reactividad musical del perfil.</div>
      <button id="section-demo">Ensayar ciclo de 8 compases</button>
    </details>
    <div class="section-label">Mis looks <span>Por escena</span></div>
    <div class="btn-grid">${slots.map(n => button(n+2)).join('')}</div>
    <div class="look-save">
      <select aria-label="Espacio de destino" id="look-slot">${slots.map(n => `<option>${n}</option>`).join('')}</select>
      <input id="look-name" type="text" maxlength="24" placeholder="Nombre del look" aria-label="Nombre del look">
      <button id="look-save">Guardar</button>
    </div>
    <div class="hint" id="look-status" role="status"></div>
    <div class="hint">Un look toma prioridad por 30 s. La paleta elegida queda fija hasta volver a Original por escena o restaurar autonomía.</div>
  </div>`;
}

export class LookPanel {
  constructor(hud) {
    this.hud = hud;
    this.looks = new Looks();
    const root = byId('tab-looks');
    this.buttons = [...root.querySelectorAll('[data-look]')];
    this.pads = [...root.querySelectorAll('[data-live]')];
    this.sliders = [...root.querySelectorAll('[data-macro]')];
    byId('look-duration').onchange = e => {
      State.transition = e.target.value;
      byId('transition-select').value = State.transition;
      saveSettingsSoon();
    };
    for (const pad of this.pads) pad.onclick = () => this.trigger(pad.dataset.live);
    this.buttons.forEach((b, i) => { b.onclick = () => this.launch(i); });
    for (const input of this.sliders) input.oninput = () => {
      hud.director.touch('macro.'+input.dataset.macro);
      State.macros[input.dataset.macro] = +input.value / 100;
      this.edited();
    };
    byId('macro-reset').onclick = () => {
      for (const m of MACROS) hud.director.touch('macro.'+m.key);
      State.macros = macros();
      this.edited();
    };
    byId('look-save').onclick = () => this.save();
  }

  refresh() {
    this.scene = State.curScene;
    byId('look-duration').value = State.transition;
    byId('look-status').textContent = '';
    byId('look-name').value = '';
    byId('look-scene').textContent = this.hud.engine.scenes[this.scene].name.replace(/ GPU$/, '');
    this.items = [...factoryLooks(this.scene), ...slots.map(n => State.looks[`${this.scene}:${n}`])];
    this.buttons.forEach((b, i) => {
      const item = this.items[i];
      b.disabled = !item;
      b.textContent = i < 3 ? item.name : `${i-2} · ${item?.name ?? 'Vacío'}`;
      b.style.setProperty('--swatch', item ? `linear-gradient(105deg,${PALETTES[item.palette].join(',')})` : 'none');
    });
    this.syncMacros();
    this.syncPads();
  }

  save() {
    const slot = byId('look-slot').value;
    const id = `${State.curScene}:${slot}`;
    const old = State.looks[id];
    if (old && !confirm(`¿Reemplazar «${old.name}» en el espacio ${slot}?`)) return;
    const item = captureLook(byId('look-name').value.trim() || `Look ${slot}`);
    State.looks[id] = item;
    this.refresh();
    byId('look-status').textContent = saveSettings() ? `Guardado: ${item.name}` : 'Sólo en memoria. Exportá el proyecto para conservarlo.';
  }

  launch(i) {
    if (this.scene !== State.curScene) this.refresh();
    const item = this.items[i];
    if (!item) return;
    this.hud.modulators.restore(State);
    this.hud.director.touch('look',30);
    this.hud.director.memory.record({look:item.name},this.hud.director.now);
    this.looks.start(item,true);
    this.hud.syncGenerator();
    this.hud.syncSceneButtons();
    this.hud.syncAutoButtons();
    this.hud.syncPresetButtons();
    this.hud.syncPaletteSelect();
    byId('look-status').textContent = `Último look: ${item.name}`;
    this.syncValues();
  }

  syncValues() {
    this.syncMacros();
    this.hud.syncSliders();
    this.hud.syncFxRackUI();
    if (this.scene === 12) this.hud.syncRelief();
    if (!this.looks.fade) saveSettingsSoon();
  }

  syncMacros() {
    for (const input of this.sliders) {
      const key = input.dataset.macro;
      input.value = Math.round(State.macros[key] * 100);
      byId(`macro-${key}`).textContent = input.value + '%';
    }
  }

  edited() {
    this.cancel();
    this.syncMacros();
    saveSettingsSoon();
  }

  cancel() {
    if (!this.looks.fade) return;
    State.setPalette(this.looks.fade.to.palette);
    this.looks.fade = null;
    saveSettingsSoon();
  }

  trigger(key) {
    if (key === 'frozen') State.live.frozen = !State.live.frozen;
    else if (key === 'impact' || key === 'burst') State.live[key] = 1;
    this.syncPads();
  }

  syncPads() {
    for (const pad of this.pads) {
      const key = pad.dataset.live;
      const active = !!State.live[key];
      pad.classList.toggle('active', active);
      if (key === 'frozen') pad.setAttribute('aria-pressed', String(active));
    }
    document.querySelector('[data-tab="tab-looks"]').classList.toggle('frozen', State.live.frozen);
  }

  tick(dt) {
    const fading = this.looks.fade;
    const { impact, burst } = State.live;
    this.looks.update(dt);
    if ((impact && !State.live.impact) || (burst && !State.live.burst)) this.syncPads();
    if (fading && (!this.looks.fade || performance.now() - (this.lastSync || 0) > 80)) {
      this.lastSync = performance.now();
      this.syncValues();
    }
  }
}
