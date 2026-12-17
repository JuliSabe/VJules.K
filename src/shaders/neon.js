import * as THREE from 'three';

export const neonGLSL = /* glsl */ `
  uniform float t, bass, mid, air, hit, rise, sizePx, snap;
  uniform vec3 ink, primary, secondary, accent;
  const float tau = 6.28318530718;
  float hash(float x) {
    vec3 p = fract(x * vec3(.1031,.1030,.0973));
    p += dot(p, p.yzx + 33.33);
    return fract((p.x+p.y)*p.z);
  }
`;

export function neonUniforms() {
  const uniforms = {};
  for (const name of ['t','bass','mid','air','hit','rise','sizePx','snap']) uniforms[name] = { value: 0 };
  for (const name of ['ink','primary','secondary','accent']) uniforms[name] = { value: new THREE.Color() };
  return uniforms;
}

export function updateNeon(u, { time, analyzer, state, pixelRatio = 1 }) {
  const { bands, kick, tension, snare } = analyzer;
  const { sensitivity, punch, psize } = state.params;
  u.t.value = time;
  u.bass.value = Math.min(1.3, bands.sub * sensitivity);
  u.mid.value = Math.min(1.3, bands.mid * sensitivity);
  u.air.value = Math.min(1.3, bands.air * sensitivity);
  u.hit.value = Math.min(1.4, kick * punch);
  u.snap.value = snare;
  u.rise.value = tension;
  u.sizePx.value = pixelRatio * psize;
  u.ink.value.copy(state.colors[0]);
  u.primary.value.copy(state.colors[1]);
  u.secondary.value.copy(state.colors[2]);
  u.accent.value.copy(state.colors[3]);
}
