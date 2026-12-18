import * as THREE from 'three';
import { GenerativeScene } from './GenerativeScene.js';
import { GLSL_NOISE_3D } from '../shaders/common.glsl.js';
import { waveSpec } from '../generative/Composition.js';
import { additiveLayer, applyField, fieldUniforms, fieldVertex, particleGrid, plane } from '../generative/Field.js';

export class WaveMatrixGPU extends GenerativeScene {
  constructor() {
    super(waveSpec);
    this.camBase.set(0, 15, 32);
    this.camLook.set(0, -1, -4);
    this.shockR = 99;
    this.shockAmp = 0;
  }

  init() {
    // 1. Malla topográfica de energía debajo de las partículas
    const gridGeo = plane(this.segments ?? 160);
    this.field = fieldUniforms();
    this.gridMat = new THREE.ShaderMaterial({
      uniforms: this.field,
      ...additiveLayer,
      vertexShader: /* glsl */ `
        uniform float uTime, uSub, uBass, uMid, uAir, uTension, uTurb, uShockR, uShockAmp;
        varying vec2 vXZ;
        varying float vHeight, vRing, vDist;
        ${fieldVertex}
        ${GLSL_NOISE_3D}

        void main() {
          vec3 p = position;
          float d = length(p.xz);

          float wave = sin(d * 0.26 - uTime * 2.8) * (1.2 + uSub * 3.8 + uBass * 2.0);
          float crossWave = cos(p.x * 0.18 + uTime * 1.6) * sin(p.z * 0.18 - uTime * 1.4) * (0.8 + uMid * 2.4);
          float ring = exp(-pow(abs(d - uShockR) * 0.2, 2.0)) * 6.5 * uShockAmp;
          float detail = snoise3(vec3(p.xz * 0.08, uTime * 0.35)) * (0.6 + (uAir * 1.8 + uTension * 3.0) * uTurb);

          p.y += wave + crossWave + ring + detail;
          vXZ = position.xz;
          vHeight = p.y;
          vRing = clamp(ring * 0.22, 0.0, 1.0);
          vDist = d;

          gl_Position = projectionMatrix * modelViewMatrix * vec4(morph(p), 1.0);
        }
      `,
      fragmentShader: /* glsl */ `
        uniform vec3 uC1, uC2, uC3;
        uniform float uBass;
        varying vec2 vXZ;
        varying float vHeight, vRing, vDist;

        void main() {
          vec2 coord = vXZ * 0.42;
          vec2 fw = max(fwidth(coord), vec2(0.0001));
          vec2 grid = abs(fract(coord - 0.5) - 0.5) / fw;
          float line = 1.0 - min(min(grid.x, grid.y), 1.0);

          float hNorm = clamp(vHeight * 0.14 + 0.45, 0.0, 1.0);
          vec3 col = mix(uC1 * 0.65, uC2, hNorm);
          col = mix(col, uC3, vRing * 0.85);

          float radialFade = 1.0 - smoothstep(26.0, 54.0, vDist);
          float alpha = line * radialFade * (0.28 + hNorm * 0.38 + uBass * 0.25 + vRing * 0.5);

          gl_FragColor = vec4(col * alpha * 1.35, 1.0);
        }
      `
    });

    this.grid = new THREE.Mesh(gridGeo, this.gridMat);

    // 2. 65.536 partículas luminosas flotando sobre la matriz
    const geo = particleGrid(256,96,1986);

    this.mat = new THREE.ShaderMaterial({
      uniforms: {
        ...this.field,
        uCheap: { value: false },
        uKick: { value: 0 },
        uSize: { value: 1 },
        uPixelRatio: { value: 1 }
      },
      ...additiveLayer,
      vertexShader: /* glsl */ `
        attribute vec3 aSeed;
        uniform bool uCheap;
        uniform float uTime, uSub, uBass, uMid, uAir, uKick, uTension, uTurb, uSize, uPixelRatio, uShockR, uShockAmp;
        ${fieldVertex}
        varying float vMix, vAlpha, vShock;
        ${GLSL_NOISE_3D}

        void main() {
          vec3 p = position;
          float d = length(p.xz);

          float wave = sin(d * 0.26 - uTime * 2.8) * (1.2 + uSub * 3.8 + uBass * 2.0);
          float crossWave = cos(p.x * 0.18 + uTime * 1.6) * sin(p.z * 0.18 - uTime * 1.4) * (0.8 + uMid * 2.4);
          float ring = exp(-pow(abs(d - uShockR) * 0.2, 2.0)) * 7.5 * uShockAmp;

          vec3 flow = uCheap ? sin(p.zxy*.14+uTime*.6) : curlNoise(vec3(p.xz * 0.055, uTime * 0.28));
          flow *= (0.8 + (uMid * 2.2 + uTension * 4.5) * uTurb);
          p += flow * (0.35 + aSeed.x * 0.75);
          p.y += wave + crossWave + ring + abs(sin(p.x * 0.35 + uTime * 3.5)) * uAir * 2.2;

          vec4 mv = modelViewMatrix * vec4(morph(p), 1.0);
          float radialFade = 1.0 - smoothstep(28.0, 50.0, d);

          // Tamaño calibrado en píxeles reales para que nunca colapse a sub-píxel
          float rawSize = (115.0 + uKick * 85.0 + ring * 14.0) * uSize * uPixelRatio * (0.55 + aSeed.y * 0.85) / max(-mv.z, 1.0);
          gl_PointSize = clamp(rawSize, 2.2, 26.0);

          vMix = clamp(aSeed.z + sin(wave * 0.3) * 0.3, 0.0, 1.0);
          vShock = clamp(ring * 0.22, 0.0, 1.0);
          vAlpha = radialFade * (0.5 + uBass * 0.35 + vShock * 0.45);
          gl_Position = projectionMatrix * mv;
        }
      `,
      fragmentShader: /* glsl */ `
        uniform vec3 uC1, uC2, uC3;
        varying float vMix, vAlpha, vShock;

        void main() {
          float r = length(gl_PointCoord - 0.5);
          if (r > 0.5) discard;
          float glow = pow(1.-smoothstep(0., 0.5, r), 1.5);

          vec3 col = mix(uC1, uC2, vMix);
          col = mix(col, uC3, clamp(vShock + (1.0 - r * 2.0) * 0.4, 0.0, 1.0));
          gl_FragColor = vec4(col * glow * vAlpha * 1.15, 1.0);
        }
      `
    });

    this.points = new THREE.Points(geo, this.mat);
    this.group.add(this.grid, this.points);
  }

