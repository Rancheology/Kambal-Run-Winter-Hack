import { test, expect } from "@playwright/test";
import { mockApi, need } from "./fixtures";

// Home and /tonight must read the same live totals from the same /needs response.
test("home and /tonight show identical totals", async ({ page }) => {
  await mockApi(page, { needs: [need({ needId: "a", total: 10, remaining: 4, pending: 3, delivered: 3 })] });
  const totals = page.getByLabel("Tonight's totals");
  const read = async () => {
    await expect(totals).toContainText("Blankets and warm clothes"); // loaded, not "Loading…"
    await expect(totals.getByText("10", { exact: true })).toBeVisible();
    return totals.innerText();
  };
  await page.goto("/");
  const home = await read();
  await page.getByRole("navigation", { name: "Main" }).getByRole("link", { name: "Tonight (Live)" }).click(); // client navigation
  await expect(page.getByRole("heading", { name: "Tonight", exact: true })).toBeVisible();
  expect(await read()).toBe(home);
});
