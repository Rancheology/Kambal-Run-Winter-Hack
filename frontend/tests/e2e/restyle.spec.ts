import { test, expect, type Locator, type Page } from "@playwright/test";
import { expectNoSeriousAxe } from "./axe";
import { claimRec, mockApi as volApi, need as vNeed } from "./fixtures";
import { mockApi as coordApi, need as cNeed, signIn, uncovered } from "./coord-fixtures";

type RGBA = [number, number, number, number];
type Probe = { bg: RGBA; fg: RGBA; backdrop: RGBA; ow: number; os: string; oc: RGBA };

// Browser-side: resolves any CSS colour (rgb, oklch, color-mix) through a canvas pixel.
async function probe(loc: Locator): Promise<Probe> {
  return loc.evaluate((el) => {
    const ctx = document.createElement("canvas").getContext("2d", { willReadFrequently: true })!;
    const rgba = (c: string): RGBA => {
      ctx.clearRect(0, 0, 1, 1);
      ctx.fillStyle = "#000";
      ctx.fillStyle = c;
      ctx.fillRect(0, 0, 1, 1);
      const d = ctx.getImageData(0, 0, 1, 1).data;
      return [d[0], d[1], d[2], d[3] / 255];
    };
    let backdrop: RGBA = [255, 255, 255, 1];
    for (let n: Element | null = el.parentElement ?? el; n; n = n.parentElement) {
      const c = rgba(getComputedStyle(n).backgroundColor);
      if (c[3] > 0.99) { backdrop = c; break; }
    }
    // own background if opaque, else the nearest opaque ancestor
    const own = rgba(getComputedStyle(el).backgroundColor);
    const s = getComputedStyle(el);
    return { bg: own, fg: rgba(s.color), backdrop, ow: parseFloat(s.outlineWidth), os: s.outlineStyle, oc: rgba(s.outlineColor) };
    type RGBA = [number, number, number, number];
  });
}

const lin = (v: number) => ((v /= 255) <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
const lum = (c: RGBA) => 0.2126 * lin(c[0]) + 0.7152 * lin(c[1]) + 0.0722 * lin(c[2]);
const ratio = (a: RGBA, b: RGBA) => {
  const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p);
  return (x + 0.05) / (y + 0.05);
};
const hsl = ([r, g, b]: RGBA) => {
  const [R, G, B] = [r / 255, g / 255, b / 255];
  const mx = Math.max(R, G, B), mn = Math.min(R, G, B), d = mx - mn, l = (mx + mn) / 2;
  const s = d === 0 ? 0 : d / (1 - Math.abs(2 * l - 1));
  let h = d === 0 ? 0 : mx === R ? ((G - B) / d) % 6 : mx === G ? (B - R) / d + 2 : (R - G) / d + 4;
  h = (h * 60 + 360) % 360;
  return { h, s };
};

const noHScroll = (p: Page) => p.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth);
const joinV = async (p: Page) => {
  await p.goto("/v/");
  await p.getByLabel("First name").fill("Aman");
  await p.getByRole("button", { name: "Start" }).click();
  await expect(p.getByRole("link", { name: "Open needs" })).toHaveAttribute("aria-current", "page");
};

const bigNeed = vNeed({ total: 8000, remaining: 8000 });
const views: Record<string, (p: Page) => Promise<void>> = {
  "v needs": async (p) => {
    await volApi(p, { needs: [bigNeed] });
    await joinV(p);
    await expect(p.getByRole("heading", { name: /Blankets/ })).toBeVisible();
  },
  "v my runs": async (p) => {
    await volApi(p, { needs: [bigNeed], runs: [{ claim: claimRec(), need: vNeed() }] });
    await joinV(p);
    await p.getByRole("link", { name: "My runs" }).click();
    await expect(p.getByRole("button", { name: "Delivered" })).toBeVisible();
  },
  "coordinator intake": async (p) => {
    await coordApi(p, { needs: [cNeed({ total: 8000, remaining: 2000, pending: 3000, delivered: 3000 })] });
    await signIn(p);
    await expect(p.getByRole("button", { name: "Read request" })).toBeVisible();
  },
  "coordinator board": async (p) => {
    await coordApi(p, { needs: [cNeed({ total: 8000, remaining: 2000, pending: 3000, delivered: 3000 })] });
    await signIn(p);
    await p.getByRole("link", { name: "Board" }).click();
    await expect(p.getByText(/Shelter B/).first()).toBeVisible();
  },
  "coordinator summary": async (p) => {
    await coordApi(p);
    await signIn(p);
    await p.getByRole("navigation", { name: "Coordinator" }).getByRole("link", { name: "Summary" }).click();
    await expect(p.getByRole("button", { name: "Write tonight’s summary" })).toBeVisible();
  },
  uncovered: async (p) => {
    const u = structuredClone(uncovered);
    u[0].needs[0].remaining = 8000;
    await coordApi(p, { uncovered: u });
    await p.goto("/uncovered/");
    await expect(p.getByText("8,000 left")).toBeVisible();
  },
};

