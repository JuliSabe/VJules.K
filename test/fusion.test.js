import test from 'node:test';
import assert from 'node:assert/strict';
import { FusionScore,applyRecipe,fusionConfig,recipes,savedFusions,stabilize,fusionMode,setFusionMode,recallFusion } from '../src/visual/Fusion.js';
import { Looks,captureLook } from '../src/core/Looks.js';
import { FusionRuntime } from '../src/visual/FusionRuntime.js';
import { portUniforms } from '../src/visual/FusionShader.js';
import { State } from '../src/core/State.js';
import { serializeProject,applyProject } from '../src/core/Project.js';

const song=()=>({section:'groove',status:'ok',events:{phrase:true},confidence:{section:.8,phrase:.9,kick:.7},
  features:{intensity:.55,quality:1}});

test('Apagado corta el cuadro de composición, conserva ajustes y no detiene al Director',()=>{
  const s={auto:true,fusion:fusionConfig()},score=new FusionScore(),d={intensity:.7};
  const tick=()=>s.fusionFrame=score.advance(.1,s.fusion,song(),d,'bloom');
  assert.equal(fusionMode(s.fusion),'off');
  setFusionMode(s,'auto','bloom');
  s.fusion.locks.subject=true;
  for(let i=0;i<150;i++)tick();
  assert.ok(score.target);
  const flow=s.fusionFrame.flow;
  setFusionMode(s,'manual');
  assert.equal(s.fusion.flow,flow);
  for(let i=0;i<150;i++)tick();
  assert.equal(score.target,null);
  assert.ok(s.fusionFrame.hit>0);
  setFusionMode(s,'off');
  assert.equal(s.fusionFrame,null);
  assert.equal(s.auto,true);
  for(let i=0;i<150;i++)assert.equal(tick(),null);
  assert.equal(score.frame.hit,0);
  s.fusion=fusionConfig(s.fusion);
  setFusionMode(s,'auto');
  assert.equal(s.fusion.flow,flow);
  assert.ok(s.fusion.locks.subject);
  d.fusionVariation=s.fusion;
  tick();
  assert.ok(score.target);
  assert.equal(d.fusionVariation,null);
});

test('los looks y el banco no cambian el modo elegido ni reactivan una composición apagada',()=>{
  const original=State.fusion;
  try{
    State.fusion=fusionConfig({enabled:true,flow:.8});
    const look=captureLook('Dirigido');
    State.fusion=fusionConfig({flow:.2});
    new Looks().start(look,true);
    assert.equal(fusionMode(State.fusion),'off');
    assert.equal(State.fusion.flow,.2);
    setFusionMode(State,'manual');
    new Looks().start(look,true);
    assert.equal(fusionMode(State.fusion),'manual');
    assert.equal(State.fusion.flow,.8);
    assert.equal(fusionMode(recallFusion(look.fusion,State.fusion)),'manual');
    State.fusion=fusionConfig({enabled:true,amount:0});
    setFusionMode(State,'off');
    setFusionMode(State,'manual');
    assert.equal(State.fusion.amount,0);
    assert.equal(State.fusion.material,0);
  }finally{State.fusion=original;}
});

test('el banco conserva A/B y bloqueos y rechaza índices y magnitudes inválidos',()=>{
  State.fusion=fusionConfig({locks:{flow:true},flow:.64});
  applyRecipe(State.fusion,recipes[0]);
  State.fusions=[{scene:19,b:18,fade:.6,name:'Tinta',config:State.fusion}];
  const data=serializeProject();
  State.fusion.flow=0;
  applyProject(data);
  assert.equal(State.fusion.flow,.64);
  assert.deepEqual(State.fusions[0].config,State.fusion);
  assert.equal(State.fusions[0].fade,.6);
  assert.equal(State.fusions[0].b,18);
  assert.deepEqual(savedFusions([null,{scene:20,name:'X'}],20),[]);
  assert.equal(fusionConfig({flow:Infinity}).flow,0);
  assert.equal(fusionConfig({lines:2}).lines,1);
});

