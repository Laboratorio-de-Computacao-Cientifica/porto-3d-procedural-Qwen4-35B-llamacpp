import * as THREE from "three";
import { ContainerManager } from "./ContainerManager";
import { CraneController, type CraneTask } from "./CraneController";
import { RouteManager } from "./RouteManager";
import { VehicleFleet } from "./VehicleController";
import { ContainerField } from "../entities/container/ContainerField";
import { Crane, cranePhaseNames } from "../entities/crane/Crane";
import { Ship } from "../entities/ship/Ship";
import { Truck } from "../entities/vehicles/Truck";
import { ReachStacker } from "../entities/vehicles/ReachStacker";
import { Forklift } from "../entities/vehicles/Forklift";
import { Tugboat } from "../entities/vehicles/Tugboat";
import { GateComplex } from "../entities/buildings/GateComplex";
import { layout } from "../config/layout";
import { containerPalette, sceneConfig, type SimulationSpeed } from "../config/sceneConfig";
import { SeededRandom } from "../procedural/SeededRandom";
import type { EventBus } from "../core/EventBus";
import { GeometryFactory } from "../procedural/GeometryFactory";
import { MaterialFactory } from "../procedural/MaterialFactory";
import { containerDimensions, type ContainerType } from "../types";

/**
 * Coordena a operação portuária: liga ContainerManager (dados),
 * CraneController (FSM pura), Crane/ContainerField (visual), frota de
 * veículos e a portaria. Emite eventos operacionais (§17.3) e mantém os
 * contadores exibidos na UI (§17.4). Toda a lógica usa tempo decorrido.
 */
export class PortCoordinator {
  readonly manager: ContainerManager;
  readonly controller: CraneController;
  readonly routes = new RouteManager();
  readonly crane: Crane;
  readonly trucks: Truck[] = [];

  reachStacker: ReachStacker | null = null;
  forklift: Forklift | null = null;
  tugboat: Tugboat | null = null;
  gate: GateComplex | null = null;
  nightLightsOn = false;

  private fleet = new VehicleFleet();
  private bus: EventBus;
  private field: ContainerField;
  private ship: Ship;
  private geometries: GeometryFactory;
  private materials: MaterialFactory;

  private simSpeed: () => SimulationSpeed;
  private rng: SeededRandom;

  // Estado do ciclo atual do guindaste.
  private currentTask: CraneTask | null = null;
  private loadSlot: { row: number; col: number } | null = null;
  private carriedId: string | null = null;

  private spreaderWorld = new THREE.Vector3();
  private cargoWorld = new THREE.Vector3();
  private gateOpen = false;

  constructor(opts: {
    bus: EventBus;
    field: ContainerField;
    ship: Ship;
    crane: Crane;
    geometries: GeometryFactory;
    materials: MaterialFactory;
    seed: number;
    getSpeed: () => SimulationSpeed;
  }) {
    this.bus = opts.bus;
    this.field = opts.field;
    this.ship = opts.ship;
    this.crane = opts.crane;
    this.geometries = opts.geometries;
    this.materials = opts.materials;
    this.simSpeed = opts.getSpeed;
    this.rng = new SeededRandom(opts.seed ^ 0xc0ffee);

    // --- Inventário de contêineres (§7.4) ---
    this.manager = new ContainerManager(
      sceneConfig.ship.containerRows,
      sceneConfig.ship.containerColumns,
      sceneConfig.ship.containerLevels,
      sceneConfig.yard.rows,
      sceneConfig.yard.columns,
      sceneConfig.yard.maxStackHeight,
      layout.staging.cols,
      layout.staging.levels
    );
    this.manager.populate(opts.seed, sceneConfig.yard.containerCount);

    // Contêineres decorativos em metade dos reboques dos caminhões.
    for (let i = 0; i < sceneConfig.vehicles.trucks; i++) {
      if (i % 2 !== 0) continue;
      const id = `TRK-CARGO-${i}`;
      const type: ContainerType = this.rng.chance(0.5) ? "40ft" : "20ft";
      this.manager.containers.set(id, {
        id,
        type,
        color: this.rng.pick(containerPalette),
        location: "truck",
        position: { x: 0, y: 0, z: 0 },
        status: "stored"
      });
    }
    this.field.bindManager(this.manager);

    // --- Guindaste STS (§6) ---
    this.controller = new CraneController({
      homeGantry: layout.crane.homeGantry,
      homeTrolley: layout.crane.homeTrolley,
      homeHoist: layout.crane.homeHoist,
      safetyHoist: layout.crane.safetyHoist,
      trolleyMin: layout.crane.trolleyMin,
      trolleyMax: layout.crane.trolleyMax,
      hoistMin: 4,
      hoistMax: 56
    });
    this.crane.bindController(this.controller);
    this.crane.setInfoProviders({
      phaseName: () => cranePhaseNames[this.controller.phase],
      speed: () => this.simSpeed(),
      containerId: () => this.currentTask?.containerId ?? null
    });
    this.controller.onEvent = (type, payload) => this.onCraneEvent(type, payload);

    // --- Rotas e frota (§10.4) ---
    this.buildRoutes();
    this.buildFleet(opts.seed);

    this.ship.setContainerCountProvider(() => this.manager.countByLocation().ship);

    // Agenda o primeiro ciclo: a FSM começa em "idle" e só passa a
    // agendar sozinha após uma transição de retorno, então dispara aqui.
    this.scheduleNextTask();

    this.bus.emit("CRANE_STARTED", "inicialização");
  }

