import * as THREE from 'three';
import { BaseScene } from './BaseScene.js';
import { GLSL_NOISE_3D } from '../shaders/common.glsl.js';
import { createCornerHouse, extendBlock } from '../models/CornerHouse3D.js';
import { HouseFlag } from '../models/HouseFlag.js';

const SPARK_MAX = 3200;
const FLASH_LIGHTS = 4;
const HOUSE_FOOTPRINT = 17.8;

/**
 * Escena 11: la casa de esquina (CornerHouse3D) en una noche de fiesta.
 * Cielo estrellado con luna, ventanas cálidas que laten con la música,
 * farol de calle, luciérnagas, suelo húmedo y fuegos artificiales que
 * se disparan con los kicks/snares y también en automático.
 */
export class NightHouseGPU extends BaseScene {
  constructor() {
    super('Casa Nocturna GPU');
    this.camBase.set(0.6, 4.8, 14.6);
    this.camLook.set(0, 3.1, 0);

    this.kickCooldown = 0.4;
    this.autoTimer = 0.7;
    this.rockets = [];
    this.flashCursor = 0;
    this.currentColors = null;

    // Pool de chispas de fuegos artificiales
    this.sparkPos = new Float32Array(SPARK_MAX * 3);
    this.sparkVel = new Float32Array(SPARK_MAX * 3);
    this.sparkCol = new Float32Array(SPARK_MAX * 3);
    this.sparkSize = new Float32Array(SPARK_MAX);
    this.sparkBase = new Float32Array(SPARK_MAX);
    this.sparkAlpha = new Float32Array(SPARK_MAX);
    this.sparkLife = new Float32Array(SPARK_MAX);
    this.sparkMax = new Float32Array(SPARK_MAX);
    this.sparkDrag = new Float32Array(SPARK_MAX);
    this.sparkGrav = new Float32Array(SPARK_MAX);
    this.sparkCursor = 0;

    this._moonCool = new THREE.Color(0.65, 0.78, 1.0);
    this._white = new THREE.Color(1.0, 0.95, 0.85);
    this._gold = new THREE.Color();
  }

