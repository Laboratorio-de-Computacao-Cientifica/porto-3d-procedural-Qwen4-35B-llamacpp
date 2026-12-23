import * as THREE from "three";
import { layout } from "../../config/layout";
import { MaterialFactory } from "../../procedural/MaterialFactory";
import { GeometryFactory } from "../../procedural/GeometryFactory";
import { containerDimensions, type ContainerType } from "../../types";
import type { CraneController, CranePhase, CranePose } from "../../simulation/CraneController";
import type { SelectableInfo } from "../../core/InteractionManager";

/** Nomes em pt-BR das fases da FSM (§6.3) para o painel. */
export const cranePhaseNames: Record<CranePhase, string> = {
  idle: "Aguardando",
  positionGantry: "Posicionando portal",
  position: "Posicionando trolley",
  lower: "Descendo spreader",
  couple: "Acoplando contêiner",
  hoist: "Elevando carga",
  travel: "Transportando",
  lowerLoad: "Descendo carga",
  deposit: "Depositando",
  uncouple: "Desacoplando",
  raise: "Recolhendo mecanismo",
  return: "Retornando"
};

/**
 * Guindaste ship-to-shore procedural (memorial.txt §6).
 *
 * Hierarquia: portal (pernas + vigas + treliças) → lança → trolley →
 * cabos → spreader → contêiner. A pose vem do CraneController (FSM pura);
 * aqui ela é aplicada à cena com cabos conectados e rodas girando.
 */
export class Crane {
  /** Grupo raiz: move ao longo dos trilhos (eixo X = gantry). */
  readonly group = new THREE.Group();
  /** Trolley: move ao longo da lança (eixo Z local). */
  readonly trolley = new THREE.Group();

  private geometries: GeometryFactory;
  private materials: MaterialFactory;

  private cableMeshes: THREE.Mesh[] = [];
  private spreader = new THREE.Group();
  private carriedContainer: THREE.Mesh | null = null;
  private carriedMaterial: THREE.MeshStandardMaterial | null = null;
  private warningLights: THREE.Mesh[] = [];
  private wheelMeshes: THREE.Mesh[] = [];
  private lastGantryX = 0;

  private controller: CraneController | null = null;
  private phaseNameProvider: (() => string) | null = null;
  private speedProvider: (() => number) | null = null;
  private containerIdProvider: (() => string | null) | null = null;

  constructor(geometries: GeometryFactory, materials: MaterialFactory) {
    this.geometries = geometries;
    this.materials = materials;
    this.group.name = "crane";
    this.group.position.set(0, layout.land.topY, layout.crane.originZ);

    this.buildPortal();
    this.buildBoom();
    this.buildTrolleyAndSpreader();
    this.buildMachineryHouse();
    this.buildSafetyDetails();

    this.group.userData.selectable = this.buildSelectable();
  }

  bindController(controller: CraneController): void {
    this.controller = controller;
  }

  setInfoProviders(opts: {
    phaseName: () => string;
    speed: () => number;
    containerId: () => string | null;
  }): void {
    this.phaseNameProvider = opts.phaseName;
    this.speedProvider = opts.speed;
    this.containerIdProvider = opts.containerId;
  }

  // ---------- Portal estrutural (§6.1) ----------

