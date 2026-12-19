import type { Page, Route } from "@playwright/test";

export const API = "https://api.test";
export const KEY = "right-key";
export const STORE = "kr-coordinator-key";

export const shelters = [
  { shelterId: "s1", name: "Shelter A (simulated)", area: "Kashmere Gate" },
  { shelterId: "s2", name: "Shelter B (simulated)", area: "Nizamuddin" },
];

export const hinglish = {
  draftId: "d-1",
  language: "hinglish",
  needs: [
    { item: "blanket", itemLabel: "Blankets", quantity: 30, forWhom: null, deadline: "2026-12-19T23:00:00+05:30", confidence: "high" },
    { item: "jacket_child", itemLabel: "Jackets", quantity: 10, forWhom: "children", deadline: "2026-12-19T23:00:00+05:30", confidence: "medium" },
  ],
  questions: ["Are the jackets for boys or girls?"],
};

const iso = (min: number) => new Date(Date.now() + min * 60000).toISOString();

export const need = (o: Record<string, unknown> = {}) => ({
  needId: "n1", shelterId: "s1", shelterName: "Shelter B (simulated)", shelterArea: "Nizamuddin", nightId: "2026-12-19",
  item: "blanket", itemLabel: "Blankets", forWhom: null, total: 30, remaining: 10, pending: 10, delivered: 10,
  deadline: iso(150), originalText: "x", language: "english", createdAt: iso(-10), status: "OPEN", pastDeadline: false,
  claims: {
    c1: { claimId: "c1", volunteerId: "v1", volunteerName: "Aman", qty: 10, status: "DELIVERED", claimedAt: iso(-8), expiresAt: iso(-6) },
    c2: { claimId: "c2", volunteerId: "v2", volunteerName: "Riya", qty: 10, status: "CLAIMED", claimedAt: iso(-3), expiresAt: iso(10) },
    c3: { claimId: "c3", volunteerId: "v3", volunteerName: "Karan", qty: 5, status: "LAPSED", claimedAt: iso(-9), expiresAt: iso(-7) },
  },
  ...o,
});

export const uncovered = [
  { shelter: shelters[0], needs: [{ needId: "n1", item: "blanket", itemLabel: "Blankets", remaining: 20, deadline: iso(45), minutesLeft: 45 }] },
  { shelter: shelters[1], needs: [{ needId: "n2", item: "jacket", itemLabel: "Jackets", remaining: 7, deadline: iso(300), minutesLeft: 300 }] },
];

type Body = { draftId: string; needs: { quantity: number; [k: string]: unknown }[]; [k: string]: unknown };
export type Mock = {
  /** JSON bodies of POST /needs that carried a draftId (not the passcode probe) */
  approvals: Body[];
  /** all x-coordinator-key values seen */
  keys: (string | undefined)[];
  intakeBodies: Body[];
};

type Opts = {
  intake?: { status: number; body: unknown; delayMs?: number } | (() => { status: number; body: unknown });
  needs?: unknown[];
  uncovered?: unknown[];
};

const cors = { "access-control-allow-origin": "*", "access-control-allow-headers": "*", "access-control-allow-methods": "*" };

/** Mocks https://api.test/**. Opts are read live so tests can mutate the returned `opts`. */
export async function mockApi(page: Page, opts: Opts = {}) {
  const mock: Mock = { approvals: [], keys: [], intakeBodies: [] };
  const json = (r: Route, status: number, body: unknown) =>
    r.fulfill({ status, headers: { ...cors, "content-type": "application/json" }, body: JSON.stringify(body) });
  await page.route(`${API}/**`, async (route) => {
    const req = route.request();
    if (req.method() === "OPTIONS") return route.fulfill({ status: 204, headers: cors });
    const path = new URL(req.url()).pathname;
    const key = req.headers()["x-coordinator-key"];
    if (key !== undefined) mock.keys.push(key);
    if (req.method() === "GET" && path === "/weather") return json(route, 200, { city: "Delhi", tempC: 4.2, feelsLikeC: 1.8, description: "haze", updatedAt: new Date().toISOString() });
    if (req.method() === "GET" && path === "/shelters") return json(route, 200, shelters);
    if (req.method() === "GET" && path === "/needs") return json(route, 200, opts.needs ?? []);
    if (req.method() === "GET" && path === "/uncovered") return json(route, 200, opts.uncovered ?? []);
    if (req.method() === "POST" && path === "/intake") {
      if (key !== KEY) return json(route, 401, { error: { code: "UNAUTHORIZED", message: "no" } });
      mock.intakeBodies.push(req.postDataJSON());
      const r = typeof opts.intake === "function" ? opts.intake() : opts.intake ?? { status: 200, body: hinglish };
      const d = "delayMs" in r ? (r.delayMs as number | undefined) : undefined;
      if (d) await new Promise((res) => setTimeout(res, d));
      return json(route, r.status, r.body);
    }
    if (req.method() === "POST" && path === "/needs") {
      if (key !== KEY) return json(route, 401, { error: { code: "UNAUTHORIZED", message: "no" } });
      const body = req.postDataJSON();
      if (!body || !body.draftId || !body.needs?.length) return json(route, 400, { error: { code: "BAD_REQUEST", message: "bad" } });
      mock.approvals.push(body);
      return json(route, 201, { needs: [need()] });
    }
    return json(route, 404, { error: { code: "NOT_FOUND", message: "nf" } });
  });
  return mock;
}

/** Goes to /coordinator, enters the right key, lands on intake. */
export async function signIn(page: Page) {
  await page.goto("/coordinator/");
  await page.getByLabel("Coordinator passcode").fill(KEY);
  await page.getByRole("button", { name: "Continue" }).click();
  await page.getByLabel("Caretaker's message").waitFor();
}
