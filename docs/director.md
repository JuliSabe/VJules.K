# Auto Director

## Preparar una fecha

1. Seleccioná audio de línea/USB, sistema o micrófono. Verificá los medidores con una pista y con la sala en silencio. **DEMO** es una señal sintética cuando no hay captura.
2. En **Director**, elegí Electrónica, Tropical / Cumbia, Cachengue, Multigénero, Eventos sociales, Ambiental o Personalizado. Cada uno tiene una configuración editable. Exportá un proyecto para conservar otra versión del mismo perfil.
3. En **Dirección artística y controles**, elegí música y estética por separado. Por ejemplo, `cumbia` con `social` da prioridad a la percusión y los medios dentro de un lenguaje cromático más suave. El perfil musical es una decisión del operador. No hay identificación de instrumentos, tonalidad, voz ni clasificación automática de género.
4. Revisá paletas, permisos temáticos, brillo, flash y estrobo. Los límites del director regulan la opacidad del escenario, el flash blanco y la cantidad del pase de estrobo. No miden luminancia física ni detectan todos los destellos de los shaders, videos o equipos externos. Probá el contenido completo antes de usarlo en público.
5. Elegí **Asistido** para conservar la escena o pulsá **A** para iniciar **Autónomo** desde Manual. Abrí **Salida** y mantené la vista previa apagada. Si querés dirigir escenas con una playlist, iniciá la lista. En **Diagnóstico del director** se ven permisos, fatiga, confianza, presión gráfica, criterios y eventos recientes.

## Continuidad por tema

Activá **Un sujeto por tema** en **Director → Autónomo** para suspender el recambio por minutos. La obra sigue variando. Si el perfil excluye la escena actual, AUTO puede salir de ella. **Nuevo tema** marca un relevo aunque el BPM sea idéntico. **Forzar transición** sigue disponible como intervención manual.

- En ensayo, abrir otro archivo marca un tema. Mover el reproductor dentro del archivo conserva el tema.
- Con captura, se busca un cambio de al menos 8 % frente a un tempo estable, durante seis segundos con confianza ≥ 0,68, y una transición o un cambio de arreglo en los últimos 18 segundos. Se requieren 30 segundos de señal y se descartan saltos cercanos a mitad/doble tempo. Tap, MIDI y DEMO quedan afuera de esta estimación.
- Es una hipótesis: una canción con varios tempos puede producir un relevo y una mezcla sincronizada puede pasar inadvertida. La marca manual sirve para decidir el momento exacto.
- Asistido, Mantener, Sujeto fijo con Componer activo, mezcla manual, playlist, bloqueos, cola y transiciones en curso conservan prioridad. Una marca retenida no encola un cambio tardío.

La diversidad regula el peso del historial de escenas, transiciones y composiciones. Con coherencia ≥ 0,5 el director puede recuperar la paleta inicial de una obra al volver el ritmo después de una pausa, subida o clímax. La marca de tema renueva esa referencia y conserva el historial del show.

Con Visual Engine en AUTO también puede recuperar la última combinación del pasaje rítmico y reinterpretar sus rutas con el audio actual. La referencia se renueva al cambiar de obra o tema. El Director espera 0,75 s para confirmar un cambio de sección de la composición, salvo en un drop. Si el tempo es confiable, la velocidad de mezcla se ajusta al BPM. **Mantener** detiene la interpolación dirigida; las envolventes siguen respondiendo. Al editar una ruta desde el panel o MIDI, tomás esa ruta hasta la próxima decisión. Para conservarla después, usá **Fijar**.

En una transición automática entre obras se consideran los modos que ambas admiten. Si hay varias opciones, la energía favorece Marea en pasajes tranquilos, Estratos en los intermedios y Teselas en los más intensos. El historial reduce la repetición. El modo elegido a mano sigue disponible al terminar el cruce.

## Auditoría y responsabilidades

En `7ed6bf7`, `AutoDirector` sorteaba la escena y escribía parámetros en `State.params`. `Looks` podía desactivar AUTO, `MusicStructure` sumaba macros y `Modulators` trabajaba sobre las bases. `ShowControl` avanzaba cuatro secuencias deterministas; el mezclador y `OutputSync` ya resolvían A/B y proyección. La nueva integración conserva esas responsabilidades gráficas y coordina la decisión en el control.

