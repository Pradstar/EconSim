# Stellar Fiscal Command 3D — Modular Three.js Edition

## Folder Architecture
- `simulation/` – `engine.js`: world loop orchestrating economy, citizens, transport, buildings, rendering, and UI.
- `economy/` – `macro.js`: 3-approach Real GDP, monetary/fiscal state, and Mindustry-style 9-tier supply chain tick.
- `citizens/` – `population.js`: variable workday hours (`workStart`/`workEnd`, including overnight shifts), rush hours, and daily routines.
- `buildings/` – `catalog.js`: building definitions, procedural architectural variation, and LOD detail groups.
- `transport/` – `network.js`: grade-crossing road & rail coexistence (`paveRoad` / `layRail` never delete each other), dual oriented rails with sleepers, BFS longest-component rail loop routing, road hierarchy tiers, wear, and repaving.
- `rendering/` – `scene.js` (materials, day cycle, shadows, indirect-light probe), `terrain.js`, `effects.js` (water, particles, GTAO, camera), `textures.js`.
- `ui/` – `hud.js`: variable workday sliders, road hierarchy selector, repave button, and Mindustry supply-chain inspector.
- `research/` – `models.js`: calibration constants, I/O matrix coefficients, road tiers, and recipe metadata.

## Running Locally
Serve with any static HTTP server so ES modules load properly:
```bash
npx serve .
# or
python3 -m http.server 8080
```
