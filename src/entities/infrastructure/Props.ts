import * as THREE from "three";
import { layout } from "../../config/layout";
import { MaterialFactory } from "../../procedural/MaterialFactory";
import { GeometryFactory } from "../../procedural/GeometryFactory";
import { SeededRandom } from "../../procedural/SeededRandom";
import type { SelectableInfo } from "../../core/InteractionManager";

/**
 * Elementos cenográficos complementares (§11.4): cones, barreiras,
 * paletes, tambores, transformadores, quadros elétricos, hidrantes,
 * postes, cerca perimetral, colinas distantes, árvores, câmeras,
 * bandeiras animadas e boias marítimas (§9.2).
 *
 * Dois grupos de saída: `decorGroup` (terminal) e `marineGroup` (mar).
 */
export class Props {
  readonly decorGroup = new THREE.Group();
  readonly marineGroup = new THREE.Group();

  private buoys: Array<{ group: THREE.Group; phase: number; lightMat: THREE.MeshStandardMaterial }> = [];
  private flags: Array<{ mesh: THREE.Mesh; base: Float32Array; phase: number }> = [];
  private streetLampMats: THREE.MeshStandardMaterial[] = [];
  private craneZoneLights: THREE.MeshStandardMaterial[] = [];

  constructor(geometries: GeometryFactory, materials: MaterialFactory, seed: number) {
    const g = geometries;
    const m = materials;
    const rng = new SeededRandom(seed ^ 0xde0c);
    const topY = layout.land.topY;

    this.decorGroup.name = "propsDecor";
    this.marineGroup.name = "propsMarine";

    // --- Cones de trânsito (§11.4) ---
    const coneGeo = g.trafficCone();
    const coneMat = m.plastic(0xe05a20);
    const coneSpots: Array<[number, number]> = [
      [-46, 30], [-44, 36], [46, 30], [44, 36],
      [-8, 48], [8, 48], [-100, 46], [100, 46]
    ];
    for (const [cx, cz] of coneSpots) {
      const cone = new THREE.Mesh(coneGeo, coneMat);
      cone.position.set(cx, topY + 0.05, cz);
      this.decorGroup.add(cone);
    }

    // --- Barreiras listradas na zona do guindaste (§11.4) ---
    const barrierMat = m.hazard();
    for (const [bx, bz] of [[-52, 30], [52, 30], [-52, 38], [52, 38]] as const) {
      const barrier = new THREE.Mesh(g.box(3.2, 0.9, 0.25), barrierMat);
      barrier.position.set(bx, topY + 0.75, bz);
      this.decorGroup.add(barrier);
      for (const sx of [-1.3, 1.3]) {
        const foot = new THREE.Mesh(g.box(0.25, 0.5, 0.7), m.paintedSteel(0x30343a, 0.5, 0.5));
        foot.position.set(bx + sx, topY + 0.25, bz);
        this.decorGroup.add(foot);
      }
    }

    // --- Paletes, tambores e caixas junto ao armazém (§11.4) ---
    const palletGeo = g.box(1.2, 0.14, 1.0);
    const palletMat = m.wood();
    for (let i = 0; i < 8; i++) {
      const px = -78 + rng.range(-3, 3);
      const pz = 138 + rng.range(-2, 2);
      const pallet = new THREE.Mesh(palletGeo, palletMat);
      pallet.position.set(px, topY + 0.07 + (i % 3) * 0.15, pz);
      pallet.rotation.y = rng.range(-0.3, 0.3);
      this.decorGroup.add(pallet);
    }
    const drumGeo = g.cylinder(0.3, 0.3, 0.9, 10);
    const drumColors = [0x2e5f8a, 0x8a3b2e, 0x3e7a4e];
    for (let i = 0; i < 10; i++) {
      const drum = new THREE.Mesh(drumGeo, m.paintedSteel(rng.pick(drumColors), 0.5, 0.5));
      drum.position.set(-84 + rng.range(-4, 4), topY + 0.45, 141 + rng.range(-3, 3));
      drum.rotation.y = rng.next() * Math.PI;
      this.decorGroup.add(drum);
    }
    for (let i = 0; i < 5; i++) {
      const crate = new THREE.Mesh(g.box(1.4, 1.2, 1.2), m.wood());
      crate.position.set(-70 + rng.range(-4, 4), topY + 0.6, 143 + rng.range(-3, 3));
      crate.rotation.y = rng.range(-0.4, 0.4);
      this.decorGroup.add(crate);
    }

    // --- Transformadores e quadros elétricos (§11.4) ---
    for (const [tx, tz] of [[-30, 140], [30, 141], [95, 160]] as const) {
      const transformer = new THREE.Mesh(g.box(2.6, 2.2, 1.8), m.paintedSteel(0x6e7377, 0.55, 0.5));
      transformer.position.set(tx, topY + 1.1, tz);
      transformer.castShadow = true;
      this.decorGroup.add(transformer);
      // Aletas de refrigeração.
      for (let f = 0; f < 5; f++) {
        const fin = new THREE.Mesh(g.box(0.08, 1.8, 2.0), m.paintedSteel(0x5a5f63, 0.55, 0.5));
        fin.position.set(tx - 1.0 + f * 0.5, topY + 1.1, tz);
        this.decorGroup.add(fin);
      }
      const bushing = new THREE.Mesh(g.cylinder(0.09, 0.12, 0.7, 6), m.plastic(0x8a5a2a));
      bushing.position.set(tx, topY + 2.5, tz);
      this.decorGroup.add(bushing);
    }

    // --- Hidrantes ao longo das vias (§11.4) ---
    const hydrantMat = m.plastic(0xc0392b);
    for (const [hx, hz] of [[-60, 40], [60, 40], [-108, 100], [108, 100], [20, 164]] as const) {
      const hydrant = new THREE.Mesh(g.cylinder(0.14, 0.18, 0.7, 8), hydrantMat);
      hydrant.position.set(hx, topY + 0.35, hz);
      this.decorGroup.add(hydrant);
      const cap = new THREE.Mesh(g.sphere(0.12, 8), hydrantMat);
      cap.position.set(hx, topY + 0.75, hz);
      this.decorGroup.add(cap);
    }

    // --- Postes de iluminação de via (§11.4/§12.4) ---
    const poleMat = m.paintedSteel(0x4a5560, 0.6, 0.45);
    const lampSpots: Array<[number, number]> = [
      [-80, 39], [-20, 39], [40, 39], [100, 39],
      [-108, 80], [108, 80], [-108, 140], [108, 140],
      [-40, 163], [40, 163]
    ];
    for (const [px, pz] of lampSpots) {
      const pole = new THREE.Mesh(g.cylinder(0.11, 0.16, 9, 8), poleMat);
      pole.position.set(px, topY + 4.5, pz);
      pole.castShadow = true;
      this.decorGroup.add(pole);
      const armDir = Math.abs(px) > 100 ? (px > 0 ? -1 : 1) : 0;
      const arm = new THREE.Mesh(g.box(1.6, 0.09, 0.09), poleMat);
      arm.position.set(px + armDir * 0.8, topY + 8.9, pz);
      this.decorGroup.add(arm);
      const lampMat = new THREE.MeshStandardMaterial({
        color: 0x22252a,
        emissive: 0xffe9b8,
        emissiveIntensity: 0.08,
        roughness: 0.4
      });
      this.streetLampMats.push(lampMat);
      const lamp = new THREE.Mesh(g.box(0.7, 0.22, 0.4), lampMat);
      lamp.position.set(px + armDir * 1.5, topY + 8.8, pz);
      this.decorGroup.add(lamp);
    }

    // --- Cerca perimetral do pátio (§11.4) ---
    const fenceMat = m.galvanized();
    const fenceSegments: Array<[number, number, number, number]> = [
      // [x0, z0, x1, z1]
      [-106, 50, 106, 50],
      [-106, 132, 106, 132],
      [-106, 50, -106, 132],
      [106, 50, 106, 132]
    ];
    for (const [x0, z0, x1, z1] of fenceSegments) {
      const len = Math.hypot(x1 - x0, z1 - z0);
      const n = Math.floor(len / 4);
      const angle = Math.atan2(z1 - z0, x1 - x0);
      for (let i = 0; i <= n; i++) {
        const t = i / n;
        const post = new THREE.Mesh(g.box(0.1, 2.1, 0.1), fenceMat);
        post.position.set(x0 + (x1 - x0) * t, topY + 1.05, z0 + (z1 - z0) * t);
        this.decorGroup.add(post);
      }
      for (const y of [0.55, 1.25, 1.95]) {
        const wire = new THREE.Mesh(g.box(len, 0.035, 0.035), fenceMat);
        wire.position.set((x0 + x1) / 2, topY + y, (z0 + z1) / 2);
        wire.rotation.y = -angle;
        this.decorGroup.add(wire);
      }
    }

    // --- Câmeras de segurança (§11.4) ---
    for (const [cx, cz, rot] of [[-55, 30, 0.6], [55, 30, -0.6], [0, 170, 0]] as const) {
      const pole = new THREE.Mesh(g.cylinder(0.07, 0.09, 5.5, 6), poleMat);
      pole.position.set(cx, topY + 2.75, cz);
      this.decorGroup.add(pole);
      const camBody = new THREE.Mesh(g.box(0.25, 0.25, 0.6), m.paintedSteel(0xd8dce0, 0.4, 0.5));
      camBody.position.set(cx, topY + 5.4, cz);
      camBody.rotation.y = rot;
      this.decorGroup.add(camBody);
    }

    // --- Bandeiras animadas (§11.4/§13.1) ---
    const flagMat = new THREE.MeshStandardMaterial({
      color: 0x2f7fb8,
      side: THREE.DoubleSide,
      metalness: 0.1,
      roughness: 0.8
    });
    const flagSpots: Array<[number, number]> = [
      [layout.buildings.admin.x - 18, layout.buildings.admin.z + 6],
      [layout.buildings.admin.x - 14, layout.buildings.admin.z + 6],
      [layout.buildings.warehouse.x + 26, layout.buildings.warehouse.z + 8]
    ];
    flagSpots.forEach(([fx, fz], i) => {
      const pole = new THREE.Mesh(g.cylinder(0.08, 0.1, 8, 6), m.galvanized());
      pole.position.set(fx, topY + 4, fz);
      this.decorGroup.add(pole);
      const flagGeo = new THREE.PlaneGeometry(2.4, 1.4, 10, 4);
      const flag = new THREE.Mesh(flagGeo, flagMat.clone());
      (flag.material as THREE.MeshStandardMaterial).color.setHex(
        [0x2f7fb8, 0xe8b535, 0x46c46e][i % 3]
      );
      flag.position.set(fx + 1.2, topY + 7.2, fz);
      this.decorGroup.add(flag);
      this.flags.push({
        mesh: flag,
        base: new Float32Array(flagGeo.getAttribute("position").array),
        phase: i * 1.7
      });
    });

    // --- Colinas/silhuetas no horizonte (§11.4) ---
    const hillMat = new THREE.MeshStandardMaterial({
      color: 0x3d4a56,
      metalness: 0,
      roughness: 1,
      fog: true
    });
    const hillSpots: Array<[number, number, number, number]> = [
      // [x, z, raio, altura]
      [-320, 420, 180, 60],
      [80, 480, 240, 85],
      [420, 300, 200, 55],
      [-450, 180, 160, 45],
      [430, -100, 150, 38]
    ];
    for (const [hx, hz, hr, hh] of hillSpots) {
      const hill = new THREE.Mesh(new THREE.ConeGeometry(hr, hh, 7, 1), hillMat);
      hill.position.set(hx, hh / 2 - 6, hz);
      hill.scale.z = 0.55;
      hill.rotation.y = rng.next() * Math.PI;
      this.decorGroup.add(hill);
    }

    // --- Árvores distantes (§11.4) ---
    const trunkMat = m.paintedSteel(0x5a4632, 0, 0.9);
    const leafMat = m.plastic(0x3e6b3e);
    const treeSpots: Array<[number, number]> = [
      [-130, 160], [-124, 175], [130, 158], [126, 176],
      [90, 190], [-90, 192], [20, 196], [-30, 195]
    ];
    for (const [tx, tz] of treeSpots) {
      const trunk = new THREE.Mesh(g.cylinder(0.25, 0.35, 3, 6), trunkMat);
      trunk.position.set(tx, topY + 1.5, tz);
      this.decorGroup.add(trunk);
      const canopy = new THREE.Mesh(g.cone(2.2, 5, 7), leafMat);
      canopy.position.set(tx, topY + 5, tz);
      canopy.castShadow = true;
      this.decorGroup.add(canopy);
    }

    // --- Boias marítimas (§9.2) ---
    for (let i = 0; i < layout.buoys.length; i++) {
      const spec = layout.buoys[i];
      const buoy = new THREE.Group();
      buoy.position.set(spec.x, 0, spec.z);

      const bodyMat = m.paintedSteel(spec.color, 0.4, 0.6);
      const body = new THREE.Mesh(g.cone(0.9, 1.8, 10), bodyMat);
      body.position.y = 0.7;
      buoy.add(body);
      const collar = new THREE.Mesh(g.torus(0.75, 0.18, 12, 8), bodyMat);
      collar.rotation.x = Math.PI / 2;
      collar.position.y = 0.25;
      buoy.add(collar);
      const mastB = new THREE.Mesh(g.cylinder(0.05, 0.05, 1.4, 5), m.galvanized());
      mastB.position.y = 2.1;
      buoy.add(mastB);

      const lightMat = new THREE.MeshStandardMaterial({
        color: 0x111111,
        emissive: spec.color === 0xc0392b ? 0xff4030 : 0x30ff70,
        emissiveIntensity: 1.5,
        roughness: 0.4
      });
      const light = new THREE.Mesh(g.sphere(0.16, 8), lightMat);
      light.position.y = 2.9;
      buoy.add(light);

      buoy.userData.noPick = false;
      buoy.userData.selectable = {
        name: `BOIA ${i % 2 === 0 ? "VERMELHA" : "VERDE"} B-0${i + 1}`,
        kind: "Sinalização marítima",
        getRows: () => [
          ["Função", i % 2 === 0 ? "Lateral bombordo" : "Lateral boreste"],
          ["Luz", "Intermitente"],
          ["Posição", `x ${spec.x} / z ${spec.z}`]
        ]
      } satisfies SelectableInfo;

      this.marineGroup.add(buoy);
      this.buoys.push({ group: buoy, phase: i * 2.1, lightMat });
    }

    // --- Luzes da zona do guindaste (emissivas, decorativas) ---
    const zoneMat = new THREE.MeshStandardMaterial({
      color: 0x22252a,
      emissive: 0xffa030,
      emissiveIntensity: 0.1,
      roughness: 0.4
    });
    this.craneZoneLights.push(zoneMat);
    for (const [zx, zz] of [[-50, 28], [50, 28]] as const) {
      const post = new THREE.Mesh(g.cylinder(0.09, 0.12, 6, 6), poleMat);
      post.position.set(zx, topY + 3, zz);
      this.decorGroup.add(post);
      const lamp = new THREE.Mesh(g.box(0.5, 0.3, 0.3), zoneMat);
      lamp.position.set(zx, topY + 6, zz);
      this.decorGroup.add(lamp);
    }
  }

