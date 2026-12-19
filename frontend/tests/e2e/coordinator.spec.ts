import { test, expect } from "@playwright/test";
import { expectNoSeriousAxe } from "./axe";
import { KEY, STORE, hinglish, mockApi, need, signIn } from "./coord-fixtures";

const HINGLISH_MSG = "30 kambal aur 10 bachon ke jacket chahiye, 11 baje tak";
const HINDI_MSG = "हमें आज रात 25 कंबल चाहिए, 10 बजे तक";
const noHScroll = (page: import("@playwright/test").Page) =>
  page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth);

async function readMessage(page: import("@playwright/test").Page, msg: string) {
  await page.getByLabel("Caretaker's message").fill(msg);
  await page.getByRole("button", { name: "Read request" }).click();
}

test.describe("C0 passcode", () => {
  test("wrong key shows inline error and no detail; right key opens intake; key only in sessionStorage", async ({ page }) => {
    await mockApi(page);
    await page.goto("/coordinator/");
    const field = page.getByLabel("Coordinator passcode");
    await expect(field).toBeVisible();
    await field.fill("nope");
    await page.getByRole("button", { name: "Continue" }).click();
    await expect(page.getByRole("alert").filter({ hasText: /passcode/i })).toBeVisible();
    await expect(page.getByLabel("Caretaker's message")).toHaveCount(0);
    await expect(page.getByText(/401|unauthori[sz]ed|stack|exception/i)).toHaveCount(0);

    await field.fill(KEY);
    await page.getByRole("button", { name: "Continue" }).click();
    await expect(page.getByLabel("Caretaker's message")).toBeVisible();
    const s = await page.evaluate((k) => ({ session: sessionStorage.getItem(k), local: JSON.stringify(localStorage) }), STORE);
    expect(s.session).toBe(KEY);
    expect(s.local).not.toContain(KEY);
    expect(page.url()).not.toContain(KEY);
  });
});

