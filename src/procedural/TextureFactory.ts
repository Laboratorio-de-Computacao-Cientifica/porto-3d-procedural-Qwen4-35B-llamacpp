import * as THREE from "three";
import { SeededRandom } from "./SeededRandom";

/**
 * Fábrica de texturas procedurais via CanvasTexture (memorial.txt §20.2).
 * Todas as texturas são geradas localmente — nenhum asset externo.
 * As texturas são mantidas em cache e descartadas com `dispose()`,
 * permitindo regenerar o cenário com nova seed sem vazamento de GPU.
 */
export class TextureFactory {
  private cache = new Map<string, THREE.Texture>();
  private readonly rng: SeededRandom;
  private anisotropy = 4;

  constructor(seed: number) {
    this.rng = new SeededRandom(seed ^ 0x51ab3d);
  }

  setAnisotropy(value: number): void {
    this.anisotropy = Math.max(1, Math.min(8, value));
  }

  private canvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
    const c = document.createElement("canvas");
    c.width = w;
    c.height = h;
    const ctx = c.getContext("2d")!;
    return [c, ctx];
  }

  private finish(c: HTMLCanvasElement, repeatX = 1, repeatY = 1): THREE.Texture {
    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(repeatX, repeatY);
    tex.anisotropy = this.anisotropy;
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.needsUpdate = true;
    return tex;
  }

  private get(key: string, build: () => THREE.Texture): THREE.Texture {
    let tex = this.cache.get(key);
    if (!tex) {
      tex = build();
      this.cache.set(key, tex);
    }
    return tex;
  }

  /** Ruído granular desenhado pixel a pixel (barato e suficiente). */
  private grain(
    ctx: CanvasRenderingContext2D,
    w: number,
    h: number,
    amount: number,
    rng: SeededRandom
  ): void {
    const img = ctx.getImageData(0, 0, w, h);
    const d = img.data;
    for (let i = 0; i < d.length; i += 4) {
      const n = (rng.next() - 0.5) * amount;
      d[i] = Math.max(0, Math.min(255, d[i] + n));
      d[i + 1] = Math.max(0, Math.min(255, d[i + 1] + n));
      d[i + 2] = Math.max(0, Math.min(255, d[i + 2] + n));
    }
    ctx.putImageData(img, 0, 0);
  }

  /** Concreto com variações de tonalidade, manchas e juntas (§8.2). */
  concrete(): THREE.Texture {
    return this.get("concrete", () => {
      const [c, ctx] = this.canvas(512, 512);
      ctx.fillStyle = "#8f9497";
      ctx.fillRect(0, 0, 512, 512);
      // Manchas discretas.
      for (let i = 0; i < 26; i++) {
        const x = this.rng.next() * 512;
        const y = this.rng.next() * 512;
        const r = 20 + this.rng.next() * 70;
        const g = ctx.createRadialGradient(x, y, 0, x, y, r);
        const dark = this.rng.chance(0.5);
        g.addColorStop(0, dark ? "rgba(70,74,77,0.16)" : "rgba(180,184,186,0.12)");
        g.addColorStop(1, "rgba(0,0,0,0)");
        ctx.fillStyle = g;
        ctx.fillRect(x - r, y - r, r * 2, r * 2);
      }
      // Juntas de dilatação.
      ctx.strokeStyle = "rgba(55,58,60,0.55)";
      ctx.lineWidth = 3;
      for (const p of [0, 256, 512]) {
        ctx.beginPath();
        ctx.moveTo(p, 0);
        ctx.lineTo(p, 512);
        ctx.moveTo(0, p);
        ctx.lineTo(512, p);
        ctx.stroke();
      }
      this.grain(ctx, 512, 512, 26, this.rng);
      return this.finish(c, 8, 8);
    });
  }

  /** Asfalto escuro com marcas de pneus (§8.2). */
  asphalt(): THREE.Texture {
    return this.get("asphalt", () => {
      const [c, ctx] = this.canvas(512, 512);
      ctx.fillStyle = "#33363a";
      ctx.fillRect(0, 0, 512, 512);
      for (let i = 0; i < 14; i++) {
        ctx.strokeStyle = `rgba(20,22,24,${0.12 + this.rng.next() * 0.16})`;
        ctx.lineWidth = 8 + this.rng.next() * 14;
        ctx.beginPath();
        const y0 = this.rng.next() * 512;
        ctx.moveTo(-20, y0);
        ctx.bezierCurveTo(170, y0 + this.rng.range(-60, 60), 340, y0 + this.rng.range(-60, 60), 532, y0 + this.rng.range(-40, 40));
        ctx.stroke();
      }
      this.grain(ctx, 512, 512, 30, this.rng);
      return this.finish(c, 6, 6);
    });
  }

  /** Chapa metálica rebitada (guindastes, estruturas). */
  metalPlate(): THREE.Texture {
    return this.get("metalPlate", () => {
      const [c, ctx] = this.canvas(256, 256);
      ctx.fillStyle = "#b9bec4";
      ctx.fillRect(0, 0, 256, 256);
      ctx.strokeStyle = "rgba(90,95,100,0.5)";
      ctx.lineWidth = 2;
      ctx.strokeRect(4, 4, 248, 248);
      ctx.fillStyle = "rgba(70,75,80,0.65)";
      for (let x = 16; x < 256; x += 32) {
        for (let y = 16; y < 256; y += 32) {
          ctx.beginPath();
          ctx.arc(x, y, 2.6, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      this.grain(ctx, 256, 256, 14, this.rng);
      return this.finish(c, 2, 2);
    });
  }

  /** Faixas de perigo amarelas/pretas (§6.1). */
  hazardStripes(): THREE.Texture {
    return this.get("hazard", () => {
      const [c, ctx] = this.canvas(128, 128);
      ctx.fillStyle = "#e8b535";
      ctx.fillRect(0, 0, 128, 128);
      ctx.strokeStyle = "#191a1c";
      ctx.lineWidth = 22;
      for (let i = -128; i < 256; i += 44) {
        ctx.beginPath();
        ctx.moveTo(i, -10);
        ctx.lineTo(i + 138, 138);
        ctx.stroke();
      }
      this.grain(ctx, 128, 128, 10, this.rng);
      return this.finish(c, 1, 1);
    });
  }

  /**
   * Atlas de faces do contêiner:
   *  - metade esquerda: painel lateral ondulado com código do armador;
   *  - metade direita: portas traseiras com barras de travamento.
   * Usado com UVs estáticas por face (a cor vem de instanceColor).
   */
  containerFaces(ownerCode: string): THREE.Texture {
    return this.get(`containerFaces:${ownerCode}`, () => {
      const [c, ctx] = this.canvas(1024, 512);
      const rng = this.rng;

      // --- Painel lateral (0..512): ondulação vertical + logo ---
      ctx.fillStyle = "#c9ccd0";
      ctx.fillRect(0, 0, 512, 512);
      for (let x = 0; x < 512; x += 26) {
        const g = ctx.createLinearGradient(x, 0, x + 26, 0);
        g.addColorStop(0, "rgba(255,255,255,0.16)");
        g.addColorStop(0.5, "rgba(0,0,0,0.0)");
        g.addColorStop(1, "rgba(0,0,0,0.22)");
        ctx.fillStyle = g;
        ctx.fillRect(x, 0, 26, 512);
      }
      // Moldura superior/inferior mais escura.
      ctx.fillStyle = "rgba(0,0,0,0.24)";
      ctx.fillRect(0, 0, 512, 26);
      ctx.fillRect(0, 486, 512, 26);
      // Código do armador (livery fictícia).
      ctx.fillStyle = "rgba(255,255,255,0.85)";
      ctx.font = "bold 64px 'Arial Black', Arial, sans-serif";
      ctx.textAlign = "center";
      ctx.fillText(ownerCode, 256, 290);
      ctx.font = "bold 30px Arial";
      ctx.fillStyle = "rgba(255,255,255,0.6)";
      ctx.fillText("PROCEDURAL LINES", 256, 340);
      // Desgaste: arranhões e manchas de ferrugem.
      for (let i = 0; i < 10; i++) {
        ctx.strokeStyle = `rgba(90,60,40,${0.08 + rng.next() * 0.12})`;
        ctx.lineWidth = 1 + rng.next() * 2;
        ctx.beginPath();
        const x0 = rng.next() * 512;
        const y0 = rng.next() * 512;
        ctx.moveTo(x0, y0);
        ctx.lineTo(x0 + rng.range(-40, 40), y0 + rng.range(30, 120));
        ctx.stroke();
      }

      // --- Portas (512..1024): duas folhas + 4 barras + dobradiças ---
      ctx.fillStyle = "#c2c5c9";
      ctx.fillRect(512, 0, 512, 512);
      ctx.fillStyle = "rgba(0,0,0,0.28)";
      ctx.fillRect(512, 0, 512, 26);
      ctx.fillRect(512, 486, 512, 26);
      ctx.fillRect(764, 0, 8, 512); // divisória central
      for (const bx of [590, 660, 870, 940]) {
        ctx.fillStyle = "rgba(60,62,66,0.9)";
        ctx.fillRect(bx, 18, 9, 476);
        ctx.fillStyle = "rgba(230,230,230,0.5)";
        ctx.fillRect(bx + 2, 18, 3, 476);
      }
      for (let i = 0; i < 6; i++) {
        ctx.fillStyle = "rgba(50,52,56,0.8)";
        ctx.fillRect(512 + 4, 40 + i * 80, 14, 26);
        ctx.fillRect(1024 - 18, 40 + i * 80, 14, 26);
      }
      this.grain(ctx, 1024, 512, 12, rng);
      const tex = this.finish(c, 1, 1);
      tex.wrapS = tex.wrapT = THREE.ClampToEdgeWrapping;
      return tex;
    });
  }

  /** Fachada de prédio com grades de janelas (emissivas à noite via material). */
  buildingFacade(cols: number, rows: number, baseColor: string): THREE.Texture {
    return this.get(`facade:${cols}x${rows}:${baseColor}`, () => {
      const [c, ctx] = this.canvas(512, 512);
      ctx.fillStyle = baseColor;
      ctx.fillRect(0, 0, 512, 512);
      const cw = 512 / cols;
      const ch = 512 / rows;
      const rng = this.rng;
      for (let r = 0; r < rows; r++) {
        for (let col = 0; col < cols; col++) {
          const x = col * cw + cw * 0.18;
          const y = r * ch + ch * 0.2;
          const w = cw * 0.64;
          const h = ch * 0.55;
          const lit = rng.chance(0.35);
          ctx.fillStyle = lit ? "#d8cfa8" : "#1d2a36";
          ctx.fillRect(x, y, w, h);
          ctx.strokeStyle = "rgba(0,0,0,0.5)";
          ctx.lineWidth = 2;
          ctx.strokeRect(x, y, w, h);
        }
      }
      this.grain(ctx, 512, 512, 10, rng);
      return this.finish(c, 1, 1);
    });
  }

  /** Telha metálica corrugada (armazém). */
  corrugatedRoof(): THREE.Texture {
    return this.get("corrugated", () => {
      const [c, ctx] = this.canvas(256, 256);
      ctx.fillStyle = "#7d8a92";
      ctx.fillRect(0, 0, 256, 256);
      for (let x = 0; x < 256; x += 16) {
        const g = ctx.createLinearGradient(x, 0, x + 16, 0);
        g.addColorStop(0, "rgba(255,255,255,0.2)");
        g.addColorStop(1, "rgba(0,0,0,0.25)");
        ctx.fillStyle = g;
        ctx.fillRect(x, 0, 16, 256);
      }
      this.grain(ctx, 256, 256, 12, this.rng);
      return this.finish(c, 6, 3);
    });
  }

  /** Sinalização de piso: faixa zebrada / setas / numeração (§8.3). */
  floorMarking(kind: "zebra" | "arrow" | "stop" | "speed30" | "terminal"): THREE.Texture {
    return this.get(`mark:${kind}`, () => {
      const [c, ctx] = this.canvas(256, 256);
      ctx.clearRect(0, 0, 256, 256);
      ctx.textAlign = "center";
      if (kind === "zebra") {
        ctx.fillStyle = "rgba(235,235,235,0.92)";
        for (let x = 8; x < 248; x += 42) ctx.fillRect(x, 16, 26, 224);
      } else if (kind === "arrow") {
        ctx.fillStyle = "rgba(240,240,240,0.9)";
        ctx.beginPath();
        ctx.moveTo(128, 30);
        ctx.lineTo(196, 118);
        ctx.lineTo(152, 118);
        ctx.lineTo(152, 226);
        ctx.lineTo(104, 226);
        ctx.lineTo(104, 118);
        ctx.lineTo(60, 118);
        ctx.closePath();
        ctx.fill();
      } else if (kind === "stop") {
        ctx.fillStyle = "rgba(232,181,53,0.95)";
        ctx.font = "bold 56px Arial";
        ctx.fillText("STOP", 128, 150);
        ctx.strokeStyle = "rgba(232,181,53,0.95)";
        ctx.lineWidth = 8;
        ctx.strokeRect(18, 84, 220, 92);
      } else if (kind === "speed30") {
        ctx.fillStyle = "rgba(240,240,240,0.95)";
        ctx.beginPath();
        ctx.arc(128, 128, 100, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = "#c0392b";
        ctx.lineWidth = 18;
        ctx.beginPath();
        ctx.arc(128, 128, 92, 0, Math.PI * 2);
        ctx.stroke();
        ctx.fillStyle = "#16181a";
        ctx.font = "bold 110px Arial";
        ctx.fillText("30", 128, 168);
      } else {
        ctx.fillStyle = "rgba(53,196,232,0.9)";
        ctx.font = "bold 44px Arial";
        ctx.fillText("TERMINAL", 128, 110);
        ctx.fillText("PRT-2026", 128, 170);
      }
      const tex = this.finish(c, 1, 1);
      tex.wrapS = tex.wrapT = THREE.ClampToEdgeWrapping;
      return tex;
    });
  }

  /** Nome do navio pintado no casco (§5.1). */
  shipName(name: string): THREE.Texture {
    return this.get(`shipName:${name}`, () => {
      const [c, ctx] = this.canvas(1024, 128);
      ctx.clearRect(0, 0, 1024, 128);
      ctx.fillStyle = "rgba(240,244,248,0.95)";
      ctx.font = "bold 84px Arial";
      ctx.textAlign = "center";
      ctx.fillText(name, 512, 92);
      const tex = this.finish(c, 1, 1);
      tex.wrapS = tex.wrapT = THREE.ClampToEdgeWrapping;
      return tex;
    });
  }

  /** Placa de calado estilizada (§5.1). */
  draftMarks(): THREE.Texture {
    return this.get("draft", () => {
      const [c, ctx] = this.canvas(128, 512);
      ctx.clearRect(0, 0, 128, 512);
      ctx.fillStyle = "rgba(240,244,248,0.9)";
      ctx.font = "bold 30px Arial";
      ctx.textAlign = "left";
      for (let i = 0; i < 8; i++) {
        const y = 40 + i * 60;
        ctx.fillRect(10, y - 22, 44, 4);
        ctx.fillText(`${(8 - i) * 2}`, 62, y);
      }
      const tex = this.finish(c, 1, 1);
      tex.wrapS = tex.wrapT = THREE.ClampToEdgeWrapping;
      return tex;
    });
  }

  /** Sprite radial suave para fumaça/nuvem (partículas). */
  softParticle(tint: string): THREE.Texture {
    return this.get(`particle:${tint}`, () => {
      const [c, ctx] = this.canvas(128, 128);
      const g = ctx.createRadialGradient(64, 64, 4, 64, 64, 62);
      g.addColorStop(0, tint);
      g.addColorStop(0.55, tint.replace(/[\d.]+\)$/, "0.35)"));
      g.addColorStop(1, "rgba(0,0,0,0)");
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, 128, 128);
      const tex = new THREE.CanvasTexture(c);
      tex.colorSpace = THREE.SRGBColorSpace;
      return tex;
    });
  }

  /** Nuvem estilizada (billboard de baixo custo, §13.5). */
  cloud(): THREE.Texture {
    return this.get("cloud", () => {
      const [c, ctx] = this.canvas(256, 128);
      const rng = this.rng;
      ctx.clearRect(0, 0, 256, 128);
      for (let i = 0; i < 16; i++) {
        const x = 40 + rng.next() * 176;
        const y = 48 + rng.next() * 44;
        const r = 18 + rng.next() * 34;
        const g = ctx.createRadialGradient(x, y, 0, x, y, r);
        g.addColorStop(0, "rgba(255,255,255,0.55)");
        g.addColorStop(1, "rgba(255,255,255,0)");
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(x, y, r, 0, Math.PI * 2);
        ctx.fill();
      }
      const tex = new THREE.CanvasTexture(c);
      tex.colorSpace = THREE.SRGBColorSpace;
      return tex;
    });
  }

  /** Placa industrial genérica com texto (§8.3). */
  sign(text: string, bg = "#12324a", fg = "#e8f2fa"): THREE.Texture {
    return this.get(`sign:${text}:${bg}`, () => {
      const [c, ctx] = this.canvas(512, 128);
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, 512, 128);
      ctx.strokeStyle = fg;
      ctx.lineWidth = 6;
      ctx.strokeRect(6, 6, 500, 116);
      ctx.fillStyle = fg;
      ctx.font = "bold 52px Arial";
      ctx.textAlign = "center";
      ctx.fillText(text, 256, 84);
      const tex = this.finish(c, 1, 1);
      tex.wrapS = tex.wrapT = THREE.ClampToEdgeWrapping;
      return tex;
    });
  }

  /** Descarta todas as texturas (usado na regeneração do cenário). */
  dispose(): void {
    for (const tex of this.cache.values()) tex.dispose();
    this.cache.clear();
  }
}