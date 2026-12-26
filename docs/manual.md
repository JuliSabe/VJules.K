# Manual de VJules.K

Motor de visuales reactivo al audio para VJ en vivo, hecho con Three.js, shaders GLSL y Vite.

> **LIVE** incluye Escenas, Componer, Director, Looks, Estilo, Texto, Show y Ajustes. **STUDIO** agrega FX, edición avanzada de composiciones y controles de escena. El navegador recuerda el modo elegido.

## Composición · Visual Engine 3.0

**Componer** y **Director** comparten el mismo selector en LIVE y STUDIO. El modo de composición es independiente del modo del Director.

| Visual Engine 3.0 | Qué pasa en pantalla |
|---|---|
| **Apagado** | Se retira la composición y se guardan los ajustes. El Director puede seguir eligiendo escenas, looks y FX. Si usabas B como material, vuelve la mezcla A/B normal. |
| **Manual** | Vos controlás materia y variaciones. La obra sigue reaccionando al audio. Pasar de AUTO a Manual estabiliza el tratamiento actual. |
| **AUTO** | En Asistido o Autónomo, el Director puede variar la obra con música real. También podés pedir **Variar ahora**. Con el Director en Manual queda activa la composición base. |

El punto en **Componer** indica Manual (ámbar) o AUTO (turquesa). Al apagarlo, los bloqueos de composición quedan guardados y dejan de condicionar al Director. Los looks y el banco respetan el selector. Al cargar proyectos o snapshots se recupera el modo guardado.

![Seis combinaciones en el show](fusion.webp)

