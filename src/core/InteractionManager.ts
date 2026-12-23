import * as THREE from "three";
import { EventBus } from "./EventBus";

export interface SelectableInfo {
  /** Nome exibido no inspector (ex.: "GUINDASTE PORTUÁRIO STS-01"). */
  name: string;
  /** Tipo/kind (ex.: "Ship-to-Shore"). */
  kind: string;
  /** Linhas técnicas exibidas como tabela. */
  getRows?: () => Array<[string, string]>;
  /** Ações disponíveis para o objeto. */
  getActions?: () => Array<{ label: string; onClick: () => void }>;
  /** Pode ser acompanhado pela câmera (§14.5). */
  followable?: boolean;
  /** "box" (padrão): destaque com BoxHelper. "none": sem caixa (ex.: tint). */
  highlight?: "box" | "none";
  /** Ponto de foco mundial (para instâncias, onde não há Object3D próprio). */
  getFocus?: () => { position: THREE.Vector3; size: number } | null;
}

export interface SelectionResult {
  object: THREE.Object3D;
  info: SelectableInfo;
}

/**
 * Raycasting, seleção, destaque e eventos de mouse/toque
 * (memorial.txt §15 e §18.1). Entidades se registram definindo
 * `userData.selectable` em seu Object3D raiz.
 */
export class InteractionManager {
  private raycaster = new THREE.Raycaster();
  private pointer = new THREE.Vector2();
  private canvas: HTMLCanvasElement;
  private scene: THREE.Scene;
  private bus: EventBus;

  private downPos = new THREE.Vector2();
  private downTime = 0;
  private lastHoverCheck = 0;

  selected: SelectionResult | null = null;
  private highlight: THREE.BoxHelper | null = null;

  onSelect: ((result: SelectionResult) => void) | null = null;
  onDeselect: (() => void) | null = null;
  onDoubleClick: ((result: SelectionResult) => void) | null = null;

  constructor(canvas: HTMLCanvasElement, scene: THREE.Scene, bus: EventBus) {
    this.canvas = canvas;
    this.scene = scene;
    this.bus = bus;

    canvas.addEventListener("pointerdown", this.onPointerDown);
    canvas.addEventListener("pointerup", this.onPointerUp);
    canvas.addEventListener("pointermove", this.onPointerMove);
    canvas.addEventListener("dblclick", this.onDblClick);
  }

  private onPointerDown = (e: PointerEvent): void => {
    this.downPos.set(e.clientX, e.clientY);
    this.downTime = performance.now();
  };

  private onPointerUp = (e: PointerEvent): void => {
    // Distingue clique de arrasto (rotação de câmera).
    const dist = Math.hypot(e.clientX - this.downPos.x, e.clientY - this.downPos.y);
    const elapsed = performance.now() - this.downTime;
    if (dist > 6 || elapsed > 500 || e.button !== 0) return;
    const result = this.pick(e.clientX, e.clientY);
    if (result) this.select(result);
    else this.deselect();
  };

  private onDblClick = (e: MouseEvent): void => {
    const result = this.pick(e.clientX, e.clientY);
    if (result) {
      this.select(result);
      this.onDoubleClick?.(result);
    }
  };

  private onPointerMove = (e: PointerEvent): void => {
    // Hover com throttle (máx. 10 verificações/s) para não pesar o raycast.
    const now = performance.now();
    if (now - this.lastHoverCheck < 100) return;
    this.lastHoverCheck = now;
    const hit = this.pick(e.clientX, e.clientY);
    this.canvas.style.cursor = hit ? "pointer" : "default";
  };

  /** Raycast e sobe a hierarquia até encontrar um selecionável. */
  private pick(clientX: number, clientY: number): SelectionResult | null {
    const rect = this.canvas.getBoundingClientRect();
    this.pointer.x = ((clientX - rect.left) / rect.width) * 2 - 1;
    this.pointer.y = -((clientY - rect.top) / rect.height) * 2 + 1;
    this.raycaster.setFromCamera(this.pointer, this.dummyCamera());
    const hits = this.raycaster.intersectObjects(this.scene.children, true);
    for (const hit of hits) {
      // InstancedMesh com resolvedor (contêineres): resolve a instância.
      const resolver = hit.object.userData?.instancedResolver;
      if (resolver && hit.instanceId !== undefined) {
        const info = resolver(hit.instanceId) as SelectableInfo | null;
        if (info) return { object: hit.object, info };
        continue;
      }
      let obj: THREE.Object3D | null = hit.object;
      // Ignora auxiliares (helpers, rótulos, água para não bloquear cliques).
      while (obj) {
        if (obj.userData?.noPick) {
          obj = null;
          break;
        }
        if (obj.userData?.selectable) {
          return { object: obj, info: obj.userData.selectable as SelectableInfo };
        }
        obj = obj.parent;
      }
    }
    return null;
  }

  private dummyCamera(): THREE.Camera {
    // A câmera ativa é informada pelo Application via setCameraProvider.
    return this.cameraProvider ? this.cameraProvider() : new THREE.PerspectiveCamera();
  }

  private cameraProvider: (() => THREE.Camera) | null = null;
  setCameraProvider(fn: () => THREE.Camera): void {
    this.cameraProvider = fn;
  }

  select(result: SelectionResult): void {
    if (this.selected?.object === result.object) return;
    this.deselect();
    this.selected = result;
    if ((result.info.highlight ?? "box") === "box") {
      this.highlight = new THREE.BoxHelper(result.object, 0xe8b535);
      this.highlight.userData.noPick = true;
      this.scene.add(this.highlight);
    }
    this.bus.emit("SELECTION_CHANGED", result.info.name);
    this.onSelect?.(result);
  }

  deselect(): void {
    if (!this.selected) return;
    this.selected = null;
    if (this.highlight) {
      this.scene.remove(this.highlight);
      this.highlight.geometry.dispose();
      (this.highlight.material as THREE.Material).dispose();
      this.highlight = null;
    }
    this.bus.emit("SELECTION_CHANGED", null);
    this.onDeselect?.();
  }

  /** Reenquadra o destaque quando a entidade se move. */
  refreshHighlight(): void {
    this.highlight?.update();
  }

  dispose(): void {
    this.canvas.removeEventListener("pointerdown", this.onPointerDown);
    this.canvas.removeEventListener("pointerup", this.onPointerUp);
    this.canvas.removeEventListener("pointermove", this.onPointerMove);
    this.canvas.removeEventListener("dblclick", this.onDblClick);
    this.deselect();
  }
}