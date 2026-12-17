import * as THREE from 'three';
import { BaseScene } from './BaseScene.js';
import { Spring } from '../audio/Physics.js';
import { armorRing, fangCrown, mouthGeometry } from '../models/SandWorm3D.js';
import {
  spiceUniforms, desertSky, duneVertex, duneFragment, wormVertex, wormSkin, ivory, spiceEye
} from '../shaders/spice.glsl.js';

const FORWARD = new THREE.Vector3(0, 0, 1);
const SPICE_BLUE = new THREE.Color(0x148cff);
const RINGS = 32;

export class DuneWormGPU extends BaseScene {
  constructor() {
    super('Dune Worm GPU');
    this.camBase.set(0, 5, 26);
    this.camLook.set(0, 9, 0);
    this.lunge = new Spring(64, 11);
    this.cooldown = 0;
    this.dummy = new THREE.Object3D();
    this.tangent = new THREE.Vector3();
    this.axis = new THREE.Vector3();
    this.path = new THREE.CubicBezierCurve3();
    this.crowns = [];
    this.u = {
      clockTime: { value: 0 }, bass: { value: 0 }, hit: { value: 0 },
      air: { value: 0 }, vision: { value: 0 },
      beat: { value: 0 }, pointScale: { value: 1 },
      night: { value: new THREE.Color() }, ochre: { value: new THREE.Color() },
      gold: { value: new THREE.Color() }, azure: { value: new THREE.Color() },
      breach: { value: new THREE.Vector3() }
    };
  }

  shader(vertexShader, fragmentShader, options = {}) {
    return new THREE.ShaderMaterial({ uniforms: this.u, vertexShader, fragmentShader, ...options });
  }

  init() {
    const sky = new THREE.Mesh(new THREE.PlaneGeometry(970, 580), this.shader(/* glsl */ `
      varying vec3 world;
      void main(){
        world=(modelMatrix*vec4(position,1.)).xyz;
        gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);
      }`, desertSky, { depthWrite: false }));
    sky.position.set(0, 65, -195);
    sky.renderOrder = -1;
    const dunes = new THREE.PlaneGeometry(320, 200, 260, 200);
    dunes.rotateX(-Math.PI / 2);
    dunes.translate(0, 0, -64);
    const terrain = new THREE.Mesh(dunes, this.shader(duneVertex, duneFragment));
    this.group.add(sky, terrain);

    this.body = new THREE.InstancedMesh(armorRing(), this.shader(wormVertex, wormSkin), RINGS);
    this.body.frustumCulled = false;
    this.body.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.head = new THREE.Group();
    this.head.add(new THREE.Mesh(mouthGeometry(), this.shader(wormVertex, wormSkin)));
    const enamel = this.shader(wormVertex, ivory, { side: THREE.DoubleSide });
    for (let row = 0; row < 7; row++) {
      const crown = new THREE.Mesh(fangCrown(row), enamel);
      this.crowns.push(crown);
      this.head.add(crown);
    }
    const eye = new THREE.Mesh(new THREE.CircleGeometry(1.94, 96), this.shader(wormVertex, spiceEye));
    eye.position.z = -2.07;
    this.head.add(eye);
    this.group.add(this.body, this.head);
    this.buildSpice();
  }

  buildSpice() {
    // Una distribución reproducible para que los granos no cambien de ventana.
    const count = 22600;
    const seed = new Float32Array(count * 3);
    let n = 1973;
    for (let i = 0; i < seed.length; i++) {
      n = (Math.imul(1664525, n) + 1013904223) >>> 0;
      seed[i] = n / 4294967296;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(seed, 3));
    const mat = this.shader(/* glsl */ `
      ${spiceUniforms}
      uniform float pointScale;
      uniform vec3 breach;
      varying float alpha, hue, mist;
      void main(){
        vec3 s=position, p;
        float size=1.;
        hue=s.z;
        mist=0.;
        if(gl_VertexID<5200){
          // Estrellas por encima del polvo, ocultas tras el disco del eclipse.
          p=vec3((s.x-.5)*380.,s.y*141.+12.,-165.);
          vec3 ray=p-cameraPosition;
          float r=length(ray.xy/-ray.z-vec2(-.43,.295));
          alpha=smoothstep(.16,.2,r)*smoothstep(12.,76.,p.y)*(.31+.19*sin(s.z*75.+clockTime));
          size=(.7+1.65*s.z)*(1.+air*.5);
        } else if(gl_VertexID<15000){
          float life=fract(s.x+clockTime*(.13+.09*s.y));
          float a=s.z*tau+life*.83;
          float r=3.9+life*(5.+s.y*9.);
          float h=life*(1.-life)*(9.+s.y*16.+bass*5.);
          p=breach+vec3(cos(a)*r,h-.3,sin(a)*r);
          alpha=sin(life*3.14159)*(.34+.32*hit);
          size=1.+s.y*2.;
        } else if(gl_VertexID<22000){
          p=vec3(mod(s.x*96.+clockTime*(1.6+s.z),96.)-48.,s.y*s.y*18.,s.z*72.-50.);
          p.y+=sin(p.x*.27+clockTime*.45+p.z)*1.6;
          p.z+=cos(p.x*.25+s.y*27.+clockTime*.32);
          alpha=(.14+.17*air+.16*vision)*(.7+.3*sin(p.x+clockTime));
          size=clamp(53./max(1.,length(cameraPosition-p)),.7,8.);
        } else {
          // Nube baja de arena suspendida en el contraluz del eclipse.
          float life=fract(s.x+clockTime*(.075+.045*s.y));
          float a=tau*s.z+life*.67;
          p=breach+vec3(cos(a)*(4.+life*11.)+life*3.,life*(3.+s.y*5.),sin(a)*6.);
          size=(45.+62.*life)*34./max(length(cameraPosition-p),1.);
          alpha=.034*sin(life*3.14159)*(1.+.5*vision);
          mist=1.;
        }
        gl_PointSize=mist>.5 ? min(134.,size*sqrt(pointScale)) : clamp(size*pointScale,1.,11.);
        gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
      }`, /* glsl */ `
      ${spiceUniforms}
      varying float alpha, hue, mist;
      void main(){
        float f=1.-smoothstep(.02,.5,length(gl_PointCoord-.5));
        vec3 color=mix(gold,azure,smoothstep(.66,.94,hue));
        gl_FragColor=vec4(mix(color,mix(ochre,gold,.38),mist),alpha*f);
      }`, { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending });
    const dust = new THREE.Points(geo, mat);
    dust.frustumCulled = false;
    this.group.add(dust);
  }

