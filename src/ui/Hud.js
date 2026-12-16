import { State, PALETTES } from '../core/State.js';
import { PARAM_DEFS, FX_DEFS, PRESETS, QUICK_KEYS, ALL_BY_KEY } from '../config/settings.js';
import { TEXT_FONTS, TEXT_MOTIONS, TEXT_POSITIONS } from '../config/text.js';
import { MODELS, MODEL_LICENSE } from '../config/models.js';
import {
  applyPreset,
  resetSettings,
  saveSettings,
  saveSettingsSoon
} from '../core/Settings.js';

export class Hud {
  constructor({ capture, engine, outputSync, midi }) {
    this.capture = capture;
    this.engine = engine;
    this.outputSync = outputSync;
    this.midi = midi;
    this.hud = document.getElementById('hud');
    this.vjText = document.getElementById('vj-text');
    this.vjImage = document.getElementById('vj-image');
    this.strobe = document.getElementById('strobe-overlay');
    this.learnMode = false;
    this.flashOpacity = 0.6;
    this.meterLast = 0;
    this.meterValues = {};
    this.textColorLast = 0;
    this.textColorHex = '';
    this.textResizeTimer = null;
  }

  init() {
    if (State.isOutput) return;
    State.updateColors(0.016);
    this.renderHTML();
    this.bindEvents();
    this.makeDraggable(this.vjText, () => {
      State.textPosition = 'custom';
      this.captureTextXY();
      this.syncTextPresetButtons();
      saveSettingsSoon();
    });
    this.makeDraggable(this.vjImage);
    this.syncAll();
    this.refreshDevices();

    addEventListener('resize', () => {
      clearTimeout(this.textResizeTimer);
      this.textResizeTimer = setTimeout(() => {
        if (State.textPosition === 'custom') this.applyTextXY();
        else this.applyTextPosition(State.textPosition);
      }, 120);
    });
  }

  fmt(value) {
    return (+value).toFixed(2).replace(/\.?0+$/, '');
  }

  sliderHTML(def, kind) {
    const value = kind === 'param' ? State.params[def.key] : State[def.key];
    return `<div class="control-row" data-learn="${def.key}">
      <span>${def.label}: <b data-label="${def.key}">${this.fmt(value)}</b></span>
      <input type="range" data-kind="${kind}" data-key="${def.key}" min="${def.min}" max="${def.max}" step="${def.step}" value="${value}">
    </div>`;
  }

  selectHTML(def) {
    const options = def.options.map(option => {
      const selected = String(State[def.key]) === String(option.value) ? 'selected' : '';
      return `<option value="${option.value}" ${selected}>${option.label}</option>`;
    }).join('');
    return `<div class="control-row"><span>${def.label}:</span>
      <select data-kind="fx" data-key="${def.key}">${options}</select>
    </div>`;
  }

