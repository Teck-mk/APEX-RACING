# APEX RACING – Architecture

## Application foundation

The application is split into focused modules so rendering, input, world content and lifecycle can evolve independently.

- src/main.ts is the browser entry point and startup error boundary.
- src/core/Game.ts composes the application and owns UI event wiring.
- src/core/GameLoop.ts runs fixed 60 Hz simulation updates and interpolated render frames.
- src/core/Settings.ts stores graphics quality and resolves AUTO to a device profile.
- src/core/ErrorOverlay.ts presents startup failures instead of leaving a blank page.
- src/graphics/Renderer.ts owns the WebGL renderer, resizing, quality changes and context-loss notification.
- src/graphics/CameraRig.ts owns the smoothed chase camera.
- src/input/InputManager.ts centralizes held/pressed keyboard state and clears stuck keys on focus loss.
- src/assets/AssetManager.ts provides cached asynchronous GLB/GLTF loading and disposal.
- src/tracks/TrackCatalog.ts contains provisional circuit layout definitions.
- src/vehicles/VehicleCatalog.ts contains provisional vehicle profiles.
- src/game/PrototypeWorld.ts assembles the current scene and prototype handling.

## Environment detail

- src/environment/ProceduralMaterials.ts creates 1024 × 1024 tileable asphalt, gravel and grass maps, matching relief maps, derived tangent-space normal maps for asphalt and gravel, and 512 × 512 bark maps.
- src/environment/TerrainSystem.ts creates a 384 × 384 vertex-coloured terrain mesh (148,225 vertices). A spatial bucket index accelerates track-height blending so the landscape approaches the correct height around the road without scanning every track sample for every terrain vertex.
- src/environment/TreeSystem.ts places mixed broadleaf and conifer instances using a deterministic seed. Broadleaf canopies use smooth multi-lobe sphere geometry, conifers use multi-tier high-segment geometry, and near trees receive visible branch geometry, exposed root segments, textured trunks and instanced leaf clusters.
- Tree placement tests every candidate against the entire closed track polyline, rather than only the local sample that generated it. A safety corridor rejects vegetation too close to the road, including at hairpins and nearby track sections.
- src/environment/GroundDetailSystem.ts creates instanced grass tufts, irregular stones and coloured leaf litter. Candidates are checked against the entire closed track polyline and kept outside the current guardrail safety margin.
- Tree, bush, grass, leaf, rock, kerb, post and bolt repetitions use InstancedMesh. Distant tree instances use lower-detail geometry and do not cast realtime shadows.
- src/environment/TracksideSystem.ts creates gravel shoulders, painted edge lines, beveled kerbs, corrugated W-profile metal guardrail beams, aligned cylindrical posts and bolts. Road and rail paths use denser 1,600-sample curve geometry.
- src/environment/TrackSurfaceDetailSystem.ts overlays two curvature-varied rubber trails and instanced bevelled asphalt repair patches on the road surface.
- src/environment/TrackInfrastructureSystem.ts builds a procedural start/finish gantry with braces, signal modules and a checkered line, plus three trackside sector information boards.
- src/environment/TrackEnvironment.ts composes and disposes terrain, forest and trackside content.
- src/environment/SkySystem.ts creates a procedural sky gradient.
- src/physics/TrackBoundaryCollision.ts projects the prototype vehicle onto the closed track and clamps the oriented vehicle footprint before it can cross the guardrail line.

Instancing keeps repeated vegetation and trackside hardware to a small number of draw calls. The environment is generated procedurally and uses no third-party art assets.

## Current simulation status

The game loop uses a fixed 1/60-second update step. Vehicle movement remains a temporary kinematic handling prototype. The new guardrail response is a geometric boundary constraint that stops the prototype vehicle; it is not a full rigid-body impact simulation. Rapier forces, wheel raycasts, suspension, tire forces and physical collision response remain future vehicle-physics work.

Track layouts remain small procedural prototypes, not surveyed or dimensionally accurate reproductions of real circuits. Current vehicle meshes are blockout geometry, not finished licensed vehicle models.

## Graphics quality

The quality selector supports AUTO, LOW, MEDIUM and HIGH.

- AUTO selects a device profile using available hardware hints.
- LOW disables realtime shadows and limits pixel ratio.
- MEDIUM allows a 1.5 pixel-ratio ceiling and 1536 shadow maps.
- HIGH allows a 2.0 pixel-ratio ceiling and 2048 shadow maps.

Settings are stored in local browser storage when available. Storage failures are non-fatal.

## Asset policy

3D models are loaded through AssetManager.loadModel() as GLB/GLTF assets. The manager caches in-flight loads and returns cloned scene roots. Third-party assets must have documented sources and licenses before they are committed to the public repository.

## Deployment

The static client is built by Vite and deployed to GitHub Pages through the deployment workflow. A multiplayer server cannot run on GitHub Pages and will be deployed independently in a later milestone.


### Road width and swept boundary checks

- TrackCatalog.ts widens prototype road surfaces to 17–21 m; shoulders, kerbs, guardrails and vegetation clearances derive their lateral placement from `track.width`.
- TrackBoundaryCollision.ts uses 1,600 centreline segments and checks vehicle movement in <=0.4 m substeps. The oriented vehicle footprint is included in the guardrail envelope, with a conservative 0.42 m safety margin.
- TrackSurfaceDetailSystem.ts keeps repair patches and rubber overlays nearly flush with the road mesh to avoid visible raised patches.
- This is still a geometric movement constraint; it is not a Rapier rigid-body impact solver.
