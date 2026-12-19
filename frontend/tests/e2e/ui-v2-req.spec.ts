import { test, expect, type Page } from "@playwright/test";
import { expectNoSeriousAxe } from "./axe";
import { claimRec, mockApi as mockVol, need as volNeed } from "./fixtures";
import { hinglish, mockApi as mockCoord, need as coordNeed, signIn } from "./coord-fixtures";

const MIN = 60_000;
const at = (ms: number) => new Date(Date.now() + ms).toISOString();
const FOOT = "Built on AWS: Amazon Bedrock (Nova), DynamoDB, Step Functions, Lambda, API Gateway, Amplify";

async function join(page: Page) {
  await page.goto("/v/");
  await page.getByLabel("First name").fill("Aman");
  await page.getByRole("button", { name: "Start" }).click();
  await expect(page.getByRole("link", { name: "Open needs" })).toBeVisible();
}
// any CSS colour -> [r,g,b] via canvas (computed style may be oklch/lab)
const rgb = (page: Page, sel: string, prop: "color" | "backgroundColor" | "borderTopColor") =>
  page.locator(sel).first().evaluate((el, p) => {
    const c = document.createElement("canvas").getContext("2d")!;
    c.fillStyle = "#000"; c.fillStyle = getComputedStyle(el)[p as "color"]; c.fillRect(0, 0, 1, 1);
    return Array.from(c.getImageData(0, 0, 1, 1).data.slice(0, 3));
  }, prop);
const hue = ([r, g, b]: number[]) => {
  const mx = Math.max(r, g, b), mn = Math.min(r, g, b), d = mx - mn;
  if (!d) return -1;
  const h = mx === r ? ((g - b) / d) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return (h * 60 + 360) % 360;
};
const lin = (v: number) => ((v /= 255) <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
const lum = ([r, g, b]: number[]) => 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b); // WCAG relative luminance
const noHScroll = (p: Page) => p.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth);
const statVals = (p: Page) =>
  p.locator("section[aria-label=\"Tonight's totals\"] .card").evaluateAll((cs) => cs.map((c) => c.querySelector(".sr-only")?.textContent ?? ""));

const WANT = ["1,00,240", "30,100", "30,080", "40,060"]; // needed, on the way, delivered, uncovered
const totalsNeeds = () => [
  volNeed({ needId: "n1", total: 100000, remaining: 40000, pending: 30000, delivered: 30000 }),
  volNeed({ needId: "n2", shelterId: "s2", total: 240, remaining: 60, pending: 100, delivered: 80 }),
];

test("1 My runs shows shelter name once", async ({ page }) => {
  await mockVol(page, { needs: [volNeed()], runs: [{ claim: claimRec({ qty: 2 }), need: volNeed() }] });
  await join(page);
  await page.getByRole("link", { name: "My runs" }).click();
  await expect(page.getByText("Shelter B (simulated)").first()).toBeVisible();
  expect(await page.locator("body").innerText()).not.toContain("(simulated) (simulated)");
});

test("2 plurals: singular on My runs, /tonight feed, coordinator board", async ({ page }) => {
  const n = volNeed({ claims: { c1: claimRec({ qty: 1 }) } });
  await mockVol(page, { needs: [n], runs: [{ claim: claimRec({ qty: 1 }), need: n }] });
  await join(page);
  await page.getByRole("link", { name: "My runs" }).click();
  await expect(page.getByText(/\b1 blanket\b/).first()).toBeVisible();
  expect(await page.locator("body").innerText()).not.toContain("1 Blankets");
  await page.goto("/tonight/");
  await expect(page.getByTestId("feed-item").getByText(/\b1 blanket\b/)).toBeVisible();
  expect(await page.locator("body").innerText()).not.toContain("1 Blankets");
});
test("2 plurals: coordinator board rows", async ({ page }) => {
  const cn = coordNeed({ claims: { c1: { claimId: "c1", volunteerId: "v1", volunteerName: "Aman", qty: 1, status: "CLAIMED", claimedAt: at(-3 * MIN), expiresAt: at(10 * MIN) } } });
  await mockCoord(page, { needs: [cn] });
  await signIn(page);
  await page.getByRole("link", { name: "Board" }).click();
  const row = page.getByRole("listitem").filter({ hasText: "Aman" });
  await expect(row).toBeVisible();
  await expect(row).toContainText(/\b1 blanket(?!s)/);
  expect(await page.locator("body").innerText()).not.toContain("1 Blankets");
});

