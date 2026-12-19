"use client";
import { getNeeds, type Claim, type ClaimStatus, type Need } from "./api";
import { usePoll } from "./poll";

export const fmt = (n: number) => (Number(n) || 0).toLocaleString("en-IN");

export function totals(needs: Need[]) {
  const sum = (k: "total" | "pending" | "delivered" | "remaining") => needs.reduce((a, n) => a + n[k], 0);
  return { needed: sum("total"), claimed: sum("pending"), delivered: sum("delivered"), uncovered: sum("remaining") };
}

export type ShelterRow = {
  shelterId: string; name: string; area: string; delivered: number; pending: number; remaining: number; total: number;
  deadline: string | null; firstDeadline: string; claims: (Claim & { itemLabel: string })[];
};

export function shelterRows(needs: Need[]): ShelterRow[] {
  const by = new Map<string, ShelterRow>();
  for (const n of needs) {
    const r = by.get(n.shelterId) ?? { shelterId: n.shelterId, name: n.shelterName, area: n.shelterArea, delivered: 0, pending: 0, remaining: 0, total: 0, deadline: null, firstDeadline: n.deadline, claims: [] };
    r.delivered += n.delivered;
    r.pending += n.pending;
    r.remaining += n.remaining;
    r.total += n.total;
    r.claims.push(...Object.values(n.claims ?? {}).map((c) => ({ ...c, itemLabel: n.itemLabel })));
    if (n.deadline < r.firstDeadline) r.firstDeadline = n.deadline;
    if (n.remaining > 0 && (!r.deadline || n.deadline < r.deadline)) r.deadline = n.deadline;
    by.set(n.shelterId, r);
  }
  for (const r of by.values()) r.claims.sort((a, b) => (b.claimedAt ?? "").localeCompare(a.claimedAt ?? ""));
  return [...by.values()].sort((a, b) => a.firstDeadline.localeCompare(b.firstDeadline));
}

// "Shelter A (simulated)" + "Kashmere Gate" -> "Shelter A (Kashmere Gate)" with a separate simulated flag.
export function shelterTitle(name: string, area: string) {
  const base = name.replace(/\s*\(simulated\)\s*$/i, "");
  return area ? { title: `${base} (${area})`, simulated: base !== name } : { title: name, simulated: false };
}

export const shelterShort = (name: string) => name.replace(/\s*\(simulated\)\s*$/i, "");

export function latestClaims(needs: Need[]) {
  return needs
    .flatMap((n) => Object.values(n.claims ?? {}).map((c) => ({ ...c, itemLabel: n.itemLabel, shelterName: n.shelterName })))
    .sort((a, b) => (b.claimedAt ?? "").localeCompare(a.claimedAt ?? ""))
    .slice(0, 6);
}

const HOUR = 3600_000;
const age = (iso: string) => Date.now() - Date.parse(iso);
// Urgent: something still needed and the deadline is ahead but under an hour away (past deadlines are not urgent).
export function isUrgent(deadline: string | null, remaining: number) {
  const d = deadline ? Date.parse(deadline) - Date.now() : NaN;
  return remaining > 0 && d >= 0 && d < HOUR;
}
export const recentNeeds = (needs: Need[]) =>
  needs.filter((n) => age(n.createdAt) < HOUR).sort((a, b) => b.createdAt.localeCompare(a.createdAt));

const allClaims = (needs: Need[]) => needs.flatMap((n) => Object.values(n.claims ?? {}));
export const volunteersEnRoute = (needs: Need[]) => new Set(allClaims(needs).filter((c) => c.status === "CLAIMED").map((c) => c.volunteerId)).size;
export const volunteersTonight = (needs: Need[]) => new Set(allClaims(needs).filter((c) => c.status !== "LAPSED").map((c) => c.volunteerId)).size;
export function onTimePct(needs: Need[]) {
  const cs = allClaims(needs);
  const d = cs.filter((c) => c.status === "DELIVERED").length;
  const l = cs.filter((c) => c.status === "LAPSED").length;
  return d + l === 0 ? null : Math.round((d / (d + l)) * 100);
}

// Cumulative values over 8 time buckets, from the first event tonight to now, for the stat-card sparklines.
export function sparkSeries(needs: Need[]) {
  type Ev = [number, number];
  const claims = allClaims(needs);
  const ev = (l: [string | undefined, number][]): Ev[] => l.map(([s, q]): Ev => [Date.parse(s ?? ""), Number(q) || 0]).filter(([x]) => !Number.isNaN(x));
  const created = ev(needs.map((n) => [n.createdAt, n.total]));
  const way = ev(claims.filter((c) => c.status === "CLAIMED").map((c) => [c.claimedAt, c.qty]));
  const del = ev(claims.filter((c) => c.status === "DELIVERED").map((c) => [c.deliveredAt ?? c.claimedAt, c.qty]));
  const held = ev(claims.filter((c) => c.status !== "LAPSED").map((c) => [c.claimedAt, c.qty]));
  const times = [...created, ...way, ...del, ...held].map((e) => e[0]);
  const t0 = Math.min(...times, Date.now());
  const t1 = Math.max(...times, Date.now());
  const cum = (e: Ev[]) => Array.from({ length: 8 }, (_, i) => e.reduce((a, [x, q]) => (x <= t0 + ((t1 - t0) * (i + 1)) / 8 ? a + q : a), 0));
  const needed = cum(created);
  const heldCum = cum(held);
  return { needed, way: cum(way), delivered: cum(del), uncovered: needed.map((v, i) => v - heldCum[i]) };
}

export const firstName = (full?: string) => (full ?? "").trim().split(/\s+/)[0] ?? "";

export const statusText: Record<ClaimStatus, string> = { CLAIMED: "En route", DELIVERED: "Delivered", LAPSED: "Lapsed" };

export function ago(iso?: string) {
  const t = new Date(iso ?? "").getTime();
  if (Number.isNaN(t)) return "";
  const m = Math.max(0, Math.floor((Date.now() - t) / 60000));
  return m < 1 ? "just now" : m < 60 ? `${m}m ago` : `${Math.floor(m / 60)}h ago`;
}

// One hook for every page that shows tonight's totals, so home and /tonight read the same data.
export const useNeeds = () => usePoll(getNeeds, 5000, "needs");
