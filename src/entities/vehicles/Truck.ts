import * as THREE from "three";
import { MaterialFactory } from "../../procedural/MaterialFactory";
import { GeometryFactory } from "../../procedural/GeometryFactory";
import { SeededRandom } from "../../procedural/SeededRandom";
import type { VehicleController, VehiclePose } from "../../simulation/VehicleController";
import type { SelectableInfo } from "../../core/InteractionManager";

/**
 * Caminhão semi-reboque procedural (memorial.txt §10.1): cabine,
 * para-brisa, retrovisores, chassi, rodas, tanque, carreta esquelética,
 * faróis/lanternas e identificação fictícia. O contêiner transportado
 * (quando houver) é renderizado pelo ContainerField como instância dinâmica.
 *
 * Convenção: frente do veículo em +Z local.
 */
export class Truck {
  readonly group = new THREE.Group();
  readonly controller: VehicleController;

  private wheels: THREE.Object3D[] = [];
  private headlightMats: THREE.MeshStandardMaterial[] = [];
  private taillightMats: THREE.MeshStandardMaterial[] = [];
  private geometries: GeometryFactory;
  paused = false;

  /** Pseudo-id do contêiner decorativo no reboque (null se vazio). */
  readonly cargoContainerId: string | null;
  private trailerAnchor = new THREE.Object3D();

  constructor(
    geometries: GeometryFactory,
    materials: MaterialFactory,
    controller: VehicleController,
    index: number,
    seed: number,
    hasCargo: boolean
  ) {
    this.geometries = geometries;
    this.controller = controller;
    this.cargoContainerId = hasCargo ? `TRK-CARGO-${index}` : null;
    this.group.name = `truck:${index}`;

    // RNG por veículo: mesma seed → mesma cabine (reprodutibilidade §3.2).
    const rng = new SeededRandom(seed ^ (0x7c0c + index * 977));
    const cabColors = [0xe8ecef, 0x2e5f8a, 0x8a3b2e, 0x3e7a4e, 0xc9a227];
    const cabColor = rng.pick(cabColors);
    const plateNumber = 1000 + rng.int(0, 8999);
    this.build(cabColor, materials, plateNumber);

    this.group.userData.selectable = this.buildSelectable();
  }

