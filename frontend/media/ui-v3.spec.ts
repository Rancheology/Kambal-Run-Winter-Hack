import { test, expect, type Page } from "@playwright/test";
import path from "node:path";
import { mockApi as coordMock, KEY, need as coordNeed, shelters, hinglish } from "../tests/e2e/coord-fixtures";
import { mockApi as volMock, claimRec, need as volNeed, API, json } from "../tests/e2e/fixtures";

const OUT = path.resolve(__dirname, process.env.OUT ?? "../../docs/media/ui-v3");
const min = (m: number) => new Date(Date.now() + m * 60000).toISOString();
const claim = (id: string, name: string, qty: number, status: string, ago: number) =>
  ({ claimId: id, volunteerId: `v-${id}`, volunteerName: name, qty, status, claimedAt: min(-ago), expiresAt: min(10 - ago) });

// Three shelters; the first closes in 40 min (red chip) and has a lapsed claim.
const tonight = [
  coordNeed({ needId: "n1", shelterId: "s1", shelterName: "Shelter A (simulated)", shelterArea: "Kashmere Gate", total: 30, remaining: 8, originalText: "30 kambal chahiye", pending: 7, delivered: 15, deadline: min(40),
    claims: { c1: claim("c1", "Aman", 15, "DELIVERED", 30), c2: claim("c2", "Riya", 7, "CLAIMED", 2), c3: claim("c3", "Fatima", 5, "LAPSED", 12) } }),
  coordNeed({ needId: "n2", shelterId: "s2", shelterName: "Shelter B (simulated)", shelterArea: "Nizamuddin", item: "jacket_child", itemLabel: "Jackets", forWhom: "children", total: 10, remaining: 10, pending: 0, delivered: 0, originalText: "10 bachon ke jacket chahiye", deadline: min(150), claims: {} }),
  coordNeed({ needId: "n3", shelterId: "s3", shelterName: "Shelter C (simulated)", shelterArea: "Okhla", total: 20, remaining: 0, pending: 0, delivered: 20, deadline: min(300),
    claims: { c4: claim("c4", "Aman", 20, "DELIVERED", 40) } }),
];
const needsOnly = [volNeed()];
// Uncovered rows match tonight's first two needs so the progress bars line up.
const uncoveredRows = [tonight[0], tonight[1]].map((n) => ({
  shelter: { shelterId: n.shelterId, name: n.shelterName, area: n.shelterArea },
  needs: [{ needId: n.needId, item: n.item, itemLabel: n.itemLabel, remaining: n.remaining, deadline: n.deadline, minutesLeft: Math.floor((Date.parse(n.deadline) - Date.now()) / 60000) }],
}));
const summary = { text: "Tonight 3 shelters were served. 42 blankets reached the shelters and 4 requests were covered. 2 claims lapsed and went back on the board; 1 request was missed.", facts: { sheltersServed: 3, itemsDelivered: { Blankets: 42 }, requestsCovered: 4, claimsLapsed: 2, requestsMissed: 1 } };

const sizes = [{ w: 360, h: 800 }, { w: 1440, h: 900 }];
const shot = async (page: Page, name: string, fast = false) => {
  if (!fast) {
    await page.waitForLoadState("networkidle", { timeout: 5000 }).catch(() => {}); // map tiles; fine if blocked
    await page.waitForTimeout(500);
  }
  await page.screenshot({ path: path.join(OUT, `${name}-${page.viewportSize()!.width}.png`), scale: "css", fullPage: true });
};

async function join(page: Page) {
  await page.goto("/v/");
  await page.getByLabel("First name").fill("Aman");
  await page.getByRole("button", { name: "Start" }).click();
  await expect(page.getByRole("link", { name: "Open needs" })).toHaveAttribute("aria-current", "page");
}
async function coordSignIn(page: Page) {
  await page.goto("/coordinator/");
  await page.getByLabel("Coordinator passcode").fill(KEY);
  await page.getByRole("button", { name: "Continue" }).click();
  await page.getByLabel("Caretaker's message").waitFor();
}
async function readRequest(page: Page) {
  await page.getByLabel("Shelter").selectOption({ label: shelters[0].name });
  await page.getByLabel("Caretaker's message").fill("30 kambal aur 10 bachon ke jacket chahiye, 11 baje tak");
  await page.getByRole("button", { name: "Read request" }).click();
}

