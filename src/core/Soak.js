import { graphics, profileKey } from '../config/graphics.js';
import { byId } from '../generative/Composition.js';
import { shows } from '../director/Profiles.js';
import { indexOfWork } from '../visual/Works.js';

// Prueba local, sin permisos de audio ni escritura de proyectos.
export function soakOptions(search) {
  const q = new URLSearchParams(search);
  const seconds = Number(q.get('soak'));
  if (!Number.isFinite(seconds) || seconds<=0) return null;
  return {
    seconds: Math.min(86400,seconds),
    dwell: Math.min(120,Math.max(.25,Number(q.get('dwell')) || 6)),
    profile: profileKey(q.get('profile') || 'eco'),
    director:Object.hasOwn(shows,q.get('director'))?q.get('director'):null,
    panel:q.get('panel')==='1',
    scene: byId.get(q.get('scene'))?.scene ?? indexOfWork(q.get('scene'))
  };
}

export function startSoak(engine, state, options, director) {
  const {seconds,dwell,profile,scene} = options;
  state.auto=false;
  if (options.director) {
    state.shows.selected=options.director;
    director.analyzer.sectionDemo=true;
    director.dispatch('mode','auto');
  }
  state.transition='1beat';
  const count=scene!==null ? 1 : engine.scenes.length;
  const report=window.vjulesSoak={options, done:false, elapsed:0, cycles:0, samples:[], errors:0,
    target:graphics[profile].fps, peakMs:0, slow:0, baseline:null, growth:false,
    steady:{peakMs:0,slow:0,frames:0}};
  const panel=document.createElement('pre');
  panel.style.cssText='position:fixed;top:0;right:0;background:#000c;color:white;padding:12px;z-index:9999;pointer-events:none';
  document.body.append(panel);
  const start=performance.now(), stats=engine.metrics;
  let step=-1, last=start, sampleAt=start+500, consecutive=0;
  let nextStep=0;
  const frames=stats.frames;
  const windowMs=Math.max(1000,seconds*1000/1200);
  const gl=engine.renderer.getContext();
  const fail=()=>{ report.errors++; };
  window.addEventListener('error',fail);
  window.addEventListener('unhandledrejection',fail);
  return now=>{
    if (report.done) return;
    const elapsed=(now-start)/1000;
    const interval=now-last;
    last=now;
    report.elapsed=+elapsed.toFixed(2);
    report.peakMs=Math.max(report.peakMs,Math.round(interval));
    if (interval>1500/report.target) report.slow++;
    const drawn=state.curScene;
    if (report.baseline) {
      const steady=report.steady;
      steady.peakMs=Math.max(steady.peakMs,Math.round(interval));
      if (interval>1500/report.target) steady.slow++;
      steady.frames=stats.frames-report.baseline.frames;
      steady.fps=Math.round(steady.frames/Math.max(.001,elapsed-report.baseline.elapsed));
    }
    if (elapsed >= nextStep) {
      nextStep=elapsed+dwell;
      step++;
      if (step>0 && step%count===0) {
        report.cycles++;
        if (report.cycles===2) report.baseline={...stats,elapsed};
        if (report.cycles>2) {
          const increased=['textures','geometries','programs'].some(k=>stats[k]>report.baseline[k]);
          consecutive=increased ? consecutive+1 : 0;
          if (consecutive>=3) report.growth=true;
        }
      }
      if (!options.director && elapsed<seconds && (scene===null || step===0)) {
        engine.setScene(scene ?? step%count,{immediate:step===0 || dwell<1});
      }
    }
    if (now>=sampleAt || elapsed>=seconds) {
      if (gl.getError()!==gl.NO_ERROR) fail();
      if (stats.fault && stats.fault!==report.lastFault) {
        report.lastFault=stats.fault;
        fail();
      }
      sampleAt=now+windowMs;
      const sample={...stats,elapsed:report.elapsed,scene:drawn};
      const music=director?.analyzer?.music;
      if (music) sample.audio={...music.stats,status:music.status,tempo:music.bpm,
        confidence:music.confidence.tempo,phaseConfidence:music.confidence.phase,
        section:music.section,sectionConfidence:music.confidence.section};
      if (options.director) {
        Object.assign(sample,{phase:director.phase,section:director.music.section,
          intensity:director.intensity,pressure:director.pressure,reason:director.reason});
        report.director=director.snapshot();
      }
      report.samples.push(sample);
      report.done=elapsed>=seconds;
      report.averageFps=Math.round((stats.frames-frames)/Math.max(.001,elapsed));
      panel.textContent=`${report.done?'FIN':'Prueba'} · ${profile} · ${Math.floor(elapsed)} / ${seconds} s · ${report.cycles} ciclos\n`+
        `${stats.fps} FPS · ${stats.ms} ms · ${stats.width}×${stats.height}\n`+
        `${stats.geometries} geometrías · ${stats.textures} texturas · ${stats.programs} programas\n`+
        `${stats.losses} pérdidas · ${report.errors} errores · crecimiento: ${report.cycles<5?'sin datos':report.growth?'revisar':'no detectado'}`+
        (options.director?`\n${options.director} · ${director.phase} · escena ${drawn+1}`:'');
      if (report.done) {
        window.removeEventListener('error',fail);
        window.removeEventListener('unhandledrejection',fail);
        document.body.dataset.soak='done';
        console.info('vjulesSoak',report);
      }
    }
  };
}
