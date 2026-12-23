/* eslint-disable no-console */
import { chromium, type Browser, type Page } from "playwright";
import { createServer, type Server } from "node:http";
import { readFile, stat, mkdir, readdir, rename, rm } from "node:fs/promises";
import { existsSync } from "node:fs";
import { extname, join, resolve } from "node:path";
import { execSync } from "node:child_process";

/**
 * Captura automatizada de screenshots reais (memorial.txt §25.2 e §26).
 *
 * - Constrói o app (se necessário) e serve o `dist/` num servidor local.
 * - Usa a API de depuração `window.__porto` para estados determinísticos
 *   (seed, câmera, horário, clima, perfil, estado da simulação/guindaste).
 * - Aguarda inicialização do renderer, construção da cena e estabilização
 *   da renderização antes de cada captura.
 * - Gera os PNGs em `public/screenshots/` e, se possível, um WebM curto
 *   da operação do guindaste.
 *
 * Uso:  npm run screenshots
 */

const ROOT = resolve(import.meta.dirname, "..");
const DIST = join(ROOT, "dist");
const OUT = join(ROOT, "public", "screenshots");
const PORT = 4179;
const SEED = 2026;
const QUALITY = "high";

const MIME: Record<string, string> = {
  ".html": "text/html",
  ".js": "text/javascript",
  ".css": "text/css",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".json": "application/json",
  ".ico": "image/x-icon",
  ".woff2": "font/woff2"
};

interface Shot {
  file: string;
  caption: string;
  setup: (page: Page) => Promise<void>;
}

function log(msg: string): void {
  console.log(`[screenshots] ${msg}`);
}

async function ensureBuild(): Promise<void> {
  if (!existsSync(join(DIST, "index.html"))) {
    log("dist/ ausente — executando build de produção…");
    execSync("npm run build", { cwd: ROOT, stdio: "inherit" });
  }
}

async function startServer(): Promise<Server> {
  const server = createServer(async (req, res) => {
    try {
      let urlPath = decodeURIComponent((req.url ?? "/").split("?")[0]);
      if (urlPath === "/") urlPath = "/index.html";
      const filePath = join(DIST, urlPath);
      // Protege contra path traversal.
      if (!filePath.startsWith(DIST)) {
        res.writeHead(403).end();
        return;
      }
      const data = await readFile(filePath);
      res.writeHead(200, { "Content-Type": MIME[extname(filePath)] ?? "application/octet-stream" });
      res.end(data);
    } catch {
      res.writeHead(404).end("Not found");
    }
  });
  await new Promise<void>((r) => server.listen(PORT, "127.0.0.1", r));
  return server;
}

async function waitReady(page: Page): Promise<void> {
  await page.waitForFunction(() => Boolean(window.__porto), null, { timeout: 60_000 });
  await page.evaluate(() => window.__porto!.ready);
  await page.evaluate(() => window.__porto!.waitFrames(8));
}

/** Aguarda a renderização estabilizar (FPS reportado > 0 por alguns frames). */
async function stabilize(page: Page, frames = 12): Promise<void> {
  await page.evaluate((n) => window.__porto!.waitFrames(n), frames);
}

const SHOTS: Shot[] = [
  {
    file: "01-visao-geral.png",
    caption: "Composição panorâmica do porto",
    setup: async (page) => {
      await page.evaluate(() => window.__porto!.setCamera("orbital"));
      await page.evaluate(() => window.__porto!.focus("ship"));
      await stabilize(page);
    }
  },
  {
    file: "02-navio.png",
    caption: "Detalhes do navio",
    setup: async (page) => {
      await page.evaluate(() => window.__porto!.setHour(10));
      await page.evaluate(() => window.__porto!.focus("ship"));
      await stabilize(page);
    }
  },
  {
    file: "03-guindaste.png",
    caption: "Guindaste movimentando contêiner",
    setup: async (page) => {
      await page.evaluate(() => window.__porto!.setHour(14));
      await page.evaluate(() => window.__porto!.setSpeed(4));
      // Espera o guindaste estar transportando um contêiner.
      await page.waitForFunction(
        () => {
          const s = window.__porto!.getStats();
          return /Transportando|Posicionando trolley/.test(s.cranePhase);
        },
        null,
        { timeout: 60_000 }
      );
      await page.evaluate(() => window.__porto!.pause());
      await page.evaluate(() => window.__porto!.focus("crane"));
      await stabilize(page);
    }
  },
  {
    file: "04-patio.png",
    caption: "Organização dos contêineres no pátio",
    setup: async (page) => {
      await page.evaluate(() => window.__porto!.resume());
      await page.evaluate(() => window.__porto!.setHour(11));
      await page.evaluate(() => window.__porto!.setCamera("aerial"));
      await page.evaluate(() => window.__porto!.focus("yard"));
      await stabilize(page);
    }
  },
  {
    file: "05-veiculos.png",
    caption: "Caminhões e equipamentos",
    setup: async (page) => {
      await page.evaluate(() => window.__porto!.setHour(15));
      await page.evaluate(() => window.__porto!.focus("trucks"));
      await stabilize(page);
    }
  },
  {
    file: "06-modo-noturno.png",
    caption: "Iluminação noturna",
    setup: async (page) => {
      await page.evaluate(() => window.__porto!.setHour(22.5));
      await page.evaluate(() => window.__porto!.setCamera("orbital"));
      await page.evaluate(() => window.__porto!.focus("ship"));
      await stabilize(page, 20);
    }
  },
  {
    file: "07-interacao.png",
    caption: "Objeto selecionado e painel de informações",
    setup: async (page) => {
      await page.evaluate(() => window.__porto!.setHour(16));
      await page.evaluate(() => window.__porto!.selectByName("GUINDASTE"));
      await page.evaluate(() => window.__porto!.focus("crane"));
      await stabilize(page);
    }
  },
  {
    file: "08-vista-aerea.png",
    caption: "Distribuição espacial (vista aérea)",
    setup: async (page) => {
      await page.evaluate(() => window.__porto!.setHour(12));
      await page.evaluate(() => window.__porto!.setCamera("aerial"));
      await stabilize(page);
    }
  },
  {
    file: "09-por-do-sol.png",
    caption: "Iluminação de pôr do sol",
    setup: async (page) => {
      await page.evaluate(() => window.__porto!.setHour(18.4));
      await page.evaluate(() => window.__porto!.setCamera("orbital"));
      await page.evaluate(() => window.__porto!.focus("ship"));
      await stabilize(page);
    }
  },
  {
    file: "10-modo-didatico.png",
    caption: "Rótulos e elementos explicativos",
    setup: async (page) => {
      await page.evaluate(() => window.__porto!.setLabels(true));
      await page.evaluate(() => window.__porto!.setHour(13));
      await page.evaluate(() => window.__porto!.setCamera("aerial"));
      await stabilize(page);
    }
  }
];

