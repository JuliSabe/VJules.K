import test from 'node:test';
import assert from 'node:assert/strict';
import { State, PALETTES } from '../src/core/State.js';
import { AutoDirector } from '../src/core/AutoDirector.js';
import { library, profile, rhythms } from '../src/director/Profiles.js';
import { VisualMemory, rank, transitionFor } from '../src/director/Selection.js';
import { MusicReading, TrackReading } from '../src/director/Music.js';
import { ShowControl } from '../src/generative/ShowControl.js';
import { serializeProject, applyProject } from '../src/core/Project.js';
import { soakOptions } from '../src/core/Soak.js';
import { restoreGenerators } from '../src/generative/Composition.js';
import { MusicStructure } from '../src/audio/MusicStructure.js';
import { SCENE_COUNT } from '../src/core/Playlist.js';

function fixture() {
  const s=Object.assign(Object.create(State),{auto:false,autoScenes:false,curScene:0,sceneA:0,
    sceneB:-1,blackout:false,mixAnimating:false,pressure:false,params:{...State.params},
    macros:{...State.macros},fx:{...State.fx},live:{...State.live},paletteMode:'auto',
    palTgt:State.palTgt.map(c=>c.clone()),shows:library(null,Object.keys(PALETTES))});
  restoreGenerators(s);
  const a={structure:{section:'groove'},energy:.65,tension:.45,kick:.7,snare:.6,hat:.4,
    bands:{sub:.7,bass:.6,mid:.45,highMid:.4,air:.55},capture:{ready:true}};
  const choices=[];
  const engine={metrics:{ms:33,frames:0,scale:1},applyQuality(){},applyScenePalette(){},hardCut(i){s.curScene=s.sceneA=i;}};
  const services={state:s,seed:322,tempo:{confidence:.85},engine,modulators:{routes:[]},scheduler:{}};
  s.profile='eco';
  const d=new AutoDirector(a,(i,opts)=>{choices.push([i,opts]);engine.hardCut(i);},null,null,services);
  const show=new ShowControl();
  const step=(dt=.1,playlist=false)=>{
    engine.metrics.frames++;
    s.barPhase=(s.barPhase+dt*s.bpm/240)%1;
    show.advance(dt,s,a);
    d.update(dt,SCENE_COUNT,playlist);
  };
  return {s,a,d,choices,step,services,engine};
}

test('la transición dirigida usa la energía, la exposición y los modos compatibles',()=>{
  const {d,s}=fixture();
  d.intensity=.18;
  s.transitionMode='screen';
  assert.equal(transitionFor(d,5,14),'tide');
  d.music.section='climax';
  assert.equal(transitionFor(d,5,14),'shatter');
  assert.equal(transitionFor(d,13,14),'tide');
  assert.equal(transitionFor(d,13,15),'strata');
  d.music.section='groove';
  d.intensity=.41;
  assert.equal(transitionFor(d,5,13),'strata');
  d.memory.record({blend:'strata'},0);
  assert.equal(transitionFor(d,5,13),'tide');
  assert.equal(transitionFor(d,0,5),undefined);
  assert.equal(s.transitionMode,'screen');
});

test('modos, blackout y prioridades de playlist, mezcla y cola manual',()=>{
  const {s,d,step,choices,services}=fixture();
  step();
  assert.equal(s.directed,null);
  d.dispatch('mode','assist');
  for(let i=0;i<1600;i++) step();
  assert.equal(choices.length,0);
  assert.ok(d.memory.writes>3);
  d.dispatch('mode','auto');
  for(let i=0;i<1600;i++) step(.1,true);
  assert.equal(choices.length,0);
  s.sceneB=2;
  d.dispatch('force');
  assert.equal(choices.length,0);
  s.sceneB=-1;
  services.scheduler.pending={idx:3};
  assert.equal(d.dispatch('force'),false);
  services.scheduler.pending=null;
  d.dispatch('blackout',true);
  assert.equal(d.dispatch('force'),false);
  d.dispatch('blackout',false);
  d.dispatch('force');
  assert.equal(choices.length,1);
  assert.equal(choices[0][1].beats,1);
  d.dispatch('hold');
  step();
  const clock=s.waveTime;
  step();
  assert.equal(s.waveTime,clock);
  d.dispatch('mode','manual');
  assert.equal(s.directed,null);
  assert.equal(s.safety,null);
});