test('AUTO respeta bloqueos y estabilizar conserva las intensidades interpoladas',()=>{
  const c=fusionConfig({locks:{lines:true,material:true},lines:.25,material:3});
  applyRecipe(c,recipes[1]);
  const score=new FusionScore(),m=song(),director={intensity:.8};
  const tick=()=>score.advance(.05,c,m,director,'bloom');
  for(let i=0;i<300;i++)tick();
  assert.ok(score.target);
  assert.equal(score.frame.lines,.25);
  assert.equal(score.frame.weights[3],1);
  const flow=score.frame.flow;
  stabilize(c,score.frame);
  for(let i=0;i<300;i++)tick();
  assert.equal(score.target,null);
  assert.equal(score.frame.flow,flow);
});

test('DEMO, silencio, ensayo seco y señal interrumpida no producen acentos ni decisiones',()=>{
  for(const mode of ['demo','silence','dry','interrupted']){
    const score=new FusionScore(),m=song(),c=fusionConfig({enabled:true});
    if(mode==='silence')m.section=mode;
    else if(mode!=='dry')m.status=mode;
    for(let i=0;i<800;i++)score.advance(.05,c,m,{},'fase',mode==='dry');
    assert.equal(score.frame.hit+score.frame.phrase+score.frame.energy,0);
    assert.equal(score.target,null);
  }
});

test('AUTO conserva las otras rutas al editar, fijar y pausar durante la mezcla',()=>{
  const score=new FusionScore(),m=song(),c=fusionConfig({enabled:true});
  const d={intensity:.6};
  m.bpm=120;m.confidence.tempo=.9;m.events={};
  const tick=()=>score.advance(.05,c,m,d,'bloom');
  tick();
  d.fusionVariation=c;
  for(let i=0;i<25;i++)tick();
  assert.equal(score.blend,3);
  const before=score.target;
  c.locks.subject=true;
  c.flow=.73;
  const start=score.frame.light;
  for(let i=0;i<24;i++)tick();
  assert.equal(score.target,before);
  assert.ok(Math.abs(score.frame.flow-.73)<.002);
  assert.ok(score.frame.light>start);
  c.flow=0;
  for(let i=0;i<24;i++)tick();
  assert.ok(score.frame.flow<.002);
  d.hold=true;
  const light=score.frame.light;
  for(let i=0;i<60;i++)tick();
  assert.equal(score.frame.light,light);
});

test('AUTO filtra secciones fugaces y recupera el motivo sólo dentro del mismo tema',()=>{
  const score=new FusionScore(),m=song(),c=fusionConfig({enabled:true});
  const d={intensity:.6,track:{number:1},p:{coherence:.8},fusionVariation:c};
  m.events={};
  const advance=n=>{for(let i=0;i<n;i++)score.advance(.1,c,m,d,'bloom');};
  advance(125);
  const first=score.target.name;
  m.section='break';advance(3);
  assert.equal(score.history.length,1);
  advance(120);
  assert.notEqual(score.target.name,first);
  m.section='groove';advance(12);
  assert.equal(score.target.name,first);
  d.track.number++;advance(1);
  assert.equal(score.motif,null);
});

test('los dos consumidores leen la misma simulación y se desconectan al desactivar',()=>{
  const runtime=new FusionRuntime(),a=portUniforms(),b=portUniforms();
  const source={fluid:{value:{}},dye:{value:{}}};
  const c=fusionConfig();
  applyRecipe(c,recipes[0]);
  const v=new FusionScore().advance(.02,c,song());
  runtime.prepare(null,v,.02,1,1,source);
  runtime.bind(a);runtime.bind(b);
  assert.equal(a.fxVelocity.value,source.fluid.value);
  assert.equal(b.fxDye.value,a.fxDye.value);
  assert.equal(runtime.sim,undefined);
  runtime.prepare(null,null,.02,1,1);
  runtime.bind(a);
  assert.equal(a.fxDye.value,null);
  assert.equal(a.fxFlow.value,0);
});
