import * as THREE from "three";
import { CSS2DRenderer, CSS2DObject } from "three/examples/jsm/renderers/CSS2DRenderer.js";

import { EventBus } from "../core/EventBus";
import { SceneManager } from "../core/SceneManager";
import { RenderManager } from "../core/RenderManager";
import { CameraManager, type CameraMode } from "../core/CameraManager";
import { SimulationManager } from "../core/SimulationManager";
import { InteractionManager, type SelectionResult } from "../core/InteractionManager";

import { TextureFactory } from "../procedural/TextureFactory";
import { MaterialFactory } from "../procedural/MaterialFactory";
import { GeometryFactory } from "../procedural/GeometryFactory";

import { Water } from "../environment/Water";
import { Sky } from "../environment/Sky";
import { Lighting } from "../environment/Lighting";
import { Weather } from "../environment/Weather";
import { DayNightController } from "../environment/DayNightController";
import { SmokeEmitter } from "../environment/Smoke";
import { buildProceduralEnvironment, type ProceduralEnvironment } from "../environment/Environment";

import { Ship } from "../entities/ship/Ship";
import { Crane } from "../entities/crane/Crane";
import { ContainerField } from "../entities/container/ContainerField";
import { Warehouse } from "../entities/buildings/Warehouse";
import { AdminBuilding } from "../entities/buildings/AdminBuilding";
import { GateComplex } from "../entities/buildings/GateComplex";
import { Quay } from "../entities/infrastructure/Quay";
import { Roads } from "../entities/infrastructure/Roads";
import { LightTowers } from "../entities/infrastructure/LightTowers";
import { Props } from "../entities/infrastructure/Props";

import { PortCoordinator } from "../simulation/PortCoordinator";

import { TopBar } from "../ui/TopBar";
import { ControlPanel } from "../ui/ControlPanel";
import { LayerPanel } from "../ui/LayerPanel";
import { ObjectInspector } from "../ui/ObjectInspector";
import { PerformanceMonitor } from "../ui/PerformanceMonitor";
import { HelpPanel } from "../ui/HelpPanel";
import type { UIActions } from "../ui/uiTypes";

import {
  sceneConfig,
  type QualityProfile,
  type SimulationSpeed,
  type WeatherKind
} from "../config/sceneConfig";
import type { LayerName } from "../types";

/**
 * Controlador da aplicação (memorial.txt §18.1): inicializa os módulos,
 * constrói o cenário procedural, roda o loop de animação e expõe a
 * API usada pela UI, pelos testes e pela API de depuração.
 */
export class Application implements UIActions {
  // --- Núcleo ---
  readonly bus = new EventBus();
  readonly sceneManager = new SceneManager();
  readonly simManager: SimulationManager;
  cameraManager!: CameraManager;
  renderManager!: RenderManager;
  interaction!: InteractionManager;

  // --- Ambiente ---
  water!: Water;
  sky!: Sky;
  lighting!: Lighting;
  weather!: Weather;
  dayNight!: DayNightController;
  private environment: ProceduralEnvironment | null = null;

  // --- Fábricas (recriadas na regeneração) ---
  textures!: TextureFactory;
  materials!: MaterialFactory;
  geometries!: GeometryFactory;

  // --- Cenário ---
  ship!: Ship;
  crane!: Crane;
  field!: ContainerField;
  coordinator!: PortCoordinator;
  warehouse!: Warehouse;
  adminBuilding!: AdminBuilding;
  gate!: GateComplex;
  quay!: Quay;
  roads!: Roads;
  lightTowers!: LightTowers;
  props!: Props;
  smokeShip!: SmokeEmitter;
  smokeTug: SmokeEmitter | null = null;

  // --- UI ---
  topBar!: TopBar;
  controlPanel!: ControlPanel;
  layerPanel!: LayerPanel;
  inspector!: ObjectInspector;
  perfMonitor!: PerformanceMonitor;
  helpPanel!: HelpPanel;

