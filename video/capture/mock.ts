// In-memory stand-in for the Kambal Run API, used only with MOCK=1. Mirrors docs/API.md shapes.
const iso = (ms: number) => new Date(Date.now() + ms).toISOString();
const H = 3600e3;
const mk = (id: string, sid: string, area: string, item: string, label: string, qty: number, hrs: number) => ({
  needId: id, shelterId: sid, shelterName: `Shelter ${sid.slice(-1).toUpperCase()} (simulated)`, shelterArea: area, nightId: "2026-12-19",
  item, itemLabel: label, forWhom: null as string | null, total: qty, remaining: qty, pending: 0, delivered: 0, deadline: iso(hrs * H),
  originalText: "mock", language: "english", createdAt: iso(-60e3), claims: {} as Record<string, any>, status: "OPEN", pastDeadline: false,
});
const shelters = [["shelter-a", "Kashmere Gate"], ["shelter-b", "Nizamuddin"], ["shelter-c", "Sarai Kale Khan"], ["shelter-d", "Yamuna Pushta"]]
  .map(([shelterId, area]) => ({ shelterId, name: `Shelter ${shelterId.slice(-1).toUpperCase()} (simulated)`, area }));
const needs = [
  mk("nb", "shelter-b", "Nizamuddin", "blanket", "Blankets", 40, 1.3), mk("nc1", "shelter-c", "Sarai Kale Khan", "quilt", "Quilts", 15, 2.8),
  mk("nc2", "shelter-c", "Sarai Kale Khan", "cap", "Caps", 10, 2.8), mk("nd", "shelter-d", "Yamuna Pushta", "socks", "Socks", 20, 2.3),
];
const lapseMs = Number(process.env.MOCK_LAPSE_SEC ?? 12) * 1000;
let seq = 0;
const view = (n: (typeof needs)[0]) => ({ ...n, status: n.remaining > 0 ? "OPEN" : n.pending > 0 ? "COVERED" : "DONE" });
const err = (status: number, code: string, message: string, extra = {}) => ({ status, body: { error: { code, message, ...extra } } });

export const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

export async function mockApi(method: string, path: string, search: URLSearchParams, body: any, key?: string) {
  const ok = (b: unknown, status = 200) => ({ status, body: b });
  if (method === "GET" && path === "/weather") return ok({ city: "Delhi", tempC: 4.2, feelsLikeC: 1.8, description: "haze", updatedAt: iso(0) });
  if (method === "GET" && path === "/shelters") return ok(shelters);
  if (method === "GET" && path === "/needs") return ok(needs.map(view));
  if (method === "GET" && path === "/uncovered") {
    return ok(shelters.map((shelter) => ({ shelter, needs: needs.filter((n) => n.shelterId === shelter.shelterId && n.remaining > 0).map((n) => ({ needId: n.needId, item: n.item, itemLabel: n.itemLabel, remaining: n.remaining, deadline: n.deadline, minutesLeft: Math.floor((Date.parse(n.deadline) - Date.now()) / 60e3) })) })).filter((s) => s.needs.length));
  }
  if (method === "GET" && path === "/claims") {
    const v = search.get("volunteer");
    return ok(needs.flatMap((n) => Object.values(n.claims).filter((c) => c.volunteerId === v).map((claim) => ({ claim, need: view(n) }))));
  }
  if (method === "POST" && path === "/intake") {
    if (!key) return err(401, "UNAUTHORIZED", "Unauthorized");
    await sleep(1500);
    return ok({ draftId: `d${++seq}`, language: "hinglish", questions: [], needs: [{ item: "blanket", itemLabel: "Blankets", quantity: 20, forWhom: null, deadline: iso(2 * H), confidence: "high" }] });
  }
  if (method === "POST" && path === "/needs") {
    if (!key) return err(401, "UNAUTHORIZED", "Unauthorized");
    if (!body?.draftId) return err(400, "BAD_REQUEST", "bad");
    const n = mk(`nn${++seq}`, "shelter-a", "Kashmere Gate", body.needs[0].item, body.needs[0].itemLabel, body.needs[0].quantity, 2);
    needs.push(n);
    return ok({ needs: [view(n)] }, 201);
  }
  const m = path.match(/^\/needs\/([^/]+)\/claims(?:\/([^/]+)\/delivered)?$/);
  const n = m && needs.find((x) => x.needId === m[1]);
  if (method === "POST" && m && !n) return err(404, "NOT_FOUND", "no");
  if (method === "POST" && n && !m![2]) {
    if (body.qty > n.remaining) return err(409, "NOT_ENOUGH_LEFT", `Only ${n.remaining} left now`, { remaining: n.remaining });
    const claim = { claimId: `c${++seq}`, volunteerId: body.volunteerId, volunteerName: body.volunteerName, qty: body.qty, status: "CLAIMED", claimedAt: iso(0), expiresAt: iso(lapseMs) };
    n.claims[claim.claimId] = claim; n.remaining -= claim.qty; n.pending += claim.qty;
    setTimeout(() => {
      if (claim.status !== "CLAIMED") return;
      claim.status = "LAPSED"; n.pending -= claim.qty; n.remaining += claim.qty;
    }, lapseMs);
    return ok({ claim, need: view(n) }, 201);
  }
  if (method === "POST" && n && m![2]) {
    const c = n.claims[m![2]];
    if (!c) return err(404, "NOT_FOUND", "no");
    if (c.status !== "CLAIMED") return err(409, "CLAIM_NOT_OPEN", "This run lapsed and was reopened", { status: c.status });
    c.status = "DELIVERED"; c.deliveredAt = iso(0); n.pending -= c.qty; n.delivered += c.qty;
    return ok({ claim: c, need: view(n) });
  }
  return err(404, "NOT_FOUND", "no mock");
}
