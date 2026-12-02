import * as THREE from 'three';
import { BaseScene } from './BaseScene.js';

export class NeonHighwayGPU extends BaseScene {
  constructor() {
    super('Neon Highway GPU');
    this.camBase.set(0, 0, 18);
    this.camLook.set(0, 0, -40);
    this.ringCount = 120;
    this.dummy = new THREE.Object3D();
    this.travel = 0;
  }

  init() {
    const ringGeo = new THREE.TorusGeometry(8.5, 0.08, 6, 6); // Hexágonos neón afilados
    this.ringMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.85,
      blending: THREE.AdditiveBlending
    });
    this.rings = new THREE.InstancedMesh(ringGeo, this.ringMat, this.ringCount);

    // 25.000 partículas deslizando por las paredes del túnel en GPU
    const PCOUNT = 25000;
    const pos = new Float32Array(PCOUNT * 3);
    const seed = new Float32Array(PCOUNT * 3);
    for (let i = 0; i < PCOUNT; i++) {
      const ang = Math.random() * Math.PI * 2;
      const rad = 7.8 + Math.random() * 14;
      pos[i * 3] = Math.cos(ang) * rad;
      pos[i * 3 + 1] = Math.sin(ang) * rad;
      pos[i * 3 + 2] = -Math.random() * 240;
      seed[i * 3] = Math.random();
      seed[i * 3 + 1] = 0.5 + Math.random() * 0.9;
      seed[i * 3 + 2] = ang;
    }

    const pGeo = new THREE.BufferGeometry();
    pGeo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    pGeo.setAttribute('aSeed', new THREE.BufferAttribute(seed, 3));

    this.partMat = new THREE.ShaderMaterial({
      uniforms: {
        uTravel: { value: 0 },
        uKick: { value: 0 },
        uAir: { value: 0 },
        uSize: { value: 1 },
        uC1: { value: new THREE.Color() },
        uC2: { value: new THREE.Color() }
      },
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      vertexShader: /* glsl */ `
        attribute vec3 aSeed;
        uniform float uTravel, uKick, uAir, uSize;
        varying float vMix, vAlpha;

        void main() {
          vec3 p = position;
          p.z = mod(p.z + uTravel * aSeed.y, 240.0) - 220.0;
          vec4 mv = modelViewMatrix * vec4(p, 1.0);
          gl_PointSize = (16.0 + uKick * 18.0 + uAir * 10.0) * uSize * aSeed.y / -mv.z;
          vMix = aSeed.x;
          vAlpha = smoothstep(-220.0, -20.0, p.z) * smoothstep(18.0, -5.0, p.z);
          gl_Position = projectionMatrix * mv;
        }
      `,
      fragmentShader: /* glsl */ `
        uniform vec3 uC1, uC2;
        varying float vMix, vAlpha;
        void main() {
          float r = length(gl_PointCoord - 0.5);
          if (r > 0.5) discard;
          float g = pow(smoothstep(0.5, 0.0, r), 1.7);
          gl_FragColor = vec4(mix(uC1, uC2, vMix) * g * 1.5, g * vAlpha);
        }
      `
    });

    const pts = new THREE.Points(pGeo, this.partMat);
    pts.frustumCulled = false;
    this.group.add(this.rings, pts);
  }

  update({ dt, time, analyzer, state }) {
    const { bands, kick, tension } = analyzer;
    const sens = state.params.sensitivity;
    const speed = (28 + bands.bass * 65 * sens + kick * 95 + tension * 45) * state.params.speed;
    this.travel += speed * dt;

    const span = 240;
    const spacing = span / this.ringCount;
    const colorTmp = new THREE.Color();

    for (let i = 0; i < this.ringCount; i++) {
      const z = ((i * spacing + this.travel) % span) - 220;
      const normZ = (z + 220) / span; // 0 en el fondo, 1 cerca de cámara
      const waveX = Math.sin(z * 0.03 + time * 1.4) * (1.8 + bands.mid * 4 * sens);
      const waveY = Math.cos(z * 0.025 + time * 1.1) * (1.4 + bands.lowMid * 3 * sens);

      this.dummy.position.set(waveX, waveY, z);
      this.dummy.rotation.z = z * 0.02 + time * 0.5 + (i % 2 ? 0.52 : 0);
      const pulse = 1 + kick * 0.35 * Math.sin(normZ * Math.PI * 3 - time * 8);
      this.dummy.scale.setScalar(pulse);
      this.dummy.updateMatrix();
      this.rings.setMatrixAt(i, this.dummy.matrix);

      colorTmp.copy(i % 2 === 0 ? state.colors[1] : state.colors[2]).lerp(state.colors[3], normZ * 0.6 + kick * 0.3);
      this.rings.setColorAt(i, colorTmp);
    }
    this.rings.instanceMatrix.needsUpdate = true;
    if (this.rings.instanceColor) this.rings.instanceColor.needsUpdate = true;

    const u = this.partMat.uniforms;
    u.uTravel.value = this.travel * 1.6;
    u.uKick.value = kick * state.params.punch;
    u.uAir.value = bands.air * sens;
    u.uSize.value = state.params.psize;
    u.uC1.value.copy(state.colors[1]);
    u.uC2.value.copy(state.colors[3]);
  }
}