import * as THREE from "three";
import type { Route, RouteStop } from "./RouteManager";
import { RouteManager } from "./RouteManager";

/**
 * Controle cinemático de veículos sobre rotas predefinidas
 * (memorial.txt §10.4): interpolação por arco, orientação pela tangente,
 * rotação de rodas proporcional à distância, pontos de parada com espera
 * e controle simples de ocupação de trechos (seguimento de líder).
 *
 * Não é um motor de física — é simulação cinemática determinística.
 */

export type VehicleState = "driving" | "decelerating" | "stopped" | "loading";

export interface VehiclePose {
  position: THREE.Vector3;
  /** Rotação acumulada das rodas (rad), para animar o giro. */
  wheelRotation: number;
  /** Rumo derivado da tangente (radians, eixo Y). */
  heading: number;
  state: VehicleState;
  /** Velocidade instantânea (m/s). */
  speed: number;
  /** Progresso normalizado na rota. */
  u: number;
}

export interface VehicleControllerOptions {
  route: Route;
  routes: RouteManager;
  baseSpeed: number; // m/s
  wheelRadius: number;
  /** Distância mínima (m) para o veículo de trás frear (§ocupação de trechos). */
  gapDistance?: number;
  startU?: number;
  /** true = percorre em loop; false = vai e volta nos extremos. */
  loop?: boolean;
}

export class VehicleController {
  readonly route: Route;
  private routes: RouteManager;
  private baseSpeed: number;
  private wheelRadius: number;
  private gapDistance: number;
  private loop: boolean;

  private u: number;
  private directionSign = 1; // para rotas abertas (vai-e-vem)
  private speed = 0;
  private state: VehicleState = "driving";
  private wheelRotation = 0;
  private distanceTravelled = 0;

  // Controle de parada
  private dwellTimer = 0;
  private stoppedAt: number | null = null;
  /** Índice da última parada concluída, para não reengatá-la. */
  private lastStopIndex = -1;

  // Líder na mesma rota (ocupação de trechos)
  private leader: VehicleController | null = null;

  onArrive: ((label: string) => void) | null = null;
  onDepart: ((label: string) => void) | null = null;

  /** Pausa individual do equipamento (ações do inspector). */
  enabled = true;

  constructor(opts: VehicleControllerOptions) {
    this.route = opts.route;
    this.routes = opts.routes;
    this.baseSpeed = opts.baseSpeed;
    this.wheelRadius = opts.wheelRadius;
    this.gapDistance = opts.gapDistance ?? 14;
    this.loop = opts.loop ?? opts.route.loop;
    this.u = opts.startU ?? 0;
    this.speed = opts.baseSpeed;
  }

  /** Define o veículo que anda à frente na mesma rota. */
  setLeader(leader: VehicleController | null): void {
    this.leader = leader;
  }

  getDistanceTravelled(): number {
    return this.distanceTravelled;
  }

  getState(): VehicleState {
    return this.state;
  }

  getSpeed(): number {
    return this.speed;
  }

