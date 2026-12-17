import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { TessellateModifier } from 'three/addons/modifiers/TessellateModifier.js';

// Cada conjunto rígido se dibuja de una vez. El acabado viaja por vértice:
// grafito, acero, titanio y fibras emisivas comparten el shader de la escena.
const DARK = 0, STEEL = 0.48, SHELL = 1, LIGHT = 2;
const halfPi = Math.PI / 2;
const subdivide = new TessellateModifier(0.48, 5);

class Assembly {
  parts = [];

  add(geometry, finish, x = 0, y = 0, z = 0) {
    const g = geometry.index ? geometry.toNonIndexed() : geometry;
    g.deleteAttribute('uv');
    g.translate(x, y, z);
    g.setAttribute('finish', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count).fill(finish), 1));
    this.parts.push(g);
  }

  mount(parent, material) {
    const mesh = new THREE.Mesh(mergeGeometries(this.parts), material);
    parent.add(mesh);
    return mesh;
  }

  box(finish, x, y, z, w, h, d, bevel, roll = 0) {
    const g = new RoundedBoxGeometry(w, h, d, 2, bevel);
    this.add(g.rotateZ(roll), finish, x, y, z);
  }

  ring(finish, x, y, z, radius, thickness, rx = 0, ry = 0) {
    const g = new THREE.TorusGeometry(radius, thickness, 8, 48);
    this.add(g.rotateX(rx).rotateY(ry), finish, x, y, z);
  }

  cable(finish, radius, points) {
    const curve = new THREE.CatmullRomCurve3(points.map(p => new THREE.Vector3(...p)));
    this.add(new THREE.TubeGeometry(curve, 12, radius, 6), finish);
  }

  // Chapa biselada adaptada a la curvatura de la cara o la caja torácica.
  plate(side, finish, outline, z, depth, bevel, bend = 0) {
    const shape = new THREE.Shape(outline.map(([x, y]) => new THREE.Vector2(side * x, y)));
    const blank = new THREE.ExtrudeGeometry(shape, {
      depth, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 3
    });
    const g = subdivide.modify(blank);
    const {position: pos, normal} = g.attributes;
    // Transformar también la normal de la chapa para evitar reflejos triangulados.
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      pos.setZ(i, pos.getZ(i) - bend * x * x);
      normal.setX(i, normal.getX(i) + 2 * bend * x * normal.getZ(i));
    }
    g.normalizeNormals();
    this.add(g, finish, 0, 0, z);
  }

  // Secciones elípticas de abajo hacia arriba: altura, radio X, radio Z, centro Z.
  shell(finish, rows) {
    const pos = [], indices = [];
    const n = 40;
    for (const [y, w, d, z = 0] of rows) {
      const start = pos.length / 3;
      for (let i = 0; i < n; i++) {
        const a = i * Math.PI * 2 / n;
        pos.push(Math.sin(a) * w, y, Math.cos(a) * d + z);
        if (!start) continue;
        const j = start + i, k = start + (i + 1) % n;
        indices.push(j - n, k - n, j, j, k - n, k);
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setIndex(indices);
    g.computeVertexNormals();
    this.add(g, finish);
  }
}

export function buildHelmet(parent, material) {
  const head = new Assembly();
  head.shell(DARK, [
    [0.16, 0.03, 0.03, 0.8], [0.32, 0.64, 0.77, 0.63], [0.94, 1.15, 1.17, 0.28],
    [1.7, 1.48, 1.62], [2.2, 1.55, 1.66], [3, 1.22, 1.35], [3.6, 0.02, 0.02]
  ]);
  head.shell(SHELL, [
    [2.23, 1.54, 1.65], [2.3, 1.64, 1.77], [2.68, 1.57, 1.68],
    [3.08, 1.38, 1.49], [3.42, 1.05, 1.12], [3.66, 0.58, 0.65], [3.74, 0.001, 0.001]
  ]);
  for (const s of [-1, 1]) {
    head.plate(s, STEEL, [[0.08,2.16],[0.38,2.63],[1.16,2.58],[1.49,2.37],[1.35,2.16],[0.49,1.99]], 1.57, 0.3, 0.055, 0.35);
    head.plate(s, LIGHT, [[0.26,1.84],[1.22,2.04],[1.01,1.89],[0.54,1.77]], 1.61, 0.1, 0.014, 0.38);
    head.plate(s, SHELL, [[0.36,1.54],[1.35,1.82],[1.26,1.36],[0.73,0.87],[0.56,1.22]], 1.21, 0.47, 0.055, 0.36);
    head.plate(s, STEEL, [[0.23,0.26],[0.62,0.38],[1.29,1.22],[1.28,0.87],[0.64,0.19],[0.32,0.13]], 0.91, 0.56, 0.05, 0.39);
    head.plate(s, SHELL, [[0.02,2.08],[0.17,1.82],[0.28,1.31],[0.04,1.26]], 1.52, 0.29, 0.032, 0.85);
    head.cable(DARK,0.026,[[s*0.53,1.51,1.65],[s*0.82,1.48,1.51],[s*1.29,1.64,1.15]]);
    for (let i = 0; i < 4; i++) {
      head.box(STEEL, s * (0.28 + i * 0.085), 1.01 - i * 0.105, 1.57 - i * 0.035, 0.38, 0.052, 0.125, 0.025, -s * 0.48);
    }
    head.add(new THREE.CylinderGeometry(0.59,0.59,0.44,32).rotateZ(halfPi), STEEL, s*1.49,1.83,0.03);
    head.ring(DARK,s*1.73,1.83,0.03,0.45,0.115,0,halfPi);
    head.ring(LIGHT,s*1.83,1.83,0.03,0.4,0.032,0,halfPi);
    for (let i = 0; i < 3; i++) {
      const x = s * (0.48 + i * 0.23);
      head.cable(i === 1 ? DARK : STEEL,0.068,[[x,2.57,1.71-x*x*0.39],[x,3.23,1.41-x*x*0.51],[x,3.74-x*x*0.29,0.1],[x,3.25,-1.2]]);
    }
  }
  head.plate(1,SHELL,[[-0.48,0.62],[0,0.74],[0.48,0.62],[0.35,0.26],[0,0.17],[-0.35,0.26]],1.28,0.31,0.06,0.5);
  head.mount(parent, material);
}

export function buildCarapace(parent, material) {
  const body = new Assembly();
  body.shell(DARK, [
    [-7,2.55,1.38],[-3.1,2.2,1.29],[-1,2.39,1.58],[0.8,3.23,1.88],
    [2.5,4.13,2.13],[3.5,4.15,1.8],[4.18,2.1,1.27],[4.5,0.99,0.89],[5.65,0.94,0.91]
  ]);
  for (let i = 0; i < 6; i++) body.ring(STEEL,0,4.25+i*0.21,0,1.02,0.09,halfPi);
  for (const s of [-1, 1]) {
    for (let i = 0; i < 5; i++) {
      const x = 0.39 + i*0.18;
      body.cable(i === 2 ? LIGHT : STEEL, i === 2 ? 0.04 : 0.105,
        [[s*x,5.56,0.45],[s*x,4.35,1.03],[s*(x+0.62),3.95,1.43],[s*(x+2.2),3.53,1.4]]);
    }
    body.plate(s, SHELL, [[0.38,3.66],[1.72,4.05],[3.64,3.8],[4.01,3.1],[1.05,3.32]],1.58,0.71,0.09,0.091);
    body.plate(s, SHELL, [[1.08,3.04],[3.84,2.86],[3.53,1.65],[2.98,1.27],[1.08,1.06],[1.29,2.03]],1.81,0.64,0.105,0.084);
    body.plate(s, LIGHT, [[1.35,2.99],[3.53,2.85],[3.08,2.75],[1.51,2.94]],2.52,0.055,0.012,0.084);
    for (let i = 0; i < 4; i++) {
      const y = 0.7-i*1.02;
      const w = 2.42-i*0.22;
      body.plate(s,i%2 ? STEEL : SHELL,[[0.12,y],[w,y+0.22],[w-0.33,y-0.4],[0.48,y-0.83],[0.12,y-0.72]],1.34-i*0.12,0.62,0.073,0.116);
      body.cable(STEEL,0.18,[[s*(3.42-i*0.19),y+0.92,-0.2],[s*(3.13-i*0.21),y+0.28,0.85],[s*w,y,1.25],[s*1.1,y-0.28,1.3]]);
      const vent = new THREE.BoxGeometry(0.61,0.068,0.078).rotateZ(s*0.21).rotateY(s*0.46);
      body.add(vent,DARK,s*2.96,2.4-i*0.16,1.83);
    }
    for (const [x,y] of [[1.48,2.63],[1.29,1.27],[3.34,2.54],[2.83,1.47]]) {
      const z = 2.56-0.084*x*x;
      body.add(new THREE.CylinderGeometry(0.058,0.058,0.06,8).rotateX(halfPi).rotateY(s*x*0.16),DARK,s*x,y,z);
      body.ring(STEEL,s*x,y,z,0.074,0.015,0,s*x*0.16);
    }
    body.cable(DARK,0.028,[[s*1.33,1.43,2.41],[s*2.18,1.62,2.16],[s*2.61,1.71,1.99],[s*2.96,1.61,1.83]]);
    for (let i = 0; i < 6; i++) {
      const x = 1.15+i*0.25;
      body.cable(i%2 ? DARK : STEEL,0.12,[[s*x,-1.6,1.36-x*0.2],[s*x*0.8,-3.2,1.48-x*0.2],[s*x*1.1,-6,1.4-x*0.25]]);
    }
  }
  // Alojamiento de la turbina, con álabes radiales y dos pistas de luz.
  body.add(new THREE.CylinderGeometry(1.22,1.22,0.55,48).rotateX(halfPi), DARK,0,2.03,2.14);
  for (const [r, t, finish] of [[1.14,0.096,STEEL],[1,0.027,LIGHT],[0.69,0.07,SHELL],[0.51,0.047,LIGHT]]) {
    body.ring(finish,0,2.03,2.46,r,t);
  }
  for (let i = 0; i < 32; i++) {
    const a = i*Math.PI/16;
    body.add(new THREE.BoxGeometry(0.092,0.24,0.095).rotateZ(a+0.32), STEEL,-Math.sin(a)*0.85,2.03+Math.cos(a)*0.85,2.45);
  }
  body.mount(parent,material);
}

export function buildArm(side, material) {
  const shoulder = new THREE.Group(), elbow = new THREE.Group(), wrist = new THREE.Group();
  shoulder.position.set(side*4.46,3.13,-0.26);
  elbow.position.set(side*0.65,-4.3,0.1);
  wrist.position.set(0,-4.2,0);
  shoulder.add(elbow);
  elbow.add(wrist);
  const upper = new Assembly();
  upper.add(new THREE.CapsuleGeometry(0.92,3.32,6,20).rotateZ(side*0.15), DARK,side*0.34,-2.16,0);
  upper.shell(SHELL,[[-0.95,1.48,1.42],[-0.71,1.79,1.72],[0.1,1.76,1.69],[0.94,1.45,1.45],[1.36,0.92,1],[1.59,0.01,0.01]]);
  upper.ring(STEEL,0,-0.82,0,1.63,0.12,halfPi);
  upper.ring(LIGHT,0,-0.95,0,1.5,0.045,halfPi);
  upper.ring(DARK,0,-0.53,0,1.78,0.04,halfPi);
  upper.ring(STEEL,0,-0.41,0,1.78,0.028,halfPi);
  upper.ring(DARK,0,0.66,0,1.56,0.036,halfPi);
  for (let i = 0; i < 5; i++) {
    const a = (i-2)*0.14;
    upper.add(new THREE.BoxGeometry(0.12,0.42,0.06).rotateY(a),DARK,1.76*Math.sin(a),-0.09,1.72*Math.cos(a));
  }
  upper.box(STEEL,side*0.46,-2.31,0.48,1.74,2.54,1.32,0.53,side*0.15);
  for (let i = -1; i <= 1; i++) upper.cable(DARK,0.064,[[side*0.26+i*0.24,-1.3,1.03],[side*0.43+i*0.24,-2.3,1.12],[side*0.63+i*0.24,-3.66,0.82]]);
  upper.mount(shoulder,material);
  const lower = new Assembly();
  lower.add(new THREE.SphereGeometry(0.92,24,16),DARK);
  lower.shell(STEEL,[[-4.3,0.72,0.69],[-3.71,0.77,0.78],[-1.39,1.21,1.13],[-0.71,1.08,1.12],[-0.42,0.8,0.87]]);
  lower.box(SHELL,0,-2.04,0.85,1.33,2.89,0.62,0.27,-side*0.035);
  lower.box(LIGHT,0,-1.99,1.16,0.077,2.19,0.05,0.02);
  lower.ring(DARK,0,-1.29,0,1.17,0.065,halfPi);
  lower.ring(STEEL,0,-1.44,0,1.18,0.046,halfPi);
  for (const s of [-1,1]) {
    lower.cable(DARK,0.093,[[s*0.86,-0.86,-0.66],[s*0.67,-2.06,-0.84],[s*0.5,-3.6,-0.59]]);
  }
  for (let i = 0; i < 4; i++) lower.ring(i === 1 ? LIGHT : DARK,0,-3.57-i*0.17,0,0.81-i*0.02,0.068,halfPi);
  lower.mount(elbow,material);
  const hand = new Assembly();
  hand.box(DARK,0,-0.81,0,2.07,1.94,1.09,0.38);
  hand.box(SHELL,0,-0.85,-0.43,1.88,1.46,0.58,0.22);
  hand.box(STEEL,0,-0.84,0.49,1.42,1.12,0.24,0.12);
  hand.ring(DARK,0,-0.84,0.62,0.36,0.059);
  hand.ring(LIGHT,0,-0.84,0.63,0.24,0.028);
  const fingers = [];
  for (let i = 0; i < 4; i++) {
    const x = (i-1.5)*0.51;
    hand.box(STEEL,x,-1.57,-0.25,0.48,0.79,0.97,0.18);
    const digit = new Assembly();
    const len = i === 1 || i === 2 ? 0.79 : 0.67;
    digit.box(SHELL,0,-len/2,0,0.46,len,0.52,0.14);
    digit.add(new THREE.CylinderGeometry(0.21,0.21,0.45,14).rotateZ(halfPi),DARK,0,-len,0);
    digit.box(STEEL,0,-len-0.37,0.17,0.42,0.71,0.45,0.14,-0.01);
    const pivot = digit.mount(wrist,material);
    pivot.position.set(x,-1.8,0.04);
    fingers.push({pivot,index:i});
  }
  hand.box(STEEL,-side*1.01,-1.04,0.53,0.54,1.37,0.56,0.22,-side*0.38);
  hand.mount(wrist,material);
  return {shoulder,elbow,wrist,fingers,side};
}
