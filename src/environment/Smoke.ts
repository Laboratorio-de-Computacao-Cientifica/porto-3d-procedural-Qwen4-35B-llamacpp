import * as THREE from "three";
import { SeededRandom } from "../procedural/SeededRandom";

/**
 * Fumaça de partículas discretas (§13.2): sobe, dispersa, é transparente
 * e deriva com o vento. Shader de pontos com vida por partícula (fade
 * individual) e custo computacional baixo (CPU + um draw call).
 */

const smokeVertexShader = /* glsl */ `
attribute float aLife;
attribute float aSize;
varying float vLife;
void main() {
  vLife = aLife;
  vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
  gl_PointSize = aSize * (1.0 + aLife * 2.4) * (240.0 / max(-mvPosition.z, 1.0));
  gl_Position = projectionMatrix * mvPosition;
}
`;

const smokeFragmentShader = /* glsl */ `
uniform sampler2D uMap;
uniform vec3 uColor;
uniform float uOpacity;
varying float vLife;
void main() {
  vec4 tex = texture2D(uMap, gl_PointCoord);
  // Nasce rápida, desaparece com a idade.
  float fade = sin(clamp(vLife, 0.0, 1.0) * 3.14159);
  gl_FragColor = vec4(uColor, tex.a * fade * uOpacity);
  if (gl_FragColor.a < 0.01) discard;
}
`;

export interface SmokeOptions {
  count?: number;
  color?: number;
  opacity?: number;
  riseSpeed?: number;
  lifespan?: number;
  spread?: number;
}

export class SmokeEmitter {
  readonly points: THREE.Points;

  private geometry: THREE.BufferGeometry;
  private material: THREE.ShaderMaterial;
  private positions: Float32Array;
  private velocities: Float32Array;
  private lives: Float32Array;
  private sizes: Float32Array;
  private count: number;
  private rng: SeededRandom;

  private riseSpeed: number;
  private lifespan: number;
  private spread: number;
  private origin = new THREE.Vector3();
  private wind = new THREE.Vector3();
  private time = 0;

  constructor(texture: THREE.Texture, opts: SmokeOptions = {}, seed = 7) {
    this.count = opts.count ?? 70;
    this.riseSpeed = opts.riseSpeed ?? 1.6;
    this.lifespan = opts.lifespan ?? 6;
    this.spread = opts.spread ?? 0.8;
    this.rng = new SeededRandom(seed);

    this.positions = new Float32Array(this.count * 3);
    this.velocities = new Float32Array(this.count * 3);
    this.lives = new Float32Array(this.count);
    this.sizes = new Float32Array(this.count);

    for (let i = 0; i < this.count; i++) this.respawn(i, true);

    this.geometry = new THREE.BufferGeometry();
    this.geometry.setAttribute("position", new THREE.BufferAttribute(this.positions, 3));
    this.geometry.setAttribute("aLife", new THREE.BufferAttribute(this.lives, 1));
    this.geometry.setAttribute("aSize", new THREE.BufferAttribute(this.sizes, 1));
    this.geometry.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e6);

    this.material = new THREE.ShaderMaterial({
      uniforms: {
        uMap: { value: texture },
        uColor: { value: new THREE.Color(opts.color ?? 0x8a8f96) },
        uOpacity: { value: opts.opacity ?? 0.4 }
      },
      vertexShader: smokeVertexShader,
      fragmentShader: smokeFragmentShader,
      transparent: true,
      depthWrite: false
    });

    this.points = new THREE.Points(this.geometry, this.material);
    this.points.frustumCulled = false;
    this.points.userData.noPick = true;
    this.points.renderOrder = 5;
  }

  setOrigin(worldPos: THREE.Vector3): void {
    this.origin.copy(worldPos);
  }

  setWind(wind: THREE.Vector3): void {
    this.wind.copy(wind);
  }

  setColor(color: number, opacity?: number): void {
    (this.material.uniforms.uColor.value as THREE.Color).setHex(color);
    if (opacity !== undefined) this.material.uniforms.uOpacity.value = opacity;
  }

  private respawn(i: number, randomAge = false): void {
    const r = this.rng;
    this.positions[i * 3] = this.origin.x + r.range(-0.3, 0.3);
    this.positions[i * 3 + 1] = this.origin.y;
    this.positions[i * 3 + 2] = this.origin.z + r.range(-0.3, 0.3);
    this.velocities[i * 3] = r.range(-0.15, 0.15);
    this.velocities[i * 3 + 1] = this.riseSpeed * r.range(0.7, 1.3);
    this.velocities[i * 3 + 2] = r.range(-0.15, 0.15);
    this.lives[i] = randomAge ? r.next() : 0;
    this.sizes[i] = r.range(14, 26);
  }

  update(dt: number): void {
    this.time += dt;
    for (let i = 0; i < this.count; i++) {
      this.lives[i] += dt / this.lifespan;
      if (this.lives[i] >= 1) {
        this.respawn(i);
        continue;
      }
      const drag = 1 - 0.4 * dt;
      this.velocities[i * 3] = this.velocities[i * 3] * drag + this.wind.x * dt * 0.9;
      this.velocities[i * 3 + 1] *= drag;
      this.velocities[i * 3 + 2] = this.velocities[i * 3 + 2] * drag + this.wind.z * dt * 0.9;
      this.positions[i * 3] += this.velocities[i * 3] * dt;
      this.positions[i * 3 + 1] += this.velocities[i * 3 + 1] * dt;
      this.positions[i * 3 + 2] += this.velocities[i * 3 + 2] * dt;
      // Dispersão lateral com a idade.
      this.positions[i * 3] += Math.sin(this.time * 0.8 + i) * this.spread * dt * 0.4;
    }
    (this.geometry.getAttribute("position") as THREE.BufferAttribute).needsUpdate = true;
    (this.geometry.getAttribute("aLife") as THREE.BufferAttribute).needsUpdate = true;
  }

  dispose(): void {
    this.geometry.dispose();
    this.material.dispose();
  }
}