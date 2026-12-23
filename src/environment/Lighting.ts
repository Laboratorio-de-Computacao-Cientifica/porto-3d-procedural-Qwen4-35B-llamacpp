import * as THREE from "three";
import type { SkyState } from "../simulation/DayNightCycle";
import type { QualityProfile } from "../config/sceneConfig";
import { qualityPresets } from "../config/sceneConfig";

/**
 * Sistema de iluminação (§12): sol direcional com sombras, luz
 * hemisférica/ambiente, e o registro de luminárias noturnas
 * (torres, janelas, faróis) que acendem de forma coordenada.
 *
 * Regra de desempenho (§12.4): poucas luzes dinâmicas reais — o resto
 * são materiais emissivos. O número de SpotLights ativas é limitado
 * pelo perfil gráfico.
 */
export interface NightLightRegistry {
  /** Materiais emissivos a alternar (janelas, luminárias). */
  emissiveMaterials: Array<{ material: THREE.MeshStandardMaterial; nightIntensity: number }>;
  /** SpotLights de torres (sombras desligadas por desempenho). */
  towerSpots: THREE.SpotLight[];
}

export class Lighting {
  readonly sun: THREE.DirectionalLight;
  readonly hemi: THREE.HemisphereLight;
  readonly ambient: THREE.AmbientLight;
  readonly sunTarget: THREE.Object3D;

  private registry: NightLightRegistry = { emissiveMaterials: [], towerSpots: [] };
  private profile: QualityProfile = "medium";
  private lightsOn = false;
  private shadowsWanted = true;
  private onExposureChange: ((v: number) => void) | null = null;

  constructor(scene: THREE.Scene, profile: QualityProfile) {
    this.profile = profile;
    const preset = qualityPresets[profile];

    this.sun = new THREE.DirectionalLight(0xfff2d8, 2.4);
    this.sun.castShadow = preset.shadowsEnabled;
    const sm = preset.shadowMapSize;
    this.sun.shadow.mapSize.set(sm, sm);
    // Cobre todo o porto (~300 m) com margem para sombras alongadas.
    const cam = this.sun.shadow.camera;
    cam.left = -240;
    cam.right = 240;
    cam.top = 240;
    cam.bottom = -240;
    cam.near = 20;
    cam.far = 900;
    this.sun.shadow.bias = -0.0004;
    this.sun.shadow.normalBias = 0.6;
    scene.add(this.sun);
    scene.add(this.sun.target);
    this.sunTarget = this.sun.target;

    this.hemi = new THREE.HemisphereLight(0xbdd7ee, 0x51584f, 0.55);
    scene.add(this.hemi);

    this.ambient = new THREE.AmbientLight(0x404858, 0.12);
    scene.add(this.ambient);
  }

  setExposureCallback(fn: (v: number) => void): void {
    this.onExposureChange = fn;
  }

  /** Registra luminárias controladas pelo modo noturno. */
  register(reg: NightLightRegistry): void {
    this.registry = reg;
    this.applyNightState();
  }

  setShadowsWanted(wanted: boolean): void {
    this.shadowsWanted = wanted;
    this.sun.castShadow = wanted && qualityPresets[this.profile].shadowsEnabled;
  }

  setProfile(profile: QualityProfile): void {
    this.profile = profile;
    const preset = qualityPresets[profile];
    const sm = preset.shadowMapSize;
    this.sun.shadow.mapSize.set(sm, sm);
    this.sun.shadow.map?.dispose();
    this.sun.shadow.map = null as unknown as THREE.WebGLRenderTarget;
    this.sun.castShadow = this.shadowsWanted && preset.shadowsEnabled;
  }

  /** Aplica o estado do céu ao sistema de luz (§12.6). */
  applySkyState(state: SkyState, fogColor: THREE.Color): void {
    const dir = state.sunDirection;
    // Sol distante na direção calculada; alvo no centro do porto.
    this.sun.position.set(dir[0] * 400, Math.max(dir[1], 0.02) * 400, dir[2] * 400);
    this.sunTarget.position.set(0, 0, 40);
    this.sun.color.setRGB(...state.sunColor);
    // Fator de ganho: compensa o tone mapping ACES (que escurece médios)
    // e combina com o environment map (IBL) já presente na cena.
    this.sun.intensity = state.sunIntensity * 1.35;
    this.sun.visible = state.sunHeight > -0.04;

    // Hemisférica um pouco reduzida: o IBL já provê luz ambiente.
    this.hemi.color.setRGB(...state.skyTop).lerp(new THREE.Color(1, 1, 1), 0.35);
    this.hemi.groundColor.setRGB(0.24, 0.26, 0.22).lerp(fogColor, 0.3);

    // "Sky glow" noturno: à noite o terminal fica iluminado pelas próprias
    // luminárias, então mantemos um piso de ambiente frio (azulado) para a
    // cena não virar um bloco preto. De dia esse piso é desprezível.
    const nightGlow = state.lightsOn ? 1 - Math.min(1, Math.max(0, (state.sunHeight + 0.2) / 0.25)) : 0;
    this.hemi.intensity = state.ambientIntensity * 0.75 + nightGlow * 0.22;
    if (nightGlow > 0.3) {
      // Tinta fria (lua/céu urbano) predominante à noite.
      this.hemi.color.lerp(new THREE.Color(0x3a4a6a), nightGlow * 0.6);
    }
    this.ambient.intensity =
      0.08 + (1 - Math.max(0, state.sunHeight)) * 0.1 + nightGlow * 0.14;

    this.onExposureChange?.(state.exposure + nightGlow * 0.15);

    if (state.lightsOn !== this.lightsOn) {
      this.lightsOn = state.lightsOn;
      this.applyNightState();
    }
  }

  private applyNightState(): void {
    const on = this.lightsOn;
    for (const entry of this.registry.emissiveMaterials) {
      entry.material.emissiveIntensity = on ? entry.nightIntensity : 0;
    }
    // Limita spotlights ativas ao orçamento do perfil (§21.1).
    // Override manual por torre tem precedência (userData.override).
    const budget = qualityPresets[this.profile].maxDynamicLights;
    this.registry.towerSpots.forEach((spot, i) => {
      const override = spot.userData.override as boolean | undefined;
      spot.visible = on && (override ?? true) && i < budget;
    });
  }

  /** Reaplica o estado noturno (usado após overrides manuais). */
  refreshNightLights(): void {
    this.applyNightState();
  }

  /** Liga/desliga manualmente as luminárias (override do ciclo). */
  setLightsManual(on: boolean | null): void {
    if (on === null) return; // volta ao controle automático no próximo applySkyState
    if (on !== this.lightsOn) {
      this.lightsOn = on;
      this.applyNightState();
    }
  }

  areLightsOn(): boolean {
    return this.lightsOn;
  }
}