# Audio Engine 2.0

## Uso en vivo

Abrí **Ajustes → Audio Engine 2.0 · Diagnóstico**. Elegí Línea / USB si tenés una salida de la consola. Con micrófono, dejá 1,2 s de ruido de sala sin música. **Recalibrar entrada** reinicia las referencias, la estructura y los contadores de detección. Si hay saturación, reducí la ganancia antes de la captura. En **Estilo** ajustá **Sensibilidad** para los ataques y en **Respuesta al audio** el umbral del golpe visual.

Una lectura con `?` es tentativa. Ante un tempo incierto, usá tap o MIDI. La confianza del reloj impuesto indica que es la referencia elegida; no mide si el operador acertó. Para una pista ambiental probá modular un parámetro con **Energía · lenta** y otro con **Densidad espectral**. En música sincopada probá **Transitorio** con cantidad baja. Las rutas anteriores conservan su significado.

## Auditoría y arquitectura

En `94b2992`, `AudioCapture` alimentaba un `AnalyserNode` de 4096 muestras. `SpectrumAnalyzer` calculaba seis envolventes, resortes y flujo en bins salteados. El RMS de línea tenía precisión de 8 bits. `TempoTracker` filtraba ocho intervalos de bombo y podía conservar su confianza tras un corte. `main.js` integraba el reloj y `MusicStructure` por separado. Auto Director calculaba otra energía y contaba grupos fijos de cuatro compases. El proyector ya recibía las respuestas visuales resueltas.

Ahora `AudioEngine.tick(dt, params, now)` coordina captura, características, tempo y estructura. Conserva la interfaz de `SpectrumAnalyzer` para las 13 escenas, resortes, overlays y salida. **Sólo la ventana de control analiza la señal**. La vista `analyzer.music` se reutiliza: copiá los campos escalares que necesites conservar. En desarrollo está en `window.__vjules.analyzer.music`.

| Lectura | Significado |
|---|---|
| `time`, `bpm`, `phase`, `source` | Segundos de `performance.now()`, BPM y fase 0–1 del transporte, fuente. El transporte sigue avanzando sin evidencia. |
| `detectedBpm`, `next` | Candidato automático y tiempo absoluto del próximo pulso previsto, o `null`. La predicción exige confianza de fase ≥0,62 o un reloj impuesto. |
| `events` | Booleanos de un tick: `clock` (reloj), `beat` (ataque alineado, simulado en DEMO), `offbeat`, `kick`, `transient`, `bar`, `phrase`, `boundary` (cambio de arreglo), `drop`. Un contratiempo se estima cerca de la mitad del pulso. |
| `confidence` | Puntuaciones 0–1 de tempo, fase, compás (`meter`), frase, sección, transitorio, bombo, beat, contratiempo y drop. Son heurísticas, sin calibración probabilística. |
| `status`, `inputDb`, `features.quality` | Estado de captura, RMS en dBFS y calidad basada en amplitud, puerta de sala y saturación. No mide relación señal/ruido de laboratorio. |
| `bands`, `energy`, `tension` | Envolventes compatibles con el render. `features.relative` contiene la fracción suavizada de potencia por banda. |
| `features` | `instant`, `short`, `medium`, `long`, `trend`, `intensity`, `attack`, `flux`, `centroid` (Hz), `spread` (ocupación espectral), `dynamicDb`, `density` (ataques/s). |
| `rhythm`, `meter`, `section` | Regularidad, estabilidad, síncopa y recurrencia; cantidad probable de pulsos por compás y sección. `meter` es nulo sin evidencia. |
| `stats` | Frecuencia de análisis, coste suavizado y máximo en ms, pausas >100 ms, ataques, beats y duración de señal válida con y sin confianza. |

### Etapas y límites

