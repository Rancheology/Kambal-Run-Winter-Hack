"use client";
import { getNeeds, type ClaimStatus, type Need } from "./api";
import { usePoll } from "./poll";

export const fmt = (n: number) => (Number(n) || 0).toLocaleString("en-IN");

export function totals(needs: Need[]) {
  const sum = (k: "total" | "pending" | "delivered" | "remaining") => needs.reduce((a, n) => a + n[k], 0);
  return { needed: sum("total"), claimed: sum("pending"), delivered: sum("delivered"), uncovered: sum("remaining") };
}

export function shelterRows(needs: Need[]) {
  const by = new Map<string, { shelterId: string; name: string; area: string; delivered: number; pending: number; remaining: number; deadline: string | null; firstDeadline: string }>();
  for (const n of needs) {
    const r = by.get(n.shelterId) ?? { shelterId: n.shelterId, name: n.shelterName, area: n.shelterArea, delivered: 0, pending: 0, remaining: 0, deadline: null, firstDeadline: n.deadline };
    r.delivered += n.delivered;
    r.pending += n.pending;
    r.remaining += n.remaining;
    if (n.deadline < r.firstDeadline) r.firstDeadline = n.deadline;
    if (n.remaining > 0 && (!r.deadline || n.deadline < r.deadline)) r.deadline = n.deadline;
    by.set(n.shelterId, r);
  }
  return [...by.values()].sort((a, b) => a.firstDeadline.localeCompare(b.firstDeadline));
}

export function latestClaims(needs: Need[]) {
  return needs
    .flatMap((n) => Object.values(n.claims ?? {}).map((c) => ({ ...c, itemLabel: n.itemLabel, shelterName: n.shelterName })))
    .sort((a, b) => (b.claimedAt ?? "").localeCompare(a.claimedAt ?? ""))
    .slice(0, 6);
}

export const firstName = (full?: string) => (full ?? "").trim().split(/\s+/)[0] ?? "";

export const statusText: Record<ClaimStatus, string> = { CLAIMED: "On the way", DELIVERED: "Delivered", LAPSED: "Lapsed" };

export function ago(iso?: string) {
  const t = new Date(iso ?? "").getTime();
  if (Number.isNaN(t)) return "";
  const m = Math.max(0, Math.floor((Date.now() - t) / 60000));
  return m < 1 ? "just now" : m < 60 ? `${m} min ago` : `${Math.floor(m / 60)} h ago`;
}

// One hook for every page that shows tonight's totals, so home and /tonight read the same data.
export const useNeeds = () => usePoll(getNeeds);
