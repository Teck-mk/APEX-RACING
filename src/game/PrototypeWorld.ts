import * as THREE from "three";
import { ChaseCamera } from "../graphics/CameraRig";
import { getTrack, type TrackDefinition } from "../tracks/TrackCatalog";
import { getVehicle, type VehicleDefinition } from "../vehicles/VehicleCatalog";
import type { InputManager } from "../input/InputManager";
import type { QualityProfile } from "../core/Settings";
import { createSurfaceMaterial } from "../environment/ProceduralMaterials";
import { TrackEnvironment } from "../environment/TrackEnvironment";
import { SkySystem } from "../environment/SkySystem";
import { TrackBoundaryCollision } from "../physics/TrackBoundaryCollision";
import { TrackSurfaceDetailSystem } from "../environment/TrackSurfaceDetailSystem";

export interface VehicleReadout {
  speedKmh: number;
  gear: number;
  rpm: number;
  elapsedSeconds: number;
}

export class PrototypeWorld {
  readonly scene = new THREE.Scene();
  readonly cameraRig = new ChaseCamera();
  private readonly roadGroup = new THREE.Group();
  private readonly vehicleGroup = new THREE.Group();
  private readonly wheelMeshes: THREE.Mesh[] = [];
  private track: TrackDefinition = getTrack(0);
  private vehicle: VehicleDefinition = getVehicle(0);
  private position = new THREE.Vector3();
  private heading = 0;
  private readonly previousRenderPosition = new THREE.Vector3();
  private readonly currentRenderPosition = new THREE.Vector3();
  private previousRenderHeading = 0;
  private speed = 0;
  private elapsedSeconds = 0;
  private running = false;
  private gear = 1;
  private sunLight!: THREE.DirectionalLight;
  private environment: TrackEnvironment | null = null;
  private boundaryCollision = new TrackBoundaryCollision(this.track);
  private readonly sky = new SkySystem();

  constructor() {
    this.scene.background = new THREE.Color(0xb9c9cc);
    this.scene.fog = new THREE.Fog(0x9eaaa2, 300, 920);
    this.configureLighting();
    this.scene.add(this.sky.mesh, this.roadGroup, this.vehicleGroup);
    this.setTrack(0);
    this.setVehicle(0);
  }

  get readout(): VehicleReadout {
    const rpm = this.speed < 0.8 ? 900 : Math.min(8500, 1100 + this.speed * 95);
    return {
      speedKmh: this.speed * 3.6,
      gear: this.speed < 0.8 ? 0 : this.gear,
      rpm,
      elapsedSeconds: this.elapsedSeconds
    };
  }

  get currentTrack(): TrackDefinition {
    return this.track;
  }

  get currentVehicle(): VehicleDefinition {
    return this.vehicle;
  }

  setRunning(running: boolean): void {
    this.running = running;
  }

  setQuality(profile: QualityProfile): void {
    this.sunLight.castShadow = profile.shadows;
    this.sunLight.shadow.mapSize.set(profile.shadowMapSize, profile.shadowMapSize);
    this.sunLight.shadow.needsUpdate = true;
  }

  setTrack(index: number): void {
    this.track = getTrack(index);
    this.boundaryCollision = new TrackBoundaryCollision(this.track);
    this.buildTrack();
    this.rebuildEnvironment();
    this.reset();
  }

  setVehicle(index: number): void {
    this.vehicle = getVehicle(index);
    this.buildVehicle();
    this.reset();
  }

