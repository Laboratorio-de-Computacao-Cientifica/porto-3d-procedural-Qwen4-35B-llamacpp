import * as THREE from "three";
import { MaterialFactory } from "../../procedural/MaterialFactory";
import { GeometryFactory } from "../../procedural/GeometryFactory";
import type { VehicleController, VehiclePose } from "../../simulation/VehicleController";
import type { SelectableInfo } from "../../core/InteractionManager";

/**
 * Reach stacker procedural (memorial.txt §10.3): chassi pesado, pneus
 * industriais, cabine elevada, braço telescópico articulado com
 * spreader e contrapeso. O braço faz movimentação angular e de extensão
 * demonstrativa (§10.3).
 */
export class ReachStacker {
  readonly group = new THREE.Group();
  readonly controller: VehicleController;

  private wheels: THREE.Object3D[] = [];
  private boom = new THREE.Group();
  private boomInner = new THREE.Group();
  private spreader = new THREE.Group();
  private beacon: THREE.Mesh;
  private time = 0;
  paused = false;

  constructor(
    geometries: GeometryFactory,
    materials: MaterialFactory,
    controller: VehicleController
  ) {
    this.controller = controller;
    this.group.name = "reachStacker";

    const g = geometries;
    const m = materials;
    const bodyMat = m.paintedSteel(0x3e7a4e, 0.5, 0.45);
    const darkMat = m.paintedSteel(0x24282d, 0.6, 0.5);

    // Chassi pesado.
    const chassis = new THREE.Mesh(g.box(2.6, 0.8, 8.2), darkMat);
    chassis.position.set(0, 1.3, 0);
    chassis.castShadow = true;
    this.group.add(chassis);

    // Motor traseiro + contrapeso.
    const hood = new THREE.Mesh(g.box(2.4, 1.5, 2.6), bodyMat);
    hood.position.set(0, 2.3, -2.6);
    hood.castShadow = true;
    this.group.add(hood);
    const counterweight = new THREE.Mesh(g.box(2.5, 1.2, 1.0), m.paintedSteel(0x30343a, 0.55, 0.55));
    counterweight.position.set(0, 1.9, -4.0);
    this.group.add(counterweight);

    // Cabine elevada à direita (§10.3).
    const cab = new THREE.Mesh(g.box(1.15, 1.7, 1.9), bodyMat);
    cab.position.set(0.85, 3.0, 0.9);
    this.group.add(cab);
    const cabGlass = new THREE.Mesh(g.box(1.2, 1.1, 1.95), m.glass());
    cabGlass.position.set(0.85, 3.2, 0.9);
    this.group.add(cabGlass);

    // Rodas industriais grandes (4).
    const wheelGeo = g.wheel(1.05, 0.75);
    const tireMat = m.rubber();
    for (const [sx, sz] of [[-1.5, 2.6], [1.5, 2.6], [-1.5, -2.4], [1.5, -2.4]] as const) {
      const wheel = new THREE.Mesh(wheelGeo, tireMat);
      wheel.position.set(sx, 1.05, sz);
      wheel.castShadow = true;
      this.group.add(wheel);
      this.wheels.push(wheel);
    }

    // Braço telescópico: seção externa fixa + interna deslizante.
    this.boom.position.set(-0.5, 2.6, 1.2);
    const outer = new THREE.Mesh(g.box(1.1, 1.2, 6.5), bodyMat);
    outer.position.set(0, 0, 3.0);
    outer.castShadow = true;
    this.boom.add(outer);
    // Cilindro hidráulico estilizado.
    const cyl = new THREE.Mesh(g.cylinder(0.16, 0.16, 4.2, 8), m.galvanized());
    cyl.rotation.x = Math.PI / 2;
    cyl.position.set(0, -0.75, 2.4);
    this.boom.add(cyl);

    this.boomInner.position.set(0, 0, 4.5);
    const inner = new THREE.Mesh(g.box(0.85, 0.95, 5.5), m.paintedSteel(0xc9a227, 0.55, 0.45));
    inner.position.set(0, 0, 2.6);
    inner.castShadow = true;
    this.boomInner.add(inner);

    // Spreader na ponta do braço.
    this.spreader.position.set(0, -0.6, 5.2);
    const spFrame = new THREE.Mesh(g.box(2.6, 0.35, 6.2), m.paintedSteel(0xe8b535, 0.55, 0.45));
    this.spreader.add(spFrame);
    for (const sx of [-1.1, 1.1]) {
      for (const sz of [-2.6, 2.6]) {
        const lock = new THREE.Mesh(g.box(0.25, 0.3, 0.25), darkMat);
        lock.position.set(sx, -0.28, sz);
        this.spreader.add(lock);
      }
    }
    this.boomInner.add(this.spreader);
    this.boom.add(this.boomInner);
    this.group.add(this.boom);

    // Luz de advertência (beacon) no teto.
    const beaconMat = new THREE.MeshStandardMaterial({
      color: 0x111111,
      emissive: 0xffa020,
      emissiveIntensity: 1.5,
      roughness: 0.4
    });
    this.beacon = new THREE.Mesh(g.cylinder(0.14, 0.16, 0.3, 8), beaconMat);
    this.beacon.position.set(0.85, 4.0, 0.9);
    this.group.add(this.beacon);

    this.group.userData.selectable = this.buildSelectable();
  }

  applyPose(pose: VehiclePose): void {
    this.group.position.copy(pose.position);
    this.group.rotation.y = pose.heading;
    for (const wheel of this.wheels) wheel.rotation.x = pose.wheelRotation;
  }

  /** Animação demonstrativa do braço (§10.3): ângulo + extensão. */
  update(dt: number): void {
    this.time += dt;
    const t = this.time;
    // Ciclo lento: eleva, estende, recolhe.
    const lift = (Math.sin(t * 0.35) + 1) / 2; // 0..1
    const extend = (Math.sin(t * 0.35 + 1.2) + 1) / 2;
    this.boom.rotation.x = -0.12 - lift * 0.42;
    this.boomInner.position.z = 4.5 + extend * 2.2;
    this.spreader.rotation.x = -this.boom.rotation.x; // mantém o spreader nivelado
    const blink = (Math.sin(t * 4.2) + 1) / 2;
    (this.beacon.material as THREE.MeshStandardMaterial).emissiveIntensity = 0.4 + blink * 2.4;
    void dt;
  }

  private buildSelectable(): SelectableInfo {
    const rs = this;
    return {
      name: "REACH STACKER RS-01",
      kind: "Pátio — movimentação de contêineres",
      followable: true,
      getRows: () => [
        ["Rota", rs.controller.route.name],
        ["Velocidade", `${(rs.paused ? 0 : rs.controller.getSpeed() * 3.6).toFixed(1)} km/h`],
        ["Estado", rs.paused ? "Pausado" : rs.controller.getState()],
        ["Braço", "Telescópico 25 m"],
        ["Capacidade", "45 t"]
      ],
      getActions: () => [
        { label: "Centralizar câmera", onClick: () => this.onFocus?.() },
        { label: "Seguir com câmera", onClick: () => this.onFollow?.() },
        { label: rs.paused ? "Retomar" : "Pausar", onClick: () => this.onTogglePause?.() }
      ]
    };
  }

  onFocus: (() => void) | null = null;
  onFollow: (() => void) | null = null;
  onTogglePause: (() => void) | null = null;
}