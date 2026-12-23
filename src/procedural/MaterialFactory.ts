import * as THREE from "three";
import { TextureFactory } from "./TextureFactory";

/**
 * Fábrica de materiais reutilizáveis (memorial.txt §20.1).
 * Materiais são criados uma vez e compartilhados entre todas as entidades
 * da geração atual; `dispose()` libera tudo na regeneração do cenário.
 */
export class MaterialFactory {
  private cache = new Map<string, THREE.Material>();
  private clonedTextures: THREE.Texture[] = [];
  readonly textures: TextureFactory;

  constructor(textures: TextureFactory) {
    this.textures = textures;
  }

  private get(key: string, build: () => THREE.Material): THREE.Material {
    let mat = this.cache.get(key);
    if (!mat) {
      mat = build();
      this.cache.set(key, mat);
    }
    return mat;
  }

  /** Aço pintado — cor arbitrária (guindaste, estruturas, corrimões). */
  paintedSteel(color: number, metalness = 0.55, roughness = 0.42): THREE.MeshStandardMaterial {
    return this.get(`steel:${color}:${metalness}:${roughness}`, () =>
      new THREE.MeshStandardMaterial({ color, metalness, roughness })
    ) as THREE.MeshStandardMaterial;
  }

  /** Aço galvanizado (escadas, catracas, tubulações). */
  galvanized(): THREE.MeshStandardMaterial {
    return this.get("galvanized", () =>
      new THREE.MeshStandardMaterial({
        color: 0x9aa3ab,
        metalness: 0.8,
        roughness: 0.35
      })
    ) as THREE.MeshStandardMaterial;
  }

  /** Metal oxidado / ferruginho. */
  rusted(): THREE.MeshStandardMaterial {
    return this.get("rusted", () =>
      new THREE.MeshStandardMaterial({
        color: 0x6e4630,
        metalness: 0.35,
        roughness: 0.85
      })
    ) as THREE.MeshStandardMaterial;
  }

  /** Concreto texturizado (cais, bases, torres). */
  concrete(repeatX = 8, repeatY = 8): THREE.MeshStandardMaterial {
    return this.get(`concrete:${repeatX}x${repeatY}`, () => {
      const tex = this.textures.concrete().clone();
      tex.needsUpdate = true;
      tex.repeat.set(repeatX, repeatY);
      this.clonedTextures.push(tex);
      return new THREE.MeshStandardMaterial({
        map: tex,
        color: 0xb8bcbe,
        metalness: 0.05,
        roughness: 0.92
      });
    }) as THREE.MeshStandardMaterial;
  }

  /** Asfalto das vias internas. */
  asphalt(): THREE.MeshStandardMaterial {
    return this.get("asphalt", () =>
      new THREE.MeshStandardMaterial({
        map: this.textures.asphalt(),
        color: 0x9a9da1,
        metalness: 0.05,
        roughness: 0.95
      })
    ) as THREE.MeshStandardMaterial;
  }

  /** Borracha (defensas, pneus, amortecedores). */
  rubber(): THREE.MeshStandardMaterial {
    return this.get("rubber", () =>
      new THREE.MeshStandardMaterial({ color: 0x1c1d1f, metalness: 0.0, roughness: 0.95 })
    ) as THREE.MeshStandardMaterial;
  }

  /** Vidro (janelas, cabines). À noite ganha emissão via Lighting. */
  glass(): THREE.MeshStandardMaterial {
    return this.get("glass", () =>
      new THREE.MeshStandardMaterial({
        color: 0x2a4356,
        metalness: 0.9,
        roughness: 0.12,
        transparent: true,
        opacity: 0.72,
        envMapIntensity: 1.4
      })
    ) as THREE.MeshStandardMaterial;
  }

  /** Madeira (paletes, caixotes). */
  wood(): THREE.MeshStandardMaterial {
    return this.get("wood", () =>
      new THREE.MeshStandardMaterial({ color: 0x8a6a48, metalness: 0.0, roughness: 0.85 })
    ) as THREE.MeshStandardMaterial;
  }

  /** Plástico (cones, caixas, detalhes coloridos). */
  plastic(color: number): THREE.MeshStandardMaterial {
    return this.get(`plastic:${color}`, () =>
      new THREE.MeshStandardMaterial({ color, metalness: 0.05, roughness: 0.6 })
    ) as THREE.MeshStandardMaterial;
  }

