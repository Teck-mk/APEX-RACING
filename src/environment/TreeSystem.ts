import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import type { TrackSample } from "./TerrainSystem";

type TreeInstance = {
  x: number;
  z: number;
  groundY: number;
  yaw: number;
  trunkHeight: number;
  crownWidth: number;
  crownHeight: number;
  color: THREE.Color;
  distance: number;
};

function makeRandom(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

function makeBroadleafGeometry(detail: number): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  const lobes = [
    { x: 0, y: 0, z: 0, sx: 1.0, sy: 0.78, sz: 1.0 },
    { x: -0.68, y: -0.06, z: 0.12, sx: 0.67, sy: 0.68, sz: 0.72 },
    { x: 0.66, y: 0.02, z: -0.18, sx: 0.72, sy: 0.72, sz: 0.69 },
    { x: 0.1, y: 0.38, z: 0.54, sx: 0.7, sy: 0.65, sz: 0.7 },
    { x: -0.12, y: -0.22, z: -0.59, sx: 0.73, sy: 0.65, sz: 0.67 }
  ];

  for (const lobe of lobes) {
    const geometry = new THREE.IcosahedronGeometry(1, detail);
    const matrix = new THREE.Matrix4().compose(
      new THREE.Vector3(lobe.x, lobe.y, lobe.z),
      new THREE.Quaternion(),
      new THREE.Vector3(lobe.sx, lobe.sy, lobe.sz)
    );
    geometry.applyMatrix4(matrix);
    parts.push(geometry);
  }

  const merged = mergeGeometries(parts, false);
  parts.forEach((geometry) => geometry.dispose());
  if (!merged) throw new Error("Unable to create broadleaf canopy geometry.");
  merged.computeVertexNormals();
  return merged;
}

function makeConiferGeometry(radialSegments: number): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  const tiers = [
    { radius: 1.0, height: 0.61, center: 0.30 },
    { radius: 0.79, height: 0.59, center: 0.55 },
    { radius: 0.57, height: 0.49, center: 0.79 }
  ];

  for (const tier of tiers) {
    const geometry = new THREE.ConeGeometry(tier.radius, tier.height, radialSegments, 2);
    geometry.translate(0, tier.center, 0);
    parts.push(geometry);
  }

  const merged = mergeGeometries(parts, false);
  parts.forEach((geometry) => geometry.dispose());
  if (!merged) throw new Error("Unable to create conifer canopy geometry.");
  merged.computeVertexNormals();
  return merged;
}

function makeTrunkGeometry(): THREE.BufferGeometry {
  return new THREE.CylinderGeometry(0.15, 0.34, 1, 8, 2);
}

function addTreeInstances(
  group: THREE.Group,
  geometry: THREE.BufferGeometry,
  material: THREE.MeshStandardMaterial,
  trees: TreeInstance[],
  type: "trunk" | "broadleaf" | "conifer",
  castShadow: boolean
): void {
  if (trees.length === 0) return;
  const mesh = new THREE.InstancedMesh(geometry, material, trees.length);
  mesh.name = "FOREST_" + type.toUpperCase() + (castShadow ? "_NEAR" : "_FAR");
  mesh.castShadow = castShadow;
  mesh.receiveShadow = false;
  mesh.frustumCulled = true;

  const matrix = new THREE.Matrix4();
  const quaternion = new THREE.Quaternion();
  const position = new THREE.Vector3();
  const scale = new THREE.Vector3();

  const trunkTint = new THREE.Color(0.88, 0.82, 0.72);
  trees.forEach((tree, index) => {
    quaternion.setFromAxisAngle(new THREE.Vector3(0, 1, 0), tree.yaw);

    if (type === "trunk") {
      position.set(tree.x, tree.groundY + tree.trunkHeight * 0.5, tree.z);
      scale.set(0.82, tree.trunkHeight, 0.82);
    } else if (type === "broadleaf") {
      position.set(tree.x, tree.groundY + tree.trunkHeight + tree.crownHeight * 0.12, tree.z);
      scale.set(tree.crownWidth, tree.crownHeight, tree.crownWidth * 0.94);
    } else {
      position.set(tree.x, tree.groundY + 1.6, tree.z);
      scale.set(tree.crownWidth * 0.64, tree.trunkHeight + 2.0, tree.crownWidth * 0.64);
    }

    matrix.compose(position, quaternion, scale);
    mesh.setMatrixAt(index, matrix);
    mesh.setColorAt(index, type === "trunk" ? trunkTint : tree.color);
  });

  mesh.instanceMatrix.needsUpdate = true;
  if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  mesh.computeBoundingSphere();
  group.add(mesh);
}

export class TreeSystem {
  readonly group = new THREE.Group();

  constructor(samples: TrackSample[], heightAt: (x: number, z: number) => number) {
    this.group.name = "APEX_FOREST";
    this.build(samples, heightAt);
  }

  dispose(): void {
    const geometries = new Set<THREE.BufferGeometry>();
    const materials = new Set<THREE.Material>();
    this.group.traverse((object) => {
      const mesh = object as THREE.Mesh;
      if (!mesh.isMesh) return;
      geometries.add(mesh.geometry);
      const entries = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
      entries.forEach((material) => materials.add(material));
      if (mesh instanceof THREE.InstancedMesh) mesh.dispose();
    });
    geometries.forEach((geometry) => geometry.dispose());
    materials.forEach((material) => material.dispose());
    this.group.clear();
  }

