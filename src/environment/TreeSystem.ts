import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import type { TrackSample } from "./TerrainSystem";
import { createBarkMaterial } from "./ProceduralMaterials";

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

function isClearOfRoad(x: number, z: number, samples: TrackSample[], minimumDistance: number): boolean {
  const minimumDistanceSquared = minimumDistance * minimumDistance;
  let nearestDistanceSquared = Number.POSITIVE_INFINITY;

  for (let i = 0; i < samples.length - 1; i++) {
    const a = samples[i].point;
    const b = samples[i + 1].point;
    const abX = b.x - a.x;
    const abZ = b.z - a.z;
    const lengthSquared = abX * abX + abZ * abZ;
    const t = lengthSquared > 1e-8
      ? THREE.MathUtils.clamp(((x - a.x) * abX + (z - a.z) * abZ) / lengthSquared, 0, 1)
      : 0;
    const closestX = a.x + abX * t;
    const closestZ = a.z + abZ * t;
    const dx = x - closestX;
    const dz = z - closestZ;
    const distanceSquared = dx * dx + dz * dz;

    if (distanceSquared < minimumDistanceSquared) return false;
    if (distanceSquared < nearestDistanceSquared) nearestDistanceSquared = distanceSquared;
  }

  return nearestDistanceSquared >= minimumDistanceSquared;
}

function makeBroadleafGeometry(segments: number): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  const lobes = [
    { x: 0, y: 0, z: 0, sx: 1.0, sy: 0.78, sz: 1.0 },
    { x: -0.62, y: -0.05, z: 0.12, sx: 0.66, sy: 0.7, sz: 0.74 },
    { x: 0.64, y: 0.02, z: -0.16, sx: 0.72, sy: 0.71, sz: 0.7 },
    { x: 0.08, y: 0.36, z: 0.52, sx: 0.69, sy: 0.65, sz: 0.7 },
    { x: -0.1, y: -0.2, z: -0.58, sx: 0.72, sy: 0.66, sz: 0.68 },
    { x: 0.43, y: -0.24, z: 0.5, sx: 0.56, sy: 0.58, sz: 0.57 }
  ];

  for (let lobeIndex = 0; lobeIndex < lobes.length; lobeIndex++) {
    const lobe = lobes[lobeIndex];
    const geometry = new THREE.SphereGeometry(1, segments, Math.max(10, Math.floor(segments * 0.66)));
    const positions = geometry.getAttribute("position");

    for (let vertex = 0; vertex < positions.count; vertex++) {
      const px = positions.getX(vertex);
      const py = positions.getY(vertex);
      const pz = positions.getZ(vertex);
      const ripple =
        1 +
        0.035 * Math.sin(px * 8.7 + lobeIndex * 1.7) * Math.cos(pz * 7.2 - py * 3.8) +
        0.018 * Math.sin((px + py + pz) * 17.0 + lobeIndex);
      positions.setXYZ(vertex, px * ripple, py * ripple, pz * ripple);
    }

    geometry.computeVertexNormals();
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
  if (!merged) throw new Error("Unable to create detailed broadleaf canopy geometry.");
  merged.computeVertexNormals();
  return merged;
}

function makeConiferGeometry(radialSegments: number): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  const tiers = [
    { radius: 1.0, height: 0.68, center: 0.27 },
    { radius: 0.86, height: 0.68, center: 0.46 },
    { radius: 0.7, height: 0.62, center: 0.65 },
    { radius: 0.52, height: 0.56, center: 0.82 },
    { radius: 0.34, height: 0.46, center: 0.96 }
  ];

  for (const tier of tiers) {
    const geometry = new THREE.ConeGeometry(tier.radius, tier.height, radialSegments, 5);
    geometry.translate(0, tier.center, 0);
    parts.push(geometry);
  }

  const merged = mergeGeometries(parts, false);
  parts.forEach((geometry) => geometry.dispose());
  if (!merged) throw new Error("Unable to create detailed conifer canopy geometry.");
  merged.computeVertexNormals();
  return merged;
}

