import * as THREE from 'three';
import { BaseScene } from './BaseScene.js';
import { RELIEF_PALETTES, RELIEF_VARIANTS, reliefConfig, reliefVariantFor } from '../config/relief.js';
import { reliefFallback } from '../models/ReliefFallback.js';
import { silhouetteTexture } from '../models/SilhouetteMask.js';
import {
  reliefVertex, reliefFragment, mistVertex, mistFragment,
  orbitVertex, orbitFragment, dustVertex, dustFragment
} from '../shaders/relief.glsl.js';

const portraitUrl = new URL('../assets/maradona recortado.jpg', import.meta.url).href;
const depthUrl = new URL('../assets/VidGuy_maradona recortado_depth.jpg', import.meta.url).href;
const defaults = reliefConfig();

export function envelope(current, target, dt, attack, release) {
  const tau = target > current ? attack : release;
  return THREE.MathUtils.lerp(current, target, 1 - Math.exp(-dt / tau));
}

// Compensa la curva de FinalShader para que el fondo conserve su tono en pantalla.
function backgroundChannel(linear) {
  const y = THREE.MathUtils.clamp(linear, 0, 1);
  const v = (y < .0031308 ? 12.92*y : 1.055*y**(1/2.4)-.055)**(1/.95);
  const a = 2.2-2.1*v, b = .04-.65*v;
  return (Math.sqrt(b*b+.64*v*a)-b)/(2*a);
}

function releaseGeometry(group) {
  group.traverse(obj => obj.geometry?.dispose());
  group.clear();
}

// Solo la geometría estática: el material original del GLB no interviene en la luz.
async function loadSculpture(url, signal, material) {
  const { GLTFLoader } = await import('three/addons/loaders/GLTFLoader.js');
  const response = await fetch(url, { signal });
  if (!response.ok) throw new Error('GLB no disponible');
  const gltf = await new GLTFLoader().parseAsync(await response.arrayBuffer(), '');
  const group = new THREE.Group();
  const resources = new Set();
  gltf.scene.updateMatrixWorld(true);
  gltf.scene.traverse(obj => {
    if (obj.isMesh && obj.geometry.attributes.position) {
      const geo = obj.geometry.clone().applyMatrix4(obj.matrixWorld);
      if (!geo.attributes.normal) geo.computeVertexNormals();
      group.add(new THREE.Mesh(geo, material));
    }
  });
  for (const scene of gltf.scenes) scene.traverse(obj => {
    if (obj.geometry) resources.add(obj.geometry);
    if (!obj.material) return;
    for (const mat of [].concat(obj.material)) {
      resources.add(mat);
      for (const value of Object.values(mat)) if (value?.isTexture) resources.add(value);
    }
  });
  for (const resource of resources) {
    resource.image?.close?.();
    resource.dispose();
  }
  const box = new THREE.Box3().setFromObject(group);
  const size = box.getSize(new THREE.Vector3());
  const scale = Math.min(2 / size.x, 2.6 / size.y, 1.9 / size.z);
  if (!Number.isFinite(scale) || box.isEmpty()) {
    releaseGeometry(group);
    throw new Error('GLB sin superficie');
  }
  const center = box.getCenter(new THREE.Vector3());
  for (const mesh of group.children) {
    mesh.geometry.translate(-center.x,-center.y,-center.z).scale(scale,scale,scale);
  }
  return group;
}

export class MaradonaRelief extends BaseScene {
  constructor() {
    super('MaradonaRelief');
    // AutoDirector consulta estas variantes para elegir el acabado de la escena.
    this.paletteVariants = RELIEF_VARIANTS;
    this.cameraMotion = 0;
    this.rgbSplit = 0;
    this.strobe = 0;
    this.bloomPulse = 0;
    this.low = this.mid = this.high = this.energy = this.drop = this.push = 0;
    this.palette = '';
    this.loading = null;
    this.imageUrl = this.depthUrl = this.modelUrl = null;
    this.model = null;
    this.maps = [];
  }

