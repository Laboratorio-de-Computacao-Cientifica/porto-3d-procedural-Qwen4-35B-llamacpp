import * as THREE from "three";
import { layout } from "../../config/layout";
import { MaterialFactory } from "../../procedural/MaterialFactory";
import { GeometryFactory } from "../../procedural/GeometryFactory";
import type { SelectableInfo } from "../../core/InteractionManager";

/**
 * Cais e plataforma de terra (§8): laje de concreto, muro do cais com
 * defensas, cabeços de amarração, trilhos do guindaste, escadas de
 * acesso à água, tubulações, canaletas, faixas de segurança e
 * sinalização de berço/ staging.
 */
export class Quay {
  readonly group = new THREE.Group();
  /** Posições mundiais dos cabeços (para as amarras do navio). */
  readonly bollardWorldPositions: THREE.Vector3[] = [];

  constructor(geometries: GeometryFactory, materials: MaterialFactory) {
    const g = geometries;
    const m = materials;
    this.group.name = "quay";

    const { xMin, xMax, zBack, topY } = layout.land;
    const w = xMax - xMin;
    const d = zBack - layout.land.zFront;

    // --- Laje de terra (concreto texturizado) ---
    const slab = new THREE.Mesh(
      new THREE.BoxGeometry(w, topY - layout.quayWall.yBottom, d),
      m.concrete(24, 16)
    );
    slab.position.set((xMin + xMax) / 2, (topY + layout.quayWall.yBottom) / 2, layout.land.zFront + d / 2);
    slab.receiveShadow = true;
    this.group.add(slab);

    // --- Muro do cais: painel de concreto à frente (z=0) ---
    const wallFace = new THREE.Mesh(
      new THREE.BoxGeometry(w, topY - layout.quayWall.yBottom, 0.6),
      m.concrete(30, 3)
    );
    wallFace.position.set((xMin + xMax) / 2, (topY + layout.quayWall.yBottom) / 2, layout.land.zFront - 0.3);
    wallFace.receiveShadow = true;
    this.group.add(wallFace);

    // Juntas verticais no muro (linhas escuras).
    const jointMat = m.paintedSteel(0x5a5f63, 0.1, 0.9);
    for (let jx = xMin + 15; jx < xMax; jx += 15) {
      const joint = new THREE.Mesh(new THREE.BoxGeometry(0.12, topY - layout.quayWall.yBottom, 0.1), jointMat);
      joint.position.set(jx, (topY + layout.quayWall.yBottom) / 2, layout.land.zFront - 0.62);
      this.group.add(joint);
    }

    // --- Defensas de borracha no muro (§8.1) ---
    const fenderGeo = new THREE.CylinderGeometry(0.45, 0.45, 3.4, 10);
    const fenderMat = m.rubber();
    for (let fx = -126; fx <= 126; fx += 14) {
      const fender = new THREE.Mesh(fenderGeo, fenderMat);
      fender.position.set(fx, 2.6, layout.land.zFront - 0.95);
      this.group.add(fender);
    }

    // --- Cabeços de amarração (§8.1) ---
    const bollardGeo = g.bollard();
    const bollardMat = m.paintedSteel(0x2c3540, 0.55, 0.5);
    for (let bx = -75; bx <= 75; bx += 25) {
      const bollard = new THREE.Mesh(bollardGeo, bollardMat);
      bollard.position.set(bx, topY, 2.2);
      bollard.castShadow = true;
      this.group.add(bollard);
      this.bollardWorldPositions.push(new THREE.Vector3(bx, topY + 0.55, 2.2));
    }

    // --- Trilhos do guindaste (§8.1) ---
    const railMat = m.paintedSteel(0x4a4f55, 0.85, 0.28);
    for (const rz of layout.crane.railZ) {
      const rail = new THREE.Mesh(new THREE.BoxGeometry(252, 0.3, 0.42), railMat);
      rail.position.set(0, topY + 0.15, rz);
      rail.receiveShadow = true;
      this.group.add(rail);
      // Dormentes/travessas a cada 6 m.
      const sleeperGeo = new THREE.BoxGeometry(1.2, 0.16, 1.6);
      const sleepers = new THREE.InstancedMesh(sleeperGeo, m.concrete(1, 1), 42);
      const mtx = new THREE.Matrix4();
      for (let i = 0; i < 42; i++) {
        mtx.makeTranslation(-123 + i * 6, topY + 0.06, rz);
        sleepers.setMatrixAt(i, mtx);
      }
      this.group.add(sleepers);
    }

    // --- Escadas de acesso à água (§8.1) ---
    const ladderMat = m.galvanized();
    for (const lx of [-100, 100]) {
      for (const side of [-0.35, 0.35]) {
        const railL = new THREE.Mesh(new THREE.BoxGeometry(0.08, 7.5, 0.08), ladderMat);
        railL.position.set(lx + side, topY - 3.4, layout.land.zFront - 0.75);
        this.group.add(railL);
      }
      for (let r = 0; r < 12; r++) {
        const rung = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.06, 0.06), ladderMat);
        rung.position.set(lx, topY - 0.4 - r * 0.6, layout.land.zFront - 0.75);
        this.group.add(rung);
      }
    }

    // --- Tubulações no muro (§8.1) ---
    const pipeMat = m.galvanized();
    for (const [py, pr] of [[5.0, 0.3], [4.2, 0.22]] as const) {
      const pipe = new THREE.Mesh(new THREE.CylinderGeometry(pr, pr, w - 10, 10), pipeMat);
      pipe.rotation.z = Math.PI / 2;
      pipe.position.set((xMin + xMax) / 2, py, layout.land.zFront - 0.75);
      this.group.add(pipe);
      // Flanges.
      for (let fx = xMin + 20; fx < xMax - 10; fx += 30) {
        const flange = new THREE.Mesh(new THREE.CylinderGeometry(pr + 0.09, pr + 0.09, 0.14, 10), pipeMat);
        flange.rotation.z = Math.PI / 2;
        flange.position.set(fx, py, layout.land.zFront - 0.75);
        this.group.add(flange);
      }
    }

    // --- Canaleta e caixa de inspeção (§8.1) ---
    const gutter = new THREE.Mesh(
      new THREE.BoxGeometry(w - 4, 0.1, 0.7),
      m.paintedSteel(0x3a3d40, 0.2, 0.9)
    );
    gutter.position.set((xMin + xMax) / 2, topY + 0.02, 4.2);
    this.group.add(gutter);
    for (let cx = -120; cx <= 120; cx += 40) {
      const box = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.12, 1.2), m.paintedSteel(0x4a4f55, 0.5, 0.6));
      box.position.set(cx, topY + 0.03, 6.5);
      this.group.add(box);
    }

    // --- Faixas de segurança e zebrada (§8.3) ---
    const yellowMat = m.paintedSteel(0xe8b535, 0.1, 0.75);
    const edgeLine = new THREE.Mesh(new THREE.BoxGeometry(w - 6, 0.06, 0.35), yellowMat);
    edgeLine.position.set((xMin + xMax) / 2, topY + 0.04, 5.4);
    this.group.add(edgeLine);

    // Faixa zebrada de pedestres cruzando a via do cais.
    const zebra = new THREE.Mesh(
      new THREE.PlaneGeometry(5, 8),
      m.floorMarking("zebra")
    );
    zebra.rotation.x = -Math.PI / 2;
    zebra.position.set(0, topY + 0.07, layout.roads.quayRoadZ);
    this.group.add(zebra);

    // --- Marcação da área de staging (§7.4) ---
    const stageLineMat = m.paintedSteel(0xe8ecef, 0.1, 0.8);
    for (let c = 0; c < layout.staging.cols; c++) {
      const sx = layout.staging.colX0 + c * layout.staging.colPitch;
      // Retângulo da vaga (4 linhas finas).
      const hw = layout.staging.colPitch / 2 - 0.6;
      const hd = 1.6;
      for (const [ox, oz, sw, sd] of [
        [0, -hd, hw * 2, 0.14],
        [0, hd, hw * 2, 0.14],
        [-hw, 0, 0.14, hd * 2],
        [hw, 0, 0.14, hd * 2]
      ] as const) {
        const line = new THREE.Mesh(new THREE.BoxGeometry(sw, 0.05, sd), stageLineMat);
        line.position.set(sx + ox, topY + 0.05, layout.staging.z + oz);
        this.group.add(line);
      }
    }

    // --- Placas de berço e área (§8.3) ---
    const berthSign = new THREE.Mesh(
      new THREE.BoxGeometry(10, 2.4, 0.15),
      m.sign("BERÇO 01", "#12324a", "#e8f2fa")
    );
    berthSign.position.set(-95, topY + 3.4, 1.2);
    this.group.add(berthSign);
    for (const px of [-99.5, -90.5]) {
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.16, 3.4, 0.16), m.galvanized());
      post.position.set(px, topY + 1.7, 1.2);
      this.group.add(post);
    }
    const stagingSign = new THREE.Mesh(
      new THREE.BoxGeometry(8, 1.8, 0.12),
      m.sign("TRANSFERÊNCIA", "#3a2f10", "#e8b535")
    );
    stagingSign.position.set(0, topY + 2.6, layout.staging.z + 3.4);
    this.group.add(stagingSign);
    for (const px of [-3.6, 3.6]) {
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.12, 2.6, 0.12), m.galvanized());
      post.position.set(px, topY + 1.3, layout.staging.z + 3.4);
      this.group.add(post);
    }

    this.group.userData.selectable = this.buildSelectable();
  }

  private buildSelectable(): SelectableInfo {
    return {
      name: "CAIS INDUSTRIAL — BERÇO 01",
      kind: "Plataforma de atracação (220 × 40 m)",
      getRows: () => [
        ["Extensão", "290 m de frente de atracação"],
        ["Nível", "+6,0 m acima do maré"],
        ["Trilhos", "Bitola 20 m (guindaste STS)"],
        ["Defesas", "Borracha, paso 14 m"],
        ["Cabeços", "8 unidades"]
      ]
    };
  }
}