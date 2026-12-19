import { test, expect, type Page } from "@playwright/test";
import { expectNoSeriousAxe } from "./axe";
import { API, KEY, STORE, mockApi, signIn } from "./coord-fixtures";

const facts = {
  sheltersServed: 3,
  itemsDelivered: { Blankets: 42, "Child jackets": 7 },
  requestsCovered: 4,
  claimsLapsed: 2,
  requestsMissed: 1,
};
const TEXT = "Tonight 3 shelters were served. Volunteers delivered 42 blankets.";
const BTN = "Write tonight’s summary";

type Reply = { status: number; body: unknown; delayMs?: number };
const cors = { "access-control-allow-origin": "*", "access-control-allow-headers": "*", "access-control-allow-methods": "*" };

/** Adds POST /summary on top of mockApi (later routes win). Replies are read live. */
async function mockSummary(page: Page, reply: () => Reply = () => ({ status: 200, body: { text: TEXT, facts } })) {
  const calls: { key?: string; body: unknown }[] = [];
  await mockApi(page);
  await page.route(`${API}/summary`, async (route) => {
    const req = route.request();
    if (req.method() === "OPTIONS") return route.fulfill({ status: 204, headers: cors });
    calls.push({ key: req.headers()["x-coordinator-key"], body: req.postDataJSON() });
    const r = reply();
    if (r.delayMs) await new Promise((res) => setTimeout(res, r.delayMs));
    return route.fulfill({ status: r.status, headers: { ...cors, "content-type": "application/json" }, body: JSON.stringify(r.body) });
  });
  return calls;
}

const row = (page: Page, label: RegExp | string, n: number) =>
  page.getByRole("row").filter({ has: page.getByRole("rowheader", { name: label }) }).filter({ has: page.getByRole("cell", { name: String(n), exact: true }) });

async function expectResult(page: Page) {
  await expect(page.getByText(TEXT)).toBeVisible();
  const table = page.getByRole("table");
  await expect(table).toBeVisible();
  await expect(table.locator("caption")).not.toHaveText("");
  await expect(row(page, /Shelters served/, 3)).toHaveCount(1);
  await expect(row(page, /Blankets/, 42)).toHaveCount(1);
  await expect(row(page, /Child jackets/, 7)).toHaveCount(1);
  await expect(row(page, /Requests fully covered/, 4)).toHaveCount(1);
  await expect(row(page, /Claims that lapsed/, 2)).toHaveCount(1);
  await expect(row(page, /Requests missed/, 1)).toHaveCount(1);
}

