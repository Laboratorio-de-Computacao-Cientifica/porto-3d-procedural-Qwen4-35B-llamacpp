import { el, makePanel } from "./dom";
import type { RenderStats } from "../core/RenderManager";

/**
 * Painel técnico de desempenho (§21.4): FPS, tempo de frame, draw calls,
 * triângulos, geometrias, texturas, perfil gráfico e resolução — todos
 * com dados reais do renderer (renderer.info).
 */
export class PerformanceMonitor {
  readonly panel: HTMLElement;

  private fields: Record<string, HTMLElement> = {};
  private refreshTimer = 0;

  constructor() {
    const { panel, body } = makePanel("perf-monitor", "Monitor de desempenho");
    this.panel = panel;
    panel.classList.add("hidden");

    const grid = el("div", "grid");
    const names: Array<[string, string]> = [
      ["fps", "FPS"],
      ["frameMs", "Frame (ms)"],
      ["drawCalls", "Draw calls"],
      ["triangles", "Triângulos"],
      ["geometries", "Geometrias"],
      ["textures", "Texturas"],
      ["programs", "Programas"],
      ["resolution", "Resolução"],
      ["profile", "Perfil"]
    ];
    for (const [key, label] of names) {
      const cell = el("div");
      cell.appendChild(el("span", undefined, `${label}: `));
      const value = el("b", undefined, "—");
      cell.appendChild(value);
      grid.appendChild(cell);
      this.fields[key] = value;
    }
    body.appendChild(grid);
  }

  setVisible(visible: boolean): void {
    this.panel.classList.toggle("hidden", !visible);
  }

  update(stats: RenderStats, profile: string, dt: number): void {
    if (this.panel.classList.contains("hidden")) return;
    this.refreshTimer += dt;
    if (this.refreshTimer < 0.5) return;
    this.refreshTimer = 0;
    this.fields.fps.textContent = String(stats.fps);
    this.fields.frameMs.textContent = stats.frameMs.toFixed(1);
    this.fields.drawCalls.textContent = String(stats.drawCalls);
    this.fields.triangles.textContent = stats.triangles.toLocaleString("pt-BR");
    this.fields.geometries.textContent = String(stats.geometries);
    this.fields.textures.textContent = String(stats.textures);
    this.fields.programs.textContent = String(stats.programs);
    this.fields.resolution.textContent = stats.resolution;
    this.fields.profile.textContent = profile;
  }
}