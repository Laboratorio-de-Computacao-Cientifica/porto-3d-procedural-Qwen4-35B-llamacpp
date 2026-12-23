import * as THREE from "three";
import type { ContainerManager } from "../../simulation/ContainerManager";
import type { SelectableInfo } from "../../core/InteractionManager";
import type { ContainerType } from "../../types";
import { containerDimensions } from "../../types";
import { layout } from "../../config/layout";
import { sceneConfig } from "../../config/sceneConfig";
import { MaterialFactory } from "../../procedural/MaterialFactory";
import { buildContainerGeometry } from "./ContainerGeometry";

const ALL_TYPES: ContainerType[] = ["20ft", "40ft", "high-cube", "reefer"];

interface InstanceSlot {
  type: ContainerType;
  index: number;
}

interface TypeMesh {
  mesh: THREE.InstancedMesh | null;
  geometry: THREE.BufferGeometry;
  capacity: number;
}

/** Graças/fileiras do navio vêm da config central (§29). */
const SHIP_ROWS = sceneConfig.ship.containerRows;
const SHIP_COLS = sceneConfig.ship.containerColumns;

/** Posição mundial do centro de um contêiner em um slot estático. */
function slotToWorld(
  loc: "ship" | "yard" | "staging",
  a: number,
  b: number,
  level: number,
  type: ContainerType,
  out: THREE.Vector3
): THREE.Vector3 {
  const h = containerDimensions[type].h;
  if (loc === "ship") {
    out.set(
      layout.ship.centerX + (a - (SHIP_ROWS - 1) / 2) * layout.ship.bayPitch,
      layout.ship.hatchY + level * h + h / 2,
      layout.ship.centerZ + (b - (SHIP_COLS - 1) / 2) * layout.ship.columnPitch
    );
  } else if (loc === "yard") {
    out.set(
      layout.yard.colX0 + b * layout.yard.colPitch,
      layout.yard.topY + level * h + h / 2,
      layout.yard.rowZ[a]
    );
  } else {
    out.set(
      layout.staging.colX0 + a * layout.staging.colPitch,
      layout.yard.topY + level * h + h / 2,
      layout.staging.z
    );
  }
  return out;
}

/**
 * Campo de contêineres instanciados (memorial.txt §7.4 e §21.1).
 * Um InstancedMesh por tipo; colocações (navio/pátio/staging) e as
 * movimentações (guindaste/caminhão) compartilham as mesmas instâncias.
 * Os meshes são criados em `bindManager`, quando o inventário é conhecido.
 */
export class ContainerField {
  readonly group = new THREE.Group();

  private manager: ContainerManager | null = null;
  private slots = new Map<string, InstanceSlot>();
  private meshes = new Map<ContainerType, TypeMesh>();
  private materials: THREE.Material[] = [];
  private geometries: THREE.BufferGeometry[] = [];

  private baseColors = new Map<string, THREE.Color>();
  private selectedId: string | null = null;

  /** Callback de foco no contêiner (conectado pela Application). */
  onFocusRequest: ((id: string) => void) | null = null;

  // Overrides dinâmicos (guindaste/caminhão): id → transform do mundo.
  private dynamic = new Map<string, { pos: THREE.Vector3; quat: THREE.Quaternion }>();

  // Scratch objects reutilizados (sem alocação por frame — §21.1).
  private matrix = new THREE.Matrix4();
  private pos = new THREE.Vector3();
  private quat = new THREE.Quaternion();
  private unitScale = new THREE.Vector3(1, 1, 1);
  private zeroScale = new THREE.Vector3(0, 0, 0);
  private color = new THREE.Color();
  private highlightColor = new THREE.Color(0xffe08a);
  private shipCenter = new THREE.Vector3(
    layout.ship.centerX,
    layout.ship.hatchY,
    layout.ship.centerZ
  );
  private motionQuat = new THREE.Quaternion();
  private motionEuler = new THREE.Euler();
  private motionLocal = new THREE.Vector3();
  private motionOffset = new THREE.Vector3();

  private dirty = true;

  constructor(materials: MaterialFactory) {
    this.group.name = "containerField";
    const faceMat = materials.container("PRTU");
    const partsMat = materials.containerParts();
    this.materials.push(faceMat, partsMat);
    for (const type of ALL_TYPES) {
      const bundle = buildContainerGeometry(type);
      this.geometries.push(bundle.geometry);
      this.meshes.set(type, { mesh: null, geometry: bundle.geometry, capacity: 0 });
    }
  }