function makeTrunkGeometry(): THREE.BufferGeometry {
  const geometry = new THREE.CylinderGeometry(0.15, 0.34, 1, 28, 16);
  const positions = geometry.getAttribute("position");

  for (let vertex = 0; vertex < positions.count; vertex++) {
    const x = positions.getX(vertex);
    const y = positions.getY(vertex);
    const z = positions.getZ(vertex);
    const angle = Math.atan2(z, x);
    const heightFactor = (y + 0.5);
    const barkRidge =
      1 +
      0.035 * Math.sin(angle * 9 + y * 5) +
      0.018 * Math.sin(angle * 17 - y * 13);
    const gentleBend = Math.sin(heightFactor * Math.PI) * 0.025;
    positions.setXYZ(vertex, x * barkRidge + gentleBend, y, z * barkRidge);
  }

  geometry.computeVertexNormals();
  return geometry;
}

function groupTreesIntoChunks(trees: TreeInstance[], chunkSize = 160): TreeInstance[][] {
  const chunks = new Map<string, TreeInstance[]>();
  for (const tree of trees) {
    const key = Math.floor(tree.x / chunkSize) + ":" + Math.floor(tree.z / chunkSize);
    const chunk = chunks.get(key) ?? [];
    chunk.push(tree);
    chunks.set(key, chunk);
  }
  return Array.from(chunks.values());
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
  const trunkTint = new THREE.Color(0.96, 0.91, 0.82);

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

function makeIndividualLeafGeometry(): THREE.BufferGeometry {
  const shape = new THREE.Shape();
  shape.moveTo(0, 0);
  shape.quadraticCurveTo(-0.09, 0.045, -0.13, 0.13);
  shape.lineTo(-0.17, 0.18);
  shape.lineTo(-0.135, 0.235);
  shape.quadraticCurveTo(-0.19, 0.31, -0.16, 0.39);
  shape.lineTo(-0.195, 0.445);
  shape.quadraticCurveTo(-0.13, 0.51, -0.105, 0.59);
  shape.lineTo(-0.075, 0.65);
  shape.quadraticCurveTo(-0.025, 0.69, 0, 0.76);
  shape.quadraticCurveTo(0.025, 0.69, 0.075, 0.65);
  shape.lineTo(0.105, 0.59);
  shape.quadraticCurveTo(0.13, 0.51, 0.195, 0.445);
  shape.lineTo(0.16, 0.39);
  shape.quadraticCurveTo(0.19, 0.31, 0.135, 0.235);
  shape.lineTo(0.17, 0.18);
  shape.lineTo(0.13, 0.13);
  shape.quadraticCurveTo(0.09, 0.045, 0, 0);

  const geometry = new THREE.ShapeGeometry(shape, 10);
  const position = geometry.getAttribute("position");
  for (let index = 0; index < position.count; index++) {
    const x = position.getX(index);
    const y = position.getY(index);
    // A subtle raised midrib gives each leaf a little volume instead of a flat card.
    const ridge = Math.max(0, 1 - Math.abs(x) / 0.2) * 0.018;
    position.setZ(index, ridge + Math.sin(y * 18) * 0.002);
  }
  geometry.computeVertexNormals();
  return geometry;
}

function addIndividualLeaves(group: THREE.Group, trees: TreeInstance[]): void {
  for (const chunk of groupTreesIntoChunks(trees, 160)) {
    addIndividualLeavesChunk(group, chunk);
  }
}

function addIndividualLeavesChunk(group: THREE.Group, trees: TreeInstance[]): void {
  if (trees.length === 0) return;

  const leavesPerTree = 56;
  const capacity = trees.length * leavesPerTree;
  const geometry = makeIndividualLeafGeometry();
  const leafMaterial = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.88,
    metalness: 0,
    side: THREE.DoubleSide
  });
  const leaves = new THREE.InstancedMesh(geometry, leafMaterial, capacity);
  leaves.name = "FOREST_INDIVIDUAL_LEAVES_NEAR";
  leaves.castShadow = false;
  leaves.receiveShadow = false;
  leaves.frustumCulled = true;

  // Fine central and lateral veins are instanced separately to retain visible leaf detail.
  const veinGeometry = new THREE.CylinderGeometry(0.0035, 0.007, 1, 5, 1);
  const veinMaterial = new THREE.MeshStandardMaterial({
    color: 0x334a2a,
    roughness: 1,
    side: THREE.DoubleSide
  });
  const veinsPerLeaf = 1;
  const veins = new THREE.InstancedMesh(veinGeometry, veinMaterial, capacity * veinsPerLeaf);
  veins.name = "FOREST_LEAF_VEINS_NEAR";
  veins.castShadow = false;
  veins.receiveShadow = false;

  const matrix = new THREE.Matrix4();
  const leafMatrix = new THREE.Matrix4();
  const basis = new THREE.Matrix4();
  const quaternion = new THREE.Quaternion();
  const localQuaternion = new THREE.Quaternion();
  const position = new THREE.Vector3();
  const scale = new THREE.Vector3();
  const veinPosition = new THREE.Vector3();
  const veinDirection = new THREE.Vector3();
  const veinScale = new THREE.Vector3(1, 1, 1);
  const up = new THREE.Vector3(0, 1, 0);
  const outward = new THREE.Vector3();
  const tipDirection = new THREE.Vector3();
  const right = new THREE.Vector3();
  const normal = new THREE.Vector3();
  const random = makeRandom(0x1eaF2026);
  let instance = 0;
  let veinInstance = 0;

  for (const tree of trees) {
    const crownCenterY = tree.groundY + tree.trunkHeight + tree.crownHeight * 0.12;

    for (let leaf = 0; leaf < leavesPerTree; leaf++) {
      const azimuth = random() * Math.PI * 2;
      const elevation = random() * 1.62 - 0.44;
      const horizontal = Math.sqrt(Math.max(0.12, 1 - elevation * elevation));
      const radiusX = tree.crownWidth * (0.72 + random() * 0.23);
      const radiusZ = tree.crownWidth * 0.88 * (0.72 + random() * 0.23);
      const verticalRadius = tree.crownHeight * (0.7 + random() * 0.25);

      position.set(
        tree.x + Math.cos(azimuth) * horizontal * radiusX,
        crownCenterY + elevation * verticalRadius,
        tree.z + Math.sin(azimuth) * horizontal * radiusZ
      );

      outward.set(
        Math.cos(azimuth) * horizontal / Math.max(0.1, radiusX),
        elevation / Math.max(0.1, verticalRadius),
        Math.sin(azimuth) * horizontal / Math.max(0.1, radiusZ)
      ).normalize();

      tipDirection.copy(outward).multiplyScalar(0.32 + random() * 0.2)
        .addScaledVector(up, 0.58 + random() * 0.22)
        .normalize();
      right.crossVectors(tipDirection, outward).normalize();
      if (right.lengthSq() < 1e-6) right.set(1, 0, 0);
      normal.crossVectors(right, tipDirection).normalize();
      basis.makeBasis(right, tipDirection, normal);
      quaternion.setFromRotationMatrix(basis);
      quaternion.multiply(new THREE.Quaternion().setFromAxisAngle(
        new THREE.Vector3(0, 1, 0),
        (random() - 0.5) * 0.5
      ));

      const leafScale = 0.62 + random() * 0.62;
      scale.set(leafScale, leafScale, leafScale);
      leafMatrix.compose(position, quaternion, scale);
      leaves.setMatrixAt(instance, leafMatrix);

      const tint = tree.color.clone().multiplyScalar(0.78 + random() * 0.38);
      leaves.setColorAt(instance, tint);

      const veinTint = tint.clone().multiplyScalar(0.52);
      const veinDefinitions = [
        { x: 0, y: 0.38, dx: 0, dy: 0.68, length: 0.68 }
      ];

      for (const vein of veinDefinitions) {
        const localStart = new THREE.Vector3(vein.x, vein.y, 0.024);
        const localDirection = new THREE.Vector3(vein.dx, vein.dy, 0).normalize();
        veinPosition.copy(localStart).applyQuaternion(quaternion).add(position);
        veinDirection.copy(localDirection).applyQuaternion(quaternion);
        localQuaternion.setFromUnitVectors(up, veinDirection);
        veinScale.set(1, vein.length * leafScale, 1);
        matrix.compose(veinPosition, localQuaternion, veinScale);
        veins.setMatrixAt(veinInstance, matrix);
        veins.setColorAt(veinInstance, veinTint);
        veinInstance++;
      }

      instance++;
    }
  }

  leaves.count = instance;
  leaves.instanceMatrix.needsUpdate = true;
  if (leaves.instanceColor) leaves.instanceColor.needsUpdate = true;
  leaves.computeBoundingSphere();
  veins.count = veinInstance;
  veins.instanceMatrix.needsUpdate = true;
  if (veins.instanceColor) veins.instanceColor.needsUpdate = true;
  veins.computeBoundingSphere();
  group.add(leaves, veins);
}