test('comando siguiente: avanza una forma sin adelantar los otros relojes ni cambiar de escena',()=>{
  const {d,s,step,choices}=fixture();
  d.dispatch('mode','assist');
  step();
  assert.equal(d.dispatch('next'),true);
  const before=s.waveTime;
  for(let i=0;i<22;i++) step();
  assert.equal(s.directorCue,null);
  assert.equal(Math.floor(s.crystalTime/s.crystal.seconds),1);
  assert.ok(s.waveTime-before<4);
  assert.equal(choices.length,0);
});

test('salida tardía, contexto perdido y falta de avance: registro y recuperación',()=>{
  const {d,s,services,engine,step}=fixture();
  let previews=0;
  services.preview=()=>previews++;
  services.output={outWin:{},performanceReport:null};
  d.dispatch('mode','auto');
  for(let n=0;n<35;n++) step();
  assert.equal(previews,1);
  services.output.outWin=null;
  engine.contextLost=true;
  step();
  assert.ok(d.lost);
  engine.contextLost=false;
  step();
  assert.ok(!d.lost && !d.stale);
  const old=s.curScene;
  for(let n=0;n<85;n++) d.update(.1,13);
  assert.ok(d.failed.has(old));
  assert.notEqual(s.curScene,old);
});

test('fallo al crear una escena: descarta la candidata y mantiene el canal sano',()=>{
  const {d,s,step}=fixture();
  d.dispatch('mode','auto');
  step();
  d.onSceneChange=()=>{throw new Error('recurso ausente');};
  d.dispatch('force');
  assert.equal(d.failed.size,1);
  assert.equal(d.failed.has(s.curScene),false);
  assert.match(d.reason,/recurso ausente/);
});

test('intervención manual y MIDI: base intacta, bloqueo, retorno gradual y rutas prioritarias',()=>{
  const {s,d,step,services}=fixture();
  d.dispatch('mode','assist');
  for(let i=0;i<60;i++) step();
  s.params.speed=2.4;
  d.touch('speed',2);
  step();
  assert.equal(s.visual.params.speed,2.4);
  for(let i=0;i<20;i++) step();
  assert.ok(s.visual.params.speed>2.1 && s.visual.params.speed<2.4);
  d.dispatch('lock','speed');
  for(let i=0;i<300;i++) step();
  assert.equal(s.visual.params.speed,2.4);
  d.dispatch('lock','speed');
  services.modulators.routes=[{enabled:true,target:'speed'}];
  step();
  assert.equal(s.visual.params.speed,2.4);
  services.modulators.routes=[];
  for(let i=0;i<90;i++) step();
  assert.ok(s.visual.params.speed<2);
  assert.equal(s.params.speed,2.4);
  assert.equal(d.dispatch('lock','__proto__'),false);
});

test('memoria de exposición, recuperación y similitud entre escenas',()=>{
  const memory=new VisualMemory();
  memory.record({family:'Campo'},0);
  memory.record({family:'Curva'},180);
  assert.equal(memory.stats.get('family:Campo').seconds,180);
  assert.ok(memory.fatigue('family','Campo',180)>memory.fatigue('family','Campo',500));
  const {d}=fixture();
  d.p.scenes=[2,5];
  d.p.coherence=d.p.creativity=0;
  d.intensity=.3;
  d.memory.record({scene:2,movement:'Ondas'},0);
  assert.equal(rank(d,13),5);
  d.failed.add(5);
  assert.equal(rank(d,13),2);
  d.failed.add(2);
  assert.equal(rank(d,13),undefined);
});

test('perfiles musicales independientes del estilo y lectura con histéresis',()=>{
  const {s,a,d}=fixture();
  const values=[];
  for(const music of ['techno','cumbia']) {
    const m=new MusicReading();
    d.p.music=music;
    for(let i=0;i<400;i++) m.update(.1,a,s,d.p,{confidence:.9});
    values.push(m.energy);
    assert.ok(m.confidence>.8);
    a.structure.section='silence';
    m.update(.1,a,s,d.p);
    assert.equal(m.section,'groove');
    a.structure.section='groove';
  }
  assert.ok(values[0]>values[1]);
  assert.equal(Object.keys(rhythms).length,14);
  assert.equal(d.p.style,'electronica');
});

