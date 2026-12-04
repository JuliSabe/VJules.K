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
    this.speedSmoothed = 14;
    this.colorTmp = new THREE.Color();
  }

  init() {
    const ringGeo = new THREE.TorusGeometry(8.5, 0.08, 6, 6); // Hexágonos neón afilados
    this.ringMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.5,
      blending: THREE.AdditiveBlending
    });
    this.rings = new THREE.InstancedMesh(ringGeo, this.ringMat, this.ringCount);

    // 18.000 partículas deslizando por las paredes del túnel en GPU
    const PCOUNT = 18000;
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
          gl_PointSize = (9.0 + uKick * 7.0 + uAir * 4.0) * uSize * aSeed.y / -mv.z;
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
          gl_FragColor = vec4(mix(uC1, uC2, vMix) * g * 1.1, g * vAlpha * 0.9);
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
    // Velocidad más baja y suavizada: el túnel respira en vez de saltar con cada golpe.
    const targetSpeed = (12 + bands.bass * 26 * sens + kick * 32 + tension * 14) * state.params.speed;
    this.speedSmoothed += (targetSpeed - this.speedSmoothed) * Math.min(1, dt * 2.2);
    this.travel += this.speedSmoothed * dt;

    const span = 240;
    const spacing = span / this.ringCount;

    for (let i = 0; i < this.ringCount; i++) {
      const z = ((i * spacing + this.travel) % span) - 220;
      const normZ = (z + 220) / span; // 0 en el fondo, 1 cerca de cámara
      const waveX = Math.sin(z * 0.025 + time * 0.8) * (0.6 + bands.mid * 1.4 * sens);
      const waveY = Math.cos(z * 0.02 + time * 0.6) * (0.5 + bands.lowMid * 1.1 * sens);

      this.dummy.position.set(waveX, waveY, z);
      this.dummy.rotation.z = z * 0.012 + time * 0.18 + (i % 2 ? 0.35 : 0);
      const pulse = 1 + kick * 0.12 * Math.sin(normZ * Math.PI * 2 - time * 3.5);
      this.dummy.scale.setScalar(pulse);
      this.dummy.updateMatrix();
      this.rings.setMatrixAt(i, this.dummy.matrix);

      this.colorTmp.copy(i % 2 === 0 ? state.colors[1] : state.colors[2]).lerp(state.colors[3], normZ * 0.35 + kick * 0.12);
      this.rings.setColorAt(i, this.colorTmp);
    }
    this.rings.instanceMatrix.needsUpdate = true;
    if (this.rings.instanceColor) this.rings.instanceColor.needsUpdate = true;

    const u = this.partMat.uniforms;
    u.uTravel.value = this.travel;
    u.uKick.value = kick * state.params.punch;
    u.uAir.value = bands.air * sens;
    u.uSize.value = state.params.psize;
    u.uC1.value.copy(state.colors[1]);
    u.uC2.value.copy(state.colors[3]);
  }
}