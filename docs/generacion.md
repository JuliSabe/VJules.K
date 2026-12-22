# Motor generativo · integración y validación

## Punto de partida

En `24e8ea9` ya había 13 escenas activas, render A/B con descarte de canales invisibles, inicialización en tiempos libres, resolución adaptativa, recuperación de contexto, plantillas de looks, MIDI, moduladores, análisis musical y transporte por `postMessage`. La previa deja de dibujar al abrir Salida, salvo que el operador vuelva a habilitarla. Se conserva el análisis por worker. El catálogo temático sigue en sus posiciones originales.

Core Crystal (`crystal`), Wave Matrix (`wave`), Torus Knot (`knot`) y Synth Ocean (`ocean`) derivan su composición de secuencias independientes. Inferno y Star Voyage también usan distribuciones iniciales reproducibles. El AUTO existente, la física, el audio en vivo y las simulaciones heredadas pueden producir diferencias entre presentaciones.

`GenerativeScene.compose` toma los colores del show y aplica la paleta del estilo cuando corresponde. Para las tres escenas nuevas interpola desplazamientos de cámara y cuatro pesos de deformación. Core Crystal mueve 48 instancias, Torus Knot modifica la línea central del tubo y Synth Ocean comparte altura de superficie entre agua y partículas, con normales derivadas de la pendiente. Wave Matrix usa sus propios operadores en `Field.js`.

Registrá cada contrato en `generators` con el índice de `src/main.js`. El identificador y el reloj (`id` seguido de `Time`) se usan en State, proyectos y mensajes de salida. Los cuatro comparten el esquema de parámetros del editor. `ShowControl` mantiene los relojes en el control y consulta al director opcional con el contrato de la escena activa.

## Cómo sumar una escena

1. Extendé `BaseScene`. Declarar `generative` es opcional. Tomá `waveSpec` en `src/generative/Composition.js` como ejemplo: identificador, versión, parámetros enteros con límites o enumeraciones, capacidades, costo máximo estimado sin pases, catálogo de formas, cámaras compatibles por forma. Validá entradas con `configuration(data,spec)`. Mantené estables los índices de las formas y cámaras al guardar proyectos.
2. Implementá `setProfile(profile)` para el presupuesto inicial y cambios de calidad. Puede llamarse antes de `init()` y nuevamente al redimensionar. `init()` crea buffers y materiales una vez. `registerClouds()` incorpora nubes de al menos 10.000 vértices sin rango propio. Si el orden espacial tiene importancia, redefiní ese método o definí un rango explícito. `budget(fraction)` ajusta el rango visible. Para mallas repetidas usá instancias, como en Dune Worm; el piloto necesita sólo una malla y un `Points`.
3. `update(ctx)` recibe `state`, `analyzer`, `time`, `dt`, `pixelRatio`, `aspect`, `cheap`. El contexto se reutiliza; no guardes referencias como historial. `Field.js` ofrece geometrías, distribución, uniforms y operadores de deformación. Los shaders mezclan dos formas del mismo dominio. El primer 35 % de la etapa sostiene la composición y el resto interpola con pendiente nula en ambos extremos. No se crea otra escena ni otro render target para la mutación.
4. `Sequence.sample(config,elapsed)` devuelve la misma instancia mutable con `from`, `to` y `mix`, o `null` en Original. Selecciona entre pares compatibles, penaliza repeticiones de las dos últimas cámaras, formas y paletas, y recuerda 12 combinaciones. Cambiar la semilla o el estilo reinicia la elección. La historia se reconstruye al retroceder o conectarse tarde; el costo de esa primera búsqueda crece con las etapas transcurridas. El reloj se reinicia a las 24 h. Las reglas en `styles.js` son datos independientes del operador de geometría. Con el mismo tiempo, versión, configuración y entradas se reproduce la composición; el audio y la fase de animación del show no se graban en el proyecto.
5. `dispose()` libera texturas propias, operaciones asíncronas y materiales externos antes de `super.dispose()`. La base deduplica geometrías y materiales dentro de la escena y libera instancias. No compartir recursos descartables entre escenas sin definir propiedad. El motor conserva las escenas inicializadas entre cambios, precalienta las escenas generativas con `KHR_parallel_shader_compile` cuando está disponible y al cerrar libera pases, compositor, targets A/B y renderer.

### Presupuesto de los nuevos generadores

