[![Competition Badge](https://make.fun/badge/best-space-exploration-game-20261204-1200.svg)](https://make.fun/c/best-space-exploration-game-20261204-1200)
[![Rank Badge](https://make.fun/badge/best-space-exploration-game-20261204-1200/BeastOrange/best-space-exploration-game-20261204-1200/rank.svg)](https://make.fun/c/best-space-exploration-game-20261204-1200)
[![Reward Badge](https://make.fun/badge/best-space-exploration-game-20261204-1200/BeastOrange/best-space-exploration-game-20261204-1200/reward.svg)](https://make.fun/c/best-space-exploration-game-20261204-1200)

# Starlight Cartographer

**Starlight Cartographer** is an original 2D canvas space exploration game built in pure vanilla JavaScript with zero external dependencies, network requests, or asset files.

Pilot the survey ship **Wayfarer** across **the Veil Reach**, orbiting the star **Solenne**. Chart seven distinct worlds — **Aurelia** (desert), **Cinder** (volcanic), **Brine** (ocean), **Verdant** (jungle), **Hollow** (barren ruins), **Glace** (ice), and **Nimbus** (ringed gas giant) — plus orbital sites including **Solenne Fuel Depot**, **Vespera Relay** (derelict station), and **The Veil Anomaly**.

## How to Play

- **Explore & Chart**: Fly within scan range of a planet or site and press `E` to perform an orbital scan. Scanning reveals resource deposits, earns Survey Data, and marks planets as charted.
- **Harvest & Refuel**: Approach closely and press `F` to land/dock and harvest **Helium-3**, **Titanium**, **Xenocrystal**, **Water Ice**, and **Relics** for Credits and bonus Survey Data. Visit **Solenne Fuel Depot** and press `F` to refuel using Credits.
- **Follow Leads**: Scanning **Vespera Relay** or **The Veil Anomaly** uncovers telemetry that boosts resource and data yields on **Hollow** and **Nimbus**, changing which route pays off most next.
- **Survive Hazards**: Coast using inertia to conserve fuel, dodge drifting asteroid belts, and shelter inside planetary shadow cones (or beyond outer mid-orbit) when **Solenne** emits a solar flare warning.
- **Win Condition**: Chart all **7 planets** and reach **100 Survey Data** before the **12-sol** mission clock expires (and without running dry of fuel far from the depot).

## Controls

- `WASD` / `Arrow Keys`: Main thruster with inertia and drift
- `Mouse Click`: Set autopilot waypoint in space or target a planet/site
- `E`: Scan nearby planet or site
- `F`: Dock / land to harvest resources (or refuel at Solenne Fuel Depot)
- `P`: Pause / Resume
- `R`: Restart expedition
- `M`: Toggle synthesized WebAudio sound

## Running Locally

```bash
node serve.ts
```

Then open `http://127.0.0.1:8080` in a desktop browser. Deterministic seeds and screenshot stages are supported via `?seed=<int>` and `?shot=title|explore|scan|victory`.
