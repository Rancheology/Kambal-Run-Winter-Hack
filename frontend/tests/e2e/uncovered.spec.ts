import { test, expect } from "@playwright/test";
import { expectNoSeriousAxe } from "./axe";
import { mockApi, uncovered } from "./coord-fixtures";

test("C3 lists shelters in API order with remaining and countdown", async ({ page }) => {
  await mockApi(page, { uncovered });
  await page.goto("/uncovered/");
  await expect(page.getByText("20 left")).toBeVisible();
  await expect(page.getByText("7 left")).toBeVisible();
  const heads = await page.getByRole("heading", { level: 2 }).allTextContents();
  expect(heads).toEqual(["Shelter A (simulated)", "Shelter B (simulated)"]);
  await expect(page.getByText(/^\d+ min left$/)).toBeVisible();
  await expect(page.getByText(/^\d+ h \d+ min left$/)).toBeVisible();
});

test("C3 empty array shows the covered panel", async ({ page }) => {
  await mockApi(page, { uncovered: [] });
  await page.goto("/uncovered/");
  await expect(page.getByText("Every shelter is covered for tonight.")).toBeVisible();
});

for (const scheme of ["light", "dark"] as const) {
  for (const withData of [true, false]) {
    test(`axe C3 ${withData ? "with" : "without"} data (${scheme})`, async ({ page }) => {
      await page.emulateMedia({ colorScheme: scheme, reducedMotion: "reduce" }); // 150ms colour transitions otherwise make axe sample mid-fade
      await mockApi(page, { uncovered: withData ? uncovered : [] });
      await page.goto("/uncovered/");
      await expect(page.getByText(withData ? "20 left" : "Every shelter is covered for tonight.")).toBeVisible();
      await expectNoSeriousAxe(page);
    });
  }
}

test("C3 has no horizontal scroll at 360px", async ({ page }, info) => {
  test.skip(info.project.name !== "mobile-360", "360px check");
  await mockApi(page, { uncovered });
  await page.goto("/uncovered/");
  await expect(page.getByText("20 left")).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBe(true);
});
