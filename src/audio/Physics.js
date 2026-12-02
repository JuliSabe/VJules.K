export class Spring {
  constructor(stiffness = 160, damping = 14) {
    this.pos = 0;
    this.vel = 0;
    this.target = 0;
    this.k = stiffness;
    this.d = damping;
  }

  impulse(force) {
    this.vel += force;
  }

  setTarget(t) {
    this.target = t;
  }

  update(dt) {
    const step = Math.min(0.05, dt);
    const force = -this.k * (this.pos - this.target) - this.d * this.vel;
    this.vel += force * step;
    this.pos += this.vel * step;
    return this.pos;
  }
}