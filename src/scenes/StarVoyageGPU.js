import * as THREE from 'three';
import { BaseScene } from './BaseScene.js';
import { GLSL_NOISE_3D } from '../shaders/common.glsl.js';

export class StarVoyageGPU extends BaseScene {
  constructor() {
    super('Star Voyage GPU');
    this.camBase.set(0, 0, 0);
    this.camLook.set(0, 0, -20);
    this.warpTravel = 0;
  }

  init() {
    const COUNT = 45000;
    const pos = new Float32Array(COUNT * 3);
    const seed = new Float32Array(COUNT * 3); // x: radio, y: ángulo, z: velocidad/brillo

    for (let i = 0; i < COUNT; i++) {
      const angle = Math.random() * Math.PI * 2;
      const radius = 3.5 + Math.pow(Math.random(), 0.75) * 95;
      const z = -Math.random() * 320;

      pos[i * 3] = Math.cos(angle) * radius;
      pos[i * 3 + 1] = Math.sin(angle) * radius;
      pos[i * 3 + 2] = z;

      seed[i * 3] = radius / 95;
      seed[i * 3 + 1] = Math.random();
      seed[i * 3 + 2] = 0.4 + Math.random() * 0.8;
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setAttribute('aSeed', new THREE.BufferAttribute(seed, 3));

    this.starMat = new THREE.ShaderMaterial({
      uniforms: {
        uTravel: { value: 0 },
        uTime: { value: 0 },
        uSub: { value: 0 },
        uAir: { value: 0 },
        uKick: { value: 0 },
        uTension: { value: 0 },
        uSize: { value: 1 },
        uC1: { value: new THREE.Color() },
        uC2: { value: new THREE.Color() },
        uC3: { value: new THREE.Color() }
      },
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      vertexShader: /* glsl */ `
        attribute vec3 aSeed;
        uniform float uTravel, uTime, uSub, uAir, uKick, uTension, uSize;
        varying float vMix, vAlpha;

        void main() {
          vec3 p = position;
          // Ciclo infinito en Z calculado directo en GPU
          float z = mod(p.z + uTravel * aSeed.z, 320.0) - 310.0;
          // Espiral suave con la tensión y los medios
          float twist = z * (0.002 + uTension * 0.008) + uTime * 0.15;
          float c = cos(twist), s = sin(twist);
          p.xy = mat2(c, -s, s, c) * p.xy;
          p.z = z;

          vec4 mv = modelViewMatrix * vec4(p, 1.0);
          float proximity = smoothstep(-310.0, -5.0, z);
          gl_PointSize = (14.0 + uKick * 24.0 + uAir * 10.0) * uSize * aSeed.z * (0.4 + proximity * 1.4) / -mv.z;

          vMix = aSeed.y;
          vAlpha = proximity * smoothstep(5.0, -12.0, z) * (0.5 + uSub * 0.5);
          gl_Position = projectionMatrix * mv;
        }
      `,
      fragmentShader: /* glsl */ `
        uniform vec3 uC1, uC2, uC3;
        varying float vMix, vAlpha;

        void main() {
          float r = length(gl_PointCoord - 0.5);
          if (r > 0.5) discard;
          float core = smoothstep(0.5, 0.0, r);
          vec3 col = mix(uC1, uC2, vMix);
          col = mix(col, uC3, pow(core, 3.0));
          gl_FragColor = vec4(col * pow(core, 1.5) * 1.6, core * vAlpha);
        }
      `
    });

    this.nebulaMat = new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
        uBass: { value: 0 },
        uMid: { value: 0 },
        uC0: { value: new THREE.Color() },
        uC1: { value: new THREE.Color() },
        uC2: { value: new THREE.Color() },
        uC3: { value: new THREE.Color() }
      },
      vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
      fragmentShader: /* glsl */ `
        uniform float uTime, uBass, uMid;
        uniform vec3 uC0, uC1, uC2, uC3;
        varying vec2 vUv;
        ${GLSL_NOISE_3D}

        void main() {
          vec2 uv = (vUv - 0.5) * vec2(3.2, 2.0);
          float n1 = snoise3(vec3(uv * 1.2, uTime * 0.06)) * 0.5 + 0.5;
          float n2 = snoise3(vec3(uv * 2.6 + n1 * 1.2, uTime * 0.1)) * 0.5 + 0.5;
          vec3 col = mix(uC0 * 0.25, uC1 * 0.5, smoothstep(0.25, 0.85, n1));
          col = mix(col, uC2 * 0.45, smoothstep(0.45, 0.95, n2) * (0.6 + uMid * 0.4));
          col += uC3 * pow(max(n2 - 0.62, 0.0), 2.0) * (1.5 + uBass * 2.0);
          gl_FragColor = vec4(col * (0.55 + uBass * 0.5), 1.0);
        }
      `
    });

    const nebMesh = new THREE.Mesh(new THREE.PlaneGeometry(720, 420), this.nebulaMat);
    nebMesh.position.z = -315;

    const stars = new THREE.Points(geo, this.starMat);
    stars.frustumCulled = false;

    this.group.add(nebMesh, stars);
  }

  update({ dt, time, analyzer, state }) {
    const { bands, kick, tension } = analyzer;
    const sens = state.params.sensitivity;
    const speed = (38 + bands.sub * 110 * sens + kick * 240 + tension * 90) * state.params.speed;
    this.warpTravel += speed * dt;

    const u = this.starMat.uniforms;
    u.uTravel.value = this.warpTravel;
    u.uTime.value = time;
    u.uSub.value = bands.sub * sens;
    u.uAir.value = bands.air * sens;
    u.uKick.value = kick * state.params.punch;
    u.uTension.value = tension;
    u.uSize.value = state.params.psize;
    u.uC1.value.copy(state.colors[1]);
    u.uC2.value.copy(state.colors[2]);
    u.uC3.value.copy(state.colors[3]);

    const nu = this.nebulaMat.uniforms;
    nu.uTime.value = time;
    nu.uBass.value = bands.bass * sens;
    nu.uMid.value = bands.mid * sens;
    nu.uC0.value.copy(state.colors[0]);
    nu.uC1.value.copy(state.colors[1]);
    nu.uC2.value.copy(state.colors[2]);
    nu.uC3.value.copy(state.colors[3]);
  }
}