  reset(): void {
    const curve = this.createTrackCurve();
    const start = curve.getPointAt(0.015);
    const direction = curve.getTangentAt(0.015);
    this.position.copy(start);
    this.heading = Math.atan2(direction.x, direction.z);
    this.speed = 0;
    this.elapsedSeconds = 0;
    this.gear = 1;
    this.vehicleGroup.position.set(
      start.x,
      this.boundaryCollision.getRoadSurfaceHeight(start.x, start.z) - 0.08,
      start.z
    );
    this.vehicleGroup.rotation.set(0, this.heading, 0);
    this.currentRenderPosition.copy(this.vehicleGroup.position);
    this.previousRenderPosition.copy(this.currentRenderPosition);
    this.previousRenderHeading = this.heading;
    for (const wheel of this.wheelMeshes) wheel.rotation.x = 0;
    this.cameraRig.camera.position.set(start.x - Math.sin(this.heading) * 10, 5.2, start.z - Math.cos(this.heading) * 10);
    this.cameraRig.camera.lookAt(start.x, 1, start.z);
  }

  fixedUpdate(stepSeconds: number, input: InputManager): void {
    if (!this.running) return;

    this.previousRenderPosition.copy(this.currentRenderPosition);
    this.previousRenderHeading = this.heading;

    const throttle = input.isDown("KeyW") || input.isDown("ArrowUp");
    const brake = input.isDown("KeyS") || input.isDown("ArrowDown");
    const left = input.isDown("KeyA") || input.isDown("ArrowLeft");
    const right = input.isDown("KeyD") || input.isDown("ArrowRight");
    const handbrake = input.isDown("Space");

    const drag = 0.035 * this.speed + 0.0045 * this.speed * this.speed;
    const driveForce = throttle ? this.vehicle.acceleration : 0;
    const brakeForce = brake ? 17 : 0;
    const rollingResistance = this.speed > 0 ? 0.9 : 0;
    const netAcceleration = driveForce - brakeForce - drag - rollingResistance;

    this.speed = THREE.MathUtils.clamp(this.speed + netAcceleration * stepSeconds, 0, this.vehicle.maxSpeed);
    if (!throttle && this.speed < 0.08) this.speed = 0;

    const steeringInput = Number(left) - Number(right);
    const speedFactor = THREE.MathUtils.clamp(this.speed / 4.5, 0, 1);
    const steeringAngle = steeringInput * this.vehicle.steeringAngle * speedFactor;
    const yawRate = this.speed / Math.max(1.4, this.vehicle.wheelbase) * Math.tan(steeringAngle);
    this.heading += yawRate * stepSeconds * (handbrake ? 1.45 : 1);

    const proposedX = this.position.x + Math.sin(this.heading) * this.speed * stepSeconds;
    const proposedZ = this.position.z + Math.cos(this.heading) * this.speed * stepSeconds;
    const isBus = this.vehicle.id === "articulated-bus";
    const vehicleWidth = isBus ? 2.5 : 2.05;
    const vehicleLength = isBus ? 10.5 : this.vehicle.id === "ferrari-308-gts" ? 4.45 : 4.8;
    const boundary = this.boundaryCollision.resolveMotion(this.position.x, this.position.z, proposedX, proposedZ, vehicleWidth, vehicleLength, this.heading);

    this.position.x = boundary.x;
    this.position.z = boundary.z;
    if (boundary.collided) {
      // Stop at the last verified safe point; swept checks prevent tunnelling between frames.
      this.speed = 0;
    }

    // Keep the wheels supported by the actual sampled road height. The track is
    // not a physics rigid body in this prototype, so vertical support is resolved
    // explicitly to prevent the car from sinking through elevated or banked mesh.
    this.currentRenderPosition.set(
      this.position.x,
      this.boundaryCollision.getRoadSurfaceHeight(this.position.x, this.position.z) - 0.08,
      this.position.z
    );
    this.elapsedSeconds += stepSeconds;
    this.gear = Math.min(6, Math.max(1, Math.ceil(this.speed / Math.max(8, this.vehicle.maxSpeed / 6))));
  }

