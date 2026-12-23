import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { EventBus } from "./EventBus";

export type CameraMode = "orbital" | "aerial" | "isometric" | "cinematic" | "follow";

interface CinematicKeyframe {
  pos: THREE.Vector3;
  target: THREE.Vector3;
  duration: number; // segundos
}

/**
 * Câmera orbital, aérea, isométrica, cinematográfica e de acompanhamento
 * (memorial.txt §14). Transições suavizadas entre modos; a sequência
 * cinematográfica pode ser interrompida a qualquer momento (Esc ou troca
 * de modo).
 */
export class CameraManager {
  readonly perspective: THREE.PerspectiveCamera;
  readonly ortho: THREE.OrthographicCamera;
  readonly controls: OrbitControls;

  mode: CameraMode = "orbital";
  private bus: EventBus;

  // Seguidos de acompanhamento
  private followTarget: THREE.Object3D | null = null;
  private followOffset = new THREE.Vector3(24, 16, 24);

  // Cinematográfica
  private keys: CinematicKeyframe[] = [];
  private cineTime = 0;
  private cinePosCurve: THREE.CatmullRomCurve3 | null = null;
  private cineTargetCurve: THREE.CatmullRomCurve3 | null = null;
  private cineTotal = 0;
  private cineSegDurations: number[] = [];

  // Transição suave entre modos
  private transitioning = false;
  private transT = 0;
  private transDur = 1.1;
  private fromPos = new THREE.Vector3();
  private toPos = new THREE.Vector3();
  private fromTarget = new THREE.Vector3();
  private toTarget = new THREE.Vector3();

  /** Vista inicial (§14.6): navio + guindaste + pátio + água em quadro. */
  private static readonly HOME_POS = new THREE.Vector3(-120, 78, 168);
  private static readonly HOME_TARGET = new THREE.Vector3(0, 6, -10);

  constructor(domElement: HTMLElement, bus: EventBus) {
    this.bus = bus;
    const aspect = window.innerWidth / window.innerHeight;

    this.perspective = new THREE.PerspectiveCamera(52, aspect, 0.5, 4000);
    this.perspective.position.copy(CameraManager.HOME_POS);

    const frustum = 130;
    this.ortho = new THREE.OrthographicCamera(
      -frustum * aspect,
      frustum * aspect,
      frustum,
      -frustum,
      0.5,
      3000
    );

    this.controls = new OrbitControls(this.perspective, domElement);
    this.controls.target.copy(CameraManager.HOME_TARGET);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.06;
    this.controls.minDistance = 12;
    this.controls.maxDistance = 700;
    this.controls.maxPolarAngle = Math.PI / 2 - 0.03; // não atravessa o piso
    this.controls.update();

    this.buildCinematicPath();
  }

  get activeCamera(): THREE.Camera {
    return this.mode === "isometric" ? this.ortho : this.perspective;
  }

  /**
   * Sequência cinematográfica (§14.4): aéreo → navio → proa → guindaste →
   * içamento → caminhões → panorâmica. Curvas Catmull-Rom com easiness.
   */
  private buildCinematicPath(): void {
    const k = (
      px: number, py: number, pz: number,
      tx: number, ty: number, tz: number,
      duration: number
    ): CinematicKeyframe => ({
      pos: new THREE.Vector3(px, py, pz),
      target: new THREE.Vector3(tx, ty, tz),
      duration
    });

    this.keys = [
      k(-40, 240, 260, 0, 0, -20, 9),        // 1. visão aérea do porto
      k(-150, 90, 120, -60, 10, -40, 8),     // 2. aproximação do navio
      k(-190, 34, 10, -110, 12, -60, 8),     // 3. contorno da proa
      k(-60, 46, 66, -30, 34, 6, 8),         // 4. estrutura do guindaste
      k(10, 30, 70, -18, 18, 18, 8),         // 5. içamento de contêiner
      k(90, 22, 120, 120, 4, 90, 8),         // 6. movimentação de caminhão
      k(30, 150, 240, 0, 6, -10, 10)         // 7. panorâmica final
    ];
    this.cineTotal = this.keys.reduce((s, kf) => s + kf.duration, 0);
    this.cineSegDurations = this.keys.map((kf) => kf.duration);
    this.cinePosCurve = new THREE.CatmullRomCurve3(
      this.keys.map((kf) => kf.pos),
      false,
      "centripetal",
      0.5
    );
    this.cineTargetCurve = new THREE.CatmullRomCurve3(
      this.keys.map((kf) => kf.target),
      false,
      "centripetal",
      0.5
    );
  }

