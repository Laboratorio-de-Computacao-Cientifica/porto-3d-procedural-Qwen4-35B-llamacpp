import * as THREE from "three";
import { layout } from "../../config/layout";
import { MaterialFactory } from "../../procedural/MaterialFactory";
import { GeometryFactory } from "../../procedural/GeometryFactory";

/**
 * Vias internas e sinalização de piso (§8.3, §10.4): asfalto das
 * vias, faixas centrais tracejadas (instanciadas), zebras, setas,
 * faixas de parada, placas de velocidade e identificação do terminal.
 */
export class Roads {
  readonly group = new THREE.Group();

  constructor(geometries: GeometryFactory, materials: MaterialFactory) {
    const m = materials;
    this.group.name = "roads";
    const topY = layout.land.topY;
    const asphalt = m.asphalt();

    // --- Superfícies de asfalto ---
    const roadSpecs: Array<[number, number, number, number]> = [
      // [cx, cz, width(x), depth(z)]
      [0, layout.roads.quayRoadZ, 228, layout.roads.quayRoadWidth], // via do cais
      [-layout.roads.perimeterX, 106, 8, 124], // perimetral oeste
      [layout.roads.perimeterX, 106, 8, 124], // perimetral leste
      [0, layout.roads.southRoadZ, 232, 9], // via sul
      [0, 191, 10, 27], // acesso à portaria
      [0, layout.roads.yardLaneZ, 212, 7] // corredor do pátio
    ];
    for (const [cx, cz, rw, rd] of roadSpecs) {
      const road = new THREE.Mesh(new THREE.BoxGeometry(rw, 0.09, rd), asphalt);
      road.position.set(cx, topY + 0.045, cz);
      road.receiveShadow = true;
      this.group.add(road);
    }

    // --- Faixas centrais tracejadas (InstancedMesh) ---
    const dashMat = m.paintedSteel(0xd8dce0, 0.05, 0.8);
    const dashGeo = new THREE.BoxGeometry(2.4, 0.05, 0.22);
    const dashes: THREE.Matrix4[] = [];
    const mtx = new THREE.Matrix4();
    const rotY = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), Math.PI / 2);

    const addDashes = (
      x0: number, z0: number, x1: number, z1: number, step: number, vertical: boolean
    ): void => {
      const len = Math.hypot(x1 - x0, z1 - z0);
      const n = Math.floor(len / step);
      for (let i = 0; i <= n; i++) {
        const t = i / n;
        mtx.compose(
          new THREE.Vector3(x0 + (x1 - x0) * t, topY + 0.1, z0 + (z1 - z0) * t),
          vertical ? rotY : new THREE.Quaternion(),
          new THREE.Vector3(1, 1, 1)
        );
        dashes.push(mtx.clone());
      }
    };
    addDashes(-110, layout.roads.quayRoadZ, 110, layout.roads.quayRoadZ, 7, false);
    addDashes(-112, 48, -112, 164, 7, true);
    addDashes(112, 48, 112, 164, 7, true);
    addDashes(-110, layout.roads.southRoadZ, 110, layout.roads.southRoadZ, 7, false);
    addDashes(0, 180, 0, 202, 7, true);
    addDashes(-104, layout.roads.yardLaneZ, 104, layout.roads.yardLaneZ, 8, false);

    const dashMesh = new THREE.InstancedMesh(dashGeo, dashMat, dashes.length);
    dashes.forEach((mm, i) => dashMesh.setMatrixAt(i, mm));
    this.group.add(dashMesh);

    // --- Zebras de pedestres (§8.3) ---
    const zebraSpots: Array<[number, number, number]> = [
      [0, layout.roads.southRoadZ, 0], // acesso portaria × via sul
      [-layout.roads.perimeterX, layout.roads.quayRoadZ, 0],
      [layout.roads.perimeterX, layout.roads.quayRoadZ, 0]
    ];
    for (const [zx, zz, rot] of zebraSpots) {
      const zebra = new THREE.Mesh(new THREE.PlaneGeometry(5, 8), m.floorMarking("zebra"));
      zebra.rotation.x = -Math.PI / 2;
      zebra.rotation.z = rot;
      zebra.position.set(zx, topY + 0.11, zz);
      this.group.add(zebra);
    }

    // --- Setas direcionais na via do cais ---
    for (const [ax, dir] of [[-70, 1], [70, -1]] as const) {
      const arrow = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 2.6), m.floorMarking("arrow"));
      arrow.rotation.x = -Math.PI / 2;
      arrow.rotation.z = dir > 0 ? -Math.PI / 2 : Math.PI / 2;
      arrow.position.set(ax, topY + 0.11, layout.roads.quayRoadZ + dir * 2);
      this.group.add(arrow);
    }

    // --- Faixa de parada no staging ---
    const stopLine = new THREE.Mesh(new THREE.PlaneGeometry(4, 2.2), m.floorMarking("stop"));
    stopLine.rotation.x = -Math.PI / 2;
    stopLine.position.set(0, topY + 0.11, layout.staging.z + 5.5);
    this.group.add(stopLine);

    // --- Placas de velocidade e terminal (§8.3) ---
    const signSpots: Array<[string, number, number]> = [
      ["30", -104, layout.roads.quayRoadZ + 6],
      ["30", 104, layout.roads.quayRoadZ + 6],
      ["30", 6, layout.roads.southRoadZ - 6],
      ["TERMINAL PRT-2026", -40, layout.roads.southRoadZ + 6]
    ];
    for (const [text, sx, sz] of signSpots) {
      const big = text.length > 3;
      const plate = new THREE.Mesh(
        new THREE.BoxGeometry(big ? 9 : 1.5, big ? 2 : 1.5, 0.1),
        m.sign(text, big ? "#12324a" : "#e8ecef", big ? "#e8f2fa" : "#16181a")
      );
      plate.position.set(sx, topY + (big ? 3.2 : 2.6), sz);
      this.group.add(plate);
      const pole = new THREE.Mesh(
        new THREE.BoxGeometry(0.12, big ? 3.2 : 2.6, 0.12),
        m.galvanized()
      );
      pole.position.set(sx, topY + (big ? 1.6 : 1.3), sz);
      this.group.add(pole);
    }

    // --- Numeração de fileiras do pátio (§8.3) ---
    for (let r = 0; r < layout.yard.rowZ.length; r++) {
      const plate = new THREE.Mesh(
        new THREE.BoxGeometry(1.6, 1.6, 0.08),
        m.sign(`B${r + 1}`, "#12324a", "#e8f2fa")
      );
      plate.position.set(-106, topY + 2.2, layout.yard.rowZ[r]);
      this.group.add(plate);
      const pole = new THREE.Mesh(new THREE.BoxGeometry(0.1, 2.2, 0.1), m.galvanized());
      pole.position.set(-106, topY + 1.1, layout.yard.rowZ[r]);
      this.group.add(pole);
    }
  }
}