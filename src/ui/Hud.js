import { State, PALETTES, PATIO_LEVELS } from '../core/State.js';
import { waveSpec, generators, byScene } from '../generative/Composition.js';
import { works,workAt,legacyCount,flashLimit } from '../visual/Works.js';
import { studies } from '../visual/Studies.js';
import { StudioPanel,studioHTML,safetyHTML } from './StudioPanel.js';
import { FusionPanel,fusionHTML,fusionModesHTML } from './FusionPanel.js';
import { applyCommand } from '../generative/ShowControl.js';
import { styles } from '../generative/styles.js';
import { graphics } from '../config/graphics.js';
import { LookPanel, looksHTML } from './LookPanel.js';
import { DirectorPanel, directorHTML } from './DirectorPanel.js';
import { SECTIONS } from '../audio/MusicStructure.js';
import { audioPanel, updateAudioPanel } from './AudioPanel.js';
import { RELIEF_SLIDERS, RELIEF_SOURCES, RELIEF_VARIANT_LABELS, reliefConfig } from '../config/relief.js';
import {
  PARAM_DEFS,
  FX_RACK,
  PRESETS,
  ALL_BY_KEY,
  TRANSITION_OPTIONS,
  TRANSITION_MODES
} from '../config/settings.js';
import { TEXT_FONTS, TEXT_MOTIONS, TEXT_POSITIONS } from '../config/text.js';
import { QUANTIZE_OPTIONS } from '../core/SceneScheduler.js';
import {
  MOD_SOURCES,
  MOD_SHAPES,
  MOD_ENVELOPES,
  MOD_BEAT_SHAPES,
  MOD_CURVES,
  MOD_TARGETS
} from '../core/Modulators.js';
import {
  serializeProject,
  applyProject,
  readSnapshots,
  saveSnapshot,
  loadSnapshot,
  saveAutosave,
  loadAutosave,
  downloadProjectFile,
  readProjectFile
} from '../core/Project.js';
import {
  applyPreset,
  resetSettings,
  saveSettings,
  saveSettingsSoon
} from '../core/Settings.js';

const METER_KEYS = ['sub', 'bass', 'lowMid', 'mid', 'highMid', 'air', 'tension'];

const SCENE_ART = [
  'radial-gradient(circle at 50% 42%, #b9fbff 0 6%, #3ec8ff 7% 16%, #1d4fb8 17% 28%, #0b1338 29% 100%), conic-gradient(from 20deg at 50% 50%, #00d5ff33, transparent 30%, #6b5cff33 60%, transparent 80%)',
  'linear-gradient(145deg, #120021 0%, #2c0b4a 42%, #0a0614 100%), repeating-linear-gradient(90deg, transparent 0 18px, #ff2a8a55 18px 20px)',
  'linear-gradient(180deg, #07152d 0%, #0d2d56 55%, #1a7cb8 100%), repeating-linear-gradient(90deg, transparent 0 14px, #67e8f955 14px 16px)',
  'conic-gradient(from 45deg at 50% 50%, #0a1020, #c98b3f, #1a2338, #f0c27a, #0a1020), radial-gradient(circle, #ffffff44, transparent 60%)',
  'linear-gradient(150deg, #17120e 0%, #3a2c20 48%, #0c0a08 100%), repeating-linear-gradient(0deg, transparent 0 6px, #e6b06e33 6px 7px)',
  'linear-gradient(180deg, #061428 0%, #1a5ea8 46%, #f6c1a0 60%, #ff7c8a 68%, #0b1f3a 100%)',
  'radial-gradient(circle at 70% 30%, #d9e8ff 0 2%, transparent 3%), radial-gradient(circle at 26% 62%, #9b7bff 0 3%, transparent 4%), linear-gradient(135deg, #050318 0%, #231a52 55%, #05040d 100%)',
  'radial-gradient(circle at 50% 30%, #c7d2ff 0 18%, #4c5cff 32%, #0b0d2e 68%), linear-gradient(90deg, #0a0f2a, #20286b)',
  'linear-gradient(180deg, #2b1608 0%, #b86b24 48%, #f1b65d 60%, #3d220f 62%, #140b06 100%)',
  'linear-gradient(150deg, #0b3321 0%, #1e7d48 45%, #f4c64d 55%, #7d2030 100%)',
  'linear-gradient(135deg, #0b1230 0%, #22306b 45%, #f29b4b 75%, #3b1b2e 100%), repeating-linear-gradient(90deg, transparent 0 26px, #ffd47a33 26px 34px)',
  'linear-gradient(180deg, #2a0f4f 0%, #b7486c 45%, #f39a4d 62%, #191238 100%)',
  'radial-gradient(circle at 50% 42%, #f1d8a1 0 16%, #a46a2c 24%, #28150a 52%, #080604 100%)',
  'linear-gradient(150deg, #3a2a18 0%, #c79a54 42%, #e9d9b6 55%, #1f2c46 100%)',
  'linear-gradient(140deg, #0b4a52 0%, #2cc0b4 38%, #f6e4da 58%, #2a1b32 100%)',
  'linear-gradient(170deg, #0a0a1e 0%, #2b2f7a 48%, #6d47c9 70%, #0b0714 100%)',
  'linear-gradient(140deg, #18181c 0%, #6e6458 45%, #e6d7c1 60%, #1a1c24 100%)',
  'radial-gradient(circle at 62% 38%, #fff2d8 0 7%, #436e9a 22%, #131b2c 62%, #070a10 100%)',
  'linear-gradient(150deg, #25170a 0%, #c07a2d 38%, #5eead4 62%, #0a1320 100%)',
  'linear-gradient(135deg, #140d24 0%, #5f284f 40%, #f08a5a 62%, #f2dfc4 100%)'
];


const SHAPE_LABELS = {
  sine: 'Seno',
  tri: 'Triángulo',
  saw: 'Diente de sierra',
  square: 'Cuadrada',
  random: 'Aleatoria',
  kick: 'Kick',
  snare: 'Snare',
  tension: 'Tensión', attack:'Transitorio', short:'Energía · rápida', medium:'Energía · media',
  long:'Energía · lenta', intensity:'Intensidad',spread:'Densidad espectral'
};

export class Hud {
  constructor({ capture, analyzer, engine, outputSync, midi, tempo, scheduler, modulators, playlist }) {
    this.capture = capture;
    this.analyzer = analyzer;
    this.engine = engine;
    this.outputSync = outputSync;
    this.midi = midi;
    this.tempo = tempo;
    this.scheduler = scheduler;
    this.modulators = modulators;
    this.playlist = playlist;
    this.hud = document.getElementById('hud');
    this.vjText = document.getElementById('vj-text');
    this.vjImage = document.getElementById('vj-image');
    this.strobe = document.getElementById('strobe-overlay');
    this.blackoutEl = document.getElementById('blackout-overlay');
    this.learnMode = false;
    this.meterLast = 0;
    this.meterValues = {};
    this.textColorLast = 0;
    this.textColorHex = '';
    this.textColorScratch = State.colors[2].clone();
    this.textResizeTimer = null;
    this.transportLast = 0;
    this.bpmText = '';
    this.qualityText = '';
    this.pendingIdx = -1;
    this.mixCache = '';
    this.playlistCache = '';
  }

