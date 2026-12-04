import * as THREE from 'three';
import { BaseScene } from './BaseScene.js';
import { Spring } from '../audio/Physics.js';
import { GLSL_NOISE_3D } from '../shaders/common.glsl.js';

export class AnymaTitanGPU extends BaseScene {
  constructor() {
    super('Anyma Titan GPU');
    this.camBase.set(0, 1.4, 23);
    this.camLook.set(0, 1.1, 0);

    // Resortes físicos independientes para coreografía natural con peso
    this.leftPunch = new Spring(155, 13);
    this.rightPunch = new Spring(155, 13);
    this.torsoTwist = new Spring(90, 10);
    this.headNod = new Spring(120, 11);
    this.fingerSpread = new Spring(70, 9);

    this.nextHand = 0; // 0 = izquierda, 1 = derecha
    this.punchCooldown = 0;

    // Registro de los últimos 2 impactos sobre el vidrio (x, y, fuerza, tiempo desde impacto)
    this.hits = [
      { x: -2.4, y: 1.2, amp: 0, age: 10 },
      { x: 2.4, y: 1.2, amp: 0, age: 10 }
    ];
    this.hitSlot = 0;

    this.pillarCount = 24;
    this.dummy = new THREE.Object3D();
    this.tmpCol = new THREE.Color();
  }

