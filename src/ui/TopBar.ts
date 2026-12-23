import { el } from "./dom";
import type { SimulationState } from "../types";
import type { EventBus } from "../core/EventBus";

const STATE_LABELS: Record<SimulationState, string> = {
  INITIALIZING: "INICIALIZANDO",
  READY: "PRONTO",
  RUNNING: "EM OPERAÇÃO",
  PAUSED: "PAUSADO",
  STOPPED: "PARADO"
};

/**
 * Barra superior (§16.2): nome do projeto, estado da simulação,
 * indicador de FPS, tela cheia, configurações e ajuda. Abaixo dela,
 * o log de operações (§17.3) alimentado pelos eventos reais.
 */
export class TopBar {
  readonly bar: HTMLElement;
  readonly opsLog: HTMLElement;

  private stateBadge: HTMLElement;
  private fpsBadge: HTMLElement;
  private stateText: HTMLElement;

  constructor(bus: EventBus, opts: {
    onFullscreen: () => void;
    onSettings: () => void;
    onHelp: () => void;
  }) {
    this.bar = el("div");
    this.bar.id = "topbar";

    const brand = el("div", "brand");
    brand.appendChild(document.createTextNode("PORTO 3D"));
    brand.appendChild(el("small", undefined, "Simulação portuária procedural"));
    this.bar.appendChild(brand);

    this.bar.appendChild(el("div", "spacer"));

    this.stateBadge = el("div");
    this.stateBadge.id = "sim-state";
    this.stateBadge.appendChild(el("span", "dot"));
    this.stateText = el("span", undefined, STATE_LABELS.READY);
    this.stateBadge.appendChild(this.stateText);
    this.bar.appendChild(this.stateBadge);

    this.fpsBadge = el("div");
    this.fpsBadge.id = "fps-badge";
    this.fpsBadge.textContent = "— FPS";
    this.bar.appendChild(this.fpsBadge);

    const fsBtn = el("button", "icon-btn", "⛶");
    fsBtn.title = "Tela cheia";
    fsBtn.addEventListener("click", opts.onFullscreen);
    this.bar.appendChild(fsBtn);

    const cfgBtn = el("button", "icon-btn", "⚙");
    cfgBtn.title = "Configurações (painel de controle)";
    cfgBtn.addEventListener("click", opts.onSettings);
    this.bar.appendChild(cfgBtn);

    const helpBtn = el("button", "icon-btn", "?");
    helpBtn.title = "Ajuda [H]";
    helpBtn.addEventListener("click", opts.onHelp);
    this.bar.appendChild(helpBtn);

    // --- Log de operações (§17.3) ---
    this.opsLog = el("div");
    this.opsLog.id = "ops-log";
    this.subscribeToEvents(bus);
  }

  private subscribeToEvents(bus: EventBus): void {
    const describe = (event: string, payload?: unknown): { text: string; cls?: string } | null => {
      const p = payload as { vehicle?: number; label?: string } | string | undefined;
      switch (event) {
        case "CONTAINER_PICKED":
          return { text: `Contêiner ${p} içado`, cls: "good" };
        case "CONTAINER_DROPPED":
          return { text: `Contêiner ${p} depositado`, cls: "good" };
        case "TRUCK_ARRIVED":
          return typeof p === "object" && p?.label
            ? { text: `Caminhão TRK-${String(p.vehicle).padStart(2, "0")} → ${p.label}` }
            : null;
        case "GATE_OPENED":
          return { text: "Cancela da portaria aberta", cls: "good" };
        case "GATE_CLOSED":
          return { text: "Cancela da portaria fechada" };
        case "CRANE_PAUSED":
          return { text: "Guindaste pausado", cls: "warn" };
        case "CRANE_RESUMED":
          return { text: "Guindaste retomado", cls: "good" };
        case "WEATHER_CHANGED":
          return { text: `Clima: ${String(p)}` };
        case "QUALITY_CHANGED":
          return { text: `Perfil gráfico: ${String(p)}` };
        case "SCENARIO_REGENERATED":
          return { text: `Cenário regenerado (seed ${p})`, cls: "good" };
        default:
          return null;
      }
    };

    bus.on("*", (data) => {
      const { event, payload } = data as { event: string; payload?: unknown };
      const desc = describe(event, payload);
      if (!desc) return;
      const entry = el("div", `entry${desc.cls ? ` ${desc.cls}` : ""}`, desc.text);
      this.opsLog.prepend(entry);
      while (this.opsLog.children.length > 7) {
        this.opsLog.removeChild(this.opsLog.lastChild!);
      }
    });
  }

  setState(state: SimulationState): void {
    this.stateText.textContent = STATE_LABELS[state];
    this.stateBadge.classList.toggle("paused", state === "PAUSED");
    this.stateBadge.classList.toggle("stopped", state === "STOPPED");
  }

  setFps(fps: number): void {
    this.fpsBadge.textContent = `${fps} FPS`;
  }
}