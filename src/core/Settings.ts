export type QualityLevel = "low" | "medium" | "high" | "auto";

export interface QualityProfile {
  pixelRatioLimit: number;
  antialias: boolean;
  shadows: boolean;
  shadowMapSize: number;
  toneMappingExposure: number;
}

const QUALITY_PROFILES: Record<Exclude<QualityLevel, "auto">, QualityProfile> = {
  low: { pixelRatioLimit: 0.85, antialias: false, shadows: false, shadowMapSize: 256, toneMappingExposure: 1.08 },
  medium: { pixelRatioLimit: 1, antialias: false, shadows: false, shadowMapSize: 256, toneMappingExposure: 1.1 },
  high: { pixelRatioLimit: 1.35, antialias: true, shadows: true, shadowMapSize: 1024, toneMappingExposure: 1.12 }
};

const STORAGE_KEY = "apex-racing.settings.v1";

function detectQuality(): Exclude<QualityLevel, "auto"> {
  const nav = navigator as Navigator & { deviceMemory?: number };
  const cores = nav.hardwareConcurrency ?? 4;
  const memory = nav.deviceMemory ?? 4;
  return cores >= 8 && memory >= 12 ? "high" : "medium";
}

function isQualityLevel(value: unknown): value is QualityLevel {
  return value === "low" || value === "medium" || value === "high" || value === "auto";
}

export class Settings {
  private quality: QualityLevel = "auto";

  constructor() {
    this.load();
  }

  get requestedQuality(): QualityLevel {
    return this.quality;
  }

  get activeQuality(): Exclude<QualityLevel, "auto"> {
    return this.quality === "auto" ? detectQuality() : this.quality;
  }

  get profile(): QualityProfile {
    return { ...QUALITY_PROFILES[this.activeQuality] };
  }

  setQuality(level: QualityLevel): void {
    this.quality = level;
    this.save();
  }

  cycleQuality(): QualityLevel {
    const order: QualityLevel[] = ["auto", "low", "medium", "high"];
    const next = order[(order.indexOf(this.quality) + 1) % order.length];
    this.setQuality(next);
    return next;
  }

  private load(): void {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return;
      const parsed: unknown = JSON.parse(raw);
      if (typeof parsed === "object" && parsed !== null && "quality" in parsed) {
        const value = (parsed as { quality?: unknown }).quality;
        if (isQualityLevel(value)) this.quality = value;
      }
    } catch {
      // Settings are optional; blocked storage must never prevent the game from booting.
    }
  }

  private save(): void {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify({ quality: this.quality }));
    } catch {
      // Private browsing or storage restrictions are non-fatal.
    }
  }
}
