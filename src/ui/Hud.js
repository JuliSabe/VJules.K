import { State, PALETTES } from '../core/State.js';

export class Hud {
  constructor({ capture, engine, outputSync, midi }) {
    this.capture = capture;
    this.engine = engine;
    this.outputSync = outputSync;
    this.midi = midi;
    this.hud = document.getElementById('hud');
    this.vjText = document.getElementById('vj-text');
    this.vjImage = document.getElementById('vj-image');
    this.learnMode = false;
  }

  init() {
    if (State.isOutput) return;
    this.renderHTML();
    this.bindEvents();
    this.makeDraggable(this.vjText);
    this.makeDraggable(this.vjImage);
  }

  renderHTML() {
    const palOptions = ['<option value="auto">Original por escena</option>']
      .concat(Object.keys(PALETTES).map(k => `<option value="${k}">${k[0].toUpperCase() + k.slice(1)}</option>`))
      .join('');

    this.hud.innerHTML = `
      <h2>PulseVJ v3 <span id="audio-status" style="font-size:.65rem;color:#667">DEMO 124 BPM</span></h2>
      <div class="btn-grid">
        <button id="btn-audio-win" style="color:#00ffcc;border-color:#00aa88">💻 Audio Windows</button>
        <button id="btn-audio-mic">🎙️ Mic / Dispositivo</button>
      </div>
      <select id="dev-select"><option value="">Dispositivo por defecto</option></select>

      <div class="spectrum-bars">
        ${['sub', 'bass', 'lowMid', 'mid', 'highMid', 'air', 'tension'].map(k => `
          <div class="spec-col"><div class="spec-fill" id="bar-${k}"></div><span class="spec-lbl">${k === 'tension' ? 'ten' : k.slice(0, 3)}</span></div>
        `).join('')}
      </div>

      <div class="tabs">
        <button class="tab-btn active" data-tab="tab-scenes">Escenas</button>
        <button class="tab-btn" data-tab="tab-react">Física/Audio</button>
        <button class="tab-btn" data-tab="tab-fx">FX/MIDI</button>
        <button class="tab-btn" data-tab="tab-text">Texto</button>
        <button class="tab-btn" data-tab="tab-color">Color/Auto</button>
      </div>

      <div id="tab-scenes" class="tab-content active">
        <div class="btn-grid" id="scene-btns">
          ${this.engine.scenes.map((s, i) => `<button class="${i === 5 ? 'active' : ''}" data-scene="${i}" data-learn="scene:${i}">${i + 1}. ${s.name}</button>`).join('')}
        </div>
        ${this.sliderHTML('sensitivity', 'Sensibilidad', 0.5, 3, 0.05)}
        ${this.sliderHTML('speed', 'Velocidad global', 0.1, 3, 0.1)}
      </div>

      <div id="tab-react" class="tab-content">
        ${this.sliderHTML('attack', 'Ataque envolvente', 0.1, 1, 0.05)}
        ${this.sliderHTML('release', 'Caída envolvente', 0.03, 0.6, 0.01)}
        ${this.sliderHTML('punch', 'Fuerza resorte golpe', 0, 3, 0.1)}
        ${this.sliderHTML('kthr', 'Umbral de golpe', 0.02, 0.3, 0.01)}
        ${this.sliderHTML('decay', 'Decaimiento golpe', 3, 16, 0.5)}
        ${this.sliderHTML('zoom', 'Resorte Zoom', 0, 2, 0.1)}
        ${this.sliderHTML('shake', 'Inercia cámara', 0, 2, 0.1)}
        ${this.sliderHTML('psize', 'Tamaño partículas', 0.3, 2.5, 0.1)}
        ${this.sliderHTML('turb', 'Turbulencia Curl Noise', 0, 3, 0.1)}
      </div>

      <div id="tab-fx" class="tab-content">
        <button id="btn-out" style="color:#00ffcc;border-color:#00aa88">📺 Abrir ventana de salida (proyector)</button>
        <button id="btn-prev" style="display:none">👁️ Vista previa aquí: OFF</button>
        <div class="btn-grid">
          <button id="btn-midi">🎹 Conectar MIDI</button>
          <button id="btn-midi-learn">🎯 MIDI Learn: OFF</button>
        </div>
        <div id="midi-status" style="font-size:.66rem;color:#7a85a8">CC 1-8 mapeados por defecto · Pads 36-43 escenas/flash</div>
        <div class="control-row"><span>Resolución de render:</span>
          <select id="qual-select">
            <option value="1">100% (máxima)</option>
            <option value="0.75">75%</option>
            <option value="0.5">50%</option>
          </select>
        </div>
        <div class="control-row"><span>Límite FPS:</span>
          <select id="fps-select">
            <option value="0">Sin límite</option>
            <option value="60" selected>60 FPS</option>
            <option value="30">30 FPS</option>
          </select>
        </div>
        <div class="control-row" data-learn="bloom"><span>Bloom base: <b id="v-bloom">0.45</b></span><input type="range" id="s-bloom" min="0" max="2" step="0.05" value="0.45"></div>
        <div class="control-row" data-learn="ab"><span>Aberración cromática: <b id="v-ab">0.65</b></span><input type="range" id="s-ab" min="0" max="2" step="0.05" value="65"></div>
        <div class="btn-grid">
          <button id="btn-flash" data-learn="flash">⚡ FLASH DROP</button>
          <button id="btn-inv">🔄 INVERTIR</button>
          <button id="btn-hide-txt">👁️ OCULTAR TEXTO</button>
          <button id="btn-pulse-txt">💥 REBOTE (ON/OFF)</button>
        </div>
      </div>

      <div id="tab-text" class="tab-content">
        <div class="control-row"><span>Texto:</span><input type="text" id="text-input" value="ACID OCEAN"></div>
        <div class="control-row"><span>Fuente:</span>
          <select id="font-select">
            <option value="'Orbitron', sans-serif">Cyberpunk (Orbitron)</option>
            <option value="'Rubik Glitch', cursive">Glitch Techno</option>
            <option value="'Permanent Marker', cursive">Acid Underground</option>
            <option value="'Syne', sans-serif">Berlin Techno</option>
            <option value="'Major Mono Display', monospace">Minimal Mono</option>
            <option value="'Press Start 2P', cursive">Retro 8-Bit</option>
          </select>
        </div>
        <div class="control-row"><span>Color:</span><input type="color" id="text-color" value="#00ffcc" style="width:100%;height:26px;background:transparent;border:none;cursor:pointer"></div>
        <div class="control-row"><span>Tamaño: <b id="v-txtsize">5.5</b></span><input type="range" id="text-size" min="1.5" max="10" step="0.2" value="5.5"></div>
        <div class="control-row"><span>Logo (PNG):</span><input type="file" id="image-loader" accept="image/*" style="font-size:.75rem"></div>
        <button id="btn-rm-img">🗑️ Borrar logo</button>
      </div>

      <div id="tab-color" class="tab-content">
        <div class="control-row"><span>Paleta:</span><select id="pal-select">${palOptions}</select></div>
        ${this.sliderHTML('hue', 'Rotar matiz', 0, 360, 5)}
        ${this.sliderHTML('sat', 'Saturación', 0, 1.5, 0.05)}
        ${this.sliderHTML('hueSpd', 'Ciclo automático', 0, 0.1, 0.005)}
        ${this.sliderHTML('autoEvery', 'Cambio AUTO cada (seg)', 5, 60, 1)}
        <div class="btn-grid">
          <button id="btn-auto">🤖 MODO AUTO: OFF</button>
          <button id="btn-autosc">🎬 Auto escenas: OFF</button>
        </div>
        <div class="shortcuts" style="border:0;padding:0">En modo AUTO, si sube la tensión de un buildup, el cambio de escena/paleta dispara justo en el impacto del drop.</div>
      </div>

      <div class="shortcuts">[H] Ocultar HUD · [1-7] Escenas · [A] Auto · [ESPACIO] Flash · [F] Fullscreen</div>
    `;
  }

