import { BaseScene } from '../scenes/BaseScene.js';
import { harmonize,uniforms,frameCamera } from './Library.js';
import { horizon,ridges,flock } from './Landscape.js';
import { abyss,membranes,spores } from './Organism.js';
import { arcades } from './Arcades.js';
import { orbit } from './Orbit.js';
import { Score } from './Score.js';
import { legacyCount } from './Works.js';

export const layers={horizon,ridges,flock,abyss,membranes,spores,arcades,orbit};

export class Artwork extends BaseScene {
  constructor(work,index) {
    super(work.name);
    this.work=work;
    this.index=work.slot??(legacyCount+index);
    this.paletteVariants=work.variants;
    this.rgbSplit=.08;
    this.strobe=.28;
    this.bloomPulse=0;
    this.detail=1;
  }
  init() {
    this.u=uniforms();
    this.view=new Score(this.work,this.work.seed).view;
    this.components=this.work.layers.map(name=>layers[name](this)).filter(Boolean);
  }
  budget(fraction) {
    this.detail=Math.min(1,fraction*1.36);
  }
  update({state,aspect}) {
    const v=this.view=state.artFrames[this.index]??this.view;
    const u=this.u;
    u.aspect.value=aspect;
    u.clockTime.value=v.time;
    u.seed.value=(v.seed%104729)*.001;
    u.detail.value=this.detail;
    u.form.value=v.form;
    u.accent.value=v.addition;
    u.drive.value=v.drive;
    u.strike.value=v.strike;
    u.low.value=v.bass+v.anticipation*.14;
    u.middle.value=v.mid;
    u.high.value=v.treble;
    u.tide.value=v.tide;
    u.lightness.value=v.light;
    u.wave.value=v.wave;
    harmonize(u,state.colors,v);
    for(const update of this.components) update(v,this.detail,state);
  }
  directCamera(camera) { frameCamera(camera,this.work,this.view); }
  dispose() {
    this.components=this.view=this.u=null;
    super.dispose();
  }
}
