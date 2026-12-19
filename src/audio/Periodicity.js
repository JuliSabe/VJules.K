// Autocorrelación de la curva de novedad a 62,5 Hz. Incluye acentos
// débiles que no alcanzan el umbral de evento. No depende de la fase.
export class Periodicity {
  signal=new Float32Array(512);
  correlation=new Float32Array(302);
  fold=new Float32Array(24);
  reset() {
    this.last=-1;
    this.at=-Infinity;
    this.length=this.strength=this.bpm=this.contrast=this.streak=0;
    this.anchor=0;
  }
  constructor() { this.reset(); }
  sample(now,x) {
    const tick=Math.round(now/.016);
    if(this.last<0) this.last=tick-1;
    const gap=tick-this.last;
    if(gap<0 || gap>32) { this.reset(); return; }
    if(!gap) {
      this.signal[tick&511]=Math.max(x,this.signal[tick&511]);
      return;
    }
    for(let k=1;k<=gap;k++)
      this.signal[(this.last+k)&511]=this.signal[this.last&511] * (1-k/gap)+x*k/gap;
    this.last=tick;
    this.length=Math.min(512,this.length+gap);
    if(this.length>=260 && tick-this.at>=31) {
      this.at=tick;
      this.fit();
    }
  }
  fit() {
    const {signal:s,last:n,length,correlation:c}=this;
    let mean=0;
    for(let i=0;i<length;i++) mean+=s[(n-i)&511];
    mean/=length;
    const end=Math.min(301,Math.floor(length*.65));
    for(let lag=18;lag<=end;lag++) {
      let xy=0,xx=0,yy=0;
      for(let i=0;i<length-lag;i++) {
        const x=s[(n-i)&511]-mean, y=s[(n-i-lag)&511]-mean;
        xy+=x*y; xx+=x*x; yy+=y*y;
      }
      c[lag]=Math.max(0,xy/Math.sqrt(xx*yy+1e-8));
    }
    let best=0, tempo=0;
    for(let bpm=50;bpm<=200;bpm++) {
      const lag=3750/bpm;
      let score=0;
      for(let k=1;k<=4;k++) {
        const t=k*lag, a=Math.floor(t);
        if(a>=end) continue;
        const v=c[a]+(c[a+1]-c[a])*(t-a);
        score+=v*(k===1 ? .42 : k===2 ? .24 : k===3 ? .13 : .21);
      }
      score*=1-.0028*Math.abs(bpm-115);
      if(bpm<75) score*=.68;
      if(score>best) { best=score; tempo=bpm; }
    }
    // Si sólo se repite el patrón de dos pulsos, la octava sigue siendo
    // ambigua. El ajuste por ataques tiene prioridad en tempos lentos.
    if(tempo<75 && tempo>0) {
      tempo*=2;
      // Recuperar la puntuación previa al sesgo de octava, con menos
      // confianza que una coincidencia directa del período.
      best=Math.min(.34,best/.68);
    }
    this.streak=Math.abs(tempo-this.bpm)<2?this.streak+1:1;
    this.bpm=tempo;
    this.strength=mean>.012?best:0;
    this.fold.fill(0);
    let sum=0;
    for(let i=0;i<length;i++) {
      const bin=Math.round(i*tempo*24/3750)%24;
      const weight=Math.max(0,s[(n-i)&511]-mean);
      this.fold[bin]+=weight;
      sum+=weight;
    }
    let peak=0;
    for(let i=0;i<24;i++) {
      const v=this.fold[(i+23)%24]+this.fold[i]+this.fold[(i+1)%24];
      if(v>peak) {
        peak=v;
        this.anchor=n*.016-i*60/(tempo*24);
      }
    }
    this.contrast=sum?Math.min(1,Math.max(0,(peak/sum-.14)*4)):0;
  }
}
