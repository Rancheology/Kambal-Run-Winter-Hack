"use client";
import { useState } from "react";
import { ApiError, claim } from "./api";
import { plural } from "./format";
import type { Volunteer } from "./volunteer";

export const firstQty = (remaining: number) => Math.min(10, remaining);

type Target = { needId: string; remaining: number; itemLabel: string; shelterName: string };

// The one claim flow, shared by /v and /uncovered: stepper value, 409 "Only N left now" handling, busy state.
export function useClaim(need: Target, v: Volunteer, onDone: (msg: string) => void) {
  const [qty, setQty] = useState(firstQty(need.remaining));
  // server's "remaining" after a 409; ignored once the poll reports a different remaining
  const [stale, setStale] = useState<{ left: number; at: number } | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const max = stale && stale.at === need.remaining ? Math.min(stale.left, need.remaining) : need.remaining;
  const value = Math.min(qty, Math.max(max, 1));

  async function go(n = value) {
    setBusy(true);
    setErr("");
    try {
      await claim(need.needId, v.id, v.name, n);
      onDone(`You're bringing ${plural(n, need.itemLabel)} to ${need.shelterName}. Thank you, ${v.name}.`);
    } catch (e) {
      if (e instanceof ApiError && e.code === "NOT_ENOUGH_LEFT") {
        const r = e.detail.remaining ?? 0;
        setStale({ left: r, at: need.remaining });
        setQty(firstQty(r));
        setErr(r > 0 ? `Only ${r} left now` : "All taken now");
      } else setErr("Could not claim. Try again.");
    }
    setBusy(false);
  }
  return { value, max, setQty, busy, err, go };
}
