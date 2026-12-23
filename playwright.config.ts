import { defineConfig } from "@playwright/test";

// Testes e2e rodam contra o build de produção servido por `vite preview`.
export default defineConfig({
  testDir: "./tests/e2e",
  timeout: 60_000,
  expect: { timeout: 15_000 },
  fullyParallel: false,
  workers: 1,
  reporter: [["list"]],
  use: {
    baseURL: "http://127.0.0.1:4173",
    viewport: { width: 1280, height: 720 },
    // SwiftShader permite WebGL em ambiente headless/sem GPU.
    launchOptions: {
      args: ["--enable-unsafe-swiftshader", "--use-gl=angle"]
    }
  },
  webServer: {
    command: "npm run preview",
    url: "http://127.0.0.1:4173",
    reuseExistingServer: true,
    timeout: 60_000
  }
});