  /** Avança com delta já escalado pela velocidade da simulação (§17.2). */
  update(dt: number): void {
    if (dt <= 0 || !this.enabled) return;

    // --- Estado parado em ponto de espera ---
    if (this.state === "stopped" || this.state === "loading") {
      this.dwellTimer -= dt;
      this.speed = 0;
      if (this.dwellTimer <= 0) {
        const idx = this.stoppedAt;
        this.stoppedAt = null;
        this.lastStopIndex = idx ?? -1;
        this.state = "driving";
        if (idx !== null) this.onDepart?.(this.route.stops[idx]?.label ?? "");
      }
      return;
    }

    // --- Velocidade alvo: líder próximo ou chegada a parada ---
    let targetSpeed = this.baseSpeed;
    this.state = "driving";

    if (this.leader) {
      const gap = this.gapToLeader();
      if (gap < this.gapDistance) {
        targetSpeed = 0;
        this.state = "decelerating";
      } else if (gap < this.gapDistance * 2) {
        targetSpeed = this.baseSpeed * 0.45;
        this.state = "decelerating";
      }
    }

    // Verifica a próxima parada à frente e desacelera para parar nela.
    const stop = this.nextStopAhead();
    if (stop) {
      const brakeZone = Math.max(6, this.baseSpeed * 2.2);
      if (stop.dist < brakeZone) {
        const slow = Math.max(0.8, (stop.dist / brakeZone) * this.baseSpeed);
        targetSpeed = Math.min(targetSpeed, slow);
        if (stop.dist < 1.4 && this.speed < 2.0) {
          this.state = "stopped";
          this.dwellTimer = stop.stop.dwell;
          this.stoppedAt = stop.index;
          this.speed = 0;
          this.onArrive?.(stop.stop.label);
          return;
        }
        this.state = "decelerating";
      }
    }

    // Aceleração/desaceleração suave (sem mudança instantânea — §6.4).
    const accel = targetSpeed < this.speed ? 6 : 3;
    this.speed += THREE.MathUtils.clamp(targetSpeed - this.speed, -accel * dt, accel * dt);
    this.speed = Math.max(0, this.speed);

    // --- Avanço ao longo da rota ---
    const du = (this.speed * dt) / this.route.length;
    this.distanceTravelled += this.speed * dt;
    this.wheelRotation += (this.speed * dt) / this.wheelRadius;

    if (this.loop) {
      this.u = (this.u + du) % 1;
    } else {
      this.u += du * this.directionSign;
      if (this.u >= 1) {
        this.u = 1;
        this.directionSign = -1;
      } else if (this.u <= 0) {
        this.u = 0;
        this.directionSign = 1;
      }
    }
  }

  /** Distância até o líder medida ao longo da rota. */
  private gapToLeader(): number {
    if (!this.leader) return Infinity;
    let du = this.leader.u - this.u;
    if (this.loop) du = ((du % 1) + 1) % 1;
    else du = Math.abs(du);
    return du * this.route.length;
  }

  /**
   * Parada à frente com menor distância positiva no sentido atual.
   * A última parada concluída é ignorada até o veículo se afastar.
   */
  private nextStopAhead(): { stop: RouteStop; index: number; dist: number } | null {
    if (this.route.stops.length === 0) return null;
    let best: { stop: RouteStop; index: number; dist: number } | null = null;
    for (let idx = 0; idx < this.route.stops.length; idx++) {
      if (this.stoppedAt === idx) continue;
      const stopU = this.route.stops[idx].u;
      let delta: number;
      if (this.loop) {
        delta = (((stopU - this.u) % 1) + 1) % 1;
      } else {
        delta = this.directionSign > 0 ? stopU - this.u : this.u - stopU;
        if (delta < 0) continue; // parada atrás do sentido atual
      }
      const dist = delta * this.route.length;
      // Ignora a parada recém-concluída enquanto ainda está sobre ela.
      if (idx === this.lastStopIndex && dist < 2) continue;
      if (dist < 0.05) continue;
      if (!best || dist < best.dist) best = { stop: this.route.stops[idx], index: idx, dist };
    }
    return best;
  }

  private static readonly _scratchPos = new THREE.Vector3();

  getPose(): VehiclePose {
    const position = this.routes.point(this.route, this.u, VehicleController._scratchPos);
    const tangent = this.routes.tangent(this.route, this.u);
    const flip = this.loop || this.directionSign > 0 ? 0 : Math.PI;
    return {
      position: position.clone(),
      wheelRotation: this.wheelRotation,
      heading: Math.atan2(tangent.x, tangent.z) + flip,
      state: this.state,
      speed: this.speed,
      u: this.u
    };
  }
}

/**
 * Frota de veículos na mesma rota com ocupação de trechos:
 * encadeia líderes para evitar sobreposição (§10.4).
 */
export class VehicleFleet {
  readonly controllers: VehicleController[] = [];

  add(opts: VehicleControllerOptions): VehicleController {
    const vc = new VehicleController(opts);
    this.controllers.push(vc);
    return vc;
  }

  /** Encadeia cada veículo ao anterior (ordem = ordem de partida). */
  link(): void {
    for (let i = 0; i < this.controllers.length; i++) {
      const prev = this.controllers[(i - 1 + this.controllers.length) % this.controllers.length];
      this.controllers[i].setLeader(this.controllers.length > 1 ? prev : null);
    }
  }

  update(dt: number): void {
    for (const vc of this.controllers) vc.update(dt);
  }
}