  sliderHTML(key, label, min, max, step) {
    const val = State.params[key];
    return `<div class="control-row" data-learn="${key}"><span>${label}: <b id="v-${key}">${val}</b></span><input type="range" id="s-${key}" min="${min}" max="${max}" step="${step}" value="${val}"></div>`;
  }

  bindEvents() {
    this.hud.querySelectorAll('.tab-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        this.hud.querySelectorAll('.tab-btn, .tab-content').forEach(el => el.classList.remove('active'));
        btn.classList.add('active');
        document.getElementById(btn.dataset.tab).classList.add('active');
      });
    });

    // Soporte de MIDI Learn al hacer clic en cualquier control con data-learn
    this.hud.querySelectorAll('[data-learn]').forEach(el => {
      el.addEventListener('mousedown', () => {
        if (this.learnMode) this.midi.armLearn(el.dataset.learn);
      });
    });

    this.hud.querySelectorAll('#scene-btns button').forEach(btn => {
      btn.addEventListener('click', () => this.selectScene(+btn.dataset.scene));
    });

    Object.keys(State.params).forEach(key => {
      const el = document.getElementById('s-' + key);
      if (!el) return;
      el.addEventListener('input', e => {
        State.params[key] = +e.target.value;
        document.getElementById('v-' + key).innerText = (+e.target.value).toFixed(2).replace(/\.?0+$/, '');
      });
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
        const devs = await this.capture.getInputDevices();
        const sel = document.getElementById('dev-select');
        sel.innerHTML = '<option value="">Dispositivo por defecto</option>' +
          devs.map(d => `<option value="${d.deviceId}">${d.label || 'Entrada'}</option>`).join('');
        sel.value = id;
      } catch (e) { alert(e.message || e); }
    });

    document.getElementById('btn-out').addEventListener('click', () => {
      this.outputSync.openOutput(() => {
        document.getElementById('btn-out').innerText = '📺 Salida abierta (enfocar)';
        document.getElementById('btn-prev').style.display = '';
      });
    });

    document.getElementById('btn-prev').addEventListener('click', () => {
      State.showPreview = !State.showPreview;
      document.getElementById('btn-prev').innerText = '👁️ Vista previa aquí: ' + (State.showPreview ? 'ON' : 'OFF');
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

    document.getElementById('qual-select').addEventListener('change', e => { State.quality = +e.target.value; this.engine.applyQuality(); });
    document.getElementById('fps-select').addEventListener('change', e => { State.fpsCap = +e.target.value; });
    document.getElementById('s-bloom').addEventListener('input', e => { State.bloomBase = +e.target.value; document.getElementById('v-bloom').innerText = State.bloomBase.toFixed(1); });
    document.getElementById('s-ab').addEventListener('input', e => { State.abAmount = +e.target.value; document.getElementById('v-ab').innerText = State.abAmount.toFixed(1); });

    const strobe = document.getElementById('strobe-overlay');
    const flashBtn = document.getElementById('btn-flash');
    flashBtn.addEventListener('mousedown', () => (strobe.style.opacity = 0.95));
    flashBtn.addEventListener('mouseup', () => (strobe.style.opacity = 0));

    document.getElementById('btn-inv').addEventListener('click', () => {
      State.inverted = !State.inverted;
      document.body.style.filter = State.inverted ? 'invert(1)' : 'none';
    });
    document.getElementById('btn-hide-txt').addEventListener('click', () => {
      this.vjText.style.display = this.vjText.style.display === 'none' ? 'inline-block' : 'none';
    });
    document.getElementById('btn-pulse-txt').addEventListener('click', () => {
      State.textPulse = !State.textPulse;
      if (!State.textPulse) this.vjText.style.transform = this.vjImage.style.transform = 'scale(1)';
    });

    document.getElementById('text-input').addEventListener('input', e => (this.vjText.innerText = e.target.value.toUpperCase()));
    document.getElementById('font-select').addEventListener('change', e => (this.vjText.style.fontFamily = e.target.value));
    document.getElementById('text-color').addEventListener('input', e => (this.vjText.style.color = e.target.value));
    document.getElementById('text-size').addEventListener('input', e => {
      this.vjText.style.fontSize = e.target.value + 'rem';
      document.getElementById('v-txtsize').innerText = e.target.value;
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
      if (State.paletteMode !== 'auto') State.setPalette(State.paletteMode);
      else this.engine.setScene(State.curScene);
    });

    document.getElementById('btn-auto').addEventListener('click', () => this.toggleAuto());
    document.getElementById('btn-autosc').addEventListener('click', e => {
      State.autoScenes = !State.autoScenes;
      e.target.innerText = '🎬 Auto escenas: ' + (State.autoScenes ? 'ON' : 'OFF');
      e.target.classList.toggle('active', State.autoScenes);
    });

    addEventListener('keydown', e => {
      if (e.target.tagName === 'INPUT' || e.target.tagName === 'SELECT') return;
      if (e.key.toLowerCase() === 'h') this.hud.classList.toggle('hidden');
      if (e.key.toLowerCase() === 'a') this.toggleAuto();
      if (e.code === 'Space') { e.preventDefault(); strobe.style.opacity = 0.95; }
      if (e.key.toLowerCase() === 'f') {
        document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen();
      }
      const n = +e.key - 1;
      if (n >= 0 && n < this.engine.scenes.length) this.selectScene(n);
    });
    addEventListener('keyup', e => { if (e.code === 'Space') strobe.style.opacity = 0; });
  }

  toggleAuto() {
    State.auto = !State.auto;
    const btn = document.getElementById('btn-auto');
    if (btn) {
      btn.innerText = '🤖 MODO AUTO: ' + (State.auto ? 'ON' : 'OFF');
      btn.classList.toggle('active', State.auto);
    }
  }

  selectScene(idx) {
    this.engine.setScene(idx);
    this.hud.querySelectorAll('#scene-btns button').forEach((b, i) => b.classList.toggle('active', i === idx));
  }

  syncSliders() {
    if (State.isOutput) return;
    Object.keys(State.params).forEach(k => this.syncSingleParam(k, State.params[k]));
    const palSel = document.getElementById('pal-select');
    if (palSel) palSel.value = State.paletteMode;
  }

  syncSingleParam(key, val) {
    const el = document.getElementById('s-' + key);
    const lb = document.getElementById('v-' + key);
    if (el) el.value = val;
    if (lb) lb.innerText = (+val).toFixed(2).replace(/\.?0+$/, '');
  }

  updateMeters(analyzer) {
    if (State.isOutput) return;
    ['sub', 'bass', 'lowMid', 'mid', 'highMid', 'air'].forEach(k => {
      const el = document.getElementById('bar-' + k);
      if (el) el.style.height = Math.max(4, analyzer.bands[k] * 100) + '%';
    });
    const ten = document.getElementById('bar-tension');
    if (ten) ten.style.height = Math.max(4, analyzer.tension * 100) + '%';
  }

  makeDraggable(el) {
    let drag = false, sx, sy, il, it;
    el.addEventListener('mousedown', e => {
      drag = true; sx = e.clientX; sy = e.clientY;
      const r = el.getBoundingClientRect(); il = r.left; it = r.top;
      e.stopPropagation();
    });
    addEventListener('mousemove', e => {
      if (!drag) return;
      el.style.left = il + e.clientX - sx + 'px';
      el.style.top = it + e.clientY - sy + 'px';
    });
    addEventListener('mouseup', () => (drag = false));
  }
}