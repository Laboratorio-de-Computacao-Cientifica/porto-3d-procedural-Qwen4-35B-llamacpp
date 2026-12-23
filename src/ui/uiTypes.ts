import type { QualityProfile, SimulationSpeed, WeatherKind } from "../config/sceneConfig";
import type { LayerName } from "../types";
import type { CameraMode } from "../core/CameraManager";

/**
 * Contrato de callbacks que a Application oferece aos painéis de UI.
 * Mantém os painéis desacoplados do grafo 3D (§18.1).
 */
export interface UIActions {
  playPause(): void;
  reset(): void;
  setSpeed(speed: SimulationSpeed): void;
  setHour(hour: number): void;
  setAutoCycle(on: boolean): void;
  setCycleSpeed(hoursPerSecond: number): void;
  setWeather(kind: WeatherKind): void;
  setWind(speed: number): void;
  setFogEnabled(on: boolean): void;
  setFogDensity(density: number): void;
  setVehiclesEnabled(on: boolean): void;
  setCraneEnabled(on: boolean): void;
  setWaterAnimation(on: boolean): void;
  setShadows(on: boolean): void;
  setBloom(on: boolean): void;
  setQuality(profile: QualityProfile): void;
  regenerate(seed: number): void;
  setLayerVisible(layer: LayerName, visible: boolean): void;
  setCameraMode(mode: CameraMode): void;
  setLabelsVisible(on: boolean): void;
  setRoutesVisible(on: boolean): void;
  setWireframe(on: boolean): void;
  toggleFullscreen(): void;
  showHelp(show: boolean): void;
  showPerf(show: boolean): void;
}