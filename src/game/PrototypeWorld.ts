import * as THREE from "three";
import { ChaseCamera } from "../graphics/CameraRig";
import { getTrack, type TrackDefinition } from "../tracks/TrackCatalog";
import { getVehicle, type VehicleDefinition } from "../vehicles/VehicleCatalog";
import type { InputManager } from "../input/InputManager";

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
  private readonly reusableMatrix = new THREE.Matrix4();
  private readonly reusableQuaternion = new THREE.Quaternion();
  private readonly reusableVector = new THREE.Vector3();
  private track: TrackDefinition = getTrack(0);
  private vehicle: VehicleDefinition = getVehicle(0);
  private position = new THREE.Vector3();
  private heading = 0;
  private speed = 0;
  private elapsedSeconds = 0;
  private running = false;
  private gear = 1;

  constructor() {
    this.scene.background = new THREE.Color(0x9aa9b0);
    this.scene.fog = new THREE.Fog(0x9aa9b0, 170, 620);
    this.configureLighting();
    this.createGround();
    this.scene.add(this.roadGroup, this.vehicleGroup);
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

  setTrack(index: number): void {
    this.track = getTrack(index);
    this.buildTrack();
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
    this.vehicleGroup.position.set(start.x, 0.1, start.z);
    this.vehicleGroup.rotation.set(0, this.heading, 0);
    for (const wheel of this.wheelMeshes) wheel.rotation.x = 0;
    this.cameraRig.camera.position.set(start.x - Math.sin(this.heading) * 10, 5.2, start.z - Math.cos(this.heading) * 10);
    this.cameraRig.camera.lookAt(start.x, 1, start.z);
  }

  fixedUpdate(stepSeconds: number, input: InputManager): void {
    if (!this.running) return;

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

    this.position.x += Math.sin(this.heading) * this.speed * stepSeconds;
    this.position.z += Math.cos(this.heading) * this.speed * stepSeconds;
    this.vehicleGroup.position.set(this.position.x, 0.1, this.position.z);
    this.vehicleGroup.rotation.y = this.heading;

    for (const wheel of this.wheelMeshes) wheel.rotation.x -= (this.speed / 0.34) * stepSeconds;
    this.elapsedSeconds += stepSeconds;
    this.gear = Math.min(6, Math.max(1, Math.ceil(this.speed / Math.max(8, this.vehicle.maxSpeed / 6))));
  }

  update(deltaSeconds: number): void {
    this.cameraRig.update(this.vehicleGroup.position, this.heading, deltaSeconds);
  }

  dispose(): void {
    this.disposeObject(this.scene);
  }

  private configureLighting(): void {
    const hemisphere = new THREE.HemisphereLight(0xdcecff, 0x35402f, 2.1);
    this.scene.add(hemisphere);

    const sun = new THREE.DirectionalLight(0xffedcf, 3.2);
    sun.position.set(-90, 150, 60);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    sun.shadow.camera.left = -230;
    sun.shadow.camera.right = 230;
    sun.shadow.camera.top = 230;
    sun.shadow.camera.bottom = -230;
    this.scene.add(sun);
  }

  private createGround(): void {
    const ground = new THREE.Mesh(
      new THREE.PlaneGeometry(1600, 1600),
      new THREE.MeshStandardMaterial({ color: 0x344438, roughness: 1 })
    );
    ground.rotation.x = -Math.PI / 2;
    ground.position.y = -0.7;
    ground.receiveShadow = true;
    this.scene.add(ground);
  }

  private createTrackCurve(): THREE.CatmullRomCurve3 {
    return new THREE.CatmullRomCurve3(
      this.track.points.map((point) => new THREE.Vector3(...point)),
      true,
      "catmullrom",
      0.25
    );
  }

  private buildTrack(): void {
    this.disposeObject(this.roadGroup);
    this.roadGroup.clear();

    const curve = this.createTrackCurve();
    const samples = 420;
    const vertices: number[] = [];
    const indices: number[] = [];

    for (let i = 0; i <= samples; i++) {
      const progress = i / samples;
      const point = curve.getPointAt(progress);
      const tangent = curve.getTangentAt(progress);
      const side = new THREE.Vector3(-tangent.z, 0, tangent.x).normalize();

      for (const sign of [-1, 1]) {
        const edge = point.clone().addScaledVector(side, sign * this.track.width * 0.5);
        vertices.push(edge.x, edge.y - 0.12, edge.z);
      }

      if (i < samples) {
        const first = i * 2;
        indices.push(first, first + 1, first + 2, first + 1, first + 3, first + 2);
      }
    }

    const roadGeometry = new THREE.BufferGeometry();
    roadGeometry.setAttribute("position", new THREE.Float32BufferAttribute(vertices, 3));
    roadGeometry.setIndex(indices);
    roadGeometry.computeVertexNormals();

    const road = new THREE.Mesh(
      roadGeometry,
      new THREE.MeshStandardMaterial({ color: 0x25282b, roughness: 0.94, side: THREE.DoubleSide })
    );
    road.receiveShadow = true;
    this.roadGroup.add(road);

    this.addTrackEdges(curve, samples);
    this.addCurbs(curve, samples);
  }

  private addTrackEdges(curve: THREE.CatmullRomCurve3, samples: number): void {
    for (const sideSign of [-1, 1]) {
      const points: THREE.Vector3[] = [];
      for (let i = 0; i <= samples; i++) {
        const point = curve.getPointAt(i / samples);
        const tangent = curve.getTangentAt(i / samples);
        const side = new THREE.Vector3(-tangent.z, 0, tangent.x).normalize();
        points.push(point.addScaledVector(side, sideSign * (this.track.width * 0.5 + 0.5)).add(new THREE.Vector3(0, 0.02, 0)));
      }

      const edge = new THREE.Mesh(
        new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points), samples, 0.11, 5, true),
        new THREE.MeshStandardMaterial({ color: 0xd5d4cb, roughness: 0.8 })
      );
      this.roadGroup.add(edge);
    }
  }

  private addCurbs(curve: THREE.CatmullRomCurve3, samples: number): void {
    const spacing = 3;
    const countPerSide = Math.ceil(samples / spacing) + 1;
    const geometry = new THREE.BoxGeometry(1.15, 0.12, 0.55);
    const material = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.86 });
    const curbs = new THREE.InstancedMesh(geometry, material, countPerSide * 2);
    const colorA = new THREE.Color(0xe9e5dc);
    const colorB = new THREE.Color(0xb12b2b);
    let instance = 0;

    for (let i = 0; i < samples; i += spacing) {
      const point = curve.getPointAt(i / samples);
      const tangent = curve.getTangentAt(i / samples);
      const side = new THREE.Vector3(-tangent.z, 0, tangent.x).normalize();
      const rotation = Math.atan2(tangent.x, tangent.z);
      this.reusableQuaternion.setFromAxisAngle(new THREE.Vector3(0, 1, 0), rotation);

      for (const sideSign of [-1, 1]) {
        const curbPosition = point.clone().addScaledVector(side, sideSign * (this.track.width * 0.5 + 1.4));
        curbPosition.y = point.y + 0.02;
        this.reusableMatrix.compose(curbPosition, this.reusableQuaternion, new THREE.Vector3(1, 1, 1));
        curbs.setMatrixAt(instance, this.reusableMatrix);
        curbs.setColorAt(instance, i % 2 === 0 ? colorA : colorB);
        instance++;
      }
    }

    curbs.count = instance;
    curbs.instanceMatrix.needsUpdate = true;
    if (curbs.instanceColor) curbs.instanceColor.needsUpdate = true;
    curbs.castShadow = true;
    curbs.receiveShadow = true;
    this.roadGroup.add(curbs);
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
    this.vehicleGroup.position.set(start.x, 0.1, start.z);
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
    });

    geometries.forEach((geometry) => geometry.dispose());
    textures.forEach((texture) => texture.dispose());
    materials.forEach((material) => material.dispose());
  }
}
