// Un único query en vuelo; no se bloquea la CPU esperando a la GPU.
export class GpuTimer {
  constructor(gl,metrics) {
    this.gl=gl;
    this.metrics=metrics;
    this.ext=gl.getExtension('EXT_disjoint_timer_query_webgl2');
    this.frames=0;
  }
  begin() {
    if(!this.ext) return;
    const {gl,ext}=this;
    if(this.pending) {
      if(!gl.getQueryParameter(this.query,gl.QUERY_RESULT_AVAILABLE)) return;
      this.pending=false;
      if(!gl.getParameter(ext.GPU_DISJOINT_EXT)) {
        const ms=gl.getQueryParameter(this.query,gl.QUERY_RESULT)*1e-6;
        this.metrics.gpuMs=+ms.toFixed(2);
        this.mean=this.mean==null?ms:this.mean+(ms-this.mean)*.25;
      }
    }
    if(this.frames++%15) return;
    this.query??=gl.createQuery();
    if(!this.query) return;
    gl.beginQuery(ext.TIME_ELAPSED_EXT,this.query);
    this.active=true;
  }
  end() {
    if(!this.active) return;
    this.gl.endQuery(this.ext.TIME_ELAPSED_EXT);
    this.active=false;
    this.pending=true;
  }
  dispose() {
    this.end();
    if(this.query) this.gl.deleteQuery(this.query);
  }
}
