import { defineConfig } from "@playwright/test";

// Mocked screenshots of every screen: `npx playwright test -c media/ui-v2.config.ts` (needs out/ built with NEXT_PUBLIC_API_URL=https://api.test).
export default defineConfig({
  testDir: ".",
  testMatch: "ui-v2.spec.ts",
  outputDir: "../media-out/ui-v2-results",
  workers: 1,
  use: { baseURL: "http://localhost:3100", browserName: "chromium", reducedMotion: "reduce" }, // reduce: count-ups and bars settle at once
  webServer: { cwd: "..", command: "node tests/static-server.mjs 3100", url: "http://localhost:3100/", reuseExistingServer: true },
});