test.describe("C1 intake", () => {
  test("shelters labelled simulated; counter updates and caps at 2,000", async ({ page }) => {
    await mockApi(page);
    await signIn(page);
    const opts = await page.getByLabel("Shelter").locator("option").allTextContents();
    expect(opts.length).toBeGreaterThan(0);
    for (const o of opts) expect(o).toContain("(simulated)");
    const ta = page.getByLabel("Caretaker's message");
    await ta.fill("hello");
    await expect(page.getByText("5 / 2,000")).toBeVisible();
    await ta.fill("a".repeat(2500));
    await expect(page.getByText("2,000 / 2,000")).toBeVisible();
    expect((await ta.inputValue()).length).toBe(2000);
  });

  test("reading: button disabled and skeleton visible, then Hinglish drafts, edit, approve", async ({ page }) => {
    const mock = await mockApi(page, { intake: { status: 200, body: hinglish, delayMs: 800 }, needs: [need()] });
    await signIn(page);
    await readMessage(page, HINGLISH_MSG);
    await expect(page.getByRole("button", { name: /Read|Reading/ }).first()).toBeDisabled();
    await expect(page.locator(".animate-pulse").first()).toBeVisible();

    await expect(page.getByText("Read by Amazon Nova")).toHaveCount(2);
    await expect(page.getByText("Original Message (Hinglish)")).toBeVisible();
    await expect(page.getByText("Are the jackets for boys or girls?")).toBeVisible();
    await expect(page.getByLabel("Quantity").first()).toHaveValue("30");
    await expect(page.getByLabel("Quantity").nth(1)).toHaveValue("10");
    await expect(page.getByLabel("For whom").nth(1)).toHaveValue("children");
    await expect(page.getByLabel("Deadline (IST)").first()).toHaveValue("2026-12-19T23:00");

    await page.getByLabel("Quantity").first().fill("35");
    await page.getByRole("button", { name: "Approve" }).click();
    await expect(page.getByText(/^Approved\./)).toBeVisible();
    await expect(page).toHaveURL(/view=board/);
    expect(mock.approvals).toHaveLength(1);
    const body = mock.approvals[0];
    expect(body.draftId).toBe("d-1");
    expect(body.needs).toHaveLength(2);
    expect(body.needs[0]).toMatchObject({ item: "blanket", quantity: 35 });
    expect(body.needs[1]).toMatchObject({ item: "jacket_child", quantity: 10, forWhom: "children" });
    expect(body.needs[0].deadline).toContain("+05:30");
  });

  test("draft with deadline null: card renders, Approve disabled until a time is set", async ({ page }) => {
    const body = { ...hinglish, needs: [{ ...hinglish.needs[0], deadline: null }], questions: ["By what time?"] };
    const mock = await mockApi(page, { intake: { status: 200, body }, needs: [need()] });
    await signIn(page);
    await readMessage(page, HINGLISH_MSG);
    await expect(page.getByText("By what time?")).toBeVisible();
    const when = page.getByLabel("Deadline (IST)");
    await expect(when).toHaveValue("");
    await expect(page.getByRole("button", { name: "Approve" })).toBeDisabled();
    await when.fill("2026-12-19T22:30");
    await page.getByRole("button", { name: "Approve" }).click();
    await expect(page).toHaveURL(/view=board/);
    expect(mock.approvals[0].needs[0].deadline).toBe("2026-12-19T22:30:00+05:30");
  });

  test("Devanagari message shown untransliterated inside lang=hi", async ({ page }) => {
    await mockApi(page, { intake: { status: 200, body: { ...hinglish, language: "hindi" } } });
    await signIn(page);
    await readMessage(page, HINDI_MSG);
    await expect(page.getByText("Read by Amazon Nova").first()).toBeVisible();
    await expect(page.locator('[lang="hi"]', { hasText: HINDI_MSG }).first()).toBeVisible();
  });

  test("Approve disabled while a draft has no quantity", async ({ page }) => {
    const body = { ...hinglish, needs: [{ ...hinglish.needs[0], quantity: null, confidence: "low" }], questions: ["How many blankets?"] };
    await mockApi(page, { intake: { status: 200, body } });
    await signIn(page);
    await readMessage(page, "kambal chahiye");
    await expect(page.getByText("How many blankets?")).toBeVisible();
    await expect(page.getByRole("button", { name: "Approve" })).toBeDisabled();
    await page.getByLabel("Quantity").fill("12");
    await expect(page.getByRole("button", { name: "Approve" })).toBeEnabled();
  });

  test("422 CANNOT_READ opens manual form, message kept, Add item, approve posts with draftId", async ({ page }) => {
    const mock = await mockApi(page, {
      intake: { status: 422, body: { error: { code: "CANNOT_READ", message: "Could not read", draftId: "d-manual" } } },
    });
    await signIn(page);
    await readMessage(page, "kuch bhi");
    await expect(page.getByLabel("Item")).toHaveCount(1);
    await expect(page.getByLabel("Caretaker's message")).toHaveValue("kuch bhi");
    await page.getByRole("button", { name: "Add item" }).click();
    await expect(page.getByLabel("Item")).toHaveCount(2);
    await expect(page.getByRole("button", { name: "Approve" })).toBeDisabled();
    for (const i of [0, 1]) {
      await page.getByLabel("Item").nth(i).fill(i ? "Socks" : "Blankets");
      await page.getByLabel("Quantity").nth(i).fill(String(5 + i));
      await page.getByLabel("Deadline (IST)").nth(i).fill("2026-12-19T22:00");
    }
    await page.getByRole("button", { name: "Approve" }).click();
    await expect(page).toHaveURL(/view=board/);
    expect(mock.approvals[0].draftId).toBe("d-manual");
    expect(mock.approvals[0].needs.map((n) => n.quantity)).toEqual([5, 6]);
  });

  test("Discard clears drafts and keeps the message", async ({ page }) => {
    await mockApi(page);
    await signIn(page);
    await readMessage(page, HINGLISH_MSG);
    await expect(page.getByText("Read by Amazon Nova")).toHaveCount(2);
    await page.getByRole("button", { name: "Discard" }).click();
    await expect(page.getByText("Read by Amazon Nova")).toHaveCount(0);
    await expect(page.getByLabel("Caretaker's message")).toHaveValue(HINGLISH_MSG);
  });

  test("a later 401 returns to the passcode screen with the error", async ({ page }) => {
    await mockApi(page);
    await signIn(page);
    await page.evaluate((k) => sessionStorage.setItem(k, "stale-key"), STORE);
    await page.reload();
    await readMessage(page, HINGLISH_MSG);
    await expect(page.getByLabel("Coordinator passcode")).toBeVisible();
    await expect(page.getByRole("alert").filter({ hasText: /passcode/i })).toBeVisible();
  });

  test("keyboard only: passcode, message, Read request, Approve", async ({ page }) => {
    const mock = await mockApi(page, { needs: [need()] });
    await page.goto("/coordinator/");
    await page.getByLabel("Coordinator passcode").focus();
    await page.keyboard.type(KEY);
    await page.keyboard.press("Enter");
    const ta = page.getByLabel("Caretaker's message");
    await ta.waitFor();
    const tabTo = async (loc: import("@playwright/test").Locator) => {
      for (let i = 0; i < 40 && !(await loc.evaluate((el) => el === document.activeElement)); i++) await page.keyboard.press("Tab");
      await expect(loc).toBeFocused();
    };
    await tabTo(ta);
    await page.keyboard.type(HINGLISH_MSG);
    await tabTo(page.getByRole("button", { name: "Read request" }));
    await page.keyboard.press("Enter");
    await expect(page.getByText("Read by Amazon Nova")).toHaveCount(2);
    await tabTo(page.getByRole("button", { name: "Approve" }));
    await page.keyboard.press("Enter");
    await expect(page).toHaveURL(/view=board/);
    expect(mock.approvals).toHaveLength(1);
  });
});

