import { randomStream } from '../generative/Composition.js';

// Posición y velocidad por ave. Todos los vecinos se leen del mismo paso.
// La muestra rotativa evita el coste cuadrático en bandadas grandes.
export class Flock {
  constructor(count,seed) {
    this.count=count;
    this.data=new Float32Array(count*6);
    this.next=new Float32Array(count*6);
    this.offset=0;
    const rng=randomStream(seed);
    for(let i=0;i<this.data.length;i+=6) {
      const x=(rng()-.5)*12;
      this.data.set([x,1+1.6*Math.sin(x*.57)+rng()*2,(rng()-.5)*6,.6+rng(),rng()-.5,0],i);
    }
  }
  step(dt,v) {
    const {data:a,next:b,count}=this;
    const cx=5*Math.sin(v.time*.166),cy=2+1.45*Math.cos(v.time*.24+v.form);
    const stride=Math.min(count,20);
    for(let i=0;i<a.length;i+=6) {
      let ax=0,ay=0,az=0;
      const x=a[i], y=a[i+1], z=a[i+2];
      for(let n=0;n<stride;n++) {
        const j=6*((this.offset+n*13+i/6)%count);
        const dx=a[j]-x,dy=a[j+1]-y,dz=a[j+2]-z;
        const d=dx*dx+dy*dy+dz*dz;
        if(d>6 || !d) continue;
        const pull=.085-.18/(d+.012);
        ax+=dx*pull+.24*(a[j+3]-a[i+3]);
        ay+=dy*pull+.24*(a[j+4]-a[i+4]);
        az+=dz*pull+.24*(a[j+5]-a[i+5]);
      }
      const swirl=.36+.45*v.sync+.36*v.strike;
      ax+=(cx-x)*.37-(y-cy)*swirl;
      ay+=(cy-y)*.88+(x-cx)*swirl*.55+v.treble*Math.sin(i+v.time);
      az+=-z*.48+Math.sin(x*1.2+v.time+i)*.45;
      const vx=a[i+3]+ax*dt,vy=a[i+4]+ay*dt,vz=a[i+5]+az*dt;
      const scale=Math.min(1-dt*.28,(2.1+v.drive*2)/Math.sqrt(vx*vx+vy*vy+vz*vz+.0001));
      b[i]=x+(b[i+3]=vx*scale)*dt;
      b[i+1]=y+(b[i+4]=vy*scale)*dt;
      b[i+2]=z+(b[i+5]=vz*scale)*dt;
    }
    this.offset=(this.offset+7)%count;
    this.data=b;
    this.next=a;
  }
}
