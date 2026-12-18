// Intervalos de presentación en CPU; no son tiempos de ejecución de GPU.
export class FrameMetrics {
  frames=0; losses=0; changes=0; fps=0; ms=0; worst=0;
  #last=0; #elapsed=0; #count=0; #worst=0;

  quality(width,height,profile,scale,bloomOff) {
    if (this.width && (width!==this.width || height!==this.height || profile!==this.profile ||
        scale!==this.scale || bloomOff!==this.bloomOff)) this.changes++;
    Object.assign(this,{width,height,profile,scale,bloomOff});
  }

  tick(now) {
    const dt=now-this.#last;
    if (this.#last && dt>0) {
      this.#elapsed+=dt;
      this.#count++;
      this.#worst=Math.max(this.#worst,dt);
      if (this.#elapsed>=500) {
        this.ms=+(this.#elapsed/this.#count).toFixed(2);
        this.fps=Math.round(1000/this.ms);
        this.worst=Math.round(this.#worst);
        this.#elapsed=this.#count=this.#worst=0;
      }
    }
    this.#last=now;
  }

  record({render,memory,programs}) {
    this.frames++;
    this.calls=render.calls;
    this.triangles=render.triangles;
    this.points=render.points;
    this.geometries=memory.geometries;
    this.textures=memory.textures;
    this.programs=programs.length;
  }
}