test.describe("C2 board", () => {
  test("needs show progress line and claims with status words", async ({ page }) => {
    await mockApi(page, { needs: [need()] });
    await signIn(page);
    await page.getByRole("link", { name: "Board" }).click();
    await expect(page.getByText("10 delivered · 10 on the way · 10 left")).toBeVisible();
    await expect(page.getByText(/Shelter B \(simulated\)/).first()).toBeVisible();
    await expect(page.getByText("(simulated) (simulated)")).toHaveCount(0);
    for (const [who, word] of [["Aman", "Delivered"], ["Riya", "On the way"], ["Karan", "Lapsed"]]) {
      await expect(page.getByRole("listitem").filter({ hasText: who }).getByText(word)).toBeVisible();
    }
  });

  test("empty state", async ({ page }) => {
    await mockApi(page, { needs: [] });
    await signIn(page);
    await page.getByRole("link", { name: "Board" }).click();
    await expect(page.getByText("No requests yet tonight. Paste one to start.")).toBeVisible();
  });
});

test.describe("accessibility", () => {
  for (const scheme of ["light", "dark"] as const) {
    test(`axe C0, C1 drafts, C2 (${scheme})`, async ({ page }) => {
      await page.emulateMedia({ colorScheme: scheme, reducedMotion: "reduce" }); // 150ms colour transitions otherwise make axe sample mid-fade
      await mockApi(page, { needs: [need()] });
      await page.goto("/coordinator/");
      await page.getByLabel("Coordinator passcode").waitFor();
      await expectNoSeriousAxe(page);
      await page.getByLabel("Coordinator passcode").fill(KEY);
      await page.getByRole("button", { name: "Continue" }).click();
      await readMessage(page, HINGLISH_MSG);
      await expect(page.getByText("Read by Amazon Nova")).toHaveCount(2);
      await expectNoSeriousAxe(page);
      await page.getByRole("link", { name: "Board" }).click();
      await expect(page.getByText("10 delivered · 10 on the way · 10 left")).toBeVisible();
      await page.mouse.move(0, 0); // avoid axe sampling a hover state
      await expectNoSeriousAxe(page);
    });
  }

  test("no horizontal scroll on C0, C1 with drafts, C2", async ({ page }, info) => {
    test.skip(info.project.name !== "mobile-360", "360px check");
    await mockApi(page, { needs: [need()] });
    await page.goto("/coordinator/");
    await page.getByLabel("Coordinator passcode").waitFor();
    expect(await noHScroll(page)).toBe(true);
    await page.getByLabel("Coordinator passcode").fill(KEY);
    await page.getByRole("button", { name: "Continue" }).click();
    await readMessage(page, HINGLISH_MSG);
    await expect(page.getByText("Read by Amazon Nova")).toHaveCount(2);
    expect(await noHScroll(page)).toBe(true);
    await page.getByRole("link", { name: "Board" }).click();
    await expect(page.getByText("10 delivered · 10 on the way · 10 left")).toBeVisible();
    expect(await noHScroll(page)).toBe(true);
  });
});
