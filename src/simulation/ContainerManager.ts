import type { ContainerData, ContainerType } from "../types";
import { SeededRandom } from "../procedural/SeededRandom";
import { containerPalette } from "../config/sceneConfig";

/**
 * Gerência pura de dados e ocupação de contêineres (memorial.txt §7.4).
 * Sem dependência de Three.js — testável em NODE.
 *
 * Modelo de slots: `local:linha:coluna:nivel`. A ocupação impede
 * sobreposição indevida (§7.4): um slot só é liberado quando o contêiner
 * acima dele também saiu.
 */
export class ContainerManager {
  readonly containers = new Map<string, ContainerData>();

  /** ship[row][col] = pilha de ids (topo = último). */
  private shipStacks: string[][][] = [];
  /** yard[row][col] = pilha de ids. */
  private yardStacks: string[][][] = [];
  /** staging[col] = pilha de ids (área de transferência guindaste↔caminhão). */
  private stagingStacks: string[][] = [];

  movedCount = 0;
  cycleCount = 0;

  constructor(
    private shipRows: number,
    private shipCols: number,
    private shipLevels: number,
    private yardRows: number,
    private yardCols: number,
    private yardMaxStack: number,
    /** Colunas da área de staging (transferência guindaste↔caminhão). */
    private stagingCols = 6,
    private stagingLevels = 2
  ) {}

  /** Popula navio e pátio com seed determinística (§3.2). */
  populate(seed: number, targetCount: number, fillRatio = 0.72): void {
    const rng = new SeededRandom(seed ^ 0x7f4a2b);
    this.containers.clear();
    this.shipStacks = [];
    this.yardStacks = [];
    this.movedCount = 0;
    this.cycleCount = 0;

    for (let r = 0; r < this.shipRows; r++) {
      this.shipStacks[r] = [];
      for (let c = 0; c < this.shipCols; c++) this.shipStacks[r][c] = [];
    }
    for (let r = 0; r < this.yardRows; r++) {
      this.yardStacks[r] = [];
      for (let c = 0; c < this.yardCols; c++) this.yardStacks[r][c] = [];
    }
    for (let c = 0; c < this.stagingCols; c++) this.stagingStacks[c] = [];

    let serial = 100000;
    const typePool: ContainerType[] = [
      "20ft", "20ft", "20ft",
      "40ft", "40ft", "40ft", "40ft",
      "high-cube", "high-cube",
      "reefer"
    ];

    const makeContainer = (loc: "ship" | "yard"): ContainerData => {
      const type = rng.pick(typePool);
      const data: ContainerData = {
        id: `PRTU ${serial++}`,
        type,
        color: rng.pick(containerPalette),
        location: loc,
        position: { x: 0, y: 0, z: 0 },
        status: "stored"
      };
      this.containers.set(data.id, data);
      return data;
    };

    // Navio: preenche baías com altura variada (1..shipLevels).
    for (let r = 0; r < this.shipRows; r++) {
      for (let c = 0; c < this.shipCols; c++) {
        if (!rng.chance(fillRatio)) continue;
        const levels = rng.int(1, this.shipLevels);
        for (let l = 0; l < levels; l++) {
          const data = makeContainer("ship");
          this.shipStacks[r][c].push(data.id);
        }
      }
    }

    // Pátio: pilhas de 1 a maxStackHeight até atingir targetCount.
    let placed = 0;
    outer: for (let r = 0; r < this.yardRows; r++) {
      for (let c = 0; c < this.yardCols; c++) {
        if (placed >= targetCount) break outer;
        if (!rng.chance(0.85)) continue;
        const levels = rng.int(1, this.yardMaxStack);
        for (let l = 0; l < levels && placed < targetCount; l++) {
          const data = makeContainer("yard");
          this.yardStacks[r][c].push(data.id);
          placed++;
        }
      }
    }
  }

  get(id: string): ContainerData | undefined {
    return this.containers.get(id);
  }

  // ---------- Área de staging (guindaste ↔ caminhões) ----------

  stagingCapacity(): number {
    return this.stagingCols * this.stagingLevels;
  }

  stagingCount(): number {
    let n = 0;
    for (const stack of this.stagingStacks) n += stack.length;
    return n;
  }

  stagingIsFull(): boolean {
    return this.stagingCount() >= this.stagingCapacity();
  }

  /** Contêiner do topo de uma coluna de staging. */
  findStagingPick(): { id: string; col: number; level: number } | null {
    for (let c = 0; c < this.stagingCols; c++) {
      const stack = this.stagingStacks[c];
      if (stack.length > 0) {
        return { id: stack[stack.length - 1], col: c, level: stack.length - 1 };
      }
    }
    return null;
  }

  /** Remove do staging (caminhão buscou ou guindaste içou). */
  removeFromStaging(id: string): boolean {
    const data = this.containers.get(id);
    if (!data) return false;
    for (let c = 0; c < this.stagingCols; c++) {
      const stack = this.stagingStacks[c];
      const idx = stack.indexOf(id);
      if (idx >= 0) {
        stack.splice(idx, 1);
        return true;
      }
    }
    return false;
  }

  /** Deposita no staging; devolve a posição ocupada ou null se cheio. */
  placeInStaging(id: string): { col: number; level: number } | null {
    const data = this.containers.get(id);
    if (!data) return null;
    for (let c = 0; c < this.stagingCols; c++) {
      const stack = this.stagingStacks[c];
      if (stack.length < this.stagingLevels) {
        stack.push(id);
        data.location = "yard"; // staging é tratado como zona do pátio
        data.status = "stored";
        this.movedCount++;
        return { col: c, level: stack.length - 1 };
      }
    }
    return null;
  }

