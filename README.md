# ECLIPSE ANEMOMETER

A polished, fully playable 2D astronomical puzzle and environmental simulation game built with **HTML5**, **CSS3**, **Vanilla JavaScript (ES6+)**, and **HTML5 Canvas**.

Control umbra-penumbra anemometer networks mounted along observatory dome balconies to equalize wind-speed gauges across interconnected towers as tidal currents reverse between **Ebb** and **Flood** intervals—timing every calibration around creeping solar eclipses.

---

## Key Features

- **Interactive Anemometer Tower System**: Select towers via click/touch or arrow keys and calibrate **Wind Sensitivity**, **Vane Direction** (with drag-to-rotate support), and **Mechanical Resistance**.
- **Dynamic Wind Physics**: Simulated wind speed, bearing, intensity, spatial gradients, deterministic gusts, and directional wind-stream particles.
- **Automatic Ebb & Flood Tide Cycles**: Alternating Ebb, Transition, and Flood phases with countdown indicators, warning halos, ocean crest shifts, and wind direction reversals.
- **Umbra & Penumbra Eclipse System**: Moving partial (**Penumbra**) and total (**Umbra**) shadow zones with dashed trajectory guides, 2-second lookahead rings, tower coverage badges, and real wind suppression.
- **Interconnected Wind Networks**: Directional and bidirectional conduits transferring pressure between neighboring towers with animated flow pulses and cascade disturbance warnings.
- **Tower Stability & Resource Management**: Stability meters drain under umbra totality, misaligned tide shear, and neighbor disturbances; recover with calibration, mechanical damping, or limited **Stabilization** charges (`Space`) that shield towers and pulse neighboring nodes.
- **Procedural Offline Audio**: Web Audio synthesizer providing optional sound effects and a subtle astronomical pad loop, with Master/Music/SFX volume controls and mute toggle persisted locally.
- **Persistent Progression & Save System**: Safe `localStorage` persistence for unlocked levels, completed levels, best scores, star ratings (1–3 stars per level), and audio preferences—with automatic recovery from corrupted save data.
- **Responsive Desktop & Mobile Design**: Full viewport Canvas rendering with logical world scaling, touch-friendly controls, and `requestAnimationFrame` loop.

---

## Six Playable Campaign Levels

| Level | Title | Difficulty | Towers | Key Mechanics |
| :--- | :--- | :--- | :---: | :--- |
| **01** | **First Light** | Easy | 2 | Beginner balcony calibration, gentle wind, steady Ebb |
| **02** | **The Turning Tide** | Easy–Medium | 3 | Automatic Ebb/Flood cycle, wind reversal, tide countdown |
| **03** | **The Shadow Approach** | Medium | 4 | Moving Penumbra shadow sweeps & timing windows |
| **04** | **Umbra Protocol** | Hard | 5 | Total eclipse Umbra cores, strong wind suppression, stability ≥ 50% |
| **05** | **The Fractured Network** | Very Hard | 6 | One-way wind channels, orbiting eclipse, limited resources, stability ≥ 55% |
| **06** | **The Grand Eclipse** | Expert | 7 | Dual sweeping shadow zones, rapid tide schedule, final synchronization sequence (≥ 60% stability) |

---

## Controls

### Desktop
- **Mouse Click**: Select an anemometer tower
- **Mouse Drag (outer ring)**: Rotate the tower's directional vane
- **A / D**: Decrease / increase wind sensitivity
- **Arrow Keys**: Cycle between observatory towers
- **Space**: Activate Stabilization (when charges are available)
- **Escape**: Pause / resume simulation (or close submenu)
- **R**: Restart the current level

### Mobile / Touch
- **Tap Tower**: Select tower
- **Drag Vane Ring**: Adjust vane bearing directly
- **On-Screen Controls**: Responsive sliders, step buttons, large Stabilization button, and Pause/Restart buttons

---

## Running Locally

ES6 modules require a local static HTTP server:

```bash
python -m http.server 8080
```

Then open `http://localhost:8080/` in your browser. Zero build steps, zero frameworks, and zero backend servers required.

---

## Project Structure

```text
ECLIPSE-ANEMOMETER/
├── index.html              # Responsive application shell & UI overlays
├── style.css               # Astronomical observatory theme & responsive layout
├── README.md               # Documentation & controls guide
├── .gitignore              # Git ignore rules
├── assets/
│   └── icons/              # Local SVG favicon & observatory emblem
├── data/
│   └── levels.js           # Deterministic 6-level campaign configurations
└── js/
    ├── main.js             # Bootstrap, input wiring, audio hooks
    ├── game.js             # Core game loop & state management
    ├── renderer.js         # HTML5 Canvas 2D renderer
    ├── tower.js            # Anemometer tower model & stability physics
    ├── windSystem.js       # Wind simulation & flow particles
    ├── tideSystem.js       # Ebb/Transition/Flood tidal reversal cycle
    ├── eclipseSystem.js    # Moving Umbra & Penumbra optics
    ├── networkSystem.js    # Interconnected conduit pressure & propagation
    ├── levelManager.js     # Level loading, objectives, scoring & fail checks
    ├── saveSystem.js       # Safe localStorage progression & settings
    ├── ui.js               # Menus, HUD, calibration panel, modals
    ├── audio.js            # Procedural Web Audio SFX & ambient pad
    ├── input.js            # Unified pointer, touch & keyboard handler
    ├── particles.js        # Pooled particle system
    └── collision.js        # Geometry & shadow coverage helpers
```
