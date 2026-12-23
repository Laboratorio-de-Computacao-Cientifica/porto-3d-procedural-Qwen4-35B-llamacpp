import * as THREE from "three";
import type { QualityProfile } from "../config/sceneConfig";
import { qualityPresets } from "../config/sceneConfig";

/**
 * Mar procedural com shader próprio (memorial.txt §9.1):
 * ondulação por soma de senoides direcionais, Fresnel, brilho especular
 * solar e integração com a fog da cena. Sem texturas externas.
 */

const waterVertexShader = /* glsl */ `
uniform float uTime;
uniform float uAmplitude;

varying vec3 vWorldPos;
varying vec3 vNormal;
varying float vWave;

#include <fog_pars_vertex>

float waveHeight(vec2 p, float t) {
  float h = 0.0;
  h += sin(p.x * 0.042 + t * 1.05) * 0.55;
  h += sin(p.y * 0.058 - t * 0.85) * 0.42;
  h += sin((p.x + p.y) * 0.085 + t * 1.6) * 0.24;
  h += sin((p.x - p.y) * 0.15 - t * 2.2) * 0.13;
  return h * uAmplitude;
}

void main() {
  vec3 pos = position;
  vec2 p = pos.xz;
  float t = uTime;

  float h = waveHeight(p, t);
  pos.y += h;
  vWave = h / max(uAmplitude, 0.001);

  // Normal analítica por diferenças finitas.
  float e = 1.2;
  float hx = waveHeight(p + vec2(e, 0.0), t) - waveHeight(p - vec2(e, 0.0), t);
  float hz = waveHeight(p + vec2(0.0, e), t) - waveHeight(p - vec2(0.0, e), t);
  vNormal = normalize(vec3(-hx / (2.0 * e), 1.0, -hz / (2.0 * e)));

  vec4 worldPos = modelMatrix * vec4(pos, 1.0);
  vWorldPos = worldPos.xyz;

  vec4 mvPosition = viewMatrix * worldPos;
  gl_Position = projectionMatrix * mvPosition;

  #include <fog_vertex>
}
`;

const waterFragmentShader = /* glsl */ `
uniform vec3 uDeepColor;
uniform vec3 uShallowColor;
uniform vec3 uSkyColor;
uniform vec3 uSunColor;
uniform vec3 uSunDir;
uniform float uSunSpec;
uniform float uOpacity;

varying vec3 vWorldPos;
varying vec3 vNormal;
varying float vWave;

#include <fog_pars_fragment>

void main() {
  vec3 N = normalize(vNormal);
  vec3 V = normalize(cameraPosition - vWorldPos);

  // Fresnel (Schlick) — ângulo rasante reflete mais o céu.
  float fres = pow(1.0 - max(dot(N, V), 0.0), 3.0);
  fres = mix(0.03, 1.0, fres);

  vec3 waterCol = mix(uDeepColor, uShallowColor, clamp(vWave * 0.5 + 0.5, 0.0, 1.0));
  vec3 col = mix(waterCol, uSkyColor, fres * 0.8);

  // Brilho especular solar (Blinn-Phong) + cintilação das ondas.
  vec3 L = normalize(uSunDir);
  vec3 H = normalize(L + V);
  float spec = pow(max(dot(N, H), 0.0), 180.0) * uSunSpec;
  float glitter = pow(max(dot(N, H), 0.0), 28.0) * 0.12 * uSunSpec;
  col += uSunColor * (spec + glitter);

  gl_FragColor = vec4(col, uOpacity);

  #include <fog_fragment>
}
`;

export class Water {
  readonly mesh: THREE.Mesh;
  private material: THREE.ShaderMaterial;
  private geometry: THREE.PlaneGeometry;
  private time = 0;
  private baseAmplitude = 1;
  private windFactor = 0;

  constructor(profile: QualityProfile) {
    const segments = qualityPresets[profile].waterSegments;
    this.geometry = new THREE.PlaneGeometry(3600, 3600, segments, segments);
    this.geometry.rotateX(-Math.PI / 2);

    this.material = new THREE.ShaderMaterial({
      uniforms: THREE.UniformsUtils.merge([
        THREE.UniformsLib["fog"],
        {
          uTime: { value: 0 },
          uAmplitude: { value: 1 },
          uDeepColor: { value: new THREE.Color(0x0a2436) },
          uShallowColor: { value: new THREE.Color(0x1d5673) },
          uSkyColor: { value: new THREE.Color(0x9fc4dd) },
          uSunColor: { value: new THREE.Color(0xfff2d8) },
          uSunDir: { value: new THREE.Vector3(0.4, 0.8, 0.3) },
          uSunSpec: { value: 1 },
          uOpacity: { value: 0.94 }
        }
      ]),
      vertexShader: waterVertexShader,
      fragmentShader: waterFragmentShader,
      transparent: true,
      fog: true,
      depthWrite: false
    });

    this.mesh = new THREE.Mesh(this.geometry, this.material);
    this.mesh.position.y = 0;
    this.mesh.renderOrder = -1;
    this.mesh.userData.noPick = true; // água não interfere na seleção
    this.mesh.receiveShadow = false;
    this.mesh.frustumCulled = false;
  }

  /** Atualiza animação e condições ambientais. Chamado todo frame. */
  update(
    dt: number,
    opts: {
      animate: boolean;
      windSpeed: number;
      sunDirection: THREE.Vector3;
      sunColor: THREE.Color;
      sunIntensity: number;
      skyColor: THREE.Color;
      rainBoost?: number;
    }
  ): void {
    if (opts.animate) {
      this.windFactor = opts.windSpeed;
      this.time += dt * (0.8 + opts.windSpeed * 1.4);
    }
    const u = this.material.uniforms;
    u.uTime.value = this.time;
    // Vento aumenta a amplitude; chuva adiciona ondulação (§13.3).
    u.uAmplitude.value = this.baseAmplitude * (0.55 + opts.windSpeed * 1.1 + (opts.rainBoost ?? 0) * 0.8);
    u.uSunDir.value.copy(opts.sunDirection);
    u.uSunColor.value.copy(opts.sunColor);
    u.uSunSpec.value = 0.4 + Math.min(1.6, opts.sunIntensity * 0.55);
    u.uSkyColor.value.copy(opts.skyColor);
  }

  setDeepColor(c: THREE.Color): void {
    (this.material.uniforms.uDeepColor.value as THREE.Color).copy(c);
  }

  setShallowColor(c: THREE.Color): void {
    (this.material.uniforms.uShallowColor.value as THREE.Color).copy(c);
  }

  setBaseAmplitude(a: number): void {
    this.baseAmplitude = a;
  }

  dispose(): void {
    this.geometry.dispose();
    this.material.dispose();
  }
}