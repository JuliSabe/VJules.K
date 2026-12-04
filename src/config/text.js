// Presets y catálogo del overlay de texto. El HUD se arma desde acá.

export const TEXT_FONTS = [
  { value: "'Orbitron', sans-serif", label: 'Cyberpunk (Orbitron)' },
  { value: "'Audiowide', sans-serif", label: 'Techno (Audiowide)' },
  { value: "'Bebas Neue', sans-serif", label: 'Condensada (Bebas Neue)' },
  { value: "'Bungee', sans-serif", label: 'Bloque (Bungee)' },
  { value: "'Monoton', cursive", label: 'Neón (Monoton)' },
  { value: "'Syncopate', sans-serif", label: 'Ancha (Syncopate)' },
  { value: "'Chakra Petch', sans-serif", label: 'Cyber (Chakra Petch)' },
  { value: "'Unbounded', sans-serif", label: 'Moderna (Unbounded)' },
  { value: "'Rubik Glitch', cursive", label: 'Glitch Techno' },
  { value: "'Permanent Marker', cursive", label: 'Acid Underground' },
  { value: "'Syne', sans-serif", label: 'Berlin Techno' },
  { value: "'Major Mono Display', monospace", label: 'Minimal Mono' },
  { value: "'Press Start 2P', cursive", label: 'Retro 8-Bit' }
];

export const TEXT_MOTIONS = [
  { id: 'combo', label: 'Combo', hint: 'Flote + pulso + reacción al golpe.' },
  { id: 'pulse', label: 'Pulso', hint: 'Late con el golpe, sin desplazarse.' },
  { id: 'float', label: 'Flotar', hint: 'Deriva lenta y orgánica.' },
  { id: 'bounce', label: 'Rebote', hint: 'Salta con el kick.' },
  { id: 'shake', label: 'Sacudida', hint: 'Vibración corta en golpes y snares.' },
  { id: 'wave', label: 'Ola', hint: 'Balanceo amplio y rotación suave.' },
  { id: 'static', label: 'Quieto', hint: 'Sin movimiento automático.' }
];

export const TEXT_POSITIONS = [
  { id: 'center', label: 'Centro', x: 0.5, y: 0.5 },
  { id: 'top', label: 'Arriba', x: 0.5, y: 0.14 },
  { id: 'bottom', label: 'Abajo', x: 0.5, y: 0.84 },
  { id: 'left', label: 'Izquierda', x: 0.22, y: 0.5 },
  { id: 'right', label: 'Derecha', x: 0.78, y: 0.5 },
  { id: 'lower', label: 'Tercio inferior', x: 0.5, y: 0.68 }
];

export const DEFAULT_TEXT = {
  content: 'ACID OCEAN',
  font: "'Orbitron', sans-serif",
  colorMode: 'auto',
  color: '#00ffcc',
  size: 5.5,
  motion: 'combo',
  motionAmount: 1,
  position: 'custom',
  // Posición libre como fracción de la ventana (esquina superior izquierda).
  x: 0.32,
  y: 0.18
};
