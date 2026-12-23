import * as THREE from "three";
import { MaterialFactory } from "../../procedural/MaterialFactory";
import { GeometryFactory } from "../../procedural/GeometryFactory";
import type { VehicleController, VehiclePose } from "../../simulation/VehicleController";
import type { SelectableInfo } from "../../core/InteractionManager";

/**
 * Rebocador procedural (memorial.txt §9.3): casco por extrusão de perfil
 * em planta (proa afilada, popa arredondada), cabine, janelas, chaminé,
 * antena, defensas, luzes de navegação e esteira de água. Percurso lento
 * em área delimitada do mar, com balanço suave.
 *
 * Espaço do modelo: proa em +X, taco em ±Z, altura em Y. O grupo interno
 * `model` é girado -90° em Y para que a proa aponte para +Z (convenção de
 * rumo dos veículos). Superestrutura concentrada na popa (-X).
 */
export class Tugboat {
  readonly group = new THREE.Group();
  readonly controller: VehicleController;

  private model = new THREE.Group();
  private navLights: THREE.Mesh[] = [];
  private wake: THREE.Mesh;
  private time = 0;
  paused = false;

  constructor(
    geometries: GeometryFactory,
    materials: MaterialFactory,
    controller: VehicleController
  ) {
    this.controller = controller;
    this.group.name = "tugboat";

    const g = geometries;
    const m = materials;

    // --- Casco: perfil em planta extrudado (§9.3) ---
    // Forma no plano XY: proa em +X, taco em ±Y; extrusão vira altura.
    const s = new THREE.Shape();
    s.moveTo(12, 0); // proa
    s.quadraticCurveTo(9, 2.6, 5, 3.8);
    s.lineTo(-9.5, 4.0);
    s.quadraticCurveTo(-12.2, 3.6, -12.2, 0);
    s.quadraticCurveTo(-12.2, -3.6, -9.5, -4.0);
    s.lineTo(5, -3.8);
    s.quadraticCurveTo(9, -2.6, 12, 0);

    const hullGeo = new THREE.ExtrudeGeometry(s, { depth: 3.2, bevelEnabled: false, curveSegments: 10 });
    hullGeo.rotateX(-Math.PI / 2); // extrusão (altura) vira Y; proa fica em +X
    const hull = new THREE.Mesh(hullGeo, m.paintedSteel(0x1e242a, 0.5, 0.5));
    hull.position.y = -1.4; // calado de 1,4 m
    hull.castShadow = true;
    this.model.add(hull);

    // Faixa de bootstrap vermelha (levemente maior para aparecer fora).
    const stripeGeo = new THREE.ExtrudeGeometry(s, { depth: 0.5, bevelEnabled: false, curveSegments: 10 });
    stripeGeo.rotateX(-Math.PI / 2);
    const stripe = new THREE.Mesh(stripeGeo, m.paintedSteel(0x7a2e2a, 0.5, 0.55));
    stripe.scale.set(1.015, 1, 1.015);
    stripe.position.y = -0.9;
    this.model.add(stripe);

    // Deck (proa em +X, popa em -X).
    const deckGeo = new THREE.ExtrudeGeometry(s, { depth: 0.18, bevelEnabled: false, curveSegments: 10 });
    deckGeo.rotateX(-Math.PI / 2);
    const deck = new THREE.Mesh(deckGeo, m.paintedSteel(0x4a5560, 0.4, 0.6));
    deck.position.y = 1.8;
    this.model.add(deck);

    // --- Superestrutura na popa (-X), centrada no taco (z≈0) ---
    const houseMat = m.paintedSteel(0xe07b28, 0.45, 0.5);
    const house = new THREE.Mesh(g.box(5.0, 2.4, 4.6), houseMat); // comp. ao longo de X
    house.position.set(-3.6, 3.1, 0);
    house.castShadow = true;
    this.model.add(house);

    const bridge = new THREE.Mesh(g.box(3.4, 1.9, 4.2), houseMat);
    bridge.position.set(-3.0, 5.2, 0);
    this.model.add(bridge);

    // Janelas panorâmicas (faixas de vidro ao longo de X e Z).
    const bridgeGlass = new THREE.Mesh(g.box(3.5, 1.0, 4.3), m.glass());
    bridgeGlass.position.set(-3.0, 5.5, 0);
    this.model.add(bridgeGlass);
    const houseWindows = new THREE.Mesh(g.box(5.1, 0.8, 4.7), m.glass());
    houseWindows.position.set(-3.6, 3.6, 0);
    this.model.add(houseWindows);

    // Chaminé atrás da casa (mais para popa, -X).
    const funnel = new THREE.Mesh(g.cylinder(0.55, 0.7, 2.6, 10), m.paintedSteel(0x22252a, 0.5, 0.5));
    funnel.position.set(-6.6, 5.4, 0);
    funnel.rotation.z = 0.08;
    this.model.add(funnel);
    const funnelBand = new THREE.Mesh(g.cylinder(0.58, 0.58, 0.5, 10), m.paintedSteel(0xe07b28, 0.45, 0.5));
    funnelBand.position.set(-6.7, 6.2, 0);
    this.model.add(funnelBand);

    // Masto + antena sobre a ponte.
    const mast = new THREE.Mesh(g.cylinder(0.07, 0.09, 3.2, 6), m.galvanized());
    mast.position.set(-2.4, 7.6, 0);
    this.model.add(mast);
    const antenna = new THREE.Mesh(g.cylinder(0.025, 0.025, 1.6, 4), m.galvanized());
    antenna.position.set(-3.4, 6.8, 0.9);
    this.model.add(antenna);

    // Luzes de navegação (§9.3): bombordo/boreste na ponte, topo branco.
    const lampSpecs: Array<[number, number, number, number]> = [
      [-3.0, 5.4, -2.3, 0xe04040], // bombordo (-Z)
      [-3.0, 5.4, 2.3, 0x40c060], // boreste (+Z)
      [-2.4, 9.3, 0, 0xf4f0e0] // topo do mastro
    ];
    for (const [lx, ly, lz, color] of lampSpecs) {
      const mat = new THREE.MeshStandardMaterial({
        color: 0x111111,
        emissive: color,
        emissiveIntensity: 0.3,
        roughness: 0.4
      });
      const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.16, 8, 6), mat);
      lamp.position.set(lx, ly, lz);
      this.model.add(lamp);
      this.navLights.push(lamp);
    }

    // Defensas (pneus) ao longo dos flancos (±Z).
    const tireGeo = new THREE.TorusGeometry(0.42, 0.14, 8, 12);
    const tireMat = m.rubber();
    for (let i = 0; i < 5; i++) {
      const tx = -8 + i * 4; // ao longo do compasso (X)
      for (const sz of [-1, 1]) {
        const tire = new THREE.Mesh(tireGeo, tireMat);
        tire.position.set(tx, 1.1, sz * 4.15);
        tire.rotation.y = Math.PI / 2;
        this.model.add(tire);
      }
    }
    // Defenda de proa.
    const bowFender = new THREE.Mesh(g.box(1.2, 1.6, 0.5), tireMat);
    bowFender.position.set(11.4, 0.9, 0);
    this.model.add(bowFender);

    // Guincho de reboque no deck (eixo ao longo de Z).
    const winch = new THREE.Mesh(g.cylinder(0.5, 0.5, 1.2, 10), m.paintedSteel(0x30343a, 0.6, 0.45));
    winch.rotation.x = Math.PI / 2;
    winch.position.set(3.5, 2.3, 0);
    this.model.add(winch);
    // Bitolas no deck.
    for (const [bx, bz] of [[7, -1.6], [7, 1.6], [-8.5, -1.6], [-8.5, 1.6]] as const) {
      const bitt = new THREE.Mesh(g.cylinder(0.16, 0.2, 0.55, 8), m.paintedSteel(0x22252a, 0.6, 0.5));
      bitt.position.set(bx, 2.15, bz);
      this.model.add(bitt);
    }

    // --- Esteira de água (§9.3): estende-se atrás da popa (-X) ---
    const wakeMat = new THREE.MeshBasicMaterial({
      map: m.textures.softParticle("rgba(235,245,250,0.9)"),
      transparent: true,
      opacity: 0.3,
      depthWrite: false
    });
    // Plano horizontal: 20 m ao longo de X (comprimento), 5,5 m em Z.
    this.wake = new THREE.Mesh(new THREE.PlaneGeometry(20, 5.5), wakeMat);
    this.wake.rotation.x = -Math.PI / 2;
    this.wake.position.set(-20, 0.06, 0);
    this.wake.userData.noPick = true;
    this.model.add(this.wake);

    // Orienta o modelo para a convenção de rumo (proa em +Z no grupo).
    this.model.rotation.y = -Math.PI / 2;
    this.group.add(this.model);

    this.group.userData.selectable = this.buildSelectable();
  }

  applyPose(pose: VehiclePose): void {
    this.group.position.copy(pose.position);
    this.group.position.y = 0; // casco flutua; balanço é próprio
    this.group.rotation.y = pose.heading;
  }

  /** Balanço suave no mar + piscar das luzes + esteira pulsante. */
  update(dt: number, lightsOn: boolean): void {
    this.time += dt;
    const t = this.time;
    this.model.position.y = Math.sin(t * 1.1) * 0.14;
    this.model.rotation.z = Math.sin(t * 0.8 + 0.6) * 0.035;
    this.model.rotation.x = Math.sin(t * 0.63) * 0.02;
    const wakeMat = this.wake.material as THREE.MeshBasicMaterial;
    wakeMat.opacity = 0.22 + Math.sin(t * 2.1) * 0.08;
    for (const lamp of this.navLights) {
      (lamp.material as THREE.MeshStandardMaterial).emissiveIntensity = lightsOn ? 2.4 : 0.3;
    }
    void dt;
  }

  /** Âncora da fumaça da chaminé (mundo). Chaminé em model(-6.6, 6.6, 0). */
  getSmokeAnchorWorld(out: THREE.Vector3): THREE.Vector3 {
    this.model.updateWorldMatrix(true, false);
    return out.set(-6.6, 6.9, 0).applyMatrix4(this.model.matrixWorld);
  }

  private buildSelectable(): SelectableInfo {
    const tug = this;
    return {
      name: "REBOCADOR PRT-TUG 01",
      kind: "Rebocador de apoio portuário",
      followable: true,
      getRows: () => [
        ["Eslora", "24 m"],
        ["Manga", "8 m"],
        ["Tração de rebocagem", "60 tf"],
        ["Velocidade", `${(tug.paused ? 0 : tug.controller.getSpeed() * 1.94).toFixed(1)} nós`],
        ["Estado", tug.paused ? "Pausado" : tug.controller.getState()]
      ],
      getActions: () => [
        { label: "Centralizar câmera", onClick: () => this.onFocus?.() },
        { label: "Seguir com câmera", onClick: () => this.onFollow?.() },
        { label: tug.paused ? "Retomar" : "Pausar", onClick: () => this.onTogglePause?.() }
      ]
    };
  }

  onFocus: (() => void) | null = null;
  onFollow: (() => void) | null = null;
  onTogglePause: (() => void) | null = null;
}