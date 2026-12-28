import { State, PALETTES, houseFlag, patioLevel } from './State.js';
import { reliefConfig } from '../config/relief.js';
import { configuration, generators } from '../generative/Composition.js';
import { profileKey } from '../config/graphics.js';
import { workAt,limits } from '../visual/Works.js';
import { TEXT_MOTIONS } from '../config/text.js';
import { FX_RACK, TRANSITION_MODES, defaultFxRack } from '../config/settings.js';
import { macros, liveState } from '../config/performance.js';

export class OutputSync {
  constructor(engine, analyzer, onRemoteSceneChange) {
    this.engine = engine;
    this.analyzer = analyzer;
    this.onRemoteSceneChange = onRemoteSceneChange;
    this.outWin = null;
    this.ovVer = 1;
    this.ovSent = 0;
    this.lastSig = '';
    this.lastOvCheck = -Infinity;
    this.lastSend = 0;
    this.tempo = null;
    this.performanceReport = null;

    this.vjText = document.getElementById('vj-text');
    this.vjImage = document.getElementById('vj-image');
    this.strobe = document.getElementById('strobe-overlay');
    this.blackoutEl = document.getElementById('blackout-overlay');
    this.canvas = document.getElementById('canvas-container');
    this.stage = document.getElementById('stage');
  }

  get targetOrigin() {
    return location.protocol === 'file:' ? '*' : location.origin;
  }

  isTrustedMessage(event) {
    return location.protocol === 'file:' || event.origin === location.origin;
  }

  init() {
    if (State.isOutput) {
      document.getElementById('hud').style.display = 'none';
      document.body.style.cursor = 'none';
      document.title = 'VJules.K - Salida';
      this.vjText.style.pointerEvents = this.vjImage.style.pointerEvents = 'none';

      addEventListener('dblclick', () => document.documentElement.requestFullscreen?.());
      addEventListener('message', e => {
        if (this.isTrustedMessage(e)) {
          try { this.receiveState(e.data); }
          catch (error) { this.engine.metrics.fault=String(error).slice(0,120); }
        }
      });
      window.opener?.postMessage({ hello: 1 }, this.targetOrigin);
      return;
    }

    addEventListener('message', e => {
      if (!this.outWin || e.source !== this.outWin || !this.isTrustedMessage(e)) return;
      if (e.data?.hello) {
        this.ovSent = -1;
      }
      const report = e.data?.performanceReport;
      if (Number.isFinite(report?.fps) && Number.isFinite(report.scale)) {
        this.performanceReport = { ...report, at: performance.now() };
      }
    });
  }

  reportPerformance(fps) {
    if (!window.opener || window.opener.closed) return;
    window.opener.postMessage({ performanceReport: {
      ...this.engine.metrics, fps, scale: State.renderScale, bloomOff: this.engine.metrics?.bloomOff ?? this.engine.adaptive.bloomOff,
      lost: this.engine.contextLost
    } }, this.targetOrigin);
  }

  openOutput(onStateChange) {
    if (this.outWin && !this.outWin.closed) {
      this.outWin.focus();
      return;
    }
    this.outWin = window.open(location.href.split('#')[0] + '#output', 'vjulesk_out', 'width=1280,height=720');
    if (!this.outWin) {
      alert('El navegador bloqueó la ventana emergente. Permitila para esta página.');
      return;
    }
    this.ovSent = -1;
    this.lastOvCheck = -Infinity;
    State.showPreview = false;
    this.canvas.style.visibility = 'hidden';
    onStateChange?.(true);
  }

  overlayState() {
    const src = this.vjImage.getAttribute('src') || '';
    return {
      t: this.vjText.innerText,
      f: this.vjText.style.fontFamily,
      c: this.vjText.style.color,
      s: parseFloat(this.vjText.style.fontSize) || 5.5,
      tl: this.vjText.offsetLeft / innerWidth,
      tt: this.vjText.offsetTop / innerHeight,
      td: this.vjText.style.display || 'inline-block',
      i: src,
      id: this.vjImage.style.display,
      is: parseFloat(this.vjImage.style.maxWidth) || 260,
      il: this.vjImage.offsetLeft / innerWidth,
      it: this.vjImage.offsetTop / innerHeight,
      tp: State.textPulse,
      W: innerWidth
    };
  }

