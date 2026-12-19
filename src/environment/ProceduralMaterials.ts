import * as THREE from "three";

export type SurfaceKind = "grass" | "asphalt" | "gravel";

function fract(value: number): number {
  return value - Math.floor(value);
}

function tileWave(x: number, y: number, size: number): number {
  const px = (x / size) * Math.PI * 2;
  const py = (y / size) * Math.PI * 2;
  return (
    Math.sin(px * 5 + Math.sin(py * 3) * 0.8) * 0.42 +
    Math.cos(py * 7 - Math.sin(px * 2) * 0.65) * 0.31 +
    Math.sin((px + py) * 13) * 0.16 +
    Math.cos(px * 19 - py * 11) * 0.11
  );
}

function makeTexture(kind: SurfaceKind, heightMap: boolean, size = 256): THREE.DataTexture {
  const data = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const index = (y * size + x) * 4;
      const wave = tileWave(x, y, size);
      const grain = fract(Math.sin(x * 127.1 + y * 311.7) * 43758.5453) - 0.5;
      const fine = fract(Math.sin(x * 269.5 + y * 183.3) * 19341.937) - 0.5;
      const aggregate = Math.max(0, Math.sin((x * 0.73 + y * 0.31) + wave * 2.2)) * 0.18;
      const textureValue = THREE.MathUtils.clamp(0.5 + wave * 0.27 + grain * 0.16 + fine * 0.07 + aggregate, 0, 1);

      if (heightMap) {
        const h = Math.round(108 + textureValue * 112);
        data[index] = h;
        data[index + 1] = h;
        data[index + 2] = h;
      } else if (kind === "asphalt") {
        const value = Math.round(45 + textureValue * 38);
        data[index] = value;
        data[index + 1] = value + 1;
        data[index + 2] = value + 3;
      } else if (kind === "gravel") {
        data[index] = Math.round(80 + textureValue * 58);
        data[index + 1] = Math.round(79 + textureValue * 53);
        data[index + 2] = Math.round(68 + textureValue * 43);
      } else {
        data[index] = Math.round(57 + textureValue * 36);
        data[index + 1] = Math.round(82 + textureValue * 57);
        data[index + 2] = Math.round(42 + textureValue * 27);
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
  texture.anisotropy = 4;
  texture.colorSpace = heightMap ? THREE.NoColorSpace : THREE.SRGBColorSpace;
  texture.needsUpdate = true;
  return texture;
}

export function createSurfaceMaterial(kind: SurfaceKind): THREE.MeshStandardMaterial {
  const colorMap = makeTexture(kind, false);
  const heightMap = makeTexture(kind, true);
  const bumpScale = kind === "asphalt" ? 0.045 : kind === "gravel" ? 0.13 : 0.075;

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
