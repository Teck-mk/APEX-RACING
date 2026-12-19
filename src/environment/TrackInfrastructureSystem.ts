import * as THREE from "three";
import type { TrackDefinition } from "../tracks/TrackCatalog";

function createSignTexture(title: string, subtitle: string): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 768;
  canvas.height = 256;
  const context = canvas.getContext("2d");
  if (!context) throw new Error("Unable to create APEX track-sign canvas.");

  const gradient = context.createLinearGradient(0, 0, 768, 256);
  gradient.addColorStop(0, "#111820");
  gradient.addColorStop(1, "#303940");
  context.fillStyle = gradient;
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.strokeStyle = "#d9e0e3";
  context.lineWidth = 9;
  context.strokeRect(12, 12, 744, 232);

  context.fillStyle = "#e7ecee";
  context.font = "700 66px Arial, sans-serif";
  context.textAlign = "center";
  context.textBaseline = "middle";
  context.fillText(title, 384, 105);
  context.fillStyle = "#9eafb7";
  context.font = "600 30px Arial, sans-serif";
  context.fillText(subtitle, 384, 183);

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  texture.needsUpdate = true;
  return texture;
}

function addLabelFace(
  parent: THREE.Group,
  texture: THREE.Texture,
  width: number,
  height: number,
  position: THREE.Vector3,
  rotationY: number
): void {
  const material = new THREE.MeshBasicMaterial({
    map: texture,
    side: THREE.DoubleSide
  });
  const face = new THREE.Mesh(new THREE.PlaneGeometry(width, height), material);
  face.position.copy(position);
  face.rotation.y = rotationY;
  face.name = "APEX_SIGN_FACE";
  parent.add(face);
}

function addBrace(
  parent: THREE.Group,
  start: THREE.Vector3,
  end: THREE.Vector3,
  thickness: number,
  material: THREE.Material
): void {
  const direction = new THREE.Vector3().subVectors(end, start);
  const length = direction.length();
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(thickness, length, thickness), material);
  mesh.position.copy(start).add(end).multiplyScalar(0.5);
  mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), direction.normalize());
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  parent.add(mesh);
}

export class TrackInfrastructureSystem {
  readonly group = new THREE.Group();
  private readonly up = new THREE.Vector3(0, 1, 0);

  constructor(track: TrackDefinition, curve: THREE.CatmullRomCurve3) {
    this.group.name = "APEX_TRACK_INFRASTRUCTURE";
    this.addStartFinish(track, curve);
    this.addSectorBoards(track, curve);
  }