  renderHTML() {
    const palOptions = ['<option value="auto">Original por escena</option>']
      .concat(Object.keys(PALETTES).map(k => `<option value="${k}">${k[0].toUpperCase() + k.slice(1)}</option>`))
      .join('');

    const initialText = State.textContent || 'ACID OCEAN';

    const fontOptions = TEXT_FONTS
      .map(font => `<option value="${font.value}" ${font.value === State.textFont ? 'selected' : ''}>${font.label}</option>`)
      .join('');
    const motionButtons = TEXT_MOTIONS
      .map(motion => `<button data-text-motion="${motion.id}" class="${motion.id === State.textMotion ? 'active' : ''}" title="${motion.hint || ''}">${motion.label}</button>`)
      .join('');
    const positionButtons = TEXT_POSITIONS
      .map(position => `<button data-text-pos="${position.id}" class="${position.id === State.textPosition ? 'active' : ''}">${position.label}</button>`)
      .join('');

    const quickRows = QUICK_KEYS
      .map(key => {
        const def = ALL_BY_KEY.get(key);
        if (!def) return '';
        return this.sliderHTML(def, key in State.params ? 'param' : 'fx');
      })
      .join('');

    const audioRows = PARAM_DEFS.filter(d => d.group === 'audio')
      .map(d => this.sliderHTML(d, 'param')).join('');
    const motionRows = PARAM_DEFS.filter(d => d.group === 'motion')
      .map(d => this.sliderHTML(d, 'param')).join('');
    const colorRows = PARAM_DEFS.filter(d => d.group === 'color')
      .map(d => this.sliderHTML(d, 'param')).join('');

    const bloomDef = ALL_BY_KEY.get('bloomBase');
    const abDef = ALL_BY_KEY.get('abAmount');
    const qualityDef = ALL_BY_KEY.get('quality');
    const fpsDef = ALL_BY_KEY.get('fpsCap');

    this.hud.innerHTML = `
      <h2>PulseVJ v3 <span id="audio-status" style="font-size:.65rem;color:#667">DEMO 124 BPM</span><span id="fps-meter" style="font-size:.6rem;color:#7a85a8">-- FPS</span></h2>

      <div class="btn-grid">
        <button id="btn-audio-win" style="color:#00ffcc;border-color:#00aa88">💻 Audio Windows</button>
        <button id="btn-audio-mic">🎙️ Mic / Dispositivo</button>
        <button id="btn-audio-stop">⏹️ Detener audio</button>
      </div>
      <select id="dev-select"><option value="">Dispositivo por defecto</option></select>

      <div class="btn-grid">
        <button id="btn-out" style="color:#00ffcc;border-color:#00aa88">📺 Salida / proyector</button>
        <button id="btn-prev" style="display:none">👁️ Vista previa: OFF</button>
      </div>

      <div class="spectrum-bars">
        ${['sub', 'bass', 'lowMid', 'mid', 'highMid', 'air', 'tension'].map(k => `
          <div class="spec-col"><div class="spec-track"><div class="spec-fill" id="bar-${k}"></div></div><span class="spec-lbl">${k === 'tension' ? 'ten' : k.slice(0, 3)}</span></div>
        `).join('')}
      </div>

      <div class="tabs">
        <button class="tab-btn active" data-tab="tab-basic">Ajustes</button>
        <button class="tab-btn" data-tab="tab-scenes">Escenas</button>
        <button class="tab-btn" data-tab="tab-adv">Avanzado</button>
        <button class="tab-btn" data-tab="tab-text">Texto</button>
      </div>

      <div id="tab-basic" class="tab-content active">
        <div class="section-label">Presets rápidos</div>
        <div class="btn-grid preset-grid" id="preset-btns">
          ${Object.entries(PRESETS).map(([id, preset]) => `
            <button data-preset="${id}" class="${State.preset === id ? 'active' : ''}" title="${preset.hint || ''}">${preset.label}</button>
          `).join('')}
        </div>
        <div class="hint">Ajustan sensibilidad, velocidad, movimiento, golpe, turbulencia, tamaño, bloom y aberración. No cambian escena ni paleta.</div>
        ${quickRows}
        <div class="btn-grid">
          <button id="btn-save">💾 Guardar ajustes</button>
          <button id="btn-reset">♻️ Restablecer</button>
        </div>
      </div>

      <div id="tab-scenes" class="tab-content">
        <div class="btn-grid" id="scene-btns">
          ${this.engine.scenes.map((s, i) => `<button class="${i === State.curScene ? 'active' : ''}" data-scene="${i}" data-learn="scene:${i}">${i + 1}. ${s.name}</button>`).join('')}
        </div>
        <button id="btn-autosc">🎬 Auto escenas: ${State.autoScenes ? 'ON' : 'OFF'}</button>
        <div class="section-label">Modelos 3D · Escena 10</div>
        <div class="btn-grid" id="model-btns">
          ${MODELS.map((m, i) => `<button data-model="${i}" class="${State.modelIndex === i ? 'active' : ''}">${m.label}</button>`).join('')}
          <button data-model="-1" id="btn-model-custom" class="${State.modelIndex === -1 ? 'active' : ''}">Modelo propio</button>
        </div>
        <div class="control-row"><span>GLB propio:</span><input type="file" id="model-loader" accept=".glb,.gltf,model/gltf-binary,model/gltf+json" style="font-size:.75rem"></div>
        <div class="hint" id="model-status">${MODEL_LICENSE} · Cargá un .glb desde el HUD para usarlo en la escena 10.</div>
        <div class="shortcuts">[1-9,0] Cambiar de escena · [H] Ocultar HUD · [A] Auto · [ESPACIO] Flash · [F] Fullscreen</div>
      </div>

      <div id="tab-adv" class="tab-content">
        <details class="adv-group" open>
          <summary>Reactividad al audio</summary>
          ${audioRows}
        </details>
        <details class="adv-group">
          <summary>Movimiento</summary>
          ${motionRows}
        </details>
        <details class="adv-group">
          <summary>Color y AUTO</summary>
          <div class="control-row"><span>Paleta:</span><select id="pal-select">${palOptions}</select></div>
          ${colorRows}
          <div class="btn-grid">
            <button id="btn-auto">🤖 Modo AUTO: ${State.auto ? 'ON' : 'OFF'}</button>
            <button id="btn-autosc2">🎬 Auto escenas: ${State.autoScenes ? 'ON' : 'OFF'}</button>
          </div>
          <div class="hint">En AUTO, si sube la tensión de un buildup, el cambio dispara en el impacto del drop.</div>
        </details>
        <details class="adv-group">
          <summary>Efectos y rendimiento</summary>
          ${bloomDef ? this.sliderHTML(bloomDef, 'fx') : ''}
          ${abDef ? this.sliderHTML(abDef, 'fx') : ''}
          ${qualityDef ? this.selectHTML(qualityDef) : ''}
          ${fpsDef ? this.selectHTML(fpsDef) : ''}
          <div class="btn-grid">
            <button id="btn-flash" data-learn="flash">⚡ FLASH DROP</button>
            <button id="btn-inv">🔄 INVERTIR</button>
            <button id="btn-hide-txt">👁️ OCULTAR TEXTO</button>
            <button id="btn-pulse-txt">💥 REBOTE</button>
          </div>
        </details>
        <details class="adv-group">
          <summary>MIDI</summary>
          <div class="btn-grid">
            <button id="btn-midi">🎹 Conectar MIDI</button>
            <button id="btn-midi-learn">🎯 MIDI Learn: OFF</button>
          </div>
          <div id="midi-status" class="hint">CC 1-10 mapeados por defecto · Pads 36-45 escenas/flash</div>
        </details>
      </div>

      <div id="tab-text" class="tab-content">
        <div class="section-label">Movimiento del texto</div>
        <div class="btn-grid text-preset-grid" id="text-motion-btns">${motionButtons}</div>
        <div class="control-row">
          <span>Intensidad: <b id="v-txtmotion">${State.textMotionAmount}</b></span>
          <input type="range" id="text-motion-amount" min="0" max="2.5" step="0.1" value="${State.textMotionAmount}">
        </div>

        <div class="section-label">Posición</div>
        <div class="btn-grid text-preset-grid" id="text-pos-btns">${positionButtons}</div>
        <div class="hint">También podés arrastrar el texto a cualquier lugar de la pantalla.</div>

        <div class="control-row"><span>Texto:</span><input type="text" id="text-input" value="${initialText}"></div>
        <div class="control-row"><span>Fuente:</span>
          <select id="font-select">${fontOptions}</select>
        </div>
        <div class="control-row"><span>Color:</span>
          <select id="text-color-mode">
            <option value="auto" ${State.textColorMode === 'auto' ? 'selected' : ''}>Automático (paleta de escena)</option>
            <option value="manual" ${State.textColorMode === 'manual' ? 'selected' : ''}>Manual</option>
          </select>
        </div>
        <div class="control-row" id="text-color-row" style="${State.textColorMode === 'auto' ? 'display:none' : ''}">
          <span>Color manual:</span>
          <input type="color" id="text-color" value="${State.textColor}" style="width:100%;height:26px;background:transparent;border:none;cursor:pointer">
        </div>
        <div class="control-row"><span>Tamaño: <b id="v-txtsize">${State.textSize}</b></span><input type="range" id="text-size" min="1.5" max="10" step="0.2" value="${State.textSize}"></div>
        <div class="control-row"><span>Logo (PNG):</span><input type="file" id="image-loader" accept="image/*" style="font-size:.75rem"></div>
        <button id="btn-rm-img">🗑️ Borrar logo</button>
      </div>
    `;
  }