  countByLocation(): { ship: number; yard: number; crane: number; truck: number } {
    let ship = 0, yard = 0, crane = 0, truck = 0;
    for (const c of this.containers.values()) {
      if (c.location === "ship") ship++;
      else if (c.location === "yard") yard++;
      else if (c.location === "crane") crane++;
      else truck++;
    }
    return { ship, yard, crane, truck };
  }

  /**
   * Contêiner mais alto (topo) de uma coluna do navio que possa ser içado.
   * Retorna { id, row, col, level } ou null se não há contêineres.
   */
  findShipPick(): { id: string; row: number; col: number; level: number } | null {
    for (let r = 0; r < this.shipRows; r++) {
      for (let c = 0; c < this.shipCols; c++) {
        const stack = this.shipStacks[r][c];
        if (stack.length > 0) {
          return { id: stack[stack.length - 1], row: r, col: c, level: stack.length - 1 };
        }
      }
    }
    return null;
  }

  /**
   * Slot vazio no navio para depósito (coluna com menor pilha que ainda
   * tenha espaço). Usado no ciclo de embarque (staging → navio).
   */
  findShipDropSlot(): { row: number; col: number; level: number } | null {
    let best: { row: number; col: number; level: number } | null = null;
    for (let r = 0; r < this.shipRows; r++) {
      for (let c = 0; c < this.shipCols; c++) {
        const stack = this.shipStacks[r][c];
        if (stack.length < this.shipLevels) {
          if (!best || stack.length < best.level) {
            best = { row: r, col: c, level: stack.length };
          }
        }
      }
    }
    return best;
  }

  /** Slot vazio no staging para depósito (guindaste → staging). */
  findStagingDrop(): { col: number; level: number } | null {
    for (let c = 0; c < this.stagingCols; c++) {
      const stack = this.stagingStacks[c];
      if (stack.length < this.stagingLevels) {
        return { col: c, level: stack.length };
      }
    }
    return null;
  }

  /** Contêiner do topo de uma coluna do pátio (para ciclo inverso). */
  findYardPick(): { id: string; row: number; col: number; level: number } | null {
    for (let r = 0; r < this.yardRows; r++) {
      for (let c = 0; c < this.yardCols; c++) {
        const stack = this.yardStacks[r][c];
        if (stack.length > 0) {
          return { id: stack[stack.length - 1], row: r, col: c, level: stack.length - 1 };
        }
      }
    }
    return null;
  }

  /** Remove um contêiner do navio (chamado no acoplamento do guindaste). */
  removeFromShip(id: string): void {
    const data = this.containers.get(id);
    if (!data) return;
    for (let r = 0; r < this.shipRows; r++) {
      for (let c = 0; c < this.shipCols; c++) {
        const stack = this.shipStacks[r][c];
        const idx = stack.indexOf(id);
        if (idx >= 0) {
          stack.splice(idx, 1);
          data.location = "crane";
          data.status = "moving";
          return;
        }
      }
    }
  }

  removeFromYard(id: string): void {
    const data = this.containers.get(id);
    if (!data) return;
    for (let r = 0; r < this.yardRows; r++) {
      for (let c = 0; c < this.yardCols; c++) {
        const stack = this.yardStacks[r][c];
        const idx = stack.indexOf(id);
        if (idx >= 0) {
          stack.splice(idx, 1);
          data.location = "crane";
          data.status = "moving";
          return;
        }
      }
    }
  }

  /**
   * Deposita um contêiner no pátio. Escolhe a primeira coluna com espaço
   * (respeitando maxStackHeight) e registra a posição de destino.
   */
  placeInYard(id: string): { row: number; col: number; level: number } | null {
    const data = this.containers.get(id);
    if (!data) return null;
    for (let r = 0; r < this.yardRows; r++) {
      for (let c = 0; c < this.yardCols; c++) {
        const stack = this.yardStacks[r][c];
        if (stack.length < this.yardMaxStack) {
          stack.push(id);
          data.location = "yard";
          data.status = "stored";
          this.movedCount++;
          return { row: r, col: c, level: stack.length - 1 };
        }
      }
    }
    // Pátio cheio: devolve ao navio para a simulação continuar.
    return null;
  }

  /**
   * Percorre todas as colocações ativas (ship/yard/staging).
   * O ContainerField usa isto para posicionar as instâncias no mundo.
   */
  forEachPlacement(
    cb: (id: string, loc: "ship" | "yard" | "staging", a: number, b: number, level: number) => void
  ): void {
    for (let r = 0; r < this.shipRows; r++) {
      for (let c = 0; c < this.shipCols; c++) {
        this.shipStacks[r][c].forEach((id, l) => cb(id, "ship", r, c, l));
      }
    }
    for (let r = 0; r < this.yardRows; r++) {
      for (let c = 0; c < this.yardCols; c++) {
        this.yardStacks[r][c].forEach((id, l) => cb(id, "yard", r, c, l));
      }
    }
    for (let c = 0; c < this.stagingCols; c++) {
      this.stagingStacks[c].forEach((id, l) => cb(id, "staging", c, 0, l));
    }
  }

  placeOnShip(id: string, row: number, col: number): boolean {
    const data = this.containers.get(id);
    if (!data) return false;
    const stack = this.shipStacks[row][col];
    if (stack.length >= this.shipLevels) return false;
    stack.push(id);
    data.location = "ship";
    data.status = "stored";
    this.movedCount++;
    return true;
  }

}