import * as THREE from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import type { TrackDefinition } from "../tracks/TrackCatalog";
import { createSurfaceMaterial } from "./ProceduralMaterials";


function makeWBeamGeometry(
  curve: THREE.CatmullRomCurve3,
  sideSign: number,
  railOffset: number,
  height: number,
  samples: number
): THREE.BufferGeometry {
  // Thin, closed corrugated section approximating a formed W-profile steel barrier.
  const profile: Array<[number, number]> = [
    [0, -0.16], [0.12, -0.10], [0.12, -0.04], [0, 0],
    [0.12, 0.04], [0.12, 0.10], [0, 0.16],
    [-0.045, 0.16], [0.075, 0.10], [0.075, 0.04],
    [-0.045, 0], [0.075, -0.04], [0.075, -0.10], [-0.045, -0.16]
  ];
  const profileCount = profile.length;
  const positions = new Float32Array((samples + 1) * profileCount * 3);
  const indices = new Uint32Array(samples * profileCount * 6);

  for (let sampleIndex = 0; sampleIndex <= samples; sampleIndex++) {
    const progress = sampleIndex / samples;
    const point = curve.getPointAt(progress);
    const tangent = curve.getTangentAt(progress).normalize();
    const normal = new THREE.Vector3(-tangent.z, 0, tangent.x).normalize();

    for (let profileIndex = 0; profileIndex < profileCount; profileIndex++) {
      const [lateral, vertical] = profile[profileIndex];
      const offset = railOffset + lateral;
      const vertex = (sampleIndex * profileCount + profileIndex) * 3;
      positions[vertex] = point.x + normal.x * sideSign * offset;
      positions[vertex + 1] = point.y + height + vertical;
      positions[vertex + 2] = point.z + normal.z * sideSign * offset;
    }

    if (sampleIndex < samples) {
      for (let profileIndex = 0; profileIndex < profileCount; profileIndex++) {
        const nextProfile = (profileIndex + 1) % profileCount;
        const a = sampleIndex * profileCount + profileIndex;
        const b = (sampleIndex + 1) * profileCount + profileIndex;
        const c = (sampleIndex + 1) * profileCount + nextProfile;
        const d = sampleIndex * profileCount + nextProfile;
        const offset = (sampleIndex * profileCount + profileIndex) * 6;
        indices.set([a, b, d, b, c, d], offset);
      }
    }
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(positions, 3));
  geometry.setIndex(new THREE.BufferAttribute(indices, 1));
  geometry.computeVertexNormals();
  return geometry;
}

export class TracksideSystem {
  readonly group = new THREE.Group();
  private readonly up = new THREE.Vector3(0, 1, 0);
  private readonly matrix = new THREE.Matrix4();
  private readonly quaternion = new THREE.Quaternion();

  constructor(track: TrackDefinition, curve: THREE.CatmullRomCurve3) {
    this.group.name = "APEX_TRACKSIDE";
    this.addShoulders(track, curve);
    this.addEdgeLines(track, curve);
    this.addCurbs(track, curve);
    this.addGuardrails(track, curve);
  }

  private addRibbon(
    curve: THREE.CatmullRomCurve3,
    sideSign: number,
    innerOffset: number,
    width: number,
    material: THREE.Material,
    name: string
  ): void {
    const samples = 1600;
    const positions: number[] = [];
    const uvs: number[] = [];
    const indices: number[] = [];
    const length = curve.getLength();

    for (let i = 0; i <= samples; i++) {
      const progress = i / samples;
      const point = curve.getPointAt(progress);
      const tangent = curve.getTangentAt(progress);
      const normal = new THREE.Vector3(-tangent.z, 0, tangent.x).normalize().multiplyScalar(sideSign);
      const inner = point.clone().addScaledVector(normal, innerOffset);
      const outer = point.clone().addScaledVector(normal, innerOffset + width);
      inner.y = point.y - 0.08;
      outer.y = point.y - 0.08;
      positions.push(inner.x, inner.y, inner.z, outer.x, outer.y, outer.z);
      uvs.push(progress * length / 4, 0, progress * length / 4, 1);

      if (i < samples) {
        const a = i * 2;
        indices.push(a, a + 2, a + 1, a + 1, a + 2, a + 3);
      }
    }

    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
    geometry.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
    geometry.setIndex(indices);
    geometry.computeVertexNormals();
    const mesh = new THREE.Mesh(geometry, material);
    mesh.name = name;
    mesh.receiveShadow = true;
    this.group.add(mesh);
  }

  private addShoulders(track: TrackDefinition, curve: THREE.CatmullRomCurve3): void {
    const left = createSurfaceMaterial("gravel");
    const right = left.clone();
    this.addRibbon(curve, 1, track.width * 0.5 + 0.35, 3.2, left, "GRAVEL_SHOULDER_LEFT");
    this.addRibbon(curve, -1, track.width * 0.5 + 0.35, 3.2, right, "GRAVEL_SHOULDER_RIGHT");
  }