1. **Features** usa una única FFT, magnitudes lineales cuantizadas a 1 dB y bandas de 20–60, 60–150, 150–400, 400–2000, 2000–6000 y 6000–16000 Hz, limitadas por Nyquist. El ajuste de micrófono modifica las envolventes visuales. El centroide pondera magnitudes, la densidad estima cuántos bins contribuyen y el rango dinámico compara extremos móviles del RMS. El flujo positivo se calcula sobre espectros normalizados. Los ataques necesitan superar la media y desviación móviles y tienen 95 ms de separación mínima. Los cambios bruscos de ganancia todavía pueden afectar las envolventes. La energía usa escalas de 0,45, 6 y 35 s; la tendencia integra la diferencia rápida/media.
2. **Rhythm** compara rejillas de 50 a 200 BPM con hasta 96 ataques de los últimos 8 s. **Periodicity** interpola una curva de novedad a 62,5 Hz, mantiene 512 muestras y evalúa la autocorrelación aproximadamente dos veces por segundo. Se consideran varios múltiplos, acentos alternados y continuidad. Un salto mayor a 5 BPM requiere 1,1 s de evidencia. Puede haber errores de mitad/doble y desfase en ritmos ambiguos. `TempoTracker` conserva tap, MIDI y tempo del proyecto. La confianza del tempo y la de la fase pueden diferir mucho.
3. Los acentos admiten agrupaciones de 3 a 7 pulsos; se prueban repeticiones de 2, 4 u 8 compases que quepan dos veces en 64 pulsos. La ausencia de acentos diferenciados deja el compás sin determinar. Son hipótesis de agrupación, sin inferencia de denominador ni garantía de primer tiempo. La cuantización, las playlists y las cuatro luces del transporte conservan su referencia de cuatro tiempos. DEMO mantiene su patrón conocido.
4. **MusicStructure** combina contrastes de cuatro tiempos con referencias adaptativas de hasta 32 tiempos, textura, densidad, recurrencia y tendencia. En vivo exige dos votos consecutivos para cambios ordinarios. El drop necesita preparación, contraste, ataque y regreso del grave; tiene retención y enfriamiento. Una caída de señal de 0,85 s reinicia la sección. Las etiquetas son hipótesis: una mezcla puede parecer un breakdown y un clímax sin percusión puede pasar inadvertido.
5. **Auto Director** usa los eventos, intensidades y confianzas. El perfil define la ponderación visual de graves/percusión y los acentos. Sin frases confiables siguen las revisiones en segundos. Las escenas continúan recibiendo su interfaz histórica. La ruta de compatibilidad de pruebas con envolventes antiguas no hace detección de frases.
6. **Carga**: Web Audio mantiene la FFT. Un Worker de reloj con un solo mensaje pendiente desacopla el muestreo del render y evita acumular trabajo. El DSP adicional sigue en el hilo principal. Elegimos conservar `AnalyserNode` y la salida HTML offline; no se instaló un AudioWorklet. Una pausa de más de 500 ms reinicia la calibración. Bajo carga se pueden perder ataques. El panel sólo pinta abierto y a un máximo de 8 Hz. El navegador puede suspender pestañas; un dispositivo desconectado o un contexto cerrado pueden requerir volver a elegir la entrada.

### Frases por timbre

Antes, `Rhythm.pattern()` sólo recibía ataques alineados, dependía del contraste entre los primeros golpes de compás y perdía su historial ante saltos del BPM candidato. En un bombo uniforme podía haber fase fiable sin un solo evento de frase.

Se conserva ese análisis y se compara la autocorrelación de banda ancha con otra reforzada por el crecimiento de graves. `PhraseTracker` sigue el transporte confirmado, incluso con tempo manual si hay audio. Acumula potencia relativa de seis bandas entre −0,15 y +0,19 pulsos alrededor del tiempo. La decisión llega unos 95 ms después a 120 BPM, más el tiempo de muestreo. Compara el cambio respecto de cuatro pulsos atrás y busca parecidos a 8, 16, 32 o 64 pulsos. Exige contraste local, semejanza del contexto, al menos 20 pulsos previos y fase fiable. Esta vía puede detectar una repetición aunque `meter` siga vacío. El período indica qué distancia dio la mejor coincidencia; no determina la duración exacta de una frase.

