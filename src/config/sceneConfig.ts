/**
 * Configuração centralizada do cenário (memorial.txt §29).
 * Todos os valores são ajustáveis; a seed garante reprodutibilidade (§3.2).
 */

export type QualityProfile = "low" | "medium" | "high" | "ultra";
export type WeatherKind = "clear" | "rain" | "fog";
export type SimulationSpeed = 0.25 | 0.5 | 1 | 2 | 4;

export interface SceneConfig {
  seed: number;
  quality: QualityProfile;

  simulation: {
    autoStart: boolean;
    speed: SimulationSpeed;
    craneEnabled: boolean;
    vehiclesEnabled: boolean;
    tugboatEnabled: boolean;
  };

  environment: {
    hour: number; // 0..24 (horário virtual)
    weather: WeatherKind;
    windSpeed: number; // 0..1 (afeta bandeiras, água, fumaça)
    waterAnimation: boolean;
    fogEnabled: boolean;
    dayNightAutoCycle: boolean;
    dayNightCycleSpeed: number; // horas virtuais por segundo real
  };

  ship: {
    length: number;
    beam: number;
    hullHeight: number;
    containerRows: number; // baías ao longo do compasso
    containerColumns: number; // fileiras transversais
    containerLevels: number;
    hullColor: number;
    deckColor: number;
  };

  yard: {
    containerCount: number;
    maxStackHeight: number;
    rows: number;
    columns: number;
  };

  vehicles: {
    trucks: number;
    reachStackers: number;
    forklifts: number;
  };

  rendering: {
    shadows: boolean;
    bloom: boolean;
    maxPixelRatio: number;
  };
}

export const sceneConfig: SceneConfig = {
  seed: 2026,

  quality: "medium",

  simulation: {
    autoStart: true,
    speed: 1,
    craneEnabled: true,
    vehiclesEnabled: true,
    tugboatEnabled: true
  },

  environment: {
    hour: 16.5,
    weather: "clear",
    windSpeed: 0.3,
    waterAnimation: true,
    fogEnabled: true,
    dayNightAutoCycle: false,
    dayNightCycleSpeed: 0.5
  },

  ship: {
    length: 160,
    beam: 25,
    hullHeight: 8,
    containerRows: 7,
    containerColumns: 5,
    containerLevels: 3,
    hullColor: 0x1c2a3a,
    deckColor: 0x3a4750
  },

  yard: {
    containerCount: 120,
    maxStackHeight: 4,
    rows: 6,
    columns: 20
  },

  vehicles: {
    trucks: 4,
    reachStackers: 1,
    forklifts: 1
  },

  rendering: {
    shadows: true,
    bloom: false,
    maxPixelRatio: 1.5
  }
};

/**
 * Ajustes por perfil gráfico (memorial.txt §21.2).
 * Ultra adiciona efeitos extras, mas nunca é obrigatório.
 */
export const qualityPresets: Record<
  QualityProfile,
  {
    pixelRatio: number;
    shadowMapSize: number;
    shadowsEnabled: boolean;
    bloomEnabled: boolean;
    waterSegments: number;
    particleScale: number;
    maxDynamicLights: number;
    antialias: boolean;
  }
> = {
  low: {
    pixelRatio: 0.75,
    shadowMapSize: 1024,
    shadowsEnabled: false,
    bloomEnabled: false,
    waterSegments: 48,
    particleScale: 0.4,
    maxDynamicLights: 2,
    antialias: false
  },
  medium: {
    pixelRatio: 1,
    shadowMapSize: 2048,
    shadowsEnabled: true,
    bloomEnabled: false,
    waterSegments: 96,
    particleScale: 0.7,
    maxDynamicLights: 4,
    antialias: true
  },
  high: {
    pixelRatio: 1.5,
    shadowMapSize: 2048,
    shadowsEnabled: true,
    bloomEnabled: true,
    waterSegments: 128,
    particleScale: 1,
    maxDynamicLights: 6,
    antialias: true
  },
  ultra: {
    pixelRatio: 2,
    shadowMapSize: 4096,
    shadowsEnabled: true,
    bloomEnabled: true,
    waterSegments: 160,
    particleScale: 1.4,
    maxDynamicLights: 8,
    antialias: true
  }
};

/** Paleta de contêineres equilibrada (memorial.txt §7.3). */
export const containerPalette: number[] = [
  0x2e5f8a, // azul industrial
  0x8a3b2e, // vermelho oxidado
  0x3e7a4e, // verde
  0xc46a28, // laranja
  0xc9a227, // amarelo
  0x6e7377, // cinza
  0xb9bcc0, // branco
  0x27505e, // azul-petróleo
  0x5e4634 // marrom metálico
];