| Perfil | Cristales / polvo | Torus Knot: segmentos longitudinales × radiales / estrellas | Synth Ocean: grilla / espuma |
|---|---:|---:|---:|
| Eco | 48 / 4.500 | 200×20 / 2.000 | 72×80 / 6.250 |
| Equilibrado | 48 / 9.900 | 300×32 / 4.400 | 117×130 / 13.750 |
| Alto | 48 / 18.000 | 420×48 / 8.000 | 180×200 / 25.000 |

Valores a escala 1 y sin fundido. El nudo registra su nube explícitamente porque tiene menos de 10.000 puntos. Los primeros 90 corresponden a las colas de los cometas. El océano simplifica el movimiento de espuma en Eco. El cambio de perfil reemplaza la malla del nudo y del agua; las mutaciones reutilizan sus buffers.

`ShowControl.advance` lee BPM, pulso, fase, sección, drop, energía e impacto. Un director opcional puede implementar `decide(music,config,spec)` y devolver un comando validable por `applyCommand`: `{id:'wave',type:'configure',values:{seed:42}}` o `{id:'wave',type:'restart'}`. El adaptador de entrada se ejecuta en el control. `OutputSync` envía configuración, tiempo, edad del impacto, colores, perfil y mezcla a unos 30 Hz. La ventana de salida reconstruye la secuencia sin ejecutar decisiones independientes. No se agrega un servidor de control remoto. Los parámetros de movimiento y FX siguen pasando por Looks y Modulators.

## Prueba reproducible

Con `npm run dev -- --port 5173 --strictPort`, usá una ventana visible, sin suspensión ni otras pestañas de VJules.K. Para medir producción preferí `npm run build` y `npm run preview -- --port 5173 --strictPort` con ese puerto libre. Usá el navegador, pantalla, resolución y carga de Rekordbox del evento. Repetí con y sin Rekordbox, registrando hardware, driver, navegador, resolución y perfil.

- `http://localhost:5173/?soak=900&scene=wave&profile=eco`: una escena continua durante 15 minutos. Cambiá `wave` por `crystal`, `knot` u `ocean` para probar cada generador por separado.
- `http://localhost:5173/?soak=28800&dwell=6&profile=eco`: ocho horas rotando las 20 escenas con mezcla de un tiempo. `dwell` es la permanencia mínima en segundos; por debajo de 1 hace cortes. Perfiles disponibles: `eco`, `balanced`, `high`. Para las obras que usan la nueva biblioteca, consultá [Visual Engine 2.0](visual.md).
- `http://localhost:5173/?soak=90&dwell=1&profile=eco`: ensayo corto de cambios.

El modo de prueba usa DEMO con ajustes de fábrica y omite lectura y escritura automática del show. No necesita micrófono. Para automatizar, esperá `body[data-soak="done"]` con un límite superior a la duración y recuperá `window.vjulesSoak` como JSON. En DevTools de Chromium: `copy(JSON.stringify(window.vjulesSoak))`. La prueba deja el render funcionando; cerrá la pestaña al terminar. El informe retiene unas 1.200 muestras como máximo más los extremos, sin acumular datos por cuadro.

Revisá `errors`, pérdidas de contexto, `averageFps`, `peakMs`, `slow` (intervalos >1,5 veces el presupuesto), cambios de escala y `steady` tras dos vueltas de calentamiento. En el piloto fijo, una vuelta equivale a `dwell`. Compará las muestras por escena y tamaño. `growth` alerta si algún contador supera la referencia durante tres vueltas consecutivas. Cambios de resolución, compilación tardía o activación de un efecto pueden requerir inspección manual. Los intervalos incluyen el límite de FPS y pausas del navegador. Los contadores de Three.js indican objetos y trabajo enviado; la VRAM en bytes y el tiempo de GPU requieren herramientas del sistema.

Para validar dos pantallas, abrí la aplicación normal, elegí Wave Matrix, fijá estilo y semilla y abrí **Salida**. Compará brevemente ambas vistas, deshabilitá la previa y volvé a habilitarla después de varios cambios. Comprobá forma, encuadre y paleta, también con A/B. Verificá el rendimiento final desde Diagnóstico con la previa apagada. La simulación de ocho horas de `npm test` cubre la secuencia lógica; la carga térmica y la estabilidad del hardware se miden con la prueba de navegador.
