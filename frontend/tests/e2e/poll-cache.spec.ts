import { test, expect } from "@playwright/test";
import { claimRec, mockApi, need } from "./fixtures";

test("a revisited page shows the cached needs before the slow GET returns", async ({ page }) => {
  await mockApi(page, { needs: [need({ total: 30, remaining: 12, pending: 8, delivered: 10 })] });
  // registered last, so it runs first: hold every GET /needs for 1 s, then hand over to the mock
  await page.route("https://api.test/needs", async (route) => {
    await new Promise((r) => setTimeout(r, 1000));
    await route.fallback();
  });
  await page.goto("/tonight/");
  await expect(page.getByText("12", { exact: true }).first()).toBeVisible({ timeout: 5000 });
  const nav = page.getByRole("navigation", { name: "Main" });
  await nav.getByRole("link", { name: "Volunteer" }).click();
  await expect(page.getByRole("heading", { name: "Join as a volunteer" })).toBeVisible();
  await nav.getByRole("link", { name: "Tonight (Live)" }).click();
  await expect(page.getByText("12", { exact: true }).first()).toBeVisible({ timeout: 300 });
});

test("a poll GET that started before a claim cannot overwrite the claim's result", async ({ page }) => {
  const m = { needs: [need()], claimResponse: { status: 201, body: { claim: claimRec(), need: need({ remaining: 20, pending: 10 }) } } };
  await mockApi(page, m);
  await page.goto("/v/");
  await page.getByLabel("First name").fill("Aman");
  await page.getByRole("button", { name: "Start" }).click();
  await expect(page.getByText("of 30 left")).toBeVisible();
  // hold one stale GET /needs (30 left), started before the claim
  let release!: () => void;
  const held = new Promise<void>((r) => (release = r));
  let hold = true;
  await page.route("https://api.test/needs", async (route) => {
    if (!hold) return route.fallback();
    hold = false;
    await held;
    await route.fulfill({ status: 200, contentType: "application/json", headers: { "access-control-allow-origin": "*" }, body: JSON.stringify([need()]) });
  });
  m.needs = [need({ remaining: 20, pending: 10 })]; // what later GETs return
  await page.evaluate(() => document.dispatchEvent(new Event("visibilitychange"))); // starts a poll now
  await page.getByRole("button", { name: /^Claim 10/ }).click();
  await expect(page.getByText("of 20 left")).toBeVisible();
  release();
  await page.waitForTimeout(500);
  // a single read, not a retrying expect: a later GET would heal the flash and hide the bug
  expect(await page.getByText(/^of \d+ left$/).allInnerTexts()).toEqual(["of 20 left"]);
});
