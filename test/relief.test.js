import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { reliefConfig, reliefVariantFor, RELIEF_VARIANTS, RELIEF_PALETTES } from '../src/config/relief.js';
import { MaradonaRelief, envelope } from '../src/scenes/MaradonaRelief.js';
import { floodMask } from '../src/models/SilhouetteMask.js';
import { AutoDirector } from '../src/core/AutoDirector.js';
import { State, PALETTES } from '../src/core/State.js';
import { applyProject, serializeProject } from '../src/core/Project.js';

test('el recorte conserva el negro interior y sólo difumina un píxel a cada lado', () => {
  const pixels = new Uint8Array(9*9*4);
  // Anillo con un solo canal por encima de la tolerancia, centro negro.
  for (let y=2;y<=6;y++) for (let x=2;x<=6;x++) {
    if (x===2 || x===6 || y===2 || y===6) pixels[4*(9*y+x)+1]=15;
  }
  const mask = floodMask(pixels,9,9);
  assert.equal(mask[0],0);
  assert.equal(mask[40],255);
  assert.ok(mask[37]>0 && mask[37]<mask[38] && mask[38]<255);
  assert.equal(floodMask(pixels,9,9,15)[40],0);
});

test('el flood-fill arranca en los cuatro bordes sin saltar entre filas', () => {
  const pixels = new Uint8Array(7*7*4).fill(255);
  for (const i of [3,10,21,22,27,26,45,38,24]) pixels.fill(14,i*4,i*4+3);
  const mask = floodMask(pixels,7,7,14,false);
  for (const i of [10,22,26,38]) assert.equal(mask[i],0);
  assert.equal(mask[24],255);
});

test('las variantes del relieve se integran a la paleta global', () => {
  assert.deepEqual(RELIEF_VARIANTS, ['noche-celeste', 'oro-azteca', 'blanco-marfil']);
  for (const key of RELIEF_VARIANTS) {
    assert.equal(reliefVariantFor(key), key);
    assert.equal(RELIEF_PALETTES[key].length, 4);
    assert.deepEqual(PALETTES[key], RELIEF_PALETTES[key]);
  }
  assert.equal(RELIEF_PALETTES['blanco-marfil'][3], '#F5F1E7');
  assert.equal(reliefVariantFor('oceano'), 'noche-celeste');
  assert.equal(reliefVariantFor('neon'), 'noche-celeste');
  assert.equal(reliefVariantFor('fuego'), 'oro-azteca');
  assert.equal(reliefVariantFor('atardecer'), 'oro-azteca');
  assert.equal(reliefVariantFor('mono'), 'blanco-marfil');
  assert.equal(reliefVariantFor('acid'), 'blanco-marfil');
  assert.equal(reliefVariantFor('desconocida'), 'noche-celeste');
  assert.equal(reliefConfig().palette, 'auto');
  assert.equal(reliefConfig({ palette: 'blanco-marfil' }).palette, 'blanco-marfil');
  assert.equal(reliefConfig({ palette: 'ajena' }).palette, 'auto');
  const previous = State.paletteKey;
  try {
    State.setPalette('oro-azteca');
    assert.equal(State.paletteKey, 'oro-azteca');
    State.setPalette('no-existe');
    assert.equal(State.paletteKey, 'oceano');
  } finally {
    State.setPalette(previous);
  }
});

test('AUTO elige variantes del relieve cuando la escena las declara', () => {
  const before = {
    auto: State.auto, autoScenes: State.autoScenes, curScene: State.curScene,
    paletteKey: State.paletteKey, autoPalette: State.autoPalette
  };
  const director = new AutoDirector(
    { tension: 0, kick: 0 },
    idx => { State.curScene = idx; },
    () => {},
    idx => idx === 12 ? RELIEF_VARIANTS : null
  );
  try {
    State.auto = true;
    State.autoScenes = false;
    State.curScene = 12;
    const seen = new Set();
    for (let i = 0; i < 40; i++) {
      director.pickTargets(13);
      assert.ok(RELIEF_VARIANTS.includes(State.autoPalette));
      assert.equal(State.paletteKey, State.autoPalette);
      seen.add(State.autoPalette);
    }
    assert.ok(seen.size >= 2);
  } finally {
    Object.assign(State, before);
    State.setPalette(before.paletteKey);
  }
});

test('el relieve conserva su lugar en proyectos y playlists y valida los parámetros', () => {
  State.curScene = 12;
  State.relief = reliefConfig({palette:'oro-azteca', imageUrl:'', lightSpeed:0, displacement:100});
  State.relief.atmosphere = 0;
  State.relief.energyBoost = 1.35;
  const data = serializeProject({playlist:{items:[{scene:12,bars:8}]}});
  State.relief.palette = 'noche-celeste';
  State.curScene = 0;
  applyProject(data);
  assert.equal(State.curScene,12);
  assert.equal(State.playlist.items[0].scene,12);
  assert.equal(State.relief.palette,'oro-azteca');
  assert.equal(State.relief.displacement,1.6);
  assert.equal(State.relief.imageUrl,'');
  assert.equal(State.relief.lightSpeed,0);
  assert.equal(State.relief.atmosphere,0);
  assert.equal(State.relief.energyBoost,1.35);
  delete data.relief;
  applyProject(data);
  assert.deepEqual(State.relief, reliefConfig());
});

