import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
import { State, SCENE_PALETTES } from './State.js';
import { graphics, pixelRatio } from '../config/graphics.js';
import { FrameMetrics } from './FrameMetrics.js';
import { GpuTimer } from '../visual/GpuTimer.js';
import { FusionRuntime,nativeSubjects } from '../visual/FusionRuntime.js';
import { TRANSITION_BEATS, TRANSITION_MODES } from '../config/settings.js';
import {
  FinalShader,
  RGBSplitShader,
  MixPass,
  FeedbackPass,
  LuminancePass,
  KaleidoShader,
  MirrorShader,
  PixelateShader,
  ZoomBlurShader,
  StrobeShader
} from './Passes.js';

const MIX_MODE_INDEX = Object.fromEntries(TRANSITION_MODES.map((m, i) => [m.id, i]));
const clamp01 = v => Math.min(1, Math.max(0, v));

export class Engine {
  constructor(container, scenes) {
    this.container = container;
    this.scenes = scenes;

    // Cada escena tiene su propio THREE.Scene para poder renderizar A y B por
    // separado y mezclarlas sin que las luces/objetos se contaminen.
    this.sceneNodes = scenes.map(scene => {
      const node = new THREE.Scene();
      node.background = new THREE.Color(0x05010c);
      // Cada escena vive en su propio Scene: no hace falta ocultarla con
      // group.visible (BaseScene lo deja en false pensando en el scene único).
      scene.group.visible = true;
      node.add(scene.group);
      return node;
    });

    this.camera = new THREE.PerspectiveCamera(60, innerWidth / innerHeight, 0.1, 1000);
    this.renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    this.renderer.info.autoReset = false;
    this.metrics = new FrameMetrics();
    this.gpu=new GpuTimer(this.renderer.getContext(),this.metrics);
    this.renderer.setPixelRatio(pixelRatio(innerWidth,innerHeight,devicePixelRatio,State.quality,1,graphics[State.profile]));
    this.renderer.setSize(innerWidth, innerHeight);
    this.hasFrame = false;
    container.appendChild(this.renderer.domElement);

    // Threshold en 0.68: solo las crestas y partículas brillantes disparan Bloom
    this.bloomPass = new UnrealBloomPass(new THREE.Vector2(innerWidth, innerHeight), 0.45, 0.55, 0.68);
    this.mixPass = new MixPass();
    this.fusion=new FusionRuntime();
    this.feedbackPass = new FeedbackPass();
    this.kaleidoPass = new ShaderPass(KaleidoShader);
    this.mirrorPass = new ShaderPass(MirrorShader);
    this.pixelatePass = new ShaderPass(PixelateShader);
    this.zoomBlurPass = new ShaderPass(ZoomBlurShader);
    this.rgbSplitPass = new ShaderPass(RGBSplitShader);
    this.strobePass = new ShaderPass(StrobeShader);
    this.finalPass = new ShaderPass(FinalShader);
    this.fxPasses = {
      feedback: this.feedbackPass,
      kaleido: this.kaleidoPass,
      mirror: this.mirrorPass,
      pixelate: this.pixelatePass,
      zoomBlur: this.zoomBlurPass,
      strobe: this.strobePass
    };

    this.composer = new EffectComposer(this.renderer);
    this.composer.addPass(this.mixPass);
    this.composer.addPass(this.bloomPass);
    this.composer.addPass(this.feedbackPass);
    this.composer.addPass(this.kaleidoPass);
    this.composer.addPass(this.mirrorPass);
    this.composer.addPass(this.pixelatePass);
    this.composer.addPass(this.zoomBlurPass);
    this.composer.addPass(this.rgbSplitPass);
    this.composer.addPass(this.strobePass);
    this.composer.addPass(this.finalPass);
    this.limiter=new LuminancePass();
    this.composer.addPass(this.limiter);

    // Render targets para la escena A y B del mezclador.
    const rtOpts = { type: THREE.HalfFloatType, depthBuffer: true };
    this.rtA = new THREE.WebGLRenderTarget(1, 1, rtOpts);
    this.rtB = new THREE.WebGLRenderTarget(1, 1, rtOpts);
    this.rtA.depthTexture=new THREE.DepthTexture(1,1);
    this.rtB.depthTexture=new THREE.DepthTexture(1,1);
    this._drawSize = new THREE.Vector2(1, 1);
    this._feedbackWasOn = false;

    // Resolución adaptativa: mide el tiempo real entre frames y ajusta el
    // render scale (y, como último recurso, desactiva el bloom) para sostener
    // el objetivo de FPS. Cada ventana mide su propia carga de GPU.
    this.adaptive = { scale: 1, bloomOff: false, fastStreak: 0, ms: 0, frames: 0, timer: 0 };
    this._lastFrame = 0;
    this.transition = { active: false, progress: 0, beats: 0 };

    // Las escenas se agregan ya, pero se inicializan de forma perezosa:
    // la activa al arrancar y el resto en tiempos libres para no bloquear el inicio.
    this.setScene(0, { immediate: true });
    State.palCur.forEach((c, i) => c.copy(State.palTgt[i]));
    this.applyQuality();
    this.prewarmScenes();

    // Evita reasignar render targets en cada evento de resize (arrastre de ventana).
    this._resizeTimer = null;
    this.onResize = () => {
      clearTimeout(this._resizeTimer);
      this._resizeTimer = setTimeout(() => this.applyQuality(), 120);
    };
    addEventListener('resize', this.onResize);

    // Si el contexto WebGL se pierde, permitimos que el navegador lo restaure.
    this.contextLost = false;
    this.onLost = e => {
      e.preventDefault();
      this.contextLost = true;
      this.metrics.losses++;
    };
    this.onRestore = () => {
      this.fusion.dispose();
      for(const s of this.scenes) if(s.stage) s.invalid=true;
      this.limiter.resetHistory();
      this.gpu=new GpuTimer(this.renderer.getContext(),this.metrics);
      this.contextLost = false;
      this.renderer.info.autoReset = false;
      this._lastFrame = 0;
      this.feedbackPass.resetHistory();
      this.applyQuality();
    };
    this.renderer.domElement.addEventListener('webglcontextlost',this.onLost);
    this.renderer.domElement.addEventListener('webglcontextrestored',this.onRestore);
  }