  private addEdgeLines(track: TrackDefinition, curve: THREE.CatmullRomCurve3): void {
    const left = new THREE.MeshStandardMaterial({ color: 0xe4e3db, roughness: 0.72 });
    const right = left.clone();
    this.addRibbon(curve, 1, track.width * 0.5 - 0.18, 0.18, left, "WHITE_EDGE_LINE_LEFT");
    this.addRibbon(curve, -1, track.width * 0.5 - 0.18, 0.18, right, "WHITE_EDGE_LINE_RIGHT");
  }

  private addCurbs(track: TrackDefinition, curve: THREE.CatmullRomCurve3): void {
    const samples = 1600;
    const step = 2;
    const count = Math.ceil(samples / step) * 2;
    const geometry = new RoundedBoxGeometry(1.18, 0.17, 0.76, 3, 0.045);
    const material = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.82 });
    const curbs = new THREE.InstancedMesh(geometry, material, count);
    curbs.name = "RED_WHITE_CURBS_BEVELED_DETAIL";
    curbs.castShadow = true;
    curbs.receiveShadow = true;
    const white = new THREE.Color(0xe4e1d8);
    const red = new THREE.Color(0xa92e2b);
    let instance = 0;

    for (let i = 0; i < samples; i += step) {
      const progress = i / samples;
      const point = curve.getPointAt(progress);
      const tangent = curve.getTangentAt(progress);
      const normal = new THREE.Vector3(-tangent.z, 0, tangent.x).normalize();
      this.quaternion.setFromAxisAngle(this.up, Math.atan2(tangent.x, tangent.z));

      for (const sign of [-1, 1]) {
        const position = point.clone().addScaledVector(normal, sign * (track.width * 0.5 + 0.62));
        position.y = point.y + 0.018;
        this.matrix.compose(position, this.quaternion, new THREE.Vector3(1, 1, 1));
        curbs.setMatrixAt(instance, this.matrix);
        curbs.setColorAt(instance, Math.floor(progress * 56) % 2 === 0 ? white : red);
        instance++;
      }
    }

    curbs.count = instance;
    curbs.instanceMatrix.needsUpdate = true;
    if (curbs.instanceColor) curbs.instanceColor.needsUpdate = true;
    curbs.computeBoundingSphere();
    this.group.add(curbs);
  }

  private addGuardrails(track: TrackDefinition, curve: THREE.CatmullRomCurve3): void {
    const railMaterial = new THREE.MeshStandardMaterial({ color: 0x9ca5a7, roughness: 0.3, metalness: 0.78 });
    const postMaterial = new THREE.MeshStandardMaterial({ color: 0x788184, roughness: 0.4, metalness: 0.68 });
    const boltMaterial = new THREE.MeshStandardMaterial({ color: 0xd0d5d5, roughness: 0.26, metalness: 0.88 });
    const railOffset = track.width * 0.5 + 4.6;
    const railSamples = 1600;

    for (const sign of [-1, 1]) {
      for (const height of [0.78, 1.48]) {
        const rail = new THREE.Mesh(
          makeWBeamGeometry(curve, sign, railOffset, height, railSamples),
          railMaterial.clone()
        );
        rail.name = "CORRUGATED_W_PROFILE_ARMCO_GUARDRAIL";
        rail.castShadow = true;
        rail.receiveShadow = true;
        this.group.add(rail);
      }
    }

    const postStep = 8;
    const postCount = Math.ceil(railSamples / postStep) * 2;
    const posts = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.075, 0.095, 1.72, 14, 3), postMaterial, postCount);
    posts.name = "GUARDRAIL_POSTS";
    let index = 0;
    for (let i = 0; i < railSamples; i += postStep) {
      const point = curve.getPointAt(i / railSamples);
      const tangent = curve.getTangentAt(i / railSamples);
      const normal = new THREE.Vector3(-tangent.z, 0, tangent.x).normalize();
      for (const sign of [-1, 1]) {
        const position = point.clone().addScaledVector(normal, sign * railOffset);
        position.y += 0.49;
        this.matrix.compose(position, this.quaternion.identity(), new THREE.Vector3(1, 1, 1));
        posts.setMatrixAt(index++, this.matrix);
      }
    }
    posts.count = index;
    posts.instanceMatrix.needsUpdate = true;
    posts.computeBoundingSphere();
    posts.castShadow = true;
    this.group.add(posts);

    const boltStep = 12;
    const boltCount = Math.ceil(railSamples / boltStep) * 4;
    const bolts = new THREE.InstancedMesh(new THREE.SphereGeometry(0.047, 10, 8), boltMaterial, boltCount);
    bolts.name = "GUARDRAIL_BOLTS";
    index = 0;
    for (let i = 0; i < railSamples; i += boltStep) {
      const point = curve.getPointAt(i / railSamples);
      const tangent = curve.getTangentAt(i / railSamples);
      const normal = new THREE.Vector3(-tangent.z, 0, tangent.x).normalize();
      for (const sign of [-1, 1]) {
        for (const height of [0.78, 1.48]) {
          const position = point.clone().addScaledVector(normal, sign * (railOffset - 0.07));
          position.y += height;
          this.matrix.compose(position, this.quaternion.identity(), new THREE.Vector3(1, 1, 0.55));
          bolts.setMatrixAt(index++, this.matrix);
        }
      }
    }
    bolts.count = index;
    bolts.instanceMatrix.needsUpdate = true;
    bolts.computeBoundingSphere();
    this.group.add(bolts);
  }
}
