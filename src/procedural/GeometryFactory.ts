import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";

/**
 * Biblioteca de geometrias reutilizáveis (memorial.txt §20.3).
 * Geometrias unitárias são criadas uma vez e instanciadas via scale/matrix,
 * evitando duplicação de recursos de GPU.
 */
export class GeometryFactory {
  private cache = new Map<string, THREE.BufferGeometry>();

  private get(key: string, build: () => THREE.BufferGeometry): THREE.BufferGeometry {
    let geo = this.cache.get(key);
    if (!geo) {
      geo = build();
      this.cache.set(key, geo);
    }
    return geo;
  }

  box(w = 1, h = 1, d = 1): THREE.BufferGeometry {
    return this.get(`box:${w}:${h}:${d}`, () => new THREE.BoxGeometry(w, h, d));
  }

  /** Caixa unitária (1×1×1) — usar com scale para economia de memória. */
  unitBox(): THREE.BufferGeometry {
    return this.get("unitBox", () => new THREE.BoxGeometry(1, 1, 1));
  }

  cylinder(rTop = 1, rBottom = 1, h = 1, seg = 12): THREE.BufferGeometry {
    return this.get(
      `cyl:${rTop}:${rBottom}:${h}:${seg}`,
      () => new THREE.CylinderGeometry(rTop, rBottom, h, seg)
    );
  }

  unitCylinder(seg = 10): THREE.BufferGeometry {
    return this.get(`unitCyl:${seg}`, () => new THREE.CylinderGeometry(0.5, 0.5, 1, seg));
  }

  sphere(r = 1, seg = 12): THREE.BufferGeometry {
    return this.get(`sph:${r}:${seg}`, () => new THREE.SphereGeometry(r, seg, Math.max(6, seg >> 1)));
  }

  cone(r = 1, h = 1, seg = 10): THREE.BufferGeometry {
    return this.get(`cone:${r}:${h}:${seg}`, () => new THREE.ConeGeometry(r, h, seg));
  }

  torus(r = 1, tube = 0.2, seg = 16, tubSeg = 8): THREE.BufferGeometry {
    return this.get(`torus:${r}:${tube}:${seg}:${tubSeg}`, () => new THREE.TorusGeometry(r, tube, tubSeg, seg));
  }

  plane(w = 1, h = 1, sw = 1, sh = 1): THREE.BufferGeometry {
    return this.get(`plane:${w}:${h}:${sw}:${sh}`, () => new THREE.PlaneGeometry(w, h, sw, sh));
  }

  /**
   * Viga/barra entre dois pontos no espaço (treliças, corrimões, cabos).
   * Retorna uma mesh de caixa unitária orientada de `a` até `b`.
   */
  bar(
    a: THREE.Vector3,
    b: THREE.Vector3,
    thickness: number,
    material: THREE.Material,
    depthScale = 1
  ): THREE.Mesh {
    const dir = new THREE.Vector3().subVectors(b, a);
    const len = dir.length();
    const mesh = new THREE.Mesh(this.unitBox(), material);
    mesh.scale.set(thickness, len, thickness * depthScale);
    mesh.position.copy(a).addScaledVector(dir, 0.5);
    mesh.quaternion.setFromUnitVectors(
      new THREE.Vector3(0, 1, 0),
      dir.clone().normalize()
    );
    return mesh;
  }

  /**
   * Treliça retangular entre dois pontos: 4 cordes longitudinais +
   * diagonais em zig-zag. Usada nas pernas, lança e torres do guindaste.
   */
  truss(
    a: THREE.Vector3,
    b: THREE.Vector3,
    width: number,
    thickness: number,
    bays: number,
    material: THREE.Material
  ): THREE.Group {
    const group = new THREE.Group();
    const dir = new THREE.Vector3().subVectors(b, a);
    const len = dir.length();
    const up = Math.abs(dir.y) > len * 0.9 ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(0, 1, 0);
    const side = new THREE.Vector3().crossVectors(dir.clone().normalize(), up).normalize();
    const normal = new THREE.Vector3().crossVectors(side, dir.clone().normalize()).normalize();
    const hw = width / 2;

    // Cantos da seção (4 cordes).
    const corners = [
      side.clone().multiplyScalar(hw).add(normal.clone().multiplyScalar(hw)),
      side.clone().multiplyScalar(hw).add(normal.clone().multiplyScalar(-hw)),
      side.clone().multiplyScalar(-hw).add(normal.clone().multiplyScalar(-hw)),
      side.clone().multiplyScalar(-hw).add(normal.clone().multiplyScalar(hw))
    ];
    for (const c of corners) {
      group.add(
        this.bar(a.clone().add(c), b.clone().add(c), thickness, material)
      );
    }
    // Diagonais em cada face e bay.
    for (let face = 0; face < 4; face++) {
      const c0 = corners[face];
      const c1 = corners[(face + 1) % 4];
      for (let i = 0; i < bays; i++) {
        const t0 = i / bays;
        const t1 = (i + 1) / bays;
        const p0 = a.clone().lerp(b, t0).add(i % 2 === 0 ? c0 : c1);
        const p1 = a.clone().lerp(b, t1).add(i % 2 === 0 ? c1 : c0);
        group.add(this.bar(p0, p1, thickness * 0.7, material));
      }
    }
    // Montantes horizontais a cada bay.
    for (let i = 1; i < bays; i++) {
      const t = i / bays;
      const ring = corners.map((c) => a.clone().lerp(b, t).add(c));
      for (let f = 0; f < 4; f++) {
        group.add(this.bar(ring[f], ring[(f + 1) % 4], thickness * 0.6, material));
      }
    }
    return group;
  }

