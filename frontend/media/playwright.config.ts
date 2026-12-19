import { defineConfig } from "@playwright/test";

// Separate from the normal suite on purpose: run with `npx playwright test -c media/playwright.config.ts`.
export default defineConfig({
  testDir: ".",
  testMatch: "capture.spec.ts",
  outputDir: "../media-out/results",
  timeout: 300_000,
  workers: 1, // clips run in order: 01 creates the needs the later clips claim
  use: {
    baseURL: process.env.BASE_URL,
    browserName: "chromium",
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 2,
    video: { mode: "on", size: { width: 390, height: 844 } },
  },
});