  dispose() {
    if (this.disposed) return;
    this.disposed = true;
    this.fusion.dispose();
    clearTimeout(this._resizeTimer);
    removeEventListener('resize',this.onResize);
    this.renderer.domElement.removeEventListener('webglcontextlost',this.onLost);
    this.renderer.domElement.removeEventListener('webglcontextrestored',this.onRestore);
    for (const scene of this.scenes) if (scene._inited) scene.dispose();
    for (const pass of this.composer.passes) pass.dispose();
    // Three r187 omite este material en UnrealBloomPass.dispose().
    this.bloomPass.materialHighPassFilter?.dispose();
    this.composer.dispose();
    this.rtA.dispose();
    this.rtB.dispose();
    this.gpu.dispose();
    this.renderer.dispose();
    this.renderer.domElement.remove();
  }

  ensureScene(index) {
    const scene = this.scenes[index];
    if (!scene) return null;
    if (!scene._inited) {
      scene.setProfile(State.pressure?graphics.eco:graphics[State.profile]);
      try { scene.init(this.renderer); }
      catch (error) {
        try { scene.dispose(); } catch { scene.group.clear(); }
        throw error;
      }
      scene.registerClouds();
      scene._inited = true;
    }
    return scene;
  }

  // Inicializa una escena por vez cuando el navegador está libre. Si el usuario
  // cambia antes, setScene la inicializa al instante.
  prewarmScenes() {
    const pending = this.scenes
      .map((scene, index) => (scene._inited ? -1 : index))
      .filter(index => index >= 0);
    if (!pending.length) return;

    const idle = typeof requestIdleCallback === 'function'
      ? cb => requestIdleCallback(cb, { timeout: 2500 })
      : cb => setTimeout(cb, 250);

    const step = () => {
      if (this.disposed) return;
      const index = pending.shift();
      if (index === undefined) return;
      const failed=error=>this.onSceneError?.(index,error);
      try {
        const scene = this.ensureScene(index);
        if ((scene.generative || scene.work) && !this.contextLost && this.renderer.extensions.has('KHR_parallel_shader_compile')) {
          this.renderer.compileAsync(this.sceneNodes[index],this.camera).catch(failed);
        }
      } catch (error) { failed(error); }
      if (pending.length) idle(step);
    };
    idle(step);
  }

  applyScenePalette(idx) {
    if (!State.isOutput && State.paletteMode === 'auto') {
      const key = State.auto && State.autoPalette ? State.autoPalette : SCENE_PALETTES[idx];
      State.setPalette(key);
    }
  }

  hardCut(idx) {
    this.ensureScene(idx);
    State.sceneA = idx;
    State.sceneB = -1;
    State.crossfade = 0;
    State.mixAnimating = false;
    State.curScene = idx;
    this.transition.active = false;
    this.transition.progress = 0;
  }

