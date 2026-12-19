import { test, expect, type Page } from "@playwright/test";
import path from "node:path";
import { mockApi as coordMock, KEY as MOCK_KEY, need as coordNeed, uncovered } from "../tests/e2e/coord-fixtures";
import { mockApi as volMock, claimRec, need as volNeed, API, json } from "../tests/e2e/fixtures";

// Inputs from env only. MOCK=1 routes https://api.test with the e2e fixtures (local proof run; never for the live run).
const MOCK = process.env.MOCK === "1";
const OUT = path.resolve(process.env.OUT ?? "../docs/media");
if (!MOCK && !(process.env.BASE_URL && process.env.KR_KEY)) throw new Error("Set BASE_URL and KR_KEY (and optionally OUT) before running the live capture.");
const KEY = MOCK ? MOCK_KEY : (process.env.KR_KEY ?? "");
const MESSAGE = "30 kambal aur 10 bachon ke jacket chahiye, 11 baje tak";
const LAPSE_WAIT_MS = 130_000; // demo claim window is 120 s
const pause = (page: Page, ms = 800) => page.waitForTimeout(ms);
const shot = (page: Page, name: string) => page.screenshot({ path: path.join(OUT, `${name}.png`), scale: "css", fullPage: true });

/** Closes the context so the video is flushed, then copies it to OUT with a stable name. */
async function save(page: Page, name: string) {
  const video = page.video()!;
  await page.context().close();
  await video.saveAs(path.join(OUT, `${name}.webm`));
}

async function coordinatorSignIn(page: Page) {
  await page.goto("/coordinator/");
  await shot(page, "c-passcode");
  await page.getByLabel("Coordinator passcode").fill(KEY);
  await pause(page);
  await page.getByRole("button", { name: "Continue" }).click();
  await page.getByLabel("Caretaker's message").waitFor();
}

async function join(page: Page, name: string) {
  await page.goto("/v/");
  await page.getByLabel("First name").fill(name);
  await pause(page);
  await page.getByRole("button", { name: "Start" }).click();
  await expect(page.getByRole("link", { name: "Open needs" })).toHaveAttribute("aria-current", "page");
  await expect(page.getByRole("heading", { name: /Blankets/ }).first()).toBeVisible();
}

const blankets = (page: Page) => page.locator("article").filter({ has: page.getByRole("heading", { name: /Blankets/ }) }).first();
const outcome = (page: Page) => page.locator("[aria-live]").filter({ hasText: /Thank you|Only \d+ left now|All taken now/ }).first();

async function claim(page: Page, qty: number) {
  await blankets(page).getByLabel("Quantity").fill(String(qty));
  await pause(page);
  await blankets(page).getByRole("button", { name: `Claim ${qty}` }).click();
  await expect(outcome(page)).toBeVisible();
  await pause(page, 1500);
}

test("01-intake-approve", async ({ page }) => {
  if (MOCK) await coordMock(page, { needs: [coordNeed()] });
  await coordinatorSignIn(page);
  await page.getByLabel("Shelter").selectOption({ label: "Shelter A (simulated)" });
  await page.getByLabel("Caretaker's message").fill(MESSAGE);
  await pause(page);
  await page.getByRole("button", { name: "Read request" }).click();
  await expect(page.getByText("AI read this").first()).toBeVisible({ timeout: 60_000 });
  await pause(page, 1500);
  await shot(page, "c-intake-drafts");
  await page.getByRole("button", { name: "Approve" }).click();
  await expect(page).toHaveURL(/view=board/);
  await expect(page.getByText(/Blankets/).first()).toBeVisible();
  await pause(page, 1500);
  await shot(page, "c-board");
  await save(page, "01-intake-approve");
});

