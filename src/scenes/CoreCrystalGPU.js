import * as THREE from 'three';
import { BaseScene } from './BaseScene.js';
import { GLSL_NOISE_3D } from '../shaders/common.glsl.js';

export class CoreCrystalGPU extends BaseScene {
  constructor() {
    super('Core Crystal GPU');
    this.camBase.set(0, 0, 26);
    this.camLook.set(0, 0, 0);
    this.shardCount = 360;
    this.dummy = new THREE.Object3D();
    this.shardData = [];
  }

  init() {
    // 1. Núcleo central con desplazamiento orgánico y brillo Fresnel
    this.coreMat = new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
        uSub: { value: 0 },
        uKick: { value: 0 },
        uC0: { value: new THREE.Color() },
        uC1: { value: new THREE.Color() },
        uC3: { value: new THREE.Color() }
      },
      vertexShader: /* glsl */ `
        uniform float uTime, uSub, uKick;
        varying vec3 vNormal, vViewDir;
        varying float vDisp;
        ${GLSL_NOISE_3D}

        void main() {
          float n = snoise3(normal * 2.2 + uTime * 0.7);
          vDisp = n;
          vec3 pos = position + normal * (n * (0.45 + uSub * 1.6) + uKick * 0.9);
          vec4 mv = modelViewMatrix * vec4(pos, 1.0);
          vNormal = normalize(normalMatrix * normal);
          vViewDir = normalize(-mv.xyz);
          gl_Position = projectionMatrix * mv;
        }
      `,
      fragmentShader: /* glsl */ `
        uniform vec3 uC0, uC1, uC3;
        uniform float uKick;
        varying vec3 vNormal, vViewDir;
        varying float vDisp;

        void main() {
          float fresnel = pow(1.0 - max(dot(normalize(vNormal), normalize(vViewDir)), 0.0), 2.6);
          vec3 base = mix(uC0 * 0.5, uC1 * 0.8, vDisp * 0.5 + 0.5);
          vec3 col = mix(base, uC3 * (1.4 + uKick * 1.2), fresnel);
          gl_FragColor = vec4(col, 1.0);
        }
      `
    });

    this.coreMesh = new THREE.Mesh(new THREE.IcosahedronGeometry(4.4, 3), this.coreMat);
    this.outerWire = new THREE.Mesh(
      new THREE.IcosahedronGeometry(6.8, 2),
      new THREE.MeshBasicMaterial({
        color: 0x00ffcc,
        wireframe: true,
        transparent: true,
        opacity: 0.55,
        blending: THREE.AdditiveBlending
      })
    );

    // 2. 360 cristales instanciados en 3 anillos espectrales (sub, mid, air)
    const shardGeo = new THREE.OctahedronGeometry(0.32, 0);
    this.shardMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.85,
      blending: THREE.AdditiveBlending
    });
    this.shards = new THREE.InstancedMesh(shardGeo, this.shardMat, this.shardCount);

    for (let i = 0; i < this.shardCount; i++) {
      const ring = i % 3; // 0: sub-bass, 1: mid, 2: air
      this.shardData.push({
        ring,
        angle: (i / this.shardCount) * Math.PI * 2 * (ring + 1),
        radius: 8.5 + ring * 3.2 + (Math.random() - 0.5) * 1.4,
        yOffset: (Math.random() - 0.5) * 3.5,
        speed: (0.25 + Math.random() * 0.4) * (ring % 2 === 0 ? 1 : -1),
        phase: Math.random() * Math.PI * 2
      });
    }

    // 3. 20.000 partículas orbitales en GPU
    const PCOUNT = 20000;
    const pos = new Float32Array(PCOUNT * 3);
    const seed = new Float32Array(PCOUNT * 3);
    for (let i = 0; i < PCOUNT; i++) {
      const r = 6 + Math.pow(Math.random(), 0.7) * 34;
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.acos(2 * Math.random() - 1);
      pos[i * 3] = r * Math.sin(phi) * Math.cos(theta);
      pos[i * 3 + 1] = r * Math.sin(phi) * Math.sin(theta);
      pos[i * 3 + 2] = r * Math.cos(phi);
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
        uAir: { value: 0 },
        uKick: { value: 0 },
        uSize: { value: 1 },
        uC1: { value: new THREE.Color() },
        uC2: { value: new THREE.Color() }
      },
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      vertexShader: /* glsl */ `
        attribute vec3 aSeed;
        uniform float uTime, uAir, uKick, uSize;
        varying float vMix, vAlpha;
        ${GLSL_NOISE_3D}

        void main() {
          vec3 p = position;
          float ang = uTime * 0.18 * aSeed.z;
          float c = cos(ang), s = sin(ang);
          p.xz = mat2(c, -s, s, c) * p.xz;
          p += curlNoise(p * 0.08 + uTime * 0.15) * (1.2 + uAir * 3.5);

          vec4 mv = modelViewMatrix * vec4(p, 1.0);
          gl_PointSize = (15.0 + uKick * 16.0) * uSize * aSeed.z / -mv.z;
          vMix = aSeed.x;
          vAlpha = smoothstep(70.0, 12.0, -mv.z) * (0.35 + uAir * 0.5);
          gl_Position = projectionMatrix * mv;
        }
      `,
      fragmentShader: /* glsl */ `
        uniform vec3 uC1, uC2;
        varying float vMix, vAlpha;
        void main() {
          float r = length(gl_PointCoord - 0.5);
          if (r > 0.5) discard;
          float g = pow(smoothstep(0.5, 0.0, r), 1.8);
          gl_FragColor = vec4(mix(uC1, uC2, vMix) * g * 1.5, g * vAlpha);
        }
      `
    });

    this.group.add(this.coreMesh, this.outerWire, this.shards, new THREE.Points(pGeo, this.partMat));
  }

  update({ time, analyzer, state }) {
    const { bands, kick, snare, hat } = analyzer;
    const sens = state.params.sensitivity;

    this.coreMat.uniforms.uTime.value = time;
    this.coreMat.uniforms.uSub.value = bands.sub * sens;
    this.coreMat.uniforms.uKick.value = kick * state.params.punch;
    this.coreMat.uniforms.uC0.value.copy(state.colors[0]);
    this.coreMat.uniforms.uC1.value.copy(state.colors[1]);
    this.coreMat.uniforms.uC3.value.copy(state.colors[3]);

    this.coreMesh.rotation.y = time * 0.25;
    this.outerWire.rotation.y = -time * 0.35;
    this.outerWire.rotation.x = time * 0.2;
    this.outerWire.scale.setScalar(1 + kick * 0.28 + snare * 0.12);
    this.outerWire.material.color.copy(state.colors[2]).lerp(state.colors[3], hat * 0.7);

    // Actualizar instancias según su banda asignada
    const bandVals = [bands.sub * sens, bands.mid * sens, bands.air * sens];
    for (let i = 0; i < this.shardCount; i++) {
      const d = this.shardData[i];
      const bVal = bandVals[d.ring];
      const a = d.angle + time * d.speed;
      const r = d.radius + bVal * 2.4;

      this.dummy.position.set(
        Math.cos(a) * r,
        d.yOffset + Math.sin(time * 2 + d.phase) * (0.6 + bVal * 1.5),
        Math.sin(a) * r
      );
      this.dummy.rotation.set(time + d.phase, a, time * 0.7);
      const sc = 0.6 + bVal * 1.6;
      this.dummy.scale.set(sc, sc * (1.2 + bVal), sc);
      this.dummy.updateMatrix();
      this.shards.setMatrixAt(i, this.dummy.matrix);
    }
    this.shards.instanceMatrix.needsUpdate = true;
    this.shardMat.color.copy(state.colors[1]).lerp(state.colors[3], kick * 0.5);

    const pu = this.partMat.uniforms;
    pu.uTime.value = time;
    pu.uAir.value = bands.air * sens;
    pu.uKick.value = kick * state.params.punch;
    pu.uSize.value = state.params.psize;
    pu.uC1.value.copy(state.colors[1]);
    pu.uC2.value.copy(state.colors[2]);
  }
}