AUTO puede aprovechar una frase una vez vencida la escena aunque el último look sea reciente. Continúan los límites de subida, pausa, mezcla y control manual. En diagnóstico, el contador y la última detección permanecen visibles aunque el evento sólo dure un tick.

### Cambios de arreglo sin pulso estable · 3.11

`Arrangement` acumula la proporción de potencia de cada banda en ventanas de unos 0,8 s. Compara las últimas dos con las cuatro anteriores. Exige que el desplazamiento persista en la misma dirección en cada banda que participa, descuenta la dispersión previa y pide al menos tres bandas con contraste. Las interrupciones y los huecos de señal de más de 0,25 s borran la referencia. Se necesitan unos 4,8 s para formar el historial inicial.

El motor combina esta lectura con el detector alineado al pulso. Deja al menos cuatro segundos después de una frase o cambio antes de anunciar otro cambio de arreglo. Un filtro de DJ también puede generar contraste. La lectura espectral por sí sola nunca anuncia un beat ni una frase.

En una reproducción de 181 s de *Sale hacer lío* en Chrome a 960×540 con Rosa de seda fija, se registraron 130 beats, 93 ataques de banda ancha, 4 posibles cambios de arreglo y una posible frase de 16 pulsos (confianza 0,57; umbral 0,55). La mediana fue de 60 FPS. Las corridas en tiempo real varían con el muestreo. Sin anotaciones humanas no se puede medir la precisión de esas marcas.

### Lectura de graves y cambios de arreglo · 3.10

En automático, el crecimiento relativo de graves con novedad espectral puede confirmar un beat alineado aunque el ataque de banda ancha sea débil. Se descuenta el aumento común a las demás bandas y se acepta como máximo un beat por índice. El reloj solo nunca confirma un ataque. Los contadores de ataques de banda ancha y beats miden eventos distintos.

Mientras el tempo sigue estable, se acumulan muestras aunque baje brevemente la confianza de fase. La publicación de frases sigue exigiendo fase fiable. `boundary` compara cuatro pulsos con los ocho anteriores, descontando la variación interna de cada grupo. Puede llegar varios pulsos después de un cambio y se informa aparte: detectar un cambio de arreglo no demuestra que haya un motivo recurrente.

Con la misma traza de 100 s de cumbia, el conteo pasó de 16 a 82 beats, con cero frases recurrentes en ambas ejecuciones. En las trazas de house pasó de 91 a 186 y en tech house se mantuvo en 192. Es una comparación de cobertura sobre características guardadas; faltan anotaciones humanas para medir precisión.