/** Grava um WebM curto da operação do guindaste (best-effort, §26). */
async function captureCraneVideo(browser: Browser): Promise<void> {
  const videoDir = join(ROOT, ".video-tmp");
  await mkdir(videoDir, { recursive: true });
  const context = await browser.newContext({
    viewport: { width: 1280, height: 720 },
    recordVideo: { dir: videoDir, size: { width: 1280, height: 720 } }
  });
  try {
    const page = await context.newPage();
    await page.goto(`http://127.0.0.1:${PORT}/`);
    await waitReady(page);
    await page.evaluate(() => window.__porto!.setQuality("high"));
    await page.evaluate(() => window.__porto!.setHour(14));
    await page.evaluate(() => window.__porto!.setSpeed(4));
    await page.evaluate(() => window.__porto!.focus("crane"));
    // Deixa o guindaste operar por ~12 s reais (ciclo visível).
    await page.waitForTimeout(12_000);
    await page.close();
    await context.close();

    const files = await readdir(videoDir);
    const webm = files.find((f) => f.endsWith(".webm"));
    if (webm) {
      await rename(join(videoDir, webm), join(OUT, "guindaste-ciclo.webm"));
      log("WebM da operação do guindaste gerado.");
    }
  } catch (err) {
    log(`AVISO: não foi possível gerar o WebM: ${String(err)}`);
  } finally {
    await rm(videoDir, { recursive: true, force: true });
  }
}

async function main(): Promise<void> {
  await ensureBuild();
  await mkdir(OUT, { recursive: true });

  // Limpa PNGs antigos para evitar screenshots órfãs no README.
  for (const f of await readdir(OUT)) {
    if (f.endsWith(".png") || f.endsWith(".webm")) await rm(join(OUT, f), { force: true });
  }

  const server = await startServer();
  log(`servidor em http://127.0.0.1:${PORT}/`);

  const browser = await chromium.launch({
    headless: true,
    args: ["--enable-unsafe-swiftshader", "--use-gl=angle", "--use-angle=swiftshader"]
  });

  try {
    const context = await browser.newContext({
      viewport: { width: 1600, height: 900 },
      deviceScaleFactor: 1
    });
    const page = await context.newPage();

    const consoleErrors: string[] = [];
    page.on("console", (m) => m.type() === "error" && consoleErrors.push(m.text()));
    page.on("pageerror", (e) => consoleErrors.push(String(e)));

    await page.goto(`http://127.0.0.1:${PORT}/`);
    await waitReady(page);

    // Estado determinístico comum a todos os shots.
    await page.evaluate(
      ([seed, quality]) => {
        window.__porto!.regenerate(seed);
        window.__porto!.setQuality(quality);
        window.__porto!.setWeather("clear");
      },
      [SEED, QUALITY] as const
    );
    await page.evaluate(() => window.__porto!.ready);
    await stabilize(page, 20);
    log(`cena construída (seed ${SEED}, perfil ${QUALITY}).`);

    for (const shot of SHOTS) {
      log(`capturando ${shot.file} — ${shot.caption}`);
      await shot.setup(page);
      const path = join(OUT, shot.file);
      await page.screenshot({ path, animations: "disabled" as never });
      const info = await stat(path);
      log(`  → ${shot.file} (${(info.size / 1024).toFixed(0)} kB)`);
    }

    // Video best-effort em contexto separado.
    await captureCraneVideo(browser);

    const critical = consoleErrors.filter(
      (e) => !/WebGL|SwiftShader|GroupMarkerNotSet|fallback to software/i.test(e)
    );
    if (critical.length) {
      log(`AVISO: ${critical.length} erro(s) de console durante a captura:`);
      for (const e of critical.slice(0, 8)) log(`  - ${e}`);
    } else {
      log("nenhum erro crítico de console durante a captura.");
    }

    await context.close();
  } finally {
    await browser.close();
    await new Promise<void>((r) => server.close(() => r()));
  }

  log("concluído.");
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});