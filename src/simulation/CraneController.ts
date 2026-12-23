/**
 * Máquina de estados do ciclo de movimentação do guindaste STS
 * (memorial.txt §6.3). Lógica pura, sem Three.js — testável em NODE.
 *
 * Eixos de movimento do guindaste:
 *  - `gantry`: deslocamento do portal sobre os trilhos do cais (eixo Z);
 *  - `trolley`: carro sobre a lança (eixo X, positivo = lado terra);
 *  - `hoist`: comprimento dos cabos (maior = spreader mais baixo).
 */

export type CranePhase =
  | "idle"
  | "positionGantry"
  | "position"
  | "lower"
  | "couple"
  | "hoist"
  | "travel"
  | "lowerLoad"
  | "deposit"
  | "uncouple"
  | "raise"
  | "return";

/** Transições válidas da FSM (§6.3). Fora desta tabela não há transição. */
export const craneTransitions: Record<CranePhase, CranePhase[]> = {
  idle: ["positionGantry", "position"],
  positionGantry: ["position", "idle"],
  position: ["lower", "idle"],
  lower: ["couple", "idle"],
  couple: ["hoist", "idle"],
  hoist: ["travel", "idle"],
  travel: ["lowerLoad", "idle"],
  lowerLoad: ["deposit", "idle"],
  deposit: ["uncouple", "idle"],
  uncouple: ["raise", "idle"],
  raise: ["return", "idle"],
  return: ["idle", "positionGantry", "position"]
};

export interface CraneTask {
  containerId: string;
  /** Posição de origem no espaço do guindaste. */
  from: { gantry: number; trolley: number; hoist: number };
  /** Posição de destino no espaço do guindaste. */
  to: { gantry: number; trolley: number; hoist: number };
  /** Direção do ciclo: "descarga" (navio→pátio) ou "embarque" (pátio→navio). */
  direction: "discharge" | "loading";
}

export interface CranePose {
  gantry: number;
  trolley: number;
  hoist: number;
  carrying: boolean;
  phase: CranePhase;
  /** Progresso 0..1 dentro da fase atual. */
  progress: number;
}

export interface CraneControllerOptions {
  /** Durações base de cada fase em segundos (a 1x). */
  durations?: Partial<Record<CranePhase, number>>;
  homeGantry?: number;
  homeTrolley?: number;
  homeHoist?: number;
  /** Comprimento de cabo na altura de segurança (§6.4 etapa 6). */
  safetyHoist?: number;
  /** Limites mecânicos. */
  trolleyMin?: number;
  trolleyMax?: number;
  hoistMin?: number;
  hoistMax?: number;
}

const DEFAULT_DURATIONS: Record<CranePhase, number> = {
  idle: 0.8,
  positionGantry: 2.6,
  position: 3.2,
  lower: 2.2,
  couple: 0.7,
  hoist: 1.8,
  travel: 3.6,
  lowerLoad: 2.2,
  deposit: 0.7,
  uncouple: 0.7,
  raise: 1.8,
  return: 3.0
};

/** Easing suave com aceleração/desaceleração (§6.4). */
export function easeInOutCubic(t: number): number {
  const x = Math.min(1, Math.max(0, t));
  return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
}

export type CraneEventType =
  | "phase"
  | "picked"
  | "dropped"
  | "cycleComplete"
  | "taskRejected";

/**
 * Controlador do guindaste: avança fases com tempo decorrido (não depende
 * da taxa de quadros — §6.4), emite eventos e produz a pose corrente.
 */
export class CraneController {
  phase: CranePhase = "idle";
  private phaseTime = 0;
  private task: CraneTask | null = null;
  private pendingTask: CraneTask | null = null;
  private durations: Record<CranePhase, number>;

  // Pose atual (interpolação entre valores da fase).
  private gantry: number;
  private trolley: number;
  private hoist: number;
  private carrying = false;

  // Valores iniciais congelados no começo de cada fase (interpolação sem saltos).
  private gantryStart = 0;
  private trolleyStart = 0;
  private hoistStart = 0;

  cyclesCompleted = 0;
  enabled = true;

  onEvent: ((type: CraneEventType, payload?: unknown) => void) | null = null;

  private opts: Required<CraneControllerOptions>;

  constructor(opts: CraneControllerOptions = {}) {
    this.opts = {
      durations: {},
      homeGantry: 0,
      homeTrolley: 0,
      homeHoist: 6,
      safetyHoist: 26,
      trolleyMin: -58,
      trolleyMax: 34,
      hoistMin: 3,
      hoistMax: 60,
      ...opts
    };
    this.durations = { ...DEFAULT_DURATIONS, ...opts.durations };
    this.gantry = this.opts.homeGantry;
    this.trolley = this.opts.homeTrolley;
    this.hoist = this.opts.homeHoist;
    this.gantryStart = this.gantry;
    this.trolleyStart = this.trolley;
    this.hoistStart = this.hoist;
  }

  /** Enfileira uma tarefa. Se o guindaste está ocioso, inicia imediatamente. */
  setTask(task: CraneTask): boolean {
    if (!this.enabled) return false;
    if (this.phase === "idle") {
      this.task = task;
      this.transition("positionGantry");
      return true;
    }
    if (this.pendingTask) return false;
    this.pendingTask = task;
    return true;
  }