  setMode(mode: CameraMode): void {
    if (mode === this.mode && !this.transitioning) return;
    const prev = this.mode;
    this.mode = mode;
    this.transitioning = false;

    if (mode === "isometric") {
      this.controls.object = this.ortho;
      this.ortho.position.set(260, 220, 260);
      this.controls.target.set(0, 0, 0);
      this.controls.minZoom = 0.35;
      this.controls.maxZoom = 4;
      this.controls.enableRotate = true;
      this.controls.update();
    } else {
      if (this.controls.object !== this.perspective) {
        this.controls.object = this.perspective;
        this.controls.minZoom = 0;
        this.controls.maxZoom = Infinity;
      }
      this.controls.minDistance = 12;
      this.controls.maxDistance = 700;
    }

    if (mode === "aerial") {
      this.startTransition(new THREE.Vector3(0, 300, 120), new THREE.Vector3(0, 0, -10));
      this.controls.maxPolarAngle = Math.PI / 2.6;
    } else if (mode === "orbital") {
      this.controls.maxPolarAngle = Math.PI / 2 - 0.03;
      if (prev === "cinematic" || prev === "follow") {
        this.startTransition(
          CameraManager.HOME_POS.clone(),
          CameraManager.HOME_TARGET.clone()
        );
      }
    } else if (mode === "cinematic") {
      this.cineTime = 0;
      this.controls.enabled = false;
    } else if (mode === "follow") {
      this.controls.enabled = false;
    }

    if (mode !== "cinematic" && mode !== "follow") {
      this.controls.enabled = true;
    }
    this.bus.emit("CAMERA_CHANGED", mode);
  }

  /** Inicia transição suave de posição/alvo (§14.1 movimento amortecido). */
  private startTransition(toPos: THREE.Vector3, toTarget: THREE.Vector3): void {
    this.fromPos.copy(this.perspective.position);
    this.fromTarget.copy(this.controls.target);
    this.toPos.copy(toPos);
    this.toTarget.copy(toTarget);
    this.transT = 0;
    this.transitioning = true;
  }

  /** Centraliza a câmera em um objeto com distância proporcional (§14.1). */
  focusOn(object: THREE.Object3D, distance?: number): void {
    const box = new THREE.Box3().setFromObject(object);
    const center = box.getCenter(new THREE.Vector3());
    const size = box.getSize(new THREE.Vector3()).length();
    const dist = distance ?? THREE.MathUtils.clamp(size * 1.35, 18, 260);

    if (this.mode === "isometric") {
      this.controls.target.copy(center);
      this.ortho.position.copy(center).add(new THREE.Vector3(dist, dist, dist));
      this.controls.update();
      return;
    }
    if (this.mode === "cinematic" || this.mode === "follow") {
      this.setMode("orbital");
    }
    const dir = new THREE.Vector3()
      .subVectors(this.perspective.position, this.controls.target)
      .normalize();
    if (dir.lengthSq() < 0.001) dir.set(0.6, 0.45, 0.65).normalize();
    const pos = center.clone().addScaledVector(dir, dist);
    pos.y = Math.max(pos.y, center.y + dist * 0.25);
    this.startTransition(pos, center);
  }

  /** Centraliza a câmera em um ponto do mundo com raio conhecido. */
  focusOnPoint(point: THREE.Vector3, size: number, distance?: number): void {
    const dist = distance ?? THREE.MathUtils.clamp(size * 2.2, 14, 240);
    if (this.mode === "isometric") {
      this.controls.target.copy(point);
      this.ortho.position.copy(point).add(new THREE.Vector3(dist, dist, dist));
      this.controls.update();
      return;
    }
    if (this.mode === "cinematic" || this.mode === "follow") this.setMode("orbital");
    const dir = new THREE.Vector3()
      .subVectors(this.perspective.position, this.controls.target)
      .normalize();
    if (dir.lengthSq() < 0.001) dir.set(0.6, 0.45, 0.65).normalize();
    const pos = point.clone().addScaledVector(dir, dist);
    pos.y = Math.max(pos.y, point.y + dist * 0.3);
    this.startTransition(pos, point);
  }

