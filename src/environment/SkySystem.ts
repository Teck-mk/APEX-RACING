import * as THREE from "three";

function smoothstep(a: number, b: number, value: number): number {
  const t = THREE.MathUtils.clamp((value - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
}

export class SkySystem {
  readonly mesh: THREE.Mesh;

  constructor() {
    const geometry = new THREE.SphereGeometry(1450, 48, 32);
    const positions = geometry.getAttribute("position");
    const colors = new Float32Array(positions.count * 3);
    const zenith = new THREE.Color(0x315b83);
    const horizon = new THREE.Color(0xb9c9cc);
    const warmHorizon = new THREE.Color(0xd7c8ad);
    const color = new THREE.Color();

    for (let i = 0; i < positions.count; i++) {
      const direction = new THREE.Vector3().fromBufferAttribute(positions, i).normalize();
      const altitude = Math.max(0, direction.y);
      const blend = smoothstep(0, 0.92, altitude);
      color.copy(horizon).lerp(zenith, blend);
      if (altitude < 0.12) color.lerp(warmHorizon, (0.12 - altitude) * 0.45);
      colors[i * 3] = color.r;
      colors[i * 3 + 1] = color.g;
      colors[i * 3 + 2] = color.b;
    }

    geometry.setAttribute("color", new THREE.BufferAttribute(colors, 3));
    const material = new THREE.MeshBasicMaterial({
      vertexColors: true,
      side: THREE.BackSide,
      depthWrite: false,
      fog: false
    });
    this.mesh = new THREE.Mesh(geometry, material);
    this.mesh.name = "APEX_SKY_DOME";
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = -10;
  }
}
