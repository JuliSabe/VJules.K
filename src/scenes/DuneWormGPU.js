import * as THREE from 'three';
import { BaseScene } from './BaseScene.js';
import { Spring } from '../audio/Physics.js';
import { GLSL_NOISE_3D } from '../shaders/common.glsl.js';

const Z_AXIS = new THREE.Vector3(0, 0, 1);

export class DuneWormGPU extends BaseScene {
  constructor() {
    super('Dune Worm GPU');
    this.camBase.set(0, 7.0, 28);
    this.camLook.set(0, 6.8, -12);

    // Resorte del embate: el gusano se lanza hacia la cámara en cada golpe fuerte.
    this.lunge = new Spring(75, 10);
    this.lungeCooldown = 0;

    this.segCount = 46;
    this.wormLength = 60;
    this.emergeS = 0.36;

    this.dummy = new THREE.Object3D();
    this.tmpDir = new THREE.Vector3();
    this.headPos = new THREE.Vector3();
    this.emergePos = new THREE.Vector3();
    this.pts = [];
    for (let i = 0; i < this.segCount; i++) this.pts.push(new THREE.Vector3());

    this.planets = [];
    this.planetMats = [];
    this.ringMats = [];
    this.teethRings = [];
  }

  createWormMaterial() {
    return new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
        uSub: { value: 0 },
        uKick: { value: 0 },
        uTension: { value: 0 },
        uC0: { value: new THREE.Color() },
        uC1: { value: new THREE.Color() },
        uC2: { value: new THREE.Color() },
        uC3: { value: new THREE.Color() }
      },
      vertexShader: /* glsl */ `
        varying vec3 vN, vView, vW;

        void main() {
          vec4 lp;
          vec3 wn;
          #ifdef USE_INSTANCING
            lp = instanceMatrix * vec4(position, 1.0);
            wn = mat3(modelMatrix) * mat3(instanceMatrix) * normal;
          #else
            lp = vec4(position, 1.0);
            wn = mat3(modelMatrix) * normal;
          #endif
          vec4 wp = modelMatrix * lp;
          vW = wp.xyz;
          vN = normalize(wn);
          vec4 mv = viewMatrix * wp;
          vView = normalize(-mv.xyz);
          gl_Position = projectionMatrix * mv;
        }
      `,
      fragmentShader: /* glsl */ `
        uniform float uTime, uSub, uKick, uTension;
        uniform vec3 uC0, uC1, uC2, uC3;
        varying vec3 vN, vView, vW;
        ${GLSL_NOISE_3D}

        void main() {
          vec3 N = normalize(vN);
          vec3 V = normalize(vView);
          vec3 L = normalize(vec3(-0.45, 0.75, 0.5));
          float diff = clamp(dot(N, L), 0.0, 1.0);
          float rim = pow(1.0 - clamp(dot(N, V), 0.0, 1.0), 2.4);
          float bounce = clamp(dot(N, vec3(0.0, -1.0, 0.0)), 0.0, 1.0);

          // Placas y surcos orgánicos de la piel del gusano de arena
          float plates = snoise3(vW * vec3(0.55, 1.35, 0.38) + vec3(0.0, uTime * 0.22, 0.0));
          float ridges = smoothstep(0.15, 0.5, plates) * 0.6 + smoothstep(0.5, 0.85, plates) * 0.45;
          float crack = smoothstep(0.11, 0.0, abs(plates + 0.25));
          float rings = sin(vW.z * 1.4 + snoise3(vW * 0.3) * 2.0);
          float ringLines = smoothstep(0.55, 0.95, rings);

          vec3 amb = uC0 * 1.55 + uC1 * 0.08;
          vec3 lit = uC1 * (0.55 + diff * 0.8) + uC2 * diff * 0.2;
          vec3 skin = mix(amb, lit, clamp(diff * 0.85 + bounce * 0.16, 0.0, 1.0));
          skin = mix(skin, uC1 * 1.3 + uC3 * 0.08, ringLines * 0.26);
          skin *= 0.62 + ridges * 0.5;

          // Grietas bioluminiscentes que laten con el grave y la tensión
          float pulse = 0.2 + uSub * 0.9 + uKick * 1.0 + uTension * 1.35;
          vec3 glow = mix(uC2, uC3, 0.45) * crack * pulse * (0.45 + rings * 0.45);

          vec3 col = skin + glow;
          col += mix(uC2, uC3, 0.6) * rim * (0.4 + uKick * 0.45 + uTension * 0.55);

          gl_FragColor = vec4(col, 1.0);
        }
      `
    });
  }

  createPlanetMaterial(type, seed) {
    return new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
        uBass: { value: 0 },
        uKick: { value: 0 },
        uType: { value: type },
        uSeed: { value: seed },
        uC0: { value: new THREE.Color() },
        uC1: { value: new THREE.Color() },
        uC2: { value: new THREE.Color() },
        uC3: { value: new THREE.Color() }
      },
      vertexShader: /* glsl */ `
        varying vec3 vN, vView, vL;
        void main() {
          vL = normalize(position);
          vN = normalize(mat3(modelMatrix) * normal);
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vec4 mv = viewMatrix * wp;
          vView = normalize(-mv.xyz);
          gl_Position = projectionMatrix * mv;
        }
      `,
      fragmentShader: /* glsl */ `
        uniform float uTime, uBass, uKick, uType, uSeed;
        uniform vec3 uC0, uC1, uC2, uC3;
        varying vec3 vN, vView, vL;
        ${GLSL_NOISE_3D}

        void main() {
          vec3 N = normalize(vN);
          vec3 V = normalize(vView);
          vec3 L = normalize(vec3(-0.55, 0.45, 0.7));
          float diff = clamp(dot(N, L), 0.0, 1.0);
          float term = smoothstep(-0.16, 0.55, dot(N, L));

          vec3 q = normalize(vL);
          float bands = snoise3(vec3(q.x * 2.2, q.y * 9.0 + uSeed, q.z * 2.2 + uTime * 0.03));
          float craters = snoise3(q * 5.5 + uSeed * 3.1) * 0.5 + snoise3(q * 13.0) * 0.25;
          float pattern = uType < 0.5 ? bands : craters;

          vec3 base = mix(uC1 * 0.55, uC2 * 0.82, smoothstep(-0.4, 0.6, pattern));
          vec3 dark = uC0 * 1.6 + uC1 * 0.12;
          vec3 col = mix(dark, base, term * (0.62 + diff * 0.45));

          float rim = pow(1.0 - clamp(dot(N, V), 0.0, 1.0), 3.0);
          col += mix(uC2, uC3, 0.65) * rim * (0.3 + term * 0.5);
          col *= 0.92 + uBass * 0.22 + uKick * 0.12;

          gl_FragColor = vec4(col, 1.0);
        }
      `
    });
  }

  createRingMaterial(inner, outer) {
    return new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
        uInner: { value: inner },
        uOuter: { value: outer },
        uC1: { value: new THREE.Color() },
        uC2: { value: new THREE.Color() },
        uC3: { value: new THREE.Color() }
      },
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      vertexShader: /* glsl */ `
        varying vec2 vP;
        void main() {
          vP = position.xy;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: /* glsl */ `
        uniform float uTime, uInner, uOuter;
        uniform vec3 uC1, uC2, uC3;
        varying vec2 vP;
        void main() {
          float r = length(vP);
          float rr = (r - uInner) / (uOuter - uInner);
          if (rr < 0.0 || rr > 1.0) discard;
          float bands = sin(rr * 38.0 + sin(rr * 13.0 + uTime * 0.05) * 2.0) * 0.5 + 0.5;
          float edge = smoothstep(0.0, 0.05, rr) * smoothstep(1.0, 0.93, rr);
          float mask = edge * (0.35 + 0.65 * smoothstep(0.18, 0.55, bands));
          vec3 col = mix(uC1 * 0.75, mix(uC2, uC3, 0.5), bands * 0.65 + rr * 0.3);
          gl_FragColor = vec4(col * (0.55 + bands * 0.7), mask * 0.6);
        }
      `
    });
  }

  buildSky() {
    this.skyMat = new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
        uSub: { value: 0 },
        uAir: { value: 0 },
        uKick: { value: 0 },
        uTension: { value: 0 },
        uC0: { value: new THREE.Color() },
        uC1: { value: new THREE.Color() },
        uC2: { value: new THREE.Color() },
        uC3: { value: new THREE.Color() }
      },
      depthWrite: false,
      vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
      fragmentShader: /* glsl */ `
        uniform float uTime, uSub, uAir, uKick, uTension;
        uniform vec3 uC0, uC1, uC2, uC3;
        varying vec2 vUv;
        ${GLSL_NOISE_3D}

        void main() {
          vec2 uv = vUv;
          float up = smoothstep(0.0, 0.42, uv.y);
          vec3 deep = uC0 * 0.85 + vec3(0.01, 0.015, 0.04);
          vec3 col = mix(uC0 * 2.6 + uC1 * 0.10, deep, up);

          // Vía Láctea / nebulosa tenue
          float n = snoise3(vec3(uv * vec2(3.0, 5.0), uTime * 0.015));
          float neb = smoothstep(0.28, 0.88, n * 0.5 + 0.5);
          float band = exp(-pow((uv.y - 0.72 + (uv.x - 0.5) * 0.18) * 4.2, 2.0));
          col += mix(uC2, uC3, 0.5) * neb * band * (0.14 + uSub * 0.14 + uAir * 0.08);

          // Resplandor cálido de tormenta de arena en el horizonte
          float hglow = exp(-uv.y * 9.5);
          col += mix(uC1, uC2, 0.25) * hglow * (0.3 + uTension * 0.3 + uKick * 0.14);

          gl_FragColor = vec4(col, 1.0);
        }
      `
    });
    const sky = new THREE.Mesh(new THREE.PlaneGeometry(900, 380), this.skyMat);
    sky.position.set(0, 75, -200);
    this.group.add(sky);

    // Estrellas
    const STAR_COUNT = 6500;
    const sp = new Float32Array(STAR_COUNT * 3);
    const ss = new Float32Array(STAR_COUNT * 3);
    for (let i = 0; i < STAR_COUNT; i++) {
      sp[i * 3] = (Math.random() - 0.5) * 320;
      sp[i * 3 + 1] = 3 + Math.random() * 160;
      sp[i * 3 + 2] = -125 - Math.random() * 60;
      ss[i * 3] = Math.random();
      ss[i * 3 + 1] = Math.random() * Math.PI * 2;
      ss[i * 3 + 2] = Math.random();
    }
    const starGeo = new THREE.BufferGeometry();
    starGeo.setAttribute('position', new THREE.BufferAttribute(sp, 3));
    starGeo.setAttribute('aSeed', new THREE.BufferAttribute(ss, 3));

    this.starMat = new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
        uAir: { value: 0 },
        uKick: { value: 0 },
        uSize: { value: 1 },
        uPixelRatio: { value: 1 },
        uC2: { value: new THREE.Color() },
        uC3: { value: new THREE.Color() }
      },
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      vertexShader: /* glsl */ `
        attribute vec3 aSeed;
        uniform float uTime, uAir, uKick, uSize, uPixelRatio;
        varying float vAlpha, vMix;
        void main() {
          vec4 mv = modelViewMatrix * vec4(position, 1.0);
          float twinkle = 0.62 + 0.38 * sin(uTime * (0.7 + aSeed.x * 2.2) + aSeed.y);
          twinkle *= 1.0 + uAir * 0.5 + uKick * 0.25;
          gl_PointSize = clamp((1.6 + aSeed.x * 2.6 + uAir * 2.4) * uSize * uPixelRatio * twinkle, 0.0, 9.0);
          vAlpha = 0.45 + aSeed.z * 0.55;
          vMix = aSeed.z;
          gl_Position = projectionMatrix * mv;
        }
      `,
      fragmentShader: /* glsl */ `
        uniform vec3 uC2, uC3;
        varying float vAlpha, vMix;
        void main() {
          vec2 c = gl_PointCoord - 0.5;
          float r = length(c);
          if (r > 0.5) discard;
          float core = pow(smoothstep(0.5, 0.0, r), 2.2);
          vec3 col = mix(uC3, mix(uC2, uC3, 0.45), vMix);
          gl_FragColor = vec4(col * core * vAlpha * 1.8, core * vAlpha);
        }
      `
    });
    const stars = new THREE.Points(starGeo, this.starMat);
    stars.frustumCulled = false;
    this.group.add(stars);
  }

  buildPlanets() {
    const defs = [
      { pos: [-36, 35, -118], r: 11.5, type: 0, ring: true, speed: 0.035, seed: 1.7 },
      { pos: [31, 30, -98], r: 6.0, type: 1, ring: false, speed: -0.05, seed: 4.2 },
      { pos: [13, 51, -130], r: 3.2, type: 1, ring: false, speed: 0.08, seed: 7.6 },
      { pos: [-14, 18, -92], r: 3.4, type: 0, ring: false, speed: 0.06, seed: 9.3 }
    ];

    for (const d of defs) {
      const group = new THREE.Group();
      group.position.set(d.pos[0], d.pos[1], d.pos[2]);

      const mat = this.createPlanetMaterial(d.type, d.seed);
      const mesh = new THREE.Mesh(new THREE.SphereGeometry(d.r, 48, 32), mat);
      mesh.rotation.z = d.seed * 0.3;
      group.add(mesh);
      this.planetMats.push(mat);

      if (d.ring) {
        const inner = d.r * 1.45;
        const outer = d.r * 2.35;
        const ringMat = this.createRingMaterial(inner, outer);
        const ring = new THREE.Mesh(new THREE.RingGeometry(inner, outer, 96), ringMat);
        ring.rotation.x = 1.15;
        ring.rotation.z = -0.24;
        group.add(ring);
        this.ringMats.push(ringMat);
      }

      this.planets.push({ group, mesh, baseX: d.pos[0], baseY: d.pos[1], speed: d.speed, phase: d.seed });
      this.group.add(group);
    }
  }

  buildTerrain() {
    const geo = new THREE.PlaneGeometry(240, 195, 120, 96);
    geo.rotateX(-Math.PI / 2);
    geo.translate(0, 0, -52.5);

    this.terrainMat = new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
        uSub: { value: 0 },
        uMid: { value: 0 },
        uHighMid: { value: 0 },
        uKick: { value: 0 },
        uTension: { value: 0 },
        uC0: { value: new THREE.Color() },
        uC1: { value: new THREE.Color() },
        uC2: { value: new THREE.Color() },
        uC3: { value: new THREE.Color() }
      },
      vertexShader: /* glsl */ `
        uniform float uTime, uSub;
        varying vec3 vW, vN;
        ${GLSL_NOISE_3D}

        float duneH(vec2 p) {
          float h = 0.0;
          h += sin(p.x * 0.055 + 0.8) * 2.0;
          h += sin(p.x * 0.12 + p.y * 0.085 + 1.7) * 1.4;
          h += sin(p.y * 0.14 - p.x * 0.03) * 1.0;
          h += snoise3(vec3(p * 0.035, 0.0)) * 3.2;
          h += sin(p.y * 0.22 - p.x * 0.08 + uTime * 1.1) * (0.10 + uSub * 0.28);
          return h;
        }

        void main() {
          vec2 p = position.xz;
          float h = duneH(p);
          float e = 0.7;
          float hx = duneH(p + vec2(e, 0.0));
          float hz = duneH(p + vec2(0.0, e));
          vec3 n = normalize(vec3(h - hx, e, h - hz));
          vec3 wp = vec3(p.x, h, p.y);
          vW = wp;
          vN = n;
          vec4 mv = viewMatrix * vec4(wp, 1.0);
          gl_Position = projectionMatrix * mv;
        }
      `,
      fragmentShader: /* glsl */ `
        uniform float uTime, uSub, uMid, uHighMid, uKick, uTension;
        uniform vec3 uC0, uC1, uC2, uC3;
        varying vec3 vW, vN;
        ${GLSL_NOISE_3D}

        void main() {
          vec3 N = normalize(vN);
          vec3 L = normalize(vec3(-0.45, 0.75, 0.5));
          float diff = clamp(dot(N, L), 0.0, 1.0);

          float grain = snoise3(vec3(vW.xz * 0.55, uTime * 0.06)) * 0.5 + 0.5;
          float crease = snoise3(vec3(vW.xz * 0.14, 2.3)) * 0.5 + 0.5;

          // Arena nocturna: sombra índigo y crestas iluminadas por las lunas
          vec3 shadowSand = uC0 * 1.7 + uC1 * 0.10;
          vec3 litSand = uC1 * (0.55 + diff * 0.75) + uC2 * diff * 0.22;
          vec3 col = mix(shadowSand, litSand, smoothstep(0.16, 0.88, diff + crease * 0.25));
          col *= 0.82 + grain * 0.35;

          float sparkle = pow(grain * crease, 6.0) * (0.4 + uHighMid * 1.6) * diff;
          col += mix(uC2, uC3, 0.6) * sparkle * 0.8;

          // Ondas de energía que recorren las dunas con el golpe / tensión
          float wave = sin(vW.z * 0.16 - vW.x * 0.05 - uTime * 2.2 + crease * 5.0);
          float crest = smoothstep(0.72, 1.0, wave) * smoothstep(0.55, 1.0, N.y);
          col += mix(uC2, uC3, 0.4) * crest * (0.06 + uMid * 0.32 + uKick * 0.42 + uTension * 0.38);

          // Bruma atmosférica hacia el horizonte
          float dist = length(vW - vec3(0.0, 7.0, 28.0));
          float fog = 1.0 - exp(-dist * 0.011);
          vec3 horizon = uC0 * 2.3 + mix(uC1, uC2, 0.25) * 0.34;
          col = mix(col, horizon, clamp(fog * 1.05, 0.0, 0.94));

          gl_FragColor = vec4(col, 1.0);
        }
      `
    });

    const terrain = new THREE.Mesh(geo, this.terrainMat);
    terrain.frustumCulled = false;
    this.group.add(terrain);
  }

  buildWorm() {
    this.wormMat = this.createWormMaterial();
    this.headMat = this.createWormMaterial();

    this.wormBody = new THREE.InstancedMesh(
      new THREE.SphereGeometry(1, 18, 12),
      this.wormMat,
      this.segCount
    );
    this.wormBody.frustumCulled = false;

    // Cabeza / fauces
    this.headGroup = new THREE.Group();

    const skull = new THREE.Mesh(new THREE.SphereGeometry(3.7, 32, 24), this.headMat);
    skull.scale.set(1.02, 0.96, 1.22);
    skull.position.z = -1.3;
    this.headGroup.add(skull);

    this.mouthRig = new THREE.Group();
    this.headGroup.add(this.mouthRig);

    // Labio exterior carnoso
    const lip = new THREE.Mesh(new THREE.TorusGeometry(2.85, 0.95, 18, 48), this.headMat);
    lip.position.z = 2.2;
    this.mouthRig.add(lip);

    // Cavidad bucal con brillo interno
    this.cavityMat = new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
        uSub: { value: 0 },
        uKick: { value: 0 },
        uTension: { value: 0 },
        uOpen: { value: 1 },
        uC0: { value: new THREE.Color() },
        uC1: { value: new THREE.Color() },
        uC2: { value: new THREE.Color() },
        uC3: { value: new THREE.Color() }
      },
      side: THREE.DoubleSide,
      vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
      fragmentShader: /* glsl */ `
        uniform float uTime, uSub, uKick, uTension, uOpen;
        uniform vec3 uC0, uC1, uC2, uC3;
        varying vec2 vUv;

        void main() {
          float deep = 1.0 - vUv.y;
          float ribs = 0.5 + 0.5 * sin(vUv.y * 42.0 + sin(vUv.x * 31.4 + uTime) * 0.6);
          vec3 base = uC0 * 0.85 + uC1 * 0.10;
          float pulse = 0.35 + uSub * 0.8 + uKick * 1.0 + uTension * 1.1;
          vec3 glow = mix(uC2, uC3, 0.45) * pow(deep, 2.2) * pulse * (0.65 + ribs * 0.5) * uOpen;
          gl_FragColor = vec4(base * (0.7 + ribs * 0.45) + glow, 1.0);
        }
      `
    });
    const cavityGeo = new THREE.CylinderGeometry(2.85, 1.55, 5.2, 36, 1, true);
    cavityGeo.rotateX(Math.PI / 2);
    const cavity = new THREE.Mesh(cavityGeo, this.cavityMat);
    cavity.position.z = -0.2;
    this.mouthRig.add(cavity);

    // Fondo luminoso de la garganta
    this.throatMat = new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
        uSub: { value: 0 },
        uKick: { value: 0 },
        uTension: { value: 0 },
        uOpen: { value: 1 },
        uC2: { value: new THREE.Color() },
        uC3: { value: new THREE.Color() }
      },
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
      fragmentShader: /* glsl */ `
        uniform float uTime, uSub, uKick, uTension, uOpen;
        uniform vec3 uC2, uC3;
        varying vec2 vUv;

        void main() {
          vec2 c = (vUv - 0.5) * 2.0;
          float r = length(c);
          float a = atan(c.y, c.x);
          float core = exp(-r * r * 2.4);
          float swirl = 0.55 + 0.45 * sin(a * 6.0 + r * 9.0 - uTime * 4.0);
          float pulse = 0.5 + uSub * 0.9 + uKick * 1.1 + uTension * 1.2;
          vec3 col = mix(uC2, uC3, core) * (core * 2.0 + swirl * core * 1.1) * pulse * uOpen;
          gl_FragColor = vec4(col, clamp(core * 1.2, 0.0, 1.0));
        }
      `
    });
    const throat = new THREE.Mesh(new THREE.CircleGeometry(1.7, 32), this.throatMat);
    throat.position.z = -2.65;
    this.mouthRig.add(throat);

    // Anillos de dientes concéntricos
    this.toothMat = new THREE.ShaderMaterial({
      uniforms: {
        uKick: { value: 0 },
        uTension: { value: 0 },
        uC1: { value: new THREE.Color() },
        uC2: { value: new THREE.Color() },
        uC3: { value: new THREE.Color() }
      },
      vertexShader: /* glsl */ `
        varying vec3 vN;
        void main() {
          vN = normalize(mat3(modelMatrix) * normal);
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: /* glsl */ `
        uniform float uKick, uTension;
        uniform vec3 uC1, uC2, uC3;
        varying vec3 vN;
        void main() {
          vec3 N = normalize(vN);
          float d = clamp(dot(N, normalize(vec3(-0.3, 0.8, 0.5))), 0.0, 1.0);
          vec3 col = mix(uC1 * 0.55 + uC2 * 0.22, uC3, 0.32 + d * 0.68);
          col *= 0.78 + uKick * 0.22 + uTension * 0.16;
          gl_FragColor = vec4(col, 1.0);
        }
      `
    });

    const rings = [
      { z: 2.9, r: 2.55, n: 20, len: 1.25, rad: 0.17, dir: 1, speed: 0.3 },
      { z: 2.25, r: 2.05, n: 16, len: 1.05, rad: 0.15, dir: -1, speed: 0.45 },
      { z: 1.65, r: 1.55, n: 13, len: 0.9, rad: 0.13, dir: 1, speed: 0.6 }
    ];
    const toothUp = new THREE.Vector3(0, 1, 0);
    const toothDir = new THREE.Vector3();
    for (const ring of rings) {
      const ringGroup = new THREE.Group();
      for (let i = 0; i < ring.n; i++) {
        const a = (i / ring.n) * Math.PI * 2;
        const cx = Math.cos(a) * ring.r;
        const cy = Math.sin(a) * ring.r;
        const tooth = new THREE.Mesh(new THREE.ConeGeometry(ring.rad, ring.len, 5), this.toothMat);
        toothDir.set(-cx, -cy, 1.15).normalize();
        tooth.position.set(cx + toothDir.x * ring.len * 0.3, cy + toothDir.y * ring.len * 0.3, ring.z);
        tooth.quaternion.setFromUnitVectors(toothUp, toothDir);
        ringGroup.add(tooth);
      }
      this.mouthRig.add(ringGroup);
      this.teethRings.push({ group: ringGroup, dir: ring.dir, speed: ring.speed });
    }

    this.group.add(this.wormBody, this.headGroup);
  }

  buildDust() {
    // Polvo ambiental del desierto
    const DUST_COUNT = 12000;
    const dp = new Float32Array(DUST_COUNT * 3);
    const ds = new Float32Array(DUST_COUNT * 3);
    for (let i = 0; i < DUST_COUNT; i++) {
      dp[i * 3] = (Math.random() - 0.5) * 160;
      dp[i * 3 + 1] = 0.15 + Math.random() * 5.5;
      dp[i * 3 + 2] = -90 + Math.random() * 115;
      ds[i * 3] = Math.random();
      ds[i * 3 + 1] = Math.random();
      ds[i * 3 + 2] = Math.random();
    }
    const dustGeo = new THREE.BufferGeometry();
    dustGeo.setAttribute('position', new THREE.BufferAttribute(dp, 3));
    dustGeo.setAttribute('aSeed', new THREE.BufferAttribute(ds, 3));

    this.dustMat = new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
        uWind: { value: 1 },
        uMid: { value: 0 },
        uHighMid: { value: 0 },
        uKick: { value: 0 },
        uTension: { value: 0 },
        uSize: { value: 1 },
        uPixelRatio: { value: 1 },
        uC1: { value: new THREE.Color() },
        uC2: { value: new THREE.Color() }
      },
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      vertexShader: /* glsl */ `
        attribute vec3 aSeed;
        uniform float uTime, uWind, uMid, uHighMid, uKick, uTension, uSize, uPixelRatio;
        varying float vAlpha, vMix;

        void main() {
          vec3 p = position;
          float spd = 0.5 + aSeed.x * 1.5;
          p.x = mod(p.x + 80.0 + uTime * uWind * spd * (0.6 + aSeed.y), 160.0) - 80.0;
          p.y += sin(uTime * (0.8 + aSeed.z) + aSeed.x * 20.0) * (0.35 + uMid * 0.8) + uHighMid * aSeed.y * 0.9;
          p.z += cos(uTime * (0.5 + aSeed.x) + aSeed.y * 17.0) * 0.8;
          p.y += uKick * 0.6 * aSeed.z * uTension;

          vec4 mv = modelViewMatrix * vec4(p, 1.0);
          float size = (6.0 + aSeed.x * 9.0) * uSize * uPixelRatio * (0.7 + uHighMid * 0.8);
          gl_PointSize = clamp(size / max(-mv.z * 0.22, 1.0), 0.0, 14.0);
          vAlpha = (0.18 + aSeed.y * 0.5) * (0.35 + uMid * 0.5 + uHighMid * 0.8 + uKick * 0.3);
          vMix = aSeed.z;
          gl_Position = projectionMatrix * mv;
        }
      `,
      fragmentShader: /* glsl */ `
        uniform vec3 uC1, uC2;
        varying float vAlpha, vMix;
        void main() {
          vec2 c = gl_PointCoord - 0.5;
          float r = length(c);
          if (r > 0.5) discard;
          float soft = smoothstep(0.5, 0.0, r);
          vec3 col = mix(uC1, uC2, vMix * 0.65 + 0.1);
          gl_FragColor = vec4(col * soft * vAlpha * 1.4, soft * vAlpha);
        }
      `
    });
    const dust = new THREE.Points(dustGeo, this.dustMat);
    dust.frustumCulled = false;

    // Arena expulsada alrededor del punto donde emerge el gusano
    const SPLASH_COUNT = 8000;
    const sp = new Float32Array(SPLASH_COUNT * 3);
    const ss = new Float32Array(SPLASH_COUNT * 3);
    for (let i = 0; i < SPLASH_COUNT; i++) {
      sp[i * 3] = 0;
      sp[i * 3 + 1] = 0;
      sp[i * 3 + 2] = 0;
      ss[i * 3] = Math.random();
      ss[i * 3 + 1] = Math.random();
      ss[i * 3 + 2] = Math.random();
    }
    const splashGeo = new THREE.BufferGeometry();
    splashGeo.setAttribute('position', new THREE.BufferAttribute(sp, 3));
    splashGeo.setAttribute('aSeed', new THREE.BufferAttribute(ss, 3));

    this.splashMat = new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
        uKick: { value: 0 },
        uSub: { value: 0 },
        uTension: { value: 0 },
        uSize: { value: 1 },
        uPixelRatio: { value: 1 },
        uBase: { value: new THREE.Vector3() },
        uC1: { value: new THREE.Color() },
        uC2: { value: new THREE.Color() }
      },
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      vertexShader: /* glsl */ `
        attribute vec3 aSeed;
        uniform float uTime, uKick, uSub, uTension, uSize, uPixelRatio;
        uniform vec3 uBase;
        varying float vAlpha, vMix;

        void main() {
          float cycle = 0.14 + aSeed.x * 0.16;
          float life = fract(aSeed.y + uTime * cycle);
          float ang = aSeed.z * 6.28318 + life * (4.0 + aSeed.x * 3.0) + uTime * 0.6;
          float radius = (1.2 + life * 8.5) * (0.5 + aSeed.z * 0.9) * (1.0 + uTension * 0.35);
          float rise = life * life * (5.0 + uTension * 5.0 + uKick * 3.0) * (0.5 + aSeed.x);
          vec3 p = uBase + vec3(cos(ang) * radius, rise - 0.4, sin(ang) * radius * 0.75 + life * 4.0 * aSeed.x);

          vec4 mv = modelViewMatrix * vec4(p, 1.0);
          gl_PointSize = clamp(((6.0 + aSeed.z * 12.0) * uSize * uPixelRatio * (0.5 + life)) / max(1.0, -mv.z * 0.16), 0.0, 18.0);
          vAlpha = sin(life * 3.14159) * (0.55 + uKick * 0.5 + uTension * 0.35) * (0.5 + aSeed.x * 0.6);
          vMix = aSeed.z;
          gl_Position = projectionMatrix * mv;
        }
      `,
      fragmentShader: /* glsl */ `
        uniform vec3 uC1, uC2;
        varying float vAlpha, vMix;
        void main() {
          vec2 c = gl_PointCoord - 0.5;
          float r = length(c);
          if (r > 0.5) discard;
          float soft = smoothstep(0.5, 0.0, r);
          vec3 col = mix(uC1, uC2, vMix * 0.6);
          gl_FragColor = vec4(col * soft * vAlpha * 1.4, soft * vAlpha);
        }
      `
    });
    const splash = new THREE.Points(splashGeo, this.splashMat);
    splash.frustumCulled = false;

    this.group.add(dust, splash);
  }

  init() {
    this.buildSky();
    this.buildPlanets();
    this.buildTerrain();
    this.buildWorm();
    this.buildDust();
  }

  update({ dt, time, analyzer, state, pixelRatio = 1 }) {
    const { bands, kick, tension } = analyzer;
    const sens = state.params.sensitivity;
    const punch = state.params.punch;

    // Ataque hacia la cámara con acentos fuertes (fuera del buildup)
    this.lungeCooldown = Math.max(0, this.lungeCooldown - dt);
    if (analyzer.trig && this.lungeCooldown <= 0 && kick > 0.6 && tension < 0.65 && analyzer.energy > 0.3) {
      this.lunge.impulse(8.0 + kick * punch * 4.0);
      this.lungeCooldown = 1.0 + Math.random() * 0.6;
    }
    const lunge = Math.max(0, this.lunge.update(dt));

    // Posición de la cabeza: oscila y se lanza hacia el espectador
    const hx = Math.sin(time * 0.42) * 2.4 + Math.sin(time * 0.9) * 0.6;
    const hy = 8.2 + Math.sin(time * 0.6) * 0.6 + tension * 1.6 + bands.sub * 0.5 * sens + lunge * 0.8;
    const hz = 0.0 + Math.sin(time * 0.35) * 1.5 + lunge * 4.5 + tension * 2.4;
    this.headPos.set(hx, hy, hz);

    // Cuerpo segmentado siguiendo una curva que emerge de la arena
    const N = this.segCount;
    const len = this.wormLength;
    const emerge = this.emergeS;
    const spacing = len / (N - 1);

    for (let i = 0; i < N; i++) {
      const s = i / (N - 1);
      const p = this.pts[i];
      let y;
      if (s < emerge) {
        const k = 1 - s / emerge;
        y = -1.0 + (hy + 1.0) * Math.pow(k, 1.25);
        y += Math.sin(s * 24 - time * 2.4) * 0.6 * Math.sin((s / emerge) * Math.PI) *
          (0.7 + bands.bass * 0.9 * sens);
      } else {
        y = -1.0 - (s - emerge) * 26;
      }
      const sway = Math.min(1, s * 4.5);
      const x = hx + Math.sin(s * 5.2 + time * 0.75) * (2.6 * s) * sway +
        Math.sin(s * 11.0 - time * 1.7) * 0.55 * s * (0.5 + bands.mid * 0.6);
      const z = hz - 3.0 - s * len;
      p.set(x, y, z);
    }

    // Instanciar segmentos orientados a lo largo de la curva
    for (let i = 0; i < N; i++) {
      const s = i / (N - 1);
      const prev = this.pts[Math.max(0, i - 1)];
      const next = this.pts[Math.min(N - 1, i + 1)];
      this.tmpDir.copy(prev).sub(next);
      if (this.tmpDir.lengthSq() < 1e-6) this.tmpDir.set(0, 0, 1);
      else this.tmpDir.normalize();

      this.dummy.position.copy(this.pts[i]);
      this.dummy.quaternion.setFromUnitVectors(Z_AXIS, this.tmpDir);
      const r = 3.9 * (1 - 0.42 * s) * (1 + 0.07 * Math.sin(s * 58 - time * 1.8));
      this.dummy.scale.set(r, r, spacing * 1.15);
      this.dummy.updateMatrix();
      this.wormBody.setMatrixAt(i, this.dummy.matrix);
    }
    this.wormBody.instanceMatrix.needsUpdate = true;

    // Orientar la cabeza hacia la cámara siguiendo la tangente del cuerpo
    this.headGroup.position.copy(this.headPos);
    this.tmpDir.copy(this.headPos).sub(this.pts[3]).normalize();
    this.headGroup.quaternion.setFromUnitVectors(Z_AXIS, this.tmpDir);
    this.headGroup.rotateX(-0.04 + tension * 0.1);

    // Fauces: se abren con la tensión / golpe y los anillos de dientes giran
    const open = 1.0 + tension * 0.12 + kick * 0.16 + bands.lowMid * 0.05;
    this.mouthRig.scale.set(open, open, 1);
    for (const ring of this.teethRings) {
      ring.group.rotation.z += dt * ring.dir * ring.speed * (0.4 + tension * 1.5 + kick * 1.2);
    }

    // Punto de emergencia sobre la arena para el chorro de partículas
    const es = emerge;
    const ex = hx + Math.sin(es * 5.2 + time * 0.75) * (2.6 * es) * Math.min(1, es * 4.5);
    this.emergePos.set(ex, 0.5, hz - 3.0 - es * len);

    // Planetas: rotación lenta y leve vaivén
    for (const pl of this.planets) {
      pl.mesh.rotation.y += dt * pl.speed * (0.6 + state.params.speed * 0.4);
      pl.group.position.y = pl.baseY + Math.sin(time * 0.08 + pl.phase) * 0.5;
      const sc = 1 + bands.sub * 0.02 * sens;
      pl.group.scale.setScalar(sc);
    }

    // ---- Uniforms ----
    const colors = state.colors;
    const setCols = (mat, hasC0 = true) => {
      const u = mat.uniforms;
      if (hasC0 && u.uC0) u.uC0.value.copy(colors[0]);
      if (u.uC1) u.uC1.value.copy(colors[1]);
      if (u.uC2) u.uC2.value.copy(colors[2]);
      if (u.uC3) u.uC3.value.copy(colors[3]);
    };

    for (const mat of [this.wormMat, this.headMat]) {
      const u = mat.uniforms;
      u.uTime.value = time;
      u.uSub.value = bands.sub * sens;
      u.uKick.value = kick * punch;
      u.uTension.value = tension;
      setCols(mat);
    }

    {
      const u = this.terrainMat.uniforms;
      u.uTime.value = time;
      u.uSub.value = bands.sub * sens;
      u.uMid.value = bands.mid * sens;
      u.uHighMid.value = bands.highMid * sens;
      u.uKick.value = kick * punch;
      u.uTension.value = tension;
      setCols(this.terrainMat);
    }

    {
      const u = this.skyMat.uniforms;
      u.uTime.value = time;
      u.uSub.value = bands.sub * sens;
      u.uAir.value = bands.air * sens;
      u.uKick.value = kick * punch;
      u.uTension.value = tension;
      setCols(this.skyMat);
    }

    {
      const u = this.starMat.uniforms;
      u.uTime.value = time;
      u.uAir.value = bands.air * sens;
      u.uKick.value = kick * punch;
      u.uSize.value = state.params.psize;
      u.uPixelRatio.value = pixelRatio;
      setCols(this.starMat, false);
    }

    {
      const u = this.dustMat.uniforms;
      u.uTime.value = time;
      u.uWind.value = 0.7 + state.params.speed * 0.8;
      u.uMid.value = bands.mid * sens;
      u.uHighMid.value = bands.highMid * sens;
      u.uKick.value = kick * punch;
      u.uTension.value = tension;
      u.uSize.value = state.params.psize;
      u.uPixelRatio.value = pixelRatio;
      setCols(this.dustMat, false);
    }

    {
      const u = this.splashMat.uniforms;
      u.uTime.value = time;
      u.uKick.value = kick * punch;
      u.uSub.value = bands.sub * sens;
      u.uTension.value = tension;
      u.uSize.value = state.params.psize;
      u.uPixelRatio.value = pixelRatio;
      u.uBase.value.copy(this.emergePos);
      setCols(this.splashMat, false);
    }

    {
      const u = this.cavityMat.uniforms;
      u.uTime.value = time;
      u.uSub.value = bands.sub * sens;
      u.uKick.value = kick * punch;
      u.uTension.value = tension;
      u.uOpen.value = open;
      setCols(this.cavityMat);
    }

    {
      const u = this.throatMat.uniforms;
      u.uTime.value = time;
      u.uSub.value = bands.sub * sens;
      u.uKick.value = kick * punch;
      u.uTension.value = tension;
      u.uOpen.value = open;
      setCols(this.throatMat, false);
    }

    {
      const u = this.toothMat.uniforms;
      u.uKick.value = kick * punch;
      u.uTension.value = tension;
      setCols(this.toothMat, false);
    }

    for (const mat of this.planetMats) {
      const u = mat.uniforms;
      u.uTime.value = time;
      u.uBass.value = bands.bass * sens;
      u.uKick.value = kick * punch;
      setCols(mat);
    }
    for (const mat of this.ringMats) {
      mat.uniforms.uTime.value = time;
      setCols(mat, false);
    }
  }
}
