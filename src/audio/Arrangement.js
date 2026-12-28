// Comparar el color de pasajes completos aunque la rejilla de pulsos se pierda.
// No infiere tempo, compás ni recurrencia de frase.
const bands=6, span=.8;
export class Arrangement {
  windows=new Float64Array(6*bands);
  sum=new Float64Array(bands);
  constructor(){ this.reset(); }
  reset(){
    this.count=this.time=this.gap=0;
    this.sum.fill(0);
  }
  sample(dt,f){
    if(dt<=0) return 0;
    if(dt>.25 || f.status==='interrupted' || f.status==='calibrating'){
      this.reset();
      return 0;
    }
    const p=f.power;
    let total=0;
    if(p) for(let b=0;b<bands;b++) total+=p[b];
    if(f.quality<.25 || total<=1e-12){
      this.gap+=dt;
      if(this.gap>.25) this.reset();
      return 0;
    }
    this.gap=0;
    // Normalizar antes de acumular para que un fader no sesgue la ventana.
    for(let b=0;b<bands;b++) this.sum[b]+=dt*p[b]/total;
    this.time+=dt;
    if(this.time<span) return 0;
    const w=this.windows;
    w.copyWithin(0,bands);
    for(let b=0;b<bands;b++)
      w[5*bands+b]=10*Math.log10(.001+this.sum[b]/this.time);
    this.time=0;
    this.sum.fill(0);
    if(++this.count<6) return 0;
    let change=0, support=0;
    for(let b=0;b<bands;b++){
      let mean=0,spread=0;
      for(let j=0;j<4;j++) mean+=w[j*bands+b]/4;
      for(let j=0;j<4;j++) spread+=Math.abs(w[j*bands+b]-mean)/4;
      const a=w[4*bands+b]-mean, z=w[5*bands+b]-mean;
      if(a*z<=0) continue;
      const shift=Math.min(Math.abs(a),Math.abs(z))-1.6*spread;
      if(shift>1.5) support++;
      change+=Math.max(0,Math.min(7,shift));
    }
    return support>=3?Math.min(1,change/19):0;
  }
}