test('el relieve acelera polvo, barrido, bruma y cámara con la música', () => {
  const calmScene = new MaradonaRelief();
  const loudScene = new MaradonaRelief();
  const calmState = { ...State, relief: reliefConfig() };
  const loudState = { ...State, relief: reliefConfig() };
  const calm = { bands:{bass:0,sub:0,lowMid:0,mid:0,highMid:0,air:0}, kick:0, hat:0, energy:0, trig:false };
  const loud = { bands:{bass:1,sub:1,lowMid:1,mid:1,highMid:1,air:1}, kick:1, hat:1, energy:1, trig:true };
  for (let i=0;i<45;i++) {
    calmScene.advanceLight(1/60, calmState, calm);
    loudScene.advanceLight(1/60, loudState, loud);
  }
  assert.ok(loudState.reliefFlow > calmState.reliefFlow*2.5);
  assert.ok(loudState.reliefScan > calmState.reliefScan*3);
  assert.ok(loudState.reliefMist > calmState.reliefMist*2);
  assert.ok(loudState.reliefOrbit > calmState.reliefOrbit*2);
  assert.ok(loudState.reliefAngle > calmState.reliefAngle);
});

test('la envolvente es independiente de los FPS y libera más despacio', () => {
  const attack = envelope(0,1,.1,.1,.8);
  const half = envelope(0,1,.05,.1,.8);
  assert.ok(Math.abs(attack-envelope(half,1,.05,.1,.8))<1e-10);
  assert.ok(1-envelope(1,0,.1,.1,.8)<attack);
});

test('el relieve limita la respiración, apaga el oro en calma y libera recursos', () => {
  const previous = globalThis.document;
  globalThis.document={createElement:()=>({getContext:()=>({
    createImageData:(w,h)=>({data:new Uint8ClampedArray(w*h*4)}),putImageData(){}
  })})};
  try {
    const scene=new MaradonaRelief();
    scene.init();
    const state={...State,paletteKey:'oro-azteca',relief:reliefConfig({depthUrl:''})};
    const analyzer={bands:{bass:1,sub:1,mid:.5,air:1,highMid:.8},kick:1,hat:1,energy:0,trig:false};
    const frame=()=>{
      scene.advanceLight(1/60,state,analyzer);
      scene.update({dt:1/60,state,analyzer,aspect:16/9});
    };
    frame();
    assert.equal(scene.palette,'oro-azteca');
    state.paletteKey='blanco-marfil';
    frame();
    assert.equal(scene.palette,'blanco-marfil');
    assert.equal(scene.u.rimColor.value.getHexString(),'f5f1e7');
    state.relief.palette='noche-celeste';
    frame();
    assert.equal(scene.palette,'noche-celeste');
    state.paletteKey='oro-azteca';
    state.relief.palette='auto';
    frame();
    assert.equal(scene.palette,'oro-azteca');
    assert.equal(scene.paletteVariants.length,3);
    assert.equal(scene.u.gold.value,0);
    assert.equal(scene.u.photo.value,0);
    assert.equal(scene.surface.geometry.attributes.position.count,257**2);
    assert.equal(scene.rings.length,3);
    assert.equal(scene.dust.geometry.attributes.position.count,1280);
    const layers=[scene.mist,scene.dust,...scene.rings];
    for (const layer of layers) {
      assert.equal(layer.material.depthWrite,false);
      assert.equal(layer.material.blending,THREE.AdditiveBlending);
    }
    const initialZ=scene.camBase.z, initialScan=scene.u.scan.value;
    analyzer.energy=1;
    for(let i=0;i<100;i++) frame();
    assert.ok(scene.u.gold.value>.5);
    assert.ok(scene.camBase.z<initialZ && scene.u.scan.value>initialScan);
    Object.assign(state.relief,{haloIntensity:0,particleIntensity:0,atmosphere:0,scanWaveIntensity:0});
    frame();
    assert.ok(layers.every(layer=>!layer.visible));
    assert.equal(scene.u.scan.value,0);
    assert.ok(scene.surface.scale.x>1.02 && scene.surface.scale.x<=1.032);
    assert.ok(scene.u.lightDir.value instanceof THREE.Vector3);
    let disposed=0;
    const resources=[scene.surface.geometry,scene.surface.material,scene.fallback,scene.solid];
    for (const layer of layers) resources.push(layer.geometry,layer.material);
    for (const resource of resources) {
      resource.addEventListener('dispose',()=>disposed++);
    }
    scene.dispose();
    assert.equal(disposed,resources.length);
    assert.equal(scene.group.children.length,0);
  } finally {
    if (previous === undefined) delete globalThis.document;
    else globalThis.document=previous;
  }
});