test("3 home and /tonight show the same totals, also after client-side navigation", async ({ page }) => {
  await mockVol(page, { needs: totalsNeeds() });
  await page.goto("/");
  await expect.poll(() => statVals(page)).toEqual(WANT);
  await page.getByRole("link", { name: "Tonight (Live)", exact: true }).first().click();
  await expect(page).toHaveURL(/\/tonight/);
  await expect.poll(() => statVals(page)).toEqual(WANT);
  await page.getByRole("link", { name: "Kambal Run" }).click();
  await expect(page).not.toHaveURL(/\/tonight/);
  await expect.poll(() => statVals(page)).toEqual(WANT);
});

test("4 need card: item title, '1 left of 3'", async ({ page }) => {
  await mockVol(page, { needs: [volNeed({ total: 3, remaining: 1 })] });
  await join(page);
  await expect(page.getByRole("heading", { name: "Blankets (कंबल)" })).toBeVisible();
  await expect(page.getByText("1 left of 3")).toBeVisible();
});

test("5 dark card, light text, amber Claim button with dark text", async ({ page }) => {
  await mockVol(page, { needs: [volNeed()] });
  await join(page);
  const hd = ":is(h2,h3):has-text('Blankets')";
  await expect(page.locator(hd).first()).toBeVisible();
  expect(lum(await rgb(page, `.card:has(${hd})`, "backgroundColor"))).toBeLessThan(0.1);
  expect(lum(await rgb(page, hd, "color"))).toBeGreaterThan(0.7);
  const btn = "button[aria-label^='Claim']";
  const bg = await rgb(page, btn, "backgroundColor"), fg = await rgb(page, btn, "color");
  expect(hue(bg), `bg ${bg}`).toBeGreaterThan(25);
  expect(hue(bg)).toBeLessThan(55);
  expect(lum(bg)).toBeGreaterThan(0.4);
  expect(lum(fg)).toBeLessThan(0.25);
});

test("6 stat colours by meaning; count-up ends on the en-IN total", async ({ page }) => {
  await mockVol(page, { needs: totalsNeeds() });
  await page.goto("/tonight/");
  await page.waitForTimeout(1500);
  expect(await statVals(page)).toEqual(WANT);
  const hs: number[] = [];
  for (let i = 0; i < 4; i++) hs.push(hue(await page.locator("section[aria-label=\"Tonight's totals\"] .card").nth(i).locator("p").evaluate((el) => {
    const c = document.createElement("canvas").getContext("2d")!;
    c.fillStyle = "#000"; c.fillStyle = getComputedStyle(el).color; c.fillRect(0, 0, 1, 1);
    return Array.from(c.getImageData(0, 0, 1, 1).data.slice(0, 3));
  })));
  expect(new Set(hs).size).toBe(4);
  const [needed, way, del, unc] = hs;
  expect(needed, "needed amber").toBeGreaterThanOrEqual(30);
  expect(needed).toBeLessThanOrEqual(55);
  expect(way, "on the way orange").toBeGreaterThanOrEqual(15);
  expect(way).toBeLessThanOrEqual(35);
  expect(way).toBeLessThan(needed);
  expect(del, "delivered green").toBeGreaterThanOrEqual(90);
  expect(del).toBeLessThanOrEqual(170);
  expect(unc === -1 || unc < 15 || unc > 340, `uncovered red, hue ${unc}`).toBe(true);
});

test("7 header nav, aria-current, Live text", async ({ page }) => {
  await mockVol(page, { needs: totalsNeeds() });
  const links = [["Tonight (Live)", "/tonight"], ["Volunteer", "/v"], ["Coordinator", "/coordinator"], ["Uncovered", "/uncovered"]];
  for (const [label, href] of links) {
    await page.goto(href + "/");
    const nav = page.getByRole("navigation", { name: "Main" });
    for (const [l, h] of links)
      await expect(nav.getByRole("link", { name: l, exact: true })).toHaveAttribute("href", new RegExp(`^${h}/?$`));
    await expect(nav.getByRole("link", { name: label, exact: true })).toHaveAttribute("aria-current", "page");
    await expect(nav.locator("[aria-current=page]")).toHaveCount(1);
  }
  await page.goto("/tonight/");
  await expect(page.getByText(/^Updated \d+s ago$/)).toBeVisible();
});

