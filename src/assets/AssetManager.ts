import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";

export class AssetManager {
  private readonly gltfLoader = new GLTFLoader();
  private readonly modelPromises = new Map<string, Promise<THREE.Group>>();
  private disposed = false;

  loadModel(url: string): Promise<THREE.Group> {
    if (this.disposed) return Promise.reject(new Error("AssetManager has been disposed."));
    const cached = this.modelPromises.get(url);
    if (cached) return cached.then((model) => model.clone(true));

    const request = this.gltfLoader.loadAsync(url).then((gltf) => {
      if (this.disposed) {
        this.disposeObject(gltf.scene);
        throw new Error("AssetManager was disposed while an asset was loading.");
      }
      return gltf.scene;
    }).catch((error: unknown) => {
      this.modelPromises.delete(url);
      throw new Error("Failed to load 3D asset \"" + url + "\": " + (error instanceof Error ? error.message : String(error)));
    });

    this.modelPromises.set(url, request);
    return request.then((model) => model.clone(true));
  }

  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    for (const request of this.modelPromises.values()) {
      void request.then((model) => this.disposeObject(model)).catch(() => undefined);
    }
    this.modelPromises.clear();
  }

  private disposeObject(root: THREE.Object3D): void {
    root.traverse((object) => {
      const mesh = object as THREE.Mesh;
      if (!mesh.isMesh) return;
      mesh.geometry.dispose();
      const materials = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
      for (const material of materials) {
        for (const value of Object.values(material)) {
          if (value instanceof THREE.Texture) value.dispose();
        }
        material.dispose();
      }
    });
  }
}