for (const { w, h } of sizes) {
  test.describe(`${w}px`, () => {
    test.use({ viewport: { width: w, height: h } });

    test("home, tonight", async ({ page }) => {
      await volMock(page, { needs: tonight });
      await page.goto("/");
      await expect(page.getByText("Shelters in this demo are simulated.")).toBeVisible();
      await page.waitForTimeout(1000);
      await shot(page, "home");
      await page.goto("/tonight/");
      await expect(page.getByTestId("shelter-row").first()).toBeVisible();
      await expect(page.getByText("Reopened automatically")).toBeVisible();
      await page.waitForTimeout(1000);
      await shot(page, "tonight");
    });

    test("volunteer", async ({ page }) => {
      await volMock(page, { needs: needsOnly, runs: [{ claim: claimRec(), need: needsOnly[0] }, { claim: claimRec({ claimId: "c2", qty: 5, status: "DELIVERED" }), need: needsOnly[0] }] });
      await page.goto("/v/");
      await shot(page, "v-join");
      await join(page);
      await expect(page.getByRole("heading", { name: /Blankets/ }).first()).toBeVisible();
      await shot(page, "v-needs");
      await page.getByRole("button", { name: /^Claim/ }).first().click();
      await expect(page.getByText(/Thank you, Aman/).first()).toBeVisible();
      await shot(page, "v-claimed-toast");
      await page.getByRole("link", { name: "My runs" }).click();
      await expect(page.getByText(/Window closes in/).first()).toBeVisible();
      await expect(page.getByText("Delivered", { exact: true }).first()).toBeVisible();
      await page.waitForTimeout(4500); // let the toast go
      await shot(page, "v-mine");
    });

    test("coordinator", async ({ page }) => {
      await coordMock(page, { needs: tonight, intake: { status: 200, body: hinglish, delayMs: 3000 } });
      await page.route(`${API}/summary`, (r) => r.request().method() === "OPTIONS"
        ? r.fulfill({ status: 204, headers: { "access-control-allow-origin": "*", "access-control-allow-headers": "*", "access-control-allow-methods": "*" } })
        : r.fulfill(json(200, summary)));
      await page.goto("/coordinator/");
      await shot(page, "c-passcode");
      await coordSignIn(page);
      await readRequest(page);
      await expect(page.getByText("Reading the message…")).toBeVisible();
      await shot(page, "c-intake-reading", true); // no waits: the 3 s intake delay would end first
      await expect(page.getByText("Read by Amazon Nova").first()).toBeVisible();
      await shot(page, "c-intake-drafts");
      await page.getByRole("link", { name: "Board" }).click();
      await expect(page.getByText(/Blankets/).first()).toBeVisible();
      await shot(page, "c-board");
      await page.getByRole("link", { name: "Summary" }).click();
      await page.getByRole("button", { name: "Write tonight’s summary" }).click();
      await expect(page.getByRole("table")).toBeVisible();
      await shot(page, "c-summary");
    });

    test("uncovered", async ({ page }) => {
      await coordMock(page, { needs: tonight, uncovered: uncoveredRows });
      await page.goto("/uncovered/");
      await expect(page.getByText("Join to claim").first()).toBeVisible();
      await shot(page, "uncovered-guest");
      await page.evaluate(() => localStorage.setItem("kambal-volunteer", JSON.stringify({ id: "vol-1", name: "Aman" })));
      await page.goto("/uncovered/");
      await expect(page.getByRole("button", { name: /^Claim All/ }).first()).toBeVisible();
      await shot(page, "uncovered");
      await page.unroute(`${API}/**`);
      await coordMock(page, { uncovered: [] });
      await page.goto("/uncovered/");
      await expect(page.getByText("Every shelter is covered for tonight.")).toBeVisible();
      await shot(page, "uncovered-empty");
    });
  });
}