  init() {
    this.fallback = reliefFallback();
    this.u = {
      depthMap: { value: this.fallback }, portrait: { value: this.fallback },
      alphaMaskTex: { value: this.fallback }, figureSize: { value: new THREE.Vector2(2,2.6) },
      portraitTexel: { value: new THREE.Vector2(1/300,1/390) },
      detailBump: { value: 0 }, haloY: { value: .19 },
      photo: { value: 0 }, texel: { value: new THREE.Vector2(1/300,1/390) },
      lightDir: { value: new THREE.Vector3() }, displacement: { value: 0 },
      stoneDark: { value: new THREE.Color() }, stoneLight: { value: new THREE.Color() },
      background: { value: new THREE.Color() }, rimColor: { value: new THREE.Color() },
      rim: { value: 0 }, gold: { value: 0 }, glint: { value: 0 },
      accent: { value: new THREE.Color() }, aura: { value: new THREE.Color() },
      clockTime: { value: 0 }, aspect: { value: 1 }, framing: { value: 1 },
      atmosphere: { value: 0 }, pulse: { value: 0 }, power: { value: 1 },
      halo: { value: 0 }, particles: { value: 0 }, scan: { value: 0 },
      breath: { value: 1 }, sizePx: { value: 1 },
      scanPhase: { value: 0 }, mistTime: { value: 0 },
      flow: { value: 0 }, swirl: { value: 0 }, burst: { value: 0 }
    };
    const options = { uniforms: this.u, vertexShader: reliefVertex, fragmentShader: reliefFragment };
    this.surface = new THREE.Mesh(new THREE.PlaneGeometry(2, 2.6, 256, 256),
      new THREE.ShaderMaterial({ ...options, transparent: true, depthWrite: true }));
    this.solid = new THREE.ShaderMaterial({ ...options, defines: { SOLID: 1 } });
    this.backdrop = new THREE.Mesh(new THREE.PlaneGeometry(2,2), new THREE.ShaderMaterial({
      uniforms: { background: this.u.background }, depthWrite: false,
      vertexShader: `void main(){gl_Position=vec4(position.xy,.999,1.);}`,
      fragmentShader: `uniform vec3 background; void main(){gl_FragColor=vec4(background,1.);}`
    }));
    this.backdrop.frustumCulled = false;
    this.backdrop.renderOrder = -1;
    this.group.add(this.backdrop, this.surface);
    this.buildAtmosphere();
    this.resize(1);
  }

