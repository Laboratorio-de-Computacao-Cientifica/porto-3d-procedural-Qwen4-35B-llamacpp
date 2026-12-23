import * as THREE from "three";
import { layout } from "../../config/layout";
import { MaterialFactory } from "../../procedural/MaterialFactory";
import { GeometryFactory } from "../../procedural/GeometryFactory";
import type { SelectableInfo } from "../../core/InteractionManager";

/**
 * Armazém industrial procedural (memorial.txt §11.1): estrutura
 * metálica, telhado inclinado com telhas corrugadas, portões
 * industriais, janelas, calhas, docas, iluminação externa, placas,
 * ventiladores de cobertura e tubulações externas.
 */
export class Warehouse {
  readonly group = new THREE.Group();
  private floodMats: THREE.MeshStandardMaterial[] = [];

  constructor(geometries: GeometryFactory, materials: MaterialFactory) {
    const g = geometries;
    const m = materials;
    const { x, z, w, d, h } = layout.buildings.warehouse;
    this.group.name = "warehouse";
    this.group.position.set(x, layout.land.topY, z);

    const wallMat = m.facade(8, 2, "#5d6a74");
    const roofMat = m.corrugatedRoof();
    const steelMat = m.paintedSteel(0x4a5560, 0.6, 0.45);

    // Corpo principal.
    const body = new THREE.Mesh(g.box(w, h, d), wallMat);
    body.position.y = h / 2;
    body.castShadow = true;
    body.receiveShadow = true;
    this.group.add(body);

    // Telhado em duas águas (duas rampas inclinadas).
    const roofRise = 2.6;
    const rampLen = Math.hypot(d / 2, roofRise);
    for (const side of [1, -1]) {
      const ramp = new THREE.Mesh(g.box(w + 1.2, 0.18, rampLen), roofMat);
      ramp.position.set(0, h + roofRise / 2, side * (d / 4));
      ramp.rotation.x = side * Math.atan2(roofRise, d / 2);
      ramp.castShadow = true;
      this.group.add(ramp);
    }
    // Pináculo.
    const ridge = new THREE.Mesh(g.box(w + 1.3, 0.3, 0.5), steelMat);
    ridge.position.set(0, h + roofRise + 0.1, 0);
    this.group.add(ridge);

    // Frontões (triângulos nas extremidades) — boxes finos inclinados.
    for (const sx of [-1, 1]) {
      const gable = new THREE.Mesh(g.box(0.3, roofRise, d), wallMat);
      gable.position.set(sx * (w / 2), h + roofRise / 2 - 0.4, 0);
      gable.rotation.x = 0;
      gable.scale.y = 0.999;
      this.group.add(gable);
    }

    // Portões industriais (seções) na fachada sul (+z, voltada ao pátio).
    const doorMat = m.paintedSteel(0x8a9299, 0.55, 0.5);
    for (let i = 0; i < 3; i++) {
      const dx = -w / 2 + 8 + i * 14;
      const door = new THREE.Mesh(g.box(6, 5.5, 0.25), doorMat);
      door.position.set(dx, 2.75, d / 2 + 0.13);
      this.group.add(door);
      // Ripado horizontal do portão.
      for (let r = 0; r < 5; r++) {
        const rib = new THREE.Mesh(g.box(6, 0.08, 0.06), steelMat);
        rib.position.set(dx, 0.7 + r * 1.05, d / 2 + 0.28);
        this.group.add(rib);
      }
      //Doca: plataforma + abrigo + borracha.
      const dock = new THREE.Mesh(g.box(7, 1.2, 2.2), m.concrete(2, 1));
      dock.position.set(dx, 0.6, d / 2 + 1.2);
      this.group.add(dock);
      const shelter = new THREE.Mesh(g.box(6.4, 1.6, 0.5), m.rubber());
      shelter.position.set(dx, 4.6, d / 2 + 0.4);
      this.group.add(shelter);
    }

    // Janelas na faixa superior.
    const winMat = m.glass();
    const winBand = new THREE.Mesh(g.box(w - 2, 1.2, 0.12), winMat);
    winBand.position.set(0, h - 1.6, d / 2 + 0.07);
    this.group.add(winBand);
    const winBand2 = winBand.clone();
    winBand2.position.z = -(d / 2 + 0.07);
    this.group.add(winBand2);

    // Calhas e tubulações externas (§11.1).
    for (const sx of [-1, 1]) {
      const gutter = new THREE.Mesh(g.box(0.3, 0.3, d + 1), m.galvanized());
      gutter.position.set(sx * (w / 2 + 0.5), h + 0.1, 0);
      this.group.add(gutter);
      const downpipe = new THREE.Mesh(g.cylinder(0.12, 0.12, h, 6), m.galvanized());
      downpipe.position.set(sx * (w / 2 + 0.5), h / 2, d / 2 - 1);
      this.group.add(downpipe);
    }
    // Tubulação de processo na lateral.
    for (let i = 0; i < 3; i++) {
      const pipe = new THREE.Mesh(g.cylinder(0.16, 0.16, d - 2, 8), m.galvanized());
      pipe.rotation.x = Math.PI / 2;
      pipe.position.set(-w / 2 - 0.6 - i * 0.45, 3 + i * 0.7, 0);
      this.group.add(pipe);
    }

    // Ventiladores de cobertura.
    for (const vx of [-12, 0, 12]) {
      const ventBase = new THREE.Mesh(g.cylinder(0.9, 1.1, 0.8, 10), steelMat);
      ventBase.position.set(vx, h + roofRise * 0.55 + 0.6, 0);
      this.group.add(ventBase);
      const ventCap = new THREE.Mesh(g.cylinder(1.25, 1.25, 0.25, 10), m.galvanized());
      ventCap.position.set(vx, h + roofRise * 0.55 + 1.15, 0);
      this.group.add(ventCap);
    }

    // Iluminação externa (refletores emissivos na fachada).
    for (const dx of [-14, 0, 14]) {
      const fixtureMat = new THREE.MeshStandardMaterial({
        color: 0x22252a,
        emissive: 0xffe9b8,
        emissiveIntensity: 0.1,
        roughness: 0.4
      });
      this.floodMats.push(fixtureMat);
      const fixture = new THREE.Mesh(g.box(0.9, 0.5, 0.4), fixtureMat);
      fixture.position.set(dx, h - 0.6, d / 2 + 0.35);
      this.group.add(fixture);
    }

    // Placa de identificação.
    const sign = new THREE.Mesh(g.box(9, 2, 0.15), m.sign("ARMAZÉM PRT-01"));
    sign.position.set(0, h + 1.2, d / 2 + 0.2);
    this.group.add(sign);

    this.group.userData.selectable = this.buildSelectable();
  }

  setNightLights(on: boolean): void {
    for (const mat of this.floodMats) mat.emissiveIntensity = on ? 2.4 : 0.1;
  }

  private buildSelectable(): SelectableInfo {
    return {
      name: "ARMAZÉM PRT-01",
      kind: "Edificação industrial — carga fracionada",
      getRows: () => [
        ["Dimensões", "45 × 25 × 12 m"],
        ["Docas", "3 posições"],
        ["Estrutura", "Metálica + telha corrugada"],
        ["Uso", "Armazém de contêineres fracionados"]
      ]
    };
  }
}