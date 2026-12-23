import { computeSkyState, formatHour, type SkyState } from "../simulation/DayNightCycle";

/**
 * Relógio virtual de horário (§12.6): modo manual, ciclo automático
 * com velocidade ajustável e pausa. Converte horário em estado do céu.
 */
export class DayNightController {
  hour: number;
  autoCycle = false;
  /** Velocidade do ciclo em horas virtuais por segundo real. */
  cycleSpeed = 0.5;

  private state: SkyState;

  constructor(initialHour: number) {
    this.hour = ((initialHour % 24) + 24) % 24;
    this.state = computeSkyState(this.hour);
  }

  update(dt: number): void {
    if (this.autoCycle) {
      this.hour = (this.hour + dt * this.cycleSpeed) % 24;
      this.state = computeSkyState(this.hour);
    }
  }

  setHour(hour: number): void {
    this.hour = ((hour % 24) + 24) % 24;
    this.state = computeSkyState(this.hour);
  }

  getState(): SkyState {
    return this.state;
  }

  getFormattedHour(): string {
    return formatHour(this.hour);
  }

  setAutoCycle(on: boolean): void {
    this.autoCycle = on;
  }

  setCycleSpeed(hoursPerSecond: number): void {
    this.cycleSpeed = Math.max(0.05, hoursPerSecond);
  }
}