# APEX RACING

A browser-based 3D motorsport project built with TypeScript, Three.js and Vite. Rapier is installed as the planned rigid-body physics foundation.

## Phase 1 – Technical foundation

- Modular game bootstrap and central game composition.
- Fixed-step 60 Hz simulation loop with delta clamping and tab-visibility handling.
- Centralized keyboard input, including protection against stuck keys after focus loss.
- Three.js renderer lifecycle, responsive resizing, WebGL context-loss feedback and adaptive graphics quality.
- Persistent LOW / MEDIUM / HIGH / AUTO quality selection.
- Typed vehicle and circuit catalogs.
- Cached asynchronous GLB/GLTF asset-loading foundation.
- Separate camera rig, prototype world and startup error screen.
- Selectable prototype circuits and vehicle profiles remain available.

## Run locally

```bash
npm install
npm run dev
```

Open the Vite URL shown in the terminal.

## Validate and build

```bash
npm run typecheck
npm run build
npm run preview
```

## Current honest status

This is still an early playable prototype, not a finished racing simulator.

- Current vehicle meshes are blockout geometry, not finished vehicle replicas.
- The current movement is a temporary kinematic handling model. Rapier is installed but wheel suspension, tire forces, rigid-body vehicle dynamics and collision response have not yet been implemented.
- The circuit layouts are provisional procedural shapes, not surveyed or dimensionally accurate versions of the real circuits.
- Forests, detailed terrain, licensed vehicle models, audio, weather and online multiplayer are not implemented yet.
- The current prototype vehicle and track selector remains functional as the foundation is modularized.

See [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) for the architecture and [docs/ROADMAP.md](docs/ROADMAP.md) for the development milestones.

## Assets and licensing

The GLB asset loader is ready for future vehicle and environment assets. Every third-party model, texture, HDRI and audio file must have a documented source and a license compatible with the public repository. Do not upload unlicensed commercial assets.

## Deployment

The static browser client is built by Vite and deployed to GitHub Pages through GitHub Actions. A real-time multiplayer server cannot run on GitHub Pages and will require separate hosting in a later milestone.
