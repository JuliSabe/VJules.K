import * as THREE from 'three';
import { BaseScene } from './BaseScene.js';
import { Spring } from '../audio/Physics.js';
import { GLSL_NOISE_3D } from '../shaders/common.glsl.js';
import { buildArm, buildCarapace, buildHelmet } from '../models/Titan3D.js';

const GLASS_Z = 6.8;

// El polvo y las esquirlas se distribuyen igual en control y proyector.
function particleRandom() {
  let seed = 803;
  return () => {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}

export class AnymaTitanGPU extends BaseScene {
  constructor() {
    super('Anyma Titan GPU');
    this.camBase.set(0, -0.95, 12.6);
    this.camLook.set(0, 0.42, -4);

    // Resortes físicos independientes para coreografía natural con peso
    this.torsoTwist = new Spring(90, 10);
    this.headNod = new Spring(120, 11);
    this.contact = new THREE.Vector3();

    this.nextHand = 0; // 0 = izquierda, 1 = derecha
    this.punchPhase = Infinity;
    this.lastBeat = null;
    this.punchReach = 0;

    // Registro de los últimos 2 impactos sobre el vidrio (x, y, fuerza, tiempo desde impacto)
    this.hits = [
      { x: -2.4, y: 1.2, amp: 0, age: 10 },
      { x: 2.4, y: 1.2, amp: 0, age: 10 }
    ];
    this.pendingHit = null;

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
        attribute float finish;
        varying float vFinish;
        varying vec3 vNormal, vViewDir, vLocalPos;
        varying float vHeight;
        void main() {
          vFinish = finish;
          vLocalPos = position;
          vec4 worldPos = modelMatrix * vec4(position, 1.0);
          vHeight = worldPos.y;
          vec4 mv = viewMatrix * worldPos;
          vNormal = normalize(normalMatrix * normal);
          vViewDir = normalize(-mv.xyz);
          gl_Position = projectionMatrix * mv;
        }
      `,
      fragmentShader: /* glsl */ `
        uniform float uTime, uSub, uKick, uTension;
        uniform vec3 uC0, uC1, uC2, uC3;
        varying float vFinish;
        varying vec3 vNormal, vViewDir, vLocalPos;
        varying float vHeight;

        void main() {
          vec3 N = normalize(vNormal);
          vec3 V = normalize(vViewDir);
          vec3 R = reflect(-V, N);

          float pulse = min(1.6, uSub*0.35 + uKick*0.65 + uTension*0.5);
          if (vFinish > 1.5) {
            gl_FragColor = vec4(mix(uC2,uC3,0.12+pulse*0.14)*(1.25+pulse*0.63),1.);
            return;
          }
          // Reflejos de dos paneles laterales y una luz cenital sobre metal satinado.
          float f = vFinish;
          float fresnel = pow(1.0-clamp(dot(N,V),0.,1.),3.);
          vec3 L = normalize(vec3(-0.65,0.85,0.52));
          float key = max(dot(N,L),0.);
          float strip = smoothstep(0.83,0.97,abs(R.x)) * smoothstep(-0.6,0.2,R.y+0.4);
          float softbox = smoothstep(0.79,0.98,R.y) + pow(max(0.,dot(R,L)),32.);
          float grain = fract(sin(dot(floor(vLocalPos*vec3(34.,310.,34.)),vec3(12.1,7.8,55.3)))*4375.5);
          vec3 alloy = mix(vec3(0.15,0.18,0.23),uC1,0.48);
          vec3 metal = alloy*(0.15+f*f)*(0.12+key*1.23+0.12*grain);
          metal += mix(uC3,vec3(1.),0.32)*softbox*(0.06+0.49*f);
          metal += mix(uC2,uC3,0.44)*(strip*0.53+fresnel*0.48)*(0.23+f*0.64);
          metal += uC2*(0.11+pulse*0.13)*max(0.,dot(N,normalize(vec3(1.,-0.35,-0.7))));
          metal += uC0*0.3;
          metal *= 0.14+0.86*smoothstep(-8.,-1.,vHeight);
          gl_FragColor = vec4(metal,1.);
        }
      `
    });
  }

  buildChamber(random) {
    // Bruma lejana y haces de luz en el fondo; el polvo se mueve en profundidad.
    const uniforms = this.armorMat.uniforms;
    const haze = new THREE.Mesh(new THREE.PlaneGeometry(116, 68), new THREE.ShaderMaterial({
      uniforms, depthWrite: false,
      vertexShader: `varying vec2 p;
        void main(){ p = position.xy; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
      fragmentShader: /* glsl */ `
        varying vec2 p;
        uniform vec3 uC0,uC1,uC2;
        uniform float uTime,uTension;
        ${GLSL_NOISE_3D}
        void main(){
          vec3 q = vec3(p*.085, uTime*.025);
          float fog = .5+.28*snoise3(q)+.13*snoise3(q*2.3);
          float x = abs(p.x)/(38.-p.y);
          float shaft = pow(max(0.,cos(x*18.-.75)),5.)*.24 + pow(max(0.,cos(x*53.)),14.)*.16;
          float light = exp(-length(p-vec2(0.,6.))*.055);
          vec3 tint = mix(uC1,uC2,.18);
          vec3 col = tint*fog*(.3+shaft+light*.5)*(.48+uTension*.22);
          gl_FragColor = vec4(col+uC0*.5,1.);
        }`
    }));
    haze.position.z = -36;
    this.group.add(haze);

    const dustGeo = new THREE.BufferGeometry();
    const seeds = new Float32Array(2400 * 3);
    for (let i = 0; i < seeds.length; i++) seeds[i] = random();
    dustGeo.setAttribute('position', new THREE.BufferAttribute(seeds, 3));
    const dust = new THREE.Points(dustGeo, new THREE.ShaderMaterial({
      uniforms, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      vertexShader: /* glsl */ `
        uniform float uTime, uSub;
        varying float vLight;
        void main(){
          vec3 p = position * vec3(49.,26.,29.) - vec3(24.5,13.,21.);
          p.y = mod(p.y+uTime*(.2+.23*position.x),26.)-13.;
          p.x += sin(p.z+uTime*.18)*.85;
          vec4 mv = modelViewMatrix*vec4(p,1.);
          vLight = (.24+.22*sin(p.x*4.+uTime))*(1.+.23*uSub);
          gl_PointSize = clamp(44./max(-mv.z,1.),1.,8.);
          gl_Position = projectionMatrix*mv;
        }`,
      fragmentShader: /* glsl */ `
        uniform vec3 uC2,uC3;
        varying float vLight;
        void main(){
          float a = 1.-smoothstep(.02,.5,length(gl_PointCoord-.5));
          gl_FragColor = vec4(mix(uC2,uC3,.64),a*vLight);
        }`
    }));
    dust.frustumCulled = false;
    this.group.add(dust);
  }

  init() {
    const random = particleRandom();
    this.armorMat = this.createTitanMaterial();
    this.buildChamber(random);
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
          float d = abs(r - 0.36 - min(uSub,1.5)*0.004);
          float rim = exp(-d*160.);
          float arcs = smoothstep(0.02,0.06,abs(sin(a*5.+uTime*0.18)));
          float ticks = smoothstep(0.75,0.86,cos(a*144.-uTime*0.45));
          float dial = arcs*exp(-abs(r-.39)*410.) + ticks*exp(-abs(r-.41)*130.);
          float rays = 0.6+0.16*sin(a*37.+uTime*.4)+0.23*sin(a*18.-uTime*.32);
          vec3 plasma = mix(uC2,uC3,0.42+sin(a*3.+uTime*.3)*.28);
          vec3 col = plasma*(rim*1.9+dial*.62+exp(-d*16.)*rays*(.36+uTension*.45));
          col += uC1*exp(-d*5.)*.45;
          gl_FragColor = vec4(col,1.-smoothstep(.74,1.,r));
        }
      `
    });
    const halo = new THREE.Mesh(new THREE.PlaneGeometry(40, 40), this.haloMat);
    halo.position.set(0, 3.6, -16);

    // 2. Rig Jerárquico del Titán Humanoide
    this.titanRoot = new THREE.Group();
    this.titanRoot.position.set(0, -2.6, -5.5);

    this.torso = new THREE.Group();
    this.titanRoot.add(this.torso);

    buildCarapace(this.torso, this.armorMat);
    this.coreReactor = new THREE.Mesh(new THREE.IcosahedronGeometry(0.34, 2), this.glowMat);
    this.coreReactor.position.set(0, 2.03, 2.48);
    this.torso.add(this.coreReactor);

    this.headGroup = new THREE.Group();
    this.headGroup.position.set(0, 4.38, 0.45);
    this.torso.add(this.headGroup);
    buildHelmet(this.headGroup, this.armorMat);

    // Brazos izquierdo y derecho
    this.leftArm = buildArm(-1, this.armorMat);
    this.rightArm = buildArm(1, this.armorMat);
    this.torso.add(this.leftArm.shoulder, this.rightArm.shoulder);

    // 3. Monolitos arquitectónicos laterales (24 columnas EQ)
    const pillarGeo = new THREE.BoxGeometry(0.08, 24, 0.08);
    this.pillarMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.13,
      depthWrite: false,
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
          float wobble = sin(r*23.+ang*5.)*.011+sin(47.*r+ang*17.)*.008;

          // Rayos radiales irregulares desde el nudillo
          float sector = floor((ang + 3.14159) * 3.8);
          float jitter = hash12(vec2(sector, floor(center.x * 10.0))) * 0.45;
          float spoke = abs(fract((ang + jitter + wobble) * 3.8) - 0.5) * 2.0;
          float radialLine = (1.-smoothstep(.005,.052,spoke))*exp(-r*1.08);

          // Anillos concéntricos fracturados
          float ringCoord = r * 2.6 + sin(ang * 7.0 + sector) * 0.25 + wobble*3.;
          float ringLine = (1.-smoothstep(.01,.049,abs(fract(ringCoord)-.5)))*exp(-r*1.33);

          // Onda de choque expansiva en el instante del golpe
          float waveR = age * 10.0;
          float shockwave = exp(-pow(abs(r-waveR)*6.,2.)) * exp(-age * 4.2) * 0.65;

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
    screenPlane.position.set(0, 1.2, GLASS_Z);

    // 5. 12.000 esquirlas finas de vidrio: polvo del impacto, no fuegos artificiales.
    const SHARDS = 12000;
    const pos = new Float32Array(SHARDS * 3);
    const seed = new Float32Array(SHARDS * 3);
    for (let i = 0; i < SHARDS; i++) {
      const a = random() * Math.PI * 2;
      const spd = 0.12 + Math.pow(random(), 0.8) * 0.7;
      pos[i * 3] = Math.cos(a) * spd;
      pos[i * 3 + 1] = Math.sin(a) * spd;
      pos[i * 3 + 2] = (random() - 0.45) * 0.9;

      seed[i * 3] = random(); // tamaño / masa
      seed[i * 3 + 1] = random(); // mezcla de color
      seed[i * 3 + 2] = i % 2; // pertenece a impacto 1 o impacto 2
    }

    const shardGeo = new THREE.BufferGeometry();
    shardGeo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    shardGeo.setAttribute('aSeed', new THREE.BufferAttribute(seed, 3));

    this.shardMat = new THREE.ShaderMaterial({
      uniforms: {
        uHit1: this.screenMat.uniforms.uHit1,
        uHit2: this.screenMat.uniforms.uHit2,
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
          vec3 origin = vec3(hit.xy, ${GLASS_Z});
          vec3 vel = position * (3.0 + amp * 3.5) * (0.35 + aSeed.x * 0.65);
          vec3 p = origin + vel * age + vec3(0.0, -2.4 * age * age, 0.0);

          vec4 mv = modelViewMatrix * vec4(p, 1.0);
          float life = clamp(1.0 - age / 0.95, 0.0, 1.0) * step(0.01, amp);

          float rawSize = (34.0 * aSeed.x + 14.0) * uSize * uPixelRatio * life / max(-mv.z, 1.0);
          gl_PointSize = clamp(rawSize*.46, 0.0, 6.0);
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
    this.punchPhase = 0;
    this.punchReach = Math.min(0.41, 0.32 + strength * 0.06);
    this.torsoTwist.impulse(isLeft ? 3.2 : -3.2);
    this.headNod.impulse(2.4);

    this.pendingHit = { isLeft, strength };
  }

  registerContact(analyzer) {
    const hit = this.pendingHit;
    if (!hit) return;
    // En el mismo cuadro del acento, con la pose ya resuelta.
    const arm = hit.isLeft ? this.leftArm : this.rightArm;
    const p = arm.wrist.localToWorld(this.contact.set(0, -1.82, 0));
    const x = this.camBase.x + analyzer.springs.swayX.pos;
    const y = this.camBase.y + analyzer.springs.swayY.pos;
    const ratio = (this.camBase.z - GLASS_Z) / Math.max(1, this.camBase.z - p.z);
    const slot = this.hits[hit.isLeft ? 0 : 1];
    slot.x = x + (p.x - x) * ratio;
    slot.y = y + (p.y - y) * ratio;
    slot.amp = Math.min(1, 0.5 + hit.strength * 0.4);
    slot.age = 0;
    this.pendingHit = null;
  }

  poseArm(arm, punchVal, tensionVal, time, bands, sens) {
    const s = arm.side; // -1 izq, +1 der
    const p = THREE.MathUtils.clamp(punchVal * 2.65, 0, 1);
    const idleWave = Math.sin(time * 1.9 + (s > 0 ? 1.5 : 0)) * 0.075;
    const breath = Math.sin(time * 1.15 + (s > 0 ? 1.1 : 0)) * 0.05;
    const accent = bands.highMid * 0.04 * sens;

    // Durante buildup (tension), levanta las manos y las apoya abiertas contra el vidrio
    const buildupPose = tensionVal * (1 - Math.min(1, p * 2));

    // Hombro: guardia baja -> empuje suave contra el vidrio; respiración y acento
    arm.shoulder.rotation.x = -0.19 - p * 1.21 - buildupPose * 0.83 + idleWave + breath;
    arm.shoulder.rotation.z = s * (0.24 - p * 0.14 - buildupPose * 0.1) + Math.sin(time * 0.65 + s) * 0.02;
    arm.shoulder.rotation.y = -s * (0.22 + p * 0.17 + buildupPose * 0.08);

    // Codo: flexionado en guardia -> extendido al golpear, con micro-corrección
    arm.elbow.rotation.x = -1.24 + p * 0.68 + buildupPose * 0.43 - bands.mid * 0.05 * sens + Math.sin(time * 1.05 + s * 2) * 0.04;

    // Muñeca: palma hacia el frente en buildup, nudillos al frente en golpe
    arm.wrist.rotation.x = 0.19 - buildupPose * 1.23 - p * 0.15 + Math.sin(time * 0.9 + s) * 0.03;
    arm.wrist.rotation.z = -s * 0.28 * (1 - p);

    // Dedos: abiertos en tensión (mano en pantalla), cerrados en puño al golpear
    const curl = 1.82 * (1 - buildupPose * 0.94) + p * 0.21;
    arm.fingers.forEach(f => {
      f.pivot.rotation.x = curl + Math.sin(time * 1.3 + f.index * 0.7) * 0.025;
      f.pivot.rotation.z = (f.index - 1.5) * 0.12 * buildupPose + accent * 0.15;
    });
  }

  update({ dt, time, analyzer, state, pixelRatio = 1 }) {
    const { bands, kick, snare, tension } = analyzer;
    const sens = state.params.sensitivity;

    const clocked = state.bpmSource === 'tap' || state.bpmSource === 'midi' || state.bpmSource === 'project';
    const downbeat = this.lastBeat !== null && state.beatCount !== this.lastBeat && state.beatPhase < 0.35;
    this.lastBeat = state.beatCount;
    this.punchPhase += dt * state.bpm / 60;
    // En AUTO manda el ataque detectado, no la envolvente ya decaída al renderizar.
    const accent = clocked ? downbeat : analyzer.trig;
    if (accent && this.punchPhase > 0.55 && tension < 0.55 && state.params.punch > 0) {
      this.triggerPunch(Math.max(0.6, kick) * state.params.punch);
    }

    // Retraer en medio tiempo y adelantar el otro brazo antes del próximo pulso.
    // Si falta el bombo, la anticipación se disipa sin romper el vidrio.
    const phase = this.punchPhase;
    const reach = this.punchReach * (1 - THREE.MathUtils.smoothstep(phase, 0.05, 0.62));
    const prep = clocked ? state.beatPhase : phase;
    const windup = tension < 0.55 && state.params.punch > 0
      ? 0.32 * THREE.MathUtils.smoothstep(prep, 0.71, 1) * (1 - THREE.MathUtils.smoothstep(prep, 1, 1.3)) : 0;
    const lPunch = this.nextHand === 0 ? windup : reach;
    const rPunch = this.nextHand === 1 ? windup : reach;
    const twist = this.torsoTwist.update(dt);
    const nod = this.headNod.update(dt);

    // Envejecer impactos en el vidrio
    this.hits.forEach(h => (h.age += dt));

    // Movimiento del cuerpo: peso, respiración y un avance contenido hacia el vidrio.
    const maxPunch = Math.max(lPunch, rPunch);
    const forwardReach = Math.min(1.48,tension * 1.2 + maxPunch * 2.7);
    this.camBase.x = Math.sin(time * 0.24) * 1.3;
    this.camBase.z = 12.6 + Math.cos(time * 0.28) * 0.65;
    this.titanRoot.position.set(
      Math.sin(time * 0.55) * 0.32 + Math.sin(time * 1.3) * 0.06,
      -2.6 + Math.sin(time * 1.6) * 0.12 + Math.min(0.37, bands.sub * 0.23 * sens),
      -5.5 + forwardReach
    );
    this.titanRoot.rotation.y = Math.sin(time * 0.33) * 0.025;

    this.torso.rotation.y = twist * 0.11 + Math.sin(time * 0.7) * 0.06;
    this.torso.rotation.x = 0.04 + tension * 0.1 + maxPunch * 0.08;
    this.torso.rotation.z = Math.sin(time * 0.5) * 0.012 + twist * 0.025;

    // Cabeza y Visor: escanea lento, asiente con el golpe y se inclina en tensión.
    this.headGroup.rotation.x = 0.19 + nod * 0.28 - tension * 0.08;
    this.headGroup.rotation.y = -twist * 0.1 + Math.sin(time * 0.45) * 0.14;
    this.headGroup.rotation.z = Math.sin(time * 0.6) * 0.02;

    // Reactor y Visor laten con las frecuencias
    const coreScale = 0.84 + Math.min(0.49, bands.sub * 0.32 * sens + snare * 0.15);
    this.coreReactor.scale.setScalar(coreScale);
    this.glowMat.color.copy(state.colors[2]).lerp(state.colors[3], Math.min(1, kick * 0.6 + tension * 0.35)).multiplyScalar(2.3);

    // Posar ambos brazos
    this.poseArm(this.leftArm, lPunch, tension, time, bands, sens);
    this.poseArm(this.rightArm, rPunch, tension, time, bands, sens);
    this.registerContact(analyzer);

    // Actualizar Monolitos laterales con las 6 bandas
    const bandArr = [bands.sub, bands.bass, bands.lowMid, bands.mid, bands.highMid, bands.air];
    for (let i = 0; i < this.pillarCount; i++) {
      const side = i % 2 === 0 ? -1 : 1;
      const row = Math.floor(i / 2);
      const bVal = bandArr[row % 6] * sens;

      this.dummy.position.set(
        side * (10.8 + row * 0.57),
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
    pu.uSize.value = state.params.psize;
    pu.uPixelRatio.value = pixelRatio;
    pu.uC2.value.copy(state.colors[2]);
    pu.uC3.value.copy(state.colors[3]);
  }
}
