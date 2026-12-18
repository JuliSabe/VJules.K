import { Color, Vector4 } from 'three';
import { BaseScene } from './BaseScene.js';
import { Sequence } from '../generative/Composition.js';
import { PALETTES } from '../core/State.js';

const palettes=Object.fromEntries(Object.entries(PALETTES).map(([id,colors])=>
  [id,colors.map(c=>new Color(c))]));
const fieldKeys=['uC1','uC2','uC3'];
const neonKeys=['primary','secondary','accent'];

export class GenerativeScene extends BaseScene {
  constructor(spec, cameras) {
    super(`${spec.label} GPU`);
    this.generative=spec;
    this.sequence=new Sequence(spec);
    this.tint=new Color();
    this.cameras=cameras;
    this.form=new Vector4(0,0,0,0);
  }

  // Las tres primeras componentes son desplazamientos de cámara, no
  // posiciones absolutas. La escena aplica su encuadre base antes de llamar.
  compose(state,u) {
    const {id,clock}=this.generative;
    const seq=this.sequence.sample(state[id],state[clock]);
    const keys=u.primary ? neonKeys : fieldKeys;
    for (let i=0;i<3;i++) {
      const color=u[keys[i]].value.copy(state.colors[i+1]);
      if (seq && state.paletteMode==='auto' && (!state.safety ||
          (state.safety.palettes.includes(seq.from.palette) && state.safety.palettes.includes(seq.to.palette)))) {
        this.tint.lerpColors(palettes[seq.from.palette][i+1],palettes[seq.to.palette][i+1],seq.mix);
        color.lerp(this.tint,.55);
      }
    }
    if (!seq) {
      this.form.set(0,0,0,0);
      return null;
    }
    if (this.cameras) {
      const a=this.cameras[seq.from.camera], b=this.cameras[seq.to.camera];
      for (let k=0;k<3;k++) this.camBase.setComponent(k,
        this.camBase.getComponent(k)+a[k]+(b[k]-a[k])*seq.mix);
      // La forma 0 es la base; los cuatro operadores restantes se suman
      // según su peso. Wave Matrix interpola sus propios campos en GLSL.
      this.form.set(0,0,0,0);
      const {from,to,mix}=seq;
      if (from.shape) this.form.setComponent(from.shape-1,(.65+.35*from.bend)*(1-mix));
      if (to.shape) {
        const k=to.shape-1;
        this.form.setComponent(k,this.form.getComponent(k)+(.65+.35*to.bend)*mix);
      }
    }
    return seq;
  }
}
