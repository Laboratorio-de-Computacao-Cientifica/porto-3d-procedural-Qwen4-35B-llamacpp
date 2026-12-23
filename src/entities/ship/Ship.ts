import * as THREE from "three";
import { layout } from "../../config/layout";
import { sceneConfig } from "../../config/sceneConfig";
import { MaterialFactory } from "../../procedural/MaterialFactory";
import { GeometryFactory } from "../../procedural/GeometryFactory";
import { SeededRandom } from "../../procedural/SeededRandom";
import type { SelectableInfo } from "../../core/InteractionManager";

/**
 * Navio porta-contêineres procedural (memorial.txt §5).
 *
 * O casco é gerado por loftagem de seções transversais (não é um
 * paralelepípedo): estações ao longo do compasso definem meia-boca,
 * linha de fundo e pontal; as seções são unidas por quad, com proa
 * afilada, transsom na popa, faixa de bootstrap vermelha e convés
 * metálico. Superestrutura de múltiplos pavimentos, convés detalhado,
 * amarras dinâmicas e balanço sutil (§5.4).
 */

const SHIP_NAME = "MV AURORA PRT";

interface HullStation {
  x: number;
  halfBeam: number;
  keelY: number;
  deckY: number;
}

/** Meia-boca ao longo do compasso (§5.1: proa afilada, popa diferenciada). */
function halfBeamAt(x: number): number {
  const B = layout.ship.beam / 2; // 12.5
  if (x < -45) {
    // Entrada de proa: afilada até quase um ponto em x = -80.
    const t = Math.min(1, (-45 - x) / 35);
    return Math.max(0.25, B * (1 - Math.pow(t, 1.8)));
  }
  if (x > 48) {
    // Popa: transsom amplo (curvatura suave para 10 m de meia-boca).
    const t = Math.min(1, (x - 48) / 31);
    return B - 2.5 * Math.pow(t, 1.5);
  }
  return B;
}

/** Linha de flutuação (convés mais alto na proa e na popa — "sheer"). */
function deckYAt(x: number): number {
  const base = layout.ship.deckY;
  if (x < -40) return base + 2.1 * Math.pow(Math.min(1, (-40 - x) / 40), 1.5);
  if (x > 52) return base + 0.9 * Math.pow(Math.min(1, (x - 52) / 28), 2);
  return base;
}

/** Linha de fundo (sobe na proa e no transsom). */
function keelYAt(x: number): number {
  if (x < -60) return -4 + 2.4 * Math.pow(Math.min(1, (-60 - x) / 20), 1.6);
  if (x > 70) return -4 + 0.9 * Math.pow(Math.min(1, (x - 70) / 9), 2);
  return -4;
}