  /** Interrompe o ciclo atual e recolhe à posição inicial. */
  reset(): void {
    this.task = null;
    this.pendingTask = null;
    this.carrying = false;
    this.phase = "idle";
    this.phaseTime = 0;
    this.gantry = this.opts.homeGantry;
    this.trolley = this.opts.homeTrolley;
    this.hoist = this.opts.homeHoist;
    this.gantryStart = this.gantry;
    this.trolleyStart = this.trolley;
    this.hoistStart = this.hoist;
    this.onEvent?.("phase", this.phase);
  }

  private transition(next: CranePhase): void {
    const allowed = craneTransitions[this.phase];
    if (!allowed.includes(next)) {
      // Transição inválida: ignora e registra (nunca quebra a simulação).
      this.onEvent?.("taskRejected", { from: this.phase, to: next });
      return;
    }
    this.phase = next;
    this.phaseTime = 0;
    // Congela a pose inicial da nova fase para interpolação contínua.
    this.gantryStart = this.gantry;
    this.trolleyStart = this.trolley;
    this.hoistStart = this.hoist;
    this.onEvent?.("phase", next);
  }

  private durationOf(phase: CranePhase): number {
    return Math.max(0.05, this.durations[phase]);
  }

  /** Avança a simulação com delta já escalado pela velocidade (§17.2). */
  update(dt: number): void {
    if (!this.enabled) return;
    this.phaseTime += dt;
    const dur = this.durationOf(this.phase);
    const t = Math.min(1, this.phaseTime / dur);
    const e = easeInOutCubic(t);

    switch (this.phase) {
      case "idle":
        // Aguarda tarefa; ao concluir o tempo de espera, parte se houver.
        if (t >= 1 && this.pendingTask) {
          this.task = this.pendingTask;
          this.pendingTask = null;
          this.transition("positionGantry");
        }
        break;

      case "positionGantry": {
        const task = this.task!;
        this.gantry = THREE_LERP(this.gantryStart, task.from.gantry, e);
        if (t >= 1) this.transition("position");
        break;
      }

      case "position": {
        const task = this.task!;
        this.trolley = THREE_LERP(this.trolleyStart, task.from.trolley, e);
        if (t >= 1) this.transition("lower");
        break;
      }

      case "lower": {
        const task = this.task!;
        this.hoist = THREE_LERP(this.hoistStart, task.from.hoist, e);
        if (t >= 1) this.transition("couple");
        break;
      }

      case "couple":
        if (t >= 1) {
          this.carrying = true;
          this.onEvent?.("picked", this.task?.containerId);
          this.transition("hoist");
        }
        break;

      case "hoist": {
        // Elevar até a altura de segurança (etapa 6 do ciclo).
        const target = Math.min(this.opts.safetyHoist, this.task!.from.hoist);
        this.hoist = THREE_LERP(this.hoistStart, Math.max(this.opts.hoistMin, target), e);
        if (t >= 1) this.transition("travel");
        break;
      }

      case "travel": {
        const task = this.task!;
        this.gantry = THREE_LERP(this.gantryStart, task.to.gantry, e);
        this.trolley = THREE_LERP(this.trolleyStart, task.to.trolley, e);
        this.hoist = THREE_LERP(this.hoistStart, this.opts.safetyHoist, e * 0.4);
        if (t >= 1) this.transition("lowerLoad");
        break;
      }

      case "lowerLoad": {
        const task = this.task!;
        this.hoist = THREE_LERP(this.hoistStart, task.to.hoist, e);
        if (t >= 1) this.transition("deposit");
        break;
      }

      case "deposit":
        if (t >= 1) {
          this.carrying = false;
          this.onEvent?.("dropped", this.task?.containerId);
          this.transition("uncouple");
        }
        break;

      case "uncouple":
        if (t >= 1) this.transition("raise");
        break;

      case "raise": {
        this.hoist = THREE_LERP(this.hoistStart, this.opts.homeHoist, e);
        if (t >= 1) this.transition("return");
        break;
      }

      case "return": {
        this.gantry = THREE_LERP(this.gantryStart, this.opts.homeGantry, e);
        this.trolley = THREE_LERP(this.trolleyStart, this.opts.homeTrolley, e);
        if (t >= 1) {
          this.cyclesCompleted++;
          this.task = null;
          this.onEvent?.("cycleComplete", this.cyclesCompleted);
          this.transition("idle");
        }
        break;
      }
    }

    // Clamp final nos limites mecânicos.
    this.trolley = Math.min(this.opts.trolleyMax, Math.max(this.opts.trolleyMin, this.trolley));
    this.hoist = Math.min(this.opts.hoistMax, Math.max(this.opts.hoistMin, this.hoist));
  }

  getPose(): CranePose {
    return {
      gantry: this.gantry,
      trolley: this.trolley,
      hoist: this.hoist,
      carrying: this.carrying,
      phase: this.phase,
      progress: Math.min(1, this.phaseTime / this.durationOf(this.phase))
    };
  }

  getTask(): CraneTask | null {
    return this.task;
  }

  isBusy(): boolean {
    return this.phase !== "idle";
  }
}

// Importação circular evitada: lerp local (three não é necessário aqui).
function THREE_LERP(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}