  poseWorm(time, surge, vision) {
    const { v0, v1, v2, v3 } = this.path;
    const sway = Math.sin(time * 0.29);
    const x = 2.1 + 3.5 * sway;
    const y = 11.2 + Math.sin(time * 0.44) * 1.35 + vision * 1.3;
    const z = 0.6 + Math.cos(time * 0.32) * 2.3 + surge * 4.5;
    this.head.position.set(x, y, z);
    // La mandíbula sigue al espectador, la nuca continúa por la misma tangente.
    this.axis.copy(this.camBase).sub(this.head.position).normalize();
    this.axis.x -= 0.16 + 0.11 * Math.sin(time * 0.43);
    this.axis.y += 0.09 * Math.cos(time * 0.37);
    this.axis.normalize();
    this.head.quaternion.setFromUnitVectors(FORWARD, this.axis);
    this.head.rotateZ(time * 0.046 + Math.sin(time * 0.31) * 0.18);
    const gape = 1 + this.u.bass.value * 0.046 + vision * 0.065;
    this.head.scale.set(gape, gape, 1);
    for (const [i, crown] of this.crowns.entries()) {
      crown.rotation.z = Math.sin(time * 0.83 + i * 0.6) * 0.043 + (i % 2 ? -1 : 1) * vision * 0.08;
      crown.position.z = surge * 0.13 * Math.cos(i * 0.5);
    }

    v0.copy(this.head.position).addScaledVector(this.axis, -3.9);
    v1.copy(v0).addScaledVector(this.axis, -11);
    v2.set(23 + sway * 4, 15 + Math.sin(time * 0.4) * 2, -14);
    v3.set(12 + sway * 5, -9, -13);
    this.path.getPoint(0.85, this.u.breach.value);
    this.u.breach.value.y = 0;
    for (let i = 0; i < RINGS; i++) {
      const s = i / (RINGS - 1);
      this.path.getPoint(s, this.dummy.position);
      // Derivada de la Bézier, sin crear vectores temporales en cada anillo.
      this.tangent.copy(v0).multiplyScalar((1-s)**2)
        .addScaledVector(v1, (1-s)*(3*s-1))
        .addScaledVector(v2, s*(3*s-2))
        .addScaledVector(v3, -s*s).normalize();
      this.dummy.quaternion.setFromUnitVectors(FORWARD, this.tangent);
      const r = (4.64 - 0.6 * s) * (1 + 0.036 * Math.sin(s * 19 - time * 2.2));
      this.dummy.scale.set(r, r, 1.55);
      this.dummy.updateMatrix();
      this.body.setMatrixAt(i, this.dummy.matrix);
    }
    this.body.instanceMatrix.needsUpdate = true;
  }

  update({ dt, time, analyzer, state, pixelRatio = 1 }) {
    const { bands, kick, tension } = analyzer;
    const { sensitivity, punch, psize } = state.params;
    const u = this.u;
    const pulse = Math.min(1.4, kick * punch);
    this.cooldown = Math.max(0, this.cooldown - dt * state.bpm / 60);
    if (analyzer.trig && this.cooldown === 0 && pulse > 0.45) {
      this.lunge.impulse(6.5 * pulse);
      this.cooldown = 3.6;
    }
    const surge = THREE.MathUtils.clamp(this.lunge.update(dt), 0, 0.67);
    u.clockTime.value = time;
    u.beat.value = state.beatPhase;
    u.bass.value = Math.min(1.4, bands.sub * sensitivity);
    u.hit.value = pulse;
    u.air.value = Math.min(1.5, bands.air * sensitivity);
    u.pointScale.value = pixelRatio * psize;
    const dream = 0.32 + tension * 0.57 + bands.mid * 0.35 + Math.sin(time * 0.28) * 0.23;
    u.vision.value = THREE.MathUtils.damp(u.vision.value, Math.min(1.25, dream), 3.2, dt);
    u.night.value.copy(state.colors[0]);
    u.ochre.value.copy(state.colors[1]);
    u.gold.value.copy(state.colors[2]);
    u.azure.value.copy(state.colors[3]).lerp(SPICE_BLUE, 0.58);

    // Travelling continuo con una subida suave, independiente del pulso de ataque.
    this.camBase.set(Math.sin(time * 0.17) * 5.2, 4.8 + Math.sin(time * 0.23) * 1.5, 26 + 3.8 * Math.cos(time * 0.21));
    this.camLook.set(Math.sin(time * 0.29) * 2.6, 8.85 + Math.sin(time * 0.44) * 0.74, 0);
    this.poseWorm(time, surge, u.vision.value);
  }
}