  setScene(idx, { immediate = false, beats: directedBeats,mode } = {}) {
    const i = Math.trunc(idx);
    if (!Number.isInteger(i) || i < 0 || i >= this.scenes.length) return;
    this.ensureScene(i);

    if (State.isOutput) {
      this.hardCut(i);
      return;
    }

    if (i === State.curScene) {
      this.applyScenePalette(i);
      return;
    }

    const beats = directedBeats ?? TRANSITION_BEATS[State.transition] ?? 0;
    if (immediate || beats <= 0 || this.scenes.length < 2) {
      this.hardCut(i);
      this.applyScenePalette(i);
      return;
    }

    // Transición A -> B cuantizada en beats. La salida sigue el crossfade que
    // el control envía por OutputSync.
    State.sceneA = State.curScene;
    State.sceneB = i;
    State.curScene = i;
    State.crossfade = 0;
    State.mixAnimating = true;
    this.transition = { active: true, progress: 0, beats,mode };
    this.applyScenePalette(i);
  }

  // --- Mezclador manual A/B -------------------------------------------------

  selectB(idx) {
    const i = Math.trunc(idx);
    if (!Number.isInteger(i) || i < 0 || i >= this.scenes.length) return false;
    if (State.isOutput) return false;
    this.ensureScene(i);
    this.transition.active = false;
    State.mixAnimating = false;
    State.sceneB = i;
    return true;
  }

  setManualCrossfade(value) {
    if (State.isOutput) return;
    const v = clamp01(+value || 0);
    if (State.sceneB < 0) {
      const next = (State.sceneA + 1) % this.scenes.length;
      if (next === State.sceneA) return;
      State.sceneB = next;
      this.ensureScene(next);
    }
    this.transition.active = false;
    State.mixAnimating = false;
    State.crossfade = v;
  }

  swapMix() {
    if (State.isOutput || State.sceneB < 0) return false;
    const a = State.sceneA;
    State.sceneA = State.sceneB;
    State.sceneB = a;
    State.curScene = State.sceneA;
    State.crossfade = 1 - State.crossfade;
    this.ensureScene(State.sceneA);
    this.ensureScene(State.sceneB);
    this.transition.active = false;
    State.mixAnimating = false;
    this.applyScenePalette(State.curScene);
    return true;
  }

  resetMixer() {
    this.hardCut(State.curScene);
  }

  // Aplica el estado de mezcla que llega de la ventana de control.
  applyRemoteMix(a, b, crossfade) {
    const sa = Math.trunc(a);
    const sb = Math.trunc(b);
    if (!Number.isInteger(sa) || sa < 0 || sa >= this.scenes.length) return;
    if (sb !== -1 && (!Number.isInteger(sb) || sb < 0 || sb >= this.scenes.length)) return;
    this.ensureScene(sa);
    if (sb >= 0) this.ensureScene(sb);
    State.sceneA = sa;
    State.sceneB = sb;
    State.crossfade = sb >= 0 ? clamp01(+crossfade || 0) : 0;
    State.mixAnimating = false;
    this.transition.active = false;
  }

  // --- Calidad y FX ---------------------------------------------------------

  applyQuality() {
    this.camera.aspect = innerWidth / innerHeight;
    this.camera.updateProjectionMatrix();
    if (!State.autoQuality) {
      this.adaptive.scale = 1;
      this.adaptive.bloomOff = false;
      this.adaptive.fastStreak = 0;
    }
    State.renderScale = this.adaptive.scale;
    const scale = State.autoQuality ? this.adaptive.scale : 1;
    const profile = State.pressure?graphics.eco:graphics[State.profile];
    const pr = pixelRatio(innerWidth,innerHeight,devicePixelRatio,State.quality,scale,profile);
    for (const scene of this.scenes) if (scene._inited) scene.setProfile(State.pressure?graphics.eco:profile);
    this.renderer.setPixelRatio(pr);
    if (this.composer.setPixelRatio) this.composer.setPixelRatio(pr);
    this.renderer.setSize(innerWidth, innerHeight);
    this.composer.setSize(innerWidth, innerHeight);
    this.hasFrame = false;

    this.renderer.getDrawingBufferSize(this._drawSize);
    const w = Math.max(1, Math.floor(this._drawSize.x));
    const h = Math.max(1, Math.floor(this._drawSize.y));
    this.rtA.setSize(w, h);
    this.rtB.setSize(w, h);
    this.pixelatePass.uniforms.uRes.value.set(w, h);

    const bloomAllowed = profile.bloom && !(State.autoQuality && this.adaptive.bloomOff);
    this.metrics.quality(w,h,State.profile,scale,!bloomAllowed);
    if (this.bloomPass) this.bloomPass.enabled = bloomAllowed;
  }

