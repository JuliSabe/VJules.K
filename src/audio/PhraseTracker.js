// Huella del ataque y su contexto por pulso. La posición de la frase se
// aprende de los cambios de timbre repetidos, nunca del inicio del transporte.
const unit=x=>Math.min(1,Math.max(0,x));
const size=6;
export class PhraseTracker {
  history=new Float32Array(128*size);
  change=new Float32Array(128);
  sum=new Float64Array(size);
  constructor(){this.reset();}
  reset(){
    this.count=this.samples=this.period=this.confidence=0;
    this.boundary=0;
    this.index=this.tempo=null;
    this.last=this.lastBoundary=-Infinity;
    this.sum.fill(0);
  }
  distance(i,j){
    let sum=0;
    for(let b=0;b<size;b++)
      sum+=Math.abs(this.history[(i&127)*size+b]-this.history[(j&127)*size+b]);
    return sum/size;
  }
  sample(t,f){
    this.boundary=0;
    const index=Math.floor(t.beats+.15);
    if(this.tempo!=null && (Math.abs(t.bpm-this.tempo)>4 || index-this.index>1 || index<this.index)) this.reset();
    if(index!==this.index){
      this.index=index;
      this.tempo??=t.bpm;
      this.samples=0;
      this.sum.fill(0);
    }
    if(this.samples<0) return false;
    if(t.beats-index<.19){
      for(let b=0;b<size;b++) this.sum[b]+=f.power[b];
      this.samples++;
      return false;
    }
    if(this.samples<2){
      this.count=this.confidence=this.period=0;
      this.samples=-1;
      return false;
    }
    const i=this.count++;
    let total=0;
    for(let b=0;b<size;b++) total+=this.sum[b];
    // Una variación de ganancia común a todas las bandas no es un arreglo.
    for(let b=0;b<size;b++)
      this.history[(i&127)*size+b]=Math.log10(.00001+this.sum[b]/Math.max(total,1e-12))*10;
    this.samples=-1;
    this.confidence=0;
    if(i<4) return false;
    // Comparar la misma posición de la célula anterior reduce la influencia
    // del alternado bombo/caja. Dar prioridad al frente de un cambio sostenido.
    this.change[i&127]=this.distance(i,i-4);
    if(index-this.last<8) return false;
    // Un cambio de arreglo sostenido puede no tener período conocido.
    // Comparar cuatro pulsos con los ocho anteriores, descontando la
    // variabilidad interna. Acotar el peso de bandas casi inaudibles.
    if(i>=11 && index-this.lastBoundary>=8){
      let separation=0,spread=0;
      for(let b=0;b<size;b++){
        let before=0,after=0;
        for(let j=0;j<12;j++){
          const x=Math.max(-30,this.history[((i-j)&127)*size+b]);
          if(j<4) after+=x/4;
          else before+=x/8;
        }
        separation+=Math.min(10,Math.abs(after-before));
        for(let j=0;j<12;j++){
          const x=Math.max(-30,this.history[((i-j)&127)*size+b]);
          spread+=Math.abs(x-(j<4?after:before))/12;
        }
      }
      this.boundary=unit((separation-1.5*spread)/(4*size));
      if(this.boundary>.6) this.lastBoundary=index;
    }
    if(i<20) return false;
    let period=0;
    for(const lag of [8,16,32,64]){
      if(i<lag+12) continue;
      const n=Math.min(lag,i-lag-4);
      let mean=0,variation=0,error=0,peak=0;
      for(let j=0;j<n;j++){
        const x=this.change[(i-j)&127],y=this.change[(i-j-lag)&127];
        mean+=x+y;
        variation+=Math.abs(x-y);
        error+=this.distance(i-j,i-j-lag);
        peak=Math.max(peak,Math.min(x,y));
      }
      mean/=2*n;
      const onset=Math.min(this.change[i&127],this.change[(i-lag)&127]);
      if(onset<peak*.87 || onset<1.25 || onset<mean*1.45) continue;
      const repeat=unit(1-error/(n*(mean+1)));
      // Dos picos aislados también pueden coincidir por azar. Exigir una
      // semejanza mínima a lo largo del pasaje que conduce hasta ellos.
      if(repeat<.3 || error/n>3) continue;
      const shape=unit(1-variation/(n*mean));
      const contrast=unit((onset-mean)/Math.max(.55,.67*mean));
      const match=unit(1-this.distance(i,i-lag)/onset);
      const score=contrast*(.37*repeat+.22*shape+.41*match);
      if(score>this.confidence){this.confidence=score;period=lag;}
    }
    if(this.confidence<=.55) return false;
    this.period=period;
    this.last=index;
    return true;
  }
}