  // ---------------------------------------------------------------- cielo
  buildSky() {
    this.skyMat = new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
        uKick: { value: 0 },
        uSub: { value: 0 },
        uC0: { value: new THREE.Color() },
        uC1: { value: new THREE.Color() },
        uC2: { value: new THREE.Color() },
        uC3: { value: new THREE.Color() }
      },
      depthWrite: false,
      vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
      fragmentShader: /* glsl */ `
        uniform float uTime, uKick, uSub;
        uniform vec3 uC0, uC1, uC2, uC3;
        varying vec2 vUv;
        ${GLSL_NOISE_3D}

        void main() {
          float h = max(0.,(vUv.y-.292)*1.64);
          vec3 horizon = uC1 * 0.42 + uC0 * 0.85 + vec3(0.012, 0.018, 0.042);
          vec3 zenith = uC0 * 0.55 + vec3(0.002, 0.004, 0.014);
          vec3 col = mix(horizon, zenith, smoothstep(0.0, 0.55, h));

          // Nebulosa suave que respira con el bajo
          float n = snoise3(vec3(vUv.x * 3.2, vUv.y * 4.2, uTime * 0.012));
          float n2 = snoise3(vec3(vUv.x * 7.0 + 4.0, vUv.y * 6.0, uTime * 0.02));
          float neb = smoothstep(0.25, 0.85, n * 0.6 + n2 * 0.4)
            * smoothstep(0.04, 0.55, h) * (1.-smoothstep(.62,1.,h));
          col += mix(uC1, uC2, 0.45) * neb * (0.20 + uKick * 0.16 + uSub * 0.12);

          // Resplandor de ciudad en el horizonte
          float city = exp(-pow(abs(h - 0.03) * 13.0, 2.0));
          col += mix(uC2, uC3, 0.4) * city * (0.18 + uKick * 0.10);

          gl_FragColor = vec4(col, 1.0);
        }
      `
    });
    const sky = new THREE.Mesh(new THREE.PlaneGeometry(540, 270), this.skyMat);
    sky.position.set(0, 56, -130);
    this.group.add(sky);

    // Estrellas
    const COUNT = 2400;
    const sp = new Float32Array(COUNT * 3);
    const ss = new Float32Array(COUNT * 3);
    for (let i = 0; i < COUNT; i++) {
      sp[i * 3] = (Math.random() - 0.5) * 260;
      sp[i * 3 + 1] = 3 + Math.random() * 110;
      sp[i * 3 + 2] = -100 - Math.random() * 25;
      ss[i * 3] = Math.random();
      ss[i * 3 + 1] = Math.random() * Math.PI * 2;
      ss[i * 3 + 2] = Math.random();
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(sp, 3));
    geo.setAttribute('aSeed', new THREE.BufferAttribute(ss, 3));

    this.starMat = new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
        uKick: { value: 0 },
        uSub: { value: 0 },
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
        uniform float uTime, uKick, uSub, uSize, uPixelRatio;
        varying float vAlpha, vMix;
        void main() {
          vec4 mv = modelViewMatrix * vec4(position, 1.0);
          float twinkle = 0.6 + 0.4 * sin(uTime * (0.6 + aSeed.x * 1.8) + aSeed.y);
          twinkle *= 0.85 + uSub * 0.35 + uKick * 0.25;
          gl_PointSize = clamp((1.2 + aSeed.x * 2.0) * uSize * uPixelRatio * twinkle, 0.0, 7.0);
          vAlpha = 0.35 + aSeed.z * 0.65;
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
          vec3 col = mix(vec3(0.85, 0.9, 1.0), mix(uC2, uC3, 0.5), vMix * 0.55);
          gl_FragColor = vec4(col * core * vAlpha * 1.7, core * vAlpha);
        }
      `
    });
    const stars = new THREE.Points(geo, this.starMat);
    stars.frustumCulled = false;
    this.group.add(stars);
  }

  buildMoon() {
    this.moonMat = new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
        uSub: { value: 0 },
        uC3: { value: new THREE.Color() }
      },
      vertexShader: /* glsl */ `
        varying vec3 vN, vP;
        void main() {
          vP = normalize(position);
          vN = normalize(mat3(modelMatrix) * normal);
          gl_Position = projectionMatrix * viewMatrix * modelMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: /* glsl */ `
        uniform float uTime, uSub;
        uniform vec3 uC3;
        varying vec3 vN, vP;
        ${GLSL_NOISE_3D}

        void main() {
          float craters = snoise3(vP * 3.2) * 0.55
            + snoise3(vP * 7.0 + 3.0) * 0.3
            + snoise3(vP * 16.0) * 0.15;
          float maria = smoothstep(-0.2, 0.35, craters);
          vec3 pale = mix(vec3(0.93, 0.95, 1.0), uC3, 0.18);
          vec3 base = mix(pale * 0.72, pale * 1.25, maria);
          vec3 N = normalize(vN);
          float lit = smoothstep(-0.35, 0.65, dot(N, normalize(vec3(-0.45, 0.6, 0.65))));
          vec3 col = base * (0.32 + lit * 0.9) * (1.0 + uSub * 0.12);
          gl_FragColor = vec4(col, 1.0);
        }
      `
    });
    const moon = new THREE.Mesh(new THREE.SphereGeometry(5.4, 40, 28), this.moonMat);
    moon.position.set(-27, 34, -100);
    this.group.add(moon);

    this.haloMat = new THREE.ShaderMaterial({
      uniforms: { uSub: { value: 0 }, uC3: { value: new THREE.Color() } },
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
      fragmentShader: /* glsl */ `
        uniform float uSub;
        uniform vec3 uC3;
        varying vec2 vUv;
        void main() {
          vec2 c = vUv - 0.5;
          float r = length(c) * 2.0;
          if (r > 1.0) discard;
          float glow = pow(1.0 - r, 3.2) * 0.55 + pow(1.0 - r, 12.0) * 0.5;
          vec3 col = mix(uC3, vec3(0.85, 0.92, 1.0), 0.55);
          gl_FragColor = vec4(col * glow * (0.55 + uSub * 0.15), glow * 0.5);
        }
      `
    });
    const halo = new THREE.Mesh(new THREE.PlaneGeometry(38, 38), this.haloMat);
    halo.position.set(-27, 34, -100.6);
    this.group.add(halo);
  }

  // ---------------------------------------------------------------- suelo
  buildGround() {
    this.groundMat = new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
        uKick: { value: 0 },
        uSub: { value: 0 },
        uC0: { value: new THREE.Color() },
        uC1: { value: new THREE.Color() },
        uC2: { value: new THREE.Color() },
        uC3: { value: new THREE.Color() }
      },
      vertexShader: /* glsl */ `
        varying vec3 vW;
        void main() {
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vW = wp.xyz;
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: /* glsl */ `
        uniform float uTime, uKick, uSub;
        uniform vec3 uC0, uC1, uC2, uC3;
        varying vec3 vW;
        ${GLSL_NOISE_3D}

        void main() {
          vec2 p = vW.xz;
          float grain = snoise3(vec3(p * 3.4, 0.0)) * 0.5 + 0.5;
          float patches = snoise3(vec3(p * 0.22, 4.0)) * 0.5 + 0.5;
          vec3 base = uC0 * 0.9 + uC1 * 0.06 + vec3(0.006, 0.009, 0.022);
          vec3 col = base * (0.6 + grain * 0.35 + patches * 0.35);

          // Luz cálida que cae de la casa hacia la calle
          float houseGlow = exp(-abs(p.x-6.+grain*.5)*1.65-abs(p.y-7.)*.16);
          col += mix(uC2, uC3, 0.15) * houseGlow * (.23+uKick*.08)*grain;

          // Charcos y reflejos que ondulan con el ritmo
          float puddle = smoothstep(.18,.67,snoise3(vec3(p * 0.17, 9.1)));
          float sheen = smoothstep(0.6, 0.95, snoise3(vec3(p.x * 0.85, p.y * 0.16, uTime * 0.12)));
          float ripple = sin(length(p) * 2.1 - uTime * (0.7 + uKick * 2.4)) * 0.5 + 0.5;
          col += mix(uC2, uC3, 0.5) * puddle
            * (0.018 + sheen * 0.22 + ripple * 0.04)
            * (0.45 + uSub * 0.5 + uKick * 0.55);

          // Se funde con el cielo en la lejanía
          float d = length(p);
          col = mix(col, uC0 * 0.7 + vec3(0.003, 0.005, 0.015), smoothstep(38.0, 95.0, d));
          gl_FragColor = vec4(col, 1.0);
        }
      `
    });
    const geo = new THREE.PlaneGeometry(320, 320);
    geo.rotateX(-Math.PI / 2);
    const ground = new THREE.Mesh(geo, this.groundMat);
    ground.position.y = 0;
    this.group.add(ground);
  }

  // ---------------------------------------------------------------- casa
  buildHouse() {
    const house = createCornerHouse();
    const mats = house.userData.materials || {};

    // Ajustes nocturnos: materiales más oscuros y ventanas cálidas
    if (mats.windowGlass) {
      mats.windowGlass.color.set(0x140d06);
      mats.windowGlass.emissive.set(0xffb45c);
      mats.windowGlass.emissiveIntensity = 1.15;
      mats.windowGlass.roughness = 0.3;
      mats.windowGlass.metalness = 0.15;
    }
    if (mats.asphalt) {
      mats.asphalt.color.set(0x15171e);
      mats.asphalt.roughness = 0.5;
      mats.asphalt.metalness = 0.3;
    }
    if (mats.sidewalk) mats.sidewalk.color.multiplyScalar(0.72);
    if (mats.grass) mats.grass.color.set(0xc7e2be);
    if (mats.foliage) mats.foliage.color.set(0x24451c);
    if (mats.bark) mats.bark.color.set(0x3d3128);
    if (mats.iron) mats.iron.color.set(0x0d0f12);
    this.windowMat = mats.windowGlass;

    // El modelo trae su propia calle asfáltica; usamos el suelo de la escena
    // para que el lote no quede como una plataforma flotante.
    const asphalt = house.getObjectByName('asfalto_calle');
    if (asphalt) asphalt.parent?.remove(asphalt);

    // Centrar el lote en el origen y escalarlo a la escena
    const box = new THREE.Box3().setFromObject(house);
    const center = box.getCenter(new THREE.Vector3());
    const size = box.getSize(new THREE.Vector3());
    const scale = HOUSE_FOOTPRINT / Math.max(size.x, size.z);

    house.position.x -= center.x;
    house.position.y = 0;
    house.position.z -= center.z;

    const pivot = new THREE.Group();
    pivot.add(house);
    pivot.scale.setScalar(scale);
    pivot.rotation.y = -0.58;
    pivot.position.y = 0;
    this.group.add(pivot);
    this.housePivot = pivot;
    this.house = house;
    extendBlock(house);
    this.flag=new HouseFlag();
    house.add(this.flag);
    // Guirnalda cálida en la galería y el jardín, detrás de la reja.
    const bulbs = new THREE.InstancedMesh(new THREE.SphereGeometry(.043,8,6),
      new THREE.MeshBasicMaterial(),36);
    const matrix = new THREE.Matrix4();
    const cord=[];
    for(let i=0;i<36;i++){
      const u=i/35;
      const x=-3.54+2.98*Math.min(1,u*2);
      const z=-.79-1.86*Math.min(1,u*2)-4.1*Math.max(0,u*2-1);
      const y=2.86-.54*Math.sin(Math.PI*u*2)**2;
      bulbs.setMatrixAt(i,matrix.makeTranslation(x,y,z));
      bulbs.setColorAt(i,new THREE.Color([0xffb04a,0xffe9bd,0xff543d][i%3]));
      cord.push(new THREE.Vector3(x,y+.051,z));
    }
    this.garland=bulbs.material;
    house.add(bulbs,new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(cord),48,.012,4),mats.iron));

    // Farol de calle sobre el poste de esquina que trae el modelo
    const pole = house.getObjectByName('poste_esquina');
    if (pole && pole.parent) {
      const lamp = new THREE.Group();
      lamp.position.set(pole.position.x, pole.position.y + 3.85, pole.position.z);

      const metal = new THREE.MeshStandardMaterial({
        color: 0x23262c,
        roughness: 0.5,
        metalness: 0.7
      });
      const arm = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.07, 0.07), metal);
      arm.position.set(0.8, 0, 0);
      const head = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.16, 0.3), metal);
      head.position.set(1.55, -0.02, 0);
      this.bulbMat = new THREE.MeshBasicMaterial({ color: 0xffd9a0 });
      const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.13, 14, 10), this.bulbMat);
      bulb.position.set(1.55, -0.17, 0);
      lamp.add(arm, head, bulb);

      // Cono de luz volumétrico reactivo
      this.coneMat = new THREE.ShaderMaterial({
        uniforms: {
          uTime: { value: 0 },
          uKick: { value: 0 },
          uSub: { value: 0 },
          uC2: { value: new THREE.Color() },
          uC3: { value: new THREE.Color() }
        },
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        vertexShader: /* glsl */ `
          varying vec2 vUv;
          varying vec3 vN, vV;
          void main() {
            vUv = uv;
            vN = normalize(mat3(modelMatrix) * normal);
            vec4 mv = modelViewMatrix * vec4(position, 1.0);
            vV = normalize(-mv.xyz);
            gl_Position = projectionMatrix * mv;
          }
        `,
        fragmentShader: /* glsl */ `
          uniform float uTime, uKick, uSub;
          uniform vec3 uC2, uC3;
          varying vec2 vUv;
          varying vec3 vN, vV;
          void main() {
            float edge = pow(1.0 - abs(dot(normalize(vN), normalize(vV))), 1.3);
            float fade = sin(clamp(vUv.y, 0.0, 1.0) * 3.14159);
            float flicker = 0.86 + 0.14 * sin(uTime * 9.0 + sin(uTime * 3.1) * 2.0);
            float a = edge * fade * (0.16 + uSub * 0.10 + uKick * 0.14) * flicker;
            vec3 col = mix(uC3, uC2, 0.55);
            gl_FragColor = vec4(col * a * 1.5, a);
          }
        `
      });
      const cone = new THREE.Mesh(new THREE.ConeGeometry(1.9, 4.6, 28, 1, true), this.coneMat);
      cone.position.set(1.55, -2.47, 0);
      lamp.add(cone);

      this.lampLight = new THREE.PointLight(0xffb266, 55, 30, 2);
      this.lampLight.position.set(1.55, -0.35, 0);
      lamp.add(this.lampLight);

      pole.parent.add(lamp);
    }
  }

  buildLights() {
    this.ambient = new THREE.AmbientLight(0x6f84c4, 0.85);
    this.moonLight = new THREE.DirectionalLight(0xa9c4ff, 1.7);
    this.moonLight.position.set(-12, 18, 10);
    this.moonLight.target.position.set(0, 2, 0);
    this.group.add(this.ambient, this.moonLight, this.moonLight.target);

    // Luz cálida que sale de las ventanas hacia la fachada
    this.windowLight = new THREE.PointLight(0xffb060, 20, 20, 2);
    this.windowLight.position.set(-3.68,2.52,-2.58);
    this.windowLight2 = new THREE.PointLight(0xff9b4a, 13, 18, 2);
    this.windowLight2.position.set(-6.1,3.62,3.36);
    this.house.add(this.windowLight, this.windowLight2);

    // Destellos de los fuegos artificiales
    this.flashLights = [];
    for (let i = 0; i < FLASH_LIGHTS; i++) {
      const l = new THREE.PointLight(0xffffff, 0, 90, 2);
      l.position.set(0, 10, -8);
      this.group.add(l);
      this.flashLights.push(l);
    }
  }

  // ---------------------------------------------------------------- luciérnagas
  buildFireflies() {
    const COUNT = 170;
    const pos = new Float32Array(COUNT * 3);
    const seed = new Float32Array(COUNT * 3);
    for (let i = 0; i < COUNT; i++) {
      pos[i * 3] = (Math.random() - 0.5) * 26;
      pos[i * 3 + 1] = 0.5 + Math.random() * 5.5;
      pos[i * 3 + 2] = (Math.random() - 0.5) * 18 - 1;
      seed[i * 3] = Math.random();
      seed[i * 3 + 1] = Math.random() * Math.PI * 2;
      seed[i * 3 + 2] = Math.random();
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setAttribute('aSeed', new THREE.BufferAttribute(seed, 3));

    this.fireflyMat = new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
        uKick: { value: 0 },
        uSub: { value: 0 },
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
        uniform float uTime, uKick, uSub, uSize, uPixelRatio;
        varying float vAlpha;
        varying vec3 vColor;
        uniform vec3 uC2;

        void main() {
          float ph = aSeed.y * 6.2831;
          vec3 p = position + vec3(
            sin(uTime * (0.25 + aSeed.x * 0.35) + ph) * 1.3,
            sin(uTime * (0.4 + aSeed.z * 0.4) + ph * 1.7) * 0.55,
            cos(uTime * (0.22 + aSeed.y * 0.3) + ph * 0.6) * 1.3
          );
          vec4 mv = modelViewMatrix * vec4(p, 1.0);
          float blink = 0.35 + 0.65 * (sin(uTime * (0.7 + aSeed.y * 1.6) + aSeed.z * 40.0) * 0.5 + 0.5);
          gl_PointSize = clamp((0.26 + aSeed.x * 0.3) * uSize * uPixelRatio
            * (0.8 + uKick * 0.6 + uSub * 0.4) * 230.0 / max(-mv.z, 1.0), 0.0, 18.0);
          vAlpha = blink * (0.5 + uSub * 0.3 + uKick * 0.35);
          vColor = mix(vec3(0.78, 1.0, 0.48), uC2, 0.22);
          gl_Position = projectionMatrix * mv;
        }
      `,
      fragmentShader: /* glsl */ `
        varying float vAlpha;
        varying vec3 vColor;
        void main() {
          vec2 c = gl_PointCoord - 0.5;
          float r = length(c);
          if (r > 0.5) discard;
          float core = pow(smoothstep(0.5, 0.0, r), 2.0);
          gl_FragColor = vec4(vColor * core * vAlpha * 2.0, core * vAlpha);
        }
      `
    });
    const points = new THREE.Points(geo, this.fireflyMat);
    points.frustumCulled = false;
    this.group.add(points);
  }

  // ---------------------------------------------------------------- fuegos artificiales
  buildFireworks() {
    this.sparkGeo = new THREE.BufferGeometry();
    const posAttr = new THREE.BufferAttribute(this.sparkPos, 3).setUsage(THREE.DynamicDrawUsage);
    const colAttr = new THREE.BufferAttribute(this.sparkCol, 3).setUsage(THREE.DynamicDrawUsage);
    const sizeAttr = new THREE.BufferAttribute(this.sparkSize, 1).setUsage(THREE.DynamicDrawUsage);
    const alphaAttr = new THREE.BufferAttribute(this.sparkAlpha, 1).setUsage(THREE.DynamicDrawUsage);
    this.sparkGeo.setAttribute('position', posAttr);
    this.sparkGeo.setAttribute('aColor', colAttr);
    this.sparkGeo.setAttribute('aSize', sizeAttr);
    this.sparkGeo.setAttribute('aAlpha', alphaAttr);

    this.sparkMat = new THREE.ShaderMaterial({
      uniforms: {
        uSize: { value: 1 },
        uPixelRatio: { value: 1 }
      },
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      vertexShader: /* glsl */ `
        attribute vec3 aColor;
        attribute float aSize;
        attribute float aAlpha;
        uniform float uSize, uPixelRatio;
        varying vec3 vColor;
        varying float vAlpha;
        void main() {
          vColor = aColor;
          vAlpha = aAlpha;
          vec4 mv = modelViewMatrix * vec4(position, 1.0);
          gl_PointSize = clamp(aSize * uSize * uPixelRatio * 250.0 / max(-mv.z, 1.0), 0.0, 60.0);
          gl_Position = projectionMatrix * mv;
        }
      `,
      fragmentShader: /* glsl */ `
        varying vec3 vColor;
        varying float vAlpha;
        void main() {
          vec2 c = gl_PointCoord - 0.5;
          float r = length(c) * 2.0;
          if (r > 1.0) discard;
          float core = pow(1.0 - r, 2.2);
          float sparkle = smoothstep(0.4, 0.9, core);
          gl_FragColor = vec4(vColor * (core * 1.5 + sparkle * 0.7), (core * 0.85 + sparkle * 0.3) * vAlpha);
        }
      `
    });
    this.sparkPoints = new THREE.Points(this.sparkGeo, this.sparkMat);
    this.sparkPoints.frustumCulled = false;
    this.group.add(this.sparkPoints);

    // Estelas de las brasas: un segmento por partícula, con cola transparente.
    const trailGeo = new THREE.BufferGeometry();
    this.trailPos = new THREE.BufferAttribute(new Float32Array(SPARK_MAX*6),3).setUsage(THREE.DynamicDrawUsage);
    this.trailColor = new THREE.BufferAttribute(new Float32Array(SPARK_MAX*8),4).setUsage(THREE.DynamicDrawUsage);
    trailGeo.setAttribute('position',this.trailPos);
    trailGeo.setAttribute('color',this.trailColor);
    const trails = new THREE.LineSegments(trailGeo,new THREE.LineBasicMaterial({
      vertexColors:true,transparent:true,depthWrite:false,blending:THREE.AdditiveBlending
    }));
    trails.frustumCulled=false;
    this.group.add(trails);
  }

  spawnSpark(x, y, z, vx, vy, vz, color, size, life, drag, gravity) {
    const i = this.sparkCursor;
    this.sparkCursor = (i + 1) % SPARK_MAX;
    const i3 = i * 3;
    this.sparkPos[i3] = x;
    this.sparkPos[i3 + 1] = y;
    this.sparkPos[i3 + 2] = z;
    this.sparkVel[i3] = vx;
    this.sparkVel[i3 + 1] = vy;
    this.sparkVel[i3 + 2] = vz;
    this.sparkCol[i3] = color.r;
    this.sparkCol[i3 + 1] = color.g;
    this.sparkCol[i3 + 2] = color.b;
    this.sparkBase[i] = size;
    this.sparkSize[i] = size;
    this.sparkAlpha[i] = 1;
    this.sparkLife[i] = life;
    this.sparkMax[i] = life;
    this.sparkDrag[i] = drag;
    this.sparkGrav[i] = gravity;
  }

  launchRocket(big, colors) {
    if (!colors) return;
    const c2 = colors[2];
    const c3 = colors[3];
    const color = new THREE.Color();
    const pick = Math.random();
    if (pick < 0.45) color.copy(c2);
    else if (pick < 0.85) color.copy(c3);
    else color.copy(c2).lerp(c3, 0.5);
    color.offsetHSL((Math.random() - 0.5) * 0.06, 0.04, 0.06);

    const x = (Math.random() - 0.5) * 29;
    const z = -12 + Math.random() * 6;
    const vy = 13.2 + Math.random() * 2.1 + (big ? .6 : 0);
    this.rockets.push({
      x,
      y: 0.15,
      z,
      vx: (Math.random() - 0.5) * 1.6,
      vz: (Math.random() - 0.5) * 0.7,
      vy,
      life: 0,
      trail: 0,
      big,
      color
    });
  }

  explodeRocket(r, colors) {
    const big = r.big;
    const q = this.qualityScale ?? 1;
    const count = Math.round((big ? 170 : 95) * q);
    const cA = r.color;
    const cB = colors[3];
    const white = this._white || (this._white = new THREE.Color(1.0, 0.95, 0.85));

    for (let i = 0; i < count; i++) {
      // Dirección uniforme en esfera
      const u = Math.random() * 2 - 1;
      const a = Math.random() * Math.PI * 2;
      const s = Math.sqrt(1 - u * u);
      const dx = s * Math.cos(a);
      const dy = u;
      const dz = s * Math.sin(a);
      const speed = (big ? 7.2 : 5.9) * (0.75 + Math.random() * 0.32);
      const pick = Math.random();
      const col = pick < 0.68 ? cA : pick < 0.9 ? cB : white;
      this.spawnSpark(
        r.x, r.y, r.z,
        dx * speed, dy * speed + 0.7, dz * speed,
        col,
        0.76 + Math.random() * 0.56,
        1.0 + Math.random() * 1.1,
        1.14 + Math.random() * 0.4,
        3.8 + Math.random() * 0.9
      );
    }

    // Chispas doradas de larga duración
    const glitter = Math.round((big ? 55 : 28) * q);
    const gold = this._gold || (this._gold = new THREE.Color());
    gold.copy(cA).lerp(white, 0.55);
    for (let i = 0; i < glitter; i++) {
      const u = Math.random() * 2 - 1;
      const a = Math.random() * Math.PI * 2;
      const s = Math.sqrt(1 - u * u);
      const speed = 1.2 + Math.random() * 2.2;
      this.spawnSpark(
        r.x, r.y, r.z,
        s * Math.cos(a) * speed, u * speed + 0.4, s * Math.sin(a) * speed,
        gold,
        0.3 + Math.random() * 0.25,
        1.8 + Math.random() * 1.2,
        1.2,
        2.6 + Math.random() * 0.8
      );
    }

    // Destello de luz sobre la casa y la calle
    const light = this.flashLights[this.flashCursor++ % FLASH_LIGHTS];
    if (light) {
      light.position.set(r.x, r.y, r.z);
      light.color.copy(cA);
      light.intensity = big ? 620 : 310;
    }
  }

  updateSparks(dt) {
    const pos = this.sparkPos;
    const vel = this.sparkVel;
    const life = this.sparkLife;
    for (let i = 0; i < SPARK_MAX; i++) {
      const l = life[i];
      if (l <= 0) continue;
      const nl = l - dt;
      if (nl <= 0) {
        this.trailColor.setW(i*2,0);
        life[i] = 0;
        this.sparkAlpha[i] = 0;
        this.sparkSize[i] = 0;
        continue;
      }
      life[i] = nl;
      const i3 = i * 3;
      const f = Math.exp(-this.sparkDrag[i] * dt);
      vel[i3] *= f;
      vel[i3 + 1] = vel[i3 + 1] * f - this.sparkGrav[i] * dt;
      vel[i3 + 2] *= f;
      pos[i3] += vel[i3] * dt;
      pos[i3 + 1] += vel[i3 + 1] * dt;
      pos[i3 + 2] += vel[i3 + 2] * dt;
      // Rebote suave contra el piso
      if (pos[i3 + 1] < 0.05) {
        pos[i3 + 1] = 0.05;
        vel[i3 + 1] *= -0.25;
        vel[i3] *= 0.6;
        vel[i3 + 2] *= 0.6;
      }
      const k = nl / this.sparkMax[i];
      this.sparkAlpha[i] = k * (0.55 + 0.45 * k);
      this.sparkSize[i] = this.sparkBase[i] * (0.35 + 0.65 * k);
      const tail=Math.min(.18,this.sparkMax[i]-nl);
      this.trailPos.setXYZ(i*2,pos[i3],pos[i3+1],pos[i3+2]);
      this.trailPos.setXYZ(i*2+1,pos[i3]-tail*vel[i3],pos[i3+1]-tail*vel[i3+1],pos[i3+2]-tail*vel[i3+2]);
      this.trailColor.setXYZW(i*2,this.sparkCol[i3],this.sparkCol[i3+1],this.sparkCol[i3+2],k*.87);
    }
    this.trailPos.needsUpdate=this.trailColor.needsUpdate=true;
    this.sparkGeo.attributes.position.needsUpdate = true;
    this.sparkGeo.attributes.aColor.needsUpdate = true;
    this.sparkGeo.attributes.aSize.needsUpdate = true;
    this.sparkGeo.attributes.aAlpha.needsUpdate = true;
  }

  updateFireworks(dt, time, analyzer, state, colors) {
    const punch = state.params.punch;
    const energy = analyzer.energy;
    const speed = state.params.speed;
    const q = state.quality ?? 1;
    this.qualityScale = q < 0.7 ? 0.6 : q < 0.9 ? 0.8 : 1;

    // Disparo por golpes de la música
    this.kickCooldown = Math.max(0, this.kickCooldown - dt);
    if (this.kickCooldown <= 0 && (analyzer.trig || analyzer.snare > 0.7) &&
        (analyzer.kick > 0.4 || analyzer.snare > 0.7) && analyzer.energy > 0.16) {
      const big = analyzer.kick > 0.7 || analyzer.tension > 0.55 || energy > 0.55;
      this.launchRocket(big, colors);
      if (big && punch > 0.6) this.launchRocket(true, colors);
      this.kickCooldown = big ? 0.34 : 0.52;
    }

    // Fuegos automáticos para que la escena viva también en silencio
    this.autoTimer -= dt * (0.7 + 0.3 * speed + energy * 0.7);
    if (this.autoTimer <= 0) {
      this.autoTimer = 0.9 + Math.random() * 1.5;
      this.launchRocket(Math.random() < 0.35, colors);
    }

    // Cohetes en ascenso
    for (let i = this.rockets.length - 1; i >= 0; i--) {
      const r = this.rockets[i];
      r.life += dt;
      r.vy -= 9.0 * dt;
      r.x += r.vx * dt;
      r.y += r.vy * dt;
      r.z += r.vz * dt;

      // Estela
      r.trail -= dt;
      while (r.trail <= 0) {
        r.trail += 0.016;
        this.spawnSpark(
          r.x + (Math.random() - 0.5) * 0.14,
          r.y + (Math.random() - 0.5) * 0.1,
          r.z + (Math.random() - 0.5) * 0.14,
          (Math.random() - 0.5) * 0.5,
          -1.2 - Math.random() * 1.2,
          (Math.random() - 0.5) * 0.5,
          r.color,
          0.36 + Math.random() * 0.24,
          0.2 + Math.random() * 0.16,
          2.2,
          0.4
        );
      }
      // Cabeza brillante
      this.spawnSpark(
        r.x, r.y, r.z,
        (Math.random() - 0.5) * 0.4, (Math.random() - 0.5) * 0.4, (Math.random() - 0.5) * 0.4,
        r.color, 0.78, 0.07, 0, 0
      );

      if (r.vy <= 2.2 || r.life > 1.5) {
        this.explodeRocket(r, colors);
        this.rockets.splice(i, 1);
      }
    }

    // Los destellos se apagan rápido
    for (const l of this.flashLights) {
      if (l.intensity > 0.5) l.intensity *= Math.exp(-dt * 4.6);
      else l.intensity = 0;
    }

    this.updateSparks(dt);
    this.sparkMat.uniforms.uSize.value = state.params.psize;
    this.sparkMat.uniforms.uPixelRatio.value = this.pixelRatio || 1;
  }

  dispose() {
    this.flag?.texture.dispose();
    for (const mat of Object.values(this.house?.userData.materials ?? {})) mat.map?.dispose();
    super.dispose();
  }

  init() {
    this.buildSky();
    this.buildMoon();
    this.buildGround();
    this.buildHouse();
    this.buildLights();
    this.buildFireflies();
    this.buildFireworks();
  }

  update({ dt, time, analyzer, state, pixelRatio = 1, aspect = 1.78 }) {
    const { bands, kick, tension } = analyzer;
    const sens = state.params.sensitivity;
    const punch = state.params.punch;
    const colors = state.colors;
    this.pixelRatio = pixelRatio;
    this.flag.update(state.houseFlag,time,kick);
    this.garland.color.setScalar(1.45+kick*punch+bands.air*sens);

    // Cámara: leve respiración y acercamiento con los graves
    const narrow = THREE.MathUtils.clamp((1.12-aspect)/.72,0,1);
    this.camBase.set(
      Math.sin(time * 0.11) * 2.25 - narrow*2.5,
      3.18 + Math.sin(time * 0.17) * .52,
      15.9 + Math.cos(time*.14)*.86 - Math.min(.6,bands.sub*.35*sens) + narrow*10
    );
    this.camLook.set(-.7-narrow*.65, 3.62 + Math.sin(time * 0.09) * .23, 0);

    // Ventanas y luces de la casa
    if (this.windowMat) {
      this.windowMat.emissive.copy(colors[2]).lerp(colors[3], 0.2 + kick * 0.35);
      this.windowMat.emissiveIntensity =
        0.9 + bands.mid * 0.7 * sens + kick * 1.5 * punch + tension * 1.1;
    }
    if (this.windowLight) {
      this.windowLight.color.copy(colors[2]);
      this.windowLight.intensity = 3.1 + bands.mid * 2 * sens + kick * 2 * punch + tension * 3;
    }
    if (this.windowLight2) {
      this.windowLight2.color.copy(colors[2]).lerp(colors[3], 0.3);
      this.windowLight2.intensity = 12 + bands.lowMid * 3 * sens + kick * 3 * punch;
    }
    if (this.lampLight) {
      const flicker = 0.9 + 0.1 * Math.sin(time * 11.0 + Math.sin(time * 4.3) * 2.5);
      this.lampLight.color.copy(colors[3]).lerp(colors[2], 0.65);
      this.lampLight.intensity = (34 + bands.highMid * 20 * sens + kick * 16) * flicker;
    }
    if (this.bulbMat) {
      this.bulbMat.color.copy(colors[3]).lerp(colors[2], 0.55).multiplyScalar(1.5 + kick * 0.7);
    }
    this.ambient.color.setRGB(0.42, 0.52, 0.82);
    this.ambient.intensity = 0.85 + bands.lowMid * 0.15;
    this.moonLight.color.copy(colors[1]).lerp(colors[3], 0.35).lerp(this._moonCool, 0.5);
    this.moonLight.intensity = 1.7 + bands.sub * 0.35 * sens;

    // Cielo, estrellas, luna
    {
      const u = this.skyMat.uniforms;
      u.uTime.value = time;
      u.uKick.value = kick * punch;
      u.uSub.value = bands.sub * sens;
      u.uC0.value.copy(colors[0]);
      u.uC1.value.copy(colors[1]);
      u.uC2.value.copy(colors[2]);
      u.uC3.value.copy(colors[3]);
    }
    {
      const u = this.starMat.uniforms;
      u.uTime.value = time;
      u.uKick.value = kick * punch;
      u.uSub.value = bands.sub * sens;
      u.uSize.value = state.params.psize;
      u.uPixelRatio.value = pixelRatio;
      u.uC2.value.copy(colors[2]);
      u.uC3.value.copy(colors[3]);
    }
    {
      const u = this.moonMat.uniforms;
      u.uTime.value = time;
      u.uSub.value = bands.sub * sens;
      u.uC3.value.copy(colors[3]);
      this.haloMat.uniforms.uSub.value = bands.sub * sens;
      this.haloMat.uniforms.uC3.value.copy(colors[3]);
    }

    // Suelo
    {
      const u = this.groundMat.uniforms;
      u.uTime.value = time;
      u.uKick.value = kick * punch;
      u.uSub.value = bands.sub * sens;
      u.uC0.value.copy(colors[0]);
      u.uC1.value.copy(colors[1]);
      u.uC2.value.copy(colors[2]);
      u.uC3.value.copy(colors[3]);
    }

    // Cono del farol
    if (this.coneMat) {
      const u = this.coneMat.uniforms;
      u.uTime.value = time;
      u.uKick.value = kick * punch;
      u.uSub.value = bands.sub * sens;
      u.uC2.value.copy(colors[2]);
      u.uC3.value.copy(colors[3]);
    }

    // Luciérnagas
    {
      const u = this.fireflyMat.uniforms;
      u.uTime.value = time;
      u.uKick.value = kick * punch;
      u.uSub.value = bands.sub * sens;
      u.uSize.value = state.params.psize;
      u.uPixelRatio.value = pixelRatio;
      u.uC2.value.copy(colors[2]);
      u.uC3.value.copy(colors[3]);
    }

    this.updateFireworks(dt, time, analyzer, state, colors);
  }
}