  resetAdaptive() {
    const a = this.adaptive;
    a.scale = 1;
    a.bloomOff = false;
    a.fastStreak = 0;
    a.ms = 0;
    a.frames = 0;
    a.timer = 0;
    this.applyQuality();
  }

  updateAdaptive() {
    const a = this.adaptive;
    const avg = Math.max(a.ms / Math.max(1, a.frames),this.gpu?.mean??0);
    a.ms = 0;
    a.frames = 0;
    a.timer = 0;
    if (!State.autoQuality) return;

    const target = 1000 / (State.profile==='eco' ? 30 : State.fpsCap || 60);
    let changed = false;
    if (avg > target * 1.25) {
      a.fastStreak = 0;
      if (a.scale > 0.6) {
        a.scale = Math.max(0.6, Math.round((a.scale - 0.1) * 10) / 10);
        changed = true;
      } else if (graphics[State.profile].bloom && !a.bloomOff && avg > target * 1.35) {
        a.bloomOff = true;
        changed = true;
      }
    } else if (avg <= target * 1.05 && (a.bloomOff || a.scale < 1)) {
      // Con el límite de FPS activo el intervalo nunca baja mucho del objetivo.
      // Probar un escalón tras tres ventanas estables (~6 s).
      a.fastStreak++;
      if (a.fastStreak >= 3) {
        a.fastStreak = 0;
        if (a.bloomOff) {
          a.bloomOff = false;
          changed = true;
        } else if (a.scale < 1) {
          a.scale = Math.min(1, Math.round((a.scale + 0.1) * 10) / 10);
          changed = true;
        }
      }
    } else {
      a.fastStreak = 0;
    }

    if (changed) this.applyQuality();
    else State.renderScale = a.scale;
  }

  updateTransition(dt) {
    if (State.isOutput || !this.transition.active) return;
    const tr = this.transition;
    const beatsPerSec = (State.bpm > 0 ? State.bpm : 124) / 60;
    tr.progress = Math.min(1, tr.progress + (dt * beatsPerSec) / Math.max(0.01, tr.beats));
    const p = tr.progress;
    State.crossfade = p * p * (3 - 2 * p);
    if (tr.progress >= 1) {
      State.sceneA = State.sceneB >= 0 ? State.sceneB : State.sceneA;
      State.sceneB = -1;
      State.crossfade = 0;
      State.mixAnimating = false;
      tr.active = false;
      tr.progress = 0;
    }
  }

  updateRack(time) {
    const { chaos, air, energy } = State.visualMacros;
    const { impact, burst } = State.live;
    const fx = Object.assign(this._rack ??= {},State.visual.fx);
    fx.feedback = Math.min(1, fx.feedback + air * .48 + burst * .25);
    fx.kaleido = Math.min(1, fx.kaleido + chaos * .65);
    fx.zoomBlur = Math.min(1, fx.zoomBlur + energy * .12 + impact * .45 + burst * .72);
    if (State.safety) {
      const fixed=State.visual.fixedFx;
      if (fixed) for (const key in fixed) if (fixed[key]) fx[key]=State.visual.fx[key];
      for (const key in fx) if (key!=='strobe' && !State.safety.effects.includes(key)) fx[key]=0;
      const work=this.scenes?.[State.curScene]?.work;
      if(work) for(const key in fx) if(!fixed?.[key] && !work.effects.includes(key)) fx[key]=0;
    }
    fx.strobe=Math.min(fx.strobe,State.limits.strobe,State.safety?.strobe??State.strobeLimit??1);
    if (State.pressure) fx.feedback=fx.zoomBlur=fx.kaleido=0;
    const on = this._enabled ??= {};
    for (const key in fx) on[key] = fx[key] > .01;

    if (!on.feedback && this._feedbackWasOn) this.feedbackPass.resetHistory();
    this._feedbackWasOn = on.feedback;

    this.feedbackPass.enabled = on.feedback;
    this.feedbackPass.uniforms.uAmt.value = fx.feedback;
    this.kaleidoPass.enabled = on.kaleido;
    this.kaleidoPass.uniforms.uAmt.value = fx.kaleido;
    this.kaleidoPass.uniforms.uSeg.value = 6;
    this.mirrorPass.enabled = on.mirror;
    this.mirrorPass.uniforms.uAmt.value = fx.mirror;
    this.pixelatePass.enabled = on.pixelate;
    this.pixelatePass.uniforms.uAmt.value = fx.pixelate;
    this.zoomBlurPass.enabled = on.zoomBlur;
    this.zoomBlurPass.uniforms.uAmt.value = fx.zoomBlur;
    this.strobePass.enabled = on.strobe;
    this.strobePass.uniforms.uAmt.value = fx.strobe;
    const beatPulse = Math.pow(Math.max(0, 1 - State.beatPhase * 3.5), 2);
    this.strobePass.uniforms.uPulse.value = beatPulse;
  }

