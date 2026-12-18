import * as THREE from 'three';
import { randomStream } from './Composition.js';

export function particleBox(count, seed, origin, extent, speedRange) {
  const rand=randomStream(seed);
  const pos=new Float32Array(count*3), attrs=new Float32Array(count*3);
  for (let k=0;k<pos.length;k+=3) {
    for (let d=0;d<3;d++) pos[k+d]=origin[d]+rand()*extent[d];
    attrs[k]=rand();
    attrs[k+1]=.4+rand()*speedRange;
    attrs[k+2]=rand();
  }
  return particleGeometry(pos,attrs);
}

// Permutación biyectiva (paso impar, grilla potencia de dos). Incluso un
// prefijo corto cubre todo el plano al bajar el presupuesto de partículas.
export function particleGrid(side, width, seed) {
  const count = side*side, pos = new Float32Array(count*3), attrs = new Float32Array(count*3);
  const rand = randomStream(seed);
  for (let i=0; i<count; i++) {
    const n = (i*40503) % count, k = i*3;
    const x = (Math.floor(n/side)/(side-1)-.5)*width;
    const z = ((n%side)/(side-1)-.5)*width;
    pos[k]=x; pos[k+1]=.2; pos[k+2]=z;
    attrs[k]=rand(); attrs[k+1]=rand(); attrs[k+2]=Math.hypot(x,z)*Math.SQRT2/width;
  }
  return particleGeometry(pos,attrs);
}

export function particleGeometry(pos,attrs) {
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position',new THREE.BufferAttribute(pos,3));
  geo.setAttribute('aSeed',new THREE.BufferAttribute(attrs,3));
  return geo;
}

export function plane(segments) {
  return new THREE.PlaneGeometry(110,110,segments,segments).rotateX(-Math.PI/2);
}

export function fieldUniforms() {
  return {
    uFrom:{value:new THREE.Vector4()}, uTo:{value:new THREE.Vector4()}, uMorph:{value:0},
    uTime:{value:0}, uSub:{value:0}, uBass:{value:0}, uMid:{value:0}, uAir:{value:0},
    uTension:{value:0}, uTurb:{value:1}, uShockR:{value:99}, uShockAmp:{value:0},
    uC1:{value:new THREE.Color()}, uC2:{value:new THREE.Color()}, uC3:{value:new THREE.Color()}
  };
}

export const additiveLayer = {
  transparent:true, depthWrite:false, blending:THREE.AdditiveBlending
};

// Mismo dominio para la superficie y el polvo; sin recompilar en cada cambio.
export const fieldVertex = /* glsl */ `
  uniform vec4 uFrom, uTo;
  uniform float uMorph;
  vec3 field(vec3 p, vec4 a) {
    if (a.x < .5) return p;
    float angle = p.x*.071 + a.w;
    float drift = sin(p.z*.12 + a.w + uTime*.36);
    float radius = 13. + p.y*.52 + drift*3.*a.z;
    if (a.x < 1.5) return vec3(radius*cos(angle),radius*sin(angle)+3.,p.z);
    float r = 19. + p.z*.39 + p.y*.18;
    if (a.x < 2.5) return vec3(r*cos(angle),p.y*.6+sin(angle*a.y)*9.*a.z,r*sin(angle));
    if (a.x < 3.5) {
      float twist = p.z*.034*a.y + a.w + uTime*.25;
      return vec3(p.x*.68*cos(twist),p.y*.55+p.x*.68*sin(twist),p.z);
    }
    return vec3(p.x*.76,p.y*.45-p.z*.58+drift*4.,sin(angle*a.y)*10.*a.z+p.z*.21);
  }
  vec3 morph(vec3 p) {
    return mix(field(p,uFrom),field(p,uTo),uMorph);
  }
`;

const cameras = [[0,15,32],[4,43,10],[27,12,27],[-9,5,38]];
export function applyField(uniforms, camera, seq) {
  const a = seq?.from, b = seq?.to, t = seq?.mix ?? 0;
  const start = cameras[a?.camera ?? 0], end = cameras[b?.camera ?? 0];
  camera.set(start[0]+(end[0]-start[0])*t,start[1]+(end[1]-start[1])*t,start[2]+(end[2]-start[2])*t);
  uniforms.uMorph.value = t;
  uniforms.uFrom.value.set(a?.shape ?? 0,a?.turns ?? 0,a?.bend ?? 0,a?.phase ?? 0);
  uniforms.uTo.value.set(b?.shape ?? 0,b?.turns ?? 0,b?.bend ?? 0,b?.phase ?? 0);
}
