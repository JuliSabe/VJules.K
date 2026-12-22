// Ensayo lógico acelerado. No crea contexto WebGL ni simula tiempo de GPU.
import assert from 'node:assert/strict';
import { State as s } from '../src/core/State.js';
import { AutoDirector } from '../src/core/AutoDirector.js';
import { VisualClock } from '../src/visual/Score.js';
import { works,legacyCount } from '../src/visual/Works.js';

const hours=Number(process.argv[2]??1);
assert.ok(hours>0 && hours<=24);
const music={features:{quality:1,intensity:.6,medium:.5,long:.4,trend:0,spread:.45,balance:.5,low:.5,percussion:.5},
  bands:{sub:.5,bass:.7,lowMid:.6,mid:.42,highMid:.4,air:.3},rhythm:{syncopation:.28},
  confidence:{phase:1,tempo:1,transient:.8,phrase:1,section:.8,beat:.9},events:{},section:'groove'};
const clock=new VisualClock(),active=new Set(),dt=1/30;
const director=new AutoDirector({music},i=>{s.curScene=s.sceneA=i;},null,null,{seed:19});
director.dispatch('configure',{scenes:works.map((_,i)=>i+legacyCount),minutes:1,hours});
director.dispatch('mode','auto');
let heap=0,changes=0;
const start=performance.now();
for(let i=0;i<hours*3600*30;i++) {
  music.time=i*dt;
  music.events.beat=music.events.transient=i%15===0;
  music.events.phrase=i%240===0;
  music.next=music.time+(15-i%15)*dt;
  music.features.trend=Math.sin(i*.003)*.21;
  music.section=i%3600<180?'break':i%3600>3300?'build':'groove';
  const before=s.curScene;
  director.update(dt,legacyCount+works.length);
  clock.advance(dt,s,music,director);
  if(before!==s.curScene) changes++;
  active.add(s.curScene);
  if(i%1800===0) {
    heap=Math.max(heap,process.memoryUsage().heapUsed);
    for(const score of clock.scores.values()) {
      assert.ok(score.history.length<=6);
      const v=score.view;
      assert.ok(v.wave.every(x=>Math.abs(x)<10));
      if(v.birds) assert.ok(v.birds.every(x=>Math.abs(x)<40));
    }
  }
}
assert.ok(clock.scores.size<=works.length);
assert.ok(director.memory.journal.length<=16384);
console.log({hours,seconds:(performance.now()-start)/1000,heapMiB:heap/1048576,changes,
  scenes:[...active],decisions:director.memory.writes,failed:[...director.failed]});
