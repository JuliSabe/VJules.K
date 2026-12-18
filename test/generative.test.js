import test from 'node:test';
import assert from 'node:assert/strict';
import { configuration, Sequence, waveSpec, generators, generatorState, restoreGenerators } from '../src/generative/Composition.js';
import { CoreCrystalGPU } from '../src/scenes/CoreCrystalGPU.js';
import { TorusKnotGPU } from '../src/scenes/TorusKnotGPU.js';
import { SynthOceanGPU } from '../src/scenes/SynthOceanGPU.js';
import { styles } from '../src/generative/styles.js';
import { WaveMatrixGPU } from '../src/scenes/WaveMatrixGPU.js';
import { State, PALETTES } from '../src/core/State.js';
import { graphics, pixelRatio, profileKey } from '../src/config/graphics.js';
import { FrameMetrics } from '../src/core/FrameMetrics.js';
import { soakOptions } from '../src/core/Soak.js';
import { OutputSync } from '../src/core/OutputSync.js';
import { serializeProject, applyProject } from '../src/core/Project.js';
import { Looks, captureLook } from '../src/core/Looks.js';
import { applyCommand, ShowControl } from '../src/generative/ShowControl.js';
import { particleGrid, particleBox } from '../src/generative/Field.js';

test('entradas: un solo impacto por flanco, comandos validados y director opcional',()=>{
  const state={...State,curScene:2,wave:configuration(),waveTime:0};
  const source={kick:.9,energy:.5,structure:{section:'groove',dropNow:false}};
  const show=new ShowControl({decide:m=>m.drop && {type:'configure',id:'wave',values:{seconds:-15}}});
  show.advance(.02,state,source);
  assert.equal(state.shockAge,0);
  show.advance(.02,state,source);
  assert.equal(state.shockAge,.02);
  assert.equal(state.waveTime,.04);
  assert.equal(applyCommand(state,{type:'restart',id:'otra'}),false);
  source.structure.dropNow=true;
  show.advance(.02,state,source);
  assert.equal(state.wave.seconds,15);
  assert.equal(state.waveTime,0);
  assert.equal(state.wave.seed,1986);
});

test('la distribución es reproducible y un prefijo Eco cubre los cuatro cuadrantes',()=>{
  const a=particleGrid(256,96,42), b=particleGrid(256,96,42);
  assert.deepEqual(a.attributes.aSeed.array,b.attributes.aSeed.array);
  const quadrants=[0,0,0,0], pos=a.attributes.position.array;
  for (let k=0;k<16384*3;k+=3) quadrants[Number(pos[k]>0)*2+Number(pos[k+2]>0)]++;
  assert.ok(quadrants.every(n=>n>4000));
  const c=particleBox(64,501,[-1,-2,-3],[2,4,6],.9);
  const d=particleBox(64,501,[-1,-2,-3],[2,4,6],.9);
  assert.deepEqual(c.attributes.position.array,d.attributes.position.array);
  for (const geo of [a,b,c,d]) geo.dispose();
});

test('contrato: acota entradas y mantiene la opción original',()=>{
  assert.deepEqual(configuration({style:'constructor',seconds:0,seed:1e20}),
    {style:'electronica',seconds:15,seed:4294967295});
  assert.deepEqual(configuration({style:'original',seconds:500,seed:-1}),
    {style:'original',seconds:120,seed:0});
  assert.equal(new Sequence().sample(configuration({style:'original'}),123),null);
  assert.equal(profileKey('__proto__'),'balanced');
});

test('8 horas simuladas por estilo: historia acotada, compatibilidad, continuidad y reconexión',()=>{
  for (const style of Object.keys(styles)) {
    const config=configuration({style,seconds:15,seed:42});
    const seq=new Sequence(), seen=new Set();
    let last, before;
    for (let t=0;t<28800;t+=15) {
      const {from,to,mix}=seq.sample(config,t);
      if (last) assert.equal(from,last);
      assert.equal(mix,0);
      assert.ok(seq.history.length<=12);
      assert.ok(waveSpec.compatible[to.shape].includes(to.camera));
      assert.ok(PALETTES[to.palette]);
      for (const k of ['camera','shape','palette']) {
        assert.notEqual(to[k],from[k]);
        assert.notEqual(to[k],before?.[k]);
      }
      if (t<900) seen.add(to.shape);
      before=from;
      last=to;
      assert.ok(seq.sample(config,t+14.999).mix>.99999);
    }
    assert.equal(seen.size,5);
    const late=new Sequence().sample(config,28799.999);
    assert.deepEqual(late.to,seq.to);
    assert.deepEqual(late.from,seq.from);
    assert.deepEqual(seq.sample(config,30).to,new Sequence().sample(config,30).to);
    assert.notDeepEqual(seq.to,new Sequence().sample({...config,seed:43},30).to);
  }
});

