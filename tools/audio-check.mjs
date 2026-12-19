// Banco offline: emula la ventana Blackman y el suavizado de AnalyserNode.
// FFmpeg sólo es necesario para decodificar archivos externos.
import { execFileSync } from 'node:child_process';
import { AudioEngine } from '../src/audio/AudioEngine.js';
import { defaultParams } from '../src/config/settings.js';
import assert from 'node:assert/strict';

const sr=48000, N=4096, hop=768, dt=hop/sr;
const buf=()=>new Float64Array(N);
const re=buf(), im=buf(), cos=buf(), sin=buf(), win=buf(), reverse=buf();
for(let i=0;i<N;i++) {
  const a=2*Math.PI*i/N;
  cos[i]=Math.cos(a); sin[i]=-Math.sin(a);
  win[i]=.42-.5*cos[i]+.08*Math.cos(2*a);
  for(let j=1;j<N;j*=2) reverse[i]=2*reverse[i]+Number(!!(j&i));
}

function analyze(name,pcm,bpm,reference) {
  let end=0;
  const prev=buf(),td=new Float32Array(N);
  const node={
    getFloatTimeDomainData(out) { out.set(pcm.subarray(end-N,end)); },
    getFloatFrequencyData(fd) {
      for(let i=0;i<N;i++) re[reverse[i]]=td[i]*win[i];
      im.fill(0);
      for(let h=1;h<N;h*=2) for(let start=0;start<N;start+=2*h) {
        for(let i=start,j=0;i<start+h;i++,j+=N/(2*h)) {
          const x=re[i+h]*cos[j]-im[i+h]*sin[j],y=im[i+h]*cos[j]+re[i+h]*sin[j];
          re[i+h]=re[i]-x; im[i+h]=im[i]-y;
          re[i]+=x; im[i]+=y;
        }
      }
      for(let i=0;i<N/2;i++) {
        prev[i]=.35*prev[i]+.65*Math.hypot(re[i],im[i])/N;
        fd[i]=20*Math.log10(prev[i]);
      }
    }
  };
  const a=new AudioEngine({mode:'line',ready:true,sourceId:1,analyser:node,
    timeData:td,freqData:new Uint8Array(N/2),audioCtx:{sampleRate:sr,state:'running'}});
  const params=defaultParams(), errors=[],tempos=[],delays=[],sections=new Set();
  let hits=0,extra=0,frames=0,locked=0,beats=0,drops=0;
  for(end=N;end<=pcm.length;end+=hop) {
    const now=end/sr,m=a.tick(dt,params,now);
    if(process.env.VJULES_GRID && frames%250===1) console.log(Math.round(now),a.tempo.periodicity.bpm,a.tempo.periodicity.strength.toFixed(2),m.rhythm.bpm,m.rhythm.confidence.toFixed(2),m.status,m.features.quality.toFixed(2),m.bpm.toFixed(1),m.confidence.tempo.toFixed(2));
    sections.add(m.section);
    if(m.events.transient) {
      hits++;
      if(process.env.VJULES_TRACE && now<16) console.log(now.toFixed(3),m.features.onset.toFixed(2),m.features.kick.toFixed(2),a.inputDb);
    }
    if(m.events.drop) drops++;
    if(now<8 && pcm.length/sr>12) continue;
    frames++;
    if(m.confidence.tempo>=.62) {
      locked++;
      tempos.push(m.bpm);
      if(bpm || reference) errors.push(Math.abs(m.bpm-(bpm||reference)));
    }
    if(m.events.beat) {
      beats++;
      if(bpm) {
        const delay=1000*(now-Math.round(now*bpm/60)*60/bpm);
        if(Math.abs(delay)>90) extra++;
        else delays.push(delay);
      }
    }
  }
  const percentile=(list,p)=>list.length?+list.sort((a,b)=>a-b)[Math.floor(list.length*p)].toFixed(2):null;
  console.log(name,{hits,beats,drops,coverage:+(locked/frames||0).toFixed(2),
    bpm:percentile(tempos,.5),error95:percentile(errors,.95),extra,
    delay50:percentile(delays,.5),delay95:percentile(delays,.95),sections:[...sections]});
  if(bpm) {
    assert.equal(drops,0);
    assert.ok(locked/frames>.8 && percentile(errors,.95)<2);
    assert.ok(extra===0 && delays.length>(pcm.length/sr-8)*bpm/60*.8 && percentile(delays,.95)<85);
  }
  if(name==='pad') assert.equal(hits+beats+drops,0);
}

function synth(bpm) {
  const pcm=new Float32Array(sr*24);
  for(let i=0;i<pcm.length;i++) {
    const t=i/sr,phase=t*bpm/60;
    const age=(phase%1)*60/(bpm||1),off=((phase+.5)%1)*60/(bpm||1);
    const tone=hz=>Math.sin(2*Math.PI*hz*t);
    const pulse=bpm?.45*Math.exp(-age*18)*tone(82)+.09*Math.exp(-off*42)*tone(7200):0;
    pcm[i]=(pulse+.035*tone(330)+.04*tone(220))*(t>=12?.16:1);
  }
  return pcm;
}

if(process.argv.length>2) {
  for(const arg of process.argv.slice(2)) {
    const file=arg.replace(/^\d+=/,'');
    const reference=file===arg?null:Number(arg.split('=')[0]);
    const pcm=execFileSync('ffmpeg',['-v','error','-i',file,'-t','90','-ac','1','-ar',String(sr),'-f','f32le','-'],
      {maxBuffer:20*1024*1024});
    analyze(file,new Float32Array(pcm.buffer,pcm.byteOffset,pcm.length/4),null,reference);
  }
} else {
  for(const bpm of [96,124,138]) analyze(`pulso ${bpm}`,synth(bpm),bpm);
  analyze('pad',synth(0));
}