  setProfile(profile) {
    this.segments = profile.segments;
    if (this.grid && this.grid.geometry.parameters.widthSegments !== this.segments) {
      this.grid.geometry.dispose();
      this.grid.geometry = plane(this.segments);
    }
  }

  update({ time, analyzer, state, pixelRatio = 1, cheap = false }) {
    const seq = this.compose(state,this.field);
    applyField(this.field,this.camBase,seq);
    this.mat.uniforms.uCheap.value = cheap;
    this.shockR = state.shockAge*34;
    this.shockAmp = Math.exp(-state.shockAge*2.2);

    const { bands, kick, tension } = analyzer;
    const sens = state.params.sensitivity;

    const gu = this.gridMat.uniforms;
    gu.uTime.value = time;
    gu.uSub.value = bands.sub * sens;
    gu.uBass.value = bands.bass * sens;
    gu.uMid.value = bands.mid * sens;
    gu.uAir.value = bands.air * sens;
    gu.uTension.value = tension;
    gu.uTurb.value = state.params.turb;
    gu.uShockR.value = this.shockR;
    gu.uShockAmp.value = this.shockAmp;

    const u = this.mat.uniforms;
    u.uKick.value = kick * state.params.punch;
    u.uSize.value = state.params.psize * (cheap ? 1.32 : 1);
    u.uPixelRatio.value = pixelRatio;

    this.group.rotation.y = time * 0.05;
  }
}
