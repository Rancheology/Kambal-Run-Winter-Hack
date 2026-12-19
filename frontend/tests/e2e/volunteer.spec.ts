import { test, expect, type Page } from "@playwright/test";
import { expectNoSeriousAxe } from "./axe";
import { claimRec, mockApi, need, type Mock } from "./fixtures";

const join = async (page: Page, name = "Aman") => {
  await page.goto("/v/");
  await page.getByLabel("First name").fill(name);
  await page.getByRole("button", { name: "Start" }).click();
  await expect(page.getByRole("heading", { name: /Blankets/ })).toBeVisible();
};
const plus = (p: Page) => p.getByRole("button", { name: /more|plus|increase/i });
const minus = (p: Page) => p.getByRole("button", { name: /fewer|minus|decrease/i });
const lost = (remaining: number) => ({
  status: 409,
  body: { error: { code: "NOT_ENOUGH_LEFT", message: `Only ${remaining} left now`, remaining } },
});
const openMock = (): Mock => ({ needs: [need()] });

test.describe("V0 join", () => {
  test("label, Start stores name and lands on open needs, simulated note", async ({ page }) => {
    await mockApi(page, openMock());
    await page.goto("/v/");
    const input = page.getByLabel("First name");
    await expect(input).toBeVisible();
    await expect(page.locator("label", { hasText: "First name" })).toBeVisible();
    await expect(page.getByText(/simulated/i).first()).toBeVisible();
    await input.fill("Aman");
    await page.getByRole("button", { name: "Start" }).click();
    await expect(page.getByRole("link", { name: "Open needs" })).toBeVisible();
    await expect(page.getByText("Aman").first()).toBeVisible();
    const stored = await page.evaluate(() => Object.values(localStorage).join(""));
    expect(stored).toContain("Aman");
    await page.reload();
    await expect(page.getByLabel("First name")).toHaveCount(0);
  });
});

test.describe("V1 open needs", () => {
  test("card, stepper defaults, plus/minus, target sizes", async ({ page }) => {
    await mockApi(page, openMock());
    await join(page);
    await expect(page.getByRole("heading", { name: /Blankets/ })).toContainText("कंबल");
    await expect(page.getByText(/30 left/).first()).toBeVisible();
    await expect(page.getByText(/Shelter B \(simulated\)/)).toBeVisible();
    const claim = page.getByRole("button", { name: "Claim 10" });
    await expect(claim).toBeVisible();
    await plus(page).click();
    await expect(page.getByRole("button", { name: "Claim 11" })).toBeVisible();
    await minus(page).click();
    await minus(page).click();
    await expect(page.getByRole("button", { name: "Claim 9" })).toBeVisible();
    for (const b of [plus(page), minus(page)]) {
      const box = (await b.boundingBox())!;
      expect(box.width).toBeGreaterThanOrEqual(44);
      expect(box.height).toBeGreaterThanOrEqual(44);
    }
    expect((await page.getByRole("button", { name: "Claim 9" }).boundingBox())!.height).toBeGreaterThanOrEqual(48);
  });

  test("claim won shows thank-you toast in aria-live", async ({ page }) => {
    await mockApi(page, openMock());
    await join(page);
    await page.getByRole("button", { name: "Claim 10" }).click();
    await expect(page.locator("[aria-live]").filter({ hasText: "Thank you, Aman" }).first()).toBeVisible();
  });

  test("claim lost announces remaining and caps the stepper", async ({ page }) => {
    const m = openMock();
    m.claimResponse = lost(6);
    await mockApi(page, m);
    await join(page);
    await page.getByRole("button", { name: "Claim 10" }).click();
    await expect(page.locator("[aria-live]").filter({ hasText: "Only 6 left now" }).first()).toBeVisible();
    await expect(page.getByRole("button", { name: "Claim 6" })).toBeVisible();
    await expect(plus(page)).toBeDisabled();
  });

  test("two phones race: one wins, the other sees Only 20 left now", async ({ browser, page }) => {
    const viewport = page.viewportSize()!;
    const a = await browser.newContext({ viewport });
    const b = await browser.newContext({ viewport });
    const pa = await a.newPage();
    const pb = await b.newPage();
    const ma = openMock();
    const mb = openMock();
    mb.claimResponse = lost(20);
    await mockApi(pa, ma);
    await mockApi(pb, mb);
    await join(pa, "Aman");
    await join(pb, "Bilal");
    await Promise.all([
      pa.getByRole("button", { name: "Claim 10" }).click(),
      pb.getByRole("button", { name: "Claim 10" }).click(),
    ]);
    await expect(pa.locator("[aria-live]").filter({ hasText: "Thank you, Aman" }).first()).toBeVisible();
    await expect(pb.locator("[aria-live]").filter({ hasText: "Only 20 left now" }).first()).toBeVisible();
    await expect(pb.getByText(/Thank you, Bilal/)).toHaveCount(0); // the page sub-line also says "Thank you for helping"
    await a.close();
    await b.close();
  });

  test("empty state when nothing is open", async ({ page }) => {
    await mockApi(page, { needs: [] });
    await page.goto("/v/");
    await page.getByLabel("First name").fill("Aman");
    await page.getByRole("button", { name: "Start" }).click();
    await expect(page.getByText(/no open requests/i)).toBeVisible();
  });
});

