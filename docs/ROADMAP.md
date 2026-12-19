# APEX RACING – Development Roadmap

## Phase 1 – Technical foundation
- [x] Modular application entry point and game composition
- [x] Fixed-step 60 Hz game loop with frame-time clamping
- [x] Central input handling and focus-loss cleanup
- [x] Renderer lifecycle, resize handling and quality profiles
- [x] Error boundary for WebGL/startup failures
- [x] Typed vehicle and track catalogs
- [x] Cached GLB asset-loading foundation
- [x] Preserve current selectable prototype cars and tracks

## Phase 2 – Procedural environment foundation
- [x] Rolling terrain mesh with trackside height blending
- [x] Procedural tiled asphalt, gravel and grass surface materials
- [x] Mixed broadleaf/conifer forest with deterministic instancing
- [x] Near/far foliage geometry detail and reduced far-tree shadows
- [x] Instanced undergrowth
- [x] Gravel shoulders, edge lines, kerbs and Armco-style guardrails
- [x] Procedural sky gradient and atmospheric fog
- [ ] Browser-level visual/performance review on desktop and mobile
- [ ] Higher-detail authored tree assets and terrain texture sets

## Phase 3 – Vehicle assets
- [ ] Verify exact BMW reference model
- [ ] Source or model correctly licensed vehicle GLBs
- [ ] Vehicle-specific materials, interiors and animated parts
- [ ] LOD and collision meshes

## Phase 4 – Vehicle physics
- [ ] Initialize and own a Rapier world
- [ ] Raycast wheel suspension
- [ ] Tire force model and combined grip limits
- [ ] Drivetrain, gearbox, brakes and aerodynamic loads
- [ ] Vehicle-specific setup and validation

## Phase 5 – Track data
- [ ] Replace provisional track point loops with verified track data
- [ ] Elevation profiles, camber and track width
- [ ] Track surface metadata and collision geometry
- [ ] Trackside environment and timing sectors

## Phase 6 – Game feel
- [ ] Audio engine and surface sounds
- [ ] Cockpit and camera modes
- [ ] Race HUD, weather and time of day
- [ ] Damage and driving assists

## Phase 7 – Multiplayer
- [ ] Separately hosted Colyseus server
- [ ] Rooms, lobby and player lifecycle
- [ ] Server-authoritative race state
- [ ] Prediction, reconciliation and interpolation
- [ ] Multi-client integration testing

## Phase 8 – Release
- [ ] Performance profiling and device testing
- [ ] Asset compression and streaming
- [ ] Accessibility and settings review
- [ ] Browser compatibility checks
- [ ] Release build and deployment verification
