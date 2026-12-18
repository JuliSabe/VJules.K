import { styles } from './styles.js';

// Contrato optativo de BaseScene: init(), update(ctx), dispose(). Las claves
// numéricas de geometría y cámara corresponden a los operadores de Field.js.
export const waveSpec = {
  id: 'wave', scene:2, label:'Wave Matrix', version: 1,
  parameters: {
    seed: { label: 'Semilla', min: 0, max: 4294967295, def: 1986 },
    seconds: { label: 'Segundos por forma', min: 15, max: 120, def: 36 },
    style: { label: 'Estética', options: ['original', ...Object.keys(styles)], def: 'electronica' }
  },
  capabilities: ['morph','camera','particles','palette'],
  cost: { draws: 2, maxParticles: 65536, maxTriangles: 51200 },
  shapes: ['Plano','Túnel','Corona','Hélice','Abanico'],
  cameras: ['Frontal','Cenital','Lateral','Rasante'],
  // Evitar ver el túnel de canto o la corona desde el suelo.
  compatible: [[0,1,2,3],[0,2,3],[0,1,2],[0,1,2,3],[0,1,2]]
};

function catalog(id,scene,label,shapes,cameras,compatible,draws,maxParticles,maxTriangles) {
  return {id,scene,label,shapes,cameras,compatible,version:1,parameters:waveSpec.parameters,
    capabilities:waveSpec.capabilities,cost:{draws,maxParticles,maxTriangles}};
}

export const crystalSpec=catalog('crystal',0,'Core Crystal',
  ['Loto','Esfera','Espiral','Alas','Órbitas'],['Centro','Picado','Derecha','Izquierda'],
  [[0,1,2,3],[0,2,3],[0,1,2,3],[0,1,3],[0,1,2,3]],4,18000,4902);
export const knotSpec=catalog('knot',3,'Torus Knot',
  ['Trébol','Estrella','Trenza','Roseta','Eclipse'],['Centro','Elevada','Diagonal','Perfil'],
  [[0,1,2,3],[0,1,2],[0,1,2,3],[0,2,3],[0,1,2,3]],4,8000,40324);
export const oceanSpec=catalog('ocean',5,'Synth Ocean',
  ['Mar abierto','Canal','Ondas concéntricas','Cordillera','Corrientes'],['Horizonte','Aérea','Babor','Estribor'],
  [[0,1,2,3],[0,1,3],[1,2,3],[0,1,2],[0,1,2,3]],3,25000,72002);
export const generators=[crystalSpec,waveSpec,knotSpec,oceanSpec];
export const byScene=new Map(generators.map(spec=>[spec.scene,spec]));
export const byId=new Map(generators.map(spec=>[spec.id,spec]));
for (const spec of generators) spec.clock=spec.id+'Time';

export function restoreGenerators(state,data,legacy=false) {
  for (const spec of generators) {
    const config=data?.[spec.id];
    state[spec.id]=configuration(config ?? (legacy ? {style:'original'} : undefined),spec);
    const time=data?.[spec.clock];
    state[spec.clock]=Number.isFinite(time) ? Math.min(86400,Math.max(0,time)) : 0;
  }
}

export function generatorState(state,clocks=true) {
  const result={};
  for (const spec of generators) {
    result[spec.id]={...state[spec.id]};
    if (clocks) result[spec.clock]=state[spec.clock];
  }
  return result;
}

export function configuration(data, spec = waveSpec) {
  const out = {};
  for (const [key, p] of Object.entries(spec.parameters)) {
    const v = data?.[key];
    out[key] = p.options ? (p.options.includes(v) ? v : p.def)
      : Number.isFinite(v) ? Math.max(p.min, Math.min(p.max, Math.trunc(v))) : p.def;
  }
  return out;
}

export function randomStream(seed) {
  let n = seed >>> 0;
  return () => {
    n = (Math.imul(n, 1664525) + 1013904223) >>> 0;
    return n / 4294967296;
  };
}

// Sólo se elige un destino al cambiar de etapa. La historia se reconstruye
// desde la semilla si un proyector se conecta tarde o se vuelve atrás.
export class Sequence {
  constructor(spec = waveSpec) {
    this.spec = spec;
    this.pool = [];
    for (let shape=0; shape<spec.shapes.length; shape++) {
      for (const camera of spec.compatible[shape]) this.pool.push({shape,camera});
    }
    if (!this.pool.length) throw new Error('Sin combinaciones de forma y cámara');
    this.history = [];
    this.index = -1;
  }

  choose(style) {
    const h = this.history, prev = h.at(-1), older = h.at(-2);
    // Sólo se relajan preferencias, nunca incompatibilidades. El orden de
    // prioridad también funciona con catálogos de una sola cámara o forma.
    let best=Infinity;
    const candidate={};
    for (const {shape,camera} of this.pool) {
      for (const palette of style.palettes) {
        let score=this.rand();
        if (prev && (prev.shape===shape || prev.camera===camera || prev.palette===palette)) score+=100;
        if (older && (older.shape===shape || older.camera===camera || older.palette===palette)) score+=10;
        if (score>=best) continue;
        for (const c of h) {
          if (c.shape===shape && c.camera===camera && c.palette===palette) { score+=2; break; }
        }
        if (score<best) {
          best=score;
          candidate.shape=shape;
          candidate.camera=camera;
          candidate.palette=palette;
        }
      }
    }
    candidate.turns=style.turns+Math.floor(this.rand()*3);
    candidate.bend=style.bend*(.7+.3*this.rand());
    candidate.phase=this.rand()*6.283185;
    if (h.length === 12) h.shift();
    h.push(candidate);
    return candidate;
  }

  sample(config, elapsed) {
    if (!Object.hasOwn(styles,config.style)) return null;
    const style = styles[config.style];
    const seconds = Number.isFinite(elapsed) ? Math.min(86400,Math.max(0,elapsed)) : 0;
    const t = seconds/Math.max(15,config.seconds || 36), index = Math.floor(t);
    if (this.seed !== config.seed || this.style !== config.style || index < this.index) {
      this.seed = config.seed;
      this.style = config.style;
      this.rand = randomStream(config.seed ^ Math.imul(this.spec.scene-2,0x9e3779b1));
      this.history.length = 0;
      this.index = -1;
      this.to = this.choose(style);
    }
    while (this.index < index) {
      this.from = this.to;
      this.to = this.choose(style);
      this.index++;
    }
    const f = Math.max(0, (t-index-.35)/.65);
    this.mix = f*f*(3-2*f);
    return this;
  }
}