for (const path of ["/", "/tonight/", "/v/", "/coordinator/", "/uncovered/"])
  test(`8 footer on ${path}`, async ({ page }) => {
    await mockCoord(page, { needs: [], uncovered: [] });
    await page.goto(path);
    await expect(page.getByText(FOOT)).toBeVisible();
    await expect(page.getByText("Shelters in this demo are simulated.").first()).toBeVisible();
  });

const shelters3 = ["s1", "s2", "s3"].map((id, i) => ({
  shelter: { shelterId: id, name: `Shelter ${id}`, area: "Area" },
  needs: [{ needId: `n${i}`, item: "blanket", itemLabel: "Blankets", remaining: 5, deadline: at(3 * 60 * MIN), minutesLeft: 180 }],
}));
const needs3 = () => [1, 2, 3].map((i) => volNeed({ needId: `n${i}`, shelterId: `s${i}`, shelterName: `Shelter ${i}` }));
const rect = (p: Page, sel: string) => p.locator(sel).evaluateAll((els) => els.map((e) => { const r = e.getBoundingClientRect(); return [Math.round(r.left), Math.round(r.top)]; }));
const NEEDCARD = ".card:has(button[aria-label^='Claim'])";
const UNCCARD = ".card:has(h3)";

test("9 desktop grid /v and /uncovered: side by side at 1440", async ({ page }, info) => {
  test.skip(info.project.name !== "desktop", "1440 check");
  await page.setViewportSize({ width: 1440, height: 900 });
  await mockVol(page, { needs: needs3() });
  await join(page);
  await expect(page.locator(NEEDCARD)).toHaveCount(3);
  const t = await rect(page, NEEDCARD);
  expect(t.filter(([, y]) => y === t[0][1]).length, `/v ${JSON.stringify(t)}`).toBeGreaterThanOrEqual(2);
  await page.unrouteAll();
  await mockCoord(page, { uncovered: shelters3 });
  await page.goto("/uncovered/");
  await expect(page.getByRole("heading", { name: "Shelter s3" })).toBeVisible();
  // v3: urgent cards stack in a main column with the map/guide sidebar beside them
  const [[cx]] = await rect(page, "article.card");
  const [[ax]] = await rect(page, "aside");
  expect(ax, "sidebar right of the cards").toBeGreaterThan(cx + 400);
});

test("9 mobile grid /v and /uncovered: one column at 360", async ({ page }, info) => {
  test.skip(info.project.name !== "mobile-360", "360 check");
  await mockVol(page, { needs: needs3() });
  await join(page);
  await expect(page.locator(NEEDCARD)).toHaveCount(3);
  expect(new Set((await rect(page, NEEDCARD)).map(([x]) => x)).size).toBe(1);
  await page.unrouteAll();
  await mockCoord(page, { uncovered: shelters3 });
  await page.goto("/uncovered/");
  await expect(page.getByRole("heading", { name: "Shelter s3" })).toBeVisible();
  expect(new Set((await rect(page, UNCCARD)).map(([x]) => x)).size).toBe(1);
});

test("10 countdown chip red under 1 hour only", async ({ page }) => {
  const sh = (id: string, min: number) => ({
    shelter: { shelterId: id, name: `Shelter ${id}`, area: "A" },
    needs: [{ needId: id, item: "blanket", itemLabel: "Blankets", remaining: 5, deadline: at(min * MIN + 30_000), minutesLeft: min }],
  });
  await mockCoord(page, { uncovered: [sh("short", 30), sh("long", 240)] });
  await page.goto("/uncovered/");
  await expect(page.getByText(/^\d+ min left$/)).toBeVisible();
  const colors = async (txt: RegExp) => {
    const g = (prop: string) => page.getByText(txt).evaluate((el, pr) => {
      const c = document.createElement("canvas").getContext("2d")!;
      c.fillStyle = "#000"; c.fillStyle = getComputedStyle(el)[pr as "color"]; c.fillRect(0, 0, 1, 1);
      return Array.from(c.getImageData(0, 0, 1, 1).data.slice(0, 3));
    }, prop);
    return [await g("color"), await g("borderTopColor")];
  };
  const red = ([r, g, b]: number[]) => r > 150 && r > g * 1.6 && r > b * 1.6;
  const short = await colors(/^\d+ min left$/), long = await colors(/^\d+ h \d+ min left$/);
  expect(short.some(red), `short ${short}`).toBe(true);
  expect(long.some(red), `long ${long}`).toBe(false);
});

