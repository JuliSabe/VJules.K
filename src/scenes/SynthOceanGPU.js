import * as THREE from 'three';
import { BaseScene } from './BaseScene.js';
import { GLSL_NOISE_3D } from '../shaders/common.glsl.js';

export class SynthOceanGPU extends BaseScene {
  constructor() {
    super('Synth Ocean GPU');
    this.camBase.set(0, 4.2, 22);
    this.camLook.set(0, 3, -30);
  }

  init() {
    this.oceanMat = new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
        uAmp: { value: 1 },
        uAir: { value: 0 },
        uSub: { value: 0 },
        uKick: { value: 0 },
        uCam: { value: new THREE.Vector3() },
        uC0: { value: new THREE.Color() },
        uC1: { value: new THREE.Color() },
        uC2: { value: new THREE.Color() },
        uC3: { value: new THREE.Color() }
      },
      vertexShader: /* glsl */ `
        uniform float uTime, uAmp, uAir;
        varying vec3 vW, vN;
        varying float vH;

        void main() {
          vec2 p = position.xz;
          float t = uTime, a = uAmp, k = 1.0 + uAir * 2.2;
          float h = sin(p.x * 0.15 + t * 1.1) * 0.5
                  + sin(p.y * 0.2 - t * 1.7) * 0.9 * a
                  + sin((p.x + p.y) * 0.33 + t * 2.3) * 0.35 * a
                  + sin((p.x * 0.7 - p.y) * 0.7 - t * 3.1) * 0.12 * k;

          float dx = cos(p.x * 0.15 + t * 1.1) * 0.075
                   + cos((p.x + p.y) * 0.33 + t * 2.3) * 0.1155 * a
                   + cos((p.x * 0.7 - p.y) * 0.7 - t * 3.1) * 0.0588 * k;
          float dz = cos(p.y * 0.2 - t * 1.7) * 0.18 * a
                   + cos((p.x + p.y) * 0.33 + t * 2.3) * 0.1155 * a
                   - cos((p.x * 0.7 - p.y) * 0.7 - t * 3.1) * 0.084 * k;

          vN = normalize(vec3(-dx, 1.0, -dz));
          vH = h;
          vec4 w = modelMatrix * vec4(position.x, h, position.z, 1.0);
          vW = w.xyz;
          gl_Position = projectionMatrix * viewMatrix * w;
        }
      `,
      fragmentShader: /* glsl */ `
        uniform float uTime, uSub, uKick;
        uniform vec3 uCam, uC0, uC1, uC2, uC3;
        varying vec3 vW, vN;
        varying float vH;
        ${GLSL_NOISE_3D}

        void main() {
          vec3 V = normalize(uCam - vW);
          vec3 N = normalize(vN);
          vec3 R = reflect(-V, N);
          vec3 L = normalize(vec3(0.0, 0.14, -1.0));

          float fr = pow(1.0 - max(dot(N, V), 0.0), 3.0);
          vec3 col = mix(uC0 * 0.6, uC1 * 0.55, clamp(vH * 0.45 + 0.4, 0.0, 1.0));
          vec3 sky = mix(uC2, uC0 * 1.5, clamp(R.y * 2.0, 0.0, 1.0));
          col = mix(col, sky, fr * 0.85);

          col += pow(max(dot(R, L), 0.0), 90.0) * mix(uC2, uC3, 0.5) * 2.5
               + pow(max(dot(R, L), 0.0), 10.0) * uC2 * 0.35;

          float foamNoise = snoise3(vec3(vW.xz * 0.6, uTime * 0.7)) * 0.5 + 0.5;
          float crest = smoothstep(0.85, 1.65, vH + foamNoise * 0.7);
          col += crest * uC3 * (0.5 + uKick * 0.9);
          col += uC1 * uSub * 0.22;
          col = mix(col, uC0 * 0.6 + uC2 * 0.08, smoothstep(35.0, 95.0, length(uCam - vW)));
          gl_FragColor = vec4(col, 1.0);
        }
      `
    });

    const ocean = new THREE.Mesh(
      new THREE.PlaneGeometry(140, 160, 180, 200).rotateX(-Math.PI / 2),
      this.oceanMat
    );
    ocean.position.z = -40;

    this.sunMat = new THREE.ShaderMaterial({
      uniforms: {
        uSub: { value: 0 },
        uC2: { value: new THREE.Color() },
        uC3: { value: new THREE.Color() }
      },
      transparent: true,
      depthWrite: false,
      vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
      fragmentShader: /* glsl */ `
        uniform float uSub;
        uniform vec3 uC2, uC3;
        varying vec2 vUv;
        void main() {
          vec2 c = vUv - 0.5;
          float r = length(c);
          float disc = smoothstep(0.5, 0.49, r);
          float cut = step(vUv.y, 0.5) * step(fract(vUv.y * 16.0), (0.5 - vUv.y) * 1.7);
          vec3 col = mix(uC2, uC3, smoothstep(0.1, 0.9, vUv.y)) * (1.0 + uSub * 0.55);
          float glow = exp(-r * 5.0) * 0.55 * (1.0 + uSub);
          gl_FragColor = vec4(col * disc * (1.0 - cut) + uC2 * glow, max(disc * (1.0 - cut), glow));
        }
      `
    });
    const sun = new THREE.Mesh(new THREE.PlaneGeometry(42, 42), this.sunMat);
    sun.position.set(0, 12, -70);

    // 25.000 partículas de bruma/espuma marina en GPU
    const SPRAY = 25000;
    const pos = new Float32Array(SPRAY * 3);
    const seed = new Float32Array(SPRAY * 3);
    for (let i = 0; i < SPRAY; i++) {
      pos[i * 3] = (Math.random() - 0.5) * 95;
      pos[i * 3 + 1] = Math.random() * 8;
      pos[i * 3 + 2] = -75 + Math.random() * 90;
      seed[i * 3] = Math.random();
      seed[i * 3 + 1] = 0.4 + Math.random() * 0.8;
      seed[i * 3 + 2] = Math.random();
    }

    const pGeo = new THREE.BufferGeometry();
    pGeo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    pGeo.setAttribute('aSeed', new THREE.BufferAttribute(seed, 3));

    this.sprayMat = new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
        uKick: { value: 0 },
        uAir: { value: 0 },
        uSize: { value: 1 },
        uC2: { value: new THREE.Color() },
        uC3: { value: new THREE.Color() }
      },
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      vertexShader: /* glsl */ `
        attribute vec3 aSeed;
        uniform float uTime, uKick, uAir, uSize;
        varying float vAlpha, vMix;
        ${GLSL_NOISE_3D}

        void main() {
          vec3 p = position;
          float t = uTime * aSeed.y;
          p.x = mod(p.x + t * 4.5 + 47.5, 95.0) - 47.5;
          p.y = abs(sin(t * 1.8 + aSeed.x * 6.28)) * (2.5 + uKick * 4.5 + uAir * 2.0);
          p += curlNoise(p * 0.08 + uTime * 0.2) * 1.4;

          vec4 mv = modelViewMatrix * vec4(p, 1.0);
          gl_PointSize = (12.0 + uKick * 14.0) * uSize * aSeed.y / -mv.z;
          vAlpha = smoothstep(85.0, 12.0, -mv.z) * (0.35 + uAir * 0.45);
          vMix = aSeed.z;
          gl_Position = projectionMatrix * mv;
        }
      `,
      fragmentShader: /* glsl */ `
        uniform vec3 uC2, uC3;
        varying float vAlpha, vMix;
        void main() {
          float r = length(gl_PointCoord - 0.5);
          if (r > 0.5) discard;
          float g = pow(smoothstep(0.5, 0.0, r), 1.8);
          gl_FragColor = vec4(mix(uC2, uC3, vMix) * g * 1.4, g * vAlpha);
        }
      `
    });

    this.group.add(sun, ocean, new THREE.Points(pGeo, this.sprayMat));
  }

  update({ time, analyzer, state }) {
    const { bands, kick } = analyzer;
    const sens = state.params.sensitivity;

    const u = this.oceanMat.uniforms;
    u.uTime.value = time;
    u.uAmp.value = 0.8 + bands.sub * 1.5 * sens;
    u.uAir.value = bands.air * sens;
    u.uSub.value = bands.sub * sens;
    u.uKick.value = kick * state.params.punch;
    u.uCam.value.set(this.camBase.x, this.camBase.y, this.camBase.z);
    u.uC0.value.copy(state.colors[0]);
    u.uC1.value.copy(state.colors[1]);
    u.uC2.value.copy(state.colors[2]);
    u.uC3.value.copy(state.colors[3]);

    this.sunMat.uniforms.uSub.value = Math.max(bands.sub * sens, kick);
    this.sunMat.uniforms.uC2.value.copy(state.colors[2]);
    this.sunMat.uniforms.uC3.value.copy(state.colors[3]);

    const su = this.sprayMat.uniforms;
    su.uTime.value = time;
    su.uKick.value = kick * state.params.punch;
    su.uAir.value = bands.air * sens;
    su.uSize.value = state.params.psize;
    su.uC2.value.copy(state.colors[2]);
    su.uC3.value.copy(state.colors[3]);
  }
}