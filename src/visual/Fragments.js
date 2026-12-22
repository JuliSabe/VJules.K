import { BufferAttribute,Vector3 } from 'three';
import { GPUComputationRenderer } from 'three/addons/misc/GPUComputationRenderer.js';

export function fragmentGeometry(source) {
  const g=source.index?source.toNonIndexed():source.clone();
  const p=g.attributes.position;
  if(!p?.count||p.count%3) throw Error('Se requiere una malla triangular');
  const anchors=new Float32Array(p.count*3),center=new Vector3(),v=new Vector3();
  for(let i=0;i<p.count;i+=3) {
    center.set(0,0,0);
    for(let k=0;k<3;k++) center.add(v.fromBufferAttribute(p,i+k));
    center.multiplyScalar(1/3);
    for(let k=0;k<3;k++) center.toArray(anchors,(i+k)*3);
  }
  return g.setAttribute('anchor',new BufferAttribute(anchors,3));
}

// Cada texel es una partícula; el programa recibe su origen xyz, una fase
// estable en w y el estado anterior en motion. No requiere UV ni tangentes.
export function fragmentMotion(renderer,g,u,solver) {
  const a=g.attributes.anchor,count=a.count/3,width=Math.ceil(Math.sqrt(count));
  if(width>renderer.capabilities.maxTextureSize) throw Error('Demasiados fragmentos');
  const gpu=new GPUComputationRenderer(width,Math.ceil(count/width),renderer);
  const home=gpu.createTexture(),data=home.image.data;
  for(let i=0;i<count;i++) data.set([a.getX(i*3),a.getY(i*3),a.getZ(i*3),(i*.618034)%1],i*4);
  const variable=gpu.addVariable('motion',solver,gpu.createTexture());
  gpu.setVariableDependencies(variable,[variable]);
  const stepTime={value:0};
  Object.assign(variable.material.uniforms,u,{origin:{value:home},stepTime});
  function dispose(){home.dispose(); gpu.dispose();}
  const err=gpu.init();
  if(err) {dispose();throw Error(err);}
  u.fragments={value:null};
  return {dispose,step(dt) {
    stepTime.value=Math.min(.05,dt);
    gpu.compute();
    u.fragments.value=gpu.getCurrentRenderTarget(variable).texture;
  }};
}
