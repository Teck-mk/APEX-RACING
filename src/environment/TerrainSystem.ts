import * as THREE from "three";
import { createSurfaceMaterial } from "./ProceduralMaterials";

export type TrackSample = {
  point: THREE.Vector3;
  tangent: THREE.Vector3;
};

function smoothstep(edge0: number, edge1: number, value: number): number {
  const t = THREE.MathUtils.clamp((value - edge0) / (edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
}

function terrainNoise(x: number, z: number): number {
  return (
    Math.sin((x + z * 0.32) * 0.008) * 5.2 +
    Math.cos((z - x * 0.41) * 0.011) * 3.5 +
    Math.sin(x * 0.024 + z * 0.017) * 1.1 +
    Math.cos(z * 0.041 - x * 0.019) * 0.55
  );
}

export class TerrainSystem {
  readonly mesh: THREE.Mesh;
  private readonly bucketSize = 48;
  private readonly buckets = new Map<string, TrackSample[]>();
  private readonly halfSize = 500;

  constructor(private readonly samples: TrackSample[]) {
    this.buildSpatialBuckets();
    this.mesh = this.createMesh();
  }

  heightAt(x: number, z: number): number {
    let nearestDistanceSquared = Number.POSITIVE_INFINITY;
    let nearestTrackHeight = 0;
    const cellX = Math.floor(x / this.bucketSize);
    const cellZ = Math.floor(z / this.bucketSize);

    for (let dz = -1; dz <= 1; dz++) {
      for (let dx = -1; dx <= 1; dx++) {
        const bucket = this.buckets.get(this.bucketKey(cellX + dx, cellZ + dz));
        if (!bucket) continue;
        for (const sample of bucket) {
          const deltaX = x - sample.point.x;
          const deltaZ = z - sample.point.z;
          const distanceSquared = deltaX * deltaX + deltaZ * deltaZ;
          if (distanceSquared < nearestDistanceSquared) {
            nearestDistanceSquared = distanceSquared;
            nearestTrackHeight = sample.point.y;
          }
        }
      }
    }

    const distance = Math.sqrt(nearestDistanceSquared);
    const blend = Number.isFinite(distance) ? 1 - smoothstep(9, 38, distance) : 0;
    const naturalHeight = 2.8 + terrainNoise(x, z);
    const tracksideHeight = nearestTrackHeight - 0.82;
    return THREE.MathUtils.lerp(naturalHeight, tracksideHeight, blend);
  }

  dispose(): void {
    this.mesh.geometry.dispose();
    const material = this.mesh.material;
    if (Array.isArray(material)) material.forEach((entry) => entry.dispose());
    else {
      for (const value of Object.values(material)) {
        if (value instanceof THREE.Texture) value.dispose();
      }
      material.dispose();
    }
  }

  private bucketKey(x: number, z: number): string {
    return x + ":" + z;
  }

  private buildSpatialBuckets(): void {
    for (const sample of this.samples) {
      const cellX = Math.floor(sample.point.x / this.bucketSize);
      const cellZ = Math.floor(sample.point.z / this.bucketSize);
      const key = this.bucketKey(cellX, cellZ);
      const bucket = this.buckets.get(key) ?? [];
      bucket.push(sample);
      this.buckets.set(key, bucket);
    }
  }

  private createMesh(): THREE.Mesh {
    const divisions = 384;
    const side = divisions + 1;
    const vertices = new Float32Array(side * side * 3);
    const uvs = new Float32Array(side * side * 2);
    const colors = new Float32Array(side * side * 3);
    const indices = new Uint32Array(divisions * divisions * 6);

    let vertex = 0;
    for (let zIndex = 0; zIndex <= divisions; zIndex++) {
      for (let xIndex = 0; xIndex <= divisions; xIndex++) {
        const x = (xIndex / divisions * 2 - 1) * this.halfSize;
        const z = (zIndex / divisions * 2 - 1) * this.halfSize;
        const height = this.heightAt(x, z);
        vertices[vertex * 3] = x;
        vertices[vertex * 3 + 1] = height;
        vertices[vertex * 3 + 2] = z;
        uvs[vertex * 2] = x / 27;
        uvs[vertex * 2 + 1] = z / 27;

        const broad = 0.91 + 0.07 * Math.sin(x * 0.047 + z * 0.031) + 0.025 * Math.cos(z * 0.09);
        const fine = 0.018 * Math.sin(x * 0.31 + z * 0.23) + 0.012 * Math.cos(z * 0.43 - x * 0.17);
        const elevationShade = THREE.MathUtils.clamp(1.04 - Math.max(0, height - 8) * 0.009, 0.84, 1.06);
        const variation = THREE.MathUtils.clamp((broad + fine) * elevationShade, 0.78, 1.08);
        colors[vertex * 3] = variation * 0.98;
        colors[vertex * 3 + 1] = variation;
        colors[vertex * 3 + 2] = variation * 0.94;
        vertex++;
      }
    }

    let index = 0;
    for (let z = 0; z < divisions; z++) {
      for (let x = 0; x < divisions; x++) {
        const a = z * side + x;
        const b = a + 1;
        const c = a + side;
        const d = c + 1;
        indices[index++] = a;
        indices[index++] = c;
        indices[index++] = b;
        indices[index++] = b;
        indices[index++] = c;
        indices[index++] = d;
      }
    }

    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute("position", new THREE.BufferAttribute(vertices, 3));
    geometry.setAttribute("uv", new THREE.BufferAttribute(uvs, 2));
    geometry.setAttribute("color", new THREE.BufferAttribute(colors, 3));
    geometry.setIndex(new THREE.BufferAttribute(indices, 1));
    geometry.computeVertexNormals();

    const material = createSurfaceMaterial("grass");
    material.vertexColors = true;
    material.roughness = 1;
    const mesh = new THREE.Mesh(geometry, material);
    mesh.name = "APEX_TERRAIN_384";
    mesh.receiveShadow = true;
    mesh.frustumCulled = true;
    return mesh;
  }
}