  init() {
    if (State.isOutput) return;
    State.updateColors(0.016);
    this.renderHTML();
    this.lookPanel = new LookPanel(this);
    this.direction = new DirectorPanel(this);
    this.studioPanel=new StudioPanel();
    this.fusionPanel=new FusionPanel({
      subjects:this.engine.scenes.map((s,i)=>({name:s.name,id:workAt(i)?.id})),
      state:()=>State,save:saveSettingsSoon,director:this.director,onMode:()=>this.direction.sync(),
      select:(i,c)=>{
        this.scheduler?.cancel();
        this.director.touch('scene',30);
        State.fusion=c;
        this.engine.resetMixer();
        this.applyScene(i,{immediate:true});
      },
      mix:(i,fade)=>{
        if(i<0)this.engine.resetMixer();
        else{
          if(State.mixAnimating)this.engine.resetMixer();
          this.engine.selectB(i);
          this.engine.setManualCrossfade(fade);
        }
        this.syncMixerUI();
      }
    });
    this.loadFavorites();
    this.favFilter='all';
    this.bindEvents();
    let savedMode = 'live';
    try { savedMode = localStorage.getItem('vjulesk_ui_mode') || 'live'; } catch {}
    this.setAppMode(savedMode, false);
    this.showTab('tab-scenes');
    this.syncFavorites();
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

  setAppMode(mode, persist = true) {
    const next = mode === 'studio' ? 'studio' : 'live';
    this.appMode = next;
    this.hud.dataset.mode = next;
    this.hud.querySelectorAll('[data-app-mode]').forEach(btn => {
      const active = btn.dataset.appMode === next;
      btn.classList.toggle('active', active);
      btn.setAttribute('aria-pressed', String(active));
    });
    const activeBtn = this.hud.querySelector('.tabs .tab-btn.active');
    if (activeBtn && activeBtn.dataset.scope === 'studio' && next === 'live') this.showTab('tab-scenes');
    if (persist) try { localStorage.setItem('vjulesk_ui_mode', next); } catch {}
  }

  showTab(tab) {
    const panel = document.getElementById(tab);
    if (!panel) return;
    const hiddenByMode = panel.dataset.scope === 'studio' && this.appMode !== 'studio';
    if (hiddenByMode) return;
    this.hud.querySelectorAll('.tab-content').forEach(el => el.classList.remove('active'));
    this.hud.querySelectorAll('.tabs .tab-btn').forEach(el => {
      const active = el.dataset.tab === tab;
      el.classList.toggle('active', active);
      el.setAttribute('aria-pressed', String(active));
    });
    panel.classList.add('active');
    panel.scrollTop = 0;
  }

  loadFavorites() {
    try {
      const saved = JSON.parse(localStorage.getItem('vjulesk_favs') || '[]');
      this.favorites = new Set(Array.isArray(saved) ? saved.filter(Number.isInteger) : []);
    } catch { this.favorites = new Set(); }
  }

  syncFavorites() {
    const cards = this.hud.querySelectorAll('[data-scene-card]');
    let visible = 0;
    cards.forEach(card => {
      const i = +card.dataset.sceneCard;
      const fav = this.favorites.has(i);
      card.classList.toggle('is-fav', fav);
      const star = card.querySelector('[data-fav]');
      if (star) {
        star.classList.toggle('active', fav);
        star.setAttribute('aria-pressed', String(fav));
        star.title = fav ? 'Quitar de favoritas' : 'Marcar como favorita';
      }
      const show = this.favFilter !== 'fav' || fav;
      card.hidden = !show;
      if (show) visible++;
    });
    this.hud.querySelectorAll('[data-fav-filter]').forEach(btn => {
      btn.classList.toggle('active', btn.dataset.favFilter === this.favFilter);
      btn.setAttribute('aria-pressed',String(btn.dataset.favFilter===this.favFilter));
    });
    const empty = document.getElementById('fav-empty');
    if (empty) empty.hidden = visible > 0;
    const count = document.getElementById('scene-count');
    if (count) count.textContent = this.favFilter === 'fav' ? (visible===1?'1 favorita':visible+' favoritas') : visible + ' escenas';
  }

  fmt(value) {
    return (+value).toFixed(2).replace(/\.?0+$/, '');
  }

  sliderHTML(def, kind) {
    const value = kind === 'param' ? State.params[def.key] : State[def.key];
    return `<div class="control-row" data-learn="${def.key}">
      <span>${def.label}: <b data-label="${def.key}">${this.fmt(value)}</b></span>
      <input type="range" aria-label="${def.label}" data-kind="${kind}" data-key="${def.key}" min="${def.min}" max="${def.max}" step="${def.step}" value="${value}">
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

  fxRackHTML() {
    return FX_RACK.map(def => {
      const val = +(State.fx?.[def.key] || 0);
      return `<div class="fx-row" data-learn="fx.${def.key}">
        <button class="fx-toggle ${val > 0.001 ? 'active' : ''}" data-fx-toggle="${def.key}" title="${def.hint}">${def.label}</button>
        <input type="range" aria-label="${def.label}" data-kind="fxrack" data-key="${def.key}" data-learn="fx.${def.key}" min="0" max="1" step="0.01" value="${val}">
        <b data-fx-label="${def.key}">${this.fmt(val)}</b>
      </div>`;
    }).join('');
  }

  modShapeOptions(source, current) {
    let list = MOD_SHAPES;
    if (source === 'envelope') list = MOD_ENVELOPES;
    else if (source === 'beat') list = MOD_BEAT_SHAPES;
    else if (source === 'step') list = ['sine'];
    const options = list.map(s => `<option value="${s}" ${s === current ? 'selected' : ''}>${SHAPE_LABELS[s] || s}</option>`).join('');
    return source === 'step' ? '' : options;
  }

  modsHTML() {
    const routes = this.modulators?.routes || [];
    if (!routes.length) {
      return '<div class="hint">Sin rutas. Agregá una para modular parámetros o FX con el tempo.</div>';
    }
    return routes.map(route => {
      const targetOptions = MOD_TARGETS
        .map(t => `<option value="${t.id}" ${t.id === route.target ? 'selected' : ''}>${t.label}</option>`)
        .join('');
      const sourceOptions = MOD_SOURCES
        .map(s => `<option value="${s.id}" ${s.id === route.source ? 'selected' : ''}>${s.label}</option>`)
        .join('');
      const shapeSelect = route.source === 'step'
        ? ''
        : `<select data-mod-field="shape" title="Forma">${this.modShapeOptions(route.source, route.shape)}</select>`;
      const stepsSelect = route.source === 'step'
        ? `<select data-mod-field="steps" title="Pasos">
            <option value="8" ${route.steps === 8 ? 'selected' : ''}>8 pasos</option>
            <option value="16" ${route.steps === 16 ? 'selected' : ''}>16 pasos</option>
          </select>`
        : '';
      const curveOptions = MOD_CURVES
        .map(c => `<option value="${c}" ${c === route.curve ? 'selected' : ''}>${c}</option>`)
        .join('');
      const rateRow = route.source === 'lfo'
        ? `<div class="control-row"><span>Velocidad (ciclos/tiempo): <b data-mod-label="rate">${this.fmt(route.rate)}</b></span>
            <input type="range" data-mod-field="rate" min="0.05" max="8" step="0.05" value="${route.rate}">
          </div>`
        : '';
      return `<div class="mod-row ${route.enabled ? '' : 'off'}" data-mod-id="${route.id}">
        <div class="mod-head">
          <label class="mod-check"><input type="checkbox" data-mod-field="enabled" ${route.enabled ? 'checked' : ''}> ${route.id}</label>
          <button class="mini-btn" data-mod-action="remove" title="Eliminar ruta">✕</button>
        </div>
        <div class="mod-grid">
          <select data-mod-field="source" title="Fuente">${sourceOptions}</select>
          ${shapeSelect}
          ${stepsSelect}
          <select data-mod-field="target" title="Destino">${targetOptions}</select>
          <select data-mod-field="curve" title="Curva">${curveOptions}</select>
        </div>
        <div class="control-row" data-learn="mod:${route.id}:amount"><span>Cantidad: <b data-mod-label="amount">${this.fmt(route.amount)}</b></span>
          <input type="range" data-mod-field="amount" data-learn="mod:${route.id}:amount" min="-3" max="3" step="0.05" value="${route.amount}">
        </div>
        ${rateRow}
      </div>`;
    }).join('');
  }

  playlistHTML() {
    const items = this.playlist?.items || [];
    if (!items.length) {
      return '<div class="hint">Playlist vacía. Agregá escenas y ajustá cuántos compases dura cada una.</div>';
    }
    return items.map((item, index) => {
      const sceneOptions = this.engine.scenes
        .map((s, i) => `<option value="${i}" ${i === item.scene ? 'selected' : ''}>${i + 1}. ${s.name}</option>`)
        .join('');
      return `<div class="playlist-row ${this.playlist.index === index ? 'current' : ''}" data-pl-index="${index}">
        <span class="pl-num">${index + 1}</span>
        <select aria-label="Escena ${index + 1} de la playlist" data-pl-field="scene">${sceneOptions}</select>
        <input type="number" aria-label="Compases del ítem ${index + 1}" data-pl-field="bars" min="1" max="64" step="1" value="${item.bars}">
        <button class="mini-btn" data-pl-action="remove" title="Quitar">✕</button>
      </div>`;
    }).join('');
  }

  snapshotButtonsHTML() {
    const slots = readSnapshots();
    return slots.map((slot, i) => {
      const n = i + 1;
      const title = slot?.createdAt ? `Guardado: ${new Date(slot.createdAt).toLocaleString()}` : 'Vacío';
      return `<div class="snapshot-slot">
        <button data-snapshot-load="${n}" ${slot ? '' : 'disabled'} title="Cargar snapshot ${n} · ${title}">${slot ? 'Cargar' : 'Vacío'} ${n}</button>
        <button data-snapshot-save="${n}" title="Guardar snapshot ${n}">Guardar ${n}</button>
      </div>`;
    }).join('');
  }

  renderHTML() {
    const palOptions = ['<option value="auto">Original por escena</option>']
      .concat(Object.keys(PALETTES).map(k => `<option value="${k}">${RELIEF_VARIANT_LABELS[k] || k[0].toUpperCase() + k.slice(1)}</option>`))
      .join('');

    const fontOptions = TEXT_FONTS
      .map(font => `<option value="${font.value}" ${font.value === State.textFont ? 'selected' : ''}>${font.label}</option>`)
      .join('');
    const motionButtons = TEXT_MOTIONS
      .map(motion => `<button data-text-motion="${motion.id}" class="${motion.id === State.textMotion ? 'active' : ''}" title="${motion.hint || ''}">${motion.label}</button>`)
      .join('');
    const positionButtons = TEXT_POSITIONS
      .map(position => `<button data-text-pos="${position.id}" class="${position.id === State.textPosition ? 'active' : ''}">${position.label}</button>`)
      .join('');

    const quickRows = PARAM_DEFS.filter(d => d.quick)
      .map(d => this.sliderHTML(d, 'param')).join('');
    const audioRows = PARAM_DEFS.filter(d => d.group === 'audio' && !d.quick)
      .map(d => this.sliderHTML(d, 'param')).join('');
    const motionRows = PARAM_DEFS.filter(d => d.group === 'motion' && !d.quick)
      .map(d => this.sliderHTML(d, 'param')).join('');
    const colorRows = PARAM_DEFS.filter(d => d.group === 'color' && d.key !== 'autoEvery')
      .map(d => this.sliderHTML(d, 'param')).join('');

    const bloomDef = ALL_BY_KEY.get('bloomBase');
    const abDef = ALL_BY_KEY.get('abAmount');
    const qualityDef = ALL_BY_KEY.get('quality');
    const fpsDef = ALL_BY_KEY.get('fpsCap');

    const quantOptions = QUANTIZE_OPTIONS
      .map(q => `<option value="${q.id}" ${q.id === State.quantize ? 'selected' : ''}>${q.label}</option>`)
      .join('');
    const transitionOptions = TRANSITION_OPTIONS
      .map(t => `<option value="${t.id}" ${t.id === State.transition ? 'selected' : ''}>${t.label}</option>`)
      .join('');
    const transitionModeOptions = TRANSITION_MODES
      .map(m => `<option value="${m.id}" ${m.id === State.transitionMode ? 'selected' : ''}>${m.label}</option>`)
      .join('');
    const mixSceneOptionsA = this.engine.scenes
      .map((s, i) => `<option value="${i}" ${i === State.sceneA ? 'selected' : ''}>${i + 1}. ${s.name}</option>`)
      .join('');
    const mixSceneOptionsB = `<option value="-1" ${State.sceneB < 0 ? 'selected' : ''}>—</option>` +
      this.engine.scenes
        .map((s, i) => `<option value="${i}" ${i === State.sceneB ? 'selected' : ''}>${i + 1}. ${s.name}</option>`)
        .join('');

    const sceneCards = this.engine.scenes.map((s, i) => {
      const key = '1234567890QWE'[i] ?? workAt(i)?.key ?? '';
      const name = s.name.replace(/ GPU$/, '');
      return `<div class="scene-card" data-scene-card="${i}">
        <button class="scene-pick" data-scene="${i}" data-learn="scene:${i}" aria-label="Escena ${i + 1}: ${name}">
          <span class="scene-thumb" style="--art:${SCENE_ART[i % SCENE_ART.length]}">
            <span class="scene-num">${String(i + 1).padStart(2, '0')}</span>
            ${key ? `<kbd>${key}</kbd>` : ''}
          </span>
          <span class="scene-name">${name}</span>
        </button>
        <button class="scene-fav" data-fav="${i}" aria-label="Marcar ${name} como favorita" title="Favorito">★</button>
      </div>`;
    }).join('');

    this.hud.innerHTML = `
      <header class="console-head">
        <h2><svg viewBox="0 0 32 24" aria-hidden="true"><path d="M1 12h6l4-9 5 18 5-15 3 6h7"/></svg>VJules<span>.K</span></h2>
        <div class="mode-switch" role="group" aria-label="Modo de trabajo">
          <button type="button" data-app-mode="live" class="active" aria-pressed="true" title="Controles de show en vivo">LIVE</button>
          <button type="button" data-app-mode="studio" aria-pressed="false" title="Composición, dirección y ajustes avanzados">STUDIO</button>
        </div>
        <div class="head-actions">
          <button id="btn-out" title="Abrir salida para proyector">Salida ↗</button>
          <button id="btn-hide-panel" aria-label="Ocultar panel" title="Ocultar panel (H)">−</button>
        </div>
      </header>
      <div class="console-status">
        <button data-tab="tab-adv" title="Elegir entrada de audio">Audio · <span id="audio-status">DEMO</span></button>
        <div class="spectrum-bars" aria-hidden="true">
        ${['sub', 'bass', 'lowMid', 'mid', 'highMid', 'air', 'tension'].map(k => `
          <div class="spec-col"><div class="spec-track"><div class="spec-fill" id="bar-${k}"></div></div><span class="spec-lbl">${k === 'tension' ? 'ten' : k.slice(0, 3)}</span></div>
        `).join('')}
        </div>
        <span id="bpm-meter">124 BPM</span><span id="fps-meter">-- FPS</span>
      </div>
      <div class="music-strip">
        <b id="section-name" title="Sección musical estimada">Silencio</b>
        <div id="section-level" title="Energía musical"><i></i></div>
        <div id="section-beats" aria-label="Transporte visual de cuatro tiempos" title="Transporte visual de cuatro tiempos"><i></i><i></i><i></i><i></i></div>
        <button id="btn-auto" title="Iniciar Autónomo o volver a Manual (A)"></button>
      </div>
      <button id="btn-prev" style="display:none">Vista previa: OFF</button>
      <nav class="tabs" aria-label="Panel de control">
        <button class="tab-btn active" data-tab="tab-scenes" data-scope="both">Escenas</button>
        <button class="tab-btn" data-tab="tab-compose" data-scope="both">Componer</button>
        <button class="tab-btn" data-tab="tab-direction" data-scope="both">Director</button>
        <button class="tab-btn" data-tab="tab-looks" data-scope="both">Looks</button>
        <button class="tab-btn" data-tab="tab-basic" data-scope="both">Estilo</button>
        <button class="tab-btn" data-tab="tab-fx" data-scope="studio">FX</button>
        <button class="tab-btn" data-tab="tab-text" data-scope="both">Texto</button>
        <button class="tab-btn" data-tab="tab-show" data-scope="both">Show</button>
        <button class="tab-btn" data-tab="tab-adv" data-scope="both">Ajustes</button>
      </nav>

      <div id="tab-compose" class="tab-content" data-scope="both">
        ${fusionModesHTML}
        <div class="fusion-guide">
          <strong>Composición desactivada</strong>
          <p>Elegí <b>Manual</b> para combinar sujeto y materia, o <b>AUTO</b> para que el Director los haga evolucionar.</p>
          <p>Al apagar, se conservan tus ajustes y bloqueos.</p>
        </div>
        ${fusionHTML()}
        <div class="hint fusion-help" data-scope="live">Fijá el sujeto para mantenerlo en AUTO. En STUDIO podés editar las ocho rutas, usar B como material y guardar la composición.</div>
      </div>

      <div id="tab-scenes" class="tab-content active" data-scope="both">
        <div class="section-label scene-heading">Escenas <span id="scene-count"></span></div>
        <div class="scene-tools">
          <div class="filter-pills" role="group" aria-label="Filtrar escenas">
            <button type="button" data-fav-filter="all" class="active">Todas</button>
            <button type="button" data-fav-filter="fav">★ Favoritas</button>
          </div>
          <span class="hint-inline">Shift + clic: sin espera</span>
        </div>
        <div class="scene-grid" id="scene-btns">${sceneCards}</div>
        <div id="fav-empty" class="hint empty-state" hidden>Todavía no marcaste favoritas. Tocá la estrella de una escena para tenerla a mano.</div>
        <button id="btn-mix-auto" class="wide-action" title="Transición a la escena siguiente"><kbd>X</kbd> Siguiente escena →</button>

        ${studioHTML}

        <div class="section-label">Transición y tempo</div>
        <div class="mix-pair">
          <label>Duración<select id="transition-select">${transitionOptions}</select></label>
          <label>Mezcla<select id="transition-mode">${transitionModeOptions}</select></label>
        </div>
        <label class="control-row">Lanzar escena<select id="quant-select">${quantOptions}</select></label>
        <div class="btn-grid">
          <button id="btn-tap">Tap tempo <kbd>T</kbd></button>
          <button id="btn-bpm-auto">BPM automático</button>
        </div>

        <details class="adv-group"><summary>Mezclador manual A/B</summary>
        <div class="control-row" data-learn="crossfade">
          <span>Crossfader A/B: <b data-label="crossfade">${this.fmt(State.crossfade)}</b></span>
          <input type="range" aria-label="Crossfader A/B" data-kind="mix" data-key="crossfade" data-learn="crossfade" min="0" max="1" step="0.01" value="${State.crossfade}">
        </div>
        <div class="mix-pair">
          <label>A <select id="mix-a">${mixSceneOptionsA}</select></label>
          <label>B <select id="mix-b">${mixSceneOptionsB}</select></label>
        </div>
        <div class="btn-grid">
          <button id="btn-mix-swap">⇄ Invertir A/B</button>
          <button id="btn-mix-reset">↺ Cortar a A</button>
        </div>
        </details>

        <details class="adv-group"><summary>Controles de escena</summary>
          <div class="section-label">Vaso Campeón <span>D</span></div>
          <div class="btn-grid">
            <button data-vaso="walk">Caminar</button>
            <button data-vaso="dance">Bailar</button>
          </div>
          <div class="section-label">Patio Cumbiero <span>− / +</span></div>
          <div class="btn-grid" id="patio-levels">
            ${PATIO_LEVELS.map((label, i) => `<button data-patio="${i + 1}">${i + 1} · ${label}</button>`).join('')}
          </div>
          <details class="adv-group" data-scope="studio"><summary>MaradonaRelief · Luz y material</summary>
            <label class="control-row">Paleta
              <select data-relief="palette">
                <option value="auto">Automática · según paleta o AUTO</option>
                ${Object.entries(RELIEF_VARIANT_LABELS).map(([key, label]) => `<option value="${key}">${label}</option>`).join('')}
              </select>
            </label>
            ${RELIEF_SLIDERS.map(d => `<label class="control-row"><span>${d.label}: <b id="relief-${d.key}"></b></span>
              <input type="range" data-relief="${d.key}" min="${d.min}" max="${d.max}" step="0.01"></label>`).join('')}
            ${Object.entries(RELIEF_SOURCES).map(([key, label]) => `<label class="control-row">${label}<input type="text" data-relief="${key}" maxlength="2048" placeholder="URL opcional"></label>`).join('')}
            <button id="relief-restore">Restaurar retrato incluido</button>
            <div class="hint">Dejá el retrato o la profundidad en blanco para usar el busto procedural. El GLB tiene prioridad.</div>
          </details>
          <details class="adv-group" data-scope="studio"><summary>Bandera · Casa Nocturna</summary>
            <label class="control-row"><span><input type="checkbox" id="flag-visible"> Colgar en el tapial</span></label>
            <label class="control-row">Texto de la bandera<input type="text" id="flag-text" maxlength="48" placeholder="Hasta 48 caracteres"></label>
            <label class="control-row">Color de la tela<input type="color" id="flag-color"></label>
          </details>
        </details>
      </div>

      <div id="tab-direction" class="tab-content" data-scope="both">
        ${directorHTML(this.engine.scenes, this.sliderHTML(ALL_BY_KEY.get('autoEvery'), 'param'))}
        <details class="adv-group" id="rehearsal">
          <summary>Ensayo nocturno · música local</summary>
          <input type="file" id="track-file" accept="audio/*" hidden>
          <button id="choose-track" style="width:100%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">Elegir música local…</button>
          <audio id="track" controls loop hidden style="width:100%"></audio>
          <div class="btn-grid">${studies.map(w => `<button data-study="${w.id}">${w.name}</button>`).join('')}</div>
          <div class="btn-grid"><button id="original">Original</button><button id="night">Noche · AUTO</button></div>
          <button id="dry" aria-pressed="false">Respuesta de la obra: activa</button>
          <div class="hint">Para aislar la respuesta usá Manual. AUTO, el rack y las rutas siguen escuchando. Ajustá el tratamiento en Visual Engine.</div>
        </details>
        <details class="adv-group" data-scope="studio"><summary>Generación por escena</summary>
          <label class="control-row">Editar sin lanzar
            <select id="generator-id">${generators.map(s => `<option value="${s.id}">${s.label}</option>`).join('')}</select>
          </label>
          ${Object.entries(waveSpec.parameters).map(([key, p]) => `
            <label class="control-row"><span>${p.label}</span>${p.options ?
              `<select data-gen="${key}">${p.options.map(k => `<option value="${k}">${styles[k]?.label ?? 'Original'}</option>`).join('')}</select>` :
              `<input type="number" data-gen="${key}" min="${p.min}" max="${p.max}" step="1">`}</label>`).join('')}
          <button id="generator-reset">Reiniciar esta secuencia</button>
          <label><input id="manual-motion" type="checkbox"> Reproducir secuencias en Manual</label>
          <div class="hint">La paleta automática combina los colores del show con los del estilo. Elegí una paleta manual para fijarla.</div>
        </details>
      </div>

      ${looksHTML(transitionOptions)}

      <div id="tab-basic" class="tab-content" data-scope="both">
        <div class="section-label">Presets rápidos</div>
        <div class="btn-grid preset-grid" id="preset-btns">
          ${Object.entries(PRESETS).map(([id, preset]) => `
            <button data-preset="${id}" class="${State.preset === id ? 'active' : ''}" title="${preset.hint || ''}">${preset.label}</button>
          `).join('')}
        </div>
        <label class="control-row">Paleta<select id="pal-select">${palOptions}</select></label>
        <div class="section-label">Reacción y movimiento</div>
        ${quickRows}
        <details class="adv-group"><summary>Color</summary>${colorRows}</details>
        <details class="adv-group"><summary>Respuesta al audio</summary>${audioRows}</details>
        <details class="adv-group"><summary>Cámara</summary>${motionRows}</details>
      </div>

      <div id="tab-fx" class="tab-content" data-scope="studio">
        <div class="section-label">Rack de FX</div>
        <div class="fx-list">${this.fxRackHTML()}</div>
        <div class="hint">Cada efecto se prende moviendo su intensidad. Podés hacer MIDI Learn sobre los sliders.</div>
        ${this.sliderHTML(bloomDef, 'fx')}
        ${this.sliderHTML(abDef, 'fx')}
        <button id="btn-inv">Invertir colores</button>
        <details class="adv-group" id="tab-mods"><summary>Moduladores</summary>
        <div class="hint">Rutas que suman un offset al valor base de parámetros o FX. Los LFOs siguen el BPM y las envolventes reaccionan al audio.</div>
        <div class="btn-grid">
          <button id="btn-mod-add">＋ Agregar ruta</button>
          <button id="btn-mod-clear">Limpiar rutas</button>
        </div>
        <div id="mod-list" class="mod-list">${this.modsHTML()}</div>
        </details>
      </div>

      <div id="tab-show" class="tab-content" data-scope="both">
        <div class="section-label">Proyecto</div>
        <label class="control-row">Nombre<input type="text" id="project-name" maxlength="60"></label>
        <div class="btn-grid">
          <button id="btn-project-export">↓ Exportar JSON</button>
          <button id="btn-project-import">↑ Importar JSON</button>
        </div>
        <input type="file" id="project-loader" accept=".json,application/json" style="display:none">
        <div class="btn-grid">
          <button id="btn-project-autosave">Autosave ahora</button>
          <button id="btn-project-restore">Restaurar autosave</button>
        </div>
        <button id="btn-project-previous" ${loadAutosave(true) ? '' : 'disabled'}>Recuperar sesión anterior</button>
        <div id="project-status" role="status" class="hint">Autosave cada 15 s. Exportá el proyecto para llevarlo a otra máquina.</div>
        <div class="section-label">Snapshots <span>Alt + 1–4 para cargar</span></div>
        <div class="snapshot-grid" id="snapshot-btns">${this.snapshotButtonsHTML()}</div>
        <div class="section-label">Playlist</div>
        <div class="playlist-controls">
          <button id="btn-pl-prev">← Anterior</button>
          <button id="btn-pl-toggle">Iniciar</button>
          <button id="btn-pl-next">Siguiente →</button>
        </div>
        <label class="mod-check"><input type="checkbox" id="pl-loop" ${State.playlist?.loop !== false ? 'checked' : ''}> Repetir playlist</label>
        <div id="playlist-list" class="playlist-list">${this.playlistHTML()}</div>
        <button id="btn-pl-add">＋ Agregar escena actual</button>
        <div class="hint">La playlist controla las escenas mientras se reproduce. Cada entrada dura los compases indicados en 4/4.</div>
      </div>

      <div id="tab-adv" class="tab-content" data-scope="both">
        <div class="section-label">Entrada de audio</div>
        <select id="dev-select" aria-label="Dispositivo de audio"><option value="">Dispositivo por defecto</option></select>
        <div class="btn-grid">
          <button id="btn-audio-mic">Micrófono</button>
          <button id="btn-audio-line">Línea / USB</button>
        </div>
        <button id="btn-audio-win">Audio Windows</button>
        <button id="btn-audio-recal" style="display:none">Recalibrar entrada</button>
        <button id="btn-audio-stop">Detener audio</button>
        <div class="hint">Micrófono: pausá la música para medir el ruido de sala. Línea / USB y sistema: adaptación automática durante la reproducción.</div>
        ${audioPanel}
        ${safetyHTML}
        <div class="section-label">Rendimiento <span id="quality-meter"></span></div>
        <label class="control-row">Perfil gráfico<select id="graphics-profile">
          ${Object.entries(graphics).map(([k, p]) => `<option value="${k}">${p.label} · ${p.fps} FPS</option>`).join('')}
        </select></label>
        <div class="mix-pair">
          ${this.selectHTML(qualityDef)}
          ${this.selectHTML(fpsDef)}
        </div>
        <button id="btn-autoq"></button>
        <details class="adv-group" id="diagnostics"><summary>Diagnóstico de render</summary>
          <div class="hint" id="render-stats" style="white-space:pre-line"></div>
        </details>
        <details class="adv-group">
          <summary>Controlador MIDI</summary>
          <div class="btn-grid">
            <button id="btn-midi">Conectar MIDI</button>
            <button id="btn-midi-learn">MIDI Learn: OFF</button>
            <button id="btn-midi-pickup"></button>
            <button id="btn-midi-bank"></button>
          </div>
          <div id="midi-status" class="hint">CC 1–11/20–25 mapeados · 26–29 macros · Pads 36–47 escenas/flash · 48–51 playlist/transición · 52–55 snapshot · 56–59 guardar snapshot · 60 Patio · 61–63 impacto/congelar/explosión · 64–70 looks · clock sincroniza BPM</div>
        </details>
        <details class="adv-group"><summary>Atajos de teclado</summary>
          <div class="hint">1–9, 0, Q, W, E, J, Y, U: escenas · Shift: sin espera · X: siguiente · T: tempo · A: automático · H: panel · F: pantalla completa · Espacio: flash · B: blackout · Esc: reset · Alt + 1–4: cargar snapshot · Alt + Shift + 1–4: guardar</div>
        </details>
        <div class="btn-grid">
          <button id="btn-save">Guardar ajustes</button>
          <button id="btn-reset">Restablecer</button>
        </div>
      </div>

      <div id="tab-text" class="tab-content" data-scope="both">
        <label class="control-row">Texto<input type="text" id="text-input"></label>
        <div class="btn-grid">
          <button id="btn-hide-txt">Ocultar texto</button>
          <button id="btn-pulse-txt">Rebote</button>
        </div>
        <div class="section-label">Movimiento del texto</div>
        <div class="btn-grid text-preset-grid" id="text-motion-btns">${motionButtons}</div>
        <div class="control-row">
          <span>Intensidad: <b id="v-txtmotion">${State.textMotionAmount}</b></span>
          <input type="range" id="text-motion-amount" min="0" max="2.5" step="0.1" value="${State.textMotionAmount}">
        </div>

        <div class="section-label">Posición</div>
        <div class="btn-grid text-preset-grid" id="text-pos-btns">${positionButtons}</div>
        <div class="hint">También podés arrastrar el texto a cualquier lugar de la pantalla.</div>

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
        <button id="btn-rm-img">Borrar logo</button>
      </div>
      <footer class="live-actions">
        <button id="btn-flash" data-learn="flash" title="Mantener pulsado o usar Espacio">ϟ Flash</button>
        <button id="btn-blackout">Blackout <kbd>B</kbd></button>
        <button id="btn-panic" title="Reset seguro: vuelve a Club y limpia la modulación">Reset <kbd>Esc</kbd></button>
      </footer>
    `;
  }

  bindEvents() {
    const player=document.getElementById('track');
    player.volume=.45;
    const choose=document.getElementById('choose-track');
    choose.onclick=()=>document.getElementById('track-file').click();
    player.onemptied=()=>{if(player.hidden) choose.textContent='Elegir música local…';};
    document.getElementById('track-file').onchange=async e=>{
      const file=e.target.files[0];
      e.target.value='';
      if(!file) return;
      try {
        await this.capture.playFile(file,player);
        if(!player.hidden) choose.textContent=file.name;
      }
      catch(error) { alert(error.message); }
    };
    for(const btn of document.querySelectorAll('[data-study]')) btn.onclick=()=>{
      this.selectScene(this.engine.scenes.findIndex(s=>s.work?.id===btn.dataset.study));
    };
    for(const [key,mood] of [['original',1],['night',0]]) document.getElementById(key).onclick=()=>{
      const w=workAt(State.curScene);
      if(!w?.study) return;
      State.studio[w.id].mood=mood;
      document.querySelector('[data-studio="mood"]').value=mood;
      saveSettingsSoon();
    };
    document.getElementById('dry').onclick=e=>{
      State.dryRun=!State.dryRun;
      e.currentTarget.setAttribute('aria-pressed',String(State.dryRun));
      e.currentTarget.textContent='Respuesta de la obra: '+(State.dryRun?'apagada':'activa');
    };
    const panelToggle = document.getElementById('btn-show-panel');
    const togglePanel = (minimize = false) => {
      const hidden = this.hud.classList.toggle('hidden');
      panelToggle.hidden = !(minimize && hidden);
      this.hud.inert = hidden;
    };
    panelToggle.addEventListener('click', () => togglePanel());
    document.getElementById('btn-hide-panel').addEventListener('click', () => togglePanel(true));
    this.hud.querySelectorAll('[data-tab]').forEach(btn => {
      btn.setAttribute('aria-controls', btn.dataset.tab);
      btn.addEventListener('click', () => this.showTab(btn.dataset.tab));
    });
    this.hud.querySelectorAll('[data-app-mode]').forEach(btn => {
      btn.addEventListener('click', () => this.setAppMode(btn.dataset.appMode));
    });
    this.hud.querySelectorAll('[data-fav]').forEach(btn => {
      btn.addEventListener('click', e => {
        e.stopPropagation();
        const i = +btn.dataset.fav;
        if (this.favorites.has(i)) this.favorites.delete(i); else this.favorites.add(i);
        try { localStorage.setItem('vjulesk_favs', JSON.stringify([...this.favorites])); } catch {}
        this.syncFavorites();
      });
    });
    this.hud.querySelectorAll('[data-fav-filter]').forEach(btn => {
      btn.addEventListener('click', () => {
        this.favFilter = btn.dataset.favFilter;
        this.syncFavorites();
      });
    });

    // MIDI Learn al tocar cualquier control con data-learn (delegado para filas dinámicas).
    this.hud.addEventListener('pointerdown', e => {
      if (!this.learnMode) return;
      const el = e.target?.closest?.('[data-learn]');
      if (el) this.midi.armLearn(el.dataset.learn);
    });

    this.hud.querySelectorAll('[data-scene]').forEach(btn => {
      btn.addEventListener('click', e => this.selectScene(+btn.dataset.scene, { immediate: e.shiftKey }));
    });

    document.getElementById('btn-tap').addEventListener('click', () => this.tapTempo());
    document.getElementById('btn-bpm-auto').addEventListener('click', () => {
      this.tempo?.clearManual();
      this.refreshTransport();
    });
    document.getElementById('quant-select').addEventListener('change', e => {
      State.quantize = e.target.value;
      saveSettingsSoon();
    });
    document.getElementById('btn-blackout').addEventListener('click', () => this.setBlackout(!State.blackout));
    document.getElementById('btn-panic').addEventListener('click', () => this.panicReset());
    this.generator=document.getElementById('generator-id');
    document.getElementById('manual-motion').onchange=e=>{
      State.manualMotion=e.target.checked;
      saveSettingsSoon();
    };
    this.generator.onchange=()=>this.syncGenerator();
    this.genInputs = this.hud.querySelectorAll('[data-gen]');
    for (const el of this.genInputs) el.onchange=()=>{
      this.director.touch(this.generator.value,120);
      applyCommand(State,{id:this.generator.value,type:'configure',values:{
        [el.dataset.gen]:el.tagName==='SELECT' ? el.value : el.valueAsNumber
      }});
      this.syncGenerator();
      saveSettingsSoon();
    };
    document.getElementById('generator-reset').onclick=()=>{
      this.director.touch(this.generator.value,120);
      applyCommand(State,{id:this.generator.value,type:'restart'});
    };
    document.getElementById('graphics-profile').onchange=e=>{
      State.profile=e.target.value;
      State.fpsCap=graphics[State.profile].fps;
      State.quality=1;
      this.engine.resetAdaptive();
      this.syncFxControls();
      this.markCustom();
      saveSettingsSoon();
    };
    document.getElementById('btn-autoq').addEventListener('click', () => {
      State.autoQuality = !State.autoQuality;
      this.engine.applyQuality();
      this.syncTransportControls();
      saveSettingsSoon();
    });

    // --- Mezclador A/B y transiciones ---
    document.getElementById('mix-a').addEventListener('change', e => {
      const idx = +e.target.value;
      if (!Number.isInteger(idx) || idx === State.sceneA) return;
      this.scheduler?.cancel();
      this.engine.hardCut(idx);
      this.engine.applyScenePalette?.(idx);
      this.syncSceneButtons();
      this.mixCache = '';
      this.syncMixerUI();
      this.updatePendingUI();
      saveSettingsSoon();
    });
    document.getElementById('mix-b').addEventListener('change', e => {
      const idx = +e.target.value;
      if (idx < 0) {
        State.sceneB = -1;
        State.crossfade = 0;
        State.mixAnimating = false;
        this.engine.transition.active = false;
      } else if (idx !== State.sceneA) {
        this.engine.selectB(idx);
      }
      this.mixCache = '';
      this.syncMixerUI();
      this.syncSliders();
      saveSettingsSoon();
    });
    document.getElementById('btn-mix-swap').addEventListener('click', () => {
      if (this.engine.swapMix()) {
        this.syncSceneButtons();
        this.syncMixerUI();
        saveSettingsSoon();
      }
    });
    document.getElementById('btn-mix-reset').addEventListener('click', () => {
      this.engine.resetMixer();
      this.syncSceneButtons();
      this.syncMixerUI();
      this.syncSliders();
    });
    document.getElementById('btn-mix-auto').addEventListener('click', () => this.autoTransition());
    document.getElementById('transition-select').addEventListener('change', e => {
      State.transition = e.target.value;
      document.getElementById('look-duration').value = State.transition;
      saveSettingsSoon();
    });
    document.getElementById('transition-mode').addEventListener('change', e => {
      State.transitionMode = e.target.value;
      saveSettingsSoon();
    });

    // --- Rack de FX ---
    this.hud.addEventListener('click', e => {
      const btn = e.target?.closest?.('[data-fx-toggle]');
      if (btn) this.director.touch('fx.'+btn.dataset.fxToggle);
      if (!btn) return;
      const key = btn.dataset.fxToggle;
      this.lookPanel.cancel();
      const def = FX_RACK.find(d => d.key === key);
      const current = State.fx[key] || 0;
      State.fx[key] = current > 0.001 ? 0 : (def?.def ?? 0.5);
      this.syncFxRackUI();
      this.markCustom();
      saveSettingsSoon();
    });

    // --- Moduladores ---
    const modList = document.getElementById('mod-list');
    const handleModChange = e => {
      const el = e.target;
      const row = el.closest?.('[data-mod-id]');
      if (!row) return;
      const id = row.dataset.modId;
      const field = el.dataset.modField;
      if (!field) return;
      let value;
      if (el.type === 'checkbox') value = el.checked;
      else if (['source', 'shape', 'target', 'curve'].includes(field)) value = el.value;
      else value = +el.value;
      const patch = { [field]: value };
      this.modulators.updateRoute(id, patch, State);
      if (field === 'enabled') row.classList.toggle('off', !value);
      if (field === 'source' || field === 'shape' || field === 'steps') {
        this.renderModsList();
      } else if (field === 'amount' || field === 'rate') {
        const label = row.querySelector(`[data-mod-label="${field}"]`);
        if (label) label.innerText = this.fmt(value);
      } else if (field === 'target') {
        this.syncSliders();
      }
      saveSettingsSoon();
    };
    modList.addEventListener('input', e => {
      if (e.target.matches?.('input[type="range"]')) handleModChange(e);
    });
    modList.addEventListener('change', e => {
      if (!e.target.matches?.('input[type="range"]')) handleModChange(e);
    });
    modList.addEventListener('click', e => {
      const btn = e.target.closest?.('[data-mod-action="remove"]');
      if (!btn) return;
      const row = btn.closest('[data-mod-id]');
      if (!row) return;
      this.modulators.removeRoute(row.dataset.modId, State);
      this.renderModsList();
      this.syncSliders();
      saveSettingsSoon();
    });
    document.getElementById('btn-mod-add').addEventListener('click', () => {
      const route = this.modulators.addRoute({
        source: 'lfo',
        shape: 'sine',
        target: 'fx.feedback',
        amount: 0.35,
        rate: 1
      }, State);
      if (!route) return;
      this.renderModsList();
      saveSettingsSoon();
    });
    document.getElementById('btn-mod-clear').addEventListener('click', () => {
      this.modulators.clear(State);
      this.renderModsList();
      this.syncSliders();
      saveSettingsSoon();
    });

    // --- Show: proyecto, snapshots y playlist ---
    document.getElementById('project-name').addEventListener('input', e => {
      State.projectName = (e.target.value || 'VJules.K Show').slice(0, 60);
      saveSettingsSoon();
    });
    document.getElementById('btn-project-export').addEventListener('click', () => {
      const data = this.buildProjectData();
      const safe = (State.projectName || 'vjulesk-show')
        .toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '') || 'vjulesk-show';
      downloadProjectFile(data, `${safe}.json`);
      this.setProjectStatus('Proyecto exportado.');
    });
    document.getElementById('btn-project-import').addEventListener('click', () => {
      document.getElementById('project-loader')?.click();
    });
    document.getElementById('project-loader').addEventListener('change', async e => {
      const file = e.target.files?.[0];
      if (!file) return;
      try {
        const data = await readProjectFile(file);
        if (this.applyProjectData(data)) this.setProjectStatus(`Proyecto importado: ${file.name}`);
      } catch (err) {
        this.setProjectStatus('Error: ' + (err.message || err), true);
      }
      e.target.value = '';
    });
    document.getElementById('btn-project-autosave').addEventListener('click', () => {
      const saved = saveAutosave({ midiMap: this.midi.exportMap() });
      this.setProjectStatus(saved ? 'Autosave guardado.' : 'No se pudo guardar. Exportá el proyecto como JSON.', !saved);
    });
    const restore = previous => {
      const data = loadAutosave(previous);
      if (!data) {
        this.setProjectStatus('No hay autosave guardado todavía.', true);
        return;
      }
      if (this.applyProjectData(data)) this.setProjectStatus(previous ? 'Sesión anterior recuperada.' : 'Autosave restaurado.');
    };
    document.getElementById('btn-project-restore').addEventListener('click', () => restore(false));
    document.getElementById('btn-project-previous').addEventListener('click', () => restore(true));
    document.getElementById('snapshot-btns').addEventListener('click', e => {
      const saveBtn = e.target.closest?.('[data-snapshot-save]');
      if (saveBtn) {
        this.saveSnapshotSlot(+saveBtn.dataset.snapshotSave);
        return;
      }
      const loadBtn = e.target.closest?.('[data-snapshot-load]');
      if (loadBtn) {
        this.loadSnapshotSlot(+loadBtn.dataset.snapshotLoad);
      }
    });
    document.getElementById('btn-pl-add').addEventListener('click', () => {
      if (!this.playlist) return;
      if (this.playlist.addItem(State.curScene, 4)) {
        this.syncPlaylistState();
        this.syncPlaylistUI();
      }
    });
    document.getElementById('btn-pl-toggle').addEventListener('click', () => {
      this.playlist?.toggle(this.tempo?.beats || 0);
      this.syncPlaylistUI();
    });
    document.getElementById('btn-pl-prev').addEventListener('click', () => {
      this.playlist?.prev(this.tempo?.beats || 0);
      this.syncPlaylistUI();
    });
    document.getElementById('btn-pl-next').addEventListener('click', () => {
      this.playlist?.next(this.tempo?.beats || 0);
      this.syncPlaylistUI();
    });
    document.getElementById('pl-loop').addEventListener('change', e => {
      if (!this.playlist) return;
      this.playlist.loop = e.target.checked;
      this.syncPlaylistState();
    });
    const plList = document.getElementById('playlist-list');
    const handlePlaylistChange = e => {
      const el = e.target;
      const row = el.closest?.('[data-pl-index]');
      if (!row || !el.dataset.plField) return;
      const index = +row.dataset.plIndex;
      if (el.dataset.plField === 'scene') this.playlist.updateItem(index, { scene: +el.value });
      else if (el.dataset.plField === 'bars') this.playlist.updateItem(index, { bars: +el.value });
      this.syncPlaylistState();
      this.syncPlaylistUI();
    };
    plList.addEventListener('change', e => {
      if (e.target.matches?.('[data-pl-field]')) handlePlaylistChange(e);
    });
    plList.addEventListener('click', e => {
      const btn = e.target.closest?.('[data-pl-action="remove"]');
      if (!btn) return;
      const row = btn.closest('[data-pl-index]');
      if (!row) return;
      this.playlist.removeItem(+row.dataset.plIndex);
      this.syncPlaylistState();
      this.syncPlaylistUI();
    });

    // --- MIDI avanzado ---
    document.getElementById('btn-midi-pickup').addEventListener('click', e => {
      const on = this.midi.setPickup(!this.midi.pickupEnabled);
      this.updateMidiUI();
      this.setMidiStatus(on ? 'Pickup/takeover activado: mové el control hasta enganchar el valor.' : 'Pickup/takeover desactivado.');
    });
    document.getElementById('btn-midi-bank').addEventListener('click', () => {
      this.midi.nextBank();
      this.updateMidiUI();
    });

    this.hud.querySelectorAll('[data-relief]').forEach(el => {
      const key = el.dataset.relief;
      el.addEventListener(el.type === 'range' ? 'input' : 'change', () => {
        State.relief[key] = el.type === 'range' ? +el.value : el.value.trim();
        this.lookPanel.cancel();
        if (el.type === 'range') document.getElementById(`relief-${key}`).textContent = el.value;
        saveSettingsSoon();
      });
    });
    document.getElementById('relief-restore').addEventListener('click', () => {
      const defaults = reliefConfig();
      for (const key in RELIEF_SOURCES) State.relief[key] = defaults[key];
      this.syncRelief();
      saveSettingsSoon();
    });
    this.hud.querySelectorAll('[data-vaso]').forEach(btn => {
      btn.addEventListener('click', () => this.setDance(btn.dataset.vaso === 'dance'));
    });

    // Un solo listener para sliders rápidos, avanzados, rack FX y crossfader.
    this.hud.querySelectorAll('input[data-kind]').forEach(el => {
      el.addEventListener('input', () => {
        const key = el.dataset.key;
        const value = +el.value;
        const kind = el.dataset.kind;
        this.director.touch(kind==='fxrack'?'fx.'+key:key);
        if (kind !== 'mix') this.lookPanel.cancel();
        if (kind === 'param') {
          State.params[key] = value;
        } else if (kind === 'fxrack') {
          State.fx[key] = value;
          this.setFxRackLabel(key);
        } else if (kind === 'mix') {
          this.engine.setManualCrossfade(value);
          this.syncMixerUI();
          this.setLabel(key, State.crossfade);
          this.markCustom();
          return;
        } else {
          State[key] = value;
        }
        this.markCustom();
        this.setLabel(key, value);
        if (kind === 'fxrack') {
          const btn = this.hud.querySelector(`[data-fx-toggle="${key}"]`);
          if (btn) btn.classList.toggle('active', value > 0.001);
        }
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
      btn.innerText = 'Guardado';
      setTimeout(() => (btn.innerText = 'Guardar ajustes'), 1200);
    });

    document.getElementById('btn-reset').addEventListener('click', () => {
      this.modulators?.clear(State);
      this.lookPanel.looks.reset();
      this.analyzer.sectionDemo = false;
      resetSettings();
      this.playlist?.setData(State.playlist);
      this.scheduler?.cancel();
      this.setBlackout(false);
      this.engine.resetMixer();
      this.engine.resetAdaptive();
      this.syncAll();
      this.syncSceneButtons();
      this.updatePendingUI();
    });

    document.getElementById('btn-audio-win').addEventListener('click', async () => {
      try {
        await this.capture.captureSystem();
      } catch (e) { alert(e.message || e); }
    });

    const connectInput = async mode => {
      try {
        const id = document.getElementById('dev-select').value;
        await this.capture.captureInput(id, mode);
        await this.refreshDevices();
      } catch (e) { alert(e.message || e); }
    };
    document.getElementById('btn-audio-mic').addEventListener('click', () => connectInput('input'));
    document.getElementById('btn-audio-line').addEventListener('click', () => connectInput('line'));

    document.getElementById('btn-audio-recal').addEventListener('click', () => {
      this.analyzer?.resetCalibration();
    });

    document.getElementById('btn-audio-stop').addEventListener('click', () => {
      this.capture.stop();
    });

    document.getElementById('btn-out').addEventListener('click', () => {
      this.outputSync.openOutput(() => {
        document.getElementById('btn-out').classList.add('active');
        document.getElementById('btn-prev').innerText = 'Vista previa: OFF';
        document.getElementById('btn-prev').style.display = '';
      });
    });

    document.getElementById('btn-prev').addEventListener('click', () => {
      State.showPreview = !State.showPreview;
      document.getElementById('btn-prev').innerText = 'Vista previa: ' + (State.showPreview ? 'ON' : 'OFF');
      document.getElementById('canvas-container').style.visibility = State.showPreview ? 'visible' : 'hidden';
    });

    document.getElementById('btn-midi').addEventListener('click', () => {
      this.midi.connect().catch(e => alert(e.message || e));
    });

    document.getElementById('btn-midi-learn').addEventListener('click', e => {
      this.learnMode = !this.learnMode;
      if (!this.learnMode) this.midi.learningTarget = null;
      e.target.innerText = 'MIDI Learn: ' + (this.learnMode ? 'ON (tocá un control)' : 'OFF');
      e.target.classList.toggle('active', this.learnMode);
    });

    const strobe = this.strobe;
    const flashBtn = document.getElementById('btn-flash');
    const flashOn = () => (strobe.style.opacity = flashLimit(State));
    const flashOff = () => (strobe.style.opacity = 0);
    flashBtn.addEventListener('pointerdown', flashOn);
    flashBtn.addEventListener('pointerup', flashOff);
    flashBtn.addEventListener('pointercancel', flashOff);
    flashBtn.addEventListener('pointerleave', flashOff);
    addEventListener('blur', flashOff);

    document.getElementById('btn-inv').addEventListener('click', () => {
      State.inverted = !State.inverted;
      document.getElementById('stage').classList.toggle('inverted', State.inverted);
      document.getElementById('btn-inv').classList.toggle('active', State.inverted);
    });
    document.getElementById('btn-hide-txt').addEventListener('click', () => {
      this.vjText.style.display = this.vjText.style.display === 'none' ? 'inline-block' : 'none';
      this.syncTextVisibility();
    });
    document.getElementById('btn-pulse-txt').addEventListener('click', e => {
      State.textPulse = !State.textPulse;
      e.currentTarget.classList.toggle('active', State.textPulse);
      if (!State.textPulse) this.vjText.style.transform = this.vjImage.style.transform = 'scale(1)';
      saveSettingsSoon();
    });

    for (const button of this.hud.querySelectorAll('[data-patio]')) {
      button.addEventListener('click', () => this.setPatioLevel(+button.dataset.patio));
    }
    for (const key of ['visible', 'text', 'color']) {
      document.getElementById(`flag-${key}`).addEventListener('input', e => {
        State.houseFlag[key] = key === 'visible' ? e.target.checked : e.target.value;
        saveSettingsSoon();
      });
    }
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
      this.lookPanel.cancel();
      State.paletteMode = e.target.value;
      State.autoPalette = null;
      if (State.paletteMode !== 'auto') State.setPalette(State.paletteMode);
      else this.engine.setScene(State.curScene);
      saveSettingsSoon();
    });

    document.getElementById('btn-auto').addEventListener('click', () => this.toggleAuto());
    document.getElementById('btn-follow').onclick = () => {
      State.followMusic = !State.followMusic;
      State.musicMacros = null;
      this.analyzer.structure.clearAccents();
      this.syncMusic();
      saveSettingsSoon();
    };
    document.getElementById('music-amount').oninput = e => {
      State.musicAmount = +e.target.value / 100;
      this.syncMusic();
      saveSettingsSoon();
    };
    document.getElementById('section-demo').onclick = () => {
      if (this.capture.ready) return;
      this.analyzer.sectionDemo = !this.analyzer.sectionDemo;
      this.analyzer.structure.reset(this.analyzer.sourceKey);
      this.syncMusic();
    };

    addEventListener('keydown', e => {
      const tag = e.target?.tagName;
      if (e.repeat || e.ctrlKey || e.metaKey) return;
      if (e.code !== 'Escape' && ((tag === 'INPUT' && e.target.type !== 'range') || tag === 'SELECT' || tag === 'TEXTAREA' || tag === 'AUDIO' || e.target?.isContentEditable)) return;

      if (e.altKey && /^Digit[1-4]$/.test(e.code)) {
        e.preventDefault();
        const slot = +e.code.slice(5);
        if (e.shiftKey) this.saveSnapshotSlot(slot);
        else this.loadSnapshotSlot(slot);
        return;
      }

      if ((e.key === '+' || e.key === '-') && (State.sceneA === 11 || State.sceneB === 11)) {
        this.setPatioLevel(State.patioLevel + (e.key === '+' ? 1 : -1));
        return;
      }
      switch (e.code) {
        case 'KeyI': return this.lookPanel.trigger('impact');
        case 'KeyG': return this.lookPanel.trigger('frozen');
        case 'KeyR': return this.lookPanel.trigger('burst');
        case 'KeyD':
          if (State.sceneA === 9 || State.sceneB === 9) this.setDance(!State.vasoDance);
          return;
        case 'KeyH':
          togglePanel();
          return;
        case 'KeyA':
          this.toggleAuto();
          return;
        case 'Space':
          e.preventDefault();
          strobe.style.opacity = flashLimit(State);
          return;
        case 'KeyF':
          document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen();
          return;
        case 'KeyT':
          this.tapTempo();
          return;
        case 'KeyB':
          this.setBlackout(!State.blackout);
          return;
        case 'KeyX':
          this.autoTransition();
          return;
        case 'Escape':
          this.panicReset();
          return;
      }

      let n = -1;
      if (/^Digit[1-9]$/.test(e.code)) n = +e.code.slice(5) - 1;
      else if (e.code === 'Digit0') n = 9;
      else if (e.code === 'KeyQ') n = 10;
      else if (e.code === 'KeyW') n = 11;
      else if (e.code === 'KeyE') n = 12;
      else {
        const index=works.findIndex(w=>w.key && 'Key'+w.key===e.code);
        if(index>=0) n=legacyCount+index;
      }
      if (n >= 0 && n < this.engine.scenes.length) this.selectScene(n, { immediate: e.shiftKey });
    });
    addEventListener('keyup', e => { if (e.code === 'Space') strobe.style.opacity = 0; });
  }

  selectPreset(id) {
    this.lookPanel.cancel();
    this.modulators?.restore(State);
    if (!applyPreset(id)) return;
    this.director.touch('look',30);
    State.autoPalette = null;
    if (State.paletteMode === 'auto') this.engine.setScene(State.curScene);
    this.engine.applyQuality();
    this.syncAll();
  }

  toggleAuto() {
    this.director.dispatch('mode',State.auto?'manual':'auto');
    this.syncAutoButtons();
    this.syncMusic();
  }

  // Auto-transición a la próxima escena (tecla X / pad MIDI).
  autoTransition() {
    const count = this.engine.scenes.length;
    if (count < 2) return;
    const next = (State.curScene + 1) % count;
    this.selectScene(next);
  }

  handleMidiAction(action, val) {
    if (typeof action !== 'string') return;
    if (action.startsWith('live:')) return this.lookPanel.trigger(action.slice(5));
    if (/^look:[0-6]$/.test(action)) return this.lookPanel.launch(+action.slice(5));
    if (action.startsWith('snapshot:save:')) {
      this.saveSnapshotSlot(+action.slice(14));
      return;
    }
    if (action.startsWith('snapshot:')) {
      this.loadSnapshotSlot(+action.slice(9));
      return;
    }
    if (action === 'playlist:next') {
      this.playlist?.next(this.tempo?.beats || 0);
      this.syncPlaylistUI();
      return;
    }
    if (action === 'playlist:prev') {
      this.playlist?.prev(this.tempo?.beats || 0);
      this.syncPlaylistUI();
      return;
    }
    if (action === 'playlist:toggle') {
      this.playlist?.toggle(this.tempo?.beats || 0);
      this.syncPlaylistUI();
      return;
    }
    if (action === 'transition:next') {
      this.autoTransition();
      return;
    }
    if (action === 'bank') {
      this.updateMidiUI();
      return;
    }
    // Acciones de parámetros especiales por MIDI (norm 0..1).
    if (action.startsWith('fx:') && val !== undefined) {
      const key = action.slice(3);
      this.director.touch('fx.'+key);
      State.fx[key] = Math.min(1, Math.max(0, +val || 0));
      this.syncFxRackUI();
      return;
    }
  }

  saveSnapshotSlot(slot) {
    const data = saveSnapshot(slot, { midiMap: this.midi.exportMap() });
    if (!data) {
      this.setProjectStatus('No se pudo guardar el snapshot. Exportá el proyecto como JSON.', true);
      return;
    }
    this.syncSnapshotUI();
    this.setProjectStatus(`Snapshot ${slot} guardado.`);
    saveSettingsSoon();
  }

  loadSnapshotSlot(slot) {
    const data = loadSnapshot(slot);
    if (!data) {
      this.setProjectStatus(`Snapshot ${slot} vacío. Guardalo con Alt+Shift+${slot}.`, true);
      return;
    }
    if (this.applyProjectData(data, { snapshot: true })) {
      this.setProjectStatus(`Snapshot ${slot} cargado.`);
    }
  }

  buildProjectData() {
    return serializeProject({ midiMap: this.midi.exportMap() });
  }

  setProjectStatus(text, error = false) {
    const el = document.getElementById('project-status');
    if (!el) return;
    el.innerText = text;
    el.style.color = error ? '#ff6b8a' : '';
  }

  // Aplica un proyecto/snapshot y refresca toda la UI y los subsistemas.
  applyProjectData(data, { snapshot = false } = {}) {
    const hooks = {
      snapshot,
      beforeApply: () => {
        this.lookPanel?.looks.reset();
        this.modulators?.restore(State);
      },
      onBpm: (bpm, source) => {
        if (!this.tempo || this.tempo.manualSource === 'midi') return;
        if (source === 'auto' || source === 'midi') this.tempo.clearManual();
        else this.tempo.setBpm(bpm, 'project');
      },
      onModulators: routes => {
        this.modulators?.setRoutes(routes, State);
      },
      onPlaylist: playlist => {
        this.playlist?.setData(playlist);
        if (this.playlist) State.playlist = this.playlist.toJSON();
      },
      onMidiMap: map => {
        this.midi?.importMap(map);
        this.updateMidiUI();
      },
      onMix: (a, b, fade, current) => {
        this.scheduler?.cancel();
        this.engine.applyRemoteMix(a, b, fade);
        State.curScene = current;
        this.engine.applyScenePalette(current);
      },
      onScene: (idx, opts) => {
        this.scheduler?.cancel();
        if (idx === State.curScene && State.sceneB >= 0) this.engine.hardCut(idx);
        const cut = !!opts?.cut && !snapshot;
        if (snapshot && State.transition === 'cut') {
          State.transition = '1beat';
          this.applyScene(idx, { immediate: false });
          State.transition = 'cut';
        } else {
          this.applyScene(idx, { immediate: cut });
        }
      },
      onSync: () => {
        if (!snapshot) this.engine.applyQuality();
        this.syncAll();
      },
      onApplied: () => {
        this.syncSceneButtons();
        this.syncMixerUI();
        this.updatePendingUI();
      }
    };
    const ok = applyProject(data, hooks);
    if (ok) {
      this.director?.touch('look',30);
      this.director?.touch('scene',30);
      saveSettingsSoon();
    }
    return ok;
  }

  selectScene(idx, { immediate = false } = {}) {
    this.director.touch('scene',30);
    if (!Number.isInteger(idx) || idx < 0 || idx >= this.engine.scenes.length) return;
    if (immediate || !this.scheduler) {
      this.scheduler?.cancel();
      this.applyScene(idx);
      return;
    }
    this.scheduler.request(idx);
    this.updatePendingUI();
  }

  // Aplica el cambio ya (lo llama el scheduler cuando vence la cuantización).
  applyScene(idx, opts = {}) {
    if (!Number.isInteger(idx) || idx < 0 || idx >= this.engine.scenes.length) return;
    this.engine.setScene(idx, opts);
    this.syncSceneButtons();
    this.syncMixerUI();
    this.updatePendingUI();
  }

  setPatioLevel(level) {
    State.patioLevel = Math.min(PATIO_LEVELS.length, Math.max(1, level));
    this.syncSceneButtons();
    saveSettingsSoon();
  }

  syncSceneButtons() {
    this.fusionPanel?.sync();
    this.studioPanel?.sync();
    this.hud.querySelectorAll('[data-study]').forEach(btn=>
      btn.classList.toggle('active',btn.dataset.study===workAt(State.curScene)?.id));
    if (this.generator && this.genScene!==State.curScene) {
      this.genScene=State.curScene;
      const spec=byScene.get(State.curScene);
      if (spec) this.generator.value=spec.id;
      this.syncGenerator();
    }
    if (this.lookPanel && this.lookPanel.scene !== State.curScene) this.lookPanel.refresh();
    this.hud.querySelectorAll('[data-vaso]').forEach(btn => {
      const active = (btn.dataset.vaso === 'dance') === State.vasoDance;
      btn.classList.toggle('active', active);
      btn.setAttribute('aria-pressed', String(active));
    });
    this.hud.querySelectorAll('[data-patio]').forEach(b => {
      const active = +b.dataset.patio === State.patioLevel;
      b.classList.toggle('active', active);
      b.setAttribute('aria-pressed', String(active));
    });
    this.hud.querySelectorAll('[data-scene]').forEach((b, i) => {
      b.classList.toggle('active', i === State.curScene);
      b.setAttribute('aria-pressed', String(i === State.curScene));
    });
    this.hud.querySelectorAll('[data-scene-card]').forEach((card, i) => {
      card.classList.toggle('active', i === State.curScene);
    });
  }

  tapTempo() {
    this.tempo?.tap();
    this.refreshTransport();
  }

  refreshTransport() {
    this.transportLast = 0;
    this.updateTransport(0);
  }

  setBlackout(on) {
    State.blackout = !!on;
    if (on) this.strobe.style.opacity=0;
    this.blackoutEl?.classList.toggle('on', State.blackout);
    const btn = document.getElementById('btn-blackout');
    if (btn) {
      btn.classList.toggle('active', State.blackout);
      btn.setAttribute('aria-pressed', String(State.blackout));
    }
  }

  panicReset() {
    this.director.dispatch('mode','manual');
    State.followMusic = false;
    State.musicMacros = null;
    this.analyzer.sectionDemo = false;
    this.lookPanel?.looks.reset();
    this.scheduler?.cancel();
    this.modulators?.clear(State);
    this.playlist?.stop();
    this.setBlackout(false);
    this.strobe.style.opacity = 0;
    State.inverted = false;
    document.getElementById('stage').classList.remove('inverted');
    State.auto = false;
    State.autoScenes = false;
    State.autoPalette = null;
    State.paletteMode = 'auto';
    State.autoQuality = true;
    State.params.hue = 0;
    State.params.sat = 1;
    State.params.hueSpd = 0;
    applyPreset('club');
    State.textPulse = true;
    this.vjText.style.display = 'inline-block';
    this.vjImage.style.display = this.vjImage.getAttribute('src') ? 'block' : 'none';
    this.hud.classList.remove('hidden');
    this.hud.inert = false;
    document.getElementById('btn-show-panel').hidden = true;
    this.engine.resetMixer();
    this.engine.setScene(State.curScene);
    this.engine.resetAdaptive();
    this.syncAll();
    this.syncSceneButtons();
    this.updatePendingUI();
    saveSettings();
  }

  syncTextVisibility() {
    document.getElementById('btn-hide-txt').textContent = this.vjText.style.display === 'none' ? 'Mostrar texto' : 'Ocultar texto';
  }

  syncRelief() {
    this.hud.querySelectorAll('[data-relief]').forEach(el => {
      const key = el.dataset.relief;
      el.value = State.relief[key];
      if (el.type === 'range') document.getElementById(`relief-${key}`).textContent = el.value;
    });
  }

  syncAll() {
    this.fusionPanel?.sync();
    this.studioPanel?.sync();
    this.syncGenerator();
    this.syncMusic();
    this.lookPanel?.refresh();
    this.syncRelief();
    this.syncSceneButtons();
    this.syncTextVisibility();
    document.getElementById('btn-inv').classList.toggle('active', State.inverted);
    document.getElementById('transition-select').value = State.transition;
    document.getElementById('transition-mode').value = State.transitionMode;
    this.syncSliders();
    this.syncPresetButtons();
    this.syncFxControls();
    this.syncFxRackUI();
    this.syncMixerUI();
    this.syncPaletteSelect();
    this.syncTextControls();
    this.applyTextVisuals();
    this.syncAutoButtons();
    this.syncTransportControls();
    this.renderModsList();
    this.syncPlaylistUI();
    this.syncSnapshotUI();
    this.updateMidiUI();
    const name = document.getElementById('project-name');
    if (name) name.value = State.projectName || 'VJules.K Show';
    const plLoop = document.getElementById('pl-loop');
    if (plLoop) plLoop.checked = this.playlist?.loop !== false;
  }

  syncTransportControls() {
    const quant = document.getElementById('quant-select');
    if (quant) quant.value = State.quantize;
    const autoq = document.getElementById('btn-autoq');
    if (autoq) {
      autoq.innerText = 'Resolución adaptativa: ' + (State.autoQuality ? 'ON' : 'OFF');
      autoq.classList.toggle('active', State.autoQuality);
    }
    this.setBlackout(State.blackout);
    this.refreshTransport();
  }

  setDance(enabled) {
    State.vasoDance = enabled;
    this.syncSceneButtons();
    saveSettingsSoon();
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
    this.hud.querySelectorAll('input[data-kind="fxrack"]').forEach(el => {
      const key = el.dataset.key;
      el.value = State.fx?.[key] ?? 0;
      this.setFxRackLabel(key);
    });
    this.hud.querySelectorAll('input[data-kind="mix"]').forEach(el => {
      el.value = State.crossfade;
      this.setLabel('crossfade', State.crossfade);
    });
  }

  setFxRackLabel(key) {
    const value = +(State.fx?.[key] || 0);
    this.hud.querySelectorAll(`[data-fx-label="${key}"]`).forEach(el => {
      el.innerText = this.fmt(value);
    });
  }

  syncFxRackUI() {
    if (State.isOutput) return;
    this.hud.querySelectorAll('input[data-kind="fxrack"]').forEach(el => {
      const key = el.dataset.key;
      el.value = State.fx?.[key] ?? 0;
      this.setFxRackLabel(key);
    });
    this.hud.querySelectorAll('[data-fx-toggle]').forEach(btn => {
      btn.classList.toggle('active', (State.fx?.[btn.dataset.fxToggle] || 0) > 0.001);
    });
  }

  syncMixerUI() {
    if (State.isOutput) return;
    const a = State.sceneA;
    const b = State.sceneB;
    const cf = +(State.crossfade || 0);
    const sig = `${a}|${b}|${cf.toFixed(2)}`;
    if (sig === this.mixCache) return;
    this.mixCache = sig;
    if(this.fusionPanel){
      document.getElementById('fusion-source').value=b;
      document.getElementById('fusion-fade').disabled=b<0;
      document.getElementById('fusion-fade').value=cf;
    }
    const selA = document.getElementById('mix-a');
    if (selA) selA.value = String(a);
    const selB = document.getElementById('mix-b');
    if (selB) selB.value = String(b >= 0 ? b : -1);
    const range = this.hud.querySelector('input[data-kind="mix"]');
    if (range) range.value = cf;
    this.setLabel('crossfade', cf);
  }

  renderModsList() {
    const list = document.getElementById('mod-list');
    if (!list) return;
    list.innerHTML = this.modsHTML();
  }

  syncSnapshotUI() {
    const el = document.getElementById('snapshot-btns');
    if (el) el.innerHTML = this.snapshotButtonsHTML();
  }

  syncPlaylistState() {
    if (!this.playlist) return;
    State.playlist = this.playlist.toJSON();
    saveSettingsSoon();
  }

  syncPlaylistUI() {
    if (!this.playlist) return;
    const items = this.playlist.items;
    const sig = JSON.stringify({ i: items, idx: this.playlist.index, playing: this.playlist.playing, loop: this.playlist.loop });
    if (sig === this.playlistCache) return;
    this.playlistCache = sig;
    const list = document.getElementById('playlist-list');
    if (list) list.innerHTML = this.playlistHTML();
    const toggle = document.getElementById('btn-pl-toggle');
    if (toggle) {
      toggle.textContent = this.playlist.playing ? 'Detener' : 'Iniciar';
      toggle.classList.toggle('active', this.playlist.playing);
    }
    for (const btn of this.hud.querySelectorAll('.playlist-controls button')) btn.disabled = !items.length;
    const loop = document.getElementById('pl-loop');
    if (loop) loop.checked = this.playlist.loop !== false;
  }

  updateMidiUI() {
    if (!this.midi) return;
    const pickupBtn = document.getElementById('btn-midi-pickup');
    if (pickupBtn) {
      pickupBtn.innerText = 'Pickup: ' + (this.midi.pickupEnabled ? 'ON' : 'OFF');
      pickupBtn.classList.toggle('active', this.midi.pickupEnabled);
    }
    const bankBtn = document.getElementById('btn-midi-bank');
    if (bankBtn) bankBtn.innerText = `Banco MIDI: ${(this.midi.bankIndex || 0) + 1}/4`;
  }

  setMidiStatus(msg) {
    const el = document.getElementById('midi-status');
    if (el) el.innerText = msg;
  }

  syncGenerator() {
    for (const el of this.genInputs) el.value=State[this.generator.value][el.dataset.gen];
  }

  syncFxControls() {
    document.getElementById('graphics-profile').value=State.profile;
    this.hud.querySelectorAll('select[data-kind="fx"]').forEach(el => {
      if (el.dataset.key==='fpsCap') {
        el.disabled=State.profile==='eco';
        if (el.disabled) { el.value='30'; return; }
      }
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
    document.getElementById('flag-visible').checked = State.houseFlag.visible;
    document.getElementById('flag-text').value = State.houseFlag.text;
    document.getElementById('flag-color').value = State.houseFlag.color;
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
    const c = this.textColorScratch.copy(State.colors[2])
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

  syncMusic() {
    this.fusionPanel?.syncMode();
    const button = document.getElementById('btn-follow');
    button.classList.toggle('active', State.followMusic);
    button.setAttribute('aria-pressed', String(State.followMusic));
    button.textContent = State.followMusic ? 'Seguir música: ON' : 'Seguir música: OFF';
    const amount = Math.round(State.musicAmount * 100);
    document.getElementById('music-amount').value = amount;
    document.getElementById('music-value').textContent = `${amount}%`;
    const demo = document.getElementById('section-demo');
    demo.hidden = !!this.capture.ready;
    demo.classList.toggle('active', this.analyzer.sectionDemo);
    demo.setAttribute('aria-pressed', String(this.analyzer.sectionDemo));
  }

  updateMusic() {
    const { section, level } = this.analyzer.structure;
    const strip = this.musicStrip ??= {
      label: document.getElementById('section-name'),
      level: document.querySelector('#section-level i'),
      beats: document.querySelectorAll('#section-beats i')
    };
    const unsure=this.analyzer.structure.confidence<.5 && section!=='calibrating';
    if (strip.section !== section || strip.unsure!==unsure) {
      strip.unsure=unsure;
      strip.section = section;
      strip.label.textContent = SECTIONS[section]+(unsure?' ?':'');
      strip.label.dataset.section = section;
    }
    if (strip.ready !== this.capture.ready) {
      strip.ready = this.capture.ready;
      this.syncMusic();
    }
    strip.level.style.transform = `scaleX(${Math.min(1, level * 1.6)})`;
    const beat = this.analyzer.music?.confidence.phase<.62?-1:Math.floor(State.barPhase * 4);
    if (beat !== strip.beat) {
      strip.beat = beat;
      strip.beats.forEach((el, i) => el.classList.toggle('lit', i === beat));
    }
  }

  syncAutoButtons() {
    this.direction?.sync();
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
    if(key.startsWith('fusion.')){
      this.fusionPanel.sync();
      saveSettingsSoon();
      return;
    }
    if(key.startsWith('art.')) {
      this.studioPanel.sync();
      saveSettingsSoon();
      return;
    }
    this.director.touch(key);
    if (key.startsWith('macro.')) return this.lookPanel.edited();
    if (key !== 'crossfade' && !key.startsWith('mod:')) this.lookPanel.cancel();
    if (key === 'crossfade') {
      this.engine.setManualCrossfade(value);
      this.mixCache = '';
      this.syncMixerUI();
      this.setLabel('crossfade', State.crossfade);
      this.markCustom();
      saveSettingsSoon();
      return;
    }
    if (key.startsWith('fx.')) {
      this.syncSingleFx(key.slice(3), value);
      return;
    }
    if (key.startsWith('mod:')) {
      const id = key.split(':')[1];
      const amount = +(-3 + Math.min(1, Math.max(0, +value || 0)) * 6).toFixed(2);
      if (this.modulators?.updateRoute(id, { amount }, State)) this.renderModsList();
      this.markCustom();
      saveSettingsSoon();
      return;
    }
    const fxDef = FX_RACK.find(d => d.key === key);
    if (fxDef && !Object.prototype.hasOwnProperty.call(State.params, key) && !(key in State && typeof State[key] === 'number')) {
      this.syncSingleFx(key, value);
      return;
    }
    this.hud.querySelectorAll(`input[data-key="${key}"]`).forEach(el => {
      el.value = value;
    });
    this.setLabel(key, value);
    this.markCustom();
    saveSettingsSoon();
  }

  syncSingleFx(key, value) {
    this.director.touch('fx.'+key);
    if (!State.fx) State.fx = {};
    State.fx[key] = Math.min(1, Math.max(0, +value || 0));
    this.syncFxRackUI();
    this.markCustom();
    saveSettingsSoon();
  }

  async refreshDevices() {
    try {
      const devs = await this.capture.getInputDevices();
      const sel = document.getElementById('dev-select');
      if (!sel) return;
      const current = sel.value;
      sel.replaceChildren(new Option('Dispositivo por defecto', ''),
        ...devs.map((d, i) => new Option(d.label || 'Entrada ' + (i + 1), d.deviceId)));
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

    for (let i = 0; i < METER_KEYS.length; i++) {
      const k = METER_KEYS[i];
      const raw = k === 'tension' ? analyzer.tension : analyzer.bands[k];
      const v = Math.max(0.04, Math.min(1, raw));
      if (Math.abs(v - (this.meterValues[k] || 0)) < 0.005) continue;
      this.meterValues[k] = v;
      const el = document.getElementById('bar-' + k);
      if (el) el.style.transform = `scaleY(${v})`;
    }
  }

  // BPM, calidad adaptativa y cuenta regresiva de la escena encolada (20 Hz).
  updateTransport(minInterval = 50) {
    if (State.isOutput) return;
    const now = performance.now();
    if (now - this.transportLast < minInterval) return;
    this.transportLast = now;
    this.direction.tick(now);
    this.studioPanel.tick(now);
    this.fusionPanel.syncMode();
    if(State.fusion.enabled && this.fusionPanel.root.open && this.fusionPanel.root.parentElement.classList.contains('active'))this.fusionPanel.tick();
    this.updateMusic();
    updateAudioPanel(this.analyzer,now);

    const bpm = Math.round(State.bpm || 0);
    const src = State.bpmSource === 'project' ? 'show' : State.bpmSource === 'tap' ? 'tap' : State.bpmSource === 'midi' ? 'midi' : 'auto';
    const m=this.analyzer.music;
    const bpmText = m?.confidence.tempo<.62?'BPM · —':`${bpm} BPM · ${m?.source==='demo'?'demo':src}`;
    if (bpmText !== this.bpmText) {
      this.bpmText = bpmText;
      const meter = document.getElementById('bpm-meter');
      if (meter) meter.textContent = bpmText;
    }

    const output = !!this.outputSync.outWin;
    const report = this.outputSync.performanceReport;
    const fresh = report && now - report.at < 3000;
    if (output) {
      const el = document.getElementById('fps-meter');
      const fps = !fresh ? 'Salida: sin datos' : report.lost ? 'Salida: sin WebGL' :
        State.live.frozen ? 'Salida: congelada' : `Salida: ${report.fps} FPS`;
      if (el && el.textContent !== fps) el.textContent = fps;
    }
    const scale = output && fresh ? report.scale : State.renderScale;
    const bloomOff = output && fresh ? report.bloomOff : this.engine.metrics.bloomOff;
    if (document.getElementById('diagnostics').open && now-(this.diagAt || 0)>500) {
      this.diagAt=now;
      const m=output ? fresh && report : this.engine.metrics;
      document.getElementById('render-stats').textContent=m ?
        `${output?'Salida':'Local'} · ${m.width}×${m.height} · ${m.fps} FPS\n`+
        `${m.ms} ms/cuadro · máx. ${m.worst} ms (última ventana)\n`+
        `GPU: ${m.gpuMs==null?'temporizador no disponible':m.gpuMs+' ms'}\n`+
        `${m.calls} llamadas · ${m.triangles} triángulos · ${m.points} puntos\n`+
        `${m.geometries} geometrías · ${m.textures} texturas · ${m.programs} programas\n`+
        `${m.changes} cambios de calidad/tamaño · ${m.losses} pérdidas WebGL` : 'Esperando la salida…';
    }
    const quality = State.autoQuality
      ? `AUTO ${Math.round(scale * State.quality * 100)}%${bloomOff ? ' · sin bloom' : ''}`
      : `MANUAL ${Math.round(State.quality * 100)}%`;
    const qText = output ? `Salida: ${fresh ? quality : 'sin datos'}` : quality;
    if (qText !== this.qualityText) {
      this.qualityText = qText;
      const meter = document.getElementById('quality-meter');
      if (meter) meter.textContent = qText;
    }

    const micActive = this.capture.ready;
    const recal = document.getElementById('btn-audio-recal');
    if (recal && (recal.style.display !== 'none') !== micActive) {
      recal.style.display = micActive ? '' : 'none';
    }

    this.updatePendingUI();
    this.syncMixerUI();
    this.syncPlaylistUI();
  }

  updatePendingUI() {
    if (!this.hud) return;
    const pending = this.scheduler?.pending || null;
    const idx = pending ? pending.idx : -1;
    const btns = this.hud.querySelectorAll('[data-scene]');
    if (idx !== this.pendingIdx) {
      btns.forEach((b, i) => {
        b.classList.toggle('pending', i === idx);
        if (i !== idx) delete b.dataset.countdown;
      });
      this.hud.querySelectorAll('[data-scene-card]').forEach((card, i) => card.classList.toggle('pending', i === idx));
      this.pendingIdx = idx;
    }
    if (pending) {
      const btn = btns[idx];
      if (btn) {
        const text = Math.max(0, pending.remaining).toFixed(1);
        if (btn.dataset.countdown !== text) btn.dataset.countdown = text;
      }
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