test.describe("V2 my runs", () => {
  const runs = (): Mock => ({
    needs: [need()],
    runs: [{ claim: claimRec(), need: need() }],
  });
  const goMine = async (page: Page) => {
    await page.goto("/v/");
    await page.getByLabel("First name").fill("Aman");
    await page.getByRole("button", { name: "Start" }).click();
    await expect(page.getByRole("link", { name: "Open needs" })).toHaveAttribute("aria-current", "page"); // let the post-join redirect settle
    await page.getByRole("link", { name: "My runs" }).click();
  };

  test("CLAIMED run: mm:ss countdown, Delivered works", async ({ page }) => {
    await mockApi(page, runs());
    await goMine(page);
    await expect(page.getByText(/\d+:\d{2}/).first()).toBeVisible();
    await page.getByRole("button", { name: "Delivered" }).click();
    await expect(page.getByText(/Delivered/).first()).toBeVisible();
    await expect(page.locator("[aria-live]").filter({ hasText: "Thank you, Aman" }).first()).toBeVisible();
  });

  test("late Delivered after lapse shows the polite refusal", async ({ page }) => {
    const m = runs();
    m.deliveredResponse = { status: 409, body: { error: { code: "CLAIM_NOT_OPEN", message: "This run lapsed and was reopened", status: "LAPSED" } } };
    await mockApi(page, m);
    await goMine(page);
    await page.getByRole("button", { name: "Delivered" }).click();
    await expect(page.getByText("This run lapsed and was reopened")).toBeVisible();
  });

  test("LAPSED run is greyed with an explanation, no Delivered button", async ({ page }) => {
    await mockApi(page, { needs: [need()], runs: [{ claim: claimRec({ status: "LAPSED", lapsedAt: new Date().toISOString() }), need: need() }] });
    await goMine(page);
    await expect(page.getByText(/lapsed/i).first()).toBeVisible();
    await expect(page.getByRole("button", { name: "Delivered" })).toHaveCount(0);
  });

  test("empty state with no runs", async ({ page }) => {
    await mockApi(page, { needs: [need()], runs: [] });
    await goMine(page);
    await expect(page.getByText(/haven't taken anything|no runs|nothing yet/i)).toBeVisible();
  });
});

test("keyboard only: join, claim, My runs, Delivered", async ({ page }) => {
  await mockApi(page, { needs: [need()], runs: [{ claim: claimRec(), need: need() }] });
  await page.goto("/v/");
  const tabTo = async (loc: ReturnType<Page["locator"]>) => {
    for (let i = 0; i < 25 && !(await loc.evaluate((el) => el === document.activeElement)); i++) await page.keyboard.press("Tab");
    await expect(loc).toBeFocused();
    expect(await loc.evaluate((el) => parseFloat(getComputedStyle(el).outlineWidth))).toBeGreaterThanOrEqual(2);
    expect(await loc.evaluate((el) => getComputedStyle(el).outlineStyle)).not.toBe("none");
  };
  await tabTo(page.getByLabel("First name"));
  await page.keyboard.type("Aman");
  await page.keyboard.press("Enter");
  const claim = page.getByRole("button", { name: "Claim 10" });
  await tabTo(claim);
  await page.keyboard.press("Enter");
  await expect(page.locator("[aria-live]").filter({ hasText: "Thank you, Aman" }).first()).toBeVisible();
  await tabTo(page.getByRole("link", { name: "My runs" }));
  await page.keyboard.press("Enter");
  const del = page.getByRole("button", { name: "Delivered" });
  await tabTo(del);
  await page.keyboard.press("Enter");
  await expect(page.getByText(/Thank you, Aman/).first()).toBeVisible();
});

test("tabs update ?view= and aria-current; Back returns to the previous view", async ({ page }) => {
  await mockApi(page, { needs: [need()], runs: [{ claim: claimRec(), need: need() }] });
  await join(page);
  const needsTab = page.getByRole("link", { name: "Open needs" });
  const mineTab = page.getByRole("link", { name: "My runs" });
  await expect(page).toHaveURL(/view=needs/);
  await expect(needsTab).toHaveAttribute("aria-current", "page");
  await mineTab.click();
  await expect(page).toHaveURL(/view=mine/);
  await expect(mineTab).toHaveAttribute("aria-current", "page");
  await expect(page.getByRole("button", { name: "Delivered" })).toBeVisible();
  await needsTab.click();
  await expect(page).toHaveURL(/view=needs/);
  await expect(needsTab).toHaveAttribute("aria-current", "page");
  await page.goBack();
  await expect(page).toHaveURL(/view=mine/);
  await expect(mineTab).toHaveAttribute("aria-current", "page");
  await expect(page.getByRole("button", { name: "Delivered" })).toBeVisible();
});

for (const scheme of ["light", "dark"] as const) {
  test.describe(`axe (${scheme})`, () => {
    test.beforeEach(async ({ page }) => {
      await page.emulateMedia({ colorScheme: scheme, reducedMotion: "reduce" }); // no 150 ms colour transition mid-axe
    });
    test("V0", async ({ page }) => {
      await mockApi(page, openMock());
      await page.goto("/v/");
      await expect(page.getByLabel("First name")).toBeVisible();
      await expectNoSeriousAxe(page);
    });
    test("V1 with needs", async ({ page }) => {
      await mockApi(page, openMock());
      await join(page);
      await expectNoSeriousAxe(page);
    });
    test("V2 with runs", async ({ page }) => {
      await mockApi(page, {
        needs: [need()],
        runs: [
          { claim: claimRec(), need: need() },
          { claim: claimRec({ claimId: "c2", status: "LAPSED" }), need: need() },
          { claim: claimRec({ claimId: "c3", status: "DELIVERED" }), need: need() },
        ],
      });
      await page.goto("/v/");
      await page.getByLabel("First name").fill("Aman");
      await page.getByRole("button", { name: "Start" }).click();
      await expect(page.getByRole("link", { name: "Open needs" })).toHaveAttribute("aria-current", "page"); // let the post-join redirect settle
    await page.getByRole("link", { name: "My runs" }).click();
      await expect(page.getByRole("button", { name: "Delivered" })).toBeVisible();
      await expectNoSeriousAxe(page);
    });
  });
}

test.describe("deadline clock time is IST whatever the browser zone", () => {
  test.use({ timezoneId: "America/New_York" });
  test("need card shows Deliver by in Asia/Kolkata", async ({ page }) => {
    const deadline = new Date(Date.now() + 4 * 3600_000).toISOString();
    await mockApi(page, { needs: [need({ deadline })] });
    await join(page);
    const ist = new Date(deadline).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit", timeZone: "Asia/Kolkata" });
    await expect(page.getByText(`(Deliver by ${ist})`)).toBeVisible();
  });
});