  update(deltaSeconds: number, interpolation: number): void {
    const alpha = THREE.MathUtils.clamp(interpolation, 0, 1);
    this.vehicleGroup.position.lerpVectors(this.previousRenderPosition, this.currentRenderPosition, alpha);

    const headingDelta = Math.atan2(
      Math.sin(this.heading - this.previousRenderHeading),
      Math.cos(this.heading - this.previousRenderHeading)
    );
    const renderHeading = this.previousRenderHeading + headingDelta * alpha;
    this.vehicleGroup.rotation.y = renderHeading;

    for (const wheel of this.wheelMeshes) {
      wheel.rotation.x -= (this.speed / 0.34) * deltaSeconds;
    }

    this.cameraRig.update(this.vehicleGroup.position, renderHeading, deltaSeconds);
  }

  dispose(): void {
    if (this.environment) {
      this.scene.remove(this.environment.group);
      this.environment.dispose();
      this.environment = null;
    }
    this.disposeObject(this.scene);
  }

  private configureLighting(): void {
    const hemisphere = new THREE.HemisphereLight(0xdcecff, 0x35402f, 1.75);
    this.scene.add(hemisphere);

    this.sunLight = new THREE.DirectionalLight(0xffedcf, 3.0);
    this.sunLight.position.set(-90, 150, 60);
    this.sunLight.castShadow = true;
    this.sunLight.shadow.mapSize.set(2048, 2048);
    this.sunLight.shadow.camera.left = -270;
    this.sunLight.shadow.camera.right = 270;
    this.sunLight.shadow.camera.top = 270;
    this.sunLight.shadow.camera.bottom = -270;
    this.sunLight.shadow.camera.near = 1;
    this.sunLight.shadow.camera.far = 520;
    this.sunLight.shadow.bias = -0.00018;
    this.sunLight.shadow.normalBias = 0.035;
    this.scene.add(this.sunLight);
  }

  private createTrackCurve(): THREE.CatmullRomCurve3 {
    return new THREE.CatmullRomCurve3(
      this.track.points.map((point) => new THREE.Vector3(...point)),
      true,
      "catmullrom",
      0.25
    );
  }

  private rebuildEnvironment(): void {
    if (this.environment) {
      this.scene.remove(this.environment.group);
      this.environment.dispose();
    }
    this.environment = new TrackEnvironment(this.track);
    this.scene.add(this.environment.group);
  }

  private buildTrack(): void {
    this.disposeObject(this.roadGroup);
    this.roadGroup.clear();

    const curve = this.createTrackCurve();
    const samples = 1600;
    const vertices: number[] = [];
    const uvs: number[] = [];
    const indices: number[] = [];
    const textureRepeat = curve.getLength() / 4.5;

    for (let i = 0; i <= samples; i++) {
      const progress = i / samples;
      const point = curve.getPointAt(progress);
      const tangent = curve.getTangentAt(progress);
      const side = new THREE.Vector3(-tangent.z, 0, tangent.x).normalize();

      for (const sign of [-1, 1]) {
        const edge = point.clone().addScaledVector(side, sign * this.track.width * 0.5);
        vertices.push(edge.x, edge.y - 0.12, edge.z);
        uvs.push(progress * textureRepeat, sign < 0 ? 0 : 1);
      }

      if (i < samples) {
        const first = i * 2;
        indices.push(first, first + 1, first + 2, first + 1, first + 3, first + 2);
      }
    }

    const roadGeometry = new THREE.BufferGeometry();
    roadGeometry.setAttribute("position", new THREE.Float32BufferAttribute(vertices, 3));
    roadGeometry.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
    roadGeometry.setIndex(indices);
    roadGeometry.computeVertexNormals();

    const road = new THREE.Mesh(roadGeometry, createSurfaceMaterial("asphalt"));
    road.name = "TRACK_ASPHALT_SURFACE";
    road.receiveShadow = true;
    road.castShadow = false;
    this.roadGroup.add(road);
    const surfaceDetails = new TrackSurfaceDetailSystem(this.track, curve);
    this.roadGroup.add(surfaceDetails.group);
  }

