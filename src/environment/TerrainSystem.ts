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
  private readonly samples: TrackSample[];
  private readonly halfSize = 500;

  constructor(samples: TrackSample[]) {
    this.samples = samples;
    this.mesh = this.createMesh();
  }

  heightAt(x: number, z: number): number {
    let nearestDistanceSquared = Number.POSITIVE_INFINITY;
    let nearestTrackHeight = 0;

    for (const sample of this.samples) {
      const dx = x - sample.point.x;
      const dz = z - sample.point.z;
      const distanceSquared = dx * dx + dz * dz;
      if (distanceSquared < nearestDistanceSquared) {
        nearestDistanceSquared = distanceSquared;
        nearestTrackHeight = sample.point.y;
      }
    }

    const distance = Math.sqrt(nearestDistanceSquared);
    const blend = 1 - smoothstep(9, 38, distance);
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

  private createMesh(): THREE.Mesh {
    const divisions = 128;
    const side = divisions + 1;
    const vertices = new Float32Array(side * side * 3);
    const uvs = new Float32Array(side * side * 2);
    const colors = new Float32Array(side * side * 3);
    const indices: number[] = [];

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

        const variation = 0.91 + 0.07 * Math.sin(x * 0.047 + z * 0.031) + 0.025 * Math.cos(z * 0.09);
        const elevationShade = THREE.MathUtils.clamp(1.04 - Math.max(0, height - 8) * 0.009, 0.84, 1.06);
        colors[vertex * 3] = variation * elevationShade;
        colors[vertex * 3 + 1] = variation * elevationShade;
        colors[vertex * 3 + 2] = variation * elevationShade;
        vertex++;
      }
    }

    for (let z = 0; z < divisions; z++) {
      for (let x = 0; x < divisions; x++) {
        const a = z * side + x;
        const b = a + 1;
        const c = a + side;
        const d = c + 1;
        indices.push(a, c, b, b, c, d);
      }
    }

    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute("position", new THREE.BufferAttribute(vertices, 3));
    geometry.setAttribute("uv", new THREE.BufferAttribute(uvs, 2));
    geometry.setAttribute("color", new THREE.BufferAttribute(colors, 3));
    geometry.setIndex(indices);
    geometry.computeVertexNormals();

    const material = createSurfaceMaterial("grass");
    material.vertexColors = true;
    material.roughness = 1;
    const mesh = new THREE.Mesh(geometry, material);
    mesh.name = "APEX_TERRAIN";
    mesh.receiveShadow = true;
    mesh.frustumCulled = true;
    return mesh;
  }
}