  // --- Auxiliares ---
  private labelRenderer!: CSS2DRenderer;
  private labelObjects: CSS2DObject[] = [];
  private labelsVisible = false;
  private routeLines: THREE.Line[] = [];
  private routesVisible = false;
  private containerFollowProxy = new THREE.Object3D();
  private followContainerId: string | null = null;
  private viewport: HTMLElement;
  private canvas: HTMLCanvasElement;
  private timeDisplayTimer = 0;
  private fpsTimer = 0;
  private nightFactorSmooth = 0;
  private deepColorDay = new THREE.Color(0x0a2436);
  private deepColorNight = new THREE.Color(0x030c16);
  private shallowColorDay = new THREE.Color(0x1d5673);
  private shallowColorNight = new THREE.Color(0x0a2233);
  private tmpColor = new THREE.Color();
  private tmpVec = new THREE.Vector3();
  private smokeOrigin = new THREE.Vector3();
  private horizonColor = new THREE.Color();
  private routeGroup: THREE.Group | null = null;
  private readyResolve: (() => void) | null = null;
  readonly ready: Promise<void>;
  private firstFrameDone = false;
  private disposed = false;

  constructor() {
    this.ready = new Promise<void>((resolve) => {
      this.readyResolve = resolve;
    });

    // Contêiner da aplicação + canvas.
    const appRoot = document.getElementById("app")!;
    this.viewport = document.createElement("div");
    this.viewport.id = "viewport";
    appRoot.appendChild(this.viewport);
    this.canvas = document.createElement("canvas");
    this.viewport.appendChild(this.canvas);

    if (!RenderManager.isWebGLAvailable()) {
      this.showError(
        "Seu navegador não suporta WebGL, necessário para renderizar a cena 3D."
      );
      throw new Error("WebGL indisponível");
    }

    this.simManager = new SimulationManager(this.bus);
    this.initCore();
    this.initEnvironment();
    this.buildScenario(sceneConfig.seed);
    this.initUI();
    this.bindEvents();

    if (sceneConfig.simulation.autoStart) {
      this.simManager.start();
    } else {
      this.simManager.markReady();
    }
  }

  // ---------- Inicialização ----------

  private initCore(): void {
    this.cameraManager = new CameraManager(this.canvas, this.bus);
    this.renderManager = new RenderManager(this.canvas, this.sceneManager.scene, this.cameraManager.activeCamera);
    this.renderManager.setProfile(sceneConfig.quality);
    this.interaction = new InteractionManager(this.canvas, this.sceneManager.scene, this.bus);
    this.interaction.setCameraProvider(() => this.cameraManager.activeCamera);

    this.labelRenderer = new CSS2DRenderer();
    this.labelRenderer.setSize(window.innerWidth, window.innerHeight);
    this.labelRenderer.domElement.style.position = "absolute";
    this.labelRenderer.domElement.style.top = "0";
    this.labelRenderer.domElement.style.left = "0";
    this.labelRenderer.domElement.style.pointerEvents = "none";
    this.labelRenderer.domElement.style.zIndex = "10";
    this.viewport.appendChild(this.labelRenderer.domElement);
  }

  private initEnvironment(): void {
    const scene = this.sceneManager.scene;

    this.lighting = new Lighting(scene, sceneConfig.quality);
    this.lighting.setExposureCallback((v) => this.renderManager.setExposure(v));

    // Weather antes da água: a fog da cena precisa existir quando o
    // material do shader for compilado (fog chunks do ShaderMaterial).
    this.weather = new Weather(scene, sceneConfig.quality, sceneConfig.seed);

    this.water = new Water(sceneConfig.quality);
    scene.add(this.water.mesh);

    // Environment map procedural (IBL) — dá reflexão aos metais/vidros
    // e evita que fiquem pretos. A intensidade é modulada dia/noite.
    this.environment = buildProceduralEnvironment(this.renderManager.renderer);
    scene.environment = this.environment.texture;
    scene.environmentIntensity = 1.0;

    this.dayNight = new DayNightController(sceneConfig.environment.hour);
    this.dayNight.setAutoCycle(sceneConfig.environment.dayNightAutoCycle);
    this.dayNight.setCycleSpeed(sceneConfig.environment.dayNightCycleSpeed);
  }