test('un sujeto por tema conserva la escena y respeta el pin, la playlist y la mezcla',()=>{
  const {d,s,step,choices,services}=fixture();
  d.dispatch('configure',{minutes:.5,perTrack:true});
  d.dispatch('mode','auto');
  for(let i=0;i<1800;i++) step();
  assert.equal(choices.length,0);
  assert.ok(d.memory.writes>3);
  d.dispatch('track');
  assert.equal(choices.length,1);
  assert.equal(d.track.number,2);
  s.fusion={enabled:true,locks:{subject:true}};
  d.dispatch('track');
  assert.equal(d.dispatch('force'),false);
  s.fusion.locks.subject=false;
  services.playlist={playing:true};
  d.dispatch('track');
  services.playlist.playing=false;
  s.sceneB=3;
  d.dispatch('track');
  s.sceneB=-1;
  d.dispatch('mode','assist');
  d.dispatch('track');
  assert.equal(choices.length,1);
});

test('mezcla DJ: requiere contraste y tempo estable, descarta octavas y búsquedas locales',()=>{
  const t=new TrackReading();
  const music={features:{quality:1},status:'ok',source:'auto',events:{},section:'groove',
    confidence:{tempo:.9,section:.9}};
  const a={music,capture:{}};
  const run=(seconds,bpm)=>{
    music.bpm=bpm;
    for(let i=0;i<seconds*10;i++) t.update(.1,a);
  };
  run(32,96);
  run(7,130);
  assert.equal(t.number,1);
  music.section='transition';
  run(7,192);
  music.section='groove';
  run(5,130);
  assert.equal(t.number,1);
  run(2,130);
  assert.equal(t.number,2);
  a.capture.player={src:'local:1'};
  run(40,120);
  a.capture.sourceId=2;
  run(2,120);
  assert.equal(t.number,2);
  a.capture.player.src='local:2';
  run(1,120);
  assert.equal(t.number,3);
});

test('el color del tema vuelve después del contraste sin pisar una paleta manual',()=>{
  const {d,s,step,a}=fixture();
  d.dispatch('mode','assist');
  step();
  const color=s.autoPalette;
  a.structure.section='break';
  for(let i=0;i<10;i++) step();
  assert.ok(d.motif.away);
  a.structure.section='groove';
  for(let i=0;i<10;i++) step();
  d.pickTargets(SCENE_COUNT,false,true);
  assert.equal(s.autoPalette,color);
  assert.equal(d.motif.away,false);
  s.paletteMode='acid';
  s.autoPalette=null;
  d.motif.away=true;
  d.pickTargets(SCENE_COUNT,false,true);
  assert.equal(s.autoPalette,null);
});

test('señal perdida, recuperación, sobrecarga, respaldo y retorno a calidad normal',()=>{
  const {a,s,d,step,engine}=fixture();
  d.dispatch('mode','auto');
  for(let i=0;i<80;i++) step();
  a.capture.interrupted=true;
  for(let i=0;i<80;i++) step();
  assert.equal(d.phase,'Ambiental');
  assert.ok(d.intensity<.16);
  a.capture.interrupted=false;
  for(let i=0;i<25;i++) step();
  assert.equal(d.ambient,false);
  engine.metrics.ms=53;
  for(let i=0;i<60;i++) step();
  assert.equal(s.pressure,true);
  engine.metrics.ms=33;
  for(let i=0;i<100;i++) step();
  assert.equal(s.pressure,true);
  for(let i=0;i<150;i++) step();
  assert.equal(s.pressure,false);
  const old=s.curScene;
  d.recover(new Error('malla'));
  assert.ok(d.failed.has(old));
  assert.notEqual(s.curScene,old);
  assert.ok(d.memory.history.some(h=>h.reason.includes('malla')));
});

