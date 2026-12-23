import { makePanel, section } from "./dom";
import type { UIActions } from "./uiTypes";
import type { LayerName } from "../types";

const LAYER_LABELS: Record<LayerName, string> = {
  ship: "Navio",
  crane: "Guindaste",
  containers: "Contêineres",
  vehicles: "Veículos",
  buildings: "Edificações e cais",
  lighting: "Iluminação",
  signage: "Vias e sinalização",
  marine: "Elementos marítimos",
  decor: "Elementos decorativos"
};

/** Painel de camadas (§16.4): exibe/oculta grupos da cena. */
export class LayerPanel {
  readonly panel: HTMLElement;

  constructor(actions: UIActions) {
    const { panel, body } = makePanel("layer-panel", "Camadas");
    this.panel = panel;

    const sec = section("Exibição");
    for (const [layer, label] of Object.entries(LAYER_LABELS) as Array<[LayerName, string]>) {
      sec.appendChild(this.checkboxFor(layer, label, actions));
    }
    body.appendChild(sec);
  }

  private checkboxFor(layer: LayerName, label: string, actions: UIActions): HTMLElement {
    const row = document.createElement("label");
    row.className = "checkbox-row";
    const input = document.createElement("input");
    input.type = "checkbox";
    input.checked = true;
    input.addEventListener("change", () => actions.setLayerVisible(layer, input.checked));
    row.append(input, document.createTextNode(label));
    return row;
  }

  /** Sincroniza os checkboxes (usado após regeneração). */
  syncVisibility(isVisible: (layer: LayerName) => boolean): void {
    const inputs = this.panel.querySelectorAll<HTMLInputElement>("input[type=checkbox]");
    const layers = Object.keys(LAYER_LABELS) as LayerName[];
    inputs.forEach((input, i) => {
      if (layers[i]) input.checked = isVisible(layers[i]);
    });
  }
}