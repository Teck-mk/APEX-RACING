# APEX RACING

A browser-based 3D motorsport project built with TypeScript, Three.js and Vite. Rapier is installed as the planned rigid-body physics foundation.

## Phase 1 – Technical foundation

- Modular game bootstrap and central game composition.
- Fixed-step 60 Hz simulation loop with delta clamping and tab-visibility handling.
- Centralized keyboard input, including protection against stuck keys after focus loss.
- Three.js renderer lifecycle, responsive resizing, WebGL context-loss feedback and adaptive graphics quality.
- LOW / MEDIUM / HIGH / AUTO quality selection, including a 2.0 device-pixel-ratio ceiling for HIGH.

## Phase 2 – Environment detail and trackside safety

- 384 × 384 terrain grid (148,225 vertices) with rolling height variation and trackside height blending.
- 1024 × 1024 generated asphalt, grass and gravel color/relief maps; asphalt and gravel also receive procedurally derived tangent-space normal maps; 512 × 512 bark maps for tree trunks.
- Mixed broadleaf and conifer forest built from instanced, high-resolution smooth geometry with near/far detail levels.
- Branch geometry, textured trunks, near-tree exposed roots, instanced leaf clusters, and deterministic placement.
- A dedicated instanced forest-floor layer adds varied grass tufts, irregular low-poly stones, and individually rotated leaf litter. All candidates are rejected against the full closed track polyline with a clearance beyond the current guardrail offset.
- Tree and bush candidates are checked against every segment of the closed track; instances inside the safety corridor are rejected, including near hairpins and nearby track sections.
- Detailed shoulders, painted edge lines, beveled red/white kerbs, corrugated W-profile metal guardrails sampled at 1,600 intervals, taller aligned support posts and instanced bolt details. Road and environment curves are sampled at 1,600 intervals for denser geometry.
- A track-surface detail layer adds paired tyre-rubber trails with curvature-sensitive wear variation and instanced, bevelled asphalt repair patches.
- A procedural start/finish gantry includes structural bracing, base plates, signal modules, a two-sided APEX panel and a checkered start line. Three APEX sector information boards are placed outside the guardrail line.
- A track-boundary collision resolver prevents the current prototype vehicle footprint from crossing the visible guardrail line. It accounts for vehicle width, length and heading and stops the prototype vehicle on impact.
- Procedural sky gradient, atmospheric fog and quality-aware directional shadows.

The environment is a procedural visual test scene. Asphalt micro-aggregate variation and fine surface relief are generated procedurally; terrain vertex-colour variation now includes a finer spatial layer. The current circuit layouts are still small provisional shapes, not surveyed or dimensionally accurate reproductions of real circuits.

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
- The current movement is a temporary kinematic handling model. The guardrail boundary response is a prototype collision constraint, not full rigid-body impact physics.
- Rapier is installed but wheel suspension, tire forces, rigid-body vehicle dynamics, and full collision response have not yet been implemented.
- Track layouts remain procedural prototypes, not surveyed versions of the real circuits.
- Vegetation is procedurally generated and smoother/more detailed than the first blockout, but it is not yet a set of photogrammetry-quality botanical assets.
- Detailed licensed vehicle models, measured track data, audio, weather and online multiplayer are not implemented yet.

See [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) for the architecture and [docs/ROADMAP.md](docs/ROADMAP.md) for the development milestones.

## Assets and licensing

The GLB asset loader is ready for future vehicle and environment assets. The environment detail in this phase uses original procedural geometry and generated textures. Every future third-party model, texture, HDRI and audio file must have a documented source and a license compatible with the public repository. Do not upload unlicensed commercial assets.

## Deployment

The static browser client is built by Vite and deployed to GitHub Pages through GitHub Actions. A real-time multiplayer server cannot run on GitHub Pages and will require separate hosting in a later milestone.


### Track width and barrier safety

All prototype circuits now use 17–21 m road widths. Road-surface repair details are nearly flush with the asphalt. Vehicle movement is checked along a swept path in short substeps, stopping at the last verified safe position before the guardrail envelope. This remains a geometric prototype boundary, not a rigid-body crash simulation.