  /** Constrói (ou reconstrói) todas as entidades do cenário. */
  private buildScenario(seed: number): void {
    this.textures = new TextureFactory(seed);
    this.materials = new MaterialFactory(this.textures);
    this.geometries = new GeometryFactory();

    const scene = this.sceneManager.scene;
    const maxAniso = this.renderManager
      ? this.renderManager.renderer.capabilities.getMaxAnisotropy()
      : 4;
    this.textures.setAnisotropy(maxAniso);

    // --- Ambiente dependente de seed (céu/nuvens/estrelas) ---
    this.sky = new Sky(this.textures, seed);
    scene.add(this.sky.group);

    // --- Entidades principais ---
    this.ship = new Ship(this.materials, this.geometries, seed);
    this.sceneManager.getLayer("ship").add(this.ship.group);

    this.crane = new Crane(this.geometries, this.materials);
    this.sceneManager.getLayer("crane").add(this.crane.group);

    this.field = new ContainerField(this.materials);
    this.field.onFocusRequest = (id) => this.focusContainer(id);
    this.sceneManager.getLayer("containers").add(this.field.group);

    this.coordinator = new PortCoordinator({
      bus: this.bus,
      field: this.field,
      ship: this.ship,
      crane: this.crane,
      geometries: this.geometries,
      materials: this.materials,
      seed,
      getSpeed: () => this.simManager.speed
    });

    // --- Edificações e infraestrutura ---
    this.warehouse = new Warehouse(this.geometries, this.materials);
    this.sceneManager.getLayer("buildings").add(this.warehouse.group);

    this.adminBuilding = new AdminBuilding(this.geometries, this.materials, seed);
    this.sceneManager.getLayer("buildings").add(this.adminBuilding.group);

    this.gate = new GateComplex(this.geometries, this.materials);
    this.sceneManager.getLayer("buildings").add(this.gate.group);
    this.coordinator.setGate(this.gate);

    this.quay = new Quay(this.geometries, this.materials);
    this.sceneManager.getLayer("buildings").add(this.quay.group);

    this.roads = new Roads(this.geometries, this.materials);
    this.sceneManager.getLayer("signage").add(this.roads.group);

    this.lightTowers = new LightTowers(this.geometries, this.materials);
    this.sceneManager.getLayer("lighting").add(this.lightTowers.group);

    this.props = new Props(this.geometries, this.materials, seed);
    this.sceneManager.getLayer("decor").add(this.props.decorGroup);
    this.sceneManager.getLayer("marine").add(this.props.marineGroup);

    // --- Veículos (layers) ---
    const vehiclesLayer = this.sceneManager.getLayer("vehicles");
    for (const truck of this.coordinator.trucks) vehiclesLayer.add(truck.group);
    if (this.coordinator.reachStacker) vehiclesLayer.add(this.coordinator.reachStacker.group);
    if (this.coordinator.forklift) vehiclesLayer.add(this.coordinator.forklift.group);
    if (this.coordinator.tugboat) vehiclesLayer.add(this.coordinator.tugboat.group);

    // --- Amarras do navio até os cabeços do cais (§5.4) ---
    this.ship.buildMooringLines(this.quay.bollardWorldPositions);

    // --- Fumaça das chaminés (§13.2) ---
    const smokeTex = this.textures.softParticle("rgba(150,155,162,0.75)");
    this.smokeShip = new SmokeEmitter(smokeTex, { count: 60, color: 0x777d85, opacity: 0.32 }, seed);
    scene.add(this.smokeShip.points);
    if (this.coordinator.tugboat) {
      this.smokeTug = new SmokeEmitter(smokeTex, { count: 40, color: 0x666c74, opacity: 0.3, riseSpeed: 1.2 }, seed ^ 11);
      scene.add(this.smokeTug.points);
    }

    // --- Registro de luzes noturnas (§12.4) ---
    this.lighting.register({
      emissiveMaterials: [],
      towerSpots: this.lightTowers.spots
    });

    // --- Ações de câmera/inspector das entidades ---
    this.wireEntityActions();

    // --- Rótulos didáticos (§23.3) ---
    this.buildLabels();
    this.applyLabelVisibility();

    // --- Trajetórias (§24.3) ---
    this.buildRouteLines();
    this.applyRouteVisibility();
  }

  private initUI(): void {
    const appRoot = document.getElementById("app")!;

    this.topBar = new TopBar(this.bus, {
      onFullscreen: () => this.toggleFullscreen(),
      onSettings: () => this.controlPanel.panel.classList.toggle("hidden"),
      onHelp: () => this.helpPanel.setVisible(true)
    });
    appRoot.appendChild(this.topBar.bar);
    appRoot.appendChild(this.topBar.opsLog);

    this.controlPanel = new ControlPanel(this);
    appRoot.appendChild(this.controlPanel.panel);
    appRoot.appendChild(this.controlPanel.cameraBar);

    this.layerPanel = new LayerPanel(this);
    appRoot.appendChild(this.layerPanel.panel);

    this.inspector = new ObjectInspector();
    appRoot.appendChild(this.inspector.panel);

    this.perfMonitor = new PerformanceMonitor();
    appRoot.appendChild(this.perfMonitor.panel);

    this.helpPanel = new HelpPanel(() => this.helpPanel.setVisible(false));
    appRoot.appendChild(this.helpPanel.panel);

    this.interaction.onSelect = (result) => this.inspector.show(result);
    this.interaction.onDeselect = () => {
      this.inspector.hide();
      this.field.setSelection(null);
      this.followContainerId = null;
    };
    this.interaction.onDoubleClick = (result) => this.focusSelection(result);
  }

