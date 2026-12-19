import * as THREE from "three";
import type { TrackDefinition } from "../tracks/TrackCatalog";
import { TerrainSystem, type TrackSample } from "./TerrainSystem";
import { TreeSystem } from "./TreeSystem";
import { TracksideSystem } from "./TracksideSystem";
import { GroundDetailSystem } from "./GroundDetailSystem";
import { TrackInfrastructureSystem } from "./TrackInfrastructureSystem";

export class TrackEnvironment {
  readonly group = new THREE.Group();
  private readonly terrain: TerrainSystem;
  private readonly forest: TreeSystem;
  private readonly trackside: TracksideSystem;
  private readonly groundDetails: GroundDetailSystem;
  private readonly infrastructure: TrackInfrastructureSystem;
  private disposed = false;

  constructor(track: TrackDefinition) {
    this.group.name = "APEX_TRACK_ENVIRONMENT";
    const curve = new THREE.CatmullRomCurve3(
      track.points.map((point) => new THREE.Vector3(...point)),
      true,
      "catmullrom",
      0.25
    );

    const samples: TrackSample[] = [];
    const sampleCount = 1600;
    for (let i = 0; i <= sampleCount; i++) {
      const progress = i / sampleCount;
      samples.push({
        point: curve.getPointAt(progress),
        tangent: curve.getTangentAt(progress).normalize()
      });
    }

    this.terrain = new TerrainSystem(samples);
    this.trackside = new TracksideSystem(track, curve);
    const heightAt = (x: number, z: number): number => this.terrain.heightAt(x, z);
    this.forest = new TreeSystem(samples, track.width, heightAt);
    this.groundDetails = new GroundDetailSystem(samples, track.width, heightAt);
    this.infrastructure = new TrackInfrastructureSystem(track, curve);

    this.group.add(this.terrain.mesh, this.trackside.group, this.forest.group, this.groundDetails.group, this.infrastructure.group);
  }

  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.terrain.dispose();
    this.disposeObject(this.trackside.group);
    this.forest.dispose();
    this.groundDetails.dispose();
    this.disposeObject(this.infrastructure.group);
    this.group.clear();
  }

  private disposeObject(root: THREE.Object3D): void {
    const geometries = new Set<THREE.BufferGeometry>();
    const materials = new Set<THREE.Material>();
    const textures = new Set<THREE.Texture>();

    root.traverse((object) => {
      const mesh = object as THREE.Mesh;
      if (!mesh.isMesh) return;
      geometries.add(mesh.geometry);
      const entries = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
      for (const material of entries) {
        materials.add(material);
        for (const value of Object.values(material)) {
          if (value instanceof THREE.Texture) textures.add(value);
        }
      }
      if (mesh instanceof THREE.InstancedMesh) mesh.dispose();
    });

    geometries.forEach((geometry) => geometry.dispose());
    textures.forEach((texture) => texture.dispose());
    materials.forEach((material) => material.dispose());
  }
}