  private build(cabColor: number, m: MaterialFactory, plateNumber: number): void {
    const g = this.geometries;
    const cabMat = m.paintedSteel(cabColor, 0.5, 0.4);
    const chassisMat = m.paintedSteel(0x24282d, 0.6, 0.5);
    const glassMat = m.glass();

    // --- Chassi (longaréis) ---
    for (const sx of [-0.55, 0.55]) {
      const rail = new THREE.Mesh(g.box(0.22, 0.32, 15.4), chassisMat);
      rail.position.set(sx, 0.95, -0.6);
      this.group.add(rail);
    }

    // --- Cabine ---
    const cab = new THREE.Mesh(g.box(2.42, 2.15, 2.5), cabMat);
    cab.position.set(0, 2.35, 6.2);
    cab.castShadow = true;
    this.group.add(cab);
    // Defletor aerodinâmico no teto.
    const deflector = new THREE.Mesh(g.box(2.2, 0.55, 1.6), cabMat);
    deflector.position.set(0, 3.6, 5.9);
    deflector.rotation.x = -0.18;
    this.group.add(deflector);
    // Para-brisa.
    const windshield = new THREE.Mesh(g.box(2.2, 1.0, 0.1), glassMat);
    windshield.position.set(0, 2.85, 7.42);
    windshield.rotation.x = 0.12;
    this.group.add(windshield);
    // Janelas laterais.
    for (const sx of [-1, 1]) {
      const side = new THREE.Mesh(g.box(0.08, 0.8, 1.3), glassMat);
      side.position.set(sx * 1.22, 2.8, 6.3);
      this.group.add(side);
      // Retrovisores (braço + espelho).
      const arm = new THREE.Mesh(g.box(0.5, 0.06, 0.06), chassisMat);
      arm.position.set(sx * 1.45, 3.0, 7.1);
      this.group.add(arm);
      const mirror = new THREE.Mesh(g.box(0.08, 0.55, 0.3), m.paintedSteel(0x1a1d22, 0.4, 0.5));
      mirror.position.set(sx * 1.68, 2.85, 7.1);
      this.group.add(mirror);
    }
    // Para-choque + grade frontal.
    const bumper = new THREE.Mesh(g.box(2.45, 0.5, 0.35), m.paintedSteel(0x30343a, 0.5, 0.55));
    bumper.position.set(0, 1.25, 7.55);
    this.group.add(bumper);
    const grille = new THREE.Mesh(g.box(1.7, 0.75, 0.1), m.paintedSteel(0x14161a, 0.7, 0.35));
    grille.position.set(0, 1.95, 7.47);
    this.group.add(grille);

    // Faróis (emissivos à noite) e lanternas.
    for (const sx of [-0.85, 0.85]) {
      const hlMat = new THREE.MeshStandardMaterial({
        color: 0x111111,
        emissive: 0xfff4d0,
        emissiveIntensity: 0.15,
        roughness: 0.3
      });
      this.headlightMats.push(hlMat);
      const hl = new THREE.Mesh(g.box(0.42, 0.28, 0.1), hlMat);
      hl.position.set(sx, 1.42, 7.6);
      this.group.add(hl);
    }

    // Tanque de combustível + escapamento.
    const tank = new THREE.Mesh(g.cylinder(0.42, 0.42, 1.7, 10), m.galvanized());
    tank.rotation.x = Math.PI / 2;
    tank.position.set(-0.95, 1.05, 4.2);
    this.group.add(tank);
    const exhaust = new THREE.Mesh(g.cylinder(0.09, 0.11, 2.6, 8), m.paintedSteel(0x3a3d42, 0.8, 0.35));
    exhaust.position.set(1.15, 2.6, 4.75);
    this.group.add(exhaust);

    // --- Rodas (dianteira + tração + carreta) ---
    const wheelGeo = g.wheel(0.55, 0.42);
    const tireMat = m.rubber();
    const axles: Array<[number, number]> = [
      [6.3, 1], // dianteira (par)
      [1.6, 1], // tração (par duplo estilizado)
      [-3.6, 1], // carreta
      [-5.4, 1] // carreta
    ];
    for (const [az] of axles) {
      for (const sx of [-1.05, 1.05]) {
        const wheel = new THREE.Mesh(wheelGeo, tireMat);
        wheel.position.set(sx, 0.55, az);
        wheel.castShadow = true;
        this.group.add(wheel);
        this.wheels.push(wheel);
      }
    }

    // --- Carreta esquelética ---
    const bed = new THREE.Mesh(g.box(2.5, 0.22, 10.6), chassisMat);
    bed.position.set(0, 1.32, -3.3);
    bed.castShadow = true;
    this.group.add(bed);
    // Goloseneck (ligação com o trator).
    const gooseneck = new THREE.Mesh(g.box(1.6, 0.5, 2.6), chassisMat);
    gooseneck.position.set(0, 1.35, 2.6);
    this.group.add(gooseneck);
    // Pernas de landing.
    for (const sx of [-0.9, 0.9]) {
      const leg = new THREE.Mesh(g.box(0.22, 1.0, 0.3), m.paintedSteel(0x4a4f55, 0.5, 0.5));
      leg.position.set(sx, 0.85, -1.6);
      this.group.add(leg);
    }
    // Traversas de suporte para contêiner.
    for (const sz of [-7.8, -3.3, 1.6]) {
      const cross = new THREE.Mesh(g.box(2.5, 0.16, 0.3), chassisMat);
      cross.position.set(0, 1.5, sz);
      this.group.add(cross);
    }
    // Lanterna traseira + para-choque traseiro.
    for (const sx of [-0.95, 0.95]) {
      const tlMat = new THREE.MeshStandardMaterial({
        color: 0x111111,
        emissive: 0xff3020,
        emissiveIntensity: 0.15,
        roughness: 0.3
      });
      this.taillightMats.push(tlMat);
      const tl = new THREE.Mesh(g.box(0.35, 0.22, 0.1), tlMat);
      tl.position.set(sx, 1.15, -8.55);
      this.group.add(tl);
    }
    const rearBar = new THREE.Mesh(g.box(2.3, 0.35, 0.2), chassisMat);
    rearBar.position.set(0, 0.7, -8.6);
    this.group.add(rearBar);

    // Identificação fictícia na lateral da cabine (determinística por seed).
    const idPlate = new THREE.Mesh(
      g.box(0.06, 0.5, 1.8),
      m.sign(`PRT ${plateNumber}`, "#12324a", "#dce8f2")
    );
    idPlate.position.set(1.25, 1.9, 6.2);
    this.group.add(idPlate);

    // Âncora do contêiner no reboque (Centro do suporte).
    this.trailerAnchor.position.set(0, 1.55, -3.3);
    this.group.add(this.trailerAnchor);
  }

  /** Aplica a pose cinemática do controlador (chamado pelo coordinator). */
  applyPose(pose: VehiclePose): void {
    this.group.position.copy(pose.position);
    this.group.rotation.y = pose.heading;
    for (const wheel of this.wheels) {
      wheel.rotation.x = pose.wheelRotation;
    }
  }

  /** Faróis/lanternas: emissivos à noite (§12.3). */
  setNightLights(on: boolean): void {
    for (const mat of this.headlightMats) mat.emissiveIntensity = on ? 2.6 : 0.15;
    for (const mat of this.taillightMats) mat.emissiveIntensity = on ? 1.8 : 0.15;
  }

  /** Posição mundial do contêiner no reboque. */
  getCargoWorld(out: THREE.Vector3): THREE.Vector3 {
    this.trailerAnchor.updateWorldMatrix(true, false);
    return out.setFromMatrixPosition(this.trailerAnchor.matrixWorld);
  }

  private buildSelectable(): SelectableInfo {
    const truck = this;
    return {
      name: `CAMINHÃO PRT-TRK-${String(truck.controller.route.name).slice(-2) || "01"}`,
      kind: "Semi-reboque movimentador de contêineres",
      followable: true,
      getRows: () => [
        ["Rota", truck.controller.route.name],
        ["Velocidade", `${(truck.paused ? 0 : truck.controller.getSpeed() * 3.6).toFixed(1)} km/h`],
        ["Estado", truck.paused ? "Pausado" : truck.controller.getState()],
        ["Distância", `${truck.controller.getDistanceTravelled().toFixed(0)} m`],
        ["Contêiner", truck.cargoContainerId ? "Sim (reboque)" : "Vazio"]
      ],
      getActions: () => [
        { label: "Centralizar câmera", onClick: () => this.onFocus?.() },
        { label: "Seguir com câmera", onClick: () => this.onFollow?.() },
        {
          label: truck.paused ? "Retomar" : "Pausar",
          onClick: () => this.onTogglePause?.()
        }
      ]
    };
  }

  onFocus: (() => void) | null = null;
  onFollow: (() => void) | null = null;
  onTogglePause: (() => void) | null = null;
}