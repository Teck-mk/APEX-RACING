import * as THREE from "three";
import type { TrackSample } from "./TerrainSystem";

function makeRandom(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

function isClearOfTrack(
  x: number,
  z: number,
  samples: TrackSample[],
  minimumDistance: number
): boolean {
  const minimumDistanceSquared = minimumDistance * minimumDistance;
  for (let index = 0; index < samples.length - 1; index++) {
    const a = samples[index].point;
    const b = samples[index + 1].point;
    const abX = b.x - a.x;
    const abZ = b.z - a.z;
    const lengthSquared = abX * abX + abZ * abZ;
    const t = lengthSquared > 1e-8
      ? THREE.MathUtils.clamp(((x - a.x) * abX + (z - a.z) * abZ) / lengthSquared, 0, 1)
      : 0;
    const dx = x - (a.x + abX * t);
    const dz = z - (a.z + abZ * t);
    if (dx * dx + dz * dz < minimumDistanceSquared) return false;
  }
  return true;
}

function makeGrassTuftGeometry(): THREE.BufferGeometry {
  const positions: number[] = [];
  const indices: number[] = [];
  const blades = 7;
  const segments = 3;

  for (let blade = 0; blade < blades; blade++) {
    const angle = (blade / blades) * Math.PI * 2 + (blade % 2) * 0.28;
    const directionX = Math.cos(angle);
    const directionZ = Math.sin(angle);
    const sideX = -directionZ;
    const sideZ = directionX;
    const height = 0.38 + (blade % 4) * 0.075;
    const width = 0.035 + (blade % 3) * 0.008;
    const bend = 0.09 + (blade % 3) * 0.035;
    const baseIndex = positions.length / 3;

    for (let segment = 0; segment <= segments; segment++) {
      const t = segment / segments;
      const centerX = directionX * bend * t * t;
      const centerZ = directionZ * bend * t * t;
      const centerY = height * t;
      const taperedWidth = width * (1 - t * 0.88);
      positions.push(
        centerX - sideX * taperedWidth, centerY, centerZ - sideZ * taperedWidth,
        centerX + sideX * taperedWidth, centerY, centerZ + sideZ * taperedWidth
      );
    }

    for (let segment = 0; segment < segments; segment++) {
      const a = baseIndex + segment * 2;
      const b = a + 1;
      const c = a + 2;
      const d = a + 3;
      indices.push(a, c, b, b, c, d);
    }
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

function makeRockGeometry(): THREE.BufferGeometry {
  const geometry = new THREE.IcosahedronGeometry(0.5, 1);
  const position = geometry.getAttribute("position");
  for (let index = 0; index < position.count; index++) {
    const x = position.getX(index);
    const y = position.getY(index);
    const z = position.getZ(index);
    const irregularity = 0.82 +
      0.12 * Math.sin(x * 13.7 + y * 8.1) +
      0.08 * Math.cos(z * 17.3 - x * 4.2);
    position.setXYZ(index, x * irregularity, y * irregularity, z * irregularity);
  }
  geometry.computeVertexNormals();
  return geometry;
}

function makeLeafGeometry(): THREE.BufferGeometry {
  const shape = new THREE.Shape();
  shape.moveTo(0, -0.5);
  shape.quadraticCurveTo(0.42, -0.2, 0.025, 0.5);
  shape.quadraticCurveTo(-0.42, -0.2, 0, -0.5);
  const geometry = new THREE.ShapeGeometry(shape, 8);
  geometry.computeVertexNormals();
  return geometry;
}

export class GroundDetailSystem {
  readonly group = new THREE.Group();

  constructor(
    private readonly samples: TrackSample[],
    private readonly trackWidth: number,
    private readonly heightAt: (x: number, z: number) => number
  ) {
    this.group.name = "APEX_FOREST_FLOOR_DETAILS";
    this.addGrass();
    this.addRocks();
    this.addLeafLitter();
  }

  dispose(): void {
    const geometries = new Set<THREE.BufferGeometry>();
    const materials = new Set<THREE.Material>();
    const textures = new Set<THREE.Texture>();
    this.group.traverse((object) => {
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
    this.group.clear();
  }

  private addGrass(): void {
    const random = makeRandom(0x47524153);
    const stride = 10;
    const clustersPerSide = 4;
    const capacity = Math.ceil(this.samples.length / stride) * 2 * clustersPerSide;
    const geometry = makeGrassTuftGeometry();
    const material = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 1,
      side: THREE.DoubleSide
    });
    const grass = new THREE.InstancedMesh(geometry, material, capacity);
    grass.name = "FOREST_FLOOR_GRASS_TUFTS";
    grass.castShadow = false;
    grass.receiveShadow = false;

    const matrix = new THREE.Matrix4();
    const position = new THREE.Vector3();
    const scale = new THREE.Vector3();
    const quaternion = new THREE.Quaternion();
    const up = new THREE.Vector3(0, 1, 0);
    const palette = [0x526d3e, 0x647b43, 0x75864a, 0x425c35, 0x84904f].map((color) => new THREE.Color(color));
    const minimumClearance = this.trackWidth * 0.5 + 5.25;
    let instance = 0;

    for (let index = 0; index < this.samples.length; index += stride) {
      const sample = this.samples[index];
      const side = new THREE.Vector3(-sample.tangent.z, 0, sample.tangent.x).normalize();
      for (const sign of [-1, 1]) {
        for (let cluster = 0; cluster < clustersPerSide; cluster++) {
          const offset = this.trackWidth * 0.5 + 5.5 + random() * 22;
          const along = (random() - 0.5) * 7.5;
          const x = sample.point.x + sample.tangent.x * along + side.x * sign * offset;
          const z = sample.point.z + sample.tangent.z * along + side.z * sign * offset;
          if (!isClearOfTrack(x, z, this.samples, minimumClearance)) continue;

          position.set(x, this.heightAt(x, z) + 0.025, z);
          quaternion.setFromAxisAngle(up, random() * Math.PI * 2);
          const height = 0.78 + random() * 0.72;
          const width = 0.72 + random() * 0.75;
          scale.set(width, height, width);
          matrix.compose(position, quaternion, scale);
          grass.setMatrixAt(instance, matrix);
          grass.setColorAt(instance, palette[Math.floor(random() * palette.length)]);
          instance++;
        }
      }
    }

    grass.count = instance;
    grass.instanceMatrix.needsUpdate = true;
    if (grass.instanceColor) grass.instanceColor.needsUpdate = true;
    grass.computeBoundingSphere();
    this.group.add(grass);
  }

  private addRocks(): void {
    const random = makeRandom(0x524f434b);
    const stride = 16;
    const capacity = Math.ceil(this.samples.length / stride) * 2;
    const geometry = makeRockGeometry();
    const material = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.94,
      metalness: 0
    });
    const rocks = new THREE.InstancedMesh(geometry, material, capacity);
    rocks.name = "FOREST_FLOOR_ROCKS";
    rocks.castShadow = false;
    rocks.receiveShadow = false;

    const matrix = new THREE.Matrix4();
    const position = new THREE.Vector3();
    const scale = new THREE.Vector3();
    const quaternion = new THREE.Quaternion();
    const palette = [0x77766f, 0x8c877c, 0x625f59, 0x8b806e].map((color) => new THREE.Color(color));
    const up = new THREE.Vector3(0, 1, 0);
    const minimumClearance = this.trackWidth * 0.5 + 5.25;
    let instance = 0;

    for (let index = 0; index < this.samples.length; index += stride) {
      const sample = this.samples[index];
      const side = new THREE.Vector3(-sample.tangent.z, 0, sample.tangent.x).normalize();
      for (const sign of [-1, 1]) {
        if (random() < 0.24) continue;
        const offset = this.trackWidth * 0.5 + 7 + random() * 24;
        const along = (random() - 0.5) * 9;
        const x = sample.point.x + sample.tangent.x * along + side.x * sign * offset;
        const z = sample.point.z + sample.tangent.z * along + side.z * sign * offset;
        if (!isClearOfTrack(x, z, this.samples, minimumClearance)) continue;

        const radiusX = 0.18 + random() * 0.36;
        const radiusY = 0.12 + random() * 0.24;
        const radiusZ = 0.16 + random() * 0.3;
        position.set(x, this.heightAt(x, z) + radiusY * 0.38, z);
        quaternion.setFromEuler(new THREE.Euler(
          (random() - 0.5) * 0.5,
          random() * Math.PI * 2,
          (random() - 0.5) * 0.5
        ));
        scale.set(radiusX * 2, radiusY * 2, radiusZ * 2);
        matrix.compose(position, quaternion, scale);
        rocks.setMatrixAt(instance, matrix);
        rocks.setColorAt(instance, palette[Math.floor(random() * palette.length)]);
        instance++;
      }
    }

    rocks.count = instance;
    rocks.instanceMatrix.needsUpdate = true;
    if (rocks.instanceColor) rocks.instanceColor.needsUpdate = true;
    rocks.computeBoundingSphere();
    this.group.add(rocks);
  }

  private addLeafLitter(): void {
    const random = makeRandom(0x4c454146);
    const stride = 10;
    const capacity = Math.ceil(this.samples.length / stride) * 2;
    const geometry = makeLeafGeometry();
    const material = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 1,
      side: THREE.DoubleSide
    });
    const leaves = new THREE.InstancedMesh(geometry, material, capacity);
    leaves.name = "FOREST_FLOOR_LEAF_LITTER";
    leaves.castShadow = false;
    leaves.receiveShadow = false;

    const matrix = new THREE.Matrix4();
    const position = new THREE.Vector3();
    const scale = new THREE.Vector3();
    const quaternion = new THREE.Quaternion();
    const palette = [0x786040, 0x8a7047, 0x5d5839, 0x9a8151, 0x6d4937].map((color) => new THREE.Color(color));
    const minimumClearance = this.trackWidth * 0.5 + 5.25;
    let instance = 0;

    for (let index = 0; index < this.samples.length; index += stride) {
      const sample = this.samples[index];
      const side = new THREE.Vector3(-sample.tangent.z, 0, sample.tangent.x).normalize();
      for (const sign of [-1, 1]) {
        const offset = this.trackWidth * 0.5 + 6 + random() * 19;
        const along = (random() - 0.5) * 8;
        const x = sample.point.x + sample.tangent.x * along + side.x * sign * offset;
        const z = sample.point.z + sample.tangent.z * along + side.z * sign * offset;
        if (!isClearOfTrack(x, z, this.samples, minimumClearance)) continue;

        position.set(x, this.heightAt(x, z) + 0.025, z);
        quaternion.setFromEuler(new THREE.Euler(-Math.PI / 2, random() * Math.PI * 2, 0));
        const size = 0.16 + random() * 0.24;
        scale.set(size, size * (1.25 + random() * 0.65), 1);
        matrix.compose(position, quaternion, scale);
        leaves.setMatrixAt(instance, matrix);
        leaves.setColorAt(instance, palette[Math.floor(random() * palette.length)]);
        instance++;
      }
    }

    leaves.count = instance;
    leaves.instanceMatrix.needsUpdate = true;
    if (leaves.instanceColor) leaves.instanceColor.needsUpdate = true;
    leaves.computeBoundingSphere();
    this.group.add(leaves);
  }
}