/** Constrói a malha do casco por loftagem (§5.1). */
function buildHullGeometry(): THREE.BufferGeometry {
  const stations: HullStation[] = [];
  const N = 26;
  for (let i = 0; i < N; i++) {
    const x = -80 + (i / (N - 1)) * 159; // -80 .. +79
    stations.push({ x, halfBeam: halfBeamAt(x), keelY: keelYAt(x), deckY: deckYAt(x) });
  }

  // Pontos da seção transversal (9 por estação, semilado esquerdo/direito):
  //  0: quilha | 1..4: semilado bombordo (de baixo para cima)
  //  5..8: semilado boreste (espelhado)
  const RING = 9;
  const positions: number[] = [];
  const colors: number[] = [];
  const indices: number[] = [];

  const navy = new THREE.Color(sceneConfig.ship.hullColor);
  const red = new THREE.Color(0x6e2f2a);
  const stripe = new THREE.Color(0x2a2d31);
  const c = new THREE.Color();

  const sectionPoint = (s: HullStation, j: number, out: THREE.Vector3): THREE.Vector3 => {
    const d = s.deckY - s.keelY;
    const hw = s.halfBeam;
    // Perfil: quilha → bilge → boca máxima → bordo de convés.
    const profile: Array<[number, number]> = [
      [0, 0], // 0 quilha
      [0.5, 0.1], // 1
      [0.88, 0.38], // 2 viragem de bilge
      [1.0, 0.72], // 3 boca máxima
      [0.985, 1.0] // 4 bordo de convés
    ];
    let zz: number, yy: number;
    if (j <= 4) {
      [zz, yy] = profile[j];
      zz *= hw;
      yy = s.keelY + d * yy;
      out.set(s.x, yy, zz); // bombordo: +z (voltado ao cais)
    } else {
      [zz, yy] = profile[8 - j];
      zz *= hw;
      yy = s.keelY + d * yy;
      out.set(s.x, yy, -zz); // boreste: -z (mar)
    }
    return out;
  };

  // Cores por altura (bootstrap vermelho, faixa, naval acima).
  const colorForY = (y: number): THREE.Color => {
    if (y < 1.5) return c.copy(red);
    if (y < 2.2) return c.copy(stripe);
    return c.copy(navy);
  };

  const v = new THREE.Vector3();
  // Vértices do casco (laterais).
  for (const s of stations) {
    for (let j = 0; j < RING; j++) {
      sectionPoint(s, j, v);
      positions.push(v.x, v.y, v.z);
      const col = colorForY(v.y);
      colors.push(col.r, col.g, col.b);
    }
  }
  // Quad entre estações consecutivas (8 segmentos por par).
  for (let i = 0; i < stations.length - 1; i++) {
    for (let j = 0; j < RING - 1; j++) {
      const a = i * RING + j;
      const b = (i + 1) * RING + j;
      indices.push(a, b, a + 1, b, b + 1, a + 1);
    }
  }

  // Convés (tampa superior) com vértices próprios (cor de convés).
  const deckBase = positions.length / 3;
  const deckColor = new THREE.Color(sceneConfig.ship.deckColor);
  for (const s of stations) {
    for (const side of [1, -1]) {
      positions.push(s.x, s.deckY + 0.02, side * s.halfBeam * 0.985);
      colors.push(deckColor.r, deckColor.g, deckColor.b);
    }
  }
  for (let i = 0; i < stations.length - 1; i++) {
    const a = deckBase + i * 2;
    // Winding com normal para cima (+Y).
    indices.push(a, a + 2, a + 1, a + 1, a + 2, a + 3);
  }

  // Transsom (fechamento da popa): lè de vértices da última estação.
  const last = stations[stations.length - 1];
  const transomBase = positions.length / 3;
  const transomPts: THREE.Vector3[] = [];
  for (let j = 0; j < RING; j++) {
    sectionPoint(last, j, v);
    transomPts.push(v.clone());
    positions.push(v.x + 0.6, v.y, v.z);
    const col = colorForY(v.y);
    colors.push(col.r * 0.92, col.g * 0.92, col.b * 0.92);
  }
  // Centro do transsom.
  const centerIdx = positions.length / 3;
  positions.push(last.x + 0.9, (last.deckY + last.keelY) / 2, 0);
  colors.push(navy.r * 0.9, navy.g * 0.9, navy.b * 0.9);
  for (let j = 0; j < RING - 1; j++) {
    indices.push(centerIdx, transomBase + j, transomBase + j + 1);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

export interface ShipMotion {
  heave: number;
  roll: number;
  pitch: number;
}

export class Ship {
  readonly group = new THREE.Group();

  private materials: MaterialFactory;
  private geometries: GeometryFactory;
  private rng: SeededRandom;

  private motionTime = 0;
  motion: ShipMotion = { heave: 0, roll: 0, pitch: 0 };

  private radar: THREE.Object3D | null = null;
  private navLights: THREE.Mesh[] = [];
  private windowMats: THREE.MeshStandardMaterial[] = [];
  private mooringLines: Array<{ line: THREE.Line; shipLocal: THREE.Vector3; quayWorld: THREE.Vector3 }> = [];
  private foam: THREE.Mesh | null = null;
  private fogSmokeAnchor = new THREE.Object3D();

  /** Posições dos bits de amarra no convés (coordenadas locais do navio). */
  private deckBollards: THREE.Vector3[] = [];

  constructor(materials: MaterialFactory, geometries: GeometryFactory, seed: number) {
    this.materials = materials;
    this.geometries = geometries;
    this.rng = new SeededRandom(seed ^ 0x5b0c3);

    this.group.name = "ship";
    this.group.position.set(layout.ship.centerX, 0, layout.ship.centerZ);

    this.buildHull();
    this.buildDeckDetails();
    this.buildSuperstructure();
    this.buildFoam();
    this.group.userData.selectable = this.buildSelectable();
  }

  // ---------- Casco ----------

  private buildHull(): void {
    const hullMat = new THREE.MeshStandardMaterial({
      vertexColors: true,
      metalness: 0.55,
      roughness: 0.48,
      side: THREE.DoubleSide // garante visibilidade do transsom/proa
    });
    const hull = new THREE.Mesh(buildHullGeometry(), hullMat);
    hull.castShadow = true;
    hull.receiveShadow = true;
    this.group.add(hull);

    // Nome do navio nas laterais da proa (§5.1).
    const nameMat = new THREE.MeshStandardMaterial({
      map: this.materials.textures.shipName(SHIP_NAME),
      transparent: true,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -3,
      metalness: 0.2,
      roughness: 0.6
    });
    // Posicionado no corpo paralelo (casco quase reto) para não flutuar.
    const nameGeo = new THREE.PlaneGeometry(20, 2.6);
    for (const side of [1, -1]) {
      const plane = new THREE.Mesh(nameGeo, nameMat);
      plane.position.set(-38, 4.8, side * (halfBeamAt(-38) + 0.07));
      plane.rotation.y = side > 0 ? 0 : Math.PI;
      this.group.add(plane);
    }

    // Marcações de calado estilizadas (§5.1).
    const draftMat = new THREE.MeshStandardMaterial({
      map: this.materials.textures.draftMarks(),
      transparent: true,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -3
    });
    const draftGeo = new THREE.PlaneGeometry(1.6, 6.4);
    for (const [dx, side] of [[-72, 1], [-72, -1], [70, 1], [70, -1]] as const) {
      const plane = new THREE.Mesh(draftGeo, draftMat);
      plane.position.set(dx, 1.2, side * (halfBeamAt(dx) + 0.05));
      plane.rotation.y = side > 0 ? 0 : Math.PI;
      this.group.add(plane);
    }
  }

  // ---------- Convés (§5.3) ----------

  private buildDeckDetails(): void {
    const g = this.geometries;
    const m = this.materials;
    const steel = m.paintedSteel(0x55636e);
    const darkSteel = m.paintedSteel(0x39434c);

    // Carenas de porão sob as baías de contêineres.
    const coamingGeo = new THREE.BoxGeometry(
      layout.ship.bayPitch - 1.1,
      0.28,
      layout.ship.columnPitch - 0.2
    );
    const coamings = new THREE.InstancedMesh(coamingGeo, darkSteel, 35);
    const mtx = new THREE.Matrix4();
    let n = 0;
    for (let r = 0; r < sceneConfig.ship.containerRows; r++) {
      for (let col = 0; col < sceneConfig.ship.containerColumns; col++) {
        // Coordenadas locais do navio (grupo já está posicionado no mundo).
        const x = (r - (sceneConfig.ship.containerRows - 1) / 2) * layout.ship.bayPitch;
        const z = (col - (sceneConfig.ship.containerColumns - 1) / 2) * layout.ship.columnPitch;
        mtx.makeTranslation(x, layout.ship.hatchY - 0.14, z);
        coamings.setMatrixAt(n++, mtx);
      }
    }
    coamings.count = n;
    coamings.castShadow = true;
    this.group.add(coamings);

    // Passadiços de circulação nas bordas do convés.
    const walkMat = m.paintedSteel(0x4a5560);
    for (const side of [1, -1]) {
      const walk = new THREE.Mesh(new THREE.BoxGeometry(150, 0.06, 2.2), walkMat);
      walk.position.set(-2, layout.ship.deckY + 0.06, side * 10.4);
      this.group.add(walk);
    }

    // Corrimões nas bordas do convés (§5.2/§5.3).
    const railGeo = g.railing(150, 1.1, 3);
    for (const side of [1, -1]) {
      const rail = new THREE.Mesh(railGeo, m.galvanized());
      rail.position.set(-2, layout.ship.deckY + 0.3, side * 12.1);
      this.group.add(rail);
    }
    const bowRail = new THREE.Mesh(g.railing(18, 1.1, 2.5), m.galvanized());
    bowRail.position.set(-76, layout.ship.deckY + 1.4, 0);
    bowRail.rotation.y = Math.PI / 2;
    this.group.add(bowRail);

    // Guinchos de proa (windlass) e cabrestantes ao longo do convés.
    for (const side of [1, -1]) {
      const winchBase = new THREE.Mesh(g.box(3.2, 0.9, 1.6), darkSteel);
      winchBase.position.set(-70, layout.ship.deckY + 0.7, side * 8.6);
      this.group.add(winchBase);
      const drum = new THREE.Mesh(g.cylinder(0.55, 0.55, 2.4, 10), steel);
      drum.rotation.z = Math.PI / 2;
      drum.position.set(-70, layout.ship.deckY + 1.35, side * 8.6);
      this.group.add(drum);
    }
    for (let i = 0; i < 4; i++) {
      const side = i % 2 === 0 ? 1 : -1;
      const wx = -30 + i * 26;
      const winch = new THREE.Mesh(g.box(1.8, 0.7, 1.1), darkSteel);
      winch.position.set(wx, layout.ship.deckY + 0.6, side * 10.6);
      this.group.add(winch);
    }

    // Cabeços de amarração no convés (âncora das amarras).
    const bollardGeo = g.bollard();
    const bollardMat = m.paintedSteel(0x2c3540);
    const bollardSpots: Array<[number, number]> = [
      [-74, 9.5], [-52, 11], [-20, 11.2], [16, 11.2], [48, 11], [72, 9]
    ];
    for (const [bx, bz] of bollardSpots) {
      const b = new THREE.Mesh(bollardGeo, bollardMat);
      // z ajustado para dentro do convés conforme a meia-boca local.
      const z = Math.sign(bz) * Math.min(Math.abs(bz), halfBeamAt(bx) * 0.9);
      b.position.set(bx, layout.ship.deckY + 0.25, z);
      this.group.add(b);
      this.deckBollards.push(new THREE.Vector3(bx, layout.ship.deckY + 0.6, z));
    }

    // Escotilhas e tampas de porão decorativas.
    for (let i = 0; i < 6; i++) {
      const hatch = new THREE.Mesh(g.box(2.4, 0.18, 2.4), steel);
      hatch.position.set(-40 + i * 22, layout.ship.deckY + 0.12, i % 2 === 0 ? 11.4 : -11.4);
      this.group.add(hatch);
    }

    // Âncora estilizada na proa.
    const anchor = new THREE.Mesh(g.box(0.5, 2.2, 1.1), m.rusted());
    anchor.position.set(-78.4, 3.4, halfBeamAt(-78) * 0.4);
    this.group.add(anchor);

    // Sinalização horizontal do convés (faixa de segurança).
    const stripeMat = m.paintedSteel(0xc9a227, 0.2, 0.7);
    for (const side of [1, -1]) {
      const stripe = new THREE.Mesh(new THREE.BoxGeometry(148, 0.05, 0.3), stripeMat);
      stripe.position.set(-2, layout.ship.deckY + 0.1, side * 9.1);
      this.group.add(stripe);
    }
  }

  // ---------- Superestrutura (§5.2) ----------

  private buildSuperstructure(): void {
    const g = this.geometries;
    const m = this.materials;
    const white = m.paintedSteel(0xd8dde2, 0.3, 0.55);
    const wall = m.paintedSteel(0xc4cbd2, 0.35, 0.5);

    const supX = 63; // centro da superestrutura (popa)

    // Material de janelas OWNED pelo navio (iluminação interna noturna
    // não pode afetar o vidro compartilhado de cabines/caminhões).
    const shipGlass = new THREE.MeshStandardMaterial({
      color: 0x2a4356,
      metalness: 0.9,
      roughness: 0.12,
      transparent: true,
      opacity: 0.78,
      emissive: 0x000000,
      emissiveIntensity: 0
    });
    this.windowMats.push(shipGlass);

    const tiers = [
      { w: 22, d: 17, h: 4.2, y: layout.ship.deckY },
      { w: 19, d: 15, h: 3.6, y: layout.ship.deckY + 4.2 },
      { w: 15, d: 12.5, h: 3.4, y: layout.ship.deckY + 7.8 }
    ];

    tiers.forEach((t, i) => {
      const block = new THREE.Mesh(g.box(t.w, t.h, t.d), i === 2 ? white : wall);
      block.position.set(supX, t.y + t.h / 2, 0);
      block.castShadow = true;
      block.receiveShadow = true;
      this.group.add(block);

      // Faixa de janelas panorâmicas (vidro diferenciado).
      const glassMat = shipGlass;
      const bandH = t.h * 0.42;
      for (const side of [1, -1]) {
        const band = new THREE.Mesh(new THREE.BoxGeometry(t.w - 1.6, bandH, 0.12), glassMat);
        band.position.set(supX, t.y + t.h * 0.58, side * (t.d / 2 + 0.03));
        this.group.add(band);
      }
      // Janelas da frente (voltada para proa, -x).
      const front = new THREE.Mesh(new THREE.BoxGeometry(0.12, bandH, t.d - 2), glassMat);
      front.position.set(supX - t.w / 2 - 0.03, t.y + t.h * (i === 2 ? 0.55 : 0.58), 0);
      this.group.add(front);

      // Corrimão da plataforma.
      if (i < 2) {
        const rail = new THREE.Mesh(g.railing(t.w + 1.6, 1.0, 2.4), m.galvanized());
        rail.position.set(supX, t.y + t.h, t.d / 2 + 0.7);
        this.group.add(rail);
        const rail2 = rail.clone();
        rail2.position.z = -(t.d / 2 + 0.7);
        this.group.add(rail2);
      }
    });

    // Ponte de comando: fronteira inclinada (detalhe característico).
    const bridgeFront = new THREE.Mesh(g.box(0.9, 3.0, 12.2), white);
    bridgeFront.position.set(supX - 7.9, layout.ship.deckY + 9.6, 0);
    bridgeFront.rotation.z = 0.22;
    this.group.add(bridgeFront);
    const bridgeGlass = new THREE.Mesh(new THREE.BoxGeometry(0.14, 1.7, 11.6), shipGlass);
    bridgeGlass.position.set(supX - 8.2, layout.ship.deckY + 10.1, 0);
    bridgeGlass.rotation.z = 0.22;
    this.group.add(bridgeGlass);

    // Asas da ponte (walkways laterais).
    for (const side of [1, -1]) {
      const wing = new THREE.Mesh(g.box(2.6, 0.3, 2.2), wall);
      wing.position.set(supX - 6.5, layout.ship.deckY + 8.1, side * 7.6);
      this.group.add(wing);
      const wingRail = new THREE.Mesh(g.railing(2.6, 1.0, 1.3), m.galvanized());
      wingRail.position.set(supX - 6.5, layout.ship.deckY + 8.25, side * 8.6);
      this.group.add(wingRail);
    }

    // Chaminé (§5.2).
    const funnelX = supX + 13.5;
    const funnelMat = m.paintedSteel(0x27415c, 0.5, 0.45);
    const funnel = new THREE.Mesh(new THREE.CylinderGeometry(1.9, 2.3, 7.5, 12), funnelMat);
    funnel.position.set(funnelX, layout.ship.deckY + 7.5, 0);
    funnel.castShadow = true;
    this.group.add(funnel);
    const funnelBand = new THREE.Mesh(new THREE.CylinderGeometry(1.95, 1.95, 1.4, 12), m.paintedSteel(0xc46a28, 0.4, 0.5));
    funnelBand.position.set(funnelX, layout.ship.deckY + 9.6, 0);
    this.group.add(funnelBand);
    const funnelCap = new THREE.Mesh(new THREE.CylinderGeometry(2.0, 1.9, 0.5, 12), m.paintedSteel(0x1a1d22, 0.4, 0.7));
    funnelCap.position.set(funnelX, layout.ship.deckY + 11.4, 0);
    this.group.add(funnelCap);
    this.fogSmokeAnchor.position.set(funnelX, layout.ship.deckY + 11.8, 0);
    this.group.add(this.fogSmokeAnchor);

    // Masto, radar e antenas (§5.2).
    const mast = new THREE.Mesh(g.cylinder(0.14, 0.2, 7, 8), m.galvanized());
    mast.position.set(supX - 4, layout.ship.deckY + 13, 0);
    this.group.add(mast);
    const yardArm = new THREE.Mesh(g.box(0.12, 0.12, 5), m.galvanized());
    yardArm.position.set(supX - 4, layout.ship.deckY + 15, 0);
    this.group.add(yardArm);

    const radarBase = new THREE.Mesh(g.cylinder(0.5, 0.6, 0.5, 10), white);
    radarBase.position.set(supX - 4, layout.ship.deckY + 16.7, 0);
    this.group.add(radarBase);
    this.radar = new THREE.Group();
    this.radar.position.set(supX - 4, layout.ship.deckY + 17.2, 0);
    const radarBar = new THREE.Mesh(g.box(3.2, 0.16, 0.4), m.paintedSteel(0xe8ecef, 0.4, 0.4));
    this.radar.add(radarBar);
    this.group.add(this.radar);

    // Antenas (bastões finos).
    for (const [ax, az] of [[supX - 6, 3], [supX - 2, -3], [supX + 2, 4]] as const) {
      const ant = new THREE.Mesh(g.cylinder(0.04, 0.06, 3.4, 5), m.galvanized());
      ant.position.set(ax, layout.ship.deckY + 12.8, az);
      this.group.add(ant);
    }

    // Luzes de navegação (§5.2/§12.3): bombordo vermelho, boreste verde,
    // topo branco, popa branca — emissivas, piscantes à noite.
    const navSpecs: Array<[number, number, number, number]> = [
      [supX - 7.5, layout.ship.deckY + 8.4, 8.2, 0xe04040], // bombordo
      [supX - 7.5, layout.ship.deckY + 8.4, -8.2, 0x40c060], // boreste
      [supX - 4, layout.ship.deckY + 16.4, 0, 0xf4f0e0], // topo
      [supX + 11, layout.ship.deckY + 2.4, 0, 0xf4f0e0] // popa
    ];
    for (const [nx, ny, nz, color] of navSpecs) {
      const mat = new THREE.MeshStandardMaterial({
        color: 0x111111,
        emissive: color,
        emissiveIntensity: 0.4,
        roughness: 0.4
      });
      const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.22, 8, 6), mat);
      lamp.position.set(nx, ny, nz);
      this.group.add(lamp);
      this.navLights.push(lamp);
    }

    // Botes salva-vidas estilizados (§5.2).
    const boatMat = m.paintedSteel(0xe07b28, 0.3, 0.6);
    for (const side of [1, -1]) {
      const boat = new THREE.Mesh(new THREE.SphereGeometry(1, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2), boatMat);
      boat.scale.set(2.6, 1.1, 1);
      boat.rotation.x = Math.PI;
      boat.position.set(supX + 4, layout.ship.deckY + 4.6, side * 8.9);
      boat.castShadow = true;
      this.group.add(boat);
      // Davits.
      for (const dx of [-1.6, 1.6]) {
        const davit = new THREE.Mesh(g.box(0.14, 1.8, 0.14), m.galvanized());
        davit.position.set(supX + 4 + dx, layout.ship.deckY + 5.2, side * 8.9);
        davit.rotation.x = side * -0.3;
        this.group.add(davit);
      }
    }

    // Escada externa simplificada (§5.2).
    const stairs = new THREE.Mesh(g.stairs(1.2, 7.8, 16), m.galvanized());
    stairs.position.set(supX + 8.5, layout.ship.deckY + 0.4, 6.5);
    stairs.rotation.y = Math.PI;
    this.group.add(stairs);

    // Portas e escotilhas na superestrutura.
    const doorMat = m.paintedSteel(0x8a9299, 0.4, 0.5);
    for (let i = 0; i < 3; i++) {
      const door = new THREE.Mesh(g.box(0.1, 2, 1.1), doorMat);
      door.position.set(supX - 11.05, layout.ship.deckY + 1.2 + i * 0.02, -4 + i * 4);
      this.group.add(door);
    }

    // Defensas (pneus) no costado voltado ao cais (§5.1/§8.1).
    const tireGeo = new THREE.TorusGeometry(0.55, 0.18, 8, 14);
    const tireMat = this.materials.rubber();
    for (let i = 0; i < 9; i++) {
      const tx = -66 + i * 17;
      const tire = new THREE.Mesh(tireGeo, tireMat);
      tire.position.set(tx, 2.6, halfBeamAt(tx) + 0.25);
      tire.rotation.y = Math.PI / 2;
      this.group.add(tire);
    }
  }

  // ---------- Espuma junto ao casco (§9.1) ----------

  private buildFoam(): void {
    // Fita branca translúcida acompanhando a linha d'água do casco.
    const pts: THREE.Vector3[] = [];
    const N = 40;
    for (let i = 0; i <= N; i++) {
      const x = -80 + (i / N) * 159;
      pts.push(new THREE.Vector3(x, 0.12, halfBeamAt(x) + 0.9));
    }
    for (let i = N; i >= 0; i--) {
      const x = -80 + (i / N) * 159;
      pts.push(new THREE.Vector3(x, 0.12, -(halfBeamAt(x) + 0.9)));
    }
    // Fita fechada (strip interno/externo).
    const positions: number[] = [];
    const indices: number[] = [];
    for (let i = 0; i < pts.length; i++) {
      const p = pts[i];
      const outward = p.z > 0 ? 1 : -1;
      positions.push(p.x, p.y, p.z - outward * 0.9);
      positions.push(p.x, p.y, p.z + outward * 0.4);
    }
    for (let i = 0; i < pts.length - 1; i++) {
      const a = i * 2;
      indices.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
    geo.setIndex(indices);
    geo.computeVertexNormals();
    const mat = new THREE.MeshBasicMaterial({
      color: 0xdfeef5,
      transparent: true,
      opacity: 0.28,
      depthWrite: false,
      side: THREE.DoubleSide
    });
    this.foam = new THREE.Mesh(geo, mat);
    this.foam.userData.noPick = true;
    this.group.add(this.foam);
  }

  // ---------- Amarras (§5.4) ----------

  /** Cria as amarras dinâmicas até os cabeços do cais (mundo). */
  buildMooringLines(quayBollardWorld: THREE.Vector3[]): void {
    const mat = new THREE.LineBasicMaterial({ color: 0x30343a });
    // Pareia bits do convés com cabeços do cais mais próximos.
    const quaySorted = [...quayBollardWorld].sort((a, b) => a.x - b.x);
    const picks = [0, 1, 2, 3, 4, 5].map((i) =>
      quaySorted[Math.min(quaySorted.length - 1, Math.floor((i / 6) * (quaySorted.length - 1)))]
    );
    const SEG = 10;
    this.deckBollards.forEach((local, i) => {
      const geo = new THREE.BufferGeometry();
      geo.setAttribute("position", new THREE.BufferAttribute(new Float32Array((SEG + 1) * 3), 3));
      const line = new THREE.Line(geo, mat);
      line.userData.noPick = true;
      line.frustumCulled = false;
      this.group.add(line);
      this.mooringLines.push({
        line,
        shipLocal: local.clone(),
        quayWorld: (picks[i] ?? quaySorted[0]).clone()
      });
    });
  }

  private updateMooringLines(): void {
    this.group.updateMatrixWorld();
    for (const ml of this.mooringLines) {
      const start = ml.shipLocal.clone();
      this.group.localToWorld(start);
      const end = ml.quayWorld;
      const pos = ml.line.geometry.getAttribute("position") as THREE.BufferAttribute;
      for (let s = 0; s <= 10; s++) {
        const t = s / 10;
        const x = start.x + (end.x - start.x) * t;
        const y = start.y + (end.y - start.y) * t - Math.sin(t * Math.PI) * 1.6; // sag
        const z = start.z + (end.z - start.z) * t;
        pos.setXYZ(s, x, y, z);
      }
      pos.needsUpdate = true;
    }
  }

  // ---------- Animação (§5.4) ----------

  update(dt: number, nightLightsOn: boolean): void {
    // Override manual do usuário tem precedência sobre o ciclo automático.
    const lightsOn = this.lightsOverride ?? nightLightsOn;
    this.motionTime += dt;
    const t = this.motionTime;
    // Oscilação vertical de baixa amplitude + inclinação suave.
    this.motion.heave = Math.sin(t * 0.9) * 0.11 + Math.sin(t * 0.37) * 0.05;
    this.motion.roll = Math.sin(t * 0.7) * 0.012 + Math.sin(t * 0.23) * 0.006;
    this.motion.pitch = Math.sin(t * 0.53 + 1.7) * 0.006;

    this.group.position.y = this.motion.heave;
    this.group.rotation.x = this.motion.roll;
    this.group.rotation.z = this.motion.pitch;

    // Radar em rotação lenta.
    if (this.radar) this.radar.rotation.y += dt * 1.05;

    // Luzes de navegação: emissão forte à noite, piscar do topo.
    const blink = (Math.sin(t * 2.4) + 1) / 2;
    for (let i = 0; i < this.navLights.length; i++) {
      const mat = this.navLights[i].material as THREE.MeshStandardMaterial;
      mat.emissiveIntensity = lightsOn ? (i === 2 ? 0.8 + blink * 2.2 : 2.2) : 0.25;
    }

    // Janelas iluminadas à noite (§5.2) — material próprio do navio.
    for (const wm of this.windowMats) {
      wm.emissive.setHex(lightsOn ? 0xffe9b8 : 0x000000);
      wm.emissiveIntensity = lightsOn ? 0.6 : 0;
    }

    // Espuma pulsante.
    if (this.foam) {
      const mat = this.foam.material as THREE.MeshBasicMaterial;
      mat.opacity = 0.22 + Math.sin(t * 1.7) * 0.07;
    }

    this.updateMooringLines();
  }

  /** Âncora para as partículas de fumaça da chaminé (§13.2). */
  getSmokeAnchor(): THREE.Object3D {
    return this.fogSmokeAnchor;
  }

  getMotion(): ShipMotion {
    return this.motion;
  }

  private buildSelectable(): SelectableInfo {
    const ship = this;
    return {
      name: SHIP_NAME,
      kind: "Porta-contêineres (celula dupla)",
      followable: false,
      getRows: () => {
        const counts = ship.containerCounts();
        return [
          ["Comprimento", `${layout.ship.length} m`],
          ["Manga", `${layout.ship.beam} m`],
          ["Calado", "8,4 m"],
          ["Contêineres a bordo", String(counts)],
          ["Estado", "Atracada (berço 1)"],
          ["Balanço", `${ship.motion.heave >= 0 ? "+" : ""}${ship.motion.heave.toFixed(2)} m`]
        ];
      },
      getActions: () => [
        { label: "Centralizar câmera", onClick: () => this.onFocus?.() },
        {
          label: "Alternar iluminação",
          onClick: () => this.toggleLights()
        }
      ]
    };
  }

  /** Contagem de contêineres embarcados (preenchida pelo coordinator). */
  private containerCountProvider: (() => number) | null = null;
  setContainerCountProvider(fn: () => number): void {
    this.containerCountProvider = fn;
  }
  private containerCounts(): number {
    return this.containerCountProvider ? this.containerCountProvider() : 0;
  }

  onFocus: (() => void) | null = null;
  private lightsOverride: boolean | null = null;
  /** Cicla: automático → forçado ligada → forçado desligada → automático. */
  toggleLights(): void {
    this.lightsOverride =
      this.lightsOverride === null ? true : this.lightsOverride === true ? false : null;
  }
  getLightsOverride(): boolean | null {
    return this.lightsOverride;
  }

  dispose(): void {
    // Geometrias/materiais criados aqui são descartados pelo traversal
    // do SceneManager.clearLayer; apenas recursos do factory são
    // compartilhados e descartados pelas factories.
  }
}