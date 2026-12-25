# ECLIPSE ANEMOMETER

An atmospheric 2D astronomical puzzle and environmental simulation game built exclusively with **HTML5**, **CSS3**, **Vanilla JavaScript (ES6+)**, and **HTML5 Canvas**.

## Overview

As an Observatory Wind Engineer, your task is to equalize wind-speed gauges across interconnected anemometer tower networks mounted along dome balconies—compensating for reversing **Ebb** and **Flood** tidal currents while timing every calibration around sweeping **Umbra** and **Penumbra** solar eclipse shadows.

## Technical Stack

- Pure HTML5, CSS3, ES6+ Modules, and HTML5 Canvas (`requestAnimationFrame`)
- Zero frameworks, zero backend dependencies, 100% offline-capable
- Responsive layout across desktop, laptop, tablet, and mobile viewports

## Running Locally

Launch any static HTTP server from the repository root (required for ES6 modules):

```bash
python -m http.server 8080
```

Then open `http://localhost:8080/` in a modern browser.

## Project Structure

- `index.html` — Responsive application shell and Canvas viewport
- `style.css` — Astronomical observatory design system and responsive rules
- `assets/` — Local SVG icons, imagery, and audio assets
- `js/` — Modular ES6 game engine, physics, rendering, UI, audio, and storage
- `data/` — Deterministic six-level campaign configurations
