import * as THREE from 'three';
import { BaseScene } from './BaseScene.js';
import { GLSL_NOISE_3D } from '../shaders/common.glsl.js';

export class InfernoGPU extends BaseScene {
  constructor() {
    super('Inferno GPU');
    this.camBase.set(0, 2, 26);
    this.camLook.set(0, 2, 0);
  }

  init() {
    this.fireMat = new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
        uSub: { value: 0 },
        uMid: { value: 0 },
        uKick: { value: 0 },
        uTurb: { value: 1 },
        uOct: { value: 5 },
        uC0: { value: new THREE.Color() },
        uC1: { value: new THREE.Color() },
        uC2: { value: new THREE.Color() },
        uC3: { value: new THREE.Color() }
      },
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
      fragmentShader: /* glsl */ `
        uniform float uTime, uSub, uMid, uKick, uTurb;
        uniform int uOct;
        uniform vec3 uC0, uC1, uC2, uC3;
        varying vec2 vUv;
        ${GLSL_NOISE_3D}

        float fbm(vec3 p) {
          float v = 0.0, a = 0.5;
          // LOD: a 75%/50% de resolución usamos 4/3 octavas en vez de 5.
          // El fuego gana bastante GPU sin perder la forma general.
          for (int i = 0; i < 5; i++) {
            if (i >= uOct) break;
            v += a * (snoise3(p) * 0.5 + 0.5);
            p = p * 2.04 + vec3(1.7, 9.2, 3.1);
            a *= 0.5;
          }
          return v;
        }

        float layer(vec2 uv, float sc, float sp, float sd, float hb) {
          float x = uv.x * 10.0 * sc;
          float y = uv.y;
          float w = fbm(vec3(x * 0.4 + sd, y * 2.2 - uTime * sp * 0.45, uTime * 0.2));
          vec3 p = vec3(x + (w - 0.5) * 2.8 * uTurb * (0.25 + y), y * 4.5 * sc - uTime * sp, sd);
          float f = fbm(p * vec3(0.45, 0.65, 0.5));
          float r = 1.0 - abs(fbm(p * vec3(0.6, 0.9, 0.5) + vec3(0.0, sd, 0.0)) * 2.0 - 1.0);
          float ht = hb + 0.35 * fbm(vec3(uv.x * (4.0 + sc * 2.0) + sd, uTime * 0.4 * sp, 1.0)) + uSub * 0.32 + uKick * 0.28;
          return clamp((1.0 - y / ht) * 1.15 + (f - 0.5) * 1.15 + (r - 0.55) * 0.7, 0.0, 1.0);
        }

        void main() {
          float edge = smoothstep(0.0, 0.08, vUv.x) * (1.0 - smoothstep(0.92, 1.0, vUv.x));
          float d = max(
            max(layer(vUv, 0.8, 0.95, 3.1, 0.22) * 0.75, layer(vUv, 1.0, 1.3, 7.4, 0.3) * 0.9),
            layer(vUv, 1.3, 1.75, 1.7, 0.2)
          ) * edge;
          d = pow(d, 1.2) * 1.25;

          vec3 c = mix(uC0, uC1, smoothstep(0.0, 0.35, d));
          c = mix(c, uC2, smoothstep(0.35, 0.8, d));
          c = mix(c, uC3, smoothstep(0.85, 1.3, d));
          c += uC1 * exp(-vUv.y * 5.5) * (0.18 + uSub * 0.5 + uKick * 0.45);
          gl_FragColor = vec4(c * min(d * 1.5, 1.35), 1.0);
        }
      `
    });

    const firePlane = new THREE.Mesh(new THREE.PlaneGeometry(62, 30), this.fireMat);
    firePlane.position.set(0, -1, 0);

    // 30.000 chispas ascendentes simuladas 100% en GPU
    const SPARKS = 30000;
    const pos = new Float32Array(SPARKS * 3);
    const seed = new Float32Array(SPARKS * 3);
    for (let i = 0; i < SPARKS; i++) {
      pos[i * 3] = (Math.random() - 0.5) * 56;
      pos[i * 3 + 1] = -14 + Math.random() * 34;
      pos[i * 3 + 2] = (Math.random() - 0.5) * 14;
      seed[i * 3] = Math.random(); // fase altura
      seed[i * 3 + 1] = 0.4 + Math.random() * 0.9; // velocidad ascenso
      seed[i * 3 + 2] = Math.random(); // mezcla color
    }

    const sGeo = new THREE.BufferGeometry();
    sGeo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    sGeo.setAttribute('aSeed', new THREE.BufferAttribute(seed, 3));

    this.sparkMat = new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
        uSub: { value: 0 },
        uKick: { value: 0 },
        uTurb: { value: 1 },
        uSize: { value: 1 },
        uC2: { value: new THREE.Color() },
        uC3: { value: new THREE.Color() }
      },
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      vertexShader: /* glsl */ `
        attribute vec3 aSeed;
        uniform float uTime, uSub, uKick, uTurb, uSize;
        varying float vLife, vMix;
        ${GLSL_NOISE_3D}

        void main() {
          vec3 p = position;
          float climb = mod(aSeed.x * 34.0 + uTime * (6.0 + uSub * 8.0) * aSeed.y, 34.0);
          p.y = -14.0 + climb;
          vLife = 1.0 - (climb / 34.0);

          vec3 swirl = curlNoise(vec3(p.x * 0.12, p.y * 0.12 - uTime * 0.4, aSeed.z * 5.0));
          p.xz += swirl.xz * (1.8 + uTurb * 3.5) * (1.0 - vLife * 0.5);

          vec4 mv = modelViewMatrix * vec4(p, 1.0);
          gl_PointSize = (13.0 + uKick * 16.0) * uSize * aSeed.y * (0.3 + vLife) / -mv.z;
          vMix = aSeed.z;
          gl_Position = projectionMatrix * mv;
        }
      `,
      fragmentShader: /* glsl */ `
        uniform vec3 uC2, uC3;
        varying float vLife, vMix;
        void main() {
          float r = length(gl_PointCoord - 0.5);
          if (r > 0.5) discard;
          float g = pow(smoothstep(0.5, 0.0, r), 1.8);
          vec3 col = mix(uC2, uC3, vMix * vLife);
          gl_FragColor = vec4(col * g * 1.6, g * vLife);
        }
      `
    });

    this.group.add(firePlane, new THREE.Points(sGeo, this.sparkMat));
  }

  update({ time, analyzer, state }) {
    const { bands, kick } = analyzer;
    const sens = state.params.sensitivity;

    const fu = this.fireMat.uniforms;
    fu.uTime.value = time;
    fu.uSub.value = Math.min(1.4, bands.sub * sens);
    fu.uMid.value = bands.mid * sens;
    fu.uKick.value = kick * state.params.punch;
    fu.uTurb.value = state.params.turb;
    fu.uOct.value = state.quality < 0.6 ? 3 : state.quality < 1 ? 4 : 5;
    fu.uC0.value.copy(state.colors[0]);
    fu.uC1.value.copy(state.colors[1]);
    fu.uC2.value.copy(state.colors[2]);
    fu.uC3.value.copy(state.colors[3]);

    const su = this.sparkMat.uniforms;
    su.uTime.value = time;
    su.uSub.value = bands.sub * sens;
    su.uKick.value = kick * state.params.punch;
    su.uTurb.value = state.params.turb;
    su.uSize.value = state.params.psize;
    su.uC2.value.copy(state.colors[2]);
    su.uC3.value.copy(state.colors[3]);
  }
}