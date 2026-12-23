import * as THREE from "three";
import { Application } from "./app/Application";
import {
  sceneConfig,
  type QualityProfile,
  type SimulationSpeed,
  type WeatherKind
} from "./config/sceneConfig";
import { layout } from "./config/layout";
import type { CameraMode } from "./core/CameraManager";

/**
 * Ponto de entrada: inicializa a aplicação, trata falhas de WebGL e
 * expõe uma API de depuração controlada (`window.__porto`) usada
 * pelos testes e2e e pela captura de screenshots determinísticos
 * (memorial.txt §26). A API não expõe funcionalidades desnecessárias.
 */

export interface PortoDebugAPI {
  version: string;
  ready: Promise<void>;
  getStats(): {
    fps: number;
    drawCalls: number;
    triangles: number;
    simState: string;
    simTime: number;
    speed: number;
    hour: string;
    weather: string;
    quality: string;
    cameraMode: string;
    containers: { ship: number; yard: number; moved: number; cycles: number };
    cranePhase: string;
    selection: string | null;
  };
  /** Posição/alvo/modo da câmera ativa (depuração e capturas). */
  getCamera(): {
    mode: string;
    position: [number, number, number];
    target: [number, number, number];
  };
  setHour(hour: number): void;
  setWeather(kind: WeatherKind): void;
  setQuality(profile: QualityProfile): void;
  setSpeed(speed: SimulationSpeed): void;
  pause(): void;
  resume(): void;
  setCamera(mode: CameraMode): void;
  /** Posiciona câmera imediatamente (posição + alvo) — capturas determinísticas. */
  setCameraPos(px: number, py: number, pz: number, tx: number, ty: number, tz: number): void;
  /** Foca a câmera em uma entidade pelo nome. */
  focus(name: "crane" | "ship" | "yard" | "gate" | "warehouse" | "trucks" | "tugboat"): void;
  selectByName(nameFragment: string): boolean;
  setLabels(on: boolean): void;
  regenerate(seed: number): void;
  /** Aguarda N frames de renderização (estabilização para captura). */
  waitFrames(n: number): Promise<void>;
}

declare global {
  interface Window {
    __porto?: PortoDebugAPI;
  }
}

function showFatal(message: string): void {
  const overlay = document.getElementById("error-overlay");
  const msg = document.getElementById("error-message");
  if (msg) msg.textContent = message;
  overlay?.classList.remove("hidden");
  document.getElementById("loading-overlay")?.classList.add("hidden");
}

function boot(): void {
  let app: Application;
  try {
    app = new Application();
  } catch (err) {
    // Application já exibiu o overlay para WebGL indisponível.
    if (!(err instanceof Error && err.message === "WebGL indisponível")) {
      showFatal(`Erro na inicialização: ${String(err)}`);
    }
    console.error("[porto3d] falha na inicialização:", err);
    return;
  }

  const api: PortoDebugAPI = {
    version: "1.0.0",
    ready: app.ready,

    getStats() {
      const stats = app.renderManager.getStats();
      const cs = app.coordinator.getStats();
      return {
        fps: stats.fps,
        drawCalls: stats.drawCalls,
        triangles: stats.triangles,
        simState: app.simManager.state,
        simTime: app.simManager.simTime,
        speed: app.simManager.speed,
        hour: app.dayNight.getFormattedHour(),
        weather: app.weather.getKind(),
        quality: app.renderManager.getProfile(),
        cameraMode: app.cameraManager.mode,
        containers: {
          ship: cs.shipContainers,
          yard: cs.yardContainers,
          moved: cs.moved,
          cycles: cs.cycles
        },
        cranePhase: cs.cranePhase,
        selection: app.interaction.selected?.info.name ?? null
      };
    },

    getCamera() {
      const cam = app.cameraManager;
      const p = cam.activeCamera.position;
      const t = cam.controls.target;
      return {
        mode: cam.mode,
        position: [p.x, p.y, p.z],
        target: [t.x, t.y, t.z]
      };
    },

    setHour: (hour) => app.setHour(hour),
    setWeather: (kind) => app.setWeather(kind),
    setQuality: (profile) => app.setQuality(profile),
    setSpeed: (speed) => app.setSpeed(speed),
    pause: () => app.simManager.pause(),
    resume: () => app.simManager.resume(),
    setCamera: (mode) => app.setCameraMode(mode),

    setCameraPos: (px, py, pz, tx, ty, tz) =>
      app.cameraManager.setViewImmediate(
        new THREE.Vector3(px, py, pz),
        new THREE.Vector3(tx, ty, tz)
      ),

    focus(name) {
      const cam = app.cameraManager;
      switch (name) {
        case "crane":
          cam.focusOn(app.crane.group);
          break;
        case "ship":
          cam.focusOn(app.ship.group);
          break;
        case "yard":
          cam.focusOnPoint(
            new THREE.Vector3(0, layout.land.topY, (layout.yard.rowZ[0] + layout.yard.rowZ.at(-1)!) / 2),
            90
          );
          break;
        case "gate":
          cam.focusOn(app.gate.group);
          break;
        case "warehouse":
          cam.focusOn(app.warehouse.group);
          break;
        case "trucks": {
          const truck = app.coordinator.trucks[0];
          if (truck) cam.focusOn(truck.group);
          break;
        }
        case "tugboat":
          if (app.coordinator.tugboat) cam.focusOn(app.coordinator.tugboat.group);
          break;
      }
    },

    setLabels: (on) => app.setLabelsVisible(on),

    selectByName(fragment) {
      const target = fragment.toLowerCase();
      let found = false;
      app.sceneManager.scene.traverse((obj) => {
        if (found) return;
        const info = obj.userData?.selectable;
        if (
          info &&
          typeof info.name === "string" &&
          info.name.toLowerCase().includes(target)
        ) {
          app.interaction.select({ object: obj, info });
          found = true;
        }
      });
      return found;
    },

    regenerate: (seed) => app.regenerate(seed),

    waitFrames(n) {
      return new Promise<void>((resolve) => {
        let remaining = n;
        const tick = (): void => {
          if (remaining-- <= 0) resolve();
          else requestAnimationFrame(tick);
        };
        requestAnimationFrame(tick);
      });
    }
  };

  window.__porto = api;

  app.start();
  console.info(
    `[porto3d] aplicação inicializada. API de depuração em window.__porto ` +
      `(seed ${sceneConfig.seed}, perfil ${sceneConfig.quality}).`
  );
}

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", boot);
} else {
  boot();
}