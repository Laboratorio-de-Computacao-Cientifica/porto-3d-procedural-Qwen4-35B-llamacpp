import * as THREE from "three";
import type { SkyState } from "../simulation/DayNightCycle";
import { TextureFactory } from "../procedural/TextureFactory";
import { SeededRandom } from "../procedural/SeededRandom";

/**
 * Céu procedural (§12): domo com gradiente horário, disco solar,
 * estrelas noturnas e nuvens billboards de baixo custo (§13.5).
 */
export class Sky {
  readonly group = new THREE.Group();

  private skyMat: THREE.ShaderMaterial;
  private skyMesh: THREE.Mesh;
  private stars: THREE.Points;
  private starMat: THREE.PointsMaterial;
  private clouds: THREE.Sprite[] = [];
  private cloudMat: THREE.SpriteMaterial;
  private sunSprite: THREE.Sprite;
  private sunMat: THREE.SpriteMaterial;
  private cloudDrift = 0;

  constructor(textures: TextureFactory, seed: number) {
    this.group.userData.noPick = true;

    // --- Domo de gradiente ---
    const skyGeo = new THREE.SphereGeometry(1800, 32, 20);
    this.skyMat = new THREE.ShaderMaterial({
      uniforms: {
        uTop: { value: new THREE.Color(0x2e6bb2) },
        uHorizon: { value: new THREE.Color(0x9fc4dd) },
        uSunDir: { value: new THREE.Vector3(0.4, 0.8, 0.3) },
        uSunColor: { value: new THREE.Color(0xfff2d8) },
        uSunGlow: { value: 1 }
      },
      vertexShader: /* glsl */ `
        varying vec3 vDir;
        void main() {
          vDir = normalize(position);
          vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
          gl_Position = projectionMatrix * mvPosition;
        }
      `,
      fragmentShader: /* glsl */ `
        uniform vec3 uTop;
        uniform vec3 uHorizon;
        uniform vec3 uSunDir;
        uniform vec3 uSunColor;
        uniform float uSunGlow;
        varying vec3 vDir;
        void main() {
          float h = clamp(vDir.y, -1.0, 1.0);
          vec3 col = mix(uHorizon, uTop, pow(clamp(h, 0.0, 1.0), 0.55));
          // Abaixo do horizonte escurece (encontro com o mar).
          col = mix(col, uHorizon * 0.35, clamp(-h * 3.0, 0.0, 1.0));
          // Brilho ao redor do sol (halo compacto + glow suave).
          float sunDot = max(dot(normalize(vDir), normalize(uSunDir)), 0.0);
          col += uSunColor * pow(sunDot, 40.0) * 0.5 * uSunGlow;
          col += uSunColor * pow(sunDot, 6.0) * 0.07 * uSunGlow;
          gl_FragColor = vec4(col, 1.0);
        }
      `,
      side: THREE.BackSide,
      depthWrite: false,
      fog: false
    });
    this.skyMesh = new THREE.Mesh(skyGeo, this.skyMat);
    this.skyMesh.renderOrder = -100;
    this.group.add(this.skyMesh);

    // --- Estrelas (visíveis só à noite) ---
    const rng = new SeededRandom(seed ^ 0x5ee57);
    const starCount = 900;
    const pos = new Float32Array(starCount * 3);
    for (let i = 0; i < starCount; i++) {
      // Distribuição hemisférica superior.
      const theta = rng.next() * Math.PI * 2;
      const phi = Math.acos(rng.range(0.05, 1));
      const r = 1700;
      pos[i * 3] = r * Math.sin(phi) * Math.cos(theta);
      pos[i * 3 + 1] = r * Math.cos(phi);
      pos[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta);
    }
    const starGeo = new THREE.BufferGeometry();
    starGeo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    this.starMat = new THREE.PointsMaterial({
      color: 0xd8e4f0,
      size: 3.2,
      sizeAttenuation: false,
      transparent: true,
      opacity: 0,
      depthWrite: false,
      fog: false
    });
    this.stars = new THREE.Points(starGeo, this.starMat);
    this.stars.renderOrder = -99;
    this.group.add(this.stars);

    // --- Disco do sol (sprite) ---
    this.sunMat = new THREE.SpriteMaterial({
      map: textures.softParticle("rgba(255,244,214,1)"),
      color: 0xfff4d8,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      fog: false
    });
    this.sunSprite = new THREE.Sprite(this.sunMat);
    this.sunSprite.scale.setScalar(85);
    this.group.add(this.sunSprite);

    // --- Nuvens billboards ---
    this.cloudMat = new THREE.SpriteMaterial({
      map: textures.cloud(),
      transparent: true,
      opacity: 0.5,
      depthWrite: false,
      fog: false
    });
    for (let i = 0; i < 14; i++) {
      const sprite = new THREE.Sprite(this.cloudMat);
      const angle = rng.next() * Math.PI * 2;
      const radius = rng.range(500, 1400);
      sprite.position.set(
        Math.cos(angle) * radius,
        rng.range(220, 480),
        Math.sin(angle) * radius
      );
      const s = rng.range(180, 420);
      sprite.scale.set(s, s * 0.42, 1);
      sprite.userData.driftSpeed = rng.range(0.6, 1.8);
      this.clouds.push(sprite);
      this.group.add(sprite);
    }
  }

