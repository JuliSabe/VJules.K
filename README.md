# PulseVJ PRO v3

Motor de visuales reactivo al audio para VJ en vivo, hecho con Three.js, shaders GLSL y Vite.

## Requisitos

- Node.js **20.19+** o **22.12+** (requisito de Vite 8).
- Chrome o Edge para captura de audio del sistema y WebMIDI.

## Instalación y uso

```bash
npm install
npm run dev
```

Abrí `http://localhost:5173`.

### Scripts

| Script | Qué hace |
|---|---|
| `npm run dev` | Servidor de desarrollo con recarga. |
| `npm run build` | Build normal en `dist/` (se puede abrir `dist/index.html` o servirlo). |
| `npm run build:single` | Build de un solo archivo HTML en `dist/` (ideal para llevar a otra máquina). |
| `npm run preview` | Sirve el build para probarlo. |
| `npm test` | Tests de configuración, presets, estado y resortes. |

## Ajustes y presets

Toda la configuración de movimiento está en un solo lugar: la pestaña **Ajustes**.

### Presets rápidos

| Preset | Para qué |
|---|---|
| **Suave** | Intros y ambientes: movimiento lento y limpio. |
| **Club** | Equilibrio entre lectura y energía para sala. |
| **Festival** | Más brillo, golpe y movimiento para pantallas grandes. |
| **Ambiente** | Texturas suaves y bajo consumo (30 FPS). |
| **Caos** | Turbulencia y reactividad al máximo. |

Los presets sólo cambian sensibilidad, velocidad, movimiento, golpe, turbulencia, tamaño de partículas, bloom y aberración cromática. **No cambian la escena ni la paleta.** Si después movés un control a mano, el preset pasa a **Custom**.

Los controles rápidos de la pestaña Ajustes son: sensibilidad, fuerza del golpe, velocidad global, reacción al movimiento, turbulencia, tamaño de partículas, bloom y aberración cromática.

### Ajustes avanzados

La pestaña **Avanzado** agrupa el resto:

- **Reactividad al audio**: ataque, caída, umbral y decaimiento del golpe.
- **Movimiento**: resorte de zoom, inercia de cámara.
- **Color y AUTO**: paleta, rotación de matiz, saturación, ciclo automático y frecuencia de AUTO.
- **Efectos y rendimiento**: bloom, aberración, resolución de render y límite de FPS.
- **MIDI**: conexión y MIDI Learn.

Los ajustes se guardan en `localStorage` (`pulsevj_settings_v1`) al mover un control, al aplicar un preset, con **💾 Guardar ajustes** y al cerrar la página. **♻️ Restablecer** vuelve a los valores de fábrica.

## Texto y logo

La pestaña **Texto** controla el overlay que se ve sobre las escenas y en la ventana de salida.

### Movimiento

| Preset | Qué hace |
|---|---|
| **Combo** | Flote lento + pulso del golpe + reacción al kick. |
| **Pulso** | Late con el golpe sin desplazarse. |
| **Flotar** | Deriva orgánica y rotación suave. |
| **Rebote** | Salta con el kick. |
| **Sacudida** | Vibración corta en golpes y snares. |
| **Ola** | Balanceo amplio con rotación. |
| **Quieto** | Sin movimiento automático. |

El control **Intensidad** (0–2.5) escala el movimiento elegido. La animación usa `flowTime`, así que el texto mantiene la misma fase en control y salida.

### Posición y color

- **Posiciones rápidas**: Centro, Arriba, Abajo, Izquierda, Derecha y Tercio inferior. También podés arrastrar el texto con el mouse; al hacerlo la posición pasa a **Custom** y se conserva entre sesiones.
- **Color automático**: el texto toma la paleta activa de la escena y reacciona al golpe. **Manual** habilita el selector de color y mantiene ese color fijo.
- **Tamaño**: de 1.5 a 10 rem.

### Fuentes y logo

Hay fuentes de techno, neón, glitch, acid y retro: Orbitron, Audiowide, Bebas Neue, Bungee, Monoton, Syncopate, Chakra Petch, Unbounded, Rubik Glitch, Permanent Marker, Syne, Major Mono Display y Press Start 2P. Se cargan desde Google Fonts.

El **logo PNG** se puede cargar desde la misma pestaña y se sincroniza con la salida. El logo no se guarda entre sesiones (se vuelve a cargar con el selector de archivo); el texto, la fuente, el color, el tamaño, el movimiento y la posición sí se persisten.

## Modelos 3D y assets open source

La escena **10. NASA Fleet GPU** integra modelos GLB reales cargados con `GLTFLoader` de Three.js (MIT) en un hangar orbital holográfico reactivo al audio. Los modelos se normalizan automáticamente (centrado y escala), se iluminan con la paleta activa y laten con el kick y la tensión.

### Modelos incluidos

