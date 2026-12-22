# Laboratorio visual · Colección 01

[Abrir galería de tomas](lab/index.html) · Abrí el archivo junto a los cuatro WebM para reproducirlos sin conexión. Podés escuchar cada obra o comparar las dos que comparten pista. La vista de cuatro se reproduce en silencio. La sincronización de los reproductores es aproximada.

![De izquierda a derecha y de arriba abajo: Exilio, La esclusa, Médula y Contrafase](lab/coleccion.webp)

| Estudio en vivo | Toma con sonido | Qué mirar |
|---|---|---|
| [01 · Exilio](http://localhost:5173/lab.html?art=exilio&clean) | [Presión · 128](lab/exilio.webm) | El perfil se vuelve a formar durante la pausa. En la entrada del bajo, seguí la corriente que nace detrás de la oreja. |
| [02 · La esclusa](http://localhost:5173/lab.html?art=esclusa&music=half&clean) | [Ruptura · 96](lab/esclusa.webm) | Mirá el tamaño de la figura respecto del dique. El cambio de luz atraviesa primero la abertura y luego se deshace en el agua. |
| [03 · Médula](http://localhost:5173/lab.html?art=medula&clean) | [Presión · 128](lab/medula.webm) | Elegí una veta y seguí su deformación después de que el golpe haya pasado. |
| [04 · Contrafase](http://localhost:5173/lab.html?art=fase&music=half&clean) | [Ruptura · 96](lab/fase.webm) | Seguí el naranja detrás de las dos tramas. Probá bajar «Desfase» con el mismo ritmo. |

Las tomas son registros del canvas a 1024×576 con síntesis propia. Para apreciar el detalle fino y juzgar la fluidez, usá la [versión interactiva](http://localhost:5173/lab.html). El video comprimido pierde definición en el grano y las interferencias.

## Cómo hacer una escucha comparada

1. Abrí `lab.html` con `npm run dev`. En una vista limpia, `H` o doble clic recupera el panel. `F` alterna pantalla completa. Con `1`–`4` cambiás de estudio; Espacio pausa. Si estás editando un valor, salí del campo antes de usar el teclado.
2. El arranque usa una guía muda. **Activar audio** sintetiza un ciclo de 32 tiempos: **Presión** (128 BPM, bombo regular), **Ruptura** (96, bajo sincopado) o **Suspensión** (80, acordes sin percusión). Los dos primeros cambian de sección en los tiempos 8 y 16, contando desde cero. La síntesis comparte el reloj del análisis. Para estas pistas se conoce la partitura: el laboratorio aporta tempo, frase, sección y entrada, y Audio Engine mide las bandas, ataques y dinámica. La guía muda sólo aproxima esos estímulos.
3. Con **Escuchar archivo local** el audio se decodifica en memoria, se reproduce en bucle y Audio Engine interpreta todo, incluidas las secciones. El archivo permanece en el equipo. Usá fragmentos cortos: un set entero puede agotar la memoria. Bajá el volumen de monitoreo antes de abrirlo.
4. Fijá una configuración con **Fijar A**, cambiá obra o parámetros y pulsá **Comparar**. Las dos instancias se reinician juntas y leen el mismo cuadro musical. Usá el divisor para revelar las dos versiones o probá Fundido, Marea y Teselas. **Repetir** vuelve al inicio de la pista y reinicia las simulaciones. **Sólo B** libera el render paralelo. La referencia A guarda los controles; la posición de la simulación se reconstruye.
5. En **Material** podés escribir GLSL para modificar `c` en B. Probá **Ej. Plata**. Se valida el fragmento antes de cambiarlo. Un error de sintaxis conserva el acabado previo. Usá únicamente código propio o revisado: un shader válido de coste excesivo puede colgar la GPU. Los pases de simulación se editan en `src/lab`, fuera de este control.
6. **Guardar** conserva obra, semilla, controles y acabado en el almacenamiento del navegador. Hasta 60 presets; el mismo nombre reemplaza el anterior. No incluye archivos musicales. Los presets del HTML local pueden quedar separados de los de `localhost`.
7. **Grabar 15 s** toma el canvas sin panel y el sonido activo al empezar. **Terminar grabación** permite cortar antes. Usá **Descargar toma** antes de grabar otra. Mantené la página visible y evitá cambiar de pista o resolución mientras grabás. Requiere `captureStream` y `MediaRecorder` con WebM.

El laboratorio no modifica la rotación, los perfiles, los proyectos ni las preferencias del escenario. Tampoco tiene los límites de luminancia del compositor del show. Contrafase puede generar vibración óptica por el alto contraste. Evaluá a brillo bajo y a distancia antes de cualquier proyección pública. Cerrá el laboratorio durante una fecha: aun en otra pestaña usa la misma GPU y puede mantener audio activo.

## Revisión del repertorio anterior

| Obra | Diagnóstico a partir de las [capturas](visual.webp) y la evolución de sus planos | Decisión |
|---|---|---|
| Atlas de sal | Escaleras, arcos lejanos y copias sumergidas compiten por el primer plano. El ocre unifica todo, incluso los materiales que deberían separar distancias. El sol queda detrás de las torres; al cambiar de plano, los cruces de escaleras y la subdivisión condicionan la lectura. El grave cambia dimensiones pero cuesta percibir si se atraviesa un lugar o se mira una maqueta. | Probar una sola abertura, un testigo humano y una fuente de luz que gobierne la escala. Es la base de La esclusa. |
| Herbario abisal | La transparencia y las líneas finas describen una piel atractiva. En los pliegues superpuestos se pierde la distinción entre delante y detrás. La floración y las ondas musicales conservan casi siempre una masa central aislada sin referencia externa. | En Exilio hay una silueta reconocible que puede perder materia y recuperarla. En Médula el movimiento llega hasta los bordes. |
| Delta de tinta | La reserva clara y el disco rojo ofrecen una lectura inmediata. El relieve se repite en franjas y las aves forman un nudo compacto. Con música intensa, la migración apenas cambia la relación entre el cielo y la montaña. | Conservar la economía de tintas para Contrafase y hacer que el desplazamiento relativo transforme el dibujo entero. |

La [integración nocturna](noche.md) conserva las entradas anteriores y agrega los cuatro estudios con índices 16 a 19.

## Investigación y decisiones

- **Rastro y gesto.** En [Forms, de Memo Akten y Quayola](https://www.memo.tv/works/forms/) interesa cuánto dura el rastro de una acción. En Exilio el impulso excita fragmentos con retorno elástico; en Médula la corriente conserva una historia de deformaciones. Son composiciones originales.
- **Simulación en GPU.** Se estudiaron [GPUComputationRenderer](https://threejs.org/docs/pages/GPUComputationRenderer.html), [partículas WebGPU de Three.js](https://threejs.org/examples/webgpu_compute_particles.html), [Notch](https://manual.notch.one/2026.2/en/docs/learning/simulations/particles/overview-of-particles), [Feedback TOP de TouchDesigner](https://docs.derivative.ca/Feedback_TOP) y [WebGL Fluid Simulation](https://github.com/PavelDoGreat/WebGL-Fluid-Simulation) (MIT). Se eligió WebGL 2 para compartir el renderizador existente. WebGPU compute queda como opción para vecindades y volúmenes más costosos. El laboratorio no requiere instalar las otras plataformas.
- **Fluido.** [GPU Gems, capítulo 38](https://developer.nvidia.com/gpugems/gpugems/part-vi-beyond-triangles/chapter-38-fast-fluid-dynamics-simulation-gpu) fundamenta la separación entre advección, divergencia, relajación de presión y proyección. Médula implementa esos pasos en GLSL propio con pares de texturas RG16F. Un segundo campo transporta pigmento y un trazador fino a mayor resolución. La presión se resuelve aproximadamente, con amortiguación y fuentes continuas. No hay conservación exacta de masa.
- **Luz y espacio.** [hg_sdf de Mercury](https://mercury.sexy/hg_sdf/) (demoscene), [estudio volumétrico en Shadertoy](https://wallisc.github.io/rendering/2020/05/02/Volumetric-Rendering-Part-1.html) y [MeshPhysicalMaterial](https://threejs.org/docs/pages/MeshPhysicalMaterial.html). La esclusa combina distancias analíticas en planos, paralaje, reflejo perturbado y un recorrido corto de muestreo de bruma. La figura, el contrapeso laminado y los contrafuertes se dibujan en el shader. La cámara recorre un intervalo lateral limitado; el dique no admite órbita libre. Exilio usa normales tangentes, luces de estudio aproximadas, contraluz y una franja metálica especular.
- **Geometría, textura y patrón.** [Blend Shapes de Houdini](https://www.sidefx.com/docs/houdini/nodes/sop/blendshapes.html) conserva correspondencias para interpolar superficies. En Exilio cada una de las 17.456 caras conserva su ancla. La GPU integra velocidad y distancia frente a repulsión y atracción; el vértice calcula giro y viento. El movimiento conserva la identidad de cada pieza. No se resuelven colisiones. [The Book of Shaders](https://thebookofshaders.com/09/) orientó la investigación de patrones y [ruido fractal](https://thebookofshaders.com/13/). Contrafase atenúa las franjas subpíxel mediante derivadas espaciales; el proyector puede reintroducir aliasing.
- **Licencias.** Se consultó [LYGIA](https://github.com/patriciogonzalezvivo/lygia/blob/main/LICENSE.md); su licencia Prosperity limita el uso comercial gratuito. Se descartó la incorporación de esa biblioteca. No se copiaron shaders de Shadertoy ni proyectos de terceros.

## Recursos incorporados

| Recurso | Procedencia y licencia | Integración |
|---|---|---|
| `src/lab/assets/marble.bin`, `stone.jpg`, `normal.jpg` | [Marble Bust 01](https://polyhaven.com/a/marble_bust_01), Rico Cilliers · [Poly Haven, CC0](https://polyhaven.com/license) | [Manifiesto del proveedor](https://api.polyhaven.com/files/marble_bust_01), glTF 1k, rangos de los accessors originales; se comprobaron tamaños y sumas MD5 del binario y ambas texturas. 701.572 bytes totales. Datos estáticos incluidos localmente, sin servicio externo en ejecución. No se usa el mapa de rugosidad. |
| Three.js y `GPUComputationRenderer` | [Three.js](https://github.com/mrdoob/three.js/blob/dev/LICENSE), MIT, revisión 187 del proyecto | Addon mantenido en la misma distribución; se usa sólo en Exilio. Los demás shaders, la música y la interfaz del laboratorio se escribieron para VJules.K. |

## Integración y ensayo

`lab.html` tiene su propio contexto WebGL, ciclo de render y almacenamiento. `src/visual/Studies.js` declara las cuatro obras. El show y el laboratorio comparten `Stage`, `Score`, `frameCamera`, las funciones de color y los uniformes de Visual Engine. El laboratorio usa `MixPass` y `GpuTimer`. Al activar la comparación se reservan dos destinos de render. Cada obra libera sus materiales y simulaciones al salir; los datos fuente del busto quedan en caché para la siguiente carga.

`npm run build` genera ambas páginas. `npm run build:single` produce el show autónomo. Ejecutá **después** `npm run build:lab` para crear `dist/lab/lab.html` con los recursos incrustados: los builds del show limpian `dist`. El modo de desarrollo y los dos HTML independientes comparten el código fuente.

| Calidad | Límite de píxeles | Bruma | Velocidad / tinta, alto en texels | Jacobi |
|---|---:|---:|---:|---:|
| Eco | 650.000 a 30 FPS | 4 | 96 / 432 | 4 |
| Equilibrada | 1.600.000 a 60 FPS | 9 | 160 / 720 | 8 |
| Alta | 3.800.000 a 60 FPS | 16 | 240 / 1080 | 14 |

Eco también omite el detalle de normales del retrato. Automática comienza en Equilibrada y reduce a Eco tras cuatro ventanas seguidas por debajo de 46 FPS. Si sigue debajo de 21 FPS, sale de la mezcla y elige Contrafase. Exilio y Médula necesitan `EXT_color_buffer_float`; sin esa extensión se ofrece Contrafase. Los cambios de calidad reinician la simulación. Un perfil manual conserva el nivel elegido.

## Selección después de ver las tomas

**Primera elección: Exilio.** Tiene dos lecturas a distancia: el perfil y la estela. Protegí el centro del rostro de la erosión, moví la turbulencia detrás de la sien y agrupé el vuelo de las piezas. Lo reservaría para una entrada de bajo o un retorno después de un corte. La franja de oro todavía cruza los ojos; verificaría cuánto se repite ese gesto en un set.

**Segunda elección: La esclusa.** La figura humana y su sombra funcionan como medida del espacio. Reemplacé un bloque rectangular por un eclipse laminado. En la primera grabación, la abertura se cerraba durante el clímax; ajusté la respuesta para que el impulso de la entrada sostenga el movimiento hasta que tome el relevo la energía lenta. Funciona mejor en una construcción larga.

**Médula** tiene continuidad y deja respirar el show. En el primer ensayo desaparecía casi todo el pigmento al replegarse. Incorporé una segunda veta de baja densidad y un trazador que conserva el detalle. Aún depende de la semilla y la historia del flujo: puede quedar sin un centro claro. **Contrafase** permite cambiar de lenguaje en una sección corta. Reduje la frecuencia y velocidad de las tramas; comprobaría la interferencia con el panel LED real antes de programarla.

### Qué se midió

Chromium, ANGLE/D3D11, Radeon RX 6700 XT, un estudio por vez. Tres lecturas del panel por combinación, guía muda Ruptura en Eco y Suspensión en Alta. Rangos observados durante la iteración, antes del último ajuste de apertura y pigmento. La lectura de GPU corresponde a consultas espaciadas y puede incluir el cambio de obra. Son ensayos cortos.

| Obra | Eco · 981×662 · GPU | Alta · 1693×1143 · GPU |
|---|---:|---:|
| Exilio | 0,32–0,33 ms | 0,79–1,31 ms |
| La esclusa | 0,92–1,12 ms | 3,23–3,26 ms |
| Médula | 0,31 ms | 1,24–2,76 ms |
| Contrafase | 0,20 ms | 0,57 ms |

Las últimas dos ventanas por obra dieron 30 FPS en Eco y 60 en Alta. La grabación agrega carga: en la toma final de La esclusa el panel terminó en 57 FPS, con una separación de más de 100 ms entre dos análisis y sin fijación independiente del pulso. El reloj de la pista de ensayo siguió dando la posición de la frase. El WebM captura hasta 30 FPS; las tomas duran de 14,6 a 15,1 segundos. Se revisaron seis momentos por video, además del render en vivo. Las pruebas incluyeron comparación y material GLSL válido e inválido. Se abrió el HTML autónomo en Chrome sin conexión, con selección de obras, recuperación de preset, mezcla y un WebM local como fuente de audio. Se usó Playwright Core 1.66.1 (Apache-2.0) como herramienta temporal de validación, sin incluirlo en la aplicación.

Estos resultados corresponden al laboratorio original. Para el ensayo con grabaciones reales y las limitaciones de proyección consultá la [segunda etapa](noche.md).