  private build(samples: TrackSample[], heightAt: (x: number, z: number) => number): void {
    const random = makeRandom(0x41504558);
    const rows = [24, 38, 54, 72, 94, 120, 151, 185, 220];
    const broadleafNear: TreeInstance[] = [];
    const broadleafFar: TreeInstance[] = [];
    const coniferNear: TreeInstance[] = [];
    const coniferFar: TreeInstance[] = [];
    const trunksNear: TreeInstance[] = [];
    const trunksFar: TreeInstance[] = [];

    for (let index = 0; index < samples.length; index += 5) {
      const sample = samples[index];
      const side = new THREE.Vector3(-sample.tangent.z, 0, sample.tangent.x).normalize();

      for (const sign of [-1, 1]) {
        for (const rowDistance of rows) {
          const along = (random() - 0.5) * 4.4;
          const across = (random() - 0.5) * 5.2;
          const x = sample.point.x + sample.tangent.x * along + side.x * sign * (rowDistance + across);
          const z = sample.point.z + sample.tangent.z * along + side.z * sign * (rowDistance + across);
          const groundY = heightAt(x, z);
          const distance = rowDistance + across;
          const trunkHeight = 5.8 + random() * 8.2;
          const crownWidth = 2.4 + random() * 1.35;
          const crownHeight = 2.1 + random() * 1.55;
          const yaw = random() * Math.PI * 2;
          const isBroadleaf = random() > 0.43;
          const palette = isBroadleaf
            ? [0x526d45, 0x5d7949, 0x6c824c, 0x486541, 0x768956]
            : [0x294a3a, 0x345744, 0x3d624b, 0x254334, 0x456b50];
          const color = new THREE.Color(palette[Math.floor(random() * palette.length)]);
          color.multiplyScalar(0.88 + random() * 0.2);
          const tree: TreeInstance = { x, z, groundY, yaw, trunkHeight, crownWidth, crownHeight, color, distance };

          if (distance < 92) {
            trunksNear.push(tree);
            (isBroadleaf ? broadleafNear : coniferNear).push(tree);
          } else {
            trunksFar.push(tree);
            (isBroadleaf ? broadleafFar : coniferFar).push(tree);
          }
        }
      }
    }

    const trunkMaterialNear = new THREE.MeshStandardMaterial({ color: 0x887052, roughness: 1 });
    const trunkMaterialFar = new THREE.MeshStandardMaterial({ color: 0x80694c, roughness: 1 });
    const broadleafMaterialNear = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.96 });
    const broadleafMaterialFar = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 1 });
    const coniferMaterialNear = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.98, flatShading: true });
    const coniferMaterialFar = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 1, flatShading: true });

    const trunkGeometry = makeTrunkGeometry();
    const broadleafNearGeometry = makeBroadleafGeometry(1);
    const broadleafFarGeometry = makeBroadleafGeometry(0);
    const coniferNearGeometry = makeConiferGeometry(10);
    const coniferFarGeometry = makeConiferGeometry(7);

    addTreeInstances(this.group, trunkGeometry, trunkMaterialNear, trunksNear, "trunk", true);
    addTreeInstances(this.group, trunkGeometry, trunkMaterialFar, trunksFar, "trunk", false);
    addTreeInstances(this.group, broadleafNearGeometry, broadleafMaterialNear, broadleafNear, "broadleaf", true);
    addTreeInstances(this.group, broadleafFarGeometry, broadleafMaterialFar, broadleafFar, "broadleaf", false);
    addTreeInstances(this.group, coniferNearGeometry, coniferMaterialNear, coniferNear, "conifer", true);
    addTreeInstances(this.group, coniferFarGeometry, coniferMaterialFar, coniferFar, "conifer", false);

    this.addUnderstory(samples, heightAt, random);
  }

  private addUnderstory(
    samples: TrackSample[],
    heightAt: (x: number, z: number) => number,
    random: () => number
  ): void {
    const count = Math.floor(samples.length / 5) * 4;
    const geometry = new THREE.DodecahedronGeometry(1, 1);
    const material = new THREE.MeshStandardMaterial({ color: 0x536d43, roughness: 1, flatShading: true });
    const bushes = new THREE.InstancedMesh(geometry, material, count);
    bushes.name = "FOREST_UNDERSTORY";
    bushes.castShadow = true;
    bushes.receiveShadow = false;
    const matrix = new THREE.Matrix4();
    const position = new THREE.Vector3();
    const scale = new THREE.Vector3();
    const quaternion = new THREE.Quaternion();

    let instance = 0;
    for (let index = 0; index < samples.length; index += 5) {
      const sample = samples[index];
      const side = new THREE.Vector3(-sample.tangent.z, 0, sample.tangent.x).normalize();
      for (const sign of [-1, 1]) {
        const distance = 15 + random() * 7;
        const along = (random() - 0.5) * 3;
        const x = sample.point.x + sample.tangent.x * along + side.x * sign * distance;
        const z = sample.point.z + sample.tangent.z * along + side.z * sign * distance;
        const y = heightAt(x, z);
        position.set(x, y + 0.45, z);
        quaternion.setFromAxisAngle(new THREE.Vector3(0, 1, 0), random() * Math.PI * 2);
        scale.set(0.65 + random() * 0.85, 0.45 + random() * 0.6, 0.65 + random() * 0.85);
        matrix.compose(position, quaternion, scale);
        bushes.setMatrixAt(instance, matrix);
        const color = new THREE.Color([0x3f5d37, 0x597544, 0x6c804b][Math.floor(random() * 3)]);
        bushes.setColorAt(instance, color);
        instance++;
      }
    }

    bushes.count = instance;
    bushes.instanceMatrix.needsUpdate = true;
    if (bushes.instanceColor) bushes.instanceColor.needsUpdate = true;
    bushes.computeBoundingSphere();
    this.group.add(bushes);
  }
}