  applyOverlay(o) {
    const k = innerWidth / (o.W || innerWidth);
    this.vjText.innerText = o.t;
    this.vjText.style.fontFamily = o.f;
    this.vjText.style.color = o.c;
    this.vjText.style.fontSize = o.s * k + 'rem';
    this.vjText.style.left = o.tl * innerWidth + 'px';
    this.vjText.style.top = o.tt * innerHeight + 'px';
    this.vjText.style.display = o.td;
    State.textPulse = o.tp;

    if (o.i) {
      if (this.vjImage.getAttribute('src') !== o.i) this.vjImage.src = o.i;
      this.vjImage.style.display = o.id;
    } else {
      this.vjImage.removeAttribute('src');
      this.vjImage.style.display = 'none';
    }
    this.vjImage.style.maxWidth = this.vjImage.style.maxHeight = o.is * k + 'px';
    this.vjImage.style.left = o.il * innerWidth + 'px';
    this.vjImage.style.top = o.it * innerHeight + 'px';
    if (!o.tp) this.vjText.style.transform = this.vjImage.style.transform = 'scale(1)';
  }

  handleClosed(onClosed) {
    this.outWin = null;
    this.performanceReport = null;
    State.showPreview = true;
    this.canvas.style.visibility = 'visible';
    onClosed?.();
  }

  sendState(onClosed) {
    if (!this.outWin) return;
    if (this.outWin.closed) {
      this.handleClosed(onClosed);
      return;
    }

    // Las simulaciones de Visual Engine transportan posición y cámara.
    // Para 60 FPS evitar repetir la misma pose en dos cuadros consecutivos.
    const now = performance.now();
    const live=workAt(State.sceneA) || workAt(State.sceneB);
    const interval=live && State.profile!=='eco' && State.fpsCap!==30?12:30;
    if (now - this.lastSend < interval) return;
    this.lastSend = now;

    // Leer layout (innerText/offsetLeft) a 60 Hz fuerza reflows. Lo hacemos ~12 Hz.
    if (this.ovSent === -1 || now - this.lastOvCheck > 80) {
      this.lastOvCheck = now;
      const src = this.vjImage.getAttribute('src') || '';
      const sig = [
        this.vjText.innerText, this.vjText.style.fontFamily, this.vjText.style.color,
        this.vjText.style.fontSize, this.vjText.offsetLeft, this.vjText.offsetTop,
        this.vjText.style.display, src.length, src.slice(-48),
        this.vjImage.style.display, this.vjImage.style.maxWidth, this.vjImage.offsetLeft,
        this.vjImage.offsetTop, State.textPulse, innerWidth, innerHeight
      ].join('|');

      if (sig !== this.lastSig) {
        this.lastSig = sig;
        this.ovVer++;
      }
    }

    const a = this.analyzer;
    const msg = {
      b: a.bands,
      k: [a.kick, a.snare, a.hat, a.energy, a.tension],
      sp: [a.springs.zoom.pos, a.springs.punch.pos, a.springs.swayX.pos, a.springs.swayY.pos],
      t: a.trigOut,
      p: State.visual.params,
      safety:State.safety, pressure:State.pressure, fixedFx:State.visual.fixedFx,strobeLimit:State.strobeLimit,
      ft: State.flowTime,
      art:{},limits:State.limits,fusionFrame:State.fusionFrame,
      shockAge: State.shockAge,
      profile: State.profile, paletteMode: State.paletteMode, hueAuto: State.hueAuto,
      current: State.palCur,
      macros: State.visualMacros,
      live: State.live,
      c: State.curScene,
      pal: State.palTgt.map(c => '#' + c.getHexString()),
      palKey: State.paletteKey,
      bl: State.visual.bloomBase,
      ab: State.visual.abAmount,
      st: this.strobe.style.opacity,
      inv: State.inverted,
      q: State.quality,
      autoQuality: State.autoQuality,
      fps: State.fpsCap,
      tm: State.textMotion,
      tma: State.textMotionAmount,
      dance: State.vasoDance,
      relief: State.relief,
      reliefAngle: State.reliefAngle,
      reliefOrbit: State.reliefOrbit,
      reliefScan: State.reliefScan,
      reliefMist: State.reliefMist,
      reliefFlow: State.reliefFlow,
      flag: State.houseFlag,
      patio: State.patioLevel,
      bpm: State.bpm,
      bp: State.beatPhase,
      brp: State.barPhase,
      bt: State.beatCount,
      bs: State.bpmSource,
      blk: State.blackout,
      mx: [State.sceneA, State.sceneB, State.crossfade, this.engine?.mixMode??State.transitionMode],
      fx: { ...State.visual.fx }
    };
    for(const i of [State.sceneA,State.sceneB]) {
      if(workAt(i) && State.artFrames[i]) msg.art[i]=State.artFrames[i];
    }
    for (const {id,clock} of generators) {
      msg[id]=State.visual[id];
      msg[clock]=State[clock];
    }
    a.trigOut = false;

    if (this.ovVer !== this.ovSent) {
      msg.ov = this.overlayState();
      this.ovSent = this.ovVer;
    }

    try {
      this.outWin.postMessage(msg, this.targetOrigin);
    } catch {
      this.handleClosed(onClosed);
    }
  }

