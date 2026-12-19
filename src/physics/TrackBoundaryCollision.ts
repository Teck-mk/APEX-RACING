import * as THREE from "three";
import type { TrackDefinition } from "../tracks/TrackCatalog";

type BoundarySegment = {
  ax: number;
  az: number;
  abx: number;
  abz: number;
  lengthSquared: number;
  ay: number;
  aby: number;
  tangentX: number;
  tangentZ: number;
};

export interface BoundaryResolution {
  x: number;
  z: number;
  collided: boolean;
  side: -1 | 0 | 1;
}

export class TrackBoundaryCollision {
  private readonly segments: BoundarySegment[] = [];
  private readonly railOffset: number;

  constructor(track: TrackDefinition, sampleCount = 1600) {
    this.railOffset = track.width * 0.5 + 4.6;
    const curve = new THREE.CatmullRomCurve3(
      track.points.map((point) => new THREE.Vector3(...point)),
      true,
      "catmullrom",
      0.25
    );

    const points = Array.from({ length: sampleCount }, (_, index) => curve.getPointAt(index / sampleCount));
    for (let index = 0; index < sampleCount; index++) {
      const a = points[index];
      const b = points[(index + 1) % sampleCount];
      const abx = b.x - a.x;
      const aby = b.y - a.y;
      const abz = b.z - a.z;
      const lengthSquared = abx * abx + abz * abz;
      if (lengthSquared < 1e-8) continue;
      const inverseLength = 1 / Math.sqrt(lengthSquared);
      this.segments.push({
        ax: a.x,
        az: a.z,
        abx,
        aby,
        abz,
        ay: a.y,
        lengthSquared,
        tangentX: abx * inverseLength,
        tangentZ: abz * inverseLength
      });
    }
  }

  getRoadSurfaceHeight(x: number, z: number): number {
    let nearestDistanceSquared = Number.POSITIVE_INFINITY;
    let nearestSurfaceHeight = 0;

    for (const segment of this.segments) {
      const relativeX = x - segment.ax;
      const relativeZ = z - segment.az;
      const t = THREE.MathUtils.clamp(
        (relativeX * segment.abx + relativeZ * segment.abz) / segment.lengthSquared,
        0,
        1
      );
      const closestX = segment.ax + segment.abx * t;
      const closestZ = segment.az + segment.abz * t;
      const dx = x - closestX;
      const dz = z - closestZ;
      const distanceSquared = dx * dx + dz * dz;

      if (distanceSquared < nearestDistanceSquared) {
        nearestDistanceSquared = distanceSquared;
        nearestSurfaceHeight = segment.ay + segment.aby * t - 0.12;
      }
    }

    return nearestSurfaceHeight;
  }

  resolveMotion(
    startX: number,
    startZ: number,
    endX: number,
    endZ: number,
    vehicleWidth: number,
    vehicleLength: number,
    heading: number
  ): BoundaryResolution {
    const startResolution = this.resolve(startX, startZ, vehicleWidth, vehicleLength, heading);
    if (startResolution.collided) return startResolution;

    const distance = Math.hypot(endX - startX, endZ - startZ);
    // Never cap the number of sweep samples: long frame steps must not tunnel
    // through the trackside boundary between two collision checks.
    const steps = Math.max(1, Math.ceil(distance / 0.2));
    let safeX = startX;
    let safeZ = startZ;

    for (let step = 1; step <= steps; step++) {
      const t = step / steps;
      const candidateX = THREE.MathUtils.lerp(startX, endX, t);
      const candidateZ = THREE.MathUtils.lerp(startZ, endZ, t);
      const result = this.resolve(candidateX, candidateZ, vehicleWidth, vehicleLength, heading);
      if (result.collided) {
        return { x: safeX, z: safeZ, collided: true, side: result.side };
      }
      safeX = candidateX;
      safeZ = candidateZ;
    }

    return { x: safeX, z: safeZ, collided: false, side: 0 };
  }

  resolve(x: number, z: number, vehicleWidth: number, vehicleLength: number, heading: number): BoundaryResolution {
    let nearestDistanceSquared = Number.POSITIVE_INFINITY;
    let nearestX = 0;
    let nearestZ = 0;
    let nearestSideX = 0;
    let nearestSideZ = 0;

    for (const segment of this.segments) {
      const relativeX = x - segment.ax;
      const relativeZ = z - segment.az;
      const t = THREE.MathUtils.clamp(
        (relativeX * segment.abx + relativeZ * segment.abz) / segment.lengthSquared,
        0,
        1
      );
      const closestX = segment.ax + segment.abx * t;
      const closestZ = segment.az + segment.abz * t;
      const dx = x - closestX;
      const dz = z - closestZ;
      const distanceSquared = dx * dx + dz * dz;

      if (distanceSquared < nearestDistanceSquared) {
        nearestDistanceSquared = distanceSquared;
        nearestX = closestX;
        nearestZ = closestZ;
        nearestSideX = -segment.tangentZ;
        nearestSideZ = segment.tangentX;
      }
    }

    if (!Number.isFinite(nearestDistanceSquared)) return { x, z, collided: false, side: 0 };

    const offset = (x - nearestX) * nearestSideX + (z - nearestZ) * nearestSideZ;
    const side: -1 | 0 | 1 = offset < 0 ? -1 : offset > 0 ? 1 : 0;
    const rightX = Math.cos(heading);
    const rightZ = -Math.sin(heading);
    const forwardX = Math.sin(heading);
    const forwardZ = Math.cos(heading);
    const halfExtent =
      Math.abs(nearestSideX * rightX + nearestSideZ * rightZ) * vehicleWidth * 0.5 +
      Math.abs(nearestSideX * forwardX + nearestSideZ * forwardZ) * vehicleLength * 0.5;
    const allowedCenterOffset = Math.max(0, this.railOffset - halfExtent - 0.42);

    if (Math.abs(offset) <= allowedCenterOffset) return { x, z, collided: false, side: 0 };

    const correctedOffset = allowedCenterOffset * side;
    return {
      x: nearestX + nearestSideX * correctedOffset,
      z: nearestZ + nearestSideZ * correctedOffset,
      collided: true,
      side
    };
  }
}
