import test from 'node:test';
import assert from 'node:assert/strict';
import { FusionScore,applyRecipe,fusionConfig,recipes,savedFusions,stabilize } from '../src/visual/Fusion.js';
import { FusionRuntime } from '../src/visual/FusionRuntime.js';
import { portUniforms } from '../src/visual/FusionShader.js';
import { State } from '../src/core/State.js';
import { serializeProject,applyProject } from '../src/core/Project.js';

const song=()=>({section:'groove',status:'ok',events:{phrase:true},confidence:{section:.8,phrase:.9,kick:.7},
  features:{intensity:.55,quality:1}});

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