  private addStartFinish(track: TrackDefinition, curve: THREE.CatmullRomCurve3): void {
    const progress = 0.015;
    const point = curve.getPointAt(progress);
    const tangent = curve.getTangentAt(progress).normalize();
    const yaw = Math.atan2(tangent.x, tangent.z);
    const gantry = new THREE.Group();
    gantry.name = "APEX_START_FINISH_GANTRY";
    gantry.position.copy(point);
    gantry.rotation.y = yaw;

    const metal = new THREE.MeshStandardMaterial({
      color: 0x30383d,
      roughness: 0.42,
      metalness: 0.78
    });
    const darkMetal = new THREE.MeshStandardMaterial({
      color: 0x151b20,
      roughness: 0.5,
      metalness: 0.62
    });
    const footingMaterial = new THREE.MeshStandardMaterial({
      color: 0x737b7e,
      roughness: 0.85,
      metalness: 0.08
    });
    const span = track.width + 14.2;
    const postX = span * 0.5 - 0.35;
    const postHeight = 8.2;

    for (const sign of [-1, 1]) {
      const footing = new THREE.Mesh(new THREE.BoxGeometry(1.05, 0.28, 1.1), footingMaterial);
      footing.position.set(sign * postX, 0.14, 0);
      footing.castShadow = true;
      footing.receiveShadow = true;
      gantry.add(footing);

      const post = new THREE.Mesh(new THREE.BoxGeometry(0.42, postHeight, 0.54), metal);
      post.position.set(sign * postX, postHeight * 0.5 + 0.26, 0);
      post.castShadow = true;
      post.receiveShadow = true;
      gantry.add(post);

      const innerBrace = new THREE.Vector3(-sign * 0.35, 7.0, 0);
      const upperBrace = new THREE.Vector3(sign * (postX - 0.35), 8.0, 0);
      addBrace(gantry, innerBrace, upperBrace, 0.13, darkMetal);

      const baseBolt = new THREE.InstancedMesh(
        new THREE.CylinderGeometry(0.045, 0.045, 0.06, 10),
        new THREE.MeshStandardMaterial({ color: 0xc1c7c8, roughness: 0.28, metalness: 0.9 }),
        4
      );
      let boltIndex = 0;
      for (const bx of [-0.36, 0.36]) {
        for (const bz of [-0.36, 0.36]) {
          const boltMatrix = new THREE.Matrix4().compose(
            new THREE.Vector3(sign * postX + bx, 0.3, bz),
            new THREE.Quaternion().setFromAxisAngle(this.up, Math.PI / 2),
            new THREE.Vector3(1, 1, 1)
          );
          baseBolt.setMatrixAt(boltIndex++, boltMatrix);
        }
      }
      baseBolt.instanceMatrix.needsUpdate = true;
      baseBolt.computeBoundingSphere();
      gantry.add(baseBolt);
    }

    const crossBeam = new THREE.Mesh(new THREE.BoxGeometry(span, 0.5, 0.72), metal);
    crossBeam.position.set(0, 8.25, 0);
    crossBeam.castShadow = true;
    crossBeam.receiveShadow = true;
    gantry.add(crossBeam);

    const lowerBeam = new THREE.Mesh(new THREE.BoxGeometry(span * 0.92, 0.16, 0.42), darkMetal);
    lowerBeam.position.set(0, 7.12, 0);
    gantry.add(lowerBeam);

    const signWidth = span * 0.67;
    const signHeight = 1.28;
    const signBacking = new THREE.Mesh(
      new THREE.BoxGeometry(signWidth, signHeight, 0.2),
      darkMetal
    );
    signBacking.position.set(0, 7.68, 0);
    signBacking.castShadow = true;
    gantry.add(signBacking);

    const signTexture = createSignTexture("APEX RACING", "START  /  FINISH");
    addLabelFace(
      gantry,
      signTexture,
      signWidth * 0.94,
      signHeight * 0.82,
      new THREE.Vector3(0, 7.68, -0.106),
      Math.PI
    );
    addLabelFace(
      gantry,
      signTexture,
      signWidth * 0.94,
      signHeight * 0.82,
      new THREE.Vector3(0, 7.68, 0.106),
      0
    );

    const ledGeometry = new THREE.BoxGeometry(span / 24 - 0.045, 0.12, 0.11);
    const ledMaterial = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.36,
      metalness: 0.16,
      emissive: 0x3c1414,
      emissiveIntensity: 0.3
    });
    const leds = new THREE.InstancedMesh(ledGeometry, ledMaterial, 24);
    leds.name = "START_FINISH_SIGNAL_MODULES";
    for (let index = 0; index < 24; index++) {
      const matrix = new THREE.Matrix4().compose(
        new THREE.Vector3(-span * 0.5 + (index + 0.5) * (span / 24), 7.0, 0),
        new THREE.Quaternion(),
        new THREE.Vector3(1, 1, 1)
      );
      leds.setMatrixAt(index, matrix);
      leds.setColorAt(index, index % 2 === 0 ? new THREE.Color(0xb72d2d) : new THREE.Color(0xe4e7e8));
    }
    leds.instanceMatrix.needsUpdate = true;
    if (leds.instanceColor) leds.instanceColor.needsUpdate = true;
    leds.computeBoundingSphere();
    gantry.add(leds);

    const lineGeometry = new THREE.BoxGeometry(track.width / 24, 0.014, 0.2);
    const lineMaterial = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.82 });
    const finishLine = new THREE.InstancedMesh(lineGeometry, lineMaterial, 24);
    finishLine.name = "START_FINISH_CHECKER_LINE";
    for (let index = 0; index < 24; index++) {
      const matrix = new THREE.Matrix4().compose(
        new THREE.Vector3(-track.width * 0.5 + (index + 0.5) * (track.width / 24), -0.12 + 0.009, 0),
        new THREE.Quaternion(),
        new THREE.Vector3(1, 1, 1)
      );
      finishLine.setMatrixAt(index, matrix);
      finishLine.setColorAt(index, index % 2 === 0 ? new THREE.Color(0xe7e7e4) : new THREE.Color(0x17191b));
    }
    finishLine.instanceMatrix.needsUpdate = true;
    if (finishLine.instanceColor) finishLine.instanceColor.needsUpdate = true;
    finishLine.computeBoundingSphere();
    gantry.add(finishLine);

    this.group.add(gantry);
  }

  private addSectorBoards(track: TrackDefinition, curve: THREE.CatmullRomCurve3): void {
    const stations = [
      { progress: 0.27, sign: 1, title: "APEX  /  SECTOR 01" },
      { progress: 0.55, sign: -1, title: "APEX  /  SECTOR 02" },
      { progress: 0.81, sign: 1, title: "APEX  /  SECTOR 03" }
    ];

    for (const station of stations) {
      const point = curve.getPointAt(station.progress);
      const tangent = curve.getTangentAt(station.progress).normalize();
      const normal = new THREE.Vector3(-tangent.z, 0, tangent.x).normalize();
      const yaw = Math.atan2(tangent.x, tangent.z) + station.sign * Math.PI / 2;
      const board = new THREE.Group();
      board.name = "APEX_SECTOR_SIGN";
      board.position.copy(point).addScaledVector(normal, station.sign * (track.width * 0.5 + 5.85));
      board.rotation.y = yaw;

      const supportMaterial = new THREE.MeshStandardMaterial({
        color: 0x4b5559,
        roughness: 0.48,
        metalness: 0.72
      });
      const baseMaterial = new THREE.MeshStandardMaterial({
        color: 0x777e7f,
        roughness: 0.82,
        metalness: 0.18
      });
      const backingMaterial = new THREE.MeshStandardMaterial({
        color: 0x171e23,
        roughness: 0.52,
        metalness: 0.48
      });

      for (const x of [-0.92, 0.92]) {
        const base = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.12, 0.48), baseMaterial);
        base.position.set(x, 0.08, 0);
        board.add(base);

        const post = new THREE.Mesh(new THREE.BoxGeometry(0.12, 2.35, 0.14), supportMaterial);
        post.position.set(x, 1.22, 0);
        post.castShadow = true;
        board.add(post);
      }

      const panel = new THREE.Mesh(new THREE.BoxGeometry(2.35, 1.0, 0.18), backingMaterial);
      panel.position.set(0, 2.35, 0);
      panel.castShadow = true;
      board.add(panel);

      const texture = createSignTexture(station.title, "TRACK INFORMATION");
      addLabelFace(
        board,
        texture,
        2.17,
        0.88,
        new THREE.Vector3(0, 2.35, 0.096),
        0
      );

      this.group.add(board);
    }
  }
}
