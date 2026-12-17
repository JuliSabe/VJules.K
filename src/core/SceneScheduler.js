// Cola de cambios de escena con cuantización musical.
// Las escenas pedidas esperan al próximo múltiplo del intervalo elegido
// (medido en tiempos de 4/4) antes de aplicarse; el modo "cut" cambia al instante.

export const QUANTIZE_OPTIONS = [
  { id: 'cut', label: 'Inmediato', beats: 0 },
  { id: '1/4', label: '1/4 de compás (1 tiempo)', beats: 1 },
  { id: '1/2', label: '1/2 compás (2 tiempos)', beats: 2 },
  { id: 'bar', label: '1 compás', beats: 4 },
  { id: '4bar', label: '4 compases', beats: 16 }
];

export const QUANTIZE_BEATS = Object.fromEntries(QUANTIZE_OPTIONS.map(o => [o.id, o.beats]));

export class SceneScheduler {
  constructor(applyScene, getState) {
    this.applyScene = applyScene;
    this.getState = getState;
    this.pending = null;
  }

  request(idx, { immediate = false } = {}) {
    const st = this.getState();
    if (!Number.isInteger(idx) || idx < 0) return false;

    if (idx === st.curScene) {
      // Volver a la escena actual cancela cualquier cambio pendiente.
      if (this.pending) this.pending = null;
      return false;
    }

    const beats = QUANTIZE_BEATS[st.quantize] || 0;
    if (immediate || beats <= 0) {
      this.pending = null;
      this.applyScene(idx);
      return true;
    }

    if (this.pending && this.pending.idx === idx) return true;

    const pos = ((st.barPhase || 0) * 4) % beats;
    let remaining = (beats - pos) % beats;
    // Si el pedido cae justo sobre el borde, esperamos el próximo punto.
    if (remaining < 0.05) remaining = beats;
    this.pending = { idx, remaining, total: beats };
    return true;
  }

  cancel() {
    this.pending = null;
  }

  update(dt, bpm) {
    if (!this.pending) return;
    const st = this.getState();
    if (this.pending.idx === st.curScene) {
      this.pending = null;
      return;
    }
    this.pending.remaining -= dt * ((bpm > 0 ? bpm : 124) / 60);
    if (this.pending.remaining <= 0) {
      const idx = this.pending.idx;
      this.pending = null;
      this.applyScene(idx);
    }
  }
}
