import { State } from './State.js';

export class OutputSync {
  constructor(engine, analyzer, onRemoteSceneChange) {
    this.engine = engine;
    this.analyzer = analyzer;
    this.onRemoteSceneChange = onRemoteSceneChange;
    this.outWin = null;
    this.ovVer = 1;
    this.ovSent = 0;
    this.lastSig = '';

    this.vjText = document.getElementById('vj-text');
    this.vjImage = document.getElementById('vj-image');
  }

  init() {
    if (State.isOutput) {
      document.getElementById('hud').style.display = 'none';
      document.body.style.cursor = 'none';
      document.title = 'PulseVJ - Salida';
      this.vjText.style.pointerEvents = this.vjImage.style.pointerEvents = 'none';

      addEventListener('dblclick', () => document.documentElement.requestFullscreen?.());
      addEventListener('message', e => this.receiveState(e.data));
      window.opener?.postMessage({ hello: 1 }, '*');
      return;
    }

    addEventListener('message', e => {
      if (e.data?.hello) this.ovSent = -1;
    });
  }

  openOutput(onStateChange) {
    if (this.outWin && !this.outWin.closed) {
      this.outWin.focus();
      return;
    }
    this.outWin = window.open(location.href.split('#')[0] + '#output', 'pulsevj_out', 'width=1280,height=720');
    if (!this.outWin) {
      alert('El navegador bloqueó la ventana emergente. Permitila para esta página.');
      return;
    }
    this.ovSent = -1;
    State.showPreview = false;
    document.getElementById('canvas-container').style.visibility = 'hidden';
    onStateChange?.(true);
  }

  overlayState() {
    return {
      t: this.vjText.innerText,
      f: this.vjText.style.fontFamily,
      c: this.vjText.style.color,
      s: parseFloat(this.vjText.style.fontSize) || 5.5,
      tl: this.vjText.offsetLeft / innerWidth,
      tt: this.vjText.offsetTop / innerHeight,
      td: this.vjText.style.display || 'inline-block',
      i: this.vjImage.getAttribute('src') || '',
      id: this.vjImage.style.display,
      is: parseFloat(this.vjImage.style.maxWidth) || 260,
      il: this.vjImage.offsetLeft / innerWidth,
      it: this.vjImage.offsetTop / innerHeight,
      tp: State.textPulse,
      W: innerWidth
    };
  }

  applyOverlay(o) {
    const k = innerWidth / o.W;
    this.vjText.innerText = o.t;
    this.vjText.style.fontFamily = o.f;
    this.vjText.style.color = o.c;
    this.vjText.style.fontSize = o.s * k + 'rem';
    this.vjText.style.left = o.tl * innerWidth + 'px';
    this.vjText.style.top = o.tt * innerHeight + 'px';
    this.vjText.style.display = o.td;
    State.textPulse = o.tp;

    if (o.i) {
      if (this.vjImage.getAttribute('src') !== o.i) this.vjImage.src = o.i;
      this.vjImage.style.display = o.id;
    } else {
      this.vjImage.removeAttribute('src');
      this.vjImage.style.display = 'none';
    }
    this.vjImage.style.maxWidth = this.vjImage.style.maxHeight = o.is * k + 'px';
    this.vjImage.style.left = o.il * innerWidth + 'px';
    this.vjImage.style.top = o.it * innerHeight + 'px';
    if (!o.tp) this.vjText.style.transform = this.vjImage.style.transform = 'scale(1)';
  }

  sendState(onClosed) {
    if (!this.outWin) return;
    if (this.outWin.closed) {
      this.outWin = null;
      State.showPreview = true;
      document.getElementById('canvas-container').style.visibility = 'visible';
      onClosed?.();
      return;
    }

    const sig = [
      this.vjText.innerText, this.vjText.style.fontFamily, this.vjText.style.color,
      this.vjText.style.fontSize, this.vjText.offsetLeft, this.vjText.offsetTop,
      this.vjText.style.display, (this.vjImage.getAttribute('src') || '').length,
      this.vjImage.style.display, this.vjImage.style.maxWidth, State.textPulse, innerWidth
    ].join('|');

    if (sig !== this.lastSig) {
      this.lastSig = sig;
      this.ovVer++;
    }

    const a = this.analyzer;
    const msg = {
      b: a.bands,
      k: [a.kick, a.snare, a.hat, a.energy, a.tension],
      sp: [a.springs.zoom.pos, a.springs.punch.pos, a.springs.swayX.pos, a.springs.swayY.pos],
      t: a.trigOut,
      p: State.params,
      c: State.curScene,
      pal: State.palTgt.map(c => '#' + c.getHexString()),
      bl: State.bloomBase,
      ab: State.abAmount,
      st: document.getElementById('strobe-overlay').style.opacity,
      inv: State.inverted,
      q: State.quality,
      fps: State.fpsCap
    };
    a.trigOut = false;

    if (this.ovVer !== this.ovSent) {
      msg.ov = this.overlayState();
      this.ovSent = this.ovVer;
    }
    this.outWin.postMessage(msg, '*');
  }

  receiveState(d) {
    if (!d?.b) return;
    Object.assign(this.analyzer.bands, d.b);
    [this.analyzer.kick, this.analyzer.snare, this.analyzer.hat, this.analyzer.energy, this.analyzer.tension] = d.k;
    [
      this.analyzer.springs.zoom.pos,
      this.analyzer.springs.punch.pos,
      this.analyzer.springs.swayX.pos,
      this.analyzer.springs.swayY.pos
    ] = d.sp;
    if (d.t) this.analyzer.trig = true;

    Object.assign(State.params, d.p);
    if (d.c !== State.curScene) this.onRemoteSceneChange(d.c);
    d.pal.forEach((h, i) => State.palTgt[i].set(h));
    State.bloomBase = d.bl;
    State.abAmount = d.ab;
    document.getElementById('strobe-overlay').style.opacity = d.st;
    document.body.style.filter = d.inv ? 'invert(1)' : 'none';
    if (d.q !== State.quality) {
      State.quality = d.q;
      this.engine.applyQuality();
    }
    State.fpsCap = d.fps;
    if (d.ov) this.applyOverlay(d.ov);
  }
}