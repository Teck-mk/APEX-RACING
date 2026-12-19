import * as THREE from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import type { TrackDefinition } from "../tracks/TrackCatalog";

function makeRandom(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

export class TrackSurfaceDetailSystem {
  readonly group = new THREE.Group();

  constructor(track: TrackDefinition, curve: THREE.CatmullRomCurve3) {
    this.group.name = "APEX_TRACK_SURFACE_DETAILS";
    this.addRubberTrails(curve);
    this.addRepairPatches(track, curve);
  }

  private addRubberTrails(curve: THREE.CatmullRomCurve3): void {
    const samples = 1600;
    const material = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      vertexColors: true,
      roughness: 1,
      metalness: 0,
      transparent: true,
      opacity: 0.42,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      side: THREE.DoubleSide
    });

    for (const wheelSide of [-1, 1]) {
      const positions = new Float32Array((samples + 1) * 6);
      const colors = new Float32Array((samples + 1) * 6);
      const uvs = new Float32Array((samples + 1) * 4);
      const indices = new Uint32Array(samples * 6);

      for (let index = 0; index <= samples; index++) {
        const progress = index / samples;
        const point = curve.getPointAt(progress);
        const tangent = curve.getTangentAt(progress).normalize();
        const normal = new THREE.Vector3(-tangent.z, 0, tangent.x).normalize();
        const before = curve.getTangentAt((progress + 0.9975) % 1).normalize();
        const after = curve.getTangentAt((progress + 0.0025) % 1).normalize();
        const curvature = 1 - THREE.MathUtils.clamp(before.dot(after), -1, 1);
        const laneShift = 0.13 * Math.sin(progress * Math.PI * 4) + 0.045 * Math.sin(progress * Math.PI * 18);
        const centerOffset = wheelSide * 0.72 + laneShift;
        const halfWidth = 0.095 + Math.min(0.045, curvature * 0.09);
        const inner = point.clone().addScaledVector(normal, centerOffset - halfWidth);
        const outer = point.clone().addScaledVector(normal, centerOffset + halfWidth);
        const baseY = point.y - 0.12 + 0.001;
        const vertex = index * 2;

        positions.set([inner.x, baseY, inner.z, outer.x, baseY, outer.z], vertex * 3);
        const wear = 0.34 + 0.12 * Math.sin(progress * Math.PI * 52 + wheelSide) +
          Math.min(0.18, curvature * 0.7);
        const shade = THREE.MathUtils.clamp(wear, 0.2, 0.62);
        colors.set([shade, shade, shade, shade, shade, shade], vertex * 3);
        uvs.set([progress * curve.getLength() / 3, 0, progress * curve.getLength() / 3, 1], vertex * 2);

        if (index < samples) {
          const a = index * 2;
          const offset = index * 6;
          indices.set([a, a + 2, a + 1, a + 1, a + 2, a + 3], offset);
        }
      }

      const geometry = new THREE.BufferGeometry();
      geometry.setAttribute("position", new THREE.BufferAttribute(positions, 3));
      geometry.setAttribute("color", new THREE.BufferAttribute(colors, 3));
      geometry.setAttribute("uv", new THREE.BufferAttribute(uvs, 2));
      geometry.setIndex(new THREE.BufferAttribute(indices, 1));
      geometry.computeVertexNormals();

      const trail = new THREE.Mesh(geometry, material.clone());
      trail.name = wheelSide < 0 ? "RUBBER_TRAIL_LEFT" : "RUBBER_TRAIL_RIGHT";
      trail.renderOrder = 2;
      trail.receiveShadow = false;
      this.group.add(trail);
    }

    material.dispose();
  }

  private addRepairPatches(track: TrackDefinition, curve: THREE.CatmullRomCurve3): void {
    const random = makeRandom(0x50415443);
    const count = Math.max(12, Math.floor(curve.getLength() / 26));
    const geometry = new RoundedBoxGeometry(1.12, 0.002, 2.4, 2, 0.001);
    const material = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.97,
      metalness: 0
    });
    const patches = new THREE.InstancedMesh(geometry, material, count);
    patches.name = "ASPHALT_REPAIR_PATCHES";
    patches.receiveShadow = true;
    patches.castShadow = false;

    const matrix = new THREE.Matrix4();
    const position = new THREE.Vector3();
    const quaternion = new THREE.Quaternion();
    const scale = new THREE.Vector3();
    const up = new THREE.Vector3(0, 1, 0);
    const palette = [0x45484a, 0x505254, 0x3e4143, 0x585a5b].map((color) => new THREE.Color(color));

    for (let index = 0; index < count; index++) {
      const progress = (index + 0.25 + random() * 0.5) / count;
      const point = curve.getPointAt(progress);
      const tangent = curve.getTangentAt(progress).normalize();
      const normal = new THREE.Vector3(-tangent.z, 0, tangent.x).normalize();
      const lateral = (random() - 0.5) * track.width * 0.38;
      position.copy(point).addScaledVector(normal, lateral);
      position.y = point.y - 0.12 + 0.001;
      quaternion.setFromAxisAngle(up, Math.atan2(tangent.x, tangent.z));
      scale.set(0.72 + random() * 0.72, 1, 0.72 + random() * 0.7);
      matrix.compose(position, quaternion, scale);
      patches.setMatrixAt(index, matrix);
      patches.setColorAt(index, palette[Math.floor(random() * palette.length)]);
    }

    patches.instanceMatrix.needsUpdate = true;
    if (patches.instanceColor) patches.instanceColor.needsUpdate = true;
    patches.computeBoundingSphere();
    patches.renderOrder = 1;
    this.group.add(patches);
  }
}
