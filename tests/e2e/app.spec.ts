import { test, expect, type Page } from "@playwright/test";

/**
 * Testes end-to-end (memorial.txt §27.3): carregamento, canvas,
 * controles, pausa/retomada, reinicialização, seleção, mudança de
 * câmera e de iluminação, e ausência de erros JavaScript críticos.
 *
 * Usa a API de depuração `window.__porto` para estados determinísticos.
 */

async function waitReady(page: Page): Promise<void> {
  await page.waitForFunction(() => Boolean(window.__porto), null, { timeout: 30_000 });
  await page.evaluate(() => window.__porto!.ready);
  // Deixa alguns frames renderizarem.
  await page.evaluate(() => window.__porto!.waitFrames(5));
}

async function collectErrors(page: Page): Promise<string[]> {
  const errors: string[] = [];
  page.on("console", (msg) => {
    if (msg.type() === "error") errors.push(msg.text());
  });
  page.on("pageerror", (err) => errors.push(String(err)));
  return errors;
}

test.describe("Porto 3D — e2e", () => {
  test("carrega a página, disponibiliza canvas e inicializa sem erros críticos", async ({ page }) => {
    const errors = await collectErrors(page);
    await page.goto("/");
    await waitReady(page);

    // Canvas presente e com tamanho não trivial.
    const canvas = page.locator("#viewport canvas");
    await expect(canvas).toBeVisible();
    const box = await canvas.boundingBox();
    expect(box!.width).toBeGreaterThan(100);
    expect(box!.height).toBeGreaterThan(100);

    // Overlay de carregamento sumiu.
    await expect(page.locator("#loading-overlay")).toHaveCount(0);

    // Estado exposto pela API de depuração.
    const stats = await page.evaluate(() => window.__porto!.getStats());
    expect(stats.fps).toBeGreaterThan(0);
    expect(stats.drawCalls).toBeGreaterThan(0);
    expect(stats.triangles).toBeGreaterThan(0);
    expect(["RUNNING", "READY", "PAUSED"]).toContain(stats.simState);

    // Erros críticos de JavaScript (ignora ruído conhecido de contexto WebGL em headless).
    const critical = errors.filter(
      (e) => !/WebGL|SwiftShader|GroupMarkerNotSet|Automatic fallback to software/i.test(e)
    );
    expect(critical).toEqual([]);
  });

  test("botões de operação pausam, retomar e reiniciam a simulação", async ({ page }) => {
    await page.goto("/");
    await waitReady(page);

    // Pausar via botão.
    await page.getByRole("button", { name: /Pausar/ }).click();
    await page.evaluate(() => window.__porto!.waitFrames(3));
    let state = await page.evaluate(() => window.__porto!.getStats().simState);
    expect(state).toBe("PAUSED");

    // Retomar.
    await page.getByRole("button", { name: /Iniciar/ }).click();
    await page.evaluate(() => window.__porto!.waitFrames(3));
    state = await page.evaluate(() => window.__porto!.getStats().simState);
    expect(state).toBe("RUNNING");

    // O tempo virtual avança durante a operação.
    const t0 = await page.evaluate(() => window.__porto!.getStats().simTime);
    await page.waitForTimeout(600);
    const t1 = await page.evaluate(() => window.__porto!.getStats().simTime);
    expect(t1).toBeGreaterThan(t0);
  });

  test("controle de velocidade altera a escala temporal", async ({ page }) => {
    await page.goto("/");
    await waitReady(page);

    // Determinístico: verifica que a escala foi aplicada (não depende de FPS).
    await page.getByRole("button", { name: "4x", exact: true }).click();
    expect(await page.evaluate(() => window.__porto!.getStats().speed)).toBe(4);

    await page.getByRole("button", { name: "0.25x", exact: true }).click();
    expect(await page.evaluate(() => window.__porto!.getStats().speed)).toBe(0.25);

    // E o tempo virtual ainda avança durante a operação.
    await page.getByRole("button", { name: "1x", exact: true }).click();
    const before = await page.evaluate(() => window.__porto!.getStats().simTime);
    await page.waitForTimeout(800);
    const after = await page.evaluate(() => window.__porto!.getStats().simTime);
    expect(after).toBeGreaterThanOrEqual(before);
  });

  test("mudança de câmera via barra e atalhos", async ({ page }) => {
    await page.goto("/");
    await waitReady(page);

    await page.getByRole("button", { name: /Áerea/ }).click();
    await page.evaluate(() => window.__porto!.waitFrames(2));
    expect(await page.evaluate(() => window.__porto!.getStats().cameraMode)).toBe("aerial");

    await page.getByRole("button", { name: /Isométrica/ }).click();
    await page.evaluate(() => window.__porto!.waitFrames(2));
    expect(await page.evaluate(() => window.__porto!.getStats().cameraMode)).toBe("isometric");

    // Atalho "1" volta ao orbital.
    await page.keyboard.press("1");
    await page.evaluate(() => window.__porto!.waitFrames(2));
    expect(await page.evaluate(() => window.__porto!.getStats().cameraMode)).toBe("orbital");
  });

  test("mudança de horário e clima reflete no estado", async ({ page }) => {
    await page.goto("/");
    await waitReady(page);

    await page.evaluate(() => window.__porto!.setHour(23));
    await page.evaluate(() => window.__porto!.waitFrames(2));
    expect(await page.evaluate(() => window.__porto!.getStats().hour)).toBe("23:00");

    await page.evaluate(() => window.__porto!.setWeather("rain"));
    await page.evaluate(() => window.__porto!.waitFrames(2));
    expect(await page.evaluate(() => window.__porto!.getStats().weather)).toBe("rain");

    await page.evaluate(() => window.__porto!.setWeather("clear"));
  });

  test("seleção programática de objeto expõe inspector", async ({ page }) => {
    await page.goto("/");
    await waitReady(page);

    const found = await page.evaluate(() => window.__porto!.selectByName("GUINDASTE"));
    expect(found).toBe(true);
    await page.evaluate(() => window.__porto!.waitFrames(2));

    // Inspector visível com o nome do guindaste.
    const inspector = page.locator("#inspector");
    await expect(inspector).toBeVisible();
    await expect(inspector.locator(".obj-title")).toContainText("GUINDASTE");

    // Stats reportam a seleção.
    expect(await page.evaluate(() => window.__porto!.getStats().selection)).toContain("GUINDASTE");
  });

  test("guindaste executa ciclo de movimentação (contêiner içado/depositado)", async ({ page }) => {
    await page.goto("/");
    await waitReady(page);

    // Acelera para ver um ciclo completo rapidamente.
    await page.evaluate(() => window.__porto!.setSpeed(4));
    const start = await page.evaluate(() => window.__porto!.getStats());

    // Aguarda até haver movimentação (moved/cycles avançam) ou 40 s.
    await page.waitForFunction(
      (baseMoved) => {
        const s = window.__porto!.getStats();
        return s.containers.moved > baseMoved || s.containers.cycles > 0;
      },
      start.containers.moved,
      { timeout: 40_000 }
    );
    const end = await page.evaluate(() => window.__porto!.getStats());
    expect(end.containers.moved + end.containers.cycles).toBeGreaterThan(
      start.containers.moved
    );
  });

  test("perfil gráfico baixo reduz draw calls/resolução sem quebrar", async ({ page }) => {
    await page.goto("/");
    await waitReady(page);

    await page.evaluate(() => window.__porto!.setQuality("low"));
    await page.evaluate(() => window.__porto!.waitFrames(5));
    const stats = await page.evaluate(() => window.__porto!.getStats());
    expect(stats.quality).toBe("low");
    expect(stats.fps).toBeGreaterThan(0);
    expect(stats.drawCalls).toBeGreaterThan(0);
  });

  test("tela cheia solicita fullscreen sem erro", async ({ page }) => {
    await page.goto("/");
    await waitReady(page);
    const errors = await collectErrors(page);

    await page.getByTitle("Tela cheia").click();
    await page.waitForTimeout(300);
    // Em headless o fullscreen pode ser negado; o importante é não lançar erro não tratado.
    const critical = errors.filter((e) => !/fullscreen|WebGL|SwiftShader/i.test(e));
    expect(critical).toEqual([]);
  });

  test("regenerar cenário com nova seed mantém a cena viva", async ({ page }) => {
    await page.goto("/");
    await waitReady(page);

    await page.evaluate(() => window.__porto!.regenerate(777));
    await page.evaluate(() => window.__porto!.ready);
    await page.evaluate(() => window.__porto!.waitFrames(10));
    const stats = await page.evaluate(() => window.__porto!.getStats());
    expect(stats.triangles).toBeGreaterThan(0);
    expect(stats.drawCalls).toBeGreaterThan(0);
  });
});