test('Wave Matrix reutiliza buffers por 15 minutos simulados; Eco reduce grilla y partículas',()=>{
  const wave=new WaveMatrixGPU();
  wave.setProfile(graphics.high);
  wave.init();
  wave.registerClouds();
  wave.budget(1);
  const geo=wave.points.geometry, grid=wave.grid.geometry;
  const frame={state:{...State,wave:configuration()},time:0,
    analyzer:{bands:{sub:.2,bass:.5,mid:.4,air:.7},kick:.2,tension:.3}};
  assert.equal(geo.drawRange.count,65536);
  assert.equal(grid.index.count/3,51200);
  const forms=new Set();
  for(let i=0;i<900*30;i++) {
    frame.time=frame.state.waveTime=i/30;
    wave.update(frame);
    forms.add(wave.field.uFrom.value.x);
    assert.equal(wave.points.geometry,geo);
    assert.equal(wave.grid.geometry,grid);
    assert.ok(Number.isFinite(wave.camBase.z));
  }
  assert.equal(forms.size,5);
  let disposed=0;
  grid.addEventListener('dispose',()=>disposed++);
  wave.setProfile(graphics.eco);
  wave.budget(graphics.eco.points);
  assert.equal(geo.drawRange.count,16384);
  assert.equal(wave.grid.geometry.index.count/3,8192);
  assert.equal(wave.mat.uniforms.uMorph,wave.gridMat.uniforms.uMorph);
  assert.equal(disposed,1);
  for(const obj of [wave.grid.geometry,geo,wave.gridMat,wave.mat]) obj.addEventListener('dispose',()=>disposed++);
  wave.dispose();
  assert.equal(disposed,5);
  assert.equal(wave.group.children.length,0);
});

test('envío y recepción reales del paquete de show conservan la fase sin render del control',()=>{
  const tx=Object.create(OutputSync.prototype), rx=Object.create(OutputSync.prototype);
  const oldLocation=globalThis.location;
  try {
    globalThis.location={origin:'http://localhost'};
    const spring={pos:0};
    const analyzer=()=>({bands:{},springs:{swayX:spring,swayY:spring,zoom:spring,punch:spring}});
    let packet;
    Object.assign(tx,{analyzer:analyzer(),outWin:{postMessage:m=>{packet=structuredClone(m);}},
      strobe:{style:{}},lastSend:-Infinity,lastOvCheck:Infinity,ovSent:1,ovVer:1});
    Object.assign(rx,{analyzer:analyzer(),engine:{applyRemoteMix(){},scenes:Array(13),resetAdaptive(){}},
      strobe:tx.strobe,stage:{classList:{toggle(){}}}});
    const config=configuration({style:'retro',seed:287});
    for (const spec of generators) {
      State[spec.id]=configuration({seed:spec.scene+77,style:'social'});
      State[spec.clock]=spec.scene+179.8;
    }
    Object.assign(State,{wave:config,waveTime:781.27,shockAge:.17,profile:'eco'});
    const sent=generatorState(State);
    tx.sendState();
    restoreGenerators(State);
    Object.assign(State,{wave:configuration(),waveTime:0,shockAge:10,profile:'high'});
    rx.receiveState(packet);
    assert.deepEqual(generatorState(State),sent);
    assert.deepEqual(State.wave,config);
    assert.equal(State.profile,'eco');
    assert.equal(State.shockAge,.17);
    const out=new Sequence().sample(State.wave,State.waveTime);
    const expected=new Sequence().sample(config,781.27);
    assert.deepEqual(out.from,expected.from);
    assert.deepEqual(out.to,expected.to);
    assert.equal(out.mix,expected.mix);
  } finally { globalThis.location=oldLocation; }
});

test('A/B: editar o reiniciar un generador conserva los demás, incluso al restaurar un proyecto',()=>{
  const show=new ShowControl();
  restoreGenerators(State);
  for (const spec of generators) {
    assert.equal(soakOptions(`?soak=900&scene=${spec.id}`).scene,spec.scene);
    State.curScene=spec.scene;
    const before=generatorState(State);
    applyCommand(State,{type:'configure',id:spec.id,values:{seed:100+spec.scene,style:'tropical'}});
    const look=captureLook('Prueba');
    assert.deepEqual(look[spec.id],State[spec.id]);
    applyCommand(State,{type:'configure',id:spec.id,values:{seed:0}});
    new Looks().start(look);
    assert.equal(State[spec.id].seed,100+spec.scene);
    for (const other of generators) if (other!==spec) {
      assert.deepEqual(State[other.id],before[other.id]);
      assert.equal(State[other.clock],before[other.clock]);
    }
    show.advance(.05,State,{kick:0});
  }
  const stored=generatorState(State), project=serializeProject();
  restoreGenerators(State);
  applyProject(project);
  assert.deepEqual(generatorState(State),stored);
  for (const spec of generators) if (spec!==waveSpec) delete project[spec.id];
  applyProject(project);
  assert.equal(State.wave.style,'tropical');
  for (const spec of generators) if (spec!==waveSpec) assert.equal(State[spec.id].style,'original');
});