  /** Perfil "I" simplificado via ExtrudeGeometry (vigas do guindaste). */
  ibeam(length: number, height: number, flangeW: number, flangeT: number, webT: number): THREE.BufferGeometry {
    return this.get(
      `ibeam:${length}:${height}:${flangeW}:${flangeT}:${webT}`,
      () => {
        const s = new THREE.Shape();
        const hw = flangeW / 2;
        const hh = height / 2;
        // Contorno em "I" no plano YZ; extrusão ao longo de X.
        s.moveTo(-hw, -hh);
        s.lineTo(hw, -hh);
        s.lineTo(hw, -hh + flangeT);
        s.lineTo(webT / 2, -hh + flangeT);
        s.lineTo(webT / 2, hh - flangeT);
        s.lineTo(hw, hh - flangeT);
        s.lineTo(hw, hh);
        s.lineTo(-hw, hh);
        s.lineTo(-hw, hh - flangeT);
        s.lineTo(-webT / 2, hh - flangeT);
        s.lineTo(-webT / 2, -hh + flangeT);
        s.lineTo(-hw, -hh + flangeT);
        s.closePath();
        const geo = new THREE.ExtrudeGeometry(s, { depth: length, bevelEnabled: false });
        geo.rotateY(Math.PI / 2); // eixo X ao longo do comprimento
        geo.translate(length / 2, 0, 0);
        geo.computeVertexNormals();
        return geo;
      }
    );
  }

  /** Roda industrial: pneu (torus achatado) + aro, mesclados em uma geometria. */
  wheel(radius: number, width: number): THREE.BufferGeometry {
    return this.get(`wheel:${radius}:${width}`, () => {
      const tire = new THREE.TorusGeometry(radius, width * 0.42, 10, 20);
      tire.rotateY(Math.PI / 2);
      const rim = new THREE.CylinderGeometry(radius * 0.55, radius * 0.55, width * 0.7, 12);
      rim.rotateZ(Math.PI / 2);
      const hub = new THREE.CylinderGeometry(radius * 0.18, radius * 0.18, width * 0.85, 8);
      hub.rotateZ(Math.PI / 2);
      return mergeGeometries([tire, rim, hub], false)!;
    });
  }

  /**
   * Segmento de corrimão (postes + 2 trilhos) ao longo de +X,
   * com origem no piso. Comprimento `len`, altura `h`.
   */
  railing(len: number, h: number, postSpacing = 2.5): THREE.BufferGeometry {
    return this.get(`rail:${len}:${h}:${postSpacing}`, () => {
      const parts: THREE.BufferGeometry[] = [];
      const post = new THREE.BoxGeometry(0.07, h, 0.07);
      const nPosts = Math.max(2, Math.round(len / postSpacing) + 1);
      for (let i = 0; i < nPosts; i++) {
        const x = (i / (nPosts - 1)) * len;
        const p = post.clone();
        p.translate(x - len / 2, h / 2, 0);
        parts.push(p);
      }
      const railTop = new THREE.BoxGeometry(len, 0.06, 0.06);
      railTop.translate(0, h, 0);
      parts.push(railTop);
      const railMid = new THREE.BoxGeometry(len, 0.05, 0.05);
      railMid.translate(0, h * 0.55, 0);
      parts.push(railMid);
      const toe = new THREE.BoxGeometry(len, 0.12, 0.04);
      toe.translate(0, 0.06, 0);
      parts.push(toe);
      post.dispose();
      return mergeGeometries(parts, false)!;
    });
  }

  /** Escada metálica reta (degraus + 2 cordes laterais) ao longo de +Y. */
  stairs(width: number, rise: number, steps: number): THREE.BufferGeometry {
    return this.get(`stairs:${width}:${rise}:${steps}`, () => {
      const parts: THREE.BufferGeometry[] = [];
      const stepH = rise / steps;
      const stepD = stepH * 1.1;
      for (let i = 0; i < steps; i++) {
        const s = new THREE.BoxGeometry(width, 0.05, stepD);
        s.translate(0, i * stepH + stepH, i * stepD);
        parts.push(s);
      }
      const totalD = steps * stepD;
      const len = Math.hypot(rise, totalD);
      for (const sx of [-width / 2, width / 2]) {
        const stringer = new THREE.BoxGeometry(0.06, 0.18, len);
        stringer.rotateX(-Math.atan2(rise, totalD));
        stringer.translate(sx, rise / 2, totalD / 2);
        parts.push(stringer);
      }
      return mergeGeometries(parts, false)!;
    });
  }

  /** Cone de trânsito (base + corpo). */
  trafficCone(): THREE.BufferGeometry {
    return this.get("trafficCone", () => {
      const base = new THREE.BoxGeometry(0.45, 0.05, 0.45);
      base.translate(0, 0.025, 0);
      const body = new THREE.ConeGeometry(0.18, 0.55, 10);
      body.translate(0, 0.3, 0);
      return mergeGeometries([base, body], false)!;
    });
  }

  /** Cabeço de amarração (bollard) do cais. */
  bollard(): THREE.BufferGeometry {
    return this.get("bollard", () => {
      const base = new THREE.CylinderGeometry(0.28, 0.34, 0.12, 10);
      base.translate(0, 0.06, 0);
      const body = new THREE.CylinderGeometry(0.18, 0.22, 0.55, 10);
      body.translate(0, 0.35, 0);
      const cap = new THREE.SphereGeometry(0.2, 10, 6);
      cap.translate(0, 0.62, 0);
      return mergeGeometries([base, body, cap], false)!;
    });
  }

  dispose(): void {
    for (const geo of this.cache.values()) geo.dispose();
    this.cache.clear();
  }
}