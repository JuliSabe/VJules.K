import test from 'node:test';
import assert from 'node:assert/strict';
import { BoxGeometry } from 'three';
import { fragmentGeometry } from '../src/visual/Fragments.js';
import { Score } from '../src/visual/Score.js';
import { studies } from '../src/visual/Studies.js';
import { workConfig,indexOfWork } from '../src/visual/Works.js';
import { AudioEngine } from '../src/audio/AudioEngine.js';
import { factoryLooks } from '../src/core/Looks.js';
import { MidiController } from '../src/input/MidiController.js';
import { State } from '../src/core/State.js';

test('MIDI sigue el canal seleccionado sin agregar campos a las obras previas',()=>{
  const midi=new MidiController();
  midi.pickupEnabled=false;
  const prev=State.curScene,before=State.studio.exilio.force;
  try {
    State.curScene=16;
    midi.applyCC('art.force',.5);
    midi.applyRelative('art.force',16);
    assert.equal(State.studio.exilio.force,.75);
    State.curScene=13;
    midi.applyCC('art.force',.2);
    assert.equal(State.studio.atlas.force,undefined);
    assert.equal(State.studio.exilio.force,.75);
  } finally {
    State.curScene=prev;
    State.studio.exilio.force=before;
  }
});

test('cada triángulo de una malla ajena conserva el centro para la reconstrucción',()=>{
  const box=new BoxGeometry(3,4,5);
  for(const source of [box,box.toNonIndexed()]) {
    const g=fragmentGeometry(source);
    assert.equal(g.index,null);
    assert.ok(!source.attributes.anchor);
    const {position:p,anchor:a}=g.attributes;
    for(let i=0;i<p.count;i+=3) for(const get of ['getX','getY','getZ']) {
      const expected=(p[get](i)+p[get](i+1)+p[get](i+2))/3;
      for(let k=0;k<3;k++) assert.ok(Math.abs(a[get](i+k)-expected)<1e-6);
    }
  }
});

test('ataque, contratiempo, caída y reposo se separan sin un BPM fijo',()=>{
  const m=new AudioEngine({}).music;
  Object.assign(m.features,{quality:1,intensity:.68,trend:.2,medium:.4,long:.4});
  Object.assign(m.confidence,{tempo:0,section:.9,transient:.88,kick:.85,offbeat:.78});
  m.section='groove';
  const state={manualMotion:true,visual:{params:{speed:1}}};
  for(const [i,w] of studies.entries()){
    const score=new Score(w,w.seed),v=score.view,c=workConfig(w);
    const scene=[16,17,18,19,4][i];
    assert.equal(indexOfWork(w.id),scene);
    assert.deepEqual(factoryLooks(scene).map(l=>l.art.mood),[10,0,11]);
    const tick=()=>score.advance(.016,m,c,state);
    m.events={transient:true,drop:true};
    m.status='demo';tick();
    assert.equal(v.impact+v.releaseWave,0);
    m.status='ok';tick();
    assert.ok(v.impact>.25&&v.releaseWave>.8);
    m.events={offbeat:true};tick();
    assert.ok(v.counter>.12);
    state.dryRun=true;
    for(let n=0;n<250;n++) tick();
    assert.ok(v.impact<.001&&v.counter<.001&&v.drive<.09);
    state.dryRun=false;
    for(const k of ['cut','force','tempoTime','tint','metallic','lens','drive']) assert.ok(Number.isFinite(v[k]),k);
  }
});
