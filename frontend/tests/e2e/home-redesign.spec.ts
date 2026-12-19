import { test, expect } from "@playwright/test";
import { expectNoSeriousAxe } from "./axe";
import { API, json, mockApi, need } from "./fixtures";

const needs = [
  need({ needId: "a", total: 200000, remaining: 150000, pending: 30000, delivered: 20000 }),
  need({ needId: "b", shelterId: "s2", total: 140030, remaining: 70000, pending: 25000, delivered: 45030 }),
];
// sums: needed 340030, claimed 55000, delivered 65030, uncovered 220000

test("home shows the four totals in Indian grouping", async ({ page }) => {
  await mockApi(page, { needs });
  await page.goto("/");
  for (const t of ["3,40,030", "55,000", "65,030", "2,20,000"]) await expect(page.getByText(t).first()).toBeVisible();
});

test("home has h1, simulated note, three 44px links and a /tonight link", async ({ page }) => {
  await mockApi(page, { needs });
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  await expect(page.getByText("Shelters in this demo are simulated.")).toBeVisible();
  for (const [name, href] of [[/I want to help/, "/v/"], [/Coordinator/, "/coordinator/"], [/Uncovered tonight/, "/uncovered/"]] as const) {
    const a = page.getByRole("main").getByRole("link", { name });
    await expect(a).toHaveAttribute("href", new RegExp(`${href}$`));
    expect((await a.boundingBox())!.height).toBeGreaterThanOrEqual(44);
  }
  await expect(page.locator('a[href$="/tonight"], a[href$="/tonight/"]').first()).toBeVisible();
});

test("home survives a failing /needs: links render, no NaN", async ({ page }) => {
  await page.route(`${API}/**`, (r) => r.fulfill(json(500, { error: { code: "X", message: "boom" } })));
  await page.goto("/");
  for (const n of [/I want to help/, /Coordinator/, /Uncovered tonight/]) await expect(page.getByRole("main").getByRole("link", { name: n })).toBeVisible();
  await page.waitForTimeout(500);
  expect(await page.locator("body").innerText()).not.toContain("NaN");
});

test("home axe and no horizontal scroll", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await mockApi(page, { needs });
  await page.goto("/");
  await expect(page.getByText("3,40,030").first()).toBeVisible();
  await expectNoSeriousAxe(page);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBe(true);
});
