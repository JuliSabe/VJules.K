import * as THREE from 'three';

export class BaseScene {
  constructor(name) {
    this.name = name;
    this.group = new THREE.Group();
    this.group.visible = false;
    this.camBase = new THREE.Vector3(0, 0, 25);
    this.camLook = new THREE.Vector3(0, 0, 0);
    this._inited = false;
  }

  init() {}
  update(ctx) {}

  dispose() {
    this.group.traverse(obj => {
      if (obj.geometry) obj.geometry.dispose();
      if (obj.material) {
        if (Array.isArray(obj.material)) obj.material.forEach(m => m.dispose());
        else obj.material.dispose();
      }
    });
  }
}