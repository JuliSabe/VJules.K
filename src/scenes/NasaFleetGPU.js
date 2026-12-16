import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/examples/jsm/loaders/DRACOLoader.js';
import { BaseScene } from './BaseScene.js';
import { Spring } from '../audio/Physics.js';
import { GLSL_NOISE_3D } from '../shaders/common.glsl.js';
import { MODELS } from '../config/models.js';

export class NasaFleetGPU extends BaseScene {
  constructor() {
    super('NASA Fleet GPU');
    this.camBase.set(0, 6.8, 23);
    this.camLook.set(0, 5.4, 0);

    // Resorte de pulso: el modelo "late" y acelera su giro con los golpes.
    this.pulse = new Spring(110, 12);
    this.kickCooldown = 0;

    this.models = new Array(MODELS.length).fill(null);
    this.customHolder = null;
    this.customName = '';
    this.activeKey = -2;
    this.activeMats = [];
    this.loadedCount = 0;
    this.modelStatus = '';

    this.holoRings = [];
    this.bodyMats = [];
    this._emissive = new THREE.Color();
    this._size = new THREE.Vector3();
  }

  buildSky() {
    this.skyMat = new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
        uSub: { value: 0 },
        uC0: { value: new THREE.Color() },
        uC1: { value: new THREE.Color() },
        uC2: { value: new THREE.Color() }
      },
      depthWrite: false,
      vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
      fragmentShader: /* glsl */ `
        uniform float uTime, uSub;
        uniform vec3 uC0, uC1, uC2;
        varying vec2 vUv;
        ${GLSL_NOISE_3D}

        void main() {
          float up = smoothstep(0.0, 0.5, vUv.y);
          vec3 col = mix(uC0 * 2.4 + uC1 * 0.12, uC0 * 0.7 + vec3(0.01, 0.012, 0.03), up);
          float n = snoise3(vec3(vUv * vec2(3.0, 4.0), uTime * 0.015));
          float neb = smoothstep(0.3, 0.9, n * 0.5 + 0.5) * exp(-pow((vUv.y - 0.68) * 3.5, 2.0));
          col += mix(uC1, uC2, 0.5) * neb * (0.16 + uSub * 0.15);
          gl_FragColor = vec4(col, 1.0);
        }
      `
    });
    const sky = new THREE.Mesh(new THREE.PlaneGeometry(620, 320), this.skyMat);
    sky.position.set(0, 60, -150);
    this.group.add(sky);

    // Estrellas
    const STAR_COUNT = 5200;
    const sp = new Float32Array(STAR_COUNT * 3);
    const ss = new Float32Array(STAR_COUNT * 3);
    for (let i = 0; i < STAR_COUNT; i++) {
      sp[i * 3] = (Math.random() - 0.5) * 260;
      sp[i * 3 + 1] = 2 + Math.random() * 130;
      sp[i * 3 + 2] = -85 - Math.random() * 55;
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
          float twinkle = 0.62 + 0.38 * sin(uTime * (0.7 + aSeed.x * 2.0) + aSeed.y);
          twinkle *= 1.0 + uAir * 0.5 + uKick * 0.25;
          gl_PointSize = clamp((1.6 + aSeed.x * 2.4 + uAir * 2.2) * uSize * uPixelRatio * twinkle, 0.0, 9.0);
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

  createBodyMaterial(seed, type = 0) {
    return new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
        uBass: { value: 0 },
        uSeed: { value: seed },
        uType: { value: type },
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
          vec4 mv = viewMatrix * modelMatrix * vec4(position, 1.0);
          vView = normalize(-mv.xyz);
          gl_Position = projectionMatrix * mv;
        }
      `,
      fragmentShader: /* glsl */ `
        uniform float uTime, uBass, uSeed, uType;
        uniform vec3 uC0, uC1, uC2, uC3;
        varying vec3 vN, vView, vL;
        ${GLSL_NOISE_3D}

        void main() {
          vec3 N = normalize(vN);
          vec3 V = normalize(vView);
          vec3 L = normalize(vec3(-0.5, 0.5, 0.7));
          float term = smoothstep(-0.15, 0.55, dot(N, L));
          vec3 q = normalize(vL);
          float bands = snoise3(vec3(q.x * 2.2, q.y * 9.0 + uSeed, q.z * 2.2 + uTime * 0.03));
          float craters = snoise3(q * 5.0 + uSeed * 3.1) * 0.5 + snoise3(q * 12.0) * 0.25;
          float pattern = uType < 0.5 ? bands : craters;
          vec3 base = mix(uC1 * 0.5, uC2 * 0.85, smoothstep(-0.4, 0.6, pattern));
          vec3 dark = uC0 * 1.6 + uC1 * 0.12;
          vec3 col = mix(dark, base, term);
          float rim = pow(1.0 - clamp(dot(N, V), 0.0, 1.0), 3.0);
          col += mix(uC2, uC3, 0.65) * rim * (0.3 + term * 0.5);
          col *= 0.92 + uBass * 0.2;
          gl_FragColor = vec4(col, 1.0);
        }
      `
    });
  }

  buildPlanets() {
    const defs = [
      { pos: [-27, 21, -88], r: 13, seed: 2.4, type: 0, ring: true },
      { pos: [27, 33, -102], r: 4.6, seed: 6.8, type: 1, ring: false }
    ];
    for (const d of defs) {
      const mat = this.createBodyMaterial(d.seed, d.type);
      const mesh = new THREE.Mesh(new THREE.SphereGeometry(d.r, 44, 30), mat);
      mesh.position.set(d.pos[0], d.pos[1], d.pos[2]);
      mesh.rotation.z = d.seed * 0.3;
      this.bodyMats.push(mat);
      this.group.add(mesh);

      if (d.ring) {
        const inner = d.r * 1.45;
        const outer = d.r * 2.3;
        const ringMat = new THREE.ShaderMaterial({
          uniforms: {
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
          vertexShader: `varying vec2 vP; void main(){ vP = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
          fragmentShader: /* glsl */ `
            uniform float uInner, uOuter;
            uniform vec3 uC1, uC2, uC3;
            varying vec2 vP;
            void main() {
              float r = length(vP);
              float rr = (r - uInner) / (uOuter - uInner);
              if (rr < 0.0 || rr > 1.0) discard;
              float bands = sin(rr * 34.0 + sin(rr * 11.0) * 2.0) * 0.5 + 0.5;
              float edge = smoothstep(0.0, 0.06, rr) * smoothstep(1.0, 0.92, rr);
              float mask = edge * (0.3 + 0.7 * smoothstep(0.2, 0.55, bands));
              vec3 col = mix(uC1 * 0.75, mix(uC2, uC3, 0.5), bands * 0.65 + rr * 0.3);
              gl_FragColor = vec4(col * (0.55 + bands * 0.7), mask * 0.55);
            }
          `
        });
        const ring = new THREE.Mesh(new THREE.RingGeometry(inner, outer, 96), ringMat);
        ring.position.copy(mesh.position);
        ring.rotation.x = 1.15;
        ring.rotation.z = -0.25;
        this.bodyMats.push(ringMat);
        this.group.add(ring);
      }
    }
  }

  buildStage() {
    // Plataforma circular con anillos, radios y onda de choque reactiva
    this.stageMat = new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
        uKick: { value: 0 },
        uSub: { value: 0 },
        uTension: { value: 0 },
        uC0: { value: new THREE.Color() },
        uC1: { value: new THREE.Color() },
        uC2: { value: new THREE.Color() },
        uC3: { value: new THREE.Color() }
      },
      vertexShader: `varying vec2 vP; void main(){ vP = position.xz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
      fragmentShader: /* glsl */ `
        uniform float uTime, uKick, uSub, uTension;
        uniform vec3 uC0, uC1, uC2, uC3;
        varying vec2 vP;

        void main() {
          float r = length(vP);
          if (r > 12.0) discard;
          float a = atan(vP.y, vP.x);
          float edge = smoothstep(12.0, 11.3, r);

          float rings = smoothstep(0.86, 1.0, sin(r * 3.1 - uTime * (1.0 + uKick * 2.5)));
          float spokes = smoothstep(0.93, 1.0, sin(a * 12.0 + uTime * 0.4)) * smoothstep(2.0, 11.0, r);
          float shockR = fract(uTime * 0.35) * 12.0;
          float shock = exp(-pow((r - shockR) * 1.6, 2.0)) * (0.22 + uKick * 0.9);
          float core = exp(-r * 0.35);

          vec3 col = uC0 * 2.0;
          col += mix(uC1, uC2, 0.5) * rings * (0.10 + uSub * 0.5 + uKick * 0.5) * smoothstep(0.5, 10.0, r);
          col += mix(uC2, uC3, 0.5) * spokes * (0.10 + uTension * 0.55 + uKick * 0.4);
          col += mix(uC1, uC3, 0.5) * shock * 0.75;
          col += mix(uC2, uC3, 0.6) * core * (0.22 + uSub * 0.4 + uKick * 0.5);
          gl_FragColor = vec4(col * edge, 1.0);
        }
      `
    });
    const stageGeo = new THREE.CircleGeometry(12, 96);
    stageGeo.rotateX(-Math.PI / 2);
    const stage = new THREE.Mesh(stageGeo, this.stageMat);
    this.group.add(stage);

    // Borde luminoso de la plataforma
    this.rimMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.8,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });
    const rim = new THREE.Mesh(new THREE.TorusGeometry(12.05, 0.08, 8, 128), this.rimMat);
    rim.rotation.x = Math.PI / 2;
    rim.position.y = 0.08;
    this.group.add(rim);

    // Campo de contención holográfico alrededor del modelo
    this.fieldMat = new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
        uTension: { value: 0 },
        uKick: { value: 0 },
        uC2: { value: new THREE.Color() },
        uC3: { value: new THREE.Color() }
      },
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
      fragmentShader: /* glsl */ `
        uniform float uTime, uTension, uKick;
        uniform vec3 uC2, uC3;
        varying vec2 vUv;

        void main() {
          float fade = smoothstep(0.0, 0.18, vUv.y) * smoothstep(1.0, 0.7, vUv.y);
          float bars = smoothstep(0.82, 1.0, sin(vUv.x * 95.0 + uTime * 0.3) * 0.5 + 0.5) * 0.4 + 0.08;
          float scanY = fract(uTime * 0.14);
          float scan = exp(-pow((vUv.y - scanY) * 20.0, 2.0));
          float intensity = (bars + scan * 0.9) * fade * (0.22 + uTension * 0.5 + uKick * 0.4);
          vec3 col = mix(uC2, uC3, 0.55 + scan * 0.4);
          gl_FragColor = vec4(col * intensity, intensity);
        }
      `
    });
    const fieldGeo = new THREE.CylinderGeometry(7.6, 7.6, 14, 56, 1, true);
    const field = new THREE.Mesh(fieldGeo, this.fieldMat);
    field.position.y = 7;
    this.group.add(field);

    // Aros holográficos que orbitan el modelo
    const ringDefs = [
      { r: 5.9, tilt: 1.15, speed: 0.35 },
      { r: 7.0, tilt: -0.75, speed: -0.25 }
    ];
    for (const d of ringDefs) {
      const mat = new THREE.MeshBasicMaterial({
        color: 0xffffff,
        transparent: true,
        opacity: 0.7,
        blending: THREE.AdditiveBlending,
        depthWrite: false
      });
      const ring = new THREE.Mesh(new THREE.TorusGeometry(d.r, 0.035, 6, 96), mat);
      ring.position.y = 5.4;
      ring.rotation.x = d.tilt;
      this.group.add(ring);
      this.holoRings.push({ mesh: ring, mat, baseRotX: d.tilt, speed: d.speed, phase: d.r });
    }

    // Luces del hangar (solo activas cuando la escena está visible)
    this.ambient = new THREE.AmbientLight(0xffffff, 0.6);
    this.keyLight = new THREE.DirectionalLight(0xffffff, 2.4);
    this.keyLight.position.set(6, 12, 10);
    this.rimLight = new THREE.PointLight(0xffffff, 150, 60, 2);
    this.rimLight.position.set(9, 8, 6);
    this.fillLight = new THREE.PointLight(0xffffff, 110, 60, 2);
    this.fillLight.position.set(-10, 4, 4);
    this.backLight = new THREE.PointLight(0xffffff, 100, 60, 2);
    this.backLight.position.set(0, 8, -10);
    this.group.add(this.ambient, this.keyLight, this.rimLight, this.fillLight, this.backLight);
  }

  buildParticles() {
    const COUNT = 7000;
    const pos = new Float32Array(COUNT * 3);
    const seed = new Float32Array(COUNT * 3);
    for (let i = 0; i < COUNT; i++) {
      pos[i * 3] = 0;
      pos[i * 3 + 1] = 0;
      pos[i * 3 + 2] = 0;
      seed[i * 3] = Math.random();
      seed[i * 3 + 1] = Math.random();
      seed[i * 3 + 2] = Math.random();
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setAttribute('aSeed', new THREE.BufferAttribute(seed, 3));

    this.orbitMat = new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
        uSub: { value: 0 },
        uMid: { value: 0 },
        uHighMid: { value: 0 },
        uKick: { value: 0 },
        uTension: { value: 0 },
        uSize: { value: 1 },
        uPixelRatio: { value: 1 },
        uC1: { value: new THREE.Color() },
        uC2: { value: new THREE.Color() },
        uC3: { value: new THREE.Color() }
      },
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      vertexShader: /* glsl */ `
        attribute vec3 aSeed;
        uniform float uTime, uSub, uMid, uHighMid, uKick, uTension, uSize, uPixelRatio;
        varying float vAlpha, vMix;

        void main() {
          float ang = aSeed.x * 6.28318 + uTime * (0.14 + aSeed.y * 0.32) * (1.0 + uKick * 0.8);
          float rad = 4.8 + aSeed.z * 9.5 + sin(uTime * 0.6 + aSeed.x * 20.0) * (0.35 + uMid * 1.2);
          float y = mod(aSeed.y * 14.0 + uTime * (0.25 + aSeed.z * 0.55) * (1.0 + uSub * 0.5), 14.0);
          vec3 p = vec3(cos(ang) * rad, y + 0.2, sin(ang) * rad);

          vec4 mv = modelViewMatrix * vec4(p, 1.0);
          float size = (4.0 + aSeed.x * 8.0) * uSize * uPixelRatio * (0.7 + uHighMid * 0.8 + uKick * 0.4);
          gl_PointSize = clamp(size / max(-mv.z * 0.18, 1.0), 0.0, 16.0);
          vAlpha = (0.22 + aSeed.y * 0.55) * (0.35 + uMid * 0.5 + uHighMid * 0.75 + uTension * 0.35);
          vMix = aSeed.z;
          gl_Position = projectionMatrix * mv;
        }
      `,
      fragmentShader: /* glsl */ `
        uniform vec3 uC1, uC2, uC3;
        varying float vAlpha, vMix;
        void main() {
          vec2 c = gl_PointCoord - 0.5;
          float r = length(c);
          if (r > 0.5) discard;
          float soft = smoothstep(0.5, 0.0, r);
          vec3 col = mix(mix(uC1, uC2, vMix), uC3, vMix * vMix * 0.5);
          gl_FragColor = vec4(col * soft * vAlpha * 1.5, soft * vAlpha);
        }
      `
    });
    const points = new THREE.Points(geo, this.orbitMat);
    points.frustumCulled = false;
    this.group.add(points);
  }

  prepareModel(root) {
    const holder = new THREE.Group();
    const box = new THREE.Box3().setFromObject(root);
    const size = box.getSize(this._size);
    const center = box.getCenter(new THREE.Vector3());
    const maxDim = Math.max(size.x, size.y, size.z) || 1;
    const scale = 8.4 / maxDim;

    root.position.sub(center);
    holder.add(root);
    holder.scale.setScalar(scale);

    const mats = [];
    const seen = new Set();
    root.traverse(obj => {
      if (!obj.isMesh) return;
      obj.frustumCulled = false;
      const list = Array.isArray(obj.material) ? obj.material : [obj.material];
      for (const mat of list) {
        if (!mat || seen.has(mat)) continue;
        seen.add(mat);
        if (mat.emissive) {
          mat.emissive = new THREE.Color(0x000000);
          mat.emissiveIntensity = 0.08;
          if (mat.isMeshStandardMaterial) {
            mat.metalness = Math.min(0.85, Math.max(0.05, mat.metalness ?? 0.1) + 0.12);
            mat.roughness = Math.max(0.28, Math.min(0.92, (mat.roughness ?? 0.9) * 0.85));
          }
          mats.push({ mat, hasMap: !!mat.map });
        }
      }
    });
    holder.userData.mats = mats;
    return holder;
  }

  disposeHolder(holder) {
    holder.traverse(obj => {
      if (obj.geometry) obj.geometry.dispose();
      if (obj.material) {
        const list = Array.isArray(obj.material) ? obj.material : [obj.material];
        for (const mat of list) {
          if (mat.map) mat.map.dispose();
          mat.dispose();
        }
      }
    });
  }

  buildModels() {
    this.modelPivot = new THREE.Group();
    this.modelPivot.position.set(0, 5.4, 0);
    this.group.add(this.modelPivot);

    // Placeholder mientras carga el GLB o si falla
    this.placeholder = new THREE.Group();
    this.placeholderMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      wireframe: true,
      transparent: true,
      opacity: 0.65,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });
    const ico = new THREE.Mesh(new THREE.IcosahedronGeometry(2.1, 1), this.placeholderMat);
    const orbRing = new THREE.Mesh(new THREE.TorusGeometry(2.8, 0.04, 6, 64), this.placeholderMat);
    orbRing.rotation.x = 1.1;
    this.placeholder.add(ico, orbRing);
    this.modelPivot.add(this.placeholder);

    this.loader = new GLTFLoader();
    // Los GLB de NASA vienen comprimidos con Draco (glTF); usamos el decoder
    // incluido en Three.js (Vite resuelve sus URLs también en el build single-file).
    this.dracoLoader = new DRACOLoader();
    this.loader.setDRACOLoader(this.dracoLoader);

    MODELS.forEach((def, index) => {
      this.loader.load(
        def.url,
        gltf => {
          const holder = this.prepareModel(gltf.scene);
          holder.visible = false;
          this.modelPivot.add(holder);
          this.models[index] = holder;
          this.loadedCount++;
          if (this.activeKey === index) this.activate(index);
        },
        undefined,
        err => {
          console.warn(`No se pudo cargar el modelo ${def.id}:`, err);
        }
      );
    });
  }

  setCustomModel(buffer, name = '') {
    if (!buffer) return;
    // La escena se inicializa de forma perezosa: si todavía no hay loader,
    // guardamos el modelo y lo aplicamos al construir la escena.
    if (!this.loader) {
      this.pendingCustom = { buffer, name };
      return;
    }
    this.modelStatus = 'loading';
    this.customName = name;
    try {
      this.loader.parse(
        buffer,
        '',
        gltf => {
          const holder = this.prepareModel(gltf.scene);
          if (this.customHolder) {
            this.modelPivot.remove(this.customHolder);
            this.disposeHolder(this.customHolder);
          }
          holder.visible = false;
          this.modelPivot.add(holder);
          this.customHolder = holder;
          this.modelStatus = 'ready';
          if (this.activeKey === 'custom') this.activate('custom');
        },
        err => {
          console.warn('No se pudo cargar el modelo GLB personalizado:', err);
          this.modelStatus = 'error';
        }
      );
    } catch (err) {
      console.warn('No se pudo cargar el modelo GLB personalizado:', err);
      this.modelStatus = 'error';
    }
  }

  activate(key) {
    this.activeKey = key;
    for (let i = 0; i < this.models.length; i++) {
      const h = this.models[i];
      if (h) h.visible = key === i;
    }
    if (this.customHolder) this.customHolder.visible = key === 'custom';
    const holder = key === 'custom'
      ? this.customHolder
      : (typeof key === 'number' ? this.models[key] : null);
    this.placeholder.visible = !holder;
    this.activeMats = holder?.userData.mats || [];
  }

  init() {
    this.buildSky();
    this.buildPlanets();
    this.buildStage();
    this.buildParticles();
    this.buildModels();
    if (this.pendingCustom) {
      const { buffer, name } = this.pendingCustom;
      this.pendingCustom = null;
      this.setCustomModel(buffer, name);
    }
  }

  update({ dt, time, analyzer, state, pixelRatio = 1 }) {
    const { bands, kick, tension } = analyzer;
    const sens = state.params.sensitivity;
    const punch = state.params.punch;
    const colors = state.colors;

    // Cambio de modelo (incluye modelo personalizado cargado desde el HUD)
    const mi = state.modelIndex;
    const wantKey = mi === -1 ? 'custom' : Math.max(0, Math.min(MODELS.length - 1, mi | 0));
    if (wantKey !== this.activeKey) this.activate(wantKey);

    // Pulso del modelo con los golpes
    this.kickCooldown = Math.max(0, this.kickCooldown - dt);
    if (analyzer.trig && this.kickCooldown <= 0 && kick > 0.55 && analyzer.energy > 0.25) {
      this.pulse.impulse(4.5 + kick * punch * 3.5);
      this.kickCooldown = 0.4;
    }
    const pulse = this.pulse.update(dt);

    // Rotación, inclinación y flotación del modelo
    this.modelPivot.rotation.y += dt * (0.4 * state.params.speed + kick * 1.4 + analyzer.energy * 0.35);
    this.modelPivot.rotation.x = Math.sin(time * 0.28) * 0.05;
    this.modelPivot.rotation.z = Math.sin(time * 0.36) * 0.06;
    this.modelPivot.position.y = 5.4 + Math.sin(time * 0.8) * 0.22 + bands.sub * 0.4 * sens;
    const modelScale = 1 + pulse * 0.045 + bands.sub * 0.03 * sens;
    this.modelPivot.scale.setScalar(modelScale);

    // Placeholder
    if (this.placeholder.visible) {
      this.placeholder.rotation.y = time * 0.9;
      this.placeholder.rotation.x = Math.sin(time * 0.6) * 0.3;
      this.placeholderMat.color.copy(colors[2]);
    }

    // Emisivo holográfico de los materiales del modelo
    this._emissive.copy(colors[2]).lerp(colors[3], 0.35 + tension * 0.4);
    for (const entry of this.activeMats) {
      const mat = entry.mat;
      if (!mat.emissive) continue;
      mat.emissive.copy(this._emissive);
      mat.emissiveIntensity = entry.hasMap
        ? 0.03 + kick * 0.1 + tension * 0.08
        : 0.1 + bands.mid * 0.22 * sens + kick * 0.35 * punch + tension * 0.28;
    }

    // Luces del hangar
    this.ambient.color.copy(colors[0]).lerp(colors[1], 0.15);
    this.ambient.intensity = 0.55 + bands.lowMid * 0.25;
    this.keyLight.color.copy(colors[3]);
    this.keyLight.intensity = 2.2 + kick * 1.1 + tension * 0.5;
    this.rimLight.color.copy(colors[2]);
    this.rimLight.intensity = 90 + bands.bass * 160 * sens + kick * 200 * punch;
    this.fillLight.color.copy(colors[1]);
    this.fillLight.intensity = 70 + bands.mid * 120 * sens;
    this.backLight.color.copy(colors[3]).lerp(colors[2], 0.5);
    this.backLight.intensity = 80 + tension * 150 + kick * 80;

    // Aros holográficos
    for (const ring of this.holoRings) {
      ring.mesh.rotation.y += dt * ring.speed * (0.7 + state.params.speed * 0.5);
      ring.mesh.rotation.z = Math.sin(time * 0.5 + ring.phase) * 0.12;
      ring.mesh.scale.setScalar(1 + kick * 0.1 + tension * 0.06 + pulse * 0.03);
      ring.mat.color.copy(colors[2]).lerp(colors[3], Math.min(1, kick * 0.7 + tension * 0.3));
      ring.mat.opacity = 0.35 + bands.highMid * 0.3 * sens + kick * 0.35;
    }
    this.rimMat.color.copy(colors[2]);
    this.rimMat.opacity = 0.5 + kick * 0.4;

    // Uniforms: plataforma
    {
      const u = this.stageMat.uniforms;
      u.uTime.value = time;
      u.uKick.value = kick * punch;
      u.uSub.value = bands.sub * sens;
      u.uTension.value = tension;
      u.uC0.value.copy(colors[0]);
      u.uC1.value.copy(colors[1]);
      u.uC2.value.copy(colors[2]);
      u.uC3.value.copy(colors[3]);
    }
    // Uniforms: campo holográfico
    {
      const u = this.fieldMat.uniforms;
      u.uTime.value = time;
      u.uTension.value = tension;
      u.uKick.value = kick * punch;
      u.uC2.value.copy(colors[2]);
      u.uC3.value.copy(colors[3]);
    }
    // Uniforms: cielo y estrellas
    {
      const u = this.skyMat.uniforms;
      u.uTime.value = time;
      u.uSub.value = bands.sub * sens;
      u.uC0.value.copy(colors[0]);
      u.uC1.value.copy(colors[1]);
      u.uC2.value.copy(colors[2]);
    }
    {
      const u = this.starMat.uniforms;
      u.uTime.value = time;
      u.uAir.value = bands.air * sens;
      u.uKick.value = kick * punch;
      u.uSize.value = state.params.psize;
      u.uPixelRatio.value = pixelRatio;
      u.uC2.value.copy(colors[2]);
      u.uC3.value.copy(colors[3]);
    }
    // Uniforms: partículas orbitales
    {
      const u = this.orbitMat.uniforms;
      u.uTime.value = time;
      u.uSub.value = bands.sub * sens;
      u.uMid.value = bands.mid * sens;
      u.uHighMid.value = bands.highMid * sens;
      u.uKick.value = kick * punch;
      u.uTension.value = tension;
      u.uSize.value = state.params.psize;
      u.uPixelRatio.value = pixelRatio;
      u.uC1.value.copy(colors[1]);
      u.uC2.value.copy(colors[2]);
      u.uC3.value.copy(colors[3]);
    }
    // Uniforms: planetas de fondo
    for (const mat of this.bodyMats) {
      const u = mat.uniforms;
      if (u.uTime) u.uTime.value = time;
      if (u.uBass) u.uBass.value = bands.bass * sens;
      if (u.uC0) u.uC0.value.copy(colors[0]);
      if (u.uC1) u.uC1.value.copy(colors[1]);
      if (u.uC2) u.uC2.value.copy(colors[2]);
      if (u.uC3) u.uC3.value.copy(colors[3]);
    }
  }
}