| Módulo | Responsabilidad |
|---|---|
| `core/AutoDirector.js` | Modos, acciones, activación de destinos, bitácora y respaldo. `State.auto` y `autoScenes` son la representación compatible de un único modo. |
| `director/Profiles.js` | Catálogo con familias, materiales, movimientos, costo relativo estimado y perfiles validados. Escenas 8–13 se consideran temáticas. Si se excluyen los temas y sólo quedaban temas, se habilita Core Crystal. |
| `director/Music.js` | Convierte la lectura de [Audio Engine](audio.md) en objetivos visuales. El perfil decide el peso relativo de graves y percusión. Multigénero lo adapta sin cambiar la estética. |
| `director/Timeline.js` | Introducción, desarrollo, expansión, mutación, clímax, resolución, transición y ambiente. La fase informa al operador y regula objetivos mediante energía, duración y descanso. |
| `director/Selection.js` | Filtros de compatibilidad, puntuación, preparación de semillas, paletas y memoria. |
| `director/Controls.js` | Interpola una vista de render derivada. Las bases de presets, macros y FX permanecen editables. |
| `director/Performance.js` | Vigila tiempos, cuadros, pérdidas y reportes de la proyección. `Engine` aplica el presupuesto. |
| `ui/DirectorPanel.js` | Panel, controles rápidos, preferencias y diagnóstico. |

### Tiempo y decisiones

Los shaders y resortes conservan la respuesta inmediata. Los acentos de sección pasan por `MusicStructure.blend` una sola vez. El director espera 0,65 s antes de adoptar la sección probable, salvo en un drop, con un período de espera adicional de 18 s entre acentos. Los eventos de compás modifican gradualmente la velocidad de los relojes generativos. El motor busca frases recurrentes de 2, 4 u 8 compases; cuando faltan eventos se usan ventanas en segundos. El tempo manual y MIDI tienen prioridad sobre la estimación automática.

Las revisiones priorizan el look en desarrollo, el color en pausas y cambios de arreglo, y los acentos en frases y clímax. Un drop puede cambiar el acento sin lanzar otra escena. La duración en minutos escala con energía y evolución. En una transición autónoma se usan 2 o 4 tiempos, 1 al forzar y corte bajo presión. La duración manual de looks y mezcla permanece intacta. El arco de horas dosifica la intensidad y continúa al terminar el horizonte configurado. Los descansos siguen las pausas y silencios musicales.

La selección excluye la escena actual, las escenas fallidas y las incompatibles. Puntúa la cercanía a la energía objetivo, continuidad de universo, carga, exposición reciente y coincidencias de familia, material y movimiento. La fatiga decae exponencialmente con una escala de 150 s y conserva una penalización por frecuencia. En los cuatro generadores iniciales se comparan cinco semillas. Las obras de [Visual Engine 2.0](visual.md) conservan su semilla y puntúan combinaciones de forma y plano según exposición, intensidad y memoria reciente. El director elige una transición compatible y acota los efectos automáticos a los que admite la obra.

`memory.stats` conserva frecuencia, última aparición y tiempo acumulado al salir de cada recurso. Para recursos activos se suma el tiempo desde `since`. `journal` conserva las últimas 16.384 decisiones, `history` los últimos 80 eventos. Son datos de la sesión en memoria. Los proyectos conservan los perfiles, configuraciones base y relojes, sin rearmar el modo automático ni grabar toda la actuación.

### Prioridades

- Blackout cubre escenario y overlays, pausa las decisiones, el avance generativo, la cola y la mezcla automática. El reloj musical sigue corriendo. Congelar retiene la imagen; Mantener conserva la composición con respuesta musical.
- Playlist, mezcla manual A/B, cambios encolados y bloqueos tienen prioridad sobre la selección autónoma. Las intervenciones explícitas pueden elegir contenido fuera de las preferencias del director. Una avería grave puede usar una escena de respaldo fuera del perfil si no hay otra opción liviana.
- Los parámetros editados desde panel o MIDI quedan reservados 18 s; escenas y looks 30 s; ajustes generativos 120 s. La recuperación de controles continuos usa una constante de 4 s. Las rutas activas tienen prioridad en su destino. La paleta manual se mantiene fija. Los bloqueos del panel avanzado duran hasta liberarlos o restaurar autonomía.
- `State.visual` expone parámetros, macros, FX y recetas efectivos al render y a `OutputSync`. Las decisiones se toman una sola vez. El proyector recibe los valores resueltos, semillas, relojes, mezcla, límites y presión gráfica. Puede existir un desfase del orden de un paquete más la latencia del navegador.
- `dispatch(action,value)` admite `mode` (`manual`, `assist`, `auto`), `profile`, `configure`, `lock`, `next`, `hold`, `locked`, `force`, `impact`, `reduced`, `blackout` y `resume`. `snapshot()` expone estado serializable. No se abre ningún puerto. Un adaptador remoto futuro deberá autenticar y validar mensajes y limitar su frecuencia.

