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

## Phase 2 – Environment detail and trackside safety
- [x] Increase terrain grid from 128 to 256 divisions per side
- [x] Increase generated surface textures to 1024 × 1024 and add textured bark maps
- [x] Replace low-poly tree crowns with smooth multi-lobe and multi-tier geometry
- [x] Add visible branch geometry and denser trunk detail
- [x] Reject trees and bushes within a track-wide safety corridor
- [x] Increase road, kerb and guardrail sampling density
- [x] Add detailed metal posts and guardrail bolt details
- [x] Add a vehicle-footprint-aware boundary collision constraint at guardrails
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
- [ ] Full rigid-body collision response and vehicle-specific setup validation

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
