import * as THREE from "three";

export class ChaseCamera {
  readonly camera: THREE.PerspectiveCamera;
  private readonly desiredPosition = new THREE.Vector3();
  private readonly lookTarget = new THREE.Vector3();

  constructor(aspect = 1) {
    this.camera = new THREE.PerspectiveCamera(54, aspect, 0.1, 1800);
    this.camera.position.set(0, 5.2, 10);
  }

  resize(width: number, height: number): void {
    this.camera.aspect = width / Math.max(1, height);
    this.camera.updateProjectionMatrix();
  }

  update(target: THREE.Vector3, heading: number, deltaSeconds: number): void {
    const behind = 10.5;
    this.desiredPosition.set(
      target.x - Math.sin(heading) * behind,
      target.y + 5.0,
      target.z - Math.cos(heading) * behind
    );
    const blend = 1 - Math.exp(-5.5 * Math.min(deltaSeconds, 0.1));
    this.camera.position.lerp(this.desiredPosition, blend);
    this.lookTarget.set(target.x, target.y + 0.9, target.z);
    this.camera.lookAt(this.lookTarget);
  }
}
