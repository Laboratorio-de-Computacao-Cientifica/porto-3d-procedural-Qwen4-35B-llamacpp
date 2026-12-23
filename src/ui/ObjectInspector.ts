import { el, makePanel } from "./dom";
import type { SelectionResult } from "../core/InteractionManager";

/**
 * Inspector de objeto selecionado (§15.1/§15.2): nome, tipo, informações
 * técnicas, estado operacional e ações disponíveis. Atualizado a cada
 * frame enquanto um objeto estiver selecionado (valores reais).
 */
export class ObjectInspector {
  readonly panel: HTMLElement;

  private title: HTMLElement;
  private kind: HTMLElement;
  private table: HTMLTableElement;
  private actionsBox: HTMLElement;
  private current: SelectionResult | null = null;
  private refreshTimer = 0;

  constructor() {
    const { panel, body } = makePanel("inspector", "Inspector");
    this.panel = panel;
    panel.classList.add("hidden");

    this.title = el("div", "obj-title", "—");
    this.kind = el("div", "obj-kind", "");
    this.table = el("table");
    this.actionsBox = el("div", "actions");
    body.append(this.title, this.kind, this.table, this.actionsBox);
  }

  show(result: SelectionResult): void {
    this.current = result;
    this.panel.classList.remove("hidden");
    this.title.textContent = result.info.name;
    this.kind.textContent = result.info.kind;
    this.rebuildActions();
    this.refresh();
  }

  hide(): void {
    this.current = null;
    this.panel.classList.add("hidden");
  }

  private rebuildActions(): void {
    this.actionsBox.replaceChildren();
    const actions = this.current?.info.getActions?.() ?? [];
    for (const action of actions) {
      const btn = el("button", undefined, action.label);
      btn.addEventListener("click", action.onClick);
      this.actionsBox.appendChild(btn);
    }
  }

  /** Reconstrói linhas e ações (chamado a cada ~0.25 s enquanto visível). */
  refresh(): void {
    if (!this.current) return;
    const rows = this.current.info.getRows?.() ?? [];
    this.table.replaceChildren();
    for (const [key, value] of rows) {
      const tr = document.createElement("tr");
      const tdKey = el("td", undefined, key);
      const tdVal = el("td", undefined, value);
      tr.append(tdKey, tdVal);
      this.table.appendChild(tr);
    }
    this.rebuildActions();
  }

  /** Chamado todo frame; reconstrói com throttle. */
  update(dt: number): void {
    if (!this.current) return;
    this.refreshTimer += dt;
    if (this.refreshTimer >= 0.25) {
      this.refreshTimer = 0;
      this.refresh();
    }
  }

  getSelected(): SelectionResult | null {
    return this.current;
  }
}