  // Extrapola la fase de beat entre mensajes para que la salida no avance a saltos.
  tickTempo() {
    if (!this.tempo) return;
    const beats = this.tempo.beats + ((performance.now() - this.tempo.at) / 1000) * (this.tempo.bpm / 60);
    const beat = Math.floor(beats);
    State.beatCount = beat;
    State.beatPhase = beats - beat;
    State.barPhase = (((beats % 4) + 4) % 4) / 4;
  }

  receiveState(d) {
    if (!d?.b) return;
    if (typeof d.blk==='boolean') {
      State.blackout=d.blk;
      this.blackoutEl?.classList.toggle('on',d.blk);
    }
    if (State.isOutput) {
      State.fixedFx=d.fixedFx;
      State.fusionFrame=d.fusionFrame?.weights?.length===6?d.fusionFrame:null;
      State.limits=limits(d.limits);
      if(d.art && Array.isArray(d.mx)) for(const i of d.mx.slice(0,2)) {
        const w=workAt(i),v=d.art[i];
        if(w && v?.wave?.length===32 && w.shots[v.previous] && w.shots[v.shot] &&
          (!w.budget.agents || v.birds?.length===6*w.budget.agents)) State.artFrames[i]=v;
      }
      State.strobeLimit=d.strobeLimit;
      State.safety=Array.isArray(d.safety?.effects)?d.safety:null;
      if (State.pressure!==!!d.pressure) {
        State.pressure=!!d.pressure;
        this.engine.applyQuality();
      }
    }
    Object.assign(this.analyzer.bands, d.b);
    if (Array.isArray(d.k) && d.k.length >= 5) {
      [this.analyzer.kick, this.analyzer.snare, this.analyzer.hat, this.analyzer.energy, this.analyzer.tension] = d.k;
    }
    if (Array.isArray(d.sp) && d.sp.length >= 4) {
      [
        this.analyzer.springs.zoom.pos,
        this.analyzer.springs.punch.pos,
        this.analyzer.springs.swayX.pos,
        this.analyzer.springs.swayY.pos
      ] = d.sp;
    }
    if (d.t) this.analyzer.trig = true;

    if (d.p && typeof d.p === 'object') Object.assign(State.params, d.p);
    State.macros = macros(d.macros);
    State.live = liveState(d.live);
    if (typeof d.ft === 'number' && Number.isFinite(d.ft)) State.flowTime = d.ft;
    for (const spec of generators) {
      const {id,clock}=spec, value=d[id], current=State[id];
      if (value && (value.style!==current.style || value.seed!==current.seed ||
          value.seconds!==current.seconds)) State[id]=configuration(value,spec);
      if (Number.isFinite(d[clock])) State[clock]=Math.max(0,Math.min(86400,d[clock]));
    }
    if (Number.isFinite(d.shockAge)) State.shockAge = Math.max(0,Math.min(10,d.shockAge));
    if (d.paletteMode==='auto' || Object.hasOwn(PALETTES,d.paletteMode)) State.paletteMode=d.paletteMode;
    if (Number.isFinite(d.hueAuto)) State.hueAuto=d.hueAuto;
    if (Array.isArray(d.current) && d.current.length===4) {
      for (let i=0;i<4;i++) {
        const c=d.current[i];
        if (Number.isFinite(c?.r+c?.g+c?.b)) State.palCur[i].copy(c);
      }
    }
    let mixerSynced = false;
    if (Array.isArray(d.mx) && d.mx.length >= 3) {
      this.engine.applyRemoteMix(d.mx[0], d.mx[1], d.mx[2]);
      if (TRANSITION_MODES.some(m => m.id === d.mx[3])) State.transitionMode = d.mx[3];
      if (Number.isInteger(d.c) && d.c >= 0 && d.c < this.engine.scenes.length) {
        State.curScene = d.c;
      }
      mixerSynced = true;
    }
    if (!mixerSynced && Number.isInteger(d.c) && d.c >= 0 && d.c < this.engine.scenes.length && d.c !== State.curScene) {
      this.onRemoteSceneChange(d.c);
    }
    if (Array.isArray(d.pal)) d.pal.forEach((h, i) => State.palTgt[i]?.set(h));
    this.lastPacket=performance.now();
    if (typeof d.palKey === 'string' && PALETTES[d.palKey]) State.paletteKey = d.palKey;
    if (d.fx && typeof d.fx === 'object') {
      const fx = defaultFxRack();
      for (const def of FX_RACK) {
        if (Number.isFinite(+d.fx[def.key])) fx[def.key] = Math.min(1, Math.max(0, +d.fx[def.key]));
      }
      State.fx = fx;
    }
    if (typeof d.bl === 'number' && Number.isFinite(d.bl)) State.bloomBase = d.bl;
    if (typeof d.ab === 'number' && Number.isFinite(d.ab)) State.abAmount = d.ab;
    if (typeof d.st === 'string') this.strobe.style.opacity = d.st;
    this.stage.classList.toggle('inverted', !!d.inv);
    const quality = Number.isFinite(d.q) && d.q > 0 ? d.q : State.quality;
    const adaptive = typeof d.autoQuality === 'boolean' ? d.autoQuality : State.autoQuality;
    const fps = Number.isFinite(d.fps) ? d.fps : State.fpsCap;
    const profile = profileKey(d.profile ?? State.profile);
    if (profile !== State.profile || adaptive !== State.autoQuality || quality !== State.quality || fps !== State.fpsCap) {
      Object.assign(State, { profile, quality, autoQuality: adaptive, fpsCap: fps });
      this.engine.resetAdaptive();
    }
    if (typeof d.tm === 'string' && TEXT_MOTIONS.some(motion => motion.id === d.tm)) {
      State.textMotion = d.tm;
    }
    if (typeof d.tma === 'number' && Number.isFinite(d.tma)) {
      State.textMotionAmount = Math.min(2.5, Math.max(0, d.tma));
    }
    State.vasoDance = d.dance === true;
    if (d.relief && !this.sameRelief(d.relief)) State.relief = reliefConfig(d.relief);
    if (Number.isFinite(d.reliefAngle)) State.reliefAngle = d.reliefAngle;
    if (Number.isFinite(d.reliefOrbit)) State.reliefOrbit = d.reliefOrbit;
    if (Number.isFinite(d.reliefScan)) State.reliefScan = d.reliefScan;
    if (Number.isFinite(d.reliefMist)) State.reliefMist = d.reliefMist;
    if (Number.isFinite(d.reliefFlow)) State.reliefFlow = d.reliefFlow;
    if (d.flag) State.houseFlag = houseFlag(d.flag);
    State.patioLevel = patioLevel(d.patio);
    if (typeof d.bpm === 'number' && d.bpm > 0) {
      State.bpm = d.bpm;
      if (typeof d.bs === 'string') State.bpmSource = d.bs;
      const beats = (Number.isFinite(d.bt) ? d.bt : 0) + (Number.isFinite(d.bp) ? d.bp : 0);
      this.tempo = { bpm: d.bpm, beats, at: performance.now() };
      this.tickTempo();
    }
    if (d.ov) this.applyOverlay(d.ov);
  }

  sameRelief(config) {
    for (const key in State.relief) if (State.relief[key] !== config[key]) return false;
    return true;
  }
}
