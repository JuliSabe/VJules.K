# Composición · Visual Engine 3.0

[Comparación de 36 segundos](fusion.webm): original a la izquierda, combinación a la derecha. Dos tomas independientes del show sobre el mismo pasaje de *Wrist Watch*, de Raymundo Mendoza. Cada seis segundos se seleccionó otra combinación para mostrar las seis en orden. Ese montaje es una prueba manual.

| Ensayo con `npm run dev` | Qué mirar |
|---|---|
| [Tinta magnética](http://localhost:5173/?fusion=1) | Las líneas de Contrafase siguen las coordenadas que transporta la tinta. El balance entre graves y percusión inclina las planchas. |
| [Flor líquida](http://localhost:5173/?fusion=2) | La corriente dobla los pétalos y desplaza el polen. La veta se ilumina según la normal de cada pétalo. |
| [Escultura estratificada](http://localhost:5173/?fusion=3) | El busto retiene los fragmentos y se abre en cortes horizontales con filos de cobre. |
| [Arquitectura óptica](http://localhost:5173/?fusion=4) | La máscara de los muros delimita el grabado y deja libre la entrada. |
| [Erosión](http://localhost:5173/?fusion=5) | El pigmento decide qué caras se desprenden. Una máscara protege el perfil. |
| [Botánica topográfica](http://localhost:5173/?fusion=6) | Las curvas de nivel siguen el relieve de la corola y las cuencas de Calado. |

[Tinta magnética con tres músicas](tinta.webm): *Wrist Watch*, *Singularity 1* de Tioben Neenot y *Sale hacer lío* de Naxuel Tevez. Fragmentos desde aproximadamente 1:05, recortados y codificados en VP9/Opus. Los tres audios son CC BY 3.0; [fuentes y licencias](noche.md#grabaciones-y-derechos). Las grabaciones contienen tramas ópticas en movimiento.

## Operación

- Para conservar cambios, entrá al [show habitual](http://localhost:5173/). Los enlaces de ensayo omiten la persistencia. En **Componer**, elegí una combinación y ajustá **Presencia**. **Variar** prueba otra configuración sobre el mismo sujeto. **Fijar** excluye el componente de las variaciones y de AUTO. Las ocho rutas, el banco y la transferencia B están en el mismo panel.
- Elegí **Manual** o **AUTO** en el selector de Visual Engine 3.0 para habilitar los controles. Con **Sujeto** fijo y el Director en Asistido o Autónomo, **AUTO** permite la evolución musical. Pasar a **Manual** estabiliza las intensidades y la materia dominante. **Apagado** quita la composición sin detener al Director. Una playlist o una selección manual todavía puede cambiar la escena.
- **Usar otra visual como material** conecta B a la superficie de A. El fader controla la transferencia. Desactivá **B sobre A** para volver a la mezcla normal. Las transiciones de escena usan la mezcla habitual.
- **Guardar** conserva el sujeto, las intensidades, la materia dominante, los bloqueos y la mezcla manual en un banco de 48 entradas. En AUTO captura la variación actual sin detenerla. El mismo nombre reemplaza la anterior. Para incluir paleta, efectos y demás ajustes guardá el proyecto. MIDI Learn admite los ocho deslizadores `fusion.*`.
- En el [laboratorio](http://localhost:5173/lab.html?art=bloom), copiá la versión original a A y editá B en **Composición**. Los presets del laboratorio incluyen los parámetros de composición y el código GLSL. El banco del show es independiente.

## Alcance y pruebas

`FusionScore` recibe eventos e intensidades del Audio Engine, conserva memoria de las elecciones y envía pesos interpolados a la salida. Señal incierta, silencio y DEMO limitan las decisiones. Los controles de composición empiezan apagados. El material se puede cambiar entre propio, tinta, porcelana, cobre, papel y obsidiana.

Ocho obras leen datos directamente en sus shaders: Star Voyage, Atlas de sal, Rosa de seda, Exilio, La esclusa, Médula, Calado y Contrafase. En las otras doce, el mezclador estima altura, máscara y normal a partir del color y la profundidad disponibles. La precisión depende del contenido del buffer de profundidad. La transferencia B aporta color; el campo de velocidad proviene de Médula. Si está en A o B se reutiliza su simulación; en otro caso se crea una cuando hace falta. Cada ventana integra su propia física, por lo que una salida que se conecta tarde puede tener otra distribución de tinta. La comparación del laboratorio mantiene simulaciones independientes.

- Chrome, RX 6700 XT, ventanas de 1280×720, Rosa con Médula en B al 75 %, feedback 18 % y zoom blur 15 %. Muestras de vista previa/salida: Eco 30/30, Equilibrado 59/60, Alto 60/60 FPS. Anchos internos: 1024/1280, 1024/1152 y 896/1280 respectivamente. Eco omite esos dos efectos durante la mezcla. Se recorrieron los 20 sujetos con transferencia sin errores WebGL.
- Una reproducción completa de *Sale hacer lío* con Rosa fija mantuvo la escena durante 181 s, con siete elecciones de AUTO y mediana de 60 FPS a 960×540. Hubo 20 beats confirmados y ninguna frase detectada. Los cambios también pueden provenir de sección y energía.
- Al repetir la prueba durante el desarrollo de 3.10, con la misma obra fija y **Un sujeto por tema**, se observaron 131 beats, 98 ataques de banda ancha, 0 frases y 0 cambios de arreglo. La mediana fue de 60 FPS y se mantuvo la misma escena. Son ejecuciones distintas en tiempo real; [la comparación sobre datos idénticos](audio.md#lectura-de-graves-y-cambios-de-arreglo--310) cubre 100 s.
- En 1800 s simulados con mediciones de los seis archivos de [ensayo](noche.md), bandas reconstruidas y pasajes repetidos, el director usó los seis sujetos habilitados y las diez combinaciones. Se registraron 106 estados sucesivos contando el inicial. Esta prueba acelerada evalúa decisiones, sin render continuo. Queda pendiente evaluar repetición percibida en sala, rendimiento en integrada y sincronía con hardware externo.