  private bindEvents(): void {
    window.addEventListener("resize", this.onResize);
    window.addEventListener("keydown", this.onKeyDown);

    this.renderManager.onContextLost = () => {
      this.showError(
        "O contexto WebGL foi perdido (driver ou recursos insuficientes). " +
          "Tentando restaurar… recarregue a página se a cena não voltar."
      );
    };
    this.renderManager.onContextRestored = () => {
      document.getElementById("error-overlay")?.classList.add("hidden");
    };
  }

  private onResize = (): void => {
    this.renderManager.resize();
    this.cameraManager.resize();
    this.labelRenderer.setSize(window.innerWidth, window.innerHeight);
  };

  private onKeyDown = (e: KeyboardEvent): void => {
    // Não interfere em campos de entrada (§22).
    const target = e.target as HTMLElement | null;
    if (target && ["INPUT", "SELECT", "TEXTAREA"].includes(target.tagName)) return;

    switch (e.key) {
      case " ":
        e.preventDefault();
        this.simManager.togglePause();
        break;
      case "f":
      case "F": {
        const sel = this.interaction.selected;
        if (sel) this.focusSelection(sel);
        break;
      }
      case "r":
      case "R":
        this.cameraManager.resetView();
        this.controlPanel.setActiveCamera("orbital");
        break;
      case "h":
      case "H":
        this.helpPanel.setVisible(!this.helpPanel.isVisible());
        break;
      case "p":
      case "P":
        this.perfMonitor.setVisible(this.perfMonitor.panel.classList.contains("hidden"));
        break;
      case "1":
        this.setCameraMode("orbital");
        break;
      case "2":
        this.setCameraMode("aerial");
        break;
      case "3":
        this.setCameraMode("isometric");
        break;
      case "4":
        this.setCameraMode("cinematic");
        break;
      case "5":
        this.setCameraMode("follow");
        break;
      case "Escape":
        if (this.cameraManager.mode === "cinematic") {
          this.setCameraMode("orbital");
        } else {
          this.interaction.deselect();
        }
        break;
    }
  };

  // ---------- Ações de câmera/seleção ----------

  private wireEntityActions(): void {
    const cam = this.cameraManager;
    const focus = (obj: THREE.Object3D) => () => cam.focusOn(obj);
    const follow = (obj: THREE.Object3D) => () => {
      this.followContainerId = null;
      cam.setFollowTarget(obj);
      this.controlPanel.setActiveCamera("follow");
    };

    this.ship.onFocus = focus(this.ship.group);
    this.crane.onFocus = focus(this.crane.group);
    this.crane.onFollow = follow(this.crane.group);
    this.crane.onPause = () => this.coordinator.setCraneEnabled(false);
    this.crane.onResume = () => this.coordinator.setCraneEnabled(true);
    this.crane.onReset = () => this.coordinator.resetCrane();

    for (const truck of this.coordinator.trucks) {
      truck.onFocus = focus(truck.group);
      truck.onFollow = follow(truck.group);
      truck.onTogglePause = () => {
        truck.paused = !truck.paused;
        truck.controller.enabled = !truck.paused;
      };
    }
    if (this.coordinator.reachStacker) {
      const rs = this.coordinator.reachStacker;
      rs.onFocus = focus(rs.group);
      rs.onFollow = follow(rs.group);
      rs.onTogglePause = () => {
        rs.paused = !rs.paused;
        rs.controller.enabled = !rs.paused;
      };
    }
    if (this.coordinator.forklift) {
      const fl = this.coordinator.forklift;
      fl.onFocus = focus(fl.group);
      fl.onFollow = follow(fl.group);
      fl.onTogglePause = () => {
        fl.paused = !fl.paused;
        fl.controller.enabled = !fl.paused;
      };
    }
    if (this.coordinator.tugboat) {
      const tug = this.coordinator.tugboat;
      tug.onFocus = focus(tug.group);
      tug.onFollow = follow(tug.group);
      tug.onTogglePause = () => {
        tug.paused = !tug.paused;
        tug.controller.enabled = !tug.paused;
      };
    }
  }