test.describe("C4 summary", () => {
  test("tab in nav with aria-current; reachable by URL after passcode", async ({ page }) => {
    await mockSummary(page);
    await signIn(page);
    const nav = page.getByRole("navigation", { name: "Coordinator" });
    await expect(nav.getByRole("link", { name: "Summary" })).not.toHaveAttribute("aria-current", "page");
    await nav.getByRole("link", { name: "Summary" }).click();
    await expect(page).toHaveURL(/view=summary/);
    await expect(nav.getByRole("link", { name: "Summary" })).toHaveAttribute("aria-current", "page");
    await expect(page.getByRole("button", { name: BTN })).toBeVisible();

    await page.goto("/coordinator/?view=summary"); // same tab keeps sessionStorage
    await expect(page.getByRole("button", { name: BTN })).toBeVisible();
    await expect(nav.getByRole("link", { name: "Summary" })).toHaveAttribute("aria-current", "page");
  });

  test("without passcode the URL shows the passcode screen, not the summary", async ({ page }) => {
    await mockSummary(page);
    await page.goto("/coordinator/?view=summary");
    await expect(page.getByLabel("Coordinator passcode")).toBeVisible();
    await expect(page.getByRole("button", { name: BTN })).toHaveCount(0);
  });

  test("click sends POST /summary with coordinator key; pending disables button and shows Writing…; 200 shows text + table; focus moves", async ({ page }) => {
    const calls = await mockSummary(page, () => ({ status: 200, body: { text: TEXT, facts }, delayMs: 800 }));
    await signIn(page);
    await page.goto("/coordinator/?view=summary");
    const btn = page.getByRole("button", { name: BTN });
    await btn.click();
    await expect(btn).toBeDisabled();
    await expect(page.getByRole("status")).toContainText("Writing…");
    await expectResult(page);
    await expect(btn).toBeEnabled();
    await expect(page.getByRole("status")).not.toContainText("Writing…");
    expect(calls).toHaveLength(1);
    expect(calls[0].key).toBe(KEY);
    // focus is on (or inside) the result, not lost on <body>
    const inResult = await page.evaluate(() => {
      const a = document.activeElement;
      return !!a && a !== document.body && !!a.closest("main") && (a.contains(document.querySelector("table")) || a.contains(document.querySelector("p")));
    });
    expect(inResult).toBe(true);
  });

  test("double click while pending sends only one request", async ({ page }) => {
    const calls = await mockSummary(page, () => ({ status: 200, body: { text: TEXT, facts }, delayMs: 600 }));
    await signIn(page);
    await page.goto("/coordinator/?view=summary");
    const btn = page.getByRole("button", { name: BTN });
    await btn.click();
    await btn.click({ force: true, timeout: 500 }).catch(() => {});
    await expectResult(page);
    expect(calls).toHaveLength(1);
  });

  test("500 shows alert and the button works again", async ({ page }) => {
    let fail = true;
    const calls = await mockSummary(page, () =>
      fail ? { status: 500, body: { error: { code: "INTERNAL", message: "boom" } } } : { status: 200, body: { text: TEXT, facts } });
    await signIn(page);
    await page.goto("/coordinator/?view=summary");
    await page.getByRole("button", { name: BTN }).click();
    await expect(page.getByRole("alert").filter({ hasText: "Couldn't write the summary. Try again." })).toBeVisible();
    await expect(page.getByText(/boom|500|INTERNAL/)).toHaveCount(0);
    await expect(page.getByRole("button", { name: BTN })).toBeEnabled();
    fail = false;
    await page.getByRole("button", { name: BTN }).click();
    await expectResult(page);
    await expect(page.getByRole("alert").filter({ hasText: "Couldn't write" })).toHaveCount(0);
    expect(calls).toHaveLength(2);
  });

  test("401 signs the coordinator out to the passcode screen", async ({ page }) => {
    await mockSummary(page, () => ({ status: 401, body: { error: { code: "UNAUTHORIZED", message: "no" } } }));
    await signIn(page);
    await page.goto("/coordinator/?view=summary");
    await page.getByRole("button", { name: BTN }).click();
    await expect(page.getByLabel("Coordinator passcode")).toBeVisible();
    await expect(page.getByRole("button", { name: BTN })).toHaveCount(0);
    expect(await page.evaluate((k) => sessionStorage.getItem(k), STORE)).toBeNull();
  });

  test("keyboard-only: Tab to button, Enter writes, result readable", async ({ page }) => {
    await mockSummary(page);
    await signIn(page);
    await page.goto("/coordinator/?view=summary");
    const btn = page.getByRole("button", { name: BTN });
    for (let i = 0; i < 12 && !(await btn.evaluate((e) => e === document.activeElement)); i++) await page.keyboard.press("Tab");
    await expect(btn).toBeFocused();
    await page.keyboard.press("Enter");
    await expectResult(page);
    await expect(btn).toBeEnabled();
  });

  test("no horizontal scroll at 360px", async ({ page }, info) => {
    test.skip(info.project.name !== "mobile-360", "360px check");
    await mockSummary(page);
    await signIn(page);
    await page.goto("/coordinator/?view=summary");
    await page.getByRole("button", { name: BTN }).click();
    await expectResult(page);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBe(true);
  });

  for (const scheme of ["light", "dark"] as const) {
    test(`axe clean in ${scheme}, empty and with result`, async ({ page }) => {
      await page.emulateMedia({ colorScheme: scheme, reducedMotion: "reduce" });
      await mockSummary(page);
      await signIn(page);
      await page.goto("/coordinator/?view=summary");
      await expectNoSeriousAxe(page);
      await page.getByRole("button", { name: BTN }).click();
      await expectResult(page);
      await expectNoSeriousAxe(page);
    });
  }
});
