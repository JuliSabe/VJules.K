import { configuration, generators, byId, byScene } from './Composition.js';

// Interfaz local para HUD y futuros adaptadores. No abre puertos ni evalúa
// código recibido; el transporte queda fuera del generador y del renderer.
export function applyCommand(state, command) {
  const spec=byId.get(command?.id);
  if (!spec) return false;
  if (command.type==='configure') {
    if (!command.values || typeof command.values!=='object') return false;
    state[spec.id]=configuration({...state[spec.id],...command.values},spec);
  } else if (command.type!=='restart') return false;
  state[spec.clock]=0;
  return true;
}

// El analizador es reemplazable. La decisión opcional del director se toma
// sólo en el control, aun cuando el render se haga en la ventana de salida.
export class ShowControl {
  constructor(director=null) {
    this.director=director;
    this.music={};
    this.lastKick=0;
  }

  advance(dt,state,source) {
    const m=this.music;
    m.bpm=state.bpm;
    m.beat=state.beatCount;
    m.phase=state.beatPhase;
    m.section=source.structure?.section;
    m.drop=!!source.structure?.dropNow;
    m.energy=source.energy;
    m.hit=source.kick>.5 && this.lastKick<=.5;
    this.lastKick=source.kick;
    state.shockAge=m.hit ? 0 : Math.min(10,state.shockAge+dt);
    for (const spec of generators) state[spec.clock]=(state[spec.clock]+dt)%86400;
    const spec=byScene.get(state.curScene);
    const command=spec && this.director?.decide(m,state[spec.id],spec);
    if (command) applyCommand(state,command);
  }
}