  updateCamera(scene, analyzer) {
    if(scene.directCamera) return scene.directCamera(this.camera);
    const { swayX, swayY, zoom } = analyzer.springs;
    const motion = scene.cameraMotion ?? 1;
    this.camera.position.set(
      scene.camBase.x + swayX.pos * motion,
      scene.camBase.y + swayY.pos * motion,
      scene.camBase.z
    );
    this.camera.lookAt(scene.camLook);
    const push = State.visualMacros.drama * 7 + State.visualMacros.energy * 3 + State.live.impact * 14;
    this.camera.fov = Math.max(35, Math.min(85, 60 - zoom.pos * motion - push));
    this.camera.updateProjectionMatrix();
  }

  renderScene(index, target, analyzer) {
    const scene = this.scenes[index];
    this.updateCamera(scene, analyzer);
    this.renderer.setRenderTarget(target);
    this.renderer.clear();
    this.renderer.render(this.sceneNodes[index], this.camera);
    this.renderer.setRenderTarget(null);
  }

  render(dt, time, analyzer) {
    if (this.disposed || this.contextLost || (State.live.frozen && this.hasFrame)) return;
    const active = this.scenes[State.sceneA];
    if (!active) return;
    this.gpu?.begin();
    try { this.draw(dt,time,analyzer,active); }
    finally { this.gpu?.end(); }
  }

