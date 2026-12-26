import test from 'node:test';
import assert from 'node:assert/strict';
import { SpectrumAnalyzer } from '../src/audio/SpectrumAnalyzer.js';
import { defaultParams } from '../src/config/settings.js';
import { TempoTracker } from '../src/audio/TempoTracker.js';
import { AudioEngine } from '../src/audio/AudioEngine.js';
import { MusicStructure } from '../src/audio/MusicStructure.js';
import { MusicReading } from '../src/director/Music.js';
import { evalSource } from '../src/core/Modulators.js';

function fixture() {
  const input={hz:1500,db:-25,amp:.1};
  const c={ready:true,mode:'line',sourceId:1,audioCtx:{sampleRate:48000,state:'running'},
    timeData:new Float32Array(4096),freqData:new Uint8Array(2048),
    analyser:{
      getFloatTimeDomainData(td) { td.fill(input.amp); },
      getFloatFrequencyData(fd) {
        fd.fill(-Infinity);
        fd[Math.round(input.hz*4096/48000)]=input.db;
      }
    }};
  const a=new SpectrumAnalyzer(c),p=defaultParams();
  const run=(n=1)=>{while(n--) a.update(1/60,p);};
  return {a,c,input,run,f:a.features};
}

test('centroide, potencia relativa, cambio de ganancia sin ataque y contraste espectral',()=>{
  const {input,run,f}=fixture();
  run(120);
  assert.ok(Math.abs(f.centroid-1500)<1 && f.relative.mid>.99);
  input.db-=20;
  input.amp/=10;
  run(30);
  assert.equal(f.onset,0);
  assert.ok(f.dynamicDb>15);
  input.db+=20;
  input.amp*=10;
  run();
  assert.equal(f.onset,0);
  input.hz=94;
  run();
  assert.ok(f.kick>.7 && f.flux>.1);
  run(60);
  assert.ok(f.relative.bass>.99);
});

test('saturación, corte y retorno sin reutilizar espectro ni eventos',()=>{
  const {c,input,run,f}=fixture();
  input.amp=1;
  run(60);
  assert.equal(f.status,'clipping');
  assert.ok(f.quality<.2);
  c.interrupted=true;
  run(70);
  assert.equal(f.status,'interrupted');
  assert.equal(f.quality,0);
  c.interrupted=false;
  input.amp=.1;
  run(100);
  assert.equal(f.status,'ok');
  assert.equal(f.onset,0);
});

function sequence(tempo,bpm,start,seconds,pattern) {
  const features={quality:1,status:'ok'}, analyzer={features};
  let beats=0,off=0,bars=0,phrases=0,maxError=0;
  for(let i=0,last=-1;i<seconds*60;i++) {
    const now=start+i/60, step=Math.floor(i*bpm/1800+1e-8);
    features.onset=features.kick=0;
    if(step!==last) {
      [features.onset,features.kick]=pattern(step);
      last=step;
    }
    tempo.update(1/60,analyzer,{audioActive:true,now});
    const r=tempo.rhythm;
    beats+=+r.beat; off+=+r.offbeat; bars+=+r.bar; phrases+=+r.phrase;
    if(i>seconds*45 && r.next) {
      const pos=(r.next-start)*bpm/60;
      maxError=Math.max(maxError,Math.abs(pos-Math.round(pos))*60/bpm);
    }
  }
  return {beats,off,bars,phrases,maxError};
}

test('grave alineado sin ataque de banda ancha confirma una vez; ganancia y reloj solos no alcanzan',()=>{
  const t=new TempoTracker({bpm:120});
  const f={quality:1,status:'ok',power:new Float64Array(6)};
  const hits=[];
  for(let n=0;n<60*30;n++){
    const i=Math.floor(n/30);
    f.onset=f.kick=0;
    f.power.fill(1);
    f.pulseStrength=0;
    if(n%30===0 || n%30===2){
      if(i<40) f.power[1]=40;
      else if(i<50) f.power.fill(40);
      if(i<50) f.pulseStrength=.35;
    }
    t.update(1/60,{features:f},{audioActive:true,now:n/60});
    if(t.rhythm.beat) hits.push(i);
  }
  assert.ok(hits.length>=20);
  assert.equal(new Set(hits).size,hits.length);
  assert.ok(hits.every(i=>i<40));
});

test('pulsos sin grave, subdivisiones y transición de 96 a 138 BPM',()=>{
  const tempo=new TempoTracker();
  const first=sequence(tempo,96,0,18,i=>i%2?[.55,0]:[1,.9]);
  assert.ok(Math.abs(tempo.bpm-96)<2 && first.off>10 && first.beats>12,JSON.stringify([tempo.bpm,first]));
  const second=sequence(tempo,138,18,20,i=>i%2?[0,0]:[1,0]);
  assert.ok(Math.abs(tempo.bpm-138)<2 && second.maxError<.04);
  assert.equal(tempo.rhythm.meter,0);
  sequence(tempo,120,38,4,()=>[0,0]);
  assert.equal(tempo.confidence,0);
  assert.equal(tempo.rhythm.next,null);
});