  /** Define o alvo do modo acompanhamento (§14.5). */
  setFollowTarget(target: THREE.Object3D | null): void {
    this.followTarget = target;
    if (target && this.mode !== "follow") this.setMode("follow");
    if (!target && this.mode === "follow") this.setMode("orbital");
  }

  getFollowTarget(): THREE.Object3D | null {
    return this.followTarget;
  }

  /** Posiciona a câmera imediatamente (sem transição) — usado em capturas. */
  setViewImmediate(pos: THREE.Vector3, target: THREE.Vector3): void {
    if (this.mode === "isometric") this.setMode("orbital");
    if (this.mode === "cinematic" || this.mode === "follow") this.setMode("orbital");
    this.transitioning = false;
    this.perspective.position.copy(pos);
    this.controls.target.copy(target);
    this.controls.update();
  }

  /** Restaura a vista inicial (§22 tecla R). */
  resetView(): void {
    this.setFollowTarget(null);
    if (this.mode === "isometric") {
      this.ortho.position.set(260, 220, 260);
      this.controls.target.set(0, 0, 0);
      this.controls.update();
      return;
    }
    this.setMode("orbital");
    this.startTransition(
      CameraManager.HOME_POS.clone(),
      CameraManager.HOME_TARGET.clone()
    );
  }

  /** Interpolação suave usada nas transições e no modo cinematográfico. */
  static smoothstep(t: number): number {
    const x = THREE.MathUtils.clamp(t, 0, 1);
    return x * x * (3 - 2 * x);
  }

  update(dt: number): void {
    if (this.transitioning) {
      this.transT += dt;
      const t = CameraManager.smoothstep(this.transT / this.transDur);
      this.perspective.position.lerpVectors(this.fromPos, this.toPos, t);
      this.controls.target.lerpVectors(this.fromTarget, this.toTarget, t);
      if (this.transT >= this.transDur) this.transitioning = false;
    }

    if (this.mode === "cinematic" && this.cinePosCurve && this.cineTargetCurve) {
      this.cineTime = (this.cineTime + dt) % this.cineTotal;
      // Localiza o segmento temporal e mapeia para o parâmetro da curva.
      let acc = 0;
      let seg = 0;
      while (seg < this.cineSegDurations.length - 1 && this.cineTime >= acc + this.cineSegDurations[seg]) {
        acc += this.cineSegDurations[seg];
        seg++;
      }
      const local = CameraManager.smoothstep(
        (this.cineTime - acc) / this.cineSegDurations[seg]
      );
      const n = this.keys.length;
      const u = (seg + local) / (n - 1);
      this.perspective.position.copy(this.cinePosCurve.getPoint(u));
      this.controls.target.copy(this.cineTargetCurve.getPoint(u));
      this.perspective.lookAt(this.controls.target);
      return;
    }

    if (this.mode === "follow" && this.followTarget) {
      const tp = new THREE.Vector3();
      this.followTarget.getWorldPosition(tp);
      const desired = tp.clone().add(this.followOffset);
      const k = 1 - Math.pow(0.001, dt); // amortização independente de FPS
      this.perspective.position.lerp(desired, k);
      this.controls.target.lerp(tp, k);
      this.perspective.lookAt(this.controls.target);
      return;
    }

    this.controls.update();
  }

  resize(): void {
    const aspect = window.innerWidth / window.innerHeight;
    this.perspective.aspect = aspect;
    this.perspective.updateProjectionMatrix();
    const frustum = 130;
    this.ortho.left = -frustum * aspect;
    this.ortho.right = frustum * aspect;
    this.ortho.top = frustum;
    this.ortho.bottom = -frustum;
    this.ortho.updateProjectionMatrix();
  }

  dispose(): void {
    this.controls.dispose();
  }
}