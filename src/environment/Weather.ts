import * as THREE from "three";
import type { WeatherKind } from "../config/sceneConfig";
import type { QualityProfile } from "../config/sceneConfig";
import { qualityPresets } from "../config/sceneConfig";
import { SeededRandom } from "../procedural/SeededRandom";

/**
 * Condições ambientais opcionais (§13): chuva em partículas, neblina
 * configurável e vento global. Todos os efeitos são desligáveis
 * individualmente e o custo escala com o perfil gráfico.
 */
export class Weather {
  readonly group = new THREE.Group();

  private rain: THREE.Points;
  private rainMat: THREE.PointsMaterial;
  private rainPositions: Float32Array;
  private rainVelocities: Float32Array;
  private rainCount = 0;
  private rainArea = 260;

  kind: WeatherKind = "clear";
  windSpeed = 0.3;
  fogEnabled = true;
  private fogDensity = 0.0016;

  private scene: THREE.Scene;
  private profile: QualityProfile;

  constructor(scene: THREE.Scene, profile: QualityProfile, seed: number) {
    this.scene = scene;
    this.profile = profile;
    this.group.userData.noPick = true;

    const preset = qualityPresets[profile];
    this.rainCount = Math.round(2600 * preset.particleScale);
    const rng = new SeededRandom(seed ^ 0x1a1b3);

    this.rainPositions = new Float32Array(this.rainCount * 3);
    this.rainVelocities = new Float32Array(this.rainCount);
    for (let i = 0; i < this.rainCount; i++) {
      this.rainPositions[i * 3] = rng.range(-this.rainArea, this.rainArea);
      this.rainPositions[i * 3 + 1] = rng.range(0, 120);
      this.rainPositions[i * 3 + 2] = rng.range(-this.rainArea, this.rainArea);
      this.rainVelocities[i] = rng.range(55, 85);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.BufferAttribute(this.rainPositions, 3));
    this.rainMat = new THREE.PointsMaterial({
      color: 0x9fb4c4,
      size: 0.5,
      transparent: true,
      opacity: 0,
      depthWrite: false
    });
    this.rain = new THREE.Points(geo, this.rainMat);
    this.rain.visible = false;
    this.rain.frustumCulled = false;
    this.group.add(this.rain);

    this.applyFog();
  }

  private applyFog(): void {
    const density = this.fogEnabled ? this.fogDensity : 0.0002;
    if (this.scene.fog instanceof THREE.FogExp2) {
      this.scene.fog.density = this.kind === "rain" ? density * 2.4 : density;
    } else {
      this.scene.fog = new THREE.FogExp2(0x9fb8c8, density);
    }
  }

  setFogColor(color: THREE.Color): void {
    if (this.scene.fog) (this.scene.fog as THREE.FogExp2).color.copy(color);
  }

  setFogDensity(d: number): void {
    this.fogDensity = THREE.MathUtils.clamp(d, 0, 0.02);
    this.applyFog();
  }

  getFogDensity(): number {
    return this.fogDensity;
  }

  setFogEnabled(enabled: boolean): void {
    this.fogEnabled = enabled;
    this.applyFog();
  }

  setKind(kind: WeatherKind): void {
    this.kind = kind;
    this.rain.visible = kind === "rain";
    this.rainMat.opacity = kind === "rain" ? 0.5 : 0;
    this.applyFog();
    if (kind === "fog") {
      this.fogEnabled = true;
      this.fogDensity = Math.max(this.fogDensity, 0.0075);
      this.applyFog();
    }
  }

  getKind(): WeatherKind {
    return this.kind;
  }

  setWind(speed: number): void {
    this.windSpeed = THREE.MathUtils.clamp(speed, 0, 1);
  }

  /** Fator de escurecimento ambiental aplicado à iluminação (§13.3). */
  getAmbientDim(): number {
    if (this.kind === "rain") return 0.62;
    if (this.kind === "fog") return 0.85;
    return 1;
  }

  /** Aumento de ondulação da água durante chuva (§13.3). */
  getWaterBoost(): number {
    return this.kind === "rain" ? 0.9 : 0;
  }

  update(dt: number, cameraTarget: THREE.Vector3): void {
    if (!this.rain.visible) return;
    const wind = this.windSpeed;
    const pos = this.rainPositions;
    for (let i = 0; i < this.rainCount; i++) {
      const yi = i * 3 + 1;
      pos[yi] -= this.rainVelocities[i] * dt;
      pos[i * 3] += wind * 22 * dt;
      if (pos[yi] < 0) {
        // Recicla acima da área visível, centrada no alvo da câmera.
        pos[yi] = 90 + Math.random() * 40;
        pos[i * 3] = cameraTarget.x + (Math.random() - 0.5) * this.rainArea * 2;
        pos[i * 3 + 2] = cameraTarget.z + (Math.random() - 0.5) * this.rainArea * 2;
      }
    }
    (this.rain.geometry.getAttribute("position") as THREE.BufferAttribute).needsUpdate = true;
  }

  dispose(): void {
    this.rain.geometry.dispose();
    this.rainMat.dispose();
  }
}