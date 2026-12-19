import { test, expect } from "@playwright/test";
import { expectNoSeriousAxe } from "./axe";
import { claimRec, mockApi, need } from "./fixtures";

const H = 3600_000;
const at = (ms: number) => new Date(Date.now() + ms).toISOString();
const cl = (id: string, name: string, ago: number, status = "CLAIMED") =>
  [id, claimRec({ claimId: id, volunteerName: name, status, claimedAt: at(-ago) })] as const;

const claims = Object.fromEntries([
  cl("c1", "Asha Verma", 1000), cl("c2", "Bina Rao", 2000, "DELIVERED"), cl("c3", "Chetan Das", 3000, "LAPSED"),
  cl("c4", "Dev Iyer", 4000), cl("c5", "Esha Nair", 5000), cl("c6", "Farid Khan", 6000),
  cl("c7", "Gita Joshi", 7000), cl("c8", "Hari Menon", 8000),
]);

// Alpha: 2h earliest deadline, Beta: 1h -> Beta row must come first.
const needs = () => [
  need({ needId: "n1", shelterId: "s1", shelterName: "Shelter Alpha", total: 200000, remaining: 150000, pending: 30000, delivered: 20000, deadline: at(5 * H), claims }),
  need({ needId: "n2", shelterId: "s1", shelterName: "Shelter Alpha", total: 40000, remaining: 10000, pending: 5000, delivered: 25000, deadline: at(2 * H) }),
  need({ needId: "n3", shelterId: "s2", shelterName: "Shelter Beta", total: 100030, remaining: 60000, pending: 20000, delivered: 20030, deadline: at(1 * H) }),
];
// totals: 3,40,030 / 55,000 / 65,030 / 2,20,000. Alpha: delivered 45000, on way 35000, needed 160000. Beta: 20030 / 20000 / 60000

test("totals in en-IN grouping, no inputs, no passcode", async ({ page }) => {
  await mockApi(page, { needs: needs() });
  await page.goto("/tonight/");
  for (const t of ["3,40,030", "55,000", "65,030", "2,20,000"]) await expect(page.getByText(t).first()).toBeVisible();
  expect(await page.locator("input, textarea, select").count()).toBe(0);
  expect(await page.locator("body").innerText()).not.toMatch(/passcode/i);
});

test("shelter rows ordered by earliest deadline, bar text alternative has the numbers", async ({ page }) => {
  await mockApi(page, { needs: needs() });
  await page.goto("/tonight/");
  await expect(page.getByText("Shelter Beta").first()).toBeVisible();
  const text = await page.locator("body").innerText();
  expect(text.indexOf("Shelter Beta")).toBeGreaterThanOrEqual(0);
  expect(text.indexOf("Shelter Beta")).toBeLessThan(text.indexOf("Shelter Alpha"));
  // accessible alternatives (aria-label/title/sr-only text) with commas stripped
  const alts: string[] = await page.evaluate(() =>
    [...document.querySelectorAll("[aria-label], [title], [role=img], [role=progressbar], .sr-only")].map((e) =>
      ((e.getAttribute("aria-label") ?? "") + " " + (e.getAttribute("title") ?? "") + " " + (e.textContent ?? "")).replace(/,/g, "")));
  for (const nums of [["45000", "35000", "160000"], ["20030", "20000", "60000"]])
    expect(alts.some((a) => nums.every((n) => new RegExp(`\\b${n}\\b`).test(a))), `bar alt with ${nums}`).toBe(true);
});

test("feed: newest first, max 6, first names only, status text", async ({ page }) => {
  await mockApi(page, { needs: needs() });
  await page.goto("/tonight/");
  await expect(page.getByText("Asha").first()).toBeVisible();
  const t = await page.locator("body").innerText();
  const order = ["Asha", "Bina", "Chetan", "Dev", "Esha", "Farid"].map((n) => t.indexOf(n));
  expect(order.every((i) => i >= 0)).toBe(true);
  expect([...order].sort((a, b) => a - b)).toEqual(order);
  expect(t).not.toContain("Gita");
  expect(t).not.toContain("Hari");
  for (const s of ["Verma", "Rao", "Das", "Iyer", "Nair", "Khan"]) expect(t).not.toContain(s);
  for (const s of ["On the way", "Lapsed"]) await expect(page.getByText(s).first()).toBeVisible();
});

test("polls and shows new numbers without reload", async ({ page }) => {
  const m = { needs: needs() as unknown[] };
  await mockApi(page, m);
  await page.goto("/tonight/");
  await expect(page.getByText("3,40,030").first()).toBeVisible();
  m.needs = [need({ total: 500000, remaining: 500000, pending: 0, delivered: 0 })];
  await expect(page.getByText("5,00,000").first()).toBeVisible({ timeout: 7000 });
});

test("axe and no horizontal scroll", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await mockApi(page, { needs: needs() });
  await page.goto("/tonight/");
  await expect(page.getByText("3,40,030").first()).toBeVisible();
  await expectNoSeriousAxe(page);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBe(true);
});
