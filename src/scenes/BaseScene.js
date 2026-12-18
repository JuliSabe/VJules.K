import * as THREE from 'three';

export class BaseScene {
  constructor(name) {
    this.name = name;
    this.group = new THREE.Group();
    this.group.visible = false;
    this.camBase = new THREE.Vector3(0, 0, 25);
    this.camLook = new THREE.Vector3(0, 0, 0);
    this._inited = false;
    this.generative = null;
    this.clouds = [];
  }

  init() {}
  update(ctx) {}
  setProfile(profile) {}

  // Sólo nubes grandes de distribución uniforme y sin drawRange propio.
  registerClouds() {
    this.group.traverse(obj => {
      if (!obj.isPoints || obj.geometry.drawRange.count !== Infinity) return;
      const count = obj.geometry.attributes.position.count;
      if (count >= 10000) this.clouds.push({ geometry: obj.geometry, count });
    });
  }

  budget(fraction) {
    if (fraction === this.fraction) return;
    this.fraction = fraction;
    for (const cloud of this.clouds) cloud.geometry.setDrawRange(0,Math.ceil(cloud.count*fraction));
  }

  dispose() {
    const resources = new Set();
    this.group.traverse(obj => {
      if (obj.isInstancedMesh) resources.add(obj);
      if (obj.geometry) resources.add(obj.geometry);
      if (obj.material) {
        if (Array.isArray(obj.material)) obj.material.forEach(m => resources.add(m));
        else resources.add(obj.material);
      }
    });
    for (const resource of resources) resource.dispose();
    this.group.clear();
    this.clouds.length = 0;
    this.fraction = undefined;
    this._inited = false;
  }
}
