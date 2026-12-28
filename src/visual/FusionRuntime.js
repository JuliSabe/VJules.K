import { uniforms } from './Library.js';
import { noiseMap } from './Surface.js';
import { fluidSimulation } from './Medula.js';

export const nativeSubjects=new Set(['medula','fase','calado','bloom','exilio','esclusa','atlas','orbit']);

// Una simulación por contexto. Con Médula presente se leen directamente
// sus buffers después de la proyección de velocidad y la advección.
export class FusionRuntime {
  prepare(r,v,dt,aspect,quality,source){
    this.frame=v;
    this.source=null;
    if(!v||v.amount<.001||Math.max(v.flow,v.weights[1],v.erosion)<.001){
      if(this.sim && (this.idle+=dt)>4)this.dispose();
      return;
    }
    if(source?.dye?.value){
      this.source=source;
      if(this.sim)this.dispose();
      return;
    }
    if(!r.extensions.has('EXT_color_buffer_float'))return;
    if(this.quality!==quality)this.dispose();
    this.idle=0;
    if(!this.sim){
      this.quality=quality;
      const u=this.u=uniforms();
      u.field={value:noiseMap()};
      for(const k of ['tempoTime','cut','force','releaseWave'])u[k]={value:0};
      u.seed.value=5.27;
      this.sim=fluidSimulation(u,quality);
    }
    const u=this.source=this.u;
    u.aspect.value=aspect;
    u.detail.value=[.25,.65,1][quality];
    u.clockTime.value=v.time;
    u.drive.value=v.energy;
    u.low.value=v.hit;
    u.middle.value=v.energy;
    u.form.value=1+v.balance+v.swing;
    u.impact.value=v.hit;
    u.counter.value=v.side;
    u.force.value=.45+.48*v.flow;
    u.accent.value=u.releaseWave.value=v.phrase;
    const before=r.getRenderTarget();
    try{this.sim.update(r,dt);}finally{r.setRenderTarget(before);}
  }
  bind(u,b=null,link=0){
    if(!u?.fxAmount)return;
    const v=this.frame,w=v?.amount??0;
    u.fxAmount.value=w;
    u.fxB.value=b;
    u.fxLink.value=link;
    u.fxDye.value=this.source?.dye.value??null;
    u.fxVelocity.value=this.source?.fluid.value??null;
    u.fxTime.value=v?.time??0;
    u.fxHit.value=v?.hit??0;
    u.fxSide.value=v?.side??0;
    u.fxPhrase.value=v?.phrase??0;
    u.fxBalance.value=w*(v?.balance??0);
    u.fxSwing.value=w*(v?.swing??0);
    u.fxFlow.value=this.source?w*v.flow:0;
    u.fxErosion.value=this.source?w*v.erosion:0;
    u.fxZoom.value=w*(v?.zoom??0);
    u.fxMist.value=w*(v?.mist??0);
    u.fxLight.value=v?.light??0;
    u.fxLines.value=v?.lines??0;
    u.fxRelief.value=w*(v?.relief??0);
    u.fxWeight.value=v?.weights??original;
  }
  dispose(){
    this.sim?.dispose();
    this.u?.field.value.dispose();
    this.u=this.sim=null;
  }
}
const original=[1,0,0,0,0,0];