  private buildPortal(): void {
    const g = this.geometries;
    const m = this.materials;
    const craneYellow = m.paintedSteel(0xd78a24, 0.6, 0.42);
    const legH = layout.crane.legTopY - layout.land.topY; // 38 m acima do cais
    const gauge = layout.crane.gauge; // 20 m entre trilhos

    // Quatro pernas (colunas de caixa) + treliças diagonais entre elas.
    for (const sx of [-8, 8]) {
      for (const sz of [-gauge / 2, gauge / 2]) {
        const leg = new THREE.Mesh(g.box(1.6, legH, 1.6), craneYellow);
        leg.position.set(sx, legH / 2, sz);
        leg.castShadow = true;
        this.group.add(leg);

        // Baliza de aviso no topo de cada perna.
        const lampMat = new THREE.MeshStandardMaterial({
          color: 0x111111,
          emissive: 0xffa030,
          emissiveIntensity: 1.6,
          roughness: 0.4
        });
        const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.3, 8, 6), lampMat);
        lamp.position.set(sx, legH + 0.6, sz);
        this.group.add(lamp);
        this.warningLights.push(lamp);
      }
    }

    // Vigas transversais (portais) amarrando as pernas.
    for (const sx of [-8, 8]) {
      for (const y of [legH * 0.45, legH * 0.92]) {
        const beam = new THREE.Mesh(g.box(1.2, 1.4, gauge + 1.6), craneYellow);
        beam.position.set(sx, y, 0);
        beam.castShadow = true;
        this.group.add(beam);
      }
    }

    // Contraventamento diagonal nas faces laterais (treliça).
    const a = new THREE.Vector3();
    const b = new THREE.Vector3();
    for (const sx of [-8, 8]) {
      const bays = 4;
      for (let i = 0; i < bays; i++) {
        const y0 = (i / bays) * legH * 0.92 + 1;
        const y1 = ((i + 1) / bays) * legH * 0.92 + 1;
        a.set(sx, y0, -gauge / 2);
        b.set(sx, y1, gauge / 2);
        this.group.add(g.bar(a, b, 0.4, craneYellow));
        a.set(sx, y0, gauge / 2);
        b.set(sx, y1, -gauge / 2);
        this.group.add(g.bar(a, b, 0.4, craneYellow));
      }
    }

    // Vigas longitudinais (conectam as duas metades do portal).
    for (const sz of [-gauge / 2, gauge / 2]) {
      const longitudinal = new THREE.Mesh(g.ibeam(17.6, 1.6, 1.2, 0.25, 0.2), craneYellow);
      longitudinal.position.set(-8.8, legH * 0.92, sz);
      longitudinal.rotation.y = 0;
      this.group.add(longitudinal);
      const longitudinal2 = longitudinal.clone();
      longitudinal2.position.x = 8.8;
      this.group.add(longitudinal2);
    }

    // Bogies (rodas de deslocamento). Os trilhos fixos de 250 m pertencem
    // à infraestrutura (Quay.ts) — não ao grupo, que se desloca.
    for (const sz of [-gauge / 2, gauge / 2]) {
      for (const sx of [-8, 8]) {
        // Bogie: quadro + 4 rodas.
        const bogie = new THREE.Mesh(g.box(4.6, 0.9, 1.2), m.paintedSteel(0x30343a, 0.6, 0.5));
        bogie.position.set(sx, 0.85, sz);
        this.group.add(bogie);
        const wheelGeo = g.wheel(0.55, 0.4);
        for (const wx of [-1.5, 1.5]) {
          for (const wz of [-0.55, 0.55]) {
            const wheel = new THREE.Mesh(wheelGeo, m.paintedSteel(0x22252a, 0.75, 0.35));
            wheel.position.set(sx + wx, 0.55, sz + wz);
            wheel.castShadow = true;
            this.group.add(wheel);
            this.wheelMeshes.push(wheel);
          }
        }
      }
    }
  }

  // ---------- Lança (§6.1/§6.2) ----------

  private buildBoom(): void {
    const g = this.geometries;
    const m = this.materials;
    const yellow = m.paintedSteel(0xd78a24, 0.6, 0.42);
    const legH = layout.crane.legTopY - layout.land.topY;
    const boomY = layout.crane.boomY - layout.land.topY; // altura local do trolley

    // Lança principal: treliça horizontal do lado terra até a proa do mar.
    const boomStart = new THREE.Vector3(0, boomY, 14); // lado terra
    const boomEnd = new THREE.Vector3(0, boomY, -60); // sobre o mar
    const tipHeight = boomY + 9;

    // Cordes superior/inferior da lança (dois planos em A).
    for (const sx of [-3.2, 3.2]) {
      const bottom = g.bar(
        new THREE.Vector3(sx, boomY, 14),
        new THREE.Vector3(sx, boomY, -60),
        0.55,
        yellow
      );
      bottom.castShadow = true;
      this.group.add(bottom);
      const topA = g.bar(
        new THREE.Vector3(sx, boomY + 3.4, 14),
        new THREE.Vector3(sx, boomY + 1.2, -60),
        0.4,
        yellow
      );
      this.group.add(topA);
      // Diagonais da lança.
      const bays = 12;
      for (let i = 0; i < bays; i++) {
        const t0 = i / bays;
        const t1 = (i + 1) / bays;
        const z0 = 14 + (-74) * t0;
        const z1 = 14 + (-74) * t1;
        const yTop0 = boomY + 3.4 - 2.2 * t0;
        const yTop1 = boomY + 3.4 - 2.2 * t1;
        this.group.add(
          g.bar(new THREE.Vector3(sx, boomY, z0), new THREE.Vector3(sx, yTop1, z1), 0.26, yellow)
        );
        this.group.add(
          g.bar(new THREE.Vector3(sx, yTop0, z0), new THREE.Vector3(sx, boomY, z1), 0.26, yellow)
        );
      }
    }
    // Travessas horizontais entre os dois planos.
    for (let i = 0; i <= 12; i++) {
      const t = i / 12;
      const z = 14 - 74 * t;
      const yTop = boomY + 3.4 - 2.2 * t;
      this.group.add(g.bar(new THREE.Vector3(-3.2, yTop, z), new THREE.Vector3(3.2, yTop, z), 0.24, yellow));
      this.group.add(g.bar(new THREE.Vector3(-3.2, boomY, z), new THREE.Vector3(3.2, boomY, z), 0.24, yellow));
    }

    // Torre A (apinho) + tirantes de sustentação da lança.
    const apexY = tipHeight + 4;
    for (const sx of [-3.2, 3.2]) {
      this.group.add(
        g.bar(new THREE.Vector3(sx, boomY + 3, 10), new THREE.Vector3(sx * 0.4, apexY, 2), 0.5, yellow)
      );
      this.group.add(
        g.bar(new THREE.Vector3(sx, boomY + 3, -6), new THREE.Vector3(sx * 0.4, apexY, 2), 0.5, yellow)
      );
    }
    this.group.add(g.bar(new THREE.Vector3(-1.3, apexY, 2), new THREE.Vector3(1.3, apexY, 2), 0.5, yellow));
    // Tirantes (forestay/backstay) da lança.
    for (const sx of [-2.6, 2.6]) {
      this.group.add(
        g.bar(new THREE.Vector3(sx, apexY, 2), new THREE.Vector3(sx, boomY + 1.6, -58), 0.16, m.galvanized())
      );
      this.group.add(
        g.bar(new THREE.Vector3(sx, apexY, 2), new THREE.Vector3(sx, boomY + 2.6, 13), 0.16, m.galvanized())
      );
    }

    // Contrapeso na extremidade terra da lança (§6.1).
    const cwY = boomY + 1.5;
    const cw = new THREE.Mesh(g.box(7.5, 4.2, 5.5), m.paintedSteel(0x55595e, 0.5, 0.6));
    cw.position.set(0, cwY, 12);
    cw.castShadow = true;
    this.group.add(cw);
    const cwFrame = new THREE.Mesh(g.box(8.2, 0.5, 6.2), yellow);
    cwFrame.position.set(0, cwY + 2.3, 12);
    this.group.add(cwFrame);

    // Passarela e corrimão ao longo da lança.
    const walkway = new THREE.Mesh(g.box(1.4, 0.1, 70), m.galvanized());
    walkway.position.set(-4.4, boomY + 0.6, -22);
    this.group.add(walkway);
    const railBoom = new THREE.Mesh(g.railing(70, 1.05, 3), m.galvanized());
    railBoom.position.set(-5.1, boomY + 0.65, -22);
    railBoom.rotation.y = Math.PI / 2;
    this.group.add(railBoom);

    // Escada de acesso (perna boreste).
    const stairs = new THREE.Mesh(g.stairs(1.1, legH * 0.9, 30), m.galvanized());
    stairs.position.set(9.4, 0.4, -gaugeHalf());
    stairs.rotation.y = Math.PI / 2;
    this.group.add(stairs);

    function gaugeHalf(): number {
      return layout.crane.gauge / 2;
    }
  }

  // ---------- Trolley, cabos e spreader (§6.2) ----------

  private buildTrolleyAndSpreader(): void {
    const g = this.geometries;
    const m = this.materials;
    const yellow = m.paintedSteel(0xd78a24, 0.6, 0.42);
    const boomY = layout.crane.boomY - layout.land.topY;

    // Trolley: quadro + cabine de operação suspensa (§6.1).
    const trolleyFrame = new THREE.Mesh(g.box(7.6, 1.1, 4.4), yellow);
    trolleyFrame.position.set(0, boomY + 0.9, 0);
    trolleyFrame.castShadow = true;
    this.trolley.add(trolleyFrame);

    // Cabine de operação (vidro + estrutura), suspensa de um lado.
    const cab = new THREE.Group();
    const cabBody = new THREE.Mesh(g.box(2.6, 2.2, 2.4), m.paintedSteel(0x30343a, 0.5, 0.5));
    cabBody.position.set(0, -1.1, 0);
    cab.add(cabBody);
    const cabGlass = new THREE.Mesh(g.box(2.7, 1.1, 2.5), m.glass());
    cabGlass.position.set(0, -0.9, 0);
    cab.add(cabGlass);
    cab.position.set(-4.6, boomY + 0.4, 0);
    this.trolley.add(cab);

    // Rodas do trolley sobre os trilhos da lança.
    const wheelGeo = g.cylinder(0.32, 0.32, 0.3, 10);
    for (const sx of [-2.6, 2.6]) {
      for (const sz of [-1.5, 1.5]) {
        const w = new THREE.Mesh(wheelGeo, m.paintedSteel(0x22252a, 0.8, 0.3));
        w.rotation.z = Math.PI / 2;
        w.position.set(sx, boomY + 0.2, sz);
        this.trolley.add(w);
        this.wheelMeshes.push(w);
      }
    }

    // Cabos de içamento (4 vias) — atualizados por frame (§6.4).
    // Orientação do contêiner içado: comprimento ao longo de X (igual aos
    // slots do navio/pátio), portanto os cabos ficam nos cantos longos.
    const cableMat = m.paintedSteel(0x1a1c20, 0.7, 0.4);
    const cableGeo = g.unitCylinder(6);
    for (const sx of [-3.2, 3.2]) {
      for (const sz of [-1.05, 1.05]) {
        const cable = new THREE.Mesh(cableGeo, cableMat);
        cable.position.set(sx, 0, sz);
        this.trolley.add(cable);
        this.cableMeshes.push(cable);
      }
    }

    // Spreader telescópico: beams longos ao longo de X + travessas + twistlocks.
    const spreaderMat = m.paintedSteel(0xe8b535, 0.55, 0.45);
    for (const sz of [-1.05, 1.05]) {
      const beam = new THREE.Mesh(g.box(12.6, 0.6, 0.8), spreaderMat);
      beam.position.set(0, 0, sz);
      this.spreader.add(beam);
    }
    for (const sx of [-5.8, 5.8]) {
      const endTie = new THREE.Mesh(g.box(0.7, 0.5, 2.9), spreaderMat);
      endTie.position.set(sx, 0, 0);
      this.spreader.add(endTie);
      // Twistlocks (cabeças de torção) nos cantos.
      for (const sz of [-1.05, 1.05]) {
        const lock = new THREE.Mesh(g.box(0.35, 0.45, 0.35), m.paintedSteel(0x30343a, 0.7, 0.4));
        lock.position.set(sx, -0.4, sz);
        this.spreader.add(lock);
      }
    }
    // Mecanismo telescópico central (detalhe).
    const tel = new THREE.Mesh(g.box(4.2, 0.9, 1.5), m.paintedSteel(0x55595e, 0.6, 0.4));
    this.spreader.add(tel);
    this.spreader.position.set(0, boomY - 8, 0);
    this.trolley.add(this.spreader);

    this.trolley.position.set(0, 0, 0);
    this.group.add(this.trolley);
  }

  /** Contêiner suspenso pelo spreader (mesh dedicado, cor do contêiner). */
  setCarriedContainer(type: ContainerType, color: number): void {
    this.clearCarriedContainer();
    const dims = containerDimensions[type];
    // Comprimento ao longo de X, mesma orientação dos slots estáticos.
    const geo = new THREE.BoxGeometry(dims.l, dims.h, dims.w);
    const mat = new THREE.MeshStandardMaterial({
      color,
      metalness: 0.5,
      roughness: 0.55
    });
    this.carriedMaterial = mat;
    const mesh = new THREE.Mesh(geo, mat);
    mesh.castShadow = true;
    this.carriedContainer = mesh;
    this.spreader.add(mesh);
    // Topo do contêiner encosta nos twistlocks (y ≈ -0.4 no spreader).
    mesh.position.set(0, -(dims.h / 2 + 0.5), 0);
  }

  clearCarriedContainer(): void {
    if (this.carriedContainer) {
      this.spreader.remove(this.carriedContainer);
      this.carriedContainer.geometry.dispose();
      this.carriedMaterial?.dispose();
      this.carriedContainer = null;
      this.carriedMaterial = null;
    }
  }

  // ---------- Casa de máquinas e detalhes (§6.1) ----------

  private buildMachineryHouse(): void {
    const g = this.geometries;
    const m = this.materials;
    const legH = layout.crane.legTopY - layout.land.topY;

    // Casa de máquinas no topo, lado terra.
    const house = new THREE.Mesh(g.box(9, 4.2, 7), m.metalPlate());
    house.position.set(0, legH + 2.1, 8);
    house.castShadow = true;
    this.group.add(house);
    const houseRoof = new THREE.Mesh(g.box(9.6, 0.3, 7.6), m.paintedSteel(0x55595e, 0.5, 0.6));
    houseRoof.position.set(0, legH + 4.35, 8);
    this.group.add(houseRoof);

    // Motores/ventiladores estilizados.
    for (const sx of [-2.5, 2.5]) {
      const fan = new THREE.Mesh(g.cylinder(0.9, 0.9, 0.6, 10), m.paintedSteel(0x30343a, 0.7, 0.4));
      fan.rotation.x = Math.PI / 2;
      fan.position.set(sx, legH + 2.4, 4.3);
      this.group.add(fan);
    }

    // Plataforma superior + corrimões.
    const platform = new THREE.Mesh(g.box(18, 0.25, gaugeHalf() * 2 + 3), m.galvanized());
    platform.position.set(0, legH * 0.92 + 0.9, 0);
    this.group.add(platform);
    for (const sz of [-gaugeHalf() - 1.2, gaugeHalf() + 1.2]) {
      const rail = new THREE.Mesh(g.railing(18, 1.05, 3), m.galvanized());
      rail.position.set(0, legH * 0.92 + 1.05, sz);
      this.group.add(rail);
    }

    function gaugeHalf(): number {
      return layout.crane.gauge / 2;
    }
  }

  private buildSafetyDetails(): void {
    const g = this.geometries;
    const m = this.materials;

    // Faixas amarelas e pretas na base das pernas (§6.1).
    const hazardMat = m.hazard();
    for (const sx of [-8, 8]) {
      for (const sz of [-layout.crane.gauge / 2, layout.crane.gauge / 2]) {
        const band = new THREE.Mesh(g.box(1.75, 2.2, 1.75), hazardMat);
        band.position.set(sx, 1.1, sz);
        this.group.add(band);
      }
    }

    // Luzes de advertência giratórias no topo da lança.
    const beaconMat = new THREE.MeshStandardMaterial({
      color: 0x111111,
      emissive: 0xff5030,
      emissiveIntensity: 2,
      roughness: 0.4
    });
    const boomY = layout.crane.boomY - layout.land.topY;
    for (const [bx, bz] of [[0, -59], [0, 13]] as const) {
      const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.35, 8, 6), beaconMat);
      beacon.position.set(bx, boomY + 4.6, bz);
      this.group.add(beacon);
      this.warningLights.push(beacon);
    }

    // Placa de identificação do guindaste.
    const sign = new THREE.Mesh(g.box(4.2, 1.1, 0.12), m.sign("STS-01", "#12324a", "#e8f2fa"));
    sign.position.set(0, layout.crane.legTopY - layout.land.topY + 5.6, layout.crane.gauge / 2 + 0.9);
    this.group.add(sign);
  }

  // ---------- Atualização por frame (§6.4) ----------

  update(pose: CranePose, dt: number, time: number): void {
    // Deslocamento do portal sobre os trilhos.
    this.group.position.x = pose.gantry;

    // Rodas giram com o deslocamento (cinemático).
    const dx = pose.gantry - this.lastGantryX;
    if (Math.abs(dx) > 0.0001) {
      const rot = dx / 0.55; // raio da roda do bogie
      for (const wheel of this.wheelMeshes) {
        wheel.rotation.x += rot;
      }
    }
    this.lastGantryX = pose.gantry;

    // Trolley ao longo da lança.
    this.trolley.position.z = pose.trolley;

    // Cabos conectados ao trolley e ao spreader (§6.4): comprimento
    // atualizado a cada frame; spreader pendurado na ponta dos cabos.
    const boomY = layout.crane.boomY - layout.land.topY;
    const spreaderY = boomY - pose.hoist;
    this.spreader.position.y = spreaderY;

    for (const cable of this.cableMeshes) {
      const len = Math.max(0.2, pose.hoist - 0.7);
      cable.scale.y = len;
      cable.position.y = boomY - len / 2;
    }

    // Oscilação pendular discreta do spreader (opcional, §6.4).
    const sway = Math.sin(time * 1.4) * 0.012 + Math.sin(time * 2.7) * 0.006;
    this.spreader.rotation.z = sway;
    this.spreader.rotation.x = sway * 0.6;

    // Luzes de advertência piscando.
    const blink = (Math.sin(time * 3.4) + 1) / 2;
    for (const lamp of this.warningLights) {
      const mat = lamp.material as THREE.MeshStandardMaterial;
      mat.emissiveIntensity = 0.6 + blink * 2.6;
    }
  }

  /** Posição mundial do spreader (para acoplar o contêiner dinâmico). */
  getSpreaderWorld(out: THREE.Vector3): THREE.Vector3 {
    this.spreader.updateWorldMatrix(true, false);
    return out.setFromMatrixPosition(this.spreader.matrixWorld);
  }

  /** Posição mundial do contêiner içado (centro). */
  getCarriedContainerWorld(out: THREE.Vector3): THREE.Vector3 | null {
    if (!this.carriedContainer) return null;
    this.carriedContainer.updateWorldMatrix(true, false);
    return out.setFromMatrixPosition(this.carriedContainer.matrixWorld);
  }

  /** Mapeia um slot do navio para o espaço do guindaste (tarefa FSM). */
  static shipSlotTask(
    row: number,
    col: number,
    level: number,
    type: ContainerType
  ): { gantry: number; trolley: number; hoist: number } {
    const h = containerDimensions[type].h;
    const rows = 7;
    const cols = 5;
    const x = (row - (rows - 1) / 2) * layout.ship.bayPitch;
    const z = layout.ship.centerZ + (col - (cols - 1) / 2) * layout.ship.columnPitch;
    const containerTopY = layout.ship.hatchY + (level + 1) * h;
    return {
      gantry: x,
      trolley: z - layout.crane.originZ,
      hoist: layout.crane.boomY - containerTopY
    };
  }

  /** Mapeia um slot de staging para o espaço do guindaste. */
  static stagingSlotTask(
    col: number,
    level: number,
    type: ContainerType
  ): { gantry: number; trolley: number; hoist: number } {
    const h = containerDimensions[type].h;
    const x = layout.staging.colX0 + col * layout.staging.colPitch;
    const containerTopY = layout.yard.topY + (level + 1) * h;
    return {
      gantry: x,
      trolley: layout.staging.z - layout.crane.originZ,
      hoist: layout.crane.boomY - containerTopY
    };
  }

  private buildSelectable(): SelectableInfo {
    const crane = this;
    return {
      name: "GUINDASTE PORTUÁRIO STS-01",
      kind: "Ship-to-Shore",
      followable: true,
      getRows: () => {
        const rows: Array<[string, string]> = [
          ["Altura", "58 m"],
          ["Vão livre", "48 m"],
          ["Alcance", "60 + 25 m"],
          ["Estado", crane.controller ? (crane.controller.isBusy() ? "Movimentando carga" : "Ocioso") : "—"],
          ["Etapa", crane.phaseNameProvider ? crane.phaseNameProvider() : "—"],
          ["Contêiner", crane.containerIdProvider?.() ?? "—"],
          ["Veloc. simulação", crane.speedProvider ? `${crane.speedProvider().toFixed(2)}x` : "—"]
        ];
        return rows;
      },
      getActions: () => [
        { label: "Centralizar câmera", onClick: () => this.onFocus?.() },
        { label: "Seguir com câmera", onClick: () => this.onFollow?.() },
        { label: "Pausar equipamento", onClick: () => this.onPause?.() },
        { label: "Retomar operação", onClick: () => this.onResume?.() },
        { label: "Reiniciar operação", onClick: () => this.onReset?.() }
      ]
    };
  }

  onFocus: (() => void) | null = null;
  onFollow: (() => void) | null = null;
  onPause: (() => void) | null = null;
  onResume: (() => void) | null = null;
  onReset: (() => void) | null = null;
}