  bindEvents() {
    this.hud.querySelectorAll('.tab-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        this.hud.querySelectorAll('.tab-btn, .tab-content').forEach(el => el.classList.remove('active'));
        btn.classList.add('active');
        document.getElementById(btn.dataset.tab).classList.add('active');
      });
    });

    // MIDI Learn al tocar cualquier control con data-learn.
    this.hud.querySelectorAll('[data-learn]').forEach(el => {
      el.addEventListener('pointerdown', () => {
        if (this.learnMode) this.midi.armLearn(el.dataset.learn);
      });
    });

    this.hud.querySelectorAll('#scene-btns button').forEach(btn => {
      btn.addEventListener('click', () => this.selectScene(+btn.dataset.scene));
    });

    this.hud.querySelectorAll('[data-model]').forEach(btn => {
      btn.addEventListener('click', () => {
        const idx = +btn.dataset.model;
        if (idx === -1 && !State.customModel) {
          document.getElementById('model-loader')?.click();
          return;
        }
        State.modelIndex = idx;
        this.syncModelButtons();
        saveSettingsSoon();
      });
    });

    document.getElementById('model-loader').addEventListener('change', e => {
      const file = e.target.files[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = () => {
        State.customModel = reader.result;
        State.customModelName = file.name;
        State.modelIndex = -1;
        State.modelVersion++;
        const fleet = this.engine.scenes.find(s => typeof s.setCustomModel === 'function');
        fleet?.setCustomModel(State.customModel, file.name);
        this.syncModelButtons();
        const status = document.getElementById('model-status');
        if (status) status.innerText = `Modelo cargado: ${file.name} · se ve en la escena 10.`;
      };
      reader.onerror = () => {
        const status = document.getElementById('model-status');
        if (status) status.innerText = 'No se pudo leer el archivo.';
      };
      reader.readAsArrayBuffer(file);
    });

    // Un solo listener para sliders rápidos y avanzados.
    this.hud.querySelectorAll('input[data-kind]').forEach(el => {
      el.addEventListener('input', () => {
        const key = el.dataset.key;
        const value = +el.value;
        if (el.dataset.kind === 'param') State.params[key] = value;
        else State[key] = value;
        // El mismo parámetro puede estar en Ajustes y en Avanzado: sincronizamos ambos.
        this.hud.querySelectorAll(`input[data-key="${key}"]`).forEach(input => {
          if (input !== el) input.value = value;
        });
        this.markCustom();
        this.setLabel(key, value);
        saveSettingsSoon();
      });
    });

    this.hud.querySelectorAll('select[data-kind="fx"]').forEach(el => {
      el.addEventListener('change', () => {
        const key = el.dataset.key;
        State[key] = +el.value;
        if (key === 'quality') this.engine.applyQuality();
        this.markCustom();
        saveSettingsSoon();
      });
    });

    this.hud.querySelectorAll('[data-preset]').forEach(btn => {
      btn.addEventListener('click', () => this.selectPreset(btn.dataset.preset));
    });

    this.hud.querySelectorAll('[data-text-motion]').forEach(btn => {
      btn.addEventListener('click', () => {
        State.textMotion = btn.dataset.textMotion;
        this.syncTextPresetButtons();
        saveSettingsSoon();
      });
    });

    this.hud.querySelectorAll('[data-text-pos]').forEach(btn => {
      btn.addEventListener('click', () => this.applyTextPosition(btn.dataset.textPos, true));
    });

    document.getElementById('btn-save').addEventListener('click', e => {
      saveSettings();
      const btn = e.currentTarget;
      btn.innerText = '💾 Guardado';
      setTimeout(() => (btn.innerText = '💾 Guardar ajustes'), 1200);
    });

    document.getElementById('btn-reset').addEventListener('click', () => {
      resetSettings();
      this.engine.applyQuality();
      this.syncAll();
    });

    document.getElementById('btn-audio-win').addEventListener('click', async () => {
      try {
        await this.capture.captureSystem();
        document.getElementById('btn-audio-win').innerText = '🔊 Windows conectado';
      } catch (e) { alert(e.message || e); }
    });

    document.getElementById('btn-audio-mic').addEventListener('click', async () => {
      try {
        const id = document.getElementById('dev-select').value;
        await this.capture.captureInput(id);
        document.getElementById('btn-audio-mic').innerText = '🎙️ Conectado';
        await this.refreshDevices();
        document.getElementById('dev-select').value = id;
      } catch (e) { alert(e.message || e); }
    });

    document.getElementById('btn-audio-stop').addEventListener('click', () => {
      this.capture.stop();
      document.getElementById('btn-audio-win').innerText = '💻 Audio Windows';
      document.getElementById('btn-audio-mic').innerText = '🎙️ Mic / Dispositivo';
    });

    document.getElementById('btn-out').addEventListener('click', () => {
      this.outputSync.openOutput(() => {
        document.getElementById('btn-out').innerText = '📺 Salida abierta (enfocar)';
        document.getElementById('btn-prev').style.display = '';
      });
    });

    document.getElementById('btn-prev').addEventListener('click', () => {
      State.showPreview = !State.showPreview;
      document.getElementById('btn-prev').innerText = '👁️ Vista previa: ' + (State.showPreview ? 'ON' : 'OFF');
      document.getElementById('canvas-container').style.visibility = State.showPreview ? 'visible' : 'hidden';
    });

    document.getElementById('btn-midi').addEventListener('click', () => {
      this.midi.connect().catch(e => alert(e.message || e));
    });

    document.getElementById('btn-midi-learn').addEventListener('click', e => {
      this.learnMode = !this.learnMode;
      e.target.innerText = '🎯 MIDI Learn: ' + (this.learnMode ? 'ON (tocá un control)' : 'OFF');
      e.target.classList.toggle('active', this.learnMode);
    });

    const strobe = this.strobe;
    const flashBtn = document.getElementById('btn-flash');
    const flashOn = () => (strobe.style.opacity = this.flashOpacity);
    const flashOff = () => (strobe.style.opacity = 0);
    flashBtn.addEventListener('pointerdown', flashOn);
    flashBtn.addEventListener('pointerup', flashOff);
    flashBtn.addEventListener('pointercancel', flashOff);
    flashBtn.addEventListener('pointerleave', flashOff);

    document.getElementById('btn-inv').addEventListener('click', () => {
      State.inverted = !State.inverted;
      document.body.style.filter = State.inverted ? 'invert(1)' : 'none';
    });
    document.getElementById('btn-hide-txt').addEventListener('click', () => {
      this.vjText.style.display = this.vjText.style.display === 'none' ? 'inline-block' : 'none';
    });
    document.getElementById('btn-pulse-txt').addEventListener('click', e => {
      State.textPulse = !State.textPulse;
      e.currentTarget.classList.toggle('active', State.textPulse);
      if (!State.textPulse) this.vjText.style.transform = this.vjImage.style.transform = 'scale(1)';
      saveSettingsSoon();
    });

    document.getElementById('text-input').addEventListener('input', e => {
      State.textContent = e.target.value.toUpperCase();
      this.vjText.innerText = State.textContent;
      if (State.textPosition !== 'custom') this.applyTextPosition(State.textPosition);
      saveSettingsSoon();
    });
    document.getElementById('font-select').addEventListener('change', e => {
      State.textFont = e.target.value;
      this.vjText.style.fontFamily = State.textFont;
      if (State.textPosition !== 'custom') this.applyTextPosition(State.textPosition);
      saveSettingsSoon();
    });
    document.getElementById('text-color-mode').addEventListener('change', e => {
      State.textColorMode = e.target.value;
      this.updateColorModeUI();
      this.textColorHex = '';
      this.textColorLast = 0;
      this.updateTextColor(null);
      saveSettingsSoon();
    });
    document.getElementById('text-color').addEventListener('input', e => {
      State.textColor = e.target.value;
      State.textColorMode = 'manual';
      document.getElementById('text-color-mode').value = 'manual';
      this.updateColorModeUI();
      this.vjText.style.color = State.textColor;
      saveSettingsSoon();
    });
    document.getElementById('text-size').addEventListener('input', e => {
      State.textSize = +e.target.value;
      this.vjText.style.fontSize = State.textSize + 'rem';
      document.getElementById('v-txtsize').innerText = e.target.value;
      if (State.textPosition !== 'custom') this.applyTextPosition(State.textPosition);
      saveSettingsSoon();
    });
    document.getElementById('text-motion-amount').addEventListener('input', e => {
      State.textMotionAmount = +e.target.value;
      document.getElementById('v-txtmotion').innerText = e.target.value;
      saveSettingsSoon();
    });
    document.getElementById('image-loader').addEventListener('change', e => {
      const f = e.target.files[0];
      if (!f) return;
      const r = new FileReader();
      r.onload = ev => { this.vjImage.src = ev.target.result; this.vjImage.style.display = 'block'; };
      r.readAsDataURL(f);
    });
    document.getElementById('btn-rm-img').addEventListener('click', () => {
      this.vjImage.removeAttribute('src');
      this.vjImage.style.display = 'none';
    });

    document.getElementById('pal-select').addEventListener('change', e => {
      State.paletteMode = e.target.value;
      State.autoPalette = null;
      if (State.paletteMode !== 'auto') State.setPalette(State.paletteMode);
      else this.engine.setScene(State.curScene);
      saveSettingsSoon();
    });

    document.getElementById('btn-auto').addEventListener('click', () => this.toggleAuto());
    document.getElementById('btn-autosc').addEventListener('click', () => this.toggleAutoScenes());
    document.getElementById('btn-autosc2').addEventListener('click', () => this.toggleAutoScenes());

    addEventListener('keydown', e => {
      if (e.target.tagName === 'INPUT' || e.target.tagName === 'SELECT') return;
      if (e.repeat) return;
      if (e.key.toLowerCase() === 'h') this.hud.classList.toggle('hidden');
      if (e.key.toLowerCase() === 'a') this.toggleAuto();
      if (e.code === 'Space') { e.preventDefault(); strobe.style.opacity = this.flashOpacity; }
      if (e.key.toLowerCase() === 'f') {
        document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen();
      }
      const n = e.key === '0' ? 9 : +e.key - 1;
      if (n >= 0 && n < this.engine.scenes.length) this.selectScene(n);
    });
    addEventListener('keyup', e => { if (e.code === 'Space') strobe.style.opacity = 0; });
  }

  selectPreset(id) {
    if (!applyPreset(id)) return;
    State.auto = false;
    State.autoPalette = null;
    if (State.paletteMode === 'auto') this.engine.setScene(State.curScene);
    this.engine.applyQuality();
    this.syncAll();
  }

  toggleAuto() {
    State.auto = !State.auto;
    if (State.auto) {
      this.markCustom();
    } else {
      State.autoPalette = null;
      if (State.paletteMode === 'auto') this.engine.setScene(State.curScene);
      else State.setPalette(State.paletteMode);
    }
    this.syncAutoButtons();
    saveSettingsSoon();
  }

  toggleAutoScenes() {
    State.autoScenes = !State.autoScenes;
    this.syncAutoButtons();
    saveSettingsSoon();
  }

  selectScene(idx) {
    if (!Number.isInteger(idx) || idx < 0 || idx >= this.engine.scenes.length) return;
    this.engine.setScene(idx);
    this.hud.querySelectorAll('#scene-btns button').forEach((b, i) => b.classList.toggle('active', i === idx));
  }

  syncAll() {
    this.syncSliders();
    this.syncPresetButtons();
    this.syncFxControls();
    this.syncPaletteSelect();
    this.syncTextControls();
    this.applyTextVisuals();
    this.syncAutoButtons();
    this.syncModelButtons();
  }

  syncModelButtons() {
    this.hud.querySelectorAll('[data-model]').forEach(btn => {
      btn.classList.toggle('active', +btn.dataset.model === State.modelIndex);
    });
    const customBtn = document.getElementById('btn-model-custom');
    if (customBtn) {
      customBtn.innerText = State.customModelName
        ? `Modelo propio: ${State.customModelName.slice(0, 18)}`
        : 'Modelo propio';
    }
  }

  syncPaletteSelect() {
    const sel = document.getElementById('pal-select');
    if (sel) sel.value = State.paletteMode;
  }

  syncSliders() {
    if (State.isOutput) return;
    this.hud.querySelectorAll('input[data-kind="param"]').forEach(el => {
      const key = el.dataset.key;
      el.value = State.params[key];
      this.setLabel(key, State.params[key]);
    });
    this.hud.querySelectorAll('input[data-kind="fx"]').forEach(el => {
      const key = el.dataset.key;
      el.value = State[key];
      this.setLabel(key, State[key]);
    });
  }

  syncFxControls() {
    this.hud.querySelectorAll('select[data-kind="fx"]').forEach(el => {
      el.value = String(State[el.dataset.key]);
    });
  }

  syncPresetButtons() {
    this.hud.querySelectorAll('[data-preset]').forEach(btn => {
      btn.classList.toggle('active', btn.dataset.preset === State.preset);
    });
  }

  syncTextPresetButtons() {
    this.hud.querySelectorAll('[data-text-motion]').forEach(btn => {
      btn.classList.toggle('active', btn.dataset.textMotion === State.textMotion);
    });
    this.hud.querySelectorAll('[data-text-pos]').forEach(btn => {
      btn.classList.toggle('active', btn.dataset.textPos === State.textPosition);
    });
  }

  syncTextControls() {
    const textInput = document.getElementById('text-input');
    if (textInput) textInput.value = State.textContent;

    const fontSelect = document.getElementById('font-select');
    if (fontSelect) fontSelect.value = State.textFont;

    const colorMode = document.getElementById('text-color-mode');
    if (colorMode) colorMode.value = State.textColorMode;

    const colorInput = document.getElementById('text-color');
    if (colorInput) colorInput.value = State.textColor;

    const size = document.getElementById('text-size');
    if (size) size.value = State.textSize;
    const sizeLabel = document.getElementById('v-txtsize');
    if (sizeLabel) sizeLabel.innerText = this.fmt(State.textSize);

    const motionAmount = document.getElementById('text-motion-amount');
    if (motionAmount) motionAmount.value = State.textMotionAmount;
    const motionLabel = document.getElementById('v-txtmotion');
    if (motionLabel) motionLabel.innerText = this.fmt(State.textMotionAmount);

    const pulseBtn = document.getElementById('btn-pulse-txt');
    if (pulseBtn) pulseBtn.classList.toggle('active', State.textPulse);

    this.updateColorModeUI();
    this.syncTextPresetButtons();
  }

  updateColorModeUI() {
    const row = document.getElementById('text-color-row');
    if (row) row.style.display = State.textColorMode === 'auto' ? 'none' : '';
  }

  applyTextVisuals() {
    this.vjText.innerText = State.textContent;
    this.vjText.style.fontFamily = State.textFont;
    this.vjText.style.fontSize = State.textSize + 'rem';
    this.textColorHex = '';
    this.textColorLast = 0;
    this.updateTextColor(null);
    if (State.textPosition === 'custom') this.applyTextXY();
    else this.applyTextPosition(State.textPosition);
  }

  autoTextColor(kick = 0) {
    const c = State.colors[2].clone()
      .lerp(State.colors[3], 0.32 + Math.min(0.3, kick * 0.25))
      .lerp(State.colors[1], 0.1);
    return '#' + c.getHexString();
  }

  updateTextColor(analyzer) {
    if (State.textColorMode === 'manual') {
      if (this.textColorHex !== State.textColor) {
        this.textColorHex = State.textColor;
        this.vjText.style.color = State.textColor;
      }
      return;
    }

    const now = performance.now();
    if (now - this.textColorLast < 80) return;
    this.textColorLast = now;

    const hex = this.autoTextColor(analyzer?.kick || 0);
    if (hex !== this.textColorHex) {
      this.textColorHex = hex;
      this.vjText.style.color = hex;
    }
  }

  setTextXY(left, top) {
    this.vjText.style.left = left + 'px';
    this.vjText.style.top = top + 'px';
    State.textX = left / innerWidth;
    State.textY = top / innerHeight;
  }

  captureTextXY() {
    const left = parseFloat(this.vjText.style.left);
    const top = parseFloat(this.vjText.style.top);
    if (Number.isFinite(left)) State.textX = left / innerWidth;
    if (Number.isFinite(top)) State.textY = top / innerHeight;
  }

  applyTextXY() {
    if (!Number.isFinite(State.textX) || !Number.isFinite(State.textY)) return;
    const w = this.vjText.offsetWidth || 120;
    const h = this.vjText.offsetHeight || 40;
    const left = Math.max(8, Math.min(innerWidth - w - 8, State.textX * innerWidth));
    const top = Math.max(8, Math.min(innerHeight - h - 8, State.textY * innerHeight));
    this.vjText.style.left = left + 'px';
    this.vjText.style.top = top + 'px';
  }

  applyTextPosition(id, save = false) {
    const position = TEXT_POSITIONS.find(p => p.id === id);
    if (!position) return;

    const w = this.vjText.offsetWidth || 120;
    const h = this.vjText.offsetHeight || 40;
    const left = Math.max(8, Math.min(innerWidth - w - 8, position.x * innerWidth - w / 2));
    const top = Math.max(8, Math.min(innerHeight - h - 8, position.y * innerHeight - h / 2));

    this.setTextXY(left, top);
    State.textPosition = id;
    this.syncTextPresetButtons();
    if (save) saveSettingsSoon();
  }

  syncAutoButtons() {
    const autoBtn = document.getElementById('btn-auto');
    if (autoBtn) {
      autoBtn.innerText = '🤖 Modo AUTO: ' + (State.auto ? 'ON' : 'OFF');
      autoBtn.classList.toggle('active', State.auto);
    }
    for (const id of ['btn-autosc', 'btn-autosc2']) {
      const btn = document.getElementById(id);
      if (btn) {
        btn.innerText = '🎬 Auto escenas: ' + (State.autoScenes ? 'ON' : 'OFF');
        btn.classList.toggle('active', State.autoScenes);
      }
    }
  }

  markCustom() {
    if (State.preset === 'custom') return;
    State.preset = 'custom';
    this.syncPresetButtons();
  }

  setLabel(key, value) {
    this.hud.querySelectorAll(`[data-label="${key}"]`).forEach(el => {
      el.innerText = this.fmt(value);
    });
  }

  syncSingleParam(key, value) {
    this.hud.querySelectorAll(`input[data-key="${key}"]`).forEach(el => {
      el.value = value;
    });
    this.setLabel(key, value);
    this.markCustom();
    saveSettingsSoon();
  }

  async refreshDevices() {
    try {
      const devs = await this.capture.getInputDevices();
      const sel = document.getElementById('dev-select');
      if (!sel) return;
      const current = sel.value;
      sel.innerHTML = '<option value="">Dispositivo por defecto</option>' +
        devs.map((d, i) => `<option value="${d.deviceId}">${d.label || 'Entrada ' + (i + 1)}</option>`).join('');
      sel.value = current;
    } catch {
      // Sin permiso todavía: se completa cuando el usuario conecta el micrófono.
    }
  }

  updateMeters(analyzer) {
    if (State.isOutput) return;
    const now = performance.now();
    if (now - this.meterLast < 33) return;
    this.meterLast = now;

    const values = {
      sub: analyzer.bands.sub,
      bass: analyzer.bands.bass,
      lowMid: analyzer.bands.lowMid,
      mid: analyzer.bands.mid,
      highMid: analyzer.bands.highMid,
      air: analyzer.bands.air,
      tension: analyzer.tension
    };
    for (const k in values) {
      const v = Math.max(0.04, Math.min(1, values[k]));
      if (Math.abs(v - (this.meterValues[k] || 0)) < 0.005) continue;
      this.meterValues[k] = v;
      const el = document.getElementById('bar-' + k);
      if (el) el.style.transform = `scaleY(${v})`;
    }
  }

  makeDraggable(el, onEnd) {
    let drag = false, sx = 0, sy = 0, il = 0, it = 0;
    el.addEventListener('pointerdown', e => {
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      drag = true;
      sx = e.clientX;
      sy = e.clientY;
      const r = el.getBoundingClientRect();
      il = r.left;
      it = r.top;
      el.setPointerCapture?.(e.pointerId);
      e.preventDefault();
      e.stopPropagation();
    });
    el.addEventListener('pointermove', e => {
      if (!drag) return;
      const w = el.offsetWidth;
      const h = el.offsetHeight;
      const nx = Math.max(-w * 0.8, Math.min(innerWidth - w * 0.2, il + e.clientX - sx));
      const ny = Math.max(-h * 0.8, Math.min(innerHeight - h * 0.2, it + e.clientY - sy));
      el.style.left = nx + 'px';
      el.style.top = ny + 'px';
    });
    const end = e => {
      if (!drag) return;
      drag = false;
      try {
        el.releasePointerCapture?.(e.pointerId);
      } catch {
        // El puntero ya podía estar liberado.
      }
      onEnd?.();
    };
    el.addEventListener('pointerup', end);
    el.addEventListener('pointercancel', end);
  }
}
