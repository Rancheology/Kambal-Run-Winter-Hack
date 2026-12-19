import { test, expect } from "@playwright/test";
import { expectNoSeriousAxe } from "./axe";

const links = [
  { name: "I want to help", href: "/v/" },
  { name: "Coordinator", href: "/coordinator/" },
  { name: "Uncovered tonight", href: "/uncovered/" },
];
const noHScroll = (page: import("@playwright/test").Page) =>
  page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth);

test.describe("home", () => {
  // eslint-disable-next-line @typescript-eslint/no-unused-vars -- Playwright requires a destructured first argument
  test.beforeEach(({ page }, info) => {
    test.skip(info.project.name === "desktop", "mobile layout checks");
  });

  test("links, 44px targets, simulated note, no h-scroll", async ({ page }) => {
    await page.goto("/");
    for (const l of links) {
      const a = page.getByRole("main").getByRole("link", { name: l.name });
      await expect(a).toBeVisible();
      await expect(a).toHaveAttribute("href", l.href);
      expect((await a.boundingBox())!.height).toBeGreaterThanOrEqual(44);
    }
    await expect(page.getByText(/simulated/i)).toBeVisible();
    expect(await noHScroll(page)).toBe(true);
  });

  test("keyboard: Tab reaches links in order with visible outline", async ({ page }) => {
    await page.goto("/");
    // The header brand link is the first tab stop; skip stops until each target is reached, in order.
    for (const l of links) {
      const a = page.getByRole("main").getByRole("link", { name: l.name });
      for (let i = 0; i < 12 && !(await a.evaluate((el) => el === document.activeElement)); i++) await page.keyboard.press("Tab");
      await expect(a).toBeFocused();
      const w = await a.evaluate((el) => parseFloat(getComputedStyle(el).outlineWidth));
      expect(w).toBeGreaterThanOrEqual(2);
      expect(await a.evaluate((el) => getComputedStyle(el).outlineStyle)).not.toBe("none");
    }
  });

  test("200% zoom equivalent (180px) has no horizontal overflow", async ({ page }) => {
    await page.setViewportSize({ width: 180, height: 740 });
    await page.goto("/");
    expect(await noHScroll(page)).toBe(true);
  });
});

for (const scheme of ["light", "dark"] as const) {
  test(`axe: no serious/critical on home (${scheme})`, async ({ page }) => {
    await page.emulateMedia({ colorScheme: scheme });
    await page.goto("/");
    await expectNoSeriousAxe(page);
  });
}