Todos provienen de [NASA 3D Resources](https://github.com/nasa/NASA-3D-Resources) (material sin copyright / dominio público):

| Modelo | Archivo |
|---|---|
| Astronauta | `src/assets/models/astronaut.glb` |
| Saturn V | `src/assets/models/saturn_v.glb` |
| Módulo Lunar Apolo | `src/assets/models/apollo_lunar_module.glb` |
| Telescopio Hubble | `src/assets/models/hubble.glb` |
| Sonda Voyager | `src/assets/models/voyager_probe.glb` |

En la pestaña **Escenas** podés elegir cuál se muestra. También podés cargar tu propio **.glb** (recomendado) desde el HUD: se aplica en la vista previa y se envía a la ventana de salida. En `npm run build:single` los modelos se incrustan en el HTML final.

### Fuentes y bibliotecas recomendadas

| Recurso | Licencia | Uso |
|---|---|---|
| [Poly Haven](https://polyhaven.com/) | CC0 | Modelos, texturas PBR y HDRIs |
| [Kenney](https://kenney.nl/assets) | CC0 | Kits de modelos low-poly y UI |
| [Quaternius](https://quaternius.com/) | CC0 | Personajes, naves y packs animados |
| [ambientCG](https://ambientcg.com/) | CC0 | Texturas PBR y materiales |
| [NASA 3D Resources](https://github.com/nasa/NASA-3D-Resources) | Dominio público | Naves, sondas, trajes y planetas |
| [Solar System Scope](https://www.solarsystemscope.com/textures/) | CC-BY 4.0 | Texturas de planetas (requiere atribución) |
| `three/examples/jsm/loaders` | MIT | GLTFLoader, DRACOLoader, KTX2Loader |
| [troika-three-text](https://github.com/protectwise/troika) | MIT | Texto 3D con SDF |
| [three-mesh-bvh](https://github.com/gkjohnson/three-mesh-bvh) | MIT | Raycasting y colisiones aceleradas |

## Captura de audio

- **💻 Audio Windows**: captura el audio del sistema. En el diálogo de Chrome/Edge elegí **Pantalla completa** y activá **Compartir audio del sistema**.
- **🎙️ Mic / Dispositivo**: captura una entrada de audio. La lista de dispositivos se completa después de dar permiso.
- **⏹️ Detener audio**: corta la captura y vuelve al modo demo de 124 BPM.

Si no hay audio activo, el motor genera un patrón de demostración para que las escenas sigan en movimiento.

## Ventana de salida / proyector

1. Abrí **Ajustes → 📺 Salida / proyector**.
2. Arrastrá la ventana al proyector y hacé **doble clic** para pantalla completa.
3. La ventana de control puede ocultar la vista previa para ahorrar GPU.

La salida recibe análisis de audio, paleta, parámetros, escena, texto (con su color resuelto), movimiento y logo por `postMessage` desde la ventana de control. También comparte el tiempo de animación (`flowTime`) para que las dos ventanas tengan la misma fase.

## Atajos

| Tecla | Acción |
|---|---|
| `H` | Ocultar/mostrar HUD |
| `1`–`9` | Cambiar de escena |
| `0` | Ir a la escena 10 (NASA Fleet) |
| `A` | Activar/desactivar modo AUTO |
| `Espacio` | Flash (mantener) |
| `F` | Pantalla completa |

## MIDI

- **CC 1–10** mapeados por defecto: sensibilidad, velocidad, golpe, turbulencia, tamaño, matiz, bloom, aberración, movimiento y saturación.
- **Pads 36–45**: escenas 1–9 y flash (el pad 43).
- **MIDI Learn**: activá `🎯 MIDI Learn`, tocá un control del HUD y después mové una perilla o pad. Un pad también puede quedar asignado a un parámetro.
- El mapa se guarda en `localStorage` (`pulsevj_midi_map`).

## Estructura

```
src/
  audio/      Captura, análisis espectral y resortes físicos
  assets/     Modelos GLB incluidos (NASA 3D Resources)
  config/     Registro de parámetros, presets, MIDI, texto y catálogo de modelos
  core/       Engine (Three.js), State, Settings, OutputSync, AutoDirector
  input/      Controlador MIDI
  scenes/     Diez escenas GPU sobre BaseScene
  shaders/    Ruido y curl noise compartidos
  ui/         HUD y movimiento compartido del overlay de texto
test/         Tests de configuración, estado, texto y física
```

## Notas de rendimiento

- Usá **Resolución de render** al 75% o 50% si el proyector va a 4K.
- El **Bloom** y la **aberración cromática** son los efectos más caros; bajalos primero.
- El modo AUTO cambia paleta/escena cada `autoEvery` segundos, o antes si detecta un drop.
- Las escenas se inicializan de forma perezosa: la activa arranca al instante y el resto se prepara en tiempos libres.
- La ventana de control y la de salida tienen contextos WebGL separados; cerrá la salida cuando no la uses.

## Limitaciones conocidas

- La captura de audio del sistema depende de Chrome/Edge y de las opciones del diálogo de compartir pantalla.
- Las fuentes se cargan desde Google Fonts; para un show totalmente offline conviene self-hostearlas.
- El flash es un destello blanco a pantalla completa: usar con precaución en personas fotosensibles.
