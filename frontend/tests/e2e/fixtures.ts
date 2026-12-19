import type { Page } from "@playwright/test";

export const API = "https://api.test";

const future = (ms: number) => new Date(Date.now() + ms).toISOString();

export const claimRec = (over: Record<string, unknown> = {}) => ({
  claimId: "c1",
  volunteerId: "vol-1",
  volunteerName: "Aman",
  qty: 10,
  status: "CLAIMED",
  claimedAt: future(-20_000),
  expiresAt: future(100_000),
  ...over,
});

export const need = (over: Record<string, unknown> = {}) => ({
  needId: "n1",
  shelterId: "s1",
  shelterName: "Shelter B (simulated)",
  shelterArea: "Nizamuddin",
  nightId: "2026-12-19",
  item: "blanket",
  itemLabel: "Blankets",
  forWhom: null,
  total: 30,
  remaining: 30,
  pending: 0,
  delivered: 0,
  deadline: future(4 * 3600_000),
  originalText: "30 kambal chahiye",
  language: "hinglish",
  createdAt: future(-60_000),
  claims: {},
  status: "OPEN",
  pastDeadline: false,
  ...over,
});

export const weather = { city: "Delhi", tempC: 4.2, feelsLikeC: 1.8, description: "haze", updatedAt: new Date().toISOString() };

export const json = (status: number, body: unknown) => ({
  status,
  contentType: "application/json",
  headers: { "access-control-allow-origin": "*" },
  body: JSON.stringify(body),
});

export type Mock = {
  needs?: unknown[];
  runs?: { claim: unknown; need: unknown }[];
  claimResponse?: { status: number; body: unknown };
  deliveredResponse?: { status: number; body: unknown };
};

/** Routes https://api.test/** per docs/API.md. Reads `m` on every request so tests can change it. */
export async function mockApi(page: Page, m: Mock) {
  await page.route(`${API}/**`, async (route) => {
    const req = route.request();
    const url = new URL(req.url());
    const p = url.pathname;
    if (req.method() === "OPTIONS") return route.fulfill({ status: 204, headers: { "access-control-allow-origin": "*", "access-control-allow-headers": "*", "access-control-allow-methods": "*" } });
    if (req.method() === "GET" && p === "/weather") return route.fulfill(json(200, weather));
    if (req.method() === "GET" && p === "/needs") return route.fulfill(json(200, m.needs ?? []));
    if (req.method() === "GET" && p === "/claims") return route.fulfill(json(200, m.runs ?? []));
    if (req.method() === "POST" && p.endsWith("/delivered")) {
      const r = m.deliveredResponse ?? { status: 200, body: { claim: claimRec({ status: "DELIVERED" }), need: need() } };
      return route.fulfill(json(r.status, r.body));
    }
    if (req.method() === "POST" && p.endsWith("/claims")) {
      const r = m.claimResponse ?? { status: 201, body: { claim: claimRec(), need: need() } };
      return route.fulfill(json(r.status, r.body));
    }
    return route.fulfill(json(404, { error: { code: "NOT_FOUND", message: "no mock" } }));
  });
}