function addBranches(group: THREE.Group, trees: TreeInstance[]): void {
  for (const chunk of groupTreesIntoChunks(trees, 160)) {
    addBranchesChunk(group, chunk);
  }
}

function addBranchesChunk(group: THREE.Group, trees: TreeInstance[]): void {
  if (trees.length === 0) return;
  const branchesPerTree = 8;
  const geometry = new THREE.CylinderGeometry(0.045, 0.105, 1, 10, 3);
  const material = createBarkMaterial();
  const mesh = new THREE.InstancedMesh(geometry, material, trees.length * branchesPerTree);
  mesh.name = "FOREST_BRANCHES_NEAR";
  mesh.castShadow = false;
  mesh.receiveShadow = false;

  const matrix = new THREE.Matrix4();
  const quaternion = new THREE.Quaternion();
  const up = new THREE.Vector3(0, 1, 0);
  const position = new THREE.Vector3();
  const scale = new THREE.Vector3(1, 1, 1);
  let instance = 0;

  for (const tree of trees) {
    for (let branch = 0; branch < branchesPerTree; branch++) {
      const angle = tree.yaw + branch * (Math.PI * 2 / branchesPerTree) + 0.32;
      const branchTier = Math.floor(branch / 5);
      const startY = tree.groundY + tree.trunkHeight * (0.48 + branchTier * 0.16);
      const length = tree.crownWidth * (0.72 + (branch % 3) * 0.12);
      const direction = new THREE.Vector3(Math.cos(angle) * 0.78, 0.45 + (branch % 2) * 0.08, Math.sin(angle) * 0.78).normalize();
      const start = new THREE.Vector3(tree.x, startY, tree.z);
      const end = start.clone().addScaledVector(direction, length);
      position.copy(start).add(end).multiplyScalar(0.5);
      quaternion.setFromUnitVectors(up, direction);
      scale.y = length;
      matrix.compose(position, quaternion, scale);
      mesh.setMatrixAt(instance++, matrix);
    }
  }

  mesh.count = instance;
  mesh.instanceMatrix.needsUpdate = true;
  mesh.computeBoundingSphere();
  group.add(mesh);
}


