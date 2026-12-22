import { AudioEngine } from '../audio/AudioEngine.js';
import { PARAM_DEFS } from '../config/settings.js';
import { randomStream } from '../generative/Composition.js';

const params=Object.fromEntries(PARAM_DEFS.map(d=>[d.key,d.def]));
export const bpm={club:128,half:96,air:80};
const tau=Math.PI*2;
const chords=[0,-5,3,-2];

// 32 tiempos: espacio, tensión, entrada y salida. El mismo mapa guía la
// previsualización muda y la síntesis de las tres pistas originales.
function rhythm(id,n) {
  if(id==='air') return 0;
  if(n<8) return n%4===0?1:0;
  if(id==='half') return [0,1.75,2.5].includes(n%4)?1:0;
  return n%1===0?1:0;
}
function compose(ctx,id) {
  const rate=32000,beat=60/bpm[id],rand=randomStream(127);
  const buf=ctx.createBuffer(1,Math.round(rate*beat*32),rate);
  const data=buf.getChannelData(0);
  let air=0;
  for(let i=0;i<data.length;i++) {
    const t=i/rate,n=t/beat,b=Math.floor(n),s=Math.floor(n*4)/4;
    const root=55*2**(chords[Math.floor(n/8)]/12);
    const x=tau*root*(n%8)*beat;
    const pad=(Math.sin(x*2)+Math.sin(x*3.003)+Math.sin(x*4.76)+Math.sin(x*7.12))*.055;
    let v=pad*Math.sin(Math.PI*(n%8)/8)**.6;
    if(id!=='air') {
      const d=(n-b)*beat,l=(n-s)*beat;
      for(let k=0;k<4;k++) {
        const age=l+k*.25*beat;
        v+=rhythm(id,s-k*.25)*.65*Math.sin(tau*(49*age+2.2*(1-Math.exp(-age*44))))*Math.exp(-12*age);
      }
      const noise=rand()*2-1;
      if(n>8) {
        v+=(noise-air)*(s%1===.5?.12:.035)*Math.exp(-l*68);
        if(b%2===1) v+=noise*Math.exp(-d*25)*.19;
        v+=.18*Math.sin(x)*Math.sin(Math.PI*(n%1))**2;
      }
      air=noise;
      const f=[4,6,9.51,8,12,6,8,9.51][Math.floor(n*2)%8];
      const pluck=tau*root*f*(n%.5)*beat;
      v+=.13*Math.sin(pluck+.4*Math.sin(pluck*2))*Math.exp(-10*(n%.5)*beat)*(n<16?.35:1);
    }
    data[i]=Math.tanh(v)*Math.min(1,t*80,(beat*32-t)*80);
  }
  return buf;
}

export class Sound {
  id='club';
  time=0;
  preview=new AudioEngine({});
  async enable(file) {
    this.ctx??=new AudioContext();
    const version=++this.version;
    await this.ctx.resume();
    if(version!==this.version) return;
    const buffer=file?await this.ctx.decodeAudioData(await file.arrayBuffer()):compose(this.ctx,this.id);
    if(version!==this.version) return;
    this.stop();
    this.buffer=buffer;
    this.file=file;
    const a=this.ctx.createAnalyser();
    Object.assign(a,{fftSize:4096,smoothingTimeConstant:.35,maxDecibels:-16,minDecibels:-96});
    this.analysis=new AudioEngine({audioCtx:this.ctx,analyser:a,mode:'line',ready:true,
      freqData:new Uint8Array(a.frequencyBinCount),timeData:new Float32Array(a.fftSize)});
    const src=this.ctx.createBufferSource();
    src.buffer=buffer;
    src.loop=true;
    const gain=this.gain=this.ctx.createGain();
    gain.gain.value=.36;
    src.connect(a).connect(gain).connect(this.ctx.destination);
    this.source=src;
    this.start=this.ctx.currentTime;
    src.start();
    this.time=0;
  }
  version=0;
  stop() {
    this.version++;
    this.source?.stop();
    this.source?.disconnect();
    this.gain?.disconnect();
    this.analysis?.capture.analyser.disconnect();
    this.source=this.file=null;
    this.current=null;
    this.buffer=this.analysis=this.gain=null;
    this.time=0;
    this.prev=-1;
  }
  tick(dt) {
    if(this.source) {
      this.time=this.ctx.currentTime-this.start;
      this.progress=(this.time/this.buffer.duration)%1;
      const m=this.analysis.tick(dt,params,this.time);
      if(this.file) return m;
      // Con las pistas propias conocemos el arreglo exacto. Conservamos el
      // espectro, transitorios y dinámica medidos; damos la posición de partitura.
      const beat=this.time*bpm[this.id]/60,b=Math.floor(beat),fresh=b!==this.prev;
      const air=this.id==='air',k=b%32;
      this.prev=b;
      m.bpm=bpm[this.id];
      m.next=(b+1)*60/m.bpm;
      m.events.phrase=fresh&&b%8===0;
      m.events.drop=!air&&fresh&&k===16;
      m.section=air||k<8?'break':k<16?'build':'climax';
      Object.assign(m.confidence,{phase:1,phrase:1,section:1});
      return m;
    }
    this.time+=dt;
    const m=this.preview.music,rate=bpm[this.id],n=this.time*rate/60,b=Math.floor(n);
    const fresh=b!==this.prev,air=this.id==='air',k=b%32;
    this.prev=b;
    this.progress=(n%32)/32;
    const level=air?.13:k<8?.28:k<16?.53:.94;
    m.time=this.time;
    m.bpm=rate;
    m.next=(b+1)*60/rate;
    m.section=air||k<8?'break':k<16?'build':'climax';
    Object.assign(m.events,{phrase:fresh&&b%8===0,drop:fresh&&k===16&&!air,
      beat:fresh&&!air,transient:fresh&&!!rhythm(this.id,k)});
    Object.assign(m.features,{quality:1,medium:level,long:.38,trend:level-.38,spread:level,intensity:level});
    const kick=air?0:level*Math.exp(-6*(n-b));
    Object.assign(m.bands,{sub:kick,bass:kick,lowMid:level,mid:level*.6,highMid:.3,air:level*.4});
    Object.assign(m.confidence,{tempo:1,beat:1,phrase:1,transient:level,phase:1,section:1});
    m.rhythm.syncopation=this.id==='half'?.75:.1;
    return m;
  }
}
