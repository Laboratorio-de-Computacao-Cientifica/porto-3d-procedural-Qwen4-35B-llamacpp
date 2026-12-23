import { checkbox, el, makePanel, section, select, slider, buttonRow } from "./dom";
import type { UIActions } from "./uiTypes";
import { sceneConfig, type QualityProfile, type SimulationSpeed, type WeatherKind } from "../config/sceneConfig";
import type { CameraMode } from "../core/CameraManager";
import { formatHour } from "../simulation/DayNightCycle";

/**
 * Painel de controle da simulação (§16.3) + barra de câmeras (§14).
 * Todos os botões/sliders têm funcionalidade real — nada decorativo.
 */
export class ControlPanel {
  readonly panel: HTMLElement;
  readonly cameraBar: HTMLElement;

  private playBtn: HTMLButtonElement;
  private speedButtons = new Map<number, HTMLButtonElement>();
  private timeValue: HTMLElement;
  private cameraButtons = new Map<CameraMode, HTMLButtonElement>();

  constructor(actions: UIActions) {
    const { panel, body } = makePanel("control-panel", "Controles da simulação");
    this.panel = panel;

    // --- Operação (§16.3) ---
    const ops = section("Operação");
    this.playBtn = el("button", undefined, "⏸ Pausar");
    this.playBtn.addEventListener("click", () => actions.playPause());
    const resetBtn = el("button", undefined, "↺ Reiniciar");
    resetBtn.addEventListener("click", () => actions.reset());
    ops.appendChild(buttonRow(this.playBtn, resetBtn));

    const speeds: SimulationSpeed[] = [0.25, 0.5, 1, 2, 4];
    const speedRow = el("div", "row");
    speedRow.appendChild(el("label", undefined, "Velocidade"));
    for (const s of speeds) {
      const btn = el("button", s === sceneConfig.simulation.speed ? "active" : undefined, `${s}x`);
      btn.addEventListener("click", () => {
        actions.setSpeed(s);
        for (const [v, b] of this.speedButtons) b.classList.toggle("active", v === s);
      });
      this.speedButtons.set(s, btn);
      speedRow.appendChild(btn);
    }
    ops.appendChild(speedRow);

    ops.appendChild(
      checkbox("Guindaste ativo", sceneConfig.simulation.craneEnabled, (v) => actions.setCraneEnabled(v))
    );
    ops.appendChild(
      checkbox("Veículos em circulação", sceneConfig.simulation.vehiclesEnabled, (v) => actions.setVehiclesEnabled(v))
    );
    body.appendChild(ops);

    // --- Horário (§12.6) ---
    const time = section("Horário e ciclo");
    this.timeValue = el("span", "value", formatHour(sceneConfig.environment.hour));
    const hourRow = el("div", "row");
    hourRow.appendChild(el("label", undefined, "Horário"));
    const hourSlider = document.createElement("input");
    hourSlider.type = "range";
    hourSlider.min = "0";
    hourSlider.max = "24";
    hourSlider.step = "0.05";
    hourSlider.value = String(sceneConfig.environment.hour);
    hourSlider.addEventListener("input", () => {
      const h = parseFloat(hourSlider.value);
      this.timeValue.textContent = formatHour(h);
      actions.setHour(h);
    });
    hourRow.append(hourSlider, this.timeValue);
    time.appendChild(hourRow);
    time.appendChild(
      checkbox("Ciclo automático dia/noite", sceneConfig.environment.dayNightAutoCycle, (v) =>
        actions.setAutoCycle(v)
      )
    );
    time.appendChild(
      slider({
        label: "Vel. ciclo",
        min: 0.1,
        max: 4,
        step: 0.1,
        value: sceneConfig.environment.dayNightCycleSpeed,
        format: (v) => `${v.toFixed(1)} h/s`,
        onInput: (v) => actions.setCycleSpeed(v)
      })
    );
    body.appendChild(time);

    // --- Clima (§13) ---
    const weather = section("Clima e atmosfera");
    weather.appendChild(
      select<WeatherKind>("Condição", [
        { value: "clear", label: "Céu limpo" },
        { value: "rain", label: "Chuva" },
        { value: "fog", label: "Neblina" }
      ], sceneConfig.environment.weather, (v) => actions.setWeather(v))
    );
    weather.appendChild(
      slider({
        label: "Vento",
        min: 0,
        max: 1,
        step: 0.05,
        value: sceneConfig.environment.windSpeed,
        format: (v) => `${Math.round(v * 100)}%`,
        onInput: (v) => actions.setWind(v)
      })
    );
    weather.appendChild(
      checkbox("Neblina ativa", sceneConfig.environment.fogEnabled, (v) => actions.setFogEnabled(v))
    );
    weather.appendChild(
      slider({
        label: "Dens. neblina",
        min: 0.0005,
        max: 0.015,
        step: 0.0005,
        value: 0.0016,
        format: (v) => v.toFixed(4),
        onInput: (v) => actions.setFogDensity(v)
      })
    );
    body.appendChild(weather);

    // --- Renderização (§16.3/§21) ---
    const render = section("Renderização");
    render.appendChild(
      select<QualityProfile>("Perfil gráfico", [
        { value: "low", label: "Baixo" },
        { value: "medium", label: "Médio" },
        { value: "high", label: "Alto" },
        { value: "ultra", label: "Ultra" }
      ], sceneConfig.quality, (v) => actions.setQuality(v))
    );
    render.appendChild(
      checkbox("Sombras", sceneConfig.rendering.shadows, (v) => actions.setShadows(v))
    );
    render.appendChild(
      checkbox("Pós-processamento (bloom)", sceneConfig.rendering.bloom, (v) => actions.setBloom(v))
    );
    render.appendChild(
      checkbox("Água animada", sceneConfig.environment.waterAnimation, (v) => actions.setWaterAnimation(v))
    );
    body.appendChild(render);

    // --- Didático (§23.3/§24) ---
    const edu = section("Elementos didáticos");
    edu.appendChild(checkbox("Rótulos 3D", false, (v) => actions.setLabelsVisible(v)));
    edu.appendChild(checkbox("Trajetórias dos veículos", false, (v) => actions.setRoutesVisible(v)));
    edu.appendChild(checkbox("Wireframe (malhas)", false, (v) => actions.setWireframe(v)));
    body.appendChild(edu);

    // --- Cenário (§16.3) ---
    const scen = section("Cenário");
    const seedInput = document.createElement("input");
    seedInput.type = "number";
    seedInput.value = String(sceneConfig.seed);
    seedInput.style.width = "90px";
    seedInput.style.background = "rgba(20,32,46,0.9)";
    seedInput.style.color = "#dce8f2";
    seedInput.style.border = "1px solid rgba(90,140,180,0.25)";
    seedInput.style.borderRadius = "4px";
    seedInput.style.padding = "4px 6px";
    const regenBtn = el("button", undefined, "🎲 Regenerar cenário");
    regenBtn.addEventListener("click", () => {
      const seed = parseInt(seedInput.value, 10);
      if (!Number.isNaN(seed)) actions.regenerate(seed);
    });
    const row = el("div", "row");
    row.appendChild(el("label", undefined, "Seed"));
    row.append(seedInput, regenBtn);
    scen.appendChild(row);
    body.appendChild(scen);

    // --- Barra de câmeras (§14) ---
    this.cameraBar = el("div");
    this.cameraBar.id = "camera-bar";
    const modes: Array<{ mode: CameraMode; label: string; key: string }> = [
      { mode: "orbital", label: "Orbital", key: "1" },
      { mode: "aerial", label: "Áerea", key: "2" },
      { mode: "isometric", label: "Isométrica", key: "3" },
      { mode: "cinematic", label: "Cinemática", key: "4" },
      { mode: "follow", label: "Seguir", key: "5" }
    ];
    for (const { mode, label, key } of modes) {
      const btn = el("button", mode === "orbital" ? "active" : undefined, `${label} [${key}]`);
      btn.addEventListener("click", () => {
        actions.setCameraMode(mode);
        this.setActiveCamera(mode);
      });
      this.cameraButtons.set(mode, btn);
      this.cameraBar.appendChild(btn);
    }
  }

  setActiveCamera(mode: CameraMode): void {
    for (const [m, b] of this.cameraButtons) b.classList.toggle("active", m === mode);
  }

  /** Sincroniza o botão play/pause com o estado da simulação. */
  setPlaying(playing: boolean): void {
    this.playBtn.textContent = playing ? "⏸ Pausar" : "▶ Iniciar";
    this.playBtn.classList.toggle("warn", !playing);
  }

  /** Atualiza o mostrador de horário quando o ciclo automático avança. */
  setTimeDisplay(hour: number): void {
    this.timeValue.textContent = formatHour(hour);
  }
}