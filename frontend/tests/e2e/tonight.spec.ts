import { test, expect } from "@playwright/test";
import { expectNoSeriousAxe } from "./axe";
import { mockApi, need } from "./coord-fixtures";

const iso = (min: number) => new Date(Date.now() + min * 60000).toISOString();
const claim = (i: number, name: string) => ({
  claimId: `c${i}`, volunteerId: `v${i}`, volunteerName: name, qty: 2, status: "CLAIMED", claimedAt: iso(-i), expiresAt: iso(10),
});
const many = Object.fromEntries([1, 2, 3, 4, 5, 6, 7].map((i) => [`c${i}`, claim(i, i === 1 ? "Anita Sharma" : `Vol${i}`)]));
const needs = [
  need({ needId: "n1", shelterId: "s1", shelterName: "Shelter A (simulated)", total: 100000, remaining: 40000, pending: 10000, delivered: 50000, claims: many }),
  need({ needId: "n2", shelterId: "s2", shelterName: "Shelter B (simulated)", total: 30, remaining: 10, pending: 10, delivered: 10, deadline: iso(30), claims: {} }),
];

test.beforeEach(async ({ page }) => {
  await mockApi(page, { needs });
  await page.goto("/tonight/");
  await expect(page.getByText("1,00,030", { exact: true })).toBeVisible();
});

test("totals use Indian grouping", async ({ page }) => {
  await expect(page.getByText("40,010")).toBeVisible();
  await expect(page.getByText("50,010")).toBeVisible();
  await expect(page.getByText("10,010")).toBeVisible();
});

test("one row per shelter with segment numbers, earliest deadline first", async ({ page }) => {
  const rows = page.getByTestId("shelter-row");
  await expect(rows).toHaveCount(2);
  await expect(rows.first()).toContainText("Shelter B (Nizamuddin)");
  await expect(rows.last().getByRole("img")).toHaveAttribute("aria-label", "50000 delivered, 10000 on the way, 40000 still needed");
  await expect(rows.last()).toContainText("Delivered: 50,000");
});

test("feed: first names only, newest first, at most 6", async ({ page }) => {
  const items = page.getByTestId("feed-item");
  await expect(items).toHaveCount(6);
  await expect(items.first()).toContainText("Anita");
  await expect(page.getByText("Sharma")).toHaveCount(0);
  await expect(page.getByText("Vol7")).toHaveCount(0);
});

test("no horizontal scroll at 360px", async ({ page }, info) => {
  test.skip(info.project.name !== "mobile-360", "360px check");
  expect(await page.evaluate(() => { const n = document.querySelector("nav[aria-label=Main]")!; return n.scrollWidth <= n.clientWidth; }), "four nav pills fit").toBe(true);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBe(true);
});

test("axe", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await expectNoSeriousAxe(page);
});

test("bad claim data and a covered shelter do not break the page", async ({ page }) => {
  const bad = [
    need({ needId: "n3", shelterId: "s3", shelterName: "Shelter C (simulated)", total: 5, remaining: 0, pending: 0, delivered: 5, claims: { x: { claimId: "x", status: "CLAIMED", qty: "two" } } }),
  ];
  await mockApi(page, { needs: bad });
  await page.goto("/tonight/");
  await expect(page.getByText("Covered ✓ 5/5 Delivered")).toBeVisible();
  await expect(page.getByTestId("feed-item")).toHaveCount(1);
  await expect(page.locator("body")).not.toContainText("NaN");
});

test.describe("IST deadline", () => {
  test.use({ timezoneId: "America/New_York" });
  test("deadline time is shown in IST whatever the browser timezone", async ({ page }) => {
    // expected text is computed for Asia/Kolkata while the browser runs in New York
    const d = new Date(Date.now() + 3600_000 * 2).toISOString();
    await mockApi(page, { needs: [need({ needId: "z", deadline: d, remaining: 5, total: 5, delivered: 0 })] });
    const ist = new Date(d).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit", timeZone: "Asia/Kolkata" }).replace(":00", "");
    await page.goto("/tonight/");
    await expect(page.getByTestId("shelter-row")).toContainText(`till ${ist}`);
  });
});
