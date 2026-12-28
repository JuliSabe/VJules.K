import test from 'node:test';
import assert from 'node:assert/strict';
import { State } from '../src/core/State.js';
import { catalog,profile } from '../src/director/Profiles.js';
import { VisualClock,Score } from '../src/visual/Score.js';
import { works,studio,limits,isTheme,legacyCount,workAt,indexOfWork } from '../src/visual/Works.js';
import { serializeProject,applyProject } from '../src/core/Project.js';
import { sanitizePlaylist,SCENE_COUNT } from '../src/core/Playlist.js';
import { Artwork,layers } from '../src/visual/Artwork.js';
import { splitSheet } from '../src/visual/Organism.js';
import { harmonize,uniforms,frameCamera } from '../src/visual/Library.js';
import { PerspectiveCamera } from 'three';
import { LuminancePass } from '../src/core/Passes.js';
import { flashLimit } from '../src/visual/Works.js';
import { TRANSITION_MODES } from '../src/config/settings.js';
import { factoryLooks } from '../src/core/Looks.js';
import { AutoDirector } from '../src/core/AutoDirector.js';
import { rank } from '../src/director/Selection.js';

function signal() {
  return {features:{quality:1,intensity:.6,medium:.4,long:.3,trend:.2,spread:.1},
    bands:{sub:.4,bass:.6,lowMid:.7,mid:.6,highMid:.8,air:.3},rhythm:{syncopation:.4},
    confidence:{section:.8,phase:1,tempo:1,transient:1,phrase:1},events:{},section:'groove',time:1,next:1.02};
}

test('Star Voyage conserva la tecla 7 y el presupuesto cambia sin reconstruir el planeta',()=>{
  const w=workAt(6),a=new Artwork(w);
  assert.equal(indexOfWork('orbit'),6);
  assert.equal(a.index,6);
  a.init();
  const stars=a.group.children.find(o=>o.isPoints).geometry;
  const state={...State,artFrames:{}};
  a.budget(.2);
  a.update({state,aspect:16/9});
  const low=stars.drawRange.count;
  a.budget(1);
  a.update({state,aspect:16/9});
  assert.ok(low>0 && low<stars.drawRange.count && stars.drawRange.count<=w.budget.points);
  a.dispose();
  assert.equal(a.group.children.length,0);
});

test('AUTO encuadra por sección y conserva la duración medida al cambiar de velocidad',()=>{
  const m={...signal(),bpm:120,section:'break'},w=workAt(6),c=studio().orbit;
  const d=new AutoDirector({music:m});
  const s=d.state=Object.assign(Object.create(State),{curScene:6,mixAnimating:false,directorRate:1,auto:true});
  d.intensity=.5;
  const a=new Score(w,c.seed);
  a.view.shot=1;
  a.pending=true;
  a.advance(.1,m,c,s,d);
  assert.equal(a.view.shot,0);
  assert.equal(a.duration,8);
  s.directorRate=2;
  for(let i=0;i<40;i++)a.advance(.1,m,c,s,d);
  assert.ok(Math.abs(a.view.pan-.5)<.001);
  d.hold=true;
  const pan=a.view.pan;
  a.advance(.1,m,c,s,d);
  assert.equal(a.view.pan,pan);
  d.hold=false;
  m.section='climax';
  m.confidence.tempo=.3;
  a.pending=true;
  for(let i=0;i<42;i++)a.advance(.1,m,c,s,d);
  assert.equal(a.view.shot,2);
  assert.equal(a.duration,7);
});

test('un BPM disponible en demo o con señal insuficiente no sincroniza la cámara',()=>{
  for(const [status,quality] of [['demo',1],['interrupted',1],['active',.2]]){
    const m={...signal(),status,bpm:120};
    m.features.quality=quality;
    const a=new Score(workAt(6),701),d=new AutoDirector({music:m});
    d.state=Object.assign(Object.create(State),{curScene:6,mixAnimating:false,directorRate:1,auto:true});
    a.pending=true;
    a.advance(.1,m,studio().orbit,d.state,d);
    assert.equal(a.history.length,2);
    assert.equal(a.measured,false);
  }
});