[Probar Tinta magnética](http://localhost:5173/?fusion=1) · [Originales e híbridos con música](fusion.webm) · [Una composición, tres temas](tinta.webm) · [Guía y mediciones](fusion.md)

En **LIVE → Componer**, elegí una combinación o abrí una composición guardada. Ajustá Presencia, Corriente, Luz rasante y Acercamiento. Podés fijar el sujeto, la materia o cada ruta, variar la obra y estabilizar su evolución. **STUDIO** conserva la misma composición al cambiar de modo y permite editar las ocho rutas, usar B como material de A y guardar o quitar entradas del banco. El panel empieza apagado en proyectos anteriores.

## Ensayo nocturno · Visual Engine 2.0

![Rosa de seda, Calado, Médula y Contrafase con música local](calado.webp)

[Entrar al show en modo ensayo](http://localhost:5173/?gallery=exilio) · [Ver comparación con música](respuesta.webm) · [Controles, ensayos y créditos](noche.md)

En **Director → Ensayo nocturno**, cargá un tema local. `K`, `L`, `M`, `N` y `5` eligen Exilio, La esclusa, Médula, Contrafase y [Calado](http://localhost:5173/?gallery=calado). `A` activa el director. Las cinco obras comparten con el laboratorio sus materiales, simulaciones y reloj de composición. En el show entran al mezclador, los looks, los proyectos, el rack y la salida. Si ya tenías un perfil guardado, revisá sus permisos de escena antes de usar AUTO.

**Compatibilidad:** la escena 5 de proyectos, playlists y notas MIDI (40) ahora abre Calado en lugar de Inferno. La escena 15 mantiene la clave `bloom` y abre [Rosa de seda](http://localhost:5173/?gallery=bloom). El diagnóstico de Audio Engine muestra la última frase detectada y su confianza. [Método y resultados](audio.md#frases-por-timbre).

## Laboratorio visual · Colección 01

[Abrir laboratorio](http://localhost:5173/lab.html) · [Ver las cuatro tomas y la guía](laboratorio.md)

Exilio, La esclusa, Médula, Contrafase y Calado se evalúan en una página independiente. Con **Activar audio** escuchás la secuencia de prueba. Podés elegir un archivo local, editar un material, comparar dos variantes en movimiento y grabar el resultado. `1`–`5` cambian de estudio, `H` oculta el panel y `F` abre la pantalla completa. El laboratorio queda fuera de AUTO, playlists y proyectos. Para llevarlo sin conexión, ejecutá `npm run build:lab` y copiá `dist/lab/lab.html`.

## Visual Engine 2.0

![Capturas de Atlas de sal, Rosa de seda y Delta de tinta](visual.webp)

En **Escenas** seleccioná **Atlas de sal** (`J`), **Rosa de seda** (`Y`) o **Delta de tinta** (`U`). Cuando la escena lo admite, abrí **Visual Engine 2.0** debajo de la grilla para elegir el acento, la armonía, la semilla, la cámara y el ritmo de transformación. En **Ajustes → Límites visuales** podés acotar flash y estrobo y suavizar los cambios de luminancia del render.

Si tenías un perfil guardado, marcá las nuevas obras en **Permisos, tiempos y seguridad** para habilitarlas en AUTO. Las listas de permisos existentes se respetan. [Guía de uso, biblioteca de componentes, mediciones y límites](visual.md).

## Auto Director · Inicio rápido

1. En **Ajustes**, seleccioná la entrada de audio y el perfil gráfico. En una notebook con gráfica integrada empezá con **Eco**.
2. En **Director**, elegí un **Perfil de show**. En **Dirección artística y controles** podés combinar, por ejemplo, música de cumbia y estética electrónica. Los cambios se guardan por perfil.
3. Pulsá **Iniciar AUTO** o **A**. Para volver a Manual, pulsá **A** otra vez. El programa arranca en Manual incluso al abrir un proyecto guardado.

En **Director**, regulá **Intensidad máxima**, **Evolución**, **Diversidad**, **Reactividad musical** y **Dramatismo**. Los cinco valores se guardan por perfil.

Para mantener la figura mientras cambian la materia, el color y el movimiento, activá **Un sujeto por tema** en Autónomo. **Nuevo tema** marca el relevo y permite elegir otra escena. Usalo si mezclás al mismo BPM. El programa también reconoce otro archivo local y estima algunos cambios de tema en vivo [con estas condiciones](director.md#continuidad-por-tema). Si querés sostener la figura incluso entre temas, usá **Componer → Sujeto → Fijar** con la composición activa. La playlist y las selecciones manuales conservan prioridad.

| Modo | Quién elige la escena | Qué controla el director |
|---|---|---|
| Manual | Vos o la playlist | Ninguna decisión artística. Podés reproducir o pausar las secuencias y activar los acentos de sección. |
| Asistido | Vos o la playlist | Movimiento interno, variaciones, paleta automática, intensidad, macros y FX. |
| Autónomo | Director, salvo intervenciones, playlist o mezcla manual | También selecciona escenas, prepara composiciones y decide el momento y la duración del cambio. |

**Variar ahora** avanza a la próxima forma en las escenas generativas y revisa el look. **Mantener** retiene la composición, con el audio y la animación interna activos. **Fijar universo** conserva la escena y permite variaciones. **Forzar transición** pide un cambio si el director tiene permiso. **Bajar intensidad** reduce el objetivo al 45 %. **Restaurar autonomía** libera bloqueos, detiene la playlist, vuelve a paleta automática y cierra la mezcla manual. **B** da prioridad al blackout. **I** dispara un impacto.

En **Permisos, tiempos y seguridad** podés limitar escenas por universo, temas, paletas, efectos y brillo. En Asistido y Autónomo, el estrobo comienza limitado a cero y el flash manual al 18 %. Revisá estos controles antes de proyectar. Al volver a Manual, el estrobo del rack queda acotado al último límite del perfil hasta que lo edites directamente. Revisá también las rutas de modulación activas.

[Arquitectura, prioridades, diagnóstico y ensayos de ocho horas](director.md).

## Generación por escena y rendimiento

Abrí **Director → Generación por escena** (en modo **STUDIO**). Con **Editar sin lanzar** podés preparar otra escena sin cambiar la mezcla. Cada generador tiene su propia semilla, duración por forma (15–120 segundos) y estética: electrónica, cumbia, tropical, urbano, retro o eventos sociales. **Original** recupera la estructura clásica y se usa al importar proyectos que no tenían esa configuración.

| Escena | Formas |
|---|---|
| 1 · Core Crystal | Loto, esfera, espiral, alas, órbitas |
| 3 · Wave Matrix | Plano, túnel, corona, hélice, abanico |
| 4 · Torus Knot | Trébol, estrella, trenza, roseta, eclipse |
| 6 · Synth Ocean | Mar abierto, canal, ondas concéntricas, cordillera, corrientes |

Las formas cambian sin activar AUTO. A 36 segundos por forma hay 25 etapas en 15 minutos. Los relojes avanzan aunque la escena esté fuera de pantalla. Editar un parámetro o pulsar **Reiniciar esta secuencia** vuelve al primer encuadre de esa escena. En paleta automática se mezcla un 55 % del color del estilo; con paleta manual se respeta la elección global. Los looks personales guardan la configuración de su escena. Los proyectos y snapshots guardan además la posición de las cuatro secuencias.

En **Ajustes → Rendimiento**, elegí un perfil antes de probar el show. Al cambiar de perfil se restablecen la resolución al 100 % y el límite de FPS indicado. Equilibrado es el predeterminado. Para una integrada con Rekordbox empezá con Eco y la vista previa apagada.

| Perfil | Tope de píxeles (equivalente 16:9) | FPS objetivo | Puntos en nubes grandes | Grilla Wave | Bloom |
|---|---:|---:|---:|---:|---|
| Eco | 1280×720 | 30 fijo | 25 % | 64×64 | apagado |
| Equilibrado | 1920×1080 | 60 | 55 % | 104×104 | adaptativo |
| Alto | 2560×1440 | 60 | 100 % | 160×160 | adaptativo |

Se conserva la proporción de la ventana. La escala manual y la adaptativa operan sobre ese tope. En mezcla simultánea, Eco reduce hasta otro 40 % los puntos, usa flujo simplificado en Wave Matrix y suspende feedback y zoom blur en A/B. Equilibrado reduce hasta otro 20 % los puntos. Los efectos configurados se conservan. La escala adaptativa depende de la carga local de cada pantalla.

**Ajustes → Rendimiento → Diagnóstico de render** muestra los contadores del cuadro completo, incluidos A/B y posprocesado. Si abriste Salida muestra las mediciones del proyector. [Contrato, auditoría y prueba automatizable de 8 horas](generacion.md).

## Audio Engine 2.0

En **Ajustes → Audio Engine 2.0 · Diagnóstico** podés consultar el espectro, la potencia por banda, las tendencias, el tempo, el compás probable y las confianzas. **Estilo → Sensibilidad** ajusta la detección de ataques y la reacción visual. Los moduladores de envolvente también ofrecen transitorios, energía rápida, media y lenta, intensidad y densidad espectral.

En la franja superior, `BPM · —` indica falta de evidencia y `?` indica una sección incierta. Las cuatro luces muestran el transporte visual de la playlist. La estimación de compás musical es independiente. [Método, pruebas y límites](audio.md).

En Manual, **Seguir música** está apagado por defecto. Activalo en **Looks → Respuesta musical y ensayo** para definir cuánto se suman las macros al look actual:

| Sección | Respuesta visual |
|---|---|
| Intro | Atmósfera suave |
| Ritmo | Aumento moderado de energía |
| Pausa | Estelas y algo de dramatismo al retirarse el bajo |
| Subida | Más energía y dramatismo a medida que crecen los agudos |
| Drop | Acento de energía, dramatismo y caos al volver el bombo |
| Clímax | Energía sostenida y dramatismo |
| Transición | Apertura suave y menor dramatismo |
| Silencio o calibración | Sin aportes musicales |

La intensidad y el interruptor viajan con el proyecto. Los looks y snapshots conservan los valores manuales de las macros y dejan el seguimiento como está. El proyector recibe la combinación final. **Esc** apaga el seguimiento.

**Ensayo sin equipo:** en modo DEMO, abrí **Looks → Respuesta musical y ensayo → Ensayar ciclo de 8 compases**. El patrón de 124 BPM repite cuatro compases de ritmo, uno de pausa, dos de subida y uno de regreso del bombo. Se desactiva al conectar audio real.

Asistido y Autónomo usan **Reactividad musical** del perfil. En silencio sostenido bajan la intensidad; las subidas aplazan las revisiones periódicas y un drop puede acentuar los efectos. La playlist activa mantiene el control de las escenas.

## Looks y actuación en vivo

En **Escenas**, elegí una escena. Abrí **Looks** para probar sus tres variantes o guardar una combinación propia. Hay cuatro espacios por escena. Elegí el número, escribí un nombre y pulsá **Guardar**. La biblioteca se guarda en el navegador y viaja en el JSON y el autosave del show. Cargar un snapshot conserva la biblioteca.

- **Duración A/B y looks** comparte el ajuste del mezclador: corte, 1 o 2 tiempos, o 1 compás. El cambio comienza al pulsar el botón y sigue el BPM. Un segundo look empieza desde la mezcla visual actual.
- Cada look aplica paleta, movimiento, color, bloom, aberración, macros y rack de FX excepto el estrobo. También recuerda el baile del Vaso, el nivel del Patio o los ajustes del relieve según la escena. Los ajustes globales afectan ambos canales. Lanzar un look en el panel le da prioridad por 30 segundos; la paleta manual queda fija.
- **Macros**: Energía acelera el movimiento y acerca la cámara; Dramatismo acerca el encuadre y aumenta el brillo; Caos combina caleidoscopio y separación de color; Atmósfera suma estelas y luz difusa. **A cero** elimina esos aportes.

| Control | Tecla | MIDI |
|---|---|---|
| Impacto corto | I | Nota 61 |
| Congelar o reanudar la imagen 3D | G | Nota 62 |
| Explosión con estela radial | R | Nota 63 |
| Tres variantes de la escena | — | Notas 64–66 |
| Cuatro looks guardados | — | Notas 67–70 |
| Energía, Dramatismo, Caos, Atmósfera | — | CC 26–29 |

Al congelar, el reloj, los textos y la playlist continúan. Al reanudar se muestra el instante actual. Los tres controles en vivo también funcionan por MIDI Learn, se transmiten a la salida y se limpian con **Esc**. Sus estados transitorios quedan fuera de los archivos guardados.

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
| `npm test` | Tests de configuración, presets, estado, resortes, tempo, scheduler, mezclador, moduladores, proyectos y MIDI. |

## Ajustes y presets

El panel abre en **Escenas**. La cabecera tiene el selector **LIVE / STUDIO**, **Salida ↗** y **−**; debajo están el estado de audio (tocalo para elegir una entrada), el espectro, BPM, FPS y la tira musical. Abajo siempre quedan **Flash**, **Blackout** y **Reset**. Usá **−** para minimizar el panel o `H` para ocultarlo por completo.

| Pestaña | Modo | Qué controla |
|---|---|---|
| **Componer** | Ambos | Visual Engine 3.0, sujeto, materiales, rutas, bloqueos y banco de composiciones. |
| **Escenas** | Ambos | Las 20 escenas con miniaturas, favoritas, tempo, transiciones, mezclador A/B y controles de Vaso Campeón, Patio Cumbiero, MaradonaRelief y Bandera. |
| **Director** | Ambos | Auto Director, perfiles de show, ensayo nocturno y (en STUDIO) generación por escena. |
| **Looks** | Ambos | Acciones en vivo, tres variantes de la escena, looks guardados y macros. |
| **Estilo** | Ambos | Presets, paleta, movimiento, color, respuesta al audio y cámara. |
| **FX** | STUDIO | Rack de efectos, bloom, aberración, inversión de colores y moduladores. |
| **Texto** | Ambos | Contenido, visibilidad, rebote, estilo, posición, movimiento y logo. |
| **Show** | Ambos | Proyectos JSON, autosave, snapshots y playlist. |
| **Ajustes** | Ambos | Entrada de audio, límites visuales, perfiles gráficos, diagnóstico de render, MIDI y atajos. |

En **Escenas** las tarjetas muestran una miniatura de cada escena, su número y tecla. La estrella marca favoritas y el filtro **★ Favoritas** deja sólo esas escenas; las favoritas se guardan en el navegador. **Controles de escena** agrupa Vaso Campeón, Patio Cumbiero, MaradonaRelief y Bandera. MaradonaRelief y Bandera se editan en **STUDIO**.

### Presets rápidos

| Preset | Para qué |
|---|---|
| **Suave** | Intros y ambientes: movimiento lento y limpio. |
| **Club** | Equilibrio entre lectura y energía para sala. |
| **Festival** | Más brillo, golpe y movimiento para pantallas grandes. |
| **Ambiente** | Texturas suaves y bajo consumo (30 FPS). |
| **Caos** | Turbulencia y reactividad al máximo. |

Los presets sólo cambian sensibilidad, velocidad, movimiento, golpe, turbulencia, tamaño de partículas, bloom y aberración cromática. **No cambian la escena ni la paleta.** Si después movés un control a mano, el preset pasa a **Custom**.

En **Estilo** podés ajustar sensibilidad, fuerza del golpe, velocidad, reacción al movimiento, turbulencia y tamaño de partículas. Desplegá **Color**, **Respuesta al audio** o **Cámara** para afinar cada grupo.

Los ajustes se guardan en `localStorage` (`vjulesk_settings_v1`) al mover un control, al aplicar un preset, con **Guardar ajustes** y al cerrar la página. **Restablecer** vuelve a los valores de fábrica.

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

## Escenas 10 y 11

**10 · Vaso Campeón** (`0`) camina al tempo y salta en acentos de la música, dejando pasar al menos siete tiempos y medio entre saltos. En **Escenas → Controles de escena → Vaso Campeón**, elegí **Caminar** o **Bailar**. La tecla `D` alterna los modos con la escena en A o B. El baile sigue ocho poses cada dos tiempos. El modo se guarda con el proyecto y se envía al proyector. La ilustración conserva su propia paleta.

La escena **11. Casa Nocturna GPU** usa el modelo procedural `src/models/CornerHouse3D.js` (casa de esquina con vereda, tapial, garage y rejas). Es una noche de fiesta: cielo estrellado con luna y nebulosa, ventanas cálidas que laten con el audio, farol de calle con cono de luz, luciérnagas, asfalto húmedo con reflejos y **fuegos artificiales** que se disparan con kicks/snares (y también en automático cuando no hay música).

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
- **🎙️ Micrófono**: para captar un parlante desde la laptop. La lista de dispositivos se completa después de dar permiso.
- **Línea / USB**: elegí la entrada de la interfaz (por ejemplo, Behringer) y tocá este botón. Solicita estéreo si está disponible y usa el análisis de señal directa, sin calibración de sala. Si recién diste permiso, elegí el dispositivo en la lista y tocá el botón de nuevo.
- **⏹️ Detener audio**: corta la captura y vuelve al modo demo de 124 BPM.

Con **Micrófono**, dejá el ruido habitual de la sala y pausá la música durante los primeros 1,2 segundos. El modo `MIC AUTO` mide ese nivel de fondo y aumenta gradualmente la respuesta entre 3 y 11 dB por encima del ambiente. Ajusta cada banda por separado (50 Hz–12 kHz) y usa los medios-graves como apoyo para detectar el bombo. Si cambia el ruido de la sala, pausá la música y tocá **Recalibrar entrada**. Si todavía hay demasiados golpes, subí **Estilo → Respuesta al audio → Umbral de golpe** de 0,07 a 0,10.

Si no hay audio activo, el motor genera un patrón de demostración para que las escenas sigan en movimiento.

En **STUDIO → Escenas → Controles de escena → Bandera · Casa Nocturna**, activá **Colgar en el tapial** para mostrar la tela sobre la pared de ladrillo. Podés elegir el color y escribir hasta 48 caracteres. El mensaje es independiente del texto general, se guarda con el proyecto y se sincroniza con el proyector.

## 13 · MaradonaRelief

Presioná `E` y abrí **STUDIO → Escenas → Controles de escena → MaradonaRelief · Luz y material**. Tiene tres variantes: `noche-celeste` (grafito y luz hielo), `oro-azteca` (arcilla oscura y ámbar) y `blanco-marfil` (piedra clara y contraluz marfil). Viven en la paleta global y en el selector **Estilo → Paleta**, así el modo **AUTO** puede elegirlas o alternarlas cuando pasa a MaradonaRelief; las paletas generales se traducen a la variante más afín (frías a celeste, cálidas a oro, neutras a marfil) para no romper el material. En el panel del relieve, **Automática · según paleta o AUTO** (por defecto) deja que manden la escena y el modo automático; elegir una variante allí fija ese acabado. Ajustá también profundidad, giro de luz (0 detiene la órbita), luz de borde y vetas doradas. Los graves expanden el relieve hasta un 3,2 %, los medios modulan la luz y el paralaje y los picos de energía encienden el kintsugi. Con música también aceleran el giro de luz y de las órbitas, el paralaje de cámara, el barrido topográfico, la deriva de la bruma y el avance, giro y turbulencia del polvo; en calma vuelven a su deriva lenta. Los ajustes se guardan con el proyecto y las fases animadas se envían al proyector.

El HTML offline incluye `maradona recortado.jpg` (720×1280) y `VidGuy_maradona recortado_depth.jpg` (432×768). Para cambiarlos, usá dos URL de imágenes alineadas con la misma proporción. El retrato define el encuadre y la silueta: al cargarlo se recorta el negro conectado al borde (tolerancia 14 en `SilhouetteMask.js`). El mapa de profundidad usa blanco para lo más cercano y admite fondo gris. **Microrelieve** regula el detalle del retrato y **Altura del eclipse** ubica el centro de los anillos desde la base (0,80 por defecto).

Confirmá cada campo al salir. Sin alguno de los mapas se muestra un busto procedural. Un GLB estático autocontenido tiene prioridad; se usa su geometría con el material de la escena. Si falla, se vuelve a los mapas. Los recursos externos requieren acceso desde el navegador y permiso CORS. **Restaurar retrato incluido** restablece las tres fuentes.

### Atmósfera y movimiento de MaradonaRelief

En el mismo panel, **Atmósfera** (0,75) regula la bruma y los haces de contraluz. **Anillos del eclipse** (0,8) controla tres órbitas que giran y laten con graves, agudos y caídas. **Polvo en suspensión** (0,8) ajusta la densidad y el brillo de 1280 partículas: sus partículas de silueta salen disparadas en cada golpe y el resto acelera su ascenso, giro y centelleo con los agudos. **Onda topográfica** (0,55) modula el barrido que recorre el relieve, cuya velocidad crece con graves, medios y agudos. Podés apagar cada capa llevándola a cero.

**Energía global** (1) modifica el contraste y el brillo del conjunto. En los picos de energía, la cámara se acerca suavemente y se intensifican las vetas y la onda.

## Torus Knot y Patio Cumbiero

**4 · Torus Knot** combina un nudo trenzado, un ojo animado, un calendario lunar y tres cometas que pulsan al tempo.

**12 · Patio Cumbiero** (`W`) tiene cuatro niveles acumulativos. Elegilos en **Escenas → Controles de escena → Patio Cumbiero** o usá `+` y `-` cuando esté en A o B. Podés cambiar de nivel en cualquier dirección sin cortar la escena. Los proyectos y snapshots guardan el nivel elegido.

1. **Llegada**: río, palmeras, luna y una guirnalda cálida.
2. **Balanceo**: segunda guirnalda y luciérnagas.
3. **Baile**: luces alternadas en la costa y reflejos al contratiempo.
4. **Fiesta**: farolitos flotantes y haces suaves sobre el agua.

## Escenas 8 y 9

- **8 · Anyma Titan**: en tempo automático, el titán alterna puños con los ataques de graves. Con tap, MIDI o tempo de proyecto sigue el reloj musical. El brazo se prepara al final del tiempo anterior y el vidrio se rompe en el cuadro del impacto. Durante la subida abre las manos.
- **9 · Dune Worm**: el gusano emerge de dunas iridiscentes frente a un eclipse. Los graves abren las fauces, el bombo dispara embates y la tensión intensifica las visiones de la especia. Para ver la composición original usá la paleta por escena y desactivá Espejo y Kaleido.

## Ventana de salida / proyector

1. Pulsá **Salida ↗** en la cabecera.
2. Arrastrá la ventana al proyector y hacé **doble clic** para pantalla completa.
3. La ventana de control puede ocultar la vista previa para ahorrar GPU.

La salida recibe análisis de audio, paleta, parámetros, escena, mezclador A/B, rack FX, texto (con su color resuelto), movimiento y logo por `postMessage` desde la ventana de control. También comparte el tiempo de animación (`flowTime`) y la fase de beat para que las dos ventanas tengan la misma fase.

## Atajos

| Tecla | Acción |
|---|---|
| `H` | Ocultar/mostrar HUD |
| `1`–`9` | Encolar escena 1–9 (sigue la cuantización) |
| `0` | Encolar escena 10 (Vaso Campeón) |
| `D` | Alternar entre caminar y bailar en la escena 10 |
| `Q` | Encolar escena 11 (Casa Nocturna) |
| `W` | Encolar escena 12 (Patio Cumbiero, nota MIDI 60) |
| `E` | Encolar escena 13 (MaradonaRelief) |
| `J` / `Y` / `U` | Atlas de sal / Rosa de seda / Delta de tinta |
| `K` / `L` / `M` / `N` | Exilio / La esclusa / Médula / Contrafase |
| `+` / `-` | Subir o bajar el nivel de Patio Cumbiero |
| `Shift` + escena | Cambio inmediato sin esperar la cuantización |
| `T` | Tap tempo (marcá el pulso 3 veces o más) |
| `B` | Blackout (pantalla negra en control y salida) |
| `Esc` | Reset seguro: quita blackout, vuelve al preset Club, texto visible, sin invertir y limpia la cola |
| `A` | Activar/desactivar modo AUTO |
| `X` | Auto-transición a la escena siguiente (con la transición elegida) |
| `Espacio` | Flash (mantener) |
| `F` | Pantalla completa |
| `Alt` + `1`–`4` | Cargar snapshot 1–4 con transición suave |
| `Alt+Shift` + `1`–`4` | Guardar snapshot 1–4 |

## Tempo, cuantización y calidad adaptativa

- **Tempo**: en modo demo el reloj corre a 124 BPM; con audio activo se combinan ataques multibanda y autocorrelación de cambios espectrales. **Tap tempo** (`T` o botón en Escenas) y **MIDI clock** (`0xF8`/`0xFA`/`0xFB`/`0xFC`, 24 ppqn) fijan el BPM manualmente; al dejar de recibir reloj MIDI o pulsar **BPM automático** se vuelve al modo automático. El BPM y la fase de beat se comparten con la ventana de salida.
- **Lanzamiento de escenas**: el selector *Cambio de escena* ofrece `Inmediato`, `1/4 de compás`, `1/2 compás`, `1 compás` y `4 compases`. La escena pedida queda encolada (botón en ámbar con cuenta regresiva) y se aplica en el próximo punto; `Shift` + botón/tecla cambia al instante. El director respeta la cola manual y prioriza las frases estimadas cuando hay confianza de tempo.
- **Resolución adaptativa**: activada por defecto. El motor mide el tiempo de frame (ventana de ~2 s) y baja el `renderScale` de 100% a 60% en pasos de 10%; si aún no alcanza el objetivo de FPS apaga el bloom. Tras tres ventanas estables recupera un paso. El objetivo es `fpsCap` o 60 FPS y hay un tope de ~2560×1440 de píxeles efectivos. Se puede prender/apagar desde **Ajustes → Resolución adaptativa**.
- **Proyector**: con la salida abierta, el indicador superior muestra sus FPS y Ajustes muestra su calidad. Si pasan 3 segundos sin recibir mediciones, aparece «Salida: sin datos». Control y salida comparten la configuración y adaptan la resolución según su carga local.
- **Blackout / reset**: `B` tapa control y salida con un overlay negro sincronizado; `Esc` aplica el preset Club, limpia la cola, apaga flash/inversión/blackout, muestra el HUD y el texto.

## Mezclador A/B, FX, moduladores y proyectos

### Mezclador A/B y transiciones (pestaña **Escenas**)

Cada escena se renderiza en su propio render target y se mezclan A y B al vuelo; la mezcla y el rack de FX se sincronizan con la ventana de salida.

- **Crossfader A/B** (0–1): con B en `—` elegí una escena B o mové el fader (toma la escena siguiente). **⇄ Invertir A/B** intercambia capas y **↺ Cortar a A** vuelve a una sola escena.
- **Transición** para cambios de escena y `X`: `Corte inmediato`, `1 tiempo`, `2 tiempos` o `1 compás` (los cambios se cuantizan según el selector de Escenas).
- **Modo de mezcla**: `Crossfade`, `Aditivo`, `Screen`, `Luma wipe`, `Marea`, `Teselas` o `Estratos`. La mezcla viaja a la salida como `mx` (`[A, B, crossfade, modo]`).

### Rack de FX

Cada efecto tiene un botón de encendido y un slider de intensidad 0–1; prenderlo aplica su intensidad por defecto y se puede automatizar por MIDI Learn o moduladores:

| FX | Qué hace |
|---|---|
| **Feedback** | Estelas por retroalimentación del cuadro anterior (ping-pong). |
| **Kaleido** | Simetría polar en espejos. |
| **Espejo** | Reflejo horizontal simétrico. |
| **Pixelar** | Bloques de píxeles grandes. |
| **Zoom blur** | Estela radial hacia el centro. |
| **Strobe beat** | Destello sincronizado al beat (usar con moderación). |

Los presets básicos también fijan una combinación de FX. El estado `fx` se guarda en ajustes, proyectos y se envía a la salida.

### Moduladores (**STUDIO → FX → Moduladores**)

Rutas que suman un offset (`Cantidad` de −3 a 3) al valor base de parámetros o FX:

- **Fuentes**: `LFO` (seno, triángulo, sierra, cuadrada, aleatoria; velocidad en ciclos por tiempo), `Step` (secuencia de 8 o 16 pasos), `Envolvente` (kick, snare, tensión) y `Beat` (formas sincronizadas al compás).
- **Curvas** por ruta: lineal, exponencial o suave.
- **Destinos**: parámetros de audio/movimiento/color, bloom/aberración y claves del rack `fx.*`.
- Se aplican después del audio y de `AutoDirector`, y cada `Cantidad` admite MIDI Learn (`mod:<id>:amount`). Las rutas se guardan en ajustes y proyectos.

### Proyectos, snapshots y playlist (pestaña **Show**)

- **Proyecto**: **Exportar JSON** / **Importar JSON** conserva nombre, escena, mezcla manual A/B, BPM, parámetros, paleta, FX, texto, moduladores, playlist y mapa MIDI. Sigue leyendo archivos `version: 1`. Las transiciones en curso guardan su destino. El tempo automático se recupera como tal; el reloj MIDI activo tiene prioridad.
- **Autosave** cada 15 s y al cerrar la página. **Restaurar autosave** recupera el último guardado. **Recuperar sesión anterior** usa una copia local separada del último autosave que había al abrir el control. Se conserva una sesión anterior por navegador y origen.
- **Snapshots 1–4**: `Alt+Shift+1..4` guarda y `Alt+1..4` carga. Una escena individual usa transición suave y una mezcla manual recupera directamente su posición. Se mantienen el nombre del proyecto, el reloj, la cuantización, la playlist en curso, el rendimiento y los controles MIDI.
- **Playlist**: secuencia de escenas con duración en compases (1–64). Iniciar o saltar a mano muestra la escena enseguida y completa el compás parcial antes de contar los compases elegidos. Mientras se reproduce, AUTO puede variar efectos y paleta, pero la playlist decide las escenas. MIDI: `48` anterior, `49` iniciar/detener, `50` siguiente.

## MIDI

- **CC 1–11** mapeados por defecto: sensibilidad, velocidad, golpe, turbulencia, tamaño, matiz, bloom, aberración, movimiento, saturación y crossfader A/B.
- **CC 20–25**: intensidad del rack FX (feedback, kaleido, espejo, pixelar, zoom blur, strobe).
- **Pads 36–47**: escenas 1–11 y flash (el pad 43); **48–51**: playlist anterior, play/pausa, siguiente y auto-transición; **52–55**: cargar snapshots 1–4; **56–59**: guardar snapshots 1–4.
- **MIDI avanzado**:
  - **Encoders relativos** (`twos` complemento a dos o `binary` centrado en 64).
  - **Pickup/takeover** opcional: el control espera hasta cruzar el valor actual antes de saltar.
  - **Bancos/páginas** de mapa (4), cambiables desde el HUD o por MIDI.
  - **14 bits y NRPN** (`CC 99/98/6/38`) para controles finos.
  - **Feedback de salida**: `sendCC`/`sendNote` reflejan estados en LEDs/pads de las salidas MIDI.
  - **Acciones**: snapshots, playlist, transición siguiente, bancos y FX además de parámetros.
- **MIDI clock** (24 ppqn) sincroniza el BPM y la fase de beat.
- **MIDI Learn**: activá `🎯 MIDI Learn`, tocá un control del HUD (incluye sliders de FX, crossfader, moduladores y parámetros) y mové una perilla o pad. Un pad también puede quedar asignado a un parámetro.
- El mapa se guarda en `localStorage` (`vjulesk_midi_map`) y se restaura al importar proyectos completos.

## Estructura

```
src/
  audio/      Captura, análisis espectral, tempo (TempoTracker) y resortes físicos
  assets/     Modelos GLB incluidos (NASA 3D Resources)
  config/     Registro de parámetros, presets, MIDI, texto y catálogo de modelos
  core/       Engine (Three.js), Passes, State, Settings, OutputSync, AutoDirector, SceneScheduler, Modulators, Playlist, Project
  input/      Controlador MIDI (notas, CC, relativos, NRPN, bancos, feedback y reloj)
  lib/        DRACOLoader aligerado y decoder WASM para glTF
  models/     Modelos procedurales (casa de esquina, Anyma Titan y Dune Worm)
  scenes/     Trece escenas GPU sobre BaseScene
  shaders/    Ruido y curl noise compartidos
  ui/         HUD y movimiento compartido del overlay de texto
test/         Tests de configuración, estado, texto, física, tempo, scheduler, mezclador, moduladores, proyectos y MIDI
```

## Notas de rendimiento

- Usá **Resolución de render** al 75% o 50% si el proyector va a 4K.
- El **Bloom** y la **aberración cromática** son los efectos más caros; bajalos primero.
- `autoEvery` conserva el intervalo base de revisión artística. El tiempo orientativo por escena se configura en minutos por perfil.
- Las escenas se inicializan de forma perezosa: la activa arranca al instante y el resto se prepara en tiempos libres.
- La ventana de control y la de salida tienen contextos WebGL separados; cerrá la salida cuando no la uses.

## Limitaciones conocidas

- La captura de audio del sistema depende de Chrome/Edge y de las opciones del diálogo de compartir pantalla.
- La versión web carga fuentes desde Google Fonts. El HTML autónomo usa las fuentes instaladas o sus alternativas locales para evitar solicitudes de red.
- El flash es un destello blanco a pantalla completa: usar con precaución en personas fotosensibles.
