import * as THREE from "three";
import { layout } from "../../config/layout";
import { MaterialFactory } from "../../procedural/MaterialFactory";
import { GeometryFactory } from "../../procedural/GeometryFactory";
import { SeededRandom } from "../../procedural/SeededRandom";
import type { SelectableInfo } from "../../core/InteractionManager";

/**
 * Prédio administrativo (§11.2): três pavimentos com fachada de janelas,
 * entrada principal com escadas, estacionamento com veículos estilizados
 * e iluminação interna (emissiva à noite).
 */
export class AdminBuilding {
  readonly group = new THREE.Group();
  private windowMat: THREE.MeshStandardMaterial;

  constructor(geometries: GeometryFactory, materials: MaterialFactory, seed: number) {
    const g = geometries;
    const m = materials;
    const { x, z, w, d, h } = layout.buildings.admin;
    const rng = new SeededRandom(seed ^ 0xa11d1);
    this.group.name = "adminBuilding";
    this.group.position.set(x, layout.land.topY, z);

    // Corpo com fachada de janelas (3 pavimentos).
    this.windowMat = new THREE.MeshStandardMaterial({
      map: materials.textures.buildingFacade(6, 3, "#7a828a"),
      metalness: 0.15,
      roughness: 0.75,
      emissive: 0x000000,
      emissiveIntensity: 0
    });
    const body = new THREE.Mesh(g.box(w, h, d), this.windowMat);
    body.position.y = h / 2;
    body.castShadow = true;
    body.receiveShadow = true;
    this.group.add(body);

    // Coberta com platibanda.
    const roof = new THREE.Mesh(g.box(w + 0.6, 0.5, d + 0.6), m.paintedSteel(0x4a5560, 0.4, 0.6));
    roof.position.y = h + 0.25;
    this.group.add(roof);
    const parapet = new THREE.Mesh(g.box(w + 0.7, 0.7, d + 0.7), m.paintedSteel(0x6a737b, 0.35, 0.6));
    parapet.position.y = h + 0.75;
    this.group.add(parapet);

    // Entrada principal: marquise + portas + escadas.
    const canopy = new THREE.Mesh(g.box(6, 0.25, 3), m.paintedSteel(0x30343a, 0.5, 0.5));
    canopy.position.set(0, 3.2, d / 2 + 1.4);
    this.group.add(canopy);
    for (const cx of [-2.6, 2.6]) {
      const column = new THREE.Mesh(g.cylinder(0.12, 0.12, 3.1, 8), m.galvanized());
      column.position.set(cx, 1.55, d / 2 + 2.7);
      this.group.add(column);
    }
    const doors = new THREE.Mesh(g.box(3.4, 2.4, 0.15), m.glass());
    doors.position.set(0, 1.2, d / 2 + 0.08);
    this.group.add(doors);
    // Escadas da entrada.
    const stairs = new THREE.Mesh(g.stairs(4, 0.9, 5), m.concrete(1, 1));
    stairs.position.set(0, 0, d / 2 + 3.6);
    stairs.rotation.y = Math.PI;
    this.group.add(stairs);

    // Estacionamento (§11.2): vagas pintadas + carros estilizados.
    const parking = new THREE.Mesh(g.box(24, 0.06, 10), m.asphalt());
    parking.position.set(-w / 2 - 13, 0.04, d / 2 + 2);
    this.group.add(parking);
    // Faixas de vaga.
    const lineMat = m.paintedSteel(0xd8dce0, 0.1, 0.8);
    for (let i = 0; i <= 6; i++) {
      const line = new THREE.Mesh(g.box(0.15, 0.07, 5), lineMat);
      line.position.set(-w / 2 - 24 + i * 3.6, 0.08, d / 2 + 2);
      this.group.add(line);
    }
    // Carros estilizados (algumas vagas ocupadas, determinístico).
    const carColors = [0xb9bcc0, 0x2e5f8a, 0x8a3b2e, 0x30343a, 0xc9a227];
    for (let i = 0; i < 6; i++) {
      if (!rng.chance(0.55)) continue;
      const car = new THREE.Group();
      const bodyCar = new THREE.Mesh(g.box(1.8, 0.55, 4.2), m.paintedSteel(rng.pick(carColors), 0.5, 0.35));
      bodyCar.position.y = 0.55;
      bodyCar.castShadow = true;
      car.add(bodyCar);
      const topCar = new THREE.Mesh(g.box(1.6, 0.5, 2.2), m.glass());
      topCar.position.set(0, 1.0, -0.2);
      car.add(topCar);
      const wheelGeo = g.wheel(0.3, 0.22);
      for (const [wx, wz] of [[-0.85, 1.3], [0.85, 1.3], [-0.85, -1.3], [0.85, -1.3]] as const) {
        const wheel = new THREE.Mesh(wheelGeo, m.rubber());
        wheel.position.set(wx, 0.3, wz);
        car.add(wheel);
      }
      car.position.set(-w / 2 - 22.2 + i * 3.6, 0.06, d / 2 + 2);
      car.rotation.y = Math.PI / 2;
      this.group.add(car);
    }

    // Placa do terminal.
    const sign = new THREE.Mesh(g.box(7, 1.8, 0.15), m.sign("ADMINISTRAÇÃO PRT"));
    sign.position.set(0, h + 1.8, d / 2 + 0.1);
    this.group.add(sign);

    this.group.userData.selectable = this.buildSelectable();
  }

  setNightLights(on: boolean): void {
    this.windowMat.emissive.setHex(on ? 0xffe9b8 : 0x000000);
    this.windowMat.emissiveIntensity = on ? 0.95 : 0;
  }

  private buildSelectable(): SelectableInfo {
    return {
      name: "PRÉDIO ADMINISTRATIVO",
      kind: "Edificação secundária — 3 pavimentos",
      getRows: () => [
        ["Dimensões", "30 × 16 × 10 m"],
        ["Pavimentos", "3"],
        ["Estacionamento", "6 vagas"],
        ["Uso", "Administração do terminal"]
      ]
    };
  }
}