test("11 toast after claim and after Delivered", async ({ page }) => {
  const n = volNeed();
  await mockVol(page, { needs: [n], runs: [{ claim: claimRec(), need: n }] });
  await join(page);
  const toast = page.locator("[aria-live=polite] p");
  await page.getByRole("button", { name: /^Claim/ }).click();
  await expect(toast).toBeVisible();
  await page.getByRole("link", { name: "My runs" }).click();
  await page.waitForTimeout(4500);
  await expect(toast).toHaveCount(0);
  await page.getByRole("button", { name: /^Delivered/ }).click();
  await expect(toast).toBeVisible();
});

test("12 coordinator intake: skeletons, original + language tag, Nova badge", async ({ page }) => {
  await mockCoord(page, { intake: { status: 200, body: hinglish, delayMs: 2000 } });
  await signIn(page);
  await page.getByLabel("Caretaker's message").fill("30 kambal chahiye");
  await page.getByRole("button", { name: "Read request" }).click();
  await expect(page.locator(".animate-pulse").first()).toBeVisible();
  await expect(page.getByText("Read by Amazon Nova")).toHaveCount(2, { timeout: 6000 });
  await expect(page.getByText("Hinglish", { exact: true })).toBeVisible();
  await expect(page.getByText("30 kambal chahiye").first()).toBeVisible();
});

test("12 intake two columns at 1440", async ({ page }, info) => {
  test.skip(info.project.name !== "desktop", "1440 check");
  await page.setViewportSize({ width: 1440, height: 900 });
  await mockCoord(page, {});
  await signIn(page);
  await page.getByLabel("Caretaker's message").fill("30 kambal chahiye");
  await page.getByRole("button", { name: "Read request" }).click();
  await expect(page.getByText("Read by Amazon Nova").first()).toBeVisible();
  const o = (await page.locator("section", { hasText: "Original message" }).last().boundingBox())!;
  const d = (await page.getByText("Read by Amazon Nova").first().locator("xpath=ancestor::*[contains(@class,'card')][1]").boundingBox())!;
  expect(Math.abs(o.x - d.x)).toBeGreaterThan(100);
  expect(o.y < d.y + d.height && d.y < o.y + o.height, `o=${JSON.stringify(o)} d=${JSON.stringify(d)}`).toBe(true);
});

test("13 /tonight: LAPSED shows 'Reopened automatically', CLAIMED does not", async ({ page }) => {
  const mk = (status: string) => volNeed({ claims: { c1: claimRec({ status, volunteerName: "Asha" }) } });
  const m = { needs: [mk("CLAIMED")] as unknown[] };
  await mockVol(page, m);
  await page.goto("/tonight/");
  await expect(page.getByTestId("feed-item")).toHaveCount(1);
  await expect(page.getByText("Reopened automatically")).toHaveCount(0);
  m.needs = [mk("LAPSED")];
  await page.goto("/tonight/");
  await expect(page.getByTestId("feed-item").getByText("Reopened automatically")).toBeVisible();
});

test("14 no horizontal scroll at 360 and no serious axe", async ({ page }, info) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  const m360 = info.project.name === "mobile-360";
  const check = async (url: string, ready: () => Promise<void>) => {
    await page.goto(url);
    await ready();
    if (m360) expect(await noHScroll(page), `hscroll ${url}`).toBe(true);
    await expectNoSeriousAxe(page);
  };
  await mockCoord(page, { needs: [coordNeed()], uncovered: shelters3 });
  await check("/", () => expect(page.getByText(FOOT)).toBeVisible());
  await check("/tonight/", () => expect(page.getByTestId("shelter-row").first()).toBeVisible());
  await check("/uncovered/", () => expect(page.getByText("Shelter s3")).toBeVisible());
  await check("/v/", () => expect(page.getByLabel("First name")).toBeVisible());
  await check("/coordinator/", () => expect(page.getByLabel("Coordinator passcode")).toBeVisible());
  await signIn(page);
  if (m360) expect(await noHScroll(page), "hscroll intake").toBe(true);
  await expectNoSeriousAxe(page);
  await page.getByLabel("Caretaker's message").fill("30 kambal chahiye");
  await page.getByRole("button", { name: "Read request" }).click();
  await expect(page.getByText("Read by Amazon Nova").first()).toBeVisible();
  if (m360) expect(await noHScroll(page), "hscroll drafts").toBe(true);
  await expectNoSeriousAxe(page);
  await page.getByRole("link", { name: "Board" }).click();
  await expect(page.getByText("Aman").first()).toBeVisible();
  if (m360) expect(await noHScroll(page), "hscroll board").toBe(true);
  await expectNoSeriousAxe(page);
});
