import { byScene } from '../generative/Composition.js';
import { isTheme } from '../visual/Works.js';

// La sección musical describe el audio. La fase describe la intención visual.
// Un silencio o un acento puede alterar el clima sin cambiar de escena.
export function advanceTimeline(d,dt) {
  const {state:s,music:m,p}=d;
  const spec=byScene.get(s.curScene);
  const seq=spec && d.sequences.get(s.curScene);
  const calm=d.ambient || m.section==='break' || m.section==='silence';
  const progress=Math.min(1,d.elapsed/(3600*p.hours));
  const arc=.68+.32*Math.sin(progress*Math.PI);
  const energy=.48+p.response*(m.energy*1.12+m.level*.52-.31);
  const accent=m.section==='drop' ? .36 : m.section==='climax' ? .24 : m.section==='build' ? .18 : 0;
  const goal=(d.reduced ? .45 : 1)*p.intensity*(calm ? .16 : Math.min(1,arc*energy+accent*2*(p.drama??.5)*p.response));
  d.intensity=Math.min(p.intensity,d.intensity+(goal-d.intensity)*(1-Math.exp(-dt/(calm?1.3:3))));
  d.phase=s.mixAnimating?'Transición':d.ambient?'Ambiental':calm?'Resolución':
    m.section==='drop'||m.section==='climax'?'Clímax':m.section==='build'?'Expansión':
    m.section==='transition'?'Enlace':d.age<8?'Introducción':
    seq?.mix>0 && d.observed?.style!=='original'?'Mutación':'Desarrollo';
  if (m.bar) d.barRate=.9+.22*m.energy;
  d.rate+=((calm ? .28 : d.barRate*(.65+d.intensity))*p.speed-d.rate)*Math.min(1,dt*.6);
  s.directorRate=d.hold?0:d.rate;

  const pace=p.speed*(.8+d.intensity*.5);
  const duration=p.minutes*60/pace;
  const interval=s.params.autoEvery/pace;
  d.next=Math.max(0,interval-d.timer);
  d.nextScene=Math.max(0,duration-d.age);
  if (d.hold || m.signal===0 || d.ambient || d.stale || d.lost) return;
  d.timer+=dt;
  d.age+=dt;
  if (s.mixAnimating || d.blocked('look')) return;
  // Sin métrica confirmada, preferir un ataque medido antes que agotar la espera.
  const pulse=m.beat && d.timer>interval+6;
  const due=d.timer>=interval && (m.phrase || (m.bar && d.timer>interval+4) || pulse || (m.confidence<.45 && d.timer>=interval*1.15)
    || d.timer>interval+12);
  const drop=m.drop && d.timer>=4 && d.now-d.lastDrop>18;
  if (drop) d.lastDrop=d.now;
  // Una variación reciente no debe tapar el comienzo de frase al vencer
  // la duración de escena. Mantener el descanso y el bloqueo en la subida.
  const structural=m.phrase || m.boundary;
  const boundary=structural && s.autoScenes && !d.locked && d.age>=duration && !calm && !p.perTrack && !d.pinned;
  const develop=structural && d.timer>=Math.max(6,interval*.55) && !calm;
  if (d.targets && !drop && (m.candidate==='build' || (!due && !boundary && !develop))) return;
  const excluded=!p.scenes.includes(s.curScene) || (!p.themes && isTheme(s.curScene));
  const change=d.age>=duration && !drop && !calm &&
    (structural || m.confidence<.45 || pulse && d.age>duration+6 || d.age>duration+16);
  return !d.pinned && (excluded || change && !p.perTrack)?'scene':'variation';
}
