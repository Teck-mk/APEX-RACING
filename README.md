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

## Phase 2 – Procedural environment foundation

- Rolling, vertex-coloured terrain with track-height blending so the road sits in the landscape.
- Tileable procedural asphalt, gravel and grass surfaces with bump and roughness detail.
- Mixed deciduous/conifer forest made from instanced meshes with deterministic placement.
- Near/far tree geometry detail and distant trees that do not cast realtime shadows.
- Instanced undergrowth, shoulders, white edge lines, red/white kerbs and Armco-style guardrails.
- Procedural sky gradient, atmospheric fog and quality-aware directional shadows.

The environment is a procedural visual test scene. The current circuit layouts are still small provisional shapes, not surveyed or dimensionally accurate reproductions of real circuits.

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
- Track layouts remain procedural prototypes, not surveyed versions of the real circuits.
- Environment vegetation is generated from procedural meshes; it is not yet a set of photogrammetry-quality botanical assets.
- Detailed licensed vehicle models, measured track data, audio, weather and online multiplayer are not implemented yet.

See [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) for the architecture and [docs/ROADMAP.md](docs/ROADMAP.md) for the development milestones.

## Assets and licensing

The GLB asset loader is ready for future vehicle and environment assets. The Phase 2 test environment uses original procedural geometry and generated textures. Every future third-party model, texture, HDRI and audio file must have a documented source and a license compatible with the public repository. Do not upload unlicensed commercial assets.

## Deployment

The static browser client is built by Vite and deployed to GitHub Pages through GitHub Actions. A real-time multiplayer server cannot run on GitHub Pages and will require separate hosting in a later milestone.
