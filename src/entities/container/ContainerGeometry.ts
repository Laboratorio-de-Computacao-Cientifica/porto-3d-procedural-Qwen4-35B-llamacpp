import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { containerDimensions, type ContainerType } from "../../types";

/**
 * Geometria procedural do contêiner marítimo (memorial.txt §7.1):
 * corpo com molduras, nervuras (via textura do atlas), reforços de
 * canto, portas traseiras com barras e dobradiças.
 *
 * O grupo 0 da geometria usa o material texturizado (atlase de faces);
 * o grupo 1 usa aço liso com vertex color (parafusaria, barras, cantos).
 * A cor do contêiner vem de `instanceColor` no InstancedMesh.
 */

function addVertexColors(geo: THREE.BufferGeometry, r: number, g: number, b: number): void {
  const count = geo.getAttribute("position").count;
  const colors = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    colors[i * 3] = r;
    colors[i * 3 + 1] = g;
    colors[i * 3 + 2] = b;
  }
  geo.setAttribute("color", new THREE.BufferAttribute(colors, 3));
}

/** Remapeia as UVs de cada face do box para uma região do atlas. */
function remapFaceUVs(geo: THREE.BoxGeometry, rects: Array<[number, number, number, number]>): void {
  // BoxGeometry: 6 faces × 4 vértices; UVs originais por face: (0,1)(1,1)(0,0)(1,0).
  const uv = geo.getAttribute("uv") as THREE.BufferAttribute;
  for (let face = 0; face < 6; face++) {
    const [u0, v0, u1, v1] = rects[face];
    for (let k = 0; k < 4; k++) {
      const i = face * 4 + k;
      const ou = uv.getX(i);
      const ov = uv.getY(i);
      uv.setXY(i, u0 + ou * (u1 - u0), v0 + ov * (v1 - v0));
    }
  }
  uv.needsUpdate = true;
}

export interface ContainerGeometryBundle {
  geometry: THREE.BufferGeometry;
  length: number;
  width: number;
  height: number;
}

export function buildContainerGeometry(type: ContainerType): ContainerGeometryBundle {
  const { l, w, h } = containerDimensions[type];

  // --- Corpo (shell) ---
  const shell = new THREE.BoxGeometry(l, h, w);
  // Ordem das faces do BoxGeometry: +X, -X, +Y, -Y, +Z, -Z.
  // Atlas 1024×512: metade esquerda = painel lateral; direita = portas.
  remapFaceUVs(shell, [
    [0.52, 0.05, 0.98, 0.95], //  +X: portas traseiras
    [0.02, 0.05, 0.48, 0.95], //  -X: face oposta (ondulado)
    [0.1, 0.965, 0.4, 0.995], //  +Y: faixa escura do topo
    [0.1, 0.965, 0.4, 0.995], //  -Y: faixa escura da base
    [0.02, 0.05, 0.48, 0.95], //  +Z: lateral
    [0.02, 0.05, 0.48, 0.95] //  -Z: lateral
  ]);
  addVertexColors(shell, 1, 1, 1);

  // --- Peças de aço (grupo 1) ---
  const parts: THREE.BufferGeometry[] = [];

  // 8 colunas de canto (reforços).
  const postGeo = new THREE.BoxGeometry(0.2, h + 0.06, 0.2);
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const p = postGeo.clone();
      p.translate(sx * (l / 2 - 0.02), 0, sz * (w / 2 - 0.02));
      addVertexColors(p, 0.7, 0.7, 0.73);
      parts.push(p);
    }
  }
  postGeo.dispose();

  // 4 trilhos longitudinais (topo e base nas laterais).
  for (const sy of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const rail = new THREE.BoxGeometry(l - 0.3, 0.14, 0.12);
      rail.translate(0, sy * (h / 2 - 0.05), sz * (w / 2 + 0.015));
      addVertexColors(rail, sy > 0 ? 0.78 : 0.62, sy > 0 ? 0.78 : 0.62, sy > 0 ? 0.8 : 0.64);
      parts.push(rail);
    }
  }

  // Trilhos transversais no topo (as extremidades).
  for (const sx of [-1, 1]) {
    const cross = new THREE.BoxGeometry(0.12, 0.14, w - 0.3);
    cross.translate(sx * (l / 2 - 0.05), h / 2 - 0.05, 0);
    addVertexColors(cross, 0.78, 0.78, 0.8);
    parts.push(cross);
  }

  // Barras de travamento das portas (2 verticais + manípulos).
  for (const sz of [-0.55, 0.55]) {
    const bar = new THREE.CylinderGeometry(0.045, 0.045, h - 0.25, 6);
    bar.translate(l / 2 + 0.07, 0, sz);
    addVertexColors(bar, 0.55, 0.55, 0.58);
    parts.push(bar);
    const handle = new THREE.BoxGeometry(0.07, 0.3, 0.07);
    handle.translate(l / 2 + 0.12, -h * 0.12, sz);
    addVertexColors(handle, 0.5, 0.5, 0.53);
    parts.push(handle);
  }

  // Dobradiças estilizadas (4 por porta).
  for (const sy of [-0.32, 0, 0.32]) {
    for (const sz of [-1, 1]) {
      const hinge = new THREE.BoxGeometry(0.09, 0.22, 0.09);
      hinge.translate(l / 2 + 0.03, sy * h, sz * (w / 2 - 0.16));
      addVertexColors(hinge, 0.6, 0.6, 0.62);
      parts.push(hinge);
    }
  }

  // Unidade de refrigeração (apenas reefer) na extremidade -X.
  if (type === "reefer") {
    const unit = new THREE.BoxGeometry(0.55, h * 0.82, w * 0.82);
    unit.translate(-l / 2 - 0.26, 0, 0);
    addVertexColors(unit, 0.92, 0.92, 0.88);
    parts.push(unit);
    const fan = new THREE.CylinderGeometry(w * 0.22, w * 0.22, 0.1, 12);
    fan.rotateZ(Math.PI / 2);
    fan.translate(-l / 2 - 0.56, h * 0.12, 0);
    addVertexColors(fan, 0.45, 0.45, 0.47);
    parts.push(fan);
  }

  const partsGeo = mergeGeometries(parts, false)!;
  for (const p of parts) p.dispose();

  const geometry = mergeGeometries([shell, partsGeo], true)!;
  shell.dispose();
  partsGeo.dispose();
  geometry.computeBoundingSphere();

  return { geometry, length: l, width: w, height: h };
}