for (const [name, setup] of Object.entries(views)) {
  test.describe(name, () => {
    test.beforeEach(async ({ page }) => {
      await page.emulateMedia({ reducedMotion: "reduce" });
      await setup(page);
    });

    test("body is dark navy", async ({ page }) => {
      const b = await probe(page.locator("body"));
      expect(b.bg[3], "body background must be opaque").toBeGreaterThan(0.99);
      expect(lum(b.bg)).toBeLessThan(0.1);
    });

    test("every button and link is at least 44px tall", async ({ page }) => {
      const small = await page.evaluate(() =>
        [...document.querySelectorAll<HTMLElement>("a, button, [role=button]")]
          .filter((e) => e.getClientRects().length && getComputedStyle(e).visibility !== "hidden")
          .map((e) => ({ t: (e.innerText || e.getAttribute("aria-label") || e.tagName).trim().slice(0, 30), h: e.getBoundingClientRect().height, inline: !!e.closest("p") && getComputedStyle(e).display === "inline" }))
          .filter((x) => x.h < 43.5),
      );
      const inline = small.filter((x) => x.inline);
      if (inline.length) test.info().annotations.push({ type: "inline-link-skipped", description: JSON.stringify(inline) });
      expect(small.filter((x) => !x.inline)).toEqual([]);
    });

    test("no serious axe violations", async ({ page }) => {
      await expectNoSeriousAxe(page);
    });

    test("no horizontal scroll (360)", async ({ page }, info) => {
      test.skip(info.project.name !== "mobile-360", "360px only");
      expect(await noHScroll(page)).toBe(true);
    });
  });
}

test.describe("v needs details", () => {
  test.beforeEach(async ({ page }) => { await views["v needs"](page); });

  test("card is light, Claim is amber with dark text", async ({ page }) => {
    const title = await probe(page.getByRole("heading", { name: /Blankets/ }));
    expect(lum(title.bg[3] > 0.99 ? title.bg : title.backdrop)).toBeGreaterThan(0.8);
    const btn = await probe(page.getByRole("button", { name: /^Claim \d+/ }));
    const { h, s } = hsl(btn.bg);
    expect(h).toBeGreaterThanOrEqual(25);
    expect(h).toBeLessThanOrEqual(45);
    expect(s).toBeGreaterThan(0.6);
    expect(ratio(btn.fg, btn.bg)).toBeGreaterThanOrEqual(4.5);
  });

  test("Hindi word in brackets and Indian grouping", async ({ page }) => {
    await expect(page.getByText("(कंबल)").first()).toBeVisible();
    const text = await page.locator("body").innerText();
    expect(text).toContain("8,000");
    expect(text).not.toMatch(/\b8000\b/);
  });

  test("keyboard focus ring on Claim (card) and nav link (navy)", async ({ page }) => {
    for (const [target, backdropLight] of [[page.getByRole("button", { name: /^Claim \d+/ }), true], [page.getByRole("link", { name: "Open needs" }), false]] as const) {
      await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
      let ok = false;
      for (let i = 0; i < 40 && !ok; i++) {
        await page.keyboard.press("Tab");
        ok = await target.evaluate((e) => e === document.activeElement);
      }
      expect(ok, "reachable by Tab").toBe(true);
      const p = await probe(target);
      expect(p.os).not.toBe("none");
      expect(p.ow).toBeGreaterThanOrEqual(2);
      expect(ratio(p.oc, p.backdrop)).toBeGreaterThanOrEqual(3);
      expect(lum(p.backdrop) > 0.5).toBe(backdropLight);
    }
  });
});

test.describe("other pages", () => {
  test("intake submit is amber with dark text", async ({ page }) => {
    await views["coordinator intake"](page);
    const btn = await probe(page.getByRole("button", { name: "Read request" }));
    const { h, s } = hsl(btn.bg);
    expect(h).toBeGreaterThanOrEqual(25);
    expect(h).toBeLessThanOrEqual(45);
    expect(s).toBeGreaterThan(0.6);
    expect(ratio(btn.fg, btn.bg)).toBeGreaterThanOrEqual(4.5);
  });

  test("board card is light and groups 8,000", async ({ page }) => {
    await views["coordinator board"](page);
    const t = await probe(page.getByText(/Shelter B/).first());
    expect(lum(t.bg[3] > 0.99 ? t.bg : t.backdrop)).toBeGreaterThan(0.8);
    const text = await page.locator("body").innerText();
    expect(text).toContain("8,000");
    expect(text).not.toMatch(/\b8000\b/);
  });

  test("uncovered: card is light, Hindi word in brackets", async ({ page }) => {
    await views.uncovered(page);
    const t = await probe(page.getByRole("heading", { name: "Shelter A (simulated)" }));
    expect(lum(t.bg[3] > 0.99 ? t.bg : t.backdrop)).toBeGreaterThan(0.8);
    await expect(page.getByText("(कंबल)").first()).toBeVisible();
    expect(await page.locator("body").innerText()).not.toMatch(/\b8000\b/);
  });
});