test('acentos ternarios y frases repetidas; pulso regular sin acentos no impone compás',()=>{
  const t=new TempoTracker();
  const result=sequence(t,120,0,36,i=>i%2?[0,0]:[1,i%24===0?1:i%6===0?.65:0]);
  assert.equal(t.rhythm.meter,3);
  assert.ok(result.bars>8 && result.phrases>=2);
});

test('síncopas con tiempos ausentes y acentos desplazados',()=>{
  for(const mask of ['10110010','10101011','10011010']) {
    const t=new TempoTracker();
    const result=sequence(t,100,0,30,i=>mask[i%8]==='0'?[0,0]:[1,i%2?0:.8]);
    assert.ok(t.locked && Math.abs(t.bpm-100)<2 && result.off>=6,mask);
    assert.ok(t.rhythm.syncopation>.08);
  }
});

test('transitorios irregulares sin rejilla: cero predicciones en dos minutos',()=>{
  const t=new TempoTracker();
  let seed=9;
  for(let i=0;i<7200;i++) {
    seed=seed*16807%2147483647;
    const features={onset:seed%29===0?1:0,kick:0,quality:1};
    t.update(1/60,{features},{audioActive:true,now:i/60});
    assert.equal(t.rhythm.next,null);
  }
});

test('lectura compartida, recuperación, MIDI y envolventes preservan el kick visual',()=>{
  const {c,input}=fixture(), a=new AudioEngine(c), params=defaultParams(), reader=new MusicReading();
  const view=a.music;
  let time=0;
  const step=()=>{
    time+=1/60;
    a.tick(1/60,params,time);
    reader.update(1/60,a,{}, {music:'multi'});
  };
  for(let i=0;i<600;i++) {
    input.hz=i%30<6?90:1200;
    input.amp=i%30<6?.3:.06;
    step();
  }
  assert.equal(a.music,view);
  assert.ok(view.stats.attacks>5);
  assert.equal(reader.confidence,view.confidence.tempo);
  for(const shape of ['short','medium','long','intensity','attack','spread'])
    assert.equal(evalSource({source:'envelope',shape},0,a),view.features[shape]);
  assert.equal(evalSource({source:'envelope',shape:'kick'},0,a),a.kick);
  c.interrupted=true;
  step();
  assert.equal(view.status,'interrupted');
  assert.equal(view.confidence.tempo,0);
  assert.equal(view.events.beat,false);
  assert.equal(view.next,null);
  c.interrupted=false;
  a.tempo.setMidiBpm(119,time);
  step();
  assert.equal(view.source,'midi');
  assert.equal(view.bpm,119);
  assert.ok(view.next>time);
  a.resetCalibration();
  step();
  assert.equal(view.stats.beats,0);
});

test('estructura con señal: contraste sostenido, un drop, clímax, transición y corte',()=>{
  const m=new MusicStructure(),f={status:'ok',quality:1,short:.4,medium:.4,intensity:.4,
    trend:0,density:2,centroid:1200,spread:.05,attack:0,flux:.02,onset:0};
  const rhythm={regularity:.9,stability:.9};
  const a={sourceKey:'line:2',tempo:{rhythm},features:f,raw:{mid:.32,lowMid:.28}};
  let drops=0;
  function run(n,bass,treble,kick) {
    Object.assign(a.raw,{bass,sub:bass,highMid:treble,air:treble});
    for(let i=0;i<n*32;i++) {
      a.kick=i%32===0?kick:0;
      f.onset=a.kick;
      m.update(1/64,120,a);
      drops+=+m.dropNow;
    }
    return m.section;
  }
  assert.equal(run(18,.6,.25,.8),'groove');
  Object.assign(f,{short:.18,density:.4,trend:-.12});
  assert.equal(run(5,.03,.12,0),'break');
  for(const h of [.2,.35,.5,.67]) run(1,.03,h,0);
  assert.equal(m.section,'build');
  Object.assign(f,{attack:1,trend:.1,short:.72,density:4,intensity:.86});
  assert.equal(run(1,.8,.4,.9),'drop');
  assert.equal(run(7,.8,.4,.9),'climax');
  assert.equal(drops,1);
  Object.assign(rhythm,{regularity:.2,stability:.1});
  Object.assign(f,{attack:0,trend:0,short:.42,centroid:5500,density:5});
  assert.equal(run(3,.4,.4,0),'transition');
  f.status='interrupted';
  assert.equal(run(1,.4,.4,0),'silence');
});