test('movimiento de cámara en cero fija la posición y la focal incluso durante una subida',()=>{
  const cam=new PerspectiveCamera(60,16/9,.1,1000),w=works[1],v=new Score(w,w.seed).view;
  v.travel=0;
  frameCamera(cam,w,v);
  const position=cam.position.clone(),fov=cam.fov;
  Object.assign(v,{previous:0,shot:2,pan:.45,tide:.9,dolly:1,phrase:1});
  frameCamera(cam,w,v);
  assert.ok(position.equals(cam.position));
  assert.equal(cam.fov,fov);
  v.travel=1;
  frameCamera(cam,w,v);
  assert.ok(!position.equals(cam.position));
});

test('las nuevas obras entran en proyectos, perfiles sin temáticas y playlists',()=>{
  assert.equal(catalog.length,SCENE_COUNT);
  assert.ok(isTheme(12) && !isTheme(13));
  for(const [i,w] of works.entries()) {
    const scene=i+legacyCount;
    assert.equal(sanitizePlaylist({items:[{scene,bars:4}]}).items[0].scene,scene);
    assert.deepEqual(profile('ambient',{themes:false,scenes:[scene]},['mono']).scenes,[scene]);
    State.studio[w.id].seed=42;
  }
  const data=serializeProject();
  State.studio=studio();
  applyProject(data);
  assert.ok(works.every(w=>State.studio[w.id].seed===42));
  assert.equal(studio({atlas:{period:-2}}).atlas.period,8);
  assert.equal(studio({atlas:{focus:9}}).atlas.focus,-1);
  assert.deepEqual(limits({flash:4,strobe:-1,slew:2}),{flash:.6,strobe:0,slew:1});
});

test('la armonía monocroma conserva la jerarquía de valores sin modificar la paleta',()=>{
  const u=uniforms();
  State.setPalette('nacar');
  const before=State.palTgt.map(c=>c.clone());
  harmonize(u,State.palTgt,{harmony:3,light:.2,tide:.6,pigment:1,drive:.8,form:2});
  let prev=0;
  for(const key of ['ink','body','fire','paper']) {
    const c=u[key].value;
    assert.ok(c.r===c.g && c.g===c.b && c.r>prev);
    prev=c.r;
  }
  assert.deepEqual(State.palTgt,before);
});

test('simulación reproducible: historia acotada, pausa, dos canales y señal incierta',()=>{
  const clock=new VisualClock(), m=signal();
  const s=Object.assign(Object.create(State),{sceneA:13,sceneB:15,curScene:13,manualMotion:true,
    artFrames:{},auto:false,studio:studio(),live:{frozen:false},blackout:false});
  const score=new Score(works[0],works[0].seed);
  m.events.transient=true;
  m.confidence.transient=m.confidence.phase=0;
  clock.advance(.05,s,m);
  score.advance(.05,m,s.studio.atlas,s);
  const v=s.artFrames[13];
  assert.equal(v.strike+v.anticipation,0);
  assert.ok(s.artFrames[15].birds.length===256*6);
  m.confidence.transient=m.confidence.phase=1;
  s.sceneB=-1;
  for(let i=0;i<6300;i++) {
    m.events.transient=i%15===0;
    clock.advance(1/30,s,m);
    score.advance(1/30,m,s.studio.atlas,s);
  }
  assert.deepEqual(score.view,v);
  assert.ok(v.birds.every(n=>Math.abs(n)<30) && v.wave.every(n=>Math.abs(n)<5));
  assert.equal(score.history.length,6);
  assert.ok(new Set(score.history).size>=5);
  const before=structuredClone(v);
  s.live.frozen=true;
  clock.advance(.05,s,m);
  assert.deepEqual(before,v);
});

