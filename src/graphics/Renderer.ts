import * as THREE from "three";
import type { QualityProfile } from "../core/Settings";

export type ResizeCallback = (width: number, height: number) => void;

export class GameRenderer {
  readonly renderer: THREE.WebGLRenderer;
  private resizeObserver: ResizeObserver | null = null;
  private disposed = false;

  constructor(
    private readonly container: HTMLElement,
    private profile: QualityProfile,
    private readonly onContextLost: () => void,
    private readonly onResize: ResizeCallback = () => undefined
  ) {
    this.renderer = new THREE.WebGLRenderer({
      antialias: profile.antialias,
      alpha: false,
      powerPreference: "high-performance"
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = profile.toneMappingExposure;
    this.renderer.shadowMap.enabled = profile.shadows;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, profile.pixelRatioLimit));
    this.renderer.domElement.className = "apex-game-canvas";
    this.renderer.domElement.setAttribute("aria-label", "APEX RACING 3D game view");
    this.renderer.domElement.addEventListener("webglcontextlost", this.handleContextLost, false);
    this.container.prepend(this.renderer.domElement);
    this.resizeObserver = new ResizeObserver(this.resize);
    this.resizeObserver.observe(this.container);
    this.resize();
  }

  setQuality(profile: QualityProfile): void {
    this.profile = profile;
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, profile.pixelRatioLimit));
    this.renderer.shadowMap.enabled = profile.shadows;
    this.renderer.toneMappingExposure = profile.toneMappingExposure;
    this.resize();
  }

  render(scene: THREE.Scene, camera: THREE.Camera): void {
    if (!this.disposed) this.renderer.render(scene, camera);
  }

  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.resizeObserver?.disconnect();
    this.resizeObserver = null;
    this.renderer.domElement.removeEventListener("webglcontextlost", this.handleContextLost);
    this.renderer.dispose();
    this.renderer.domElement.remove();
  }

  private readonly resize = (): void => {
    if (this.disposed) return;
    const width = Math.max(1, Math.floor(this.container.clientWidth));
    const height = Math.max(1, Math.floor(this.container.clientHeight));
    this.renderer.setSize(width, height, false);
    this.onResize(width, height);
  };

  private readonly handleContextLost = (event: Event): void => {
    event.preventDefault();
    this.onContextLost();
  };
}