### Recuperación

Con pérdida de captura o silencio sostenido, el director baja la intensidad, conserva la escena y espera dos segundos de señal antes de recuperar el ritmo. Una pista finalizada puede requerir volver a autorizar la captura. Detener audio voluntariamente vuelve a DEMO.

Tras cinco segundos de sobrecarga pasa a presupuestos Eco, suspende efectos caros y favorece escenas livianas. Exige 24 s de estabilidad para levantar la restricción y conserva el escalado progresivo de `Engine`. Si una escena falla durante la preparación se descarta. Un error de render o falta prolongada de cuadros puede disparar un corte de respaldo. La vigilancia detecta falta de avance de cuadros, no imágenes estáticas dentro de un render que sigue respondiendo.

Si se interrumpe la sincronización, la salida atenúa la actividad, corta los flashes y conserva el último blackout. El control intenta habilitar la previa ante informes ausentes. La restauración de un contexto WebGL depende del navegador. Una pestaña cerrada, un proceso bloqueado o un driver que no se recupera pueden requerir intervención.

## Validación reproducible

### Simulación sin GPU

En PowerShell, desde el proyecto:

```powershell
npm test
$env:VJULES_HOURS = '8'
node --test test/director.test.js
Remove-Item Env:VJULES_HOURS
```

El ensayo usa una semilla fija y señales sintéticas a 8 Hz con `MusicStructure`, relojes y director. Electrónica usa 124 BPM, tropical 96 BPM y multigénero intercala ambos patrones. Comprueba permisos, cambios, historial y parámetros finitos. No mide captura, FFT real, calidad artística, GPU ni temperatura.

### Navegador con audio real

Compilá con `npm run build` y ejecutá `npm run preview -- --port 4173 --strictPort`. Para comparar tres sesiones, abrí **una sola URL por vez**:

```text
http://localhost:4173/?soak=28800&profile=eco&director=club&panel=1
http://localhost:4173/?soak=28800&profile=eco&director=tropical&panel=1
http://localhost:4173/?soak=28800&profile=eco&director=multi&panel=1
```

`panel=1` permite elegir la captura manualmente desde Ajustes. El ensayo inicia en DEMO hasta obtener permiso. Para ejecución desatendida sin audio real, quitá `panel=1`; los tres perfiles recibirán el mismo patrón DEMO. La semilla del director en navegador varía por sesión. Usá la misma lista de pistas para comparar versiones y registrá el instante de conexión. Incluí pausas, cambios de tempo, cinco minutos de silencio, pérdida y reconexión de entrada, intervención MIDI, blackout y retorno a autonomía.

El informe de `soak` mide el render **local**. Mantené la pestaña visible y la vista previa activa durante este ensayo. Para medir la proyección sin duplicar carga, hacé una segunda corrida en la aplicación normal con la previa apagada y leé **Ajustes → Diagnóstico de render**. Usá 1280×720 o 1920×1080 en 16:9, alimentación de red y el mismo navegador, controlador y plan de energía. Repetí con Rekordbox activo y registrá cortes de audio, temperatura, RAM y memoria GPU con las herramientas del equipo.

Al finalizar, esperá `body[data-soak="done"]` y exportá `copy(JSON.stringify(window.vjulesSoak))` desde DevTools. Revisá `steady`, `slow`, `peakMs`, `errors`, `director` y `samples`. En este modo los ciclos son ventanas de muestreo: las escenas las elige el director. El crecimiento inicial de cachés al estrenar escenas puede disparar `growth`; compará la misma escena, perfil y resolución tras calentar todo el catálogo. Para aislar recursos usá además la [rotación fija del repertorio](generacion.md).

## Cámara y tempo · 3.12

En AUTO, al elegir el próximo plano, un descanso favorece una vista abierta y un clímax o drop favorece un acercamiento. Esta preferencia requiere confianza de sección de al menos 0,6 y se desactiva con **Bajar intensidad**. El historial y los límites de la obra también influyen.

Con audio activo, tempo de 60 a 210 BPM y confianza de al menos 0,65, el recorrido dura entre uno y seis grupos de cuatro pulsos. Se calcula una vez al salir del plano. **Mantener** pausa el movimiento y al soltarlo se completa el recorrido pendiente. La agrupación sirve para calcular la duración y no implica que se haya detectado un compás de cuatro tiempos.
