import * as THREE from "three";
import { layout } from "../../config/layout";
import { MaterialFactory } from "../../procedural/MaterialFactory";
import { GeometryFactory } from "../../procedural/GeometryFactory";
import type { SelectableInfo } from "../../core/InteractionManager";

/**
 * Portaria (§11.3): guarita, cancela animada que abre para a passagem
 * de caminhões, semáforo, placas, via de entrada/saída e cerca
 * perimetral no trecho do acesso.
 */
export class GateComplex {
  readonly group = new THREE.Group();

  private barrier = new THREE.Group();
  private barrierOpen = 0; // 0 fechada, 1 aberta (ângulo normalizado)
  private targetOpen = 0;
  private redMat: THREE.MeshStandardMaterial;
  private greenMat: THREE.MeshStandardMaterial;
  private guardWindowMat: THREE.MeshStandardMaterial;

  /** Posição mundial da cancela (para gatilho de proximidade). */
  readonly barrierWorld = new THREE.Vector3();

  constructor(geometries: GeometryFactory, materials: MaterialFactory) {
    const g = geometries;
    const m = materials;
    const bld = layout.buildings;
    const gx = layout.roads.gateX;
    const gz = layout.roads.gateZ;
    this.group.name = "gateComplex";
    this.group.position.set(gx, layout.land.topY, gz);

    // --- Guarita ---
    const house = new THREE.Mesh(g.box(5, 3.2, 4), m.facade(2, 1, "#8a9299"));
    house.position.set(bld.gateHouse.x - gx, 1.6, bld.gateHouse.z - gz);
    house.castShadow = true;
    this.group.add(house);
    const houseRoof = new THREE.Mesh(g.box(5.6, 0.3, 4.6), m.paintedSteel(0x30343a, 0.5, 0.5));
    houseRoof.position.set(bld.gateHouse.x - gx, 3.35, bld.gateHouse.z - gz);
    this.group.add(houseRoof);
    this.guardWindowMat = new THREE.MeshStandardMaterial({
      color: 0x2a4356,
      metalness: 0.85,
      roughness: 0.15,
      transparent: true,
      opacity: 0.75,
      emissive: 0x000000,
      emissiveIntensity: 0
    });
    const guardGlass = new THREE.Mesh(g.box(5.1, 1.1, 4.1), this.guardWindowMat);
    guardGlass.position.set(bld.gateHouse.x - gx, 2.0, bld.gateHouse.z - gz);
    this.group.add(guardGlass);

    // --- Cancela animada (lado de entrada) ---
    const barrierBase = new THREE.Mesh(g.box(0.7, 1.1, 0.7), m.paintedSteel(0xe8b535, 0.5, 0.5));
    barrierBase.position.set(-2.2, 0.55, 0);
    this.group.add(barrierBase);
    // Braço listrado: origem na base, gira em Z.
    this.barrier.position.set(-2.2, 1.05, 0);
    const arm = new THREE.Mesh(g.box(0.16, 0.16, 7.4), m.hazard());
    arm.position.set(0, 0, 3.7); // estende-se para +Z (via de entrada)
    this.barrier.add(arm);
    const armTip = new THREE.Mesh(g.box(0.2, 0.2, 0.4), m.paintedSteel(0x30343a, 0.5, 0.5));
    armTip.position.set(0, 0, 7.3);
    this.barrier.add(armTip);
    // Contrapeso.
    const cw = new THREE.Mesh(g.box(0.3, 0.3, 0.8), m.paintedSteel(0x30343a, 0.6, 0.5));
    cw.position.set(0, 0, -0.6);
    this.barrier.add(cw);
    this.group.add(this.barrier);

    // Cancela de saída (fechada, decorativa).
    const exitBarrier = new THREE.Mesh(g.box(0.14, 0.14, 6.4), m.hazard());
    exitBarrier.position.set(2.6, 1.05, 3.2);
    this.group.add(exitBarrier);
    const exitBase = new THREE.Mesh(g.box(0.7, 1.1, 0.7), m.paintedSteel(0xe8b535, 0.5, 0.5));
    exitBase.position.set(2.6, 0.55, 0);
    this.group.add(exitBase);

    // --- Semáforo da portaria ---
    const pole = new THREE.Mesh(g.cylinder(0.09, 0.11, 3.4, 8), m.paintedSteel(0x30343a, 0.6, 0.5));
    pole.position.set(-4.2, 1.7, -1.5);
    this.group.add(pole);
    const box = new THREE.Mesh(g.box(0.4, 1.0, 0.35), m.paintedSteel(0x1a1d22, 0.4, 0.6));
    box.position.set(-4.2, 3.6, -1.5);
    this.group.add(box);
    this.redMat = new THREE.MeshStandardMaterial({
      color: 0x111111,
      emissive: 0xff2818,
      emissiveIntensity: 0.1,
      roughness: 0.4
    });
    this.greenMat = new THREE.MeshStandardMaterial({
      color: 0x111111,
      emissive: 0x28ff56,
      emissiveIntensity: 0.1,
      roughness: 0.4
    });
    const redLamp = new THREE.Mesh(new THREE.SphereGeometry(0.13, 8, 6), this.redMat);
    redLamp.position.set(-4.2, 3.85, -1.32);
    this.group.add(redLamp);
    const greenLamp = new THREE.Mesh(new THREE.SphereGeometry(0.13, 8, 6), this.greenMat);
    greenLamp.position.set(-4.2, 3.35, -1.32);
    this.group.add(greenLamp);

    // --- Placas de identificação ---
    const sign = new THREE.Mesh(g.box(5.5, 1.4, 0.12), m.sign("PORTARIA PRT"));
    sign.position.set(0, 4.4, -2.4);
    this.group.add(sign);
    const speedSign = new THREE.Mesh(g.box(1.4, 1.4, 0.1), m.sign("30", "#e8ecef", "#16181a"));
    speedSign.position.set(4.5, 2.4, -2.0);
    this.group.add(speedSign);
    const speedPole = new THREE.Mesh(g.cylinder(0.06, 0.06, 2.4, 6), m.galvanized());
    speedPole.position.set(4.5, 1.2, -2.0);
    this.group.add(speedPole);

    // --- Cerca perimetral no acesso (§11.3) ---
    const fenceMat = m.galvanized();
    for (const side of [-1, 1]) {
      // mourões + arames (barras finas).
      for (let i = 0; i <= 6; i++) {
        const post = new THREE.Mesh(g.box(0.12, 2.2, 0.12), fenceMat);
        post.position.set(side * (4 + i * 5), 1.1, -3);
        this.group.add(post);
      }
      for (const y of [0.6, 1.3, 2.0]) {
        const wire = new THREE.Mesh(g.box(0.04, 0.04, 30), fenceMat);
        wire.position.set(side * 19, y, -3);
        wire.rotation.y = Math.PI / 2;
        this.group.add(wire);
      }
    }

    // Iluminação da portaria.
    const lampMat = new THREE.MeshStandardMaterial({
      color: 0x22252a,
      emissive: 0xffe9b8,
      emissiveIntensity: 0.1,
      roughness: 0.4
    });
    this.guardWindowMat.userData.lampMat = lampMat;
    const lamp = new THREE.Mesh(g.box(0.7, 0.35, 0.35), lampMat);
    lamp.position.set(bld.gateHouse.x - gx, 3.1, bld.gateHouse.z - gz + 2.2);
    this.group.add(lamp);

    this.group.updateWorldMatrix(true, false);
    this.barrier.getWorldPosition(this.barrierWorld);

    this.group.userData.selectable = this.buildSelectable();
  }

