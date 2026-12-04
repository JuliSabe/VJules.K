import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
import { State, SCENE_PALETTES } from './State.js';

const FinalShader = {
  uniforms: {
    tDiffuse: { value: null },
    uT: { value: 0 },
    uAb: { value: 0 },
    uAmt: { value: 0.65 }
  },
  vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
  fragmentShader: /* glsl */ `
    uniform sampler2D tDiffuse;
    uniform float uT, uAb, uAmt;
    varying vec2 vUv;

    float hash(vec2 p) {
      return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453);
    }

    void main() {
      vec2 centered = vUv - 0.5;
      float r2 = dot(centered, centered);

      // Dispersión óptica de lente: centro nítido, separación suave solo hacia las esquinas
      vec2 dir = centered * pow(r2, 0.9) * uAb * uAmt * 0.026;

      vec3 cR  = texture2D(tDiffuse, vUv + dir).rgb;
      vec3 cRG = texture2D(tDiffuse, vUv + dir * 0.5).rgb;
      vec3 cG  = texture2D(tDiffuse, vUv).rgb;
      vec3 cGB = texture2D(tDiffuse, vUv - dir * 0.5).rgb;
      vec3 cB  = texture2D(tDiffuse, vUv - dir).rgb;

      vec3 col = vec3(
        cR.r * 0.72 + cRG.r * 0.28,
        cRG.g * 0.25 + cG.g * 0.50 + cGB.g * 0.25,
        cGB.b * 0.28 + cB.b * 0.72
      );

      // Tone mapping fílmico suave que evita empastar los brillos del Bloom
      col = (col * (2.2 * col + 0.04)) / (col * (2.1 * col + 0.65) + 0.16);

      // Viñeta sutil y grano fino
      col *= 1.0 - smoothstep(0.22, 0.82, r2) * 0.75;
      col += (hash(vUv * 900.0 + uT) - 0.5) * 0.022;

      gl_FragColor = vec4(pow(max(col, 0.0), vec3(0.95)), 1.0);
    }
  `
};

export class Engine {
  constructor(container, scenes) {
    this.container = container;
    this.scenes = scenes;

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x05010c);

    this.camera = new THREE.PerspectiveCamera(60, innerWidth / innerHeight, 0.1, 1000);
    this.renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    this.renderer.setSize(innerWidth, innerHeight);
    this.renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
    container.appendChild(this.renderer.domElement);

    // Threshold en 0.68: solo las crestas y partículas brillantes disparan Bloom
    this.bloomPass = new UnrealBloomPass(new THREE.Vector2(innerWidth, innerHeight), 0.45, 0.55, 0.68);
    this.finalPass = new ShaderPass(FinalShader);

    this.composer = new EffectComposer(this.renderer);
    this.composer.addPass(new RenderPass(this.scene, this.camera));
    this.composer.addPass(this.bloomPass);
    this.composer.addPass(this.finalPass);

    // Las escenas se agregan ya, pero se inicializan de forma perezosa:
    // la activa al arrancar y el resto en tiempos libres para no bloquear el inicio.
    this.scenes.forEach(s => this.scene.add(s.group));

    this.setScene(0);
    State.palCur.forEach((c, i) => c.copy(State.palTgt[i]));
    this.applyQuality();
    this.prewarmScenes();

    // Evita reasignar render targets en cada evento de resize (arrastre de ventana).
    this._resizeTimer = null;
    addEventListener('resize', () => {
      clearTimeout(this._resizeTimer);
      this._resizeTimer = setTimeout(() => this.applyQuality(), 120);
    });

    // Si el contexto WebGL se pierde, permitimos que el navegador lo restaure.
    this.contextLost = false;
    this.renderer.domElement.addEventListener('webglcontextlost', e => {
      e.preventDefault();
      this.contextLost = true;
    });
    this.renderer.domElement.addEventListener('webglcontextrestored', () => {
      this.contextLost = false;
      this.applyQuality();
    });
  }

  ensureScene(index) {
    const scene = this.scenes[index];
    if (!scene) return null;
    if (!scene._inited) {
      scene.init();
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
      const index = pending.shift();
      if (index === undefined) return;
      this.ensureScene(index);
      if (pending.length) idle(step);
    };
    idle(step);
  }

  setScene(idx) {
    const i = Math.trunc(idx);
    if (!Number.isInteger(i) || i < 0 || i >= this.scenes.length) return;
    this.ensureScene(i);
    State.curScene = i;
    this.scenes.forEach((s, n) => (s.group.visible = n === i));
    if (!State.isOutput && State.paletteMode === 'auto') {
      const key = State.auto && State.autoPalette ? State.autoPalette : SCENE_PALETTES[i];
      State.setPalette(key);
    }
  }

  applyQuality() {
    this.camera.aspect = innerWidth / innerHeight;
    this.camera.updateProjectionMatrix();
    const pr = Math.min(devicePixelRatio, 2) * State.quality;
    this.renderer.setPixelRatio(pr);
    if (this.composer.setPixelRatio) this.composer.setPixelRatio(pr);
    this.renderer.setSize(innerWidth, innerHeight);
    this.composer.setSize(innerWidth, innerHeight);
  }

  render(dt, time, analyzer) {
    if (this.contextLost) return;
    const active = this.scenes[State.curScene];
    if (!active) return;
    const pixelRatio = this.renderer.getPixelRatio();
    active.update({ dt, time, analyzer, state: State, pixelRatio });
    analyzer.trig = false;

    const { swayX, swayY, zoom } = analyzer.springs;
    this.camera.position.set(
      active.camBase.x + swayX.pos,
      active.camBase.y + swayY.pos,
      active.camBase.z
    );
    this.camera.lookAt(active.camLook);
    this.camera.fov = Math.max(35, Math.min(85, 60 - zoom.pos));
    this.camera.updateProjectionMatrix();

    // Bloom controlado para mantener contraste y saturación limpia
    this.bloomPass.strength = State.bloomBase + analyzer.kick * 0.35 + analyzer.tension * 0.18;
    this.finalPass.uniforms.uT.value = time;
    this.finalPass.uniforms.uAb.value = 0.18 + analyzer.kick * 1.15 + analyzer.hat * 0.35;
    this.finalPass.uniforms.uAmt.value = State.abAmount;

    this.composer.render();
  }
}