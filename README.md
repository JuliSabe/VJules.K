# VJules.K

**Real-time generative visual synthesizer for VJs, DJs and live music.**

VJules.K turns a laptop into a visual instrument. It listens to live audio, reads tempo, sections and spectral energy, and drives 20 GPU scenes plus a modular generative engine built with Three.js, WebGL and GLSL.

**Live demo:** [julisabe.github.io/VJules.K](https://julisabe.github.io/VJules.K/)

[![Version](https://img.shields.io/badge/version-3.12.0-39c5bb?style=flat-square)](CHANGELOG.md)
[![Three.js](https://img.shields.io/badge/Three.js-r187-black?style=flat-square&logo=three.js)](https://threejs.org/)
[![WebGL](https://img.shields.io/badge/WebGL-GLSL-5586a4?style=flat-square)](https://www.khronos.org/webgl/)
[![Node](https://img.shields.io/badge/Node.js-20.19%2B%20%7C%2022.12%2B-339933?style=flat-square&logo=node.js&logoColor=white)](https://nodejs.org/)
[![Docs en español](https://img.shields.io/badge/docs-espa%C3%B1ol-e9a261?style=flat-square)](docs/manual.md)

![VJules.K — real-time generative visual synthesizer](docs/social-preview.jpg)

**Jump to:** [Gallery](#gallery) · [Quick start](#quick-start) · [Features](#features) · [Performance](#performance) · [Architecture](#architecture) · [Documentation](#documentation) · [Credits & rights](#credits--rights)

## What it is

VJules.K is a browser-based live visual instrument. Instead of playing fixed clips, it builds images in real time from audio analysis, physical simulations, 3D scenes, shaders and a visual score. A show can run manually, in Assisted mode or under an autonomous director that chooses scenes and compositions while keeping musical control.

- **One performance console** — all nine tabs are always available. Find the current scene from the header, browse rendered thumbnails and jump to the A/B mixer.
- **Visual Engine 3.0** — modular composition engine with eight works using native materials, eight live routes, subject locking, variation and stabilization. [Try Star Voyage](https://julisabe.github.io/VJules.K/?gallery=orbit).
- **20 GPU scenes** — 16:9 Three.js scenes with original shaders, including a night-session collection of five works shared with the visual laboratory.
- **Audio Engine 2.0** — real input from system audio, microphone or line/USB interface; tempo, beat phase, sections and phrasing without canned reaction sequences.
- **Auto Director** — show profiles, permissions, memory, per-scene generation clocks and structural decisions.
- **Live performance** — A/B mixer with seven blend modes, effects rack, modulators, looks, playlists, snapshots, project files and MIDI.

## Gallery

| Six hybrid compositions (Visual Engine 3.0) | Night-session works |
|---|---|
| ![Tinta magnética, Flor líquida, Escultura estratificada and more](docs/fusion.webp) | ![Rosa de seda, Calado, Médula and Contrafase](docs/calado.webp) |
| Magnetic ink, liquid flower, stratified sculpture, optical architecture, erosion and topographic botany. | Rosa de seda, Calado, Médula and Contrafase sharing materials and simulations with the laboratory. |

| Visual Engine 2.0 studies | Night-session works |
|---|---|
| ![Atlas de sal, Rosa de seda and Delta de tinta](docs/visual.webp) | ![Night-session composition captures](docs/noche.webp) |
| Generative forms with configurable accent, harmony, seed, camera and transformation rhythm. | Contrast, depth and composition across the night-session works. |

### Video comparisons

| Video | What it shows |
|---|---|
| [Original scenes vs. hybrid compositions · 36 s](docs/fusion.webm) | The same passage of *Wrist Watch* twice: original scene on the left, hybrid composition on the right, cycling through all six works. |
| [Tinta magnética with three tracks](docs/tinta.webm) | One fixed composition driven by three different pieces of music. |
| [Exilio with and without musical response](docs/respuesta.webm) | Left: response disabled. Right: active. Same seed and passage of *Singularity 1*. |
| [Exilio with cumbia](docs/sincopa.webm) | A different recording driving the same active configuration. |

## Quick start

**Requirements:** Node.js `20.19+` or `22.12+` (Vite 8), and Chrome or Edge for system-audio capture, WebMIDI and the projector window.

```bash
npm install
npm run dev
```

Open `http://localhost:5173`, or try the [live browser demo](https://julisabe.github.io/VJules.K/). Pick a scene in **Escenas**, open **Componer** for composition, **Director** for direction and generation, or **FX** for effects and modulation. Use the audio status button or **Ajustes** to select an audio input and performance profile, and **Salida ↗** to open the projector window.

![Performance console with scene thumbnails and Synth Ocean](docs/console.jpg)

| Script | Purpose |
|---|---|
| `npm run dev` | Development server with hot reload. |
| `npm run build` | Standard multi-page build in `dist/`. |
| `npm run build:single` | Self-contained single-file HTML build for playing from a USB drive or another machine. |
| `npm run build:lab` | Standalone visual laboratory in `dist/lab/lab.html`. |
| `npm run preview` | Serve the production build locally. |
| `npm test` | Node test suite covering scenes, state, audio, director, composition, mixer, MIDI and projects. |

The interface and full manual are in Spanish. See [docs/manual.md](docs/manual.md) for every control, shortcut and workflow.

## Features

### 1 · Visual Engine 3.0 — modular composition

**Componer** and **Director** share a Visual Engine 3.0 selector. Choose **Apagado** to bypass composition while the director keeps running, **Manual** for audio-reactive composition under your control, or **AUTO** for musical evolution with the director in Assisted or Autonomous mode.

**Componer** gives you all eight routes, subject and material locks, the composition bank and B as a material source. During AUTO, adjusting a route by hand or MIDI leaves the other routes running. Six examples:

| Work | Sources |
|---|---|
| Tinta magnética | Médula × Contrafase |
| Flor líquida | Rosa × Médula |
| Escultura estratificada | Exilio × Calado |
| Arquitectura óptica | La esclusa × Contrafase |
| Erosión | Exilio × Médula |
| Botánica topográfica | Calado × Rosa × Contrafase |

Composition controls include subject selection, material, eight routes (`Presencia`, `Corriente`, `Trama`, `Estratos`, `Erosión`, `Bruma`, `Luz rasante`, `Acercamiento`), per-component locks, **Variar**, a 48-slot bank and MIDI Learn. Switch from AUTO to Manual to stabilize the current treatment. **Usar otra visual como material** feeds scene B onto the surface of A through the mixer. A fixed subject can hold one recognizable figure across a whole song while AUTO keeps evolving it.

- Guide and measurements: [docs/fusion.md](docs/fusion.md) (Spanish)
- 30-minute accelerated simulation: 106 successive states, all six subjects and ten combinations exercised.
- Real-time run with *Sale hacer lío*: 181 s, fixed Rosa subject, seven AUTO composition decisions, median 60 FPS, zero WebGL errors.

### 2 · Audio Engine 2.0

Choose an input from the audio status button:

- **Audio Windows** — capture system audio (Chrome/Edge screen sharing with system audio).
- **Micrófono** — room capture with automatic background calibration over 1.2 s and per-band response.
- **Línea / USB** — direct interface input, stereo when available.
- **Demo** — a 124 BPM demo pattern for rehearsal when no audio is connected.

The engine estimates tempo, beat phase, spectral bands, sections and phrase boundaries. It reports confidence and refuses to invent certainty when the signal is unclear. In Manual mode, **Seguir música** modulates the current look according to section (intro, groove, break, build, drop, peak, transition, silence). Assisted and Autonomous modes use each show profile's musical reactivity.

Details, tests and limits: [docs/audio.md](docs/audio.md) (Spanish).

### 3 · Auto Director and show profiles

Adjust intensity, evolution speed, diversity, musical response and drama in **Director**. In autonomous mode, **Un sujeto por tema** keeps a subject while its treatment evolves. Use **Nuevo tema** to mark a DJ handoff, especially for tempo-matched mixes. Automatic handoffs use local file changes or sustained tempo changes with structural evidence. A subject pinned in **Componer** stays pinned across handoffs.

| Mode | Who chooses scenes | What the director controls |
|---|---|---|
| Manual | You or the playlist | No artistic decisions; you can still play or pause sequences and trigger section accents. |
| Asistido | You or the playlist | Internal motion, variations, automatic palette, intensity, macros and FX. |
| Autónomo | The director, unless you intervene, a playlist runs or the mixer is manual | Scene selection, composition preparation, and change timing and duration. |

Scenes and works are grouped into identities and palettes. Show profiles define permissions, scene duration, effects, brightness and safety limits. Strobe starts limited to zero in Assisted/Autonomous modes, and flash to 18 %. Each scene can also have its own generation clock and aesthetic family (electronic, cumbia, tropical, urban, retro, social events).

Guide: [docs/director.md](docs/director.md) and [docs/generacion.md](docs/generacion.md) (Spanish).

### 4 · Live mixing, looks and MIDI

- **A/B mixer** — each scene renders to its own target; crossfade modes: Crossfade, Additive, Screen, Luma wipe, Tidal, Tiles and Strata. Manual mix state travels to the projector.
- **FX rack** — Feedback (ping-pong trails), Kaleido, Mirror, Pixelate, Zoom blur and Beat strobe.
- **Modulators** — LFO, step sequencer, envelopes and beat-synced shapes routed to parameters, FX keys and color, with customizable curves.
- **Looks** — four saved looks per scene plus three factory variants; macros for Energy, Drama, Chaos and Atmosphere.
- **Projects, snapshots and playlists** — JSON export/import, autosave and previous-session recovery, four snapshots, quantized playlist.
- **MIDI** — notes, CCs, relative encoders, 14-bit/NRPN, banks, LED feedback, MIDI clock (24 ppqn), MIDI Learn on HUD controls and composition sliders.
- **Projector output** — separate WebGL window synced by `postMessage` for audio analysis, scene, mix, FX, text, logo and beat phase; each window adapts its own render scale.

### 5 · Night-session works and visual laboratory

Five works share materials, simulations and the composition clock between the show and the standalone laboratory: **Exilio**, **La esclusa**, **Médula**, **Contrafase** and **Calado** (plus **Rosa de seda**). Open `http://localhost:5173/lab.html`, or use the built lab from `dist/lab/lab.html`:

- Choose a work, edit materials and parameters live.
- Freeze A, change the work and compare with the split view or blend modes (Fade, Tidal, Tiles).
- Use a bundled synthetic guide, your own local audio file or the built-in recording.
- Save up to 60 laboratory presets.
- Run offline: `npm run build:lab` produces a self-contained `lab.html` with all assets inlined.

Guides: [docs/laboratorio.md](docs/laboratorio.md) and [docs/noche.md](docs/noche.md) (Spanish).

## Performance

Choose **Ajustes → Rendimiento** before a show:

| Profile | Pixel cap (16:9 equivalent) | Target FPS | Large point-cloud density | Wave grid | Bloom |
|---|---:|---:|---:|---:|---|
| Eco | 1280×720 | 30 fixed | 25 % | 64×64 | off |
| Equilibrado | 1920×1080 | 60 | 55 % | 104×104 | adaptive |
| Alto | 2560×1440 | 60 | 100 % | 160×160 | adaptive |

Adaptive resolution drops render scale from 100 % to 60 % in 10 % steps if frame time misses the target, and restores it after three stable windows. In simultaneous A/B mixing, Eco reduces point clouds by a further 40 % and disables feedback and zoom blur; Equilibrado reduces them by 20 %. **Ajustes → Rendimiento → Diagnóstico de render** reports frame timings for the full pipeline, including the output window.

Measured on a Radeon RX 6700 XT at 1280×720 with Rosa × Médula at 75 %, 18 % feedback and 15 % zoom blur: **Eco 30/30, Equilibrado 59/60, Alto 60/60 FPS**. All 20 subjects were exercised in A/B mode without WebGL errors. These are short local measurements, not a guarantee for integrated GPUs.

## Architecture

```
src/
  audio/        Audio capture, spectral analysis, tempo tracking and physics springs
  assets/       Bundled GLB models (NASA 3D Resources) and relief maps
  config/       Parameter registry, presets, MIDI, text and model catalog
  core/         Engine (Three.js), passes, state, settings, output sync, scheduler, modulators, playlist, projects
  director/     Auto Director decisions, profiles and memory
  generative/   Per-scene generation clocks, shapes and aesthetic families
  input/        MIDI controller (notes, CC, relative encoders, NRPN, banks, feedback, clock)
  lab/          Standalone visual laboratory and its assets
  lib/          Lightweight DRACOLoader and decoder setup for glTF
  models/       Procedural models (corner house, Anyma Titan, Dune Worm)
  scenes/       GPU scenes built on BaseScene
  shaders/      Shared noise and curl-noise GLSL
  ui/           HUD panels, composition panel and text overlay motion
  visual/       Shared works, materials, simulations, fusion engine and score
test/           Node test suites (151 tests)
tools/          Audio and visual soak-test scripts
docs/           Guides, captures, video comparisons and the Spanish manual
```

**Stack:** Three.js r187, WebGL2, custom GLSL, Vite 8, Web Audio API, WebMIDI, MediaRecorder, `vite-plugin-singlefile`. No backend and no telemetry: settings, projects and MIDI maps live in `localStorage`; audio is analysed locally and never uploaded.

## Documentation

All detailed documentation is in Spanish. Start with the [full manual](docs/manual.md).

| Guide | Topic |
|---|---|
| [Manual completo](docs/manual.md) | Every tab, control, shortcut, preset, MIDI mapping and limitation |
| [Composición · Visual Engine 3.0](docs/fusion.md) | Hybrid works, operation, measurements and scope |
| [Visual Engine 2.0](docs/visual.md) | Generative studies, component library, visual limits |
| [Ensayo nocturno](docs/noche.md) | Exilio, La esclusa, Médula, Contrafase and recordings/rights |
| [Laboratorio visual · Colección 01](docs/laboratorio.md) | Standalone lab, comparison workflow, materials and credits |
| [Auto Director](docs/director.md) | Show profiles, priorities, recovery and validation |
| [Generación y rendimiento](docs/generacion.md) | Per-scene generation, render diagnostics and soak tests |
| [Audio Engine 2.0](docs/audio.md) | Tempo, sections, phrase detection, calibration and limits |

## Credits & rights

- **Code:** © Julián Sabe. The source in this repository is published without an open-source license (`UNLICENSED` in `package.json`): viewing and running it is allowed, but reuse, redistribution or derivative releases require permission. Third-party dependencies keep their own licenses (Three.js, Vite and `vite-plugin-singlefile` under MIT).
- **3D models:** NASA 3D Resources (public domain) for the spacecraft GLBs; Poly Haven, *Marble Bust 01* by Rico Cilliers (CC0) for the laboratory bust and its textures.
- **Demo music:** referenced tracks are CC BY 3.0 or CC BY-SA 4.0; sources and attributions are listed in [docs/noche.md](docs/noche.md#grabaciones-y-derechos). Only short excerpts are included in the comparison videos, not full tracks.
- **Fonts:** loaded from Google Fonts under their respective open font licenses. The self-contained offline builds fall back to local fonts to avoid network requests.

For reuse, attributions and asset provenance, see the credits sections of [docs/manual.md](docs/manual.md), [docs/laboratorio.md](docs/laboratorio.md) and [docs/noche.md](docs/noche.md).