  createTitanMaterial() {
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
        varying vec3 vNormal, vViewDir, vWorldPos, vLocalPos;
        void main() {
          vLocalPos = position;
          vec4 worldPos = modelMatrix * vec4(position, 1.0);
          vWorldPos = worldPos.xyz;
          vec4 mv = viewMatrix * worldPos;
          vNormal = normalize(normalMatrix * normal);
          vViewDir = normalize(-mv.xyz);
          gl_Position = projectionMatrix * mv;
        }
      `,
      fragmentShader: /* glsl */ `
        uniform float uTime, uSub, uKick, uTension;
        uniform vec3 uC0, uC1, uC2, uC3;
        varying vec3 vNormal, vViewDir, vWorldPos, vLocalPos;
        ${GLSL_NOISE_3D}

        void main() {
          vec3 N = normalize(vNormal);
          vec3 V = normalize(vViewDir);
          vec3 R = reflect(-V, N);

          // Iluminación estudio catedral + reflejo metálico cromado
          vec3 keyLight = normalize(vec3(0.4, 0.85, 0.6));
          vec3 rimLight = normalize(vec3(-0.6, 0.3, -0.7));
          float diff = max(dot(N, keyLight), 0.0) * 0.65 + max(dot(N, rimLight), 0.0) * 0.35;
          float spec = pow(max(dot(R, keyLight), 0.0), 36.0);
          float fresnel = pow(1.0 - max(dot(N, V), 0.0), 2.5);

          // Reflejo ambiental tipo cromo líquido
          float envBand = smoothstep(-0.6, 0.8, R.y);
          vec3 chrome = mix(uC0 * 0.45, mix(uC1, uC3, 0.65), envBand) * (0.45 + diff * 0.85);
          chrome += uC3 * spec * 1.15;

          // Venas / circuitos biomecánicos internos pulsando con el sub-grave y buildup
          float veinField = abs(snoise3(vWorldPos * 0.55 + vec3(0.0, -uTime * 0.35, 0.0)));
          float veinLine = smoothstep(0.055, 0.008, veinField);
          float pulse = 0.25 + uSub * 0.95 + uKick * 1.1 + uTension * 1.2;
          vec3 veins = mix(uC1, uC2, 0.5) * veinLine * pulse * 1.5;

          // Borde Fresnel luminoso que recorta al gigante contra el fondo
          vec3 rim = mix(uC2, uC3, 0.55) * fresnel * (0.9 + uKick * 0.7 + uTension * 0.6);

          gl_FragColor = vec4(chrome + veins + rim, 1.0);
        }
      `
    });
  }

  buildArm(side, armorMat, jointMat, glowMat) {
    // side: -1 izquierda, +1 derecha
    const shoulder = new THREE.Group();
    shoulder.position.set(side * 4.5, 3.1, -0.3);

    // Hombrera blindada
    const pauldron = new THREE.Mesh(new THREE.IcosahedronGeometry(1.75, 2), armorMat);
    pauldron.scale.set(1.15, 0.9, 1.05);
    shoulder.add(pauldron);

    // Brazo superior (bíceps/tríceps biomecánico)
    const upperArm = new THREE.Mesh(new THREE.CapsuleGeometry(0.95, 3.2, 8, 16), armorMat);
    upperArm.position.set(side * 0.35, -2.2, 0);
    upperArm.rotation.z = side * 0.12;
    shoulder.add(upperArm);

    // Codo + Antebrazo
    const elbow = new THREE.Group();
    elbow.position.set(side * 0.65, -4.3, 0.1);
    shoulder.add(elbow);

    const elbowJoint = new THREE.Mesh(new THREE.SphereGeometry(0.95, 16, 16), jointMat);
    elbow.add(elbowJoint);

    const forearm = new THREE.Mesh(new THREE.CylinderGeometry(1.05, 0.82, 3.9, 16), armorMat);
    forearm.position.set(0, -2.0, 0);
    elbow.add(forearm);

    // Banda luminosa del antebrazo
    const armStrip = new THREE.Mesh(new THREE.BoxGeometry(0.22, 3.2, 1.95), glowMat);
    armStrip.position.set(0, -2.0, 0);
    elbow.add(armStrip);

    // Muñeca y Mano gigante articulada (palma + 4 dedos + pulgar)
    const wrist = new THREE.Group();
    wrist.position.set(0, -4.2, 0);
    elbow.add(wrist);

    const palm = new THREE.Mesh(new THREE.BoxGeometry(1.95, 1.9, 0.85), armorMat);
    palm.position.set(0, -0.85, 0);
    wrist.add(palm);

    const knuckleBar = new THREE.Mesh(new THREE.BoxGeometry(2.05, 0.42, 0.98), glowMat);
    knuckleBar.position.set(0, -1.75, 0.05);
    wrist.add(knuckleBar);

    const fingers = [];
    for (let f = 0; f < 4; f++) {
      const fPivot = new THREE.Group();
      const offsetX = (f - 1.5) * 0.48;
      fPivot.position.set(offsetX, -1.8, 0.1);

      const len = f === 1 || f === 2 ? 1.45 : 1.22;
      const seg1 = new THREE.Mesh(new THREE.CapsuleGeometry(0.18, len * 0.55, 6, 10), armorMat);
      seg1.position.set(0, -len * 0.35, 0);
      fPivot.add(seg1);

      const tip = new THREE.Mesh(new THREE.CapsuleGeometry(0.15, len * 0.45, 6, 10), jointMat);
      tip.position.set(0, -len * 0.85, 0.12);
      tip.rotation.x = 0.45;
      fPivot.add(tip);

      wrist.add(fPivot);
      fingers.push({ pivot: fPivot, index: f });
    }

    const thumb = new THREE.Mesh(new THREE.CapsuleGeometry(0.22, 1.1, 6, 10), armorMat);
    thumb.position.set(-side * 1.15, -1.0, 0.35);
    thumb.rotation.set(0.4, 0, -side * 0.65);
    wrist.add(thumb);

    return { shoulder, elbow, wrist, fingers, side };
  }

  init() {
    this.armorMat = this.createTitanMaterial();
    this.jointMat = new THREE.MeshStandardMaterial({
      color: 0x0b0e18,
      metalness: 0.92,
      roughness: 0.22
    });
    // Metal más claro para cuello y articulaciones visibles contra el fondo.
    this.neckMat = new THREE.MeshStandardMaterial({
      color: 0x394252,
      metalness: 0.88,
      roughness: 0.28
    });
    this.glowMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      blending: THREE.AdditiveBlending
    });

    // 1. Halo / Eclipse detrás del titán
    this.haloMat = new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
        uSub: { value: 0 },
        uTension: { value: 0 },
        uC1: { value: new THREE.Color() },
        uC2: { value: new THREE.Color() },
        uC3: { value: new THREE.Color() }
      },
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
      fragmentShader: /* glsl */ `
        uniform float uTime, uSub, uTension;
        uniform vec3 uC1, uC2, uC3;
        varying vec2 vUv;
        void main() {
          vec2 c = (vUv - 0.5) * 2.0;
          float r = length(c);
          float a = atan(c.y, c.x);
          float ring = exp(-pow((r - (0.68 + uSub * 0.04)) * 18.0, 2.0));
          float aura = exp(-pow((r - 0.68) * 4.5, 2.0)) * (0.35 + uTension * 0.65);
          float rays = 0.75 + 0.25 * sin(a * 12.0 + uTime * 1.5);
          vec3 col = mix(uC1, uC2, sin(a * 2.0 + uTime) * 0.5 + 0.5);
          col = mix(col, uC3, ring);
          gl_FragColor = vec4(col * (ring * 1.5 + aura * rays), clamp(ring + aura, 0.0, 1.0));
        }
      `
    });
    const halo = new THREE.Mesh(new THREE.PlaneGeometry(34, 34), this.haloMat);
    halo.position.set(0, 3.2, -16);

    // 2. Rig Jerárquico del Titán Humanoide
    this.titanRoot = new THREE.Group();
    this.titanRoot.position.set(0, -2.6, -5.5);

    this.torso = new THREE.Group();
    this.titanRoot.add(this.torso);

    // Abdomen y Tórax esculpido
    const abdomen = new THREE.Mesh(new THREE.CylinderGeometry(2.7, 2.1, 4.4, 16), this.jointMat);
    abdomen.position.set(0, -1.6, 0);
    this.torso.add(abdomen);

    const chest = new THREE.Mesh(new THREE.CylinderGeometry(4.1, 2.75, 4.8, 12), this.armorMat);
    chest.scale.set(1.18, 1.0, 0.72);
    chest.position.set(0, 2.0, 0.1);
    this.torso.add(chest);

    // Placas pectorales y Reactor Central
    [-1, 1].forEach(s => {
      const pec = new THREE.Mesh(new THREE.BoxGeometry(3.2, 2.3, 1.4), this.armorMat);
      pec.position.set(s * 1.75, 2.5, 1.55);
      pec.rotation.set(0.12, -s * 0.24, -s * 0.08);
      this.torso.add(pec);
    });

    this.coreReactor = new THREE.Mesh(new THREE.OctahedronGeometry(1.05, 1), this.glowMat);
    this.coreReactor.position.set(0, 2.2, 2.15);
    this.coreReactor.scale.set(0.85, 1.35, 0.5);
    this.torso.add(this.coreReactor);

    // Cuello y Cabeza Esculpida con Visor Anyma
    this.headGroup = new THREE.Group();
    this.headGroup.position.set(0, 4.0, 0.3);
    this.torso.add(this.headGroup);

    const neck = new THREE.Mesh(new THREE.CylinderGeometry(1.25, 1.6, 2.2, 18), this.neckMat);
    neck.position.set(0, 0.3, -0.1);
    this.headGroup.add(neck);

    // Collarín, trapecios y anillo de energía: unen la cabeza con el tórax.
    const collar = new THREE.Mesh(new THREE.CylinderGeometry(2.0, 2.5, 0.85, 20), this.neckMat);
    collar.position.set(0, 3.85, -0.08);
    this.torso.add(collar);

    [-1, 1].forEach(s => {
      const trap = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.75, 1.7), this.armorMat);
      trap.position.set(s * 2.15, 4.0, 0.15);
      trap.rotation.set(0.05, -s * 0.18, -s * 0.12);
      this.torso.add(trap);
    });

    const collarGlow = new THREE.Mesh(new THREE.TorusGeometry(1.78, 0.1, 8, 32), this.glowMat);
    collarGlow.rotation.x = Math.PI / 2;
    collarGlow.position.set(0, 4.32, -0.02);
    this.torso.add(collarGlow);

    const cranium = new THREE.Mesh(new THREE.SphereGeometry(1.75, 28, 28), this.armorMat);
    cranium.scale.set(0.94, 1.08, 1.02);
    cranium.position.set(0, 1.95, 0.1);
    this.headGroup.add(cranium);

    const jaw = new THREE.Mesh(new THREE.CylinderGeometry(1.2, 0.78, 1.35, 14), this.armorMat);
    jaw.scale.set(0.9, 1.0, 1.05);
    jaw.position.set(0, 1.05, 0.35);
    this.headGroup.add(jaw);

    // Visor óptico envolvente
    const visorGeo = new THREE.CylinderGeometry(1.58, 1.58, 0.38, 24, 1, true, -Math.PI * 0.36, Math.PI * 0.72);
    this.visor = new THREE.Mesh(visorGeo, this.glowMat);
    this.visor.position.set(0, 1.98, 0.4);
    this.headGroup.add(this.visor);

    // Brazos izquierdo y derecho
    this.leftArm = this.buildArm(-1, this.armorMat, this.jointMat, this.glowMat);
    this.rightArm = this.buildArm(1, this.armorMat, this.jointMat, this.glowMat);
    this.torso.add(this.leftArm.shoulder, this.rightArm.shoulder);

    // 3. Monolitos arquitectónicos laterales (24 columnas EQ)
    const pillarGeo = new THREE.BoxGeometry(0.9, 24, 0.9);
    this.pillarMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.75,
      blending: THREE.AdditiveBlending
    });
    this.pillars = new THREE.InstancedMesh(pillarGeo, this.pillarMat, this.pillarCount);

    // 4. Pantalla de Vidrio / Energía frente a la cámara (donde golpea el robot)
    this.screenMat = new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
        uTension: { value: 0 },
        uKick: { value: 0 },
        uHit1: { value: new THREE.Vector4(-2.4, 1.2, 0, 10) }, // xy pos, z amp, w age
        uHit2: { value: new THREE.Vector4(2.4, 1.2, 0, 10) },
        uC1: { value: new THREE.Color() },
        uC2: { value: new THREE.Color() },
        uC3: { value: new THREE.Color() }
      },
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      vertexShader: `varying vec2 vWorldXY, vUv; void main(){ vUv = uv; vec4 w = modelMatrix * vec4(position, 1.0); vWorldXY = w.xy; gl_Position = projectionMatrix * viewMatrix * w; }`,
      fragmentShader: /* glsl */ `
        uniform float uTime, uTension, uKick;
        uniform vec4 uHit1, uHit2;
        uniform vec3 uC1, uC2, uC3;
        varying vec2 vWorldXY, vUv;

        float hash12(vec2 p) {
          vec3 p3 = fract(vec3(p.xyx) * 0.1031);
          p3 += dot(p3, p3.yzx + 33.33);
          return fract((p3.x + p3.y) * p3.z);
        }

        // Patrón procedural de grietas radiales + telaraña de vidrio templado
        float glassCrack(vec2 p, vec2 center, float amp, float age) {
          if (amp <= 0.01 || age > 3.2) return 0.0;
          vec2 d = p - center;
          float r = length(d);
          float ang = atan(d.y, d.x);

          // Rayos radiales irregulares desde el nudillo
          float sector = floor((ang + 3.14159) * 3.8);
          float jitter = hash12(vec2(sector, floor(center.x * 10.0))) * 0.45;
          float spoke = abs(fract((ang + jitter) * 3.8) - 0.5) * 2.0;
          float radialLine = smoothstep(0.08 + r * 0.012, 0.0, spoke) * exp(-r * 0.24);

          // Anillos concéntricos fracturados
          float ringCoord = r * 1.45 + sin(ang * 7.0 + sector) * 0.25;
          float ringLine = smoothstep(0.07, 0.0, abs(fract(ringCoord) - 0.5)) * exp(-r * 0.28);

          // Onda de choque expansiva en el instante del golpe
          float waveR = age * 10.0;
          float shockwave = exp(-pow((r - waveR) * 1.4, 2.0)) * exp(-age * 2.2) * 0.9;

          float fade = exp(-age * 1.7) * amp;
          return (radialLine * 1.0 + ringLine * 0.6 + shockwave) * fade;
        }

        void main() {
          float c1 = glassCrack(vWorldXY, uHit1.xy, uHit1.z, uHit1.w);
          float c2 = glassCrack(vWorldXY, uHit2.xy, uHit2.z, uHit2.w);
          float cracks = c1 + c2;

          // Brillo de tensión en los bordes del vidrio durante buildups
          vec2 edge = abs(vUv - 0.5) * 2.0;
          float border = pow(max(edge.x, edge.y), 6.0) * (0.12 + uTension * 0.55 + uKick * 0.25);

          // Ondas de presión cuando el titán apoya las palmas en el buildup
          float palmWave = sin(length(vWorldXY - vec2(0.0, 0.8)) * 2.4 - uTime * 6.0) * 0.5 + 0.5;
          float touchGlow = exp(-length(vWorldXY - vec2(0.0, 0.8)) * 0.22) * palmWave * uTension * 0.65;

          vec3 col = mix(uC1, uC2, clamp(cracks * 0.6 + uTension * 0.4, 0.0, 1.0));
          col = mix(col, uC3, clamp(cracks * 0.85, 0.0, 1.0));

          float intensity = cracks * 1.15 + border + touchGlow * 0.7;
          gl_FragColor = vec4(col * intensity, clamp(intensity, 0.0, 1.0));
        }
      `
    });
    const screenPlane = new THREE.Mesh(new THREE.PlaneGeometry(42, 26), this.screenMat);
    screenPlane.position.set(0, 1.2, 11.5);

    // 5. 12.000 esquirlas finas de vidrio: polvo del impacto, no fuegos artificiales.
    const SHARDS = 12000;
    const pos = new Float32Array(SHARDS * 3);
    const seed = new Float32Array(SHARDS * 3);
    for (let i = 0; i < SHARDS; i++) {
      const a = Math.random() * Math.PI * 2;
      const spd = 0.12 + Math.pow(Math.random(), 0.8) * 0.7;
      pos[i * 3] = Math.cos(a) * spd;
      pos[i * 3 + 1] = Math.sin(a) * spd;
      pos[i * 3 + 2] = (Math.random() - 0.45) * 0.9;

      seed[i * 3] = Math.random(); // tamaño / masa
      seed[i * 3 + 1] = Math.random(); // mezcla de color
      seed[i * 3 + 2] = i % 2; // pertenece a impacto 1 o impacto 2
    }

    const shardGeo = new THREE.BufferGeometry();
    shardGeo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    shardGeo.setAttribute('aSeed', new THREE.BufferAttribute(seed, 3));

    this.shardMat = new THREE.ShaderMaterial({
      uniforms: {
        uHit1: { value: new THREE.Vector4(-2.4, 1.2, 0, 10) },
        uHit2: { value: new THREE.Vector4(2.4, 1.2, 0, 10) },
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
        uniform vec4 uHit1, uHit2;
        uniform float uSize, uPixelRatio;
        varying float vAlpha, vMix;

        void main() {
          vec4 hit = aSeed.z < 0.5 ? uHit1 : uHit2;
          float age = hit.w;
          float amp = hit.z;

          // Trayectoria balística corta: esquirlas de vidrio, no explosión de pirotecnia
          vec3 origin = vec3(hit.xy, 11.4);
          vec3 vel = position * (6.0 + amp * 5.5) * (0.35 + aSeed.x * 0.65);
          vec3 p = origin + vel * age + vec3(0.0, -2.4 * age * age, 0.0);

          vec4 mv = modelViewMatrix * vec4(p, 1.0);
          float life = clamp(1.0 - age / 0.95, 0.0, 1.0) * step(0.01, amp);

          float rawSize = (34.0 * aSeed.x + 14.0) * uSize * uPixelRatio * life / max(-mv.z, 1.0);
          gl_PointSize = clamp(rawSize, 0.0, 10.0);
          vAlpha = life * amp * 0.85;
          vMix = aSeed.y;
          gl_Position = projectionMatrix * mv;
        }
      `,
      fragmentShader: /* glsl */ `
        uniform vec3 uC2, uC3;
        varying float vAlpha, vMix;
        void main() {
          if (vAlpha <= 0.01) discard;
          // Forma romboidal afilada tipo cristal roto
          vec2 c = abs(gl_PointCoord - 0.5);
          float diamond = c.x + c.y;
          if (diamond > 0.5) discard;
          float glow = pow(1.0 - diamond * 2.0, 1.6);
          vec3 col = mix(uC2, uC3, vMix);
          gl_FragColor = vec4(col * glow * vAlpha * 1.05, glow * vAlpha * 0.85);
        }
      `
    });

    const shardPoints = new THREE.Points(shardGeo, this.shardMat);
    shardPoints.frustumCulled = false;

    this.group.add(halo, this.pillars, this.titanRoot, screenPlane, shardPoints);
  }

  triggerPunch(strength) {
    const isLeft = this.nextHand === 0;
    this.nextHand = 1 - this.nextHand;
    // Un golpe cada ~1.2-1.8 s como máximo: el titán respira entre impactos.
    this.punchCooldown = 1.15 + Math.random() * 0.65;

    const impulseForce = 6.0 + strength * 4.2;
    if (isLeft) {
      this.leftPunch.impulse(impulseForce);
      this.torsoTwist.impulse(3.2);
    } else {
      this.rightPunch.impulse(impulseForce);
      this.torsoTwist.impulse(-3.2);
    }
    this.headNod.impulse(2.4);

    // Registrar impacto en la pantalla de vidrio en la coordenada donde golpea el puño
    const slot = this.hitSlot;
    this.hitSlot = 1 - this.hitSlot;
    this.hits[slot] = {
      x: (isLeft ? -2.0 : 2.0) + (Math.random() - 0.5) * 1.2,
      y: 1.0 + (Math.random() - 0.5) * 1.0,
      amp: Math.min(1.0, 0.5 + strength * 0.4),
      age: 0
    };
  }

  poseArm(arm, punchVal, tensionVal, time, bands, sens) {
    const s = arm.side; // -1 izq, +1 der
    const p = Math.max(0, Math.min(1.35, punchVal));
    const idleWave = Math.sin(time * 1.9 + (s > 0 ? 1.5 : 0)) * 0.075;
    const breath = Math.sin(time * 1.15 + (s > 0 ? 1.1 : 0)) * 0.05;
    const accent = bands.highMid * 0.04 * sens;

    // Durante buildup (tension), levanta las manos y las apoya abiertas contra el vidrio
    const buildupPose = tensionVal * (1 - Math.min(1, p * 2));

    // Hombro: guardia baja -> empuje suave contra el vidrio; respiración y acento
    arm.shoulder.rotation.x = -0.32 - p * 0.98 - buildupPose * 0.9 + idleWave + breath;
    arm.shoulder.rotation.z = s * (0.24 - p * 0.14 - buildupPose * 0.1) + Math.sin(time * 0.65 + s) * 0.02;
    arm.shoulder.rotation.y = -s * (0.13 + p * 0.22 + buildupPose * 0.18);

    // Codo: flexionado en guardia -> extendido al golpear, con micro-corrección
    arm.elbow.rotation.x = -1.5 + p * 1.0 + buildupPose * 0.55 - bands.mid * 0.14 * sens + Math.sin(time * 1.05 + s * 2) * 0.04;

    // Muñeca: palma hacia el frente en buildup, nudillos al frente en golpe
    arm.wrist.rotation.x = -0.22 - buildupPose * 0.5 + p * 0.2 + Math.sin(time * 0.9 + s) * 0.03;

    // Dedos: abiertos en tensión (mano en pantalla), cerrados en puño al golpear
    const curl = Math.max(0.1, 1.3 * (1 - buildupPose * 0.8) + p * 0.32);
    arm.fingers.forEach(f => {
      f.pivot.rotation.x = curl + Math.sin(time * 1.3 + f.index * 0.7) * 0.025;
      f.pivot.rotation.z = (f.index - 1.5) * 0.12 * buildupPose + accent * 0.15;
    });
  }

  update({ dt, time, analyzer, state, pixelRatio = 1 }) {
    const { bands, kick, snare, tension } = analyzer;
    const sens = state.params.sensitivity;

    this.punchCooldown = Math.max(0, this.punchCooldown - dt);
    // Golpes sólo en acentos fuertes y fuera del buildup: durante la tensión
    // el titán apoya las palmas en el vidrio en vez de golpear.
    if (analyzer.trig && this.punchCooldown <= 0 && kick > 0.72 && tension < 0.55 && analyzer.energy > 0.35) {
      this.triggerPunch(kick * state.params.punch);
    }

    // Actualizar resortes anatómicos
    const lPunch = this.leftPunch.update(dt);
    const rPunch = this.rightPunch.update(dt);
    const twist = this.torsoTwist.update(dt);
    const nod = this.headNod.update(dt);

    // Envejecer impactos en el vidrio
    this.hits.forEach(h => (h.age += dt));

    // Movimiento del cuerpo: peso, respiración y un avance contenido hacia el vidrio.
    const maxPunch = Math.max(lPunch, rPunch);
    const forwardReach = tension * 2.8 + maxPunch * 1.1;
    this.titanRoot.position.set(
      Math.sin(time * 0.55) * 0.32 + Math.sin(time * 1.3) * 0.06,
      -2.6 + Math.sin(time * 1.6) * 0.12 + bands.sub * 0.32 * sens,
      -5.5 + forwardReach
    );
    this.titanRoot.rotation.y = Math.sin(time * 0.33) * 0.025;

    this.torso.rotation.y = twist * 0.11 + Math.sin(time * 0.7) * 0.06;
    this.torso.rotation.x = 0.04 + tension * 0.1 + maxPunch * 0.08;
    this.torso.rotation.z = Math.sin(time * 0.5) * 0.012 + twist * 0.025;

    // Cabeza y Visor: escanea lento, asiente con el golpe y se inclina en tensión.
    this.headGroup.rotation.x = 0.05 + nod * 0.06 - tension * 0.08;
    this.headGroup.rotation.y = -twist * 0.1 + Math.sin(time * 0.45) * 0.14;
    this.headGroup.rotation.z = Math.sin(time * 0.6) * 0.02;

    // Reactor y Visor laten con las frecuencias
    const coreScale = 0.9 + bands.sub * 0.32 * sens + snare * 0.15;
    this.coreReactor.scale.set(0.85 * coreScale, 1.35 * coreScale, 0.55 * coreScale);
    this.glowMat.color.copy(state.colors[2]).lerp(state.colors[3], Math.min(1, kick * 0.6 + tension * 0.35));

    // Posar ambos brazos
    this.poseArm(this.leftArm, lPunch, tension, time, bands, sens);
    this.poseArm(this.rightArm, rPunch, tension, time, bands, sens);

    // Actualizar Monolitos laterales con las 6 bandas
    const bandArr = [bands.sub, bands.bass, bands.lowMid, bands.mid, bands.highMid, bands.air];
    for (let i = 0; i < this.pillarCount; i++) {
      const side = i % 2 === 0 ? -1 : 1;
      const row = Math.floor(i / 2);
      const bVal = bandArr[row % 6] * sens;

      this.dummy.position.set(
        side * (11.5 + row * 1.15),
        0,
        -2 - row * 2.8
      );
      this.dummy.rotation.set(0, 0, 0);
      this.dummy.scale.set(1, 0.35 + bVal * 1.15, 1);
      this.dummy.updateMatrix();
      this.pillars.setMatrixAt(i, this.dummy.matrix);

      this.tmpCol.copy(state.colors[1]).lerp(state.colors[3], Math.min(1, bVal * 0.85));
      this.pillars.setColorAt(i, this.tmpCol);
    }
    this.pillars.instanceMatrix.needsUpdate = true;
    if (this.pillars.instanceColor) this.pillars.instanceColor.needsUpdate = true;

    // Uniforms del Titán
    const au = this.armorMat.uniforms;
    au.uTime.value = time;
    au.uSub.value = bands.sub * sens;
    au.uKick.value = kick * state.params.punch;
    au.uTension.value = tension;
    au.uC0.value.copy(state.colors[0]);
    au.uC1.value.copy(state.colors[1]);
    au.uC2.value.copy(state.colors[2]);
    au.uC3.value.copy(state.colors[3]);

    // Uniforms del Halo
    const hu = this.haloMat.uniforms;
    hu.uTime.value = time;
    hu.uSub.value = bands.sub * sens;
    hu.uTension.value = tension;
    hu.uC1.value.copy(state.colors[1]);
    hu.uC2.value.copy(state.colors[2]);
    hu.uC3.value.copy(state.colors[3]);

    const h1 = this.hits[0];
    const h2 = this.hits[1];
    const su = this.screenMat.uniforms;
    su.uTime.value = time;
    su.uTension.value = tension;
    su.uKick.value = kick;
    su.uHit1.value.set(h1.x, h1.y, h1.amp, h1.age);
    su.uHit2.value.set(h2.x, h2.y, h2.amp, h2.age);
    su.uC1.value.copy(state.colors[1]);
    su.uC2.value.copy(state.colors[2]);
    su.uC3.value.copy(state.colors[3]);

    const pu = this.shardMat.uniforms;
    pu.uHit1.value.set(h1.x, h1.y, h1.amp, h1.age);
    pu.uHit2.value.set(h2.x, h2.y, h2.amp, h2.age);
    pu.uSize.value = state.params.psize;
    pu.uPixelRatio.value = pixelRatio;
    pu.uC2.value.copy(state.colors[2]);
    pu.uC3.value.copy(state.colors[3]);
  }
}