test("02-claim-race", async ({ browser, baseURL, viewport, deviceScaleFactor }) => {
  const phone = async (name: string, lost = false) => {
    const ctx = await browser.newContext({ baseURL, viewport, deviceScaleFactor, recordVideo: { dir: path.resolve(__dirname, "../media-out/race"), size: viewport! } });
    const page = await ctx.newPage();
    if (MOCK) {
      const refused = { status: 409, body: { error: { code: "NOT_ENOUGH_LEFT", message: "Only 10 left now", remaining: 10 } } };
      await volMock(page, { needs: [volNeed()], ...(lost ? { claimResponse: refused } : {}) });
    }
    if (name === "Aman") await page.goto("/v/").then(() => shot(page, "v-join"));
    await join(page, name);
    if (name === "Aman") await shot(page, "v-needs");
    await blankets(page).getByLabel("Quantity").fill("20");
    await pause(page);
    return page;
  };
  const a = await phone("Aman");
  const b = await phone("Fatima", true);
  try {
    // Both ask for 20 of 30: exactly one wins, the other always sees "Only 10 left now".
    await Promise.all([
      blankets(a).getByRole("button", { name: "Claim 20" }).click(),
      blankets(b).getByRole("button", { name: "Claim 20" }).click(),
    ]);
    await Promise.all([expect(outcome(a)).toBeVisible(), expect(outcome(b)).toBeVisible()]);
    await pause(a, 2500);
  } finally {
    await save(a, "02a-phone-a");
    await save(b, "02b-phone-b");
  }
});

test("03-lapse-reopen", async ({ page }) => {
  test.skip(MOCK, "needs the real 120 s demo window");
  await join(page, "Aman");
  await claim(page, 5);
  await page.getByRole("link", { name: "My runs" }).click();
  await expect(page.getByText(/Window closes in/).first()).toBeVisible();
  await page.waitForTimeout(LAPSE_WAIT_MS); // the user trims this wait when editing
  await page.getByRole("link", { name: "Open needs" }).click();
  await pause(page, 2000);
  await save(page, "03-lapse-reopen");
});

test("04-delivered", async ({ page }) => {
  if (MOCK) await volMock(page, { needs: [volNeed()], runs: [{ claim: claimRec(), need: volNeed() }] });
  await join(page, "Aman");
  await claim(page, 5);
  await page.getByRole("link", { name: "My runs" }).click();
  await expect(page.getByText(/Window closes in/).first()).toBeVisible();
  await shot(page, "v-mine");
  await pause(page);
  await page.getByRole("button", { name: "Delivered" }).click();
  await expect(page.getByText(/Delivered/).first()).toBeVisible();
  await pause(page, 2000);
  await save(page, "04-delivered");
});

test("06-screens: home, tonight, summary", async ({ page }) => {
  if (MOCK) {
    await coordMock(page, { needs: [coordNeed()] });
    await page.route(`${API}/summary`, (r) => r.request().method() === "OPTIONS"
      ? r.fulfill({ status: 204, headers: { "access-control-allow-origin": "*", "access-control-allow-headers": "*", "access-control-allow-methods": "*" } })
      : r.fulfill(json(200, { text: "Tonight 3 shelters were served.", facts: { sheltersServed: 3, itemsDelivered: { Blankets: 42 }, requestsCovered: 4, claimsLapsed: 2, requestsMissed: 1 } })));
  }
  await page.goto("/");
  await shot(page, "home");
  await page.goto("/tonight/");
  await expect(page.getByTestId("shelter-row").first()).toBeVisible();
  await expect(page.getByTestId("feed-item").first()).toBeVisible();
  await shot(page, "tonight");
  await coordinatorSignIn(page);
  await page.getByRole("navigation", { name: "Coordinator" }).getByRole("link", { name: "Summary" }).click();
  await page.getByRole("button", { name: "Write tonight’s summary" }).click();
  await expect(page.getByRole("table")).toBeVisible({ timeout: 60_000 });
  await shot(page, "c-summary");
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto("/tonight/");
  await expect(page.getByTestId("feed-item").first()).toBeVisible();
  await shot(page, "tonight-desktop");
});

test("05-uncovered", async ({ page }) => {
  if (MOCK) await coordMock(page, { uncovered });
  await page.goto("/uncovered/");
  await expect(page.getByRole("heading", { level: 2 }).first()).toBeVisible();
  await pause(page, 2000);
  await shot(page, "uncovered");
  await save(page, "05-uncovered");
});