function addRoots(
  group: THREE.Group,
  trees: TreeInstance[],
  heightAt: (x: number, z: number) => number
): void {
  for (const chunk of groupTreesIntoChunks(trees, 160)) {
    addRootsChunk(group, chunk, heightAt);
  }
}

function addRootsChunk(
  group: THREE.Group,
  trees: TreeInstance[],
  heightAt: (x: number, z: number) => number
): void {
  if (trees.length === 0) return;
  const rootsPerTree = 4;
  const geometry = new THREE.CylinderGeometry(0.035, 0.12, 1, 10, 3);
  const material = createBarkMaterial();
  const roots = new THREE.InstancedMesh(geometry, material, trees.length * rootsPerTree);
  roots.name = "FOREST_EXPOSED_ROOTS_NEAR";
  roots.castShadow = false;
  roots.receiveShadow = false;

  const matrix = new THREE.Matrix4();
  const quaternion = new THREE.Quaternion();
  const up = new THREE.Vector3(0, 1, 0);
  const start = new THREE.Vector3();
  const end = new THREE.Vector3();
  const center = new THREE.Vector3();
  const direction = new THREE.Vector3();
  const scale = new THREE.Vector3(1, 1, 1);
  let instance = 0;

  for (const tree of trees) {
    for (let root = 0; root < rootsPerTree; root++) {
      const angle = tree.yaw + (root / rootsPerTree) * Math.PI * 2 + 0.18;
      const length = 1.1 + ((root * 7) % 4) * 0.28;
      start.set(tree.x, tree.groundY + 0.06, tree.z);
      end.set(
        tree.x + Math.cos(angle) * length,
        heightAt(tree.x + Math.cos(angle) * length, tree.z + Math.sin(angle) * length) + 0.035,
        tree.z + Math.sin(angle) * length
      );
      direction.subVectors(end, start);
      const segmentLength = direction.length();
      if (segmentLength < 0.2) continue;
      center.addVectors(start, end).multiplyScalar(0.5);
      quaternion.setFromUnitVectors(up, direction.normalize());
      scale.set(0.72 + (root % 2) * 0.25, segmentLength, 0.72 + (root % 2) * 0.25);
      matrix.compose(center, quaternion, scale);
      roots.setMatrixAt(instance++, matrix);
    }
  }

  roots.count = instance;
  roots.instanceMatrix.needsUpdate = true;
  roots.computeBoundingSphere();
  group.add(roots);
}

