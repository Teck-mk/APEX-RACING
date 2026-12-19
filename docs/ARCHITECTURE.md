# APEX RACING – Architecture

## Current foundation (Phase 1)

The application is split into focused modules so rendering, input, world content and lifecycle can evolve independently.

- src/main.ts is the browser entry point and startup error boundary.
- src/core/Game.ts composes the application and owns UI event wiring.
- src/core/GameLoop.ts runs fixed 60 Hz simulation updates and interpolated render frames.
- src/core/Settings.ts stores the selected graphics quality and resolves AUTO to a device profile.
- src/core/ErrorOverlay.ts presents a readable startup failure instead of leaving a blank page.
- src/graphics/Renderer.ts owns the WebGL renderer, resizing, quality changes and context-loss notification.
- src/graphics/CameraRig.ts owns the smoothed chase camera.
- src/input/InputManager.ts centralizes held/pressed keyboard state and clears stuck keys on focus loss.
- src/assets/AssetManager.ts provides cached asynchronous GLB loading and disposal.
- src/tracks/TrackCatalog.ts contains provisional circuit layout definitions.
- src/vehicles/VehicleCatalog.ts contains provisional vehicle profiles.
- src/game/PrototypeWorld.ts assembles the current scene and prototype handling.

## Current simulation status

The game loop uses a fixed 1/60-second update step. The current vehicle movement remains a deliberately temporary kinematic handling prototype. It is not yet a rigid-body vehicle simulation and does not use Rapier forces, wheel raycasts, suspension, tire forces or collision response. Those belong to the dedicated vehicle-physics milestone.

Track layouts remain small procedural prototypes, not surveyed or dimensionally accurate reproductions of real circuits. Current vehicle meshes are blockout geometry, not finished licensed vehicle models.

## Graphics quality

The quality selector supports AUTO, LOW, MEDIUM and HIGH.

- AUTO selects a conservative profile using available hardware hints.
- LOW disables realtime shadows and limits pixel ratio.
- MEDIUM enables moderate shadows and pixel ratio.
- HIGH allows more detailed shadows and a higher pixel ratio.

Settings are stored in local browser storage when available. Storage failures are non-fatal.

## Asset policy

3D models are loaded through AssetManager.loadModel() as GLB/GLTF assets. The manager caches in-flight loads and returns cloned scene roots. Third-party assets must have documented sources and licenses before they are committed to the public repository.

## Deployment

The static client is built by Vite and deployed to GitHub Pages through the deployment workflow. A multiplayer server cannot run on GitHub Pages and will be deployed independently in a later milestone.
