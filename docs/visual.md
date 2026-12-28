# Visual Engine 2.0

Las escenas 17 a 20 se describen en [Ensayo nocturno](noche.md), con comparación audiovisual, música local y tratamientos para el show.

![Tres cuadros del render de VJules.K: arquitectura suspendida, rosa y paisaje de tinta](visual.webp)

## Primera sesión

Con `npm run dev` hay cuatro vistas de ensayo que arrancan sin texto ni panel. Usan el patrón DEMO, sin pedir permisos de captura. `H` muestra los controles. En estas vistas se omiten la carga de preferencias, el guardado automático de ajustes y el autosave del proyecto. Para preparar un show usá la [interfaz habitual](http://localhost:5173/).

| Obra | Ensayo | Qué observar |
|---|---|---|
| 7 · Star Voyage | [7](http://localhost:5173/?gallery=orbit) | El grave ilumina las nubes y los anillos. Los ataques destacan el polvo y las estrellas. |
| 14 · Atlas de sal | [J](http://localhost:5173/?gallery=atlas) | Los vanos se subdividen y se separan del agua. Seguí los cambios de altura y cómo la cámara descubre pasarelas detrás de los arcos. |
| 15 · Rosa de seda | [Y](http://localhost:5173/?gallery=bloom) | El grave abre la espiral de pétalos y los ataques se propagan por los bordes. |
| 16 · Delta de tinta | [U](http://localhost:5173/?gallery=delta) | Las aves intercambian posición y velocidad. Las cordilleras se desplazan a distinta profundidad y dejan espacio al cielo. |

![Star Voyage en el render en tiempo real](orbit.jpg)

Desde 3.12, los proyectos que usan la escena 7 muestran el planeta con anillos. En **Escenas → Editar obra**, elegí **Anillos** como acento y bajá **Movimiento de cámara** a cero para ver cómo se desplaza la sombra sin cambiar el encuadre. **Complejidad** regula la cantidad de estrellas. Para ensayar con tu música, abrí la consola habitual y presioná `7`.

Cuando la escena lo admite, desplegá **Editar obra** en **Escenas**. En **Acento** podés dejar que la composición evolucione sola o destacar un componente específico. **Armonía** permite conservar el tratamiento propio, derivar una paleta análoga o complementaria, o pasar a monocromo. Para hacer una prueba de contraste, compará Delta con Migración y Monocroma contra Sello y la paleta `sumi`.

En las obras con cámara 3D, **Movimiento de cámara** en cero fija posición y focal. Al subirlo, la cámara recorre un arco entre planos y sigue las subidas y descansos con un avance gradual. Con una referencia de tempo confiable, al vencer un plano se espera hasta dos segundos del reloj de composición por un ataque alineado.

En **Atlas de sal** la materia sigue las piezas de piedra y sus reflejos. En **Rosa de seda** la luz atraviesa los bordes de los pétalos. En **Synth Ocean** el cielo y el mar comparten una dirección de luz y el reflejo usa la posición de la cámara. **Estratos** combina la profundidad y la luminancia para ordenar el cruce de siluetas, incluso cuando una capa es plana.

**Mutar forma** solicita el próximo plano. Si hay una mutación en curso, espera a que termine. **Reiniciar obra** vuelve al inicio con la configuración actual. La semilla determina la secuencia inicial; con música, el historial de decisiones depende también de la interpretación y el tiempo de entrada. El período de 8–120 s se mide en el reloj de composición. AUTO puede acelerarlo, retardarlo o anticiparse en una frase. **Mantener** conserva el plano en AUTO; **G** congela la imagen. Con el movimiento manual desactivado se detiene la secuencia y se conservan las envolventes musicales.

Los looks de usuario, snapshots y proyectos guardan los controles. La posición individual de cada ave y la historia de simulación viven durante la sesión. Al volver a una escena se retoma su estado; al importar se reconstruye a partir de su configuración. En perfiles guardados antes de esta versión hay que habilitar las obras y paletas deseadas en **Permisos, tiempos y seguridad**. Restaurar un perfil también repone los permisos de fábrica y elimina sus personalizaciones.

## De la auditoría a la arquitectura

En `32f7993` ya existían escenas Three.js aisladas, mezcla A/B, historial de feedback, carga progresiva, escalado de resolución y cuatro secuencias de formas. `Engine` aplicaba la misma óptica a toda escena y el reloj de cada generador avanzaba independientemente de sus elementos. Los eventos de Audio Engine duran un tick y la salida recibía envolventes a unos 30 Hz. Una simulación en `render()` perdería eventos, se detendría al ocultar la previa y llegaría a otro estado al conectar un proyector. También había listas de longitud fija y una regla de reserva temática que abarcaba cualquier índice a partir del 7.

Se mantuvieron `BaseScene`, el compositor, los cuatro generadores y el orden de los primeros 13 índices de proyecto. La extensión se apoya en módulos en `src/visual/`:

| Módulo | Responsabilidad |
|---|---|
| `Works.js` | Catálogo de obras, voces, planos, formas, capas, paletas, looks, acentos, coste, efectos y transiciones compatibles. Provee validación de controles y límites locales. |
| `Score.js` | En el control, después del director, `VisualClock` actualiza A/B con `analyzer.music`. Cada `Score` tiene semilla, memoria de seis combinaciones, envolventes, propagación y composición. La vista `State.artFrames[i]` contiene los datos para dibujar. |
| `Flock.js` | Integración a 30 Hz, dos buffers por bandada, separación, cohesión, alineación y campo de giro. Cada ave evalúa hasta 20 vecinos rotativos en cada paso. |
| `Artwork.js` | Adaptador Three.js y registro de capas. Mantiene materiales y objetos entre cuadros. Actualiza uniformes y presupuesto antes de dibujar. |
| `Library.js` | Funciones GLSL de ruido, distancia a disco, textura fractal, instancias, fondo, armonía y cámara. Interpola azimut, altura, radio, centro, travelling y FOV durante la mutación. Después sostiene el encuadre. |
| `Arcades.js` | Extrusión de arcos y gramática recursiva de sustitución. Se reutilizan instancias para arquitectura, escaleras y reflejos. |
| `Organism.js` | Pétalos instanciados a intervalos del ángulo áureo, propagación sobre un anillo elástico de 32 nodos, luz rasante y polen. |
| `Landscape.js` | Horizonte con eclipse o sol impreso, nueve capas de relieve con ruido 3D y aves instanciadas. El horizonte y las aves se comparten entre dos obras. |
| `GpuTimer.js` | Muestras asíncronas mediante `EXT_disjoint_timer_query_webgl2` si está disponible. Un query pendiente como máximo, sin esperar en el hilo de render. |

### Música y dirección

El motor visual consume la interpretación de [Audio Engine](audio.md). No reestima BPM, fase ni secciones. La calidad de entrada modula la respuesta. Graves y subgraves afectan la extensión y el peso; medios bajos y medios, los pliegues y el relieve; medios altos y agudos, la actividad fina. Cada obra pesa esas tres parejas de forma diferente.

- Un transitorio deja una envolvente con caída de 240 ms. Beats, contratiempos o ataques con evidencia suficiente excitan la onda elástica. Se anticipa el pulso hasta 160 ms si existe `next` y la confianza de fase llega a 0,62.
- La síncopa ponderada por confianza cambia el giro de la bandada. Tendencia, energía media, energía larga y ocupación espectral alteran perspectiva, material e iluminación durante varios segundos.
- Una frase con confianza superior a 0,55 puede abrir una transformación después del 65 % del período. Un build puede demorarla. El primer plano aparece compuesto. Las mutaciones posteriores duran entre 4 y 10 segundos de composición.
- Auto Director puntúa combinaciones de forma y cámara según intensidad, exposición, creatividad e historial. En un descanso favorece el primer acento; en un clímax, el tercero. Una petición de variación se aplaza durante la mezcla. Las restricciones de efectos se aplican a la dirección automática. El mezclador conserva las opciones manuales.
- Las escenas 8–13 son temáticas. En selección automática con señal interpretada y alternativas disponibles se reservan para un acento, clímax o frase con energía, con una separación mínima de seis minutos. La selección explícita y la necesidad de salir de una escena excluida tienen prioridad. El director normalmente usa un drop para transformar la obra presente.

`OutputSync` transmite sólo las vistas de los canales seleccionados. Una bandada de 256 aves ocupa 6 KiB de posiciones y velocidades por mensaje. En perfil de 60 FPS se intenta enviar cada tick de análisis para estas obras. La ventana de salida puede conectarse tarde. Su resolución, LOD e historial de píxeles son locales.

### Mezcla, calidad y seguridad

En **Escenas → Mezclador manual A/B**, Marea desvía las coordenadas de ambas imágenes; Teselas fragmenta la superficie en celdas con desplazamiento y reconstrucción; Estratos utiliza la profundidad real de los dos render targets. Las transparencias que no escriben profundidad heredan la del fondo. Los objetos compatibles se transforman en el interior de la obra. El cruce entre obras diferentes se hace en el compositor. Una transición automática usa un modo compatible temporal y conserva la preferencia del operador.

| Técnica | Presupuesto y decisión |
|---|---|
| Geometría y partículas | Arcos con uno o dos niveles de recursión; pétalos de 24×14 o 48×24 segmentos. Hasta 36 pétalos, 480 partículas de polen y 256 aves por bandada. La fracción gráfica depende de perfil, resolución y mezcla. |
| Luz y textura | Difusión, especular, luz de borde y oclusión aproximada en shader. Se omiten octavas, textura fina y reflejos según presupuesto. El agua usa copias invertidas; los haces submarinos se proyectan sobre el fondo. Se evitó el coste de mapas de sombra, raymarching volumétrico y refracción física por píxel. |
| Composición | Un render por canal visible. El modo Estratos reutiliza la profundidad de cada uno. La escala baja hasta 60 %. Bajo presión se reducen el bloom y los efectos caros. El objetivo es 60 FPS en Equilibrado/Alto y 30 en Eco. |
| Tiempo GPU | Se consulta aproximadamente cada 15 cuadros. La media suavizada complementa el intervalo de presentación. **Ajustes → Diagnóstico de render** informa cuando la extensión está ausente. |
| Luminancia | Pase opcional después del mapeo tonal. Compara luma de pantalla con el cuadro previo y limita la variación mediante dos buffers de media precisión. A 1080p agrega unos 32 MiB de color al activarse. Puede dejar estelas. |

En **Ajustes → Límites visuales** bajá Flash y Estrobo a cero para desactivarlos. **Suavizar luminancia** va de 0 (apagado) a 1 (máxima amortiguación). Los límites se guardan con los ajustes locales y viajan a la salida. Importar un show no los reemplaza. El menor límite entre perfil y operador prevalece. El historial se reinicia en el primer cuadro, al cambiar resolución y al recuperar WebGL. El filtro cubre el render 3D; los overlays HTML, inversión, blackout y brillo físico del proyector quedan fuera. No certifica seguridad frente a fotosensibilidad.

## Crear una obra

1. Agregá una entrada **al final** de `works` en `Works.js`. Usá un `id` único y una tecla libre. `identity` contiene universo, familia, movimiento, material, energía ideal 0–1 y costo relativo 1–3. Definí `palette`, `variants`, `looks` (nombre suave, paleta fría, nombre medio, nombre fuerte, paleta cálida) y la ganancia de bloom. Agregá colores a `pigments` si hace falta.
2. Elegí las capas compatibles en orden. `horizon` y `abyss` son fondos alternativos. `flock` necesita `budget.agents`; `spores` necesita `budget.points`. Definí formas, tres acentos en orden de intensidad, planos, voz y efectos permitidos. Cada plano es `[azimut, elevación, radio, FOV, focoX, focoY, travelling]`. Los ángulos orbitales usan radianes y el FOV usa grados.
3. Para un componente nuevo, exportá una función desde `src/visual/` y registrala en `layers` de `Artwork.js`. Recibe la obra inicializada con `{group,u,work}`. La función puede devolver `update(view,detail)`. Creá geometría y materiales una sola vez. Por ejemplo, esta capa agrega láminas muy finas con una separación que respira:

```js
import * as T from 'three';
import { instanced, shader } from './Library.js';

export function hojas({group,u}) {
  const mat=shader(u,`
    void main(){
      float i=float(gl_InstanceID)-10.;
      vec3 p=position;
      p.xy=turn(i*.07+.18*middle)*p.xy;
      p.x+=i*(.29+.16*tide);
      p.z+=sin(i*.41+clockTime*.24);
      gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
    }`, `void main(){gl_FragColor=vec4(mix(body,paper,.24),1.);}`);
  instanced(group,new T.BoxGeometry(.04,4.,.08),21,mat);
}
```

4. Usá `view.form` para un parámetro continuo o `from`, `to` y `morph` para interpolar dos geometrías. La simulación persistente debe avanzar en el control; enviá sólo los valores necesarios. `BaseScene.dispose()` libera mallas instanciadas, geometrías y materiales del grupo. Si incorporás texturas o targets propios, liberálos explícitamente.
5. Verificá presets, máscaras de perfil, A/B, Eco, cambios de tamaño y una salida conectada a mitad de la mutación. Un nuevo registro existente en `works` se incorpora automáticamente a grilla, playlist, looks, proyectos y perfiles de fábrica.

## Validación y alcance

```powershell
npm test
node tools/audio-check.mjs
node tools/visual-soak.mjs 8
$env:VJULES_HOURS='8'
node --test test/director.test.js
npm run build
npm run build:single
```

Mediciones en Chromium sobre Radeon RX 6700 XT mediante ANGLE/D3D11. Los ensayos de rotación usan DEMO y no modifican los ajustes. El promedio se redondea a FPS enteros. Un cuadro lento supera 1,5 veces el intervalo objetivo.

| Ensayo | Resultado observado |
|---|---|
| Antes, `32f7993`, `?soak=24&profile=balanced&dwell=1.6` | 1692×1142, 60 FPS, 12 cuadros lentos, pico de 82 ms, cero errores. |
| Después, misma URL y resolución | 59 FPS, 10 lentos, pico de 90 ms, cero errores. Las 25 muestras de tiempo GPU registradas por el informe estuvieron entre 1,65 y 9,11 ms. El repertorio cambió; los últimos cuadros no corresponden a las mismas escenas. |
| `?soak=57&profile=eco&dwell=0.54` | 30 FPS, seis vueltas, cero errores y pérdidas. Tras dos vueltas y al final: 138 geometrías, 89 programas y 15 texturas. |
| Segundo contexto de navegador `#output` | Recibió A/B, Estratos, Marea y Teselas. En Eco siguió a 30 FPS con la previa apagada. Se comprobó recuperación ante una pérdida WebGL forzada en otro ensayo. |
| `visual-soak.mjs 8` | 864.000 pasos sintéticos, 446 cambios, 3.372 decisiones, tres obras, sin descartes, pico muestreado de heap de Node de 15,19 MiB. Se excluyen GPU, audio físico y tiempos de espera reales. |

Para aislar una obra usá `?soak=120&profile=balanced&scene=bloom`, `scene=atlas` o `scene=delta`. Para una fecha real repetí el [protocolo del director](director.md) durante 6–8 horas en la notebook Intel con Rekordbox, entrada real y proyector. Compará GPU, memoria, fotogramas lentos, calor, cortes y legibilidad al cambiar de plano con y sin limitador. Las pruebas breves disponibles no permiten garantizar 60 FPS en la integrada ni descartar fugas en una sesión física prolongada.
