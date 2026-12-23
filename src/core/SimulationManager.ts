import type { SimulationState } from "../types";
import type { SimulationSpeed } from "../config/sceneConfig";
import { EventBus } from "./EventBus";

/**
 * Gerenciador central da simulação (memorial.txt §17).
 * Relógio virtual com delta time limitado, escala temporal, pausa e
 * reinicialização. Toda entidade animada consome `simDelta`/`realDelta`.
 */
export class SimulationManager {
  state: SimulationState = "INITIALIZING";

  /** Tempo virtual acumulado (segundos de simulação). */
  simTime = 0;
  /** Tempo real desde o início (segundos). */
  realTime = 0;

  speed: SimulationSpeed = 1;

  private lastFrame = 0;
  private bus: EventBus;

  /** Delta virtual do último frame (0 quando pausado). */
  simDelta = 0;
  /** Delta real do último frame, limitado para evitar saltos após abas em background. */
  realDelta = 0;

  constructor(bus: EventBus) {
    this.bus = bus;
  }

  private setState(next: SimulationState): void {
    if (this.state === next) return;
    this.state = next;
  }

  /** Chamado a cada frame pelo Application com o tempo do RAF. */
  update(nowMs: number): void {
    if (this.lastFrame === 0) this.lastFrame = nowMs;
    let dt = (nowMs - this.lastFrame) / 1000;
    this.lastFrame = nowMs;
    // Limita deltas excessivos (aba em background, debugger pausado).
    dt = Math.min(dt, 0.1);
    this.realDelta = dt;
    this.realTime += dt;

    if (this.state === "RUNNING") {
      this.simDelta = dt * this.speed;
      this.simTime += this.simDelta;
    } else {
      this.simDelta = 0;
    }
    this.bus.setSimTime(this.simTime);
  }

  start(): void {
    if (this.state === "RUNNING") return;
    this.setState("RUNNING");
    this.lastFrame = performance.now();
  }

  pause(): void {
    if (this.state !== "RUNNING") return;
    this.setState("PAUSED");
  }

  resume(): void {
    if (this.state !== "PAUSED") return;
    this.setState("RUNNING");
    this.lastFrame = performance.now();
  }

  togglePause(): void {
    if (this.state === "RUNNING") this.pause();
    else if (this.state === "PAUSED") this.resume();
  }

  stop(): void {
    this.setState("STOPPED");
    this.simDelta = 0;
  }

  /** Reinicia o relógio virtual (mantém entidades responsáveis por reset). */
  reset(): void {
    this.simTime = 0;
    this.realTime = 0;
    this.lastFrame = performance.now();
  }

  setSpeed(speed: SimulationSpeed): void {
    this.speed = speed;
  }

  markReady(): void {
    if (this.state === "INITIALIZING") this.setState("READY");
  }
}