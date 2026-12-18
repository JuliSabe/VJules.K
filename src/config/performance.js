export const MACROS = [
  { key: 'energy', label: 'Energía', hint: 'Velocidad y acercamiento', cc: 26 },
  { key: 'drama', label: 'Dramatismo', hint: 'Encuadre y brillo', cc: 27 },
  { key: 'chaos', label: 'Caos', hint: 'Caleidoscopio y separación de color', cc: 28 },
  { key: 'air', label: 'Atmósfera', hint: 'Estelas y luz difusa', cc: 29 }
];

export function unit(value) {
  return Number.isFinite(value) ? Math.min(1, Math.max(0, value)) : 0;
}

export function macros(data) {
  return Object.fromEntries(MACROS.map(({ key }) => [key, unit(data?.[key])]));
}

export function liveState(data) {
  return { frozen: data?.frozen === true, impact: unit(data?.impact), burst: unit(data?.burst) };
}
