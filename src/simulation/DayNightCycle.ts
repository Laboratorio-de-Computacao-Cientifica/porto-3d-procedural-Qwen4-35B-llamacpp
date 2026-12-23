/**
 * Ciclo dia/noite puro (§12.6): converte horário virtual (0..24) em
 * posição do sol, cores de céu, intensidades e estado das luminárias.
 * Sem Three.js — testável em NODE. A cena consume estes números.
 */

export interface SkyState {
  /** Direção normalizada do sol (y < 0 = abaixo do horizonte). */
  sunDirection: [number, number, number];
  /** Altura angular do sol (-1..1). */
  sunHeight: number;
  /** Cor da luz solar (RGB 0..1). */
  sunColor: [number, number, number];
  /** Intensidade solar (multiplicador de DirectionalLight). */
  sunIntensity: number;
  /** Cor do topo do céu e do horizonte (RGB 0..1). */
  skyTop: [number, number, number];
  skyHorizon: [number, number, number];
  /** Intensidade da luz ambiente/hemisférica. */
  ambientIntensity: number;
  /** Exposição do tone mapping sugerida. */
  exposure: number;
  /** true quando as luminárias industriais devem acender. */
  lightsOn: boolean;
  /** true durante o pôr do sol / nascer do sol (contraste cinematográfico). */
  goldenHour: boolean;
  /** Nome do período para a UI. */
  period: "night" | "dawn" | "day" | "golden" | "dusk";
}

const clamp01 = (v: number): number => Math.min(1, Math.max(0, v));

/** Interpolação linear de triples RGB. */
function lerp3(a: [number, number, number], b: [number, number, number], t: number): [number, number, number] {
  return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
}

// Paletas por faixa de altura solar.
const NIGHT_SKY_TOP: [number, number, number] = [0.016, 0.031, 0.07];
const NIGHT_SKY_HORIZON: [number, number, number] = [0.05, 0.08, 0.14];
const DAY_SKY_TOP: [number, number, number] = [0.18, 0.42, 0.72];
const DAY_SKY_HORIZON: [number, number, number] = [0.62, 0.78, 0.9];
const GOLDEN_SKY_TOP: [number, number, number] = [0.16, 0.28, 0.5];
const GOLDEN_SKY_HORIZON: [number, number, number] = [0.95, 0.55, 0.25];
const DUSK_SKY_HORIZON: [number, number, number] = [0.85, 0.32, 0.2];
const SUN_NOON: [number, number, number] = [1.0, 0.96, 0.88];
const SUN_GOLDEN: [number, number, number] = [1.0, 0.72, 0.42];
const SUN_NIGHT: [number, number, number] = [0.35, 0.42, 0.6];

/**
 * Calcula o estado do céu/sol para um horário (0..24).
 * Modelo simplido: o sol descreve um arco leste→oeste→poente,
 * com leve inclinação sul para sombras legíveis.
 */
export function computeSkyState(hour: number): SkyState {
  const h = ((hour % 24) + 24) % 24;
  // ângulo: 0 às 06:00 (nascer), π/2 às 12:00 (zênite), π às 18:00 (poente)
  const angle = ((h - 6) / 12) * Math.PI;
  const sunHeight = Math.sin(angle);
  const eastWest = Math.cos(angle);
  const tilt = 0.32; // deslocamento sul constante
  const len = Math.hypot(eastWest, sunHeight, tilt);
  const sunDirection: [number, number, number] = [eastWest / len, sunHeight / len, tilt / len];

  // Fatores de mistura suaves.
  const dayFactor = clamp01((sunHeight + 0.08) / 0.4); // 0 noite → 1 dia
  const goldenFactor = clamp01(1 - Math.abs(sunHeight - 0.12) / 0.3); // pico ao entardecer
  const nightFactor = 1 - clamp01((sunHeight + 0.18) / 0.2);

  let skyTop = lerp3(NIGHT_SKY_TOP, DAY_SKY_TOP, dayFactor);
  let skyHorizon = lerp3(NIGHT_SKY_HORIZON, DAY_SKY_HORIZON, dayFactor);
  skyTop = lerp3(skyTop, GOLDEN_SKY_TOP, goldenFactor * 0.75);
  skyHorizon = lerp3(skyHorizon, goldenFactor > 0.4 ? DUSK_SKY_HORIZON : GOLDEN_SKY_HORIZON, goldenFactor * 0.8);

  let sunColor = lerp3(SUN_NIGHT, SUN_NOON, dayFactor);
  sunColor = lerp3(sunColor, SUN_GOLDEN, goldenFactor * 0.85);

  const sunIntensity = dayFactor * 2.6 + goldenFactor * 0.5;
  const ambientIntensity = 0.12 + dayFactor * 0.5 + goldenFactor * 0.1;
  const exposure = 1.0 + nightFactor * 0.25;

  const lightsOn = sunHeight < 0.06;
  const goldenHour = sunHeight > -0.05 && sunHeight < 0.3;

  let period: SkyState["period"];
  if (sunHeight < -0.12) period = "night";
  else if (goldenHour && eastWest > 0) period = "dawn";
  else if (goldenHour && eastWest < 0) period = "dusk";
  else if (goldenHour) period = "golden";
  else period = "day";

  return {
    sunDirection,
    sunHeight,
    sunColor,
    sunIntensity,
    skyTop,
    skyHorizon,
    ambientIntensity,
    exposure,
    lightsOn,
    goldenHour,
    period
  };
}

/** Converte horário (0..24) para texto "HH:MM". */
export function formatHour(hour: number): string {
  const h = ((hour % 24) + 24) % 24;
  const hh = Math.floor(h);
  const mm = Math.floor((h - hh) * 60);
  return `${String(hh).padStart(2, "0")}:${String(mm).padStart(2, "0")}`;
}