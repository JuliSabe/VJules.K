import { Surface,noiseMap } from './Surface.js';
import { portrait } from './Exilio.js';
import { dam } from './Esclusa.js';
import { pigment } from './Medula.js';
import { print } from './Contrafase.js';
import { relief } from './Calado.js';
import { Artwork,layers } from './Artwork.js';
import { graphics } from '../config/graphics.js';
import { workConfig } from './Works.js';
import { FusionRuntime } from './FusionRuntime.js';
import { FusionScore } from './Fusion.js';
export { sheet,noiseMap } from './Surface.js';

function flower({scene,u,work}){
  const updates=work.layers.map(k=>layers[k]({group:scene,u,work})).filter(Boolean);
  return {update(r,dt,v){
    u.low.value+=.6*(v.cut-.5);
    u.strike.value+=.6*(v.force-.5);
    for(const fn of updates)fn(v,u.detail.value);
  }};
}
const builders={exilio:portrait,esclusa:dam,medula:pigment,fase:print,calado:relief,bloom:flower};
export class Stage extends Surface {
  constructor(work,config,quality,field,renderer) {
    super(work,config,quality,field,renderer,builders[work.id]);
  }
  compose(renderer,m,dt){
    this.fusion??=new FusionRuntime();
    this.direction??=new FusionScore();
    const v=this.direction.advance(dt,this.config.fusion,m,null,this.work.id);
    this.fusion.prepare(renderer,v,dt,this.u.aspect.value,this.quality,this.u);
    this.fusion.bind(this.u);
  }
  dispose(){
    this.fusion?.dispose();
    super.dispose();
  }
}

// El show usa el destino, cámara y reloj del Engine. Sólo la física necesita
// conservar buffers propios entre cuadros.
export class StudyArtwork extends Artwork {
  setProfile(profile) {
    this.quality=profile===graphics.eco?0:profile===graphics.high?2:1;
  }
  init(renderer) {
    this.renderer=renderer;
    this.field=noiseMap();
    this.strobe=this.work.optical?0:.09;
    this.rebuild();
  }
  rebuild() {
    this.stage?.dispose();
    this.group.clear();
    const w=this.work;
    this.stage=new Stage(w,workConfig(w),this.quality,this.field,this.renderer);
    this.group.add(this.stage.scene);
    this.view=this.stage.score.view;
  }
  update({state,aspect}) {
    const v=state.artFrames[this.index];
    if(!Number.isFinite(v?.tempoTime)) return;
    if(this.invalid || this.quality!==this.stage.quality || v.seed!==this.view.seed ||
        v.tempoTime<this.elapsed) {
      this.rebuild();
      this.invalid=false;
    }
    const step=Math.min(.05,Math.max(0,v.tempoTime-(this.elapsed??0)));
    this.elapsed=v.tempoTime;
    this.view=v;
    this.stage.u.detail.value=Math.min(this.detail,[.25,.65,1][this.quality]);
    this.stage.apply(this.renderer,v,step,aspect,state.colors);
  }
  dispose() {
    this.stage?.dispose();
    this.field?.dispose();
    this.stage=null;
    this.group.clear();
    super.dispose();
  }
}
