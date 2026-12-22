export class AudioCapture {
  constructor(onStatus) {
    this.audioCtx = null;
    this.analyser = null;
    this.srcNode = null;
    this.keepAlive = null;
    this.freqData = null;
    this.timeData = null;
    this.ready = false;
    this.sourceLabel = '';
    this.onStatus = onStatus;
    // 'system' = pantalla/pestaña, 'input' = micrófono, 'line' = interfaz.
    this.mode = null;
    // Cambia en cada captura nueva para que el analizador reinicie su estado.
    this.sourceId = 0;
  }

  releaseSource() {
    if(this.player) {
      this.player.pause();
      this.player.removeAttribute('src');
      this.player.load();
      this.player.hidden=true;
      URL.revokeObjectURL(this.fileUrl);
      this.player=null;
      this.analyser?.disconnect();
    }
    if (this.srcNode) {
      try {
        this.srcNode.disconnect();
      } catch {
        // El nodo ya podía estar desconectado.
      }
      this.srcNode = null;
    }
    if (this.keepAlive) {
      // Crítico: sin esto, el micrófono/captura anterior sigue activo.
      this.keepAlive.getTracks().forEach(track => track.stop());
      this.keepAlive = null;
    }
    this.analyser = null;
    this.ready = false;
    this.mode = null;
  }

  stop() {
    this.interrupted=false;
    this.releaseSource();
    this.freqData = null;
    this.timeData = null;
    this.sourceLabel = '';
    this.onStatus?.('DEMO', '#667');
  }

  connectAnalyzer(mode) {
    this.analyser = this.audioCtx.createAnalyser();
    this.analyser.fftSize = 4096;
    this.analyser.minDecibels = mode==='input'?-100:-96;
    this.analyser.maxDecibels = mode==='input'?-20:-16;
    this.analyser.smoothingTimeConstant = 0.35;
    this.srcNode.connect(this.analyser);
    this.freqData = new Uint8Array(this.analyser.frequencyBinCount);
    this.timeData = new Float32Array(this.analyser.fftSize);
  }

  async playFile(file,player) {
    this.releaseSource();
    this.audioCtx??=new AudioContext();
    this.player=player;
    player.hidden=false;
    player.src=this.fileUrl=URL.createObjectURL(file);
    this.srcNode=this.fileNode??=this.audioCtx.createMediaElementSource(player);
    this.connectAnalyzer('line');
    this.analyser.connect(this.audioCtx.destination);
    this.mode='line';
    this.ready=true;
    this.interrupted=false;
    const id=++this.sourceId;
    player.onseeked=()=>{if(this.player===player) this.sourceId++;};
    this.sourceLabel='ARCHIVO LOCAL';
    this.onStatus?.(this.sourceLabel,'#00ffcc');
    try { await Promise.all([this.audioCtx.resume(),player.play()]); }
    catch(error) {
      if(id!==this.sourceId||this.player!==player) return;
      this.stop();
      throw error;
    }
  }

  async initStream(stream, label, mode = 'system') {
    const tracks = stream.getAudioTracks();
    if (!tracks.length) {
      stream.getTracks().forEach(t => t.stop());
      throw new Error('Sin pista de audio');
    }

    this.releaseSource();
    this.keepAlive = stream;
    try {
      if (!this.audioCtx || this.audioCtx.state==='closed')
        this.audioCtx = new (window.AudioContext || window.webkitAudioContext)();
      await this.audioCtx.resume();
      if (this.keepAlive!==stream) return;

      this.srcNode = this.audioCtx.createMediaStreamSource(new MediaStream(tracks));
      this.connectAnalyzer(mode);
    } catch (error) {
      if (this.keepAlive===stream) {
        this.releaseSource();
        this.interrupted=true;
      }
      throw error;
    }
    this.mode = mode;
    this.sourceId += 1;
    this.ready = true;
    this.interrupted=false;
    this.sourceLabel = label;

    const mute=()=>{
      if (this.keepAlive===stream) this.interrupted=tracks[0].muted===true;
    };
    tracks[0].addEventListener('mute',mute);
    tracks[0].addEventListener('unmute',mute);
    mute();
    tracks[0].addEventListener('ended', () => {
      if (this.keepAlive !== stream) return;
      this.interrupted=true;
      this.releaseSource();
      this.onStatus?.('AUDIO CORTADO', '#ff5555');
    });
    this.onStatus?.(label, '#00ffcc');
  }

  async captureSystem() {
    const stream = await navigator.mediaDevices.getDisplayMedia({
      video: { frameRate: 5 },
      audio: {
        echoCancellation: false,
        noiseSuppression: false,
        autoGainControl: false,
        channelCount: 2
      },
      systemAudio: 'include',
      selfBrowserSurface: 'exclude'
    });
    if (!stream.getAudioTracks().length) {
      stream.getTracks().forEach(t => t.stop());
      throw new Error('No llegó pista de audio. Elegí "Pantalla completa" y activá "Compartir audio del sistema".');
    }
    await this.initStream(stream, 'WINDOWS ACTIVO', 'system');
  }

  async captureInput(deviceId, mode = 'input') {
    const line = mode === 'line';
    const stream = await navigator.mediaDevices.getUserMedia({
      audio: {
        deviceId: deviceId ? { exact: deviceId } : undefined,
        echoCancellation: false,
        noiseSuppression: false,
        autoGainControl: false,
        channelCount: { ideal: line ? 2 : 1 }
      },
      video: false
    });
    await this.initStream(stream, line ? 'LÍNEA ACTIVA' : 'ENTRADA ACTIVA', line ? 'line' : 'input');
  }

  async getInputDevices() {
    const devices = await navigator.mediaDevices.enumerateDevices();
    return devices.filter(d => d.kind === 'audioinput');
  }
}
