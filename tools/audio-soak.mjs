// Simulación acelerada del motor completo con bins precalculados. Sin GPU.
import assert from 'node:assert/strict';
import { AudioEngine } from '../src/audio/AudioEngine.js';
import { defaultParams } from '../src/config/settings.js';

const hours=Number(process.argv[2]??1);
assert.ok(hours>0 && hours<=24);
const dt=.016, params=defaultParams();
let hit=false, off=false;
const c={mode:'line',ready:true,sourceId:1,audioCtx:{sampleRate:48000,state:'running'},
  timeData:new Float32Array(4096),freqData:new Uint8Array(2048),
  analyser:{
    getFloatTimeDomainData(td) { td.fill(hit?.15:.04); },
    getFloatFrequencyData(fd) {
      fd.fill(-Infinity);
      fd[32]=-32;
      if(hit) fd[8]=-18;
      if(off) fd[600]=-29;
    }
  }};
const engine=new AudioEngine(c), start=performance.now();
let locked=0,valid=0,error=0,maxHeap=0,interruptions=0;
for(let i=0;i<hours*3600/dt;i++) {
  const now=i*dt,bpm=Math.floor(now/120)%2?96:124,phase=(now*bpm/60)%1;
  hit=phase<.16;
  off=phase>=.5 && phase<.59;
  c.interrupted=now%600>=596;
  const m=engine.tick(dt,params,now);
  assert.ok(Number.isFinite(m.features.intensity) && m.rhythm.n<=96);
  if(c.interrupted) {
    assert.equal(m.next,null);
    if(!m.events.transient) interruptions++;
  } else if(now%120>12) {
    valid++;
    if(m.confidence.tempo>=.62) {
      locked++;
      if(Math.abs(m.bpm-bpm)>2) error++;
    }
  }
  if(i%3750===0) maxHeap=Math.max(maxHeap,process.memoryUsage().heapUsed);
}
console.log({hours,elapsed:(performance.now()-start)/1000,coverage:locked/valid,
  error,interruptedTicks:interruptions,maxSampledHeapMiB:maxHeap/1048576,stats:engine.music.stats});
assert.ok(locked/valid>.9 && error/locked<.01);