export class TreeSystem {
  readonly group = new THREE.Group();

  constructor(
    samples: TrackSample[],
    trackWidth: number,
    heightAt: (x: number, z: number) => number
  ) {
    this.group.name = "APEX_FOREST";
    this.build(samples, trackWidth, heightAt);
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
      entries.forEach((material) => {
        materials.add(material);
        for (const value of Object.values(material)) {
          if (value instanceof THREE.Texture) textures.add(value);
        }
      });
      if (mesh instanceof THREE.InstancedMesh) mesh.dispose();
    });
    geometries.forEach((geometry) => geometry.dispose());
    textures.forEach((texture) => texture.dispose());
    materials.forEach((material) => material.dispose());
    this.group.clear();
  }

  private build(
    samples: TrackSample[],
    trackWidth: number,
    heightAt: (x: number, z: number) => number
  ): void {
    const random = makeRandom(0x41504558);
    const rows = [24, 38, 54, 72, 94, 120, 151, 185, 220];
    const roadClearance = trackWidth * 0.5 + 7.5;
    const broadleafNear: TreeInstance[] = [];
    const broadleafFar: TreeInstance[] = [];
    const coniferNear: TreeInstance[] = [];
    const coniferFar: TreeInstance[] = [];
    const trunksNear: TreeInstance[] = [];
    const trunksFar: TreeInstance[] = [];

    for (let index = 0; index < samples.length; index += 7) {
      const sample = samples[index];
      const side = new THREE.Vector3(-sample.tangent.z, 0, sample.tangent.x).normalize();

      for (const sign of [-1, 1]) {
        for (const rowDistance of rows) {
          const along = (random() - 0.5) * 4.4;
          const across = (random() - 0.5) * 5.2;
          const offset = rowDistance + across;
          const x = sample.point.x + sample.tangent.x * along + side.x * sign * offset;
          const z = sample.point.z + sample.tangent.z * along + side.z * sign * offset;

          // Reject any candidate that is too close to any part of the full closed circuit.
          // This also handles hairpins and nearby/self-crossing sections.
          if (!isClearOfRoad(x, z, samples, roadClearance)) continue;

          const groundY = heightAt(x, z);
          const distance = offset;
          const trunkHeight = 7.0 + random() * 8.2;
          const crownWidth = 2.45 + random() * 1.55;
          const crownHeight = 2.6 + random() * 1.75;
          const yaw = random() * Math.PI * 2;
          const isBroadleaf = random() > 0.43;
          const palette = isBroadleaf
            ? [0x526d45, 0x5d7949, 0x6c824c, 0x486541, 0x768956]
            : [0x294a3a, 0x345744, 0x3d624b, 0x254334, 0x456b50];
          const color = new THREE.Color(palette[Math.floor(random() * palette.length)]);
          color.multiplyScalar(0.88 + random() * 0.2);
          const tree: TreeInstance = { x, z, groundY, yaw, trunkHeight, crownWidth, crownHeight, color, distance };

          if (distance < 60) {
            trunksNear.push(tree);
            (isBroadleaf ? broadleafNear : coniferNear).push(tree);
          } else {
            trunksFar.push(tree);
            (isBroadleaf ? broadleafFar : coniferFar).push(tree);
          }
        }
      }
    }

    const barkMaterial = createBarkMaterial();
    const broadleafMaterialNear = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.92 });
    const broadleafMaterialFar = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 1 });
    const coniferMaterialNear = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.96 });
    const coniferMaterialFar = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 1 });

    const trunkGeometry = makeTrunkGeometry();
    const broadleafNearGeometry = makeBroadleafGeometry(24);
    const broadleafFarGeometry = makeBroadleafGeometry(14);
    const coniferNearGeometry = makeConiferGeometry(28);
    const coniferFarGeometry = makeConiferGeometry(18);

    for (const chunk of groupTreesIntoChunks(trunksNear)) addTreeInstances(this.group, trunkGeometry, barkMaterial, chunk, "trunk", false);
    for (const chunk of groupTreesIntoChunks(trunksFar)) addTreeInstances(this.group, trunkGeometry, barkMaterial, chunk, "trunk", false);
    for (const chunk of groupTreesIntoChunks(broadleafNear)) addTreeInstances(this.group, broadleafNearGeometry, broadleafMaterialNear, chunk, "broadleaf", false);
    for (const chunk of groupTreesIntoChunks(broadleafFar)) addTreeInstances(this.group, broadleafFarGeometry, broadleafMaterialFar, chunk, "broadleaf", false);
    for (const chunk of groupTreesIntoChunks(coniferNear)) addTreeInstances(this.group, coniferNearGeometry, coniferMaterialNear, chunk, "conifer", false);
    for (const chunk of groupTreesIntoChunks(coniferFar)) addTreeInstances(this.group, coniferFarGeometry, coniferMaterialFar, chunk, "conifer", false);
    addBranches(this.group, trunksNear);
    addRoots(this.group, trunksNear, heightAt);
    addIndividualLeaves(this.group, broadleafNear);
    this.addUnderstory(samples, trackWidth, heightAt, random);
  }

  private addUnderstory(
    samples: TrackSample[],
    trackWidth: number,
    heightAt: (x: number, z: number) => number,
    random: () => number
  ): void {
    const geometry = new THREE.SphereGeometry(1, 16, 12);
    const material = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 1 });
    const bushes = new THREE.InstancedMesh(geometry, material, Math.ceil(samples.length / 5) * 2);
    bushes.name = "FOREST_UNDERSTORY";
    bushes.castShadow = false;
    bushes.receiveShadow = false;
    const matrix = new THREE.Matrix4();
    const position = new THREE.Vector3();
    const scale = new THREE.Vector3();
    const quaternion = new THREE.Quaternion();
    const minimumClearance = trackWidth * 0.5 + 2.0;
    let instance = 0;

    for (let index = 0; index < samples.length; index += 5) {
      const sample = samples[index];
      const side = new THREE.Vector3(-sample.tangent.z, 0, sample.tangent.x).normalize();
      for (const sign of [-1, 1]) {
        const distance = 15 + random() * 7;
        const along = (random() - 0.5) * 3;
        const x = sample.point.x + sample.tangent.x * along + side.x * sign * distance;
        const z = sample.point.z + sample.tangent.z * along + side.z * sign * distance;
        if (!isClearOfRoad(x, z, samples, minimumClearance)) continue;

        const y = heightAt(x, z);
        position.set(x, y + 0.42, z);
        quaternion.setFromAxisAngle(new THREE.Vector3(0, 1, 0), random() * Math.PI * 2);
        scale.set(0.75 + random() * 0.9, 0.42 + random() * 0.48, 0.72 + random() * 0.9);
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