  /** Balanço das boias, bandeiras ao vento e piscar das luzes. */
  update(dt: number, time: number, windSpeed: number, lightsOn: boolean): void {
    // Boias: movimento vertical e inclinação suave (§9.2).
    for (const buoy of this.buoys) {
      buoy.group.position.y = Math.sin(time * 1.3 + buoy.phase) * 0.22;
      buoy.group.rotation.z = Math.sin(time * 0.9 + buoy.phase) * 0.09;
      buoy.group.rotation.x = Math.cos(time * 1.1 + buoy.phase) * 0.07;
      const blink = (Math.sin(time * 2.6 + buoy.phase) + 1) / 2;
      buoy.lightMat.emissiveIntensity = lightsOn ? 0.8 + blink * 2.6 : 0.4 + blink * 1.2;
    }

    // Bandeiras: ondulação proporcional ao vento (§13.1).
    const wind = 0.15 + windSpeed;
    for (const flag of this.flags) {
      const pos = flag.mesh.geometry.getAttribute("position") as THREE.BufferAttribute;
      const arr = pos.array as Float32Array;
      for (let i = 0; i < arr.length; i += 3) {
        const x = flag.base[i];
        // Deslocamento cresce com a distância do mastro (x).
        const wave =
          Math.sin(x * 2.4 + time * (3 + wind * 5) + flag.phase) * 0.16 * wind *
          ((x + 1.2) / 2.4);
        arr[i + 2] = flag.base[i + 2] + wave;
        arr[i + 1] = flag.base[i + 1] + wave * 0.3;
      }
      pos.needsUpdate = true;
      flag.mesh.geometry.computeVertexNormals();
    }

    // Postes e zona do guindaste.
    for (const mat of this.streetLampMats) {
      mat.emissiveIntensity = lightsOn ? 2.8 : 0.08;
    }
    for (const mat of this.craneZoneLights) {
      mat.emissiveIntensity = lightsOn ? 2.2 : 0.1;
    }
    void dt;
  }
}