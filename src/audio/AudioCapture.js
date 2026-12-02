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
  }

  async initStream(stream, label) {
    const tracks = stream.getAudioTracks();
    if (!tracks.length) throw new Error('Sin pista de audio');
    this.keepAlive = stream;
    this.audioCtx = this.audioCtx || new (window.AudioContext || window.webkitAudioContext)();
    await this.audioCtx.resume();

    if (this.srcNode) this.srcNode.disconnect();
    this.srcNode = this.audioCtx.createMediaStreamSource(new MediaStream(tracks));
    this.analyser = this.audioCtx.createAnalyser();
    this.analyser.fftSize = 4096;
    this.analyser.minDecibels = -96;
    this.analyser.maxDecibels = -16;
    this.analyser.smoothingTimeConstant = 0.35;

    this.srcNode.connect(this.analyser);
    this.freqData = new Uint8Array(this.analyser.frequencyBinCount);
    this.timeData = new Uint8Array(this.analyser.fftSize);
    this.ready = true;
    this.sourceLabel = label;

    tracks[0].addEventListener('ended', () => {
      this.ready = false;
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
    await this.initStream(stream, 'WINDOWS ACTIVO');
  }

  async captureInput(deviceId) {
    const stream = await navigator.mediaDevices.getUserMedia({
      audio: {
        deviceId: deviceId ? { exact: deviceId } : undefined,
        echoCancellation: false,
        noiseSuppression: false,
        autoGainControl: false
      },
      video: false
    });
    await this.initStream(stream, 'ENTRADA ACTIVA');
  }

  async getInputDevices() {
    const devices = await navigator.mediaDevices.enumerateDevices();
    return devices.filter(d => d.kind === 'audioinput');
  }
}