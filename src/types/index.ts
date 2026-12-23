/**
 * Tipos compartilhados da aplicação (memorial.txt §7.4, §17.1, §17.3).
 */

export type ContainerType = "20ft" | "40ft" | "high-cube" | "reefer";
export type ContainerLocation = "ship" | "yard" | "truck" | "crane";
export type ContainerStatus = "stored" | "moving" | "loading" | "unloading";

export interface ContainerData {
  id: string;
  type: ContainerType;
  color: number;
  location: ContainerLocation;
  position: { x: number; y: number; z: number };
  status: ContainerStatus;
}

export type SimulationState =
  | "INITIALIZING"
  | "READY"
  | "RUNNING"
  | "PAUSED"
  | "STOPPED";

export type PortEvent =
  | "CRANE_STARTED"
  | "CRANE_PAUSED"
  | "CRANE_RESUMED"
  | "CRANE_RESET"
  | "CONTAINER_PICKED"
  | "CONTAINER_DROPPED"
  | "TRUCK_ARRIVED"
  | "TRUCK_DEPARTED"
  | "GATE_OPENED"
  | "GATE_CLOSED"
  | "LIGHTS_ENABLED"
  | "LIGHTS_DISABLED"
  | "WEATHER_CHANGED"
  | "TIME_CHANGED"
  | "QUALITY_CHANGED"
  | "LAYER_TOGGLED"
  | "SCENARIO_REGENERATED"
  | "CAMERA_CHANGED"
  | "SELECTION_CHANGED";

/** Dimensões nominais dos contêineres marítimos (metros). */
export const containerDimensions: Record<ContainerType, { l: number; w: number; h: number }> = {
  "20ft": { l: 6.06, w: 2.44, h: 2.59 },
  "40ft": { l: 12.19, w: 2.44, h: 2.59 },
  "high-cube": { l: 12.19, w: 2.44, h: 2.89 },
  reefer: { l: 12.19, w: 2.44, h: 2.59 }
};

/** Categorias de camada para o painel de camadas (§16.4). */
export type LayerName =
  | "ship"
  | "crane"
  | "containers"
  | "vehicles"
  | "buildings"
  | "lighting"
  | "signage"
  | "marine"
  | "decor";