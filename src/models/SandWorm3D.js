import * as THREE from 'three';

const TAU = Math.PI * 2;

// Superficie anular continua. El perfil va desde la nuca hasta la garganta:
// no hay una esfera detrás de los dientes que pueda cerrar la boca.
export function mouthGeometry() {
  const profile = [
    [-4.2, 4.05], [-3.6, 4.68], [-3.1, 4.92], [-2.8, 4.65], [-2.5, 4.88],
    [-1.7, 5.08], [-1.45, 4.83], [-1.1, 5.12], [-0.4, 5.28], [-0.2, 5.07],
    [0.18, 5.34], [0.94, 5.42], [1.15, 5.26], [1.62, 5.48], [2.32, 5.33],
    [2.88, 5.03], [3.18, 4.62], [3.12, 4.32], [2.76, 4.14], [2.31, 4.16],
    [1.56, 3.72], [0.76, 3.29], [-0.04, 2.86], [-0.84, 2.43], [-1.64, 2], [-2.44, 1.57]
  ];
  const positions = [], indices = [], uv = [];
  const segments = 320;
  for (const [row, [z, radius]] of profile.entries()) {
    for (let i = 0; i < segments; i++) {
      const a = TAU * i / segments;
      const lip = THREE.MathUtils.smoothstep(row, 8, 16) * (1 - THREE.MathUtils.smoothstep(row, 16, 20));
      const ridge = Math.sin(a * 32 + z * 0.42) * 0.08 + Math.sin(a * 67 - z) * 0.042;
      const petal = Math.cos(a * 3 + 0.73);
      const r = radius + ridge + lip * (0.24 * petal + 0.11 * Math.sin(a * 11));
      const depth = z + lip * (0.63 * petal + 0.12 * Math.cos(a * 17)) + ridge * 0.55;
      positions.push(r * Math.cos(a), r * Math.sin(a), depth);
      uv.push(row / (profile.length - 1), lip);
      if (!row) continue;
      const j = row * segments + i, k = row * segments + (i + 1) % segments;
      indices.push(j - segments, k - segments, j, j, k - segments, k);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

// Filamentos de marfil curvos. Una sola malla por corona, sin objetos por diente.
export function fangCrown(row) {
  const positions = [], uv = [], indices = [];
  const count = 104 - row * 10;
  const radius = 4.32 - row * 0.43;
  const sides = 6;
  for (let i = 0; i < count; i++) {
    const angle = (i + 0.5 * (row % 2)) * TAU / count;
    const size = 0.67 + 0.22 * Math.sin(i * 31.84 + row) + 0.23 * Math.cos(i * 13.7);
    const len = (1.56 - row * 0.115) * (size + 0.19);
    const root = 2.54 - row * 0.8 + Math.sin(angle * 13) * 0.06;
    for (let j = 0; j <= 6; j++) {
      const t = j / 6;
      const width = (0.094 - row * 0.006) * (1 - t * t) + 0.002;
      const r = radius + 0.12 - len * (0.55 * t + 0.45 * t * t);
      const a = angle + t * t * (0.059 + 0.03 * Math.cos(i * 41));
      for (let k = 0; k < sides; k++) {
        const b = k * TAU / sides;
        const off = width * Math.cos(b);
        const z = root + len * (t * 1.06 - 0.79 * t * t) + width * Math.sin(b);
        positions.push(r * Math.cos(a) - off * Math.sin(a), r * Math.sin(a) + off * Math.cos(a), z);
        uv.push(t, row / 6);
        if (!j) continue;
        const p = positions.length / 3 - 1;
        const q = k === sides - 1 ? p - k : p + 1;
        indices.push(p - sides, p, q - sides, p, q, q - sides);
      }
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

export function armorRing() {
  const geo = new THREE.SphereGeometry(1, 96, 14);
  geo.rotateX(Math.PI / 2);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
    const a = Math.atan2(y, x);
    const r = (1 + 0.026 * Math.sin(a * 24 + z) + 0.014 * Math.cos(a * 53)) * (1 + z * 0.16);
    pos.setXYZ(i, x * r, y * r, z + 0.1 * Math.cos(9 * a));
  }
  geo.computeVertexNormals();
  return geo;
}