for (const Scene of [CoreCrystalGPU,TorusKnotGPU,SynthOceanGPU]) {
  test(`${Scene.name}: 15 minutos, continuidad, reconstrucción y cambio de detalle`,()=>{
    const scene=new Scene(), spec=scene.generative;
    const state={...State,paletteMode:'auto',beatPhase:.45,[spec.id]:configuration({seconds:15,seed:52})};
    const frame={state,time:3,analyzer:{kick:.3,snare:.2,tension:.1,bands:{sub:.5,mid:.3,air:.8}}};
    scene.setProfile(graphics.eco);
    scene.init();
    scene._inited=true;
    scene.registerClouds();
    scene.budget(.25);
    assert.equal(scene.clouds[0].geometry.drawRange.count,spec.cost.maxParticles/4);
    const meshes=scene.group.children, buffers=meshes.map(m=>m.geometry);
    const shapes=new Set(), cameras=new Set();
    for (let t=0;t<900;t+=.5) {
      state[spec.clock]=t;
      scene.update(frame);
      const {from}=scene.sequence;
      shapes.add(from.shape);
      cameras.add(from.camera);
      assert.ok(spec.compatible[from.shape].includes(from.camera));
      assert.ok(scene.camBase.toArray().every(Number.isFinite));
      assert.ok(scene.form.toArray().every(Number.isFinite));
      if (t && t%15===0) {
        const cam=scene.camBase.clone(), form=scene.form.clone();
        state[spec.clock]=t-.0001;
        scene.update(frame);
        assert.ok(scene.camBase.distanceTo(cam)<1e-6);
        assert.ok(scene.form.clone().sub(form).length()<1e-6);
      }
    }
    assert.equal(shapes.size,5);
    assert.equal(cameras.size,4);
    meshes.forEach((m,i)=>assert.equal(m.geometry,buffers[i]));
    const replay=new Sequence(spec).sample(state[spec.id],state[spec.clock]);
    assert.deepEqual(replay.from,scene.sequence.from);
    if (scene.lotus) assert.ok(scene.lotus.instanceMatrix.array.every(Number.isFinite));
    const mesh=scene.knot ?? scene.ocean;
    if (mesh) {
      const eco=mesh.geometry.index.count;
      let releases=0;
      mesh.geometry.addEventListener('dispose',()=>releases++);
      scene.setProfile(graphics.high);
      scene.setProfile(graphics.high);
      assert.equal(releases,1);
      assert.ok(mesh.geometry.index.count>eco);
    }
    state[spec.id].style='original';
    scene.update(frame);
    assert.deepEqual(scene.form.toArray(),[0,0,0,0]);
    scene.dispose();
    assert.equal(meshes.length,0);
  });
}

test('proyectos, snapshots y looks: semilla, perfil y migración',()=>{
  State.curScene=2;
  State.wave=configuration({seed:32,style:'social'});
  State.profile='eco';
  const project=serializeProject(), look=captureLook('Fiesta');
  State.profile='high';
  applyProject(project,{snapshot:true});
  assert.equal(State.profile,'high');
  applyProject(project);
  assert.equal(State.profile,'eco');
  delete project.wave;
  applyProject(project);
  assert.equal(State.wave.style,'original');
  new Looks().start(look);
  assert.equal(State.wave.seed,32);
  assert.equal(State.wave.style,'social');
});

test('tope de píxeles, muestreo de frames y parámetros de prueba prolongada',()=>{
  for (const width of [1920,3840,7680]) {
    assert.equal(Math.round(width*pixelRatio(width,width*9/16,2,1,1,graphics.eco)),1280);
    assert.equal(Math.round(width*pixelRatio(width,width*9/16,2,1,.6,graphics.eco)),768);
  }
  const m=new FrameMetrics();
  for(let i=0;i<32;i++) m.tick(100+i*1000/30);
  assert.equal(m.fps,30);
  m.quality(1280,720,'eco',1,true);
  m.quality(1280,720,'eco',1,true);
  m.quality(1024,576,'eco',.8,true);
  assert.equal(m.changes,1);
  assert.equal(soakOptions(''),null);
  assert.equal(soakOptions('?soak=28800').seconds,28800);
});