  buildAtmosphere() {
    const layer = {
      uniforms: this.u, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false
    };
    // La bruma y los arcos quedan debajo del alpha del cuello. El polvo pasa
    // después, con depthTest para distinguir el primer plano del fondo.
    this.mist = new THREE.Mesh(new THREE.PlaneGeometry(2,2), new THREE.ShaderMaterial({
      ...layer, vertexShader: mistVertex, fragmentShader: mistFragment
    }));
    this.mist.frustumCulled = false;
    this.mist.renderOrder = -3;
    this.group.add(this.mist);
    this.rings = [];
    for (let i=0; i<3; i++) {
      const ring = new THREE.Mesh(new THREE.RingGeometry(.86,1.14,192), new THREE.ShaderMaterial({
        ...layer, uniforms: { ...this.u, indexRing: { value: i } },
        vertexShader: orbitVertex, fragmentShader: orbitFragment
      }));
      ring.renderOrder = -2;
      ring.position.set(0,.19,-1.65);
      ring.rotation.x = [.075,-.19,.22][i];
      ring.rotation.y = [-.07,.16,.12][i];
      ring.scale.setScalar([1.86,2.08,2.41][i]);
      this.rings.push(ring);
      this.group.add(ring);
    }
    const seeds = new Float32Array(1280*3);
    let seed = 1986;
    for (let i=0; i<seeds.length; i++) {
      seed = (Math.imul(1664525,seed)+1013904223)>>>0;
      seeds[i] = seed/4294967296;
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position',new THREE.BufferAttribute(seeds,3));
    this.dust = new THREE.Points(geometry,new THREE.ShaderMaterial({
      ...layer, vertexShader: dustVertex, fragmentShader: dustFragment
    }));
    this.dust.frustumCulled = false;
    this.dust.renderOrder = 1;
    this.group.add(this.dust);
  }

  resize(aspect) {
    this.aspect = aspect;
    this.u.aspect.value = aspect;
    this.distance = Math.max(2.92, 1.19 * this.u.figureSize.value.x / aspect);
  }

  clearSources() {
    this.loading?.abort();
    if (this.model) {
      this.group.remove(this.model);
      releaseGeometry(this.model);
      this.model = null;
    }
    for (const texture of this.maps) texture.dispose();
    this.maps.length = 0;
    this.surface.visible = true;
    this.u.alphaMaskTex.value = this.u.depthMap.value = this.u.portrait.value = this.fallback;
    this.u.figureSize.value.set(2,2.6);
    this.resize(this.aspect);
    this.u.photo.value = 0;
    this.u.texel.value.set(1/300,1/390);
  }

  async setSources({ imageUrl, depthUrl: depth, modelUrl }) {
    this.clearSources();
    this.imageUrl = imageUrl;
    this.depthUrl = depth;
    this.modelUrl = modelUrl;
    this.loading = new AbortController();
    const { signal } = this.loading;
    if (modelUrl) {
      try {
        const model = await loadSculpture(modelUrl, signal, this.solid);
        if (signal.aborted) return releaseGeometry(model);
        this.model = model;
        this.surface.visible = false;
        this.group.add(model);
        return;
      } catch {
        if (signal.aborted) return;
        // Si falla el GLB se intenta igualmente el retrato.
      }
    }
    if (!imageUrl || !depth) return;
    const loader = new THREE.TextureLoader();
    const results = await Promise.allSettled([
      loader.loadAsync(imageUrl === defaults.imageUrl ? portraitUrl : imageUrl),
      loader.loadAsync(depth === defaults.depthUrl ? depthUrl : depth)
    ]);
    if (signal.aborted || results.some(r => r.status !== 'fulfilled')) {
      for (const r of results) r.value?.dispose();
      return;
    }
    const portrait = results[0].value, map = results[1].value;
    let mask;
    try {
      mask = silhouetteTexture(portrait.image);
    } catch (error) {
      portrait.dispose();
      map.dispose();
      console.warn('No se pudo recortar el retrato', error);
      return;
    }
    const { naturalWidth: w, naturalHeight: h } = portrait.image;
    map.generateMipmaps = false;
    map.minFilter = map.magFilter = THREE.LinearFilter;
    this.maps.push(portrait, map, mask);
    this.u.alphaMaskTex.value = mask;
    this.u.figureSize.value.set(2.6*w/h, 2.6);
    this.u.portraitTexel.value.set(1/w, 1/h);
    this.resize(this.aspect);
    this.u.depthMap.value = map;
    this.u.portrait.value = portrait;
    this.u.texel.value.set(1/map.image.naturalWidth, 1/map.image.naturalHeight);
    this.u.photo.value = 1;
  }

  // Envolventes musicales compartidas por la vista previa y la salida.
  track(dt, state, analyzer) {
    const b = analyzer.bands, p = state.params;
    this.low = envelope(this.low, Math.min(1, Math.max(b.bass,b.sub)*p.sensitivity + analyzer.kick*p.punch*.7), dt,.075,.46);
    this.mid = envelope(this.mid, Math.min(1, Math.max(b.mid,b.lowMid||0)*p.sensitivity), dt,.12,.66);
    this.high = envelope(this.high, Math.min(1, Math.max(b.air,b.highMid,analyzer.hat)*p.sensitivity), dt,.05,.34);
    this.energy = envelope(this.energy, analyzer.energy, dt,.14,.77);
    const peak = Math.max(THREE.MathUtils.smoothstep(this.energy,.49,.88),
      analyzer.trig && analyzer.energy>.42 ? analyzer.kick : 0);
    this.drop = envelope(this.drop,peak,dt,.16,1.62);
    this.push = envelope(this.push,Math.max(this.drop,analyzer.tension ?? 0),dt,.7,2.0);
  }

  advanceLight(dt, state, analyzer) {
    this.track(dt, state, analyzer);
    // La luz, los anillos, el barrido, la bruma y el polvo aceleran con graves,
    // medios, agudos y caídas; en calma conservan su deriva lenta original.
    state.reliefAngle += dt*state.relief.lightSpeed*(.096+.44*this.mid+.3*this.low+.18*this.high+.26*this.drop);
    state.reliefOrbit += dt*(.052+.34*this.low+.25*this.high+.22*this.mid+.3*this.drop);
    state.reliefScan = (state.reliefScan||0) + dt*(.076+.62*this.low+.5*this.mid+.36*this.high+.34*this.drop);
    state.reliefMist = (state.reliefMist||0) + dt*(.028+.22*this.low+.16*this.mid+.12*this.high+.16*this.drop);
    state.reliefFlow = (state.reliefFlow||0) + dt*(1+.95*this.low+.72*this.mid+.5*this.high+.85*this.drop);
  }

  update({ dt, state, analyzer, aspect = 1, pixelRatio = 1, time = 0 }) {
    const config = state.relief;
    if (aspect !== this.aspect) this.resize(aspect);
    if (config.imageUrl !== this.imageUrl || config.depthUrl !== this.depthUrl || config.modelUrl !== this.modelUrl) {
      this.setSources(config);
    }
    if (state.isOutput) this.track(dt, state, analyzer);
    const u = this.u;
    const variant = config.palette === 'auto' ? reliefVariantFor(state.paletteKey) : config.palette;
    if (variant !== this.palette) {
      this.palette = variant;
      const colors = RELIEF_PALETTES[variant];
      u.background.value.set(colors[0]);
      const bg=u.background.value;
      bg.setRGB(backgroundChannel(bg.r),backgroundChannel(bg.g),backgroundChannel(bg.b));
      u.stoneDark.value.set(colors[1]);
      u.stoneLight.value.set(colors[2]);
      u.rimColor.value.set(colors[3]);
      if (variant === 'noche-celeste') {
        u.accent.value.set(0x7fd6f5);
        u.aura.value.set(0x195879);
      } else if (variant === 'oro-azteca') {
        u.accent.value.set(0xe6b05a);
        u.aura.value.set(0x734329);
      } else {
        u.accent.value.set(0xf4efe6);
        u.aura.value.set(0x5e5c57);
      }
    }
    const p = state.params;
    const orbit = state.reliefOrbit;
    const boost = config.energyBoost;
    u.clockTime.value = time;
    u.pulse.value = this.low;
    u.burst.value = THREE.MathUtils.clamp(.7*this.drop+.35*this.low*this.high+.15*this.high,0,1.25);
    u.swirl.value = THREE.MathUtils.clamp(.1+.75*this.high+.55*this.low+.42*this.mid+.65*this.drop,.08,1.8);
    u.scanPhase.value = state.reliefScan||0;
    u.mistTime.value = state.reliefMist||0;
    u.flow.value = state.reliefFlow||0;
    u.power.value = .48+.52*boost+.14*this.drop*boost;
    u.scan.value = config.scanWaveIntensity*(.46+.7*this.low+.9*this.drop+.28*this.high);
    u.atmosphere.value = config.atmosphere;
    u.halo.value = config.haloIntensity;
    u.particles.value = config.particleIntensity;
    u.sizePx.value = pixelRatio*p.psize;
    this.mist.visible = config.atmosphere>0;
    this.dust.visible = config.particleIntensity>0;
    const ringPulse = 1+.028*this.low+.062*this.drop+.016*this.high*this.low;
    this.rings[0].scale.setScalar(1.86*ringPulse);
    this.rings[1].scale.setScalar(2.08*(1+.022*this.low+.045*this.drop));
    this.rings[2].scale.setScalar(2.41*(1+.018*this.low+.04*this.drop));
    this.rings[0].rotation.z = orbit;
    this.rings[1].rotation.z = -.78*orbit+1.26;
    this.rings[2].rotation.z = .53*orbit-.62;
    for (let i=0;i<3;i++) this.rings[i].visible = config.haloIntensity>0;
    const x = Math.cos(state.reliefAngle), y = Math.sin(state.reliefAngle);
    u.lightDir.value.set(x,y,.235).normalize();
    u.displacement.value = u.photo.value ? .65*Math.tanh(config.displacement/.65) : config.displacement;
    u.detailBump.value = config.detailBump;
    u.rim.value = config.rimIntensity*(.9+.26*this.low+.14*this.high);
    u.gold.value = config.kintsugiIntensity*this.drop*1.21;
    u.glint.value = .34*this.high+.22*this.drop*this.high;
    this.bloomPulse = .075*this.low+.035*this.drop;
    const distance=this.distance*(1-.046*this.push);
    u.framing.value = distance/2.92;
    this.camBase.set(
      (.17+.24*this.mid+.12*this.low)*Math.sin(orbit*1.85),
      (.07+.15*this.high+.09*this.low)*Math.sin(orbit*1.27),
      distance
    );
    const scale = 1+.032*this.low;
    u.breath.value = scale;
    u.haloY.value = u.photo.value ? (config.haloOffsetY-.5)*u.figureSize.value.y*scale : .19;
    if (u.photo.value) {
      for (const ring of this.rings) ring.scale.multiplyScalar(.35*scale);
    }
    (this.model || this.surface).scale.setScalar(scale);
  }

  dispose() {
    if (!this.fallback) return;
    this.clearSources();
    this.fallback.dispose();
    this.solid.dispose();
    super.dispose();
    this.group.clear();
    this.rings = this.dust = this.mist = null;
    this.u = this.surface = this.solid = this.backdrop = this.loading = null;
    this.fallback = this.imageUrl = this.depthUrl = this.modelUrl = null;
    this.palette = '';
    this._inited = false;
  }
}
