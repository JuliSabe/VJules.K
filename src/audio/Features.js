const clamp = x => Math.min(1, Math.max(0, x));
const follow = (v, x, dt, tau) => v + (x-v) * (1-Math.exp(-dt/tau));
const amplitudes = Float32Array.from({length: 121}, (_, i) => 10 ** (-i/20));
export const bands = ['sub','bass','lowMid','mid','highMid','air'];
const edges = [20,60,150,400,2000,6000,16000];

export function rhythmicBalance(out,a) {
  const b=a.bands??{};
  out.low=.48*(b.sub||0)+.32*(b.bass||0)+.2*(a.kick||0);
  out.percussion=.25*(a.snare||0)+.18*(a.hat||0)+.25*(b.mid||0)+
    .12*(b.highMid||0)+.1*(b.lowMid||0)+.1*(b.air||0);
  return out.low/(out.low+out.percussion+.001);
}

// Magnitudes lineales para el centroide; potencia para las fracciones por banda.
// La distancia entre espectros normalizados ignora ganancia global constante.
export class Features {
  constructor() {
    this.relative = Object.fromEntries(bands.map(k => [k,0]));
    this.power = new Float64Array(6);
    this.reset();
  }

  reset() {
    this.flux = this.centroid = this.spread = this.density = this.dynamicDb = 0;
    this.onset = this.kick = this.attack = this.quality = this.clipping = 0;
    this.short = this.medium = this.long = this.trend = this.instant = this.intensity = 0;
    this.low = this.percussion = this.balance = this.noise = this.dev = 0;
    this.since = this.age = this.quiet = 0;
    this.previousPower=this.pulseStrength=0;
    this.floor = this.ceiling = this.lastDb = -96;
    this.status = 'silence';
    this.previous?.fill(0);
    for (const k of bands) this.relative[k]=0;
  }

  spectrum(fd, sr, node, dt, db, clipped, sensitivity) {
    if (this.size!==fd.length || this.sr!==sr) {
      this.size=fd.length;
      this.sr=sr;
      this.mag=new Float32Array(fd.length);
      this.previous=new Float32Array(fd.length);
      this.limits=edges.map(hz=>Math.min(fd.length,Math.ceil(hz*2*fd.length/sr)));
    }
    const {mag,previous,power,limits}=this;
    const min=node.minDecibels??-96, max=node.maxDecibels??-16;
    const float=!!node.getFloatFrequencyData;
    if (float) node.getFloatFrequencyData(mag);
    else node.getByteFrequencyData(fd);
    let sum=0, moment=0, total=0;
    power.fill(0);
    for (let i=0,b=0;i<fd.length;i++) {
      const level=float?mag[i]:fd[i]?min+fd[i]*(max-min)/255:-Infinity;
      if (float) fd[i]=Math.round(255*clamp((level-min)/(max-min)));
      if (i<limits[0] || i>=limits[6]) continue;
      while (i>=limits[b+1]) b++;
      const x=mag[i]=amplitudes[Math.max(0,Math.round(-level))]||0;
      power[b]+=x*x;
      sum+=x;
      total+=x*x;
      moment+=i*x;
    }
    let novelty=0, bass=0;
    for (let i=limits[0];i<limits[6];i++) {
      const x=mag[i]/(sum||1);
      const delta=Math.max(0,x-previous[i]);
      novelty+=delta;
      if (i<limits[2]) bass+=delta;
      previous[i]=x;
    }
    for (let i=0;i<6;i++) {
      const k=bands[i];
      this.relative[k]=follow(this.relative[k],power[i]/(total||1),dt,.09);
    }
    this.centroid=follow(this.centroid,moment*sr/(2*fd.length*(sum||1)),dt,.16);
    this.spread=follow(this.spread,clamp(sum*sum/((total||1)*(limits[6]-limits[0]))),dt,.35);
    this.clipping=Math.max(clipped,this.clipping*Math.exp(-dt/.45));
    this.quality=clamp((db+76)/24)*(1-.85*clamp(this.clipping*40));
    this.status=this.clipping>.01?'clipping':db< -55?'weak':'ok';
    if (!this.age) this.floor=this.ceiling=db;
    this.floor=follow(this.floor,db,dt,db<this.floor ? .12 : 8);
    this.ceiling=follow(this.ceiling,db,dt,db>this.ceiling ? .06 : 6);
    this.dynamicDb=Math.max(0,this.ceiling-this.floor);
    const falling=db<this.lastDb-.45 || total<this.previousPower*.82;
    const growth=clamp((total-this.previousPower)/(total||1));
    this.previousPower=total;
    const rise=clamp((db-this.lastDb-1)/10);
    const returning=this.quiet>.065;
    this.quiet=0;
    this.lastDb=db;
    this.flux=follow(this.flux,novelty,dt,.05);
    const score=novelty*(.7+.6*rise);
    this.pulseStrength=clamp(.65*novelty+.23*growth+.12*rise);
    const threshold=(.055+this.noise+1.65*this.dev)/Math.sqrt(sensitivity||1);
    this.onset=!falling && this.since>.095 && (this.age>.15 || returning) && score>threshold
      ? clamp(.41+(score-threshold)*2.5)*this.quality : 0;
    this.kick=this.onset*clamp(bass*5+power[1]/(total||1)*.7);
    this.dev=follow(this.dev,Math.abs(score-this.noise),dt,.65);
    this.noise=follow(this.noise,score,dt,.8);
    this.age+=dt;
  }

  idle(dt,status) {
    this.quiet+=dt;
    if (this.quiet>=.85 && this.age) {
      this.reset();
      this.quiet=.85;
    }
    this.status=status;
    this.onset=this.kick=this.flux=this.quality=this.pulseStrength=0;
    this.lastDb=-96;
    this.previous?.fill(0);
  }

  integrate(dt,a) {
    this.since=this.onset>.45?0:this.since+dt;
    this.attack=Math.max(this.onset,this.attack*Math.exp(-dt/.12));
    this.density=this.density*Math.exp(-dt/2)+(this.onset>.45 ? .5 : 0);
    this.balance=follow(this.balance,rhythmicBalance(this,a),dt,10);
    this.instant=clamp(.52*a.energy+.25*this.low+.32*this.percussion+.16*this.attack+.1*this.flux);
    this.short=follow(this.short,this.instant,dt,.45);
    this.medium=follow(this.medium,this.instant,dt,6);
    this.long=follow(this.long,this.medium,dt,35);
    this.trend=follow(this.trend,this.short-this.medium,dt,1.4);
    this.intensity=clamp(this.short+.13*clamp(this.density/5)+.14*a.tension);
  }
}