  /** Aplica o estado do céu calculado pelo ciclo dia/noite. */
  applySkyState(state: SkyState, nightFactor: number): void {
    const u = this.skyMat.uniforms;
    (u.uTop.value as THREE.Color).setRGB(...state.skyTop);
    (u.uHorizon.value as THREE.Color).setRGB(...state.skyHorizon);
    u.uSunDir.value.set(...state.sunDirection);
    (u.uSunColor.value as THREE.Color).setRGB(...state.sunColor);
    u.uSunGlow.value = Math.max(0, state.sunHeight) * 1.4 + (state.goldenHour ? 0.5 : 0);

    // Sol visível apenas acima do horizonte.
    const visible = state.sunHeight > -0.06;
    this.sunSprite.visible = visible;
    if (visible) {
      this.sunSprite.position.set(
        state.sunDirection[0] * 1650,
        state.sunDirection[1] * 1650,
        state.sunDirection[2] * 1650
      );
      this.sunMat.color.setRGB(...state.sunColor);
      this.sunMat.opacity = THREE.MathUtils.clamp((state.sunHeight + 0.06) * 6, 0, 1);
    }

    // Estrelas surgem gradualmente à noite.
    this.starMat.opacity = THREE.MathUtils.clamp(nightFactor * 1.1 - 0.05, 0, 0.95);
    this.stars.visible = this.starMat.opacity > 0.01;

    // Nuvens mais escuras à noite.
    const cloudBrightness = 0.25 + Math.max(0, state.sunHeight) * 0.75;
    this.cloudMat.color.setScalar(cloudBrightness);
    this.cloudMat.opacity = 0.32 + Math.max(0, state.sunHeight) * 0.28;
  }

  update(dt: number, windSpeed: number): void {
    // Nuvens em deriva lenta (§13.5).
    this.cloudDrift += dt * (0.4 + windSpeed * 2.2);
    for (const cloud of this.clouds) {
      cloud.position.x += dt * (cloud.userData.driftSpeed as number) * (0.4 + windSpeed * 2);
      if (cloud.position.x > 1600) cloud.position.x = -1600;
    }
    // Estrelas giram muito devagar (imersão noturna).
    this.stars.rotation.y += dt * 0.004;
  }

  dispose(): void {
    this.skyMesh.geometry.dispose();
    this.skyMat.dispose();
    this.stars.geometry.dispose();
    this.starMat.dispose();
    this.sunMat.dispose();
    this.cloudMat.dispose();
  }
}