  /** Superfície emissiva (luminárias, faróis, luzes de navegação). */
  emissive(color: number, intensity = 2): THREE.MeshStandardMaterial {
    return this.get(`emissive:${color}:${intensity}`, () =>
      new THREE.MeshStandardMaterial({
        color: 0x111111,
        emissive: color,
        emissiveIntensity: intensity,
        metalness: 0.2,
        roughness: 0.4
      })
    ) as THREE.MeshStandardMaterial;
  }

  /** Material de sinalização de piso (decal transparente). */
  floorMarking(kind: "zebra" | "arrow" | "stop" | "speed30" | "terminal"): THREE.MeshStandardMaterial {
    return this.get(`floor:${kind}`, () =>
      new THREE.MeshStandardMaterial({
        map: this.textures.floorMarking(kind),
        transparent: true,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -2,
        metalness: 0,
        roughness: 0.8
      })
    ) as THREE.MeshStandardMaterial;
  }

  /** Chapa metálica rebitada (corpo do guindaste, casas de máquinas). */
  metalPlate(): THREE.MeshStandardMaterial {
    return this.get("metalPlate", () =>
      new THREE.MeshStandardMaterial({
        map: this.textures.metalPlate(),
        color: 0xaeb4ba,
        metalness: 0.6,
        roughness: 0.45
      })
    ) as THREE.MeshStandardMaterial;
  }

  /** Faixas de perigo amarelas/pretas. */
  hazard(): THREE.MeshStandardMaterial {
    return this.get("hazard", () =>
      new THREE.MeshStandardMaterial({
        map: this.textures.hazardStripes(),
        metalness: 0.3,
        roughness: 0.6
      })
    ) as THREE.MeshStandardMaterial;
  }

  /** Telhado corrugado do armazém. */
  corrugatedRoof(): THREE.MeshStandardMaterial {
    return this.get("corrugatedRoof", () =>
      new THREE.MeshStandardMaterial({
        map: this.textures.corrugatedRoof(),
        color: 0x8d99a2,
        metalness: 0.55,
        roughness: 0.5
      })
    ) as THREE.MeshStandardMaterial;
  }

  /** Fachada de edificação com janelas. */
  facade(cols: number, rows: number, baseColor: string): THREE.MeshStandardMaterial {
    return this.get(`facade:${cols}x${rows}:${baseColor}`, () =>
      new THREE.MeshStandardMaterial({
        map: this.textures.buildingFacade(cols, rows, baseColor),
        metalness: 0.1,
        roughness: 0.8
      })
    ) as THREE.MeshStandardMaterial;
  }

  /** Material dos contêineres: atlases de faces + cor por instância. */
  container(ownerCode: string): THREE.MeshStandardMaterial {
    return this.get(`container:${ownerCode}`, () =>
      new THREE.MeshStandardMaterial({
        map: this.textures.containerFaces(ownerCode),
        metalness: 0.5,
        roughness: 0.55,
        vertexColors: true
      })
    ) as THREE.MeshStandardMaterial;
  }

  /** Aço liso com vertex color (grupo 1 da geometria do contêiner). */
  containerParts(): THREE.MeshStandardMaterial {
    return this.get("containerParts", () =>
      new THREE.MeshStandardMaterial({
        color: 0xffffff,
        metalness: 0.62,
        roughness: 0.48,
        vertexColors: true
      })
    ) as THREE.MeshStandardMaterial;
  }

  /** Placa com texto (identificação do terminal, avisos). */
  sign(text: string, bg?: string, fg?: string): THREE.MeshStandardMaterial {
    return this.get(`signMat:${text}:${bg}:${fg}`, () =>
      new THREE.MeshStandardMaterial({
        map: this.textures.sign(text, bg, fg),
        metalness: 0.2,
        roughness: 0.6
      })
    ) as THREE.MeshStandardMaterial;
  }

  dispose(): void {
    for (const mat of this.cache.values()) mat.dispose();
    this.cache.clear();
    // Descarta apenas as clones locais; as texturas canônicas pertencem
    // à TextureFactory, que é descartada separadamente.
    for (const tex of this.clonedTextures) tex.dispose();
    this.clonedTextures = [];
  }
}