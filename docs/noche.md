# Ensayo nocturno en el show

![Rosa de seda, Calado, Médula y Contrafase](calado.webp)

[Calado](http://localhost:5173/?gallery=calado) ocupa la escena 5 (MIDI 40), antes Inferno. También está en el [laboratorio](http://localhost:5173/lab.html?art=calado). El grave abre un corte entre estratos de papel y el contratiempo separa sus cuencas. Comparte con Contrafase el filtrado de líneas, la anulación del estrobo del rack y el suavizado mínimo de luminancia. Médula incorpora relieve, luz móvil por frase y dos vórtices acoplados. En Contrafase el disco alterna entre el fondo y el frente de las dos planchas de tinta. [Rosa de seda](http://localhost:5173/?gallery=bloom) conserva la tecla `Y` del antiguo Herbario.

![Cuatro capturas del compositor](noche.webp)

[Exilio](http://localhost:5173/?gallery=exilio) · [La esclusa](http://localhost:5173/?gallery=esclusa) · [Médula](http://localhost:5173/?gallery=medula) · [Contrafase](http://localhost:5173/?gallery=fase)

Con `npm run dev`, esos enlaces abren el programa completo en ensayo. Se omiten los ajustes guardados, el autosave y el texto. En la [entrada habitual](http://localhost:5173/) el mismo panel está en **Director → Ensayo nocturno**. Los índices internos 16–19 se agregan al final. Los perfiles nuevos incluyen las cuatro obras; los perfiles previos conservan sus permisos.

## Prueba de escucha

1. Bajá el volumen antes de elegir un archivo. El reproductor local lo reproduce en bucle y lo conecta al analizador de línea mediante Web Audio. Una búsqueda reinicia la calibración. Abrir una captura desconecta el archivo y viceversa. No se sube ni se guarda en el proyecto.
2. En Manual, elegí **Exilio** y alterná **Respuesta de la obra**. Esperá el retorno de los fragmentos. La referencia desactiva el envío musical a los cinco estudios, incluido el canal B. La reproducción, las rutas del usuario, el rack y el director siguen activos. Para aislar el efecto dejá los valores de ensayo y usá **Reiniciar obra** antes de repetir el pasaje.
3. **Original** recupera el tratamiento del laboratorio dentro del compositor del show. El tone mapping, la paleta, la cámara, el bloom y los límites locales pueden cambiar el resultado respecto de `lab.html`. **Noche · AUTO** permite que el tratamiento cambie; el botón superior **Iniciar AUTO** controla la dirección del show. Usá **Asistido** para mantener una escena. `H` oculta el panel, `F` activa pantalla completa.
4. Probá los tres looks de fábrica, cambiá la armonía o fijá un tratamiento en **Escenas → Editar obra**. En **Show** guardá el proyecto desde la entrada habitual. Las notas MIDI por defecto 71–74 seleccionan las cuatro obras. Con MIDI Learn asigná respuesta, cámara, complejidad y los dos deslizadores específicos de cada obra. Los destinos `art.*` siguen a la obra seleccionada.
5. Para probar dos capas elegí La esclusa en A y Médula en B, transición Marea, mezcla 50 %, feedback 18 % y zoom blur 15 %. Abrí **Salida** y volvé a activar la vista previa para exigir ambas ventanas.

## Qué se comparte

Antes, el laboratorio registraba sus obras por separado y la señal de caída se calculaba dentro del render. Ahora `visual/Studies.js` alimenta `Works`, las paletas, las identidades del director y los looks. `Score` y `Interpretation` calculan una vista por canal en el reloj de análisis. `Stage` aplica esa vista a los mismos materiales en ambas aplicaciones. El show renderiza al destino A/B del Engine. El laboratorio conserva el editor, la síntesis, los presets experimentales y la grabación. La guía del arreglo sintético sólo se usa en el laboratorio. El show descarta los impulsos DEMO para estas obras.

| Obra | Señal y gesto | Capacidad reutilizable en `src/visual` |
|---|---|---|
| Exilio · K | El ataque desplaza el frente de erosión, engrosa el metal y acelera el vuelo. Los acentos laterales curvan el viento. Al bajar la energía el resorte vuelve a las anclas. | `Fragments.js`: `fragmentGeometry` acepta triángulos indexados o planos. `fragmentMotion` asigna una partícula por cara y acepta un programa de fuerzas GLSL. El retrato aporta máscara, luces y mapas tangentes. |
| La esclusa · L | La subida retiene la apertura; la entrada libera las compuertas. La percusión separa las láminas del eclipse y altera el reflejo. | `Esclusa.js`: `atmosphere` integra bruma con 4, 9 o 16 muestras sobre el campo de `Surface.js`. |
| Médula · M | Los impulsos generan vórtices y ondas. Los contratiempos alimentan una segunda fuente de tinta. La intensidad sostenida cambia la velocidad de advección. | `Medula.js`: `fluidSimulation` expone velocidad y pigmento, acepta pases de fuerzas y transporte y conserva el solver de presión. |
| Contrafase · N | El frente grave desplaza el borde del disco. La percusión altera el registro angular de las planchas. | `Contrafase.js`: `interference` filtra la portadora con derivadas. La variante nocturna ensancha las líneas. |

`Library.js` aporta armonización y gradación nocturna. Los diez tratamientos combinan tinte, metal, agitación, amplitud de cámara y articulación. La elección automática pondera sección, estilo, obra, intensidad y exposición reciente. Se sostiene por siete segundos salvo una caída confirmada. El foco manual prevalece en el acento. El director sigue administrando formas, planos, permisos, paletas, duración, efectos y transiciones. Las respuestas rápidas tienen envolventes distintas y la energía lenta gobierna el movimiento de fondo.

## Grabaciones y derechos

[Comparación de Exilio](respuesta.webm): izquierda sin respuesta de la obra, derecha activa; misma semilla y pasaje de *Singularity 1*. [Exilio con cumbia](sincopa.webm): misma configuración activa, otra grabación. Se recortaron extractos a partir de aproximadamente 1:06, con ajuste de nivel, codificación VP9/Opus y montaje en paralelo en la primera toma. Las dos interpretaciones son capturas independientes. Los enlaces siguientes corresponden a las fichas y licencias declaradas por los proveedores. No se incluyen los MP3 completos.

| Etiqueta de ensayo | Autor, pista y fuente | Licencia |
|---|---|---|
| House | [Tioben Neenot · Singularity 1](https://archive.org/details/jamendo-171702) | [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/) |
| Tech House | [Raymundo Mendoza · Wrist Watch](https://archive.org/details/unfound53) | CC BY 3.0 |
| Progressive House | [Clear Majeure · Bright Memories Inside Me](https://archive.org/details/jamendo-174539) | CC BY 3.0 |
| Melodic Techno | [BiP! · Ancient Code](https://archive.org/details/bip-ancient-code-official-audio-10) | [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/), sólo ensayo |
| Techno minimal | [Sven Laux · Warren Knows Them Too](https://archive.org/details/miniatura031SvenLaux-HoyMonkEp) | CC BY 3.0 |
| Cumbia | [Naxuel Tevez · Sale hacer lío](https://archive.org/details/jamendo-287207) | CC BY 3.0 |

Son etiquetas de catálogo que pueden superponerse. La ficha de Ancient Code incluye varios géneros. Para el mármol CC0 y las demás fuentes consultá [la investigación inicial](laboratorio.md).

En el montaje paralelo, al reducir a 368×104 en gris y medir el cambio absoluto medio entre cuadros a 30 FPS, el lado sin respuesta dio 0,24 niveles sobre 255 y el activo 5,68. Al alinear 23 subidas locales de energía por debajo de 160 Hz, el lado activo pasó de 4,90 en el cuadro anterior a 6,20 en el siguiente. Es una observación de ese fragmento; influyen la compresión y el movimiento de cámara. No mide la latencia física de una sala.

## Mediciones y límites

En Chrome con la RX 6700 XT se reprodujeron los segundos 65–85 de cada tema, con AUTO, perfil Electrónica limitado a estas cuatro escenas, reactividad 1 y duración de referencia de 30 segundos. En orden de reproducción:

| Tema | Ataques | Beats confirmados | Contratiempos | Última estimación BPM |
|---|---:|---:|---:|---:|
| Wrist Watch | 42 | 31 | 3 | 120 |
| Sale hacer lío | 11 | 0 | 0 | 87 |
| Warren Knows Them Too | 22 | 0 | 0 | 56 |
| Singularity 1 | 20 | 15 | 0 | 128 |
| Bright Memories Inside Me | 6 | 3 | 0 | 140 |
| Ancient Code | 31 | 1 | 2 | 127 |

El tempo estimado puede quedar a mitad de tiempo. Se observó una subida en techno. Estos recortes no confirmaron frases ni drops. La respuesta a esos eventos se probó por separado con señales controladas. En la sesión AUTO aparecieron Exilio, Contrafase y La esclusa; Médula se ensayó también por selección directa. Para pasajes sin fase fiable se aprovecha el crecimiento de la potencia entre 20 y 150 Hz y los ataques espectrales.

Prueba de dos ventanas en Chrome/ANGLE D3D11, vista previa y salida de 1280×720, La esclusa + Médula como en el paso 5. Lecturas puntuales tras el ajuste final de luz y de la envolvente de graves:

| Calidad | FPS salida | Resolución interna salida | GPU control / salida |
|---|---:|---|---|
| Eco | 30 | 1280×720 | 2,35 / 2,12 ms |
| Equilibrado | 60 | 1152×648 | 3,66 / 3,06 ms |
| Alto | 60 | 1280×720 | 4,41 / 3,99 ms |

Eco recorta feedback y zoom blur al mezclar. La resolución es adaptativa por ventana. La salida recibe parámetros, cámara, tratamiento, tiempo e impulsos del mismo reloj. Los estados físicos se integran en cada GPU: al conectar tarde, recuperar el contexto, cambiar de calidad o usar distintas frecuencias de render pueden diferir las vetas y las partículas. Conviene abrir la salida antes de empezar. En el HTML autónomo se usaron fuentes locales de reserva, se alternaron las cuatro escenas y se forzó pérdida y recuperación del contexto con la red desactivada.

Contrafase anula su contribución al estrobo del rack y activa suavizado mínimo de luminancia. El flash manual conserva su límite independiente. Evaluá la trama a baja luz antes de una fecha. Faltan proyección física, controlador MIDI físico, Intel i5-120U y sesión prolongada con el software de DJ.