  /** Abre a cancela quando um veículo se aproxima (§11.3). */
  setBarrierOpen(open: boolean): void {
    this.targetOpen = open ? 1 : 0;
  }

  update(dt: number): void {
    // Abertura/fechamento suavizado.
    const speed = 1.6;
    if (this.barrierOpen < this.targetOpen) {
      this.barrierOpen = Math.min(this.targetOpen, this.barrierOpen + dt * speed);
    } else if (this.barrierOpen > this.targetOpen) {
      this.barrierOpen = Math.max(this.targetOpen, this.barrierOpen - dt * speed);
    }
    // Braço gira de 0 (horizontal) a -85° (quase vertical).
    this.barrier.rotation.x = -this.barrierOpen * (Math.PI * 85 / 180);

    // Semáforo: verde quando aberta, vermelha quando fechada.
    const open = this.barrierOpen > 0.5;
    this.greenMat.emissiveIntensity = open ? 2.2 : 0.08;
    this.redMat.emissiveIntensity = open ? 0.08 : 2.2;
  }

  setNightLights(on: boolean): void {
    this.guardWindowMat.emissive.setHex(on ? 0xffe9b8 : 0x000000);
    this.guardWindowMat.emissiveIntensity = on ? 0.7 : 0;
    const lampMat = this.guardWindowMat.userData.lampMat as THREE.MeshStandardMaterial | undefined;
    if (lampMat) lampMat.emissiveIntensity = on ? 2.6 : 0.1;
  }

  private buildSelectable(): SelectableInfo {
    const gate = this;
    return {
      name: "PORTARIA PRT",
      kind: "Controle de acesso rodoviário",
      getRows: () => [
        ["Cancela", gate.barrierOpen > 0.5 ? "ABERTA" : "FECHADA"],
        ["Vias", "Entrada (oeste) / Saída (leste)"],
        ["Semáforo", gate.barrierOpen > 0.5 ? "VERDE" : "VERMELHO"],
        ["Guarda", "Sim — turno único"]
      ]
    };
  }
}