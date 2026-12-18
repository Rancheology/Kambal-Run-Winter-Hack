import { defineConfig } from "@playwright/test";

const external = process.env.E2E_BASE_URL;

export default defineConfig({
  testDir: "tests/e2e",
  use: { baseURL: external ?? "http://localhost:3100" },
  webServer: external
    ? undefined
    : { command: "node tests/static-server.mjs 3100", url: "http://localhost:3100/", reuseExistingServer: true },
  projects: [
    { name: "mobile-360", use: { browserName: "chromium", viewport: { width: 360, height: 740 }, hasTouch: true, isMobile: true } },
    { name: "mobile-390", use: { browserName: "chromium", viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true } },
    { name: "desktop", use: { browserName: "chromium", viewport: { width: 1280, height: 800 } } },
  ],
});
