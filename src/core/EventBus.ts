import type { PortEvent } from "../types";

type Listener = (payload?: unknown) => void;

/**
 * Barramento de eventos operacionais (memorial.txt §17.3).
 * Mantém um histórico curto para o painel de operações e para testes.
 */
export class EventBus {
  private listeners = new Map<string, Set<Listener>>();
  private history: { event: PortEvent | string; time: number; payload?: unknown }[] = [];
  private simTime = 0;

  /** Define o tempo virtual corrente (usado para carimbar o histórico). */
  setSimTime(t: number): void {
    this.simTime = t;
  }

  on(event: PortEvent | string, fn: Listener): () => void {
    let set = this.listeners.get(event);
    if (!set) {
      set = new Set();
      this.listeners.set(event, set);
    }
    set.add(fn);
    return () => set!.delete(fn);
  }

  emit(event: PortEvent | string, payload?: unknown): void {
    this.history.push({ event, time: this.simTime, payload });
    if (this.history.length > 64) this.history.shift();
    const set = this.listeners.get(event);
    if (set) {
      for (const fn of set) {
        try {
          fn(payload);
        } catch (err) {
          console.error(`[EventBus] ouvinte de "${event}" falhou:`, err);
        }
      }
    }
    const any = this.listeners.get("*");
    if (any) {
      for (const fn of any) fn({ event, payload });
    }
  }

  /** Histórico recente (mais antigo primeiro). */
  getHistory(): ReadonlyArray<{ event: string; time: number; payload?: unknown }> {
    return this.history;
  }

  clear(): void {
    this.listeners.clear();
    this.history = [];
  }
}