test('permisos, persistencia y migración de proyectos sin perfiles',()=>{
  const data=profile('multi',{brightness:20,flash:-1,style:'toString',scenes:[4,4,81],drama:2,perTrack:true,
    effects:['strobe','mirror'],palettes:['mono','unknown']},Object.keys(PALETTES));
  assert.deepEqual(data.scenes,[4]);
  assert.deepEqual(data.effects,['mirror']);
  assert.deepEqual(data.palettes,['mono']);
  assert.equal(data.brightness,1);
  assert.equal(data.flash,0);
  assert.equal(data.style,'electronica');
  State.shows.profiles.custom=data;
  const project=serializeProject();
  State.shows.profiles.custom.scenes=[];
  applyProject(project);
  assert.deepEqual(State.shows.profiles.custom.scenes,[4]);
  assert.equal(State.shows.profiles.custom.drama,1);
  assert.equal(State.shows.profiles.custom.perTrack,true);
  assert.equal(profile('multi',{},['mono']).perTrack,false);
  delete project.shows;
  applyProject(project);
  assert.deepEqual(State.shows.profiles.custom.scenes,[4]);
});

test('acciones de perfil validadas, límites de seguridad y autonomía restaurada',()=>{
  const {s,d,step}=fixture();
  assert.equal(d.dispatch('profile','constructor'),false);
  d.dispatch('profile','ambient');
  d.dispatch('configure',{brightness:9,strobe:-1,effects:[],intensity:.2});
  d.dispatch('mode','auto');
  step();
  assert.equal(s.safety.brightness,1);
  assert.equal(s.safety.strobe,0);
  assert.ok(d.intensity<=.2);
  assert.equal(d.effect,'');
  d.dispatch('lock','palette');
  d.dispatch('hold');
  d.dispatch('resume');
  assert.equal(d.hold,false);
  assert.equal(d.blocked('palette'),false);
  assert.equal(d.snapshot().mode,'auto');
});

test('el director respeta semillas manuales, estilo, límites de paleta y escenas',()=>{
  const {d,s,step}=fixture();
  d.p.scenes=[2,3];
  d.p.palettes=['mono'];
  d.p.style='tropical';
  d.dispatch('mode','auto');
  step();
  assert.ok([2,3].includes(s.curScene));
  const id=s.curScene===2?'wave':'knot';
  assert.equal(s.visual[id].style,'tropical');
  assert.equal(s[id].style,'electronica');
  assert.equal(s.paletteKey,'mono');
  d.touch(id);
  step();
  assert.equal(s.visual[id].seed,s[id].seed);
  d.dispatch('locked');
  const scene=s.curScene;
  d.dispatch('force');
  assert.equal(s.curScene,scene);
});

// Ensayo de decisiones sin GPU: señales sintéticas a 8 Hz, sin simular una FFT.
for (const name of ['club','tropical','multi']) test(`sesión lógica · ${name}`,()=>{
  const {d,s,a,choices,step}=fixture();
  const seconds=Number(process.env.VJULES_HOURS||.25)*3600;
  assert.equal(soakOptions(`?soak=900&director=${name}`).director,name);
  s.shows.selected=name;
  d.dispatch('mode','auto');
  a.structure=new MusicStructure();
  a.raw=a.bands;
  a.sourceKey='synthetic';
  for(let n=0;n<seconds*8;n++) {
    const tropical=name==='tropical'||(name==='multi'&&Math.floor(n/960)%2);
    s.bpm=tropical?96:124;
    const beat=n*s.bpm/480;
    const phrase=beat%64;
    a.kick=beat%1<.27 && phrase<56?.9:.04;
    a.snare=beat%2>1.4?(tropical?.95:.55):.12;
    a.bands.mid=tropical?.75:.36;
    a.bands.bass=a.bands.sub=phrase<56?.24+.62*a.kick:.05;
    a.energy=phrase<56?.7:.3;
    a.structure.update(.125,s.bpm,a);
    step(.125);
  }
  assert.ok(choices.length>=3);
  assert.ok(choices.every(([i],n)=>d.p.scenes.includes(i) && choices[n-1]?.[0]!==i));
  assert.ok(d.memory.history.length<=80 && d.memory.journal.length<=16384);
  assert.ok(Number.isFinite(s.visual.params.speed));
  if (process.env.VJULES_HOURS) console.log(name,seconds/3600,'h',choices.length,'cambios',
    new Set(choices.map(([i])=>i)).size,'escenas',d.memory.writes,'decisiones');
});