  private focusSelection(result: SelectionResult): void {
    if (result.info.getFocus) {
      const focus = result.info.getFocus();
      if (focus) {
        this.cameraManager.focusOnPoint(focus.position, focus.size);
        return;
      }
    }
    this.cameraManager.focusOn(result.object);
  }

  private focusContainer(id: string): void {
    const pos = new THREE.Vector3();
    if (this.field.getContainerWorld(id, pos)) {
      this.cameraManager.focusOnPoint(pos, 12);
    }
  }

  // ---------- UIActions (§16.3) ----------

  playPause(): void {
    this.simManager.togglePause();
  }

  reset(): void {
    this.regenerate(sceneConfig.seed);
  }

  setSpeed(speed: SimulationSpeed): void {
    this.simManager.setSpeed(speed);
    sceneConfig.simulation.speed = speed;
  }

  setHour(hour: number): void {
    this.dayNight.setHour(hour);
    sceneConfig.environment.hour = hour;
    this.bus.emit("TIME_CHANGED", hour);
  }

  setAutoCycle(on: boolean): void {
    this.dayNight.setAutoCycle(on);
    sceneConfig.environment.dayNightAutoCycle = on;
  }

  setCycleSpeed(v: number): void {
    this.dayNight.setCycleSpeed(v);
    sceneConfig.environment.dayNightCycleSpeed = v;
  }

  setWeather(kind: WeatherKind): void {
    this.weather.setKind(kind);
    sceneConfig.environment.weather = kind;
    this.bus.emit("WEATHER_CHANGED", kind);
  }

  setWind(speed: number): void {
    this.weather.setWind(speed);
    sceneConfig.environment.windSpeed = speed;
  }

  setFogEnabled(on: boolean): void {
    this.weather.setFogEnabled(on);
    sceneConfig.environment.fogEnabled = on;
  }

  setFogDensity(d: number): void {
    this.weather.setFogDensity(d);
  }

  setVehiclesEnabled(on: boolean): void {
    sceneConfig.simulation.vehiclesEnabled = on;
  }

  setCraneEnabled(on: boolean): void {
    this.coordinator.setCraneEnabled(on);
    sceneConfig.simulation.craneEnabled = on;
  }

  setWaterAnimation(on: boolean): void {
    sceneConfig.environment.waterAnimation = on;
  }

  setShadows(on: boolean): void {
    sceneConfig.rendering.shadows = on;
    this.renderManager.setShadows(on);
    this.lighting.setShadowsWanted(on);
  }

  setBloom(on: boolean): void {
    sceneConfig.rendering.bloom = on;
    this.renderManager.setBloom(on);
  }

  setQuality(profile: QualityProfile): void {
    sceneConfig.quality = profile;
    this.renderManager.setProfile(profile);
    this.lighting.setProfile(profile);
    this.bus.emit("QUALITY_CHANGED", profile);
  }

  regenerate(seed: number): void {
    if (this.disposed) return;
    sceneConfig.seed = seed;
    this.teardownScenario();
    this.buildScenario(seed);
    this.bus.emit("SCENARIO_REGENERATED", seed);
    this.simManager.start();
  }

  private teardownScenario(): void {
    // Descarta coordenador, field, fumaça, rótulos e trajetórias.
    this.coordinator.dispose();
    this.field.dispose();
    this.sceneManager.scene.remove(this.smokeShip.points);
    this.smokeShip.dispose();
    if (this.smokeTug) {
      this.sceneManager.scene.remove(this.smokeTug.points);
      this.smokeTug.dispose();
      this.smokeTug = null;
    }
    for (const line of this.routeLines) {
      line.geometry.dispose();
      (line.material as THREE.Material).dispose();
    }
    this.routeLines = [];
    if (this.routeGroup) {
      this.sceneManager.scene.remove(this.routeGroup);
      this.routeGroup = null;
    }
    for (const label of this.labelObjects) {
      label.element.remove();
      label.parent?.remove(label);
    }
    this.labelObjects = [];

    // Limpa layers do cenário (descarte recursivo de geometrias/materiais).
    for (const layer of this.sceneManager.layerNames()) {
      this.sceneManager.clearLayer(layer);
    }
    this.sceneManager.scene.remove(this.sky.group);
    this.sky.dispose();

    // Fábricas: texturas, materiais e geometrias da geração anterior.
    this.materials.dispose();
    this.textures.dispose();
    this.geometries.dispose();

    this.interaction.deselect();
    this.inspector.hide();
  }