  private buildVehicle(): void {
    this.disposeObject(this.vehicleGroup);
    this.vehicleGroup.clear();
    this.wheelMeshes.length = 0;

    const bus = this.vehicle.id === "articulated-bus";
    const length = bus ? 10.5 : this.vehicle.id === "ferrari-308-gts" ? 4.45 : 4.8;
    const width = bus ? 2.5 : 2.05;
    const bodyHeight = bus ? 2.55 : 0.62;
    const bodyY = bus ? 1.65 : 0.92;
    const body = new THREE.Mesh(
      new THREE.BoxGeometry(width, bodyHeight, length),
      new THREE.MeshPhysicalMaterial({
        color: this.vehicle.paint,
        roughness: 0.25,
        metalness: 0.48,
        clearcoat: 0.7,
        clearcoatRoughness: 0.18
      })
    );
    body.position.y = bodyY;
    body.castShadow = true;
    body.receiveShadow = true;
    this.vehicleGroup.add(body);

    const cabinHeight = bus ? 1.2 : 0.62;
    const cabinWidth = bus ? 2.35 : 1.68;
    const cabinLength = bus ? 7.7 : 2.0;
    const cabin = new THREE.Mesh(
      new THREE.BoxGeometry(cabinWidth, cabinHeight, cabinLength),
      new THREE.MeshPhysicalMaterial({
        color: bus ? 0xdce2e5 : 0x202930,
        roughness: 0.19,
        metalness: 0.22,
        transparent: !bus,
        opacity: bus ? 1 : 0.72
      })
    );
    cabin.position.set(0, bus ? 3.0 : 1.5, bus ? -0.3 : -0.25);
    cabin.castShadow = true;
    this.vehicleGroup.add(cabin);

    const axleFront = bus ? -3.4 : -1.35;
    const axleRear = bus ? 3.7 : 1.35;
    const wheelRadius = bus ? 0.52 : 0.42;
    const wheelWidth = bus ? 0.34 : 0.28;

    for (const x of [-width * 0.5 - wheelWidth * 0.2, width * 0.5 + wheelWidth * 0.2]) {
      for (const z of [axleFront, axleRear]) {
        const wheel = new THREE.Mesh(
          new THREE.CylinderGeometry(wheelRadius, wheelRadius, wheelWidth, 24),
          new THREE.MeshStandardMaterial({ color: 0x111315, roughness: 0.86 })
        );
        wheel.rotation.z = Math.PI / 2;
        wheel.position.set(x, wheelRadius + 0.08, z);
        wheel.castShadow = true;
        this.vehicleGroup.add(wheel);
        this.wheelMeshes.push(wheel);

        const hub = new THREE.Mesh(
          new THREE.CylinderGeometry(wheelRadius * 0.42, wheelRadius * 0.42, wheelWidth * 1.04, 18),
          new THREE.MeshStandardMaterial({ color: 0x9ca5ad, roughness: 0.28, metalness: 0.82 })
        );
        hub.rotation.z = Math.PI / 2;
        hub.position.copy(wheel.position);
        this.vehicleGroup.add(hub);
      }
    }

    if (!bus) {
      const spoiler = new THREE.Mesh(
        new THREE.BoxGeometry(1.72, 0.09, 0.34),
        new THREE.MeshStandardMaterial({ color: 0x17191d, roughness: 0.3, metalness: 0.55 })
      );
      spoiler.position.set(0, 1.55, length * 0.43);
      this.vehicleGroup.add(spoiler);
    }

    const start = this.createTrackCurve().getPointAt(0.015);
    this.vehicleGroup.position.set(
      start.x,
      this.boundaryCollision.getRoadSurfaceHeight(start.x, start.z) - 0.08,
      start.z
    );
  }

  private disposeObject(root: THREE.Object3D): void {
    const geometries = new Set<THREE.BufferGeometry>();
    const materials = new Set<THREE.Material>();
    const textures = new Set<THREE.Texture>();

    root.traverse((object) => {
      const mesh = object as THREE.Mesh;
      if (!mesh.isMesh) return;
      geometries.add(mesh.geometry);
      const list = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
      for (const material of list) {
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
  }
}
