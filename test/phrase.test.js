import test from 'node:test';
import assert from 'node:assert/strict';
import { TempoTracker } from '../src/audio/TempoTracker.js';
import { advanceTimeline } from '../src/director/Timeline.js';
import { PhraseTracker } from '../src/audio/PhraseTracker.js';
import { Arrangement } from '../src/audio/Arrangement.js';

test('contraste sin rejilla: exige persistencia, ignora ganancia, golpes sueltos y cortes',()=>{
  for(const mode of ['arrangement','gain','accent','gap','silence']){
    const a=new Arrangement(),events=[];
    for(let i=0;i<400;i++){
      const after=i>=200;
      const change=after && (mode!=='accent'||i<210);
      const power=[1,1,1,1,1,1].map((x,b)=>change && (b>2 || mode==='gain')?100:x);
      const status=mode==='gap' && i===200?'interrupted':'ok';
      const quality=mode==='silence' && i>=190 && i<220?0:1;
      if(a.sample(.02,{power,status,quality})>.6)events.push(i);
    }
    if(mode==='arrangement')assert.ok(events.length && events[0]>=279);
    else assert.deepEqual(events,[],mode);
  }
});

test('cambio sostenido de arreglo sin inferir una frase repetida ni reaccionar al volumen',()=>{
  for(const mode of ['arrangement','gain','single']){
    const tracker=new PhraseTracker();
    const events=[];
    for(let n=0;n<32*30;n++){
      const i=Math.floor(n/30);
      const high=i>=16 && (mode!=='single'||i===16);
      const power=Array.from({length:6},(_,b)=>high && (mode==='gain'||b>=3)?100:1);
      assert.equal(tracker.sample({beats:n/30,bpm:120},{power}),false);
      if(tracker.boundary>.6) events.push(i);
    }
    assert.equal(events.length,mode==='arrangement'?1:0,mode);
  }
});

// El mismo bombo en todos los tiempos. El motivo de los agudos empieza
// desplazado tres tiempos respecto del arranque del transporte.
function passage(mode,manual=false) {
  const t=new TempoTracker({bpm:120});
  if(manual) t.setBpm(120);
  const hits=[],features={quality:1,status:'ok',power:new Float64Array(6)};
  let seed=73;
  for(let tick=0;tick<128*30;tick++){
    const beat=Math.floor(tick/30);
    features.onset=features.kick=tick%30===0?1:0;
    if(tick%30===0) for(let b=0;b<6;b++){
      seed=seed*16807%2147483647;
      features.power[b]=mode==='noise'?10**(seed/1e9):
        mode==='gain'?1+beat%16:mode==='bar'?1+10*+(beat%4===0 && b>2):
        beat%16===3 && b>1?30:1;
    }
    t.update(1/60,{features},{audioActive:true,now:tick/60});
    if(t.rhythm.phrase) hits.push(beat);
  }
  return {hits,t};
}
test('frase por timbre con pulso plano, sin inventar compás, en automático y con tempo manual',()=>{
  for(const manual of [false,true]){
    const {hits,t}=passage('motif',manual);
    assert.ok(hits.length>=4);
    assert.deepEqual(hits,[...new Set(hits)]);
    assert.ok(hits.every(i=>i%16===3));
    assert.equal(t.phrases.period,16);
    assert.equal(t.rhythm.meter,0);
    t.update(.02,{features:{quality:0,status:'interrupted'}},{audioActive:true,now:64});
    assert.equal(t.phrases.count,0);
  }
});
test('volumen, ruido y un compás idéntico repetido no bastan para declarar frases',()=>{
  for(const mode of ['noise','gain','bar']) assert.deepEqual(passage(mode).hits,[],mode);
});
test('AUTO deja entrar una frase al vencer la escena aunque el look sea reciente',()=>{
  const d={state:{curScene:4,autoScenes:true,params:{autoEvery:30}},music:{section:'groove',signal:1,energy:.4,level:.5,confidence:.9},
    p:{hours:1,response:1,intensity:.75,speed:1,minutes:1,scenes:[4,18]},targets:{},
    timer:1,age:63,elapsed:80,lastRest:0,barRate:1,intensity:.5,rate:1,blocked:()=>false};
  assert.equal(advanceTimeline(d,.016),undefined);
  d.music.phrase=true;
  assert.equal(advanceTimeline(d,.016),'scene');
  d.music.candidate='build';
  assert.equal(advanceTimeline(d,.016),undefined);
});
