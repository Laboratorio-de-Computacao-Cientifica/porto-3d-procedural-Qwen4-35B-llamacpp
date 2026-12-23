import * as THREE from "three";
import { EffectComposer } from "three/examples/jsm/postprocessing/EffectComposer.js";
import { RenderPass } from "three/examples/jsm/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/examples/jsm/postprocessing/UnrealBloomPass.js";
import { OutputPass } from "three/examples/jsm/postprocessing/OutputPass.js";
import type { QualityProfile } from "../config/sceneConfig";
import { qualityPresets } from "../config/sceneConfig";

export interface RenderStats {
  fps: number;
  frameMs: number;
  drawCalls: number;
  triangles: number;
  geometries: number;
  textures: number;
  programs: number;
  resolution: string;
}

/**
 * Configuração do renderer, pós-processamento e monitoramento
 * (memorial.txt §18.1 e §21.4). Todos os números expostos vêm do
 * renderer real — nenhum valor é fictício.
 */
export class RenderManager {
  readonly renderer: THREE.WebGLRenderer;
  private composer: EffectComposer | null = null;
  private bloomPass: UnrealBloomPass | null = null;
  private renderPass: RenderPass;
  private outputPass: OutputPass;
  private scene: THREE.Scene;
  private camera: THREE.Camera;

  private profile: QualityProfile = "medium";
  private bloomEnabled = false;
  private shadowsEnabled = true;

  // Medição de FPS por média móvel de 30 frames.
  private frameTimes: number[] = [];
  private lastTime = performance.now();
  stats: RenderStats = {
    fps: 0,
    frameMs: 0,
    drawCalls: 0,
    triangles: 0,
    geometries: 0,
    textures: 0,
    programs: 0,
    resolution: "0x0"
  };

  onContextLost: (() => void) | null = null;
  onContextRestored: (() => void) | null = null;

  constructor(canvas: HTMLCanvasElement, scene: THREE.Scene, camera: THREE.Camera) {
    this.scene = scene;
    this.camera = camera;

    this.renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: qualityPresets.medium.antialias,
      powerPreference: "high-performance",
      stencil: false
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.15;
    this.renderer.shadowMap.enabled = true;
    // PCFSoftShadowMap foi removido nas versões recentes do three.js.
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    // Reset manual do info: com o EffectComposer cada pass reiniciaria a
    // contagem; assim medimos o total de draw calls do frame (cena + pós).
    this.renderer.info.autoReset = false;

    this.renderer.domElement.addEventListener("webglcontextlost", (e) => {
      e.preventDefault();
      this.onContextLost?.();
    });
    this.renderer.domElement.addEventListener("webglcontextrestored", () => {
      this.onContextRestored?.();
    });

    this.renderPass = new RenderPass(scene, camera);
    this.outputPass = new OutputPass();
    this.buildComposer();
  }

  /** Verificação estática de suporte a WebGL (memorial.txt §30). */
  static isWebGLAvailable(): boolean {
    try {
      const canvas = document.createElement("canvas");
      return !!(
        window.WebGLRenderingContext &&
        (canvas.getContext("webgl2") || canvas.getContext("webgl"))
      );
    } catch {
      return false;
    }
  }

  private buildComposer(): void {
    this.composer = new EffectComposer(this.renderer);
    this.composer.addPass(this.renderPass);
    this.bloomPass = new UnrealBloomPass(
      new THREE.Vector2(window.innerWidth, window.innerHeight),
      0.35, // strength moderado (§12.5)
      0.6,
      0.85
    );
    this.bloomPass.enabled = this.bloomEnabled;
    this.composer.addPass(this.bloomPass);
    this.composer.addPass(this.outputPass);
  }

  setProfile(profile: QualityProfile): void {
    this.profile = profile;
    const preset = qualityPresets[profile];
    const maxRatio = Math.min(preset.pixelRatio, window.devicePixelRatio || 1);
    this.renderer.setPixelRatio(maxRatio);
    this.shadowsEnabled = preset.shadowsEnabled;
    this.renderer.shadowMap.enabled = this.shadowsEnabled;
    this.bloomEnabled = preset.bloomEnabled;
    if (this.bloomPass) this.bloomPass.enabled = this.bloomEnabled;
    this.resize();
  }

  getProfile(): QualityProfile {
    return this.profile;
  }

  /** Toggle explícito do usuário tem precedência sobre o preset. */
  setBloom(enabled: boolean): void {
    this.bloomEnabled = enabled;
    if (this.bloomPass) this.bloomPass.enabled = this.bloomEnabled;
  }

  setShadows(enabled: boolean): void {
    this.shadowsEnabled = enabled && qualityPresets[this.profile].shadowsEnabled;
    this.renderer.shadowMap.enabled = this.shadowsEnabled;
    // Força recompilação dos materiais ao alternar sombras.
    this.scene.traverse((obj) => {
      const mesh = obj as THREE.Mesh;
      const mat = mesh.material;
      if (!mat) return;
      if (Array.isArray(mat)) mat.forEach((m) => (m.needsUpdate = true));
      else mat.needsUpdate = true;
    });
  }

  getShadowMapSize(): number {
    return qualityPresets[this.profile].shadowMapSize;
  }

  setExposure(value: number): void {
    this.renderer.toneMappingExposure = value;
  }

  setCamera(camera: THREE.Camera): void {
    this.camera = camera;
    this.renderPass.camera = camera;
  }

  resize(): void {
    const w = window.innerWidth;
    const h = window.innerHeight;
    this.renderer.setSize(w, h);
    this.composer?.setSize(w, h);
  }

  /** Renderiza um frame (composer quando bloom ativo) e atualiza estatísticas. */
  render(): void {
    const now = performance.now();
    const frameMs = now - this.lastTime;
    this.lastTime = now;
    this.frameTimes.push(frameMs);
    if (this.frameTimes.length > 30) this.frameTimes.shift();

    // Sempre passa pelo composer (RenderPass → bloom opcional → OutputPass).
    // Isso garante tone mapping e color space consistentes para todos os
    // materiais, incluindo os ShaderMaterial customizados (céu/água/fumaça),
    // que não aplicam essas conversões sozinhos. O fallback direto só existe
    // por segurança de tipos (composer é construído no construtor).
    this.renderer.info.reset();
    if (this.composer) {
      this.composer.render();
    } else {
      this.renderer.render(this.scene, this.camera);
    }

    const avg = this.frameTimes.reduce((a, b) => a + b, 0) / this.frameTimes.length;
    const info = this.renderer.info;
    this.stats = {
      fps: avg > 0 ? Math.round(1000 / avg) : 0,
      frameMs: Math.round(avg * 10) / 10,
      drawCalls: info.render.calls,
      triangles: info.render.triangles,
      geometries: info.memory.geometries,
      textures: info.memory.textures,
      programs: info.programs?.length ?? 0,
      resolution: `${this.renderer.domElement.width}x${this.renderer.domElement.height}`
    };
  }

  getStats(): RenderStats {
    return this.stats;
  }

  dispose(): void {
    this.composer?.dispose();
    this.renderer.dispose();
  }
}