import * as THREE from "three";

export type SurfaceKind = "grass" | "asphalt" | "gravel";

function fract(value: number): number {
  return value - Math.floor(value);
}

function tileWave(x: number, y: number, size: number): number {
  const px = (x / size) * Math.PI * 2;
  const py = (y / size) * Math.PI * 2;
  return (
    Math.sin(px * 5 + Math.sin(py * 3) * 0.8) * 0.36 +
    Math.cos(py * 7 - Math.sin(px * 2) * 0.65) * 0.28 +
    Math.sin((px + py) * 13) * 0.18 +
    Math.cos(px * 19 - py * 11) * 0.1 +
    Math.sin(px * 31 + py * 23) * 0.08
  );
}

function makeTexture(kind: SurfaceKind, heightMap: boolean, size = 1024): THREE.DataTexture {
  const data = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const index = (y * size + x) * 4;
      const wave = tileWave(x, y, size);
      const px = (x / size) * Math.PI * 2;
      const py = (y / size) * Math.PI * 2;
      const grain = Math.sin(px * 127 + py * 311) * 0.5;
      const fine = Math.sin(px * 269 - py * 183) * 0.5;
      const micro = Math.sin(px * 503 + py * 397) * 0.5;
      const aggregate = Math.max(0, Math.sin(px * 23 + py * 11 + wave * 2.2)) * 0.18;
      const textureValue = THREE.MathUtils.clamp(
        0.5 + wave * 0.25 + grain * 0.13 + fine * 0.07 + micro * 0.035 + aggregate,
        0,
        1
      );

      if (heightMap) {
        const h = Math.round(92 + textureValue * 136);
        data[index] = h;
        data[index + 1] = h;
        data[index + 2] = h;
      } else if (kind === "asphalt") {
        const value = Math.round(38 + textureValue * 48);
        data[index] = value;
        data[index + 1] = value + 1;
        data[index + 2] = value + 3;
      } else if (kind === "gravel") {
        data[index] = Math.round(76 + textureValue * 64);
        data[index + 1] = Math.round(74 + textureValue * 60);
        data[index + 2] = Math.round(63 + textureValue * 49);
      } else {
        data[index] = Math.round(49 + textureValue * 47);
        data[index + 1] = Math.round(76 + textureValue * 66);
        data[index + 2] = Math.round(34 + textureValue * 36);
      }
      data[index + 3] = 255;
    }
  }

  const texture = new THREE.DataTexture(data, size, size, THREE.RGBAFormat, THREE.UnsignedByteType);
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.magFilter = THREE.LinearFilter;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.generateMipmaps = true;
  texture.anisotropy = 8;
  texture.colorSpace = heightMap ? THREE.NoColorSpace : THREE.SRGBColorSpace;
  texture.needsUpdate = true;
  return texture;
}

function makeBarkTexture(heightMap: boolean): THREE.DataTexture {
  const size = 512;
  const data = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const index = (y * size + x) * 4;
      const u = (x / size) * Math.PI * 2;
      const v = (y / size) * Math.PI * 2;
      const grooves = Math.sin(u * 37 + Math.sin(v * 5) * 1.8) * 0.5 +
        Math.sin(u * 81 - v * 3) * 0.22 +
        Math.sin(u * 151 + v * 9) * 0.1;
      const value = THREE.MathUtils.clamp(0.52 + grooves * 0.22, 0, 1);
      if (heightMap) {
        const h = Math.round(90 + value * 130);
        data[index] = h;
        data[index + 1] = h;
        data[index + 2] = h;
      } else {
        data[index] = Math.round(66 + value * 74);
        data[index + 1] = Math.round(43 + value * 53);
        data[index + 2] = Math.round(27 + value * 31);
      }
      data[index + 3] = 255;
    }
  }

  const texture = new THREE.DataTexture(data, size, size, THREE.RGBAFormat, THREE.UnsignedByteType);
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.magFilter = THREE.LinearFilter;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.generateMipmaps = true;
  texture.anisotropy = 8;
  texture.colorSpace = heightMap ? THREE.NoColorSpace : THREE.SRGBColorSpace;
  texture.needsUpdate = true;
  return texture;
}

export function createBarkMaterial(): THREE.MeshStandardMaterial {
  const map = makeBarkTexture(false);
  const relief = makeBarkTexture(true);
  return new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map,
    bumpMap: relief,
    bumpScale: 0.12,
    roughness: 1,
    metalness: 0
  });
}

export function createSurfaceMaterial(kind: SurfaceKind): THREE.MeshStandardMaterial {
  const colorMap = makeTexture(kind, false);
  const heightMap = makeTexture(kind, true);
  const bumpScale = kind === "asphalt" ? 0.055 : kind === "gravel" ? 0.15 : 0.09;

  return new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: colorMap,
    bumpMap: heightMap,
    bumpScale,
    roughnessMap: heightMap,
    roughness: kind === "asphalt" ? 0.94 : 1,
    metalness: 0,
    side: THREE.DoubleSide
  });
}

export function disposeMaterial(material: THREE.Material): void {
  for (const value of Object.values(material)) {
    if (value instanceof THREE.Texture) value.dispose();
  }
  material.dispose();
}
