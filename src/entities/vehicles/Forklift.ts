import * as THREE from "three";
import { MaterialFactory } from "../../procedural/MaterialFactory";
import { GeometryFactory } from "../../procedural/GeometryFactory";
import type { VehicleController, VehiclePose } from "../../simulation/VehicleController";
import type { SelectableInfo } from "../../core/InteractionManager";

/**
 * Empilhadeira industrial procedural (memorial.txt §10.2): chassi, rodas,
 * cabine de proteção, mastro, garfos móveis (subem e descem em operação
 * demonstrativa), cilindros hidráulicos, contrapeso e luz de advertência.
 */
export class Forklift {
  readonly group = new THREE.Group();
  readonly controller: VehicleController;

  private wheels: THREE.Object3D[] = [];
  private forkCarriage = new THREE.Group();
  private beacon: THREE.Mesh;
  private time = 0;
  paused = false;

  constructor(
    geometries: GeometryFactory,
    materials: MaterialFactory,
    controller: VehicleController
  ) {
    this.controller = controller;
    this.group.name = "forklift";

    const g = geometries;
    const m = materials;
    const bodyMat = m.paintedSteel(0xc46a28, 0.5, 0.45);
    const darkMat = m.paintedSteel(0x24282d, 0.6, 0.5);

    // Chassi + contrapeso.
    const body = new THREE.Mesh(g.box(1.15, 0.75, 2.3), bodyMat);
    body.position.set(0, 0.75, -0.2);
    body.castShadow = true;
    this.group.add(body);
    const counterweight = new THREE.Mesh(g.box(1.2, 0.85, 0.55), m.paintedSteel(0x30343a, 0.55, 0.55));
    counterweight.position.set(0, 0.85, -1.35);
    this.group.add(counterweight);

    // Cabine de proteção (overhead guard).
    for (const [sx, sz] of [[-0.5, 0.55], [0.5, 0.55], [-0.5, -0.75], [0.5, -0.75]] as const) {
      const post = new THREE.Mesh(g.box(0.07, 1.5, 0.07), darkMat);
      post.position.set(sx, 1.85, sz);
      this.group.add(post);
    }
    const roof = new THREE.Mesh(g.box(1.15, 0.08, 1.5), darkMat);
    roof.position.set(0, 2.6, -0.1);
    this.group.add(roof);
    // Assento + volante estilizados.
    const seat = new THREE.Mesh(g.box(0.5, 0.35, 0.45), m.plastic(0x22252a));
    seat.position.set(0, 1.35, -0.5);
    this.group.add(seat);

    // Rodas (dianteiras maiores).
    const frontGeo = g.wheel(0.42, 0.28);
    const rearGeo = g.wheel(0.32, 0.24);
    const tireMat = m.rubber();
    for (const sx of [-0.62, 0.62]) {
      const wf = new THREE.Mesh(frontGeo, tireMat);
      wf.position.set(sx, 0.42, 0.75);
      this.group.add(wf);
      this.wheels.push(wf);
      const wr = new THREE.Mesh(rearGeo, tireMat);
      wr.position.set(sx, 0.32, -1.0);
      this.group.add(wr);
      this.wheels.push(wr);
    }

    // Mastro (2 trilhos verticais) + carretas de garfo.
    for (const sx of [-0.42, 0.42]) {
      const mastRail = new THREE.Mesh(g.box(0.12, 3.1, 0.16), darkMat);
      mastRail.position.set(sx, 1.9, 1.15);
      this.group.add(mastRail);
    }
    const mastCross = new THREE.Mesh(g.box(0.95, 0.1, 0.1), darkMat);
    mastCross.position.set(0, 3.35, 1.15);
    this.group.add(mastCross);
    // Cilindro hidráulico.
    const hyd = new THREE.Mesh(g.cylinder(0.07, 0.07, 2.2, 8), m.galvanized());
    hyd.position.set(0, 1.6, 1.0);
    this.group.add(hyd);

    // Carretas + garfos (movem verticalmente — §10.2).
    this.forkCarriage.position.set(0, 0.55, 1.3);
    const carriage = new THREE.Mesh(g.box(0.95, 0.5, 0.1), darkMat);
    this.forkCarriage.add(carriage);
    for (const sx of [-0.3, 0.3]) {
      const fork = new THREE.Mesh(g.box(0.12, 0.06, 1.15), m.paintedSteel(0x4a4f55, 0.7, 0.4));
      fork.position.set(sx, -0.18, 0.6);
      this.forkCarriage.add(fork);
    }
    this.group.add(this.forkCarriage);

    // Luz de advertência.
    const beaconMat = new THREE.MeshStandardMaterial({
      color: 0x111111,
      emissive: 0xffa020,
      emissiveIntensity: 1.5,
      roughness: 0.4
    });
    this.beacon = new THREE.Mesh(g.cylinder(0.09, 0.1, 0.2, 8), beaconMat);
    this.beacon.position.set(0, 2.75, -0.1);
    this.group.add(this.beacon);

    this.group.userData.selectable = this.buildSelectable();
  }

  applyPose(pose: VehiclePose): void {
    this.group.position.copy(pose.position);
    this.group.rotation.y = pose.heading;
    for (const wheel of this.wheels) wheel.rotation.x = pose.wheelRotation;
  }

  /** Garfos sobem e descem em operação demonstrativa (§10.2). */
  update(dt: number): void {
    this.time += dt;
    const t = this.time;
    const cycle = (Math.sin(t * 0.5) + 1) / 2;
    this.forkCarriage.position.y = 0.55 + cycle * 1.7;
    const blink = (Math.sin(t * 4.6) + 1) / 2;
    (this.beacon.material as THREE.MeshStandardMaterial).emissiveIntensity = 0.4 + blink * 2.2;
    void dt;
  }

  private buildSelectable(): SelectableInfo {
    const fl = this;
    return {
      name: "EMPILHADEIRA FL-01",
      kind: "Armazém — carga e paletização",
      followable: true,
      getRows: () => [
        ["Rota", fl.controller.route.name],
        ["Velocidade", `${(fl.paused ? 0 : fl.controller.getSpeed() * 3.6).toFixed(1)} km/h`],
        ["Estado", fl.paused ? "Pausado" : fl.controller.getState()],
        ["Capacidade", "2,5 t"],
        ["Garfos", "Mastro duplo 3,4 m"]
      ],
      getActions: () => [
        { label: "Centralizar câmera", onClick: () => this.onFocus?.() },
        { label: "Seguir com câmera", onClick: () => this.onFollow?.() },
        { label: fl.paused ? "Retomar" : "Pausar", onClick: () => this.onTogglePause?.() }
      ]
    };
  }

  onFocus: (() => void) | null = null;
  onFollow: (() => void) | null = null;
  onTogglePause: (() => void) | null = null;
}