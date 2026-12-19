# APEX RACING

A browser-based 3D racing project built with TypeScript, Three.js and Rapier (planned for the next physics milestone).

## Current prototype

- Interactive 3D scene with six selectable circuit layouts.
- Five selectable vehicle profiles.
- Keyboard driving controls (WASD / arrow keys, Space handbrake).
- Responsive racing interface and live speed / session HUD.
- Vite build configured for GitHub Pages.

## Run locally

```bash
npm install
npm run dev
```

Create a production build:

```bash
npm run build
```

## Important development status

This is an early playable visual/handling prototype, not yet a finished simulator. The current vehicle meshes are temporary blockout geometry, the circuit layouts are procedural fictional approximations (not surveyed, 1:1 reproductions of the named real-world circuits), and online multiplayer is not implemented yet. Accurate licensed vehicle assets, measured track data, tire/suspension/drivetrain simulation, collision handling, and a dedicated multiplayer server are separate milestones.

## Planned milestones

1. Replace blockout cars with detailed, properly licensed GLB vehicle models.
2. Build measured circuit geometry and trackside environments.
3. Implement suspension, tire forces, drivetrain, braking, aero and collisions using Rapier plus vehicle-specific simulation.
4. Add authoritative multiplayer rooms and synchronization.
5. Add race formats, timing, weather, audio and optimization.

## License

MIT for the original source code in this repository. Third-party assets and trademarks remain subject to their respective licenses and rights.