  /** Cria os InstancedMesh e atribui um índice estável por contêiner. */
  bindManager(manager: ContainerManager): void {
    this.manager = manager;
    this.slots.clear();
    this.dynamic.clear();
    this.baseColors.clear();
    this.selectedId = null;

    const perType = new Map<ContainerType, number>();
    for (const c of manager.containers.values()) {
      perType.set(c.type, (perType.get(c.type) ?? 0) + 1);
    }

    for (const type of ALL_TYPES) {
      const entry = this.meshes.get(type)!;
      if (entry.mesh) {
        entry.mesh.dispose();
        this.group.remove(entry.mesh);
      }
      const cap = Math.max(1, perType.get(type) ?? 0);
      const mesh = new THREE.InstancedMesh(entry.geometry, [this.materials[0], this.materials[1]], cap);
      mesh.name = `containers:${type}`;
      mesh.count = cap;
      mesh.frustumCulled = false;
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      mesh.userData.containerType = type;
      mesh.userData.field = this;
      mesh.userData.instancedResolver = (instanceId: number): SelectableInfo | null =>
        this.resolveInstance(type, instanceId);
      // Cor inicial neutra; as reais são gravadas em syncStatic.
      mesh.setColorAt(0, this.color.set(0xffffff));
      this.group.add(mesh);
      entry.mesh = mesh;
      entry.capacity = cap;
    }

    const counters = new Map<ContainerType, number>();
    for (const c of manager.containers.values()) {
      const n = counters.get(c.type) ?? 0;
      counters.set(c.type, n + 1);
      this.slots.set(c.id, { type: c.type, index: n });
      this.baseColors.set(c.id, new THREE.Color(c.color));
    }
    this.dirty = true;
    this.syncStatic();
  }

  private setInstanceHidden(entry: TypeMesh): void {
    if (!entry.mesh) return;
    this.matrix.compose(this.pos.set(0, -999, 0), this.quat.identity(), this.zeroScale);
    for (let i = 0; i < entry.mesh.count; i++) entry.mesh.setMatrixAt(i, this.matrix);
    entry.mesh.instanceMatrix.needsUpdate = true;
  }

  /** Recalcula as matrizes das colocações estáticas (navio/pátio/staging). */
  syncStatic(): void {
    if (!this.manager) return;
    const manager = this.manager;
    for (const entry of this.meshes.values()) this.setInstanceHidden(entry);

    manager.forEachPlacement((id, loc, a, b, level) => {
      const data = manager.get(id);
      const slot = this.slots.get(id);
      if (!data || !slot || this.dynamic.has(id)) return;
      const entry = this.meshes.get(slot.type)!;
      if (!entry.mesh) return;
      slotToWorld(loc, a, b, level, data.type, this.pos);
      this.matrix.compose(this.pos, this.quat.identity(), this.unitScale);
      entry.mesh.setMatrixAt(slot.index, this.matrix);
      this.color.copy(this.baseColors.get(id)!);
      if (this.selectedId === id) this.color.lerp(this.highlightColor, 0.7);
      entry.mesh.setColorAt(slot.index, this.color);
    });

    for (const entry of this.meshes.values()) {
      if (!entry.mesh) continue;
      entry.mesh.instanceMatrix.needsUpdate = true;
      if (entry.mesh.instanceColor) entry.mesh.instanceColor.needsUpdate = true;
    }
    this.dirty = false;
  }

  /** Marca uma posição dinâmica (contêiner içado pelo guindaste ou no caminhão). */
  setDynamic(id: string, position: THREE.Vector3, quaternion?: THREE.Quaternion): void {
    this.dynamic.set(id, { pos: position.clone(), quat: (quaternion ?? new THREE.Quaternion()).clone() });
  }

  clearDynamic(id: string): void {
    this.dynamic.delete(id);
    this.dirty = true;
  }

  /**
   * Atualização por frame: aplica o balanço do navio aos contêineres
   * embarcados e remontas as posições dinâmicas. Sem alocações por frame.
   */
  update(shipMotion: { heave: number; roll: number; pitch: number } | null): void {
    if (!this.manager) return;
    if (this.dirty) this.syncStatic();

    // Contêineres dinâmicos (guindaste/caminhão).
    for (const [id, dyn] of this.dynamic) {
      const slot = this.slots.get(id);
      if (!slot) continue;
      const entry = this.meshes.get(slot.type)!;
      if (!entry.mesh) continue;
      this.matrix.compose(dyn.pos, dyn.quat, this.unitScale);
      entry.mesh.setMatrixAt(slot.index, this.matrix);
      entry.mesh.instanceMatrix.needsUpdate = true;
    }

    // Balanço do navio sobre o centro da embarcação.
    if (shipMotion && (shipMotion.heave !== 0 || shipMotion.roll !== 0 || shipMotion.pitch !== 0)) {
      const manager = this.manager;
      this.motionEuler.set(shipMotion.pitch, 0, shipMotion.roll, "YXZ");
      this.motionQuat.setFromEuler(this.motionEuler);
      manager.forEachPlacement((id, loc, a, b, level) => {
        if (loc !== "ship") return;
        const slot = this.slots.get(id);
        const data = manager.get(id);
        if (!slot || !data || this.dynamic.has(id)) return;
        const entry = this.meshes.get(slot.type)!;
        if (!entry.mesh) return;
        slotToWorld("ship", a, b, level, data.type, this.motionLocal);
        this.motionOffset.subVectors(this.motionLocal, this.shipCenter).applyQuaternion(this.motionQuat);
        this.pos.copy(this.shipCenter).add(this.motionOffset);
        this.pos.y += shipMotion.heave;
        this.matrix.compose(this.pos, this.motionQuat, this.unitScale);
        entry.mesh.setMatrixAt(slot.index, this.matrix);
      });
      for (const entry of this.meshes.values()) {
        if (entry.mesh) entry.mesh.instanceMatrix.needsUpdate = true;
      }
    }
  }