  // ---------- Rotas ----------

  private buildRoutes(): void {
    // Circuito dos caminhões: portaria → via sul → perimetrais → staging.
    this.routes.addRoute({
      name: "Circuito Caminhões",
      points: layout.truckRoute.map(([x, z]) => new THREE.Vector3(x, layout.land.topY, z)),
      loop: true,
      speed: 9,
      stops: [
        { u: 6 / 12, dwell: 5, label: "Staging — movimentação" },
        { u: 4 / 12, dwell: 3.5, label: "Pátio — descarga" }
      ]
    });
    // Reach stacker: corredor do pátio (vai e volta).
    this.routes.addRoute({
      name: "Corredor do Pátio",
      points: [
        new THREE.Vector3(-100, layout.land.topY, layout.roads.yardLaneZ),
        new THREE.Vector3(0, layout.land.topY, layout.roads.yardLaneZ),
        new THREE.Vector3(100, layout.land.topY, layout.roads.yardLaneZ)
      ],
      loop: false,
      speed: 5
    });
    // Empilhadeira: maniobra junto às docas do armazém.
    this.routes.addRoute({
      name: "Docas do Armazém",
      points: [
        new THREE.Vector3(-72, layout.land.topY, 140),
        new THREE.Vector3(-55, layout.land.topY, 137),
        new THREE.Vector3(-38, layout.land.topY, 140)
      ],
      loop: false,
      speed: 2.5
    });
    // Rebocador: área delimitada do mar (§9.3), sem cruzar o navio.
    this.routes.addRoute({
      name: "Giro do Rebocador",
      points: layout.tugRoute.map(([x, z]) => new THREE.Vector3(x, 0, z)),
      loop: true,
      speed: 2.6
    });
  }

  private buildFleet(seed: number): void {
    const g = this.geometries;
    const m = this.materials;

    // Caminhões (§10.1).
    const truckRoute = this.routes.get("Circuito Caminhões");
    for (let i = 0; i < sceneConfig.vehicles.trucks; i++) {
      const vc = this.fleet.add({
        route: truckRoute,
        routes: this.routes,
        baseSpeed: 8.5 + this.rng.range(-1, 1.5),
        wheelRadius: 0.55,
        startU: i / sceneConfig.vehicles.trucks,
        loop: true
      });
      vc.onArrive = (label) => this.bus.emit("TRUCK_ARRIVED", { vehicle: i, label });
      vc.onDepart = () => this.bus.emit("TRUCK_DEPARTED", { vehicle: i });
      this.trucks.push(new Truck(g, m, vc, i, seed, i % 2 === 0));
    }
    this.fleet.link();

    // Reach stacker (§10.3).
    if (sceneConfig.vehicles.reachStackers > 0) {
      const vc = this.fleet.add({
        route: this.routes.get("Corredor do Pátio"),
        routes: this.routes,
        baseSpeed: 5,
        wheelRadius: 1.05,
        loop: false
      });
      this.reachStacker = new ReachStacker(g, m, vc);
    }

    // Empilhadeira (§10.2).
    if (sceneConfig.vehicles.forklifts > 0) {
      const vc = this.fleet.add({
        route: this.routes.get("Docas do Armazém"),
        routes: this.routes,
        baseSpeed: 2.5,
        wheelRadius: 0.42,
        loop: false
      });
      this.forklift = new Forklift(g, m, vc);
    }

    // Rebocador (§9.3).
    if (sceneConfig.simulation.tugboatEnabled) {
      const vc = this.fleet.add({
        route: this.routes.get("Giro do Rebocador"),
        routes: this.routes,
        baseSpeed: 2.6,
        wheelRadius: 1,
        loop: true
      });
      this.tugboat = new Tugboat(g, m, vc);
    }
  }