  setLayerVisible(layer: LayerName, visible: boolean): void {
    this.sceneManager.setLayerVisible(layer, visible);
    this.bus.emit("LAYER_TOGGLED", { layer, visible });
  }

  setCameraMode(mode: CameraMode): void {
    this.cameraManager.setMode(mode);
    this.controlPanel.setActiveCamera(mode);
    if (mode === "follow") {
      // Segue a seleção atual, se acompanhável; senão o contêiner do guindaste.
      const sel = this.interaction.selected;
      if (sel?.info.followable) {
        if (sel.info.getFocus && sel.object instanceof THREE.InstancedMesh) {
          // Contêiner: usa proxy que segue a instância.
          this.followContainerId = this.extractContainerId(sel);
          this.cameraManager.setFollowTarget(this.containerFollowProxy);
        } else {
          this.cameraManager.setFollowTarget(sel.object);
        }
      }
    } else {
      this.followContainerId = null;
    }
  }

  private extractContainerId(result: SelectionResult): string | null {
    // O nome vem de "CONTÊINER PRTU 123456"; recuperamos o id pelo matcher.
    const name = result.info.name;
    if (!name.startsWith("CONTÊINER ")) return null;
    const id = name.slice("CONTÊINER ".length);
    return this.coordinator.manager.get(id) ? id : null;
  }

  setLabelsVisible(on: boolean): void {
    this.labelsVisible = on;
    this.applyLabelVisibility();
  }

  setRoutesVisible(on: boolean): void {
    this.routesVisible = on;
    this.applyRouteVisibility();
  }

  setWireframe(on: boolean): void {
    this.sceneManager.scene.traverse((obj) => {
      const mesh = obj as THREE.Mesh;
      const mat = mesh.material as THREE.Material | THREE.Material[] | undefined;
      if (!mat) return;
      const list = Array.isArray(mat) ? mat : [mat];
      for (const mm of list) {
        if ((mm as THREE.MeshStandardMaterial).isMeshStandardMaterial) {
          (mm as THREE.MeshStandardMaterial).wireframe = on;
        }
      }
    });
  }

  toggleFullscreen(): void {
    if (document.fullscreenElement) {
      document.exitFullscreen().catch(() => undefined);
    } else {
      document.documentElement.requestFullscreen().catch(() => undefined);
    }
  }

  showHelp(show: boolean): void {
    this.helpPanel.setVisible(show);
  }

  showPerf(show: boolean): void {
    this.perfMonitor.setVisible(show);
  }

  // ---------- Rótulos e trajetórias ----------

  private addLabel(text: string, parent: THREE.Object3D, offset: THREE.Vector3): void {
    const div = document.createElement("div");
    div.className = "label3d";
    div.textContent = text;
    const label = new CSS2DObject(div);
    label.position.copy(offset);
    label.visible = this.labelsVisible;
    parent.add(label);
    this.labelObjects.push(label);
  }

  private buildLabels(): void {
    this.addLabel("NAVIO — MV AURORA PRT", this.ship.group, new THREE.Vector3(0, 32, 0));
    this.addLabel("GUINDASTE STS-01", this.crane.group, new THREE.Vector3(0, 62, 0));
    this.addLabel("PÁTIO DE CONTÊINERS", this.sceneManager.scene, new THREE.Vector3(0, 16, 91));
    this.addLabel("ÁREA DE TRANSFERÊNCIA", this.sceneManager.scene, new THREE.Vector3(0, 12, 33));
    this.addLabel("ARMAZÉM PRT-01", this.warehouse.group, new THREE.Vector3(0, 18, 0));
    this.addLabel("ADMINISTRAÇÃO", this.adminBuilding.group, new THREE.Vector3(0, 15, 0));
    this.addLabel("PORTARIA", this.gate.group, new THREE.Vector3(0, 8, 0));
    if (this.coordinator.tugboat) {
      this.addLabel("REBOCADOR PRT-TUG 01", this.coordinator.tugboat.group, new THREE.Vector3(0, 12, 0));
    }
    if (this.coordinator.reachStacker) {
      this.addLabel("REACH STACKER", this.coordinator.reachStacker.group, new THREE.Vector3(0, 8, 0));
    }
    if (this.coordinator.forklift) {
      this.addLabel("EMPILHADEIRA", this.coordinator.forklift.group, new THREE.Vector3(0, 5, 0));
    }
    this.addLabel("BERÇO 01", this.sceneManager.scene, new THREE.Vector3(-95, 12, 2));
  }