test('composición, cámaras, presupuesto y liberación de geometrías en los tres niveles',()=>{
  for(const [index,w] of works.entries()) {
    assert.ok(w.layers.every(k=>typeof layers[k]==='function'));
    assert.ok(w.transitions.every(id=>TRANSITION_MODES.some(mode=>mode.id===id)));
    assert.equal(factoryLooks(index+legacyCount).length,3);
    const a=new Artwork(w,index),cam=new PerspectiveCamera(60,16/9,.1,1000);
    a.init();
    const geometry=new Set(),disposed=new Set();
    a.group.traverse(o=>{
      if(!o.geometry) return;
      geometry.add(o.geometry);
      o.geometry.addEventListener('dispose',()=>disposed.add(o.geometry));
    });
    for(const detail of [.2,.55,1]) {
      a.budget(detail);
      for(let i=0;i<w.forms.length;i++) {
        a.view.form=i;
        a.view.shot=i%w.shots.length;
        a.update({state:State,aspect:cam.aspect});
        a.directCamera(cam);
        assert.ok(cam.position.toArray().every(Number.isFinite));
        a.group.traverse(o=>{
          if(o.isInstancedMesh) {
            assert.ok(o.count<=o.instanceMatrix.count);
            assert.ok(o.instanceMatrix.array.every(Number.isFinite));
          }
        });
      }
    }
    a.dispose();
    assert.equal(a.group.children.length,0);
    assert.equal(disposed.size,geometry.size);
  }
});

test('las suturas abren y cierran un agujero sin reasignar la malla',()=>{
  const g=splitSheet(10,44),buf=g.index.array,base=buf.slice();
  g.userData.split(true);
  assert.equal(new Set(buf).size,new Set(base).size+43);
  assert.ok(buf.every(i=>i<g.attributes.position.count));
  g.userData.split(false);
  assert.equal(buf,g.index.array);
  assert.deepEqual(buf,base);
  g.dispose();
});

test('solo una frase fiable adelanta la forma; el director puede retenerla',()=>{
  const m=signal(),w=works[1],c=studio().bloom;
  const a=new Score(w,c.seed);
  const d=new AutoDirector({music:m});
  Object.assign(d,{state:Object.assign(Object.create(State),{curScene:14,mixAnimating:false,directorRate:1,auto:true})});
  for(let i=0;i<200;i++) a.advance(.1,m,c,d.state,d);
  m.events.phrase=true;
  m.confidence.phrase=.2;
  a.advance(.1,m,c,d.state,d);
  assert.equal(a.history.length,1);
  d.hold=true;
  m.confidence.phrase=1;
  a.advance(.1,m,c,d.state,d);
  assert.equal(a.history.length,1);
  d.hold=false;
  a.advance(.1,m,c,d.state,d);
  assert.equal(a.history.length,2);
  assert.equal(a.view.morph,0);
  assert.equal(d.memory.writes,1);
  assert.notEqual(a.view.from,a.view.to);
});

test('la reserva temática exige un acento y respeta el enfriamiento',()=>{
  const d=new AutoDirector({music:signal()});
  const p=profile('multi',{scenes:[0,12]},['mono']);
  d.state=Object.assign(Object.create(State),{shows:{selected:'multi',profiles:{multi:p}},curScene:0});
  d.music.level=.5;
  assert.equal(rank(d,SCENE_COUNT),undefined);
  d.music.section='climax';
  assert.equal(rank(d,SCENE_COUNT),12);
  d.lastTheme=d.now;
  assert.equal(rank(d,SCENE_COUNT),undefined);
});

test('el límite local sobrevive al show; el historial se invalida al reactivarse',()=>{
  const pass=new LuminancePass();
  pass.configure(.9,1/60);
  assert.ok(pass.enabled && pass.uniforms.uAmt.value<.03);
  pass._needsClear=false;
  pass.configure(0,.05);
  assert.equal(pass.enabled,false);
  pass.configure(.4,.05);
  assert.equal(pass._needsClear,true);
  pass.dispose();
  State.limits=limits({flash:.04,strobe:0,slew:.8});
  applyProject({...serializeProject(),limits:{flash:.6}});
  assert.equal(flashLimit(State),.04);
  assert.equal(flashLimit({...State,blackout:true}),0);
  assert.equal(flashLimit({...State,safety:{flash:0}}),0);
});
