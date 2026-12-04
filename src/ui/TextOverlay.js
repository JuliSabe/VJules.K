// Movimiento compartido del overlay: control y salida usan la misma lógica,
// la misma fase (flowTime) y el mismo análisis para que se vean iguales.

const clamp = (v, min, max) => Math.min(max, Math.max(min, v));

export function applyTextMotion(textEl, imageEl, analyzer, state) {
  if (!textEl) return;

  const amount = clamp(Number(state.textMotionAmount) || 0, 0, 2.5);
  const t = Number(state.flowTime) || 0;
  const kick = Number(analyzer?.kick) || 0;
  const snare = Number(analyzer?.snare) || 0;
  const energy = Number(analyzer?.energy) || 0;
  const punch = Number(analyzer?.springs?.punch?.pos) || 0;

  let x = 0;
  let y = 0;
  let rot = 0;
  let scale = 1;

  switch (state.textMotion) {
    case 'static':
      break;

    case 'pulse':
      scale += (state.textPulse ? punch * 0.015 : 0) + kick * 0.018 * amount;
      y -= kick * 7 * amount;
      break;

    case 'float':
      x = Math.sin(t * 0.55) * 9 * amount;
      y = Math.cos(t * 0.42) * 6 * amount;
      rot = Math.sin(t * 0.31) * 0.9 * amount;
      scale += energy * 0.018 * amount;
      break;

    case 'bounce':
      y = -Math.abs(Math.sin(t * 2.05)) * 11 * amount - kick * 12 * amount;
      scale += kick * 0.025 * amount;
      break;

    case 'shake':
      x = Math.sin(t * 47.0) * 3.2 * amount * (0.25 + kick);
      y = Math.cos(t * 53.0) * 2.2 * amount * (0.25 + snare);
      rot = Math.sin(t * 61.0) * 0.45 * amount * (0.2 + kick);
      scale += kick * 0.016 * amount;
      break;

    case 'wave':
      x = Math.cos(t * 0.7) * 4 * amount;
      y = Math.sin(t * 1.35) * 6 * amount;
      rot = Math.sin(t * 0.9) * 2.1 * amount;
      scale += Math.sin(t * 2.2) * 0.012 * amount;
      break;

    case 'combo':
    default:
      x = Math.sin(t * 0.55) * 8 * amount + Math.sin(t * 1.7) * 2 * amount;
      y = Math.cos(t * 0.42) * 5 * amount - kick * 10 * amount;
      rot = Math.sin(t * 0.33) * 1.15 * amount;
      scale += (state.textPulse ? punch * 0.015 : 0) + kick * 0.02 * amount;
      break;
  }

  textEl.style.transform =
    `translate3d(${x.toFixed(2)}px, ${y.toFixed(2)}px, 0) ` +
    `rotate(${rot.toFixed(2)}deg) scale(${scale.toFixed(3)})`;

  if (imageEl && imageEl.style.display !== 'none') {
    const imageScale = state.textPulse ? 1 + punch * 0.015 : 1;
    imageEl.style.transform = `scale(${imageScale.toFixed(3)})`;
  }
}