  /** Resolução de clique em instância → informações do contêiner. */
  private resolveInstance(type: ContainerType, instanceId: number): SelectableInfo | null {
    if (!this.manager) return null;
    for (const [id, slot] of this.slots) {
      if (slot.type === type && slot.index === instanceId) {
        const data = this.manager.get(id);
        if (!data) return null;
        const dims = containerDimensions[data.type];
        const locLabel =
          data.location === "ship" ? "Navio"
            : data.location === "yard" ? "Pátio/Staging"
              : data.location === "crane" ? "Guindaste (içado)"
                : "Caminhão";
        const field = this;
        return {
          name: `CONTÊINER ${data.id}`,
          kind: `Marítimo ${data.type} · ${locLabel}`,
          followable: data.location === "crane" || data.location === "truck",
          highlight: "none", // destaque por tint, não por BoxHelper
          getRows: () => [
            ["Identificação", data.id],
            ["Tipo", data.type],
            ["Localização", locLabel],
            ["Status", data.status],
            ["Dimensões", `${dims.l.toFixed(2)} × ${dims.w.toFixed(2)} × ${dims.h.toFixed(2)} m`]
          ],
          getActions: () => [
            {
              label: "Centralizar câmera",
              onClick: () => field.onFocusRequest?.(data.id)
            }
          ],
          getFocus: () => {
            const p = new THREE.Vector3();
            if (!field.getContainerWorld(data.id, p)) return null;
            const d = containerDimensions[data.type];
            return { position: p, size: Math.max(d.l, d.h) };
          }
        };
      }
    }
    return null;
  }

  /** Posição mundial atual de um contêiner (para câmera de acompanhamento). */
  getContainerWorld(id: string, out: THREE.Vector3): boolean {
    const dyn = this.dynamic.get(id);
    if (dyn) {
      out.copy(dyn.pos);
      return true;
    }
    if (!this.manager) return false;
    const slot = this.slots.get(id);
    if (!slot) return false;
    const entry = this.meshes.get(slot.type)!;
    if (!entry.mesh) return false;
    entry.mesh.getMatrixAt(slot.index, this.matrix);
    out.setFromMatrixPosition(this.matrix);
    return true;
  }

  /** Destaque por tint (contêineres não usam BoxHelper). */
  setSelection(id: string | null): void {
    if (this.selectedId === id || !this.manager) return;
    const restore = (cid: string | null): void => {
      if (!cid) return;
      const slot = this.slots.get(cid);
      if (!slot) return;
      const entry = this.meshes.get(slot.type)!;
      const base = this.baseColors.get(cid);
      if (entry.mesh && base) {
        entry.mesh.setColorAt(slot.index, base);
        if (entry.mesh.instanceColor) entry.mesh.instanceColor.needsUpdate = true;
      }
    };
    restore(this.selectedId);
    this.selectedId = id;
    if (id) {
      const slot = this.slots.get(id);
      if (slot) {
        const entry = this.meshes.get(slot.type)!;
        const base = this.baseColors.get(id);
        if (entry.mesh && base) {
          this.color.copy(base).lerp(this.highlightColor, 0.7);
          entry.mesh.setColorAt(slot.index, this.color);
          if (entry.mesh.instanceColor) entry.mesh.instanceColor.needsUpdate = true;
        }
      }
    }
  }

  dispose(): void {
    for (const entry of this.meshes.values()) entry.mesh?.dispose();
    for (const geo of this.geometries) geo.dispose();
    // Materiais pertencem à MaterialFactory (descartados por ela).
    this.meshes.clear();
    this.slots.clear();
    this.geometries = [];
    this.materials = [];
  }
}