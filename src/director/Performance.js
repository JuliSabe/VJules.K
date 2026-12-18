// El escalado fino sigue en Engine. Este segundo umbral sólo interviene
// tras varios segundos de problemas y exige una recuperación más larga.
export class PerformanceGuard {
  bad=0; good=0; pressure=false; stalled=0; stale=0;
  update(dt,s,engine,output) {
    const remote=!!output?.outWin;
    const report=remote?output.performanceReport:engine?.metrics;
    const stale=remote && (!report || performance.now()-report.at>3000);
    this.stale=stale?this.stale+dt:0;
    if (!report || stale || s.live.frozen || (!remote && !s.showPreview)) return;
    const fps=s.profile==='eco'?30:s.fpsCap||60;
    if (report.lost || (!remote && engine?.contextLost)) {
      this.stalled=this.good=this.bad=0;
      return;
    }
    const slow=report.scale<.78 || (report.ms>0 && report.ms>1250/fps);
    this.bad=slow?this.bad+dt:0;
    this.good=slow?0:this.good+dt;
    if (this.bad>5) this.pressure=true;
    if (this.good>24) this.pressure=false;
    this.stalled=report.frames===this.frames?this.stalled+dt:0;
    this.frames=report.frames;
    if (report.fault && report.fault!==this.fault) {
      this.fault=report.fault;
      return report.fault;
    }
    if (this.stalled>8 || this.bad>15 && report.ms>2500/fps) {
      this.stalled=this.bad=0;
      return 'Render sin avance o sobrecarga grave';
    }
  }
}