Reproducción de las mismas mediciones de Web Audio cada 16 ms, segundos 42–142 de las [seis pistas de ensayo](noche.md#grabaciones-y-derechos). En la versión anterior hubo cero frases en todas. Comparación con la nueva detección:

| Pista | Beats antes → ahora | Posibles frases nuevas |
|---|---:|---:|
| Tech House | 192 → 192 | 3 |
| House | 91 → 91 | 1 |
| Progressive | 14 → 16 | 0 |
| Melodic | 39 → 39 | 0 |
| Cumbia | 0 → 16 | 0 |
| Techno minimal | 0 → 0 | 0 |

La lectura del director recibió los cuatro eventos al reinyectar esas mediciones. La reproducción acelerada en el navegador activó la protección por falta de avance de render: esa prueba sólo verifica el envío del evento. No hay anotaciones de referencia para medir precisión musical. Cambios de arreglo únicos, intros libres y mezclas con poco pulso pueden pasar inadvertidos. `test/phrase.test.js` cubre un motivo desplazado con bombo uniforme, variación de ganancia, compás repetido, ruido y el vencimiento de escena.

En una prueba aparte en tiempo real (Chrome, 960×540, *Wrist Watch*, segundos 87–145), AUTO pasó de Calado a Contrafase. El analizador registró 81 beats, seis posibles frases y cuatro intervalos de análisis mayores de 100 ms. Mantuvo el tempo durante 53,46 de 57,92 s de señal activa. No se activó la protección de render.

## Validación reproducible

```powershell
npm test
node tools/audio-check.mjs
node tools/audio-soak.mjs 8
```

El primer banco emula la FFT Blackman de 4096 puntos con salto de 768 muestras a 48 kHz, sin dispositivos. Evalúa pulsos con subdivisiones y reducción de ganancia a 0,16 a los 12 s, más tonos sostenidos sin percusión. Descarta 8 s iniciales en clips de más de 12 s. Cobertura = fracción de ticks evaluados con confianza ≥0,62. Error p95 = percentil 95 del error absoluto de BPM sólo en esos ticks. Latencia = tiempo desde el pulso sintetizado hasta el evento observado, con tolerancia de ±90 ms. No incluye placa, navegador, proyector ni refresco. Se exigen cobertura >80 %, error p95 <2 BPM, más del 80 % de beats, cero beats fuera de ventana, p95 <85 ms y cero drops falsos.

El ensayo acelerado alterna 96/124 BPM cada dos minutos e interrumpe la entrada cuatro segundos cada diez minutos. Usa muestras y bins precalculados, sin FFT, GPU ni espera de reloj real. Excluye los primeros 12 s de cada tramo y los cortes para evaluar el tempo. Verifica la cota del historial y muestrea el heap de Node cada minuto simulado. El último tramo termina en silencio; los contadores de captura se reinician durante el corte.

### Grabaciones autorizadas

Para repetir el análisis se necesita FFmpeg en `PATH`. Los archivos se descargan fuera del repo; el producto no los incluye. Se decodifica a mono y se analizan hasta 90 s. Las referencias de Kevin MacLeod provienen de su [catálogo](https://incompetech.com/music/royalty-free/pieces.json). Los clips no tienen anotaciones de fase o de secciones; sólo se compara el tempo.

```powershell
$dir = Join-Path $env:TEMP 'vjules-audio'
New-Item -ItemType Directory -Force $dir
curl.exe -fL 'https://incompetech.com/music/royalty-free/mp3-royaltyfree/EDM%20Detection%20Mode.mp3' -o "$dir/edm.mp3"
curl.exe -fL 'https://librosa.org/data/audio/Kevin_MacLeod_-_Vibe_Ace.ogg' -o "$dir/vibe.ogg"
curl.exe -fL 'https://librosa.org/data/audio/sorohanro_-_solo-trumpet-06.ogg' -o "$dir/trumpet.ogg"
node tools/audio-check.mjs "128=$dir/edm.mp3" "130=$dir/vibe.ogg" "90=$dir/trumpet.ogg"
```

| Grabación y licencia | Referencia | Mediana | Cobertura | Error p95 |
|---|---:|---:|---:|---:|
| Kevin MacLeod, [EDM Detection Mode](https://incompetech.com/music/royalty-free/) · [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) | 128 | 128 | 88 % | 0 BPM |
| Kevin MacLeod, [Vibe Ace](https://freemusicarchive.org/music/Kevin_MacLeod/Jazz_Sampler/Vibe_Ace) · [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/) | 130 | 130 | 55 % | 0,24 BPM |
| Mihai Sorohan, [Jazz Trumpet Loops Pack in F](https://freesound.org/s/77711/) · [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/) | 90 | — | 0 % | — |

Estas grabaciones se usaron para ajustar el algoritmo. En Vibe Ace sólo se confirmó un beat tras el calentamiento: acertar el tempo no implica conocer la fase. En el solo corto de trompeta no hubo evidencia suficiente. Faltan pruebas independientes anotadas por género, incluidas cumbia, reguetón y transiciones de DJ.

### Ensayo en la notebook

Usá el [protocolo de Auto Director](director.md) con `panel=1`. `window.vjulesSoak.samples[].audio` registra tiempos, cobertura y confianza. Compará con y sin Rekordbox y proyector, en Eco 720p/30 FPS, durante 6–8 horas. Anotá desconexiones, silencios, calentamiento, CPU, RAM y cortes audibles. Contrastá contra marcas de beat y sección de pistas propias. Evaluá por separado falsas alarmas, omisiones y error de fase, incluyendo pasajes sin percusión. La simulación acelerada por sí sola no certifica una fecha en vivo.