  get mixMode() {
    return this.transition.active && this.transition.mode || State.transitionMode;
  }
  draw(dt,time,analyzer,active) {

    // Medición para la resolución adaptativa (ignora saltos de pestaña oculta).
    const nowMs = performance.now();
    if (this._lastFrame) {
      const frameMs = nowMs - this._lastFrame;
      if (frameMs > 0 && frameMs < 250) {
        const a = this.adaptive;
        a.ms += frameMs;
        a.frames++;
        a.timer += frameMs;
        if (a.timer >= 2000) this.updateAdaptive();
      }
    }
    this.metrics?.tick(nowMs);
    this._lastFrame = nowMs;
    this.renderer.info?.reset();

    const pixelRatio = this.renderer.getPixelRatio();
    const ctx = this._ctx ??= {state:State};
    ctx.state=State.visual;
    ctx.dt=dt;
    ctx.time=time;
    ctx.analyzer=analyzer;
    ctx.pixelRatio=pixelRatio;
    ctx.aspect=this.camera.aspect;
    const bIdx = State.sceneB;
    const sceneB = bIdx >= 0 && bIdx !== State.sceneA ? this.scenes[bIdx] : null;

    // Mantener ambas simulaciones al día, pero evitar dibujar el canal
    // invisible. Aditivo y Screen siguen usando A incluso con el fader a 1.
    const useB = !!sceneB && State.crossfade > 0;
    const v=State.fusionFrame;
    const linked=useB && !State.mixAnimating && v?.link && v.amount>0;
    const replace=this.mixMode!=='add' && this.mixMode!=='screen';
    const onlyB = useB && State.crossfade === 1 && replace && !linked;
    const profile = State.pressure?graphics.eco:graphics[State.profile];
    const mixing = useB && !onlyB;
    ctx.cheap = !profile.bloom;
    // Reducir el trabajo progresivamente, evitando saltos de densidad al
    // entrar y salir de un fundido o al tocar el fader manual.
    const twoChannels = linked?1:mixing ? Math.min(1,4*State.crossfade,
      replace ? 4*(1-State.crossfade) : 1) : 0;
    const fraction = profile.points * (1-twoChannels*(1-profile.mix)) * (this.adaptive.scale ?? 1);
    active.budget?.(fraction);
    sceneB?.budget?.(fraction);
    const fluid=[active,sceneB].find(s=>s?.work?.id==='medula');
    fluid?.update(ctx);
    const quality=profile===graphics.eco?0:profile===graphics.high&&!mixing?2:1;
    this.fusion.prepare(this.renderer,v,dt,ctx.aspect,quality,fluid?.stage?.u);
    const compose=(scene,texture,amount)=>{
      if(!scene)return;
      if(scene!==fluid){
        // El solver de fragmentos lee el campo durante update, antes del dibujo.
        if(scene.work?.id==='exilio')this.fusion.bind(scene.stage?.u);
        scene.update(ctx);
      }
      this.fusion.bind(scene.stage?.u??scene.u,texture,amount);
    };
    compose(sceneB);
    if(linked)this.renderScene(bIdx,this.rtB,analyzer);
    const source=linked?this.rtB.texture:null,weight=linked?State.crossfade:0;
    compose(active,source,weight);
    analyzer.trig = false;
    if (!onlyB) this.renderScene(State.sceneA, this.rtA, analyzer);
    if(useB&&!linked)this.renderScene(bIdx,this.rtB,analyzer);

    // Mezcla A/B
    this.mixPass.uniforms.tA.value = onlyB ? this.rtB.texture : this.rtA.texture;
    this.mixPass.uniforms.tB.value = useB ? this.rtB.texture : this.rtA.texture;
    this.fusion.bind(this.mixPass.uniforms,source,weight);
    const legacy=s=>+!nativeSubjects.has(s?.work?.id);
    this.mixPass.uniforms.legacyA.value=legacy(onlyB?sceneB:active);
    this.mixPass.uniforms.legacyB.value=useB&&!linked?legacy(sceneB):0;
    this.mixPass.uniforms.uMix.value = useB&&!linked ? State.crossfade : 0;
    this.mixPass.uniforms.uMode.value = MIX_MODE_INDEX[this.mixMode] ?? 0;
    if(this.mixPass.uniforms.depthA) {
      this.mixPass.uniforms.depthA.value=onlyB?this.rtB.depthTexture:this.rtA.depthTexture;
      this.mixPass.uniforms.depthB.value=useB?this.rtB.depthTexture:this.rtA.depthTexture;
    }

    // Bloom controlado para mantener contraste y saturación limpia
    const blend = useB ? State.crossfade : 0;
    const pulse = analyzer.kick * 0.35 + analyzer.tension * 0.18;
    const { drama, air, chaos } = State.visualMacros;
    const { impact, burst } = State.live;
    const bloom = Math.min(3, State.visual.bloomBase + drama * .48 + air * .36 + impact * .6 + burst * .85);
    this.bloomPass.strength = bloom + THREE.MathUtils.lerp(
      active.bloomPulse ?? pulse, sceneB?.bloomPulse ?? pulse, blend);
    this.bloomPass.strength*=THREE.MathUtils.lerp(active.work?.bloom??active.bloomScale??1,
      sceneB?.work?.bloom??sceneB?.bloomScale??1,blend);
    this.bloomPass.enabled = profile.bloom && !(State.autoQuality && this.adaptive.bloomOff);

    this.updateRack(time);
    if (mixing && !profile.bloom) {
      this.zoomBlurPass.enabled = false;
      this.feedbackPass.enabled = false;
      this.feedbackPass.resetHistory();
    }
    this.strobePass.uniforms.uAmt.value *= THREE.MathUtils.lerp(
      active.strobe ?? 1, sceneB?.strobe ?? 1, blend);
    this.strobePass.uniforms.uAmt.value=Math.min(State.limits.strobe,State.safety?.strobe??State.strobeLimit??1,this.strobePass.uniforms.uAmt.value);

    this.rgbSplitPass.uniforms.uAb.value = 0.18 + analyzer.kick * 1.15 + analyzer.hat * 0.35;
    const split = Math.min(3, State.visual.abAmount + chaos * 1.6 + burst * 1.8);
    this.rgbSplitPass.uniforms.uAmt.value = split * THREE.MathUtils.lerp(
      active.rgbSplit ?? 1, sceneB?.rgbSplit ?? 1, blend);
    this.finalPass.uniforms.uT.value = time;
    const optical=active.work?.optical||useB&&sceneB.work?.optical||v?.amount*v?.lines>.12;
    if(optical)this.strobePass.uniforms.uAmt.value=0;
    this.limiter?.configure(Math.max(State.limits.slew,optical?.38:0),dt);

    this.composer.render();
    this.metrics?.record(this.renderer.info);
    this.hasFrame = true;
  }
}
