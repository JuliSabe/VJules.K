import * as THREE from 'three';
import { BaseScene } from './BaseScene.js';
import { GLSL_NOISE_3D } from '../shaders/common.glsl.js';

export class TorusKnotGPU extends BaseScene {
  constructor() {
    super('Torus Knot GPU');
    this.camBase.set(0, 0, 24);
    this.camLook.set(0, 0, 0);
  }

  init() {
    const knotGeo = new THREE.TorusKnotGeometry(6.2, 1.75, 220, 32, 2, 3);
    this.knotMat = new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
        uSub: { value: 0 },
        uMid: { value: 0 },
        uAir: { value: 0 },
        uKick: { value: 0 },
        uC0: { value: new THREE.Color() },
        uC1: { value: new THREE.Color() },
        uC2: { value: new THREE.Color() },
        uC3: { value: new THREE.Color() }
      },
      vertexShader: /* glsl */ `
        uniform float uTime, uSub, uMid, uAir, uKick;
        varying vec3 vNormal, vViewDir, vPos;
        varying float vWave;
        ${GLSL_NOISE_3D}

        void main() {
          float ripple = sin(position.x * 1.4 + uTime * 3.0) * cos(position.y * 1.4 - uTime * 2.5);
          float turb = snoise3(position * 0.35 + uTime * 0.5);
          float disp = ripple * (0.2 + uMid * 0.9) + turb * (0.25 + uAir * 0.8) + uSub * 0.55 + uKick * 0.45;
          vWave = disp;

          vec3 pos = position + normal * disp;
          vPos = pos;
          vec4 mv = modelViewMatrix * vec4(pos, 1.0);
          vNormal = normalize(normalMatrix * normal);
          vViewDir = normalize(-mv.xyz);
          gl_Position = projectionMatrix * mv;
        }
      `,
      fragmentShader: /* glsl */ `
        uniform vec3 uC0, uC1, uC2, uC3;
        uniform float uKick;
        varying vec3 vNormal, vViewDir, vPos;
        varying float vWave;

        void main() {
          vec3 N = normalize(vNormal);
          vec3 V = normalize(vViewDir);
          float fresnel = pow(1.0 - max(dot(N, V), 0.0), 2.4);
          float stripe = smoothstep(0.3, 0.9, sin(vPos.x * 1.5 + vPos.y * 1.5 + vWave * 4.0) * 0.5 + 0.5);

          vec3 body = mix(uC0 * 0.4, uC1, stripe);
          body = mix(body, uC2, fresnel * 0.85);
          body += uC3 * pow(fresnel, 3.5) * (1.2 + uKick * 1.4);
          gl_FragColor = vec4(body, 1.0);
        }
      `
    });

    this.knot = new THREE.Mesh(knotGeo, this.knotMat);

    // 25.000 partículas de aura en GPU
    const PCOUNT = 25000;
    const pos = new Float32Array(PCOUNT * 3);
    const seed = new Float32Array(PCOUNT * 3);
    for (let i = 0; i < PCOUNT; i++) {
      const a = Math.random() * Math.PI * 2;
      const r = 4 + Math.random() * 14;
      pos[i * 3] = Math.cos(a) * r;
      pos[i * 3 + 1] = (Math.random() - 0.5) * 18;
      pos[i * 3 + 2] = Math.sin(a) * r;
      seed[i * 3] = Math.random();
      seed[i * 3 + 1] = Math.random();
      seed[i * 3 + 2] = 0.5 + Math.random();
    }

    const pGeo = new THREE.BufferGeometry();
    pGeo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    pGeo.setAttribute('aSeed', new THREE.BufferAttribute(seed, 3));

    this.partMat = new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
        uTurb: { value: 1 },
        uKick: { value: 0 },
        uSize: { value: 1 },
        uC2: { value: new THREE.Color() },
        uC3: { value: new THREE.Color() }
      },
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      vertexShader: /* glsl */ `
        attribute vec3 aSeed;
        uniform float uTime, uTurb, uKick, uSize;
        varying float vMix, vAlpha;
        ${GLSL_NOISE_3D}

        void main() {
          vec3 p = position;
          p += curlNoise(p * 0.1 + uTime * 0.22) * (2.5 + uTurb * 4.5);
          vec4 mv = modelViewMatrix * vec4(p, 1.0);
          gl_PointSize = (16.0 + uKick * 20.0) * uSize * aSeed.z / -mv.z;
          vMix = aSeed.x;
          vAlpha = smoothstep(55.0, 10.0, -mv.z) * 0.65;
          gl_Position = projectionMatrix * mv;
        }
      `,
      fragmentShader: /* glsl */ `
        uniform vec3 uC2, uC3;
        varying float vMix, vAlpha;
        void main() {
          float r = length(gl_PointCoord - 0.5);
          if (r > 0.5) discard;
          float g = pow(smoothstep(0.5, 0.0, r), 1.8);
          gl_FragColor = vec4(mix(uC2, uC3, vMix) * g * 1.4, g * vAlpha);
        }
      `
    });

    this.group.add(this.knot, new THREE.Points(pGeo, this.partMat));
  }

  update({ time, analyzer, state }) {
    const { bands, kick, snare } = analyzer;
    const sens = state.params.sensitivity;

    this.knot.rotation.x = time * 0.45;
    this.knot.rotation.y = time * 0.32;
    this.knot.scale.setScalar(0.88 + bands.sub * 0.25 * sens + snare * 0.1);

    const ku = this.knotMat.uniforms;
    ku.uTime.value = time;
    ku.uSub.value = bands.sub * sens;
    ku.uMid.value = bands.mid * sens;
    ku.uAir.value = bands.air * sens;
    ku.uKick.value = kick * state.params.punch;
    ku.uC0.value.copy(state.colors[0]);
    ku.uC1.value.copy(state.colors[1]);
    ku.uC2.value.copy(state.colors[2]);
    ku.uC3.value.copy(state.colors[3]);

    const pu = this.partMat.uniforms;
    pu.uTime.value = time;
    pu.uTurb.value = state.params.turb;
    pu.uKick.value = kick * state.params.punch;
    pu.uSize.value = state.params.psize;
    pu.uC2.value.copy(state.colors[2]);
    pu.uC3.value.copy(state.colors[3]);
  }
}