  setGate(gate: GateComplex): void {
    this.gate = gate;
  }

  // ---------- Eventos de contêineres / guindaste ----------

  private onCraneEvent(type: string, payload: unknown): void {
    if (type === "picked") {
      const id = payload as string;
      this.carriedId = id;
      const data = this.manager.get(id);
      if (!data) return;
      if (this.currentTask?.direction === "discharge") {
        this.manager.removeFromShip(id); // location → "crane"
      } else {
        this.manager.removeFromStaging(id);
        data.location = "crane";
        data.status = "moving";
      }
      this.bus.emit("CONTAINER_PICKED", id);
      this.field.syncStatic();
    } else if (type === "dropped") {
      const id = payload as string;
      const task = this.currentTask;
      if (task?.direction === "discharge") {
        // Staging tem prioridade; cheio → expede para o pátio.
        const placed = this.manager.placeInStaging(id) ?? this.manager.placeInYard(id);
        if (!placed) {
          // Pátio também cheio: devolve ao navio (evita perda de contêiner).
          const data = this.manager.get(id);
          if (data) {
            data.location = "ship";
            data.status = "stored";
          }
        }
      } else if (this.loadSlot) {
        this.manager.placeOnShip(id, this.loadSlot.row, this.loadSlot.col);
      }
      this.field.clearDynamic(id);
      this.field.syncStatic();
      this.carriedId = null;
      this.bus.emit("CONTAINER_DROPPED", id);
    } else if (type === "cycleComplete") {
      this.currentTask = null;
      this.loadSlot = null;
      this.bus.emit("CRANE_RESET", payload);
    } else if (type === "phase") {
      // Ao voltar a ocioso, agenda o próximo ciclo (modo demonstração).
      if (payload === "idle" && sceneConfig.simulation.craneEnabled) {
        this.scheduleNextTask();
      }
    }
  }

  /** Decide o próximo ciclo: embarque (staging→navio) ou descarga (navio→staging). */
  scheduleNextTask(): void {
    if (!sceneConfig.simulation.craneEnabled) return;
    const data = this.manager;
    const shipPick = data.findShipPick();
    const stagingPick = data.findStagingPick();
    const shipDrop = data.findShipDropSlot();

    // Prioridade: esvaziar o staging para o navio quando houver espaço.
    if (stagingPick && shipDrop) {
      const cont = data.get(stagingPick.id)!;
      this.loadSlot = { row: shipDrop.row, col: shipDrop.col };
      this.currentTask = {
        containerId: stagingPick.id,
        from: Crane.stagingSlotTask(stagingPick.col, stagingPick.level, cont.type),
        to: Crane.shipSlotTask(shipDrop.row, shipDrop.col, shipDrop.level, cont.type),
        direction: "loading"
      };
      this.controller.setTask(this.currentTask);
      return;
    }

    if (shipPick) {
      const cont = data.get(shipPick.id)!;
      const stagingDrop = data.findStagingDrop();
      const target = stagingDrop ?? { col: 0, level: layout.staging.levels - 1 };
      this.loadSlot = null;
      this.currentTask = {
        containerId: shipPick.id,
        from: Crane.shipSlotTask(shipPick.row, shipPick.col, shipPick.level, cont.type),
        to: Crane.stagingSlotTask(target.col, target.level, cont.type),
        direction: "discharge"
      };
      this.controller.setTask(this.currentTask);
    }
    // Se navio e staging estiverem vazios, nada a fazer (ocioso).
  }

