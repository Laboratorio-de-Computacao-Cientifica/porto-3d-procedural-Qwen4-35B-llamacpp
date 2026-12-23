import * as THREE from "three";
import { layout } from "../../config/layout";
import { MaterialFactory } from "../../procedural/MaterialFactory";
import { GeometryFactory } from "../../procedural/GeometryFactory";
import type { SelectableInfo } from "../../core/InteractionManager";

/**
 * Torres de iluminação industrial (§12.4): base de concreto, torre
 * tubular, plataforma superior com refletores emissivos, escada de
 * manutenção e luz de advertência. Cada torre contribui com UMA
 * SpotLight real (sem sombras) — o restante é emissivo, preservando
 * o desempenho.
 */
export class LightTowers {
  readonly group = new THREE.Group();
  readonly spots: THREE.SpotLight[] = [];

  private fixtureMats: THREE.MeshStandardMaterial[] = [];
  private beaconMats: THREE.MeshStandardMaterial[] = [];
  private overrides: Array<boolean | null> = [];

  constructor(geometries: GeometryFactory, materials: MaterialFactory) {
    const g = geometries;
    const m = materials;
    this.group.name = "lightTowers";

    layout.lightTowers.forEach((pos, index) => {
      const tower = new THREE.Group();
      tower.position.set(pos.x, layout.land.topY, pos.z);
      tower.name = `lightTower:${index}`;

      const height = 27;

      // Base de concreto.
      const base = new THREE.Mesh(g.box(2.4, 1.2, 2.4), m.concrete(1, 1));
      base.position.y = 0.6;
      base.castShadow = true;
      tower.add(base);

      // Torre tubular (seção cônica).
      const mast = new THREE.Mesh(g.cylinder(0.22, 0.5, height, 10), m.paintedSteel(0x8a9299, 0.65, 0.4));
      mast.position.y = height / 2 + 1.2;
      mast.castShadow = true;
      tower.add(mast);

      // Anéis de reforço.
      for (const y of [height * 0.3, height * 0.6]) {
        const ring = new THREE.Mesh(g.torus(0.42, 0.05, 12, 6), m.galvanized());
        ring.rotation.x = Math.PI / 2;
        ring.position.y = 1.2 + y;
        tower.add(ring);
      }

      // Escada de manutenção (bastão + degraus estilizados).
      const ladder = new THREE.Mesh(g.box(0.08, height, 0.08), m.galvanized());
      ladder.position.set(0.55, height / 2 + 1.2, 0);
      tower.add(ladder);
      for (let r = 0; r < 14; r++) {
        const rung = new THREE.Mesh(g.box(0.3, 0.04, 0.04), m.galvanized());
        rung.position.set(0.42, 2 + r * 1.9, 0);
        tower.add(rung);
      }

      // Plataforma superior + conjunto de refletores (emissivos).
      const platform = new THREE.Mesh(g.box(2.6, 0.18, 2.6), m.galvanized());
      platform.position.y = height + 1.3;
      tower.add(platform);
      const headFrame = new THREE.Mesh(g.box(2.8, 0.5, 0.3), m.paintedSteel(0x30343a, 0.6, 0.5));
      headFrame.position.y = height + 2.4;
      tower.add(headFrame);

      const fixtureMat = new THREE.MeshStandardMaterial({
        color: 0x2a2d31,
        emissive: 0xfff2cf,
        emissiveIntensity: 0.08,
        roughness: 0.35,
        metalness: 0.4
      });
      this.fixtureMats.push(fixtureMat);
      for (const fx of [-0.9, -0.3, 0.3, 0.9]) {
        const fixture = new THREE.Mesh(g.box(0.5, 0.62, 0.34), fixtureMat);
        fixture.position.set(fx, height + 2.0, 0.1);
        fixture.rotation.x = 0.5; // inclinado para o pátio
        tower.add(fixture);
      }

      // Luz de advertência no topo.
      const beaconMat = new THREE.MeshStandardMaterial({
        color: 0x111111,
        emissive: 0xff3820,
        emissiveIntensity: 1.2,
        roughness: 0.4
      });
      this.beaconMats.push(beaconMat);
      const beacon = new THREE.Mesh(g.sphere(0.18, 8), beaconMat);
      beacon.position.y = height + 2.9;
      tower.add(beacon);

      // SpotLight real (sem sombra) mirando o pátio abaixo/adjacente.
      // Intensidade alta em candela compensa a distância (~35 m) e o
      // decaimento físico; alvo próximo da base para illuminar o solo.
      const spot = new THREE.SpotLight(0xffeecf, 9000, 260, Math.PI / 2.8, 0.55, 1.7);
      spot.position.set(pos.x, layout.land.topY + height + 1, pos.z);
      // Alvo deslocado pouco para o centro do terminal (ilumina o piso).
      spot.target.position.set(pos.x * 0.72, layout.land.topY, pos.z * 0.82);
      spot.castShadow = false;
      spot.visible = false;
      spot.userData.override = null;
      // A luz e o alvo precisam estar na cena (group está na origem).
      this.group.add(spot);
      this.group.add(spot.target);
      this.spots.push(spot);
      this.overrides.push(null);

      // Seleção por torre.
      const towerIndex = index;
      tower.userData.selectable = {
        name: `TORRE DE ILUMINAÇÃO T-0${index + 1}`,
        kind: "Iluminação industrial de alta mastro",
        getRows: () => [
          ["Altura", `${height + 3} m`],
          ["Refletores", "4 × 1000W (emissivos)"],
          ["Spotlight", this.spots[towerIndex].visible ? "ATIVA" : "desligada"],
          ["Estado", this.overrides[towerIndex] === null ? "Automática" : this.overrides[towerIndex] ? "Forçada ligada" : "Forçada desligada"]
        ],
        getActions: () => [
          { label: "Centralizar câmera", onClick: () => this.onFocus?.(tower) },
          {
            label: "Ligar iluminação",
            onClick: () => this.setOverride(towerIndex, true)
          },
          {
            label: "Desligar iluminação",
            onClick: () => this.setOverride(towerIndex, false)
          },
          {
            label: "Modo automático",
            onClick: () => this.setOverride(towerIndex, null)
          }
        ]
      } satisfies SelectableInfo;

      this.group.add(tower);
    });
  }

  private setOverride(index: number, value: boolean | null): void {
    this.overrides[index] = value;
    this.spots[index].userData.override = value;
  }

  /** Animação das luzes de advertência (piscar). */
  update(time: number): void {
    const blink = (Math.sin(time * 2.2) + 1) / 2;
    for (const mat of this.beaconMats) {
      mat.emissiveIntensity = 0.3 + blink * 2.2;
    }
  }

  /** Refletores acesos à noite (intensidade emissiva). */
  setFixturesOn(on: boolean): void {
    for (const mat of this.fixtureMats) {
      mat.emissiveIntensity = on ? 4.2 : 0.08;
    }
  }

  onFocus: ((obj: THREE.Object3D) => void) | null = null;
}