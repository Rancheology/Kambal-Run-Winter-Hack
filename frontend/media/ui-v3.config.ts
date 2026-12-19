import { defineConfig } from "@playwright/test";

// Mocked screenshots of every screen: `npx playwright test -c media/ui-v3.config.ts` (needs out/ built with NEXT_PUBLIC_API_URL=https://api.test).
export default defineConfig({
  testDir: ".",
  testMatch: "ui-v3.spec.ts",
  outputDir: "../media-out/ui-v3-results",
  workers: 1,
  use: { baseURL: "http://localhost:3105", browserName: "chromium", reducedMotion: "reduce" }, // reduce: count-ups and bars settle at once
  webServer: { cwd: "..", command: "node tests/static-server.mjs 3105", url: "http://localhost:3105/", reuseExistingServer: false },
});