  private applyLabelVisibility(): void {
    for (const label of this.labelObjects) label.visible = this.labelsVisible;
  }

  private buildRouteLines(): void {
    const group = new THREE.Group();
    group.name = "routeLines";
    group.userData.noPick = true;
    const colors = [0x35c4e8, 0xe8b535, 0x46c46e, 0xe05252];
    this.coordinator.routes.all().forEach((route, i) => {
      const points = route.curve.getPoints(160);
      // Levanta levemente as trajetórias sobre o piso.
      for (const p of points) p.y += 0.35;
      const geo = new THREE.BufferGeometry().setFromPoints(points);
      const mat = new THREE.LineBasicMaterial({
        color: colors[i % colors.length],
        transparent: true,
        opacity: 0.85
      });
      const line = new THREE.Line(geo, mat);
      line.visible = this.routesVisible;
      group.add(line);
      this.routeLines.push(line);
    });
    this.routeGroup = group;
    this.sceneManager.scene.add(group);
  }

  private applyRouteVisibility(): void {
    for (const line of this.routeLines) line.visible = this.routesVisible;
  }

  // ---------- Loop principal ----------

  start(): void {
    this.renderManager.renderer.setAnimationLoop((nowMs) => this.frame(nowMs));
  }

  private frame(nowMs: number): void {
    if (this.disposed) return;
    const sim = this.simManager;
    sim.update(nowMs);

    const dt = sim.realDelta; // real (UI/câmera)
    const simDt = sim.simDelta; // escalado pela velocidade da simulação
    const time = sim.simTime;

    // --- Ciclo dia/noite e céu ---
    this.dayNight.update(simDt);
    const skyState = this.dayNight.getState();
    const nightTarget = 1 - Math.min(1, Math.max(0, (skyState.sunHeight + 0.18) / 0.2));
    this.nightFactorSmooth += (nightTarget - this.nightFactorSmooth) * Math.min(1, dt * 2);
    // IBL enfraquece à noite (o environment map é de dia).
    this.sceneManager.scene.environmentIntensity = 1.0 - this.nightFactorSmooth * 0.88;

    this.horizonColor.setRGB(...skyState.skyHorizon);
    this.weather.setFogColor(this.horizonColor);
    if (this.weather.getKind() === "rain") {
      this.horizonColor.lerp(this.tmpColor.setRGB(0.45, 0.5, 0.55), 0.55);
    }

    const dim = this.weather.getAmbientDim();
    this.lighting.applySkyState(skyState, this.horizonColor);
    if (dim < 1) {
      // Chuva/neblina escurecem a luz (§13.3).
      this.lighting.sun.intensity *= dim;
      this.lighting.hemi.intensity *= dim;
    }

    const lightsOn = this.lighting.areLightsOn();
    if (lightsOn !== this.coordinator.nightLightsOn) {
      this.coordinator.nightLightsOn = lightsOn;
      this.bus.emit(lightsOn ? "LIGHTS_ENABLED" : "LIGHTS_DISABLED");
    }

    this.sky.applySkyState(skyState, this.nightFactorSmooth);
    this.sky.update(dt, this.weather.windSpeed);

    // Cores da água acompanham o horário.
    const dayFactor = Math.min(1, Math.max(0, (skyState.sunHeight + 0.1) / 0.4));
    this.water.setDeepColor(
      this.tmpColor.copy(this.deepColorNight).lerp(this.deepColorDay, dayFactor)
    );
    this.water.setShallowColor(
      this.tmpColor.copy(this.shallowColorNight).lerp(this.shallowColorDay, dayFactor)
    );
    this.tmpVec.set(...skyState.sunDirection);
    this.water.update(simDt, {
      animate: sceneConfig.environment.waterAnimation,
      windSpeed: this.weather.windSpeed,
      sunDirection: this.tmpVec,
      sunColor: this.tmpColor.setRGB(...skyState.sunColor),
      sunIntensity: skyState.sunIntensity,
      skyColor: this.horizonColor,
      rainBoost: this.weather.getWaterBoost()
    });

    // --- Clima ---
    this.weather.update(dt, this.cameraManager.controls.target);

    // --- Simulação operacional ---
    this.coordinator.nightLightsOn = lightsOn;
    this.coordinator.update(simDt, time);
    this.ship.update(simDt, lightsOn);

    // --- Luzes e animações auxiliares ---
    this.lightTowers.setFixturesOn(lightsOn);
    this.lightTowers.update(time);
    this.warehouse.setNightLights(lightsOn);
    this.adminBuilding.setNightLights(lightsOn);
    this.gate.setNightLights(lightsOn);
    for (const truck of this.coordinator.trucks) truck.setNightLights(lightsOn);
    this.props.update(simDt, time, this.weather.windSpeed, lightsOn);

    // --- Fumaça (§13.2) ---
    const windVec = this.tmpVec.set(
      this.weather.windSpeed * 5,
      0,
      this.weather.windSpeed * 1.6
    );
    this.smokeShip.setOrigin(this.getAnchorWorld(this.ship.getSmokeAnchor(), this.smokeOrigin));
    this.smokeShip.setWind(windVec);
    this.smokeShip.update(simDt);
    if (this.smokeTug && this.coordinator.tugboat) {
      this.smokeTug.setOrigin(
        this.coordinator.tugboat.getSmokeAnchorWorld(this.smokeOrigin)
      );
      this.smokeTug.setWind(windVec);
      this.smokeTug.update(simDt);
    }

    // --- Proxy de acompanhamento de contêiner ---
    if (this.followContainerId) {
      const pos = new THREE.Vector3();
      if (this.field.getContainerWorld(this.followContainerId, pos)) {
        this.containerFollowProxy.position.copy(pos);
      }
    }

    // --- Câmeras e seleção ---
    this.cameraManager.update(dt);
    this.interaction.refreshHighlight();
    this.inspector.update(dt);
    this.renderManager.setCamera(this.cameraManager.activeCamera);

    // --- Render ---
    this.renderManager.render();
    if (this.labelsVisible) {
      this.labelRenderer.render(this.sceneManager.scene, this.cameraManager.activeCamera);
    }

    // --- UI ---
    this.topBar.setState(sim.state);
    this.controlPanel.setPlaying(sim.state === "RUNNING");
    this.fpsTimer += dt;
    if (this.fpsTimer > 0.5) {
      this.fpsTimer = 0;
      this.topBar.setFps(this.renderManager.getStats().fps);
    }
    this.timeDisplayTimer += dt;
    if (this.timeDisplayTimer > 0.25) {
      this.timeDisplayTimer = 0;
      if (this.dayNight.autoCycle) this.controlPanel.setTimeDisplay(this.dayNight.hour);
    }
    this.perfMonitor.update(
      this.renderManager.getStats(),
      this.renderManager.getProfile(),
      dt
    );

    if (!this.firstFrameDone) {
      this.firstFrameDone = true;
      this.onFirstFrame();
    }
  }

  private getAnchorWorld(anchor: THREE.Object3D, out: THREE.Vector3): THREE.Vector3 {
    anchor.updateWorldMatrix(true, false);
    return out.setFromMatrixPosition(anchor.matrixWorld);
  }

  private onFirstFrame(): void {
    // Esconde o overlay de carregamento com fade.
    const overlay = document.getElementById("loading-overlay");
    if (overlay) {
      overlay.classList.add("fade-out");
      setTimeout(() => overlay.remove(), 600);
    }
    this.readyResolve?.();
  }

  private showError(message: string): void {
    const overlay = document.getElementById("error-overlay");
    const msg = document.getElementById("error-message");
    if (msg) msg.textContent = message;
    overlay?.classList.remove("hidden");
    document.getElementById("loading-overlay")?.classList.add("hidden");
  }

  dispose(): void {
    this.disposed = true;
    this.renderManager.renderer.setAnimationLoop(null);
    window.removeEventListener("resize", this.onResize);
    window.removeEventListener("keydown", this.onKeyDown);
    this.teardownScenario();
    this.water.dispose();
    this.weather.dispose();
    this.environment?.dispose();
    this.cameraManager.dispose();
    this.interaction.dispose();
    this.renderManager.dispose();
    this.bus.clear();
  }
}