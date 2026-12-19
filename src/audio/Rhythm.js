const unit=x=>Math.max(0,Math.min(1,x));

// Compara rejillas con los ataques recientes. Premia cubrir tiempos distintos
// y penaliza tanto saltear acentos como inventar tiempos entre dos ataques.
export class Rhythm {
  times=new Float64Array(96);
  weights=new Float32Array(96);
  accents=new Float32Array(64);
  constructor() { this.reset(); }
  reset() {
    this.n=this.count=this.syncopation=this.regularity=this.stability=0;
    this.meter=this.meterConfidence=this.phraseConfidence=this.recurrence=0;
    this.anchor=this.lastFit=-Infinity;
    this.bpm=this.confidence=this.phaseConfidence=0;
    this.beat=this.offbeat=this.bar=this.phrase=false;
    this.next=null;
    this.lastIndex=null;
    this.accents.fill(0);
  }
  push(now,strength,kick) {
    const {times,weights}=this;
    let skip=0;
    while(skip<this.n && (now-times[skip]>8 || this.n-skip>=times.length)) skip++;
    if(skip) {
      times.copyWithin(0,skip,this.n);
      weights.copyWithin(0,skip,this.n);
      this.n-=skip;
    }
    times[this.n]=now;
    weights[this.n++]=.18+.42*strength+.8*kick;
    if(this.n<5 || now-this.lastFit<.22) return;
    this.lastFit=now;
    let best=0, tempo=0, anchor=0, coverage=0, purity=0, matches=0;
    for(let bpm=50;bpm<=200;bpm++) {
      const hz=bpm/60;
      for(let j=this.n-1;j>=Math.max(0,this.n-5);j--) {
        let hits=0, aligned=0, total=0, half=0, last=-Infinity, alternating=0;
        for(let i=0;i<this.n;i++) {
          const pos=(times[i]-times[j])*hz;
          const index=Math.round(pos);
          const err=Math.abs(pos-index);
          const w=weights[i]*(1-.075*(now-times[i]));
          total+=w;
          if(err<.14 && index!==last) {
            hits++;
            last=index;
            aligned+=w*(1-22*err*err);
            alternating+=index%2?w:-w;
          } else if(err>.41) half+=w;
        }
        const cover=unit(hits/(1+(now-times[0])*hz));
        const fit=aligned/total;
        const prior=1-.0012*Math.abs(bpm-116);
        const stable=Math.abs(bpm-this.bpm)<3?1+.035*this.confidence:1;
        const doublePenalty=bpm>=150?1-.48*Math.abs(alternating)/total:1;
        const score=cover*(fit+.56*half/total)*prior*stable*doublePenalty;
        if(score>best) {
          best=score; tempo=bpm; anchor=times[j];
          coverage=cover; purity=fit; matches=hits;
        }
      }
    }
    const previous=this.bpm;
    this.stability=.75*this.stability+.25*unit(1-Math.abs(previous-tempo)/8);
    this.regularity=unit(coverage*purity);
    this.confidence=unit((this.regularity-.24)*1.85)*unit((matches-3)/4)*(.65+.35*this.stability);
    if(Math.abs(previous-tempo)>5) {
      this.count=this.meter=this.meterConfidence=this.phraseConfidence=this.recurrence=0;
      this.syncopation=0;
      this.lastIndex=null;
    }
    this.bpm=tempo;
    this.anchor=anchor;
  }

  pattern(weight,index) {
    const a=this.accents;
    if(this.lastIndex===index) return;
    const gap=this.lastIndex==null?1:Math.min(64,Math.max(1,index-this.lastIndex));
    this.lastIndex=index;
    for(let i=1;i<gap;i++) a[this.count++%64]=0;
    a[this.count++%64]=weight;
    const n=Math.min(this.count,32);
    let best=0, meter=0, offset=0;
    for(const size of [3,4,5,6,7]) {
      if(n<3*size) continue;
      for(let k=0;k<size;k++) {
        let strong=0,other=0,hits=0;
        for(let i=0;i<n;i++) {
          const x=a[(this.count-1-i)%64];
          if(i%size===k) { strong+=x; hits++; }
          else other+=x;
        }
        const score=(strong/hits-other/(n-hits))*unit(hits/4);
        if(score>best) { best=score; meter=size; offset=k; }
      }
    }
    this.meterConfidence=unit(best*1.5)*this.confidence;
    this.meter=this.meterConfidence>.52?meter:0;
    this.bar=!!this.meter && offset===0;
    this.recurrence=this.phraseConfidence=0;
    if(!this.meter) return;
    // Buscar acentos de inicio recurrentes cada 2, 4 u 8 compases.
    for(const length of [2,4,8]) {
      const lag=length*meter;
      if(this.count<lag*2 || lag>32) continue;
      let diff=0;
      for(let i=0;i<lag;i++) diff+=Math.abs(a[(this.count-1-i)%64]-a[(this.count-1-i-lag)%64]);
      const repeat=unit(1-diff/lag);
      this.recurrence=Math.max(this.recurrence,repeat);
      if(!this.bar) continue;
      let peak=0;
      for(let i=meter;i<lag;i+=meter) peak=Math.max(peak,a[(this.count-1-i)%64]);
      const contrast=Math.min(weight,a[(this.count-1-lag)%64])-peak;
      this.phraseConfidence=Math.max(this.phraseConfidence,repeat*unit(contrast*4)*this.meterConfidence);
    }
    this.phrase=this.phraseConfidence>.55;
  }
}