  // ---------- Atualização por frame ----------

  update(simDelta: number, simTime: number): void {
    // Guindaste: FSM + visual (cabos, spreader, rodas, luzes).
    this.controller.update(simDelta);
    this.crane.update(this.controller.getPose(), simDelta, simTime);

    // Contêiner içado: única representação é a instância do field,
    // seguindo o spreader a cada frame. O offset 0,35 m alinha o topo do
    // contêiner aos twistlocks, evitando salto no acoplamento.
    if (this.carriedId) {
      const data = this.manager.get(this.carriedId);
      if (data) {
        this.crane.getSpreaderWorld(this.spreaderWorld);
        const h = containerDimensions[data.type].h;
        this.cargoWorld.copy(this.spreaderWorld);
        this.cargoWorld.y -= 0.35 + h / 2;
        this.field.setDynamic(this.carriedId, this.cargoWorld);
      }
    }

    // Frota de veículos (cinemática sobre rotas).
    if (sceneConfig.simulation.vehiclesEnabled) {
      this.fleet.update(simDelta);
    }
    for (const truck of this.trucks) {
      truck.applyPose(truck.controller.getPose());
      if (truck.cargoContainerId) {
        truck.getCargoWorld(this.cargoWorld);
        this.field.setDynamic(truck.cargoContainerId, this.cargoWorld);
      }
    }
    if (this.reachStacker) {
      this.reachStacker.applyPose(this.reachStacker.controller.getPose());
      this.reachStacker.update(simDelta);
    }
    if (this.forklift) {
      this.forklift.applyPose(this.forklift.controller.getPose());
      this.forklift.update(simDelta);
    }
    if (this.tugboat) {
      this.tugboat.applyPose(this.tugboat.controller.getPose());
      this.tugboat.update(simDelta, this.nightLightsOn);
    }

    // Portaria: cancela abre com caminhão próximo (§11.3).
    if (this.gate) {
      let nearest = Infinity;
      for (const truck of this.trucks) {
        nearest = Math.min(nearest, truck.group.position.distanceTo(this.gate.barrierWorld));
      }
      const shouldOpen = nearest < 16;
      if (shouldOpen !== this.gateOpen) {
        this.gateOpen = shouldOpen;
        this.gate.setBarrierOpen(shouldOpen);
        this.bus.emit(shouldOpen ? "GATE_OPENED" : "GATE_CLOSED");
      }
      this.gate.update(simDelta);
    }

    // Campo de contêineres: balanço do navio + posições dinâmicas.
    this.field.update(this.ship.getMotion());
  }

  /** Estatísticas reais para a UI (§17.4) — nenhum valor fictício. */
  getStats() {
    const counts = this.manager.countByLocation();
    return {
      totalContainers: this.manager.containers.size,
      shipContainers: counts.ship,
      yardContainers: counts.yard,
      craneContainers: counts.crane,
      moved: this.manager.movedCount,
      cycles: this.controller.cyclesCompleted,
      cranePhase: cranePhaseNames[this.controller.phase],
      craneBusy: this.controller.isBusy(),
      vehiclesInOperation:
        this.trucks.length +
        (this.reachStacker ? 1 : 0) +
        (this.forklift ? 1 : 0) +
        (this.tugboat ? 1 : 0)
    };
  }

  setCraneEnabled(enabled: boolean): void {
    this.controller.enabled = enabled;
    this.bus.emit(enabled ? "CRANE_RESUMED" : "CRANE_PAUSED");
  }

  resetCrane(): void {
    if (this.carriedId) {
      const data = this.manager.get(this.carriedId);
      if (data && this.currentTask?.direction === "discharge") {
        data.location = "ship";
        data.status = "stored";
      }
      this.field.clearDynamic(this.carriedId);
      this.carriedId = null;
    }
    this.currentTask = null;
    this.loadSlot = null;
    this.controller.reset();
    this.field.syncStatic();
    this.bus.emit("CRANE_RESET");
  }

  dispose(): void {
    this.trucks.length = 0;
    this.manager.containers.clear();
  }
}