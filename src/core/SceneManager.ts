import * as THREE from "three";
import type { LayerName } from "../types";

/**
 * Organiza a cena em grupos por camada (memorial.txt §16.4 e §18.1).
 * Cada camada pode ser exibida/oculta de forma independente e o grupo
 * inteiro é descartado na regeneração do cenário.
 */
export class SceneManager {
  readonly scene: THREE.Scene;
  private layers = new Map<LayerName, THREE.Group>();

  private static readonly LAYER_NAMES: LayerName[] = [
    "ship",
    "crane",
    "containers",
    "vehicles",
    "buildings",
    "lighting",
    "signage",
    "marine",
    "decor"
  ];

  constructor() {
    this.scene = new THREE.Scene();
    for (const name of SceneManager.LAYER_NAMES) {
      const group = new THREE.Group();
      group.name = `layer:${name}`;
      this.scene.add(group);
      this.layers.set(name, group);
    }
  }

  getLayer(name: LayerName): THREE.Group {
    const g = this.layers.get(name);
    if (!g) throw new Error(`Camada desconhecida: ${name}`);
    return g;
  }

  setLayerVisible(name: LayerName, visible: boolean): void {
    this.getLayer(name).visible = visible;
  }

  isLayerVisible(name: LayerName): boolean {
    return this.getLayer(name).visible;
  }

  layerNames(): readonly LayerName[] {
    return SceneManager.LAYER_NAMES;
  }

  /**
   * Remove e descarta recursivamente tudo dentro de um grupo
   * (usado na regeneração do cenário com nova seed).
   */
  clearLayer(name: LayerName): void {
    const group = this.getLayer(name);
    SceneManager.disposeGroup(group);
    group.clear();
  }

  /** Descarta geometrias/materiais/instâncias de todos os filhos. */
  static disposeGroup(group: THREE.Object3D): void {
    group.traverse((obj) => {
      const mesh = obj as THREE.Mesh;
      if (mesh.geometry) mesh.geometry.dispose();
      const inst = obj as THREE.InstancedMesh;
      if (inst.isInstancedMesh) inst.dispose();
      const mat = (mesh as THREE.Mesh).material;
      if (Array.isArray(mat)) mat.forEach((m) => m.dispose());
      // Materiais compartilhados (MaterialFactory) são descartados pelo
      // factory; descartar aqui causaria double-dispose seguro (no-op).
    });
  }
}