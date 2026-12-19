import { test, expect, type Page } from "@playwright/test";
import { claimRec, mockApi as mockVol, need as volNeed } from "./fixtures";
import { hinglish, mockApi as mockCoord, signIn } from "./coord-fixtures";

async function join(page: Page) {
  await page.goto("/v/");
  await page.getByLabel("First name").fill("Aman");
  await page.getByRole("button", { name: "Start" }).click();
  await expect(page.getByRole("link", { name: "Open needs" })).toHaveAttribute("aria-current", "page");
}

test("need card: item as title, N left of M", async ({ page }) => {
  await mockVol(page, { needs: [volNeed({ total: 3, remaining: 1 })] });
  await join(page);
  await expect(page.getByRole("heading", { name: "Blankets (कंबल)" })).toBeVisible();
  await expect(page.getByText("1 left of 3")).toBeVisible();
});

test("My runs: shelter name once, singular quantity", async ({ page }) => {
  await mockVol(page, { needs: [volNeed()], runs: [{ claim: claimRec({ qty: 1 }), need: volNeed() }] });
  await join(page);
  await page.getByRole("link", { name: "My runs" }).click();
  await expect(page.getByRole("heading", { name: /^1 blanket/ })).toBeVisible();
  await expect(page.getByText("1 Blankets")).toHaveCount(0);
  await expect(page.getByText("Shelter B (simulated), Nizamuddin")).toHaveCount(1);
  await expect(page.getByText("(simulated) (simulated)")).toHaveCount(0);
});

test("intake shows the original message, language tag and Nova badge; skeletons while reading", async ({ page }) => {
  await mockCoord(page, { intake: { status: 200, body: hinglish, delayMs: 600 } });
  await signIn(page);
  await page.getByLabel("Caretaker's message").fill("30 kambal chahiye");
  await page.getByRole("button", { name: "Read request" }).click();
  await expect(page.locator(".animate-pulse")).toHaveCount(2);
  await expect(page.getByRole("status").filter({ hasText: "Reading the message" })).toBeAttached();
  await expect(page.getByText("Read by Amazon Nova")).toHaveCount(2);
  await expect(page.getByText("Hinglish", { exact: true })).toBeVisible();
  await expect(page.locator("section", { hasText: "Original message" })).toContainText("30 kambal chahiye");
});
